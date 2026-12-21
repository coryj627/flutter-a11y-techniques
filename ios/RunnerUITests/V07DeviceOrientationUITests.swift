// L3 (tree and frames) and L4 (VoiceOver) for V07 Device orientation on
// iOS. Spec: docs/specs/V07-device-orientation.md, section 6.
//
// The turn. The simulator is an iPhone 17; each test turns it with
// `XCUIDevice.shared.orientation`, as the probe did
// (docs/evidence/probes/v07/). The orientation is read before the test
// changes anything and put back after, checked, whatever happens
// (`turnable`). A turn is witnessed by the app's window, not by the
// device's orientation: its frame is 402 by 874 points in portrait and 874
// by 402 in landscape (`v07WindowIs`, whose controls refuse the
// neighbouring states). A screen locked to portrait is shown by the device
// turned to landscape while the window stays portrait's; its control, in
// the same test, is the window turning once the example is closed.
//
// The tree. XCUITest gives each element's type, label, identifier and
// frame. Keyboard focus is not read: XCUITest has no reading of it on iOS,
// so whether focus outlives the turn is measured on the web, Android and in
// the widget tests.
import XCTest

/// Whether the window's frame is the iPhone 17's in `portrait` or in
/// landscape: 402 by 874 points, or 874 by 402.
func v07WindowIs(portrait: Bool, _ frame: CGRect) -> Bool {
  portrait ? frame.size == CGSize(width: 402, height: 874) : frame.size == CGSize(width: 874, height: 402)
}

final class V07DeviceOrientationUITests: XCTestCase, TechniqueUITest {
  static let technique = "V07"
  let app = XCUIApplication()

  override func setUp() {
    super.setUp()
    continueAfterFailure = true
  }

  /// Each example's title and the lines above its "Example" heading, as
  /// the screen shows them (ExampleScreen in lib/app/screens.dart).
  static let screens: [String: [String]] = [
    "good-follows-device": ["Layout that follows the device", "Good example for Device orientation. Material."],
    "bad-locked-portrait": [
      "Screen locked to portrait", "Bad example for Device orientation. Material.",
      "Defect: On Android and iOS, the screen stays in portrait.",
    ],
    "bad-rotated": [
      "Layout turned on its side", "Bad example for Device orientation. Material.",
      "Defect: In portrait the content is drawn on its side.",
    ],
    "bad-portrait-message": [
      "Message in landscape", "Bad example for Device orientation. Material.",
      "Defect: In landscape a message replaces the content.",
    ],
  ]

