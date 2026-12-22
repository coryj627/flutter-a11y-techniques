// L3 (tree and keyboard) and L4 (VoiceOver) for C10 Bottom sheet on iOS.
// Spec: docs/specs/C10-bottom-sheet.md.
//
// The keyboard is driven with XCUIElement.typeKey; Tab and Space reach
// Flutter, Enter is typed as "\n", and Escape is sent as Command+period,
// which arrives in Flutter as Escape on iOS 27 (I08,
// docs/evidence/probes/i08/README.md).
//
// XCUITest does not see where Flutter's keyboard focus is, so every stop
// is named by what Space does there: each button of the example adds its
// name to the line "Pressed: ..." on the example's screen (Filter, behind
// the sheet, included), and By distance and By length close the sheet. A
// stop where Space presses nothing is the sheet's own scope.
//
// iOS has no Back key, and VoiceOver's escape gesture (a two-finger scrub)
// cannot be made from XCUITest (I08), so what the gesture does is left to
// the widget tests, from the source.
import XCTest

final class C10BottomSheetUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "C10"
  static let countLabel = "Closed"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let all = ["good-material", "good-cupertino", "bad-unnamed", "bad-not-dismissible", "bad-persistent"]
  /// The examples whose sheet is modal: a route with a barrier.
  private static let modal = ["good-material", "good-cupertino", "bad-unnamed", "bad-not-dismissible"]
  /// The examples whose sheet is named by its title.
  private static let named = ["good-material", "good-cupertino", "bad-not-dismissible"]
  /// The examples whose sheet Escape closes.
  private static let escapes = ["good-material", "good-cupertino", "bad-unnamed"]
  /// The examples with Material's drag handle, a button named "Dismiss".
  private static let handled = ["good-material", "bad-unnamed", "bad-not-dismissible", "bad-persistent"]
  private static let title = "Sort trails"

  private static let enter = "\n"
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("c10-\(slug)-\(part)") }

  /// Opens `slug`; with `keyLog`, with the app's key log shown and the
  /// key modifiers warmed up (openWarmedUp), which is asserted to
  /// have pressed nothing, opened nothing and left the example on screen.
  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    if keyLog {
      openWarmedUp(slug, waitingFor: countElement(slug), file: file, line: line)
      XCTAssertTrue(control(slug, "open").exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
      XCTAssertEqual(pressedLine(slug), "Pressed: none", "\(slug): the warm-up pressed nothing", file: file, line: line)
      XCTAssertFalse(shown(slug), "\(slug): the warm-up opened nothing", file: file, line: line)
    } else {
      open(slug, waitingFor: countElement(slug), file: file, line: line)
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

  /// Whether the sheet is shown: its two buttons are on the screen.
  private func shown(_ slug: String) -> Bool {
    control(slug, "distance").exists && control(slug, "length").exists
  }

  /// Waits up to five seconds for the sheet to be shown, or gone.
  private func expectShown(
    _ slug: String, _ expected: Bool, _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let deadline = Date().addingTimeInterval(5)
    while shown(slug) != expected && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(shown(slug), expected, "\(context): the sheet \(expected ? "is not shown" : "is still shown")",
                   file: file, line: line)
  }

  /// The line of buttons pressed, as on the screen: "Pressed: none".
  private func pressedLine(_ slug: String) -> String { control(slug, "pressed").label }

  /// Opens `slug`, tabs to Change order (Back first), and presses Enter.
  private func showByKeyboard(
    _ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line
  ) {
    open(slug, keyLog: keyLog, file: file, line: line)
    press(Self.tab, times: 2)
    press(Self.enter)
    expectShown(slug, true, "\(slug): Enter on Change order", file: file, line: line)
    sleep(1)
  }

  /// Opens `slug` and its sheet by a Shift+Tab seen to arrive with its
  /// Shift: three Tabs to Filter, Shift+Tab back to Change order, and
  /// Enter, which opens the sheet only if the Shift arrived. On CI's
  /// iOS 26.5 a key with a modifier sent by XCUITest did not always arrive
  /// with it (I02, I04, I08; C06's first run). In CI runs 48430524131 and
  /// 48486260739 it was the first Shift+Tab after a launch that lost its
  /// Shift, in 11 of 19 launches, and no later Shift+Tab in a launch did:
  /// where the first Shift+Tab was a counted stop it reached one Tab's
  /// stop, and where this check came first Enter did not open the sheet.
  /// So a Shift press alone is sent first, right after the launch and
  /// before any Tab: no shortcut of the app takes Shift alone, and the
  /// check asserts it pressed nothing and opened nothing. It cannot change
  /// a stop the test counts: those are counted from the sheet opened by
  /// Enter on Change order, which this check reaches only by a Shift+Tab
  /// whose Shift arrived.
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
  /// Neither stopped it: on wave 6's pull requests three launches each
  /// lost the Shift (docs/waves/wave-6.md). In the probe
  /// (docs/evidence/probes/ios-modifiers/README.md) the first Shift+Tab
  /// after three Tabs lost its Shift in 6 of 16 launches, and in none
  /// of the 41 in which another key had been seen to arrive with its Shift.
  /// So the example is opened with the key log and warmed up that way first
  /// (openWarmedUp); the Shift alone and the Shift+Enter are kept.
  /// A launch where Enter does not open the sheet is
  /// set aside and the example opened again, up to three times. Each
  /// launch prints a C10KEYS line, so the loss rate on CI can be read from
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
        print("C10KEYS \(slug) | Shift+Tab from Filter, launch \(attempt): the sheet opened")
        sleep(1)
        return
      }
      print("C10KEYS \(slug) | Shift+Tab from Filter, launch \(attempt): Enter did not open the sheet")
    }
    XCTFail("\(slug): three Tabs, Shift+Tab and Enter did not open the sheet in three launches", file: file, line: line)
  }

  /// Expects the sheet closed on `slug`'s screen: its buttons gone, the
  /// count at `closed`, the line of buttons pressed at `pressed`, and
  /// keyboard focus back on Change order, from which Space opens the sheet
  /// again.
  private func expectClosed(
    _ slug: String, _ closed: Int, pressed: String, _ context: String,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    expectShown(slug, false, context, file: file, line: line)
    expectCount(slug, closed, file: file, line: line)
    XCTAssertEqual(pressedLine(slug), "Pressed: \(pressed)", context, file: file, line: line)
    press(Self.space)
    expectShown(slug, true, "\(context): Space after it, on Change order", file: file, line: line)
  }

  func testEveryExampleHasItsButtonsAndSheet() {
    for slug in Self.all {
      open(slug)
      for (part, name) in [("open", "Change order"), ("filter", "Filter")] {
        XCTAssertEqual(control(slug, part).label, name, "\(slug) \(part)")
        XCTAssertEqual(control(slug, part).elementType, .button, "\(slug) \(part)")
      }
      expectCount(slug, 0)
      XCTAssertEqual(control(slug, "order").label, "Sorted by distance", slug)
      XCTAssertEqual(pressedLine(slug), "Pressed: none", slug)
      control(slug, "open").tap()
      expectShown(slug, true, "\(slug): a tap on Change order")
      for (part, name) in [("distance", "By distance"), ("length", "By length")] {
        XCTAssertEqual(control(slug, part).label, name, "\(slug) \(part)")
        XCTAssertEqual(control(slug, part).elementType, .button, "\(slug) \(part)")
      }
      XCTAssertEqual(control(slug, "title").label, Self.title, slug)
      if Self.modal.contains(slug) {
        // The screen behind the sheet is not there while it is open.
        for part in ["open", "filter", "count", "order", "pressed"] {
          XCTAssertFalse(control(slug, part).exists, "\(slug): \(part) is there behind the sheet")
        }
        XCTAssertEqual(elements(labelled: "Filter").count, 0, slug)
      } else {
        // The defect of bad-persistent: the screen behind is there.
        for part in ["open", "filter", "count", "order", "pressed"] {
          XCTAssertTrue(control(slug, part).exists, "\(slug): \(part) is not there behind the sheet")
        }
      }
      control(slug, "length").tap()
      expectShown(slug, false, "\(slug): a tap on By length")
      expectCount(slug, 1)
      XCTAssertEqual(control(slug, "order").label, "Sorted by length", slug)
      XCTAssertEqual(pressedLine(slug), "Pressed: By length", slug)
    }
  }

  // The sheet's own element: in the named examples an element named by the
  // title, besides the title itself, so two elements have the title as
  // their label (VoiceOver did not read the first in the probe, FL-740);
  // bad-unnamed and bad-persistent have no such element. The drag handle,
  // a button named "Dismiss", at least 48 by 48 points, in the Material
  // sheets; the scrim, an element named "Scrim", in the two whose scrim can
  // be dismissed.
  func testTheSheetsElementHandleAndScrim() {
    for slug in Self.all {
      open(slug)
      control(slug, "open").tap()
      expectShown(slug, true, slug)
      sleep(1)
      let sheet = control(slug, "sheet")
      let titled = elements(labelled: Self.title).count
      let handles = app.buttons.matching(NSPredicate(format: "label == %@", "Dismiss"))
      let scrims = elements(labelled: "Scrim").count
      let handle = handles.count == 1 ? handles.element.frame.size : .zero
      print("C10TREE \(slug) | sheet element: \(sheet.exists ? "\"\(sheet.label)\"" : "none") | elements labelled the title: \(titled) | drag handles: \(handles.count) \(handle) | scrims: \(scrims)")
      if Self.named.contains(slug) {
        XCTAssertTrue(sheet.exists, slug)
        XCTAssertEqual(sheet.label, Self.title, slug)
        XCTAssertEqual(titled, 2, "\(slug): the sheet and its title")
      } else {
        XCTAssertFalse(sheet.exists, slug)
        XCTAssertEqual(titled, 1, "\(slug): only the title is labelled with it")
      }
      if Self.handled.contains(slug) {
        XCTAssertEqual(handles.count, 1, slug)
        XCTAssertGreaterThanOrEqual(handle.width, 48, slug)
        XCTAssertGreaterThanOrEqual(handle.height, 48, slug)
      } else {
        XCTAssertEqual(handles.count, 0, slug)
      }
      XCTAssertEqual(scrims, ["good-material", "bad-unnamed"].contains(slug) ? 1 : 0, "\(slug): the scrim")
    }
  }

  // The drag handle's tap is a semantics action only (`_DragHandle` in
  // material/bottom_sheet.dart): VoiceOver's double tap sends it, and the
  // widget tests perform it. XCUITest's tap is a touch, which the handle
  // does not answer: a second later the sheet is still shown, and its own
  // button then closes it. Touch users drag the handle down instead.
  func testATouchOnTheDragHandleDoesNotCloseTheSheet() {
    for slug in Self.handled {
      open(slug)
      control(slug, "open").tap()
      expectShown(slug, true, slug)
      sleep(1)
      app.buttons.matching(NSPredicate(format: "label == %@", "Dismiss")).element.tap()
      sleep(1)
      XCTAssertTrue(shown(slug), "\(slug): a touch on the drag handle")
      control(slug, "distance").tap()
      expectShown(slug, false, "\(slug): a tap on By distance")
      expectCount(slug, 1)
    }
  }

  /// Names the stop that `tabs` Tabs reach after the sheet is opened from
  /// the keyboard, by what Space does there; closes the sheet after. For
  /// Shift+Tabs the sheet is opened by a Shift+Tab seen to arrive first.
  private func stopAfter(_ slug: String, tabs: Int, shift: Bool = false) -> String {
    if shift { showByShiftTab(slug) } else { showByKeyboard(slug) }
    if tabs > 0 { press(Self.tab, shift ? .shift : [], times: tabs) }
    press(Self.space)
    sleep(1)
    if !shown(slug) {
      // By distance or By length: the last name on the line.
      return String(pressedLine(slug).split(separator: ",").last ?? "").replacingOccurrences(of: "Pressed: ", with: "")
        .trimmingCharacters(in: .whitespaces)
    }
    control(slug, "distance").tap()
    expectShown(slug, false, "\(slug): a tap on By distance")
    let line = pressedLine(slug)
    return line == "Pressed: By distance" ? "none"
      : line.replacingOccurrences(of: "Pressed: ", with: "").replacingOccurrences(of: ", By distance", with: "")
  }

  // The modal sheets: Enter leaves focus on the sheet's route, where Space
  // presses nothing; Tab goes round its two buttons, and Shift+Tab too.
  func testFocusGoesIntoTheSheetAndTabStaysInIt() {
    for slug in Self.modal {
      var stops: [String] = []
      for n in 0...4 { stops.append(stopAfter(slug, tabs: n)) }
      print("C10KEYS \(slug) | Tab: \(stops.joined(separator: " > "))")
      XCTAssertEqual(stops, ["none", "By distance", "By length", "By distance", "By length"], slug)
      var back: [String] = []
      for n in 1...3 { back.append(stopAfter(slug, tabs: n, shift: true)) }
      print("C10KEYS \(slug) | Shift+Tab: \(back.joined(separator: " > "))")
      XCTAssertEqual(back, ["By length", "By distance", "By length"], slug)
    }
  }

  // The defect of bad-persistent: keyboard focus stays on Change order, and
  // the first Tab goes on to Filter, behind the sheet, which Space presses
  // while the sheet stays open.
  func testFocusStaysOnTheScreenInBadPersistent() {
    let slug = "bad-persistent"
    let stop = stopAfter(slug, tabs: 1)
    print("C10KEYS \(slug) | first Tab: \(stop)")
    XCTAssertEqual(stop, "Filter", slug)
  }

  func testEscapeClosesTheSheet() throws {
    try requireEscapeKey()
    for slug in Self.escapes {
      showByKeyboard(slug, keyLog: true)
      press(Self.tab)
      escape()
      expectClosed(slug, 1, pressed: "none", "\(slug): Escape")
    }
  }

  // The defects: Escape does nothing in bad-not-dismissible and
  // bad-persistent; a second later the sheet is still shown. Then, in the
  // same launch, the positive control: Tab and Space press a button, so
  // keys arrive: By distance in bad-not-dismissible, which closes the
  // sheet, and Filter in bad-persistent, behind it; a tap on By distance
  // then closes that one.
  func testEscapeDoesNothingInTheBadExamples() throws {
    try requireEscapeKey()
    for slug in ["bad-not-dismissible", "bad-persistent"] {
      showByKeyboard(slug, keyLog: true)
      escape()
      sleep(1)
      expectShown(slug, true, "\(slug): Escape")
      press(Self.tab)
      press(Self.space)
      if slug == "bad-persistent" {
        expectShown(slug, true, "\(slug): Space on Filter")
        control(slug, "distance").tap()
      }
      expectShown(slug, false, "\(slug): after the positive control")
      XCTAssertEqual(pressedLine(slug), slug == "bad-persistent" ? "Pressed: Filter, By distance" : "Pressed: By distance",
                     slug)
    }
  }

  // L4. With VoiceOver on, tap() moves its cursor and doubleTap()
  // activates. After the double tap on Change order the test reads what
  // VoiceOver said, then moves forward from where VoiceOver went by
  // itself, at most eight moves, stopping at a repeat.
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
      print("C10VO \(slug) | button: \(onButton) / opened: \(opened) / then: \(walk.joined(separator: " / "))")
      XCTAssertEqual(onButton, "Change order Button", slug)
      let heard = [opened] + walk
      if Self.modal.contains(slug) {
        // When a modal sheet opens VoiceOver goes into it by itself, to its
        // first element: the drag handle in the Material sheets, named or
        // not, and the title in the Cupertino popup. iOS has no dialog
        // role, and VoiceOver did not read the named sheet's own element
        // (the probe, fixtures s2 and s6), so bad-unnamed's defect is not
        // heard here.
        XCTAssertEqual(opened, Self.handled.contains(slug) ? "Dismiss Button" : "\(Self.title) Heading", slug)
        XCTAssertTrue(heard.contains("\(Self.title) Heading"), "\(slug): the title as a heading: \(heard)")
        XCTAssertTrue(heard.contains { $0.hasPrefix("By distance") }, "\(slug): \(heard)")
        XCTAssertTrue(heard.contains { $0.hasPrefix("By length") }, "\(slug): \(heard)")
        XCTAssertFalse(heard.contains { $0.hasPrefix("Filter") || $0.hasPrefix("Change order") }, "\(slug): \(heard)")
      } else {
        // The defect of bad-persistent: VoiceOver stays on Change order, and
        // its moves reach Filter, on the screen behind the sheet.
        XCTAssertTrue(opened.hasPrefix("Change order") || opened == VoiceOverWalk.silent, "\(slug): \(opened)")
        XCTAssertTrue(heard.contains { $0.hasPrefix("Filter") }, "\(slug): \(heard)")
      }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
