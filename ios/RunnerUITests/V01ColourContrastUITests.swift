// L3 (tree and pixels) and L4 (VoiceOver) for V01 Colour contrast on iOS.
// Spec: docs/specs/V01-colour-contrast.md.
//
// The tree. XCUITest gives each element's type, label, value, and whether
// it is selected; it cannot read traits, so it cannot tell a radio button
// from a button, a heading from other text, or a group from a list. What
// it shows of a choice is `isSelected`, and of the checkbox its value.
//
// The pixels. Every contrast is read from XCUIScreen screenshots, drawn
// into an sRGB buffer (as V14FocusIndicatorsUITests does), never from the
// theme, with the three measures of the widget tests
// (test/techniques/v01_colour_contrast_test.dart: _textContrast, _edge,
// _marks), step for step, at the simulator's own pixel ratio (3 on the
// iPhone 17). Light and dark are the simulator's own appearance
// (XCUIDevice.appearance): each test checks the app's page colour shows the
// mode took before it reads, and puts the appearance back, and checks that,
// at its end and again in tearDown. A dark half is skipped only on the
// witness, outside the app, that the system itself drew light (the Settings
// app's background) while the appearance read back dark (inEachMode).
//
// What differs from the widget tests, and why:
//
// - A text's box. The widget tests measure on the text's paragraph
//   rectangle. XCUITest gives a rectangle only for an element: a text that
//   is an element of its own ("We reply within two days.", "Harbour") is
//   measured on its element's frame, which is its paragraph's. A text
//   inside a control (a field's label or hint, a tile's title, a button's
//   text) has no element of its own, so its box is its ink: the smallest
//   rectangle holding every pixel of a search area that differs by more
//   than 12 in some channel from the area's commonest colour (inkBox). The
//   search areas are placed from the control's frame, by the geometry read
//   from the probe screenshots (docs/evidence/probes/v01/), each one
//   holding that text and nothing else drawn: no edge, no other text. The
//   text measure itself is unchanged: the colours round the text are the
//   pixels 6 above and 6 below the box. The ink's rectangle is grown by 2
//   pixels, as the spec's section 6 says, to take in the faint
//   anti-aliased pixels just outside it. The box is found at rest and kept
//   for every other state of the same control (focused, checked, chosen),
//   after checking the control's frame did not move, as the other layers
//   do: a state's overlay changes the area's commonest colour, and a text
//   cursor in it would be taken into the box.
// - The commonest text pixel, on a tie, is the colour met first, columns
//   left to right and each from the top, as the widget tests' reduce does.
// - bad-colour-only's "nothing else drawn": the widget tests leave out the
//   title's paragraph grown by 2 pixels; here the ink box (already grown by
//   2 pixels) grown by 2 points more, as the ink box is tighter than a
//   paragraph.
// - A control's parts. The checkbox's box and the radio buttons' rings have
//   no element; their place is the probe's geometry, from the tile's
//   frame: the checkbox's centre 44 points left of the tile's right edge,
//   a radio button's centre 36 points right of the tile's left edge. Each
//   edge walk checks its first pixel is the page's colour and fails
//   otherwise.
// - States. Keyboard focus is reached with Tab (XCUIElement.typeKey, no
//   modifier: keys with a modifier were unreliable on CI's iOS 26.5).
//   XCUITest does not see Flutter's keyboard focus: a text field's focus is
//   shown by its `hasKeyboardFocus`, and any other control's by what Tab
//   drew, the control's frame changed outside the text measured in it and
//   every other control's not. Each focus is shown gone again: after the
//   next Tab (after the last control, one more Tab) the control's frame is
//   as it was at rest. A focused field's text
//   cursor blinks, which does not settle: each text measured while a field
//   has focus is measured in two screenshots 600 ms apart (more than the
//   cursor's 500 ms half period), each held to the threshold, and the two
//   must agree. A held press cannot be measured:
//   XCUIElement.press(forDuration:) returns only after the finger is
//   lifted, and nothing can take a screenshot while it is down. Hover
//   cannot be: XCUITest has no pointer on iOS. good-selection's radio
//   buttons are one Tab stop (RadioGroup): Tab reaches Week, the chosen
//   one, and the next Tab goes to Back, so Day and Month are not measured
//   with focus. A field's focus is shown absent at rest, before the Tabs;
//   a control's drawn focus is shown not to be taken for another's (the
//   witness of a control Tab did not reach fails on the same screenshot).
//   The checkbox checked and a choice moved to Day are each shown by the
//   tree changing, the checkbox's value "0" to "1" and Week alone selected
//   to Day alone, before the capture; the checkbox also by its fill, the
//   interior of its box one colour other than the page's at three spots
//   the check mark does not cross (checkboxFill), which is not what the
//   edge and marks measures read. A tap on the "Example" heading, beside
//   the controls, comes first, and must leave the tree as it was and,
//   for the checkbox, show no fill: the no-op regression. Each is put
//   back by a tap, and checked back; every test opens its example by a
//   cold start, which begins from rest. A field's hint or placeholder is
//   measured only with the field empty (its value "") at rest.
// - Each witness's decision is a function, tested on made-up screenshots
//   and readings in which the state is absent (testTheStateWitnessesCanFail
//   and testTheDarkHalfDecision): a light page for dark (an app forced
//   light), focus drawn on another control or only in the measured text,
//   an unchecked box whose outline and empty centre the edge and marks
//   measures would pass, and a field that is not empty.
// - Settling. A screenshot is measured once two screenshots 400 ms apart
//   differ, by more than 2 in some channel, in no more than 0.5% of the
//   example's region (a blinking cursor is less), so that a ripple or a
//   transition fading out is waited for.
//
// Each assertion names the criterion whose threshold it applies: 1.4.3,
// 4.5:1 (no text here is large, and none is in an inactive control);
// 1.4.11, 3:1; 1.4.1, a lightness difference of 3:1.
import XCTest

final class V01ColourContrastUITests: XCTestCase, TechniqueUITest {
  static let technique = "V01"
  let app = XCUIApplication()

  /// The simulator's appearance when the test began.
  private var appearanceAtStart: XCUIDevice.Appearance = .unspecified
  /// The appearance this test set and has not yet put back.
  private var mode: XCUIDevice.Appearance?

  override func setUp() {
    super.setUp()
    continueAfterFailure = true
    appearanceAtStart = XCUIDevice.shared.appearance
    print("V01 ios appearance at the start: \(Self.name(appearanceAtStart))")
  }

  override func tearDown() {
    // A test that failed half way still leaves the simulator as it was.
    if mode != nil { restoreAppearance() }
    XCTAssertEqual(XCUIDevice.shared.appearance, appearanceAtStart, "the simulator's appearance is back")
    super.tearDown()
  }

