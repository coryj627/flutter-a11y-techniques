// L3 (tree and keyboard) and L4 (VoiceOver) for F17 Segmented control on
// iOS. Spec: docs/specs/F17-segmented-control.md.
//
// A segment of a SegmentedButton is found by the identifier inside its label
// or icon, which joins the segment's element; the segments of
// CupertinoSlidingSegmentedControl and ToggleButtons by their labels (an
// identifier inside them would split the label off, FL-007).
//
// The keyboard is driven with XCUIElement.typeKey: Tab, Space and the arrow
// keys reach Flutter with no modifier (I02, I04). XCUITest does not see
// where Flutter's keyboard focus is, so a stop is named by what Space
// chooses there, read from the line "Chosen: ..." on the screen. Space is
// never pressed where focus could be on the screen's Back.
import XCTest

final class F17SegmentedControlUITests: XCTestCase, TechniqueUITest {
  static let technique = "F17"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let all = [
    "good-material", "good-multi", "good-cupertino", "bad-icons-unnamed", "bad-group-unnamed", "bad-toggle-buttons",
  ]
  private static let viewButtons = ["good-material", "bad-group-unnamed"]
  private static let styleButtons = ["good-multi", "bad-icons-unnamed"]
  private static let views = [("day", "Day"), ("week", "Week"), ("month", "Month"), ("year", "Year")]
  private static let styles = [("bold", "Bold"), ("italic", "Italic"), ("underline", "Underline")]

  private static func options(_ slug: String) -> [(String, String)] {
    if styleButtons.contains(slug) { return styles }
    if slug == "bad-toggle-buttons" { return Array(views.prefix(3)) }
    return views
  }

  private static func hasIds(_ slug: String) -> Bool { viewButtons.contains(slug) || styleButtons.contains(slug) }

