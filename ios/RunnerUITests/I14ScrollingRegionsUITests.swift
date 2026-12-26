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
// partly out of view still ends inside it, and gives one that is out of view
// an empty frame. What says that all of a part is in view is its full size,
// both ways, from the table here, inside every scroll view and the screen
// (`Sight`).
import XCTest

// #region sight
/// The checks of what is in view, on rectangles.
private enum Sight {
  /// How far from its full size a control may be, in points.
  static let near: CGFloat = 2

  /// What of `part` is inside every one of `clips`; nil for nothing.
  static func inside(_ part: CGRect, _ clips: [CGRect]) -> CGRect? {
    var (left, top, right, bottom) = (part.minX, part.minY, part.maxX, part.maxY)
    for c in clips {
      left = max(left, c.minX)
      top = max(top, c.minY)
      right = min(right, c.maxX)
      bottom = min(bottom, c.maxY)
    }
    return right > left && bottom > top ? CGRect(x: left, y: top, width: right - left, height: bottom - top) : nil
  }

  /// Whether `part` is as large as the whole control, `full`, and all of it
  /// inside every one of `clips`.
  static func isWhole(_ part: CGRect, _ full: CGSize, _ clips: [CGRect]) -> Bool {
    guard abs(part.width - full.width) <= near, abs(part.height - full.height) <= near else { return false }
    guard let seen = inside(part, clips) else { return false }
    return seen.width >= full.width - near && seen.height >= full.height - near
  }

  /// The same for the last part of a text, with some of the 8 points of room
  /// under it in its `view` too.
  static func isWholeAtTheEnd(_ part: CGRect, _ full: CGSize, view: CGRect, _ clips: [CGRect]) -> Bool {
    isWhole(part, full, clips + [view]) && part.maxY <= view.maxY - 4
  }

  /// Whether `part` (nil: not in the tree) is out of `view` because the view
  /// was scrolled: the view is all inside `clips`, so nothing is out of sight
  /// by an edge round it, and the part has no piece in it.
  static func isScrolledAway(_ part: CGRect?, view: CGRect, _ clips: [CGRect]) -> Bool {
    guard isWhole(view, view.size, clips) else { return false }
    guard let part else { return true }
    return inside(part, [view]) == nil
  }

  /// A Save button is a `TextButton`: Material draws it 40 points high
  /// (`TextButton`'s `minimumSize`) and gives it a touch target of 48
  /// (`MaterialTapTargetSize.padded`), which is its frame. So there are 4
  /// points above what is drawn, and 4 below, with nothing in them.
  static let target: CGFloat = 48

  /// Whether all that is drawn of a Save button `width` wide is in view:
  /// what takes focus and has the ring round it. Up to 4 points of the empty
  /// room may be out of `view`, past its upper edge or its lower one, not
  /// both, and past no other edge. Nothing more is allowed for but half a
  /// point.
  static func isDrawnWhole(_ part: CGRect, width: CGFloat, view: CGRect, _ clips: [CGRect]) -> Bool {
    guard let seen = inside(part, clips + [view]) else { return false }
    guard abs(part.width - width) <= near, seen.width >= width - near, part.height <= target + 0.5 else { return false }
    if seen.height >= target - 0.5 { return true }
    let atTop = abs(seen.minY - view.minY) <= 0.5
    let atBottom = abs(seen.maxY - view.maxY) <= 0.5
    return seen.height >= target - 4 - 0.5 && atTop != atBottom
  }

