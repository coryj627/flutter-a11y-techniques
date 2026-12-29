// L3 (tree and keyboard) and L4 (VoiceOver) for C07 Tabs on iOS.
// Spec: docs/specs/C07-tabs.md.
//
// A tab is found by its label, which starts with the section's name; an
// identifier inside it is an element of its own (FL-007). The text buttons
// of bad-no-selected-state have identifiers.
//
// The keyboard is driven with XCUIElement.typeKey: Tab, Space and the arrow
// keys reach Flutter with no modifier (I02, I04). XCUITest does not see
// where Flutter's keyboard focus is, so a stop is named by what Space opens
// there, read from the line "Showing: ..." on the screen, or by the count
// of the panel's button. Space is never pressed where focus could be on the
// screen's Back.
//
// XCUITest cannot read traits, so that a panel's heading, or the one element
// of bad-panel-merged, is a heading is checked in the VoiceOver walk.
import XCTest

final class C07TabsUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "C07"
  static let countLabel = "Activations"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private struct Section {
    let id: String
    let tab: String
    let heading: String
    let first: String
    let second: String
    let action: String
    var name: String { String(tab.split(separator: ",")[0]) }
  }

  private static let overview = Section(id: "overview", tab: "Overview", heading: "About Fern", first: "A shared garden diary.", second: "Next meeting: 14 May.", action: "Follow Fern")
  private static let activity = Section(id: "activity", tab: "Activity", heading: "This week", first: "Two beds were planted.", second: "One tap was mended.", action: "Add a note")
  private static let files = Section(id: "files", tab: "Files", heading: "Shared files", first: "Garden plan, 2 pages.", second: "Seed list, 1 page.", action: "Upload a file")
  private static let messages = Section(id: "messages", tab: "Messages, 3 new", heading: "New messages", first: "Three are not read yet.", second: "The newest is from Robin.", action: "Write a message")
  private static let people = Section(id: "people", tab: "People", heading: "Members", first: "Six people garden here.", second: "Robin keeps the keys.", action: "Invite someone")

  private static let cupertino = "bad-cupertino-tab-bar"
  private static let noState = "bad-no-selected-state"
  private static let merged = "bad-panel-merged"
  private static let icons = "good-scrollable-icons"
  private static let tabBars = ["good-material", icons, merged]
  private static let all = tabBars + [noState, cupertino]

  private static func sections(_ slug: String) -> [Section] {
    slug == icons ? [overview, messages, activity, files, people] : [overview, activity, files]
  }

  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue
  private static let right = XCUIKeyboardKey.rightArrow.rawValue
  private static let left = XCUIKeyboardKey.leftArrow.rawValue
  private static let home = XCUIKeyboardKey.home.rawValue
  private static let end = XCUIKeyboardKey.end.rawValue

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("c07-\(slug)-\(part)") }

  /// The tab of `s`: by identifier in bad-no-selected-state, else by its label.
  private func tab(_ slug: String, _ s: Section) -> XCUIElement {
    if slug == Self.noState { return control(slug, s.id) }
    if slug == Self.cupertino {
      // The bar is below the panel, whose element has the open section's
      // name too: the lowest of the elements with this label is the tab.
      let named = elements(labelled: s.tab)
      let lowest = (0..<max(1, named.count)).max {
        named.element(boundBy: $0).frame.minY < named.element(boundBy: $1).frame.minY
      }
      return named.element(boundBy: lowest ?? 0)
    }
    return app.descendants(matching: .any)
      .matching(NSPredicate(format: "label BEGINSWITH %@", "\(s.tab)\nTab ")).firstMatch
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: control(slug, "showing"), file: file, line: line)
  }

  private func press(_ key: String, times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: [])
      usleep(700_000)
    }
  }

  private func showing(_ slug: String) -> String { control(slug, "showing").label }

  private func waitForShowing(_ slug: String, _ s: Section, file: StaticString = #filePath, line: UInt = #line) {
    let deadline = Date().addingTimeInterval(3)
    while showing(slug) != "Showing: \(s.name)" && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(showing(slug), "Showing: \(s.name)", slug, file: file, line: line)
    // The bar and the page slide for 300 ms.
    usleep(600_000)
  }

  // A tab of a TabBar has its name and "Tab 1 of 3" as its label, its
  // selected state, and no button type (FL-850). A CupertinoTabBar's has no
  // button type either (FL-854). Written to fail when Flutter gives one.
  func testEachTabHasItsNameAndStateButNoRole() {
    for slug in Self.tabBars + [Self.cupertino] {
      open(slug)
      let sections = Self.sections(slug)
      for on in sections.prefix(2) {
        tab(slug, on).tap()
        waitForShowing(slug, on)
        // The tabs past the second may be scrolled out of the bar's view.
        for (i, s) in sections.prefix(slug == Self.icons ? 2 : 3).enumerated() {
          let e = tab(slug, s)
          XCTAssertTrue(e.exists, "\(slug) \(s.id)")
          print("C07TREE \(slug) | \(s.id): type=\(e.elementType.rawValue) label=\(e.label.debugDescription) value=\(String(describing: e.value)) selected=\(e.isSelected)")
          XCTAssertEqual(e.label, slug == Self.cupertino ? s.tab : "\(s.tab)\nTab \(i + 1) of \(sections.count)", slug)
          XCTAssertEqual(e.isSelected, s.id == on.id, "\(slug) \(s.id)")
          XCTAssertNotEqual(e.elementType, .button, "\(slug) \(s.id)")
          XCTAssertNotEqual(e.elementType, .tab, "\(slug) \(s.id)")
        }
      }
      XCTAssertEqual(app.tabBars.count, 0, "\(slug): a tab bar element")
      XCTAssertEqual(app.tabGroups.count, 0, "\(slug): a tab group element")
    }
  }

  // The defect of bad-no-selected-state: buttons, none selected, whichever
  // panel is open. Written to fail when one gets a state.
  func testBadNoSelectedStateSaysNothingAboutTheOpenPanel() {
    let slug = Self.noState
    open(slug)
    for on in Self.sections(slug) {
      tab(slug, on).tap()
      waitForShowing(slug, on)
      for s in Self.sections(slug) {
        let e = tab(slug, s)
        XCTAssertEqual(e.elementType, .button, s.id)
        XCTAssertEqual(e.label, s.tab)
        XCTAssertFalse(e.isSelected, s.id)
        XCTAssertEqual((e.value as? String) ?? "", "", s.id)
      }
    }
  }

  // The visible label is an element, once; a panel's heading, texts and
  // button are elements of their own, each once.
  func testTheGroupLabelAndThePanelsParts() {
    for slug in Self.all where slug != Self.merged {
      open(slug)
      if slug != Self.cupertino { XCTAssertEqual(elements(labelled: "Project Fern").count, 1, slug) }
      for s in Self.sections(slug).prefix(2) {
        tab(slug, s).tap()
        waitForShowing(slug, s)
        for part in [s.heading, s.first, s.second, s.action] {
          XCTAssertEqual(elements(labelled: part).count, 1, "\(slug) \(part)")
        }
      }
    }
  }

  // The defect of bad-panel-merged: one element holds the heading and both
  // texts. Written to fail when they are apart.
  func testBadPanelMergedIsOneElement() {
    let slug = Self.merged
    open(slug)
    for s in Self.sections(slug) {
      tab(slug, s).tap()
      waitForShowing(slug, s)
      XCTAssertEqual(elements(labelled: "\(s.heading)\n\(s.first)\n\(s.second)").count, 1, s.id)
      for alone in [s.heading, s.first, s.second] { XCTAssertEqual(elements(labelled: alone).count, 0, alone) }
      // The positive control: the panel's button is an element of its own.
      XCTAssertEqual(elements(labelled: s.action).count, 1, s.id)
    }
  }

  func testATapOpensThePanelAndItsButtonWorks() {
    for slug in Self.all {
      open(slug)
      let sections = Self.sections(slug)
      for s in [sections[1], sections[0]] {
        tab(slug, s).tap()
        waitForShowing(slug, s)
      }
      control(slug, "action").tap()
      expectCount(slug, 1)
    }
  }

  // Each tab is a Tab stop; the arrow keys move focus and open nothing;
  // Right on the last tab and Left on the first stay there, since on a
  // phone no control lies further that way (the widget tests drive a window
  // where one does); Home and End do nothing (FL-852). After the extra
  // arrow at an end the opposite one is pressed, and moves: the keys do
  // arrive there. Space opens the tab with focus, and Tab goes on into the
  // panel.
  func testTabStopsAndArrowKeys() {
    for slug in Self.tabBars + [Self.noState] {
      open(slug)
      let sections = Self.sections(slug)
      let n = sections.count
      // Back, then the first tab; Right to the last, and one more.
      press(Self.tab, times: 2)
      press(Self.right, times: n)
      XCTAssertEqual(showing(slug), "Showing: Overview", "\(slug): the arrow keys opened a panel")
      press(Self.left)
      press(Self.space)
      waitForShowing(slug, sections[n - 2])
      press(Self.right)
      press(Self.space)
      waitForShowing(slug, sections[n - 1])
      press(Self.home)
      press(Self.left)
      press(Self.end)
      press(Self.space)
      // Home did nothing, Left moved one, End did nothing.
      waitForShowing(slug, sections[n - 2])
      press(Self.tab)
      press(Self.space)
      waitForShowing(slug, sections[n - 1])
      press(Self.tab)
      press(Self.space)
      expectCount(slug, 1)
      // From Back again, Tab alone reaches each tab in turn.
      press(Self.tab)
      for s in sections {
        press(Self.tab)
        press(Self.space)
        waitForShowing(slug, s)
      }
      // From the last tab, Left to the first and once more, then Right:
      // the second tab, if that Left stayed on the first. Had it gone to
      // Back, Right would end on the first, and Space opens that: Space is
      // not pressed on Back either way.
      press(Self.left, times: n)
      press(Self.right)
      press(Self.space)
      waitForShowing(slug, sections[1])
    }
  }

  // The defect of bad-cupertino-tab-bar (FL-854): Tab goes from Back to the
  // panel's button and round again. The button, reached each time round, is
  // the positive control. Space is pressed only where Tab has been counted
  // to the button. Written to fail when a tab takes focus.
  func testBadCupertinoTabBarIsNeverReachedByTab() {
    let slug = Self.cupertino
    open(slug)
    press(Self.tab, times: 2)
    press(Self.space)
    expectCount(slug, 1)
    // Two stops in all: Back, then the button again.
    press(Self.tab, times: 2)
    press(Self.space)
    expectCount(slug, 2)
    press(Self.tab, times: 4)
    press(Self.space)
    expectCount(slug, 3)
    XCTAssertEqual(showing(slug), "Showing: Overview")
  }

  // What VoiceOver says, each a whole utterance, in the forms C07's probe
  // measured (docs/evidence/probes/c07/ios.txt).

  /// Tab `i`: "selected" first when open, then its name and place, and no
  /// role (FL-850, FL-854); the text buttons "<name> Button", no state.
  private static func spoken(_ slug: String, _ i: Int, open: Bool) -> String {
    let all = sections(slug)
    if slug == noState { return "\(all[i].tab) Button" }
    return "\(open ? "selected " : "")\(all[i].tab) Tab \(i + 1) of \(all.count)"
  }

  /// What the moves back from the first tab read: the group's name, or the
  /// panel's button above the CupertinoTabBar. The bar of
  /// good-scrollable-icons is wider than the screen, and its scroll view is
  /// a stop with no speech between the two, as in V06's bad-scroll-row.
  private static func before(_ slug: String) -> [String] {
    if slug == cupertino { return ["\(overview.action) Button"] }
    return slug == icons ? [VoiceOverWalk.silent, "Project Fern"] : ["Project Fern"]
  }

  /// The moves forward from there: each tab, then the panel: its name, an
  /// item of its own (FL-320), and its parts; in bad-panel-merged one
  /// heading. The CupertinoTabBar is below its panel.
  private static func forward(_ slug: String) -> [String] {
    let tabs = before(slug).dropLast().reversed() + sections(slug).indices.map { spoken(slug, $0, open: $0 == 0) }
    return tabs + (slug == cupertino ? ["Showing: Overview"] : panel(slug, overview))
  }

  /// The panel of `s`, move by move.
  private static func panel(_ slug: String, _ s: Section) -> [String] {
    if slug == merged { return ["\(s.heading) \(s.first) \(s.second) Heading", "\(s.action) Button"] }
    return [s.name, "\(s.heading) Heading", s.first, s.second, "\(s.action) Button"]
  }

  // L4. With VoiceOver on, tap() puts its cursor on the open tab, which it
  // reads; a move back reads what comes before it; then a move forward to
  // each tab and on into the panel. Then the cursor is put on the second
  // tab, which is not open, and XCUITest's doubleTap() opens it: what
  // VoiceOver says in the next three seconds is recorded and judged, all of
  // it: nothing but the words it said last, on the tab. XCUITest's double
  // tap is a tap at the element, not VoiceOver's own gesture (C05), so this
  // is no evidence of what a user's own double tap says. currentSpeech()
  // gives the last utterance however old, so it does not show where the
  // cursor is: one move forward, to the third tab, and one back, to the
  // second, now open, do. In bad-cupertino-tab-bar the tab's node is
  // replaced, and VoiceOver reads the screen's Back (FL-854), new speech
  // that shows where the cursor went. From the second tab the moves go on
  // forward, past the last tab, into the panel that was just opened: its
  // own words, and none of the old panel's, which VoiceOver had read before
  // (I15 heard an element that was gone after a page was changed in place).
  // Then the last tab is opened too, and the first move from it is into its
  // panel. Nothing is read from XCUITest's tree between a double tap and
  // the moves after it. A move that captures no speech is taken back and
  // made again, by the shared walk's rule (VoiceOverWalk.afterNoSpeech).
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    // Every example is read and printed, also after one that fails.
    continueAfterFailure = true
    /// One move, and what it read. `previous` is what was read before it.
    func move(_ go: () throws -> String, back: () throws -> String, from previous: String?) throws -> String {
      func said(_ step: () throws -> String) throws -> String? {
        do { return VoiceOverWalk.normalized(try step()) }
        catch let error as NSError where VoiceOverWalk.isNoSpeech(error) { return nil }
      }
      if let text = try said(go) { return text }
      return VoiceOverWalk.afterNoSpeech(previous: previous, back: try said(back) ?? VoiceOverWalk.silent, again: try said(go))
    }
    for slug in Self.all {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      func current() -> String { VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent) }
      let sections = Self.sections(slug)
      tab(slug, sections[0]).tap()
      sleep(2)
      let first = current()
      let goForward = { try voiceOver.moveForward().utterance }
      let goBack = { try voiceOver.moveBackward().utterance }
      let before = Self.before(slug)
      var back: [String] = []
      for _ in before { back.append(try move(goBack, back: goForward, from: back.last ?? first)) }
      let expected = Self.forward(slug)
      var forward: [String] = []
      for _ in 0..<expected.count {
        forward.append(try move(goForward, back: goBack, from: forward.last ?? back.last))
      }
      // On the way out of view the bar of good-scrollable-icons may have
      // scrolled to its end: the second tab is put back in view by the first.
      tab(slug, sections[1]).tap()
      sleep(2)
      let refocus = current()
      tab(slug, sections[1]).doubleTap()
      var heard: [String] = []
      for _ in 0..<6 {
        usleep(500_000)
        let s = current()
        if heard.last != s { heard.append(s) }
      }
      var after: [String] = []
      var opened: [String] = []
      var direct: [String] = []
      let n = sections.count
      let intoOpened = (2..<n).map { Self.spoken(slug, $0, open: false) } + Self.panel(slug, sections[1])
      let intoLast = Self.panel(slug, sections[n - 1])
      if slug != Self.cupertino {
        after.append(try move(goForward, back: goBack, from: heard.last))
        after.append(try move(goBack, back: goForward, from: after.last))
        for _ in intoOpened { opened.append(try move(goForward, back: goBack, from: opened.last ?? after.last)) }
        tab(slug, sections[n - 1]).tap()
        sleep(2)
        let onLast = current()
        tab(slug, sections[n - 1]).doubleTap()
        sleep(3)
        direct.append(current())
        for _ in intoLast { direct.append(try move(goForward, back: goBack, from: direct.last)) }
        XCTAssertEqual(onLast, Self.spoken(slug, n - 1, open: false), slug)
      }
      try voiceOver.disable()
      let line = showing(slug)
      print("C07VO \(slug) | first: \(first) / back: \(back.joined(separator: " / ")) / forward: \(forward.joined(separator: " / ")) / second: \(refocus) / opened, heard: \(heard.joined(separator: " | "))\(after.isEmpty ? "" : " / then forward: \(after[0]) / back: \(after[1]) / on into the opened panel: \(opened.joined(separator: " / ")) / last tab opened, heard: \(direct[0]) / into its panel: \(direct.dropFirst().joined(separator: " / "))") / \(line)")
      XCTAssertEqual(first, Self.spoken(slug, 0, open: true), slug)
      XCTAssertEqual(back, before, slug)
      XCTAssertEqual(forward, expected, slug)
      XCTAssertEqual(refocus, Self.spoken(slug, 1, open: false), slug)
      XCTAssertEqual(line, "Showing: \(sections[slug == Self.cupertino ? 1 : n - 1].name)", slug)
      // The cursor stays on the tab; a CupertinoTabBar's goes to Back, and
      // nothing else is said on the way.
      if slug == Self.cupertino {
        XCTAssertTrue(heard == [refocus, "Back Button"] || heard == ["Back Button"], "\(slug): \(heard)")
      } else {
        XCTAssertEqual(heard, [refocus], slug)
        XCTAssertEqual(after, [Self.spoken(slug, 2, open: false), Self.spoken(slug, 1, open: true)], slug)
        // Written to fail when a move reads the panel that is gone, or stops
        // on something that says nothing.
        XCTAssertEqual(opened, intoOpened, slug)
        XCTAssertEqual(direct, [Self.spoken(slug, n - 1, open: false)] + intoLast, slug)
      }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
