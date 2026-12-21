// L3 (tree and pixels) and L4 (VoiceOver) for V05 Text scaling on iOS.
// Spec: docs/specs/V05-text-scaling.md, section 6.
//
// The text size. Each test starts the app with UIKit's launch argument for
// the app's content size category (`-UIPreferredContentSizeCategoryName`),
// which sets `UIApplication.preferredContentSizeCategory` for this app
// alone, the value the engine reads for Larger Text: the default, Large,
// or Accessibility Large, about 200% (UIKit scales body text 17 to 33), or
// the largest, Accessibility XXXL (17 to 53). The simulator's own Larger
// Text setting is not changed by these tests, so there is nothing of the
// device's to put back; the probe changed it (`simctl ui content_size`)
// and read the same scales (docs/evidence/probes/v05/).
//
// The witness that a size reached the screen is the screen's own
// description line, outside the example ("Good example for Text scaling.
// Material."): the tallest run of its ink, in ems of its 16 point font at
// the screen's scale, is between 0.9 and 1.0 at Large (0.9375 measured),
// and at another size within 5% of UIKit's body scale for it times its ink
// at Large, and between 0.9 and 1.0 ems times that scale (witness). The
// negative controls: the check fails for each size claimed at the others,
// and at the size next to each, Extra Large for Large, Accessibility XL for
// Accessibility Large, Accessibility XXL for the largest
// (testTheWitnessFailsForASizeThatWasNotSet).
//
// What a text is drawn at is read from XCUIScreen screenshots drawn into
// sRGB, at the simulator's own scale (3 on the iPhone 17): the text's
// element frame; the page, the commonest colour in it; the ink, every pixel
// more than 40 from the page in some channel; its rows joined into runs
// across gaps of at most 4 rows. The sampler throws on a pixel or a
// rectangle outside the screenshot.
//
// The scale each part is drawn at (scalesOf), for each text, the tile's
// title and subtitle apart, each of good-rich's two spans apart, and the
// button's label inside its fill: at the accessibility sizes its tallest
// line's ink height over the same at Large (lines wrap there by the
// screen's width, which the height does not depend on); below them, for
// bad-clamped and bad-fitted, its ink widths added up over the same at
// Large (no line wraps there, and a height is a pixel or two from the next
// size's). Each part's band (bands) is calibrated from captures: its edges
// halfway to the scale measured at the size next to the one judged, whose
// real capture of every part, judged as that size, must fall outside it
// (assertScales). UIKit's own scale for the size (the preferred body
// font's point size over 17, read in the test's own process) is logged
// beside it.
//
// Whole: each good example's every text at Accessibility Large and at the
// largest size is checked whole (whole): its runs split among its parts
// (a text, or a tile's title and subtitle), each part's lines' ink widths
// added up against its width at Large times the scale, each line's height
// a line's. Its negative controls are the real capture with each line in
// turn, or its lower half, painted out, through the same check
// (goodExamplesGrowAndAreWhole). An element's frame is cut to the
// scrolling view's, so a text that meets the view's edge is dragged into
// it before it is read (settled).
import XCTest

final class V05TextScalingUITests: XCTestCase, TechniqueUITest {
  static let technique = "V05"
  let app = XCUIApplication()

  override func setUp() {
    super.setUp()
    continueAfterFailure = true
  }

  /// Each example's title and the lines above its "Example" heading, as
  /// the screen shows them (ExampleScreen in lib/app/screens.dart).
  static let screens: [String: [String]] = [
    "good-material": ["Text that follows the text size", "Good example for Text scaling. Material."],
    "good-cupertino": ["List tile whose lines wrap", "Good example for Text scaling. Cupertino."],
    "good-rich": ["Rich text in two sizes", "Good example for Text scaling. Widgets layer."],
    "bad-clamped": [
      "Text scale clamped", "Bad example for Text scaling. Material.",
      "Defect: The text stops growing at 130% of its size.",
    ],
    "bad-one-line": [
      "Line limited to one line", "Bad example for Text scaling. Material.",
      "Defect: At large text sizes the second line is cut short.",
    ],
    "bad-fixed-height": [
      "Text in a box of fixed height", "Bad example for Text scaling. Material.",
      "Defect: At large text sizes the second line is clipped.",
    ],
    "bad-fitted": [
      "Text shrunk to fit", "Bad example for Text scaling. Widgets layer.",
      "Defect: The text is shrunk to fit its box and does not grow.",
    ],
    "bad-tile": [
      "List tile at its defaults", "Bad example for Text scaling. Cupertino.",
      "Defect: At large text sizes the subtitle is cut short.",
    ],
  ]

  static let detail = "Left with the neighbour at number 12."
  static let note = [
    ("title", "Parcel delivered"), ("detail", detail), ("button", "Track parcel"), ("count", "Tracked: 0"),
  ]
  static let tile = [("tile", "Parcel delivered\n\(detail)")]
  static let arrival = [("arrival", "Arrives Tuesday")]

  /// Each example's parts after its heading: the part in its identifier,
  /// and its label.
  static let parts: [String: [(String, String)]] = [
    "good-material": note, "bad-clamped": note, "bad-one-line": note, "bad-fixed-height": note,
    "good-cupertino": tile, "bad-tile": tile, "good-rich": arrival, "bad-fitted": arrival,
  ]

  // MARK: The text size

  enum Size: String {
    case large = "UICTContentSizeCategoryL"
    case accessibilityLarge = "UICTContentSizeCategoryAccessibilityL"
    case largest = "UICTContentSizeCategoryAccessibilityXXXL"
    // The sizes next to those claimed, for the negative controls: of the
    // witness, and of each part's scale.
    case extraLarge = "UICTContentSizeCategoryXL"
    case extraExtraLarge = "UICTContentSizeCategoryXXL"
    case extraExtraExtraLarge = "UICTContentSizeCategoryXXXL"
    case accessibilityMedium = "UICTContentSizeCategoryAccessibilityM"
    case accessibilityExtraLarge = "UICTContentSizeCategoryAccessibilityXL"
    case accessibilityExtraExtraLarge = "UICTContentSizeCategoryAccessibilityXXL"

    var category: UIContentSizeCategory {
      switch self {
      case .large: return .large
      case .accessibilityLarge: return .accessibilityLarge
      case .largest: return .accessibilityExtraExtraExtraLarge
      case .extraLarge: return .extraLarge
      case .extraExtraLarge: return .extraExtraLarge
      case .extraExtraExtraLarge: return .extraExtraExtraLarge
      case .accessibilityMedium: return .accessibilityMedium
      case .accessibilityExtraLarge: return .accessibilityExtraLarge
      case .accessibilityExtraExtraLarge: return .accessibilityExtraExtraLarge
      }
    }

    /// What UIKit sizes body text at for this size, against Large: the
    /// preferred body font's point size (17 at Large, 33 at Accessibility
    /// Large, 53 at the largest). Not `UIFontMetrics.scaledValue`, which
    /// scales by a curve of its own (the witness found it: 1.82 at
    /// Accessibility Large, 2.82 at the largest; printed in
    /// testTheWitnessFailsForASizeThatWasNotSet).
    var bodyScale: Double {
      Double(bodyPoints(category) / bodyPoints(.large))
    }

    /// `UIFontMetrics`'s scale of 17 at this size, against Large; logged only.
    var metricsScale: Double {
      let m = UIFontMetrics(forTextStyle: .body)
      let at = m.scaledValue(for: 17, compatibleWith: UITraitCollection(preferredContentSizeCategory: category))
      let large = m.scaledValue(for: 17, compatibleWith: UITraitCollection(preferredContentSizeCategory: .large))
      return Double(at / large)
    }

    private func bodyPoints(_ c: UIContentSizeCategory) -> CGFloat {
      UIFont.preferredFont(forTextStyle: .body, compatibleWith: UITraitCollection(preferredContentSizeCategory: c)).pointSize
    }
  }

  /// Starts the app afresh at `size` and opens `slug` by its address in
  /// it, waiting for its title; three attempts, as `open` makes.
  private func open(_ slug: String, at size: Size, file: StaticString = #filePath, line: UInt = #line) {
    let url = URL(string: "fluttera11y:///t/V05/\(slug)")!
    let title = element(labelled: Self.screens[slug]![0])
    for attempt in 1...3 {
      app.terminate()
      app.launchArguments = ["-UIPreferredContentSizeCategoryName", size.rawValue]
      app.launch()
      app.open(url)
      if title.waitForExistence(timeout: 30) {
        usleep(1_000_000)
        return
      }
      print("V05 open \(slug) at \(size): attempt \(attempt) did not show the example")
    }
    XCTFail("\(slug) did not open at \(size) after three attempts", file: file, line: line)
  }

  private func id(_ slug: String, _ part: String) -> XCUIElement { element("v05-\(slug)-\(part)") }

  // MARK: Pixels

  struct OutsideTheShot: Error, CustomStringConvertible { let description: String }

  struct Shot {
    let width: Int
    let height: Int
    let data: [UInt8]
    /// Pixels per point.
    let scale: CGFloat

