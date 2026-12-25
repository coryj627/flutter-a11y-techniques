// L3 (tree and pixels) and L4 (VoiceOver) for C27 Charts on iOS.
// Spec: docs/specs/C27-charts.md.
//
// Each painted point carries an identifier of its own, and so do each
// example's title and its last text. What is drawn is read from
// XCUIScreen's screenshots, in whichever of light and dark the simulator is
// in; both are read in the widget tests and in Chromium. XCUITest cannot
// read traits or Flutter's keyboard focus.
import XCTest

final class C27ChartsUITests: XCTestCase, TechniqueUITest {
  static let technique = "C27"
  let app = XCUIApplication()

  private static let quarters = ["Q1", "Q2", "Q3", "Q4"]
  private static let points2025 = ["Q1, 20 orders, below target", "Q2, 35 orders, below target", "Q3, 50 orders", "Q4, 80 orders"]
  private static let points2024 = ["Q1, 45 orders", "Q2, 15 orders, below target", "Q3, 60 orders", "Q4, 30 orders, below target"]
  private static let bareValues = ["20 orders, below target", "35 orders, below target", "50 orders", "80 orders"]
  private static let colourless = ["Q1, 20 orders", "Q2, 35 orders", "Q3, 50 orders", "Q4, 80 orders"]
  private static let linePoints = [
    "Q1, this year 20, last year 45 orders", "Q2, this year 35, last year 15 orders",
    "Q3, this year 50, last year 60 orders", "Q4, this year 80, last year 30 orders",
  ]
  private static let legend = "The dashed line is the target, 40 orders. Red, hatched bars are below it."
  /// Without the target's number, in bad-colour-in-alternative alone.
  private static let legendWithoutNumber = "The dashed line is the target. Red, hatched bars are below it."
  private static let button = "Show the other year"
  private static let thisYear = [20, 35, 50, 80]
  private static let lastYear = [45, 15, 60, 30]
  private static let target = 40
  private static let most = 80

  override func setUp() {
    continueAfterFailure = true
  }

