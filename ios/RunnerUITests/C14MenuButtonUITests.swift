// L3 (tree, keyboard) and L4 (VoiceOver) for C14 Menu and menu button on
// iOS. Spec: docs/specs/C14-menu-button.md.
//
// The keyboard is driven as in I08 and C11: Tab, Space and the arrow keys
// reach Flutter, Enter is typed as "\n", and Escape is sent as
// Command+period, which arrives in Flutter as Escape (measured again in the
// C14 probe, docs/evidence/probes/c14/ios.txt), but before iOS 27 not every
// time (I08). So every test that sends Escape opens the example with the
// app's test-only key log (`?keylog=1`, KeyLog in lib/app/widgets.dart),
// reads it after each Escape, and judges what the example did only once
// the Escape is seen to have arrived; a launch where it did not is set
// aside (a C14KEYS line) and the example opened again, up to three
// launches (inLaunchWhereEscapeArrives). XCUITest does not see where
// Flutter's keyboard focus is, so a stop is named by what a key does there:
// Space on an item chooses it, and the status line says which; Space on
// Sort opens or closes the menu.
//
// iOS has no Back key, and VoiceOver's escape gesture cannot be made from
// XCUITest (I08), so what Back does is left to the widget tests.
import XCTest

final class C14MenuButtonUITests: XCTestCase, TechniqueUITest {
  static let technique = "C14"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let all = ["good-anchor", "good-popup", "good-cupertino", "bad-no-autofocus", "bad-popup-child"]
  /// The examples whose menu is a PopupMenuButton's route.
  private static let popups = ["good-popup", "bad-popup-child"]
  /// The examples whose first item takes keyboard focus when the menu opens.
  private static let autofocus = ["good-anchor", "good-cupertino"]
  private static let items = ["Name", "Date", "Size"]

  private static let enter = "\n"
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue
  private static let down = XCUIKeyboardKey.downArrow.rawValue