  /// Each case with whether it is right and what the check says of it.
  static func cases() -> [(why: String, right: Bool, said: Bool)] {
    let screen = CGRect(x: 0, y: 0, width: 402, height: 874)
    let page = CGRect(x: 0, y: 118, width: 402, height: 512)
    let view = CGRect(x: 16, y: 258, width: 370, height: 240)
    let wide = CGRect(x: -900, y: -900, width: 3000, height: 3000)
    let round = [view, page, screen]
    var out: [(why: String, right: Bool, said: Bool)] = []
    for (what, full) in [("card", CGSize(width: 200, height: 96)), ("button", CGSize(width: 117, height: 48))] {
      let (w, h) = (full.width, full.height)
      func check(_ why: String, _ right: Bool, _ part: CGRect, _ clips: [CGRect]? = nil) {
        out.append(("\(what) \(why)", right, isWhole(part, full, clips ?? round)))
      }
      check("whole", true, CGRect(x: 28, y: 300, width: w, height: h))
      check("whole, to the point", true, CGRect(x: 28, y: 300, width: w - 1, height: h + 1))
      check("whole, at the view's corner", true, CGRect(x: 16, y: 258, width: w, height: h))
      // Cut, as Flutter gives it.
      check("cut from the left", false, CGRect(x: 16, y: 300, width: w - 30, height: h))
      check("cut from the right", false, CGRect(x: 386 - w + 30, y: 300, width: w - 30, height: h))
      check("cut from above", false, CGRect(x: 28, y: 258, width: w, height: 10))
      check("cut from below", false, CGRect(x: 28, y: 488, width: w, height: 10))
      // The whole of it, past an edge of its view, of the page round it, and
      // of the screen.
      for (side, x, y) in [("left", -4, 300), ("right", 386 - w + 20, 300), ("top", 28, 238), ("bottom", 28, 498 - h + 20)] as [(String, CGFloat, CGFloat)] {
        let part = CGRect(x: x, y: y, width: w, height: h)
        check("past the view's \(side)", false, part)
        check("past the page's \(side)", false, part, [wide, view, wide])
        check("past the screen's \(side)", false, part, [wide, view])
      }
      check("off the screen, in a view that is", false, CGRect(x: 28, y: 900, width: w, height: h), [CGRect(x: 16, y: 900, width: 370, height: 240), screen])
      check("larger than the table has it, across", false, CGRect(x: 28, y: 300, width: w + 10, height: h))
      check("larger than the table has it, down", false, CGRect(x: 28, y: 300, width: w, height: h + 10))
      check("with an empty frame", false, .zero)
    }
    // A Save button in the box, which is 258 to 498; `in` is another box.
    func drawn(_ why: String, _ right: Bool, _ y: CGFloat, _ height: CGFloat, x: CGFloat = 28, width: CGFloat = 117, in box: CGRect? = nil, page: CGRect? = nil) {
      out.append(("drawn button \(why)", right, isDrawnWhole(CGRect(x: x, y: y, width: width, height: height), width: 117, view: box ?? view, [page ?? CGRect(x: 0, y: 118, width: 402, height: 512), screen])))
    }
    drawn("and its target whole", true, 300, 48)
    drawn("whole, its target cut by 4 at the top", true, 258, 44)
    drawn("whole, its target cut by 4 at the bottom", true, 454, 44)
    drawn("whole, its target 4 past the top", true, 254, 48)
    drawn("whole, its target 4 past the bottom", true, 454, 48)
    drawn("cut by 6 at the top", false, 258, 42)
    drawn("cut by 6 at the bottom", false, 456, 42)
    drawn("6 past the top", false, 252, 48)
    drawn("6 past the bottom", false, 456, 48)
    drawn("cut by 5 at the top", false, 258, 43)
    drawn("cut by 4 at both edges", false, 300, 40, in: CGRect(x: 16, y: 300, width: 370, height: 40))
    drawn("cut by 2 at both edges", false, 300, 44, in: CGRect(x: 16, y: 300, width: 370, height: 44))
    drawn("cut by 4 with no edge there", false, 300, 44)
    drawn("cut by 4 at the page's edge, not the box's", false, 270, 44, page: CGRect(x: 0, y: 270, width: 402, height: 360))
    drawn("4 past the page's edge, not the box's", false, 266, 48, page: CGRect(x: 0, y: 270, width: 402, height: 360))
    drawn("in a box below the screen", false, 950, 48, in: CGRect(x: 16, y: 900, width: 370, height: 240), page: CGRect(x: 0, y: 118, width: 402, height: 2000))
    drawn("4 off one side", false, 300, 48, width: 113)
    drawn("4 past the box's side", false, 300, 48, x: 12)
    drawn("higher than its target", false, 300, 50)
    let text = CGSize(width: 346, height: 96)
    func last(_ why: String, _ right: Bool, _ part: CGRect) {
      out.append(("last part \(why)", right, isWholeAtTheEnd(part, text, view: view, [page, screen])))
    }
    last("whole", true, CGRect(x: 28, y: 394, width: 346, height: 96))
    last("without its room", false, CGRect(x: 28, y: 402, width: 346, height: 96))
    last("cut from above, its room in view", false, CGRect(x: 28, y: 450, width: 346, height: 40))
    last("cut from the side", false, CGRect(x: 28, y: 394, width: 300, height: 96))
    func away(_ why: String, _ right: Bool, _ part: CGRect?, of: CGRect? = nil) {
      out.append(("scrolled away: \(why)", right, isScrolledAway(part, view: of ?? view, [page, screen])))
    }
    away("not in the tree", true, nil)
    away("an empty frame", true, .zero)
    away("above", true, CGRect(x: 28, y: 100, width: 117, height: 48))
    away("below", true, CGRect(x: 28, y: 510, width: 117, height: 48))
    away("to the left", true, CGRect(x: -200, y: 300, width: 200, height: 96))
    away("to the right", true, CGRect(x: 386, y: 300, width: 200, height: 96))
    away("a piece is in view", false, CGRect(x: 28, y: 258, width: 117, height: 1))
    away("in view", false, CGRect(x: 28, y: 300, width: 117, height: 48))
    away("an empty frame, and the view off the screen", false, .zero, of: CGRect(x: 16, y: 900, width: 370, height: 240))
    away("not in the tree, and the view half off the page", false, nil, of: CGRect(x: 16, y: 500, width: 370, height: 240))
    return out
  }
}
// #endregion

