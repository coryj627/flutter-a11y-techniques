// L3 (tree, keyboard, and touch) and L4 (VoiceOver) for I14 Scrolling
// regions on iOS. Spec: docs/specs/I14-scrolling-regions.md.
//
// The scroll keys here are Command+Down and Command+Up, which Flutter maps
// on iOS to a scroll by a line: XCUITest's Page Up and Page Down do not
// reach Flutter (docs/evidence/probes/i04/README.md), so those two keys are
// not verified on iOS. The keys are a hardware keyboard's with Full
// Keyboard Access off (FL-824). Every keyboard test opens its example with
// openWarmedUp, which sees Command arrive first, and reads the app's key
// log: a key that moves nothing is one that arrived and was not used. Where
// the same key is pressed twice, Command+period between them, which the log
// counts as an Escape, says that the second is not the first one's entry
// and that Command still arrives.
//
// XCUITest does not see where Flutter's focus is. In the boxes and the row a
// stop of Tab is named by what Enter does there: the line under the example
// says which button was pressed. The screens of text have no such line, and
// both Back and Done close them, so their rounds are "after one Tab" and
// "after two Tabs"; that focus is on Back and then on Done is checked by the
// widget tests.
//
// Flutter cuts a part's frame to the scroll view it is in, so a part that is
// partly out of view still ends inside it: only the room under the last part,
// or the height of a button, says that all of it is in view.
import XCTest

final class I14ScrollingRegionsUITests: XCTestCase, TechniqueUITest {
  static let technique = "I14"
  let app = XCUIApplication()

  private static let cards = "good-sideways-cards"
  private static let screens = ["good-material", "good-cupertino", "bad-own-controller"]
  private static let parts = ["booking", "boarding", "luggage", "animals", "weather", "refunds"]
  private static let boats = ["alder", "birch", "cedar", "elm", "fern", "hazel"]

  override func setUp() {
    continueAfterFailure = false
  }

  private func part(_ slug: String, _ name: String) -> XCUIElement { element("i14-\(slug)-\(name)") }

  /// Opens the example, on its own screen where it has one; with `keys`,
  /// with the key log shown and the modifiers warmed up.
  private func open(_ slug: String, keys: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    let onScreen = Self.screens.contains(slug)
    let first = part(slug, onScreen ? "open" : slug == Self.cards ? "alder" : "booking")
    if keys {
      openWarmedUp(slug, waitingFor: first, settle: 500_000, file: file, line: line)
    } else {
      open(slug, waitingFor: first, settle: 500_000, file: file, line: line)
    }
    if onScreen {
      first.tap()
      XCTAssertTrue(part(slug, "booking").waitForExistence(timeout: 10), "\(slug)'s own screen", file: file, line: line)
      usleep(1_000_000)
    }
  }

  private func lastKey() -> String { element("key-log").label }

  /// Presses a key and fails unless the key log then names it.
  private func press(_ key: String, _ flags: XCUIElement.KeyModifierFlags = [], named name: String, file: StaticString = #filePath, line: UInt = #line) {
    app.typeKey(key, modifierFlags: flags)
    let deadline = Date().addingTimeInterval(3)
    while !lastKey().hasPrefix("Last key: \(name),") && Date() < deadline { usleep(50_000) }
    XCTAssertTrue(lastKey().hasPrefix("Last key: \(name),"), "\(name) arrived: \(lastKey())", file: file, line: line)
    usleep(700_000)
  }

  private func lineDown() { press(XCUIKeyboardKey.downArrow.rawValue, .command, named: "Arrow Down") }
  private func escapes() -> Int { Int(lastKey().components(separatedBy: "Escapes: ").last ?? "") ?? -1 }

  /// Command+Down where it is to move nothing, and Command+period after it.
  private func lineDownForNothing(file: StaticString = #filePath, line: UInt = #line) {
    press(XCUIKeyboardKey.downArrow.rawValue, .command, named: "Arrow Down", file: file, line: line)
    let before = escapes()
    app.typeKey(".", modifierFlags: .command)
    let deadline = Date().addingTimeInterval(3)
    while escapes() <= before && Date() < deadline { usleep(50_000) }
    XCTAssertGreaterThan(escapes(), before, "Command arrives beside the key: \(lastKey())", file: file, line: line)
    usleep(700_000)
  }

