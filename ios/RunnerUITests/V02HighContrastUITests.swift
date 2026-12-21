// L3 (tree and pixels) and L4 (VoiceOver) for V02 High contrast preference
// on iOS. Spec: docs/specs/V02-high-contrast.md.
//
// The request for more contrast is Increase Contrast, the simulator's own
// Settings switch (Accessibility, Display & Text Size), driven by XCUITest
// as V12's tests drive it: each test reads the switch first and, before
// changing anything, registers a teardown block that puts that value back
// and checks it; it sets the switch off, checks it reads off, and measures
// the examples at that baseline; each turn is checked on the switch, tapped
// until it reads as wanted, at most four taps. The engine tells the app of
// the change while it runs (V12's probe and tree test); here each example
// is opened afresh after the switch is turned, by a cold start.
//
// The pixels. Every contrast is read from XCUIScreen screenshots drawn into
// sRGB, with V01's measures copied from V01's iOS test
// (V01ColourContrastUITests.swift, on main: textContrast, inkBox,
// edge, the settled screenshot, the appearance), never from the theme.
// Light and dark are XCUIDevice.appearance, set, checked on the app's page
// colour, and put back, as V01's test does. A text that is an element of
// its own (the form's line of text) is measured on its frame; a text inside
// a control (a field's label, hint, placeholder or error, a button's text)
// on its ink box in a search area placed from the control's frame, grown
// by 2 pixels.
//
// Witnesses that are not the measured pixels: the switch's own value, read
// back; the page's colour for the mode; for a good example, its colours
// changing; for a bad one, whose colours must not change, the good example
// of its kind measured in the same run with the switch on, whose colours
// do; keyboard focus by Tab with no modifier, shown on a field by
// `hasKeyboardFocus`.
//
// Not measured here: hover and a held press (XCUITest has no pointer on
// iOS, and its press returns only after the finger is lifted), so
// bad-hovered-error's defect is measured in the widget tests and on the web
// only; Increase Contrast changed while an example is open (V12's tree test
// measured that it reaches the app).
import XCTest

final class V02HighContrastUITests: XCTestCase, TechniqueUITest {
  static let technique = "V02"
  let app = XCUIApplication()
  let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")

  /// The simulator's appearance when the test began.
  private var appearanceAtStart: XCUIDevice.Appearance = .unspecified
  /// The appearance this test set and has not yet put back.
  private var mode: XCUIDevice.Appearance?

  override func setUp() {
    super.setUp()
    continueAfterFailure = true
    appearanceAtStart = XCUIDevice.shared.appearance
    print("V02 ios appearance at the start: \(Self.name(appearanceAtStart))")
  }

  override func tearDown() {
    if mode != nil { restoreAppearance() }
    XCTAssertEqual(XCUIDevice.shared.appearance, appearanceAtStart, "the simulator's appearance is back")
    super.tearDown()
  }

  /// Each example's title and the lines above its "Example" heading, as
  /// the screen shows them (ExampleScreen in lib/app/screens.dart).
  static let screens: [String: [String]] = [
    "good-material": ["Theme with more contrast on request", "Good example for High contrast preference. Material."],
    "good-cupertino": ["Cupertino grey with a contrast variant", "Good example for High contrast preference. Cupertino."],
    "bad-ignores-preference": [
      "Theme that ignores the request", "Bad example for High contrast preference. Material.",
      "Defect: Asking for more contrast changes nothing.",
    ],
    "bad-hovered-error": [
      "Field in error under the contrast theme", "Bad example for High contrast preference. Material.",
      "Defect: With more contrast, hovering hides the label.",
    ],
    "bad-no-contrast-variant": [
      "Cupertino grey with no contrast variant", "Bad example for High contrast preference. Cupertino.",
      "Defect: Asking for more contrast changes nothing.",
    ],
  ]

