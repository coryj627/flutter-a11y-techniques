// L3 (tree, keyboard) and L4 (VoiceOver) for C19 Data table on iOS.
// Spec: docs/specs/C19-data-table.md.
//
// RUN ON CI ONLY (2027-01-02), on iOS 26.5, where testVoiceOverSpeech is
// skipped: it has NOT YET RUN. There the tree, the tap on a checkbox and the
// keyboard passed; the tap on a heading failed on the test's own query, which
// has been mended since. Written from I16's and F07's classes while Xcode
// could not be used here. What VoiceOver is expected to say comes from
// committed transcripts of the same widgets: V06's DataTable (each cell its
// text and nothing of the table), S09's named group (its name a stop of its
// own) and F07's checkboxes (switches, FL-035). Of a heading with `onSort`
// there is none: that VoiceOver says its words and no role is a guess. Take
// this paragraph out once the whole class has passed.
//
// XCUITest cannot read Flutter's keyboard focus: the keyboard test shows where
// it is by what Enter or Space then does.
import XCTest

final class C19DataTableUITests: XCTestCase, TechniqueUITest {
  static let technique = "C19"
  let app = XCUIApplication()

  static let sortSlugs = ["good-sort-buttons", "bad-sort-arrow-only", "bad-sort-not-a-button"]
  static let checkboxSlugs = ["good-checkboxes", "bad-checkboxes-no-name"]
  static let slugs =
    ["good-data-table", "good-table", "good-sort-buttons", "good-checkboxes", "bad-values-alone", "bad-no-headings",
     "bad-sort-arrow-only", "bad-sort-not-a-button", "bad-checkboxes-no-name"]
  static let fruits = ["Apples", "Plums", "Pears"]
  static let price = ["Apples": "$2.00", "Plums": "$10.00", "Pears": "$0.75"]
  static let left = ["Apples": "12", "Plums": "40", "Pears": "3"]
  static let byName = ["Apples", "Pears", "Plums"]
  /// By the number: as text, $10.00 would come before $2.00.
  static let byPrice = ["Pears", "Apples", "Plums"]

  override func setUp() {
    continueAfterFailure = true
  }

  static func title(_ slug: String) -> String {
    sortSlugs.contains(slug) ? "Fruit prices" : checkboxSlugs.contains(slug) ? "Fruit to buy" : "Fruit in stock"
  }

  private func open(_ slug: String) {
    open(slug, waitingFor: element(labelled: Self.title(slug)), settle: 700_000)
  }

  /// What XCUITest calls an element, as the lines below have it: nothing for a
  /// static text, and its number for a type none of the examples is expected
  /// to have, such as a table, a row or a cell.
  private static func role(_ type: XCUIElement.ElementType) -> String {
    switch type {
    case .staticText: return ""
    case .button: return "button"
    case .switch: return "switch"
    case .other: return "other"
    default: return "type \(type.rawValue)"
    }
  }

  /// Every element from the table's name on, in the tree's order: what it is,
  /// its label, and a switch's value. On iOS a checkbox is a switch (FL-035).
  /// Left out: an element with no label that is a plain container (`.other`),
  /// of which Flutter makes many, or the page's scroll view. Any other with no
  /// label is a line, so a table or a cell would be one. A text that Flutter
  /// marks as a heading is `.other` and no static text (the "Example" heading
  /// in I16's probe), so a column heading that became one would show too. How
  /// deep an element is, is not read: Flutter's containers of containers say
  /// nothing of the table.
  private func table(_ slug: String) -> [String] {
    guard let root = try? app.snapshot() else { return ["(no snapshot)"] }
    let plain: [XCUIElement.ElementType] = [.application, .window, .other, .scrollView]
    var out: [String] = []
    func walk(_ s: XCUIElementSnapshot) {
      let frame = s.elementType == .application || s.elementType == .window
      if !frame && (!s.label.isEmpty || !plain.contains(s.elementType)) {
        let label = s.label.replacingOccurrences(of: "\n", with: " ")
        let value = s.elementType == .switch ? s.value as? String ?? "" : ""
        out.append([Self.role(s.elementType), label, value].filter { !$0.isEmpty }.joined(separator: " "))
      }
      for c in s.children { walk(c) }
    }
    walk(root)
    guard let start = out.firstIndex(of: "other \(Self.title(slug))") else { return ["(no table)"] + out }
    return out[start...].filter { $0 != "button Back" && !$0.hasSuffix(Self.titles[slug]!) }
  }

