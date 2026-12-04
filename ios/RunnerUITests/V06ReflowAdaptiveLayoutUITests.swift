// L3 (tree, frames and pixels) and L4 (VoiceOver) for V06 Reflow and
// adaptive layout on iOS. Spec: docs/specs/V06-reflow-adaptive-layout.md,
// section 6.
//
// The width. The simulator is an iPhone 17, 402 points wide; no iPhone
// simulator is 320 points wide (the narrowest, an iPhone SE, is 375; the
// probe measured both), and XCUITest cannot change the width. Each test
// witnesses the width it runs at, the app's window's frame, before it
// reads anything (`width`), and the claims are for that width: a defect
// that needs a narrower screen, such as bad-extended-rail's cut page, is
// not shown here, and the test says so and asserts what is.
//
// The tree. XCUITest gives each element's type, label, identifier and
// frame; it cannot read traits beyond `isSelected`.
//
// The pixels. `edgeInk` counts the pixels of an XCUIScreen screenshot's
// last two columns, over a band of rows, that differ from the page's colour
// (the commonest colour of the 8 pixels at the screen's left edge, level
// with the band) by more than 12 in some channel: something drawn up to the
// right edge and cut there. Every read is checked to lie inside the
// screenshot first, and a read outside it throws (`Shot.at`).
//
// No iOS setting changes text spacing (V12 measured the overrides null on
// iOS), so the 1.4.12 examples are shown here at the platform's spacing.
import XCTest

final class V06ReflowAdaptiveLayoutUITests: XCTestCase, TechniqueUITest {
  static let technique = "V06"
  let app = XCUIApplication()

  override func setUp() {
    super.setUp()
    continueAfterFailure = true
  }

  /// Each example's title and the lines above its "Example" heading, as
  /// the screen shows them (ExampleScreen in lib/app/screens.dart).
  static let screens: [String: [String]] = [
    "good-wrap": ["Tags that wrap", "Good example for Reflow and adaptive layout. Material."],
    "good-expanded": ["Line that wraps beside an icon", "Good example for Reflow and adaptive layout. Widgets layer."],
    "good-scrolling-table": ["Table that scrolls sideways", "Good example for Reflow and adaptive layout. Material."],
    "good-navigation-by-width": ["Navigation chosen by width", "Good example for Reflow and adaptive layout. Material."],
    "good-text-spacing": ["Paragraph that grows", "Good example for Reflow and adaptive layout. Widgets layer."],
    "bad-scroll-row": [
      "Tags in a sideways scroll", "Bad example for Reflow and adaptive layout. Material.",
      "Defect: On a narrow screen the tags scroll sideways.",
    ],
    "bad-fixed-width": [
      "Line with a fixed width", "Bad example for Reflow and adaptive layout. Widgets layer.",
      "Defect: On a narrow screen the line is cut off.",
    ],
    "bad-extended-rail": [
      "Rail that is always wide", "Bad example for Reflow and adaptive layout. Material.",
      "Defect: On a narrow screen the page text is cut off.",
    ],
    "bad-fixed-height": [
      "Paragraph of fixed height", "Bad example for Reflow and adaptive layout. Widgets layer.",
      "Defect: With more text spacing its last line is cut off.",
    ],
  ]

  static let tags = ["Vegan", "No nuts", "Organic", "Low salt", "Low fat"]
  static let line = "Your order ships on Monday and arrives in three days."
  static let pages = [
    "Home: your recent orders and the items you saved.",
    "Search: find a product by its name or number.",
    "Profile: your address and your payment details.",
  ]
  static let destinations = ["Home", "Search", "Profile"]
  static let paragraph = "Delivery is free on orders over 20 pounds. Orders placed by noon ship today."
  static let headers = ["Item", "Qty", "Price", "Total"]
  static let rows = [["Apples", "3", "0.50", "1.50"], ["Pears", "2", "0.75", "1.50"]]

