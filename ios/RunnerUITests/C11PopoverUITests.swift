// L3 (tree, keyboard, a tap outside) and L4 (VoiceOver) for C11 Popover on
// iOS.
// Spec: docs/specs/C11-popover.md.
//
// The keyboard is driven as in I08: Tab and Space reach Flutter, Enter is
// typed as "\n", and Escape is sent as Command+period, which arrives in
// Flutter as Escape (docs/evidence/probes/i08/ios_round3.txt; it was
// measured again in the C11 probe, docs/evidence/probes/c11/ios.txt).
// XCUITest does not see where Flutter's keyboard focus is, so a stop is
// named by what a key does there: Space on Close closes the popover, Space
// on Directions does nothing, Space on Difficulty shows or hides it.
//
// iOS has no Back key, and VoiceOver's escape gesture cannot be made from
// XCUITest (I08), so what Back and the gesture do is left to the widget
// tests, from the source.
import XCTest

final class C11PopoverUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "C11"
  static let countLabel = "Closed"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let good = ["good-material", "good-widgets"]
  private static let all = good + ["bad-no-state", "bad-tab-skips", "bad-back-leaves"]
  /// The examples whose popover takes keyboard focus when it opens.
  private static let focusMoves = all.filter { $0 != "bad-tab-skips" }

  private static let enter = "\n"
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue

  /// Escape, as Command+period (see the top of the file).
  private func escape() {
    app.typeKey(".", modifierFlags: .command)
    usleep(700_000)
  }

  /// As in I08: Command+period arrives as Escape every time on iOS 27 and
  /// later only.
  private func requireEscapeKey() throws {
    if ProcessInfo.processInfo.operatingSystemVersion.majorVersion < 27 {
      throw XCTSkip("Command+period does not arrive as Escape every time before iOS 27")
    }
  }

  /// Opens `slug`; with `keyLog`, with the app's key log shown and the key
  /// modifiers warmed up (openWarmedUp), which is asserted to have
  /// opened nothing and left the example on screen. Every test that sends a
  /// key with a modifier opens its example so.
  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    if keyLog {
      openWarmedUp(slug, waitingFor: countElement(slug), shift: false, file: file, line: line)
      XCTAssertTrue(control(slug, "open").exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
      XCTAssertEqual(countElement(slug).label, "\(Self.countLabel): 0", "\(slug): the warm-up closed nothing", file: file, line: line)
      XCTAssertFalse(shown(slug), "\(slug): the warm-up opened nothing", file: file, line: line)
    } else {
      open(slug, waitingFor: countElement(slug), file: file, line: line)
    }
  }

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("c11-\(slug)-\(part)") }

  private func press(_ key: String, _ flags: XCUIElement.KeyModifierFlags = [], times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: flags)
      usleep(700_000)
    }
  }

  private func value(_ e: XCUIElement) -> String { e.value as? String ?? "" }

  /// The popover is on the screen: its Close button is.
  private func shown(_ slug: String) -> Bool { control(slug, "close").exists }

  /// Waits up to five seconds for the popover to be shown, or gone.
  private func expectShown(
    _ slug: String, _ expected: Bool, _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let deadline = Date().addingTimeInterval(5)
    while shown(slug) != expected && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(shown(slug), expected, "\(context): the popover \(expected ? "is not shown" : "is still shown")",
                   file: file, line: line)
  }

  /// Expects the popover still shown a second later, with nothing closed.
  private func expectStillShown(_ slug: String, _ context: String, file: StaticString = #filePath, line: UInt = #line) {
    sleep(1)
    XCTAssertTrue(shown(slug), "\(context): the popover closed", file: file, line: line)
    XCTAssertEqual(countElement(slug).label, "\(Self.countLabel): 0", context, file: file, line: line)
  }

  /// Expects the popover closed on `slug`'s own screen, with its count at
  /// `closed`; with `focusBack`, Space then shows the popover again, so
  /// keyboard focus is back on Difficulty.
  private func expectClosed(
    _ slug: String, _ closed: Int, _ context: String, focusBack: Bool = true,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    let count = countElement(slug)
    let expected = "\(Self.countLabel): \(closed)"
    let deadline = Date().addingTimeInterval(10)
    while (shown(slug) || !count.exists || count.label != expected) && Date() < deadline { usleep(200_000) }
    XCTAssertFalse(shown(slug), "\(context): the popover is still shown", file: file, line: line)
    XCTAssertTrue(count.exists, "\(context): \(slug)'s count is not on the screen", file: file, line: line)
    XCTAssertEqual(count.label, expected, context, file: file, line: line)
    if focusBack {
      press(Self.space)
      expectShown(slug, true, "\(context): Space after it, on Difficulty", file: file, line: line)
    }
  }

  /// Opens `slug`, tabs to Difficulty (Back and Directions first), and
  /// presses Enter.
  private func showByKeyboard(_ slug: String, keyLog: Bool = false) {
    open(slug, keyLog: keyLog)
    press(Self.tab, times: 3)
    press(Self.enter)
    expectShown(slug, true, "\(slug): Enter on Difficulty")
  }

  /// The state Difficulty says, in its value: Flutter does not pass
  /// `expanded` to iOS (FL-260), so the good examples put it there.
  private func expectState(_ slug: String, open: Bool, file: StaticString = #filePath, line: UInt = #line) {
    let want = slug == "bad-no-state" ? "" : (open ? "expanded" : "collapsed")
    XCTAssertEqual(value(control(slug, "open")), want, "\(slug) \(open ? "open" : "closed")", file: file, line: line)
  }

  func testEveryExampleHasItsButtonAndPopover() {
    for slug in Self.all {
      open(slug)
      XCTAssertEqual(control(slug, "open").label, "Difficulty", slug)
      XCTAssertEqual(control(slug, "open").elementType, .button, slug)
      expectState(slug, open: false)
      expectCount(slug, 0)
      control(slug, "open").tap()
      expectShown(slug, true, "\(slug): a tap on Difficulty")
      expectState(slug, open: true)
      XCTAssertTrue(element(labelled: "Moderate").exists, slug)
      XCTAssertTrue(element(labelled: "300 m of climbing.").exists, slug)
      XCTAssertEqual(control(slug, "close").label, "Close", slug)
      XCTAssertEqual(control(slug, "close").elementType, .button, slug)
      control(slug, "close").tap()
      expectClosed(slug, 1, "\(slug): a tap on Close", focusBack: false)
      expectState(slug, open: false)
    }
  }

  // Focus goes into the popover and stays there: two Tabs, and Space on
  // the stop closes the popover, so the stop was Close; then Space shows it
  // again, so focus went back to Difficulty.
  func testFocusMovesIntoThePopoverAndStays() {
    for slug in Self.focusMoves {
      showByKeyboard(slug)
      press(Self.tab, times: 2)
      press(Self.space)
      expectClosed(slug, 1, "\(slug): Space after two Tabs")
    }
  }

  // The defect. Focus stays on Difficulty, and Tab goes on to the screen:
  // after two Tabs (Back, then Directions) Space does nothing and the
  // popover is still shown. Then, in the same launch, the positive control:
  // one more Tab, to Difficulty, and Space closes it. Written to fail when
  // Tab goes into the popover.
  func testBadTabSkipsTabGoesPastThePopover() {
    let slug = "bad-tab-skips"
    showByKeyboard(slug)
    press(Self.tab, times: 2)
    press(Self.space)
    expectStillShown(slug, "\(slug): Space after two Tabs")
    press(Self.tab)
    press(Self.space)
    expectClosed(slug, 1, "\(slug): Space on Difficulty")
  }

  func testEscapeClosesThePopover() throws {
    try requireEscapeKey()
    for slug in Self.all {
      showByKeyboard(slug, keyLog: true)
      escape()
      expectClosed(slug, 1, "\(slug): Escape")
    }
  }

  // A tap on the popover's text keeps it; a tap beside Difficulty, right of
  // it and on no control, closes it.
  func testATapOutsideClosesThePopover() {
    for slug in Self.all {
      open(slug)
      control(slug, "open").tap()
      expectShown(slug, true, "\(slug): a tap on Difficulty")
      element(labelled: "300 m of climbing.").tap()
      expectStillShown(slug, "\(slug): a tap on the popover's text")
      let button = control(slug, "open").frame
      let window = app.windows.firstMatch.frame
      app.coordinate(withNormalizedOffset: .zero)
        .withOffset(CGVector(dx: window.maxX - 8, dy: button.midY))
        .tap()
      expectClosed(slug, 1, "\(slug): a tap outside", focusBack: false)
    }
  }

  // L4. With VoiceOver on, tap() moves its cursor and doubleTap()
  // activates. On Difficulty, closed; after the double tap, where VoiceOver
  // went by itself, and three moves forward from there; then a double tap
  // on Close, and where VoiceOver went.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String {
      VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
    }
    for slug in Self.all {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      let button = control(slug, "open")
      button.tap()
      sleep(2)
      let onButton = now()
      button.doubleTap()
      sleep(3)
      let opened = now()
      var walk: [String] = []
      for _ in 0..<3 {
        walk.append(VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent))
      }
      // VoiceOver's cursor to Close first: a double tap activates what
      // the cursor is on, wherever it is made.
      let close = control(slug, "close")
      close.tap()
      sleep(2)
      close.doubleTap()
      sleep(3)
      let closed = now()
      try voiceOver.disable()
      print("C11VO \(slug) | button: \(onButton) / opened: \(opened) / then: \(walk.joined(separator: " / ")) / closed: \(closed)")
      // The state, said from the value; never in bad-no-state.
      let hasState = slug != "bad-no-state"
      XCTAssertTrue(onButton.hasPrefix("Difficulty") && onButton.contains("Button"), "\(slug): \(onButton)")
      XCTAssertEqual(onButton.contains("collapsed"), hasState, "\(slug): \(onButton)")
      // VoiceOver is sent to the heading when the popover opens.
      XCTAssertTrue(opened.hasPrefix("Moderate") && opened.contains("Heading"), "\(slug): \(opened)")
      XCTAssertEqual(walk.first, "300 m of climbing.", "\(slug): \(walk)")
      XCTAssertTrue(walk.count > 1 && walk[1].hasPrefix("Close") && walk[1].contains("Button"), "\(slug): \(walk)")
      // And back to Difficulty when Close closes it.
      XCTAssertTrue(closed.hasPrefix("Difficulty"), "\(slug): \(closed)")
      XCTAssertEqual(closed.contains("collapsed"), hasState, "\(slug): \(closed)")
      expectCount(slug, 1)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
