// L3 (tree and pixels) and L4 (VoiceOver) for V04 Inverted colours on iOS.
// Spec: docs/specs/V04-inverted-colours.md.
//
// NOT COMPILED AND NOT RUN. This file was written while Xcode could not be
// used. What is taken from tests that did run: the Settings app's path and
// switch, and putting a switch back (V12AccessibilitySettingsUITests.swift;
// V12's probe recorded that Smart Invert sets the app's invertColors while it
// runs); reading pixels from a screenshot (V02HighContrastUITests.swift).
//
// What nobody has seen yet, and the first run has to settle:
//
// - Whether XCUIScreen's screenshot has the system's inversion in it. The
//   page decides, which the app never changes: see expectPictures. The branch
//   that turns out not to happen is then to be taken out.
// - If it has: whether a photo that Flutter has inverted gets its own colours
//   back. On Android it does not (FL-962).
// - A run that is ended by force leaves the switch as it was then, and the
//   next run takes that for what it found: as in V12, nothing outside the
//   test puts it back. Look at the switch after such a run.
// - Classic Invert. Its switch was not on the page V12 recorded, so nothing
//   here turns it on.
import XCTest

final class V04InvertedColoursUITests: XCTestCase, TechniqueUITest {
  static let technique = "V04"
  let app = XCUIApplication()
  let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")

  static let titles: [(slug: String, title: String)] = [
    ("good-photo", "Photo in an Image"),
    ("good-background", "Photo as a background"),
    ("good-one-colour", "One-colour icon"),
    ("bad-background", "Background not told"),
    ("bad-one-colour", "Icon inverted twice"),
  ]

  private static func isIcon(_ slug: String) -> Bool { slug.hasSuffix("one-colour") }

  override func setUp() {
    continueAfterFailure = true
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    let title = Self.titles.first { $0.slug == slug }!.title
    open(slug, waitingFor: element(labelled: title), file: file, line: line)
  }

  /// Waits up to 8 seconds for the example to say that it was told `on`.
  @discardableResult
  private func expectTold(_ slug: String, _ on: Bool, file: StaticString = #filePath, line: UInt = #line) -> Bool {
    let want = "Inverted colours: \(on ? "on" : "off")"
    let deadline = Date().addingTimeInterval(8)
    while element("v04-\(slug)-setting").label != want && Date() < deadline { usleep(200_000) }
    let said = element("v04-\(slug)-setting").label
    XCTAssertEqual(said, want, slug, file: file, line: line)
    usleep(500_000)
    return said == want
  }

  // --- Smart Invert, in the simulator's Settings app (V12's way) -----------

  private static let path = ["Accessibility", "Display & Text Size"]
  private static let smartInvert = "Smart Invert"

  private func scrollTo(_ element: XCUIElement) -> Bool {
    for _ in 0..<10 where !(element.exists && element.isHittable) { settings.swipeUp() }
    return element.exists && element.isHittable
  }

  /// The switch, with Settings opened at its page; nil if it is not found.
  private func openSwitch() -> XCUIElement? {
    settings.terminate()
    settings.launch()
    for item in Self.path {
      let cell = settings.descendants(matching: .any).matching(
        NSPredicate(format: "label == %@ AND (elementType == %d OR elementType == %d)",
                    item, XCUIElement.ElementType.cell.rawValue, XCUIElement.ElementType.button.rawValue)
      ).firstMatch
      guard scrollTo(cell) else { return nil }
      cell.tap()
      usleep(800_000)
    }
    let found = settings.switches[Self.smartInvert]
    return scrollTo(found) ? found : nil
  }

  /// Turns Smart Invert on or off, four taps at most, and returns whether its
  /// switch reads so.
  private func setSmartInvert(_ on: Bool) -> Bool {
    guard let found = openSwitch() else { return false }
    let want = on ? "1" : "0"
    for _ in 0..<4 where (found.value as? String) != want {
      found.coordinate(withNormalizedOffset: CGVector(dx: 0.93, dy: 0.5)).tap()
      usleep(2_500_000)
    }
    return (found.value as? String) == want
  }

