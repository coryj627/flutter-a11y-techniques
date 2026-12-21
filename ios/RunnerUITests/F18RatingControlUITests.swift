// L3 (tree) and L4 (VoiceOver) for F18 Rating control on iOS.
// Spec: docs/specs/F18-rating-control.md.
//
// Flutter has no rating widget (FL-690). A Material slider is an adjustable
// element, which XCUITest reports as type Other with a label and a value;
// a radio button is a button whose selected state XCUITest reads
// (FL-047). Taps are placed from the control's own frame. bad-no-value is
// the same slider with an empty value.
//
// The keyboard is driven with app.typeKey, as F12's. XCUITest does not see
// where Flutter's keyboard focus is, so Tab's reach is shown by what an
// arrow key does after it: the example is opened afresh, Tab pressed n
// times and then the Right arrow, for n = 1, 2, ... until the rating
// changes. The count of changes is the positive control for every key.
import XCTest

final class F18RatingControlUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "F18"
  static let countLabel = "Changes"
  let app = XCUIApplication()

  static let sliders = ["good-slider", "bad-percent", "bad-unlabelled", "bad-no-value"]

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

  /// What each slider says for a rating of `n`: in stars, as a
  /// percentage (bad-percent), or nothing (bad-no-value).
  private func said(_ slug: String, _ n: Int) -> String {
    switch slug {
    case "bad-percent": return "\(n * 20)%"
    case "bad-no-value": return ""
    default: return "\(n) of 5 stars"
    }
  }

  private func label(_ slug: String) -> String { slug == "bad-unlabelled" ? "" : "Rating" }

  func testEverySliderHasItsLabelAndValueAndATapSetsIt() {
    for slug in Self.sliders {
      open(slug)
      let e = slider(slug)
      XCTAssertEqual(e.elementType, .other, slug)
      XCTAssertEqual(e.label, label(slug), slug)
      XCTAssertEqual(value(e), said(slug, 3), slug)
      XCTAssertTrue(e.isEnabled, slug)
      tap(e, along: 0.99)
      // The count is the positive control: for bad-no-value it is the
      // only sign the tap set the rating.
      expectCount(slug, 1)
      expect(slug, said(slug, 5)) { value(slider(slug)) }
      XCTAssertEqual(slider(slug).label, label(slug), slug)
    }
  }

  private static let tab = XCUIKeyboardKey.tab.rawValue
  private static let right = XCUIKeyboardKey.rightArrow.rawValue

  /// The count of changes of `slug`, read once; -1 if it does not read
  /// "Changes: N".
  private func count(_ slug: String) -> Int {
    Int(countElement(slug).label.replacingOccurrences(of: "Changes: ", with: "")) ?? -1
  }

  private func press(_ key: String) {
    app.typeKey(key, modifierFlags: [])
    usleep(700_000)
  }

  /// Opens `slug` afresh, then presses Tab n times and the Right arrow,
  /// for n = 1 to 6, until the count shows the rating changed; returns n,
  /// or nil if no number of Tabs reached the control.
  private func tabsToTheControl(_ slug: String) -> Int? {
    for n in 1...6 {
      open(slug)
      usleep(1_000_000)
      for _ in 0..<n { press(Self.tab) }
      press(Self.right)
      if count(slug) == 1 { return n }
    }
    return nil
  }

  func testTabReachesEachSliderAndTheArrowKeysMoveItAStar() {
    for slug in Self.sliders {
      let tabs = tabsToTheControl(slug)
      XCTAssertNotNil(tabs, "\(slug): Tab reaches the slider")
      guard tabs != nil else { continue }
      print("F18KEYS \(slug) | Tabs to the slider: \(tabs!)")
      expect("\(slug) after Right", said(slug, 4)) { value(slider(slug)) }
      var changes = 1
      for (key, stars) in [(XCUIKeyboardKey.leftArrow, 3), (.upArrow, 4), (.downArrow, 3), (.downArrow, 2)] {
        press(key.rawValue)
        changes += 1
        expectCount(slug, changes)
        expect("\(slug) after \(key.rawValue)", said(slug, stars)) { value(slider(slug)) }
      }
    }
  }

  func testTabReachesTheCheckedRadioButtonAndTheArrowKeysMoveTheRating() {
    let tabs = tabsToTheControl("good-radio")
    XCTAssertNotNil(tabs, "good-radio: Tab reaches a radio button")
    guard tabs != nil else { return }
    print("F18KEYS good-radio | Tabs to the radio group: \(tabs!)")
    func selected() -> [Int] { (1...5).filter { option("good-radio", $0).isSelected } }
    func waitSelected(_ n: Int, _ what: String) {
      let deadline = Date().addingTimeInterval(5)
      while selected() != [n] && Date() < deadline { usleep(100_000) }
      XCTAssertEqual(selected(), [n], what)
    }
    // The first Right after Tab moved the rating from the checked "3
    // stars", the Tab stop, to 4.
    waitSelected(4, "after Tab and Right")
    var changes = 1
    for (key, stars) in [(XCUIKeyboardKey.rightArrow, 5), (.leftArrow, 4), (.upArrow, 3), (.downArrow, 4)] {
      press(key.rawValue)
      changes += 1
      expectCount("good-radio", changes)
      waitSelected(stars, "after \(key.rawValue)")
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

  func testBadNoValueSaysNoRatingBeforeOrAfterAChange() {
    open("bad-no-value")
    func check(_ moment: String) {
      XCTAssertEqual(slider("bad-no-value").label, "Rating", moment)
      XCTAssertEqual(value(slider("bad-no-value")), "", moment)
      XCTAssertEqual(app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'star' AND NOT (label BEGINSWITH 'Defect')")).count, 0, moment)
    }
    check("before")
    // The positive control: the tap reaches the app, which the count shows.
    tap(slider("bad-no-value"), along: 0.99)
    expectCount("bad-no-value", 1)
    check("after")
  }

  // L4. With VoiceOver on, a tap moves its cursor to the control, which it
  // reads (on a radio button, "3 stars"). On a slider, app.swipeUp() and
  // then app.swipeDown() are VoiceOver's adjust gestures with the cursor on
  // an adjustable element (measured in F11), and what VoiceOver says after
  // each is read with its cursor kept there; on a radio button, the cursor
  // is moved to the option one star up and a double tap on that option
  // activates it. Then the cursor moves back and forward again, to read
  // the control after the change.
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
    try skipWhereVoiceOverTestsAreOff()
    let voiceOver = XCUIDevice.shared.voiceOverService
    func said(_ read: () throws -> String) -> String {
      VoiceOverWalk.normalized((try? read()) ?? VoiceOverWalk.silent)
    }
    for slug in ["good-slider", "bad-percent", "bad-unlabelled", "bad-no-value", "good-radio"] {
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
        app.swipeDown()
        sleep(3)
        heard.change.append(said { try voiceOver.currentSpeech().utterance })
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
      XCTAssertEqual(heard.change, ["4 of 5 stars", "3 of 5 stars"], slug)
      XCTAssertTrue(Self.adjustable("Rating 3 of 5 stars").contains(heard.again), "\(slug): \(heard.again)")
      expectCount(slug, 2)
    case "bad-percent":
      XCTAssertTrue(Self.adjustable("Rating 60%").contains(heard.on), "\(slug): \(heard.on)")
      XCTAssertEqual(heard.change, ["80%", "60%"], slug)
      XCTAssertTrue(Self.adjustable("Rating 60%").contains(heard.again), "\(slug): \(heard.again)")
      expectCount(slug, 2)
    case "bad-unlabelled":
      XCTAssertTrue(Self.adjustable("3 of 5 stars").contains(heard.on), "\(slug): \(heard.on)")
      XCTAssertEqual(heard.change, ["4 of 5 stars", "3 of 5 stars"], slug)
      XCTAssertTrue(Self.adjustable("3 of 5 stars").contains(heard.again), "\(slug): \(heard.again)")
      expectCount(slug, 2)
    case "bad-no-value":
      // The defect: the name and the role, and no value, before and after
      // the changes, which the count shows were made. After each adjust
      // gesture VoiceOver's current speech is an empty utterance (F18
      // recording, 2026-12-19): the empty value, said. Not "no speech",
      // which is an error reading it.
      XCTAssertTrue(Self.adjustable("Rating").contains(heard.on), "\(slug): \(heard.on)")
      XCTAssertEqual(heard.change, ["", ""], slug)
      XCTAssertTrue(Self.adjustable("Rating").contains(heard.again), "\(slug): \(heard.again)")
      expectCount(slug, 2)
    case "good-radio":
      // A radio button is a button for VoiceOver (FL-047): "selected" before
      // the chosen one, "Not selected" as the hint of the others.
      XCTAssertEqual(heard.on, "selected 3 stars Button", slug)
      XCTAssertEqual(heard.change, ["4 stars Button Not selected"], slug)
      XCTAssertEqual(heard.again, "selected 4 stars Button", slug)
      expectCount(slug, 1)
    default:
      XCTFail("no expectations for \(slug)")
    }
  }
}
