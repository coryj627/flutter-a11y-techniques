// L3 (tree and pixels) and L4 (VoiceOver) for V09 Reduced motion and
// animation control on iOS. Spec: docs/specs/V09-reduced-motion.md,
// section 6.
//
// Motion is judged from screenshots over time, never from one: the pixels
// of a region (the van's track, or the light's status row, by the
// element's frame) are fingerprinted in a series of XCUIScreen screenshots
// spaced irregularly, so that a cycle cannot alias with the spacing;
// "moves" needs several different fingerprints, "still" every one the same
// for longer than the van's whole cycle. Before a region is read, the
// page's own colour (the light theme's surface) is checked beside it in the
// same screenshot; a region not wholly inside the screenshot is refused,
// never clipped; a read outside it throws.
//
// iOS asks for less motion through Reduce Motion, which sets only
// AccessibilityFeatures.reduceMotion (V12, FL-502; V09's probe,
// docs/evidence/probes/v09/). It is set through the simulator's own
// Settings app, as V12's tests set it: each test reads the switch first,
// registers a teardown block that puts that value back and checks it, sets
// the off baseline and checks it, and checks every turn on the switch
// itself. That the app was told is witnessed on the screen by good-pause's
// button, named for what it will do ("Play animation" when paused). The
// simulator's Motion page has no Dim Flashing Lights switch (the probe), so
// nothing here sets it.
import XCTest

final class V09ReducedMotionUITests: XCTestCase, TechniqueUITest {
  static let technique = "V09"
  let app = XCUIApplication()
  let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")

  override func setUp() {
    super.setUp()
    continueAfterFailure = true
  }

  /// Each example's title and the lines above its "Example" heading, as
  /// the screen shows them (ExampleScreen in lib/app/screens.dart).
  static let screens: [String: [String]] = [
    "good-pause": ["Animation with a pause button", "Good example for Reduced motion and animation control. Material."],
    "good-blink": ["Light that blinks once a second", "Good example for Reduced motion and animation control. Material."],
    "bad-no-pause": [
      "Animation with no pause", "Bad example for Reduced motion and animation control. Widgets layer.",
      "Defect: The van moves and cannot be paused.",
    ],
    "bad-ignores-setting": [
      "Animation that ignores the setting", "Bad example for Reduced motion and animation control. Material.",
      "Defect: It moves when the system asks for less motion.",
    ],
    "bad-fast-flash": [
      "Light that flashes fast", "Bad example for Reduced motion and animation control. Material.",
      "Defect: The light flashes four times a second.",
    ],
  ]

  static let slugs = ["good-pause", "good-blink", "bad-no-pause", "bad-ignores-setting", "bad-fast-flash"]
  static let vans = ["good-pause", "bad-no-pause", "bad-ignores-setting"]
  /// The examples that stop for the platform's request for less motion.
  static let following = ["good-pause", "good-blink", "bad-no-pause", "bad-fast-flash"]
  static let van = "Delivery van"
  static let status = "Live: the match has started."

