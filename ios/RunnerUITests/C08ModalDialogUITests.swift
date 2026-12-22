// L3 (tree and keyboard) and L4 (VoiceOver) for C08 Modal dialog on iOS.
// Spec: docs/specs/C08-modal-dialog.md.
//
// The keyboard is driven with XCUIElement.typeKey; Tab and Space reach
// Flutter, Enter is typed as "\n", and Escape is sent as Command+period,
// which arrives in Flutter as Escape on iOS 27 (I08,
// docs/evidence/probes/i08/README.md).
//
// XCUITest does not see where Flutter's keyboard focus is, so every stop
// is named by what Space does there: each button of the example adds its
// name to the line "Pressed: ..." on the example's screen (Edit trip, behind
// the dialog, included), and Cancel and Copy link close the dialog. A stop
// where Space presses nothing is the dialog's own scope.
//
// iOS has no Back key, and VoiceOver's escape gesture (a two-finger scrub)
// cannot be made from XCUITest (I08), so what the gesture does is left to
// the widget tests, from the source.
import XCTest

final class C08ModalDialogUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "C08"
  static let countLabel = "Closed"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let all = ["good-material", "bad-unnamed", "bad-focus-left-behind", "bad-overlay"]
  /// The examples where keyboard focus goes into the dialog.
  private static let focusIn = ["good-material", "bad-unnamed"]
  /// The examples whose dialog is named by its title.
  private static let named = ["good-material", "bad-focus-left-behind"]
  private static let title = "Share Ridge loop"
  private static let message = "Anyone with the link can see the route and the campsites."

  private static let enter = "\n"
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("c08-\(slug)-\(part)") }

  /// Opens `slug`; with `keyLog`, with the app's key log shown and the key
  /// modifiers warmed up (warmUpKeyModifiers), which is asserted to have
  /// pressed nothing, opened nothing and left the example on screen. Every
  /// test that sends a key with a modifier opens its example so.
  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    open(keyLog ? "\(slug)?keylog=1" : slug, waitingFor: countElement(slug), file: file, line: line)
    if keyLog {
      warmUpKeyModifiers(slug, file: file, line: line)
      XCTAssertTrue(control(slug, "open").exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
      XCTAssertEqual(pressedLine(slug), "Pressed: none", "\(slug): the warm-up pressed nothing", file: file, line: line)
      XCTAssertFalse(shown(slug), "\(slug): the warm-up opened nothing", file: file, line: line)
    }
  }

  private func press(_ key: String, _ flags: XCUIElement.KeyModifierFlags = [], times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: flags)
      usleep(700_000)
    }
  }

  /// Escape, as Command+period (see the top of the file).
  private func escape() {
    app.typeKey(".", modifierFlags: .command)
    usleep(700_000)
  }

  /// Command+period arrived as Escape every time on iOS 27 only (I08).
  private func requireEscapeKey() throws {
    if ProcessInfo.processInfo.operatingSystemVersion.majorVersion < 27 {
      throw XCTSkip("Command+period does not arrive as Escape every time before iOS 27")
    }
  }

  /// Whether the dialog is shown: its two buttons are on the screen.
  private func shown(_ slug: String) -> Bool {
    control(slug, "cancel").exists && control(slug, "copy").exists
  }

  /// Waits up to five seconds for the dialog to be shown, or gone.
  private func expectShown(
    _ slug: String, _ expected: Bool, _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let deadline = Date().addingTimeInterval(5)
    while shown(slug) != expected && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(shown(slug), expected, "\(context): the dialog \(expected ? "is not shown" : "is still shown")",
                   file: file, line: line)
  }

  /// The line of buttons pressed, as on the screen: "Pressed: none".
  private func pressedLine(_ slug: String) -> String { control(slug, "pressed").label }

  /// Opens `slug`, tabs to Share trip (Back first), and presses Enter.
  private func showByKeyboard(
    _ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line
  ) {
    open(slug, keyLog: keyLog, file: file, line: line)
    press(Self.tab, times: 2)
    press(Self.enter)
    expectShown(slug, true, "\(slug): Enter on Share trip", file: file, line: line)
  }

  /// Opens `slug` and its dialog by a Shift+Tab seen to arrive with its
  /// Shift: three Tabs to Edit trip, Shift+Tab back to Share trip, and
  /// Enter, which opens the dialog only if the Shift arrived. On CI's
  /// iOS 26.5 a key with a modifier sent by XCUITest did not always arrive
  /// with it (I02, I04, I08; C06's first run): in #244's first run and in
  /// CI run 48483777352 the first Shift+Tab into bad-unnamed's dialog
  /// reached Cancel, where one Tab goes, and the next two Shift+Tabs went
  /// where they should (C10's test met the same, run 48430524131). It was
  /// the first Shift+Tab after a launch that lost its Shift: in C10's CI
  /// runs 48430524131 and 48486260739, 11 of 19 launches, and no later
  /// Shift+Tab in a launch; in CI job 149002532706, without this check,
  /// two and three Shift+Tabs from a launch each stopped where one of them
  /// arriving as Tab puts focus. So a Shift press alone is sent first,
  /// right after the launch and before any Tab: no shortcut of the app
  /// takes Shift alone, and the check asserts it pressed nothing and opened
  /// nothing. It cannot change a stop the test counts: those are counted
  /// from the dialog opened by Enter on Share trip, which this check
  /// reaches only by a Shift+Tab whose Shift arrived (a plain Tab from Edit
  /// trip goes to Back).
  /// Shift alone did not stop it: on main's CI run 49258933570 and #252's
  /// first run, good-cupertino lost the Shift in each of three launches.
  /// It is the first key sent with a modifier that loses it, and Shift
  /// alone is not one: in C06's CI logs of runs 49149922634, 49230311953
  /// and 49258933570, the first Shift+Enter of a launch lost its Shift in
  /// 2 of 14 launches, and no later key with a modifier did. So Shift+Enter
  /// is sent next, before any Tab, while nothing has keyboard focus: Enter
  /// with no focus does nothing, so it is harmless whether its Shift
  /// arrives or not, and the check asserts it pressed nothing, opened
  /// nothing and left the example on screen. The counted Shift+Tab is then
  /// the second key with a modifier.
  /// C10's copy of this check lost the Shift all the same, so the example
  /// is opened with the key log and warmed up first (warmUpKeyModifiers);
  /// the Shift alone and the Shift+Enter are kept.
  /// A launch where Enter does not open the dialog is
  /// set aside and the example opened again, up to three times. Each
  /// launch prints a C08KEYS line, so the loss rate on CI can be read from
  /// the log.
  private func showByShiftTab(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    for attempt in 1...3 {
      open(slug, keyLog: true, file: file, line: line)
      app.typeKey(XCUIKeyboardKey.shift.rawValue, modifierFlags: [])
      usleep(700_000)
      XCTAssertEqual(pressedLine(slug), "Pressed: none", "\(slug): Shift alone pressed nothing", file: file, line: line)
      XCTAssertFalse(shown(slug), "\(slug): Shift alone opened nothing", file: file, line: line)
      app.typeKey(Self.enter, modifierFlags: .shift)
      usleep(700_000)
      XCTAssertEqual(pressedLine(slug), "Pressed: none", "\(slug): Shift+Enter before any Tab pressed nothing", file: file, line: line)
      XCTAssertFalse(shown(slug), "\(slug): Shift+Enter before any Tab opened nothing", file: file, line: line)
      XCTAssertTrue(control(slug, "open").exists, "\(slug): Shift+Enter before any Tab left the example on screen", file: file, line: line)
      press(Self.tab, times: 3)
      press(Self.tab, .shift)
      press(Self.enter)
      let deadline = Date().addingTimeInterval(3)
      while !shown(slug) && Date() < deadline { usleep(200_000) }
      if shown(slug) {
        print("C08KEYS \(slug) | Shift+Tab from Edit trip, launch \(attempt): the dialog opened")
        return
      }
      print("C08KEYS \(slug) | Shift+Tab from Edit trip, launch \(attempt): Enter did not open the dialog")
    }
    XCTFail("\(slug): three Tabs, Shift+Tab and Enter did not open the dialog in three launches", file: file, line: line)
  }

  /// Expects the dialog closed on `slug`'s screen: its buttons gone, the
  /// count at `closed`, the line of buttons pressed at `pressed`, and
  /// keyboard focus back on Share trip, from which Space opens the dialog
  /// again.
  private func expectClosed(
    _ slug: String, _ closed: Int, pressed: String, _ context: String,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    expectShown(slug, false, context, file: file, line: line)
    expectCount(slug, closed, file: file, line: line)
    XCTAssertEqual(pressedLine(slug), "Pressed: \(pressed)", context, file: file, line: line)
    press(Self.space)
    expectShown(slug, true, "\(context): Space after it, on Share trip", file: file, line: line)
  }

  func testEveryExampleHasItsButtonsAndDialog() {
    for slug in Self.all {
      open(slug)
      for (part, name) in [("open", "Share trip"), ("edit", "Edit trip")] {
        XCTAssertEqual(control(slug, part).label, name, "\(slug) \(part)")
        XCTAssertEqual(control(slug, part).elementType, .button, "\(slug) \(part)")
      }
      expectCount(slug, 0)
      XCTAssertEqual(pressedLine(slug), "Pressed: none", slug)
      control(slug, "open").tap()
      expectShown(slug, true, "\(slug): a tap on Share trip")
      for (part, name) in [("cancel", "Cancel"), ("copy", "Copy link")] {
        XCTAssertEqual(control(slug, part).label, name, "\(slug) \(part)")
        XCTAssertEqual(control(slug, part).elementType, .button, "\(slug) \(part)")
      }
      XCTAssertEqual(control(slug, "title").label, Self.title, slug)
      XCTAssertEqual(control(slug, "message").label, Self.message, slug)
      // The screen behind the dialog is not there while it is open.
      for part in ["open", "edit", "count", "pressed"] {
        XCTAssertFalse(control(slug, part).exists, "\(slug): \(part) is there behind the dialog")
      }
      XCTAssertEqual(elements(labelled: "Edit trip").count, 0, slug)
      control(slug, "copy").tap()
      expectShown(slug, false, "\(slug): a tap on Copy link")
      expectCount(slug, 1)
      XCTAssertEqual(pressedLine(slug), "Pressed: Copy link", slug)
    }
  }

  // The dialog's own element: in good-material and bad-focus-left-behind
  // an element named by the title, besides the title itself, so two
  // elements have the title as their label (VoiceOver reads it twice,
  // FL-700); in bad-unnamed the dialog's node is there with no label, a
  // container XCUITest finds by its identifier; bad-overlay has no dialog
  // node. In both only the title has the title as its label.
  func testTheDialogsElementAndName() {
    for slug in Self.all {
      open(slug)
      control(slug, "open").tap()
      expectShown(slug, true, slug)
      let dialog = control(slug, "dialog")
      let titled = elements(labelled: Self.title).count
      print("C08TREE \(slug) | dialog element: \(dialog.exists ? "\"\(dialog.label)\" type \(dialog.elementType.rawValue)" : "none") | elements labelled the title: \(titled)")
      if Self.named.contains(slug) {
        XCTAssertTrue(dialog.exists, slug)
        XCTAssertEqual(dialog.label, Self.title, slug)
        XCTAssertEqual(titled, 2, "\(slug): the dialog and its title")
      } else if slug == "bad-unnamed" {
        XCTAssertTrue(dialog.exists, slug)
        XCTAssertEqual(dialog.label, "", slug)
        XCTAssertEqual(titled, 1, "\(slug): only the title is labelled with it")
      } else {
        XCTAssertFalse(dialog.exists, slug)
        XCTAssertEqual(titled, 1, "\(slug): only the title is labelled with it")
      }
    }
  }

  /// Names the stop that `tabs` Tabs reach after the dialog is opened from
  /// the keyboard, by what Space does there; closes the dialog after. For
  /// Shift+Tabs the dialog is opened by a Shift+Tab seen to arrive first.
  private func stopAfter(_ slug: String, tabs: Int, shift: Bool = false) -> String {
    if shift { showByShiftTab(slug) } else { showByKeyboard(slug) }
    if tabs > 0 { press(Self.tab, shift ? .shift : [], times: tabs) }
    press(Self.space)
    sleep(1)
    if !shown(slug) {
      // Cancel or Copy link: the last name on the line.
      return String(pressedLine(slug).split(separator: ",").last ?? "").replacingOccurrences(of: "Pressed: ", with: "")
        .trimmingCharacters(in: .whitespaces)
    }
    control(slug, "cancel").tap()
    expectShown(slug, false, "\(slug): a tap on Cancel")
    let line = pressedLine(slug)
    return line == "Pressed: Cancel" ? "none" : line.replacingOccurrences(of: "Pressed: ", with: "").replacingOccurrences(of: ", Cancel", with: "")
  }

  // good-material and bad-unnamed: Enter leaves focus on the dialog's
  // route, where Space presses nothing; Tab goes round its two buttons,
  // and Shift+Tab too.
  func testFocusGoesIntoTheDialogAndTabStaysInIt() {
    for slug in Self.focusIn {
      var stops: [String] = []
      for n in 0...4 { stops.append(stopAfter(slug, tabs: n)) }
      print("C08KEYS \(slug) | Tab: \(stops.joined(separator: " > "))")
      XCTAssertEqual(stops, ["none", "Cancel", "Copy link", "Cancel", "Copy link"], slug)
      var back: [String] = []
      for n in 1...3 { back.append(stopAfter(slug, tabs: n, shift: true)) }
      print("C08KEYS \(slug) | Shift+Tab: \(back.joined(separator: " > "))")
      XCTAssertEqual(back, ["Copy link", "Cancel", "Copy link"], slug)
    }
  }

  // The defects: keyboard focus stays on Share trip, behind the dialog, and
  // the first Tab goes on to Edit trip, behind it too, which Space presses
  // while the dialog stays open.
  func testFocusStaysBehindTheDialogInTheBadExamples() {
    for slug in ["bad-focus-left-behind", "bad-overlay"] {
      let stop = stopAfter(slug, tabs: 1)
      print("C08KEYS \(slug) | first Tab: \(stop)")
      XCTAssertEqual(stop, "Edit trip", slug)
    }
  }

  func testEscapeClosesTheDialog() throws {
    try requireEscapeKey()
    for slug in Self.focusIn {
      showByKeyboard(slug, keyLog: true)
      press(Self.tab)
      escape()
      expectClosed(slug, 1, pressed: "none", "\(slug): Escape")
    }
  }

  // The defects: Escape as soon as the dialog is open does nothing; a
  // second later the dialog is still shown. Then, in the same launch, the
  // positive control: Tab and Space press Edit trip, so keys arrive, and a
  // tap on Cancel closes the dialog.
  func testEscapeDoesNothingInTheBadExamples() throws {
    try requireEscapeKey()
    for slug in ["bad-focus-left-behind", "bad-overlay"] {
      showByKeyboard(slug, keyLog: true)
      escape()
      sleep(1)
      expectShown(slug, true, "\(slug): Escape")
      press(Self.tab)
      press(Self.space)
      control(slug, "cancel").tap()
      expectShown(slug, false, "\(slug): a tap on Cancel")
      XCTAssertEqual(pressedLine(slug), "Pressed: Edit trip, Cancel", slug)
    }
  }

  // L4. With VoiceOver on, tap() moves its cursor and doubleTap()
  // activates. After the double tap on Share trip the test reads what
  // VoiceOver said, then moves forward from where VoiceOver went by itself,
  // at most eight moves, stopping at a repeat.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    for slug in Self.all {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      let button = control(slug, "open")
      button.tap()
      sleep(2)
      let onButton = VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
      button.doubleTap()
      sleep(3)
      let opened = VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
      var walk: [String] = []
      for _ in 0..<8 {
        let next = VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent)
        if walk.last == next { break }
        walk.append(next)
      }
      try voiceOver.disable()
      print("C08VO \(slug) | button: \(onButton) / opened: \(opened) / then: \(walk.joined(separator: " / "))")
      XCTAssertEqual(onButton, "Share trip Button", slug)
      // When the dialog opens VoiceOver goes to its first element: in the
      // named examples the dialog's own, read as its name alone; in the
      // others the title.
      if Self.named.contains(slug) {
        XCTAssertEqual(opened, Self.title, slug)
      } else {
        XCTAssertEqual(opened, "\(Self.title) Heading", slug)
      }
      let heard = [opened] + walk
      XCTAssertTrue(heard.contains("\(Self.title) Heading"), "\(slug): the title as a heading: \(heard)")
      XCTAssertTrue(heard.contains { $0.hasPrefix(Self.message) }, "\(slug): \(heard)")
      XCTAssertTrue(heard.contains { $0.hasPrefix("Cancel") }, "\(slug): \(heard)")
      XCTAssertTrue(heard.contains { $0.hasPrefix("Copy link") }, "\(slug): \(heard)")
      XCTAssertFalse(heard.contains { $0.hasPrefix("Edit trip") || $0.hasPrefix("Share trip") }, "\(slug): \(heard)")
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
