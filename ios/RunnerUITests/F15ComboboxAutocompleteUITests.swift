// L3 (tree, keyboard) and L4 (VoiceOver) for F15 Combobox and autocomplete
// on iOS. Spec: docs/specs/F15-combobox-autocomplete.md.
//
// The keyboard is driven as in F13: letters are typed into the field with
// typeText, which XCUITest can lose, so every typing is checked against the
// field's value before anything is judged; the arrow keys, Enter ("\n")
// and later letters are sent with typeKey, which needs no focused element;
// Escape is Command+period, judged only in a launch where the app's
// test-only key log (`?keylog=1`) counted it (I08). XCUITest does not see
// where Flutter's keyboard focus is, so focus is named by what a letter
// typed next does: it lands in the field or nowhere.
//
// iOS has no Back key, and VoiceOver's escape gesture cannot be made from
// XCUITest (I08), so what Back does is left to the widget tests.
import XCTest

final class F15ComboboxAutocompleteUITests: XCTestCase, TechniqueUITest {
  static let technique = "F15"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let all = ["good-autocomplete", "good-dropdown-menu", "bad-no-label"]
  private static let autocompletes = ["good-autocomplete", "bad-no-label"]
  private static let dropdown = "good-dropdown-menu"
  private static let places = ["Lisbon", "London", "Lyon", "Madrid", "Paris", "Prague", "Rome", "Vienna"]
  private static let forL = ["Lisbon", "London", "Lyon"]

  private static let enter = "\n"
  private static let down = XCUIKeyboardKey.downArrow.rawValue

  private func status(_ slug: String) -> XCUIElement { element("f15-\(slug)-status") }

  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    if keyLog {
      openWarmedUp(slug, waitingFor: status(slug), shift: false, file: file, line: line)
      XCTAssertTrue(status(slug).exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
    } else {
      open(slug, waitingFor: status(slug), file: file, line: line)
    }
  }

  /// The example's one text field.
  private var field: XCUIElement { app.textFields.firstMatch }

  private var value: String { field.value as? String ?? "" }

  /// A suggestion: the element labelled `place` that is not the field.
  private func suggestion(_ place: String) -> XCUIElement {
    app.descendants(matching: .any)
      .matching(NSPredicate(format: "label == %@ AND elementType != %d", place, XCUIElement.ElementType.textField.rawValue))
      .firstMatch
  }

  /// The suggestions shown, in the order of the places.
  private func shown() -> [String] { Self.places.filter { suggestion($0).exists } }

