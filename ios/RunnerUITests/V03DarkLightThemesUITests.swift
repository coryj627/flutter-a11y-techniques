// L3 (tree and pixels) and L4 (VoiceOver) for V03 Dark and light themes on
// iOS. Spec: docs/specs/V03-dark-light-themes.md, section 6.
//
// Light and dark are the simulator's own appearance, set with
// XCUIDevice.appearance, which the app's MaterialApp follows with
// `themeMode` at its default. Each test reads the appearance first, checks
// that the app's page shows the mode before it reads anything (the page's
// colour, not what is measured), and puts the appearance back and checks
// it, at its end and again in tearDown. If the page does not turn dark with
// the appearance set dark, the system's own appearance is witnessed by the
// Settings app's page: drawn light, the simulator is not drawing dark mode
// at all (as on CI's iOS 26.5 for V01, and here on 27.0 and 27.2 until the
// simulator was shut down and booted), and the dark half is skipped, its
// reason naming the colours read, after what was measured in light; the
// system drawn dark with the app's page light, or a page or system screen
// neither colour, fails (expectDark, darkDecision). A change while the example is open
// is the appearance set with the app running and the example on the
// screen, waited for on the page's colour, then on the screen settling.
//
// The tree. XCUITest gives each element's type, label, and identifier; it
// cannot read traits, so an image is told by its element type.
//
// The pixels. Every contrast is read from XCUIScreen screenshots, drawn
// into an sRGB buffer (as V01 and V14 do), never from the theme, with V01's
// text measure (textContrast, copied from V01ColourContrastUITests.swift on
// the V01 branch, with the threshold `over` the widget tests have) and the
// widget tests' picture measure (pictureContrast), at the simulator's own
// pixel ratio (3 on the iPhone 17).
//
// What differs from the widget tests, and why:
//
// - A text that is an element of its own is measured on its element's
//   frame, which is its paragraph's. A Cupertino tile's title is the tile's
//   element, whose frame is the tile's: its box is its ink (inkBox, V01's),
//   the smallest rectangle holding every pixel of the tile, less 2 points
//   on each side, that differs from the area's commonest colour by more
//   than `over` in some channel, grown by 2 pixels.
// - A section's colour is the pixel 4 points above its text and 2 points
//   right of the text's left edge, inside the section's 12 of padding.
// - Colours the widget tests compare exactly are compared within 2 in each
//   channel.
// - Settling: a screenshot is measured once two screenshots 400 ms apart
//   differ, by more than 2 in some channel, in no pixel of the example's
//   region (V01 allows 0.5% for a field's cursor; no V03 example has one).
//
// Each assertion names the criterion whose threshold it applies: 1.4.3,
// 4.5:1 (no text here is large); 1.4.11, 3:1 for the picture.
import XCTest

final class V03DarkLightThemesUITests: XCTestCase, TechniqueUITest {
  static let technique = "V03"
  let app = XCUIApplication()

  /// The simulator's appearance when the test began.
  private var appearanceAtStart: XCUIDevice.Appearance = .unspecified
  /// Whether this test set an appearance it has not yet put back.
  private var changed = false

  override func setUp() {
    super.setUp()
    continueAfterFailure = true
    appearanceAtStart = XCUIDevice.shared.appearance
    print("V03 ios appearance at the start: \(Self.name(appearanceAtStart))")
  }

  override func tearDown() {
    // A test that failed half way still leaves the simulator as it was.
    if changed { restoreAppearance() }
    XCTAssertEqual(XCUIDevice.shared.appearance, appearanceAtStart, "the simulator's appearance is back")
    super.tearDown()
  }