final class I14ScrollingRegionsUITests: XCTestCase, TechniqueUITest {
  static let technique = "I14"
  let app = XCUIApplication()

  private static let cards = "good-sideways-cards"
  private static let screens = ["good-material", "good-cupertino", "bad-own-controller"]
  private static let parts = ["booking", "boarding", "luggage", "animals", "weather", "refunds"]
  private static let moreParts = ["vehicles", "food", "lost", "safety", "groups", "contact"]
  private static let boats = ["alder", "birch", "cedar", "elm", "fern", "hazel"]

  override func setUp() {
    continueAfterFailure = false
  }

  private func part(_ slug: String, _ name: String) -> XCUIElement { element("i14-\(slug)-\(name)") }

  /// Full sizes in points at the default text size, measured on the iPhone 17
  /// simulator, which is CI's phone too, where each control was clear of every
  /// edge. A control that changed size fails too. The last part is as wide as
  /// the window lets it be, so its size is that of a window 402 wide.
  private static let card = CGSize(width: 200, height: 96)
  private static let saves: [String: CGFloat] = ["booking": 116.1, "boarding": 122, "luggage": 120, "animals": 114.7, "weather": 117.9, "refunds": 117]
  private static let lastPart = CGSize(width: 378, height: 96)

  private func fullSize(_ slug: String, _ name: String) -> CGSize {
    if slug == Self.cards { return Self.card }
    if name.hasPrefix("save-"), let wide = Self.saves[String(name.dropFirst(5))] { return CGSize(width: wide, height: Sight.target) }
    XCTAssertEqual(name, "contact", "a full size is known")
    XCTAssertEqual(window().width, 402, "\(name)'s full size is known in a window 402 wide")
    return Self.lastPart
  }

  private func window() -> CGRect { app.windows.firstMatch.frame }

  /// The scroll views on the screen, each inside the one before it: the page
  /// and the example's own, or the example's alone on a screen of its own.
  private func views() -> [CGRect] { app.scrollViews.allElementsBoundByIndex.map(\.frame) }

  /// The part's frame, or nil if it is not in the tree.
  private func frame(_ slug: String, _ name: String) -> CGRect? {
    let e = part(slug, name)
    return e.exists ? e.frame : nil
  }

  /// Whether all of the card, or all that is drawn of the Save button, is in
  /// view.
  private func whole(_ slug: String, _ name: String) -> Bool {
    guard let frame = frame(slug, name) else { return false }
    if name.hasPrefix("save-") {
      let all = views()
      guard let box = all.last else { return false }
      return Sight.isDrawnWhole(frame, width: fullSize(slug, name).width, view: box, all.dropLast() + [window()])
    }
    return Sight.isWhole(frame, fullSize(slug, name), views() + [window()])
  }

  /// Whether all of the last part of a screen of text is in view.
  private func wholeAtTheEnd(_ slug: String) -> Bool {
    guard let frame = frame(slug, "contact"), let view = views().last else { return false }
    return Sight.isWholeAtTheEnd(frame, fullSize(slug, "contact"), view: view, views() + [window()])
  }

  /// Whether the part is scrolled out of the example's view, which must still
  /// be there with another part, `there`, in it.
  private func scrolledAway(_ slug: String, _ name: String, there: String) -> Bool {
    let all = views()
    guard let view = all.last, let other = frame(slug, there), Sight.inside(other, all) != nil else { return false }
    return Sight.isScrolledAway(frame(slug, name), view: view, all.dropLast() + [window()])
  }

