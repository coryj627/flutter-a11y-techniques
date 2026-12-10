// L3 (tree, keyboard) and L4 (VoiceOver) for C14 Menu and menu button on
// iOS. Spec: docs/specs/C14-menu-button.md.
//
// The keyboard is driven as in I08 and C11: Tab, Space and the arrow keys
// reach Flutter, Enter is typed as "\n", and Escape is sent as
// Command+period, which arrives in Flutter as Escape (measured again in the
// C14 probe, docs/evidence/probes/c14/ios.txt). XCUITest does not see where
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

  /// As in I08: Command+period arrives as Escape every time on iOS 27 and
  /// later only.
  private func requireEscapeKey() throws {
    if !escapeKeyIsReliable {
      throw XCTSkip("Command+period does not arrive as Escape every time before iOS 27")
    }
  }

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("c14-\(slug)-\(part)") }
  private func status(_ slug: String) -> XCUIElement { control(slug, "status") }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: status(slug), file: file, line: line)
  }

  private func press(_ key: String, times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: [])
      usleep(700_000)
    }
  }

  /// The menu is on the screen: its three items are.
  private func shown(_ slug: String) -> Bool {
    Self.items.allSatisfy { control(slug, $0.lowercased()).exists }
  }

  /// Waits up to five seconds for the menu to be shown, or gone.
  private func expectShown(
    _ slug: String, _ expected: Bool, _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let deadline = Date().addingTimeInterval(5)
    while shown(slug) != expected && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(shown(slug), expected, "\(context): the menu \(expected ? "is not shown" : "is still shown")",
                   file: file, line: line)
  }

  /// Expects the menu still shown a second later, with nothing chosen.
  private func expectStillShown(_ slug: String, _ context: String, file: StaticString = #filePath, line: UInt = #line) {
    sleep(1)
    XCTAssertTrue(shown(slug), "\(context): the menu closed", file: file, line: line)
  }

  /// Whether Command+period arrives as Escape every time (see
  /// requireEscapeKey).
  private var escapeKeyIsReliable: Bool {
    ProcessInfo.processInfo.operatingSystemVersion.majorVersion >= 27
  }

  /// Expects the menu closed on `slug`'s own screen, the list sorted by
  /// `sortedBy`; with `focusBack`, Space then opens the menu again, so
  /// keyboard focus is back on Sort. Escape closes it again on iOS 27 and
  /// later; before, where Command+period does not arrive every time (CI's
  /// iOS 26 simulator kept the menu open in run 48424084391), a tap on
  /// `sortedBy`, the item already chosen, closes it, and the list stays
  /// sorted by it.
  private func expectClosed(
    _ slug: String, _ sortedBy: String, _ context: String, focusBack: Bool = true,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    let expected = "Sorted by: \(sortedBy)"
    let deadline = Date().addingTimeInterval(10)
    while (shown(slug) || !status(slug).exists || status(slug).label != expected) && Date() < deadline {
      usleep(200_000)
    }
    XCTAssertFalse(shown(slug), "\(context): the menu is still shown", file: file, line: line)
    XCTAssertTrue(status(slug).exists, "\(context): \(slug)'s status line is not on the screen", file: file, line: line)
    XCTAssertEqual(status(slug).label, expected, context, file: file, line: line)
    if focusBack {
      press(Self.space)
      expectShown(slug, true, "\(context): Space after it, on Sort", file: file, line: line)
      if escapeKeyIsReliable {
        escape()
        expectShown(slug, false, "\(context): Escape after that", file: file, line: line)
      } else {
        control(slug, sortedBy.lowercased()).tap()
        expectShown(slug, false, "\(context): a tap on \(sortedBy) after that", file: file, line: line)
      }
      XCTAssertEqual(status(slug).label, expected, "\(context): closed again", file: file, line: line)
    }
  }

  /// Opens `slug`, tabs to Sort (Back and Share first), and presses Enter.
  private func showByKeyboard(_ slug: String) {
    open(slug)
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
      expectClosed(slug, "Date", "\(slug): a tap on Date", focusBack: false)
    }
  }

  // Enter on Sort, then Down to Date (once from Name, twice from a
  // PopupMenuButton's scope, FL-780), and Enter chooses it; focus goes
  // back to Sort.
  func testEnterAndTheArrowKeysChooseAnItem() {
    for slug in Self.autofocus + Self.popups {
      showByKeyboard(slug)
      press(Self.down, times: Self.popups.contains(slug) ? 2 : 1)
      press(Self.enter)
      expectClosed(slug, "Date", "\(slug): Enter on Date")
    }
  }

  // APG: Tab leaves the menu. Here it moves between the items: two Tabs
  // from Name, and Space chooses Size (FL-781).
  func testTabStaysInTheOpenMenu() {
    for slug in Self.autofocus + Self.popups {
      showByKeyboard(slug)
      if Self.popups.contains(slug) { press(Self.down) }
      press(Self.tab, times: 2)
      press(Self.space)
      expectClosed(slug, "Size", "\(slug): Space after two Tabs")
    }
  }

  func testEscapeClosesTheMenu() throws {
    try requireEscapeKey()
    for slug in Self.autofocus + Self.popups + ["bad-no-autofocus"] {
      showByKeyboard(slug)
      escape()
      expectClosed(slug, "Name", "\(slug): Escape")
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
}