  static let material = ["good-material", "bad-ignores-preference", "bad-hovered-error"]
  static let body = "We reply within two days."

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: element(labelled: Self.screens[slug]![0]), settle: 1_000_000, file: file, line: line)
    if Self.material.contains(slug) { expectDefaultTextSize(file: file, line: line) }
  }

  /// The baseline text size, asserted, not assumed (the coordinator,
  /// 2026-12-03, after a run began with the simulator's text size left at
  /// accessibility-medium by another technique's probe): XCUITest cannot
  /// read the content size category, so its witness is what was drawn.
  /// The line "We reply within two days." (bodyMedium, 14 points on a 20
  /// point line) is 20 points high at the default size, "large"; any
  /// larger text size draws it taller, and the test fails instead of
  /// measuring at it.
  private func expectDefaultTextSize(file: StaticString = #filePath, line: UInt = #line) {
    let h = element(labelled: Self.body).frame.height
    print("V02 ios text size witness: the body line is \(h) points high")
    XCTAssertTrue(h >= 18 && h <= 22,
                  "the text size is not the default (large): the body line is \(h) points high, where it is 20 at large",
                  file: file, line: line)
  }

  private func id(_ slug: String, _ part: String) -> XCUIElement { element("v02-\(slug)-\(part)") }

  // MARK: The tree

  /// Each example's elements after the "Example" heading: the form's text,
  /// field, and button, or the Cupertino field alone (the label above it
  /// is not an element of its own).
  func testEachExampleHasItsElements() {
    for slug in Self.screens.keys.sorted() {
      open(slug)
      let field = id(slug, "email")
      XCTAssertEqual(field.elementType, .textField, slug)
      XCTAssertTrue(field.label.hasPrefix("Email"), "\(slug): \(field.label.debugDescription)")
      XCTAssertEqual(
        app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Email'")).count, 1,
        "\(slug): one element named Email")
      if Self.material.contains(slug) {
        XCTAssertEqual(elements(labelled: Self.body).count, 1, slug)
        XCTAssertEqual(id(slug, "send").elementType, .button, slug)
        XCTAssertEqual(id(slug, "send").label, "Send", slug)
      }
      print("V02 ios tree \(slug): field \(field.label.debugDescription) value \(String(describing: field.value))")
    }
  }

  // MARK: The simulator's Settings app (V12's)

  /// Opens Settings at its top and taps through `path`.
  private func openSettings(_ path: [String]) -> Bool {
    settings.terminate()
    settings.launch()
    for item in path {
      // A cell or button labelled `item`, or, where Settings draws the
      // row otherwise, any element so labelled.
      let typed = settings.descendants(matching: .any).matching(
        NSPredicate(format: "label == %@ AND (elementType == %d OR elementType == %d)",
                    item, XCUIElement.ElementType.cell.rawValue, XCUIElement.ElementType.button.rawValue)
      ).firstMatch
      let any = settings.descendants(matching: .any).matching(NSPredicate(format: "label == %@", item)).firstMatch
      var tries = 0
      while !(typed.exists && typed.isHittable) && !(any.exists && any.isHittable) && tries < 10 {
        settings.swipeUp()
        tries += 1
      }
      let cell = typed.exists ? typed : any
      guard cell.exists else {
        print("V02 Settings: \"\(item)\" not found; Settings showed:\n\(settingsLabels())")
        return false
      }
      cell.tap()
      usleep(1_500_000)
    }
    return true
  }

  /// The labels Settings shows, one line each, for a failure's log.
  private func settingsLabels() -> String {
    settings.descendants(matching: .any).allElementsBoundByIndex.prefix(80)
      .map { "\($0.elementType.rawValue) \($0.label.debugDescription)" }
      .filter { !$0.hasSuffix("\"\"") }
      .joined(separator: "\n")
  }

  private func settingSwitch(_ name: String) -> XCUIElement {
    let sw = settings.switches[name]
    var tries = 0
    while !(sw.exists && sw.isHittable) && tries < 10 {
      settings.swipeUp()
      tries += 1
    }
    return sw
  }

  /// Sets the switch `name` under `path` to `on`, tapping its toggle until
  /// it reads so, at most four taps; returns whether it does.
  @discardableResult
  private func setSwitch(_ path: [String], _ name: String, _ on: Bool) -> Bool {
    let want = on ? "1" : "0"
    guard openSettings(path) else { return false }
    var tries = 0
    while (settingSwitch(name).value as? String) != want && tries < 4 {
      settingSwitch(name).coordinate(withNormalizedOffset: CGVector(dx: 0.93, dy: 0.5)).tap()
      usleep(2_500_000)
      tries += 1
    }
    let now = settingSwitch(name).value as? String
    print("V02 switch \(name) now \(now ?? "?") after \(tries) taps")
    return now == want
  }

  static let display = ["Accessibility", "Display & Text Size"]
  static let increaseContrast = "Increase Contrast"

  private func readSwitch(_ path: [String], _ name: String) -> String? {
    guard openSettings(path) else { return nil }
    let sw = settingSwitch(name)
    if !sw.exists { print("V02 Settings: switch \"\(name)\" not found; Settings showed:\n\(settingsLabels())") }
    return sw.exists ? sw.value as? String : nil
  }

  /// V12's: reads the switch and keeps its value; before anything is
  /// changed registers a teardown block that puts that value back and
  /// checks it, however the test ends; then sets the switch off, the
  /// baseline, and checks it.
  private func savedThenOff(_ path: [String], _ name: String) throws -> Bool {
    guard let original = readSwitch(path, name) else {
      settings.terminate()
      throw XCTSkip("\(name): its switch could not be found in the simulator's Settings app, so the setting cannot be made here")
    }
    print("V02 switch \(name) was \(original) before the test")
    addTeardownBlock { [self] in
      let back = self.setSwitch(path, name, original == "1")
      XCTAssertTrue(back, "\(name) not put back to \(original)")
      XCTAssertEqual(self.readSwitch(path, name), original, "\(name) put back to \(original)")
      self.settings.terminate()
    }
    guard setSwitch(path, name, false) else {
      throw XCTSkip("\(name) could not be set off for the baseline in the simulator's Settings app, so the setting cannot be made here")
    }
    settings.terminate()
    return true
  }

  /// Turns Increase Contrast on or off, checks it reads so, and closes
  /// Settings.
  private func increaseContrast(_ on: Bool, file: StaticString = #filePath, line: UInt = #line) -> Bool {
    let ok = setSwitch(Self.display, Self.increaseContrast, on)
    XCTAssertTrue(ok, "Increase Contrast could not be turned \(on ? "on" : "off")", file: file, line: line)
    settings.terminate()
    return ok
  }

  // MARK: Pixels

  struct Shot {
    let width: Int
    let height: Int
    let data: [UInt8]
    /// Pixels per point.
    let scale: CGFloat

    /// Whether (x, y) is a pixel of the capture.
    func inside(_ x: Int, _ y: Int) -> Bool { x >= 0 && y >= 0 && x < width && y < height }

    /// The pixel at (x, y); stops the test for one outside the capture,
    /// which flat indexing would otherwise read from another row.
    func at(_ x: Int, _ y: Int) -> UInt32 {
      precondition(inside(x, y), "pixel (\(x), \(y)) is outside the \(width) by \(height) capture")
      let o = (y * width + x) * 4
      return UInt32(data[o]) << 16 | UInt32(data[o + 1]) << 8 | UInt32(data[o + 2])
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
  private static func fixed(_ v: Double) -> String { String(format: "%.2f", v) }

  /// The pixels of `region` (in pixels), outside every rectangle of
  /// `excluding`, that differ by more than `over` in some channel between
  /// two screenshots.
  private static func changed(
    _ a: Shot, _ b: Shot, _ region: CGRect, over: Int = 12, excluding: [CGRect] = []
  ) -> Int {
    let l = max(0, Int(region.minX)), t = max(0, Int(region.minY))
    let r = min(a.width, Int(region.maxX.rounded(.up))), bt = min(a.height, Int(region.maxY.rounded(.up)))
    guard l < r, t < bt else { return 0 }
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
      "text \(V02HighContrastUITests.hex(colour)), lowest \(V02HighContrastUITests.fixed(lowest)):1 over "
        + "\(V02HighContrastUITests.hex(under)) (\(core) of \(textPixels) pixels the text colour)"
    }
  }

  /// The text measure (the spec, section 6, item 1; the widget tests'
  /// _textContrast, step for step). `box` is the text's box in pixels. For
  /// each column the colours round the text are the pixels 6 above the box
  /// and 6 below it; a pixel of the box that differs from both by more than
  /// 12 in some channel is a text pixel; the text's colour is the commonest
  /// text pixel; and the contrast is the lowest, over every column with a
  /// pixel of exactly that colour, of the text's colour against either
  /// colour round it there. Nil if the box is off the screen or holds 20
  /// text pixels or fewer.
  static func textContrast(_ s: Shot, _ box: CGRect) -> TextMeasure? {
    let l = Int(box.minX.rounded(.down)), r = Int(box.maxX.rounded(.up)) - 1
    let t = Int(box.minY.rounded(.down)), b = Int(box.maxY.rounded(.up)) - 1
    let above = t - 6, below = b + 6
    // The whole box with the rows 6 above and below it inside the capture,
    // or the test stops: never a read from another row.
    precondition(l >= 0 && r < s.width && above >= 0 && below < s.height,
                 "the text box \(box) with the rows 6 above and below it is not inside the \(s.width) by \(s.height) capture")
    guard l <= r, t <= b else { return nil }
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
  /// 2 pixels (the spec, section 6). Nil if there is none.
  static func inkBox(_ s: Shot, _ area: CGRect) -> CGRect? {
    let a = s.px(area)
    let l = max(0, Int(a.minX)), t = max(0, Int(a.minY))
    let r = min(s.width, Int(a.maxX.rounded(.up))), b = min(s.height, Int(a.maxY.rounded(.up)))
    guard l < r, t < b else { return nil }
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
    var outside: Double { V02HighContrastUITests.ratio(edge, start) }
    var inside: Double { V02HighContrastUITests.ratio(edge, end) }
    var description: String {
      "edge \(V02HighContrastUITests.hex(edge)): \(V02HighContrastUITests.fixed(outside)):1 against "
        + "\(V02HighContrastUITests.hex(start)), \(V02HighContrastUITests.fixed(inside)):1 against "
        + V02HighContrastUITests.hex(end)
    }
  }

  /// The edge measure (section 6, item 2; the widget tests' _edge): from
  /// the pixel (x0, y0), outside the control, `steps` pixels in the
  /// direction (dx, dy); the edge is the pixel on the way that contrasts
  /// most with the first, and it is taken against the first and against
  /// the last.
  static func edge(_ s: Shot, _ x0: Int, _ y0: Int, _ dx: Int, _ dy: Int, _ steps: Int) -> Edge {
    _ = s.at(x0 + dx * steps, y0 + dy * steps) // the walk's far end, inside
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
  static func marks(_ s: Shot, _ area: CGRect, _ against: UInt32) -> Int {
    var n = 0
    for y in Int(area.minY.rounded(.down))..<Int(area.maxY.rounded(.up)) {
      for x in Int(area.minX.rounded(.down))..<Int(area.maxX.rounded(.up)) where ratio(s.at(x, y), against) >= 3 {
        n += 1
      }
    }
    return n
  }

  // MARK: Light and dark

  /// The app's page colour (the scaffold's, `surface`) in each mode, as
  /// the widget tests and the probe measured it.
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
    while Self.channelDiff(pageColour(s), want) > 2 && Date() < deadline {
      usleep(300_000)
      s = shot()
    }
    let got = pageColour(s)
    print("V02 ios page in \(Self.name(appearance)): \(Self.hex(got))")
    XCTAssertLessThanOrEqual(
      Self.channelDiff(got, want), 2,
      "the app's page is \(Self.hex(got)), not \(Self.name(appearance))'s \(Self.hex(want))", file: file, line: line)
    return Self.channelDiff(got, want) <= 2
  }

  /// Puts the simulator's appearance back as it was when the test began,
  /// checks it reads back, and checks the app's page shows it.
  private func restoreAppearance(file: StaticString = #filePath, line: UInt = #line) {
    setAppearance(appearanceAtStart, file: file, line: line)
    mode = nil
    guard Self.page[appearanceAtStart] != nil else {
      print("V02 ios appearance put back to \(Self.name(appearanceAtStart)); the page colour is not checked")
      return
    }
    open("good-material")
    expectPage(appearanceAtStart, file: file, line: line)
    print("V02 ios appearance put back to \(Self.name(appearanceAtStart))")
  }

  /// Runs `body` in light mode and then in dark, by the simulator's own
  /// appearance, then puts the appearance back. `body` is given the mode's
  /// name; it opens its example with `openIn`.
  ///
  /// The witness that the mode took is the app's page colour, read with
  /// an example open. On CI's iOS 26.5 simulator the dark appearance did
  /// not take for V01's tests (the page stayed #FBF8FF), and on the local
  /// simulator it took only after the simulator was booted again. Where
  /// the page does not show the mode within 10 s, the system's own drawing
  /// is the witness, independent of the app: the Settings app's
  /// background. Only when Settings does not draw the mode either (the
  /// known simulator fault) is the test skipped, with that reason, after
  /// the appearance is put back; where Settings draws it and the app does
  /// not, the test fails. Nothing is measured in the wrong mode.
  private func inEachMode(_ modes: [XCUIDevice.Appearance] = [.light, .dark], _ body: (String) -> Void) throws {
    for a in modes {
      // Set before the appearance changes, so that tearDown puts it back
      // even if the test stops while it is being set.
      mode = a
      setAppearance(a)
      guard pageShows(a) else {
        let system = systemDraws(a)
        restoreAppearance()
        if system == false {
          throw XCTSkip("the simulator did not draw \(Self.name(a)) mode: XCUIDevice.appearance read back, and the system's own Settings app and the app's page both stayed another colour, so nothing is measured in it")
        }
        XCTFail("\(Self.name(a)) mode: the app's page did not show it, and the system's Settings app \(system == true ? "drew it" : "showed neither mode"), so this is not the known simulator fault")
        return
      }
      body(Self.name(a))
    }
    restoreAppearance()
  }

  /// The system's own witness of `appearance`, independent of the app: the
  /// Settings app's grouped background, at its left margin halfway down
  /// the screen, within 10 s (light #F2F2F7, dark #000000: every channel
  /// above 0xE0, or every channel below 0x20). true when it shows the mode,
  /// false when it shows the other, nil when it shows neither. Logged.
  private func systemDraws(_ appearance: XCUIDevice.Appearance) -> Bool? {
    settings.terminate()
    settings.launch()
    let dark = appearance == .dark
    func reads(_ c: UInt32) -> Bool? {
      let ch = [c >> 16 & 0xFF, c >> 8 & 0xFF, c & 0xFF]
      if ch.allSatisfy({ $0 < 0x20 }) { return dark }
      if ch.allSatisfy({ $0 > 0xE0 }) { return !dark }
      return nil
    }
    let deadline = Date().addingTimeInterval(10)
    var c: UInt32 = 0
    repeat {
      usleep(500_000)
      let s = shot()
      c = s.at(Int(4 * s.scale), s.height / 2)
    } while reads(c) != true && Date() < deadline
    print("V02 ios Settings background with \(Self.name(appearance)) set: \(Self.hex(c))")
    settings.terminate()
    app.activate()
    return reads(c)
  }

  /// Whether the app's page, with good-material open, is the colour of
  /// `appearance` within 10 s; logged, and no failure if not.
  private func pageShows(_ appearance: XCUIDevice.Appearance) -> Bool {
    guard let want = Self.page[appearance] else { return true }
    open("good-material")
    let deadline = Date().addingTimeInterval(10)
    var got = pageColour(shot())
    while Self.channelDiff(got, want) > 2 && Date() < deadline {
      usleep(300_000)
      got = pageColour(shot())
    }
    print("V02 ios page with \(Self.name(appearance)) set: \(Self.hex(got))")
    return Self.channelDiff(got, want) <= 2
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
    print("V02 ios \(tag) \"\(what)\": \(m)")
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
    print("V02 ios \(tag) \(what): \(e)")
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
    let drawn = Self.changed(rest, now, now.px(target.frame), excluding: excluding)
    let elsewhere = others.map { Self.changed(rest, now, now.px($0.frame)) }
    print("V02 ios \(tag) focus on \(target.label.debugDescription): \(drawn) pixels changed outside its texts; elsewhere \(elsewhere)")
    XCTAssertGreaterThan(drawn, 1000, "\(tag): Tab drew nothing on \(target.label)", file: file, line: line)
    XCTAssertEqual(elsewhere, others.map { _ in 0 }, "\(tag): Tab changed another control", file: file, line: line)
  }

  /// The witness that focus left `target`: in `now`, its frame is as it
  /// was at rest.
  private func expectFocusGone(
    _ tag: String, from target: XCUIElement, rest: Shot, now: Shot, file: StaticString = #filePath, line: UInt = #line
  ) {
    let left = Self.changed(rest, now, now.px(target.frame))
    print("V02 ios \(tag) focus gone from \(target.label.debugDescription): \(left) pixels differ from rest")
    XCTAssertEqual(left, 0, "\(tag): \(target.label) is not back as it was at rest", file: file, line: line)
  }

  // MARK: Tests

  func testContrastRatioIsWCAGs() {
    XCTAssertEqual(Self.ratio(0x000000, 0xFFFFFF), 21, accuracy: 0.01)
    XCTAssertEqual(Self.ratio(0x767676, 0xFFFFFF), 4.54, accuracy: 0.01)
    XCTAssertEqual(Self.ratio(0x949494, 0xFFFFFF), 3.03, accuracy: 0.01)
    XCTAssertEqual(Self.ratio(0xFFFFFF, 0xFFFFFF), 1, accuracy: 0.001)
  }

  /// A Material outlined field's hint: inside the 48-point box, below the
  /// floating label.
  private static func hintArea(_ field: CGRect) -> CGRect {
    CGRect(x: field.minX + 8, y: field.minY + 6, width: field.width - 16, height: 36)
  }

  /// A Material field's error: the 20 points below the 48-point box.
  private static func errorArea(_ field: CGRect) -> CGRect {
    CGRect(x: field.minX + 4, y: field.minY + 50, width: field.width - 8, height: 20)
  }

  /// What is measured on one example: each text and each edge.
  struct Measures: CustomStringConvertible {
    var texts: [(String, TextMeasure)] = []
    var edges: [(String, Edge)] = []
    var colours: [UInt32] { texts.map { $0.1.colour } + edges.map { $0.1.edge } }
    func text(_ k: String) -> TextMeasure? { texts.first { $0.0 == k }?.1 }
    func edge(_ k: String) -> Edge? { edges.first { $0.0 == k }?.1 }
    var description: String {
      (texts.map { "\"\($0.0)\" \($0.1)" } + edges.map { "\($0.0) \($0.1)" }).joined(separator: "; ")
    }
  }

  /// Opens `slug` in the current mode and measures its texts and edges;
  /// nil after a failure.
  private func measured(_ slug: String, _ tag: String, file: StaticString = #filePath, line: UInt = #line) -> Measures? {
    guard let s = openIn(slug, file: file, line: line) else { return nil }
    let page = pageColour(s)
    var m = Measures()
    let field = id(slug, "email").frame
    func add(_ what: String, _ box: CGRect?) {
      if let t = text(tag, what, s, box, file: file, line: line) { m.texts.append((what, t)) }
    }
    if Self.material.contains(slug) {
      add("body", frameBox(s, element(labelled: Self.body)))
      add("label", Self.inkBox(s, Self.floatingLabelArea(field)))
      add("hint", Self.inkBox(s, Self.hintArea(field)))
      if slug == "bad-hovered-error" { add("error", Self.inkBox(s, Self.errorArea(field))) }
      let send = id(slug, "send").frame
      add("send", Self.inkBox(s, Self.buttonTextArea(send)))
      m.edges.append(("field edge", edge(tag, "field edge", s, page: page, field.minX - 4, field.minY + 24, 1, 0, 10, file: file, line: line)))
      m.edges.append(("button outline", edge(tag, "button outline", s, page: page, send.minX - 2, send.midY, 1, 0, 10, file: file, line: line)))
    } else {
      add("label", Self.inkBox(s, Self.labelAboveArea(field)))
      add("placeholder", Self.inkBox(s, Self.insideArea(field)))
      m.edges.append(("field edge", edge(tag, "field edge", s, page: page, field.minX - 2, field.midY, 1, 0, 6, file: file, line: line)))
    }
    print("V02 ios \(tag): \(m)")
    return m
  }

  /// Every example, in light mode or in dark, with Increase Contrast off
  /// and then on (the switch read back each time), measured afresh after
  /// each turn. Good examples: off, every text 4.5:1 or more and every edge
  /// 3:1 or more; on, every text 7:1 or more, none weaker than off, every
  /// edge 3:1 or more and changed, and the field's own texts changed (the
  /// witness that the setting reached the app). bad-ignores-preference and
  /// bad-no-contrast-variant: on, every colour as off (their defect), every
  /// text still 4.5:1 or more, while the good example of their kind,
  /// measured in the same run, changed. bad-hovered-error at rest: every
  /// text 4.5:1 or more, and on, its label, error, and edge 7:1 or more
  /// (its defect needs a pointer: not measured here).
  func testIncreaseContrastInLightMode() throws { try increaseContrastIn(.light) }

  func testIncreaseContrastInDarkMode() throws { try increaseContrastIn(.dark) }

  private func increaseContrastIn(_ appearance: XCUIDevice.Appearance) throws {
    guard try savedThenOff(Self.display, Self.increaseContrast) else { return }
    let slugs = Self.screens.keys.sorted()
    try inEachMode([appearance]) { m in
      var off: [String: Measures] = [:], on: [String: Measures] = [:]
      for slug in slugs { off[slug] = measured(slug, "\(slug) \(m) off") }
      guard increaseContrast(true) else { return }
      for slug in slugs { on[slug] = measured(slug, "\(slug) \(m) on") }
      _ = increaseContrast(false)
      for slug in ["good-material", "good-cupertino"] {
        guard let a = off[slug], let b = on[slug] else { continue }
        for (k, t) in a.texts { XCTAssertGreaterThanOrEqual(t.lowest, 4.5, "1.4.3: \(slug) \(m) off \(k): \(t)") }
        for (k, e) in a.edges { XCTAssertGreaterThanOrEqual(e.outside, 3, "1.4.11: \(slug) \(m) off \(k): \(e)") }
        for (k, t) in b.texts {
          XCTAssertGreaterThanOrEqual(t.lowest, 7, "7:1: \(slug) \(m) on \(k): \(t)")
          if let was = a.text(k) { XCTAssertGreaterThanOrEqual(t.lowest, was.lowest - 0.05, "\(slug) \(m) \(k) weaker on") }
        }
        for (k, e) in b.edges {
          XCTAssertGreaterThanOrEqual(e.outside, 3, "1.4.11: \(slug) \(m) on \(k): \(e)")
          if let was = a.edge(k) { XCTAssertGreaterThan(Self.channelDiff(e.edge, was.edge), 2, "\(slug) \(m) \(k) unchanged") }
        }
        for k in slug == "good-material" ? ["label", "hint", "send"] : ["placeholder"] {
          if let x = a.text(k), let y = b.text(k) {
            XCTAssertGreaterThan(Self.channelDiff(x.colour, y.colour), 2, "\(slug) \(m) \(k) did not change")
          }
        }
      }
      for (bad, good) in [("bad-ignores-preference", "good-material"), ("bad-no-contrast-variant", "good-cupertino")] {
        guard let a = off[bad], let b = on[bad] else { continue }
        // Defect: Increase Contrast changes nothing drawn.
        XCTAssertEqual(a.colours.count, b.colours.count, "\(bad) \(m)")
        for (x, y) in zip(a.colours, b.colours) {
          XCTAssertLessThanOrEqual(Self.channelDiff(x, y), 2, "\(bad) \(m): \(Self.hex(x)) became \(Self.hex(y))")
        }
        for (k, t) in b.texts { XCTAssertGreaterThanOrEqual(t.lowest, 4.5, "1.4.3: \(bad) \(m) on \(k): \(t)") }
        if let ga = off[good], let gb = on[good] {
          XCTAssertTrue(zip(ga.colours, gb.colours).contains { Self.channelDiff($0, $1) > 2 },
                        "\(good), the witness, changed in the same run")
        }
      }
      if let a = off["bad-hovered-error"], let b = on["bad-hovered-error"] {
        for (k, t) in a.texts + b.texts { XCTAssertGreaterThanOrEqual(t.lowest, 4.5, "1.4.3: bad-hovered-error \(m) \(k): \(t)") }
        for k in ["label", "error"] {
          if let t = b.text(k) { XCTAssertGreaterThanOrEqual(t.lowest, 7, "bad-hovered-error \(m) on \(k): \(t)") }
        }
        if let e = b.edge("field edge") { XCTAssertGreaterThanOrEqual(e.outside, 7, "bad-hovered-error \(m) on edge: \(e)") }
      }
    }
  }

  /// The good examples with Increase Contrast on, light or dark: the
  /// field's texts 7:1 or more with keyboard focus (Tab, no modifier;
  /// `hasKeyboardFocus` the witness), each measured twice 600 ms apart as
  /// the cursor blinks; good-material's field edge with focus 3:1 or more.
  func testGoodExamplesWithFocusAndIncreaseContrastInLightMode() throws { try focusedWithIncreaseContrast(.light) }

  func testGoodExamplesWithFocusAndIncreaseContrastInDarkMode() throws { try focusedWithIncreaseContrast(.dark) }

  private func focusedWithIncreaseContrast(_ appearance: XCUIDevice.Appearance) throws {
    guard try savedThenOff(Self.display, Self.increaseContrast) else { return }
    guard increaseContrast(true) else { return }
    try inEachMode([appearance]) { m in
      for slug in ["good-material", "good-cupertino"] {
        guard let rest = openIn(slug) else { continue }
        let field = id(slug, "email")
        let frame = field.frame
        let boxes: [(String, CGRect?)] = slug == "good-material"
          ? [("label", Self.inkBox(rest, Self.floatingLabelArea(frame))), ("hint", Self.inkBox(rest, Self.hintArea(frame)))]
          : [("label", Self.inkBox(rest, Self.labelAboveArea(frame))), ("placeholder", Self.inkBox(rest, Self.insideArea(frame)))]
        var reached = false
        for _ in 0..<6 where !reached {
          tab()
          reached = hasKeyboardFocus(field)
        }
        XCTAssertTrue(reached, "\(slug) \(m): Tab did not reach the field")
        guard reached else { continue }
        expectStill("\(slug) \(m) focused", field, frame)
        let s = shot()
        for (what, box) in boxes {
          let tag = "\(slug) \(m) on focused"
          let a = text("\(tag) (1 of 2)", what, s, box)
          usleep(600_000)
          let b = text("\(tag) (2 of 2)", what, shot(), box)
          for t in [a, b].compactMap({ $0 }) { XCTAssertGreaterThanOrEqual(t.lowest, 7, "\(tag) \(what): \(t)") }
        }
        let page = pageColour(s)
        let e = slug == "good-material"
          ? edge("\(slug) \(m) on focused", "field edge", s, page: page, frame.minX - 4, frame.minY + 24, 1, 0, 10)
          : edge("\(slug) \(m) on focused", "field edge", s, page: page, frame.minX - 2, frame.midY, 1, 0, 6)
        XCTAssertGreaterThanOrEqual(e.outside, 3, "1.4.11: \(slug) \(m) focused edge: \(e)")
      }
    }
    _ = increaseContrast(false)
  }

  // MARK: L4

  // Everything VoiceOver says from the top of the screen to its end
  // (V02Walk), judged whole: the screen's own stops first, which tie the
  // walk to this example (its title, its description and, for a bad
  // example, its defect, then the "Example" heading), then the example's,
  // each compared with its runs of white space made one space. Increase
  // Contrast is off: a colour is not spoken, and nothing VoiceOver says
  // changes with it.
  struct Speech {
    let slug: String
    let screen: [String]
    let content: [String]
  }

  static func screenStops(_ slug: String) -> [String] {
    let lines = screens[slug]!
    return ["\(lines[0]) Heading"] + lines.dropFirst() + ["Example Heading"]
  }

  // V01's readings of the same kinds of element (V01's iOS VoiceOver
  // transcript): the Material field says its label, the Cupertino field its
  // name and placeholder. Written as predictions and checked against the
  // first walk (docs/evidence/probes/v02/voiceover-ios-round1.txt).
  static let materialField = "Email Text field Double tap to edit."
  /// The field in error: its label and its error, then the error again
  /// after the role (the first walk, 2026-12-03, read "Email\nEnter an
  /// email address Text field Enter an email address Double tap to edit.",
  /// over 64 characters, so the error became "Not valid").
  static let errorField = "Email Not valid Text field Not valid Double tap to edit."
  static let cupertinoField = "Email Required Text field Double tap to edit."

  static let speech: [Speech] = [
    Speech(slug: "good-material", screen: screenStops("good-material"), content: [body, materialField, "Send Button"]),
    Speech(slug: "good-cupertino", screen: screenStops("good-cupertino"), content: [cupertinoField]),
    Speech(
      slug: "bad-ignores-preference", screen: screenStops("bad-ignores-preference"),
      content: [body, materialField, "Send Button"]),
    Speech(
      slug: "bad-hovered-error", screen: screenStops("bad-hovered-error"),
      content: [body, errorField, "Send Button"]),
    Speech(slug: "bad-no-contrast-variant", screen: screenStops("bad-no-contrast-variant"), content: [cupertinoField]),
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
    let long = Speech(slug: "good-cupertino", screen: Self.screenStops("good-cupertino"), content: [String(repeating: "x", count: 64)])
    XCTAssertFalse(V02Walk.judge(long.screen + long.content, reachedEnd: true, long).isEmpty)
  }

  func testTheJudgeTiesAWalkToItsScreen() {
    let bad = Self.speech.first { $0.slug == "bad-ignores-preference" }!
    let other = Self.speech.first { $0.slug == "good-material" }!
    let screen = bad.screen, content = bad.content
    let right = screen + content
    let swapped = [content[1], content[0]] + content.dropFirst(2)
    let cases: [(String, [String], Bool, Bool)] = [
      ("the whole screen", right, true, true),
      ("the walk did not reach the end", right, false, false),
      ("another example's screen, the same content", other.screen + content, true, false),
      ("no title", Array(screen.dropFirst()) + content, true, false),
      ("an empty title", [""] + screen.dropFirst() + content, true, false),
      ("the title with no role word", [Self.screens["bad-ignores-preference"]![0]] + screen.dropFirst() + content, true, false),
      ("another example's title", [other.screen[0]] + screen.dropFirst() + content, true, false),
      ("no description", [screen[0]] + screen.dropFirst(2) + content, true, false),
      ("a good example's description", [screen[0], other.screen[1]] + screen.dropFirst(2) + content, true, false),
      ("no defect", Array(screen.prefix(2)) + screen.dropFirst(3) + content, true, false),
      ("another example's defect",
       Array(screen.prefix(2)) + [Self.screens["bad-hovered-error"]![2]] + screen.dropFirst(3) + content, true, false),
      ("no stops before the heading", ["Example Heading"] + content, true, false),
      ("the title read twice", [screen[0]] + screen + content, true, false),
      ("two content stops swapped", screen + swapped, true, false),
      ("a stop after the end", right + ["Extra"], true, false),
      ("nothing after the heading", screen, true, false),
      ("the last stop missing", screen + content.dropLast(), true, false),
      ("the field read with its error", screen + [content[0], Self.errorField, content[2]], true, false),
      ("a stop with another word", screen + [content[0] + " selected"] + content.dropFirst(), true, false),
    ]
    for (what, stops, reachedEnd, ok) in cases {
      XCTAssertEqual(V02Walk.judge(stops, reachedEnd: reachedEnd, bad).isEmpty, ok, what)
    }
  }

  func testTheCollectorFailsADuplicateStopAndAnUnwitnessedEnd() {
    let walk = Self.speech[0].screen + Self.speech[0].content
    func run(_ moves: [String], back: String, again: String) -> V02Walk.Result {
      var i = 0
      return V02Walk.collect(
        next: { defer { i += 1 }; return i < moves.count ? moves[i] : moves.last! },
        back: { back }, forward: { again })
    }
    let last = walk.last!, before = walk[walk.count - 2]
    let cases: [(String, V02Walk.Result, Bool)] = [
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
      ("a walk that runs out of moves", V02Walk.collect(max: 3, next: { "x\(Int.random(in: 0..<1_000_000))" }, back: { "" }, forward: { "" }), false),
    ]
    for (what, result, whole) in cases {
      XCTAssertEqual(result.reachedEnd && result.problem == nil, whole, "\(what): \(result)")
    }
    let right = run(walk + [last, last], back: before, again: last)
    XCTAssertEqual(right.stops, walk)
    XCTAssertEqual(V02Walk.judge(right.stops, reachedEnd: right.reachedEnd, Self.speech[0]), [])
    let dup = run([walk[0], walk[0]] + walk.dropFirst() + [last, last], back: before, again: last)
    XCTAssertEqual(dup.stops, [walk[0], walk[1]])
  }

  /// The pixel accessor's bounds (the reviews of V01 and V03, 2026-12-03):
  /// a pixel outside the capture is refused, where flat indexing would read
  /// it from another row. `at` stops the test on one; `inside` is its test.
  func testThePixelAccessorRefusesAPixelOutsideTheCapture() {
    let s = Shot(width: 3, height: 2, data: [UInt8](repeating: 0, count: 24), scale: 1)
    XCTAssertTrue(s.inside(2, 1))
    for (x, y) in [(-1, 0), (3, 0), (0, 2), (0, -1)] { XCTAssertFalse(s.inside(x, y), "(\(x), \(y))") }
    XCTAssertEqual(s.at(2, 1), 0)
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
    // Increase Contrast is not set: the examples' nodes and words are the
    // same with and without the request (the widget tests' semantics
    // group, both ways). (The first walk set and put back a switch that was
    // already off, and the put-back's Settings app did not find the switch
    // after the walk; the second, which only read it, could not read it.)
    // What the walk claims, light mode with Increase Contrast off, is
    // witnessed on the rendered page before it (the reviews of V01 and
    // V03, 2026-12-03): the appearance set light, read back, and the page
    // drawn #FBF8FF (openIn); good-material's field label drawn in the
    // standard scheme's #46464F, where Increase Contrast draws it #000000
    // (the negative control is the tree tests' own measure with it on:
    // testIncreaseContrastInLightMode reads #000000 there). The appearance
    // is put back by tearDown, checked.
    mode = .light
    setAppearance(.light)
    guard let seen = measured("good-material", "VoiceOver's witness, light, Increase Contrast off"),
          let label = seen.text("label") else {
      XCTFail("the witness of light mode with Increase Contrast off could not be measured")
      return
    }
    XCTAssertEqual(Self.hex(label.colour), "#46464F", "good-material's label drawn with Increase Contrast off: \(seen)")
    let voiceOver = XCUIDevice.shared.voiceOverService
    // VoiceOver's state read first and put back after, checked; each walk
    // starts from the off baseline, turns it on, and puts it back off.
    try v02VoiceOverOffBaseline(voiceOver)
    for example in Self.speech {
      open(example.slug)
      let walk = try V02Walk.walk(voiceOver)
      let problems = (walk.problem.map { [$0] } ?? []) + V02Walk.judge(walk.stops, reachedEnd: walk.reachedEnd, example)
      let heading = walk.stops.map(VoiceOverWalk.normalized).lastIndex(of: "Example Heading")
      let shown = problems.isEmpty
        ? Array(walk.stops[(heading! + 1)...]).map(VoiceOverWalk.normalized)
        : walk.stops.map { $0.debugDescription }
      print("V02VO \(example.slug) | \(shown.joined(separator: " / "))")
      for p in problems { XCTFail("\(example.slug): \(p)") }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}

/// V02's VoiceOver walk, from the top of the screen to its end, keeping
/// each utterance as the service gave it, and judging how it ended: S16's
/// S16Walk (S16LanguagePagePartsUITests.swift), as V01 copied it whole
/// (V01Walk), with V12's handling of VoiceOver's state (V12Walk.walk:
/// VoiceOverState.withOn, here V02VoiceOverState) and a judge that refuses
/// an expected utterance of 64 characters or more. C03Walk, shared, is not
/// used.
///
/// A move that reads the same words as the stop before it is one of two
/// things: the cursor did not move, at the last element, or a second
/// element read alike (or speech the service gave again while nothing new
/// was said, as `currentSpeech()` does). The words cannot tell them apart,
/// so the collector does not count a repeat as the end by itself:
///
/// - A repeat followed by a different utterance is a stop read twice in a
///   row mid-screen, and the walk fails ("a duplicate stop"); it is never
///   dropped. No V02 screen has two neighbouring elements that read alike,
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
enum V02Walk {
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
  /// exactly the example's content, each normalized,.
  static func judge(_ stops: [String], reachedEnd: Bool, _ example: V02HighContrastUITests.Speech) -> [String] {
    var problems: [String] = []
    for u in example.screen + example.content where u.count >= 64 {
      problems.append("\"\(u)\" is 64 characters or more, which the service cannot return whole")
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
  /// V12's: turns VoiceOver on, walks to the end of the screen (collect),
  /// and puts back the state it found, checked (V02VoiceOverState.withOn);
  /// a failed restore fails the walk, whether the walk itself passed or
  /// not. A move with no speech is handled as VoiceOverWalk.forward does
  /// (afterNoSpeech).
  @available(iOS 27.0, *)
  static func walk(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    try V02VoiceOverState.withOn(voiceOver) { try walkOn(voiceOver) }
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
