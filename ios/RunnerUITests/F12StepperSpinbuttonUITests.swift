// L3 (tree and keyboard) and L4 (VoiceOver) for F12 Stepper / spinbutton on
// iOS. Spec: docs/specs/F12-stepper-spinbutton.md.
//
// Flutter has no stepper or spin button widget (FL-630). Each example is a
// value between two step buttons: a number field or a value text. The tests
// assert what each gives and, written to fail when Flutter changes it, what
// none gives: one adjustable element with a range, keys that step the value
// (FL-631), and keyboard focus kept on a step button disabled at its limit
// (FL-633). Every example starts at 4, one step below its maximum, 5.
//
// The keyboard is driven with XCUIElement.typeKey. XCUITest does not see
// where Flutter's keyboard focus is, so a stop is named by what Space does
// there: which way the value steps. Return is not used: in the F12 probe
// XCUIKeyboardKey.return pressed nothing on any step button in the
// simulator (docs/evidence/probes/f12/ios.txt, testKeys, the value stayed
// 2), where the widget tests show Enter pressing them. Space presses them,
// and every keyboard test here starts with a Space that steps, its positive
// control.
import XCTest

final class F12StepperSpinbuttonUITests: XCTestCase, TechniqueUITest {
  static let technique = "F12"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let all = ["good-material", "good-cupertino", "good-live-value", "bad-unnamed-buttons", "bad-silent-value"]
  private static let fields = ["good-material", "good-cupertino", "bad-unnamed-buttons"]
  private static let values = ["good-live-value", "bad-silent-value"]
  /// The step buttons' names. bad-unnamed-buttons' have none (its defect).
  private static let names: [String: (String, String)] = [
    "good-material": ("Decrease quantity", "Increase quantity"),
    "good-cupertino": ("Decrease quantity", "Increase quantity"),
    "good-live-value": ("Decrease tickets", "Increase tickets"),
    "bad-unnamed-buttons": ("", ""),
    "bad-silent-value": ("Decrease tickets", "Increase tickets"),
  ]

  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue

  private func part(_ slug: String, _ name: String) -> XCUIElement { element("f12-\(slug)-\(name)") }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: part(slug, "up"), settle: 1_000_000, file: file, line: line)
  }

  private func press(_ key: String, times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: [])
      usleep(700_000)
    }
  }

  /// The value the example holds: the field's value, or the number in
  /// "Tickets: N".
  private func shown(_ slug: String) -> String {
    if Self.values.contains(slug) {
      return part(slug, "value").label.replacingOccurrences(of: "Tickets: ", with: "")
    }
    return (part(slug, "field").value as? String) ?? "(no value)"
  }

  private func waitShown(_ slug: String, _ expected: String, file: StaticString = #filePath, line: UInt = #line) {
    let end = Date().addingTimeInterval(5)
    while Date() < end && shown(slug) != expected { usleep(100_000) }
    XCTAssertEqual(shown(slug), expected, slug, file: file, line: line)
  }

  func testEachExampleIsTwoButtonsAndAFieldOrText_noAdjustableElement() {
    for slug in Self.all {
      open(slug)
      let (down, up) = Self.names[slug]!
      for (name, label) in [("down", down), ("up", up)] {
        let button = part(slug, name)
        XCTAssertEqual(button.elementType, .button, "\(slug) \(name)")
        // bad-unnamed-buttons' defect: no label. Written to fail when the
        // buttons get one.
        XCTAssertEqual(button.label, label, "\(slug) \(name)")
        XCTAssertTrue(button.isEnabled, "\(slug) \(name)")
      }
      if Self.fields.contains(slug) {
        let field = part(slug, "field")
        XCTAssertEqual(field.elementType, .textField, slug)
        XCTAssertEqual(field.label, "Quantity", slug)
        XCTAssertEqual(field.value as? String, "4", slug)
      } else {
        // A Text, in good-live-value inside Semantics(liveRegion:): read
        // as static text or as "other" (good-live-value, first recording).
        // What VoiceOver reads is asserted by testVoiceOverSpeech.
        XCTAssertTrue([.staticText, .other].contains(part(slug, "value").elementType), slug)
        XCTAssertEqual(part(slug, "value").label, "Tickets: 4", slug)
      }
      // FL-630, FL-631: nothing on the screen is a stepper, a slider or
      // any other adjustable element.
      for type in [XCUIElement.ElementType.stepper, .slider, .incrementArrow, .decrementArrow, .picker, .pickerWheel] {
        XCTAssertEqual(app.descendants(matching: type).count, 0, "\(slug): \(type.rawValue)")
      }
    }
  }

  func testATapStepsTheValue_andTheButtonAtTheLimitIsDisabled() {
    for slug in Self.all {
      open(slug)
      part(slug, "down").tap()
      waitShown(slug, "3")
      part(slug, "up").tap()
      waitShown(slug, "4")
      part(slug, "up").tap()
      waitShown(slug, "5")
      // FL-001: a disabled CupertinoButton is reported enabled.
      XCTAssertEqual(part(slug, "up").isEnabled, slug == "good-cupertino", "\(slug) up at the maximum")
      XCTAssertTrue(part(slug, "down").isEnabled, "\(slug) down at the maximum")
      // A tap at the button's centre: XCUITest will not tap() a disabled
      // element, and the tap is the same for good-cupertino's, which is
      // enabled (FL-001) and does nothing.
      part(slug, "up").coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
      usleep(500_000)
      XCTAssertEqual(shown(slug), "5", "\(slug): a tap at the maximum")
    }
  }

  /// FL-633: Increase reaches the maximum and is disabled; Flutter's focus
  /// goes to the control focused before it. In the examples with no field
  /// that is Decrease, and the next Space presses it: the value goes 3, 4,
  /// 5, then back to 4. In the examples with a field it is the field: the
  /// next Space goes into the field, where the digits-only formatter drops
  /// it, and a digit typed then is the field's, put after the 5 (Delete
  /// first did not remove the 5 in the first recording, so none is sent).
  /// Written to fail when focus
  /// stays on Increase. good-cupertino's button is never disabled in the
  /// tree (FL-001), but Flutter's focus moves just the same.
  func testSpaceAtTheLimitHandsFocusToTheControlBefore() {
    for slug in Self.all {
      open(slug)
      // Tab: Back, then Decrease.
      press(Self.tab, times: 2)
      press(Self.space)
      waitShown(slug, "3")
      press(Self.tab, times: Self.fields.contains(slug) ? 2 : 1)
      press(Self.space)
      waitShown(slug, "4")
      press(Self.space)
      waitShown(slug, "5")
      press(Self.space)
      if Self.fields.contains(slug) {
        waitShown(slug, "5")
        usleep(500_000)
        app.typeKey("2", modifierFlags: [])
        usleep(700_000)
        print("F12KEYS \(slug) | after the maximum, Space, 2: \(shown(slug))")
        waitShown(slug, "52")
      } else {
        print("F12KEYS \(slug) | after the maximum, Space: \(shown(slug))")
        waitShown(slug, "4")
      }
    }
  }

  /// FL-631: in the field the arrow keys, Home, End, Page Up and Page Down
  /// do not step the value. The positive controls, in the same launch: a
  /// digit typed sets it, and then a digit sent the same way as the keys,
  /// with app.typeKey, is added to it, so the keys were delivered to the
  /// field (Codex, F12 round 1, finding 4).
  func testInTheFieldNoKeyStepsTheValue_typingSetsIt() {
    for slug in ["good-material", "good-cupertino"] {
      open(slug)
      part(slug, "field").tap()
      usleep(1_000_000)
      for key in [XCUIKeyboardKey.upArrow, .downArrow, .home, .end, .pageUp, .pageDown] {
        app.typeKey(key.rawValue, modifierFlags: [])
        usleep(500_000)
        XCTAssertEqual(shown(slug), "4", "\(slug) after \(key.rawValue)")
      }
      app.typeKey(XCUIKeyboardKey.end.rawValue, modifierFlags: [])
      part(slug, "field").typeText(XCUIKeyboardKey.delete.rawValue + "2")
      waitShown(slug, "2")
      app.typeKey("3", modifierFlags: [])
      waitShown(slug, "23")
    }
  }

  /// A value typed beyond a limit: the step out past it is disabled (a
  /// tap on it, which good-cupertino's takes, FL-001, leaves the value),
  /// and the step back goes to the limit, so no button moves the value
  /// against its name (Codex, F12 round 1, finding 2). Both directions.
  func testAValueTypedBeyondALimit_theStepOutIsDisabled_theStepInGoesToTheLimit() {
    for slug in Self.fields {
      for (typed, outward, inward, after) in [("49", "up", "down", "5"), ("0", "down", "up", "1")] {
        open(slug)
        part(slug, "field").tap()
        usleep(1_000_000)
        app.typeKey(XCUIKeyboardKey.end.rawValue, modifierFlags: [])
        part(slug, "field").typeText(XCUIKeyboardKey.delete.rawValue + typed)
        waitShown(slug, typed)
        if slug != "good-cupertino" {
          XCTAssertFalse(part(slug, outward).isEnabled, "\(slug) typed \(typed): \(outward)")
        }
        XCTAssertTrue(part(slug, inward).isEnabled, "\(slug) typed \(typed): \(inward)")
        part(slug, outward).coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        usleep(500_000)
        XCTAssertEqual(shown(slug), typed, "\(slug) typed \(typed): after the step out")
        part(slug, inward).tap()
        waitShown(slug, after)
      }
    }
  }

  // L4. With VoiceOver on, tap() moves its cursor to Decrease, which it
  // reads; two moves forward read the field or the value and Increase.
  // Then a double tap on Increase takes the value to its maximum, and what
  // VoiceOver says by itself over five seconds is read, with where its
  // cursor is then; then the cursor is put on the field or the value again.
  func testVoiceOverSpeech() throws {
    // Every example is walked and printed, whatever an earlier one gave.
    continueAfterFailure = true
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String { VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent) }
    func forward() -> String { VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent) }
    /// Every change of what VoiceOver last said over `seconds`, after `first`.
    func listen(_ seconds: Double, after first: String) -> [String] {
      var heard: [String] = []
      var last = first
      let end = Date().addingTimeInterval(seconds)
      while Date() < end {
        let s = now()
        if s != last { heard.append(s); last = s }
        usleep(150_000)
      }
      return heard
    }
    for slug in Self.all {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      let middle = Self.fields.contains(slug) ? "field" : "value"
      part(slug, "down").tap()
      sleep(2)
      let onDown = now()
      let onMiddle = forward()
      let onUp = forward()
      part(slug, "up").doubleTap()
      let afterStep = listen(5, after: onUp)
      let value = shown(slug)
      let enabled = part(slug, "up").isEnabled
      part(slug, middle).tap()
      sleep(2)
      let onMiddleAgain = now()
      try voiceOver.disable()
      print("F12VO \(slug) | down: \(onDown) / \(middle): \(onMiddle) / up: \(onUp) / "
        + "after the double tap: \(afterStep.isEmpty ? "(nothing new)" : afterStep.joined(separator: " / ")) / "
        + "\(middle) again: \(onMiddleAgain)")
      let (downName, upName) = Self.names[slug]!
      XCTAssertEqual(onDown, downName.isEmpty ? "Button" : "\(downName) Button", slug)
      XCTAssertEqual(onUp, upName.isEmpty ? "Button" : "\(upName) Button", slug)
      XCTAssertEqual(value, "5", "\(slug): the double tap stepped to the maximum")
      XCTAssertEqual(enabled, slug == "good-cupertino", "\(slug): Increase at the maximum")
      if Self.fields.contains(slug) {
        XCTAssertEqual(onMiddle, "Quantity 4 Text field Double tap to edit.", slug)
        XCTAssertEqual(onMiddleAgain, "Quantity 5 Text field Double tap to edit.", slug)
      } else {
        XCTAssertEqual(onMiddle, "Tickets: 4", slug)
        XCTAssertEqual(onMiddleAgain, "Tickets: 5", slug)
      }
      // After the step, all that VoiceOver says by itself: good-live-value's
      // live region, and nothing of the value in the others: bad-silent-
      // value's value, and the fields', are not spoken (R4). The one other
      // utterance let pass is "Back Button", last: VoiceOver's cursor
      // leaving the disabled IconButton for the screen's Back (FL-634),
      // which was heard in good-live-value, after its value, and in
      // bad-silent-value, and not in the examples with a field. Where the
      // cursor went is in the transcript. The silence is live: the value is
      // read again from the same capture just after.
      let spoken = afterStep.last == "Back Button" ? Array(afterStep.dropLast()) : afterStep
      XCTAssertEqual(spoken, slug == "good-live-value" ? ["Tickets: 5"] : [], slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