  /// Reads the switch, registers the block that puts it back and checks it,
  /// and only then turns it off. False if any of it did not take.
  private func savedThenOff() -> Bool {
    guard let original = openSwitch()?.value as? String else {
      XCTFail("the switch \(Self.smartInvert) could not be read")
      return false
    }
    print("V04 \(Self.smartInvert) was \(original) before the test")
    addTeardownBlock { [self] in
      XCTAssertTrue(setSmartInvert(original == "1"), "\(Self.smartInvert) not put back to \(original)")
      settings.terminate()
    }
    let off = setSmartInvert(false)
    XCTAssertTrue(off, "\(Self.smartInvert) could not be turned off")
    return off
  }

  /// Turns the switch and goes back to the app, which has been running.
  private func turn(_ on: Bool) -> Bool {
    let done = setSmartInvert(on)
    XCTAssertTrue(done, "\(Self.smartInvert) could not be turned \(on ? "on" : "off")")
    app.activate()
    return done
  }

  // --- The tree -------------------------------------------------------------

  func testTheTreeWithTheSettingOff() {
    guard savedThenOff() else { return }
    for (slug, _) in Self.titles {
      open(slug)
      expectTold(slug, false)
      let picture = element("v04-\(slug)-picture")
      XCTAssertEqual(picture.label, Self.isIcon(slug) ? "Uploaded" : "Sunrise over two hills", slug)
      // ImageIcon gives its name alone.
      XCTAssertEqual(picture.elementType, Self.isIcon(slug) ? .staticText : .image, slug)
    }
  }

  // --- Pixels ---------------------------------------------------------------

  /// A picture's colours, a grid of 16 by 16; which of them are `flat`, the
  /// same colour 2 points away on each side; and the page's beside it.
  private struct Seen {
    let picture: [[Int]]
    let flat: [Bool]
    let page: [Int]
  }

  private func look(_ slug: String) -> Seen {
    let frame = element("v04-\(slug)-picture").frame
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
    let scale = CGFloat(w) / image.size.width
    func at(_ x: CGFloat, _ y: CGFloat) -> [Int] {
      let i = (Int(y * scale) * w + Int(x * scale)) * 4
      return [Int(data[i]), Int(data[i + 1]), Int(data[i + 2])]
    }
    var grid: [[Int]] = []
    var flat: [Bool] = []
    for j in 0..<16 {
      for i in 0..<16 {
        let x = frame.minX + frame.width * (CGFloat(i) + 0.5) / 16
        let y = frame.minY + frame.height * (CGFloat(j) + 0.5) / 16
        let here = at(x, y)
        let around = [at(x - 2, y), at(x + 2, y), at(x, y - 2), at(x, y + 2)]
        grid.append(here)
        flat.append(around.allSatisfy { beside in zip(beside, here).allSatisfy { abs($0 - $1) <= 12 } })
      }
    }
    return Seen(picture: grid, flat: flat, page: at(app.frame.width - 8, frame.midY))
  }

  private static func luminance(_ c: [Int]) -> Double {
    let l = c.map { v -> Double in
      let s = Double(v) / 255
      return s <= 0.04045 ? s / 12.92 : pow((s + 0.055) / 1.055, 2.4)
    }
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
  }

  private static func contrast(_ a: [Int], _ b: [Int]) -> Double {
    let x = luminance(a) + 0.05, y = luminance(b) + 0.05
    return max(x, y) / min(x, y)
  }

  /// How far apart the lightest and the darkest point of the picture are, in
  /// luminance. The photo has a pale sun and dark hills; where nothing was
  /// painted it is 0, and every check below on what was turned round, or was
  /// not, would say nothing.
  private static func spread(_ seen: Seen) -> Double {
    let lights = seen.picture.map { luminance($0) }
    return (lights.max() ?? 0) - (lights.min() ?? 0)
  }

  /// The contrasts with the page, in `seen`, of the points where the icon is
  /// solid in `off`: those with more than 13:1 there. Its soft edges are left
  /// out: while it is inverted they are drawn wrong (FL-963).
  private static func solid(_ off: Seen, _ seen: Seen) -> [Double] {
    off.picture.indices.filter { contrast(off.picture[$0], off.page) > 13 }
      .map { contrast(seen.picture[$0], seen.page) }
  }