  private static func groupLabel(_ slug: String) -> String {
    styleButtons.contains(slug) ? "Text style" : "Calendar view"
  }

  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue
  private static let right = XCUIKeyboardKey.rightArrow.rawValue
  private static let left = XCUIKeyboardKey.leftArrow.rawValue

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("f17-\(slug)-\(part)") }

  /// The segment `value` of `slug`: by its identifier, or by its label.
  private func segment(_ slug: String, _ value: String) -> XCUIElement {
    if Self.hasIds(slug) { return control(slug, value) }
    let name = Self.options(slug).first { $0.0 == value }!.1
    return element(labelled: name)
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: control(slug, "chosen"), file: file, line: line)
  }

  private func press(_ key: String, times: Int = 1, modifiers: XCUIElement.KeyModifierFlags = []) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: modifiers)
      usleep(700_000)
    }
  }

  private func chosenLine(_ slug: String) -> String { control(slug, "chosen").label }

  private func waitForChosen(_ slug: String, _ expected: String, file: StaticString = #filePath, line: UInt = #line) {
    let deadline = Date().addingTimeInterval(3)
    while chosenLine(slug) != expected && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(chosenLine(slug), expected, slug, file: file, line: line)
  }

  // Each segment chosen one at a time, or several at once: a button,
  // selected or not, with no value. No radio button on iOS (FL-047), and no
  // position ("1 of 4", FL-683). bad-icons-unnamed's have no label (its
  // defect). bad-toggle-buttons' are switches, value 0 or 1 (FL-035), the
  // role of a choice that can be one of several (its defect).
  func testEachSegmentHasItsRoleNameAndState() {
    for slug in Self.all {
      open(slug)
      let on = Self.styleButtons.contains(slug) ? "italic" : "week"
      for (value, name) in Self.options(slug) {
        let e = segment(slug, value)
        XCTAssertTrue(e.exists, "\(slug) \(value)")
        print("F17TREE \(slug) | \(value): type=\(e.elementType.rawValue) label=\(e.label) value=\(String(describing: e.value)) selected=\(e.isSelected) enabled=\(e.isEnabled)")
        XCTAssertEqual(e.label, slug == "bad-icons-unnamed" ? "" : name, "\(slug) \(value)")
        if slug == "bad-toggle-buttons" {
          XCTAssertEqual(e.elementType, .switch, "\(slug) \(value)")
          XCTAssertEqual(e.value as? String, value == on ? "1" : "0", "\(slug) \(value)")
        } else {
          XCTAssertEqual(e.elementType, .button, "\(slug) \(value)")
          XCTAssertEqual(e.isSelected, value == on, "\(slug) \(value)")
          XCTAssertEqual((e.value as? String) ?? "", "", "\(slug) \(value)")
        }
      }
    }
  }

  // The group: an element named by the label, with the identifier of the
  // Semantics container. bad-group-unnamed's label is static text of its
  // own, and no element has the group's identifier (its defect).
  func testTheGroupIsNamedByItsLabel() {
    for slug in Self.all {
      open(slug)
      let label = Self.groupLabel(slug)
      let named = elements(labelled: label)
      XCTAssertEqual(named.count, 1, slug)
      print("F17TREE \(slug) | group: type=\(named.firstMatch.elementType.rawValue) id=\(named.firstMatch.identifier)")
      if slug == "bad-group-unnamed" {
        XCTAssertEqual(named.firstMatch.elementType, .staticText, slug)
        XCTAssertFalse(control(slug, "group").exists, slug)
      } else {
        XCTAssertEqual(named.firstMatch.identifier, "f17-\(slug)-group", slug)
        XCTAssertNotEqual(named.firstMatch.elementType, .staticText, slug)
        XCTAssertNotEqual(named.firstMatch.elementType, .button, slug)
      }
    }
  }

  func testATapChoosesASegment() {
    for slug in Self.all {
      open(slug)
      if Self.styleButtons.contains(slug) {
        segment(slug, "bold").tap()
        waitForChosen(slug, "Chosen: Bold, Italic")
        segment(slug, "italic").tap()
        waitForChosen(slug, "Chosen: Bold")
      } else {
        segment(slug, "day").tap()
        waitForChosen(slug, "Chosen: Day")
        XCTAssertTrue(slug == "bad-toggle-buttons" ? (segment(slug, "day").value as? String) == "1" : segment(slug, "day").isSelected, slug)
      }
    }
  }

  // Year. In good-material it is not enabled. In good-cupertino
  // (disabledChildren) it is enabled to XCUITest, and a tap does nothing
  // (FL-682); written to fail when it is reported disabled. Then the
  // positive control: a tap on Month.
  func testADisabledSegment() {
    open("good-material")
    XCTAssertFalse(segment("good-material", "year").isEnabled)
    let slug = "good-cupertino"
    open(slug)
    let year = segment(slug, "year")
    XCTAssertTrue(year.isEnabled, slug)
    year.tap()
    usleep(1_000_000)
    XCTAssertEqual(chosenLine(slug), "Chosen: Week", slug)
    segment(slug, "month").tap()
    waitForChosen(slug, "Chosen: Month")
  }

  // A SegmentedButton: Tab reaches the first segment, the arrow keys move
  // focus and choose nothing (FL-681), and Space chooses where focus is.
  func testSegmentedButtonArrowKeysMoveWithoutChoosing() {
    for slug in Self.viewButtons + Self.styleButtons {
      let multi = Self.styleButtons.contains(slug)
      open(slug)
      let before = chosenLine(slug)
      press(Self.tab, times: 2)
      press(Self.right, times: 2)
      XCTAssertEqual(chosenLine(slug), before, "\(slug): the arrow keys chose")
      press(Self.left)
      press(Self.space)
      // Focus was on the second segment: Week (chosen already) or Italic.
      waitForChosen(slug, multi ? "Chosen: none" : "Chosen: Week")
      press(Self.tab)
      press(Self.space)
      waitForChosen(slug, multi ? "Chosen: Underline" : "Chosen: Month")
    }
  }

  // good-cupertino: one Tab stop, on the chosen segment; the arrow keys
  // choose and go round, past Year; Space does nothing on the chosen one.
  func testCupertinoArrowKeysChoose() {
    let slug = "good-cupertino"
    open(slug)
    press(Self.tab, times: 2)
    press(Self.right)
    waitForChosen(slug, "Chosen: Month")
    press(Self.right)
    waitForChosen(slug, "Chosen: Day")
    press(Self.left)
    waitForChosen(slug, "Chosen: Month")
    press(Self.space)
    XCTAssertEqual(chosenLine(slug), "Chosen: Month", slug)
  }

  func testBadToggleButtonsTabStopsAndSpace() {
    let slug = "bad-toggle-buttons"
    open(slug)
    press(Self.tab, times: 4)
    press(Self.space)
    waitForChosen(slug, "Chosen: Month")
  }

  // L4. With VoiceOver on, tap() puts its cursor on the first segment, which
  // it reads; one move back reads what comes before the segments (the
  // group's name); then a move forward to each segment in turn, the first
  // again included. Then the
  // cursor is put on the first segment again, which is not chosen, and
  // XCUITest's doubleTap() chooses it: what VoiceOver says in the next three
  // seconds is what the change gives without the cursor moving. XCUITest's
  // double tap is a tap at the element, not VoiceOver's own gesture, which
  // XCUIVoiceOverService cannot make (C05). In the first run VoiceOver said
  // nothing new after it, for Flutter's controls as for a native
  // UISegmentedControl (docs/evidence/probes/f17/ios.txt): what was heard is
  // recorded, not judged.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    let voiceOver = XCUIDevice.shared.voiceOverService
    for slug in Self.all {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      let options = Self.options(slug)
      let first = segment(slug, options[0].0)
      first.tap()
      sleep(2)
      var stops = [VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)]
      let before = VoiceOverWalk.normalized((try? voiceOver.moveBackward().utterance) ?? VoiceOverWalk.silent)
      for _ in 0..<options.count {
        stops.append(VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent))
      }
      first.tap()
      sleep(2)
      let refocus = VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
      first.doubleTap()
      var heard: [String] = []
      for _ in 0..<6 {
        usleep(500_000)
        let s = VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
        if heard.last != s { heard.append(s) }
      }
      try voiceOver.disable()
      let chosen = chosenLine(slug)
      print("F17VO \(slug) | first: \(stops[0]) / back: \(before) / forward: \(stops.dropFirst().joined(separator: " / ")) / again: \(refocus) / chosen, heard: \(heard.joined(separator: " | ")) / \(chosen)")
      // The forms measured in F17's first run, each a whole utterance.
      let names = options.map { $0.1 }
      let chosenAtStart = Self.styleButtons.contains(slug) ? "Italic" : "Week"
      func read(_ name: String, on: Bool, disabled: Bool) -> String {
        if slug == "bad-toggle-buttons" {
          return "\(name) Switch button \(on ? "on" : "off") Double tap to toggle setting."
        }
        // The defect of bad-icons-unnamed: no name, only the role.
        let label = slug == "bad-icons-unnamed" ? "" : "\(name) "
        return "\(on ? "selected " : "")\(label)\(disabled ? "dimmed " : "")Button"
      }
      // Year is read as dimmed only in the SegmentedButtons: good-cupertino's
      // is read as the others (FL-682).
      let dimmed = slug == "good-material" || slug == "bad-group-unnamed"
      let expected = names.map { read($0, on: $0 == chosenAtStart, disabled: dimmed && $0 == "Year") }
      XCTAssertEqual(stops[0], expected[0], slug)
      XCTAssertEqual(Array(stops.dropFirst()), expected, slug)
      // Back from the first segment: the label, in every example. In
      // bad-group-unnamed it is a text of its own, which VoiceOver reads
      // the same: on iOS that defect is in the tree, not in the speech.
      XCTAssertEqual(before, Self.groupLabel(slug), slug)
      XCTAssertEqual(refocus, expected[0], slug)
      XCTAssertEqual(chosen, Self.styleButtons.contains(slug) ? "Chosen: Bold, Italic" : "Chosen: Day", slug)
      // No position ("1 of 4") and no radio button, in any utterance
      // (FL-680).
      for spoken in stops + [before, refocus] + heard {
        XCTAssertNil(spoken.range(of: #"\d+ of \d+"#, options: .regularExpression), "\(slug): \(spoken)")
        XCTAssertFalse(spoken.lowercased().contains("radio"), "\(slug): \(spoken)")
      }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