  /// A destination's label: its name and its place.
  static func destination(_ i: Int) -> String { "\(destinations[i])\nTab \(i + 1) of 3" }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: element(labelled: Self.screens[slug]![0]), settle: 1_000_000, file: file, line: line)
  }

  private func id(_ slug: String, _ part: String) -> XCUIElement { element("v06-\(slug)-\(part)") }

  /// The window's width in points, the witness of the width a test runs at.
  private func width() -> CGFloat {
    let w = app.windows.firstMatch.frame.width
    print("V06 ios window width: \(w)")
    return w
  }

  // MARK: The tree

  struct Seen: Equatable, CustomStringConvertible {
    let type: XCUIElement.ElementType
    let label: String
    let identifier: String
    var description: String { "\(type.rawValue) \(label.debugDescription) \(identifier)" }
  }

  /// Every element of the screen with a label, after the "Example" heading,
  /// in the tree's order (one snapshot, read depth first).
  private func exampleElements() -> [Seen] {
    guard let root = try? app.snapshot() else { return [] }
    var seen: [Seen] = []
    func walk(_ s: XCUIElementSnapshot) {
      if s.elementType != .window && s.elementType != .application && !s.label.isEmpty {
        seen.append(Seen(type: s.elementType, label: s.label, identifier: s.identifier))
      }
      for c in s.children { walk(c) }
    }
    walk(root)
    guard let start = seen.lastIndex(where: { $0.label == "Example" }) else { return [] }
    return Array(seen[(start + 1)...])
  }

  private static func text(_ slug: String, _ part: String, _ label: String) -> Seen {
    Seen(type: .staticText, label: label, identifier: "v06-\(slug)-\(part)")
  }

  private static func tagsOf(_ slug: String) -> [Seen] {
    tags.enumerated().map { text(slug, "tag-\($0.offset + 1)", $0.element) }
  }

  private static func destinationsSeen() -> [Seen] {
    (0..<3).map { Seen(type: .button, label: destination($0), identifier: "") }
  }

  /// The extended rail's destinations as XCUITest gave them in the first
  /// run, not as predicted (buttons): the selected one an "other", the two
  /// others static text, none a button. The bar's are buttons.
  private static func extendedRailSeen() -> [Seen] {
    [Seen(type: .other, label: destination(0), identifier: "")]
      + (1..<3).map { Seen(type: .staticText, label: destination($0), identifier: "") }
  }

  /// What XCUITest shows of each example after its heading. Predicted from
  /// the widget tests' semantics; the bar's destinations as buttons; the
  /// extended rail's as the first run gave them.
  static let tree: [String: [Seen]] = [
    "good-wrap": tagsOf("good-wrap"),
    "bad-scroll-row": tagsOf("bad-scroll-row"),
    "good-expanded": [text("good-expanded", "line", line)],
    "bad-fixed-width": [text("bad-fixed-width", "line", line)],
    "good-scrolling-table":
      headers.enumerated().map { text("good-scrolling-table", "h\($0.offset + 1)", $0.element) }
      + rows.enumerated().flatMap { r in
        r.element.enumerated().map { text("good-scrolling-table", "r\(r.offset + 1)c\($0.offset + 1)", $0.element) }
      },
    "good-navigation-by-width": [text("good-navigation-by-width", "page", pages[0])] + destinationsSeen(),
    "bad-extended-rail": extendedRailSeen() + [text("bad-extended-rail", "page", pages[0])],
    "good-text-spacing": [text("good-text-spacing", "paragraph", paragraph)],
    "bad-fixed-height": [text("bad-fixed-height", "paragraph", paragraph)],
  ]

  func testEachExampleHasItsElements() {
    XCTAssertEqual(Self.tree.keys.sorted(), Self.screens.keys.sorted())
    for slug in Self.screens.keys.sorted() {
      open(slug)
      let got = exampleElements()
      print("V06 ios tree \(slug): \(got)")
      XCTAssertEqual(got, Self.tree[slug]!, slug)
    }
  }

  // MARK: Pixels

  struct OutsideShot: Error, CustomStringConvertible {
    let description: String
  }

  struct Shot {
    let width: Int
    let height: Int
    let data: [UInt8]
    /// Pixels per point.
    let scale: CGFloat

    /// The pixel at (x, y) as 0xRRGGBB; a read outside the screenshot
    /// throws, never wraps into another row.
    func at(_ x: Int, _ y: Int) throws -> UInt32 {
      guard x >= 0, y >= 0, x < width, y < height else {
        throw OutsideShot(description: "pixel (\(x), \(y)) is outside the \(width)x\(height) screenshot")
      }
      let o = (y * width + x) * 4
      return UInt32(data[o]) << 16 | UInt32(data[o + 1]) << 8 | UInt32(data[o + 2])
    }
  }

  private func shot() -> Shot {
    let image = XCUIScreen.main.screenshot().image
    let cg = image.cgImage!
    let w = cg.width, h = cg.height
    var data = [UInt8](repeating: 0, count: w * h * 4)
    let space = CGColorSpace(name: CGColorSpace.sRGB)!
    data.withUnsafeMutableBytes { buffer in
      let context = CGContext(
        data: buffer.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
        space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
      context.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
    }
    return Shot(width: w, height: h, data: data, scale: CGFloat(w) / image.size.width)
  }

  static func channelDiff(_ a: UInt32, _ b: UInt32) -> Int {
    max(abs(Int((a >> 16) & 255) - Int((b >> 16) & 255)),
        abs(Int((a >> 8) & 255) - Int((b >> 8) & 255)),
        abs(Int(a & 255) - Int(b & 255)))
  }

  /// The pixels of the screenshot's last two columns over the rows `top`
  /// to `bottom` (exclusive) that differ by more than 12 in some channel
  /// from the commonest colour of the 8 pixels at its left edge over the
  /// same rows. The band must lie inside the screenshot.
  static func edgeInk(_ s: Shot, top: Int, bottom: Int) throws -> Int {
    guard top >= 0, bottom <= s.height, top < bottom else {
      throw OutsideShot(description: "band \(top)..<\(bottom) is outside the \(s.width)x\(s.height) screenshot")
    }
    var counts: [UInt32: Int] = [:]
    for y in top..<bottom { for x in 0..<8 { counts[try s.at(x, y), default: 0] += 1 } }
    let page = counts.max { $0.value < $1.value || ($0.value == $1.value && $0.key > $1.key) }!.key
    var n = 0
    for y in top..<bottom {
      for x in (s.width - 2)..<s.width where channelDiff(try s.at(x, y), page) > 12 { n += 1 }
    }
    return n
  }

  /// edgeInk over the rows of `frame` (points), on a new screenshot.
  private func edgeInk(_ frame: CGRect) throws -> Int {
    let s = shot()
    let n = try Self.edgeInk(s, top: Int(frame.minY * s.scale), bottom: Int(frame.maxY * s.scale))
    print("V06 ios ink at the right edge over \(frame): \(n) pixels")
    return n
  }

  func testTheEdgeMeasureFindsInkAtTheEdgeAndRefusesABandOutsideTheScreenshot() throws {
    let w = 10, h = 4
    var data = [UInt8](repeating: 255, count: w * h * 4)
    let o = (1 * w + 9) * 4
    data[o] = 0; data[o + 1] = 0; data[o + 2] = 0
    let s = Shot(width: w, height: h, data: data, scale: 1)
    XCTAssertEqual(try Self.edgeInk(s, top: 0, bottom: h), 1)
    XCTAssertEqual(try Self.edgeInk(s, top: 2, bottom: h), 0)
    XCTAssertThrowsError(try Self.edgeInk(s, top: 0, bottom: h + 1), "a band past the bottom")
    XCTAssertThrowsError(try s.at(w, 0), "a read past the right edge never wraps into the next row")
    XCTAssertThrowsError(try s.at(0, -1), "a read above the top")
  }

  // MARK: Reflow at the simulator's width

  private func onScreen(_ what: String, _ f: CGRect, _ w: CGFloat, file: StaticString = #filePath, line: UInt = #line) {
    XCTAssertTrue(f.minX >= 0 && f.maxX <= w + 0.5, "\(what) is wholly on the screen: \(f), width \(w)", file: file, line: line)
  }

  func testGoodWrapEveryTagOnTheScreenInMoreThanOneRow() throws {
    open("good-wrap")
    let w = width()
    let frames = (1...5).map { id("good-wrap", "tag-\($0)").frame }
    for (i, f) in frames.enumerated() { onScreen("tag \(i + 1)", f, w) }
    XCTAssertGreaterThan(Set(frames.map { $0.minY }).count, 1, "the tags are in more than one row: \(frames)")
    let band = frames.reduce(frames[0]) { $0.union($1) }
    XCTAssertEqual(try edgeInk(band), 0, "nothing drawn up to the right edge")
  }

  func testBadScrollRowTheTagsScrollSideways() throws {
    open("bad-scroll-row")
    let w = width()
    let last = id("bad-scroll-row", "tag-5")
    let first = id("bad-scroll-row", "tag-1")
    let top = first.frame.minY
    // At 402 points the last tag runs past the row's edge, the page's
    // padding of 16 in from the screen's: XCUITest gives its frame cut there
    // (the first run: 348.8 to 386, 37.2 wide), and whole once the row is
    // scrolled.
    let cut = last.frame
    print("V06 ios bad-scroll-row last tag before scrolling \(cut), width \(w)")
    XCTAssertGreaterThanOrEqual(cut.maxX, w - 16.5, "the last tag reaches the row's edge before the row is scrolled: \(cut)")
    first.swipeLeft()
    let deadline = Date().addingTimeInterval(5)
    while last.frame.width <= cut.width + 1 && Date() < deadline {
      id("bad-scroll-row", "tag-3").swipeLeft()
      usleep(300_000)
    }
    print("V06 ios bad-scroll-row last tag scrolled to \(last.frame)")
    XCTAssertGreaterThan(last.frame.width, cut.width + 1, "the last tag was cut at the row's edge, and is whole once scrolled: \(cut), then \(last.frame)")
    onScreen("the last tag, scrolled to", last.frame, w)
    XCTAssertEqual(last.frame.minY, top, accuracy: 1, "the tags are in one row")
  }

  func testGoodExpandedTheLineWrapsOnTheScreen() throws {
    open("good-expanded")
    let w = width()
    let f = id("good-expanded", "line").frame
    onScreen("the line", f, w)
    XCTAssertGreaterThan(f.height, 30, "the line wraps: taller than one line of 20 points: \(f)")
    XCTAssertEqual(try edgeInk(f), 0, "nothing drawn up to the right edge")
  }

  func testBadFixedWidthTheLineIsCutOffAtTheEdge() throws {
    open("bad-fixed-width")
    let w = width()
    let f = id("bad-fixed-width", "line").frame
    print("V06 ios bad-fixed-width line \(f), width \(w)")
    XCTAssertGreaterThanOrEqual(f.maxX, w, "the line reaches the right edge: \(f)")
    XCTAssertLessThan(f.height, 30, "one line high: \(f)")
    XCTAssertGreaterThan(try edgeInk(f), 0, "its text is drawn up to the edge and cut there")
  }

  func testGoodScrollingTableEveryCellIsReachedAndThePageReflows() throws {
    open("good-scrolling-table")
    let w = width()
    for (r, row) in Self.rows.enumerated() {
      for (c, value) in row.enumerated() {
        XCTAssertEqual(id("good-scrolling-table", "r\(r + 1)c\(c + 1)").label, value)
      }
    }
    // Above the table, the screen's own lines are on the screen.
    onScreen("the description", element(labelled: Self.screens["good-scrolling-table"]![1]).frame, w)
    let h1 = id("good-scrolling-table", "h1").frame
    onScreen("the first header", h1, w)
  }

  func testGoodNavigationByWidthABarUnderThePageAndEachDestinationSelectsItsPage() throws {
    open("good-navigation-by-width")
    let w = width()
    let page = id("good-navigation-by-width", "page")
    onScreen("the page", page.frame, w)
    let dests = (0..<3).map { element(labelled: Self.destination($0)) }
    let frames = dests.map { $0.frame }
    for (i, f) in frames.enumerated() { onScreen(Self.destinations[i], f, w) }
    XCTAssertEqual(Set(frames.map { $0.minY.rounded() }).count, 1, "a bar: side by side: \(frames)")
    XCTAssertTrue(frames.allSatisfy { $0.minY >= page.frame.maxY }, "under the page")
    XCTAssertTrue(dests[0].isSelected, "Home selected")
    for i in [1, 2, 0] {
      dests[i].tap()
      let deadline = Date().addingTimeInterval(5)
      while page.label != Self.pages[i] && Date() < deadline { usleep(200_000) }
      XCTAssertEqual(page.label, Self.pages[i], "\(Self.destinations[i])'s page")
      XCTAssertTrue(dests[i].isSelected, "\(Self.destinations[i]) selected")
    }
  }

  func testBadExtendedRailTheRailTakesMostOfTheWidth() throws {
    open("bad-extended-rail")
    let w = width()
    let page = id("bad-extended-rail", "page").frame
    let frames = (0..<3).map { element(labelled: Self.destination($0)).frame }
    let rail = frames.reduce(frames[0]) { $0.union($1) }
    print("V06 ios bad-extended-rail rail \(rail), page \(page), width \(w)")
    XCTAssertEqual(Set(frames.map { $0.minY.rounded() }).count, 3, "one above the other: \(frames)")
    XCTAssertGreaterThan(rail.width, 200, "the rail is extended: \(rail)")
    XCTAssertLessThan(page.width, w / 3, "the page has under a third of the width: \(page)")
    // At 402 points the page's strip is about 100 points wide and its lines
    // fit its 240-point box; its cut needs a narrower screen (the widget
    // tests at 320, Android and the web at 320). Not shown here.
    XCTAssertLessThan(page.height, 238, "at this width the page's lines fit its box: \(page)")
  }

  func testTheTextSpacingParagraphsAreWholeAtThePlatformsSpacing() throws {
    open("good-text-spacing")
    let good = id("good-text-spacing", "paragraph").frame
    open("bad-fixed-height")
    let bad = id("bad-fixed-height", "paragraph").frame
    print("V06 ios good-text-spacing \(good), bad-fixed-height \(bad)")
    XCTAssertEqual(good.height, 40, accuracy: 2, "the good paragraph is two lines")
    XCTAssertEqual(bad.height, good.height, accuracy: 1, "the bad paragraph's box holds the same lines")
  }

  // MARK: VoiceOver

  // What VoiceOver says for each example, from the top of the screen to its
  // end: its title as a heading, the screen's lines and the "Example"
  // heading, then the example's parts. A layout is not spoken: each bad
  // example is expected to read as its good counterpart. Predicted from the
  // tree.
  struct Speech {
    let slug: String
    /// What VoiceOver says above the "Example" heading.
    let screen: [String]
    /// What it says after the heading, to the end of the screen.
    let content: [String]
  }

  /// The stops above the "Example" heading, with it: the title, the
  /// screen's lines, and the heading.
  static func screenStops(_ slug: String) -> [String] {
    let lines = screens[slug]!
    return ["\(lines[0]) Heading"] + lines.dropFirst() + ["Example Heading"]
  }

  static let tagStops = tags
  /// The bar's destinations, as the first run heard them ("selected", in
  /// lower case, first).
  static let destinationStops = [
    "selected Home Tab 1 of 3 Button", "Search Tab 2 of 3 Button", "Profile Tab 3 of 3 Button",
  ]
  /// The extended rail's destinations, as the first run heard them: no
  /// "Button" (their tree has no button: testEachExampleHasItsElements).
  static let railStops = ["selected Home Tab 1 of 3", "Search Tab 2 of 3", "Profile Tab 3 of 3"]
  static let tableStops = headers + rows.flatMap { $0 }

  static let speech: [Speech] = [
    Speech(slug: "good-wrap", screen: screenStops("good-wrap"), content: tagStops),
    Speech(slug: "good-expanded", screen: screenStops("good-expanded"), content: [line]),
    Speech(slug: "good-scrolling-table", screen: screenStops("good-scrolling-table"), content: tableStops),
    Speech(slug: "good-navigation-by-width", screen: screenStops("good-navigation-by-width"),
           content: [pages[0]] + destinationStops),
    Speech(slug: "good-text-spacing", screen: screenStops("good-text-spacing"), content: [paragraph]),
    // A stop with no speech where the sideways scroll view is, then the
    // tags (the first run; S08's lazy list has the same stop). The table's
    // scroll view, with no room to scroll at 402 points, has none.
    Speech(slug: "bad-scroll-row", screen: screenStops("bad-scroll-row"), content: [VoiceOverWalk.silent] + tagStops),
    Speech(slug: "bad-fixed-width", screen: screenStops("bad-fixed-width"), content: [line]),
    Speech(slug: "bad-extended-rail", screen: screenStops("bad-extended-rail"),
           content: railStops + [pages[0]]),
    Speech(slug: "bad-fixed-height", screen: screenStops("bad-fixed-height"), content: [paragraph]),
  ]

  /// An expected utterance of 64 characters or more is judged by its first
  /// 64 (V12's rule): the paragraph. The service may return it cut there
  /// or whole (it returned the paragraph whole in the first run): either
  /// matches when its first 64 characters are the expected ones.
  ///
  /// Whether `heard` is `expected`: exactly, or for an expected utterance
  /// of 64 characters or more, by its first 64 characters.
  static func matches(_ heard: String, _ expected: String) -> Bool {
    expected.count >= 64 ? heard.count >= 64 && heard.prefix(64) == expected.prefix(64) : heard == expected
  }

  static func allMatch(_ heard: [String], _ expected: [String]) -> Bool {
    heard.count == expected.count && zip(heard, expected).allSatisfy { matches($0, $1) }
  }

  func testExpectedUtterancesAreShortEnoughOrJudgedByTheirFirst64() {
    XCTAssertEqual(Self.speech.map { $0.slug }.sorted(), Self.screens.keys.sorted())
    for example in Self.speech {
      for utterance in example.screen + example.content where utterance.count >= 64 {
        print("V06 ios judged by its first 64 characters: \(utterance.debugDescription)")
        XCTAssertTrue(
          utterance.hasPrefix("Good example for") || utterance.hasPrefix("Bad example for")
            || utterance == Self.paragraph,
          "\(example.slug): \"\(utterance)\" is 64 characters or more and not one of the lines judged by their first 64")
      }
    }
  }

  func testTheJudgeTiesAWalkToItsScreen() {
    let bad = Self.speech.first { $0.slug == "bad-fixed-width" }!
    let good = Self.speech.first { $0.slug == "good-expanded" }!
    let right = bad.screen + bad.content
    let cases: [(String, [String], Bool, Bool)] = [
      ("the whole screen", right, true, true),
      ("the walk did not reach the end", right, false, false),
      ("its good counterpart's screen", good.screen + bad.content, true, false),
      ("no title", Array(bad.screen.dropFirst()) + bad.content, true, false),
      ("an empty title", [""] + bad.screen.dropFirst() + bad.content, true, false),
      ("no defect", [bad.screen[0], bad.screen[1], bad.screen[3]] + bad.content, true, false),
      ("the defect in other words", [bad.screen[0], bad.screen[1], "Defect: none.", bad.screen[3]] + bad.content, true, false),
      ("the description cut shorter", [bad.screen[0], String(bad.screen[1].prefix(40)), bad.screen[2], bad.screen[3]] + bad.content, true, false),
      ("no stops before the heading", ["Example Heading"] + bad.content, true, false),
      ("the line missing", bad.screen, true, false),
      ("a wrong line", bad.screen + ["Your order ships on Tuesday."], true, false),
      ("a stop after the end", right + ["Extra"], true, false),
      ("the line read twice", right + bad.content, true, false),
    ]
    for (what, stops, reachedEnd, ok) in cases {
      XCTAssertEqual(V06Walk.judge(stops, reachedEnd: reachedEnd, bad).isEmpty, ok, what)
    }
    // A long utterance, the paragraph (76 characters; every description is
    // shorter than 64), is judged by exactly its first 64 characters.
    let fixed = Self.speech.first { $0.slug == "bad-fixed-height" }!
    let whole = fixed.screen + fixed.content
    let at = whole.firstIndex(of: Self.paragraph)!
    XCTAssertGreaterThanOrEqual(Self.paragraph.count, 64)
    XCTAssertTrue(V06Walk.judge(whole, reachedEnd: true, fixed).isEmpty, "the paragraph whole")
    var cut = whole
    cut[at] = String(Self.paragraph.prefix(64))
    XCTAssertTrue(V06Walk.judge(cut, reachedEnd: true, fixed).isEmpty, "the first 64 characters")
    cut[at] = String(Self.paragraph.prefix(63))
    XCTAssertFalse(V06Walk.judge(cut, reachedEnd: true, fixed).isEmpty, "63 characters")
    cut[at] = String(Self.paragraph.prefix(64)) + " and more"
    XCTAssertTrue(V06Walk.judge(cut, reachedEnd: true, fixed).isEmpty, "judged by the first 64 characters only")
    // A short utterance is judged whole: a longer one is wrong.
    var longer = whole
    longer[0] += " Extra"
    XCTAssertFalse(V06Walk.judge(longer, reachedEnd: true, fixed).isEmpty, "a title with more after it")
    // The sideways row's silent stop is expected, and only there.
    let row = Self.speech.first { $0.slug == "bad-scroll-row" }!
    XCTAssertTrue(V06Walk.judge(row.screen + row.content, reachedEnd: true, row).isEmpty, "the row with its silent stop")
    XCTAssertFalse(V06Walk.judge(row.screen + Array(row.content.dropFirst()), reachedEnd: true, row).isEmpty, "the row without it")
    let wrap = Self.speech.first { $0.slug == "good-wrap" }!
    XCTAssertFalse(V06Walk.judge(wrap.screen + [VoiceOverWalk.silent] + wrap.content, reachedEnd: true, wrap).isEmpty, "a silent stop where the tags wrap")
  }

  func testTheCollectorFailsADuplicateStopAndAnUnwitnessedEnd() {
    let example = Self.speech.first { $0.slug == "good-wrap" }!
    let walk = example.screen + example.content
    func run(_ moves: [String], back: String, again: String) -> V06Walk.Result {
      var i = 0
      return V06Walk.collect(
        next: { defer { i += 1 }; return i < moves.count ? moves[i] : moves.last! },
        back: { back }, forward: { again })
    }
    let last = walk.last!, before = walk[walk.count - 2]
    let cases: [(String, V06Walk.Result, Bool)] = [
      ("the whole screen, then the last twice, the witness right",
       run(walk + [last, last], back: before, again: last), true),
      ("a duplicate title read in the middle of the walk",
       run([walk[0], walk[0]] + walk.dropFirst() + [last, last], back: before, again: last), false),
      ("a duplicate stop after the heading",
       run(Array(walk.prefix(4)) + [walk[3]] + walk.dropFirst(4) + [last, last], back: before, again: last), false),
      ("stale speech at the end: the move back reads the last again",
       run(walk + [last, last], back: last, again: last), false),
      ("the end's move back reads another element",
       run(walk + [last, last], back: walk[0], again: last), false),
      ("the end's move forward again reads something else",
       run(walk + [last, last], back: before, again: "Extra"), false),
      ("a walk that runs out of moves", V06Walk.collect(max: 3, next: { "x\(Int.random(in: 0..<1_000_000))" }, back: { "" }, forward: { "" }), false),
    ]
    for (what, result, whole) in cases {
      XCTAssertEqual(result.reachedEnd && result.problem == nil, whole, "\(what): \(result)")
    }
    let right = run(walk + [last, last], back: before, again: last)
    XCTAssertEqual(right.stops, walk)
    XCTAssertEqual(V06Walk.judge(right.stops, reachedEnd: right.reachedEnd, example), [])
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    // VoiceOver's state read first and put back after, checked; each walk
    // starts from the off baseline, turns it on, and puts it back off.
    try v06VoiceOverOffBaseline(voiceOver)
    for example in Self.speech {
      open(example.slug)
      // The width the walk claims, witnessed: the simulator's own.
      _ = width()
      let walk = try V06Walk.walk(voiceOver)
      let problems = (walk.problem.map { [$0] } ?? []) + V06Walk.judge(walk.stops, reachedEnd: walk.reachedEnd, example)
      let heading = walk.stops.map(VoiceOverWalk.normalized).lastIndex(of: "Example Heading")
      let shown = problems.isEmpty
        ? Array(walk.stops[(heading! + 1)...]).map(VoiceOverWalk.normalized)
        : walk.stops.map { $0.debugDescription }
      print("V06VO \(example.slug) | \(shown.joined(separator: " / "))")
      for p in problems { XCTFail("\(example.slug): \(p)") }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}

/// V06's VoiceOver walk: V03's V03Walk (branch v03-dark-light-themes),
/// itself S16's S16Walk, copied whole, with V06's judge, which judges an
/// expected utterance of 64 characters or more by exactly its first 64, and
/// V06's VoiceOver state handling (V06VoiceOverState.withOn). From the top
/// of the screen to its end, keeping each utterance as the service gave it,
/// and judging how it ended. C03Walk, shared, is not used.
///
/// A repeat followed by a different utterance is a stop read twice in a row
/// mid-screen, and the walk fails; two repeats in a row end the walk only
/// with a witness, one move back reading the stop before the last and one
/// move forward the last again; a walk that runs out of moves is not at
/// its end. (V03Walk's own comment gives the reasons in full.)
enum V06Walk {
  struct Result: Equatable {
    var stops: [String]
    var reachedEnd: Bool
    /// Why the walk is not a whole walk to the end, or nil.
    var problem: String?
  }

  static func collect(
    max: Int = 40, next: () throws -> String, back: () throws -> String, forward: () throws -> String
  ) rethrows -> Result {
    var stops: [String] = []
    var repeats = 0
    for _ in 0..<max {
      let utterance = try next()
      let said = VoiceOverWalk.normalized(utterance)
      let last = stops.last.map(VoiceOverWalk.normalized)
      if said == last {
        repeats += 1
        guard repeats == 2 else { continue }
        guard stops.count >= 2 else {
          return Result(stops: stops, reachedEnd: false, problem: "the end is not shown: the walk read one stop only")
        }
        let before = VoiceOverWalk.normalized(stops[stops.count - 2])
        let movedBack = VoiceOverWalk.normalized(try back())
        let movedOn = VoiceOverWalk.normalized(try forward())
        if movedBack == before && movedOn == said {
          return Result(stops: stops, reachedEnd: true, problem: nil)
        }
        return Result(
          stops: stops, reachedEnd: false,
          problem: "the end is not shown: \"\(said)\" came again, but a move back read \"\(movedBack)\" and a move forward \"\(movedOn)\", where \"\(before)\" and \"\(said)\" were expected")
      }
      if repeats == 1, let last {
        return Result(
          stops: stops + [utterance], reachedEnd: false,
          problem: "a duplicate stop: \"\(last)\" was read twice in a row, then \"\(said)\"")
      }
      repeats = 0
      stops.append(utterance)
    }
    return Result(stops: stops, reachedEnd: false, problem: "the walk ran out of moves")
  }

  /// What is wrong with a walk of `example`; empty when it is right. The
  /// walk must have reached the end; its stops up to and including the
  /// last "Example" heading must be exactly the example's screen stops, and
  /// the stops after it exactly the example's content, each normalized; an
  /// expected utterance of 64 characters or more is compared as exactly its
  /// first 64 characters, the most the service returns.
  static func judge(_ stops: [String], reachedEnd: Bool, _ example: V06ReflowAdaptiveLayoutUITests.Speech) -> [String] {
    var problems: [String] = []
    if !reachedEnd { problems.append("the walk did not reach the end of the screen") }
    let normal = stops.map(VoiceOverWalk.normalized)
    let want = { (list: [String]) in list.map(VoiceOverWalk.normalized) }
    let screenWant = want(example.screen)
    let lastHeading = screenWant.last!
    guard let heading = normal.lastIndex(of: lastHeading) else {
      return problems + ["no \"\(lastHeading)\" stop: \(normal)"]
    }
    let screen = Array(normal[...heading])
    if !V06ReflowAdaptiveLayoutUITests.allMatch(screen, screenWant) {
      problems.append("the screen's own stops were \(screen), not \(screenWant): not this example's screen")
    }
    let content = Array(normal[(heading + 1)...])
    let contentWant = want(example.content)
    if !V06ReflowAdaptiveLayoutUITests.allMatch(content, contentWant) {
      problems.append("after the heading: \(content), where \(contentWant) was expected")
    }
    return problems
  }

  #if compiler(>=6.4)
  @available(iOS 27.0, *)
  static func walk(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    try V06VoiceOverState.withOn(voiceOver) { try walkOn(voiceOver) }
  }

  @available(iOS 27.0, *)
  private static func walkOn(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    var previous: String? = nil
    return try collect(
      next: {
        let utterance: String
        do {
          utterance = try voiceOver.moveForward().utterance
        } catch let error as NSError where VoiceOverWalk.isNoSpeech(error) {
          let back = VoiceOverWalk.normalized(try voiceOver.moveBackward().utterance)
          var again: String? = nil
          do {
            again = try voiceOver.moveForward().utterance
          } catch let error as NSError where VoiceOverWalk.isNoSpeech(error) {}
          utterance = VoiceOverWalk.afterNoSpeech(
            previous: previous.map(VoiceOverWalk.normalized), back: back, again: again)
        }
        previous = utterance
        return utterance
      },
      back: { try voiceOver.moveBackward().utterance },
      forward: { try voiceOver.moveForward().utterance })
  }
  #endif
}