  /// The largest difference in a channel, `a` taken through `by` first, where
  /// `a` is flat. At the edges in the picture Android draws the two unlike
  /// (FL-964), by code that iOS has too.
  private static func furthest(_ a: Seen, _ b: Seen, by: (Int) -> Int = { $0 }) -> Int {
    let points = a.picture.indices.filter { a.flat[$0] }
    XCTAssertGreaterThan(points.count, 150, "points that are not at an edge")
    return points.flatMap { i in zip(a.picture[i], b.picture[i]).map { abs(by($0) - $1) } }.max() ?? 255
  }

  /// Every example with Smart Invert off, on and off again while it is open.
  func testPicturesWhileSmartInvertIsTurnedOnAndOff() {
    guard savedThenOff() else { return }
    for (slug, _) in Self.titles {
      open(slug)
      guard expectTold(slug, false) else { return }
      let off = look(slug)
      guard turn(true), expectTold(slug, true) else { return }
      let on = look(slug)
      guard turn(false), expectTold(slug, false) else { return }
      let again = look(slug)
      print("V04 \(slug) page \(off.page) \(on.page) \(again.page) picture's middle "
            + "\(off.picture[136]) \(on.picture[136]) \(again.picture[136])")
      XCTAssertLessThanOrEqual(Self.furthest(off, again), 6, "\(slug): off again")
      expectPictures(slug, off, on)
    }
  }

  private func expectPictures(_ slug: String, _ off: Seen, _ on: Seen) {
    XCTAssertGreaterThan(Self.luminance(off.page), 0.8, "\(slug): a light page")
    let pageOn = Self.luminance(on.page)
    XCTAssertTrue(pageOn < 0.2 || pageOn > 0.8, "\(slug): the page with the setting on, \(on.page)")
    let systemIsInTheScreenshot = pageOn < 0.2
    if Self.isIcon(slug) {
      let drawn = Self.solid(off, on)
      XCTAssertGreaterThan(drawn.count, 20, "\(slug): an icon is there")
      // The same either way: inverting both changes little between them.
      if slug == "good-one-colour" {
        XCTAssertGreaterThan(drawn.min() ?? 0, 10, slug)
      } else {
        XCTAssertLessThan(drawn.max() ?? 21, 1.5, "\(slug): the defect")
      }
      return
    }
    XCTAssertGreaterThan(Self.spread(off), 0.4, "\(slug): a photo is there with the setting off")
    let turnedRound = Self.furthest(off, on, by: { 255 - $0 })
    let same = Self.furthest(off, on)
    print("V04 \(slug) system's inversion in the screenshot: \(systemIsInTheScreenshot); "
          + "furthest from its own colours \(same), from them turned round \(turnedRound)")
    // What the app draws: the good ones turned round, the bad one as it was.
    // With the system's inversion in the screenshot, the other way about.
    let wantsOwn = (slug == "bad-background") != systemIsInTheScreenshot
    XCTAssertLessThanOrEqual(wantsOwn ? same : turnedRound, 6, slug)
  }

  // --- VoiceOver ------------------------------------------------------------

  /// What VoiceOver should say after the "Example" heading. The form of the
  /// image is the one recorded for S02; the icon's, a name alone, is a guess
  /// from its semantics, which leave out that it is an image.
  private static func spoken(_ slug: String) -> [String] {
    isIcon(slug)
      ? ["Uploaded", "holiday.zip"]
      : ["Sunrise over two hills Image", "The view from the hut at six."]
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    // V12's: VoiceOver's state is read, and put back whatever happens. Twice:
    // the switch in Settings is tapped with VoiceOver off, before the walk and
    // after it. Teardown blocks run last in, first out, so the second of these
    // turns VoiceOver off, savedThenOff's puts Smart Invert back, and the
    // first puts VoiceOver back to what the test found.
    try voiceOverOffBaseline(voiceOver)
    guard savedThenOff() else { return }
    try voiceOverOffBaseline(voiceOver)
    for (slug, _) in Self.titles {
      open(slug)
      expectTold(slug, false)
      let said = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Inverted colours:")
      let content = VoiceOverWalk.content(said, endingWith: "Inverted colours:")
      print("V04VO \(slug) | \(((content ?? said) + [said.last ?? ""]).joined(separator: " / "))")
      XCTAssertEqual(content, Self.spoken(slug), slug)
      XCTAssertEqual(said.last, "Inverted colours: off", slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