  /// The screens' titles, which can come after the page's content in the tree.
  static let titles = [
    "good-data-table": "DataTable with headings in words",
    "good-table": "Plain Table with marked headings",
    "good-sort-buttons": "Headings with sort buttons",
    "good-checkboxes": "Checkboxes named by their row",
    "bad-values-alone": "Values without their headings",
    "bad-no-headings": "Headings that are only bold",
    "bad-sort-arrow-only": "Sort shown by an arrow alone",
    "bad-sort-not-a-button": "Sort heading that is not a button",
    "bad-checkboxes-no-name": "Checkboxes with no name",
  ]

  /// The lines of `slug` sorted by `column`: the sort examples only.
  static func expectedSort(_ slug: String, _ column: String, _ order: String, _ fruits: [String]) -> [String] {
    func heading(_ name: String) -> String {
      let words = name == column && slug != "bad-sort-arrow-only" ? "\(name) sorted \(order)" : name
      return slug == "bad-sort-not-a-button" ? words : "button \(words)"
    }
    return ["other Fruit prices", heading("Fruit"), heading("Price")] + fruits.flatMap { [$0, "Price, \($0), \(price[$0]!)"] }
  }

  static func expected(_ slug: String) -> [String] {
    if sortSlugs.contains(slug) { return expectedSort(slug, "Fruit", "ascending", byName) }
    func value(_ column: String, _ fruit: String, _ shown: String) -> String {
      slug == "bad-values-alone" ? shown : "\(column), \(fruit), \(shown)"
    }
    let isCheckboxes = checkboxSlugs.contains(slug)
    return ["other \(title(slug))", "Fruit", "Price", isCheckboxes ? "Buy" : "Left"] + fruits.flatMap { fruit -> [String] in
      let last = !isCheckboxes ? value("Left", fruit, left[fruit]!)
        : slug == "good-checkboxes" ? "switch Buy \(fruit) 0" : "switch 0"
      return [fruit, value("Price", fruit, price[fruit]!), last]
    }
  }

  /// Waits up to 5 seconds for the table's lines to be `want`, and gives the
  /// lines last read.
  @discardableResult
  private func expectTable(_ slug: String, _ want: [String], _ what: String, line: UInt = #line) -> [String] {
    let deadline = Date().addingTimeInterval(5)
    var read = table(slug)
    while read != want && Date() < deadline {
      usleep(100_000)
      read = table(slug)
    }
    XCTAssertEqual(read, want, "\(slug): \(what)", line: line)
    return read
  }

  /// The types XCUITest has for a table and its parts.
  static let tableTypes: [(String, XCUIElement.ElementType)] = [
    ("table", .table), ("row", .tableRow), ("column", .tableColumn), ("cell", .cell), ("grid", .grid),
    ("collection", .collectionView), ("outline", .outline), ("outline row", .outlineRow),
  ]

  /// No element has the type of a table, a row or a cell, and the headings are
  /// static text like the values (FL-024): written to fail when Flutter gives
  /// iOS one of them. So what is read of bad-no-headings is what is read of
  /// good-table. What XCUITest does not show is not claimed: whether a UIKit
  /// data table container would have one of these types was not tried.
  func testEachTableInTheTreesOrder() {
    var read: [String: [String]] = [:]
    for slug in Self.slugs {
      open(slug)
      read[slug] = expectTable(slug, Self.expected(slug), "as it opens")
      for (name, type) in Self.tableTypes {
        XCTAssertEqual(app.descendants(matching: type).count, 0, "\(slug): elements of type \(name)")
      }
    }
    XCTAssertEqual(read["good-table"], read["bad-no-headings"])
  }

  private func priceHeading() -> XCUIElement {
    // The line break goes in as an argument: a format string with one in it
    // does not parse.
    app.descendants(matching: .any)
      .matching(NSPredicate(format: "label == %@ OR label BEGINSWITH %@", "Price", "Price\n")).firstMatch
  }

  func testATapOnAHeadingSortsAndItsWordsFollow() {
    for slug in Self.sortSlugs {
      open(slug)
      priceHeading().tap()
      expectTable(slug, Self.expectedSort(slug, "Price", "ascending", Self.byPrice), "sorted by Price")
      priceHeading().tap()
      expectTable(slug, Self.expectedSort(slug, "Price", "descending", Self.byPrice.reversed()), "the other way round")
    }
  }

  func testATapChecksTheBoxOfItsRow() {
    for slug in Self.checkboxSlugs {
      open(slug)
      element("c19-\(slug)-pears").tap()
      var want = Self.expected(slug)
      want[want.count - 1] = want[want.count - 1].replacingOccurrences(of: " 0", with: " 1")
      expectTable(slug, want, "after a tap on Pears' box")
    }
  }

