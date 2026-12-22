// L3 (tree and keyboard) and L4 (VoiceOver) for C09 Alert and
// confirmation dialog on iOS.
// Spec: docs/specs/C09-alert-dialog.md.
//
// The keyboard is driven with XCUIElement.typeKey; Tab and Space reach
// Flutter, Enter is typed as "\n", and Escape is sent as Command+period,
// which arrives in Flutter as Escape on iOS 27 (I08,
// docs/evidence/probes/i08/README.md).
//
// XCUITest does not see where Flutter's keyboard focus is, so every stop
// is named by what Space does there, read from the two counts on the
// example's screen once the alert is closed: Space on Cancel adds one to
// "Cancelled", Space on Delete one to "Deleted". A stop where Space does
// nothing is the alert's own scope ("none"); the alert is then closed with
// a tap on Cancel.
//
// iOS has no Back key, and VoiceOver's escape gesture (a two-finger scrub)
// cannot be made from XCUITest (I08), so what the gesture does is left to
// the widget tests, from the source.
import XCTest

final class C09AlertDialogUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "C09"
  static let countLabel = "Deleted"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let all = ["good-material", "bad-unnamed", "bad-focus-on-delete", "bad-dialog-role", "bad-cupertino"]
  /// The examples whose alert puts keyboard focus on Cancel as it opens.
  private static let focusOnCancel = ["good-material", "bad-unnamed", "bad-dialog-role"]
  /// The examples whose alert is Material's and answers the keyboard.
  private static let material = focusOnCancel + ["bad-focus-on-delete"]
  /// The examples whose alert's own node is named by its title.
  private static let named = ["bad-dialog-role"]
  /// The examples whose AlertDialog's semanticLabel, the title, names the
  /// route, on a node of its own inside the alert's (FL-721).
  private static let labelled = ["good-material", "bad-focus-on-delete"]
  private static let title = "Delete 3 photos?"
  private static let message = "They will be removed from Ridge loop and cannot be restored."

  private static let enter = "\n"
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("c09-\(slug)-\(part)") }

  /// Opens `slug`; with `keyLog`, with the app's key log shown and the key
  /// modifiers warmed up (openWarmedUp), which is asserted to have
  /// pressed nothing, opened nothing and left the example on screen. Every
  /// test that sends a key with a modifier opens its example so.
  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    if keyLog {
      openWarmedUp(slug, waitingFor: countElement(slug), file: file, line: line)
      XCTAssertTrue(control(slug, "open").exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
      XCTAssertTrue(counts(slug) == (0, 0), "\(slug): the warm-up pressed nothing", file: file, line: line)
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

  /// Whether the alert is shown: its two buttons are on the screen.
  private func shown(_ slug: String) -> Bool {
    control(slug, "cancel").exists && control(slug, "delete").exists
  }

  /// Waits up to five seconds for the alert to be shown, or gone.
  private func expectShown(
    _ slug: String, _ expected: Bool, _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let deadline = Date().addingTimeInterval(5)
    while shown(slug) != expected && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(shown(slug), expected, "\(context): the alert \(expected ? "is not shown" : "is still shown")",
                   file: file, line: line)
  }

  /// The line of cancellations, as on the screen: "Cancelled: 0".
  private func cancelledLine(_ slug: String) -> String { control(slug, "cancelled").label }

  /// The two counts, as on the screen once the alert is closed.
  private func counts(_ slug: String) -> (deleted: Int, cancelled: Int) {
    let number = { (label: String) in Int(label.split(separator: " ").last ?? "") ?? -1 }
    return (number(countElement(slug).label), number(cancelledLine(slug)))
  }

  /// Opens `slug`, tabs to Delete photos (Back first), and presses Enter.
  private func showByKeyboard(
    _ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line
  ) {
    open(slug, keyLog: keyLog, file: file, line: line)
    press(Self.tab, times: 2)
    press(Self.enter)
    expectShown(slug, true, "\(slug): Enter on Delete photos", file: file, line: line)
  }

  /// Expects the alert closed on `slug`'s screen with the counts at
  /// `deleted` and `cancelled`, and keyboard focus back on Delete photos,
  /// from which Space opens the alert again.
  private func expectClosed(
    _ slug: String, deleted: Int, cancelled: Int, _ context: String,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    expectShown(slug, false, context, file: file, line: line)
    expectCount(slug, deleted, file: file, line: line)
    XCTAssertEqual(cancelledLine(slug), "Cancelled: \(cancelled)", context, file: file, line: line)
    press(Self.space)
    expectShown(slug, true, "\(context): Space after it, on Delete photos", file: file, line: line)
  }

  func testEveryExampleHasItsButtonAndAlert() {
    for slug in Self.all {
      open(slug)
      XCTAssertEqual(control(slug, "open").label, "Delete photos", slug)
      XCTAssertEqual(control(slug, "open").elementType, .button, slug)
      expectCount(slug, 0)
      XCTAssertEqual(cancelledLine(slug), "Cancelled: 0", slug)
      control(slug, "open").tap()
      expectShown(slug, true, "\(slug): a tap on Delete photos")
      for (part, name) in [("cancel", "Cancel"), ("delete", "Delete")] {
        XCTAssertEqual(control(slug, part).label, name, "\(slug) \(part)")
        XCTAssertEqual(control(slug, part).elementType, .button, "\(slug) \(part)")
      }
      XCTAssertEqual(control(slug, "title").label, Self.title, slug)
      XCTAssertEqual(control(slug, "message").label, Self.message, slug)
      // The screen behind the alert is not there while it is open.
      for part in ["open", "count", "cancelled"] {
        XCTAssertFalse(control(slug, part).exists, "\(slug): \(part) is there behind the alert")
      }
      XCTAssertEqual(elements(labelled: "Ridge loop photos").count, 0, slug)
      control(slug, "delete").tap()
      expectShown(slug, false, "\(slug): a tap on Delete")
      expectCount(slug, 1)
      XCTAssertEqual(cancelledLine(slug), "Cancelled: 0", slug)
      control(slug, "open").tap()
      expectShown(slug, true, "\(slug): a tap on Delete photos")
      control(slug, "cancel").tap()
      expectShown(slug, false, "\(slug): a tap on Cancel")
      expectCount(slug, 1)
      XCTAssertEqual(cancelledLine(slug), "Cancelled: 1", slug)
    }
  }

  // The alert's own element. In bad-dialog-role an element named by the
  // title, besides the title itself (VoiceOver reads the title twice,
  // FL-700). In good-material and bad-focus-on-delete the alert's node has
  // no label, a container XCUITest finds by its identifier, and two
  // elements have the title as their label: AlertDialog's own node with its
  // semanticLabel, and the title (the probe,
  // docs/evidence/probes/c09/ios.txt: a13, a8). In bad-unnamed the alert's
  // node is there with no label too. In bad-unnamed and bad-cupertino only
  // the title has the title as its label.
  func testTheAlertsElementAndName() {
    for slug in Self.all {
      open(slug)
      control(slug, "open").tap()
      expectShown(slug, true, slug)
      let dialog = control(slug, "dialog")
      let titled = elements(labelled: Self.title).count
      print("C09TREE \(slug) | alert element: \(dialog.exists ? "\"\(dialog.label)\" type \(dialog.elementType.rawValue)" : "none") | elements labelled the title: \(titled)")
      if Self.named.contains(slug) {
        XCTAssertTrue(dialog.exists, slug)
        XCTAssertEqual(dialog.label, Self.title, slug)
        XCTAssertEqual(titled, 2, "\(slug): the alert and its title")
      } else if Self.labelled.contains(slug) {
        XCTAssertTrue(dialog.exists, slug)
        XCTAssertEqual(dialog.label, "", slug)
        XCTAssertEqual(titled, 2, "\(slug): AlertDialog's own node and the title")
      } else {
        if slug == "bad-unnamed" {
          XCTAssertTrue(dialog.exists, slug)
          XCTAssertEqual(dialog.label, "", slug)
        }
        XCTAssertEqual(titled, 1, "\(slug): only the title is labelled with it")
      }
      control(slug, "cancel").tap()
      expectShown(slug, false, slug)
    }
  }

  /// Names the stop that `tabs` Tabs reach after the alert is opened from
  /// the keyboard, by what Space does there: "Cancel", "Delete" or "none".
  /// Closes the alert after.
  private func stopAfter(_ slug: String, tabs: Int, shift: Bool = false) -> String {
    showByKeyboard(slug, keyLog: shift)
    if tabs > 0 { press(Self.tab, shift ? .shift : [], times: tabs) }
    press(Self.space)
    sleep(1)
    if shown(slug) {
      control(slug, "cancel").tap()
      expectShown(slug, false, "\(slug): a tap on Cancel")
      return counts(slug) == (0, 1) ? "none" : "other: \(counts(slug))"
    }
    switch counts(slug) {
    case (0, 1): return "Cancel"
    case (1, 0): return "Delete"
    case let other: return "other: \(other)"
    }
  }

  // APG: focus goes to the least destructive choice. Enter on Delete
  // photos leaves focus on Cancel; Tab goes round the two buttons, and
  // Shift+Tab too.
  func testFocusGoesToCancelAndTabStaysInTheAlert() {
    for slug in Self.focusOnCancel {
      var stops: [String] = []
      for n in 0...3 { stops.append(stopAfter(slug, tabs: n)) }
      print("C09KEYS \(slug) | Tab: \(stops.joined(separator: " > "))")
      XCTAssertEqual(stops, ["Cancel", "Delete", "Cancel", "Delete"], slug)
      var back: [String] = []
      for n in 1...2 { back.append(stopAfter(slug, tabs: n, shift: true)) }
      print("C09KEYS \(slug) | Shift+Tab: \(back.joined(separator: " > "))")
      XCTAssertEqual(back, ["Delete", "Cancel"], slug)
    }
  }

  // The defect: focus starts on Delete, and Space at once deletes. Written
  // to fail if focus starts anywhere else. The positive control: one Tab
  // reaches Cancel.
  func testFocusStartsOnDeleteInBadFocusOnDelete() {
    let slug = "bad-focus-on-delete"
    let stops = [stopAfter(slug, tabs: 0), stopAfter(slug, tabs: 1)]
    print("C09KEYS \(slug) | Tab: \(stops.joined(separator: " > "))")
    XCTAssertEqual(stops, ["Delete", "Cancel"], slug)
  }

  // The defect (FL-440): no stop in the alert; Space does nothing after
  // any number of Tabs.
  func testNoKeyReachesTheCupertinoAlertsButtons() {
    let slug = "bad-cupertino"
    var stops: [String] = []
    for n in 0...2 { stops.append(stopAfter(slug, tabs: n)) }
    print("C09KEYS \(slug) | Tab: \(stops.joined(separator: " > "))")
    XCTAssertEqual(stops, ["none", "none", "none"], slug)
  }

  func testEscapeClosesTheAlertAsCancel() throws {
    try requireEscapeKey()
    for slug in Self.material {
      showByKeyboard(slug, keyLog: true)
      escape()
      expectClosed(slug, deleted: 0, cancelled: 1, "\(slug): Escape")
    }
  }

  // The defect (FL-440): Escape does nothing; a second later the alert is
  // still shown. Then, in the same launch, the positive control: a tap on
  // Cancel closes it.
  func testEscapeDoesNothingInTheCupertinoAlert() throws {
    try requireEscapeKey()
    let slug = "bad-cupertino"
    showByKeyboard(slug, keyLog: true)
    escape()
    sleep(1)
    expectShown(slug, true, "\(slug): Escape")
    control(slug, "cancel").tap()
    expectShown(slug, false, "\(slug): a tap on Cancel")
    expectCount(slug, 0)
    XCTAssertEqual(cancelledLine(slug), "Cancelled: 1", slug)
  }

  // L4. With VoiceOver on, tap() moves its cursor and doubleTap()
  // activates. After the double tap on Delete photos the test reads what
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
      print("C09VO \(slug) | button: \(onButton) / opened: \(opened) / then: \(walk.joined(separator: " / "))")
      XCTAssertEqual(onButton, "Delete photos Button", slug)
      // When the alert opens VoiceOver goes to its first element: in
      // bad-dialog-role the alert's own, read as its name alone; in the
      // others the title, as a heading (the probe: a13).
      if Self.named.contains(slug) {
        XCTAssertEqual(opened, Self.title, slug)
      } else {
        XCTAssertEqual(opened, "\(Self.title) Heading", slug)
      }
      let heard = [opened] + walk
      XCTAssertTrue(heard.contains("\(Self.title) Heading"), "\(slug): the title as a heading: \(heard)")
      XCTAssertTrue(heard.contains { $0.hasPrefix(Self.message) }, "\(slug): \(heard)")
      XCTAssertTrue(heard.contains { $0.hasPrefix("Cancel") }, "\(slug): \(heard)")
      XCTAssertTrue(heard.contains { $0.hasPrefix("Delete Button") || $0 == "Delete" }, "\(slug): \(heard)")
      XCTAssertFalse(heard.contains { $0.hasPrefix("Delete photos") || $0.hasPrefix("Ridge loop photos") },
                     "\(slug): \(heard)")
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
