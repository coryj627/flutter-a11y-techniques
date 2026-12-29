// L3 (tree, keyboard) and L4 (VoiceOver) for I16 Breadcrumb on iOS.
// Spec: docs/specs/I16-breadcrumb.md.
//
// Each example is a button that opens a shop of three pages at the deepest
// one, Watering cans, with Garden and Home under it. XCUITest cannot read
// Flutter's keyboard focus: the keyboard test shows where it is by the page
// that Enter or Space then opens.
import XCTest

final class I16BreadcrumbUITests: XCTestCase, TechniqueUITest {
  static let technique = "I16"
  let app = XCUIApplication()

  static let slugs = ["good-material", "good-cupertino", "bad-current-looks-only", "bad-no-landmark"]
  static let pages = ["Home", "Garden", "Watering cans"]
  static let texts = ["Everything for a small garden.", "Tools, pots and seeds.", "Three cans are in stock."]

  override func setUp() {
    continueAfterFailure = true
  }

  /// Waits up to 5 seconds for the page `i` of the shop, and no other.
  private func shows(_ i: Int) -> Bool {
    let deadline = Date().addingTimeInterval(5)
    repeat {
      if Self.texts.indices.allSatisfy({ element(labelled: Self.texts[$0]).exists == ($0 == i) }) {
        // The page's own animation.
        usleep(700_000)
        return true
      }
      usleep(100_000)
    } while Date() < deadline
    return false
  }

  /// Whether a tap was lost in this test already. XCTest makes a new instance
  /// for each test.
  private var tapLostBefore = false

  /// Opens the example and its shop, at the deepest page.
  ///
  /// On CI's iOS simulator a tap is now and then lost
  /// (docs/evidence/probes/ios-lost-input/README.md). In run 52347231973 the
  /// first tap of a test here was: the recording shows the button pressed and
  /// the press cancelled 0.05 s later. So one tap in the whole test may
  /// do nothing, with the example's own screen still shown: the example is
  /// opened again from the start, where one tap must do. An example that
  /// ignores its first tap each time fails there, as does a second tap lost in
  /// the test. The lost tap prints an I16TAP line, so that it can be counted.
  private func openShop(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    var opened = tapOpensShop(slug, file: file, line: line)
    if !opened, !tapLostBefore, element("i16-\(slug)-open").exists {
      print("I16TAP \(slug): the tap on the example's button did nothing; opening the example again")
      tapLostBefore = true
      opened = tapOpensShop(slug, file: file, line: line)
    }
    XCTAssertTrue(opened, "\(slug): the shop opened at Watering cans", file: file, line: line)
  }

  /// Opens the example and taps its button once: whether its shop is shown.
  private func tapOpensShop(_ slug: String, file: StaticString, line: UInt) -> Bool {
    open(slug, waitingFor: element("i16-\(slug)-open"), settle: 500_000, file: file, line: line)
    element("i16-\(slug)-open").tap()
    return shows(2)
  }

  /// Every element with a label, but the window and the app, in the tree's
  /// order: whether it is a button, and its label.
  private func screen() -> [String] {
    guard let root = try? app.snapshot() else { return ["(no snapshot)"] }
    var out: [String] = []
    func walk(_ s: XCUIElementSnapshot) {
      if s.elementType != .window && s.elementType != .application && !s.label.isEmpty {
        out.append((s.elementType == .button ? "button " : "") + s.label + (s.isSelected ? " selected" : ""))
      }
      for c in s.children { walk(c) }
    }
    walk(root)
    return out
  }

  static func expected(_ slug: String, _ i: Int) -> [String] {
    var trail: [String] = []
    // Separators are not in the tree. The top page has no trail.
    if i > 0 {
      // The defect of bad-no-landmark: the name is nowhere.
      if slug != "bad-no-landmark" { trail.append("Breadcrumb") }
      trail += pages.prefix(i).map { "button \($0)" }
      trail.append((slug == "bad-current-looks-only" ? "button " : "") + pages[i])
    }
    return ["button Back", pages[i]] + trail + [texts[i]]
  }

  func testEachPageInTheTreesOrder() {
    for slug in Self.slugs {
      openShop(slug)
      for i in [2, 1, 0] {
        if i < 2 {
          app.buttons[Self.pages[i]].tap()
          XCTAssertTrue(shows(i), "\(slug): \(Self.pages[i]) opened")
        }
        XCTAssertEqual(screen(), Self.expected(slug, i), "\(slug), \(Self.pages[i])")
      }
    }
  }

  /// Whether the example's own screen, with its button, is shown again.
  private func exampleIsBack(_ slug: String) -> Bool {
    element("i16-\(slug)-open").waitForExistence(timeout: 5)
  }

  /// Opens the shop again from the example's own screen.
  private func reopenShop(_ slug: String) {
    // The screen's own animation.
    usleep(700_000)
    element("i16-\(slug)-open").tap()
    XCTAssertTrue(shows(2), "\(slug): the shop opened again at Watering cans")
  }

