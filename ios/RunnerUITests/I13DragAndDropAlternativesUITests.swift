// L3 (tree, drag and keyboard) and L4 (VoiceOver) for I13 Drag and drop
// alternatives on iOS. Spec: docs/specs/I13-drag-and-drop-alternatives.md.
//
// Every move is read from where the trails are on the screen, and from the
// status line. XCUITest does not see where Flutter's keyboard focus is, so
// it is named by what Space does there: which trail moves, and which way.
// Return is not used (docs/evidence/probes/f12/ios.txt: it pressed nothing
// in the simulator). VoiceOver's actions rotor cannot be driven: the
// service has no call for it, so the list's own actions are not performed
// here; that VoiceOver says "Actions available" on a trail is.
import XCTest

final class I13DragAndDropAlternativesUITests: XCTestCase, TechniqueUITest {
  static let technique = "I13"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let trails = ["Lake loop", "Mill path", "Fern walk", "Ridge way"]
  private static let start = "Lake loop, Mill path, Fern walk, Ridge way"
  private static let lists = "Lake loop, Mill path, Fern walk | Ridge way"
  private static let oneList = ["good-material", "good-cupertino"]
  private static let good = ["good-material", "good-cupertino", "good-widgets"]
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue

  private func status(_ slug: String) -> XCUIElement { element("i13-\(slug)-status") }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: status(slug), settle: 1_000_000, file: file, line: line)
  }

  /// The trails from top to bottom; "|" where the heading Saturday comes
  /// between two.
  private func order() -> String {
    let byTop = Self.trails.map { ($0, element(labelled: $0).frame.midY) }.sorted { $0.1 < $1.1 }
    guard element(labelled: "Saturday").exists else { return byTop.map(\.0).joined(separator: ", ") }
    let line = element(labelled: "Saturday").frame.midY
    return byTop.filter { $0.1 < line }.map(\.0).joined(separator: ", ") + " | "
      + byTop.filter { $0.1 > line }.map(\.0).joined(separator: ", ")
  }

  private func wait(
    _ what: String, for expected: String, file: StaticString = #filePath, line: UInt = #line, _ read: () -> String
  ) {
    let end = Date().addingTimeInterval(5)
    while Date() < end && read() != expected { usleep(100_000) }
    XCTAssertEqual(read(), expected, what, file: file, line: line)
  }

  private func waitStatus(_ slug: String, _ expected: String, file: StaticString = #filePath, line: UInt = #line) {
    wait("\(slug): the status line", for: expected, file: file, line: line) { status(slug).label }
  }

  private func waitOrder(_ what: String, _ expected: String, file: StaticString = #filePath, line: UInt = #line) {
    wait(what, for: expected, file: file, line: line) { order() }
  }

  private func press(_ key: String, _ flags: XCUIElement.KeyModifierFlags = []) {
    app.typeKey(key, modifierFlags: flags)
    usleep(700_000)
  }

  private func button(_ label: String) -> XCUIElement { app.buttons[label].firstMatch }

  func testEachTrailIsOneElement_withItsNameAndState() {
    for slug in Self.good + ["bad-actions-only", "bad-drag-only", "bad-focus-lost"] {
      open(slug)
      for trail in Self.trails {
        XCTAssertEqual(elements(labelled: trail).count, 1, "\(slug): \(trail)")
        let row = element(labelled: trail)
        if Self.good.contains(slug) {
          // A radio button is a button here (FL-047), chosen or not.
          XCTAssertEqual(row.elementType, .button, "\(slug): \(trail)")
          XCTAssertEqual(row.isSelected, trail == "Lake loop", "\(slug): \(trail)")
        } else {
          XCTAssertNotEqual(row.elementType, .button, "\(slug): \(trail)")
        }
      }
      // Off the buttons that move a trail, and Back, no button is without a
      // trail's name.
      for label in app.buttons.allElementsBoundByIndex.map(\.label) {
        XCTAssertTrue(label == "Back" || label.hasPrefix("Move ") || Self.trails.contains(label), "\(slug): button \"\(label)\"")
      }
      if slug == "bad-actions-only" || slug == "bad-drag-only" {
        XCTAssertEqual(app.buttons.allElementsBoundByIndex.map(\.label), ["Back"], slug)
      }
    }
  }

  func testTheButtonsMoveATrailToBothEnds_whereTheyAreDisabled() {
    for slug in Self.oneList {
      open(slug)
      // FL-001: a disabled CupertinoButton is reported enabled.
      let off = slug == "good-cupertino"
      func ends(_ place: Int) {
        XCTAssertEqual(button("Move Lake loop up").isEnabled, place == 1 ? off : true, "\(slug): up at \(place)")
        XCTAssertEqual(button("Move Lake loop down").isEnabled, place == 4 ? off : true, "\(slug): down at \(place)")
      }
      ends(1)
      for (way, expected, place) in [
        ("down", "Mill path, Lake loop, Fern walk, Ridge way", 2),
        ("down", "Mill path, Fern walk, Lake loop, Ridge way", 3),
        ("down", "Mill path, Fern walk, Ridge way, Lake loop", 4),
        ("up", "Mill path, Fern walk, Lake loop, Ridge way", 3),
        ("up", "Mill path, Lake loop, Fern walk, Ridge way", 2),
        ("up", Self.start, 1),
      ] {
        button("Move Lake loop \(way)").tap()
        waitStatus(slug, "Lake loop is now \(place) of 4")
        waitOrder("\(slug): \(way)", expected)
        ends(place)
      }
    }
    open("good-widgets")
    button("Move Lake loop to Saturday").tap()
    waitOrder("good-widgets: to Saturday", "Mill path, Fern walk | Ridge way, Lake loop")
    button("Move Lake loop to Ideas").tap()
    waitOrder("good-widgets: to Ideas", "Mill path, Fern walk, Lake loop | Ridge way")
    waitStatus("good-widgets", "Lake loop is now in Ideas")
  }

  func testATapOnATrailsNameChoosesIt() {
    for slug in Self.good {
      open(slug)
      // The name, not the radio button at the start of the row.
      element(labelled: "Mill path").coordinate(withNormalizedOffset: CGVector(dx: 0.4, dy: 0.5)).tap()
      wait("\(slug): Mill path chosen", for: "true") { "\(element(labelled: "Mill path").isSelected)" }
      XCTAssertTrue(button(slug == "good-widgets" ? "Move Mill path to Saturday" : "Move Mill path up").exists, slug)
      XCTAssertEqual(status(slug).label, "Nothing moved yet", slug)
    }
  }

  private func drag(from: CGPoint, to: CGPoint, hold: TimeInterval) {
    func at(_ p: CGPoint) -> XCUICoordinate {
      app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: p.x, dy: p.y))
    }
    at(from).press(forDuration: hold, thenDragTo: at(to))
    usleep(1_500_000)
  }

  func testTheDragMovesATrail_fromItsHandleOnly() {
    for slug in Self.oneList + ["bad-focus-lost", "bad-actions-only"] {
      open(slug)
      let row = element(labelled: "Lake loop").frame
      let y = row.midY + (element(labelled: "Mill path").frame.midY - row.midY) * 4 / 3
      let name = CGPoint(x: row.midX, y: row.midY)
      // bad-actions-only is dragged by a long press anywhere on the row; the
      // others by the handle only.
      drag(from: name, to: CGPoint(x: name.x, y: y), hold: slug == "bad-actions-only" ? 0.05 : 1)
      XCTAssertEqual(order(), Self.start, "\(slug): a drag from the name")
      let handle = slug == "bad-focus-lost" ? row.minX + 24 : row.maxX - 24
      let from = slug == "bad-actions-only" ? name : CGPoint(x: handle, y: row.midY)
      drag(from: from, to: CGPoint(x: from.x, y: y), hold: slug == "bad-actions-only" ? 1 : 0.05)
      waitOrder("\(slug): the drag", "Mill path, Lake loop, Fern walk, Ridge way")
      waitStatus(slug, "Lake loop is now 2 of 4")
    }
    for slug in ["good-widgets", "bad-drag-only"] {
      open(slug)
      let from = element(labelled: "Lake loop").frame
      let to = element(labelled: "Ridge way").frame.midY
      drag(from: CGPoint(x: from.midX, y: from.midY), to: CGPoint(x: from.midX, y: to), hold: 0.05)
      XCTAssertEqual(order(), Self.lists, "\(slug): a drag from the name")
      drag(from: CGPoint(x: from.maxX - 24, y: from.midY), to: CGPoint(x: from.midX, y: to), hold: 0.05)
      waitOrder("\(slug): a drag from the handle", "Mill path, Fern walk | Ridge way, Lake loop")
    }
  }

  /// Tab goes Back, the chosen trail, the enabled button: Space there moves
  /// the trail each time, so focus stays on the button until the end. There
  /// the button is disabled and focus goes to the trail's radio button
  /// (FL-633), where Space moves nothing.
  func testSpaceOnMoveDownKeepsFocusUntilTheEnd() {
    for slug in Self.oneList {
      open(slug)
      for _ in 0..<3 { press(Self.tab) }
      for place in 2...4 {
        press(Self.space)
        waitStatus(slug, "Lake loop is now \(place) of 4")
      }
      press(Self.space)
      XCTAssertEqual(order(), "Mill path, Fern walk, Ridge way, Lake loop", "\(slug): the next Space")
      // Where focus is, shown by a key: one Tab from the radio button is
      // Move up, the only button enabled.
      press(Self.tab)
      press(Self.space)
      waitStatus(slug, "Lake loop is now 3 of 4")
    }
    open("good-widgets")
    for _ in 0..<3 { press(Self.tab) }
    for list in ["Saturday", "Ideas", "Saturday"] {
      press(Self.space)
      waitStatus("good-widgets", "Lake loop is now in \(list)")
    }
  }

  /// FL-633 as it is ordinarily met: a trail that was not first, chosen with
  /// the Down arrow and moved with Space, after Tab past Move up to Move
  /// down. At the end one more Space moves it back, so focus is on Move up.
  /// Written to fail when focus stays.
  func testMillPathByKeyboard_atTheEndTheNextSpaceMovesItBack() {
    for slug in Self.oneList {
      open(slug)
      for _ in 0..<2 { press(Self.tab) }
      press(XCUIKeyboardKey.downArrow.rawValue)
      wait("\(slug): Mill path chosen", for: "true") { "\(element(labelled: "Mill path").isSelected)" }
      for _ in 0..<2 { press(Self.tab) }
      for (place, expected) in [
        (3, "Lake loop, Fern walk, Mill path, Ridge way"),
        (4, "Lake loop, Fern walk, Ridge way, Mill path"),
        (3, "Lake loop, Fern walk, Mill path, Ridge way"),
      ] {
        press(Self.space)
        waitStatus(slug, "Mill path is now \(place) of 4")
        waitOrder("\(slug): at \(place)", expected)
      }
    }
    open("good-widgets")
    for _ in 0..<2 { press(Self.tab) }
    press(XCUIKeyboardKey.downArrow.rawValue)
    wait("good-widgets: Mill path chosen", for: "true") { "\(element(labelled: "Mill path").isSelected)" }
    press(Self.tab)
    press(Self.space)
    waitStatus("good-widgets", "Mill path is now in Saturday")
    waitOrder("good-widgets: Mill path", "Lake loop, Fern walk | Ridge way, Mill path")
  }

  /// FL-633, the other way there: Move up reached by Shift+Tab from Move
  /// down hands focus back to it at the start, and the next Space moves the
  /// same trail back down. Written to fail when focus stays.
  func testAtTheStartMoveUpHandsFocusToMoveDown_whichTheNextSpacePresses() {
    for slug in Self.oneList {
      openWarmedUp(slug, waitingFor: status(slug), settle: 1_000_000)
      for _ in 0..<3 { press(Self.tab) }
      press(Self.space)
      waitStatus(slug, "Lake loop is now 2 of 4")
      press(Self.tab, .shift)
      press(Self.space)
      waitStatus(slug, "Lake loop is now 1 of 4")
      press(Self.space)
      waitStatus(slug, "Lake loop is now 2 of 4")
    }
  }

  /// No key moves a trail in the two examples with no control: the arrow
  /// keys; then, with the example open again, Tab twice and Space, up to
  /// three times. A stop on a trail would come after Back. The control: Back
  /// is what Tab reaches, and Space there leaves the example.
  func testNoKeyMovesATrailWithoutAControl() {
    for (slug, at) in [("bad-actions-only", Self.start), ("bad-drag-only", Self.lists)] {
      open(slug)
      XCTAssertEqual(order(), at, slug)
      func unmoved(_ what: String) {
        XCTAssertEqual(order(), at, "\(slug): \(what)")
        XCTAssertEqual(status(slug).label, "Nothing moved yet", "\(slug): \(what)")
      }
      for key in [XCUIKeyboardKey.downArrow, .upArrow] { press(key.rawValue) }
      unmoved("the arrow keys")
      open(slug)
      press(Self.tab)
      var left = false
      var tabs = 1
      while !left && tabs < 4 {
        press(Self.tab)
        tabs += 1
        unmoved("Tab \(tabs)")
        press(Self.space)
        let end = Date().addingTimeInterval(4)
        while status(slug).exists && Date() < end { usleep(100_000) }
        left = !status(slug).exists
        if !left { unmoved("Space after Tab \(tabs)") }
      }
      print("I13KEYS \(slug) | Space left the example after Tab \(tabs): \(left)")
      XCTAssertTrue(left, "\(slug): Space on Back left the example")
    }
  }

  /// FL-813: focus is not on the button pressed after the move but on Move
  /// Lake loop down, so the next Space moves another trail. Written to fail
  /// when focus stays.
  func testBadFocusLost_theNextSpaceMovesAnotherTrail() {
    open("bad-focus-lost")
    // Back, then up and down for Lake loop, Mill path, and up for Fern walk.
    for _ in 0..<6 { press(Self.tab) }
    press(Self.space)
    print("I13KEYS bad-focus-lost | first Space: \(status("bad-focus-lost").label)")
    waitStatus("bad-focus-lost", "Fern walk is now 2 of 4")
    waitOrder("the first Space", "Lake loop, Fern walk, Mill path, Ridge way")
    press(Self.space)
    print("I13KEYS bad-focus-lost | second Space: \(status("bad-focus-lost").label)")
    waitStatus("bad-focus-lost", "Lake loop is now 2 of 4")
    waitOrder("the second Space", "Fern walk, Lake loop, Mill path, Ridge way")
  }

  /// What an example's VoiceOver walk gives: the button pressed; what is
  /// read on the chosen trail; what VoiceOver says by itself after a double
  /// tap on the button, and the trails' order then; and one move back and one
  /// forward after that, which show where its cursor is.
  private struct Walk {
    let button: String
    let trail: String
    let after: [String]
    let order: String
    let back: String
    let forward: String
  }

  // Forward is the button again, so the cursor stayed. In bad-focus-lost,
  // whose button moved, VoiceOver has gone to the first element, Back, reads
  // it by itself, and the next element is the title.
  private static func inOneList(_ trail: String) -> Walk {
    Walk(button: "Move Lake loop down", trail: trail, after: ["Lake loop is now 2 of 4"],
         order: "Mill path, Lake loop, Fern walk, Ridge way",
         back: "Move Lake loop up Button", forward: "Move Lake loop down Button")
  }
  private static let speech: [String: Walk] = [
    "good-material": inOneList("selected Lake loop Button Actions available"),
    "good-cupertino": inOneList("selected Lake loop Button Actions available"),
    "good-widgets": Walk(
      button: "Move Lake loop to Saturday", trail: "selected Lake loop Button", after: ["Lake loop is now in Saturday"],
      order: "Mill path, Fern walk | Ridge way, Lake loop",
      back: "selected Lake loop Button", forward: "Move Lake loop to Ideas Button"),
    "bad-focus-lost": Walk(
      button: "Move Fern walk up", trail: "Lake loop Actions available", after: ["Fern walk is now 2 of 4", "Back Button"],
      order: "Lake loop, Fern walk, Mill path, Ridge way",
      back: "Back Button", forward: "Move buttons in the rows that move Heading"),
  ]

  // L4. With VoiceOver on, tap() moves its cursor to the chosen trail, which
  // it reads, and then to a move button; a double tap presses it, and what
  // VoiceOver says by itself over five seconds is read; then the cursor goes
  // one back and one forward, to read where it is.
  func testVoiceOverSpeech() throws {
    // Every example is walked and printed, whatever an earlier one gave.
    continueAfterFailure = true
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String { VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent) }
    func forward() -> String { VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent) }
    func back() -> String { VoiceOverWalk.normalized((try? voiceOver.moveBackward().utterance) ?? VoiceOverWalk.silent) }
    /// Every change of what VoiceOver last said over `seconds`, after `first`.
    func listen(_ seconds: Double, after first: String) -> [String] {
      var heard: [String] = []
      var last = first
      let end = Date().addingTimeInterval(seconds)
      while Date() < end {
        let s = now()
        if s != last { heard.append(s); last = s }
        usleep(150_000)
      }
      return heard
    }
    for slug in Self.good + ["bad-focus-lost", "bad-actions-only", "bad-drag-only"] {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      guard let expected = Self.speech[slug] else {
        // No control: from the first trail to the status line.
        element(labelled: "Lake loop").tap()
        sleep(2)
        var walk = [now()]
        while walk.count < 12 && walk.last != "Nothing moved yet" { walk.append(forward()) }
        try voiceOver.disable()
        print("I13VO \(slug) | \(walk.joined(separator: " / "))")
        XCTAssertEqual(walk, slug == "bad-actions-only" ? Self.actionsWalk : Self.dragWalk, slug)
        continue
      }
      element(labelled: "Lake loop").tap()
      sleep(2)
      let trail = now()
      button(expected.button).tap()
      sleep(2)
      let onButton = now()
      button(expected.button).doubleTap()
      let after = listen(5, after: onButton)
      let moved = (status(slug).label, order())
      let before = back()
      let again = forward()
      try voiceOver.disable()
      print("I13VO \(slug) | trail: \(trail) / button: \(onButton) / "
        + "after the double tap: \(after.isEmpty ? "(nothing new)" : after.joined(separator: " / ")) / "
        + "one back: \(before) / one forward: \(again) / the order: \(moved.1)")
      XCTAssertEqual(trail, expected.trail, slug)
      XCTAssertEqual(onButton, "\(expected.button) Button", slug)
      XCTAssertEqual(after, expected.after, slug)
      XCTAssertEqual(before, expected.back, "\(slug): one back")
      XCTAssertEqual(again, expected.forward, "\(slug): one forward")
      XCTAssertEqual(moved.0, expected.after[0], "\(slug): the status line")
      XCTAssertEqual(moved.1, expected.order, "\(slug): the order")
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27")
    #endif
  }

  // The two examples with no control: every trail is read, and nothing that
  // moves it but, in the list, that it has actions.
  private static let actionsWalk = trails.map { "\($0) Actions available" } + ["Nothing moved yet"]
  private static let dragWalk = ["Lake loop", "Mill path", "Fern walk", "Saturday Heading", "Ridge way", "Nothing moved yet"]
}