  /// Where everything with a test identifier of the example is, from one
  /// snapshot of the tree.
  private func everything() -> [String: CGRect] {
    guard let root = try? app.snapshot() else { return [:] }
    var out: [String: CGRect] = [:]
    func visit(_ e: any XCUIElementSnapshot) {
      if e.identifier.hasPrefix("i14-") { out[e.identifier] = e.frame }
      e.children.forEach(visit)
    }
    visit(root)
    return out
  }

  /// Waits until everything has been in the same place for a second: the
  /// frames of a scroll can come late on a slow machine, and a place read
  /// between two of them is not where it ends. Fails after 15 seconds.
  private func standsStill(file: StaticString = #filePath, line: UInt = #line) {
    let end = Date().addingTimeInterval(15)
    var last = everything()
    var since = Date()
    while true {
      usleep(100_000)
      let at = Date()
      let now = everything()
      if now.isEmpty || now != last {
        last = now
        since = Date()
      } else if at.timeIntervalSince(since) >= 1 {
        return
      }
      if Date() > end { return XCTFail("still moving after 15 seconds, last at \(now)", file: file, line: line) }
    }
  }

  /// Waits up to 3 seconds for the text to have moved (`hasMoved`), and for it
  /// to stand still; whether it has moved then.
  private func moved(_ slug: String, from start: CGFloat, outside: (name: String, frame: CGRect), file: StaticString = #filePath, line: UInt = #line) -> Bool {
    let end = Date().addingTimeInterval(3)
    while !hasMoved(slug, from: start, outside: outside) {
      if Date() > end { return false }
      usleep(100_000)
    }
    standsStill(file: file, line: line)
    return hasMoved(slug, from: start, outside: outside)
  }

  /// Whether the text has moved from `start` (see `top`): the screen is still
  /// there, with `outside` where it was and some part of the text in view. A
  /// screen that closed has not moved its text.
  private func hasMoved(_ slug: String, from start: CGFloat, outside: (name: String, frame: CGRect)) -> Bool {
    guard top(slug) != start, frame(slug, outside.name) == outside.frame else { return false }
    let all = views()
    return (Self.parts + Self.moreParts).contains { name in frame(slug, name).map { Sight.inside($0, all) != nil } ?? false }
  }

  /// The checks of what is in view: a piece of a control, and what an edge
  /// round it cuts, are refused.
  func testAPieceOfAControlIsNotAllOfIt() {
    XCTAssertEqual(Sight.cases().filter { $0.right != $0.said }.map(\.why), [], "cases the checks have wrong")
  }

