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
// across gaps of at most 4 rows. The tallest run at a size over the same at
// Large is what the text grew by, compared with what UIKit itself sizes
// body text at between the two (the preferred body font's point size, read
// in the test's own process, not the app's). The sampler throws on a pixel
// or a rectangle outside the screenshot.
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
    // The sizes next to those claimed, for the witness's negative controls.
    case extraLarge = "UICTContentSizeCategoryXL"
    case accessibilityExtraLarge = "UICTContentSizeCategoryAccessibilityXL"
    case accessibilityExtraExtraLarge = "UICTContentSizeCategoryAccessibilityXXL"

    var category: UIContentSizeCategory {
      switch self {
      case .large: return .large
      case .accessibilityLarge: return .accessibilityLarge
      case .largest: return .accessibilityExtraExtraExtraLarge
      case .extraLarge: return .extraLarge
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
    let (l, t, r, b) = try s.px(frame)
    let page = try Self.page(s, frame)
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

  // MARK: Pixels: what each text grows by

  /// The ink of each part of `slug` at Large and at `size`, each opened
  /// afresh and witnessed.
  /// The screenshot and frame of each part's last capture by grown, by
  /// "slug part", for whole's controls.
  private var captures: [String: (Shot, CGRect)] = [:]

  private func grown(_ slug: String, _ parts: [String], to size: Size = .accessibilityLarge,
                     file: StaticString = #filePath, line: UInt = #line) -> [String: (Ink, Ink)] {
    let base = baseAtLarge(slug, file: file, line: line)
    var at1: [String: Ink] = [:]
    for p in parts { at1[p] = inkOf(id(slug, p), file: file, line: line) }
    open(slug, at: size, file: file, line: line)
    witness(slug, base: base, size, file: file, line: line)
    var out: [String: (Ink, Ink)] = [:]
    for p in parts {
      guard let a = at1[p], let b = settled(id(slug, p), file: file, line: line) else { continue }
      out[p] = (a, b.ink)
      captures["\(slug) \(p)"] = (b.shot, b.frame)
      print("V05 ios \(slug) \(p): \(a) at Large, \(b.ink) at \(size)")
    }
    XCTAssertEqual(out.count, parts.count, "\(slug): every part measured", file: file, line: line)
    return out
  }

  private func ratio(_ v: (Ink, Ink)) -> Double { Double(v.1.tallest) / Double(v.0.tallest) }

  func testGoodExamplesGrowAsUIKitScalesBodyText() throws {
    try goodExamplesGrowAndAreWhole(at: .accessibilityLarge)
  }

  func testGoodExamplesAtTheLargestSizeAreWhole() throws {
    try goodExamplesGrowAndAreWhole(at: .largest)
  }

  /// At `size`, each good example's every text grows by UIKit's body scale
  /// and is whole (whole), with every line painted out in turn, or its
  /// lower half, as negative controls; the detail and the tile's subtitle
  /// wrap, and the tile is six lines of ink or fewer.
  private func goodExamplesGrowAndAreWhole(at size: Size) throws {
    let want = size.bodyScale
    for (slug, parts) in [("good-material", ["title", "detail"]), ("good-cupertino", ["tile"]), ("good-rich", ["arrival"])] {
      for (part, v) in grown(slug, parts, to: size).sorted(by: { $0.key < $1.key }) {
        XCTAssertGreaterThanOrEqual(ratio(v), 0.92 * want, "\(slug) \(part): \(v) against UIKit's \(want)")
        // Above: the next size up, 21% past Accessibility Large, 13% past
        // Accessibility XXL at the largest.
        XCTAssertLessThanOrEqual(ratio(v), 1.08 * want, "\(slug) \(part): \(v) against UIKit's \(want)")
        let (large, now) = v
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
        guard let (shot, frame) = captures["\(slug) \(part)"] else { XCTFail("\(what): no capture"); continue }
        try assertWholeAndControls(what, now, shot, frame, wholeParts)
      }
    }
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

  func testBadClampedStopsAt130Percent() {
    for (part, v) in grown("bad-clamped", ["title", "detail"]) {
      XCTAssertTrue((1.2...1.4).contains(ratio(v)), "\(part) grew \(ratio(v)): \(v)")
    }
  }

  func testBadFittedDoesNotGrow() {
    let v = grown("bad-fitted", ["arrival"])["arrival"]!
    XCTAssertLessThanOrEqual(ratio(v), 1.15, "\(v)")
  }

  /// The cut examples, each against its good counterpart through the same
  /// measure (the positive control): the counterpart's line wraps, this
  /// one's is one run.
  func testBadOneLineTheDetailIsOneLine() {
    let good = grown("good-material", ["detail"])["detail"]!
    XCTAssertGreaterThanOrEqual(good.1.runs.count, 2, "good-material's detail wraps: \(good)")
    let bad = grown("bad-one-line", ["detail"])["detail"]!
    XCTAssertEqual(bad.0.runs.count, 1, "\(bad)")
    XCTAssertEqual(bad.1.runs.count, 1, "\(bad)")
    XCTAssertGreaterThanOrEqual(Double(bad.1.tallest), 0.95 * Double(good.1.runs[0]), "drawn at the larger size")
  }

  func testBadFixedHeightTheDetailIsClipped() {
    let good = grown("good-material", ["detail"])["detail"]!
    let bad = grown("bad-fixed-height", ["detail"])["detail"]!
    XCTAssertEqual(bad.1.runs.count, 1, "\(bad)")
    XCTAssertLessThan(Double(bad.1.tallest), 0.9 * Double(good.1.runs[0]), "clipped: \(bad) against \(good)")
    XCTAssertEqual(id("bad-fixed-height", "detail").frame.height, 20, accuracy: 1, "its box is 20 points")
  }

  func testBadTileTheSubtitleIsOneLine() {
    let good = grown("good-cupertino", ["tile"])["tile"]!
    XCTAssertGreaterThanOrEqual(good.1.runs.count, 3, "good-cupertino wraps: \(good)")
    let bad = grown("bad-tile", ["tile"])["tile"]!
    XCTAssertEqual(bad.1.runs.count, 2, "title and subtitle, one line each: \(bad)")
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