  private func key(_ k: String) {
    app.typeKey(k, modifierFlags: [])
    usleep(900_000)
  }

  private let tab = XCUIKeyboardKey.tab.rawValue

  /// Back is the first stop and the table's controls follow; once round comes
  /// to the same place, so nothing else is a stop.
  func testTabStopsOnTheControlsAndEnterAndSpaceWorkThem() {
    for slug in Self.sortSlugs {
      open(slug)
      for _ in 0..<3 { key(tab) }
      key("\n")
      expectTable(slug, Self.expectedSort(slug, "Price", "ascending", Self.byPrice), "Enter on the third stop")
      // Back, Fruit, and Price again.
      for _ in 0..<3 { key(tab) }
      key(" ")
      expectTable(slug, Self.expectedSort(slug, "Price", "descending", Self.byPrice.reversed()), "once round, then Space")
    }
    for slug in Self.checkboxSlugs {
      open(slug)
      // Back, Apples, Plums, Pears, Back, Apples, Plums.
      for _ in 0..<7 { key(tab) }
      key(" ")
      var want = Self.expected(slug)
      let plums = want.count - 4
      want[plums] = want[plums].replacingOccurrences(of: " 0", with: " 1")
      expectTable(slug, want, "once round, then Space on Plums' box")
    }
  }

  // L4. Every stop after the "Example" heading, to the last, all whole
  // utterances.
  static func spoken(_ slug: String) -> [String] {
    let toggle = "Switch button off Double tap to toggle setting."
    return expected(slug).map { line in
      if line.hasPrefix("other ") { return String(line.dropFirst("other ".count)) }
      if line.hasPrefix("button ") { return "\(line.dropFirst("button ".count)) Button" }
      if line == "switch 0" { return toggle }
      if line.hasPrefix("switch ") { return "\(line.dropFirst("switch ".count).dropLast(" 0".count)) \(toggle)" }
      return line
    }
  }

  func testWhatIsExpectedOfEachExample() {
    XCTAssertEqual(
      Self.spoken("good-data-table"),
      ["Fruit in stock", "Fruit", "Price", "Left", "Apples", "Price, Apples, $2.00", "Left, Apples, 12", "Plums",
       "Price, Plums, $10.00", "Left, Plums, 40", "Pears", "Price, Pears, $0.75", "Left, Pears, 3"])
    XCTAssertEqual(Array(Self.spoken("good-sort-buttons").prefix(3)), ["Fruit prices", "Fruit sorted ascending Button", "Price Button"])
    XCTAssertEqual(Array(Self.spoken("bad-sort-arrow-only").prefix(3)), ["Fruit prices", "Fruit Button", "Price Button"])
    XCTAssertEqual(Array(Self.spoken("bad-sort-not-a-button").prefix(3)), ["Fruit prices", "Fruit sorted ascending", "Price"])
    XCTAssertEqual(Self.spoken("good-checkboxes")[6], "Buy Apples Switch button off Double tap to toggle setting.")
    XCTAssertEqual(Self.spoken("bad-checkboxes-no-name")[6], "Switch button off Double tap to toggle setting.")
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func said(_ move: () throws -> String) -> String {
      VoiceOverWalk.normalized((try? move()) ?? VoiceOverWalk.silent)
    }
    /// Moves back until Back is said, 20 moves at most. The app's name can
    /// come before it, where the cursor was at the top already. This only
    /// places the cursor; what is judged is said after it.
    func rewind() -> Bool {
      for _ in 0..<20 {
        let s = said { try voiceOver.moveBackward().utterance }
        if s == "Back Button" || s == "Flutter A11Y Techniques Back Button" { return true }
      }
      return false
    }

    for slug in Self.slugs {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      XCTAssertTrue(rewind(), "\(slug): the cursor did not reach Back")
      // Every stop after Back, to the one that is said again. No two stops
      // next to each other have the same words.
      var stops: [String] = []
      for _ in 0..<25 {
        let s = said { try voiceOver.moveForward().utterance }
        if s == stops.last { break }
        stops.append(s)
      }
      print("C19VO \(slug) | \(stops.joined(separator: " / "))")
      let heading = stops.firstIndex(of: "Example Heading")
      XCTAssertNotNil(heading, "\(slug): the walk did not pass the Example heading")
      XCTAssertEqual(Array(stops.dropFirst((heading ?? -1) + 1)), Self.spoken(slug), slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