  static let map = "Map of the route"
  static let line = "Your route has four stops and takes twelve minutes."
  static let message = "Turn your device to portrait to see your route."
  /// A card's parts with a test identifier, in order, and their labels.
  static func card(_ count: Int = 0) -> [(String, String)] {
    [("map", map), ("line", line), ("count", "Stops added: \(count)"), ("add", "Add a stop")]
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: element(labelled: Self.screens[slug]![0]), settle: 1_000_000, file: file, line: line)
  }

  private func id(_ slug: String, _ part: String) -> XCUIElement { element("v07-\(slug)-\(part)") }

  // MARK: The turn

  /// Reads the device's orientation, registers at once a teardown block
  /// that puts it back and checks it, and turns the device to portrait,
  /// checked. Every test that turns the device calls this first.
  private func turnable(file: StaticString = #filePath, line: UInt = #line) {
    let before = XCUIDevice.shared.orientation
    print("V07 ios orientation before: \(before.rawValue)")
    addTeardownBlock {
      XCUIDevice.shared.orientation = before
      usleep(1_500_000)
      let after = XCUIDevice.shared.orientation
      print("V07 ios orientation put back: \(after.rawValue) (was \(before.rawValue))")
      XCTAssertEqual(after, before, "the orientation put back", file: file, line: line)
    }
    XCUIDevice.shared.orientation = .portrait
    XCTAssertEqual(XCUIDevice.shared.orientation, .portrait, "the device in portrait", file: file, line: line)
  }

  /// The app's window, waited for up to ten seconds to be portrait's or
  /// landscape's; true when it is.
  private func windowBecomes(portrait: Bool, seconds: Double = 10) -> Bool {
    let deadline = Date().addingTimeInterval(seconds)
    while Date() < deadline {
      if v07WindowIs(portrait: portrait, app.windows.firstMatch.frame) { return true }
      usleep(200_000)
    }
    return v07WindowIs(portrait: portrait, app.windows.firstMatch.frame)
  }

  /// Turns the device to `orientation` and waits for the window to follow.
  private func turn(_ orientation: UIDeviceOrientation, file: StaticString = #filePath, line: UInt = #line) {
    XCUIDevice.shared.orientation = orientation
    let portrait = orientation == .portrait
    XCTAssertTrue(windowBecomes(portrait: portrait), "the window turned to \(portrait ? "portrait" : "landscape"): \(app.windows.firstMatch.frame)", file: file, line: line)
    usleep(1_000_000)
    print("V07 ios turned to \(orientation.rawValue): window \(app.windows.firstMatch.frame)")
  }

  func testTheTurnWitnessRefusesTheNeighbouringStates() {
    XCTAssertTrue(v07WindowIs(portrait: true, CGRect(x: 0, y: 0, width: 402, height: 874)))
    XCTAssertTrue(v07WindowIs(portrait: false, CGRect(x: 0, y: 0, width: 874, height: 402)))
    for (what, portrait, frame) in [
      ("landscape claimed, portrait's window", false, CGRect(x: 0, y: 0, width: 402, height: 874)),
      ("portrait claimed, landscape's window", true, CGRect(x: 0, y: 0, width: 874, height: 402)),
      ("an iPhone SE in portrait", true, CGRect(x: 0, y: 0, width: 375, height: 667)),
      ("an iPhone 17 Pro Max in portrait", true, CGRect(x: 0, y: 0, width: 440, height: 956)),
      ("a square", false, CGRect(x: 0, y: 0, width: 874, height: 874)),
      ("no window", true, CGRect.zero),
    ] {
      XCTAssertFalse(v07WindowIs(portrait: portrait, frame), what)
    }
  }

  private func below(_ slug: String) -> Bool {
    let map = id(slug, "map").frame, line = id(slug, "line").frame
    print("V07 ios \(slug) map \(map) line \(line)")
    return line.minY >= map.maxY - 0.5
  }

  private func beside(_ slug: String) -> Bool {
    let map = id(slug, "map").frame, line = id(slug, "line").frame
    print("V07 ios \(slug) map \(map) line \(line)")
    return line.minX >= map.maxX - 0.5 && line.minY < map.maxY
  }

  private func add(_ slug: String, _ n: Int, file: StaticString = #filePath, line: UInt = #line) {
    for _ in 0..<n { id(slug, "add").tap() }
    expectStops(slug, n, file: file, line: line)
  }

  private func expectStops(_ slug: String, _ n: Int, file: StaticString = #filePath, line: UInt = #line) {
    let count = id(slug, "count")
    let deadline = Date().addingTimeInterval(5)
    while count.label != "Stops added: \(n)" && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(count.label, "Stops added: \(n)", slug, file: file, line: line)
  }

  // MARK: The tree

  func testEachExampleHasItsElementsInPortrait() {
    turnable()
    for slug in Self.screens.keys.sorted() {
      open(slug)
      XCTAssertTrue(windowBecomes(portrait: true), "\(slug): portrait")
      for (part, label) in Self.card() {
        XCTAssertTrue(id(slug, part).exists, "\(slug) \(part)")
        XCTAssertEqual(id(slug, part).label, label, "\(slug) \(part)")
      }
      XCTAssertEqual(app.buttons.matching(identifier: "v07-\(slug)-add").count, 1, "\(slug): the button is a button")
    }
  }

  // MARK: Each example

  /// good-follows-device turns with the device and lays itself out for
  /// each orientation; the stops added are kept through every turn.
  func testGoodFollowsDeviceTurnsAndKeepsItsState() {
    turnable()
    let slug = "good-follows-device"
    open(slug)
    XCTAssertTrue(windowBecomes(portrait: true))
    XCTAssertTrue(below(slug), "portrait: the picture above the line")
    add(slug, 2)
    for orientation in [UIDeviceOrientation.landscapeLeft, .portrait, .landscapeRight] {
      turn(orientation)
      if orientation == .portrait {
        XCTAssertTrue(below(slug), "portrait: the picture above the line")
      } else {
        XCTAssertTrue(beside(slug), "landscape \(orientation.rawValue): the picture beside the line")
      }
      expectStops(slug, 2)
    }
    id(slug, "add").tap()
    expectStops(slug, 3)
  }

  /// bad-locked-portrait: the device turns to landscape and the window
  /// stays portrait's while the example is open. The control, in the same
  /// test: Back closes it, and the window turns.
  func testBadLockedPortraitTheWindowDoesNotTurnUntilItIsClosed() {
    turnable()
    let slug = "bad-locked-portrait"
    open(slug)
    XCTAssertTrue(windowBecomes(portrait: true))
    add(slug, 2)
    XCUIDevice.shared.orientation = .landscapeLeft
    XCTAssertEqual(XCUIDevice.shared.orientation, .landscapeLeft, "the device turned")
    // Five seconds: good-follows-device's window turned in under two in
    // the probe.
    XCTAssertFalse(windowBecomes(portrait: false, seconds: 5), "the window stays portrait's: \(app.windows.firstMatch.frame)")
    XCTAssertTrue(v07WindowIs(portrait: true, app.windows.firstMatch.frame))
    XCTAssertTrue(below(slug), "its layout is portrait's")
    expectStops(slug, 2)
    app.buttons["Back"].firstMatch.tap()
    XCTAssertTrue(windowBecomes(portrait: false), "closed, the window turned to landscape: \(app.windows.firstMatch.frame)")
    XCTAssertFalse(element(labelled: Self.screens[slug]![0]).exists, "the example closed")
  }

  /// bad-rotated: in portrait the line and the button are on their side,
  /// taller than wide; in landscape (the control) wider than tall.
  /// good-follows-device's line in portrait is the second control.
  func testBadRotatedIsOnItsSideInPortrait() {
    turnable()
    open("good-follows-device")
    let good = id("good-follows-device", "line").frame
    XCTAssertGreaterThan(good.width, good.height, "good-follows-device's line is wider than tall: \(good)")
    let slug = "bad-rotated"
    open(slug)
    XCTAssertTrue(windowBecomes(portrait: true))
    for part in ["line", "add"] {
      let f = id(slug, part).frame
      print("V07 ios bad-rotated portrait \(part) \(f)")
      XCTAssertGreaterThan(f.height, f.width, "portrait: the \(part) on its side: \(f)")
    }
    turn(.landscapeLeft)
    let f = id(slug, "line").frame
    print("V07 ios bad-rotated landscape line \(f)")
    XCTAssertGreaterThan(f.width, f.height, "landscape: the line upright: \(f)")
  }

  /// bad-portrait-message: in landscape the card is gone and the message
  /// is there, with no button; turned back, the card is there with its
  /// stops.
  func testBadPortraitMessageReplacesTheContentInLandscape() {
    turnable()
    let slug = "bad-portrait-message"
    open(slug)
    XCTAssertTrue(windowBecomes(portrait: true))
    add(slug, 2)
    turn(.landscapeLeft)
    XCTAssertEqual(id(slug, "message").label, Self.message)
    for (part, _) in Self.card() { XCTAssertFalse(id(slug, part).exists, "no \(part) in landscape") }
    XCTAssertEqual(app.buttons.matching(NSPredicate(format: "label == %@", "Add a stop")).count, 0, "no button")
    turn(.portrait)
    expectStops(slug, 2)
    XCTAssertFalse(id(slug, "message").exists, "the message gone")
  }

  // MARK: VoiceOver

  // What VoiceOver says for each example in portrait, from the top of the
  // screen to its end: its title as a heading, the screen's lines and the
  // "Example" heading, then the card. A turn is not spoken: every card is
  // expected to read the same. Predicted from the tree.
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

  static let cardStops = [map, line, "Stops added: 0", "Add a stop Button"]

  static let speech: [Speech] = screens.keys.sorted().map {
    Speech(slug: $0, screen: screenStops($0), content: cardStops)
  }

  func testExpectedUtterancesAreUnder64Characters() {
    XCTAssertEqual(Self.speech.map { $0.slug }.sorted(), Self.screens.keys.sorted())
    for example in Self.speech {
      for utterance in example.screen + example.content {
        XCTAssertLessThan(utterance.count, 64, "\(example.slug): \"\(utterance)\" is judged whole, and must be under 64 characters")
      }
    }
  }

  func testTheJudgeTiesAWalkToItsScreen() {
    let bad = Self.speech.first { $0.slug == "bad-rotated" }!
    let good = Self.speech.first { $0.slug == "good-follows-device" }!
    let right = bad.screen + bad.content
    let cases: [(String, [String], Bool, Bool)] = [
      ("the whole screen", right, true, true),
      ("the walk did not reach the end", right, false, false),
      ("the good example's screen", good.screen + bad.content, true, false),
      ("no title", Array(bad.screen.dropFirst()) + bad.content, true, false),
      ("an empty title", [""] + bad.screen.dropFirst() + bad.content, true, false),
      ("no defect", [bad.screen[0], bad.screen[1], bad.screen[3]] + bad.content, true, false),
      ("the defect in other words", [bad.screen[0], bad.screen[1], "Defect: none.", bad.screen[3]] + bad.content, true, false),
      ("no stops before the heading", ["Example Heading"] + bad.content, true, false),
      ("the card missing", bad.screen, true, false),
      ("the button without its role", bad.screen + Array(bad.content.dropLast()) + ["Add a stop"], true, false),
      ("the card read out of order", bad.screen + [bad.content[0], bad.content[2], bad.content[3], bad.content[1]], true, false),
      ("the message instead of the card", bad.screen + [Self.message], true, false),
      ("a stop after the end", right + ["Extra"], true, false),
      ("the card read twice", right + bad.content, true, false),
    ]
    for (what, stops, reachedEnd, ok) in cases {
      XCTAssertEqual(V07Walk.judge(stops, reachedEnd: reachedEnd, bad).isEmpty, ok, what)
    }
    var longer = right
    longer[0] += " Extra"
    XCTAssertFalse(V07Walk.judge(longer, reachedEnd: true, bad).isEmpty, "a title with more after it")
  }

  func testTheCollectorFailsADuplicateStopAndAnUnwitnessedEnd() {
    let example = Self.speech.first { $0.slug == "good-follows-device" }!
    let walk = example.screen + example.content
    func run(_ moves: [String], back: String, again: String) -> V07Walk.Result {
      var i = 0
      return V07Walk.collect(
        next: { defer { i += 1 }; return i < moves.count ? moves[i] : moves.last! },
        back: { back }, forward: { again })
    }
    let last = walk.last!, before = walk[walk.count - 2]
    let cases: [(String, V07Walk.Result, Bool)] = [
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
      ("a walk that runs out of moves", V07Walk.collect(max: 3, next: { "x\(Int.random(in: 0..<1_000_000))" }, back: { "" }, forward: { "" }), false),
    ]
    for (what, result, whole) in cases {
      XCTAssertEqual(result.reachedEnd && result.problem == nil, whole, "\(what): \(result)")
    }
    let right = run(walk + [last, last], back: before, again: last)
    XCTAssertEqual(right.stops, walk)
    XCTAssertEqual(V07Walk.judge(right.stops, reachedEnd: right.reachedEnd, example), [])
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    let voiceOver = XCUIDevice.shared.voiceOverService
    // VoiceOver's state read first and put back after, checked; each walk
    // starts from the off baseline, turns it on, and puts it back off. The
    // orientation too: the walks are made in portrait.
    try v07VoiceOverOffBaseline(voiceOver)
    turnable()
    for example in Self.speech {
      open(example.slug)
      XCTAssertTrue(windowBecomes(portrait: true), "\(example.slug): portrait")
      let walk = try V07Walk.walk(voiceOver)
      let problems = (walk.problem.map { [$0] } ?? []) + V07Walk.judge(walk.stops, reachedEnd: walk.reachedEnd, example)
      let heading = walk.stops.map(VoiceOverWalk.normalized).lastIndex(of: "Example Heading")
      let shown = problems.isEmpty
        ? Array(walk.stops[(heading! + 1)...]).map(VoiceOverWalk.normalized)
        : walk.stops.map { $0.debugDescription }
      print("V07VO \(example.slug) | \(shown.joined(separator: " / "))")
      for p in problems { XCTFail("\(example.slug): \(p)") }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}

/// V07's VoiceOver walk: V06's V06Walk (V06ReflowAdaptiveLayoutUITests.swift),
/// itself V03's V03Walk and S16's S16Walk, copied whole, with V07's judge,
/// which judges every utterance whole (every expected one is under 64
/// characters: testExpectedUtterancesAreUnder64Characters), and V07's
/// VoiceOver state handling (V07VoiceOverState.withOn). From the top of the
/// screen to its end, keeping each utterance as the service gave it, and
/// judging how it ended. C03Walk, shared, is not used.
///
/// A repeat followed by a different utterance is a stop read twice in a row
/// mid-screen, and the walk fails; two repeats in a row end the walk only
/// with a witness, one move back reading the stop before the last and one
/// move forward the last again; a walk that runs out of moves is not at
/// its end. (V03Walk's own comment gives the reasons in full.)
enum V07Walk {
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
  /// the stops after it exactly the example's content, each normalized and
  /// whole.
  static func judge(_ stops: [String], reachedEnd: Bool, _ example: V07DeviceOrientationUITests.Speech) -> [String] {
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
    if screen != screenWant {
      problems.append("the screen's own stops were \(screen), not \(screenWant): not this example's screen")
    }
    let content = Array(normal[(heading + 1)...])
    let contentWant = want(example.content)
    if content != contentWant {
      problems.append("after the heading: \(content), where \(contentWant) was expected")
    }
    return problems
  }

  #if compiler(>=6.4)
  @available(iOS 27.0, *)
  static func walk(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    try V07VoiceOverState.withOn(voiceOver) { try walkOn(voiceOver) }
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