  private func lineUp() { press(XCUIKeyboardKey.upArrow.rawValue, .command, named: "Arrow Up") }
  private func tab() { press(XCUIKeyboardKey.tab.rawValue, named: "Tab") }
  private func shiftTab() { press(XCUIKeyboardKey.tab.rawValue, .shift, named: "Tab") }
  /// "\n", as the other suites send Enter: XCUIKeyboardKey.return did not
  /// arrive as a key.
  private func enter() { press("\n", named: "Enter") }

  /// Where the parts are on the screen: it changes when they scroll.
  private func top(_ slug: String, _ name: String = "booking") -> CGFloat {
    let e = part(slug, name)
    return e.exists ? e.frame.minY.rounded() : -.infinity
  }

  private func expectLastPressed(_ slug: String, _ what: String, file: StaticString = #filePath, line: UInt = #line) {
    let last = part(slug, "last")
    let deadline = Date().addingTimeInterval(5)
    while last.label != "Last pressed: \(what)" && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(last.label, "Last pressed: \(what)", slug, file: file, line: line)
  }

  /// Command+Down until all of the last part is in view, and Command+Up back
  /// to the start. The part has 8 points of room under it and the text's view
  /// ends 8 or 9 above Done: cut off, the part ends at 8 or 9 above Done, and
  /// whole, at 16 or 17.
  private func scrollToTheEndAndBack(_ slug: String, _ when: String) {
    let start = top(slug)
    let done = part(slug, "done").frame.minY
    var presses = 0
    func ended() -> Bool {
      let contact = part(slug, "contact")
      return contact.exists && contact.frame.maxY <= done - 12 && contact.frame.height > 20
    }
    XCTAssertFalse(ended(), "\(slug): the last part is out of view at the start")
    lineDown()
    XCTAssertNotEqual(top(slug), start, "\(slug), \(when): Command+Down moves the text")
    presses += 1
    while !ended() && presses < 40 { lineDown(); presses += 1 }
    XCTAssertTrue(ended(), "\(slug), \(when): all of the last part comes into view")
    var back = 0
    while top(slug) != start && back < 45 { lineUp(); back += 1 }
    XCTAssertEqual(top(slug), start, "\(slug), \(when): Command+Up goes back to the start")
    print("I14KEYS \(slug), \(when): Command+Down \(presses) times to the end, Command+Up \(back) back")
  }

  private func goodScreen(_ slug: String) {
    open(slug, keys: true)
    scrollToTheEndAndBack(slug, "just opened")
    tab()
    scrollToTheEndAndBack(slug, "after one Tab")
    tab()
    scrollToTheEndAndBack(slug, "after two Tabs")
    // Focus is on a button that closes the screen, Back or Done.
    enter()
    XCTAssertTrue(part(slug, "open").waitForExistence(timeout: 5), "\(slug): Enter closes the screen")
  }

  func testGoodMaterialTextMovesWithTheScrollKeys() { goodScreen("good-material") }

  func testGoodCupertinoTextMovesWithTheScrollKeys() { goodScreen("good-cupertino") }

  /// The defect: the keys arrive and the text does not move, as the screen
  /// opens, after one Tab, and after two. The control: a finger moves it.
  func testBadOwnControllerTextDoesNotMoveWithTheScrollKeys() {
    let slug = "bad-own-controller"
    open(slug, keys: true)
    let start = top(slug)
    for when in ["just opened", "after one Tab", "after two Tabs"] {
      if when != "just opened" { tab() }
      for _ in 0..<2 {
        lineDownForNothing()
        XCTAssertEqual(top(slug), start, "Command+Down, \(when)")
      }
    }
    app.swipeUp()
    usleep(1_500_000)
    XCTAssertNotEqual(top(slug), start, "a finger scrolls it")
    enter()
    XCTAssertTrue(part(slug, "open").waitForExistence(timeout: 5), "Enter closes the screen")
  }

