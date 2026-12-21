// L3 (tree, keyboard) and L4 (VoiceOver) for F14 Multi-selection list on
// iOS. Spec: docs/specs/F14-multi-selection-list.md.
//
// iOS has no checkbox: a CheckboxListTile is a switch whose value is "1" or
// "0" (FL-035). A ListTile with `selected` is a button with the selected
// trait. The list roles give no list element on iOS (FL-310). XCUITest does
// not see where Flutter's keyboard focus is, so a stop is named by what a
// key does there: Space or Enter chooses the item with focus, which the
// status line shows.
import XCTest

final class F14MultiSelectionListUITests: XCTestCase, TechniqueUITest {
  static let technique = "F14"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = true
  }

  private static let all = ["good-checkbox-list", "bad-selected-tiles", "bad-check-mark-only"]
  private static let toppings = ["Cheese", "Olives", "Peppers"]
  private static let label = "Toppings, choose any"

  private static let tab = XCUIKeyboardKey.tab.rawValue
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let down = XCUIKeyboardKey.downArrow.rawValue

  private func part(_ slug: String, _ name: String) -> XCUIElement { element("f14-\(slug)-\(name)") }
  private func item(_ slug: String, _ name: String) -> XCUIElement { part(slug, name.lowercased()) }
  private func status(_ slug: String) -> XCUIElement { part(slug, "status") }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: status(slug), file: file, line: line)
  }

  private func press(_ key: String, _ flags: XCUIElement.KeyModifierFlags = [], times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: flags)
      usleep(700_000)
    }
  }

  /// Waits up to five seconds for the status line to say "Chosen: `chosen`".
  private func expectChosen(_ slug: String, _ chosen: String, _ context: String = "",
                            file: StaticString = #filePath, line: UInt = #line) {
    let expected = "Chosen: \(chosen)"
    let deadline = Date().addingTimeInterval(5)
    while status(slug).label != expected && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(status(slug).label, expected, "\(slug) \(context)", file: file, line: line)
  }

  /// A tap from the element's own frame: its centre.
  private func tapCentre(_ e: XCUIElement) {
    e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
  }

  func testTheLabelIsReadOnceAndNoElementIsAList() {
    for slug in Self.all {
      open(slug)
      // The visible label is left out of the semantics and named the list
      // node; on iOS that node is a container of no kind, with the label
      // (FL-310). Nothing is a list, a table or a collection.
      XCTAssertEqual(elements(labelled: Self.label).count, 1, slug)
      XCTAssertEqual(app.staticTexts.matching(NSPredicate(format: "label == %@", Self.label)).count, 0, slug)
      XCTAssertEqual(app.tables.count, 0, slug)
      XCTAssertEqual(app.collectionViews.count, 0, slug)
    }
  }

  func testGoodCheckboxListHasSwitchesOnOrOff() {
    let slug = "good-checkbox-list"
    open(slug)
    func expectValues(_ want: [String: String]) {
      for (name, value) in want {
        let e = item(slug, name)
        // Flutter 3.47.5: a checkbox is a switch on iOS (FL-035).
        XCTAssertEqual(e.elementType, .switch, name)
        XCTAssertEqual(e.label, name, name)
        XCTAssertEqual(e.value as? String, value, name)
        XCTAssertFalse(e.isSelected, name)
      }
    }
    expectValues(["Cheese": "1", "Olives": "0", "Peppers": "0"])
    tapCentre(item(slug, "Olives"))
    expectChosen(slug, "Cheese, Olives")
    expectValues(["Cheese": "1", "Olives": "1", "Peppers": "0"])
  }

  func testBadSelectedTilesAreButtonsSelectedOrNotSelected() {
    let slug = "bad-selected-tiles"
    open(slug)
    func expectSelected(_ want: [String: Bool]) {
      for (name, on) in want {
        let e = item(slug, name)
        XCTAssertEqual(e.elementType, .button, name)
        XCTAssertEqual(e.label, name, name)
        XCTAssertEqual(e.isSelected, on, name)
        XCTAssertEqual(e.value as? String ?? "", on ? "" : "Not selected", name)
      }
    }
    expectSelected(["Cheese": true, "Olives": false, "Peppers": false])
    tapCentre(item(slug, "Olives"))
    expectChosen(slug, "Cheese, Olives")
    expectSelected(["Cheese": true, "Olives": true, "Peppers": false])
  }

  func testBadCheckMarkOnlyHasButtonsWithNoState() {
    let slug = "bad-check-mark-only"
    open(slug)
    func expectNoState() {
      for name in Self.toppings {
        let e = item(slug, name)
        XCTAssertEqual(e.elementType, .button, name)
        XCTAssertEqual(e.label, name, name)
        XCTAssertFalse(e.isSelected, name)
        XCTAssertEqual(e.value as? String ?? "", "", name)
      }
    }
    expectNoState()
    expectChosen(slug, "Cheese")
    tapCentre(item(slug, "Olives"))
    expectChosen(slug, "Cheese, Olives")
    expectNoState()
  }

  // The keyboard: Tab to the first item, Space unchooses it, Down moves to
  // the next and chooses nothing, Space chooses it, Tab to the third, which
  // Enter chooses; each item is a Tab stop of its own (FL-791).
  func testKeysMoveAndChoose() {
    for slug in Self.all {
      open(slug)
      // Back, then Cheese.
      press(Self.tab, times: 2)
      press(Self.space)
      expectChosen(slug, "none", "Space on the first stop in the list")
      press(Self.down)
      expectChosen(slug, "none", "Down")
      press(Self.space)
      expectChosen(slug, "Olives", "Space after Down")
      press(Self.tab)
      press("\n")
      expectChosen(slug, "Olives, Peppers", "Enter after Tab")
      // Tab leaves the list only after its last item: from Peppers, Tab
      // goes to Order, where Space chooses nothing.
      press(Self.tab)
      press(Self.space)
      expectChosen(slug, "Olives, Peppers", "Space after Tab from the last item")
    }
  }

  // L4. With VoiceOver on, a tap moves its cursor to Cheese (`cheese`);
  // moveForward() to Olives (`olives`); a double tap chooses Olives, and
  // what VoiceOver says then is `toggled`; moveBackward() and moveForward()
  // read Olives again (`again`). Each is compared whole. After the double
  // tap VoiceOver's current speech is still what it said for Olives before
  // it (`toggled`, as in the probe): nothing new is said of the change, and
  // the new state is heard only when VoiceOver comes back to the item.
  // good-checkbox-list is a switch (FL-035).
  private let speech: [String: [String: String]] = [
    "good-checkbox-list": [
      "cheese": "Cheese Switch button on Double tap to toggle setting.",
      "olives": "Olives Switch button off Double tap to toggle setting.",
      "toggled": "Olives Switch button off Double tap to toggle setting.",
      "again": "Olives Switch button on Double tap to toggle setting.",
    ],
    "bad-selected-tiles": [
      "cheese": "selected Cheese Button",
      "olives": "Olives Not selected Button",
      "toggled": "Olives Not selected Button",
      "again": "selected Olives Button",
    ],
    "bad-check-mark-only": [
      "cheese": "Cheese Button",
      "olives": "Olives Button",
      "toggled": "Olives Button",
      "again": "Olives Button",
    ],
  ]

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String {
      VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
    }
    func move(_ forward: Bool) -> String {
      do {
        return VoiceOverWalk.normalized(try (forward ? voiceOver.moveForward() : voiceOver.moveBackward()).utterance)
      } catch let error as NSError where VoiceOverWalk.isNoSpeech(error) {
        return VoiceOverWalk.silent
      } catch {
        return "(error)"
      }
    }
    var failures: [String] = []
    for slug in Self.all {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      var got: [String: String] = [:]
      let cheese = item(slug, "Cheese")
      tapCentre(cheese)
      sleep(2)
      got["cheese"] = now()
      got["olives"] = move(true)
      item(slug, "Olives").doubleTap()
      sleep(3)
      got["toggled"] = now()
      _ = move(false)
      got["again"] = move(true)
      try voiceOver.disable()
      expectChosenQuietly(slug, "Cheese, Olives", &failures)
      let rows = ["cheese", "olives", "toggled", "again"]
      print("F14VO \(slug) | " + rows.map { "\($0): \(got[$0] ?? "")" }.joined(separator: " / "))
      for row in rows {
        let want = speech[slug]?[row]
        if got[row] != want { failures.append("\(slug) \(row): \"\(got[row] ?? "")\", not \"\(want ?? "(none recorded)")\"") }
      }
    }
    XCTAssertTrue(failures.isEmpty, failures.joined(separator: "\n"))
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }

  private func expectChosenQuietly(_ slug: String, _ chosen: String, _ failures: inout [String]) {
    let label = status(slug).label
    if label != "Chosen: \(chosen)" { failures.append("\(slug): the status line said \"\(label)\" after the double tap") }
  }
}