  /// The check that a key moves nothing, on made-up readings: a movement
  /// that is back after half a second fails it. Without a failure in it the
  /// expected one is missing, and this fails.
  func testAMovementThatComesBackIsNotForgotten() {
    open("bad-text-box", keys: true)
    lineDownForNothing("what stays", 0) { 0 }
    XCTExpectFailure("what comes back has not stayed") {
      let start = Date()
      lineDownForNothing("what comes back", 0) { (0.4..<0.9).contains(Date().timeIntervalSince(start)) ? 50 : 0 }
    }
  }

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
    arrives(key, flags, named: name, file: file, line: line)
    usleep(700_000)
  }

  private func arrives(_ key: String, _ flags: XCUIElement.KeyModifierFlags, named name: String, look: () -> Void = {}, file: StaticString, line: UInt) {
    app.typeKey(key, modifierFlags: flags)
    let deadline = Date().addingTimeInterval(3)
    while !lastKey().hasPrefix("Last key: \(name),") && Date() < deadline { look(); usleep(50_000) }
    XCTAssertTrue(lastKey().hasPrefix("Last key: \(name),"), "\(name) arrived: \(lastKey())", file: file, line: line)
  }

  /// Runs `look` again and again for `seconds`, and once more at their end.
  private func watch(_ seconds: TimeInterval, _ look: () -> Void) {
    let end = Date().addingTimeInterval(seconds)
    while Date() < end { look(); usleep(50_000) }
    look()
  }

  private func lineDown() { press(XCUIKeyboardKey.downArrow.rawValue, .command, named: "Arrow Down") }
  private func escapes() -> Int { Int(lastKey().components(separatedBy: "Escapes: ").last ?? "") ?? -1 }

  /// Command+Down where it is to move nothing, and Command+period after it.
  /// What `read` gives is to be `start` in every reading from the key to the
  /// end, so that a movement that comes back is seen too.
  private func lineDownForNothing(_ what: String, _ start: CGFloat, _ read: () -> CGFloat, file: StaticString = #filePath, line: UInt = #line) {
    let sent = Date()
    func look() {
      let now = read()
      XCTAssertEqual(now, start, "\(what), \(Int(Date().timeIntervalSince(sent) * 1000)) ms after it", file: file, line: line)
    }
    arrives(XCUIKeyboardKey.downArrow.rawValue, .command, named: "Arrow Down", look: look, file: file, line: line)
    watch(0.7, look)
    let before = escapes()
    app.typeKey(".", modifierFlags: .command)
    let deadline = Date().addingTimeInterval(3)
    while escapes() <= before && Date() < deadline { look(); usleep(50_000) }
    XCTAssertGreaterThan(escapes(), before, "Command arrives beside the key: \(lastKey())", file: file, line: line)
    watch(0.7, look)
  }

  private func lineUp() { press(XCUIKeyboardKey.upArrow.rawValue, .command, named: "Arrow Up") }
  /// Tab and Shift+Tab scroll what they reach into view.
  private func tab() { press(XCUIKeyboardKey.tab.rawValue, named: "Tab"); standsStill() }
  private func shiftTab() { press(XCUIKeyboardKey.tab.rawValue, .shift, named: "Tab"); standsStill() }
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
  /// to the start.
  private func scrollToTheEndAndBack(_ slug: String, _ when: String) {
    let start = top(slug)
    let done = (name: "done", frame: part(slug, "done").frame)
    var presses = 0
    XCTAssertTrue(scrolledAway(slug, "contact", there: "booking"), "\(slug): the last part is out of view at the start")
    lineDown()
    XCTAssertTrue(moved(slug, from: start, outside: done), "\(slug), \(when): Command+Down moves the text")
    presses += 1
    while !wholeAtTheEnd(slug) && presses < 40 { lineDown(); presses += 1 }
    XCTAssertTrue(wholeAtTheEnd(slug), "\(slug), \(when): all of the last part comes into view")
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
    let done = (name: "done", frame: part(slug, "done").frame)
    for when in ["just opened", "after one Tab", "after two Tabs"] {
      if when != "just opened" { tab() }
      for _ in 0..<2 {
        lineDownForNothing("Command+Down, \(when)", start) { top(slug) }
      }
    }
    app.swipeUp()
    usleep(1_500_000)
    XCTAssertTrue(moved(slug, from: start, outside: done), "a finger scrolls it")
    enter()
    XCTAssertTrue(part(slug, "open").waitForExistence(timeout: 5), "Enter closes the screen")
  }

  func testGoodControlsInsideIsScrolledByTabAndByTheScrollKeys() {
    let slug = "good-controls-inside"
    open(slug, keys: true)
    // Clear of every edge as the example opens: its touch target is all there.
    XCTAssertEqual(part(slug, "save-booking").frame.height, Sight.target, accuracy: 0.5, "an uncut Save button's frame")
    tab()
    for name in Self.parts {
      tab()
      print("I14SEEN Tab, save-\(name): \(part(slug, "save-\(name)").frame) in \(views())")
      XCTAssertTrue(whole(slug, "save-\(name)"), "all of \(name)'s button is in the box: \(part(slug, "save-\(name)").frame)")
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
    XCTAssertTrue(scrolledAway(slug, "save-refunds", there: "save-booking"), "the last button is out of view at the start")
    while !whole(slug, "save-refunds") && presses < 30 { lineDown(); presses += 1 }
    XCTAssertTrue(whole(slug, "save-refunds"), "the end of the last part comes into the box")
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
    let names = back ? Self.parts.reversed() : Self.parts
    // To Back, and to the first button, or on to the last.
    for _ in 0...(back ? names.count : 1) { tab() }
    enter()
    expectLastPressed(slug, "Save \(names[0].capitalized)")
    XCTAssertTrue(whole(slug, "save-\(names[0])"), "before the scroll keys")
    var presses = 0
    if back {
      while top(slug) != start && presses < 40 { lineUp(); presses += 1 }
    } else {
      while !whole(slug, "save-refunds") && presses < 30 { lineDown(); presses += 1 }
    }
    XCTAssertTrue(whole(slug, "save-\(names.last!)"), "the box is at its other end")
    XCTAssertTrue(scrolledAway(slug, "save-\(names[0])", there: "save-\(names.last!)"), "the button with focus is scrolled away")
    for name in names.dropFirst() {
      if back { shiftTab() } else { tab() }
      print("I14SEEN \(back ? "Shift+Tab" : "Tab"), save-\(name): \(part(slug, "save-\(name)").frame) in \(views())")
      XCTAssertTrue(whole(slug, "save-\(name)"), "\(back ? "Shift+Tab" : "Tab"): all of \(name)'s button is in the box")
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
    let boats = back ? Self.boats.reversed() : Self.boats
    for _ in 0...(back ? boats.count : 1) { tab() }
    enter()
    XCTAssertEqual(part(Self.cards, "chosen").label, "Chosen boat: \(boats[0].capitalized)", "before the track")
    XCTAssertTrue(whole(Self.cards, boats[0]), "before the track")
    // The bar is the last 16 of the 40 points under the cards.
    var taps = 0
    while !whole(Self.cards, boats.last!) && taps < 9 {
      app.windows.firstMatch.coordinate(withNormalizedOffset: .zero)
        .withOffset(CGVector(dx: back ? first.minX + 6 : screen.maxX - first.minX - 6, dy: first.maxY + 40 - 8)).tap()
      usleep(900_000)
      taps += 1
    }
    XCTAssertTrue(whole(Self.cards, boats.last!), "the row is at its other end")
    XCTAssertTrue(scrolledAway(Self.cards, boats[0], there: boats.last!), "the card with focus is scrolled away")
    for boat in boats.dropFirst() {
      if back { shiftTab() } else { tab() }
      XCTAssertTrue(whole(Self.cards, boat), "\(back ? "Shift+Tab" : "Tab"): all of \(boat) is in view")
      enter()
      XCTAssertEqual(part(Self.cards, "chosen").label, "Chosen boat: \(boat.capitalized)", back ? "Shift+Tab" : "Tab")
    }
  }

  /// The defect (FL-820): Tab goes from Back past the box to Continue, and
  /// no key moves the box at any stop. The control: a finger moves it.
  func testBadTextBoxIsPassedByTabAndMovedByNoKey() {
    let slug = "bad-text-box"
    open(slug, keys: true)
    /// The box against the line after it, as the page may scroll too, and so
    /// both from one snapshot.
    func inBox() -> CGFloat {
      let all = everything()
      guard let part = all["i14-\(slug)-booking"], let after = all["i14-\(slug)-continue"] else { return -.infinity }
      return (part.minY - after.minY).rounded()
    }
    let start = inBox()
    let booking = top(slug)
    for stop in ["nothing", "Back", "Continue"] {
      if stop != "nothing" { tab() }
      for _ in 0..<2 {
        lineDownForNothing("Command+Down with focus on \(stop)", start) { inBox() }
      }
    }
    enter()
    expectLastPressed(slug, "Continue")
    XCTAssertEqual(inBox(), start)
    let after = (name: "continue", frame: part(slug, "continue").frame)
    let from = part(slug, "continue").coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: 40, dy: -60))
    from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: 0, dy: -120)))
    usleep(1_500_000)
    XCTAssertTrue(moved(slug, from: booking, outside: after), "a finger scrolls it")
    // The whole round: the stop after Continue is Back, which Enter presses.
    tab()
    enter()
    XCTAssertTrue(part(slug, "booking").waitForNonExistence(timeout: 5), "Enter on Back closes the example")
  }

  func testSidewaysCardsAreReachedByTab() {
    open(Self.cards, keys: true)
    tab()
    for boat in Self.boats {
      tab()
      XCTAssertTrue(whole(Self.cards, boat), "\(boat) is wholly in view: \(part(Self.cards, boat).frame)")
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
    var on = 0
    while !whole(Self.cards, "hazel") && on < 9 { tapTrack(screen.maxX - first.minX - 6); on += 1 }
    XCTAssertTrue(whole(Self.cards, "hazel"), "taps on the track bring the last card into view")
    var back = 0
    while !whole(Self.cards, "alder") && back < 9 { tapTrack(first.minX + 6); back += 1 }
    XCTAssertTrue(whole(Self.cards, "alder"), "and taps at its other end the first")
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
    let names = Self.parts + Self.moreParts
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
