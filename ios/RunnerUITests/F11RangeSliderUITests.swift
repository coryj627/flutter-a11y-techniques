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

  /// Where `value` (0 to 1 of the range) is on the track: x on the screen,
  /// and y as an offset from the top of the change count, which is just
  /// below the slider in every example. Found on good-material from its
  /// two thumbs at $200 and $600 (0.2 and 0.6): each thumb's element is a
  /// square round its centre. The range element's own frame is wider than
  /// the track, so it cannot place a tap, and the text above the example
  /// differs between examples, so a y on the screen would not serve
  /// bad-merged, whose one element does not show where its thumbs are.
  private func trackPoint(_ value: CGFloat, file: StaticString = #filePath, line: UInt = #line) -> CGPoint {
    open("good-material", file: file, line: line)
    let found = thumbs()
    XCTAssertEqual(values(), ["$200", "$600"], "where the track is measured", file: file, line: line)
    guard found.count == 2 else { return .zero }
    let start = found[0].frame, end = found[1].frame
    let perUnit = (end.midX - start.midX) / 0.4
    return CGPoint(x: start.midX + (value - 0.2) * perUnit,
                   y: start.midY - countElement("good-material").frame.minY)
  }

  /// Taps `point` from trackPoint on `slug`'s track.
  private func tap(_ point: CGPoint, on slug: String) {
    let y = countElement(slug).frame.minY + point.y
    app.coordinate(withNormalizedOffset: .zero)
      .withOffset(CGVector(dx: point.x, dy: y)).tap()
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
    // Near each end, past the last step's midpoint: 0.99 and 0.01 of the
    // range, which has 20 steps.
    let nearEnd = trackPoint(0.99), nearStart = trackPoint(0.01)
    open("good-material")
    tap(nearEnd, on: "good-material")
    expectCount("good-material", 1)
    expectValues(["$200", "$1000"], "good-material")
    tap(nearStart, on: "good-material")
    expectCount("good-material", 2)
    expectValues(["$0", "$1000"], "good-material")
  }

  /// FL-621 with a hardware keyboard: no key moves a thumb. Up from a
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
    // sequence: from either thumb, Up takes focus to Back, the control
    // above, and Space then presses Back, which leaves the example. (Left
    // then Space on the end thumb did not press Back in the first run.)
    for tabs in 2...3 {
      open("good-material")
      for _ in 0..<tabs { app.typeKey(.tab, modifierFlags: []) }
      usleep(500_000)
      app.typeKey(.upArrow, modifierFlags: [])
      usleep(500_000)
      app.typeKey(.space, modifierFlags: [])
      let gone = NSPredicate(format: "exists == false")
      let left = XCTNSPredicateExpectation(predicate: gone, object: countElement("good-material"))
      XCTAssertEqual(XCTWaiter().wait(for: [left], timeout: 5), .completed, "Up then Space after \(tabs) Tabs leaves the example")
    }
  }

  // Each bad example is asserted to have its named defect.

  func testBadMergedIsOneElementWithTheStartValue() {
    let nearEnd = trackPoint(0.99)
    open("bad-merged")
    let merged = range("bad-merged")
    XCTAssertEqual(merged.label, "Price")
    XCTAssertEqual(merged.value as? String, "$200")
    XCTAssertEqual(values(), ["$200"])
    // The end thumb is there: a tap moves it, and no element reads it.
    tap(nearEnd, on: "bad-merged")
    expectCount("bad-merged", 1)
    XCTAssertEqual(merged.value as? String, "$200")
    XCTAssertEqual(values(), ["$200"])
  }

  func testBadPercentValueReadsPercentages() {
    open("bad-percent-value")
    XCTAssertEqual(values(), ["20%", "60%"])
  }

  // L4. Everything VoiceOver says between the "Example" heading and the
  // change count. With Xcode 27.1, XCUIVoiceOverService returned at most
  // the first 64 characters of an utterance (F10's transcript); with Xcode
  // 27.2 it returns the whole utterance (F11's). Each utterance must be the
  // whole expected text, or exactly its first 64 characters.
  private static func adjustable(_ text: String) -> String {
    "\(text) adjustable Swipe up or down with one finger to adjust the value."
  }

  private static func matches(_ spoken: [String], _ expected: [String]) -> Bool {
    spoken.count == expected.count && zip(spoken, expected).allSatisfy { said, whole in
      said == whole || said == String(whole.prefix(64)).trimmingCharacters(in: .whitespaces)
    }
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
    try skipWhereVoiceOverTestsAreOff()
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in speech {
      open(example.slug)
      let spoken = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Changes:")
      let content = Self.exampleContent(spoken)
      print("F11VO \(example.slug) | \((content ?? spoken).joined(separator: " / "))")
      XCTAssertNotNil(content, "\(example.slug): the walk did not run from the heading to the count: \(spoken)")
      XCTAssertTrue(Self.matches(content ?? [], example.content), "\(example.slug): \(content ?? []) is not \(example.content)")
    }
    // Adjusting: with VoiceOver's cursor on each thumb of good-material in
    // turn, a one-finger swipe up and then down, VoiceOver's adjust
    // gesture, which XCUITest sends as a swipe while VoiceOver is on (the
    // F11 probe, docs/evidence/probes/f11/ios-adjust.txt), moves that thumb
    // one step up and back, and not the other. The example is opened again
    // for each thumb: after an adjust the count's live announcement takes
    // the next move's utterance. What VoiceOver said last after each swipe
    // is printed for the transcript.
    let start = ["$200", "$600"], up = [["$250", "$600"], ["$200", "$650"]]
    for i in 0..<2 {
      open("good-material")
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      var on = ""
      for _ in 0..<20 {
        on = VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? "")
        if on.hasPrefix(start[i]) { break }
      }
      XCTAssertTrue(on.hasPrefix("\(start[i]) adjustable"), "VoiceOver's cursor reached thumb \(i): \(on)")
      app.swipeUp()
      expectValues(up[i], "a swipe up on thumb \(i) with VoiceOver")
      expectCount("good-material", 1)
      let afterUp = VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? "(no speech)")
      app.swipeDown()
      expectValues(start, "a swipe down on thumb \(i) with VoiceOver")
      expectCount("good-material", 2)
      let afterDown = VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? "(no speech)")
      try voiceOver.disable()
      print("F11VO good-material-thumb\(i)-adjust | on the thumb: \(on) / after a swipe up: \(afterUp) / after a swipe down: \(afterDown)")
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
