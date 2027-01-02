// L3 (tree, keyboard) and L4 (VoiceOver) for S07 Landmarks and regions on iOS.
// Spec: docs/specs/S07-landmarks-regions.md.
//
// NOT COMPILED AND NOT RUN YET (2027-01-02: Xcode could not be used). Written
// from I16BreadcrumbUITests, whose helpers it has, and from what I15, I16 and
// the batch 0 probe measured of landmarks on iOS: the role says nothing
// (FL-019), and a landmark's name is an element and a stop of its own
// (FL-320). The banner, a container with the header flag round the app bar, has
// not been looked at on iOS in any probe: by the embedder's source it is no
// element, and the title's trait comes from its heading level (FL-900). What
// this expects of these examples is a prediction.
//
// Each example is a button that opens a page. iOS has no landmarks in Flutter,
// so good-page and bad-no-landmarks are the same here, and bad-main-round-all
// differs from them only by what its page leaves out: the tests are written to
// fail when a landmark says something. XCUITest cannot read Flutter's keyboard
// focus: the keyboard test shows where it is by what Enter and Space press.
import XCTest

final class S07LandmarksRegionsUITests: XCTestCase, TechniqueUITest {
  static let technique = "S07"
  let app = XCUIApplication()

  static let slugs = [
    "good-page", "good-named-regions", "good-form",
    "bad-no-landmarks", "bad-main-round-all", "bad-same-name", "bad-form-no-name",
  ]

  override func setUp() {
    continueAfterFailure = true
  }

  /// The title of the page `slug` opens, and a text that only that page has.
  static func page(_ slug: String) -> (title: String, text: String) {
    switch slug {
    case "good-page", "bad-no-landmarks", "bad-main-round-all": return ("Fern Library", "Three new books came in this week.")
    case "good-named-regions", "bad-same-name": return ("Visit us", "Bus 12 stops at the door.")
    default: return ("Suggestions", "Sent: 0")
    }
  }

  /// Waits up to 5 seconds for an element labelled `text`.
  private func shows(_ text: String) -> Bool {
    guard element(labelled: text).waitForExistence(timeout: 5) else { return false }
    // The page's own animation.
    usleep(700_000)
    return true
  }

  /// Whether a tap was lost in this test already. XCTest makes a new instance
  /// for each test.
  private var tapLostBefore = false

  /// Opens the example and its page. On CI's iOS simulator a tap is now and
  /// then lost (docs/evidence/probes/ios-lost-input/README.md), so one tap in
  /// the whole test may do nothing, with the example's own screen still
  /// shown: the example is then opened again from the start. The lost tap
  /// prints an S07TAP line, so that it can be counted.
  private func openPage(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    var opened = tapOpensPage(slug, file: file, line: line)
    if !opened, !tapLostBefore, element("s07-\(slug)-open").exists {
      print("S07TAP \(slug): the tap on the example's button did nothing; opening the example again")
      tapLostBefore = true
      opened = tapOpensPage(slug, file: file, line: line)
    }
    XCTAssertTrue(opened, "\(slug): its page opened", file: file, line: line)
  }

  private func tapOpensPage(_ slug: String, file: StaticString, line: UInt) -> Bool {
    open(slug, waitingFor: element("s07-\(slug)-open"), settle: 500_000, file: file, line: line)
    element("s07-\(slug)-open").tap()
    return shows(Self.page(slug).text)
  }

  /// Every element with a label, but the window and the app, in the tree's
  /// order: whether it is a button or a field, and its label.
  private func screen() -> [String] {
    guard let root = try? app.snapshot() else { return ["(no snapshot)"] }
    var out: [String] = []
    func walk(_ s: XCUIElementSnapshot) {
      if s.elementType != .window && s.elementType != .application && !s.label.isEmpty {
        let type = s.elementType == .button ? "button " : s.elementType == .textField ? "field " : ""
        out.append(type + s.label)
      }
      for c in s.children { walk(c) }
    }
    walk(root)
    return out
  }

  /// One stop of a page: its kind and its name. A kind "name" is a landmark's
  /// name.
  typealias Stop = (kind: String, name: String)