  private func press(_ key: String, times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: [])
      usleep(700_000)
    }
  }

  private func waitFor(_ what: @autoclosure () -> String, file: StaticString = #filePath, line: UInt = #line, _ done: () -> Bool) {
    let deadline = Date().addingTimeInterval(5)
    while !done() && Date() < deadline { usleep(200_000) }
    XCTAssertTrue(done(), what(), file: file, line: line)
  }

  /// Waits up to five seconds for the status line to say `place`.
  private func expectGoingTo(_ slug: String, _ place: String, _ context: String, file: StaticString = #filePath, line: UInt = #line) {
    let expected = "Going to: \(place)"
    waitFor("\(context): \(status(slug).exists ? status(slug).label : "(no status)"), not \(expected)", file: file, line: line) {
      status(slug).exists && status(slug).label == expected
    }
  }

  /// Taps the field, so that the soft keyboard comes up, and scrolls the
  /// screen up by a drag on the status line (with VoiceOver off): the field
  /// brings itself into view at the keyboard's edge, with the room for its
  /// list below it, out of view and so out of the tree. Drags to the end,
  /// where the room is in view above the keyboard. Moves no focus.
  private func focusWithRoomForTheList(_ slug: String) {
    field.tap()
    sleep(1)
    let line = status(slug)
    if line.exists {
      line.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        .press(forDuration: 0.1, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.05)))
      sleep(1)
    }
  }

  /// Taps the field and types "l" into it; a typing XCUITest lost is tried
  /// once more. Fails unless the field then holds "l" and the list shows.
  private func typeL(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    XCTAssertEqual(app.textFields.count, 1, "\(slug): one text field", file: file, line: line)
    focusWithRoomForTheList(slug)
    field.typeText("l")
    if value != "l" {
      sleep(1)
      if value.isEmpty { field.typeText("l") }
    }
    waitFor("\(slug): typed \"\(value)\", not \"l\"", file: file, line: line) { value == "l" }
    waitFor("\(slug): suggestions for l: \(shown())", file: file, line: line) { shown() == Self.forL }
  }

  // What the field and its suggestions are (4.1.2). The field is a text
  // field named by its label (none in bad-no-label); Autocomplete's
  // suggestions are buttons, the DropdownMenu's entries plain text; none
  // is selected or has a value (FL-662). A tap on London chooses it.
  func testEachFieldIsATextFieldAndItsSuggestionsHaveNoState() {
    for slug in Self.all {
      open(slug)
      XCTAssertEqual(field.label, slug == "bad-no-label" ? "" : "Destination", "\(slug): the field's label")
      XCTAssertEqual(value, "", "\(slug): its value")
      if slug == "bad-no-label" {
        XCTAssertTrue(app.staticTexts["Destination"].exists, "\(slug): the label is text of its own")
      }
      typeL(slug)
      for place in Self.forL {
        let s = suggestion(place)
        XCTAssertEqual(s.elementType, slug == Self.dropdown ? .staticText : .button, "\(slug) \(place)")
        XCTAssertFalse(s.isSelected, "\(slug) \(place): selected (FL-662)")
        XCTAssertEqual(s.value as? String ?? "", "", "\(slug) \(place): its value")
      }
      suggestion("London").tap()
      expectGoingTo(slug, "London", "\(slug): a tap on London")
      waitFor("\(slug): the field after the tap: \(value)") { value == "London" }
      waitFor("\(slug): the list closes: \(shown())") { shown().isEmpty }
    }
  }

  // Down and Enter. In Autocomplete Down leaves the text "l" (the
  // highlight it moves is seen only, FL-662) and Enter chooses London; a
  // letter typed next lands in the field, which kept focus. In the
  // DropdownMenu Down writes London into the field and Enter chooses it;
  // a letter typed next lands nowhere, as focus went to no control
  // (FL-461). Each is the other's control, in the same test.
  func testDownAndEnterChoose() {
    for slug in Self.all {
      open(slug)
      typeL(slug)
      press(Self.down)
      sleep(1)
      let afterDown = slug == Self.dropdown ? "London" : "l"
      waitFor("\(slug): the field after Down: \(value), not \(afterDown)") { value == afterDown }
      XCTAssertEqual(status(slug).label, "Going to: not chosen", "\(slug): Down chose")
      press(Self.enter)
      expectGoingTo(slug, "London", "\(slug): Enter after Down")
      waitFor("\(slug): the list closes after Enter: \(shown())") { shown().isEmpty }
      waitFor("\(slug): the field after Enter: \(value)") { value == "London" }
      press("x")
      sleep(1)
      let afterX = slug == Self.dropdown ? "London" : "Londonx"
      XCTAssertEqual(value, afterX, "\(slug): a letter typed after Enter")
    }
  }

  /// How many Escapes the app's key log has seen ("Last key: Escape,
  /// Escapes: 1"), or nil when it cannot be read.
  private var escapesLogged: Int? {
    let log = element("key-log")
    let text = log.exists ? log.label : ""
    guard let range = text.range(of: #"Escapes: (\d+)$"#, options: .regularExpression) else { return nil }
    return Int(text[range].dropFirst("Escapes: ".count))
  }

  // Escape closes the list with nothing chosen, and the field keeps focus
  // and its text: a letter typed next lands in it. Judged only in a launch
  // where the key log counted Escape (I08), up to three launches.
  func testEscapeClosesTheList() {
    for slug in Self.all {
      var judged = false
      for attempt in 1...3 {
        open(slug, keyLog: true)
        typeL(slug)
        guard let before = escapesLogged else { return XCTFail("\(slug): the key log cannot be read before Escape") }
        app.typeKey(".", modifierFlags: .command)
        let deadline = Date().addingTimeInterval(3)
        while (escapesLogged ?? before) <= before && Date() < deadline { usleep(200_000) }
        guard let after = escapesLogged else { return XCTFail("\(slug): the key log cannot be read after Escape") }
        if after <= before {
          print("F15KEYS \(slug) launch \(attempt): set aside, Command+period did not arrive as Escape")
          continue
        }
        waitFor("\(slug): Escape closed the list: \(shown())") { shown().isEmpty }
        sleep(1)
        XCTAssertEqual(shown(), [], "\(slug): still closed a second later")
        XCTAssertEqual(value, "l", "\(slug): the text after Escape")
        XCTAssertEqual(status(slug).label, "Going to: not chosen", "\(slug): Escape chose")
        press("o")
        waitFor("\(slug): a letter after Escape: \(value)") { value == "lo" }
        judged = true
        break
      }
      XCTAssertTrue(judged, "\(slug): Command+period did not arrive as Escape in three launches")
    }
  }

  // L4. First, with VoiceOver off, the field is tapped and the screen
  // dragged so that the list's room is in view (focusWithRoomForTheList).
  // Then with VoiceOver on: tap() moves its cursor to the field (`field`),
  // doubleTap() activates it (`editing`); "l", "o", "x" are typed and the
  // x deleted (`typed`, `narrowed`, `emptied`, `refilled`): the list
  // opens, narrows to London, empties and comes back. tap() moves the
  // cursor to London (`option`), doubleTap() chooses it (`chosen`). Each
  // row is every distinct utterance heard for five seconds after its step,
  // read every 150 ms, without the first when it is the one the row before
  // ended with; "(nothing new)" when there is no other.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String {
      VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
    }
    var last = ""
    func heard(_ seconds: Double = 5) -> String {
      var out: [String] = []
      var previous = last
      let end = Date().addingTimeInterval(seconds)
      while Date() < end {
        let s = now()
        if s != previous {
          out.append(s)
          previous = s
        }
        usleep(150_000)
      }
      last = previous
      return out.isEmpty ? "(nothing new)" : out.joined(separator: " / ")
    }
    var failures: [String] = []
    let rows = ["field", "editing", "typed", "narrowed", "emptied", "refilled", "option", "chosen"]
    for slug in Self.all {
      open(slug)
      // With VoiceOver off: the keyboard up, the list's room in view.
      focusWithRoomForTheList(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      last = now()
      var got: [String: String] = [:]
      field.tap()
      got["field"] = heard(4)
      field.doubleTap()
      got["editing"] = heard(4)
      for (row, text) in [("typed", "l"), ("narrowed", "o"), ("emptied", "x"), ("refilled", XCUIKeyboardKey.delete.rawValue)] {
        app.typeText(text)
        got[row] = heard()
      }
      let typed = value
      let london = suggestion("London")
      if london.exists {
        london.tap()
        got["option"] = heard(3)
        london.doubleTap()
        got["chosen"] = heard()
      } else {
        got["option"] = "(no London)"
        got["chosen"] = "(no London)"
      }
      try voiceOver.disable()
      print("F15VO \(slug) | " + rows.map { "\($0): \(got[$0] ?? "")" }.joined(separator: " // "))
      if typed != "lo" { failures.append("\(slug): the field held \"\(typed)\" after the typing, not \"lo\"") }
      if !(status(slug).exists && status(slug).label == "Going to: London") {
        failures.append("\(slug): London not chosen by the double tap: \(status(slug).exists ? status(slug).label : "(no status)")")
      }
      for row in rows where got[row] != Self.expected[slug]?[row] {
        failures.append("\(slug) \(row): \"\(got[row] ?? "")\", not \"\(Self.expected[slug]?[row] ?? "")\"")
      }
    }
    XCTAssertTrue(failures.isEmpty, failures.joined(separator: "\n"))
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }

  /// What each row must be, whole. Autocomplete's field announces "Search
  /// results found" and "No results found" as its list appears and empties
  /// (and nothing while it only narrows); the DropdownMenu announces
  /// nothing (FL-663). After a choice VoiceOver goes to Back (FL-668).
  private static let expected: [String: [String: String]] = [
    "good-autocomplete": [
      "field": "Destination Text field Is editing Character mode insertion point at start",
      "editing": "(nothing new)",
      "typed": "Search results found",
      "narrowed": "o",
      "emptied": "No results found",
      "refilled": "Search results found",
      "option": "London Button",
      "chosen": "ndon / Back Button",
    ],
    "good-dropdown-menu": [
      "field": "Destination Text field Is editing Character mode insertion point at start Collapsed",
      "editing": "(nothing new)",
      "typed": "l",
      "narrowed": "o",
      "emptied": "x",
      "refilled": "(nothing new)",
      "option": "London",
      "chosen": "ndon / Back Button",
    ],
    "bad-no-label": [
      "field": "Text field Is editing Character mode insertion point at start",
      "editing": "(nothing new)",
      "typed": "Search results found",
      "narrowed": "o",
      "emptied": "No results found",
      "refilled": "Search results found",
      "option": "London Button",
      "chosen": "ndon / Back Button",
    ],
  ]

  // PROBE, NOT FOR MERGE: does the app's tree empty after a hardware key,
  // and does it come back by itself, or after a key, a tap or Home?
  func testProbeTree() {
    let budget = Double(ProcessInfo.processInfo.environment["PROBE_SECONDS"] ?? "") ?? 1500
    let end = Date().addingTimeInterval(budget)
    var launches = 0, keys = 0, lost = 0
    func fields() -> Int { app.textFields.count }
    /// Polls for `seconds`; the time until a field is there, or nil.
    func back(within seconds: Double) -> Double? {
      let start = Date()
      repeat {
        if fields() > 0 { return Date().timeIntervalSince(start) }
        usleep(100_000)
      } while Date().timeIntervalSince(start) < seconds
      return nil
    }
    while Date() < end {
      let slug = launches % 2 == 0 ? "bad-no-label" : Self.dropdown
      launches += 1
      open(slug)
      typeL(slug)
      launch: for n in 1...6 {
        app.typeKey(n % 2 == 1 ? "o" : XCUIKeyboardKey.delete.rawValue, modifierFlags: [])
        keys += 1
        var seen = ""
        let start = Date()
        while Date().timeIntervalSince(start) < 3 {
          let f = fields(), k = app.keyboards.count
          let now = "f\(f)k\(k)"
          if !seen.hasSuffix(now) { seen += String(format: " %.1f:", Date().timeIntervalSince(start)) + now }
          if f == 0 { break }
        }
        if fields() > 0 {
          if seen.contains("k0") || seen.contains("f0") { print("F15PROBE \(slug) launch \(launches) key \(n):\(seen)") }
          continue
        }
        lost += 1
        print("F15PROBE LOST \(slug) launch \(launches) key \(n):\(seen) status \(status(slug).exists)")
        if let t = back(within: 45) { print("F15PROBE BACK by itself after \(t)"); continue }
        app.typeKey("x", modifierFlags: [])
        if let t = back(within: 6) { print("F15PROBE BACK after a key, \(t)"); break launch }
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.2)).tap()
        if let t = back(within: 6) { print("F15PROBE BACK after a tap, \(t)"); break launch }
        XCUIDevice.shared.press(.home)
        sleep(2)
        app.activate()
        if let t = back(within: 10) { print("F15PROBE BACK after Home, \(t)"); break launch }
        print("F15PROBE NEVER BACK")
        break launch
      }
      print("F15PROBE total launches \(launches) keys \(keys) lost \(lost)")
    }
  }
}
