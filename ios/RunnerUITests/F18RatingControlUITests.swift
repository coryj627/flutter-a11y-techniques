// L3 (tree) and L4 (VoiceOver) for F18 Rating control on iOS.
// Spec: docs/specs/F18-rating-control.md.
//
// Flutter has no rating widget (FL-690). A Material slider is an adjustable
// element, which XCUITest reports as type Other with a label and a value;
// a radio button is a button whose selected state XCUITest reads
// (FL-047). Taps are placed from the control's own frame. The keyboard is
// not checked on iOS.
import XCTest

final class F18RatingControlUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "F18"
  static let countLabel = "Changes"
  let app = XCUIApplication()

  static let sliders = ["good-slider", "bad-percent", "bad-unlabelled"]

  override func setUp() {
    continueAfterFailure = true
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: countElement(slug), file: file, line: line)
  }

  private func slider(_ slug: String) -> XCUIElement { element("f18-\(slug)-rating") }

  private func option(_ slug: String, _ n: Int) -> XCUIElement { element("f18-\(slug)-\(n)") }

  private func stars(_ n: Int) -> String { n == 1 ? "1 star" : "\(n) stars" }

  private func value(_ e: XCUIElement) -> String { e.value as? String ?? "" }

  private func expect(_ what: String, _ expected: String, _ read: () -> String,
                      file: StaticString = #filePath, line: UInt = #line) {
    let deadline = Date().addingTimeInterval(5)
    while read() != expected && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(read(), expected, what, file: file, line: line)
  }

  /// Taps `e` at `along` of its own frame's width, halfway down it, through
  /// the app's coordinates: a tap through the element's own coordinate
  /// took five seconds to send and did not reach Flutter in the first run.
  /// A slider's track is halfway down its frame: the slider alone in
  /// bad-unlabelled, and in the others the text above it and the value
  /// below it, the same height, merged in.
  private func point(_ e: XCUIElement, along: CGFloat = 0.5) -> XCUICoordinate {
    let frame = e.frame
    return app.coordinate(withNormalizedOffset: .zero)
      .withOffset(CGVector(dx: frame.minX + frame.width * along, dy: frame.midY))
  }

  private func tap(_ e: XCUIElement, along: CGFloat = 0.5) { point(e, along: along).tap() }

  // slug -> (label, value at the start).
  private let start: [(slug: String, label: String, value: String)] = [
    ("good-slider", "Rating", "3 of 5 stars"),
    ("bad-percent", "Rating", "60%"),
    ("bad-unlabelled", "", "3 of 5 stars"),
  ]

  func testEverySliderHasItsLabelAndValueAndATapSetsIt() {
    for example in start {
      open(example.slug)
      let e = slider(example.slug)
      XCTAssertEqual(e.elementType, .other, example.slug)
      XCTAssertEqual(e.label, example.label, example.slug)
      XCTAssertEqual(value(e), example.value, example.slug)
      XCTAssertTrue(e.isEnabled, example.slug)
      tap(e, along: 0.99)
      expect(example.slug, example.slug == "bad-percent" ? "100%" : "5 of 5 stars") { value(slider(example.slug)) }
      expectCount(example.slug, 1)
    }
  }

  func testGoodRadioHasFiveNamedOptionsAndATapChoosesOne() {
    open("good-radio")
    for n in 1...5 {
      let e = option("good-radio", n)
      XCTAssertEqual(e.elementType, .button, "option \(n)")
      XCTAssertEqual(e.label, stars(n), "option \(n)")
      XCTAssertEqual(e.isSelected, n == 3, "option \(n)")
    }
    tap(option("good-radio", 4))
    expectCount("good-radio", 1)
    let deadline = Date().addingTimeInterval(5)
    while !option("good-radio", 4).isSelected && Date() < deadline { usleep(100_000) }
    for n in 1...5 { XCTAssertEqual(option("good-radio", n).isSelected, n == 4, "option \(n) after the tap") }
  }

  // Each bad example is asserted to have its named defect.

  func testBadUnlabelledHasTheTextApart() {
    open("bad-unlabelled")
    XCTAssertEqual(slider("bad-unlabelled").label, "")
    XCTAssertTrue(app.staticTexts["Rating"].exists)
  }

  func testBadNoValueStarsAreButtonsWithNoStateBeforeAndAfterATap() {
    open("bad-no-value")
    func check(_ moment: String) {
      for n in 1...5 {
        let e = option("bad-no-value", n)
        XCTAssertEqual(e.elementType, .button, "\(moment) star \(n)")
        XCTAssertEqual(e.label, stars(n), "\(moment) star \(n)")
        XCTAssertFalse(e.isSelected, "\(moment) star \(n)")
        XCTAssertEqual(value(e), "", "\(moment) star \(n)")
      }
    }
    check("before")
    // The positive control: the tap reaches the app, which the count shows.
    tap(option("bad-no-value", 4))
    expectCount("bad-no-value", 1)
    check("after")
  }

  // L4. With VoiceOver on, a tap moves its cursor to the control, which it
  // reads (on a radio button or a star, "3 stars"). On a slider, app.swipeUp() is VoiceOver's adjust gesture with
  // the cursor on an adjustable element (measured in F11); on a radio button
  // or a star, the cursor is moved to the option one star up and a double
  // tap on that option activates it. Then the cursor moves back and forward again,
  // to read the control after the change.
  private static func adjustable(_ text: String) -> [String] {
    let whole = "\(text) adjustable Swipe up or down with one finger to adjust the value."
    // Xcode 27.2 returns the whole utterance; older ones its first 64
    // characters.
    return [whole, String(whole.prefix(64)).trimmingCharacters(in: .whitespaces)]
  }

  private struct Heard {
    var on = ""
    var change: [String] = []
    var again = ""
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func said(_ read: () throws -> String) -> String {
      VoiceOverWalk.normalized((try? read()) ?? VoiceOverWalk.silent)
    }
    for slug in ["good-slider", "bad-percent", "bad-unlabelled", "good-radio", "bad-no-value"] {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      var heard = Heard()
      let isSlider = Self.sliders.contains(slug)
      let target = isSlider ? slider(slug) : option(slug, 3)
      tap(target)
      sleep(2)
      heard.on = said { try voiceOver.currentSpeech().utterance }
      if isSlider {
        app.swipeUp()
        sleep(3)
        heard.change = [said { try voiceOver.currentSpeech().utterance }]
      } else {
        // The option one star up, then a double tap on it. What VoiceOver
        // says right after the double tap is not read: in the F18 probe the
        // current speech was still the move's. The new state is read when
        // the cursor comes back to the option.
        heard.change = [said { try voiceOver.moveForward().utterance }]
        // With VoiceOver on, a double tap activates the element under its
        // cursor; it is placed on that option's own frame, as in the probe.
        point(option(slug, 4)).doubleTap()
        sleep(3)
      }
      _ = said { try voiceOver.moveBackward().utterance }
      heard.again = said { try voiceOver.moveForward().utterance }
      try voiceOver.disable()
      print("F18VO \(slug) | on: \(heard.on) / change: \(heard.change.joined(separator: " / ")) / again: \(heard.again)")
      check(slug, heard)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }

  private func check(_ slug: String, _ heard: Heard) {
    switch slug {
    case "good-slider":
      XCTAssertTrue(Self.adjustable("Rating 3 of 5 stars").contains(heard.on), "\(slug): \(heard.on)")
      XCTAssertEqual(heard.change, ["4 of 5 stars"], slug)
      XCTAssertTrue(Self.adjustable("Rating 4 of 5 stars").contains(heard.again), "\(slug): \(heard.again)")
      expectCount(slug, 1)
    case "bad-percent":
      XCTAssertTrue(Self.adjustable("Rating 60%").contains(heard.on), "\(slug): \(heard.on)")
      XCTAssertEqual(heard.change, ["80%"], slug)
      XCTAssertTrue(Self.adjustable("Rating 80%").contains(heard.again), "\(slug): \(heard.again)")
      expectCount(slug, 1)
    case "bad-unlabelled":
      XCTAssertTrue(Self.adjustable("3 of 5 stars").contains(heard.on), "\(slug): \(heard.on)")
      XCTAssertEqual(heard.change, ["4 of 5 stars"], slug)
      XCTAssertTrue(Self.adjustable("4 of 5 stars").contains(heard.again), "\(slug): \(heard.again)")
      expectCount(slug, 1)
    case "good-radio":
      // A radio button is a button for VoiceOver (FL-047): "selected" before
      // the chosen one, "Not selected" as the hint of the others.
      XCTAssertEqual(heard.on, "selected 3 stars Button", slug)
      XCTAssertEqual(heard.change, ["4 stars Button Not selected"], slug)
      XCTAssertEqual(heard.again, "selected 4 stars Button", slug)
      expectCount(slug, 1)
    case "bad-no-value":
      // The defect: no state is said, before or after the change.
      XCTAssertEqual(heard.on, "3 stars Button", slug)
      XCTAssertEqual(heard.change, ["4 stars Button"], slug)
      XCTAssertEqual(heard.again, "4 stars Button", slug)
      expectCount(slug, 1)
    default:
      XCTFail("no expectations for \(slug)")
    }
  }
}