  /// The stops of each page after Back, in order.
  static func stops(_ slug: String) -> [Stop] {
    let title: [Stop] = [("heading", page(slug).title)]
    let navigation: [Stop] = [("button", "Events"), ("button", "Contact")]
    let books: [Stop] = [("heading", "New books"), ("text", "Three new books came in this week."), ("button", "Reserve a book"), ("text", "Reserved: 0")]
    let hours: [Stop] = [("heading", "Opening hours"), ("text", "Monday to Friday, 9 to 5.")]
    let way: [Stop] = [("heading", "Getting here"), ("text", "Bus 12 stops at the door.")]
    let form: [Stop] = [("heading", "Suggest a book"), ("field", "Title"), ("field", "Author"), ("button", "Send"), ("text", "Sent: 0")]
    switch slug {
    // The defect of bad-no-landmarks cannot be seen here.
    case "good-page", "bad-no-landmarks": return title + navigation + books + hours + [("text", "Fern Library, founded in 1921.")]
    // Nor can that of bad-main-round-all.
    case "bad-main-round-all": return title + navigation + books
    case "good-named-regions": return title + [("name", "Opening hours")] + hours + [("name", "Getting here")] + way
    // The defect: one name for both.
    case "bad-same-name": return title + [("name", "Details")] + hours + [("name", "Details")] + way
    case "good-form": return title + [("name", "Suggest a book")] + form
    // The defect: the form's name is nowhere.
    default: return title + form
    }
  }

  func testEachPageInTheTreesOrder() {
    for slug in Self.slugs {
      openPage(slug)
      let expected = ["button Back"] + Self.stops(slug).map { ["button", "field"].contains($0.kind) ? "\($0.kind) \($0.name)" : $0.name }
      XCTAssertEqual(screen(), expected, slug)
    }
  }

  func testTheNavigationOpensAPageAndBackReturns() {
    for slug in ["good-page", "bad-no-landmarks", "bad-main-round-all"] {
      openPage(slug)
      for name in ["Events", "Contact"] {
        app.buttons[name].tap()
        XCTAssertTrue(shows("The page \(name)."), "\(slug): \(name) opened")
        XCTAssertEqual(screen(), ["button Back", name, "The page \(name)."], slug)
        app.buttons["Back"].tap()
        XCTAssertTrue(shows(Self.page(slug).text), "\(slug): Back from \(name)")
      }
    }
  }

  private func key(_ k: String) {
    app.typeKey(k, modifierFlags: [])
    usleep(900_000)
  }

  /// Back is the first stop, then each control: the fourth is the page's last
  /// button, which Enter and Space press. Once round and as far again, Space
  /// presses it a third time: so no landmark is a stop.
  func testTabStopsOnEachControlAndOnNoLandmark() {
    for slug in Self.slugs where Self.page(slug).title != "Visit us" {
      openPage(slug)
      let count = Self.page(slug).title == "Suggestions" ? "Sent" : "Reserved"
      for _ in 0..<4 { key(XCUIKeyboardKey.tab.rawValue) }
      key("\n")
      XCTAssertTrue(shows("\(count): 1"), "\(slug): Enter on the last button")
      key(" ")
      XCTAssertTrue(shows("\(count): 2"), "\(slug): Space on the last button")
      for _ in 0..<4 { key(XCUIKeyboardKey.tab.rawValue) }
      key(" ")
      XCTAssertTrue(shows("\(count): 3"), "\(slug): once round, then Space")
    }
  }

  // L4. Every stop after Back to the last, all whole utterances.
  static func spoken(_ slug: String) -> [String] {
    stops(slug).map {
      switch $0.kind {
      case "heading": return "\($0.name) Heading"
      case "button": return "\($0.name) Button"
      case "field": return "\($0.name) Text field Double tap to edit."
      default: return $0.name
      }
    }
  }

  func testWhatIsExpectedOfEachExample() {
    XCTAssertEqual(Self.spoken("good-page"), Self.spoken("bad-no-landmarks"))
    XCTAssertEqual(
      Self.spoken("good-named-regions"),
      ["Visit us Heading", "Opening hours", "Opening hours Heading", "Monday to Friday, 9 to 5.",
       "Getting here", "Getting here Heading", "Bus 12 stops at the door."])
    XCTAssertEqual(Self.spoken("bad-same-name").filter { $0 == "Details" }.count, 2)
    XCTAssertEqual(Self.spoken("bad-form-no-name"), Self.spoken("good-form").filter { $0 != "Suggest a book" })
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func said(_ move: () throws -> String) -> String {
      VoiceOverWalk.normalized((try? move()) ?? VoiceOverWalk.silent)
    }
    /// Moves back until Back is said, 16 moves at most. The app's name can
    /// come before it, where the cursor was at the top already. This only
    /// places the cursor; what is judged is said after it.
    func rewind() -> Bool {
      for _ in 0..<16 {
        let s = said { try voiceOver.moveBackward().utterance }
        if s == "Back Button" || s == "Flutter A11Y Techniques Back Button" { return true }
      }
      return false
    }

    for slug in Self.slugs {
      openPage(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      XCTAssertTrue(rewind(), "\(slug): the cursor did not reach Back")
      // Every stop after Back, to the one that is said again.
      var stops: [String] = []
      for _ in 0..<16 {
        let s = said { try voiceOver.moveForward().utterance }
        if s == stops.last { break }
        stops.append(s)
      }
      print("S07VO \(slug) | \(stops.joined(separator: " / "))")
      XCTAssertEqual(stops, Self.spoken(slug), slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