  /// Escape, as Command+period (see the top of the file).
  private func escape() {
    app.typeKey(".", modifierFlags: .command)
    usleep(700_000)
  }

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("c14-\(slug)-\(part)") }
  private func status(_ slug: String) -> XCUIElement { control(slug, "status") }

  /// Opens `slug`; with `keyLog`, with the app's key log shown.
  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    open(keyLog ? "\(slug)?keylog=1" : slug, waitingFor: status(slug), file: file, line: line)
    if keyLog {
      warmUpKeyModifiers(slug, file: file, line: line)
      XCTAssertTrue(status(slug).exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
    }
  }

  private func press(_ key: String, times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: [])
      usleep(700_000)
    }
  }

  /// The key log's line, "Last key: Escape, Escapes: 1", or "" when it is
  /// not on the screen. It is above every route, so a PopupMenuButton's
  /// menu, which takes the page out of the tree, leaves it in.
  private var keyLog: String {
    let log = element("key-log")
    return log.exists ? log.label : ""
  }

  /// How many Escapes the key log has seen, or nil when it cannot be read.
  private var escapesLogged: Int? {
    guard let range = keyLog.range(of: #"Escapes: (\d+)$"#, options: .regularExpression) else { return nil }
    return Int(keyLog[range].dropFirst("Escapes: ".count))
  }

  /// Sends Escape and waits up to three seconds for the key log to count
  /// it. True when it arrived. False, after a C14KEYS line, only when the
  /// log was read before and at the deadline and its count had not moved:
  /// the Escape did not arrive, and nothing in that launch is judged after
  /// it. A log that cannot be read, before or at the deadline, fails the
  /// test: that is the log failing, not the key.
  private func escapeArrived(_ context: String, file: StaticString = #filePath, line: UInt = #line) -> Bool {
    guard let before = escapesLogged else {
      XCTFail("\(context): the key log cannot be read before Escape (\"\(keyLog)\")", file: file, line: line)
      return false
    }
    escape()
    let deadline = Date().addingTimeInterval(3)
    var now = escapesLogged
    while (now ?? before) <= before && Date() < deadline {
      usleep(200_000)
      now = escapesLogged
    }
    guard let after = now else {
      XCTFail("\(context): the key log cannot be read after Escape (\"\(keyLog)\")", file: file, line: line)
      return false
    }
    if after > before { return true }
    print("C14KEYS \(context): Command+period did not arrive as Escape (key log: \"\(keyLog)\")")
    return false
  }

  /// Runs `steps`, which open an example with the key log and send Escape
  /// through escapeArrived, returning false as soon as one did not arrive.
  /// Such a launch is set aside and `steps` run again in a new one, up to
  /// three launches; then the test fails. Only the delivery is retried: a
  /// launch in which every Escape arrived is judged, and a check that
  /// fails there fails the test.
  private func inLaunchWhereEscapeArrives(
    _ context: String, file: StaticString = #filePath, line: UInt = #line, _ steps: () -> Bool
  ) {
    for attempt in 1...3 {
      if steps() {
        if attempt > 1 { print("C14KEYS \(context), launch \(attempt): every Escape arrived") }
        return
      }
      print("C14KEYS \(context), launch \(attempt): set aside, an Escape did not arrive")
    }
    XCTFail("\(context): Command+period did not arrive as Escape in three launches", file: file, line: line)
  }

  /// The menu is on the screen: its three items are.
  private func shown(_ slug: String) -> Bool {
    Self.items.allSatisfy { control(slug, $0.lowercased()).exists }
  }

  /// The menu is gone: none of its items is on the screen.
  private func gone(_ slug: String) -> Bool {
    Self.items.allSatisfy { !control(slug, $0.lowercased()).exists }
  }

  /// Waits up to five seconds for the menu to be shown (every item), or
  /// gone (no item).
  private func expectShown(
    _ slug: String, _ expected: Bool, _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let done = { expected ? self.shown(slug) : self.gone(slug) }
    let deadline = Date().addingTimeInterval(5)
    while !done() && Date() < deadline { usleep(200_000) }
    XCTAssertTrue(done(), "\(context): the menu \(expected ? "is not shown" : "is still shown")",
                  file: file, line: line)
  }

  /// Expects the menu still shown a second later, with nothing chosen.
  private func expectStillShown(_ slug: String, _ context: String, file: StaticString = #filePath, line: UInt = #line) {
    sleep(1)
    XCTAssertTrue(shown(slug), "\(context): the menu closed", file: file, line: line)
  }

  /// Expects the menu closed on `slug`'s own screen, the list sorted by
  /// `sortedBy`.
  private func expectClosed(
    _ slug: String, _ sortedBy: String, _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let expected = "Sorted by: \(sortedBy)"
    let deadline = Date().addingTimeInterval(10)
    while (!gone(slug) || !status(slug).exists || status(slug).label != expected) && Date() < deadline {
      usleep(200_000)
    }
    XCTAssertTrue(gone(slug), "\(context): the menu is still shown", file: file, line: line)
    XCTAssertTrue(status(slug).exists, "\(context): \(slug)'s status line is not on the screen", file: file, line: line)
    XCTAssertEqual(status(slug).label, expected, context, file: file, line: line)
  }

  /// After the menu closed with the list sorted by `sortedBy`: Space opens
  /// it again, so keyboard focus is back on Sort, and Escape closes it, the
  /// list still sorted by `sortedBy`. False, with nothing judged after it,
  /// when the Escape did not arrive.
  private func focusBackThenEscape(
    _ slug: String, _ sortedBy: String, _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) -> Bool {
    press(Self.space)
    expectShown(slug, true, "\(context): Space after it, on Sort", file: file, line: line)
    guard escapeArrived("\(context): Escape after that", file: file, line: line) else { return false }
    expectShown(slug, false, "\(context): Escape after that", file: file, line: line)
    XCTAssertEqual(status(slug).label, "Sorted by: \(sortedBy)", "\(context): Escape after that", file: file, line: line)
    return true
  }

  /// Opens `slug` (with the key log, for a test that sends Escape), tabs to
  /// Sort (Back and Share first), and presses Enter.
  private func showByKeyboard(_ slug: String, keyLog: Bool = false) {
    open(slug, keyLog: keyLog)
    press(Self.tab, times: 3)
    press(Self.enter)
    expectShown(slug, true, "\(slug): Enter on Sort")
  }

  // What each example's Sort and items are (4.1.2). Nothing on iOS says
  // menu, menu item, or a state (FL-775, FL-260); the items of MenuAnchor
  // and CupertinoMenuAnchor are static text, not buttons (FL-776); a
  // PopupMenuButton's page leaves the tree while its menu is open (FL-777);
  // bad-popup-child's Sort is not a button (FL-401).
  func testEveryExampleExposesItsButtonAndItems() {
    for slug in Self.all {
      open(slug)
      let sort = control(slug, "open")
      XCTAssertEqual(sort.label, slug == "bad-popup-child" ? "Sort\nShow menu" : "Sort", slug)
      XCTAssertEqual(sort.elementType, slug == "bad-popup-child" ? .staticText : .button, slug)
      XCTAssertEqual(sort.value as? String ?? "", "", "\(slug): Sort's value")
      sort.tap()
      expectShown(slug, true, "\(slug): a tap on Sort")
      let popup = Self.popups.contains(slug)
      for item in Self.items {
        let e = control(slug, item.lowercased())
        XCTAssertEqual(e.label, item, slug)
        XCTAssertEqual(e.elementType, popup ? .button : .staticText, "\(slug) \(item)")
      }
      XCTAssertEqual(status(slug).exists, !popup, "\(slug): the page under the menu")
      XCTAssertEqual(sort.exists, !popup, "\(slug): Sort under the menu")
      control(slug, "date").tap()
      expectClosed(slug, "Date", "\(slug): a tap on Date")
    }
  }

  // Enter on Sort, then Down to Size (twice from Name, three times from a
  // PopupMenuButton's scope, FL-780), Up back to Date, and Enter chooses
  // it: Date, not Size, so Up moved. Focus goes back to Sort, and Escape
  // closes the menu opened from there.
  func testEnterAndTheArrowKeysChooseAnItem() {
    for slug in Self.autofocus + Self.popups {
      let context = "\(slug): Enter on Date, after Down to Size and Up"
      inLaunchWhereEscapeArrives(context) {
        showByKeyboard(slug, keyLog: true)
        press(Self.down, times: Self.popups.contains(slug) ? 3 : 2)
        press(XCUIKeyboardKey.upArrow.rawValue)
        press(Self.enter)
        expectClosed(slug, "Date", context)
        return focusBackThenEscape(slug, "Date", context)
      }
    }
  }

  // APG: Tab leaves the menu. Here it moves between the items: two Tabs
  // from Name, and Space chooses Size (FL-781).
  func testTabStaysInTheOpenMenu() {
    for slug in Self.autofocus + Self.popups {
      let context = "\(slug): Space after two Tabs"
      inLaunchWhereEscapeArrives(context) {
        showByKeyboard(slug, keyLog: true)
        if Self.popups.contains(slug) { press(Self.down) }
        press(Self.tab, times: 2)
        press(Self.space)
        expectClosed(slug, "Size", context)
        return focusBackThenEscape(slug, "Size", context)
      }
    }
  }

  // Escape closes the menu, nothing chosen, and focus goes back to Sort.
  func testEscapeClosesTheMenu() {
    for slug in Self.autofocus + Self.popups + ["bad-no-autofocus"] {
      let context = "\(slug): Escape"
      inLaunchWhereEscapeArrives(context) {
        showByKeyboard(slug, keyLog: true)
        guard escapeArrived(context) else { return false }
        expectClosed(slug, "Name", context)
        return focusBackThenEscape(slug, "Name", context)
      }
    }
  }

  // The defect. Enter opens the menu with focus on Sort: Space there closes
  // it, so the stop was Sort, not an item (FL-778). Opened again, Up takes
  // focus to Share, above Sort: Space then chooses nothing and the menu
  // stays. The positive control is the first half, in the same launch.
  func testBadNoAutofocusFocusStaysOnSort() {
    let slug = "bad-no-autofocus"
    showByKeyboard(slug)
    press(Self.space)
    expectShown(slug, false, "\(slug): Space on Sort")
    XCTAssertEqual(status(slug).label, "Sorted by: Name", slug)
    press(Self.enter)
    expectShown(slug, true, "\(slug): Enter on Sort again")
    press(XCUIKeyboardKey.upArrow.rawValue)
    press(Self.space)
    expectStillShown(slug, "\(slug): Space after Up")
    XCTAssertEqual(status(slug).label, "Sorted by: Name", "\(slug): nothing chosen")
  }

  // L4. With VoiceOver on, tap() moves its cursor and doubleTap()
  // activates. On Sort, closed; after the double tap, where VoiceOver went
  // by itself, and three moves forward from there.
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
      try voiceOver.disable()
      print("C14VO \(slug) | button: \(onButton) / opened: \(opened) / then: \(walk.joined(separator: " / "))")
      XCTAssertTrue(shown(slug), "\(slug): the double tap opened the menu")
      // Sort: its name and Button, with nothing that says it opens a menu
      // or whether it is open (FL-775, FL-260); bad-popup-child's is "Sort
      // Show menu", with no Button (FL-401).
      if slug == "bad-popup-child" {
        XCTAssertEqual(onButton, "Sort Show menu", slug)
      } else {
        XCTAssertEqual(onButton, "Sort Button", slug)
      }
      if Self.popups.contains(slug) {
        // A PopupMenuButton's menu takes VoiceOver to its first item, a
        // button; then the others, and the barrier.
        XCTAssertEqual(opened, "Name Button", slug)
        XCTAssertEqual(walk, ["Date Button", "Size Button", "Dismiss menu"], slug)
      } else {
        // An anchor's menu leaves VoiceOver on Sort (FL-783); moves forward
        // from there find the items, read as text with no role (FL-776),
        // and stop on the last.
        XCTAssertEqual(opened, onButton, "\(slug): VoiceOver stayed on Sort")
        XCTAssertEqual(walk, ["Name", "Date", "Size"], slug)
      }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }

  func testProbeAfterPlainKeys() {
    continueAfterFailure = true
    let tab = XCUIKeyboardKey.tab.rawValue
    func log() -> String { element("key-log").label }
    /// Sends `key` with Shift; whether the log then has it down with Shift.
    func shifted(_ key: String) -> (Bool, String) {
      let old = Set(log().components(separatedBy: " "))
      app.typeKey(key, modifierFlags: .shift)
      usleep(700_000)
      let new = log().components(separatedBy: " |")[0].components(separatedBy: " ").filter { !old.contains($0) }
      let kept = new.contains { $0.contains(":d") && $0.contains("+S") && !$0.contains(":Shift") }
      return (kept, new.joined(separator: " "))
    }
    for round in 1...24 {
      for way in ["command", "shiftPeriod", "shiftEnter"] {
        open("good-anchor?keylog=1", waitingFor: element("key-log"))
        warmUpKeyModifiers(way)
        var warm = ""
        if way != "command" {
          for _ in 1...8 {
            let (kept, _) = shifted(way == "shiftPeriod" ? "." : "\n")
            warm += kept ? "S" : "x"
            if kept { break }
          }
        }
        XCTAssertTrue(status("good-anchor").exists, "the warm-up left the example")
        var line = ""
        for n in 1...4 {
          app.typeKey(tab, modifierFlags: [])
          usleep(700_000)
          let (kept, new) = shifted(tab)
          line += kept ? "S" : "x"
          if !kept { print("PROBE3EV \(way) \(round).\(n) \(new)") }
        }
        print("PROBE3 \(way) \(round) warm-up:\(warm.isEmpty ? "-" : warm) \(line)")
      }
    }
  }
}
