// L3 (tree, keyboard) and L4 (VoiceOver) for F13 Select, picker, and
// listbox on iOS. Spec: docs/specs/F13-select-picker-listbox.md.
//
// The keyboard is driven as in C14: Tab, Space and the arrow keys reach
// Flutter, Enter is typed as "\n", and Escape is sent as Command+period,
// which arrives in Flutter as Escape (measured again in the F13 probe,
// docs/evidence/probes/f13/ios.txt) but before iOS 27 not every time (I08);
// so the one test that sends Escape opens the example with the app's
// test-only key log (`?keylog=1`) and judges what Escape did only once the
// log has counted it, up to three launches. XCUITest does not see where
// Flutter's keyboard focus is, so a stop is named by what a key does there.
//
// iOS has no Back key, and VoiceOver's escape gesture cannot be made from
// XCUITest (I08), so what Back does is left to the widget tests.
import XCTest

final class F13SelectPickerListboxUITests: XCTestCase, TechniqueUITest {
  static let technique = "F13"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let dropdowns = ["good-form-field", "bad-no-label"]
  private static let values = ["Card", "Transfer", "Voucher"]

  private static let enter = "\n"
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue
  private static let down = XCUIKeyboardKey.downArrow.rawValue

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("f13-\(slug)-\(part)") }
  private func status(_ slug: String) -> XCUIElement { control(slug, "status") }

  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    if keyLog {
      openWarmedUp(slug, waitingFor: status(slug), shift: false, file: file, line: line)
      XCTAssertTrue(status(slug).exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
    } else {
      open(slug, waitingFor: status(slug), file: file, line: line)
    }
  }

  private func press(_ key: String, times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: [])
      usleep(700_000)
    }
  }

  /// The list is shown: an element for each of its three values is.
  private func shown() -> Bool { Self.values.allSatisfy { app.buttons[$0].exists } }

  private func waitFor(_ what: String, file: StaticString = #filePath, line: UInt = #line, _ done: () -> Bool) {
    let deadline = Date().addingTimeInterval(5)
    while !done() && Date() < deadline { usleep(200_000) }
    XCTAssertTrue(done(), what, file: file, line: line)
  }

  /// Waits up to five seconds for the status line to say `value`.
  private func expectPaidBy(_ slug: String, _ value: String, _ context: String, file: StaticString = #filePath, line: UInt = #line) {
    let expected = "Paying by: \(value)"
    waitFor("\(context): \(status(slug).exists ? status(slug).label : "(no status)"), not \(expected)", file: file, line: line) {
      status(slug).exists && status(slug).label == expected
    }
  }

  /// The picker on the screen: the element labelled "Payment type" alone
  /// (the popup's button is "Payment type", a line break and the value).
  private var picker: XCUIElement { element(labelled: "Payment type") }

  // What each control is (4.1.2). A DropdownButton is a button whose label
  // holds the value, with no value of its own (FL-640); the items of its
  // open list are buttons with no selected state (FL-641).
  func testADropdownButtonIsAButtonWhoseLabelHoldsTheValue() {
    for slug in Self.dropdowns {
      open(slug)
      let button = control(slug, "control")
      XCTAssertEqual(button.elementType, .button, slug)
      XCTAssertEqual(button.label, slug == "bad-no-label" ? "Card" : "Payment type\nCard", slug)
      XCTAssertEqual(button.value as? String ?? "", "", "\(slug): its value")
      if slug == "bad-no-label" {
        XCTAssertTrue(app.staticTexts["Payment type"].exists, "\(slug): the label is text of its own")
      }
      button.tap()
      waitFor("\(slug): a tap opens the menu") { shown() }
      for value in Self.values {
        XCTAssertFalse(app.buttons[value].isSelected, "\(slug) \(value): selected (FL-641)")
        XCTAssertEqual(app.buttons[value].value as? String ?? "", "", "\(slug) \(value): its value")
      }
      XCTAssertFalse(status(slug).exists, "\(slug): the page left the tree under the menu")
      app.buttons["Transfer"].tap()
      expectPaidBy(slug, "Transfer", "\(slug): a tap on Transfer")
      XCTAssertEqual(control(slug, "control").label, slug == "bad-no-label" ? "Transfer" : "Payment type\nTransfer", slug)
    }
  }

  // A CupertinoPicker merged with its label: one element, labelled, with the
  // value; a drag moves the wheel.
  func testAPickerIsOneElementWithItsLabelAndValue() {
    open("good-picker")
    let wheel = control("good-picker", "control")
    XCTAssertEqual(wheel.label, "Payment type")
    XCTAssertEqual(wheel.value as? String, "Card")
    XCTAssertNotEqual(wheel.elementType, .button)
    let start = wheel.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.6))
    start.press(forDuration: 0.1, thenDragTo: start.withOffset(CGVector(dx: 0, dy: -40)))
    sleep(1)
    let now = wheel.value as? String ?? ""
    XCTAssertNotEqual(now, "Card", "a drag moved the wheel")
    expectPaidBy("good-picker", now, "the status follows the wheel")
  }

  func testAPopupPickerIsAButtonThatOpensANamedPicker() {
    let slug = "good-popup-picker"
    open(slug)
    let button = control(slug, "control")
    XCTAssertEqual(button.elementType, .button)
    XCTAssertEqual(button.label, "Payment type\nCard")
    button.tap()
    waitFor("\(slug): a tap opens the popup") { picker.exists }
    XCTAssertEqual(picker.value as? String, "Card")
  }

  // Off the web a DropdownMenu with selectOnly has its label and its value.
  func testASelectOnlyMenuHasItsLabelAndValueOffTheWeb() {
    open("bad-select-only-menu")
    let field = app.descendants(matching: .any)["Payment type"]
    XCTAssertTrue(field.exists)
    XCTAssertEqual(field.value as? String, "Card")
  }

  // Enter opens the menu on the chosen item: Down and Enter choose Transfer;
  // Space then opens it again from the control, on Transfer, and Up and
  // Space choose Card.
  func testEnterAndTheArrowKeysChoose() {
    for slug in Self.dropdowns {
      open(slug)
      press(Self.tab, times: 2)
      press(Self.enter)
      waitFor("\(slug): Enter on the control") { shown() }
      press(Self.down)
      press(Self.enter)
      expectPaidBy(slug, "Transfer", "\(slug): Enter after Down")
      press(Self.space)
      waitFor("\(slug): Space on the control, after the choice") { shown() }
      press(XCUIKeyboardKey.upArrow.rawValue)
      press(Self.space)
      expectPaidBy(slug, "Card", "\(slug): Space after Up, from Transfer")
    }
  }

  /// How many Escapes the app's key log has seen ("Last key: Escape,
  /// Escapes: 1"), or nil when it cannot be read. The log is above every
  /// route, so the menu, which takes the page out of the tree, leaves it in.
  private var escapesLogged: Int? {
    let log = element("key-log")
    let text = log.exists ? log.label : ""
    guard let range = text.range(of: #"Escapes: (\d+)$"#, options: .regularExpression) else { return nil }
    return Int(text[range].dropFirst("Escapes: ".count))
  }

  // Escape closes the menu with nothing chosen. Escape is judged only in a
  // launch where the key log counted it (I08), up to three launches.
  func testEscapeClosesTheMenu() {
    let slug = "good-form-field"
    for attempt in 1...3 {
      open(slug, keyLog: true)
      press(Self.tab, times: 2)
      press(Self.enter)
      waitFor("\(slug): Enter on the control") { shown() }
      press(Self.down)
      guard let before = escapesLogged else { return XCTFail("\(slug): the key log cannot be read before Escape") }
      app.typeKey(".", modifierFlags: .command)
      let deadline = Date().addingTimeInterval(3)
      while (escapesLogged ?? before) <= before && Date() < deadline { usleep(200_000) }
      guard let after = escapesLogged else { return XCTFail("\(slug): the key log cannot be read after Escape") }
      if after <= before {
        print("F13KEYS launch \(attempt): set aside, Command+period did not arrive as Escape")
        continue
      }
      waitFor("\(slug): Escape closed the menu") { !shown() }
      expectPaidBy(slug, "Card", "\(slug): Escape after Down chose nothing")
      return
    }
    XCTFail("\(slug): Command+period did not arrive as Escape in three launches")
  }

  // The picker takes no keyboard focus (FL-644): in the popup, Down and Tab
  // leave it as it was. The keys arrive: Enter opened the popup.
  func testNoKeyReachesThePicker() {
    let slug = "good-popup-picker"
    open(slug)
    press(Self.tab, times: 2)
    press(Self.enter)
    waitFor("\(slug): Enter on the button opens the popup") { picker.exists }
    press(Self.down)
    press(Self.tab)
    press(Self.down)
    sleep(1)
    XCTAssertEqual(picker.value as? String, "Card", "\(slug): the keys moved the picker")
  }

  // L4. With VoiceOver on, tap() moves its cursor and doubleTap()
  // activates; on an adjustable element a swipe up is VoiceOver's
  // increment.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String {
      VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
    }
    var failures: [String] = []
    func expect(_ got: String, _ want: String, _ what: String) {
      if got != want { failures.append("\(what): \"\(got)\", not \"\(want)\"") }
    }
    for slug in ["good-form-field", "bad-no-label", "good-picker", "good-popup-picker", "bad-select-only-menu"] {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      let target = slug == "bad-select-only-menu" ? app.descendants(matching: .any)["Payment type"] : control(slug, "control")
      target.tap()
      sleep(2)
      let onControl = now()
      var opened = "", then = "", changed = ""
      switch slug {
      case "good-picker":
        target.swipeUp()
        sleep(3)
        changed = now()
      case "good-popup-picker":
        target.doubleTap()
        sleep(3)
        opened = now()
        if picker.waitForExistence(timeout: 5) {
          picker.swipeUp()
          sleep(3)
          changed = now()
        } else {
          print("F13DIAG \(slug): no picker after the double tap:\n\(app.debugDescription)")
          changed = "(the popup did not open)"
        }
      case "bad-select-only-menu":
        break
      default:
        target.doubleTap()
        sleep(3)
        opened = now()
        then = VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent)
      }
      try voiceOver.disable()
      print("F13VO \(slug) | control: \(onControl) / opened: \(opened) / then: \(then) / changed: \(changed)")
      switch slug {
      case "good-form-field":
        expect(onControl, "Payment type Card Button", "\(slug) control")
        expect(opened, "Card Button", "\(slug) opened")
        expect(then, "Transfer Button", "\(slug) then")
      case "bad-no-label":
        expect(onControl, "Card Button", "\(slug) control")
        expect(opened, "Card Button", "\(slug) opened")
        expect(then, "Transfer Button", "\(slug) then")
      case "good-picker":
        expect(onControl, "Payment type Card adjustable Swipe up or down with one finger to adjust the value.", "\(slug) control")
        expect(changed, "Transfer", "\(slug) changed")
      case "good-popup-picker":
        expect(onControl, "Payment type Card Button", "\(slug) control")
        expect(opened, "Payment type Card adjustable Swipe up or down with one finger to adjust the value.", "\(slug) opened")
        expect(changed, "Transfer", "\(slug) changed")
      default:
        expect(onControl, "Payment type Card Button Collapsed", "\(slug) control")
      }
    }
    XCTAssertTrue(failures.isEmpty, failures.joined(separator: "\n"))
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