  func testGoodControlsInsideIsScrolledByTabAndByTheScrollKeys() {
    let slug = "good-controls-inside"
    open(slug, keys: true)
    let start = top(slug)
    let end = part(slug, "continue").frame.minY
    tab()
    for name in Self.parts {
      tab()
      let button = part(slug, "save-\(name)")
      XCTAssertTrue(button.exists && button.frame.height >= 40 && button.frame.maxY <= end + 1 && button.frame.minY >= start - 8, "all of \(name)'s button is in the box: \(button.frame)")
      enter()
      expectLastPressed(slug, "Save \(name.capitalized)")
    }
    tab()
    enter()
    expectLastPressed(slug, "Continue")
    // A new launch, focus on the box's first button: the scroll keys.
    open(slug, keys: true)
    tab()
    tab()
    var presses = 0
    func ended() -> Bool {
      // A button out of view has an empty frame (FL-823), and one partly
      // in view a low one: its height says that all of it is in the box.
      let last = part(slug, "save-refunds")
      return last.exists && last.frame.height >= 40 && last.frame.maxY <= end + 1
    }
    XCTAssertFalse(ended(), "the last button is out of view at the start")
    while !ended() && presses < 30 { lineDown(); presses += 1 }
    XCTAssertTrue(ended(), "the end of the last part comes into the box")
    XCTAssertGreaterThan(presses, 0)
    print("I14KEYS \(slug): Command+Down \(presses) times to the end")
    enter()
    expectLastPressed(slug, "Save Booking")
  }

  /// FL-826: Tab scrolls only on, and Shift+Tab only back, by default. After
  /// the scroll keys have taken the box away from focus, each brings what it
  /// reaches wholly into view; Enter says what that is. One test for each, so
  /// that each is seen to fail on its own.
  func testTabInTheBoxShowsWhatItReachesAfterTheScrollKeys() { boxAfterTheScrollKeys(back: false) }
  func testShiftTabInTheBoxShowsWhatItReachesAfterTheScrollKeys() { boxAfterTheScrollKeys(back: true) }

  private func boxAfterTheScrollKeys(back: Bool) {
    let slug = "good-controls-inside"
    open(slug, keys: true)
    let start = top(slug)
    let end = part(slug, "continue").frame.minY
    func whole(_ name: String) -> Bool {
      let button = part(slug, "save-\(name)")
      return button.exists && button.frame.height >= 40 && button.frame.maxY <= end + 1 && button.frame.minY >= start - 8
    }
    let names = back ? Self.parts.reversed() : Self.parts
    // To Back, and to the first button, or on to the last.
    for _ in 0...(back ? names.count : 1) { tab() }
    enter()
    expectLastPressed(slug, "Save \(names[0].capitalized)")
    var presses = 0
    if back {
      while top(slug) != start && presses < 40 { lineUp(); presses += 1 }
    } else {
      while !whole("refunds") && presses < 30 { lineDown(); presses += 1 }
    }
    XCTAssertTrue(whole(names.last!) && !whole(names[0]), "the button with focus is scrolled away")
    for name in names.dropFirst() {
      if back { shiftTab() } else { tab() }
      XCTAssertTrue(whole(name), "\(back ? "Shift+Tab" : "Tab"): all of \(name)'s button is in the box")
      enter()
      expectLastPressed(slug, "Save \(name.capitalized)")
    }
  }

  /// The same for the row (FL-826), scrolled away from focus by taps on its
  /// track.
  func testTabInTheRowShowsWhatItReachesAfterTheTrack() { rowAfterTheTrack(back: false) }
  func testShiftTabInTheRowShowsWhatItReachesAfterTheTrack() { rowAfterTheTrack(back: true) }

  private func rowAfterTheTrack(back: Bool) {
    open(Self.cards, keys: true)
    let screen = app.windows.firstMatch.frame
    let first = part(Self.cards, "alder").frame
    func whole(_ boat: String) -> Bool {
      let card = part(Self.cards, boat)
      return card.exists && card.frame.width >= 199 && card.frame.minX >= first.minX - 1 && card.frame.maxX <= screen.maxX - first.minX + 1
    }
    let boats = back ? Self.boats.reversed() : Self.boats
    for _ in 0...(back ? boats.count : 1) { tab() }
    enter()
    XCTAssertEqual(part(Self.cards, "chosen").label, "Chosen boat: \(boats[0].capitalized)", "before the track")
    // The bar is the last 16 of the 40 points under the cards.
    var taps = 0
    while !whole(boats.last!) && taps < 9 {
      app.windows.firstMatch.coordinate(withNormalizedOffset: .zero)
        .withOffset(CGVector(dx: back ? first.minX + 6 : screen.maxX - first.minX - 6, dy: first.maxY + 40 - 8)).tap()
      usleep(900_000)
      taps += 1
    }
    XCTAssertTrue(whole(boats.last!) && !whole(boats[0]), "the card with focus is scrolled away")
    for boat in boats.dropFirst() {
      if back { shiftTab() } else { tab() }
      XCTAssertTrue(whole(boat), "\(back ? "Shift+Tab" : "Tab"): all of \(boat) is in view")
      enter()
      XCTAssertEqual(part(Self.cards, "chosen").label, "Chosen boat: \(boat.capitalized)", back ? "Shift+Tab" : "Tab")
    }
  }

