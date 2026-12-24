// L3 (tree) and L4 (VoiceOver) for I07 Adjustable on iOS.
// Spec: docs/specs/I07-adjustable.md.
//
// A node with an increase or decrease action is an adjustable element,
// which XCUITest reports as type Other with a label and a value; it cannot
// read the adjustable trait. That is what VoiceOver says ("adjustable"),
// and what its adjust gestures need, so testVoiceOverSpeech is the proof of
// it. Taps are placed from the control's own frame.
//
// The keyboard is driven with app.typeKey, with no modifiers. XCUITest does
// not see where Flutter's keyboard focus is, so Tab's reach is shown by what
// a key does after n Tabs, with the example opened afresh for each n. The
// count of changes is the positive control for every key.
import XCTest

final class I07AdjustableUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "I07"
  static let countLabel = "Changes"
  let app = XCUIApplication()

  static let sliders = ["good-material", "good-cupertino", "bad-stuck-step", "bad-next-value"]
  static let cupertino = ["good-cupertino", "bad-no-adjust", "bad-next-value"]

  override func setUp() {
    continueAfterFailure = true
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: countElement(slug), file: file, line: line)
  }

  private func setting(_ slug: String) -> XCUIElement { element("i07-\(slug)-size") }

  private func button(_ slug: String, _ part: String) -> XCUIElement { element("i07-\(slug)-\(part)") }

  private func value(_ slug: String) -> String { setting(slug).value as? String ?? "" }

  private func expectValue(_ slug: String, _ expected: String, _ what: String = "",
                           file: StaticString = #filePath, line: UInt = #line) {
    let deadline = Date().addingTimeInterval(5)
    while value(slug) != expected && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(value(slug), expected, "\(slug) \(what)", file: file, line: line)
  }

  /// The point at `along` of the width of `e`'s own frame, halfway down
  /// it, through the app's coordinates (F18: a tap through the element's
  /// own coordinate did not reach Flutter). A slider's track is halfway
  /// down its frame, between the text above it and the value below it.
  private func point(_ e: XCUIElement, along: CGFloat = 0.5) -> XCUICoordinate {
    let frame = e.frame
    return app.coordinate(withNormalizedOffset: .zero)
      .withOffset(CGVector(dx: frame.minX + frame.width * along, dy: frame.midY))
  }

  func testEverySettingHasItsNameAndItsValueInWords() {
    for slug in Self.sliders + ["bad-no-adjust"] {
      open(slug)
      // bad-no-adjust's defect: text, as a Text widget is.
      XCTAssertEqual(setting(slug).elementType, slug == "bad-no-adjust" ? .staticText : .other, slug)
      XCTAssertEqual(setting(slug).label, "Text size", slug)
      XCTAssertEqual(value(slug), "Medium", slug)
      XCTAssertTrue(setting(slug).isEnabled, slug)
      // The visible value is not an element of its own.
      XCTAssertEqual(elements(labelled: "Medium").count, 0, slug)
    }
  }

  func testTheStepButtonsMoveTheSizeAndAreNamed() {
    for slug in Self.cupertino {
      open(slug)
      for (part, name) in [("smaller", "Smaller"), ("larger", "Larger")] {
        XCTAssertEqual(button(slug, part).elementType, .button, slug)
        XCTAssertEqual(button(slug, part).label, name, slug)
      }
      point(button(slug, "larger")).tap()
      expectCount(slug, 1)
      expectValue(slug, "Large", "after Larger")
      point(button(slug, "smaller")).tap()
      expectCount(slug, 2)
      expectValue(slug, "Medium", "after Smaller")
    }
  }

  private static let tab = XCUIKeyboardKey.tab.rawValue
  private static let space = XCUIKeyboardKey.space.rawValue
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

  /// Opens `slug` afresh and presses Tab `n` times.
  private func openAndTab(_ slug: String, _ n: Int) {
    open(slug)
    usleep(1_000_000)
    for _ in 0..<n { press(Self.tab) }
  }

  /// The first n of 1 to 5 for which n Tabs and then `key` change the
  /// size, with the example left as that leaves it; nil if there is none.
  private func tabsUntil(_ key: String, changes slug: String) -> Int? {
    for n in 1...5 {
      openAndTab(slug, n)
      press(key)
      let deadline = Date().addingTimeInterval(3)
      while count(slug) != 1 && Date() < deadline { usleep(100_000) }
      print("I07KEYS \(slug) | Tab x\(n), then the key: \(countElement(slug).label), \(value(slug))")
      if count(slug) == 1 { return n }
    }
    return nil
  }

  func testGoodMaterialTabReachesTheSliderAndEachArrowKeyIsOneSize() {
    let slug = "good-material"
    XCTAssertEqual(tabsUntil(Self.right, changes: slug), 2, "Tab reaches the slider after Back")
    expectValue(slug, "Large", "after Right")
    var changes = 1
    for (key, size) in [(XCUIKeyboardKey.leftArrow, "Medium"), (.upArrow, "Large"), (.downArrow, "Medium"),
                        (.downArrow, "Small")] {
      press(key.rawValue)
      changes += 1
      expectCount(slug, changes)
      expectValue(slug, size, "after \(key.rawValue)")
    }
  }

  /// The slider is between Back and Smaller, and takes no focus (FL-120):
  /// the first Tab is on Back, whose Space closes the example, the second
  /// on Smaller already, whose Space makes it Small, and the third on
  /// Larger.
  func testCupertinoTabGoesPastTheSliderToTheButtonsAndSpaceMovesTheSize() {
    for slug in Self.cupertino {
      openAndTab(slug, 1)
      press(Self.space)
      XCTAssertTrue(countElement(slug).waitForNonExistence(timeout: 5), "\(slug): the first Tab is on Back")
      openAndTab(slug, 2)
      press(Self.space)
      expectCount(slug, 1)
      expectValue(slug, "Small", "after Space on Smaller")
      openAndTab(slug, 3)
      press(Self.space)
      expectCount(slug, 1)
      expectValue(slug, "Large", "after Space on Larger")
    }
  }

  /// At Extra large, Larger is disabled, and focus goes to the control
  /// focused before it (FL-633), which the next Space presses. Written to
  /// fail when focus stays.
  func testGoodCupertinoAtTheEndFocusGoesToSmaller() {
    let slug = "good-cupertino"
    openAndTab(slug, 3)
    for (n, size) in [(1, "Large"), (2, "Extra large"), (3, "Large")] {
      press(Self.space)
      expectCount(slug, n)
      expectValue(slug, size, "after Space \(n)")
      // FL-001: Larger, disabled at Extra large, is still reported as
      // enabled. Written to fail when a CupertinoButton says so.
      if n == 2 { XCTAssertTrue(button(slug, "larger").isEnabled, "Larger at Extra large (FL-001)") }
    }
  }

  // Each bad example is asserted to have its named defect.

  /// The arrow keys here; VoiceOver's adjust gestures in
  /// testVoiceOverSpeech.
  func testBadStuckStepNoArrowKeyMovesItAndATapDoes() {
    let slug = "bad-stuck-step"
    // Two Tabs reach the slider, as in good-material, the same screen but
    // for the step.
    openAndTab(slug, 2)
    for key in [XCUIKeyboardKey.rightArrow, .rightArrow, .leftArrow, .upArrow, .downArrow] {
      press(key.rawValue)
      sleep(3)
      XCTAssertEqual(count(slug), 0, "after \(key.rawValue)")
      XCTAssertEqual(value(slug), "Medium", "after \(key.rawValue)")
    }
    // The positive control for the keys: the next Tab goes from the slider,
    // the last stop, round to Back, whose Space closes the example. So the
    // keys arrive, and focus was on the slider.
    press(Self.tab)
    press(Self.space)
    XCTAssertTrue(countElement(slug).waitForNonExistence(timeout: 5), "Tab goes on to Back, and Space there closes it")
    open(slug)
    // The positive control for the slider: it works by touch.
    point(setting(slug), along: 0.98).tap()
    expectCount(slug, 1)
    expectValue(slug, "Extra large", "after a tap near the end of the track")
  }

  // L4. With VoiceOver on, a tap moves its cursor to the setting, which it
  // reads. app.swipeUp() and then app.swipeDown() are VoiceOver's adjust
  // gestures with the cursor on an adjustable element (measured in F11);
  // what VoiceOver says after each is read with its cursor kept there. Then
  // the cursor moves back and forward again, to read the setting again.
  private static func adjustable(_ text: String) -> [String] {
    let whole = "\(text) adjustable Swipe up or down with one finger to adjust the value."
    // Xcode 27.2 returns the whole utterance; older ones its first 64
    // characters.
    return [whole, String(whole.prefix(64)).trimmingCharacters(in: .whitespaces)]
  }

  /// Each slider: what it says after the swipe up and after the swipe
  /// down, and the count of changes then.
  private static let steps: [String: (up: String, down: String, count: Int)] = [
    "good-material": ("Large", "Medium", 2),
    "good-cupertino": ("Large", "Medium", 2),
    // The defect: the size never changes.
    "bad-stuck-step": ("Medium", "Medium", 0),
    // No defect here: the wrong next values, percentages, are spoken by
    // TalkBack only (FL-038). Written to fail when iOS comes to speak them.
    "bad-next-value": ("Large", "Medium", 2),
  ]

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func said(_ read: () throws -> String) -> String {
      VoiceOverWalk.normalized((try? read()) ?? VoiceOverWalk.silent)
    }
    for slug in Self.sliders + ["bad-no-adjust"] {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      // VoiceOver is not running as soon as enable() returns, and a tap
      // before it is goes to the slider as a touch: one run on 2026-12-24
      // began at Large, the middle of the track, with a tap two seconds
      // after enable(). currentSpeech() has nothing to give until
      // VoiceOver has read the screen
      // (docs/evidence/probes/c26/currentSpeech.txt).
      let enabled = Date()
      while (try? voiceOver.currentSpeech()) == nil && Date().timeIntervalSince(enabled) < 30 { usleep(200_000) }
      print("I07READY \(slug) | VoiceOver's first speech \(Date().timeIntervalSince(enabled)) s after enable()")
      sleep(2)
      point(setting(slug)).tap()
      sleep(2)
      let on = said { try voiceOver.currentSpeech().utterance }
      XCTAssertEqual(count(slug), 0, "\(slug): the tap moves VoiceOver's cursor and does not reach the app")
      app.swipeUp()
      sleep(3)
      let up = said { try voiceOver.currentSpeech().utterance }
      // currentSpeech() goes on returning the last utterance while nothing
      // new is said (docs/evidence/probes/c26/currentSpeech.txt). So before
      // a swipe that is to be answered with the same word as the one before
      // it, the cursor goes away and back: the long reading of the setting
      // is then the last utterance, and the short word after the swipe is
      // the swipe's own.
      func reread() -> String {
        _ = said { try voiceOver.moveBackward().utterance }
        return said { try voiceOver.moveForward().utterance }
      }
      var between = ""
      if slug == "bad-stuck-step" {
        between = reread()
        XCTAssertTrue(Self.adjustable("Text size Medium").contains(between), "\(slug): \(between)")
      }
      app.swipeDown()
      sleep(3)
      let down = said { try voiceOver.currentSpeech().utterance }
      let again = reread()
      // The good examples go on to both ends, and one step past each.
      var ends: [String] = []
      var shown: [String] = []
      if slug.hasPrefix("good-") {
        for (swipeUp, size, past) in [
          (true, "Large", false), (true, "Extra large", false), (true, "Extra large", true), (false, "Large", false),
          (false, "Medium", false), (false, "Small", false), (false, "Small", true),
        ] {
          if past {
            let read = reread()
            shown.append("(read again: \(read))")
            XCTAssertTrue(Self.adjustable("Text size \(size)").contains(read), "\(slug) at \(size): \(read)")
          }
          if swipeUp { app.swipeUp() } else { app.swipeDown() }
          sleep(3)
          ends.append(said { try voiceOver.currentSpeech().utterance })
          shown.append(ends.last!)
        }
      }
      try voiceOver.disable()
      print("I07VO \(slug) | on: \(on) / up: \(up)\(between.isEmpty ? "" : " / (read again: \(between))") / down: \(down) / again: \(again)"
        + (ends.isEmpty ? "" : " / to the ends: \(shown.joined(separator: ", "))"))
      if !ends.isEmpty {
        XCTAssertEqual(ends, ["Large", "Extra large", "Extra large", "Large", "Medium", "Small", "Small"], slug)
        expectValue(slug, "Small", "after the swipes to the ends")
      }
      if let step = Self.steps[slug] {
        XCTAssertTrue(Self.adjustable("Text size Medium").contains(on), "\(slug): \(on)")
        XCTAssertEqual(up, step.up, "\(slug): after the swipe up")
        XCTAssertEqual(down, step.down, "\(slug): after the swipe down")
        XCTAssertTrue(Self.adjustable("Text size Medium").contains(again), "\(slug): \(again)")
        // To the ends: two more changes up and three down, none past them.
        expectCount(slug, step.count + (ends.isEmpty ? 0 : 5))
      } else {
        // The defect: the name and the value, not "adjustable", and the
        // swipes change nothing. The swipe down is a move by character
        // here, "T Tango", the first letter of "Text size": it reached
        // VoiceOver and was not taken as an adjust. After the swipe up the
        // reading is the same, which a lost one would leave too.
        XCTAssertEqual(on, "Text size Medium", slug)
        XCTAssertEqual(up, "Text size Medium", slug)
        XCTAssertEqual(down, "T Tango", slug)
        XCTAssertEqual(again, "Text size Medium", slug)
        expectCount(slug, 0)
        expectValue(slug, "Medium", "after the swipes")
      }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
