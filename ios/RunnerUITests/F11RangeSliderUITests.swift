// L3 (tree) and L4 (VoiceOver) for F11 Multi-thumb (range) slider on iOS.
// Spec: docs/specs/F11-range-slider.md.
//
// Each thumb of a Flutter RangeSlider is an adjustable element, which
// XCUITest reports as type Other with a value and, in Flutter 3.47.5, an
// empty label (FL-620). XCUITest cannot send the adjust gesture or read
// traits, so the values are set by tapping, and "adjustable" is checked in
// what VoiceOver says. The keyboard is checked with a hardware keyboard's
// Tab and arrow keys.
import XCTest

final class F11RangeSliderUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "F11"
  static let countLabel = "Changes"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = true
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: countElement(slug), file: file, line: line)
  }

  private func range(_ slug: String) -> XCUIElement { element("f11-\(slug)-range") }

  /// The thumbs: the elements with a value of a price or a percentage, in
  /// the order XCUITest lists them, the start thumb first.
  private func thumbs() -> [XCUIElement] {
    app.descendants(matching: .other).allElementsBoundByIndex.filter { e in
      let value = e.value as? String ?? ""
      return value.hasPrefix("$") || value.hasSuffix("%")
    }
  }

  private func values() -> [String] { thumbs().map { $0.value as? String ?? "" } }

  private func expectValues(_ expected: [String], _ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    let deadline = Date().addingTimeInterval(5)
    while values() != expected && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(values(), expected, slug, file: file, line: line)
  }

  /// A point on the track at `along` of the range slider's width, at the
  /// height of the thumbs.
  private func trackPoint(_ slug: String, _ along: CGFloat) -> XCUICoordinate {
    let frame = range(slug).frame
    let y = thumbs().first?.frame.midY ?? frame.maxY - 24
    return app.coordinate(withNormalizedOffset: .zero)
      .withOffset(CGVector(dx: frame.minX + frame.width * along, dy: y))
  }

  private let twoThumbs: [(slug: String, values: [String])] = [
    ("good-material", ["$200", "$600"]),
    ("bad-percent-value", ["20%", "60%"]),
  ]

  func testEachThumbHasAValueAndNoName() {
    for example in twoThumbs {
      open(example.slug)
      XCTAssertEqual(range(example.slug).label, "Price", example.slug)
      let found = thumbs()
      XCTAssertEqual(found.count, 2, example.slug)
      XCTAssertEqual(values(), example.values, example.slug)
      for (i, thumb) in found.enumerated() {
        // FL-620: no name. Written to fail when Flutter gives one.
        XCTAssertEqual(thumb.label, "", "\(example.slug) thumb \(i)")
        XCTAssertEqual(thumb.elementType, .other, "\(example.slug) thumb \(i)")
        XCTAssertTrue(thumb.isEnabled, "\(example.slug) thumb \(i)")
        // Each thumb's frame is a 48-point square around it.
        XCTAssertEqual(thumb.frame.width, 48, accuracy: 0.5, "\(example.slug) thumb \(i)")
      }
      XCTAssertEqual(app.sliders.count, 0, example.slug)
    }
  }

  func testATapOnTheTrackMovesTheNearerThumb() {
    open("good-material")
    trackPoint("good-material", 0.97).tap()
    expectCount("good-material", 1)
    expectValues(["$200", "$1000"], "good-material")
    trackPoint("good-material", 0.1).tap()
    expectCount("good-material", 2)
    XCTAssertEqual(values().last, "$1000")
    XCTAssertNotEqual(values().first, "$200")
  }

  /// FL-621 with a hardware keyboard: no key moves a thumb. Left from a
  /// thumb takes focus to Back, which shows that the keys arrive.
  func testTheKeysMoveNoThumb() {
    open("good-material")
    // From the screen's start, Tab reaches Back, then the start thumb, then
    // the end thumb (widget test). What has focus is not exposed to
    // XCUITest; the values and the count are what is read here.
    for key in [XCUIKeyboardKey.rightArrow, .upArrow, .leftArrow, .downArrow, .home, .end, .pageUp, .pageDown] {
      for tabs in 2...3 {
        open("good-material")
        for _ in 0..<tabs { app.typeKey(.tab, modifierFlags: []) }
        usleep(500_000)
        app.typeKey(key, modifierFlags: [])
        usleep(700_000)
        XCTAssertEqual(values(), ["$200", "$600"], "\(key.rawValue) after \(tabs) Tabs")
        expectCount("good-material", 0)
      }
    }
    // The positive control, through the same keys in the same launch
    // sequence: from either thumb, Left takes focus to Back, and Space
    // then presses Back, which leaves the example.
    for tabs in 2...3 {
      open("good-material")
      for _ in 0..<tabs { app.typeKey(.tab, modifierFlags: []) }
      usleep(500_000)
      app.typeKey(.leftArrow, modifierFlags: [])
      usleep(500_000)
      app.typeKey(.space, modifierFlags: [])
      let gone = NSPredicate(format: "exists == false")
      let left = XCTNSPredicateExpectation(predicate: gone, object: countElement("good-material"))
      XCTAssertEqual(XCTWaiter().wait(for: [left], timeout: 5), .completed, "Left then Space after \(tabs) Tabs leaves the example")
    }
  }

  // Each bad example is asserted to have its named defect.

  func testBadMergedIsOneElementWithTheStartValue() {
    open("bad-merged")
    let merged = range("bad-merged")
    XCTAssertEqual(merged.label, "Price")
    XCTAssertEqual(merged.value as? String, "$200")
    XCTAssertEqual(values(), ["$200"])
    // The end thumb is there: a tap moves it, and no element reads it.
    trackPoint("bad-merged", 0.97).tap()
    expectCount("bad-merged", 1)
    XCTAssertEqual(merged.value as? String, "$200")
    XCTAssertEqual(values(), ["$200"])
  }

  func testBadPercentValueReadsPercentages() {
    open("bad-percent-value")
    XCTAssertEqual(values(), ["20%", "60%"])
  }

  // L4. Everything VoiceOver says between the "Example" heading and the
  // change count. XCUIVoiceOverService returns at most the first 64
  // characters of an utterance; `adjustable` cuts the expected text the
  // same way.
  private static func adjustable(_ text: String) -> String {
    let whole = "\(text) adjustable Swipe up or down with one finger to adjust the value."
    return String(whole.prefix(64)).trimmingCharacters(in: .whitespaces)
  }

  private let speech: [(slug: String, content: [String])] = [
    ("good-material", ["Price", adjustable("$200"), adjustable("$600")]),
    // Bad examples: the defect must be audible where it can be.
    ("bad-merged", [adjustable("Price $200")]),
    ("bad-percent-value", ["Price", adjustable("20%"), adjustable("60%")]),
  ]

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in speech {
      open(example.slug)
      let spoken = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Changes:")
      let content = Self.exampleContent(spoken)
      print("F11VO \(example.slug) | \((content ?? spoken).joined(separator: " / "))")
      XCTAssertNotNil(content, "\(example.slug): the walk did not run from the heading to the count: \(spoken)")
      XCTAssertEqual(content, example.content, example.slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