    /// The pixel at (`x`, `y`); throws outside the screenshot.
    func at(_ x: Int, _ y: Int) throws -> UInt32 {
      guard x >= 0, y >= 0, x < width, y < height else {
        throw OutsideTheShot(description: "pixel (\(x), \(y)) is outside the \(width) by \(height) screenshot")
      }
      let o = (y * width + x) * 4
      return UInt32(data[o]) << 16 | UInt32(data[o + 1]) << 8 | UInt32(data[o + 2])
    }

    /// A rectangle in points, in whole pixels; throws unless it holds at
    /// least one pixel and lies wholly inside the screenshot. An empty box,
    /// a box stored with a negative size (CGRect would quietly turn it the
    /// right way round), a box clipped by any edge, and a box with a
    /// coordinate that is not a finite number (`Int` would trap on it,
    /// `CGRect.null` among them) are refused; so is `CGRect.infinite`,
    /// whose huge finite edges are refused before `Int` sees them.
    func px(_ r: CGRect) throws -> (Int, Int, Int, Int) {
      guard r.size.width > 0, r.size.height > 0,
            [r.minX, r.minY, r.maxX, r.maxY, scale].allSatisfy({ $0.isFinite }) else {
        throw OutsideTheShot(description: "\(r) is empty or not finite")
      }
      // Checked before any conversion to Int, which traps on a value too
      // large for it (CGRect.infinite's edges are finite, and huge).
      guard r.minX * scale >= 0, r.minY * scale >= 0,
            r.maxX * scale <= CGFloat(width), r.maxY * scale <= CGFloat(height) else {
        throw OutsideTheShot(description: "\(r) is not inside the \(width) by \(height) screenshot")
      }
      let l = Int((r.minX * scale).rounded(.down)), t = Int((r.minY * scale).rounded(.down))
      let rt = Int((r.maxX * scale).rounded(.up)), b = Int((r.maxY * scale).rounded(.up))
      guard l < rt, t < b, l >= 0, t >= 0, rt <= width, b <= height else {
        throw OutsideTheShot(description: "\(r) is not inside the \(width) by \(height) screenshot")
      }
      return (l, t, rt, b)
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

  /// The ink of a text: each run's height in pixels, top to bottom, its
  /// first row in the screenshot, and its ink width, leftmost to rightmost
  /// pixel.
  struct Ink: CustomStringConvertible {
    let runs: [Int]
    var tops: [Int] = []
    var widths: [Int] = []
    var tallest: Int { runs.max() ?? 0 }
    var description: String { "runs \(runs), widths \(widths)" }
  }

  /// The commonest colour in `frame` (points) of `s`: the page.
  static func page(_ s: Shot, _ frame: CGRect) throws -> UInt32 {
    let (l, t, r, b) = try s.px(frame)
    var counts: [UInt32: Int] = [:]
    for y in t..<b { for x in l..<r { counts[try s.at(x, y), default: 0] += 1 } }
    return counts.max { $0.value < $1.value }!.key
  }

  /// `s` with the screenshot rows `rows` inside `frame` painted the page's
  /// colour: a line of ink there taken away, or the part of it in `rows`.
  /// Throws if `rows` is not inside the frame.
  static func erased(_ s: Shot, _ frame: CGRect, rows: Range<Int>) throws -> Shot {
    let (l, t, r, b) = try s.px(frame)
    guard rows.lowerBound >= t, rows.upperBound <= b, !rows.isEmpty else {
      throw OutsideTheShot(description: "rows \(rows) are not inside \(frame)'s \(t)..<\(b)")
    }
    let page = try Self.page(s, frame)
    var data = s.data
    for y in rows {
      for x in l..<r {
        let o = (y * s.width + x) * 4
        data[o] = UInt8((page >> 16) & 255)
        data[o + 1] = UInt8((page >> 8) & 255)
        data[o + 2] = UInt8(page & 255)
      }
    }
    return Shot(width: s.width, height: s.height, data: data, scale: s.scale)
  }

  /// The ink in `frame` (points) of `s`; see the header.
  static func ink(_ s: Shot, _ frame: CGRect) throws -> Ink {
    try inkIn(s, s.px(frame), page: Self.page(s, frame))
  }

  /// The ink in the pixel box `box` (left, top, right, bottom) of `s`
  /// against `page`; throws outside the screenshot, as `at` does.
  static func inkIn(_ s: Shot, _ box: (Int, Int, Int, Int), page: UInt32) throws -> Ink {
    let (l, t, r, b) = box
    // Each row with ink: its index, and its leftmost and rightmost ink pixel.
    var rows: [(Int, Int, Int)] = []
    for y in t..<b {
      var from = -1, to = -1
      for x in l..<r where channelDiff(try s.at(x, y), page) > 40 {
        if from < 0 { from = x }
        to = x
      }
      if from >= 0 { rows.append((y, from, to)) }
    }
    return runsOf(rows)
  }

  /// The rows with ink, each (y, leftmost, rightmost), top to bottom,
  /// joined into runs across gaps of at most 3 rows.
  static func runsOf(_ rows: [(Int, Int, Int)]) -> Ink {
    var runs: [Int] = [], tops: [Int] = [], widths: [Int] = []
    var start = -1, last = -1, left = Int.max, right = Int.min
    func close() {
      runs.append(last - start + 1)
      tops.append(start)
      widths.append(right - left + 1)
    }
    for (y, from, to) in rows {
      if last >= 0 && y - last > 4 {
        close()
        start = y
        left = Int.max
        right = Int.min
      }
      if start < 0 { start = y }
      last = y
      left = min(left, from)
      right = max(right, to)
    }
    if last >= 0 { close() }
    return Ink(runs: runs, tops: tops, widths: widths)
  }

  func testTheSamplerRefusesWhatLiesOutsideTheScreenshot() throws {
    let s = Shot(width: 4, height: 3, data: [UInt8](repeating: 255, count: 48), scale: 1)
    XCTAssertEqual(try s.at(3, 2), 0xFFFFFF)
    for (x, y) in [(4, 0), (-1, 0), (0, 3), (0, -1), (4, 2)] {
      XCTAssertThrowsError(try s.at(x, y), "(\(x), \(y))")
    }
    // Positive controls: the whole screenshot, a box inside it, one pixel.
    for r in [CGRect(x: 0, y: 0, width: 4, height: 3), CGRect(x: 1, y: 1, width: 2, height: 1),
              CGRect(x: 3, y: 2, width: 1, height: 1)] {
      XCTAssertEqual(try Self.ink(s, r).runs, [], "\(r)")
    }
    for r in [
      // Clipped by each edge: right, left, bottom, top.
      CGRect(x: 0, y: 0, width: 5, height: 3), CGRect(x: -1, y: 0, width: 3, height: 2),
      CGRect(x: 0, y: 0, width: 4, height: 4), CGRect(x: 0, y: -0.5, width: 2, height: 2),
      // Wholly beyond each edge.
      CGRect(x: 5, y: 0, width: 2, height: 2), CGRect(x: -3, y: 0, width: 2, height: 2),
      CGRect(x: 0, y: 4, width: 2, height: 2), CGRect(x: 0, y: -3, width: 2, height: 2),
      // Empty: no width, no height, a negative size.
      CGRect(x: 1, y: 1, width: 0, height: 1), CGRect(x: 1, y: 1, width: 1, height: 0),
      CGRect(x: 2, y: 2, width: -1, height: -1),
      // Not finite.
      CGRect(x: CGFloat.nan, y: 0, width: 2, height: 2), CGRect.null, CGRect.infinite,
    ] {
      XCTAssertThrowsError(try Self.ink(s, r), "\(r)")
    }
    // Two lines of ink, rows 1 to 3 and 9 to 12, in a white 6 by 14 box.
    var data = [UInt8](repeating: 255, count: 6 * 14 * 4)
    for y in [1, 2, 3, 9, 10, 11, 12] { for k in 0..<3 { data[(y * 6 + 2) * 4 + k] = 0 } }
    let twoShot = Shot(width: 6, height: 14, data: data, scale: 1)
    let box = CGRect(x: 0, y: 0, width: 6, height: 14)
    let two = try Self.ink(twoShot, box)
    XCTAssertEqual(two.runs, [3, 4])
    XCTAssertEqual(two.tops, [1, 9])
    XCTAssertEqual(two.widths, [1, 1])
    // Taking a line away, or the lower half of one, through the same
    // measure; and rows outside the box are refused.
    XCTAssertEqual(try Self.ink(Self.erased(twoShot, box, rows: 9..<13), box).runs, [3])
    XCTAssertEqual(try Self.ink(Self.erased(twoShot, box, rows: 11..<13), box).runs, [3, 2])
    XCTAssertThrowsError(try Self.erased(twoShot, box, rows: 12..<15))
    XCTAssertThrowsError(try Self.erased(twoShot, box, rows: 3..<3))
  }

  /// The ink of `element` now, once two readings 400 ms apart agree; the
  /// element is scrolled into the screen first if it is not wholly on it.
  private func inkOf(_ element: XCUIElement, file: StaticString = #filePath, line: UInt = #line) -> Ink? {
    settled(element, file: file, line: line)?.ink
  }

  /// The ink of `element` once settled (inkOf), with the screenshot and the
  /// frame it was read from.
  private func settled(_ element: XCUIElement, file: StaticString = #filePath,
                       line: UInt = #line) -> (ink: Ink, shot: Shot, frame: CGRect)? {
    var before: [Int]? = nil
    let deadline = Date().addingTimeInterval(10)
    while Date() < deadline {
      usleep(400_000)
      let s = shot()
      let frame = element.frame
      // An element's frame is cut to the scrolling view's (Flutter gives a
      // node the part of its rectangle inside its scrollable's): a text
      // that runs past the view's edge reports only the part inside it,
      // and its ink would be short. One that meets the view's top or bottom
      // edge, or is partly outside the screenshot, is dragged a quarter of
      // the screen and read again.
      let view = app.scrollViews.firstMatch
      let port = view.exists ? view.frame : app.windows.firstMatch.frame
      let below = frame.maxY * s.scale > CGFloat(s.height) || frame.maxY >= port.maxY - 1
      let above = frame.minY < 0 || (frame.minY <= port.minY + 1 && port.minY > 0)
      if frame.isEmpty || below || above {
        print("V05 ios \(element.identifier): frame \(frame) against the view's \(port); dragged")
        let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: below || frame.isEmpty ? 0.6 : 0.35))
        let to = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: below || frame.isEmpty ? 0.35 : 0.6))
        from.press(forDuration: 0.05, thenDragTo: to)
        before = nil
        continue
      }
      do {
        let now = try Self.ink(s, frame)
        if now.runs == before && !now.runs.isEmpty { return (now, s, frame) }
        before = now.runs
      } catch {
        XCTFail("\(error)", file: file, line: line)
        return nil
      }
    }
    XCTFail("the ink of \(element) did not settle", file: file, line: line)
    return nil
  }

  // MARK: The witness

  /// The description line, outside the example.
  private func description(_ slug: String) -> XCUIElement { element(labelled: Self.screens[slug]![1]) }

  /// The description's tallest run of ink in ems of its 16 point font.
  private lazy var screenScale = Double(shot().scale)

  private func ems(_ ink: Int) -> Double { Double(ink) / (16 * screenScale) }

  /// Whether the description's ink `now` says `size`, against `base`, its
  /// ink at Large: at Large, 0.9 to 1.0 ems (0.9375 measured; Extra Large
  /// gives 1.05, Medium 0.88) and within 5% of `base`; at another size,
  /// within 5% of UIKit's body scale for it times `base`, and 0.9 to 1.0
  /// ems times that scale. The scales of neighbouring sizes are 12% or
  /// more apart from Large up (Accessibility Medium 1.65, Large 1.94, XL
  /// 2.35, XXL 2.76, XXXL 3.12).
  private func witnessSays(_ now: Int, base: Int, _ size: Size) -> Bool {
    if size == .large {
      return (0.9...1.0).contains(ems(now)) && abs(now - base) <= base / 20
    }
    let want = size.bodyScale
    return abs(Double(now) / Double(base) - want) <= 0.05 * want && (0.9 * want...1.0 * want).contains(ems(now))
  }

  /// The description's ink of `slug` now.
  private func descriptionInk(_ slug: String, file: StaticString = #filePath, line: UInt = #line) -> Int {
    inkOf(description(slug), file: file, line: line)?.tallest ?? 0
  }

  /// The witness that `size` reached the screen; see the header.
  private func witness(_ slug: String, base: Int, _ size: Size, file: StaticString = #filePath, line: UInt = #line) {
    let now = descriptionInk(slug, file: file, line: line)
    print("V05 ios witness \(slug): description ink \(now) at \(size), \(base) at Large, \(ems(now)) ems")
    XCTAssertTrue(witnessSays(now, base: base, size),
                  "\(slug): the description's ink \(now) does not say \(size) (\(base) at Large)", file: file, line: line)
  }

  /// Opens `slug` at Large and returns the description's ink there,
  /// witnessed as Large by its ems.
  private func baseAtLarge(_ slug: String, file: StaticString = #filePath, line: UInt = #line) -> Int {
    open(slug, at: .large, file: file, line: line)
    let base = descriptionInk(slug, file: file, line: line)
    witness(slug, base: base, .large, file: file, line: line)
    return base
  }

  func testTheWitnessFailsForASizeThatWasNotSet() {
    for size in [Size.extraLarge, .accessibilityLarge, .accessibilityExtraLarge, .accessibilityExtraExtraLarge, .largest] {
      print("V05 ios body scale at \(size): \(size.bodyScale) (the body font), \(size.metricsScale) (UIFontMetrics)")
    }
    let base = baseAtLarge("good-material")
    XCTAssertFalse(witnessSays(base, base: base, .accessibilityLarge), "at Large it does not say Accessibility Large")
    open("good-material", at: .accessibilityLarge)
    let big = descriptionInk("good-material")
    XCTAssertTrue(witnessSays(big, base: base, .accessibilityLarge))
    XCTAssertFalse(witnessSays(big, base: base, .large), "at Accessibility Large it does not say Large")
    XCTAssertFalse(witnessSays(big, base: big, .large), "nor with its own ink as the base: the ems alone fail")
    XCTAssertFalse(witnessSays(big, base: base, .largest), "at Accessibility Large it does not say the largest")
    // The sizes next to those claimed.
    for (next, claimed) in [(Size.extraLarge, Size.large), (.accessibilityExtraLarge, .accessibilityLarge),
                            (.accessibilityExtraExtraLarge, .largest)] {
      open("good-material", at: next)
      let ink = descriptionInk("good-material")
      print("V05 ios witness control: description ink \(ink) at \(next), \(base) at Large, \(ems(ink)) ems")
      XCTAssertGreaterThan(ink, base, "\(next) drew the description larger than Large")
      XCTAssertFalse(witnessSays(ink, base: base, claimed), "at \(next) the witness does not say \(claimed)")
    }
  }

  // MARK: The tree

  /// Each example's parts, in order, with their labels, at Large and at
  /// Accessibility Large: each an element with its identifier and label.
  func testEachExampleHasItsElementsAtBothSizes() {
    for (slug, parts) in Self.parts.sorted(by: { $0.key < $1.key }) {
      let base = baseAtLarge(slug)
      for size in [Size.large, .accessibilityLarge] {
        if size != .large {
          open(slug, at: size)
          witness(slug, base: base, size)
        }
        for (part, label) in parts {
          let e = id(slug, part)
          var tries = 0
          while !e.exists && tries < 4 { app.swipeUp(); tries += 1 }
          XCTAssertTrue(e.exists, "\(slug) \(part) at \(size)")
          XCTAssertEqual(e.label, label, "\(slug) \(part) at \(size)")
        }
      }
    }
  }

  // MARK: Pixels: what each text is drawn at, against the neighbouring sizes

  /// A part's ink, with the screenshot and the frame it was read from.
  struct Capture {
    let ink: Ink
    let shot: Shot
    let frame: CGRect
  }

  /// Opens `slug` at Large and reads each of `parts`, then opens it afresh
  /// at each size of `sizes` in turn (each witnessed) and reads them again:
  /// captures by size, Large among them, each by part.
  private func atSizes(_ slug: String, _ parts: [String], _ sizes: [Size],
                       file: StaticString = #filePath, line: UInt = #line) -> [Size: [String: Capture]] {
    let base = baseAtLarge(slug, file: file, line: line)
    var out: [Size: [String: Capture]] = [:]
    func read(_ size: Size) {
      var caps: [String: Capture] = [:]
      for p in parts {
        guard let c = settled(id(slug, p), file: file, line: line) else { continue }
        caps[p] = Capture(ink: c.ink, shot: c.shot, frame: c.frame)
      }
      XCTAssertEqual(caps.count, parts.count, "\(slug) at \(size): every part measured", file: file, line: line)
      out[size] = caps
    }
    read(.large)
    for size in sizes {
      open(slug, at: size, file: file, line: line)
      witness(slug, base: base, size, file: file, line: line)
      read(size)
    }
    for p in parts {
      let seen = ([Size.large] + sizes).map { "\(out[$0]?[p]?.ink.description ?? "none") at \($0)" }
      print("V05 ios \(slug) \(p): \(seen.joined(separator: "; "))")
    }
    return out
  }

  /// The columns of `s` with ink in `rows` of the pixel box `box` against
  /// `page`, left to right.
  static func inkColumns(_ s: Shot, _ box: (Int, Int, Int, Int), rows: Range<Int>, page: UInt32) throws -> [Int] {
    var cols: [Int] = []
    for x in box.0..<box.2 {
      for y in rows where channelDiff(try s.at(x, y), page) > 40 {
        cols.append(x)
        break
      }
    }
    return cols
  }

  /// The index in `cols` (inkColumns) of the first column after their
  /// widest gap; throws if there is no gap.
  static func widestGap(_ cols: [Int]) throws -> Int {
    var at = -1, widest = 0
    for i in cols.indices.dropFirst() where cols[i] - cols[i - 1] - 1 > widest {
      widest = cols[i] - cols[i - 1] - 1
      at = i
    }
    guard at > 0 else { throw OutsideTheShot(description: "no gap in \(cols.count) columns of ink") }
    return at
  }

  /// Good-rich's two spans, "Arrives " at 14 and "Tuesday" at 22, in a
  /// capture of the arrival line: each one's ink width and height. One line
  /// is split at its widest gap (the space between them; no gap between
  /// letters is as wide), each side's height its rows of ink; two lines are
  /// a span each.
  static func spans(_ c: Capture) throws -> [(width: Int, height: Int)] {
    let ink = c.ink
    if ink.runs.count == 2 { return [(width: ink.widths[0], height: ink.runs[0]), (width: ink.widths[1], height: ink.runs[1])] }
    guard ink.runs.count == 1 else {
      throw OutsideTheShot(description: "the arrival line in \(ink.runs.count) lines: \(ink)")
    }
    let box = try c.shot.px(c.frame)
    let page = try Self.page(c.shot, c.frame)
    let rows = ink.tops[0]..<(ink.tops[0] + ink.runs[0])
    let cols = try inkColumns(c.shot, box, rows: rows, page: page)
    let at = try widestGap(cols)
    return try [cols[0]...cols[at - 1], cols[at]...cols.last!].map { side in
      var first = -1, last = -1
      for y in rows {
        for x in side where channelDiff(try c.shot.at(x, y), page) > 40 {
          if first < 0 { first = y }
          last = y
          break
        }
      }
      return (width: side.count, height: last - first + 1)
    }
  }

  /// A filled button's label, from a capture of the button's element
  /// (whose commonest colour is the button's fill): in each row, the
  /// pixels more than 40 from the fill between the row's first and last
  /// pixel of fill, so that the page round the button's round ends, and the
  /// edge between them, are not read; the rows joined into runs as `ink`
  /// joins them. (The button's side padding shrinks as the text grows,
  /// Material's scaledPadding, so the label reaches into the round ends at
  /// large sizes.)
  static func labelInk(_ c: Capture) throws -> Ink {
    let s = c.shot
    let (l, t, r, b) = try s.px(c.frame)
    let fill = try Self.page(s, c.frame)
    func isFill(_ x: Int, _ y: Int) throws -> Bool { channelDiff(try s.at(x, y), fill) <= 40 }
    var rows: [(Int, Int, Int)] = []
    for y in t..<b {
      var first = -1, last = -1
      for x in l..<r where try isFill(x, y) {
        if first < 0 { first = x }
        last = x
      }
      guard first >= 0, first + 1 < last else { continue }
      var from = -1, to = -1
      for x in (first + 1)..<last where try !isFill(x, y) {
        if from < 0 { from = x }
        to = x
      }
      if from >= 0 { rows.append((y, from, to)) }
    }
    guard !rows.isEmpty else { throw OutsideTheShot(description: "no label inside a fill in \(c.frame)") }
    return runsOf(rows)
  }

  /// A tile's runs split between its title and its subtitle, where each
  /// was one line in `base`: where the title's ink widths added up over its
  /// width at one line, against the same of the subtitle, are nearest 1 (one
  /// scale for both). A wrong split moves a whole line from one to the
  /// other, a third or more of either's width.
  static func tileSplit(_ base: Ink, _ now: Ink) throws -> Int {
    guard base.runs.count == 2 else { throw OutsideTheShot(description: "the tile at Large in \(base.runs.count) lines") }
    var best: (off: Double, k: Int)? = nil
    for k in 1..<max(1, now.runs.count) {
      let title = Double(now.widths[..<k].reduce(0, +)) / Double(base.widths[0])
      let subtitle = Double(now.widths[k...].reduce(0, +)) / Double(base.widths[1])
      let off = abs(log(title / subtitle))
      if best == nil || off < best!.off { best = (off, k) }
    }
    guard let k = best?.k else { throw OutsideTheShot(description: "the tile in \(now.runs.count) lines") }
    return k
  }

  /// How a part's scale is read: its tallest line's ink height over the
  /// same at Large (at the accessibility sizes, where lines wrap by the
  /// screen's width and heights are a hundred pixels or so at 3 pixels a
  /// point), or its ink widths added up over the same at Large (below them,
  /// where no line here wraps and a height is a pixel or two from the
  /// neighbouring size's).
  enum Measure { case height, width }

  /// The scale each of `slug`'s parts is drawn at in `now` against `base`
  /// (captures by part, at Large and at the size judged), by `measure`.
  static func scalesOf(_ slug: String, _ base: [String: Capture], _ now: [String: Capture],
                       _ measure: Measure) throws -> [String: Double] {
    func of(_ i: Ink) -> Int { measure == .height ? i.tallest : i.widths.reduce(0, +) }
    func ratio(_ a: Ink, _ b: Ink) -> Double { Double(of(b)) / Double(of(a)) }
    switch slug {
    case "good-cupertino", "bad-tile":
      let b = base["tile"]!.ink, n = now["tile"]!.ink
      let k = try tileSplit(b, n)
      let title = Ink(runs: Array(n.runs[..<k]), widths: Array(n.widths[..<k]))
      let subtitle = Ink(runs: Array(n.runs[k...]), widths: Array(n.widths[k...]))
      return ["title": ratio(Ink(runs: [b.runs[0]], widths: [b.widths[0]]), title),
              "subtitle": ratio(Ink(runs: [b.runs[1]], widths: [b.widths[1]]), subtitle)]
    case "good-rich":
      let b = try spans(base["arrival"]!), n = try spans(now["arrival"]!)
      func m(_ i: Int) -> Double {
        measure == .height ? Double(n[i].height) / Double(b[i].height) : Double(n[i].width) / Double(b[i].width)
      }
      return ["Arrives": m(0), "Tuesday": m(1)]
    case "bad-fitted":
      return ["arrival": ratio(base["arrival"]!.ink, now["arrival"]!.ink)]
    default:
      var out: [String: Double] = [:]
      for p in ["title", "detail", "count"] where now[p] != nil { out[p] = ratio(base[p]!.ink, now[p]!.ink) }
      if let n = now["button"], let b = base["button"] { out["button"] = ratio(try labelInk(b), try labelInk(n)) }
      return out
    }
  }

  /// Each part's band of scales, by the size judged and the part: from the
  /// captures of the probe (docs/evidence/probes/v05/neighbours_ios.txt),
  /// each edge halfway between the scale measured at the size judged and
  /// the one measured at its neighbour. Accessibility Large: Accessibility
  /// Medium below, Accessibility XL above, by height. The largest:
  /// Accessibility XXL below, by height; there is no size above, so the top
  /// edge is as far above as the bottom is below. bad-clamped's clamp at
  /// 1.3, at Accessibility Large: XXL (1.24: bad-clamped's own note, below
  /// its clamp) and XXXL (1.35: good-material's, the same texts unclamped),
  /// by width. bad-fitted: only a top edge, halfway to good-rich's arrival
  /// line at XL, the first size up, by width. The spec, section 6, lists
  /// each band and its margin.
  static let bands: [Size: [String: ClosedRange<Double>]] = [
    .accessibilityLarge: [
      "good-material title": 1.797...2.149, "good-material detail": 1.808...2.167,
      "good-material count": 1.781...2.141, "good-material button": 1.769...2.128,
      "good-cupertino title": 1.782...2.128, "good-cupertino subtitle": 1.765...2.118,
      "good-rich Arrives": 1.797...2.141, "good-rich Tuesday": 1.782...2.137,
      "bad-clamped title": 1.264...1.321, "bad-clamped detail": 1.257...1.314,
      "bad-clamped count": 1.256...1.315, "bad-clamped button": 1.265...1.322,
      "bad-fitted arrival": 0...1.061,
    ],
    .largest: [
      "good-material title": 2.946...3.270, "good-material detail": 2.962...3.295,
      "good-material count": 2.922...3.266, "good-material button": 2.910...3.244,
      "good-cupertino title": 2.923...3.282, "good-cupertino subtitle": 2.897...3.279,
      "good-rich Arrives": 2.922...3.266, "good-rich Tuesday": 2.927...3.266,
    ],
  ]

  /// Logs every scale of `slug`'s parts in `caps` (by size, Large the
  /// base), then asserts each part in its band at `target`, and, the
  /// negative controls, each part of each capture at `neighbours` outside
  /// it, judged as `target` (`from` gives another example's captures for a
  /// size, read through `slug`'s own measure).
  private func assertScales(_ slug: String, _ caps: [Size: [String: Capture]], _ target: Size, _ neighbours: [Size],
                            _ measure: Measure, from: [Size: [Size: [String: Capture]]] = [:]) throws {
    let scales = try Self.scalesAt(slug, caps, target, neighbours, measure, from: from)
    for part in (scales[target] ?? [:]).keys.sorted() {
      let seen = ([target] + neighbours).map { (size: Size) -> String in
        let v = scales[size]?[part].map { (x: Double) in "\(x)" } ?? "none"
        return "\(v) at \(size)\(from[size] != nil ? " (another example)" : "")"
      }
      print("V05 ios scale \(slug) \(part) by \(measure): \(seen.joined(separator: ", ")); UIKit's \(target.bodyScale); band at \(target) \(Self.bands[target]?["\(slug) \(part)"].map { "\($0)" } ?? "none")")
    }
    for problem in Self.scaleProblems(slug, target, neighbours, scales, bands: Self.bands[target] ?? [:]) {
      XCTFail(problem)
    }
  }

  /// Each part's scale of `slug` at `target` and at each of `neighbours`
  /// (`from` gives another example's captures for a size), each against
  /// its capture at Large. Throws if a capture is missing or a part's
  /// measure fails (a label that cannot be read, a line that cannot be
  /// split): a measure that failed fails the test.
  static func scalesAt(_ slug: String, _ caps: [Size: [String: Capture]], _ target: Size, _ neighbours: [Size],
                       _ measure: Measure, from: [Size: [Size: [String: Capture]]] = [:]) throws -> [Size: [String: Double]] {
    var scales: [Size: [String: Double]] = [:]
    for size in [target] + neighbours {
      let c = from[size] ?? caps
      guard let b = c[.large], let n = c[size] else { throw OutsideTheShot(description: "\(slug): no capture at \(size)") }
      scales[size] = try scalesOf(slug, b, n, measure)
    }
    return scales
  }

  /// Whether `v` is a measurement: a finite number above 0. A scale that
  /// is NaN, infinite, 0 or less is a measure that failed, and lies outside
  /// every band, so a control judged on it would pass.
  static func isMeasured(_ v: Double?) -> Bool {
    guard let v else { return false }
    return v.isFinite && v > 0
  }

  /// What is wrong with `scales` for `slug` at `target` against `bands`:
  /// each part at `target` must be measured and in its band, and, the
  /// negative controls, each part at each of `neighbours` measured and
  /// outside it. A part missing at a neighbour, or one whose measure
  /// failed, is a problem, never a control passed. Empty if all hold.
  static func scaleProblems(_ slug: String, _ target: Size, _ neighbours: [Size], _ scales: [Size: [String: Double]],
                            bands: [String: ClosedRange<Double>]) -> [String] {
    guard let mine = scales[target], !mine.isEmpty else { return ["\(slug): no part measured at \(target)"] }
    var problems: [String] = []
    for (part, m) in mine.sorted(by: { $0.key < $1.key }) {
      guard let band = bands["\(slug) \(part)"] else { problems.append("no band for \(slug) \(part) at \(target)"); continue }
      if !isMeasured(m) { problems.append("\(slug) \(part) at \(target): not measured (\(m))"); continue }
      if !band.contains(m) { problems.append("\(slug) \(part) at \(target): \(m) not in \(band)") }
      for size in neighbours {
        let n = scales[size]?[part]
        guard let n, isMeasured(n) else {
          problems.append("\(slug) \(part) at \(size), judged as \(target): not measured (\(n.map { "\($0)" } ?? "none"))")
          continue
        }
        if band.contains(n) { problems.append("\(slug) \(part) at \(size), judged as \(target): \(n) must be outside \(band)") }
      }
    }
    return problems
  }

  static let noteParts = ["title", "detail", "button", "count"]

  /// The sizes on either side of each size judged.
  static let neighbours: [Size: [Size]] = [
    .accessibilityLarge: [.accessibilityMedium, .accessibilityExtraLarge],
    .largest: [.accessibilityExtraExtraLarge],
  ]

  func testGoodExamplesGrowAsUIKitScalesBodyText() throws {
    try goodExamplesGrowAndAreWhole(at: .accessibilityLarge)
  }

  func testGoodExamplesAtTheLargestSizeAreWhole() throws {
    try goodExamplesGrowAndAreWhole(at: .largest)
  }

  /// At `size`, each good example's every part is drawn at its scale
  /// (in its band; at the sizes next to it, outside it) and each text is
  /// whole (whole), with every line painted out in turn, or its lower half,
  /// as negative controls; the detail and the tile's subtitle wrap, and
  /// the tile is six lines of ink or fewer.
  private func goodExamplesGrowAndAreWhole(at size: Size) throws {
    let want = size.bodyScale
    let next = Self.neighbours[size]!
    for (slug, parts) in [("good-material", Self.noteParts), ("good-cupertino", ["tile"]), ("good-rich", ["arrival"])] {
      let caps = atSizes(slug, parts, next + [size])
      try assertScales(slug, caps, size, next, .height)
      for part in parts where part != "button" && part != "count" {
        guard let large = caps[.large]?[part]?.ink, let c = caps[size]?[part] else { XCTFail("\(slug) \(part): no capture"); continue }
        let now = c.ink
        let what = "\(slug) \(part) at \(size)"
        let wholeParts: [Part]
        switch part {
        case "tile":
          XCTAssertEqual(large.runs.count, 2, "one line each at Large: \(large)")
          guard large.runs.count == 2 else { continue }
          XCTAssertGreaterThanOrEqual(now.runs.count, 3, "the subtitle wraps: \(now)")
          // The title's and subtitle's line limits are 10 and 20: six
          // lines of ink in all leaves each at most five, half the title's
          // limit or less (the spec, section 5, Decisions).
          XCTAssertLessThanOrEqual(now.runs.count, 6, "\(now)")
          wholeParts = [Part(name: "title", h0: large.runs[0], w0: large.widths[0], scale: want),
                        Part(name: "subtitle", h0: large.runs[1], w0: large.widths[1], scale: want)]
        case "arrival":
          // A line of the smaller span alone is about half the line's
          // height: any line may be that low, but the last, which holds
          // the larger.
          XCTAssertEqual(large.runs.count, 1, "one line at Large: \(large)")
          guard large.runs.count == 1 else { continue }
          wholeParts = [Part(name: part, h0: large.runs[0], w0: large.widths[0], scale: want, minLine: 0.4, lastMin: 0.65)]
        default:
          if part == "detail" { XCTAssertGreaterThanOrEqual(now.runs.count, 2, "the detail wraps: \(now)") }
          XCTAssertEqual(large.runs.count, 1, "one line at Large: \(large)")
          guard large.runs.count == 1 else { continue }
          wholeParts = [Part(name: part, h0: large.runs[0], w0: large.widths[0], scale: want)]
        }
        try assertWholeAndControls(what, now, c.shot, c.frame, wholeParts)
      }
    }
  }

  /// [atSizes] at Large and Accessibility Large: (ink at Large, ink at
  /// Accessibility Large) by part.
  private func grown(_ slug: String, _ parts: [String], file: StaticString = #filePath,
                     line: UInt = #line) -> [String: (Ink, Ink)] {
    let caps = atSizes(slug, parts, [.accessibilityLarge], file: file, line: line)
    var out: [String: (Ink, Ink)] = [:]
    for p in parts {
      if let a = caps[.large]?[p]?.ink, let b = caps[.accessibilityLarge]?[p]?.ink { out[p] = (a, b) }
    }
    return out
  }

  /// A text, or a tile's title or subtitle, to be found whole: its tallest
  /// run `h0` and its ink width `w0` where it is one line, the scale it is
  /// drawn at now, and how low a line of it may be, a part of `h0` times
  /// the scale: `minLine`, and `lastMin` for its last line.
  struct Part {
    let name: String
    let h0: Int
    let w0: Int
    let scale: Double
    var minLine = 0.65
    var lastMin = 0.65
  }

  /// Whether `now` holds each of `parts` whole, in order: the runs split
  /// among the parts, one run or more each, so that each part's widths add
  /// up to 0.88 to 1.1 times its w0 times its scale (a space lost where a
  /// line wraps, and letter spacing the text scale does not scale, each
  /// move it a few percent), and each of its runs is at least minLine (its
  /// last lastMin) and at most 1.15 times its h0 times its scale. A line
  /// lost takes its width with it (a word or more, an eighth of the text or
  /// more here); a line cut takes its height (the lowest whole line here,
  /// one without a descender, is about 0.8 of h0; good-rich's line of its
  /// smaller span alone about 0.5). nil if some split holds, else what the
  /// last split tried lacked. The web's whole() and Android's are the same.
  static func whole(_ now: Ink, _ parts: [Part]) -> String? {
    let n = now.runs.count
    var splits: [[Range<Int>]] = []
    func split(_ from: Int, _ i: Int, _ acc: [Range<Int>]) {
      if i == parts.count - 1 {
        if from < n { splits.append(acc + [from..<n]) }
        return
      }
      if from + 1 < n { for to in (from + 1)..<n { split(to, i + 1, acc + [from..<to]) } }
    }
    split(0, 0, [])
    if splits.isEmpty { return "\(n) runs for \(parts.count) parts: \(now)" }
    var why = ""
    for groups in splits {
      var wrong: [String] = []
      for (i, g) in groups.enumerated() {
        let p = parts[i]
        let width = g.map { now.widths[$0] }.reduce(0, +)
        if Double(width) < 0.88 * p.scale * Double(p.w0) || Double(width) > 1.1 * p.scale * Double(p.w0) {
          wrong.append("\(p.name): ink \(width) wide against \(p.w0) at one line times \(p.scale)")
          continue
        }
        for k in g {
          let least = (k == g.upperBound - 1 ? p.lastMin : p.minLine) * p.scale * Double(p.h0)
          if Double(now.runs[k]) < least || Double(now.runs[k]) > 1.15 * p.scale * Double(p.h0) {
            wrong.append("\(p.name): a line \(now.runs[k]) high against \(p.h0) at one line times \(p.scale) (at least \(least))")
            break
          }
        }
      }
      if wrong.isEmpty { return nil }
      why = wrong.joined(separator: "; ") + " (\(now))"
    }
    return why
  }

  /// Asserts `now` whole for `parts`, and, as its negative controls, not
  /// whole with each of its lines in turn painted out, or its lower half
  /// painted out, in the same screenshot, through the same measure.
  private func assertWholeAndControls(_ what: String, _ now: Ink, _ shot: Shot, _ frame: CGRect, _ parts: [Part]) throws {
    let why = Self.whole(now, parts)
    XCTAssertNil(why, "\(what): whole")
    print("V05 ios whole \(what): \(now): \(why ?? "whole")")
    for i in now.runs.indices {
      let top = now.tops[i], h = now.runs[i]
      for (how, from) in [("taken away", top), ("cut to its upper half", top + (h + 1) / 2)] {
        let cut = try Self.ink(Self.erased(shot, frame, rows: from..<(top + h)), frame)
        let why = Self.whole(cut, parts)
        print("V05 ios whole \(what), line \(i + 1) \(how): \(why ?? "passed")")
        XCTAssertNotNil(why, "\(what), line \(i + 1) \(how), must not be whole: \(cut)")
      }
    }
  }

  /// The check on made-up inks: the tile's runs at Large [39, 34] and at
  /// the largest [119, 121, 85, 105, 84], with widths that add up.
  func testTheWholeCheckRefusesALostOrCutLine() {
    let parts = [Part(name: "title", h0: 39, w0: 300, scale: 3), Part(name: "subtitle", h0: 34, w0: 500, scale: 3)]
    let whole = Ink(runs: [117, 117, 85, 102, 84], tops: [0, 130, 260, 370, 490], widths: [400, 500, 600, 600, 300])
    XCTAssertNil(Self.whole(whole, parts))
    let cases: [(String, Ink)] = [
      ("no subtitle", Ink(runs: [117, 117], tops: [0, 130], widths: [400, 500])),
      ("the title's last line lost", Ink(runs: [117, 85, 102, 84], tops: [0, 260, 370, 490], widths: [400, 600, 600, 300])),
      ("the subtitle's last line lost", Ink(runs: [117, 117, 85, 102], tops: [0, 130, 260, 370], widths: [400, 500, 600, 600])),
      ("the subtitle's first line lost", Ink(runs: [117, 117, 102, 84], tops: [0, 130, 370, 490], widths: [400, 500, 600, 300])),
      ("the subtitle's last line half", Ink(runs: [117, 117, 85, 102, 42], tops: [0, 130, 260, 370, 490], widths: [400, 500, 600, 600, 300])),
      ("the title's last line half", Ink(runs: [117, 58, 85, 102, 84], tops: [0, 130, 260, 370, 490], widths: [400, 500, 600, 600, 300])),
    ]
    for (what, ink) in cases { XCTAssertNotNil(Self.whole(ink, parts), what) }
    // good-material's capture at the largest size in the first review's run:
    // two lines of three, the third outside the frame read.
    let detail = [Part(name: "detail", h0: 39, w0: 762, scale: 53.0 / 17)]
    XCTAssertNotNil(Self.whole(Ink(runs: [99, 122], tops: [0, 150], widths: [763, 773]), detail))
  }

  /// The part measures on made-up screenshots, as Android's and the web's:
  /// a line of two words split at its widest gap, each side's width and
  /// height; a button's label read inside its fill, where reading the whole
  /// box against the fill reads the page round the button too (the
  /// control); a tile's runs split where its title's and subtitle's scales
  /// agree.
  func testThePartMeasuresSplitALineReadALabelAndSplitATile() throws {
    let w = 30, h = 10
    func shotOf(_ f: (Int, Int) -> UInt32) -> Shot {
      var data = [UInt8](repeating: 255, count: w * h * 4)
      for y in 0..<h {
        for x in 0..<w {
          let v = f(x, y), o = (y * w + x) * 4
          data[o] = UInt8((v >> 16) & 255); data[o + 1] = UInt8((v >> 8) & 255); data[o + 2] = UInt8(v & 255)
        }
      }
      return Shot(width: w, height: h, data: data, scale: 1)
    }
    let frame = CGRect(x: 0, y: 0, width: w, height: h)
    // Two words with a one-column seam inside each: x 2 to 7, rows 2 to 7,
    // and x 12 to 19, rows 1 to 8.
    let line = shotOf { x, y in
      ((2...7).contains(x) && x != 4 && (2...7).contains(y)) || ((12...19).contains(x) && x != 15 && (1...8).contains(y)) ? 0 : 0xFFFFFF
    }
    let c = Capture(ink: try Self.ink(line, frame), shot: line, frame: frame)
    XCTAssertEqual(try Self.spans(c).map { [$0.width, $0.height] }, [[6, 6], [8, 8]])
    let two = Capture(ink: Ink(runs: [5, 6], tops: [0, 9], widths: [40, 50]), shot: line, frame: frame)
    XCTAssertEqual(try Self.spans(two).map { [$0.width, $0.height] }, [[40, 5], [50, 6]])
    XCTAssertThrowsError(try Self.spans(Capture(ink: Ink(runs: [1, 2, 3], tops: [0, 3, 6], widths: [1, 2, 3]), shot: line, frame: frame)))
    XCTAssertThrowsError(try Self.widestGap([3, 4, 5]))
    // A button: its fill rows 1 to 8, round at rows 1, 2, 7 and 8, and a
    // white label at x 3 to 26, rows 3 to 6, reaching into the round ends.
    let span: [Int: ClosedRange<Int>] = [1: 4...25, 8: 4...25, 2: 2...27, 7: 2...27, 3: 1...28, 4: 1...28, 5: 1...28, 6: 1...28]
    let button = shotOf { x, y in
      if (3...6).contains(y) && (3...26).contains(x) { return 0xFFFFFF }
      return span[y]?.contains(x) == true ? 0x515B92 : 0xFDF8FF
    }
    let b = Capture(ink: try Self.ink(button, frame), shot: button, frame: frame)
    XCTAssertEqual(try Self.page(button, frame), 0x515B92)
    let label = try Self.labelInk(b)
    XCTAssertEqual([label.runs, label.widths], [[4], [24]])
    XCTAssertEqual([b.ink.runs, b.ink.widths], [[10], [30]])
    // A tile: one line of title, two of subtitle, each at 2; the other
    // split would give 4.5 and 0.75.
    XCTAssertEqual(try Self.tileSplit(Ink(runs: [10, 10], widths: [100, 200]), Ink(runs: [20, 20, 20], widths: [200, 250, 150])), 1)
  }

  /// No control passes because a measure failed. A valid capture at the
  /// size claimed, with a neighbour's capture whose part cannot be measured
  /// (a button whose label cannot be read), fails the scale check, through
  /// the same path as the device tests (scalesAt, then scaleProblems); the
  /// same neighbour with a readable label passes it (the positive control).
  /// And each value a failed measure could leave (NaN, 0, less than 0,
  /// infinite, none) is a problem, at the neighbour and at the size claimed.
  func testANeighbourWhosePartCannotBeMeasuredFailsTheScaleCheck() throws {
    let w = 30, h = 10
    let frame = CGRect(x: 0, y: 0, width: w, height: h)
    // good-material's button as in the test above, its fill rows 1 to 8,
    // its white label at `label`, rows 3 to 6, or none.
    let span: [Int: ClosedRange<Int>] = [1: 4...25, 8: 4...25, 2: 2...27, 7: 2...27, 3: 1...28, 4: 1...28, 5: 1...28, 6: 1...28]
    func button(_ label: ClosedRange<Int>?) throws -> Capture {
      var data = [UInt8](repeating: 255, count: w * h * 4)
      for y in 0..<h {
        for x in 0..<w {
          let v: UInt32 = label.map { (3...6).contains(y) && $0.contains(x) } == true
            ? 0xFFFFFF : span[y]?.contains(x) == true ? 0x515B92 : 0xFDF8FF
          let o = (y * w + x) * 4
          data[o] = UInt8((v >> 16) & 255); data[o + 1] = UInt8((v >> 8) & 255); data[o + 2] = UInt8(v & 255)
        }
      }
      let s = Shot(width: w, height: h, data: data, scale: 1)
      return Capture(ink: try Self.ink(s, frame), shot: s, frame: frame)
    }
    let whole = try button(3...26), narrow = try button(9...20), blank = try button(nil)
    XCTAssertThrowsError(try Self.labelInk(blank))
    let bands: [String: ClosedRange<Double>] = ["good-material button": 0.9...1.1]
    func caps(_ neighbour: Capture) -> [Size: [String: Capture]] {
      [.large: ["button": whole], .accessibilityLarge: ["button": whole], .accessibilityMedium: ["button": neighbour]]
    }
    for measure in [Measure.height, .width] {
      // The positive control: the label read at both, 24 and 12 wide, 4
      // high each (by height the narrow label is in the band, and fails).
      let read = try Self.scalesAt("good-material", caps(narrow), .accessibilityLarge, [.accessibilityMedium], measure)
      let problems = Self.scaleProblems("good-material", .accessibilityLarge, [.accessibilityMedium], read, bands: bands)
      XCTAssertEqual(problems.isEmpty, measure == .width, "\(measure): \(problems)")
      // The neighbour's label cannot be read: the check fails.
      XCTAssertThrowsError(try Self.scalesAt("good-material", caps(blank), .accessibilityLarge, [.accessibilityMedium], measure),
                           "\(measure): a neighbour whose label cannot be read")
    }
    // Every value a failed measure could leave, at the neighbour and at the
    // size claimed, is a problem; a measured one outside the band is not.
    for bad in [Double.nan, 0, -0.5, .infinity, -.infinity] {
      for scales: [Size: [String: Double]] in [
        [.accessibilityLarge: ["button": 1.0], .accessibilityMedium: ["button": bad]],
        [.accessibilityLarge: ["button": bad], .accessibilityMedium: ["button": 0.5]],
      ] {
        XCTAssertFalse(Self.scaleProblems("good-material", .accessibilityLarge, [.accessibilityMedium], scales, bands: bands).isEmpty,
                       "\(bad) in \(scales)")
      }
    }
    XCTAssertFalse(Self.scaleProblems("good-material", .accessibilityLarge, [.accessibilityMedium],
                                      [.accessibilityLarge: ["button": 1.0], .accessibilityMedium: [:]], bands: bands).isEmpty,
                   "missing at the neighbour")
    XCTAssertFalse(Self.scaleProblems("good-material", .accessibilityLarge, [.accessibilityMedium],
                                      [.accessibilityLarge: ["title": 1.0], .accessibilityMedium: ["title": 0.5]], bands: bands).isEmpty,
                   "no band")
    XCTAssertFalse(Self.scaleProblems("good-material", .accessibilityLarge, [.accessibilityMedium],
                                      [.accessibilityLarge: [:]], bands: bands).isEmpty,
                   "nothing measured at the size claimed")
    XCTAssertEqual(Self.scaleProblems("good-material", .accessibilityLarge, [.accessibilityMedium],
                                      [.accessibilityLarge: ["button": 1.0], .accessibilityMedium: ["button": 0.5]], bands: bands), [])
  }

  /// The clamp at 1.3: each part drawn at 1.3 at Accessibility Large. Its
  /// neighbours are UIKit's sizes on either side, XXL (1.24: bad-clamped's
  /// own note, below its clamp) and XXXL (1.35: good-material's, the same
  /// texts unclamped; bad-clamped's is clamped there).
  func testBadClampedStopsAt130Percent() throws {
    let caps = atSizes("bad-clamped", Self.noteParts, [.extraExtraLarge, .accessibilityLarge])
    let good = atSizes("good-material", Self.noteParts, [.extraExtraExtraLarge])
    try assertScales("bad-clamped", caps, .accessibilityLarge, [.extraExtraLarge, .extraExtraExtraLarge], .width,
                     from: [.extraExtraExtraLarge: good])
  }

  /// Not growing: its line at most the top of its band at Accessibility
  /// Large; the negative control is good-rich's arrival line at XL, the
  /// first size up, through the same measure.
  func testBadFittedDoesNotGrow() throws {
    let caps = atSizes("bad-fitted", ["arrival"], [.accessibilityLarge])
    let rich = atSizes("good-rich", ["arrival"], [.extraLarge])
    try assertScales("bad-fitted", caps, .accessibilityLarge, [.extraLarge], .width, from: [.extraLarge: rich])
  }

  /// The cut examples, each against its good counterpart through the same
  /// measure (the positive control): the counterpart's line wraps, this
  /// one's is one run. Drawn at the larger size: its line as high as the
  /// counterpart's first line, within 5%; its own at Large is not.
  func testBadOneLineTheDetailIsOneLine() {
    let good = grown("good-material", ["detail"])["detail"]!
    XCTAssertGreaterThanOrEqual(good.1.runs.count, 2, "good-material's detail wraps: \(good)")
    let bad = grown("bad-one-line", ["detail"])["detail"]!
    XCTAssertEqual(bad.0.runs.count, 1, "\(bad)")
    XCTAssertEqual(bad.1.runs.count, 1, "\(bad)")
    func large(_ i: Ink) -> Bool { Double(i.tallest) >= 0.95 * Double(good.1.runs[0]) }
    XCTAssertTrue(large(bad.1), "drawn at the larger size: \(bad) against \(good)")
    XCTAssertFalse(large(bad.0), "its line at Large is not: \(bad.0)")
  }

  /// Clipped: one run, lower than a whole line, in a box 20 points high;
  /// drawn at Accessibility Large, its first line's ink as wide as
  /// good-material's first line there (the same words), within 1%. Its own
  /// line at Large, unclipped and one line, passes the height check but not
  /// the width.
  func testBadFixedHeightTheDetailIsClipped() {
    let goodCaps = atSizes("good-material", ["detail"], [.accessibilityLarge])
    guard let a = goodCaps[.large]?["detail"], let b = goodCaps[.accessibilityLarge]?["detail"] else {
      return XCTFail("good-material's detail: no capture")
    }
    let good = (a.ink, b.ink)
    // good-material's detail's frame at Accessibility Large, which grows
    // with its text, is not 20 points (the frame check's control).
    XCTAssertGreaterThan(abs(b.frame.height - 20), 1, "good-material's detail's frame: \(b.frame)")
    let bad = grown("bad-fixed-height", ["detail"])["detail"]!
    XCTAssertEqual(bad.1.runs.count, 1, "\(bad)")
    XCTAssertLessThan(Double(bad.1.tallest), 0.9 * Double(good.1.runs[0]), "clipped: \(bad) against \(good)")
    func asGood(_ i: Ink) -> Bool { abs(Double(i.widths[0] - good.1.widths[0])) <= 0.01 * Double(good.1.widths[0]) }
    XCTAssertTrue(asGood(bad.1), "drawn at Accessibility Large: \(bad) against \(good)")
    XCTAssertFalse(asGood(bad.0), "its line at Large is not: \(bad.0)")
    XCTAssertEqual(id("bad-fixed-height", "detail").frame.height, 20, accuracy: 1, "its box is 20 points")
  }

  /// Cut: the title and the subtitle one line each. Drawn at Accessibility
  /// Large: its title's height in good-cupertino's title band (whose
  /// neighbours fail it in the good examples' test); its own tile at Large,
  /// also two lines, is not.
  func testBadTileTheSubtitleIsOneLine() {
    let good = grown("good-cupertino", ["tile"])["tile"]!
    XCTAssertGreaterThanOrEqual(good.1.runs.count, 3, "good-cupertino wraps: \(good)")
    let bad = grown("bad-tile", ["tile"])["tile"]!
    XCTAssertEqual(bad.1.runs.count, 2, "title and subtitle, one line each: \(bad)")
    let band = Self.bands[.accessibilityLarge]!["good-cupertino title"]!
    func title(_ i: Ink) -> Double { Double(i.runs[0]) / Double(bad.0.runs[0]) }
    XCTAssertTrue(band.contains(title(bad.1)), "its title drawn at Accessibility Large: \(title(bad.1)) in \(band)")
    XCTAssertFalse(band.contains(title(bad.0)), "its title at Large is not")
  }

  func testTheButtonCountsAtAccessibilityLarge() {
    for slug in ["good-material", "bad-clamped"] {
      let base = baseAtLarge(slug)
      open(slug, at: .accessibilityLarge)
      witness(slug, base: base, .accessibilityLarge)
      let button = id(slug, "button")
      var tries = 0
      while !button.isHittable && tries < 4 { app.swipeUp(); tries += 1 }
      XCTAssertEqual(id(slug, "count").label, "Tracked: 0")
      button.tap()
      let count = id(slug, "count")
      let deadline = Date().addingTimeInterval(5)
      while count.label != "Tracked: 1" && Date() < deadline { usleep(100_000) }
      XCTAssertEqual(count.label, "Tracked: 1", slug)
    }
  }

  // MARK: VoiceOver

  // What VoiceOver says for each example, from the top of the screen to its
  // end, at Large: its title as a heading, the screen's lines and the
  // "Example" heading, then the example's parts. A text's size is not
  // spoken, and a text cut short on the screen is whole in the tree: each
  // bad example is expected to read as its good counterpart.
  struct Speech {
    let slug: String
    /// What VoiceOver says above the "Example" heading.
    let screen: [String]
    /// What it says after the heading, to the end of the screen.
    let content: [String]
  }

  /// The stops above the "Example" heading, with it.
  static func screenStops(_ slug: String) -> [String] {
    let lines = screens[slug]!
    return ["\(lines[0]) Heading"] + lines.dropFirst() + ["Example Heading"]
  }

  static let noteSpeech = ["Parcel delivered", detail, "Track parcel Button", "Tracked: 0"]
  static let tileSpeech = ["Parcel delivered \(detail)"]
  static let arrivalSpeech = ["Arrives Tuesday"]

  static let speech: [Speech] = [
    Speech(slug: "good-material", screen: screenStops("good-material"), content: noteSpeech),
    Speech(slug: "good-cupertino", screen: screenStops("good-cupertino"), content: tileSpeech),
    Speech(slug: "good-rich", screen: screenStops("good-rich"), content: arrivalSpeech),
    Speech(slug: "bad-clamped", screen: screenStops("bad-clamped"), content: noteSpeech),
    Speech(slug: "bad-one-line", screen: screenStops("bad-one-line"), content: noteSpeech),
    Speech(slug: "bad-fixed-height", screen: screenStops("bad-fixed-height"), content: noteSpeech),
    Speech(slug: "bad-fitted", screen: screenStops("bad-fitted"), content: arrivalSpeech),
    Speech(slug: "bad-tile", screen: screenStops("bad-tile"), content: tileSpeech),
  ]

  func testExpectedUtterancesAreShortEnough() {
    XCTAssertEqual(Self.speech.map { $0.slug }.sorted(), Self.screens.keys.sorted())
    for example in Self.speech {
      for utterance in example.screen + example.content {
        XCTAssertLessThan(utterance.count, 64, "\(example.slug): \"\(utterance)\" is longer than VoiceOver's service returns")
      }
    }
  }

  func testTheJudgeRefusesALongExpectedUtterance() {
    let long = Speech(slug: "good-rich", screen: Self.screenStops("good-rich"),
                      content: [String(repeating: "x", count: 64)])
    XCTAssertFalse(V05Walk.judge(long.screen + long.content, reachedEnd: true, long).isEmpty)
    var title = Self.screenStops("good-rich")
    title[0] = String(repeating: "y", count: 70)
    let longTitle = Speech(slug: "good-rich", screen: title, content: Self.arrivalSpeech)
    XCTAssertFalse(V05Walk.judge(longTitle.screen + longTitle.content, reachedEnd: true, longTitle).isEmpty)
  }

  func testTheJudgeTiesAWalkToItsScreen() {
    // Made-up walks of bad-one-line: the judge must refuse another
    // example's screen, a missing, empty or wrong title, description or
    // defect, and a wrong, missing, extra or swapped stop.
    let bad = Self.speech.first { $0.slug == "bad-one-line" }!
    let good = Self.speech.first { $0.slug == "good-material" }!
    let right = bad.screen + bad.content
    let cut = "Left with the neighbour at…"
    let cases: [(String, [String], Bool, Bool)] = [
      ("the whole screen", right, true, true),
      ("the walk did not reach the end", right, false, false),
      ("its good counterpart's screen", good.screen + bad.content, true, false),
      ("no title", Array(bad.screen.dropFirst()) + bad.content, true, false),
      ("an empty title", [""] + bad.screen.dropFirst() + bad.content, true, false),
      ("no defect", [bad.screen[0], bad.screen[1], bad.screen[3]] + bad.content, true, false),
      ("the defect in other words", [bad.screen[0], bad.screen[1], "Defect: none.", bad.screen[3]] + bad.content, true, false),
      ("no stops before the heading", ["Example Heading"] + bad.content, true, false),
      ("the detail as cut on the screen", bad.screen + ["Parcel delivered", cut, "Track parcel Button", "Tracked: 0"], true, false),
      ("the button with no role", bad.screen + ["Parcel delivered", Self.detail, "Track parcel", "Tracked: 0"], true, false),
      ("the detail missing", bad.screen + ["Parcel delivered", "Track parcel Button", "Tracked: 0"], true, false),
      ("two swapped", bad.screen + [Self.detail, "Parcel delivered", "Track parcel Button", "Tracked: 0"], true, false),
      ("a stop after the end", right + ["Extra"], true, false),
      ("a stop read twice", bad.screen + ["Parcel delivered", "Parcel delivered", Self.detail, "Track parcel Button", "Tracked: 0"], true, false),
      ("nothing after the heading", bad.screen, true, false),
    ]
    for (what, stops, reachedEnd, ok) in cases {
      XCTAssertEqual(V05Walk.judge(stops, reachedEnd: reachedEnd, bad).isEmpty, ok, what)
    }
  }

  func testTheCollectorFailsADuplicateStopAndAnUnwitnessedEnd() {
    // Made-up walks of good-material's screen. `moves` is what each move
    // forward reads, `back` and `again` what the end's witness reads.
    let example = Self.speech.first { $0.slug == "good-material" }!
    let walk = example.screen + example.content
    func run(_ moves: [String], back: String, again: String) -> V05Walk.Result {
      var i = 0
      return V05Walk.collect(
        next: { defer { i += 1 }; return i < moves.count ? moves[i] : moves.last! },
        back: { back }, forward: { again })
    }
    let last = walk.last!, before = walk[walk.count - 2]
    let cases: [(String, V05Walk.Result, Bool)] = [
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
      ("a walk that runs out of moves", V05Walk.collect(max: 3, next: { "x\(Int.random(in: 0..<1_000_000))" }, back: { "" }, forward: { "" }), false),
    ]
    for (what, result, whole) in cases {
      XCTAssertEqual(result.reachedEnd && result.problem == nil, whole, "\(what): \(result)")
    }
    let right = run(walk + [last, last], back: before, again: last)
    XCTAssertEqual(right.stops, walk)
    XCTAssertEqual(V05Walk.judge(right.stops, reachedEnd: right.reachedEnd, example), [])
    let dup = run([walk[0], walk[0]] + walk.dropFirst() + [last, last], back: before, again: last)
    XCTAssertEqual(dup.stops, [walk[0], walk[1]])
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    for example in Self.speech {
      for utterance in example.screen + example.content where utterance.count >= 64 {
        XCTFail("\(example.slug): \"\(utterance)\" is 64 characters or more, which the service cannot return whole")
        return
      }
    }
    let voiceOver = XCUIDevice.shared.voiceOverService
    // VoiceOver's state read first and put back after, checked; each walk
    // starts from the off baseline, turns it on, and puts it back off.
    try v05VoiceOverOffBaseline(voiceOver)
    // Each walk is made at Large, the app started at it and witnessed by
    // the description line before VoiceOver is turned on.
    for example in Self.speech {
      _ = baseAtLarge(example.slug)
      let walk = try V05Walk.walk(voiceOver)
      let problems = (walk.problem.map { [$0] } ?? []) + V05Walk.judge(walk.stops, reachedEnd: walk.reachedEnd, example)
      let heading = walk.stops.map(VoiceOverWalk.normalized).lastIndex(of: "Example Heading")
      let shown = problems.isEmpty
        ? Array(walk.stops[(heading! + 1)...]).map(VoiceOverWalk.normalized)
        : walk.stops.map { $0.debugDescription }
      print("V05VO \(example.slug) | \(shown.joined(separator: " / "))")
      for p in problems { XCTFail("\(example.slug): \(p)") }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}

/// V05's VoiceOver walk: V03Walk (V03DarkLightThemesUITests.swift, pull
/// request 225), itself S16Walk copied whole, with V05's judge and V05's
/// VoiceOver state handling (V05VoiceOverState.withOn). From the top of the
/// screen to its end, keeping each utterance as the service gave it, and
/// judging how it ended. C03Walk, shared, is not used.
///
/// A repeat followed by a different utterance is a stop read twice in a
/// row mid-screen, and the walk fails; two repeats in a row end the walk
/// only with a witness that the cursor is on the last element (one move
/// back reads the stop before the last, one move forward the last again);
/// a walk that runs out of moves is not at its end.
enum V05Walk {
  struct Result: Equatable {
    var stops: [String]
    var reachedEnd: Bool
    /// Why the walk is not a whole walk to the end, or nil.
    var problem: String?
  }

  static func collect(
    max: Int = 24, next: () throws -> String, back: () throws -> String, forward: () throws -> String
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

  static func judge(_ stops: [String], reachedEnd: Bool, _ example: V05TextScalingUITests.Speech) -> [String] {
    var problems: [String] = []
    for utterance in example.screen + example.content where utterance.count >= 64 {
      problems.append("\"\(utterance)\" is 64 characters or more, which the service cannot return whole")
    }
    if !reachedEnd { problems.append("the walk did not reach the end of the screen") }
    let normal = stops.map(VoiceOverWalk.normalized)
    let lastHeading = example.screen.last!
    guard let heading = normal.lastIndex(of: lastHeading) else {
      return problems + ["no \"\(lastHeading)\" stop: \(normal)"]
    }
    let screen = Array(normal[...heading])
    if screen != example.screen {
      problems.append("the screen's own stops were \(screen), not \(example.screen): not this example's screen")
    }
    let content = Array(normal[(heading + 1)...])
    if content != example.content {
      problems.append("after the heading: \(content), where \(example.content) was expected")
    }
    return problems
  }

  #if compiler(>=6.4)
  @available(iOS 27.0, *)
  static func walk(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    try V05VoiceOverState.withOn(voiceOver) { try walkOn(voiceOver) }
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