  /// Each example's title and the lines above its "Example" heading, as
  /// the screen shows them (ExampleScreen in lib/app/screens.dart).
  static let screens: [String: [String]] = [
    "good-material": ["Material form at the theme's defaults", "Good example for Colour contrast. Material."],
    "good-cupertino": ["Cupertino field with stronger greys", "Good example for Colour contrast. Cupertino."],
    "good-caption": ["Caption on a bar of its own", "Good example for Colour contrast. Material."],
    "good-selection": ["Choice shown by a shape", "Good example for Colour contrast. Material."],
    "bad-cupertino-placeholder": [
      "Default Cupertino placeholder", "Bad example for Colour contrast. Cupertino.",
      "Defect: The placeholder is too faint to read.",
    ],
    "bad-caption": [
      "Caption straight on the picture", "Bad example for Colour contrast. Material.",
      "Defect: The caption fades into the pale part of the picture.",
    ],
    "bad-colour-only": [
      "Choice shown by colour alone", "Bad example for Colour contrast. Material.",
      "Defect: The chosen view differs from the others only by colour.",
    ],
    "bad-faint-edge": [
      "Field with a faint edge", "Bad example for Colour contrast. Material.",
      "Defect: The field's edge is too faint to see where it is.",
    ],
  ]

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: element(labelled: Self.screens[slug]![0]), settle: 1_000_000, file: file, line: line)
  }

  private func id(_ slug: String, _ part: String) -> XCUIElement { element("v01-\(slug)-\(part)") }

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

  private static func seen(_ type: XCUIElement.ElementType, _ label: String, _ id: String = "") -> Seen {
    Seen(type: type, label: label, identifier: id)
  }

  /// What XCUITest shows of each example after its heading (the probe's
  /// dump). A Flutter checkbox is a switch to XCUITest (FL-035), and a
  /// radio button a button. The Material field's hint is not in its label,
  /// value, or placeholder; the Cupertino field's placeholder is in its
  /// label, after a line break.
  static let tree: [String: [Seen]] = [
    "good-material": [
      seen(.staticText, "We reply within two days."),
      seen(.textField, "Email", "v01-good-material-email"),
      seen(.switch, "Send me updates", "v01-good-material-updates"),
      seen(.button, "Send", "v01-good-material-send"),
    ],
    "good-cupertino": [
      seen(.textField, "Email\nRequired", "v01-good-cupertino-email"),
      seen(.button, "Send", "v01-good-cupertino-send"),
    ],
    "good-caption": [seen(.staticText, "Harbour")],
    // The line above the radio buttons is the label of an element that
    // holds them.
    "good-selection": [
      seen(.other, "Calendar view"),
      seen(.button, "Day", "v01-good-selection-day"),
      seen(.button, "Week", "v01-good-selection-week"),
      seen(.button, "Month", "v01-good-selection-month"),
    ],
    "bad-cupertino-placeholder": [seen(.textField, "Email\nRequired", "v01-bad-cupertino-placeholder-email")],
    "bad-caption": [seen(.staticText, "Harbour")],
    "bad-colour-only": [
      seen(.staticText, "Calendar view"),
      seen(.button, "Day", "v01-bad-colour-only-day"),
      seen(.button, "Week", "v01-bad-colour-only-week"),
      seen(.button, "Month", "v01-bad-colour-only-month"),
    ],
    "bad-faint-edge": [seen(.textField, "Email", "v01-bad-faint-edge-email")],
  ]

  func testEachExampleHasItsElements() {
    for (slug, expected) in Self.tree.sorted(by: { $0.key < $1.key }) {
      open(slug)
      let got = exampleElements()
      print("V01 ios tree \(slug): \(got)")
      XCTAssertEqual(got, expected, slug)
    }
    open("good-material")
    XCTAssertEqual(id("good-material", "email").value as? String, "")
    XCTAssertEqual(id("good-material", "email").placeholderValue ?? "", "")
    XCTAssertEqual(id("good-material", "updates").value as? String, "0")
  }

  /// Waits up to 5 seconds for `slug`'s chosen view to be `chosen` alone,
  /// as XCUITest shows it (isSelected).
  private func expectChosen(_ slug: String, _ chosen: String, file: StaticString = #filePath, line: UInt = #line) {
    let views = ["day", "week", "month"]
    func selected() -> [Bool] { views.map { id(slug, $0).isSelected } }
    let want = views.map { $0 == chosen }
    let deadline = Date().addingTimeInterval(5)
    while selected() != want && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(selected(), want, "\(slug): \(chosen) alone selected", file: file, line: line)
  }

  /// The views of `slug` XCUITest shows selected.
  private func selectedViews(_ slug: String) -> [String] {
    ["day", "week", "month"].filter { id(slug, $0).isSelected }
  }

  /// The no-op regression for a choice: a tap on the "Example" heading,
  /// beside the tiles, must move nothing; after 1 s, Week alone is still
  /// selected, so the witness of a choice moved to Day (expectChosen) would
  /// fail on it.
  private func expectANoOpTapMovesNothing(
    _ slug: String, _ tag: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    element(labelled: "Example").tap()
    usleep(1_000_000)
    let got = selectedViews(slug)
    print("V01 ios \(tag) after a tap beside the tiles: selected \(got)")
    XCTAssertEqual(got, ["week"], "\(tag) regression: a tap beside the tiles moved the choice", file: file, line: line)
  }

  func testATapOnDayMovesTheChoice() {
    // In bad-colour-only the state reaches the tree; its defect is what is
    // drawn (the pixel tests).
    for slug in ["good-selection", "bad-colour-only"] {
      open(slug)
      expectChosen(slug, "week")
      expectANoOpTapMovesNothing(slug, slug)
      id(slug, "day").tap()
      expectChosen(slug, "day")
      id(slug, "week").tap()
      expectChosen(slug, "week")
    }
  }

  // MARK: Pixels

  struct Shot {
    let width: Int
    let height: Int
    let data: [UInt8]
    /// Pixels per point.
    let scale: CGFloat

    /// The colour at (x, y). Off the screenshot it records a failure and
    /// gives black: an array read at a column past the right edge would give
    /// the next row's pixel, measured as if it were the control's.
    func at(_ x: Int, _ y: Int) -> UInt32 {
      guard contains(x, y) else {
        V01ColourContrastUITests.offShot("pixel (\(x), \(y)) is not on the \(width) by \(height) screenshot")
        return 0
      }
      let o = (y * width + x) * 4
      return UInt32(data[o]) << 16 | UInt32(data[o + 1]) << 8 | UInt32(data[o + 2])
    }

    func contains(_ x: Int, _ y: Int) -> Bool { x >= 0 && y >= 0 && x < width && y < height }

    /// The pixel bounds of `r` (in pixels): left and top rounded down,
    /// right and bottom up; nil, with a failure recorded, if it is empty or
    /// not wholly on the screenshot. Never clipped to what is on it: a
    /// region clipped to nothing would count nothing changed, and one
    /// clipped in part would measure less than it names.
    func bounds(_ r: CGRect, _ what: String) -> (l: Int, t: Int, r: Int, b: Int)? {
      guard r.minX.isFinite, r.minY.isFinite, r.maxX.isFinite, r.maxY.isFinite else {
        V01ColourContrastUITests.offShot("\(what) \(r): not a region")
        return nil
      }
      let l = Int(r.minX.rounded(.down)), t = Int(r.minY.rounded(.down))
      let rt = Int(r.maxX.rounded(.up)), b = Int(r.maxY.rounded(.up))
      guard rt > l, b > t else {
        V01ColourContrastUITests.offShot("\(what) \(r): empty")
        return nil
      }
      guard l >= 0, t >= 0, rt <= width, b <= height else {
        V01ColourContrastUITests.offShot("\(what) \(r): not wholly on the \(width) by \(height) screenshot")
        return nil
      }
      return (l, t, rt, b)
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

  private static func luminance(_ c: UInt32) -> Double {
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

  /// A pixel read or a region off the screenshot: a failure, never a
  /// colour or a count that could pass.
  static func offShot(_ why: String) {
    XCTFail("\(offShotTag)\(why)")
  }
  static let offShotTag = "V01 pixels: "

  /// Runs `body`, expecting it to record the off-shot failure (offShot),
  /// and only that: XCTExpectFailure matches every issue by default, so an
  /// assertion inside it would be swallowed too. Any other failure in
  /// `body` is recorded as usual, and `body` recording no off-shot failure
  /// fails (the expectation is strict). Returns `body`'s value, to be
  /// asserted outside.
  static func offShotOnly<T>(_ what: String, _ body: () -> T) -> T {
    let options = XCTExpectedFailure.Options()
    options.issueMatcher = { $0.compactDescription.contains(offShotTag) }
    var out: T?
    XCTExpectFailure(what, options: options) { out = body() }
    return out!
  }
  private static func fixed(_ v: Double) -> String { String(format: "%.2f", v) }

  /// The pixels of `region` (in pixels), outside every rectangle of
  /// `excluding`, that differ by more than `over` in some channel between
  /// two screenshots.
  /// -1, with a failure recorded, if the screenshots differ in size or
  /// the region is not wholly on them: -1 is neither "unchanged" nor
  /// "drawn".
  static func changed(
    _ a: Shot, _ b: Shot, _ region: CGRect, over: Int = 12, excluding: [CGRect] = []
  ) -> Int {
    guard a.width == b.width, a.height == b.height else {
      offShot("screenshots of different sizes: \(a.width) by \(a.height) and \(b.width) by \(b.height)")
      return -1
    }
    guard let (l, t, r, bt) = a.bounds(region, "the region compared") else { return -1 }
    var n = 0
    for y in t..<bt {
      for x in l..<r where channelDiff(a.at(x, y), b.at(x, y)) > over {
        let p = CGPoint(x: CGFloat(x) + 0.5, y: CGFloat(y) + 0.5)
        if !excluding.contains(where: { $0.contains(p) }) { n += 1 }
      }
    }
    return n
  }

  /// What the text measure found.
  struct TextMeasure: CustomStringConvertible {
    /// The text's colour: the commonest colour of its pixels.
    let colour: UInt32
    /// The lowest contrast of `colour` against what is above or below the
    /// text in any column the text is in, and that colour.
    let lowest: Double
    let under: UInt32
    /// Pixels that differ from what is round the text, and how many of them
    /// are exactly `colour`.
    let textPixels: Int
    let core: Int
    var description: String {
      "text \(V01ColourContrastUITests.hex(colour)), lowest \(V01ColourContrastUITests.fixed(lowest)):1 over "
        + "\(V01ColourContrastUITests.hex(under)) (\(core) of \(textPixels) pixels the text colour)"
    }
  }

  /// The text measure (the spec, section 6, item 1; the widget tests'
  /// _textContrast, step for step). `box` is the text's box in pixels. For
  /// each column the colours round the text are the pixels 6 above the box
  /// and 6 below it; a pixel of the box that differs from both by more than
  /// 12 in some channel is a text pixel; the text's colour is the commonest
  /// text pixel; and the contrast is the lowest, over every column with a
  /// pixel of exactly that colour, of the text's colour against either
  /// colour round it there. Nil if the box holds 20 text pixels or fewer;
  /// nil, with a failure recorded, if it or the rows round it are not wholly
  /// on the screenshot.
  static func textContrast(_ s: Shot, _ box: CGRect) -> TextMeasure? {
    let l = Int(box.minX.rounded(.down)), r = Int(box.maxX.rounded(.up)) - 1
    let t = Int(box.minY.rounded(.down)), b = Int(box.maxY.rounded(.up)) - 1
    let above = t - 6, below = b + 6
    guard s.bounds(
      CGRect(x: l, y: above, width: r + 1 - l, height: below + 1 - above), "the text box \(box) with the rows round it")
      != nil, l <= r, t <= b
    else { return nil }
    var counts: [UInt32: Int] = [:]
    // The colours in the order they were first met, for the tie rule.
    var order: [UInt32] = []
    var textPixels = 0
    for x in l...r {
      let up = s.at(x, above), down = s.at(x, below)
      for y in t...b {
        let c = s.at(x, y)
        if channelDiff(c, up) > 12 && channelDiff(c, down) > 12 {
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
      guard (t...b).contains(where: { s.at(x, $0) == colour }) else { continue }
      for c in [s.at(x, above), s.at(x, below)] {
        let q = ratio(colour, c)
        if q < lowest { lowest = q; under = c }
      }
    }
    return TextMeasure(colour: colour, lowest: lowest, under: under, textPixels: textPixels, core: most)
  }

  /// A text's box when it has no element of its own: the smallest rectangle
  /// (in pixels) holding every pixel of `area` (in points) that differs by
  /// more than 12 in some channel from the area's commonest colour, grown by
  /// 2 pixels (the spec, section 6). Nil if there is none; nil, with a
  /// failure recorded, if the area is not wholly on the screenshot.
  static func inkBox(_ s: Shot, _ area: CGRect) -> CGRect? {
    guard let (l, t, r, b) = s.bounds(s.px(area), "the area searched for ink") else { return nil }
    var counts: [UInt32: Int] = [:]
    for y in t..<b { for x in l..<r { counts[s.at(x, y), default: 0] += 1 } }
    var ground: UInt32 = 0, most = -1
    for (c, n) in counts where n > most || (n == most && c < ground) { ground = c; most = n }
    var minX = Int.max, minY = Int.max, maxX = -1, maxY = -1
    for y in t..<b {
      for x in l..<r where channelDiff(s.at(x, y), ground) > 12 {
        minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
      }
    }
    guard maxX >= 0 else { return nil }
    return CGRect(x: minX - 2, y: minY - 2, width: maxX - minX + 5, height: maxY - minY + 5)
  }

  /// What the edge measure found.
  struct Edge: CustomStringConvertible {
    let start: UInt32, edge: UInt32, end: UInt32
    /// The edge against where the walk began (outside the control) and
    /// against where it ended (inside).
    var outside: Double { V01ColourContrastUITests.ratio(edge, start) }
    var inside: Double { V01ColourContrastUITests.ratio(edge, end) }
    var description: String {
      "edge \(V01ColourContrastUITests.hex(edge)): \(V01ColourContrastUITests.fixed(outside)):1 against "
        + "\(V01ColourContrastUITests.hex(start)), \(V01ColourContrastUITests.fixed(inside)):1 against "
        + V01ColourContrastUITests.hex(end)
    }
  }

  /// The edge measure (section 6, item 2; the widget tests' _edge): from
  /// the pixel (x0, y0), outside the control, `steps` pixels in the
  /// direction (dx, dy); the edge is the pixel on the way that contrasts
  /// most with the first, and it is taken against the first and against
  /// the last.
  /// Off the screenshot, or not a straight walk of a step or more: a
  /// failure recorded, and an edge of black on black (1:1).
  static func edge(_ s: Shot, _ x0: Int, _ y0: Int, _ dx: Int, _ dy: Int, _ steps: Int) -> Edge {
    let none = Edge(start: 0, edge: 0, end: 0)
    guard steps >= 1, abs(dx) + abs(dy) == 1 else {
      offShot("an edge walk of \(steps) steps by (\(dx), \(dy))")
      return none
    }
    // A straight walk: its first and last pixels on the screenshot, every one between is.
    let x1 = x0 + dx * steps, y1 = y0 + dy * steps
    guard s.bounds(
      CGRect(x: min(x0, x1), y: min(y0, y1), width: abs(x1 - x0) + 1, height: abs(y1 - y0) + 1),
      "the edge walk from (\(x0), \(y0))") != nil
    else { return none }
    let start = s.at(x0, y0)
    var edge = start
    for i in 1...steps {
      let c = s.at(x0 + dx * i, y0 + dy * i)
      if ratio(c, start) > ratio(edge, start) { edge = c }
    }
    return Edge(start: start, edge: edge, end: s.at(x0 + dx * steps, y0 + dy * steps))
  }

  /// The pixels of `area` (in pixels) that are 3:1 or more against
  /// `against`: the marks a control draws there (section 6, item 3).
  /// -1, with a failure recorded, if the area is not wholly on the
  /// screenshot.
  static func marks(_ s: Shot, _ area: CGRect, _ against: UInt32) -> Int {
    guard let (l, t, r, b) = s.bounds(area, "the area searched for marks") else { return -1 }
    var n = 0
    for y in t..<b {
      for x in l..<r where ratio(s.at(x, y), against) >= 3 {
        n += 1
      }
    }
    return n
  }

  // MARK: Light and dark

  /// The app's page colour (the scaffold's, `surface`) in each mode, as
  /// the widget tests and the probe measured it.
  private static let page: [XCUIDevice.Appearance: UInt32] = [.light: V01DarkHalf.lightPage, .dark: V01DarkHalf.darkPage]

  private static func name(_ a: XCUIDevice.Appearance) -> String {
    switch a {
    case .light: return "light"
    case .dark: return "dark"
    default: return "unspecified (\(a.rawValue))"
    }
  }

  /// The page's colour in `s`: the pixel 2 points from the screen's left
  /// edge, level with the "Example" heading, where nothing is drawn.
  private func pageColour(_ s: Shot) -> UInt32 {
    let heading = element(labelled: "Example").frame
    return s.at(Int(2 * s.scale), Int(heading.midY * s.scale))
  }

  /// Sets the simulator's appearance, waits, at most 10 s, for it to read
  /// back, and 2 s more for the system to draw it. The setting reading back
  /// does not show the app was given it (it read back while the app stayed
  /// light, on a simulator that drew no dark mode at all): `expectPage` is
  /// the witness.
  private func setAppearance(_ a: XCUIDevice.Appearance, file: StaticString = #filePath, line: UInt = #line) {
    XCUIDevice.shared.appearance = a
    let deadline = Date().addingTimeInterval(10)
    while XCUIDevice.shared.appearance != a && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(XCUIDevice.shared.appearance, a, "the simulator's appearance took", file: file, line: line)
    usleep(2_000_000)
  }

  /// Waits, at most 10 s, for the app's page to be the colour of
  /// `appearance`; fails, and returns false, if it is not.
  @discardableResult
  private func expectPage(_ appearance: XCUIDevice.Appearance, file: StaticString = #filePath, line: UInt = #line) -> Bool {
    var s = shot()
    guard let want = Self.page[appearance] else { return true }
    let deadline = Date().addingTimeInterval(10)
    while !Self.pageShows(appearance, pageColour(s)) && Date() < deadline {
      usleep(300_000)
      s = shot()
    }
    let got = pageColour(s)
    print("V01 ios page in \(Self.name(appearance)): \(Self.hex(got))")
    XCTAssertTrue(
      Self.pageShows(appearance, got),
      "the app's page is \(Self.hex(got)), not \(Self.name(appearance))'s \(Self.hex(want))", file: file, line: line)
    return Self.pageShows(appearance, got)
  }

  /// The mode's witness in the app: the page's colour is within 2 in every
  /// channel of `appearance`'s page colour. False for an appearance with no
  /// page colour, so an app forced light fails it for dark.
  static func pageShows(_ appearance: XCUIDevice.Appearance, _ colour: UInt32) -> Bool {
    guard let want = page[appearance] else { return false }
    return channelDiff(colour, want) <= 2
  }

  /// Puts the simulator's appearance back as it was when the test began,
  /// checks it reads back, and checks the app's page shows it.
  private func restoreAppearance(file: StaticString = #filePath, line: UInt = #line) {
    setAppearance(appearanceAtStart, file: file, line: line)
    mode = nil
    guard Self.page[appearanceAtStart] != nil else {
      print("V01 ios appearance put back to \(Self.name(appearanceAtStart)); the page colour is not checked")
      return
    }
    open("good-material")
    expectPage(appearanceAtStart, file: file, line: line)
    print("V01 ios appearance put back to \(Self.name(appearanceAtStart))")
  }

  /// Runs `body` in light mode and then in dark, by the simulator's own
  /// appearance, then puts the appearance back. `body` is given the mode's
  /// name; it opens its example with `openIn`.
  ///
  /// Dark mode does not always take. In pull request 223's first CI run, on
  /// iOS 26.5, `XCUIDevice.appearance` read back dark and every app page
  /// stayed light (#FBF8FF), in every test; on the local simulator dark was
  /// drawn on iOS 27.0 on 2026-11-28, and after the runtime became iOS 27.2
  /// it was not, the appearance again reading back dark (the evidence run of
  /// 2026-12-03); in both the Settings app was drawn light too. So before
  /// the dark half the app is opened and its page read without asserting,
  /// and V01DarkHalf.decide rules on it. A dark page is measured. A light
  /// page is skipped only when the system itself is witnessed not drawing
  /// dark though the appearance reads back dark: the Settings app,
  /// launched, has a light background (systemBackground). Any other light
  /// page fails: the system draws dark and the app does not follow, or the
  /// system's drawing is not witnessed. A page of any other colour fails.
  /// The skip comes after the light half has been measured and asserted (a
  /// failure already recorded still fails it), and its message gives the
  /// colours read. Where dark is drawn, the dark half runs, and its witness
  /// fails a page that later is not dark.
  private func inEachMode(_ body: (String) -> Void) throws {
    for a in [XCUIDevice.Appearance.light, .dark] {
      // Set before the appearance changes, so that tearDown puts it back
      // even if the test stops while it is being set.
      mode = a
      setAppearance(a)
      if a == .dark {
        let page = pageBefore(.dark)
        let readBack = XCUIDevice.shared.appearance
        // Settings is read only when the page is not dark: it takes the
        // app out of the foreground, and a dark page needs no witness.
        let settings = V01DarkHalf.isDarkPage(page) ? nil : systemBackground()
        switch V01DarkHalf.decide(readBackDark: readBack == .dark, page: page, settings: settings) {
        case .measure:
          break
        case .skip(let why):
          restoreAppearance()
          throw XCTSkip(why)
        case .fail(let why):
          XCTFail(why)
          restoreAppearance()
          return
        }
      }
      body(Self.name(a))
    }
    restoreAppearance()
  }

  /// The app's page, opened on `good-material`, once it shows `appearance`
  /// or after 10 s; asserts nothing.
  private func pageBefore(_ appearance: XCUIDevice.Appearance) -> UInt32 {
    open("good-material")
    var got = pageColour(shot())
    guard let want = Self.page[appearance] else { return got }
    let deadline = Date().addingTimeInterval(10)
    while Self.channelDiff(got, want) > 2 && Date() < deadline {
      usleep(300_000)
      got = pageColour(shot())
    }
    print("V01 ios page before the \(Self.name(appearance)) half: \(Self.hex(got))")
    return got
  }

  /// The system's own drawing of the appearance, outside the app: the
  /// Settings app is launched, and its background read (V01DarkHalf
  /// .background) once it is dark or after 5 s, then Settings is closed.
  /// Nil if Settings did not come to the foreground or its background was
  /// not one colour.
  private func systemBackground() -> UInt32? {
    let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
    settings.launch()
    defer { settings.terminate() }
    guard settings.wait(for: .runningForeground, timeout: 10) else {
      print("V01 ios Settings did not come to the foreground")
      return nil
    }
    usleep(1_500_000)
    var got = V01DarkHalf.background(shot())
    let deadline = Date().addingTimeInterval(5)
    while V01DarkHalf.system(got) != .dark && Date() < deadline {
      usleep(300_000)
      got = V01DarkHalf.background(shot())
    }
    print("V01 ios Settings' background: \(got.map(Self.hex) ?? "not one colour")")
    return got
  }

  func testTheDarkHalfDecision() {
    // Made-up readings: whether the appearance read back dark, the app's
    // page, and the Settings app's background (nil: not read). Only the
    // system drawing light while the appearance reads back dark skips.
    let light = V01DarkHalf.lightPage, dark = V01DarkHalf.darkPage
    let settingsLight: UInt32 = 0xF2F2F7, settingsDark: UInt32 = 0x000000
    func kind(_ d: V01DarkHalf.Decision) -> String {
      switch d {
      case .measure: return "measure"
      case .skip: return "skip"
      case .fail: return "fail"
      }
    }
    let cases: [(String, Bool, UInt32, UInt32?, String)] = [
      ("a dark page, Settings not read", true, dark, nil, "measure"),
      ("a dark page, the system drawing light", true, dark, settingsLight, "measure"),
      ("a page within 2 of dark", true, 0x131418, nil, "measure"),
      ("the system dark and the app light", true, light, settingsDark, "fail"),
      ("the system within 2 of dark and the app light", true, light, 0x010102, "fail"),
      ("the system light though the appearance reads back dark", true, light, settingsLight, "skip"),
      ("a page within 2 of light, the system within 2 of light", true, 0xFAF8FF, 0xF1F2F6, "skip"),
      ("the system white, not Settings' page in either mode", true, light, 0xFFFFFF, "fail"),
      ("the system Settings' dark grey rows, not its page", true, light, 0x1C1C1E, "fail"),
      ("the system light, the appearance not read back dark", false, light, settingsLight, "fail"),
      ("Settings not read", true, light, nil, "fail"),
      ("Settings a middle grey", true, light, 0x808080, "fail"),
      ("an unexpected page, the system light", true, 0x808080, settingsLight, "fail"),
      ("an unexpected page, white, the system dark", true, 0xFFFFFF, settingsDark, "fail"),
      ("an unexpected page, black, Settings not read", true, 0x000000, nil, "fail"),
    ]
    for (what, readBackDark, page, settings, want) in cases {
      let got = V01DarkHalf.decide(readBackDark: readBackDark, page: page, settings: settings)
      XCTAssertEqual(kind(got), want, "\(what): \(got)")
    }
    // The skip's reason gives the colours read.
    if case .skip(let why) = V01DarkHalf.decide(readBackDark: true, page: 0xFAF8FF, settings: settingsLight) {
      XCTAssertTrue(why.contains("#FAF8FF") && why.contains("#F2F2F7"), why)
    } else {
      XCTFail("the system light, the appearance read back dark, the app light: not a skip")
    }
    if case .fail(let why) = V01DarkHalf.decide(readBackDark: true, page: 0x808080, settings: settingsLight) {
      XCTAssertTrue(why.contains("#808080") && why.contains("#F2F2F7"), why)
    } else {
      XCTFail("an unexpected page: not a failure")
    }
    // The system's drawing, by Settings' page colour in each mode (V03's).
    let systems: [(UInt32?, V01DarkHalf.System)] = [
      (0x000000, .dark), (0x020202, .dark), (0xF2F2F7, .light), (0xF0F4F5, .light),
      (0x1C1C1E, .unknown), (0xFFFFFF, .unknown), (0x808080, .unknown), (nil, .unknown),
    ]
    for (c, want) in systems {
      XCTAssertEqual(V01DarkHalf.system(c), want, c.map(Self.hex) ?? "nil")
    }
    // The witness's pixel: 2 points from the left edge, half way down.
    func made(_ fill: UInt32, _ paint: [(Int, Int, UInt32)] = [], scale: CGFloat = 1) -> Shot {
      let w = 30, h = 40
      var data = [UInt8](repeating: 0, count: w * h * 4)
      func put(_ x: Int, _ y: Int, _ c: UInt32) {
        let o = (y * w + x) * 4
        data[o] = UInt8((c >> 16) & 255); data[o + 1] = UInt8((c >> 8) & 255); data[o + 2] = UInt8(c & 255)
      }
      for y in 0..<h { for x in 0..<w { put(x, y, fill) } }
      for (x, y, c) in paint { put(x, y, c) }
      return Shot(width: w, height: h, data: data, scale: scale)
    }
    XCTAssertEqual(V01DarkHalf.background(made(0xF2F2F7)), 0xF2F2F7)
    XCTAssertEqual(V01DarkHalf.background(made(0x000000)), 0x000000)
    XCTAssertEqual(V01DarkHalf.background(made(0xF2F2F7, [(2, 20, 0x000000)])), 0x000000, "the pixel at (2, 20)")
    XCTAssertEqual(V01DarkHalf.background(made(0xF2F2F7, [(6, 20, 0x000000)], scale: 3)), 0x000000, "at scale 3, (6, 20)")
    XCTAssertEqual(V01DarkHalf.background(made(0xF2F2F7, [(3, 20, 0x000000)])), 0xF2F2F7, "a pixel beside it")
  }

  /// A made-up screenshot, `w` by `h` pixels of `fill`, with each rectangle
  /// (in pixels) of `rects` painted its colour.
  static func madeShot(
    _ w: Int, _ h: Int, _ fill: UInt32, _ rects: [(CGRect, UInt32)] = [], scale: CGFloat = 1
  ) -> Shot {
    var data = [UInt8](repeating: 0, count: w * h * 4)
    func put(_ x: Int, _ y: Int, _ c: UInt32) {
      let o = (y * w + x) * 4
      data[o] = UInt8((c >> 16) & 255); data[o + 1] = UInt8((c >> 8) & 255); data[o + 2] = UInt8(c & 255)
    }
    for y in 0..<h { for x in 0..<w { put(x, y, fill) } }
    for (r, c) in rects {
      for y in Int(r.minY)..<Int(r.maxY) { for x in Int(r.minX)..<Int(r.maxX) { put(x, y, c) } }
    }
    return Shot(width: w, height: h, data: data, scale: scale)
  }

  func testTheStateWitnessesCanFail() {
    // Each witness on made-up input in which its state is absent.
    let light = V01DarkHalf.lightPage, dark = V01DarkHalf.darkPage

    // The mode: the app's page. An app forced light shows the light page
    // with the appearance dark, which fails dark's witness; with the
    // system drawing dark, the dark half fails (testTheDarkHalfDecision).
    let pages: [(String, XCUIDevice.Appearance, UInt32, Bool)] = [
      ("light, the light page", .light, light, true),
      ("dark, the dark page", .dark, dark, true),
      ("dark, within 2 of the dark page", .dark, 0x131418, true),
      ("dark, an app forced light", .dark, light, false),
      ("light, an app forced dark", .light, dark, false),
      ("dark, a page of another colour", .dark, 0x808080, false),
      ("dark, 3 from the dark page", .dark, 0x151318, false),
      ("unspecified, the light page", .unspecified, light, false),
    ]
    for (what, appearance, colour, want) in pages {
      XCTAssertEqual(Self.pageShows(appearance, colour), want, what)
    }
    if case .fail = V01DarkHalf.decide(readBackDark: true, page: light, settings: V01DarkHalf.settingsDark) {
    } else {
      XCTFail("an app forced light, the system drawing dark: the dark half is not failed")
    }

    // Focus drawn by Tab: a 50 point target, another control beside it, and
    // the target's measured text, 30 by 10 pixels, excluded.
    let target = CGRect(x: 0, y: 0, width: 50, height: 50), other = CGRect(x: 60, y: 0, width: 50, height: 50)
    let textBox = CGRect(x: 10, y: 10, width: 30, height: 10)
    let rest = Self.madeShot(120, 60, light)
    let grey: UInt32 = 0x808080
    func focus(_ rects: [CGRect]) -> FocusWitness {
      Self.focusWitness(
        rest: rest, now: Self.madeShot(120, 60, light, rects.map { ($0, grey) }), target: target,
        excluding: [textBox], others: [other])
    }
    let focusCases: [(String, [CGRect], Bool)] = [
      ("focus drawn on the target", [target], true),
      ("nothing drawn", [], false),
      ("focus drawn on another control only", [other], false),
      ("focus drawn on the target and another control", [target, other], false),
      ("only the measured text changed", [textBox], false),
      ("1000 pixels or fewer changed outside the text", [CGRect(x: 0, y: 30, width: 50, height: 20)], false),
    ]
    for (what, rects, want) in focusCases {
      let w = focus(rects)
      XCTAssertEqual(w.holds, want, "\(what): \(w)")
    }
    // Focus gone: the target as at rest, and not with focus still drawn.
    XCTAssertTrue(Self.backAtRest(rest: rest, now: rest, target))
    XCTAssertFalse(Self.backAtRest(rest: rest, now: Self.madeShot(120, 60, light, [(target, grey)]), target))
    XCTAssertFalse(
      Self.backAtRest(rest: rest, now: Self.madeShot(120, 60, light, [(CGRect(x: 49, y: 49, width: 1, height: 1), grey)]), target),
      "one pixel still drawn")

    // The checkbox, centre (25, 20), its box 18 by 18 pixels from (16, 11).
    // Unchecked: a 2 pixel outline (#46464F, as measured) round the page.
    // Checked: filled #515B92 with a white mark.
    let centre = CGPoint(x: 25, y: 20), outline: UInt32 = 0x46464F, fillColour: UInt32 = 0x515B92
    let unchecked = Self.madeShot(50, 40, light, [
      (CGRect(x: 16, y: 11, width: 18, height: 2), outline), (CGRect(x: 16, y: 27, width: 18, height: 2), outline),
      (CGRect(x: 16, y: 11, width: 2, height: 18), outline), (CGRect(x: 32, y: 11, width: 2, height: 18), outline),
    ])
    let mark = CGRect(x: 22, y: 22, width: 6, height: 2)
    let checked = Self.madeShot(50, 40, light, [(CGRect(x: 16, y: 11, width: 18, height: 18), fillColour), (mark, 0xFFFFFF)])
    // The finding: on the unchecked box (a missed or no-op tap) the edge
    // walk takes the outline for the fill, and the marks measure counts the
    // empty centre as a mark, so both measures pass.
    let walk = Self.edge(unchecked, 44, 20, -1, 0, 22)
    XCTAssertEqual(Self.hex(walk.edge), Self.hex(outline))
    XCTAssertGreaterThanOrEqual(walk.outside, Self.nonText1411, "\(walk)")
    XCTAssertGreaterThan(Self.marks(unchecked, CGRect(x: 20, y: 15, width: 10, height: 10), walk.edge), 30)
    // The fill witness fails it.
    XCTAssertNil(Self.checkboxFill(unchecked, centre: centre, page: light), "unchecked: the outline round the page")
    XCTAssertNil(Self.checkboxFill(Self.madeShot(50, 40, light), centre: centre, page: light), "nothing drawn")
    XCTAssertEqual(Self.checkboxFill(checked, centre: centre, page: light), fillColour, "checked")
    // Spots off the screen: a failure recorded, not "no fill", which would
    // pass the unchecked box's witness.
    let offFill = Self.offShotOnly("the spots off the screen are a failure") {
      Self.checkboxFill(checked, centre: CGPoint(x: 75, y: 60), page: light)
    }
    XCTAssertNil(offFill, "the spots off the screen")
    let wholeBox = CGRect(x: 16, y: 11, width: 18, height: 18)
    let markOnASpot = Self.madeShot(50, 40, light, [(wholeBox, fillColour), (CGRect(x: 19, y: 14, width: 2, height: 2), 0xFFFFFF)])
    XCTAssertNil(Self.checkboxFill(markOnASpot, centre: centre, page: light), "a spot not the fill's colour")
    let nearPage = Self.madeShot(50, 40, light, [(wholeBox, 0xF5F2F9)])
    XCTAssertNil(Self.checkboxFill(nearPage, centre: centre, page: light), "a fill within 12 of the page")

    // A field's hint or placeholder: shown only with the field empty.
    let values: [(String, Any?, Bool)] = [
      ("empty", "", true), ("text typed", "a", false), ("the placeholder's words as its value", "Required", false),
      ("no value", nil, false),
    ]
    for (what, value, want) in values {
      XCTAssertEqual(Self.isEmptyField(value), want, what)
    }
  }

  /// Opens `slug` in the current mode, checks the page shows the mode, and
  /// returns a screenshot once the example has stopped changing; nil, after
  /// a failure, if the page does not show the mode, so that nothing is
  /// measured in the wrong one.
  private func openIn(_ slug: String, file: StaticString = #filePath, line: UInt = #line) -> Shot? {
    open(slug, file: file, line: line)
    guard expectPage(mode ?? appearanceAtStart, file: file, line: line) else { return nil }
    return settled()
  }

  /// The part of the screen the examples are drawn in.
  private func exampleRegion(_ s: Shot) -> CGRect {
    let heading = element(labelled: "Example").frame
    return s.px(CGRect(x: 0, y: heading.maxY, width: app.frame.width, height: 280))
  }

  /// Waits, at most 4 s, for two screenshots 400 ms apart that differ, by
  /// more than 2 in some channel, in no more than 0.5% of the example's
  /// region. Returns the last.
  private func settled(file: StaticString = #filePath, line: UInt = #line) -> Shot {
    var last = shot()
    for _ in 0..<10 {
      usleep(400_000)
      let next = shot()
      let area = exampleRegion(next)
      let n = Self.changed(last, next, area, over: 2)
      last = next
      if Double(n) <= Double(area.width * area.height) * 0.005 { return last }
    }
    XCTFail("the screen did not settle", file: file, line: line)
    return last
  }

  // MARK: Measuring

  /// 1.4.3's threshold for text that is not large: no text here is large.
  private static let text143 = 4.5
  /// 1.4.11's threshold for a component's boundary, mark, or state.
  private static let nonText1411 = 3.0
  /// 1.4.1's lightness difference that counts as a means besides hue.
  private static let lightness141 = 3.0

  /// Measures a text and logs it: `box` in pixels, nil when no box was
  /// found. Fails if the text was not found; with `meets143`, fails if it
  /// is under 1.4.3's 4.5:1.
  @discardableResult
  private func text(
    _ tag: String, _ what: String, _ s: Shot, _ box: CGRect?, meets143: Bool = false,
    file: StaticString = #filePath, line: UInt = #line
  ) -> TextMeasure? {
    guard let box, let m = Self.textContrast(s, box) else {
      XCTFail("\(tag) \"\(what)\": no text found (box \(String(describing: box)))", file: file, line: line)
      return nil
    }
    print("V01 ios \(tag) \"\(what)\": \(m)")
    if meets143 {
      XCTAssertGreaterThanOrEqual(
        m.lowest, Self.text143, "\(tag) \"\(what)\": 1.4.3 needs 4.5:1; \(m)", file: file, line: line)
    }
    return m
  }

  /// A text measured while a field has focus, whose cursor blinks and so
  /// never settles: measured in `first` and in a screenshot 600 ms later
  /// (more than the cursor's 500 ms half period), each held to 1.4.3's
  /// 4.5:1, and the two must agree on the text's colour and its ratio.
  private func textWhileCursorBlinks(
    _ tag: String, _ what: String, _ first: Shot, _ box: CGRect?,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    let a = text("\(tag) (1 of 2)", what, first, box, meets143: true, file: file, line: line)
    usleep(600_000)
    let b = text("\(tag) (2 of 2)", what, shot(), box, meets143: true, file: file, line: line)
    guard let a, let b else { return }
    XCTAssertEqual(Self.hex(a.colour), Self.hex(b.colour), "\(tag) \"\(what)\": the two samples' colour", file: file, line: line)
    XCTAssertEqual(a.lowest, b.lowest, accuracy: 0.01, "\(tag) \"\(what)\": the two samples' ratio", file: file, line: line)
  }

  /// Fails unless `e`'s frame is still `frame`: a box found at rest is kept
  /// for another state only if its control did not move.
  private func expectStill(
    _ tag: String, _ e: XCUIElement, _ frame: CGRect, file: StaticString = #filePath, line: UInt = #line
  ) {
    XCTAssertEqual(e.frame, frame, "\(tag): \(e.identifier) moved since rest", file: file, line: line)
  }

  /// A text that is an element of its own: its frame is its paragraph.
  private func frameBox(_ s: Shot, _ e: XCUIElement) -> CGRect { s.px(e.frame) }

  /// The edge measure from (x, y) in points, `steps` points in the
  /// direction (dx, dy), logged; fails if the walk does not start on the
  /// page's colour.
  private func edge(
    _ tag: String, _ what: String, _ s: Shot, page: UInt32, _ x: CGFloat, _ y: CGFloat, _ dx: Int, _ dy: Int,
    _ points: CGFloat, file: StaticString = #filePath, line: UInt = #line
  ) -> Edge {
    let e = Self.edge(s, Int(x * s.scale), Int(y * s.scale), dx, dy, Int(points * s.scale))
    print("V01 ios \(tag) \(what): \(e)")
    XCTAssertLessThanOrEqual(
      Self.channelDiff(e.start, page), 2,
      "\(tag) \(what): the walk started on \(Self.hex(e.start)), not the page \(Self.hex(page))", file: file, line: line)
    return e
  }

  // Where each text is looked for, from the probe's screenshots, in points
  // from the control's frame. Each holds its text and nothing else drawn.

  /// A Material field's floating label: on the field's top edge, in the
  /// gap the edge leaves for it (12 to 52 points from the field's left).
  private static func floatingLabelArea(_ field: CGRect) -> CGRect {
    CGRect(x: field.minX + 14, y: field.minY - 8, width: 36, height: 16)
  }

  /// A field's hint or placeholder: inside its edge, below the label.
  private static func insideArea(_ field: CGRect) -> CGRect { field.insetBy(dx: 8, dy: 8) }

  /// The label "Email" above a Cupertino field.
  private static func labelAboveArea(_ field: CGRect) -> CGRect {
    CGRect(x: field.minX, y: field.minY - 24, width: 60, height: 20)
  }

  /// A button's text: inside its outline or fill.
  private static func buttonTextArea(_ button: CGRect) -> CGRect { button.insetBy(dx: 6, dy: 12) }

  /// A tile's title, right of a leading radio button (none in
  /// bad-colour-only, whose tiles are measured from their own left).
  private static func titleArea(_ tile: CGRect, leading: CGFloat) -> CGRect {
    CGRect(x: tile.minX + leading, y: tile.minY + 6, width: 120, height: tile.height - 12)
  }

  /// The checkbox tile's title, left of the trailing checkbox.
  private static func checkboxTitleArea(_ tile: CGRect) -> CGRect {
    CGRect(x: tile.minX + 6, y: tile.minY + 6, width: tile.width - 72, height: tile.height - 12)
  }

  /// The checkbox's centre: 44 points left of its tile's right edge.
  private static func checkboxCentre(_ tile: CGRect) -> CGPoint { CGPoint(x: tile.maxX - 44, y: tile.midY) }

  /// A radio button's centre: 36 points right of its tile's left edge.
  private static func radioCentre(_ tile: CGRect) -> CGPoint { CGPoint(x: tile.minX + 36, y: tile.midY) }

  /// Three spots inside the checkbox's 18 point box, in points from its
  /// centre, that Material's check mark does not cross (its stroke runs
  /// from (-6.3, -0.9) to (-1.8, 3.6) to (6.3, -4.5); each spot is 3 points
  /// or more from it): top left, bottom left, bottom right.
  static let fillSpots: [CGPoint] = [CGPoint(x: -5, y: -5), CGPoint(x: -5, y: 5), CGPoint(x: 5, y: 5)]

  /// The witness that the checkbox is checked, other than what the edge and
  /// marks measures read: its interior filled. Every pixel of the three
  /// 1 point squares at `fillSpots` from `centre` (in points) is within 2
  /// in every channel of the first, and that colour differs from `page` by
  /// more than 12 in some channel; returns it, or nil. Unchecked, the
  /// interior is the page's colour, and the edge walk would take the
  /// outline for the fill and the marks measure the empty centre for a
  /// mark.
  static func checkboxFill(_ s: Shot, centre: CGPoint, page: UInt32) -> UInt32? {
    var colour: UInt32?
    for o in fillSpots {
      let r = s.px(CGRect(x: centre.x + o.x - 0.5, y: centre.y + o.y - 0.5, width: 1, height: 1))
      // Off the screenshot is a failure, not "no fill": nil alone would
      // pass the unchecked box's witness.
      guard let (l, t, rt, b) = s.bounds(r, "a spot inside the checkbox") else { return nil }
      for y in t..<b {
        for x in l..<rt {
          let c = s.at(x, y)
          if let colour {
            if channelDiff(c, colour) > 2 { return nil }
          } else {
            colour = c
          }
        }
      }
    }
    guard let colour, channelDiff(colour, page) > 12 else { return nil }
    return colour
  }

  /// The witness that a field's hint or placeholder is shown: the field is
  /// empty, its value "" (a Flutter text field's value is its text; the
  /// hint and placeholder are not in it).
  static func isEmptyField(_ value: Any?) -> Bool { (value as? String) == "" }

  /// Fails unless the field `e` is empty (isEmptyField).
  private func expectEmpty(_ tag: String, _ e: XCUIElement, file: StaticString = #filePath, line: UInt = #line) {
    XCTAssertTrue(
      Self.isEmptyField(e.value), "\(tag): \(e.identifier) is not empty (\(String(describing: e.value))), so its "
        + "hint or placeholder is not shown", file: file, line: line)
  }

  // MARK: Focus

  private func tab() {
    app.typeKey(XCUIKeyboardKey.tab.rawValue, modifierFlags: [])
    usleep(700_000)
  }

  private func hasKeyboardFocus(_ e: XCUIElement) -> Bool {
    (e.value(forKey: "hasKeyboardFocus") as? Bool) ?? false
  }

  /// Waits, at most 5 s, for the text field `e` to have keyboard focus.
  private func expectKeyboardFocus(_ e: XCUIElement, _ on: Bool = true, file: StaticString = #filePath, line: UInt = #line) {
    let deadline = Date().addingTimeInterval(5)
    while hasKeyboardFocus(e) != on && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(hasKeyboardFocus(e), on, "\(e.identifier) has keyboard focus: \(on)", file: file, line: line)
  }

  /// The witness that Tab put focus on `target`: in `now`, against the
  /// example at rest, `target`'s frame changed in more than 1000 pixels
  /// outside `excluding` (the boxes of the texts measured in it, so that
  /// the witness is not the pixels measured) and none of `others`' frames
  /// changed at all.
  private func expectFocusDrawn(
    _ tag: String, on target: XCUIElement, excluding: [CGRect] = [], others: [XCUIElement], rest: Shot, now: Shot,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    let w = Self.focusWitness(rest: rest, now: now, target: target.frame, excluding: excluding, others: others.map(\.frame))
    print("V01 ios \(tag) focus on \(target.label.debugDescription): \(w)")
    XCTAssertGreaterThan(w.drawn, 1000, "\(tag): Tab drew nothing on \(target.label)", file: file, line: line)
    XCTAssertEqual(w.elsewhere, others.map { _ in 0 }, "\(tag): Tab changed another control", file: file, line: line)
  }

  /// The regression for the focus witness on real screenshots: with focus
  /// on another control, `target`'s witness must fail.
  private func expectFocusNotOn(
    _ tag: String, _ target: XCUIElement, excluding: [CGRect] = [], others: [XCUIElement], rest: Shot, now: Shot,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    let w = Self.focusWitness(rest: rest, now: now, target: target.frame, excluding: excluding, others: others.map(\.frame))
    print("V01 ios \(tag) the witness of focus on \(target.label.debugDescription), focus elsewhere: \(w)")
    XCTAssertFalse(
      w.holds, "\(tag) regression: focus on another control is taken for focus on \(target.label); \(w)",
      file: file, line: line)
  }

  /// What the focus witness found: the pixels of the target's frame that
  /// changed from rest outside the texts measured in it, and of each other
  /// control's frame.
  struct FocusWitness: CustomStringConvertible {
    let drawn: Int
    let elsewhere: [Int]
    /// Focus is on the target: more than 1000 of its pixels changed outside
    /// its texts, and no other control's pixel changed.
    var holds: Bool { drawn > 1000 && elsewhere.allSatisfy { $0 == 0 } }
    var description: String { "\(drawn) pixels changed outside its texts; elsewhere \(elsewhere)" }
  }

  /// The focus witness (expectFocusDrawn): `target` and `others` are frames
  /// in points, `excluding` the measured texts' boxes in pixels.
  static func focusWitness(
    rest: Shot, now: Shot, target: CGRect, excluding: [CGRect] = [], others: [CGRect]
  ) -> FocusWitness {
    FocusWitness(
      drawn: changed(rest, now, now.px(target), excluding: excluding),
      elsewhere: others.map { changed(rest, now, now.px($0)) })
  }

  /// The witness that focus left a control: no pixel of its frame (in
  /// points) differs from rest.
  static func backAtRest(rest: Shot, now: Shot, _ frame: CGRect) -> Bool { changed(rest, now, now.px(frame)) == 0 }

  /// The witness that focus left `target`: in `now`, its frame is as it
  /// was at rest.
  private func expectFocusGone(
    _ tag: String, from target: XCUIElement, rest: Shot, now: Shot, file: StaticString = #filePath, line: UInt = #line
  ) {
    let left = Self.changed(rest, now, now.px(target.frame))
    print("V01 ios \(tag) focus gone from \(target.label.debugDescription): \(left) pixels differ from rest")
    XCTAssertTrue(
      Self.backAtRest(rest: rest, now: now, target.frame), "\(tag): \(target.label) is not back as it was at rest",
      file: file, line: line)
  }

  // MARK: Tests

  /// A made-up screenshot, 180 by 120, white, with a block of #767676
  /// (4.54:1) at 60 to 120 across and 45 to 72 down. Moved past each edge,
  /// every pixel read, text measure, ink search, edge walk, mark count, and
  /// comparison records a failure and gives nothing that could pass: no
  /// region is clipped to what is on the screenshot.
  func testPixelReadsOffTheScreenshotFail() {
    let w = 180, h = 120
    let block = CGRect(x: 60, y: 45, width: 60, height: 27)
    let s = Self.madeShot(w, h, 0xFFFFFF, [(block, 0x767676)])
    let b = Self.madeShot(w, h, 0xFFFFFF, [(block, 0x767676), (CGRect(x: 10, y: 10, width: 1, height: 1), 0)])
    // On the screenshot: the measures as before, no failure.
    XCTAssertEqual(Self.textContrast(s, block)?.lowest ?? 0, 4.54, accuracy: 0.01)
    XCTAssertEqual(Self.marks(s, block, 0xFFFFFF), 60 * 27)
    XCTAssertEqual(Self.changed(s, b, CGRect(x: 0, y: 0, width: w, height: h), over: 2), 1)
    XCTAssertEqual(Self.hex(Self.edge(s, 30, 40, 0, 1, 10).edge), "#FFFFFF")
    XCTAssertNotNil(Self.inkBox(s, CGRect(x: 50, y: 35, width: 80, height: 47)))
    // Each case must record the off-shot failure, and only that
    // (offShotOnly), and give nothing that could pass, asserted outside the
    // expected failure: a read past the right edge without the check would
    // give the next row's white, record nothing, and fail both.
    func fails<T>(_ what: String, _ body: () -> T) -> T { Self.offShotOnly(what, body) }
    for (x, y) in [(-1, 10), (w, 10), (10, -1), (10, h), (w + 5, 0)] {
      XCTAssertEqual(fails("pixel (\(x), \(y))") { s.at(x, y) }, 0, "pixel (\(x), \(y))")
    }
    let textBoxes: [(String, CGRect)] = [
      ("wholly past the right edge", block.offsetBy(dx: CGFloat(w), dy: 0)),
      ("across the right edge", CGRect(x: w - 20, y: 45, width: 40, height: 27)),
      ("past the left edge", CGRect(x: -40, y: 45, width: 39, height: 27)),
      ("its row above off the top", CGRect(x: 60, y: 3, width: 60, height: 27)),
      ("its row below off the bottom", CGRect(x: 60, y: 90, width: 60, height: h - 93)),
      ("wholly below", block.offsetBy(dx: 0, dy: CGFloat(h))),
      ("empty", CGRect(x: 60, y: 45, width: 0, height: 27)),
    ]
    for (name, box) in textBoxes {
      XCTAssertNil(fails("text box \(name)") { Self.textContrast(s, box) }, name)
    }
    let walks: [(String, Int, Int, Int, Int)] = [
      ("ends past the right", w - 3, 50, 1, 0), ("starts past the right", w + 2, 50, -1, 0),
      ("ends past the left", 3, 50, -1, 0), ("starts past the left", -2, 50, 1, 0),
      ("ends past the top", 30, 3, 0, -1), ("starts past the top", 30, -2, 0, 1),
      ("ends past the bottom", 30, h - 3, 0, 1), ("starts past the bottom", 30, h + 2, 0, -1),
    ]
    for (name, x, y, dx, dy) in walks {
      XCTAssertEqual(fails("edge walk \(name)") { Self.edge(s, x, y, dx, dy, 6) }.outside, 1, name)
    }
    XCTAssertEqual(fails("a walk of no steps") { Self.edge(s, 30, 6, 0, 1, 0) }.outside, 1)
    XCTAssertEqual(fails("a diagonal walk") { Self.edge(s, 30, 6, 1, 1, 6) }.outside, 1)
    let across: [(String, CGRect)] = [
      ("right", CGRect(x: 170, y: 10, width: 11, height: 10)), ("left", CGRect(x: -1, y: 10, width: 6, height: 10)),
      ("top", CGRect(x: 10, y: -1, width: 10, height: 6)), ("bottom", CGRect(x: 10, y: 115, width: 10, height: 6)),
      ("wholly below", CGRect(x: 10, y: 130, width: 10, height: 10)), ("empty", CGRect(x: 10, y: 10, width: 10, height: 0)),
    ]
    for (name, r) in across {
      XCTAssertEqual(fails("marks \(name)") { Self.marks(s, r, 0xFFFFFF) }, -1, name)
      XCTAssertNil(fails("inkBox \(name)") { Self.inkBox(s, r) }, name)
      // -1 is neither "unchanged" (backAtRest) nor "drawn" (the focus witness).
      XCTAssertEqual(fails("changed \(name)") { Self.changed(s, b, r) }, -1, name)
      XCTAssertFalse(fails("backAtRest \(name)") { Self.backAtRest(rest: s, now: b, r) }, name)
      XCTAssertFalse(fails("focus witness \(name)") { Self.focusWitness(rest: s, now: b, target: r, others: []).holds }, name)
      XCTAssertFalse(
        fails("focus witness elsewhere \(name)") {
          Self.focusWitness(rest: s, now: Self.madeShot(w, h, 0), target: CGRect(x: 0, y: 0, width: 60, height: 60), others: [r]).holds
        }, name)
    }
    let small = Self.madeShot(w - 3, h, 0xFFFFFF)
    XCTAssertEqual(fails("two sizes") { Self.changed(s, small, CGRect(x: 0, y: 0, width: 5, height: 5)) }, -1)
  }

  func testContrastRatioIsWCAGs() {
    XCTAssertEqual(Self.ratio(0x000000, 0xFFFFFF), 21, accuracy: 0.01)
    XCTAssertEqual(Self.ratio(0x767676, 0xFFFFFF), 4.54, accuracy: 0.01)
    XCTAssertEqual(Self.ratio(0x949494, 0xFFFFFF), 3.03, accuracy: 0.01)
    XCTAssertEqual(Self.ratio(0xFFFFFF, 0xFFFFFF), 1)
  }

  /// Waits up to 5 seconds for `e`'s value to be `value`.
  private func expectValue(
    _ e: XCUIElement, _ value: String, _ what: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let deadline = Date().addingTimeInterval(5)
    while (e.value as? String) != value && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(e.value as? String, value, what, file: file, line: line)
  }

  func testGoodMaterialAtRest() throws {
    let slug = "good-material"
    try inEachMode { m in
      guard let s = openIn(slug) else { return }
      let tag = "\(slug) rest \(m)"
      let page = pageColour(s)
      let field = id(slug, "email").frame, tile = id(slug, "updates").frame, send = id(slug, "send").frame
      expectEmpty(tag, id(slug, "email"))
      XCTAssertEqual(id(slug, "updates").value as? String, "0", "\(tag): the box is not checked at rest")
      text(tag, "We reply within two days.", s, frameBox(s, element(labelled: "We reply within two days.")), meets143: true)
      text(tag, "Email", s, Self.inkBox(s, Self.floatingLabelArea(field)), meets143: true)
      text(tag, "Required", s, Self.inkBox(s, Self.insideArea(field)), meets143: true)
      text(tag, "Send me updates", s, Self.inkBox(s, Self.checkboxTitleArea(tile)), meets143: true)
      text(tag, "Send", s, Self.inkBox(s, Self.buttonTextArea(send)), meets143: true)
      // The walks of the widget tests: 12 pixels (4 points) left of the
      // field for 30 pixels (10 points); from 3 pixels inside the
      // checkbox's render box (19 points right of its centre) 22 points
      // left; 6 pixels (2 points) left of the button for 10 points.
      let fieldEdge = edge(tag, "field edge", s, page: page, field.minX - 4, field.midY, 1, 0, 10)
      XCTAssertGreaterThanOrEqual(fieldEdge.outside, Self.nonText1411, "\(tag) field: 1.4.11 needs 3:1; \(fieldEdge)")
      let box = Self.checkboxCentre(tile)
      let boxEdge = edge(tag, "checkbox border", s, page: page, box.x + 19, box.y, -1, 0, 22)
      XCTAssertGreaterThanOrEqual(boxEdge.outside, Self.nonText1411, "\(tag) checkbox: 1.4.11 needs 3:1; \(boxEdge)")
      // A button with text needs no boundary (the spec, section 3): the
      // outline is held to 1.4.11's 3:1 as the widget tests hold it, and no
      // verdict rests on it.
      let outline = edge(tag, "button outline", s, page: page, send.minX - 2, send.midY, 1, 0, 10)
      XCTAssertGreaterThanOrEqual(outline.outside, Self.nonText1411, "\(tag) outline: 1.4.11's 3:1; \(outline)")
    }
  }

  func testGoodMaterialCheckboxChecked() throws {
    let slug = "good-material"
    try inEachMode { m in
      guard let rest = openIn(slug) else { return }
      let tag = "\(slug) checked \(m)"
      let updates = id(slug, "updates")
      let tile = updates.frame
      let title = Self.inkBox(rest, Self.checkboxTitleArea(tile))
      let box = Self.checkboxCentre(tile)
      // At rest: unchecked, by the tree and by no fill.
      XCTAssertEqual(updates.value as? String, "0", "\(tag): the box is not checked at rest")
      let restFill = Self.checkboxFill(rest, centre: box, page: pageColour(rest))
      XCTAssertNil(restFill, "\(tag): a fill at rest, \(restFill.map(Self.hex) ?? "")")
      // The no-op regression: a tap on the "Example" heading, beside the
      // box, leaves it unchecked, and both witnesses say so, where the edge
      // and marks measures alone (logged) would pass on the outline and the
      // empty centre.
      element(labelled: "Example").tap()
      let missed = settled()
      XCTAssertEqual(updates.value as? String, "0", "\(tag) regression: a tap beside the box checked it")
      let missedFill = Self.checkboxFill(missed, centre: box, page: pageColour(missed))
      XCTAssertNil(missedFill, "\(tag) regression: a fill witnessed after a tap beside the box, \(missedFill.map(Self.hex) ?? "")")
      let missedEdge = Self.edge(missed, Int((box.x + 19) * missed.scale), Int(box.y * missed.scale), -1, 0, Int(22 * missed.scale))
      let missedMark = Self.marks(missed, missed.px(CGRect(x: box.x - 5, y: box.y - 5, width: 10, height: 10)), missedEdge.edge)
      print("V01 ios \(tag) after a tap beside the box: value \(String(describing: updates.value)), fill "
        + "\(missedFill.map(Self.hex) ?? "none"); the measures alone: \(missedEdge), mark \(missedMark) pixels")
      // The transition, by the tree: "0" to "1".
      updates.tap()
      expectValue(updates, "1", "\(tag): the tap checked the box")
      let s = settled()
      expectStill(tag, updates, tile)
      let page = pageColour(s)
      let fill = edge(tag, "checkbox fill", s, page: page, box.x + 19, box.y, -1, 0, 22)
      XCTAssertGreaterThanOrEqual(fill.outside, Self.nonText1411, "\(tag) fill: 1.4.11 needs 3:1; \(fill)")
      // The fill, witnessed apart from the walk: the interior is one colour
      // other than the page's, and it is the colour the walk took.
      let filled = Self.checkboxFill(s, centre: box, page: page)
      print("V01 ios \(tag) the box's interior: \(filled.map(Self.hex) ?? "not one colour other than the page's")")
      if let filled {
        XCTAssertLessThanOrEqual(
          Self.channelDiff(filled, fill.edge), 2, "\(tag): the walk's fill \(Self.hex(fill.edge)) is not the interior's \(Self.hex(filled))")
      } else {
        XCTFail("\(tag): the box's interior is not filled")
      }
      // The mark: the middle of the box, 5 points each way.
      let inner = s.px(CGRect(x: box.x - 5, y: box.y - 5, width: 10, height: 10))
      let mark = Self.marks(s, inner, fill.edge)
      print("V01 ios \(tag) mark: \(mark) pixels 3:1 or more against the fill")
      XCTAssertGreaterThan(mark, 30, "\(tag): no mark 1.4.11's 3:1 on the fill")
      text(tag, "Send me updates", s, title, meets143: true)
      // Put back: a second tap unchecks the box.
      updates.tap()
      expectValue(updates, "0", "\(tag): a second tap unchecked the box")
    }
  }

  func testGoodMaterialTextsWithFocus() throws {
    let slug = "good-material"
    try inEachMode { m in
      guard let rest = openIn(slug) else { return }
      let tag = "\(slug) focused \(m)"
      let email = id(slug, "email"), updates = id(slug, "updates"), send = id(slug, "send")
      let emailFrame = email.frame, updatesFrame = updates.frame, sendFrame = send.frame
      // Each text's box, found at rest.
      let label = Self.inkBox(rest, Self.floatingLabelArea(emailFrame))
      let hint = Self.inkBox(rest, Self.insideArea(emailFrame))
      let title = Self.inkBox(rest, Self.checkboxTitleArea(updatesFrame))
      let sendText = Self.inkBox(rest, Self.buttonTextArea(sendFrame))
      // The field's focus witness reads false at rest, and the field is
      // empty, so its hint is shown.
      expectKeyboardFocus(email, false)
      expectEmpty(tag, email)
      tab()  // Back
      tab()
      expectKeyboardFocus(email)
      var s = settled()
      expectStill(tag, email, emailFrame)
      textWhileCursorBlinks(tag, "Email", s, label)
      textWhileCursorBlinks(tag, "Required", s, hint)
      tab()
      expectKeyboardFocus(email, false)
      s = settled()
      expectStill(tag, updates, updatesFrame)
      expectFocusDrawn(tag, on: updates, excluding: [title].compactMap { $0 }, others: [email, send], rest: rest, now: s)
      // Focus on the checkbox's tile is not taken for focus on Send.
      expectFocusNotOn(tag, send, excluding: [sendText].compactMap { $0 }, others: [email, updates], rest: rest, now: s)
      text(tag, "Send me updates", s, title, meets143: true)
      tab()
      s = settled()
      expectStill(tag, send, sendFrame)
      expectFocusDrawn(tag, on: send, excluding: [sendText].compactMap { $0 }, others: [email, updates], rest: rest, now: s)
      text(tag, "Send", s, sendText, meets143: true)
      // One more Tab takes focus off Send: it is as it was at rest.
      tab()
      expectFocusGone(tag, from: send, rest: rest, now: settled())
    }
  }

  func testGoodCupertinoAtRest() throws {
    let slug = "good-cupertino"
    try inEachMode { m in
      guard let s = openIn(slug) else { return }
      let tag = "\(slug) rest \(m)"
      let field = id(slug, "email").frame, send = id(slug, "send").frame
      expectEmpty(tag, id(slug, "email"))
      text(tag, "Email", s, Self.inkBox(s, Self.labelAboveArea(field)), meets143: true)
      text(tag, "Required", s, Self.inkBox(s, Self.insideArea(field)), meets143: true)
      text(tag, "Send", s, Self.inkBox(s, Self.buttonTextArea(send)), meets143: true)
      // The widget tests' walk: 6 pixels (2 points) left of the field for
      // 18 pixels (6 points).
      let fieldEdge = edge(tag, "field edge", s, page: pageColour(s), field.minX - 2, field.midY, 1, 0, 6)
      XCTAssertGreaterThanOrEqual(fieldEdge.outside, Self.nonText1411, "\(tag): 1.4.11 needs 3:1 against the page; \(fieldEdge)")
      XCTAssertGreaterThanOrEqual(fieldEdge.inside, Self.nonText1411, "\(tag): 1.4.11 needs 3:1 against the field; \(fieldEdge)")
    }
  }

  func testGoodCupertinoTextsWithFocus() throws {
    let slug = "good-cupertino"
    try inEachMode { m in
      guard let rest = openIn(slug) else { return }
      let tag = "\(slug) focused \(m)"
      let email = id(slug, "email"), send = id(slug, "send")
      let emailFrame = email.frame, sendFrame = send.frame
      // Each text's box, found at rest.
      let label = Self.inkBox(rest, Self.labelAboveArea(emailFrame))
      let placeholder = Self.inkBox(rest, Self.insideArea(emailFrame))
      let sendText = Self.inkBox(rest, Self.buttonTextArea(sendFrame))
      // The field's focus witness reads false at rest, and the field is
      // empty, so its placeholder is shown.
      expectKeyboardFocus(email, false)
      expectEmpty(tag, email)
      tab()  // Back
      tab()
      expectKeyboardFocus(email)
      var s = settled()
      expectStill(tag, email, emailFrame)
      // Focus in the field is not taken for focus on Send.
      expectFocusNotOn(tag, send, excluding: [sendText].compactMap { $0 }, others: [email], rest: rest, now: s)
      textWhileCursorBlinks(tag, "Email", s, label)
      textWhileCursorBlinks(tag, "Required", s, placeholder)
      tab()
      expectKeyboardFocus(email, false)
      s = settled()
      expectStill(tag, send, sendFrame)
      expectFocusDrawn(tag, on: send, excluding: [sendText].compactMap { $0 }, others: [email], rest: rest, now: s)
      text(tag, "Send", s, sendText, meets143: true)
      // One more Tab takes focus off Send: it is as it was at rest.
      tab()
      expectFocusGone(tag, from: send, rest: rest, now: settled())
    }
  }

  func testGoodCaption() throws {
    let slug = "good-caption"
    try inEachMode { m in
      guard let s = openIn(slug) else { return }
      text("\(slug) \(m)", "Harbour", s, frameBox(s, element(labelled: "Harbour")), meets143: true)
    }
  }

  func testGoodSelection() throws {
    let slug = "good-selection"
    let views = [("day", "Day"), ("week", "Week"), ("month", "Month")]
    try inEachMode { m in
      guard let rest = openIn(slug) else { return }
      // Each tile's frame and its title's box, found at rest.
      var frames: [String: CGRect] = [:], boxes: [String: CGRect] = [:]
      for (v, _) in views {
        frames[v] = id(slug, v).frame
        boxes[v] = Self.inkBox(rest, Self.titleArea(frames[v]!, leading: 72))
      }
      // Each title 4.5:1 or more and each ring 3:1 or more; returns how many
      // pixels of each radio button's middle, 4 points each way, are 3:1 or
      // more against the page: its dot.
      func dots(_ tag: String) -> [String: Int] {
        let s = settled()
        let page = pageColour(s)
        var out: [String: Int] = [:]
        for (v, title) in views {
          let tile = frames[v]!
          expectStill(tag, id(slug, v), tile)
          let c = Self.radioCentre(tile)
          // From 1 point inside the radio's 40 point box, to its centre.
          let ring = edge(tag, "\(v) ring", s, page: page, c.x - 19, c.y, 1, 0, 19)
          XCTAssertGreaterThanOrEqual(ring.outside, Self.nonText1411, "\(tag) \(v) ring: 1.4.11 needs 3:1; \(ring)")
          text(tag, title, s, boxes[v], meets143: true)
          out[v] = Self.marks(s, s.px(CGRect(x: c.x - 4, y: c.y - 4, width: 8, height: 8)), page)
        }
        print("V01 ios \(tag) dots: \(out.sorted { $0.key < $1.key })")
        return out
      }
      // The dot is the chosen state's mark: its pixels are those 1.4.11's
      // 3:1 or more against the page.
      let before = dots("\(slug) rest \(m)")
      XCTAssertGreaterThan(before["week"] ?? 0, 100, "a dot in Week's radio button: \(before)")
      XCTAssertEqual(before["day"], 0, "no dot in Day's: \(before)")
      XCTAssertEqual(before["month"], 0, "no dot in Month's: \(before)")
      // The transition, by the tree: Week alone selected, a tap beside the
      // tiles moving nothing (the no-op regression), then Day alone.
      expectChosen(slug, "week")
      expectANoOpTapMovesNothing(slug, "\(slug) \(m)")
      id(slug, "day").tap()
      expectChosen(slug, "day")
      let after = dots("\(slug) after a tap on Day \(m)")
      XCTAssertGreaterThan(after["day"] ?? 0, 100, "a dot in Day's radio button: \(after)")
      XCTAssertEqual(after["week"], 0, "no dot in Week's: \(after)")
      XCTAssertEqual(after["month"], 0, "no dot in Month's: \(after)")
      // Put back: a tap on Week chooses it again.
      id(slug, "week").tap()
      expectChosen(slug, "week")
    }
  }

  func testGoodSelectionTextWithFocus() throws {
    let slug = "good-selection"
    try inEachMode { m in
      guard let rest = openIn(slug) else { return }
      let tag = "\(slug) focused \(m)"
      let day = id(slug, "day"), week = id(slug, "week"), month = id(slug, "month")
      let weekFrame = week.frame
      let title = Self.inkBox(rest, Self.titleArea(weekFrame, leading: 72))
      tab()  // Back
      tab()
      var s = settled()
      // The group's one Tab stop is the chosen radio button, Week.
      expectStill(tag, week, weekFrame)
      expectFocusDrawn(tag, on: week, excluding: [title].compactMap { $0 }, others: [day, month], rest: rest, now: s)
      // Focus on Week is not taken for focus on Day or on Month.
      expectFocusNotOn(tag, day, others: [week, month], rest: rest, now: s)
      expectFocusNotOn(tag, month, others: [day, week], rest: rest, now: s)
      text(tag, "Week", s, title, meets143: true)
      // The next Tab leaves the group, for Back: neither Day nor Month is
      // a Tab stop, and Week is as it was at rest.
      tab()
      s = settled()
      expectFocusDrawn(tag, on: element(labelled: "Back"), others: [day, week, month], rest: rest, now: s)
    }
  }

  // Bad examples: each defect, measured, written to fail if Flutter draws
  // it otherwise, with a lower bound that shows it was drawn and found.

  func testBadCupertinoPlaceholderIsUnder4_5To1() throws {
    let slug = "bad-cupertino-placeholder"
    try inEachMode { m in
      guard let s = openIn(slug) else { return }
      let tag = "\(slug) \(m)"
      let field = id(slug, "email").frame
      expectEmpty(tag, id(slug, "email"))
      if let p = text(tag, "Required", s, Self.inkBox(s, Self.insideArea(field))) {
        XCTAssertLessThan(p.lowest, Self.text143, "\(tag): FL-510, the placeholder under 1.4.3's 4.5:1: \(p)")
        XCTAssertGreaterThan(p.lowest, 1.2, "\(tag): the placeholder is drawn: \(p)")
      }
      text(tag, "Email", s, Self.inkBox(s, Self.labelAboveArea(field)), meets143: true)
      let fieldEdge = edge(tag, "field edge", s, page: pageColour(s), field.minX - 2, field.midY, 1, 0, 6)
      XCTAssertGreaterThanOrEqual(fieldEdge.outside, Self.nonText1411, "\(tag): 1.4.11 needs 3:1; \(fieldEdge)")
    }
  }

  func testBadCaptionIsUnder4_5To1OverThePalePart() throws {
    let slug = "bad-caption"
    try inEachMode { m in
      guard let s = openIn(slug) else { return }
      let tag = "\(slug) \(m)"
      let caption = element(labelled: "Harbour").frame
      guard let whole = text(tag, "Harbour", s, frameBox(s, element(labelled: "Harbour"))) else { return }
      XCTAssertLessThan(whole.lowest, Self.text143, "\(tag): FL-512, the caption under 1.4.3's 4.5:1: \(whole)")
      XCTAssertGreaterThan(whole.lowest, 1, "\(tag): the caption is drawn: \(whole)")
      // The caption's colour would be 4.5:1 or more over the dark end of the
      // picture, 4 pixels in from the bar's right end (the bar ends 16
      // points, its padding, right of the caption's box): what fails is
      // where it is drawn.
      let dark = s.at(Int((caption.maxX + 16) * s.scale) - 4, Int(caption.midY * s.scale))
      let q = Self.ratio(whole.colour, dark)
      print("V01 ios \(tag): the caption's colour against the dark end \(Self.hex(dark)) \(Self.fixed(q)):1")
      XCTAssertGreaterThanOrEqual(q, Self.text143, "\(tag): the caption's colour meets 1.4.3's 4.5:1 over the dark end")
    }
  }

  func testBadColourOnlyShowsTheChoiceByColourAlone() throws {
    let slug = "bad-colour-only"
    let views = [("day", "Day"), ("week", "Week"), ("month", "Month")]
    try inEachMode { m in
      guard let rest = openIn(slug) else { return }
      // Each tile's frame and its title's box, found at rest.
      var frames: [String: CGRect] = [:], boxes: [String: CGRect] = [:]
      for (v, _) in views {
        frames[v] = id(slug, v).frame
        boxes[v] = Self.inkBox(rest, Self.titleArea(frames[v]!, leading: 4))
      }
      func titles(_ tag: String) -> [String: TextMeasure] {
        let s = settled()
        var out: [String: TextMeasure] = [:]
        for (v, title) in views {
          let tile = frames[v]!
          expectStill(tag, id(slug, v), tile)
          guard let t = text(tag, title, s, boxes[v], meets143: true), let box = boxes[v] else { continue }
          out[title] = t
          // Nothing but the title is drawn on the tile: every pixel of the
          // tile outside the title's box, grown by 2 points for the
          // anti-aliasing outside the ink, is within 2 of the page's colour
          // (the tile's own, 1 pixel in from its corner).
          let p = s.px(tile)
          let around = box.insetBy(dx: -2 * s.scale, dy: -2 * s.scale)
          let inner = CGRect(
            x: p.minX.rounded(.up), y: p.minY.rounded(.up),
            width: p.maxX.rounded(.down) - p.minX.rounded(.up), height: p.maxY.rounded(.down) - p.minY.rounded(.up))
          guard s.bounds(inner, "\(tag) \(title)'s tile") != nil else { continue }
          let page = s.at(Int(p.minX) + 1, Int(p.minY) + 1)
          var other = 0
          for y in Int(p.minY.rounded(.up))..<Int(p.maxY.rounded(.down)) {
            for x in Int(p.minX.rounded(.up))..<Int(p.maxX.rounded(.down))
            where !around.contains(CGPoint(x: x, y: y)) && Self.channelDiff(s.at(x, y), page) > 2 {
              other += 1
            }
          }
          XCTAssertEqual(other, 0, "\(tag) \(title): \(other) pixels besides the title")
        }
        return out
      }
      let before = titles("\(slug) rest \(m)")
      guard let chosen = before["Week"]?.colour else { return XCTFail("\(m): no Week") }
      for v in ["Day", "Month"] {
        guard let other = before[v]?.colour else { continue }
        let q = Self.ratio(chosen, other)
        print("V01 ios \(slug) \(m): Week \(Self.hex(chosen)) against \(v) \(Self.hex(other)) \(Self.fixed(q)):1")
        XCTAssertNotEqual(other, chosen, "\(m) \(v)")
        XCTAssertLessThan(q, Self.lightness141, "\(m): FL-513, Week against \(v) under 1.4.1's lightness difference of 3:1")
        XCTAssertGreaterThan(q, 1, "\(m): Week's colour is not \(v)'s")
      }
      // The transition, by the tree: Week alone selected, a tap beside the
      // tiles moving nothing (the no-op regression), then Day alone.
      expectChosen(slug, "week")
      expectANoOpTapMovesNothing(slug, "\(slug) \(m)")
      id(slug, "day").tap()
      expectChosen(slug, "day")
      let after = titles("\(slug) after a tap on Day \(m)")
      // As the widget tests: the colours change places exactly.
      if let day = after["Day"]?.colour {
        XCTAssertEqual(Self.hex(day), Self.hex(chosen), "\(m): the colour moved to Day")
      }
      if let week = after["Week"]?.colour, let oldDay = before["Day"]?.colour {
        XCTAssertEqual(Self.hex(week), Self.hex(oldDay), "\(m): Week has Day's old colour")
      }
      // Put back: a tap on Week chooses it again.
      id(slug, "week").tap()
      expectChosen(slug, "week")
    }
  }

  func testBadFaintEdgeIsUnder3To1AndPrimaryWithFocus() throws {
    let slug = "bad-faint-edge"
    try inEachMode { m in
      guard var s = openIn(slug) else { return }
      let tag = "\(slug) \(m)"
      let email = id(slug, "email")
      let field = email.frame
      let page = pageColour(s)
      let rest = edge(tag, "field edge at rest", s, page: page, field.minX - 4, field.midY, 1, 0, 10)
      XCTAssertLessThan(rest.outside, Self.nonText1411, "\(tag): the field's edge under 1.4.11's 3:1 at rest: \(rest)")
      XCTAssertGreaterThan(rest.outside, 1.2, "\(tag): the edge is drawn: \(rest)")
      text(tag, "Email", s, Self.inkBox(s, Self.floatingLabelArea(field)), meets143: true)
      // The positive control: the same walk finds the edge with focus,
      // whose witness reads false at rest.
      expectKeyboardFocus(email, false)
      tab()  // Back
      tab()
      expectKeyboardFocus(email)
      s = settled()
      expectStill(tag, email, field)
      let focused = edge(tag, "field edge with focus", s, page: page, field.minX - 4, field.midY, 1, 0, 10)
      XCTAssertGreaterThanOrEqual(focused.outside, Self.nonText1411, "\(tag): 1.4.11's 3:1 with focus: \(focused)")
      // Put back: Tab leaves the field, and its edge is as at rest.
      tab()
      expectKeyboardFocus(email, false)
      s = settled()
      let after = edge(tag, "field edge after focus left", s, page: page, field.minX - 4, field.midY, 1, 0, 10)
      XCTAssertEqual(Self.hex(after.edge), Self.hex(rest.edge), "\(tag): the edge is back as it was at rest")
    }
  }

  // MARK: VoiceOver

  // L4. Everything VoiceOver says from the top of the screen to its end
  // (V01Walk), judged whole: the screen's own stops first, which tie the
  // walk to this example (its title, its description and, for a bad
  // example, its defect, then the "Example" heading), then the example's,
  // each compared with its runs of white space made one space. A colour is
  // not spoken: no defect of V01 is heard. The rows record what each
  // example's texts and controls say.
  struct Speech {
    let slug: String
    /// What VoiceOver says above the "Example" heading.
    let screen: [String]
    /// What it says after the heading, to the end of the screen.
    let content: [String]
    /// For some stops of `content`, by index, the utterance exactly as the
    /// service gave it.
    let raw: [Int: String]
  }

  /// The stops above the "Example" heading, with it: the title, the
  /// screen's lines, and the heading.
  static func screenStops(_ slug: String) -> [String] {
    let lines = screens[slug]!
    return ["\(lines[0]) Heading"] + lines.dropFirst() + ["Example Heading"]
  }

  // Written from what VoiceOver said (the first recording, run1 of the
  // layer's raw logs), not predicted.
  static let materialField = "Email Text field Double tap to edit."
  /// The Cupertino field: its name and its placeholder, with the line break
  /// between them that the tree shows (testEachExampleHasItsElements).
  static let cupertinoField = "Email Required Text field Double tap to edit."
  static let cupertinoFieldRaw = "Email\nRequired Text field Double tap to edit."

  static let speech: [Speech] = [
    // The Material field's hint, "Required", is not said.
    Speech(
      slug: "good-material", screen: screenStops("good-material"),
      content: [
        "We reply within two days.", materialField,
        "Send me updates Switch button off Double tap to toggle setting.", "Send Button",
      ],
      raw: [:]),
    Speech(
      slug: "good-cupertino", screen: screenStops("good-cupertino"), content: [cupertinoField, "Send Button"],
      raw: [0: cupertinoFieldRaw]),
    Speech(slug: "good-caption", screen: screenStops("good-caption"), content: ["Harbour"], raw: [:]),
    // Each radio button is read as a button, with its state: the chosen one
    // "selected", before its name, and the others "Not selected".
    Speech(
      slug: "good-selection", screen: screenStops("good-selection"),
      content: ["Calendar view", "Day Button Not selected", "selected Week Button", "Month Button Not selected"],
      raw: [:]),
    // The same words as good-cupertino's field: the placeholder's colour is
    // not heard.
    Speech(
      slug: "bad-cupertino-placeholder", screen: screenStops("bad-cupertino-placeholder"), content: [cupertinoField],
      raw: [0: cupertinoFieldRaw]),
    Speech(slug: "bad-caption", screen: screenStops("bad-caption"), content: ["Harbour"], raw: [:]),
    // The chosen tile is "selected" to VoiceOver: the state reaches it; the
    // defect is that the screen shows it by colour alone. The others are
    // read with no state.
    Speech(
      slug: "bad-colour-only", screen: screenStops("bad-colour-only"),
      content: ["Calendar view", "Day Button", "selected Week Button", "Month Button"], raw: [:]),
    Speech(slug: "bad-faint-edge", screen: screenStops("bad-faint-edge"), content: [materialField], raw: [:]),
  ]

  func testExpectedUtterancesAreShortEnough() {
    // Every example is walked, once.
    XCTAssertEqual(Self.speech.map { $0.slug }.sorted(), Self.screens.keys.sorted())
    for example in Self.speech {
      for utterance in example.screen + example.content + example.raw.values {
        XCTAssertLessThan(utterance.count, 64, "\(example.slug): \"\(utterance)\" is longer than VoiceOver's service returns")
      }
    }
  }

  func testTheJudgeTiesAWalkToItsScreen() {
    // Made-up walks of bad-colour-only: the judge must refuse another
    // example's screen, a missing, empty or wrong title, description or
    // defect, a missing heading, a wrong, missing, swapped or extra stop
    // after it, and a walk that did not reach the end.
    let bad = Self.speech.first { $0.slug == "bad-colour-only" }!
    let other = Self.speech.first { $0.slug == "good-selection" }!
    let screen = bad.screen, content = bad.content
    let right = screen + content
    let swapped = content.count >= 2 ? [content[1], content[0]] + content.dropFirst(2) : content + ["Extra"]
    var cases: [(String, [String], Bool, Bool)] = [
      ("the whole screen", right, true, true),
      ("the walk did not reach the end", right, false, false),
      ("another example's screen, the same content", other.screen + content, true, false),
      ("no title", Array(screen.dropFirst()) + content, true, false),
      ("an empty title", [""] + screen.dropFirst() + content, true, false),
      ("the title with no role word", [Self.screens["bad-colour-only"]![0]] + screen.dropFirst() + content, true, false),
      ("another example's title", [other.screen[0]] + screen.dropFirst() + content, true, false),
      ("no description", [screen[0]] + screen.dropFirst(2) + content, true, false),
      ("a good example's description", [screen[0], other.screen[1]] + screen.dropFirst(2) + content, true, false),
      ("no defect", Array(screen.prefix(2)) + screen.dropFirst(3) + content, true, false),
      ("another example's defect",
       Array(screen.prefix(2)) + [Self.screens["bad-faint-edge"]![2]] + screen.dropFirst(3) + content, true, false),
      ("no stops before the heading", ["Example Heading"] + content, true, false),
      ("the title read twice", [screen[0]] + screen + content, true, false),
      ("two content stops swapped", screen + swapped, true, false),
      ("a stop after the end", right + ["Extra"], true, false),
      ("nothing after the heading", screen, true, false),
    ]
    if !content.isEmpty {
      cases.append(("the last stop missing", screen + content.dropLast(), true, false))
      cases.append(("a stop with another word", screen + [content[0] + " selected"] + content.dropFirst(), true, false))
    }
    for (what, stops, reachedEnd, ok) in cases {
      XCTAssertEqual(V01Walk.judge(stops, reachedEnd: reachedEnd, bad).isEmpty, ok, what)
    }
    // A raw utterance: the Cupertino field's name and placeholder must come
    // with the line break between them.
    let field = Self.speech.first { $0.slug == "good-cupertino" }!
    XCTAssertEqual(V01Walk.judge(field.screen + [Self.cupertinoFieldRaw, "Send Button"], reachedEnd: true, field), [])
    XCTAssertFalse(
      V01Walk.judge(field.screen + [Self.cupertinoField, "Send Button"], reachedEnd: true, field).isEmpty,
      "the field read with a space for the line break")
  }

  func testTheCollectorFailsADuplicateStopAndAnUnwitnessedEnd() {
    // Made-up walks of good-material's screen. `moves` is what each move
    // forward reads, `back` and `again` what the end's witness reads.
    let walk = Self.speech[0].screen + Self.speech[0].content
    func run(_ moves: [String], back: String, again: String) -> V01Walk.Result {
      var i = 0
      return V01Walk.collect(
        next: { defer { i += 1 }; return i < moves.count ? moves[i] : moves.last! },
        back: { back }, forward: { again })
    }
    let last = walk.last!, before = walk[walk.count - 2]
    let cases: [(String, V01Walk.Result, Bool)] = [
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
      ("a walk that runs out of moves", V01Walk.collect(max: 3, next: { "x\(Int.random(in: 0..<1_000_000))" }, back: { "" }, forward: { "" }), false),
    ]
    for (what, result, whole) in cases {
      XCTAssertEqual(result.reachedEnd && result.problem == nil, whole, "\(what): \(result)")
    }
    // The whole walk keeps every stop once, and a judged walk of it is right.
    let right = run(walk + [last, last], back: before, again: last)
    XCTAssertEqual(right.stops, walk)
    XCTAssertEqual(V01Walk.judge(right.stops, reachedEnd: right.reachedEnd, Self.speech[0]), [])
    // The duplicate title is kept, and the judge would fail it as well.
    let dup = run([walk[0], walk[0]] + walk.dropFirst() + [last, last], back: before, again: last)
    XCTAssertEqual(dup.stops, [walk[0], walk[1]])
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    for example in Self.speech {
      for utterance in example.screen + example.content + example.raw.values where utterance.count >= 64 {
        XCTFail("\(example.slug): \"\(utterance)\" is 64 characters or more, which the service cannot return whole")
        return
      }
    }
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in Self.speech {
      open(example.slug)
      let walk = try V01Walk.walk(voiceOver)
      let problems = (walk.problem.map { [$0] } ?? []) + V01Walk.judge(walk.stops, reachedEnd: walk.reachedEnd, example)
      let heading = walk.stops.map(VoiceOverWalk.normalized).lastIndex(of: "Example Heading")
      let shown = problems.isEmpty
        ? Array(walk.stops[(heading! + 1)...]).map(VoiceOverWalk.normalized)
        : walk.stops.map { $0.debugDescription }
      print("V01VO \(example.slug) | \(shown.joined(separator: " / "))")
      for p in problems { XCTFail("\(example.slug): \(p)") }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}

/// V01's VoiceOver walk, from the top of the screen to its end, keeping
/// each utterance as the service gave it, and judging how it ended: S16's
/// S16Walk (S16LanguagePagePartsUITests.swift), copied whole, with only its
/// names changed. C03Walk, shared, is not used.
///
/// A move that reads the same words as the stop before it is one of two
/// things: the cursor did not move, at the last element, or a second
/// element read alike (or speech the service gave again while nothing new
/// was said, as `currentSpeech()` does). The words cannot tell them apart,
/// so the collector does not count a repeat as the end by itself:
///
/// - A repeat followed by a different utterance is a stop read twice in a
///   row mid-screen, and the walk fails ("a duplicate stop"); it is never
///   dropped. No V01 screen has two neighbouring elements that read alike,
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
enum V01Walk {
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
  /// exactly the example's content, each normalized, and for each stop
  /// with a raw utterance, exactly that.
  static func judge(_ stops: [String], reachedEnd: Bool, _ example: V01ColourContrastUITests.Speech) -> [String] {
    var problems: [String] = []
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
    for (i, raw) in example.raw.sorted(by: { $0.key < $1.key }) {
      let got = heading + 1 + i < stops.count ? stops[heading + 1 + i] : "(no stop)"
      if got != raw { problems.append("stop \(i + 1) after the heading was \(got.debugDescription), not \(raw.debugDescription)") }
    }
    return problems
  }

  #if compiler(>=6.4)
  /// Switches VoiceOver on, walks to the end of the screen (collect), and
  /// switches it off. A move with no speech is handled as
  /// VoiceOverWalk.forward does (afterNoSpeech).
  @available(iOS 27.0, *)
  static func walk(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    try voiceOver.enable()
    defer { try? voiceOver.disable() }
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

/// Whether a test's dark half is measured, skipped, or failed, from what was
/// read before it: whether the simulator's appearance read back dark, the
/// app's page, and the system's own drawing of the appearance, the Settings
/// app's background. The skip is for one known fault of the simulator: the
/// appearance reads back dark and nothing, the system included, is drawn
/// dark (section 2 of the spec). Only a witness outside the app can show
/// that fault: an app that forces the light appearance draws the same page.
enum V01DarkHalf {
  typealias Tests = V01ColourContrastUITests

  /// The app's page colour (the scaffold's, `surface`) in each mode.
  static let lightPage: UInt32 = 0xFBF8FF
  static let darkPage: UInt32 = 0x121318

  enum Decision: Equatable {
    case measure
    case skip(String)
    case fail(String)
  }

  /// What the system draws, by the Settings app's background.
  enum System: Equatable { case light, dark, unknown }

  static func isDarkPage(_ c: UInt32) -> Bool { Tests.channelDiff(c, darkPage) <= 2 }
  static func isLightPage(_ c: UInt32) -> Bool { Tests.channelDiff(c, lightPage) <= 2 }

  /// The Settings app's page colour in each mode, the independent witness
  /// of the system's own appearance, as V03 uses it (V03DarkLightThemesUITests,
  /// `systemPage`, branch v03-dark-light-themes): measured there on the iOS
  /// 27.2 simulator on 2026-12-03, #F2F2F7 drawn light (also with the
  /// appearance set dark while the simulator drew no dark mode) and #000000
  /// drawn dark.
  static let settingsLight: UInt32 = 0xF2F2F7
  static let settingsDark: UInt32 = 0x000000

  /// Light or dark when the colour is within 2 in every channel of Settings'
  /// page in that mode; unknown otherwise, or when no colour was read.
  static func system(_ c: UInt32?) -> System {
    guard let c else { return .unknown }
    if Tests.channelDiff(c, settingsDark) <= 2 { return .dark }
    if Tests.channelDiff(c, settingsLight) <= 2 { return .light }
    return .unknown
  }

  /// The Settings app's page in a screenshot of it, as V03 reads it: the
  /// pixel 2 points from the screen's left edge, half way down, where its
  /// grouped list leaves the page bare.
  static func background(_ s: Tests.Shot) -> UInt32? {
    guard s.width > Int(2 * s.scale), s.height > 0 else { return nil }
    return s.at(Int(2 * s.scale), s.height / 2)
  }

  /// The ruling, with the colours read in its reason. A dark page is
  /// measured. A page neither light nor dark fails. A light page is skipped
  /// only when the appearance read back dark and the system is witnessed
  /// drawing light; it fails when the system draws dark (the app did not
  /// follow), when the system's drawing is not witnessed, and when the
  /// appearance did not read back dark.
  static func decide(readBackDark: Bool, page: UInt32, settings: UInt32?) -> Decision {
    if isDarkPage(page) { return .measure }
    let read = settings.map { "the Settings app's background \(Tests.hex($0))" }
      ?? "the Settings app's background not read as one colour"
    guard isLightPage(page) else {
      return .fail(
        "the app's page is \(Tests.hex(page)) with the appearance set dark: neither light's \(Tests.hex(lightPage)) "
          + "nor dark's \(Tests.hex(darkPage)) (\(read))")
    }
    guard readBackDark else {
      return .fail(
        "the app's page is light (\(Tests.hex(page))) and the simulator's appearance did not read back dark (\(read))")
    }
    switch system(settings) {
    case .dark:
      return .fail(
        "the system draws dark (\(read)) and the app's page is light (\(Tests.hex(page))): "
          + "the app did not follow the appearance")
    case .unknown:
      return .fail(
        "the app's page is light (\(Tests.hex(page))) with the appearance set dark, and the system's own drawing "
          + "is not witnessed (\(read)): dark mode is neither measured nor shown not drawn")
    case .light:
      return .skip(
        "dark mode not measured: the simulator's appearance read back dark, the system itself drew light (\(read)), "
          + "and the app's page was \(Tests.hex(page)); light was measured and asserted")
    }
  }
}