  /// A crumb opens a page once: Back then goes to the one above it, not to
  /// a second copy.
  func testBackAfterACrumbGoesUpTheTrail() {
    for slug in Self.slugs {
      openShop(slug)
      app.buttons["Garden"].tap()
      XCTAssertTrue(shows(1), "\(slug): Garden opened")
      app.buttons["Back"].tap()
      XCTAssertTrue(shows(0), "\(slug): Back from Garden")
      app.buttons["Back"].tap()
      XCTAssertTrue(exampleIsBack(slug), "\(slug): Back leaves the shop")
      // From the deepest page straight to the top.
      reopenShop(slug)
      app.buttons["Home"].tap()
      XCTAssertTrue(shows(0), "\(slug): Home opened")
      app.buttons["Back"].tap()
      XCTAssertTrue(exampleIsBack(slug), "\(slug): Back from Home leaves the shop")
    }
  }

  func testTheCurrentPagesCrumbOpensNothing() {
    let slug = "bad-current-looks-only"
    openShop(slug)
    app.buttons["Watering cans"].tap()
    usleep(1_500_000)
    XCTAssertTrue(shows(2), "still on Watering cans")
    // Back at once: a second copy of the page would look the same, and any
    // other crumb would close it unseen.
    app.buttons["Back"].tap()
    XCTAssertTrue(shows(1), "Back goes to Garden")
    app.buttons["Back"].tap()
    XCTAssertTrue(shows(0), "Back goes to Home")
    app.buttons["Back"].tap()
    XCTAssertTrue(exampleIsBack(slug), "Back leaves the shop")
    // The control, in a fresh shop: a tap on another crumb does open its
    // page.
    reopenShop(slug)
    app.buttons["Garden"].tap()
    XCTAssertTrue(shows(1), "Garden opened")
  }

  private func key(_ k: String) {
    app.typeKey(k, modifierFlags: [])
    usleep(900_000)
  }

  private let tab = XCUIKeyboardKey.tab.rawValue

  /// From the opened shop: Back is the first stop, Home the second and
  /// Garden the third, which Enter opens. In a second launch Tab goes the
  /// whole round and on to Home, which Space opens: so nothing else on the
  /// page is a stop, the landmark and the current page as text included.
  func testTabStopsOnEachCrumbAndEnterAndSpaceOpenIt() {
    for slug in Self.slugs {
      openShop(slug)
      for _ in 0..<3 { key(tab) }
      XCTAssertTrue(shows(2), "\(slug): Tab opens nothing")
      key("\n")
      XCTAssertTrue(shows(1), "\(slug): Enter on Garden")

      openShop(slug)
      let round = slug == "bad-current-looks-only" ? 4 : 3
      for _ in 0..<(round + 2) { key(tab) }
      XCTAssertTrue(shows(2), "\(slug): Tab opens nothing")
      key(" ")
      XCTAssertTrue(shows(0), "\(slug): once round, then Space on Home")
    }
  }

  // L4. The deepest page of each example's shop, every stop after Back to
  // the last, all whole utterances. VoiceOver says the landmark's name as a
  // stop of its own and nothing of its role (FL-019), and nothing about the
  // list (FL-310).
  static func spoken(_ slug: String) -> [String] {
    ["Watering cans Heading"]
      // The defect: nothing says that this is a breadcrumb trail.
      + (slug == "bad-no-landmark" ? [] : ["Breadcrumb"])
      + ["Home Button", "Garden Button"]
      // The defect: the current page is one more button.
      + [slug == "bad-current-looks-only" ? "Watering cans Button" : "Watering cans"]
      + ["Three cans are in stock."]
  }

  func testWhatIsExpectedOfEachExample() {
    let good = ["Watering cans Heading", "Breadcrumb", "Home Button", "Garden Button", "Watering cans", "Three cans are in stock."]
    XCTAssertEqual(Self.spoken("good-material"), good)
    XCTAssertEqual(Self.spoken("good-cupertino"), good)
    XCTAssertEqual(Self.spoken("bad-current-looks-only"), good.enumerated().map { $0 == 4 ? "\($1) Button" : $1 })
    XCTAssertEqual(Self.spoken("bad-no-landmark"), good.filter { $0 != "Breadcrumb" })
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func said(_ move: () throws -> String) -> String {
      VoiceOverWalk.normalized((try? move()) ?? VoiceOverWalk.silent)
    }
    /// Moves back until Back is said, 12 moves at most. The app's name can
    /// come before it, where the cursor was at the top already. This only
    /// places the cursor; what is judged is said after it.
    func rewind() -> Bool {
      for _ in 0..<12 {
        let s = said { try voiceOver.moveBackward().utterance }
        if s == "Back Button" || s == "Flutter A11Y Techniques Back Button" { return true }
      }
      return false
    }

    for slug in Self.slugs {
      openShop(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      XCTAssertTrue(rewind(), "\(slug): the cursor did not reach Back")
      // Every stop after Back, to the one that is said again.
      var stops: [String] = []
      for _ in 0..<12 {
        let s = said { try voiceOver.moveForward().utterance }
        if s == stops.last { break }
        stops.append(s)
      }
      print("I16VO \(slug) | \(stops.joined(separator: " / "))")
      XCTAssertEqual(stops, Self.spoken(slug), slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