  /// Each example's title and the lines above its "Example" heading, as
  /// the screen shows them (ExampleScreen in lib/app/screens.dart).
  static let screens: [String: [String]] = [
    "good-material": ["Text in the theme's colours", "Good example for Dark and light themes. Material."],
    "good-cupertino": ["Cupertino colour resolved", "Good example for Dark and light themes. Cupertino."],
    "good-tinted-image": ["Picture in the theme's colour", "Good example for Dark and light themes. Widgets layer."],
    "good-section-theme": ["Section theme that keeps the mode", "Good example for Dark and light themes. Material."],
    "bad-hard-coded": [
      "Text in a fixed colour", "Bad example for Dark and light themes. Material.",
      "Defect: In dark mode the first line is black on the dark page.",
    ],
    "bad-unresolved": [
      "Cupertino colour not resolved", "Bad example for Dark and light themes. Cupertino.",
      "Defect: In dark mode the second line stays black.",
    ],
    "bad-image": [
      "Picture drawn for a light page", "Bad example for Dark and light themes. Widgets layer.",
      "Defect: In dark mode the black picture is lost on the page.",
    ],
    "bad-forced-light": [
      "Section theme fixed to light", "Bad example for Dark and light themes. Material.",
      "Defect: In dark mode the section stays light.",
    ],
    "bad-half-theme": [
      "Section theme Cupertino ignores", "Bad example for Dark and light themes. Material.",
      "Defect: In dark mode the tile is white on the light section.",
    ],
  ]

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: element(labelled: Self.screens[slug]![0]), settle: 1_000_000, file: file, line: line)
  }

  private func id(_ slug: String, _ part: String) -> XCUIElement { element("v03-\(slug)-\(part)") }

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

  private static func seen(_ type: XCUIElement.ElementType, _ label: String, _ id: String) -> Seen {
    Seen(type: type, label: label, identifier: id)
  }

  private static func texts(_ slug: String, _ parts: [(String, String)]) -> [Seen] {
    parts.map { seen($0.0 == "picture" ? .image : .staticText, $0.1, "v03-\(slug)-\($0.0)") }
  }

  /// What XCUITest shows of each example after its heading: a text a
  /// static text, the picture an image, each with its identifier.
  static let tree: [String: [Seen]] = [
    "good-material": texts("good-material", [("status", "Your files are backed up."), ("time", "Last backup: today")]),
    "bad-hard-coded": texts("bad-hard-coded", [("status", "Your files are backed up."), ("time", "Last backup: today")]),
    "good-cupertino": texts("good-cupertino", [("tile", "Wi-Fi"), ("line", "Connected to Home.")]),
    "bad-unresolved": texts("bad-unresolved", [("tile", "Wi-Fi"), ("line", "Connected to Home.")]),
    "good-tinted-image": texts("good-tinted-image", [("picture", "Uploaded"), ("file", "report.pdf")]),
    "bad-image": texts("bad-image", [("picture", "Uploaded"), ("file", "report.pdf")]),
    "good-section-theme": texts("good-section-theme", [("text", "Teal section"), ("tile", "Wi-Fi")]),
    "bad-forced-light": texts("bad-forced-light", [("text", "Teal section")]),
    "bad-half-theme": texts("bad-half-theme", [("text", "Teal section"), ("tile", "Wi-Fi")]),
  ]

  func testEachExampleHasItsElementsInBothModes() throws {
    XCTAssertEqual(Self.tree.keys.sorted(), Self.screens.keys.sorted())
    try inEachMode { mode in
      for slug in Self.screens.keys.sorted() {
        guard try openIn(slug) != nil else { continue }
        let got = exampleElements()
        print("V03 ios tree \(mode) \(slug): \(got)")
        XCTAssertEqual(got, Self.tree[slug]!, "\(slug) (\(mode))")
      }
    }
  }

  // MARK: Pixels

  /// A read outside a screenshot.
  struct Outside: Error, CustomStringConvertible, Equatable {
    let description: String
  }

  struct Shot {
    let width: Int
    let height: Int
    let data: [UInt8]
    /// Pixels per point.
    let scale: CGFloat

    /// The pixel at (`x`, `y`); throws for one outside the screenshot: the
    /// pixels are one flat array, so an x past the right edge would
    /// otherwise read the next row's pixel.
    func at(_ x: Int, _ y: Int) throws -> UInt32 {
      guard x >= 0, y >= 0, x < width, y < height else {
        throw Outside(description: "the pixel (\(x), \(y)) is outside the \(width) by \(height) screenshot")
      }
      let o = (y * width + x) * 4
      return UInt32(data[o]) << 16 | UInt32(data[o + 1]) << 8 | UInt32(data[o + 2])
    }

    /// Throws unless the rectangle from (`l`, `t`) to (`r`, `b`), both
    /// corners included, is not empty and wholly inside the screenshot:
    /// checked before a measure reads any of it.
    func requireInside(_ l: Int, _ t: Int, _ r: Int, _ b: Int, _ what: String) throws {
      guard l <= r, t <= b, l >= 0, t >= 0, r < width, b < height else {
        throw Outside(description: "\(what), (\(l), \(t)) to (\(r), \(b)), is not inside the \(width) by \(height) screenshot")
      }
    }

    /// A rectangle in points, in pixels.
    func px(_ r: CGRect) -> CGRect {
      CGRect(x: r.minX * scale, y: r.minY * scale, width: r.width * scale, height: r.height * scale)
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

  static func luminance(_ c: UInt32) -> Double {
    func lin(_ v: UInt32) -> Double {
      let s = Double(v) / 255
      return s <= 0.04045 ? s / 12.92 : pow((s + 0.055) / 1.055, 2.4)
    }
    return 0.2126 * lin((c >> 16) & 255) + 0.7152 * lin((c >> 8) & 255) + 0.0722 * lin(c & 255)
  }

  /// WCAG's contrast ratio between two colours.
  static func ratio(_ a: UInt32, _ b: UInt32) -> Double {
    let x = luminance(a), y = luminance(b)
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)
  }

  static func hex(_ c: UInt32) -> String { String(format: "#%06X", c) }
  private static func fixed(_ v: Double) -> String { String(format: "%.2f", v) }

  /// The pixels of `region` (in pixels) that differ by more than `over` in
  /// some channel between two screenshots.
  /// The region is taken whole, not cut to the screenshots: one past an
  /// edge is refused (requireInside).
  private static func changed(_ a: Shot, _ b: Shot, _ region: CGRect, over: Int) throws -> Int {
    let l = Int(region.minX), t = Int(region.minY)
    let r = Int(region.maxX.rounded(.up)), bt = Int(region.maxY.rounded(.up))
    try a.requireInside(l, t, r - 1, bt - 1, "the example's region")
    try b.requireInside(l, t, r - 1, bt - 1, "the example's region")
    var n = 0
    for y in t..<bt { for x in l..<r where channelDiff(try a.at(x, y), try b.at(x, y)) > over { n += 1 } }
    return n
  }

  /// What the text or picture measure found.
  struct Measure: CustomStringConvertible {
    let colour: UInt32
    let lowest: Double
    let under: UInt32
    let pixels: Int
    let core: Int
    var description: String {
      "\(V03DarkLightThemesUITests.hex(colour)), lowest \(V03DarkLightThemesUITests.fixed(lowest)):1 over "
        + "\(V03DarkLightThemesUITests.hex(under)) (\(core) of \(pixels) pixels that colour)"
    }
  }

  /// V01's text measure (the widget tests' _textContrast, step for step).
  /// `box` is the text's box in pixels. For each column the colours round
  /// the text are the pixels 6 above the box and 6 below it; a pixel of the
  /// box that differs from both by more than `over` (12) in some channel is
  /// a text pixel; the text's colour is the commonest text pixel; and the
  /// contrast is the lowest, over every column with a pixel of exactly that
  /// colour, of the text's colour against either colour round it there. Nil
  /// if the box holds 20 text pixels or fewer; throws, before reading, if the
  /// box or the rows round it are not wholly on the screenshot.
  /// bad-half-theme's white title, 11 from its light section in a channel,
  /// is measured with `over` at 2 (the spec, section 6).
  static func textContrast(_ s: Shot, _ box: CGRect, over: Int = 12) throws -> Measure? {
    let l = Int(box.minX.rounded(.down)), r = Int(box.maxX.rounded(.up)) - 1
    let t = Int(box.minY.rounded(.down)), b = Int(box.maxY.rounded(.up)) - 1
    let above = t - 6, below = b + 6
    try s.requireInside(l, above, r, below, "the text box \(box) with the rows 6 above and below it")
    var counts: [UInt32: Int] = [:]
    // The colours in the order they were first met, for the tie rule.
    var order: [UInt32] = []
    var textPixels = 0
    for x in l...r {
      let up = try s.at(x, above), down = try s.at(x, below)
      for y in t...b {
        let c = try s.at(x, y)
        if channelDiff(c, up) > over && channelDiff(c, down) > over {
          textPixels += 1
          if counts[c] == nil { order.append(c) }
          counts[c, default: 0] += 1
        }
      }
    }
    guard textPixels > 20 else { return nil }
    // As the widget tests' reduce: the commonest; on a tie the colour met
    // first is kept.
    var colour: UInt32 = 0, most = -1
    for c in order where counts[c]! > most { colour = c; most = counts[c]! }
    var lowest = Double.infinity
    var under: UInt32 = 0
    for x in l...r {
      guard try (t...b).contains(where: { try s.at(x, $0) == colour }) else { continue }
      for c in [try s.at(x, above), try s.at(x, below)] {
        let q = ratio(colour, c)
        if q < lowest { lowest = q; under = c }
      }
    }
    return Measure(colour: colour, lowest: lowest, under: under, pixels: textPixels, core: most)
  }

  /// The widget tests' picture measure (_picture): the picture's colour is
  /// the commonest colour in `box` (pixels) that differs by more than 12 in
  /// some channel from the colour round it, the pixel 6 to its left at its
  /// vertical middle; its contrast is against that colour. Nil with 20 such
  /// pixels or fewer; throws, before reading, if that pixel or the box is not
  /// wholly on the screenshot.
  static func pictureContrast(_ s: Shot, _ box: CGRect) throws -> Measure? {
    let l = Int(box.minX.rounded(.down)), r = Int(box.maxX.rounded(.up))
    let t = Int(box.minY.rounded(.down)), b = Int(box.maxY.rounded(.up))
    let rx = l - 6, ry = Int(box.midY)
    try s.requireInside(rx, ry, rx, ry, "the pixel round the picture")
    try s.requireInside(l, t, r - 1, b - 1, "the picture box \(box)")
    let round = try s.at(rx, ry)
    var counts: [UInt32: Int] = [:]
    var order: [UInt32] = []
    var n = 0
    for y in t..<b {
      for x in l..<r where channelDiff(try s.at(x, y), round) > 12 {
        let c = try s.at(x, y)
        n += 1
        if counts[c] == nil { order.append(c) }
        counts[c, default: 0] += 1
      }
    }
    guard n > 20 else { return nil }
    var colour: UInt32 = 0, most = -1
    for c in order where counts[c]! > most { colour = c; most = counts[c]! }
    return Measure(colour: colour, lowest: ratio(colour, round), under: round, pixels: n, core: most)
  }

  /// V01's inkBox: a text's box when it has no element of its own: the
  /// smallest rectangle (in pixels) holding every pixel of `area` (in
  /// points) that differs by more than `over` (12) in some channel from the
  /// area's commonest colour, grown by 2 pixels. Nil if there is none;
  /// throws, before reading, if the area is not wholly on the screenshot (it
  /// is not cut to it).
  static func inkBox(_ s: Shot, _ area: CGRect, over: Int = 12) throws -> CGRect? {
    let a = s.px(area)
    let l = Int(a.minX), t = Int(a.minY)
    let r = Int(a.maxX.rounded(.up)), b = Int(a.maxY.rounded(.up))
    try s.requireInside(l, t, r - 1, b - 1, "the area \(area) searched for ink")
    var counts: [UInt32: Int] = [:]
    for y in t..<b { for x in l..<r { counts[try s.at(x, y), default: 0] += 1 } }
    var ground: UInt32 = 0, most = -1
    for (c, n) in counts where n > most || (n == most && c < ground) { ground = c; most = n }
    var minX = Int.max, minY = Int.max, maxX = -1, maxY = -1
    for y in t..<b {
      for x in l..<r where channelDiff(try s.at(x, y), ground) > over {
        minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
      }
    }
    guard maxX >= 0 else { return nil }
    return CGRect(x: minX - 2, y: minY - 2, width: maxX - minX + 5, height: maxY - minY + 5)
  }

  /// The first Codex review of pull request 225 (on the web's measures; the
  /// same shape here): the pixels are one flat array, so a box past the
  /// right edge would read the next row's pixels. Every read and every box
  /// is checked.
  func testNoMeasureReadsOutsideTheScreenshot() throws {
    // 60 by 40 at a scale of 1: white, black at the start of every row
    // (what a wrapped read would find), and a black bar inside (x 20 to 39,
    // y 15 to 24).
    let w = 60, h = 40
    var data = [UInt8](repeating: 255, count: w * h * 4)
    func black(_ x: Int, _ y: Int) { for k in 0..<3 { data[(y * w + x) * 4 + k] = 0 } }
    for y in 0..<h { for x in 0..<12 { black(x, y) } }
    for y in 15..<25 { for x in 20..<40 { black(x, y) } }
    let s = Shot(width: w, height: h, data: data, scale: 1)
    for (x, y) in [(-1, 0), (0, -1), (w, 0), (0, h), (60, 12)] {
      XCTAssertThrowsError(try s.at(x, y), "at(\(x), \(y))")
    }
    XCTAssertEqual(try s.at(0, 0), 0x000000)
    XCTAssertEqual(try s.at(w - 1, h - 1), 0xFFFFFF)
    let r = { (l: CGFloat, t: CGFloat, rr: CGFloat, b: CGFloat) in CGRect(x: l, y: t, width: rr - l, height: b - t) }
    let cases: [(String, () throws -> Any?)] = [
      ("a picture box wrapping past the right edge", { try Self.pictureContrast(s, r(55, 12, 70, 18)) }),
      ("a text box wholly past the right edge", { try Self.textContrast(s, r(65, 15, 80, 25)) }),
      ("a text box one past the right edge", { try Self.textContrast(s, r(18, 13, CGFloat(w + 1), 27)) }),
      ("a text box one past the left edge", { try Self.textContrast(s, r(-1, 13, 42, 27)) }),
      ("a text box whose row above is above the top", { try Self.textContrast(s, r(18, 5, 42, 27)) }),
      ("a text box whose row below is below the bottom", { try Self.textContrast(s, r(18, 13, 42, 35)) }),
      ("a picture box one past the right edge", { try Self.pictureContrast(s, r(18, 13, CGFloat(w + 1), 27)) }),
      ("a picture box one past the bottom", { try Self.pictureContrast(s, r(18, 13, 42, CGFloat(h + 1))) }),
      ("a picture box above the top", { try Self.pictureContrast(s, r(18, -1, 42, 27)) }),
      ("a picture whose pixel round it is left of the screenshot", { try Self.pictureContrast(s, r(5, 13, 42, 27)) }),
      ("an ink area one past the right edge", { try Self.inkBox(s, r(15, 10, CGFloat(w + 1), 30)) }),
      ("an ink area above the top", { try Self.inkBox(s, r(15, -1, 45, 30)) }),
      ("an empty box", { try Self.textContrast(s, CGRect(x: 30, y: 15, width: 0, height: 10)) }),
    ]
    for (what, measure) in cases {
      XCTAssertThrowsError(try measure(), what) { XCTAssertTrue($0 is Outside, "\(what): \($0)") }
    }
    XCTAssertEqual(try Self.textContrast(s, r(18, 13, 42, 27))?.lowest ?? 0, 21, accuracy: 0.01)
    XCTAssertEqual(try Self.pictureContrast(s, r(18, 13, 42, 27))?.lowest ?? 0, 21, accuracy: 0.01)
    XCTAssertEqual(try Self.inkBox(s, r(15, 10, 45, 30)), CGRect(x: 18, y: 13, width: 24, height: 14))
  }

  func testContrastRatioIsWCAGs() {
    XCTAssertEqual(Self.ratio(0x000000, 0xFFFFFF), 21, accuracy: 0.01)
    XCTAssertEqual(Self.ratio(0x767676, 0xFFFFFF), 4.54, accuracy: 0.01)
    XCTAssertEqual(Self.ratio(0x949494, 0xFFFFFF), 3.03, accuracy: 0.01)
    XCTAssertEqual(Self.ratio(0xFFFFFF, 0xFFFFFF), 1)
  }

  // MARK: Light and dark

  /// The app's page colour (the scaffold's, `surface`) in each mode, as
  /// the widget tests and the probes measured it.
  private static let page: [XCUIDevice.Appearance: UInt32] = [.light: 0xFBF8FF, .dark: 0x121318]

  private static func name(_ a: XCUIDevice.Appearance) -> String {
    switch a {
    case .light: return "light"
    case .dark: return "dark"
    default: return "unspecified (\(a.rawValue))"
    }
  }

  /// The page's colour in `s`: the pixel 2 points from the screen's left
  /// edge, level with the "Example" heading, where nothing is drawn.
  private func pageColour(_ s: Shot) throws -> UInt32 {
    let heading = element(labelled: "Example").frame
    return try s.at(Int(2 * s.scale), Int(heading.midY * s.scale))
  }

  /// Sets the simulator's appearance and waits, at most 10 s, for it to
  /// read back. The setting reading back does not show the app was given
  /// it (V01's notes: it read back while the app stayed light, on a
  /// simulator that drew no dark mode at all): `expectPage` is the witness.
  private func setAppearance(_ a: XCUIDevice.Appearance, file: StaticString = #filePath, line: UInt = #line) {
    changed = true
    XCUIDevice.shared.appearance = a
    let deadline = Date().addingTimeInterval(10)
    while XCUIDevice.shared.appearance != a && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(XCUIDevice.shared.appearance, a, "the simulator's appearance took", file: file, line: line)
  }

  /// Waits, at most 10 s, for the app's page to be the colour of
  /// `appearance`; fails (unless `failing` is false), and returns false, if
  /// it is not.
  @discardableResult
  private func expectPage(
    _ appearance: XCUIDevice.Appearance, failing: Bool = true, file: StaticString = #filePath, line: UInt = #line
  ) -> Bool {
    guard let want = Self.page[appearance] else { return true }
    var s = shot()
    let deadline = Date().addingTimeInterval(10)
    let got: UInt32
    do {
      while Self.channelDiff(try pageColour(s), want) > 2 && Date() < deadline {
        usleep(300_000)
        s = shot()
      }
      got = try pageColour(s)
    } catch {
      XCTFail("the app's page colour: \(error)", file: file, line: line)
      return false
    }
    print("V03 ios page in \(Self.name(appearance)): \(Self.hex(got))")
    if failing {
      XCTAssertLessThanOrEqual(
        Self.channelDiff(got, want), 2,
        "the app's page is \(Self.hex(got)), not \(Self.name(appearance))'s \(Self.hex(want))", file: file, line: line)
    }
    return Self.channelDiff(got, want) <= 2
  }

  /// The Settings app's page colour in each mode, the independent witness
  /// of the system's own appearance: measured on the iOS 27.2 simulator on
  /// 2026-12-03, #F2F2F7 drawn light (also with the appearance set dark,
  /// while the simulator drew no dark mode) and #000000 drawn dark
  /// (docs/evidence/probes/v03/ios_simulator_2026-12-03.txt).
  static let systemPage: [XCUIDevice.Appearance: UInt32] = [.light: 0xF2F2F7, .dark: 0x000000]

  /// What a test does when the appearance has been set dark.
  enum DarkDecision: Equatable {
    /// The app's page is dark: measure.
    case measure
    /// The system itself is drawn light though its appearance reads back
    /// dark (the simulator's fault, seen on iOS 26.5 on CI and on 27.0 and
    /// 27.2 here until it was shut down and booted): skip the dark half.
    case skip(String)
    /// Anything else: fail.
    case fail(String)
  }

  /// The decision, from the app's page colour (`page`) and, when it is not
  /// dark, the Settings app's page colour (`system`), both read in
  /// screenshots with the appearance set dark and read back dark. Not keyed
  /// on the iOS version or on the app's page alone, which would hide an app
  /// that forces light: the dark half is skipped only when the system's own
  /// screen is drawn light; a light app page on a system drawn dark, a page
  /// neither the light nor the dark page colour, and a system screen neither
  /// colour, all fail. Every message names the colours read.
  static func darkDecision(page: UInt32, system: UInt32?) -> DarkDecision {
    let near = { (a: UInt32, b: UInt32) in channelDiff(a, b) <= 2 }
    if near(page, Self.page[.dark]!) { return .measure }
    let read = "the app's page \(hex(page)) (light \(hex(Self.page[.light]!)), dark \(hex(Self.page[.dark]!))), "
      + "the Settings app's page \(system.map { hex($0) } ?? "not read") (light \(hex(systemPage[.light]!)), "
      + "dark \(hex(systemPage[.dark]!)))"
    guard near(page, Self.page[.light]!) else {
      return .fail("with the appearance set dark the app's page is neither light nor dark: \(read)")
    }
    guard let system else { return .fail("the system's appearance was not witnessed: \(read)") }
    if near(system, systemPage[.dark]!) {
      return .fail("the system draws dark and the app's page is light: the app does not follow it: \(read)")
    }
    if near(system, systemPage[.light]!) {
      return .skip(
        "V03 ios: dark mode not measured: the simulator's appearance was set dark and read back dark, and the system "
          + "itself is drawn light (the simulator's fault, not the app's): \(read)")
    }
    return .fail("the system's own screen is neither light nor dark: \(read)")
  }

  /// The Settings app's page colour, now: the pixel 2 points from its
  /// screen's left edge, half way down, where its grouped list leaves the
  /// page bare. Settings is launched, read and terminated; the app is
  /// opened again by the next `open`.
  private func systemPageColour() throws -> UInt32? {
    let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
    settings.launch()
    defer { settings.terminate() }
    guard settings.wait(for: .runningForeground, timeout: 10) else { return nil }
    usleep(2_000_000)
    let s = shot()
    return try s.at(Int(2 * s.scale), s.height / 2)
  }

  /// Waits for the app's page to show dark mode, the witness that the
  /// appearance took. If it does not, the system's own appearance is
  /// witnessed (the Settings app's page) and `darkDecision` decides: skip
  /// the dark half (what was measured in light before stands), or fail.
  /// Returns whether the page is dark.
  private func expectDark(file: StaticString = #filePath, line: UInt = #line) throws -> Bool {
    if expectPage(.dark, failing: false, file: file, line: line) { return true }
    let page = try pageColour(shot())
    let system = try systemPageColour()
    print("V03 ios dark not drawn in the app: page \(Self.hex(page)), Settings \(system.map { Self.hex($0) } ?? "not read")")
    switch Self.darkDecision(page: page, system: system) {
    case .measure: return true
    case .skip(let why): throw XCTSkip(why)
    case .fail(let why):
      XCTFail(why, file: file, line: line)
      return false
    }
  }

  /// The negative control of the light witness the VoiceOver walk uses
  /// (expectPage(.light)): with the appearance dark and the page drawn
  /// dark, it does not hold; with it light, it does. So a walk of an app
  /// drawn dark could not be transcribed as light.
  func testTheLightWitnessFailsOnAPageDrawnDark() throws {
    defer { restoreAppearance() }
    setAppearance(.dark)
    open("good-material")
    guard try expectDark() else { return }
    XCTAssertFalse(expectPage(.light, failing: false), "the light witness holds on a page drawn dark")
    setAppearance(.light)
    open("good-material")
    XCTAssertTrue(expectPage(.light), "the light witness holds on a page drawn light")
  }

  func testTheDarkDecisionOnMadeUpReadings() {
    let light: UInt32 = 0xFBF8FF, dark: UInt32 = 0x121318
    let systemLight: UInt32 = 0xF2F2F7, systemDark: UInt32 = 0x000000
    let cases: [(String, UInt32, UInt32?, String)] = [
      ("the app's page dark", dark, nil, "measure"),
      ("the app's page dark, within 2", 0x141518, systemDark, "measure"),
      ("the app's page light, the system drawn light", light, systemLight, "skip"),
      ("the app's page light, the system drawn light, within 2", 0xFAF8FE, 0xF1F2F6, "skip"),
      ("the app's page light, the system drawn dark (an app that forces light)", light, systemDark, "fail"),
      ("the app's page light, the system not read", light, nil, "fail"),
      ("the app's page light, the system neither colour", light, 0x808080, "fail"),
      ("the app's page neither colour, the system light", 0xFFFFFF, systemLight, "fail"),
      ("the app's page neither colour, the system dark", 0x000000, systemDark, "fail"),
      ("the app's page 3 off light, the system light", 0xF8F8FF, systemLight, "fail"),
    ]
    for (what, page, system, want) in cases {
      let got = Self.darkDecision(page: page, system: system)
      let kind: String
      let message: String
      switch got {
      case .measure: kind = "measure"; message = ""
      case .skip(let m): kind = "skip"; message = m
      case .fail(let m): kind = "fail"; message = m
      }
      XCTAssertEqual(kind, want, what)
      if kind != "measure" {
        XCTAssertTrue(message.contains(Self.hex(page)), "\(what): the message names the page read: \(message)")
        if let system { XCTAssertTrue(message.contains(Self.hex(system)), "\(what): it names the system read: \(message)") }
      }
    }
  }

  /// Puts the simulator's appearance back as it was when the test began,
  /// checks it reads back, and checks the app's page shows it.
  private func restoreAppearance(file: StaticString = #filePath, line: UInt = #line) {
    setAppearance(appearanceAtStart, file: file, line: line)
    changed = false
    guard Self.page[appearanceAtStart] != nil else {
      print("V03 ios appearance put back to \(Self.name(appearanceAtStart)); the page colour is not checked")
      return
    }
    open("good-material")
    expectPage(appearanceAtStart, file: file, line: line)
    print("V03 ios appearance put back to \(Self.name(appearanceAtStart))")
  }

  /// Runs `body` in light mode and then in dark, by the simulator's own
  /// appearance, then puts the appearance back.
  private func inEachMode(_ body: (String) throws -> Void) throws {
    defer { restoreAppearance() }
    for a in [XCUIDevice.Appearance.light, .dark] {
      setAppearance(a)
      try body(Self.name(a))
    }
  }

  /// The part of the screen the examples are drawn in.
  private func exampleRegion(_ s: Shot) -> CGRect {
    let heading = element(labelled: "Example").frame
    return s.px(CGRect(x: 0, y: heading.maxY, width: app.frame.width, height: 280))
  }

  /// Waits, at most 4 s, for two screenshots 400 ms apart that differ, by
  /// more than 2 in some channel, in no pixel of the example's region.
  /// Returns the last.
  private func settled(file: StaticString = #filePath, line: UInt = #line) throws -> Shot {
    var last = shot()
    for _ in 0..<10 {
      usleep(400_000)
      let next = shot()
      let n = try Self.changed(last, next, exampleRegion(next), over: 2)
      last = next
      if n == 0 { return last }
    }
    XCTFail("the screen did not settle", file: file, line: line)
    return last
  }

  /// Opens `slug` (a cold start) in the current appearance, checks the page
  /// shows it, and returns a settled screenshot; nil, after a failure, if
  /// the page does not show the mode, so that nothing is measured in the
  /// wrong one.
  private func openIn(_ slug: String, file: StaticString = #filePath, line: UInt = #line) throws -> Shot? {
    open(slug, file: file, line: line)
    if XCUIDevice.shared.appearance == .dark {
      guard try expectDark(file: file, line: line) else { return nil }
    } else {
      guard expectPage(XCUIDevice.shared.appearance, file: file, line: line) else { return nil }
    }
    return try settled(file: file, line: line)
  }

  /// The ways each pixel test puts its example in its mode: opened light,
  /// opened dark, opened light and turned dark while it runs, and turned
  /// back to light.
  enum When: String, CaseIterable {
    case light, dark, turnedDark = "turned dark", turnedBack = "turned back to light"
    var dark: Bool { self == .dark || self == .turnedDark }
  }

  /// Runs `body` with `slug` in each `When`, given a settled screenshot of
  /// the mode measured, then puts the appearance back.
  private func inEachWhen(_ slug: String, _ body: (When, Shot) throws -> Void) throws {
    defer { restoreAppearance() }
    for w in When.allCases {
      setAppearance(w == .dark ? .dark : .light)
      guard var s = try openIn(slug) else { continue }
      if w == .turnedDark || w == .turnedBack {
        setAppearance(.dark)
        guard try expectDark() else { continue }
        s = try settled()
      }
      if w == .turnedBack {
        setAppearance(.light)
        guard expectPage(.light) else { continue }
        s = try settled()
      }
      try body(w, s)
    }
  }

  // MARK: Measuring

  /// Measures the text element `part` of `slug` on its frame, logged;
  /// fails if no text was found.
  private func textOf(_ s: Shot, _ slug: String, _ w: When, _ part: String,
                      file: StaticString = #filePath, line: UInt = #line) throws -> Measure? {
    let m = try Self.textContrast(s, s.px(id(slug, part).frame))
    print("V03 ios \(slug) \(w.rawValue) \(part): text \(m.map { "\($0)" } ?? "none found")")
    XCTAssertNotNil(m, "\(slug) \(part): no text found", file: file, line: line)
    return m
  }

  /// Measures the title drawn in the tile `part` of `slug`, by its ink.
  private func tileTitle(_ s: Shot, _ slug: String, _ w: When, _ part: String, over: Int = 12,
                         file: StaticString = #filePath, line: UInt = #line) throws -> Measure? {
    let tile = id(slug, part).frame.insetBy(dx: 2, dy: 2)
    let m = try Self.inkBox(s, tile, over: over).flatMap { try Self.textContrast(s, $0, over: over) }
    print("V03 ios \(slug) \(w.rawValue) \(part) title: text \(m.map { "\($0)" } ?? "none found")")
    XCTAssertNotNil(m, "\(slug) \(part): no title found", file: file, line: line)
    return m
  }

  private func expectText(_ what: String, _ m: Measure?, file: StaticString = #filePath, line: UInt = #line) {
    guard let m else { return }
    XCTAssertGreaterThanOrEqual(m.lowest, 4.5, "1.4.3, 4.5:1 or more: \(what): \(m)", file: file, line: line)
  }

  private func expectTextFails(_ what: String, _ m: Measure?, file: StaticString = #filePath, line: UInt = #line) {
    guard let m else { return }
    XCTAssertLessThan(m.lowest, 4.5, "1.4.3, under 4.5:1: \(what): \(m)", file: file, line: line)
    XCTAssertGreaterThan(m.lowest, 1, "\(what) is drawn: \(m)", file: file, line: line)
  }

  /// A section's colour: 4 points above its text and 2 points right of the
  /// text's left edge.
  private func sectionColour(_ s: Shot, _ slug: String) throws -> UInt32 {
    let text = id(slug, "text").frame
    return try s.at(Int((text.minX + 2) * s.scale), Int((text.minY - 4) * s.scale))
  }

  func testGoodMaterialBothLinesInEveryMode() throws {
    let slug = "good-material"
    try inEachWhen(slug) { w, s in
      for part in ["status", "time"] { expectText(part, try textOf(s, slug, w, part)) }
    }
  }

  func testBadHardCodedTheFirstLineIsUnder4_5To1InDarkMode() throws {
    let slug = "bad-hard-coded"
    try inEachWhen(slug) { w, s in
      let status = try textOf(s, slug, w, "status")
      if w.dark { expectTextFails("status", status) } else { expectText("status", status) }
      if let status {
        XCTAssertLessThan(Self.luminance(status.colour), 0.02, "the line is dark in both modes: \(status)")
      }
      expectText("time", try textOf(s, slug, w, "time"))
    }
  }

  func testGoodCupertinoTheTileAndTheLineInEveryMode() throws {
    let slug = "good-cupertino"
    try inEachWhen(slug) { w, s in
      expectText("tile", try tileTitle(s, slug, w, "tile"))
      expectText("line", try textOf(s, slug, w, "line"))
    }
  }

  func testBadUnresolvedTheLineIsUnder4_5To1InDarkMode() throws {
    let slug = "bad-unresolved"
    try inEachWhen(slug) { w, s in
      let line = try textOf(s, slug, w, "line")
      if let line { XCTAssertLessThanOrEqual(Self.channelDiff(line.colour, 0x000000), 2, "label's light colour, black: \(line)") }
      if w.dark { expectTextFails("line", line) } else { expectText("line", line) }
      expectText("tile", try tileTitle(s, slug, w, "tile"))
    }
  }

  func testGoodTintedImageThePictureInEveryMode() throws {
    let slug = "good-tinted-image"
    try inEachWhen(slug) { w, s in
      let p = try Self.pictureContrast(s, s.px(id(slug, "picture").frame))
      print("V03 ios \(slug) \(w.rawValue) picture: \(p.map { "\($0)" } ?? "none found")")
      XCTAssertNotNil(p, "no picture found")
      if let p { XCTAssertGreaterThanOrEqual(p.lowest, 3, "1.4.11, 3:1 or more: the picture: \(p)") }
      expectText("file", try textOf(s, slug, w, "file"))
    }
  }

  func testBadImageThePictureIsUnder3To1InDarkMode() throws {
    let slug = "bad-image"
    try inEachWhen(slug) { w, s in
      let p = try Self.pictureContrast(s, s.px(id(slug, "picture").frame))
      print("V03 ios \(slug) \(w.rawValue) picture: \(p.map { "\($0)" } ?? "none found")")
      XCTAssertNotNil(p, "no picture found")
      if let p {
        XCTAssertLessThanOrEqual(Self.channelDiff(p.colour, 0x000000), 2, "the picture's own black: \(p)")
        if w.dark {
          XCTAssertLessThan(p.lowest, 3, "1.4.11, under 3:1: the picture: \(p)")
        } else {
          XCTAssertGreaterThanOrEqual(p.lowest, 3, "1.4.11, 3:1 or more: the picture: \(p)")
        }
      }
      expectText("file", try textOf(s, slug, w, "file"))
    }
  }

  func testGoodSectionThemeTheSectionFollowsTheMode() throws {
    let slug = "good-section-theme"
    try inEachWhen(slug) { w, s in
      let section = try sectionColour(s, slug)
      print("V03 ios \(slug) \(w.rawValue) section \(Self.hex(section))")
      XCTAssertEqual(Self.luminance(section) < 0.05, w.dark, "the section is \(Self.hex(section))")
      let text = try textOf(s, slug, w, "text")
      if let text { XCTAssertLessThanOrEqual(Self.channelDiff(text.under, section), 2, "measured on the section: \(text)") }
      expectText("text", text)
      let tile = try tileTitle(s, slug, w, "tile")
      if let tile { XCTAssertLessThanOrEqual(Self.channelDiff(tile.under, section), 2, "measured on the section: \(tile)") }
      expectText("tile", tile)
    }
  }

  func testBadForcedLightTheSectionStaysLight() throws {
    let slug = "bad-forced-light"
    try inEachWhen(slug) { w, s in
      let section = try sectionColour(s, slug)
      print("V03 ios \(slug) \(w.rawValue) section \(Self.hex(section))")
      XCTAssertGreaterThan(Self.luminance(section), 0.8, "the section is light: \(Self.hex(section))")
      let text = try textOf(s, slug, w, "text")
      if let text { XCTAssertLessThanOrEqual(Self.channelDiff(text.under, section), 2, "measured on the section: \(text)") }
      expectText("text", text)
    }
  }

  func testBadHalfThemeTheTileIsWhiteOnTheLightSectionInDarkMode() throws {
    let slug = "bad-half-theme"
    try inEachWhen(slug) { w, s in
      let section = try sectionColour(s, slug)
      XCTAssertGreaterThan(Self.luminance(section), 0.8, "the section is light: \(Self.hex(section))")
      let tile = try tileTitle(s, slug, w, "tile", over: 2)
      if let tile {
        XCTAssertLessThanOrEqual(Self.channelDiff(tile.under, section), 2, "measured on the section: \(tile)")
        if w.dark {
          XCTAssertLessThanOrEqual(Self.channelDiff(tile.colour, 0xFFFFFF), 2, "label's dark colour, white: \(tile)")
        }
      }
      if w.dark { expectTextFails("tile", tile) } else { expectText("tile", tile) }
      expectText("text", try textOf(s, slug, w, "text"))
    }
  }

  // MARK: VoiceOver

  // What VoiceOver says for each example, from the top of the screen to its
  // end: its title as a heading, the screen's lines and the "Example"
  // heading, then the example's parts. A colour is not spoken: each bad
  // example is expected to read as its good counterpart. Predicted from the
  // tree (each text its words, the image its label and "Image", as S02's
  // walks read an image), and read exactly so by the first walk, 2026-11-28
  // (docs/evidence/V03/voiceover-ios.md).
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

  static let backup = ["Your files are backed up.", "Last backup: today"]
  static let wifi = ["Wi-Fi", "Connected to Home."]
  static let file = ["Uploaded Image", "report.pdf"]
  static let section = ["Teal section", "Wi-Fi"]

  static let speech: [Speech] = [
    Speech(slug: "good-material", screen: screenStops("good-material"), content: backup),
    Speech(slug: "good-cupertino", screen: screenStops("good-cupertino"), content: wifi),
    Speech(slug: "good-tinted-image", screen: screenStops("good-tinted-image"), content: file),
    Speech(slug: "good-section-theme", screen: screenStops("good-section-theme"), content: section),
    Speech(slug: "bad-hard-coded", screen: screenStops("bad-hard-coded"), content: backup),
    Speech(slug: "bad-unresolved", screen: screenStops("bad-unresolved"), content: wifi),
    Speech(slug: "bad-image", screen: screenStops("bad-image"), content: file),
    Speech(slug: "bad-forced-light", screen: screenStops("bad-forced-light"), content: ["Teal section"]),
    Speech(slug: "bad-half-theme", screen: screenStops("bad-half-theme"), content: section),
  ]

  func testExpectedUtterancesAreShortEnough() {
    // Every example is walked, once.
    XCTAssertEqual(Self.speech.map { $0.slug }.sorted(), Self.screens.keys.sorted())
    for example in Self.speech {
      for utterance in example.screen + example.content {
        XCTAssertLessThan(utterance.count, 64, "\(example.slug): \"\(utterance)\" is longer than VoiceOver's service returns")
      }
    }
  }

  func testTheJudgeRefusesALongExpectedUtterance() {
    let long = Speech(slug: "bad-forced-light", screen: Self.screenStops("bad-forced-light"),
                      content: [String(repeating: "x", count: 64)])
    XCTAssertFalse(V03Walk.judge(long.screen + long.content, reachedEnd: true, long).isEmpty)
    var title = Self.screenStops("bad-forced-light")
    title[0] = String(repeating: "y", count: 70)
    let longTitle = Speech(slug: "bad-forced-light", screen: title, content: ["Teal section"])
    XCTAssertFalse(V03Walk.judge(longTitle.screen + longTitle.content, reachedEnd: true, longTitle).isEmpty)
  }

  func testTheJudgeTiesAWalkToItsScreen() {
    // Made-up walks of bad-image: the judge must refuse another example's
    // screen, a missing, empty or wrong title, description or defect, and
    // a wrong, missing, extra or swapped stop.
    let bad = Self.speech.first { $0.slug == "bad-image" }!
    let good = Self.speech.first { $0.slug == "good-tinted-image" }!
    let right = bad.screen + bad.content
    let cases: [(String, [String], Bool, Bool)] = [
      ("the whole screen", right, true, true),
      ("the walk did not reach the end", right, false, false),
      ("its good counterpart's screen", good.screen + bad.content, true, false),
      ("no title", Array(bad.screen.dropFirst()) + bad.content, true, false),
      ("an empty title", [""] + bad.screen.dropFirst() + bad.content, true, false),
      ("no defect", [bad.screen[0], bad.screen[1], bad.screen[3]] + bad.content, true, false),
      ("the defect in other words", [bad.screen[0], bad.screen[1], "Defect: none.", bad.screen[3]] + bad.content, true, false),
      ("no stops before the heading", ["Example Heading"] + bad.content, true, false),
      ("the picture with no role", bad.screen + ["Uploaded", "report.pdf"], true, false),
      ("the picture missing", bad.screen + ["report.pdf"], true, false),
      ("the two swapped", bad.screen + ["report.pdf", "Uploaded Image"], true, false),
      ("a stop after the end", right + ["Extra"], true, false),
      ("a stop read twice", bad.screen + ["Uploaded Image", "Uploaded Image", "report.pdf"], true, false),
      ("nothing after the heading", bad.screen, true, false),
    ]
    for (what, stops, reachedEnd, ok) in cases {
      XCTAssertEqual(V03Walk.judge(stops, reachedEnd: reachedEnd, bad).isEmpty, ok, what)
    }
  }

  func testTheCollectorFailsADuplicateStopAndAnUnwitnessedEnd() {
    // Made-up walks of good-section-theme's screen. `moves` is what each
    // move forward reads, `back` and `again` what the end's witness reads.
    let example = Self.speech.first { $0.slug == "good-section-theme" }!
    let walk = example.screen + example.content
    func run(_ moves: [String], back: String, again: String) -> V03Walk.Result {
      var i = 0
      return V03Walk.collect(
        next: { defer { i += 1 }; return i < moves.count ? moves[i] : moves.last! },
        back: { back }, forward: { again })
    }
    let last = walk.last!, before = walk[walk.count - 2]
    let cases: [(String, V03Walk.Result, Bool)] = [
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
      ("a walk that runs out of moves", V03Walk.collect(max: 3, next: { "x\(Int.random(in: 0..<1_000_000))" }, back: { "" }, forward: { "" }), false),
    ]
    for (what, result, whole) in cases {
      XCTAssertEqual(result.reachedEnd && result.problem == nil, whole, "\(what): \(result)")
    }
    // The whole walk keeps every stop once, and a judged walk of it is right.
    let right = run(walk + [last, last], back: before, again: last)
    XCTAssertEqual(right.stops, walk)
    XCTAssertEqual(V03Walk.judge(right.stops, reachedEnd: right.reachedEnd, example), [])
    // The duplicate title is kept, and the judge would fail it as well.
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
    try v03VoiceOverOffBaseline(voiceOver)
    // The walks are made in light mode, set and read back, each example's
    // page witnessed light (#FBF8FF, expectPage) before it is walked, and the
    // appearance put back and checked however the walks end.
    setAppearance(.light)
    defer { restoreAppearance() }
    for example in Self.speech {
      open(example.slug)
      guard expectPage(.light) else { continue }
      let walk = try V03Walk.walk(voiceOver)
      let problems = (walk.problem.map { [$0] } ?? []) + V03Walk.judge(walk.stops, reachedEnd: walk.reachedEnd, example)
      let heading = walk.stops.map(VoiceOverWalk.normalized).lastIndex(of: "Example Heading")
      let shown = problems.isEmpty
        ? Array(walk.stops[(heading! + 1)...]).map(VoiceOverWalk.normalized)
        : walk.stops.map { $0.debugDescription }
      print("V03VO \(example.slug) | \(shown.joined(separator: " / "))")
      for p in problems { XCTFail("\(example.slug): \(p)") }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}

/// V03's VoiceOver walk: S16Walk (S16LanguagePagePartsUITests.swift),
/// copied whole as V12's V12Walk is, with V03's judge and V12's
/// VoiceOver state handling (V03VoiceOverState.withOn). From the top of the
/// screen to its end, keeping each utterance as the service gave it, and
/// judging how it ended. C03Walk, shared, is not used.
///
/// A move that reads the same words as the stop before it is one of two
/// things: the cursor did not move, at the last element, or a second
/// element read alike (or speech the service gave again while nothing new
/// was said, as `currentSpeech()` does). The words cannot tell them apart,
/// so the collector does not count a repeat as the end by itself:
///
/// - A repeat followed by a different utterance is a stop read twice in a
///   row mid-screen, and the walk fails ("a duplicate stop"); it is never
///   dropped. No V03 screen has two neighbouring elements that read alike,
///   so a real screen never needs one.
/// - Two repeats in a row end the walk only with a witness that the cursor
///   is on the last element: one move back must read the stop before the
///   last, and one move forward again the last. A second element that
///   reads like the last, or speech given again with the cursor elsewhere,
///   reads something else there, and the walk fails ("the end is not
///   shown"). What the witness cannot show: that the move forward from the
///   last element did not go past it to an element the service reads with
///   no speech; that case is the no-speech error, handled as
///   VoiceOverWalk.forward does (afterNoSpeech), which records it as a stop.
/// - A walk that runs out of moves is not at its end.
enum V03Walk {
  struct Result: Equatable {
    var stops: [String]
    var reachedEnd: Bool
    /// Why the walk is not a whole walk to the end, or nil.
    var problem: String?
  }

  /// Collects a walk from `next` (one move forward, its raw utterance),
  /// with `back` and `forward` (one move back, one move forward, each its
  /// raw utterance) as the end's witness; at most `max` moves.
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

  /// What is wrong with a walk of `example`; empty when it is right. The
  /// walk must have reached the end; its stops up to and including the
  /// last "Example" heading must be exactly the example's screen stops,
  /// which ties it to this example's screen; and the stops after it
  /// exactly the example's content, each normalized. An expected utterance
  /// of 64 characters or more is refused: the service returns no more.
  static func judge(_ stops: [String], reachedEnd: Bool, _ example: V03DarkLightThemesUITests.Speech) -> [String] {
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
  /// Switches VoiceOver on, walks to the end of the screen (collect), and
  /// puts back the state it found, checked (V03VoiceOverState.withOn): a
  /// failed restore fails the walk, whether the walk itself passed or not.
  /// A move with no speech is handled as VoiceOverWalk.forward does
  /// (afterNoSpeech).
  @available(iOS 27.0, *)
  static func walk(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    try V03VoiceOverState.withOn(voiceOver) { try walkOn(voiceOver) }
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