  private static let titles = [
    "good-data-points": "Bar chart with a node for each bar",
    "good-series-shapes": "Two lines told apart by shape",
    "bad-nothing-exposed": "Drawn chart with no data points exposed",
    "bad-bare-values": "Data points with no names",
    "bad-colour-only": "Two lines told apart by colour alone",
    "bad-colour-in-alternative": "Words that say a colour and not what it means",
    "bad-stale-points": "Data points left at the old numbers",
  ]

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: element(labelled: Self.titles[slug]!), settle: 300_000, file: file, line: line)
  }

  private func point(_ slug: String, _ quarter: String) -> XCUIElement { element("c27-\(slug)-point-\(quarter)") }

  private func waitForTitle(_ slug: String, _ title: String, file: StaticString = #filePath, line: UInt = #line) {
    let e = element("c27-\(slug)-title")
    let deadline = Date().addingTimeInterval(5)
    while e.label != title && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(e.label, title, slug, file: file, line: line)
    usleep(500_000)
  }

  /// The four points of `slug`: each a text with its label and no value,
  /// left to right on one line.
  private func expectPoints(
    _ slug: String, _ labels: [String], _ what: String = "", file: StaticString = #filePath, line: UInt = #line
  ) {
    var frames: [CGRect] = []
    for (q, label) in zip(Self.quarters, labels) {
      let p = point(slug, q)
      XCTAssertEqual(p.label, label, "\(slug) \(what)", file: file, line: line)
      XCTAssertEqual(p.value as? String ?? "", "", "\(slug) \(q) \(what)", file: file, line: line)
      XCTAssertEqual(p.elementType, .staticText, "\(slug) \(q): no control's type", file: file, line: line)
      frames.append(p.frame)
    }
    for i in 1..<frames.count {
      XCTAssertGreaterThanOrEqual(frames[i].minX, frames[i - 1].maxX - 1, slug, file: file, line: line)
      XCTAssertEqual(frames[i].minY, frames[0].minY, accuracy: 1, slug, file: file, line: line)
      XCTAssertEqual(frames[i].height, frames[0].height, accuracy: 1, slug, file: file, line: line)
    }
  }

  /// Every text on the screen, each as many times as it is there: what says
  /// the example is one, its defect, and `content`. One of a point too many
  /// fails, also one that says what another says, which VoiceOver's walk
  /// cannot always tell (problem). Sorted, because painted points can come
  /// after later texts in XCUITest's order; the empty labels are texts that
  /// say nothing (F06). The two headings, the screen's title and "Example",
  /// are no static texts to XCUITest.
  private func expectTexts(
    _ slug: String, _ content: [String], _ what: String = "", file: StaticString = #filePath, line: UInt = #line
  ) {
    let texts = app.staticTexts.allElementsBoundByIndex.map(\.label).filter { !$0.isEmpty }
    XCTAssertEqual(texts.sorted(), (Self.about(slug) + content).sorted(), "\(slug) \(what)", file: file, line: line)
  }

  func testGoodDataPointsIsOneTextWithItsQuarterAndItsNumberForEachBar() {
    open("good-data-points")
    expectPoints("good-data-points", Self.points2025)
    expectTexts("good-data-points", Self.top2025 + Self.points2025 + [Self.legend])
    XCTAssertEqual(element("c27-good-data-points-title").label, "Orders in 2025")
    XCTAssertEqual(elements(labelled: "Q4 had the most orders.").count, 1)
    XCTAssertEqual(element("c27-good-data-points-legend").label, Self.legend)
  }

  func testGoodSeriesShapesNamesBothSeriesInEachQuarter() {
    open("good-series-shapes")
    expectPoints("good-series-shapes", Self.linePoints)
    expectTexts("good-series-shapes", Self.lineTexts)
  }

  func testThePointsFollowTheOtherYearAfterATap() {
    open("good-data-points")
    expectPoints("good-data-points", Self.points2025)
    element("c27-good-data-points-switch").tap()
    waitForTitle("good-data-points", "Orders in 2024")
    expectPoints("good-data-points", Self.points2024, "after the tap")
    expectTexts("good-data-points", Self.top2024 + Self.points2024 + [Self.legend], "after the tap")
  }

  /// XCUITest cannot see Flutter's keyboard focus. The first Tab is on Back
  /// and the second on the button after it (S10). Each key is sent once,
  /// from a fresh launch; no modifier is used.
  func testThePointsFollowTheOtherYearAfterTwoTabsAndEnter() {
    open("good-data-points")
    for _ in 0..<2 {
      app.typeKey(XCUIKeyboardKey.tab.rawValue, modifierFlags: [])
      usleep(900_000)
    }
    app.typeKey("\n", modifierFlags: [])
    waitForTitle("good-data-points", "Orders in 2024")
    expectPoints("good-data-points", Self.points2024, "after Enter")
    expectTexts("good-data-points", Self.top2024 + Self.points2024 + [Self.legend], "after Enter")
  }

  func testBadNothingExposedHasNoElementForTheChart() {
    open("bad-nothing-exposed")
    // A text of a point, or a name for the chart, would be one too many.
    expectTexts("bad-nothing-exposed", Self.top2025 + [Self.legend])
    // A chart exposed as a named image is no static text: S02's good chart
    // is one, and this query finds it there.
    XCTAssertEqual(app.images.count, 0, "no image")
    // The control: the same reading has the four points where there are any.
    open("good-data-points")
    expectTexts("good-data-points", Self.top2025 + Self.points2025 + [Self.legend])
  }

  func testBadBareValuesIsFourNumbersWithNoQuarter() {
    open("bad-bare-values")
    expectPoints("bad-bare-values", Self.bareValues)
    expectTexts("bad-bare-values", Self.top2025 + Self.bareValues + [Self.legend])
    let quarters = app.staticTexts.allElementsBoundByIndex.map(\.label).filter { $0.hasPrefix("Q1") || $0.hasPrefix("Q2") || $0.hasPrefix("Q3") }
    XCTAssertEqual(quarters, [], "no element names a quarter but the summary's Q4")
  }

  func testBadColourInAlternativeNamesTheColourAndNeverTheBarsThatHaveIt() {
    open("bad-colour-in-alternative")
    expectPoints("bad-colour-in-alternative", Self.colourless)
    expectTexts("bad-colour-in-alternative", Self.top2025 + Self.colourless + [Self.legendWithoutNumber])
    XCTAssertEqual(element("c27-bad-colour-in-alternative-legend").label, Self.legendWithoutNumber)
  }

  func testBadStalePointsKeepsTheFirstYearsPointsUnderTheOtherYearsBars() {
    let slug = "bad-stale-points"
    open(slug)
    expectPoints(slug, Self.points2025)
    expectTexts(slug, Self.top2025 + Self.points2025 + [Self.legend])
    expectBars(slug, Self.thisYear)
    element("c27-\(slug)-switch").tap()
    waitForTitle(slug, "Orders in 2024")
    expectBars(slug, Self.lastYear)
    expectPoints(slug, Self.points2025, "after the tap")
    expectTexts(slug, Self.top2024 + Self.points2025 + [Self.legend], "after the tap")
    // Positive control: good-data-points draws the same bars after the same
    // tap, and its points follow.
    let good = "good-data-points"
    open(good)
    expectBars(good, Self.thisYear)
    element("c27-\(good)-switch").tap()
    waitForTitle(good, "Orders in 2024")
    expectBars(good, Self.lastYear)
    expectPoints(good, Self.points2024, "after the tap")
  }

  // MARK: Pixels

  /// A screenshot, in pixels, with the chart of an example on it.
  private struct Shot {
    let width: Int
    let height: Int
    let data: [UInt8]
    let scale: CGFloat
    /// The chart's box, in points.
    let chart: CGRect
    /// The page's colour, left of the example.
    var page: UInt32 { at(3, chart.midY) }

    /// The colour at a point; one off the screenshot is a failure, and no
    /// colour of the app's.
    func at(_ x: CGFloat, _ y: CGFloat) -> UInt32 {
      let px = Int(x * scale), py = Int(y * scale)
      guard px >= 0, py >= 0, px < width, py < height else {
        XCTFail("C27 pixels: (\(x), \(y)) is not on the screenshot")
        return 0xFF00FF
      }
      let o = (py * width + px) * 4
      return UInt32(data[o]) << 16 | UInt32(data[o + 1]) << 8 | UInt32(data[o + 2])
    }
  }

  private func shot(_ slug: String) -> Shot {
    let first = point(slug, "Q1").frame, last = point(slug, "Q4").frame
    let image = XCUIScreen.main.screenshot().image
    let cg = image.cgImage!
    let w = cg.width, h = cg.height
    var data = [UInt8](repeating: 0, count: w * h * 4)
    data.withUnsafeMutableBytes { buffer in
      let context = CGContext(
        data: buffer.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
        space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
      context.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
    }
    let out = Shot(width: w, height: h, data: data, scale: CGFloat(w) / image.size.width, chart: first.union(last))
    XCTAssertTrue([0xFBF8FF, 0x121318].contains { Self.near($0, out.page) },
                  "\(Self.hex(out.page)) is the app's page colour")
    return out
  }

  /// Whether two colours differ by 12 or less in every channel.
  private static func near(_ a: UInt32, _ b: UInt32) -> Bool {
    [16, 8, 0].allSatisfy { abs(Int((a >> $0) & 255) - Int((b >> $0) & 255)) <= 12 }
  }

  private static func ratio(_ a: UInt32, _ b: UInt32) -> Double {
    func luminance(_ c: UInt32) -> Double {
      func lin(_ v: UInt32) -> Double {
        let s = Double(v) / 255
        return s <= 0.04045 ? s / 12.92 : pow((s + 0.055) / 1.055, 2.4)
      }
      return 0.2126 * lin((c >> 16) & 255) + 0.7152 * lin((c >> 8) & 255) + 0.0722 * lin(c & 255)
    }
    let x = luminance(a), y = luminance(b)
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)
  }

  private static func hex(_ c: UInt32) -> String { String(format: "%06X", c) }

  /// Checks the height of each bar of `slug` on the screen, in orders, to
  /// within 2, which is 3 points. A bar's top is the highest row of pixels,
  /// as wide as the bar, that is drawn from side to side: a hatched bar's
  /// outline is such a row, and its hatching is not, nor are the target's
  /// dashes.
  private func expectBars(_ slug: String, _ orders: [Int], file: StaticString = #filePath, line: UInt = #line) {
    let shot = shot(slug)
    let c = shot.chart
    let slot = c.width / 4, page = shot.page
    let drawn = (0..<4).map { i -> Double in
      let xs = Array(stride(from: c.minX + slot * CGFloat(i) + 11, to: c.minX + slot * CGFloat(i + 1) - 11, by: 0.5))
      let top = stride(from: c.minY, to: c.maxY, by: 0.5).first { y in
        xs.allSatisfy { !Self.near(shot.at($0, y), page) }
      } ?? c.maxY
      return Double((c.maxY - top) / c.height) * Double(Self.most)
    }
    XCTAssertTrue(zip(drawn, orders).allSatisfy { abs($0 - Double($1)) <= 2 },
                  "\(slug): bars as tall as \(drawn) orders, expected \(orders)", file: file, line: line)
  }

  private func checkLines(_ slug: String, shapes: Bool) {
    open(slug)
    let shot = shot(slug)
    let c = shot.chart
    func marks(_ orders: [Int]) -> [CGPoint] {
      orders.enumerated().map { i, o in
        CGPoint(x: c.minX + c.width * (CGFloat(i) + 0.5) / 4,
                y: c.minY + 8 + (c.height - 16) * (1 - CGFloat(o) / CGFloat(Self.most)))
      }
    }
    func square(_ p: CGPoint, _ colour: UInt32) -> Bool {
      [(-1.0, -1.0), (-1, 1), (1, -1), (1, 1)].allSatisfy {
        Self.near(shot.at(p.x + $0.0 * 4.8, p.y + $0.1 * 4.8), colour)
      }
    }
    // The share of the line from a to b, clear of its markers, in a colour.
    func drawn(_ a: CGPoint, _ b: CGPoint, _ colour: UInt32) -> Double {
      let length = hypot(b.x - a.x, b.y - a.y)
      var on = 0, all = 0
      for d in stride(from: 12, to: length - 12, by: 0.5) {
        all += 1
        if Self.near(shot.at(a.x + (b.x - a.x) * d / length, a.y + (b.y - a.y) * d / length), colour) { on += 1 }
      }
      XCTAssertGreaterThan(all, 40, "\(slug): enough of the line to read")
      return Double(on) / Double(max(all, 1))
    }
    let now = marks(Self.thisYear), then = marks(Self.lastYear)
    let red = shot.at(now[0].x, now[0].y), green = shot.at(then[0].x, then[0].y)
    let what = "\(slug), page \(Self.hex(shot.page)), this year \(Self.hex(red)), last year \(Self.hex(green))"
    print("C27 pixels \(what)")
    for p in now {
      XCTAssertTrue(Self.near(shot.at(p.x, p.y), red), what)
      XCTAssertFalse(square(p, red), "\(what): this year's markers are round")
    }
    for p in then {
      XCTAssertTrue(Self.near(shot.at(p.x, p.y), green), what)
      XCTAssertEqual(square(p, green), shapes, "\(what): last year's markers are square")
    }
    XCTAssertGreaterThanOrEqual(Self.ratio(red, shot.page), 3, what)
    XCTAssertGreaterThanOrEqual(Self.ratio(green, shot.page), 3, what)
    XCTAssertFalse(Self.near(red, green), what)
    XCTAssertLessThan(Self.ratio(red, green), 3, what)
    XCTAssertGreaterThan(drawn(now[0], now[1], red), 0.85, "\(what): this year's line is solid")
    let dashes = drawn(then[0], then[1], green)
    if shapes {
      XCTAssertTrue((0.3...0.8).contains(dashes), "\(what): last year's line is dashed, \(dashes) drawn")
    } else {
      XCTAssertGreaterThan(dashes, 0.85, "\(what): last year's line is solid")
    }
  }

  func testGoodSeriesShapesDrawsOneSolidLineWithRoundMarkersAndOneDashedWithSquareOnes() {
    checkLines("good-series-shapes", shapes: true)
  }

  func testBadColourOnlyDrawsBothLinesAlikeInRedAndGreen() {
    checkLines("bad-colour-only", shapes: false)
    // Its points are as good-series-shapes has them: colour is the one defect.
    expectPoints("bad-colour-only", Self.linePoints)
    expectTexts("bad-colour-only", Self.lineTexts)
  }

  func testGoodDataPointsHatchesTheBarsBelowTheTargetAndNoOther() {
    open("good-data-points")
    let shot = shot("good-data-points")
    let c = shot.chart
    let slot = c.width / 4
    for (i, orders) in Self.thisYear.enumerated() {
      var counts: [UInt32: Int] = [:]
      var all = 0, gaps = 0
      // Inside the bar's outline, and under the target line.
      let top = max(c.minY + c.height * (1 - CGFloat(orders) / CGFloat(Self.most)), c.midY) + 5
      for y in stride(from: top, to: c.maxY - 5, by: 0.5) {
        for x in stride(from: c.minX + slot * CGFloat(i) + 13, to: c.minX + slot * CGFloat(i + 1) - 13, by: 0.5) {
          let p = shot.at(x, y)
          all += 1
          if Self.near(p, shot.page) { gaps += 1 } else { counts[p, default: 0] += 1 }
        }
      }
      XCTAssertGreaterThan(all, 200, "Q\(i + 1): enough of the bar to read")
      guard let colour = counts.max(by: { $0.value < $1.value })?.key else {
        XCTFail("Q\(i + 1): no bar")
        continue
      }
      XCTAssertGreaterThanOrEqual(Self.ratio(colour, shot.page), 3, "Q\(i + 1): \(Self.hex(colour)) on the page")
      let share = Double(gaps) / Double(all)
      if orders < Self.target {
        XCTAssertTrue((0.2...0.8).contains(share), "Q\(i + 1) is hatched, \(share) gaps")
      } else {
        XCTAssertEqual(share, 0, "Q\(i + 1) is solid")
        XCTAssertTrue(counts.keys.allSatisfy { Self.near($0, colour) }, "Q\(i + 1) is one colour")
      }
    }
  }

  // MARK: VoiceOver

  // L4. Everything VoiceOver says on the screen, from its title to its end
  // (C03Walk), compared as a whole list, so another example's screen, a
  // stop too few, or a stop too many fails. XCUIVoiceOverService can give
  // back only the first 64 characters of an utterance, or all of it: a
  // longer one is accepted in either form, and nothing else is.
  static func matches(_ said: String, _ want: String) -> Bool {
    said == want || (want.count > 64 && said == String(want.prefix(64)))
  }

  private static let top2025 = ["Orders in 2025", "Q4 had the most orders."]
  private static let top2024 = ["Orders in 2024", "Q3 had the most orders."]
  private static let lineTexts = ["Orders, this year and last year"] + linePoints + ["This year", "Last year"]
  private static let speech: [(slug: String, after: Bool, content: [String])] = [
    ("good-data-points", false, top2025 + points2025 + [legend, "\(button) Button"]),
    ("good-data-points", true, top2024 + points2024 + [legend, "\(button) Button"]),
    ("good-series-shapes", false, lineTexts),
    // From the text above the chart to the one under it.
    ("bad-nothing-exposed", false, top2025 + [legend]),
    // Four numbers, and no quarter.
    ("bad-bare-values", false, top2025 + bareValues + [legend]),
    // Red bars are below the target; no point says that it is one.
    ("bad-colour-in-alternative", false,
     top2025 + colourless + [legendWithoutNumber]),
    ("bad-stale-points", false, top2025 + points2025 + [legend, "\(button) Button"]),
    // After the tap the title is 2024's, and the points are still 2025's.
    ("bad-stale-points", true, top2024 + points2025 + [legend, "\(button) Button"]),
  ]

  private static let defects = [
    "bad-nothing-exposed":
      "A screen reader goes from the text above the chart to the text under it: no quarter's number of orders is read. "
      + "The chart has no data points, and the numbers and quarters round it are hidden from the screen reader, "
      + "as they are in the good chart.",
    "bad-bare-values": "A screen reader reads four numbers of orders and never which quarter each one is for.",
    "bad-colour-only":
      "Someone who cannot tell red from green cannot tell this year's line from last year's.",
    "bad-colour-in-alternative":
      "A screen reader says that red bars are below the target, and never which quarters those are "
      + "or how many orders the target is.",
    "bad-stale-points":
      "After the button shows the other year, the bars change and a screen reader still reads the first year's numbers.",
  ]

  /// The texts between a screen's title and its "Example" heading: what the
  /// example is, and its defect.
  private static func about(_ slug: String) -> [String] {
    ["\(slug.hasPrefix("good") ? "Good" : "Bad") example for Charts. Widgets layer."]
      + (defects[slug].map { ["Defect: \($0)"] } ?? [])
  }

  /// The whole walk of a screen: its title, what it is, its defect, the
  /// "Example" heading, and the example.
  private static func whole(_ slug: String, _ content: [String]) -> [String] {
    ["\(titles[slug]!) Heading"] + about(slug) + ["Example Heading"] + content
  }

  /// Why `walk` is not the reading `want`, or nil. Two points side by side
  /// that say the same are one stop to C03Walk and a repeat inside the walk,
  /// which is refused: no two neighbours here say the same. The last stop
  /// there twice cannot be told from the end of the walk, where the last one
  /// is said again; the tree's texts are counted for that (expectTexts).
  static func problem(_ walk: C03Walk.Result, _ want: [String]) -> String? {
    guard walk.reachedEnd else { return "the walk did not reach the end: \(walk.stops)" }
    guard walk.repeatedInside.isEmpty else { return "said twice in a row: \(walk.repeatedInside)" }
    for (i, (said, wanted)) in zip(walk.stops, want).enumerated() where !matches(said, wanted) {
      return "stop \(i + 1) was \"\(said)\" where \"\(wanted)\" was expected"
    }
    guard walk.stops.count == want.count else {
      return "\(walk.stops.count) stops where \(want.count) were expected: \(walk.stops)"
    }
    return nil
  }

  func testTheWalkJudgeRefusesEveryOtherReading() {
    let good = Self.whole("good-data-points", Self.speech[0].content)
    func judge(_ stops: [String], end: Bool = true) -> String? {
      Self.problem(C03Walk.Result(stops: stops, reachedEnd: end), good)
    }
    XCTAssertNil(judge(good))
    XCTAssertNotNil(judge(good, end: false), "a walk that did not reach the end")
    for i in good.indices {
      var other = good
      other.remove(at: i)
      XCTAssertNotNil(judge(other), "stop \(i + 1) missing")
      other = good
      other[i] = "20 orders"
      XCTAssertNotNil(judge(other), "stop \(i + 1) wrong")
      other = good
      other.insert("", at: i)
      XCTAssertNotNil(judge(other), "a silent stop before stop \(i + 1)")
    }
    XCTAssertNotNil(judge(good + ["Image"]), "a stop too many")
    for example in Self.speech[1...] {
      XCTAssertNotNil(judge(Self.whole(example.slug, example.content)), "\(example.slug)'s reading")
    }
    // The service's cut: a long utterance whole or its first 64 characters.
    let long = String(repeating: "a", count: 70)
    XCTAssertTrue(Self.matches(long, long))
    XCTAssertTrue(Self.matches(String(long.prefix(64)), long))
    XCTAssertFalse(Self.matches(String(long.prefix(63)), long))
    XCTAssertFalse(Self.matches("Q1", "Q1, 20 orders"))
  }

  /// The collector and the judge together, from what VoiceOver says at each
  /// move to the end, where the last utterance comes twice more.
  func testAPointReadTwiceInARowIsRefused() {
    for example in Self.speech {
      let want = Self.whole(example.slug, example.content)
      func judge(_ said: [String]) -> String? {
        var rest = (said + [want.last!, want.last!])[...]
        return Self.problem(C03Walk.collect { rest.popFirst() ?? "(nothing left)" }, want)
      }
      XCTAssertNil(judge(want), "\(example.slug): the right reading")
      for i in want.indices.dropLast() {
        var said = want
        said.insert(want[i], at: i)
        XCTAssertEqual(judge(said), "said twice in a row: \([want[i]])", "\(example.slug): stop \(i + 1) twice")
      }
      // What the walk cannot see, and the count of the tree's texts can.
      XCTAssertNil(judge(want + [want.last!]), "\(example.slug): the last stop twice looks like the end")
    }
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in Self.speech {
      open(example.slug)
      if example.after {
        // A tap with VoiceOver off; the walk then reads the screen, once
        // the title shows that the year changed.
        element("c27-\(example.slug)-switch").tap()
        waitForTitle(example.slug, "Orders in 2024")
      }
      let row = example.after ? "\(example.slug)-after" : example.slug
      let walk = try C03Walk.walk(voiceOver)
      print("C27VO \(row) | \((C03Walk.content(walk) ?? walk.stops).joined(separator: " / "))")
      if let problem = Self.problem(walk, Self.whole(example.slug, example.content)) { XCTFail("\(row): \(problem)") }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