  static func region(_ slug: String) -> String { vans.contains(slug) ? "v09-\(slug)-track" : "v09-\(slug)-status" }
  static func what(_ slug: String) -> String { vans.contains(slug) ? "animation" : "blinking" }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: element(labelled: Self.screens[slug]![0]), settle: 1_500_000, file: file, line: line)
  }

  private func button(_ slug: String) -> XCUIElement { element("v09-\(slug)-button") }

  /// Waits up to eight seconds for `slug`'s button to be labelled `want`.
  private func expectButton(_ slug: String, _ want: String, file: StaticString = #filePath, line: UInt = #line) {
    let deadline = Date().addingTimeInterval(8)
    while button(slug).label != want && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(button(slug).label, want, "\(slug)'s button", file: file, line: line)
  }

  // MARK: The simulator's Settings app (V12's helpers)

  static let motion = ["Accessibility", "Motion"]
  static let reduceMotion = "Reduce Motion"

  /// Opens Settings at its top and taps through `path`.
  private func openSettings(_ path: [String]) -> Bool {
    settings.terminate()
    settings.launch()
    for item in path {
      let cell = settings.descendants(matching: .any).matching(
        NSPredicate(format: "label == %@ AND (elementType == %d OR elementType == %d)",
                    item, XCUIElement.ElementType.cell.rawValue, XCUIElement.ElementType.button.rawValue)
      ).firstMatch
      var tries = 0
      while !(cell.exists && cell.isHittable) && tries < 10 {
        settings.swipeUp()
        tries += 1
      }
      guard cell.exists else { return false }
      cell.tap()
      usleep(800_000)
    }
    return true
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
    print("V09 switch \(name) now \(now ?? "?") after \(tries) taps")
    return now == want
  }

  /// The value the switch `name` under `path` reads now, "1" or "0"; nil
  /// when the switch cannot be found.
  private func readSwitch(_ path: [String], _ name: String) -> String? {
    guard openSettings(path) else { return nil }
    let sw = settingSwitch(name)
    return sw.exists ? sw.value as? String : nil
  }

  /// Reads the switch and keeps its value, and before anything is changed
  /// registers a teardown block that puts that value back and checks it,
  /// however the test ends. Then sets the switch off, the baseline, and
  /// checks it reads off. Returns whether both took.
  private func savedThenOff(_ path: [String], _ name: String) -> Bool {
    guard let original = readSwitch(path, name) else {
      XCTFail("\(name): its switch could not be read")
      return false
    }
    print("V09 switch \(name) was \(original) before the test")
    addTeardownBlock { [self] in
      let back = self.setSwitch(path, name, original == "1")
      XCTAssertTrue(back, "\(name) not put back to \(original)")
      XCTAssertEqual(self.readSwitch(path, name), original, "\(name) put back to \(original)")
      self.settings.terminate()
    }
    guard setSwitch(path, name, false) else {
      XCTFail("\(name) could not be set off for the baseline")
      return false
    }
    settings.terminate()
    return true
  }

  /// Turns the switch on or off and checks it reads so, then brings the
  /// app back.
  @discardableResult
  private func turn(_ name: String, on: Bool) -> Bool {
    let done = setSwitch(Self.motion, name, on)
    XCTAssertTrue(done, "\(name) could not be turned \(on ? "on" : "off")")
    app.activate()
    usleep(1_500_000)
    return done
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

  /// What XCUITest shows of each example after its heading: the region as
  /// static text, its button a button, both carrying their identifiers.
  static func tree(_ slug: String) -> [Seen] {
    let region = Seen(type: .staticText, label: vans.contains(slug) ? van : status, identifier: Self.region(slug))
    if slug == "bad-no-pause" { return [region] }
    return [region, Seen(type: .button, label: "Pause \(what(slug))", identifier: "v09-\(slug)-button")]
  }

  /// With Reduce Motion on, the good examples open paused and their buttons
  /// say "Play …", so the test sets its own baseline, Reduce Motion off,
  /// read first and put back after (Codex's review of 9355dca).
  func testEachExampleHasItsElements() {
    guard savedThenOff(Self.motion, Self.reduceMotion) else { return }
    for slug in Self.slugs {
      open(slug)
      let got = exampleElements()
      print("V09 ios tree \(slug): \(got)")
      XCTAssertEqual(got, Self.tree(slug), slug)
    }
  }

  // MARK: Pixels

  /// A read, a region or a screenshot the measure refuses.
  struct OutsideShot: Error, CustomStringConvertible {
    let description: String
  }

  struct Shot {
    let width: Int
    let height: Int
    let data: [UInt8]
    /// Pixels per point.
    let scale: CGFloat

    /// A screenshot of `width` by `height` pixels, four bytes each (red,
    /// green, blue, unused); anything else is refused.
    init(width: Int, height: Int, data: [UInt8], scale: CGFloat) throws {
      guard width > 0, height > 0, data.count == width * height * 4, scale.isFinite, scale > 0 else {
        throw OutsideShot(description: "a screenshot of \(width)x\(height) with \(data.count) bytes at a scale of \(scale)")
      }
      self.width = width
      self.height = height
      self.data = data
      self.scale = scale
    }

    /// The pixel at (x, y) as 0xRRGGBB; a read outside the screenshot
    /// throws, never wraps into another row.
    func at(_ x: Int, _ y: Int) throws -> UInt32 {
      guard x >= 0, y >= 0, x < width, y < height else {
        throw OutsideShot(description: "pixel (\(x), \(y)) is outside the \(width)x\(height) screenshot")
      }
      let o = (y * width + x) * 4
      return UInt32(data[o]) << 16 | UInt32(data[o + 1]) << 8 | UInt32(data[o + 2])
    }

    /// The pixels a frame in points spans: its edges rounded outwards. A
    /// frame that is not a finite region, that is empty, or that is not
    /// wholly inside the screenshot is refused, compared as floating point
    /// before any conversion to Int, and never clipped.
    func pixels(of frame: CGRect) throws -> (left: Int, top: Int, right: Int, bottom: Int) {
      let l = frame.minX * scale, t = frame.minY * scale, r = frame.maxX * scale, b = frame.maxY * scale
      guard !frame.isNull, !frame.isInfinite, l.isFinite, t.isFinite, r.isFinite, b.isFinite,
            l >= 0, t >= 0, r <= CGFloat(width), b <= CGFloat(height), r - l >= 1, b - t >= 1 else {
        throw OutsideShot(description: "frame \(frame) is outside the \(width)x\(height) screenshot, or empty")
      }
      return (Int(l.rounded(.down)), Int(t.rounded(.down)), Int(r.rounded(.up)), Int(b.rounded(.up)))
    }

    /// A fingerprint of every pixel of `frame` (points).
    func fingerprint(_ frame: CGRect) throws -> Int {
      let p = try pixels(of: frame)
      var h = Hasher()
      for y in p.top..<p.bottom { for x in p.left..<p.right { h.combine(try at(x, y)) } }
      return h.finalize()
    }

    /// The page's colour beside `frame`: the commonest colour of the 8
    /// pixels at the screenshot's left edge over the frame's rows.
    func pageBeside(_ frame: CGRect) throws -> UInt32 {
      let p = try pixels(of: frame)
      var counts: [UInt32: Int] = [:]
      for y in p.top..<p.bottom { for x in 0..<8 { counts[try at(x, y), default: 0] += 1 } }
      return counts.max { $0.value < $1.value || ($0.value == $1.value && $0.key > $1.key) }!.key
    }

    /// A screenshot's pixels, read from an image of 8 bits a channel, 32
    /// bits a pixel, in an RGB colour space; any other form is refused.
    /// Drawn into an sRGB context.
    static func of(_ cg: CGImage, pointWidth: CGFloat) throws -> Shot {
      guard cg.bitsPerComponent == 8, cg.bitsPerPixel == 32, cg.colorSpace?.model == .rgb else {
        let model = cg.colorSpace.map { "model \($0.model.rawValue)" } ?? "none"
        throw OutsideShot(description: "a screenshot image of \(cg.bitsPerComponent) bits a channel, \(cg.bitsPerPixel) a pixel, colour space \(model)")
      }
      let w = cg.width, h = cg.height
      var data = [UInt8](repeating: 0, count: w * h * 4)
      let space = CGColorSpace(name: CGColorSpace.sRGB)!
      let drawn: Bool = data.withUnsafeMutableBytes { buffer in
        guard let context = CGContext(
          data: buffer.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
          space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return false }
        context.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
        return true
      }
      guard drawn else { throw OutsideShot(description: "the screenshot could not be drawn into an sRGB context") }
      return try Shot(width: w, height: h, data: data, scale: CGFloat(w) / pointWidth)
    }
  }

  static func channelDiff(_ a: UInt32, _ b: UInt32) -> Int {
    max(abs(Int((a >> 16) & 255) - Int((b >> 16) & 255)),
        abs(Int((a >> 8) & 255) - Int((b >> 8) & 255)),
        abs(Int(a & 255) - Int(b & 255)))
  }

  /// The app's page colour in light appearance, and how far a screenshot's
  /// sRGB reading of it may be in a channel.
  static let lightPage: UInt32 = 0xFBF8FF
  static let lightPageTolerance = 2

  /// How many fingerprints differ from the one before.
  static func changes(_ prints: [Int]) -> Int { zip(prints, prints.dropFirst()).filter { $0 != $1 }.count }

  /// Motion: at least three different fingerprints, and at least half of
  /// the steps a change. A blinking light is the same at its two ends, and
  /// the fast light's cycle (250 ms) is close to the screenshots' spacing,
  /// so that ten screenshots of it gave only three different prints in a
  /// Chromium run (V09's evidence run of 2026-12-04): different
  /// fingerprints alone are not asked to be many.
  static func moves(_ prints: [Int]) -> Bool { Set(prints).count >= 3 && changes(prints) * 2 >= prints.count - 1 }

  /// The gaps between screenshots, in microseconds, used in turn:
  /// irregular, so that no cycle can line up with them and look still.
  static let gaps: [useconds_t] = [170_000, 230_000, 150_000, 210_000, 190_000, 260_000, 140_000, 200_000, 180_000, 240_000]

  private func shot() throws -> Shot {
    let image = XCUIScreen.main.screenshot().image
    guard let cg = image.cgImage else { throw OutsideShot(description: "the screenshot has no image") }
    return try Shot.of(cg, pointWidth: image.size.width)
  }

  /// Fingerprints of `slug`'s region in screenshots one gap apart, for at
  /// least `seconds` and at least `count` of them; the page's colour is
  /// checked beside the region in every one.
  private func samples(_ slug: String, seconds: Double, count: Int) throws -> [Int] {
    let frame = element(Self.region(slug)).frame
    var prints: [Int] = []
    let start = Date()
    var i = 0
    while prints.count < count || Date().timeIntervalSince(start) < seconds {
      let s = try shot()
      let page = try s.pageBeside(frame)
      guard Self.channelDiff(page, Self.lightPage) <= Self.lightPageTolerance else {
        throw OutsideShot(description: "\(slug): the page beside \(frame) is \(String(format: "#%06X", page)), not the light page")
      }
      prints.append(try s.fingerprint(frame))
      usleep(Self.gaps[i % Self.gaps.count])
      i += 1
    }
    print("V09 ios \(slug) over \(String(format: "%.1f", Date().timeIntervalSince(start))) s: \(prints.count) screenshots of \(frame), \(Set(prints).count) different, \(Self.changes(prints)) changes")
    return prints
  }

  private func expectMoves(_ slug: String, file: StaticString = #filePath, line: UInt = #line) throws {
    let prints = try samples(slug, seconds: 2, count: 10)
    XCTAssertTrue(Self.moves(prints), "\(slug) moves: \(Set(prints).count) different of \(prints.count), \(Self.changes(prints)) changes", file: file, line: line)
  }

  /// Every screenshot the same for 5.5 s, longer than the van's whole cycle.
  /// The first screenshot is taken a second after the call, so the frame
  /// that a press or a setting asked for has been drawn; motion that goes
  /// on is still seen, for the 5.5 s after.
  private func expectStill(_ slug: String, file: StaticString = #filePath, line: UInt = #line) throws {
    usleep(1_000_000)
    let prints = try samples(slug, seconds: 5.5, count: 20)
    let at = zip(prints, prints.dropFirst()).enumerated().filter { $0.element.0 != $0.element.1 }.map { $0.offset + 1 }
    XCTAssertEqual(Self.changes(prints), 0, "\(slug) is still: changes over \(prints.count) screenshots (at screenshots \(at))", file: file, line: line)
  }

  /// Runs `body`, which must throw OutsideShot whose description is exactly
  /// `message`: no throw, another error, or another message fails.
  private func refused(_ what: String, _ message: String, file: StaticString = #filePath, line: UInt = #line, _ body: () throws -> Any) {
    do {
      let result = try body()
      XCTFail("\(what): not refused; it gave \(result)", file: file, line: line)
    } catch let e as OutsideShot {
      XCTAssertEqual(e.description, message, "\(what): refused by its own guard", file: file, line: line)
    } catch {
      XCTFail("\(what): refused by another error, \(error)", file: file, line: line)
    }
  }

  func testTheMotionMeasureSeesMotionAndRefusesARegionOutsideTheScreenshot() throws {
    // A made-up screenshot, 10 by 4 pixels at 2 pixels a point: wide enough
    // for the page band's eight columns.
    let w = 10, h = 4
    func make(_ change: (Int, Int, UInt32)? = nil) throws -> Shot {
      var data = [UInt8](repeating: 0, count: w * h * 4)
      for i in 0..<(w * h) { data[i * 4] = 0xFB; data[i * 4 + 1] = 0xF8; data[i * 4 + 2] = 0xFF }
      if let (x, y, c) = change {
        let o = (y * w + x) * 4
        data[o] = UInt8((c >> 16) & 255); data[o + 1] = UInt8((c >> 8) & 255); data[o + 2] = UInt8(c & 255)
      }
      return try Shot(width: w, height: h, data: data, scale: 2)
    }
    // The frame (0.5, 0.5, 2, 1) points is pixels 1..<5 by 1..<3.
    let frame = CGRect(x: 0.5, y: 0.5, width: 2, height: 1)
    let plain = try make().fingerprint(frame)
    XCTAssertEqual(plain, try make().fingerprint(frame), "the same pixels, the same print")
    for (x, y) in [(1, 1), (4, 1), (1, 2), (4, 2)] {
      XCTAssertNotEqual(plain, try make((x, y, 0xFBF8FE)).fingerprint(frame), "(\(x), \(y)) changed")
    }
    for (x, y) in [(0, 1), (5, 1), (1, 0), (1, 3)] {
      XCTAssertEqual(plain, try make((x, y, 0x000000)).fingerprint(frame), "(\(x), \(y)) is outside")
    }
    XCTAssertEqual(try make().pageBeside(frame), Self.lightPage)
    XCTAssertTrue(Self.moves([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
    XCTAssertTrue(Self.moves([1, 2, 3, 4, 1, 2, 3, 4, 1, 2]))
    XCTAssertFalse(Self.moves(Array(repeating: 7, count: 10)), "still")
    XCTAssertFalse(Self.moves([1, 2, 1, 2, 1, 2, 1, 2, 1, 2]), "two states")
    XCTAssertTrue(Self.moves([1, 2, 3, 1, 2, 1, 3, 2, 1, 1]), "three prints, eight changes: the fast light aliased")
    XCTAssertFalse(Self.moves([1, 2, 3, 3, 3, 3, 3, 3, 2, 1]), "three prints, four changes")
    XCTAssertFalse(Self.moves([1, 1, 1, 1, 1, 2, 3, 4, 4, 4]), "one jump")
    XCTAssertEqual(Self.changes([3, 3, 3]), 0)
    XCTAssertEqual(Self.changes([1, 2, 1, 2, 1]), 4)

    let s = try make()
    let outside = " is outside the \(w)x\(h) screenshot, or empty"
    for (what, f) in [
      ("past the left edge", CGRect(x: -0.5, y: 0, width: 1, height: 1)),
      ("past the right edge", CGRect(x: 4.5, y: 0, width: 1, height: 1)),
      ("above the top", CGRect(x: 0, y: -0.5, width: 1, height: 1)),
      ("past the bottom", CGRect(x: 0, y: 1.5, width: 1, height: 1)),
      ("empty", CGRect(x: 1, y: 1, width: 0, height: 1)),
      ("null", CGRect.null),
      ("infinite", CGRect.infinite),
    ] {
      refused("a region \(what)", "frame \(f)\(outside)") { try s.fingerprint(f) }
      refused("a page band \(what)", "frame \(f)\(outside)") { try s.pageBeside(f) }
    }
    for (what, x, y) in [("past the right edge, which flat indexing would wrap", w, 0), ("past the left edge", -1, 1),
                         ("above the top", 0, -1), ("past the bottom", 0, h)] {
      refused("a read \(what)", "pixel (\(x), \(y)) is outside the \(w)x\(h) screenshot") { try s.at(x, y) }
    }
    // A screenshot narrower than the page band's eight columns: refused,
    // never clamped.
    let narrow = try Shot(width: 6, height: 4, data: [UInt8](repeating: 0, count: 6 * 4 * 4), scale: 2)
    refused("a page band past a narrow screenshot", "pixel (6, 1) is outside the 6x4 screenshot") { try narrow.pageBeside(frame) }
    refused("bytes that are not the size given", "a screenshot of 2x2 with 3 bytes at a scale of 1.0") {
      try Shot(width: 2, height: 2, data: [0, 0, 0], scale: 1)
    }
  }

  // MARK: WCAG 2.2.2: it moves, and a button pauses it

  func testEveryExampleMovesAtTheBaseline() throws {
    guard savedThenOff(Self.motion, Self.reduceMotion) else { return }
    for slug in Self.slugs {
      open(slug)
      try expectMoves(slug)
    }
  }

  /// The button pauses the motion and plays it again; its label says what
  /// it will do next. The same example moving before and after is the
  /// stillness measure's control.
  func testEachButtonPausesAndPlaysItsMotion() throws {
    guard savedThenOff(Self.motion, Self.reduceMotion) else { return }
    for slug in Self.slugs where slug != "bad-no-pause" {
      open(slug)
      expectButton(slug, "Pause \(Self.what(slug))")
      try expectMoves(slug)
      button(slug).tap()
      expectButton(slug, "Play \(Self.what(slug))")
      try expectStill(slug)
      button(slug).tap()
      expectButton(slug, "Pause \(Self.what(slug))")
      try expectMoves(slug)
    }
  }

  /// bad-no-pause has no control, and still moves after more than five
  /// seconds.
  func testBadNoPauseStillMovesAfterFiveSeconds() throws {
    guard savedThenOff(Self.motion, Self.reduceMotion) else { return }
    open("bad-no-pause")
    XCTAssertFalse(button("bad-no-pause").exists, "no button")
    usleep(5_500_000)
    try expectMoves("bad-no-pause")
  }

  // MARK: Less motion

  /// Reduce Motion on before each example opens: the examples that follow
  /// it open still, their buttons saying they will play; bad-ignores-
  /// setting moves in the same state, which is also the control that the
  /// measure sees motion there; and good-pause, opened after it, starts
  /// paused, the witness that the setting still reached the app.
  func testReduceMotionOnBeforeTheExampleOpens() throws {
    guard savedThenOff(Self.motion, Self.reduceMotion) else { return }
    XCTAssertTrue(setSwitch(Self.motion, Self.reduceMotion, true), "Reduce Motion could not be turned on")
    settings.terminate()
    for slug in Self.following {
      open(slug)
      if slug != "bad-no-pause" { expectButton(slug, "Play \(Self.what(slug))") }
      try expectStill(slug)
    }
    open("bad-ignores-setting")
    expectButton("bad-ignores-setting", "Pause animation")
    try expectMoves("bad-ignores-setting")
    open("good-pause")
    expectButton("good-pause", "Play animation")
  }

  /// Reduce Motion turned on while good-pause is open: it stops and its
  /// button says it will play; turned off, it moves again. Then bad-
  /// ignores-setting, open while it is turned on, moves on.
  func testReduceMotionTurnedOnWhileTheExampleIsOpen() throws {
    guard savedThenOff(Self.motion, Self.reduceMotion) else { return }
    open("good-pause")
    expectButton("good-pause", "Pause animation")
    try expectMoves("good-pause")
    guard turn(Self.reduceMotion, on: true) else { return }
    expectButton("good-pause", "Play animation")
    try expectStill("good-pause")
    turn(Self.reduceMotion, on: false)
    expectButton("good-pause", "Pause animation")
    try expectMoves("good-pause")

    open("bad-ignores-setting")
    try expectMoves("bad-ignores-setting")
    guard turn(Self.reduceMotion, on: true) else { return }
    expectButton("bad-ignores-setting", "Pause animation")
    try expectMoves("bad-ignores-setting")
    open("good-pause")
    expectButton("good-pause", "Play animation")
  }

  /// The user's own choice holds: with Reduce Motion on, good-pause opens
  /// paused, its button plays it, and it moves.
  func testTheButtonPlaysTheMotionWhenReduceMotionIsOn() throws {
    guard savedThenOff(Self.motion, Self.reduceMotion) else { return }
    XCTAssertTrue(setSwitch(Self.motion, Self.reduceMotion, true), "Reduce Motion could not be turned on")
    settings.terminate()
    open("good-pause")
    expectButton("good-pause", "Play animation")
    try expectStill("good-pause")
    button("good-pause").tap()
    expectButton("good-pause", "Pause animation")
    try expectMoves("good-pause")
  }

  // MARK: VoiceOver

  // What VoiceOver says for each example, from the top of the screen to its
  // end: its title as a heading, the screen's lines and the "Example"
  // heading, then the example's region and button.
  struct Speech {
    let slug: String
    /// What VoiceOver says above the "Example" heading.
    let screen: [String]
    /// What it says after the heading, to the end of the screen.
    let content: [String]
    /// The stop of `screen`, by index, that is judged by its first 64
    /// characters, whether the service returns it whole or cut there (V06's
    /// rule): the description line, which the app writes from the
    /// technique's title. The first evidence run (2026-12-04) heard the
    /// widgets layer's line of 68 characters whole, where V12's judge
    /// expected it cut. Every other expected utterance must be under 64
    /// characters.
    var cut: Set<Int> = [1]

    /// Stop `i` of `screen` cut at 64 characters, as the service may return it.
    func heard(_ i: Int) -> String { cut.contains(i) ? String(screen[i].prefix(64)) : screen[i] }

    /// Whether `said`, normalized, is what the service may return for stop
    /// `i` of `screen`: the stop exactly, or, for a cut stop, its first 64
    /// characters.
    func accepts(_ i: Int, _ said: String) -> Bool {
      let n = VoiceOverWalk.normalized
      return n(said) == n(screen[i]) || (cut.contains(i) && n(said) == n(heard(i)))
    }

    /// `screen` as the service can return it.
    var heardScreen: [String] { screen.indices.map(heard) }
  }

  static func screenStops(_ slug: String) -> [String] {
    let lines = screens[slug]!
    return ["\(lines[0]) Heading"] + lines.dropFirst() + ["Example Heading"]
  }

  static func contentStops(_ slug: String) -> [String] {
    let region = vans.contains(slug) ? van : status
    if slug == "bad-no-pause" { return [region] }
    return [region, "Pause \(what(slug)) Button"]
  }

  static let speech: [Speech] = slugs.map { Speech(slug: $0, screen: screenStops($0), content: contentStops($0)) }

  func testExpectedUtterancesAreShortEnough() {
    XCTAssertEqual(Self.speech.map { $0.slug }, Self.slugs)
    for example in Self.speech {
      for (i, utterance) in example.screen.enumerated() where !example.cut.contains(i) {
        XCTAssertLessThan(utterance.count, 64, "\(example.slug): \"\(utterance)\" is longer than VoiceOver's service returns")
      }
      for utterance in example.content {
        XCTAssertLessThan(utterance.count, 64, "\(example.slug): \"\(utterance)\" is longer than VoiceOver's service returns")
      }
      XCTAssertEqual(example.cut, [1], example.slug)
      XCTAssertTrue(example.heard(1).hasPrefix(example.slug.hasPrefix("good") ? "Good example for Reduced motion" : "Bad example for Reduced motion"), example.slug)
    }
    // The Material descriptions are 64 and 63 characters, whole; the
    // widgets layer's is 68, judged by its first 64.
    XCTAssertEqual(Self.speech[0].heard(1), "Good example for Reduced motion and animation control. Material.")
    XCTAssertEqual(Self.speech[2].heard(1), "Bad example for Reduced motion and animation control. Widgets la")
  }

  func testTheJudgeTiesAWalkToItsScreen() {
    let bad = Self.speech.first { $0.slug == "bad-ignores-setting" }!
    let good = Self.speech.first { $0.slug == "good-pause" }!
    let right = bad.heardScreen + bad.content
    var played = bad.content
    played[1] = "Play animation Button"
    let cases: [(String, [String], Bool, Bool)] = [
      ("the whole screen", right, true, true),
      ("the walk did not reach the end", right, false, false),
      ("its good counterpart's screen", good.heardScreen + bad.content, true, false),
      ("no title", Array(bad.heardScreen.dropFirst()) + bad.content, true, false),
      ("an empty title", [""] + bad.heardScreen.dropFirst() + bad.content, true, false),
      ("no defect", [bad.screen[0], bad.heard(1), bad.screen[3]] + bad.content, true, false),
      ("the description cut shorter", [bad.screen[0], String(bad.screen[1].prefix(40)), bad.screen[2], bad.screen[3]] + bad.content, true, false),
      ("the defect where the description is", [bad.screen[0], bad.screen[2], bad.screen[2], bad.screen[3]] + bad.content, true, false),
      ("no stops before the heading", ["Example Heading"] + bad.content, true, false),
      ("the button missing", bad.heardScreen + [bad.content[0]], true, false),
      ("the button named for playing", bad.heardScreen + played, true, false),
      ("the light's line where the van is", bad.heardScreen + [Self.status, bad.content[1]], true, false),
      ("a stop after the end", right + ["Extra"], true, false),
      ("the button read twice", right + [bad.content[1]], true, false),
      ("a long expected utterance", bad.heardScreen + [String(repeating: "x", count: 64), bad.content[1]], true, false),
    ]
    for (what, stops, reachedEnd, ok) in cases {
      XCTAssertEqual(V09Walk.judge(stops, reachedEnd: reachedEnd, bad).isEmpty, ok, what)
    }
    let long = Speech(slug: "bad-ignores-setting", screen: bad.screen, content: [String(repeating: "x", count: 64), bad.content[1]])
    XCTAssertFalse(V09Walk.judge(long.heardScreen + long.content, reachedEnd: true, long).isEmpty, "a long expected utterance is refused")

    // The widgets layer's description, 68 characters: heard whole (as in
    // the first evidence run) or cut at 64, it is right; its first 64 with
    // another ending, cut shorter, or another line of the same length is not.
    let widgets = Self.speech.first { $0.slug == "bad-no-pause" }!
    XCTAssertEqual(widgets.screen[1].count, 68)
    func withDescription(_ d: String) -> [String] { [widgets.screen[0], d, widgets.screen[2], widgets.screen[3]] + widgets.content }
    let descriptions: [(String, String, Bool)] = [
      ("whole", widgets.screen[1], true),
      ("cut at 64", widgets.heard(1), true),
      ("its first 64 and another ending", widgets.heard(1) + "X", false),
      ("cut at 63", String(widgets.screen[1].prefix(63)), false),
      ("its last character changed", String(widgets.screen[1].dropLast()) + "!", false),
    ]
    for (what, d, ok) in descriptions {
      XCTAssertEqual(V09Walk.judge(withDescription(d), reachedEnd: true, widgets).isEmpty, ok, "the widgets description \(what)")
    }
    // Only the description is judged this way: the defect cut at 40 fails.
    XCTAssertFalse(V09Walk.judge([widgets.screen[0], widgets.screen[1], String(widgets.screen[2].prefix(40)), widgets.screen[3]] + widgets.content,
                                 reachedEnd: true, widgets).isEmpty, "the defect cut")
  }

  func testTheCollectorFailsADuplicateStopAndAnUnwitnessedEnd() {
    let example = Self.speech[0]
    let walk = example.heardScreen + example.content
    func run(_ moves: [String], back: String, again: String) -> V09Walk.Result {
      var i = 0
      return V09Walk.collect(
        next: { defer { i += 1 }; return i < moves.count ? moves[i] : moves.last! },
        back: { back }, forward: { again })
    }
    let last = walk.last!, before = walk[walk.count - 2]
    let cases: [(String, V09Walk.Result, Bool)] = [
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
      ("a walk that runs out of moves", V09Walk.collect(max: 3, next: { "x\(Int.random(in: 0..<1_000_000))" }, back: { "" }, forward: { "" }), false),
    ]
    for (what, result, whole) in cases {
      XCTAssertEqual(result.reachedEnd && result.problem == nil, whole, "\(what): \(result)")
    }
    let right = run(walk + [last, last], back: before, again: last)
    XCTAssertEqual(right.stops, walk)
    XCTAssertEqual(V09Walk.judge(right.stops, reachedEnd: right.reachedEnd, example), [])
  }

  /// Each walk with Reduce Motion off, from its checked baseline, and
  /// VoiceOver from its own checked off baseline; both put back after.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    guard savedThenOff(Self.motion, Self.reduceMotion) else { return }
    let voiceOver = XCUIDevice.shared.voiceOverService
    try v09VoiceOverOffBaseline(voiceOver)
    for example in Self.speech {
      open(example.slug)
      let walk = try V09Walk.walk(voiceOver)
      let problems = (walk.problem.map { [$0] } ?? []) + V09Walk.judge(walk.stops, reachedEnd: walk.reachedEnd, example)
      let heading = walk.stops.map(VoiceOverWalk.normalized).lastIndex(of: "Example Heading")
      let shown = problems.isEmpty
        ? Array(walk.stops[(heading! + 1)...]).map(VoiceOverWalk.normalized)
        : walk.stops.map { $0.debugDescription }
      print("V09VO \(example.slug) | \(shown.joined(separator: " / "))")
      for p in problems { XCTFail("\(example.slug): \(p)") }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}

/// V09's VoiceOver walk: V06's V06Walk (branch v06-reflow-adaptive-layout),
/// itself V03's V03Walk and S16's S16Walk, copied whole, with V12's judge of
/// a cut description line and V09's VoiceOver state handling
/// (V09VoiceOverState.withOn). From the top of the screen to its end,
/// keeping each utterance as the service gave it, and judging how it ended.
/// C03Walk, shared, is not used.
///
/// A repeat followed by a different utterance is a stop read twice in a row
/// mid-screen, and the walk fails; two repeats in a row end the walk only
/// with a witness, one move back reading the stop before the last and one
/// move forward the last again; a walk that runs out of moves is not at
/// its end.
enum V09Walk {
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
  /// last "Example" heading must be exactly the example's screen stops as
  /// the service can return them, which ties it to this example's screen;
  /// and the stops after it exactly the example's content, each normalized.
  /// An expected utterance of 64 characters or more, other than the cut
  /// description, is refused: the service returns no more.
  static func judge(_ stops: [String], reachedEnd: Bool, _ example: V09ReducedMotionUITests.Speech) -> [String] {
    var problems: [String] = []
    for (i, utterance) in example.screen.enumerated() where !example.cut.contains(i) && utterance.count >= 64 {
      problems.append("\"\(utterance)\" is 64 characters or more, which the service cannot return whole")
    }
    for utterance in example.content where utterance.count >= 64 {
      problems.append("\"\(utterance)\" is 64 characters or more, which the service cannot return whole")
    }
    if !reachedEnd { problems.append("the walk did not reach the end of the screen") }
    let normal = stops.map(VoiceOverWalk.normalized)
    let screenWant = example.heardScreen.map(VoiceOverWalk.normalized)
    guard let heading = normal.lastIndex(of: screenWant.last!) else {
      return problems + ["no \"\(screenWant.last!)\" stop: \(normal)"]
    }
    let screen = Array(normal[...heading])
    if screen.count != screenWant.count || !screen.indices.allSatisfy({ example.accepts($0, screen[$0]) }) {
      problems.append("the screen's own stops were \(screen), not \(screenWant): not this example's screen")
    }
    let content = Array(normal[(heading + 1)...])
    let contentWant = example.content.map(VoiceOverWalk.normalized)
    if content != contentWant {
      problems.append("after the heading: \(content), where \(contentWant) was expected")
    }
    return problems
  }

  #if compiler(>=6.4)
  @available(iOS 27.0, *)
  static func walk(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    try V09VoiceOverState.withOn(voiceOver) { try walkOn(voiceOver) }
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