  /// The defect (FL-820): Tab goes from Back past the box to Continue, and
  /// no key moves the box at any stop. The control: a finger moves it.
  func testBadTextBoxIsPassedByTabAndMovedByNoKey() {
    let slug = "bad-text-box"
    open(slug, keys: true)
    /// The box against the line after it, as the page may scroll too.
    func inBox() -> CGFloat { (top(slug) - top(slug, "continue")).rounded() }
    let start = inBox()
    for stop in ["nothing", "Back", "Continue"] {
      if stop != "nothing" { tab() }
      for _ in 0..<2 {
        lineDownForNothing()
        XCTAssertEqual(inBox(), start, "Command+Down with focus on \(stop)")
      }
    }
    enter()
    expectLastPressed(slug, "Continue")
    XCTAssertEqual(inBox(), start)
    let from = part(slug, "continue").coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 40, dy: -60))
    from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: 0, dy: -120)))
    usleep(1_500_000)
    XCTAssertNotEqual(inBox(), start, "a finger scrolls it")
    // The whole round: the stop after Continue is Back, which Enter presses.
    tab()
    enter()
    XCTAssertTrue(part(slug, "booking").waitForNonExistence(timeout: 5), "Enter on Back closes the example")
  }

  func testSidewaysCardsAreReachedByTab() {
    open(Self.cards, keys: true)
    let screen = app.windows.firstMatch.frame
    tab()
    for boat in Self.boats {
      tab()
      let card = part(Self.cards, boat)
      XCTAssertTrue(card.exists && card.frame.minX >= 0 && card.frame.maxX <= screen.maxX && card.frame.width >= 199, "\(boat) is wholly in view: \(card.frame)")
      enter()
      XCTAssertEqual(part(Self.cards, "chosen").label, "Chosen boat: \(boat.capitalized)")
    }
  }

  /// R4: one tap on the scrollbar's track moves the row on, and one at its
  /// other end back.
  func testSidewaysCardsMoveWithATapOnTheTrack() {
    open(Self.cards)
    let screen = app.windows.firstMatch.frame
    let first = part(Self.cards, "alder").frame
    // The bar is the last 16 of the 40 points under the cards.
    func tapTrack(_ x: CGFloat) {
      app.windows.firstMatch.coordinate(withNormalizedOffset: .zero)
        .withOffset(CGVector(dx: x, dy: first.maxY + 40 - 8)).tap()
      usleep(900_000)
    }
    func whole(_ boat: String) -> Bool {
      let card = part(Self.cards, boat)
      return card.exists && card.frame.width >= 199 && card.frame.minX >= first.minX - 1 && card.frame.maxX <= screen.maxX - first.minX + 1
    }
    var on = 0
    while !whole("hazel") && on < 9 { tapTrack(screen.maxX - first.minX - 6); on += 1 }
    XCTAssertTrue(whole("hazel"), "taps on the track bring the last card into view")
    var back = 0
    while !whole("alder") && back < 9 { tapTrack(first.minX + 6); back += 1 }
    XCTAssertTrue(whole("alder"), "and taps at its other end the first")
    print("I14TRACK \(on) taps on, \(back) back")
    XCTAssertGreaterThan(on, 0)
    XCTAssertEqual(part(Self.cards, "chosen").label, "Chosen boat: none", "no card took a tap")
    part(Self.cards, "alder").tap()
    usleep(700_000)
    XCTAssertEqual(part(Self.cards, "chosen").label, "Chosen boat: Alder")
  }

  // MARK: L4, VoiceOver

  private static let terms = [
    "Booking Book at least one hour before the boat leaves, and a place is held for you and for one bicycle.",
    "Boarding Boarding closes ten minutes before the boat leaves, so have your ticket ready at the gate.",
    "Luggage Each person may bring two bags, and the crew will help you put larger loads in the hold.",
    "Animals Dogs travel free on the open deck, and assistance animals may go anywhere on the boat.",
    "Weather In high wind the boat may leave late or not at all, and we send a message as soon as we know.",
    "Refunds If we cancel a crossing you get your money back, and if you cancel it you get a voucher.",
  ]
  private static let moreTerms = [
    "Vehicles Cars wait in lane two, and engines are switched off as soon as the car is parked on the deck.",
    "Food The cafe on the lower deck is open for the whole crossing, and you may bring food of your own.",
    "Lost property What is found on board is kept for ninety days, and you can ask for it at the office on the pier.",
    "Safety Life jackets are under every seat, and the crew show how to put one on before the boat leaves.",
    "Groups Groups of ten or more pay a lower fare if we have the names of everyone by the day before.",
    "Contact Write to the harbour office with any question, and you will have an answer in two working days.",
  ]

  /// What VoiceOver may say for `speech`: whole or cut at 64 characters,
  /// which XCUIVoiceOverService does or does not do.
  private static func said(_ speech: String) -> [String] {
    [speech, String(speech.prefix(64)).trimmingCharacters(in: .whitespaces)]
  }
  /// A button, with or without VoiceOver's hint.
  private static func button(_ name: String) -> [String] {
    ["\(name) Button", "\(name) Button Double tap to activate."]
  }

  /// How many of the parts are in view, whole or cut, when the example
  /// opens. XCUITest gives a part that Flutter marks hidden an empty frame.
  private func inView(_ slug: String, _ names: [String]) -> Int {
    names.prefix { part(slug, $0).exists && part(slug, $0).frame.height > 0 }.count
  }

  /// Checks a walk: a stop with no speech, the first of `parts` in order,
  /// then `after`. The first `least` must be read. Not all of them are:
  /// VoiceOver's moves forward leave out what is out of view (FL-823).
  private func check(_ slug: String, _ spoken: [String], _ content: [String]?, _ parts: [[String]], least: Int, after: [[String]]) {
    print("I14VO \(slug) | \((content ?? spoken).joined(separator: " / "))")
    guard let content else { return XCTFail("\(slug): the walk did not run its whole length: \(spoken)") }
    let read = content.count - 1 - after.count
    XCTAssertGreaterThan(least, 0, "\(slug): a part is in view")
    XCTAssertGreaterThanOrEqual(read, least, "\(slug): every part in view is read: \(content)")
    XCTAssertLessThan(read, parts.count, "\(slug): FL-823, parts out of view are not reached: \(content)")
    guard read >= 0, read <= parts.count else { return }
    for (heard, allowed) in zip(content, [["(no speech)"]] + parts.prefix(read) + after) {
      XCTAssertTrue(allowed.contains(heard), "\(slug): \"\(heard)\" is none of \(allowed)")
    }
  }

  /// Each screen of text from its title to Done, and each other example
  /// from its heading to its last line: what is in view is read in order,
  /// each part whole, in the bad examples as in the good ones, whose
  /// difference is the keyboard's. What is out of view is FL-823.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    continueAfterFailure = true
    let names = Self.parts + ["vehicles", "food", "lost", "safety", "groups", "contact"]
    for slug in Self.screens {
      open(slug)
      let least = inView(slug, names)
      let spoken = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Done")
      let title = spoken.lastIndex(of: "Ferry terms Heading")
      let content = title.flatMap { spoken.last?.hasPrefix("Done") == true ? Array(spoken[($0 + 1)...]) : nil }
      check(slug, spoken, content, (Self.terms + Self.moreTerms).map(Self.said), least: least, after: [Self.button("Done")])
    }
    for slug in ["good-controls-inside", "bad-text-box"] {
      open(slug)
      let buttons = slug == "good-controls-inside"
      let least = inView(slug, Self.parts.flatMap { buttons ? [$0, "save-\($0)"] : [$0] })
      let spoken = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Last pressed:")
      let inside = zip(Self.terms, Self.parts).flatMap { term, name in
        buttons ? [Self.said(term), Self.button("Save \(name.capitalized)")] : [Self.said(term)]
      }
      check(slug, spoken, VoiceOverWalk.content(spoken, endingWith: "Last pressed: none"), inside, least: least, after: [Self.button("Continue")])
    }
    open(Self.cards)
    let least = inView(Self.cards, Self.boats)
    let spoken = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Chosen boat:")
    check(Self.cards, spoken, VoiceOverWalk.content(spoken, endingWith: "Chosen boat: none"), Self.boats.map { Self.button($0.capitalized) }, least: least, after: [])
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
