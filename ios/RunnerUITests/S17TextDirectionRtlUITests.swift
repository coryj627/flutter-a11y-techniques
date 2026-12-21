// L3 (tree) and L4 (VoiceOver) for S17 Text direction and RTL layout on iOS.
// Spec: docs/specs/S17-text-direction-rtl.md.
//
// The steps and the number are found by their labels, the buttons by their
// test identifiers. XCUITest lists an element's children after the
// elements beside it (S11's probe), so the order is checked in the
// VoiceOver walk, which moves as VoiceOver does; the tree test checks
// where each part is drawn and that each is an element of its own.
// XCUITest cannot see Flutter's focus, so a Tab stop is named by which
// count Space adds to there.
import XCTest

final class S17TextDirectionRtlUITests: XCTestCase, TechniqueUITest {
  static let technique = "S17"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = true
  }

  /// Each example's title and the line under it, as the screen shows them.
  static let screens: [String: [String]] = [
    "good-locale": ["Steps in an Arabic locale", "Good example for Text direction and RTL layout. Material."],
    "good-number": ["A number kept left to right", "Good example for Text direction and RTL layout. Widgets layer."],
    "bad-directionality-only": [
      "Right to left with Directionality alone", "Bad example for Text direction and RTL layout. Material.",
      "Defect: A screen reader reads the steps 3, 2, 1.",
    ],
    "bad-fixed-direction": [
      "Steps fixed left to right", "Bad example for Text direction and RTL layout. Material.",
      "Defect: Step 1 is drawn on the left and read last.",
    ],
    "bad-number-mixed": [
      "A number inside Arabic text", "Bad example for Text direction and RTL layout. Widgets layer.",
      "Defect: The number is drawn as 0100 555 1+.",
    ],
  ]
  private static let pagers = ["good-locale", "bad-directionality-only", "bad-fixed-direction"]

  /// 1 choose, 2 pay, 3 collect: meant to be read in this order.
  static let steps = ["١ اختر", "٢ ادفع", "٣ استلم"]
  static let previous = "السابق"
  static let next = "التالي"
  static let helpText = "للمساعدة اتصل على"
  static let phone = "+1 555 0100"
  static let counts = ["Previous: 0", "Next: 0"]
  /// The note above every example with the Arabic override (FL-360, S16).
  static let note = "Once opened, the app is marked as Arabic until restarted."

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: element(labelled: Self.screens[slug]![0]), settle: 500_000, file: file, line: line)
  }

  private func id(_ slug: String, _ name: String) -> String { "s17-\(slug)-\(name)" }

  private func left(_ label: String) -> CGFloat { element(labelled: label).frame.minX }

  /// The number a count shows: 2 for "Next: 2".
  private func count(_ slug: String, _ name: String) -> Int {
    Int(element(id(slug, name)).label.components(separatedBy: ": ").last ?? "") ?? -1
  }

  /// Waits up to 5 seconds for the two counts to be `previous` and `next`.
  private func expectCounts(_ what: String, _ slug: String, previous: Int, next: Int,
                            file: StaticString = #filePath, line: UInt = #line) {
    let deadline = Date().addingTimeInterval(5)
    while (count(slug, "previous-count") != previous || count(slug, "next-count") != next) && Date() < deadline {
      usleep(100_000)
    }
    XCTAssertEqual(count(slug, "previous-count"), previous, "\(what): previous", file: file, line: line)
    XCTAssertEqual(count(slug, "next-count"), next, "\(what): next", file: file, line: line)
  }

  /// Every step and button is an element of its own, once; the layout is
  /// mirrored in good-locale and bad-directionality-only, and the steps
  /// are left to right in bad-fixed-direction.
  func testEveryPartIsAnElementOfItsOwnAndWhereItIsDrawn() {
    for slug in Self.pagers {
      open(slug)
      XCTAssertEqual(elements(labelled: Self.note).count, slug == "bad-directionality-only" ? 0 : 1, "\(slug): the note")
      for label in Self.steps + Self.counts {
        XCTAssertEqual(elements(labelled: label).count, 1, "\(slug): \(label)")
      }
      XCTAssertEqual(element(id(slug, "previous")).elementType, .button, slug)
      XCTAssertEqual(element(id(slug, "previous")).label, Self.previous, slug)
      XCTAssertEqual(element(id(slug, "next")).elementType, .button, slug)
      XCTAssertEqual(element(id(slug, "next")).label, Self.next, slug)
      XCTAssertEqual(app.buttons.allElementsBoundByIndex.map(\.label).filter { $0 != "Back" }.sorted(),
                     [Self.previous, Self.next].sorted(), "\(slug): no other button but Back")
      XCTAssertGreaterThan(left(Self.previous), left(Self.next), "\(slug): Previous on the right")
      if slug == "bad-fixed-direction" {
        XCTAssertLessThan(left(Self.steps[0]), left(Self.steps[1]), slug)
        XCTAssertLessThan(left(Self.steps[1]), left(Self.steps[2]), slug)
      } else {
        XCTAssertGreaterThan(left(Self.steps[0]), left(Self.steps[1]), slug)
        XCTAssertGreaterThan(left(Self.steps[1]), left(Self.steps[2]), slug)
      }
    }
  }

  /// The tree holds the text in its logical order; how it is drawn is not
  /// in the tree (the widget tests and the probe's screenshots show it).
  func testTheNumberIsAnElementOfItsOwnOnlyInGoodNumber() {
    open("good-number")
    XCTAssertEqual(elements(labelled: Self.helpText).count, 1)
    XCTAssertEqual(elements(labelled: Self.phone).count, 1)
    XCTAssertLessThan(left(Self.phone), left(Self.helpText), "the number after the text, read right to left")
    open("bad-number-mixed")
    XCTAssertEqual(elements(labelled: "\(Self.helpText) \(Self.phone)").count, 1)
    XCTAssertEqual(elements(labelled: Self.phone).count, 0, "no element is the number alone")
  }

  func testEachButtonIsActivatedAloneByATap() {
    for slug in Self.pagers {
      for (name, previous, next) in [("previous", 1, 0), ("next", 0, 1)] {
        open(slug)
        expectCounts("\(slug) before", slug, previous: 0, next: 0)
        element(id(slug, name)).tap()
        expectCounts("\(slug): a tap on \(name)", slug, previous: previous, next: next)
      }
    }
  }

  /// Tab, then Space, from a fresh launch: the first Tab is on Back, the
  /// second on "Previous", the third on "Next", in every pager. Each key is
  /// sent once; which count changed shows where Tab was. Shift+Tab is not
  /// sent: on CI's iOS 26.5 keys with a modifier were unreliable (wave 4),
  /// and the backwards order is tested on the web and Android.
  func testTabReachesPreviousThenNext() {
    for slug in Self.pagers {
      for (tabs, previous, next) in [(2, 1, 0), (3, 0, 1)] {
        open(slug)
        for _ in 0..<tabs {
          app.typeKey(XCUIKeyboardKey.tab.rawValue, modifierFlags: [])
          usleep(900_000)
        }
        app.typeKey(" ", modifierFlags: [])
        expectCounts("\(slug): \(tabs) Tabs then Space", slug, previous: previous, next: next)
      }
    }
  }

  // L4. Everything VoiceOver says from the top of the screen to its end
  // (S17Walk, below), judged whole: the stops before the "Example" heading
  // must be this example's own screen (its title as a heading, its lines),
  // so that a capture of another screen, or of none, cannot pass; the
  // stops after it are compared as a whole list, so a stop after the
  // expected ones fails too. Every reading is kept, a reading the same as
  // the one before it included, so a stop read twice in the middle of the
  // walk is a stop too many and fails. Utterances are cut at 64 characters;
  // every expected one is shorter, and the test refuses one that is not.
  //
  // Inside an Arabic locale VoiceOver says a button's role in Arabic, "زر"
  // (the probe, docs/evidence/probes/s17/ios-round1.txt: o1, o3, o4); with
  // `Directionality` alone, in English, "Button" (o2).
  static let arabicButton = "زر"
  static let speech: [(slug: String, content: [String])] = [
    ("good-locale", [note] + steps + ["\(previous) \(arabicButton)", "\(next) \(arabicButton)"] + counts),
    ("good-number", [note, helpText, phone]),
    // Bad examples: the defect must be audible where it is. From the left.
    ("bad-directionality-only", steps.reversed() + ["\(next) Button", "\(previous) Button"] + counts),
    // Step 1, drawn on the left, last.
    ("bad-fixed-direction", [note] + steps.reversed() + ["\(previous) \(arabicButton)", "\(next) \(arabicButton)"] + counts),
    // One element, the text in its logical order: the defect is in how it
    // is drawn, which VoiceOver does not show.
    ("bad-number-mixed", [note, "\(helpText) \(phone)"]),
  ]

  /// The role word VoiceOver says for a heading on `slug`'s screen. Every
  /// example but `bad-directionality-only` has an Arabic
  /// `Localizations.override`, which gives its locale to the whole app
  /// (S16's FL-360): VoiceOver then says the role of the screen's own English
  /// headings in Arabic, "عنوان", as it says "زر" for a button (measured
  /// in the first run of this test, kept as
  /// docs/evidence/probes/s17/voiceover-ios-round1-fail.md.txt, where every
  /// example's content was right and the screen check, written expecting
  /// "Back Button" first and "Heading", refused every walk).
  static func headingWord(_ slug: String) -> String {
    slug == "bad-directionality-only" ? "Heading" : "عنوان"
  }

  /// The stops VoiceOver must read before the "Example" heading of `slug`'s
  /// screen, from the top: the title as a heading, and the lines under it.
  /// The walk starts on Back, so the first move reads the title.
  static func screenStops(_ slug: String) -> [String]? {
    guard let lines = screens[slug] else { return nil }
    return ["\(lines[0]) \(headingWord(slug))"] + lines.dropFirst()
  }

  /// The content of a walk of `slug`'s screen: what follows its "Example"
  /// heading, once the walk is shown to be of that screen. Nil when the
  /// walk did not reach the end, has no heading, or what came before the
  /// heading is not exactly this screen's own stops (another example's
  /// title or lines, a missing, empty, or cut-off stop).
  static func content(of walk: S17Walk.Result, for slug: String) -> [String]? {
    let example = "Example \(headingWord(slug))"
    guard let own = screenStops(slug), walk.reachedEnd,
          let heading = walk.stops.firstIndex(of: example),
          Array(walk.stops[..<heading]) == own else { return nil }
    return Array(walk.stops[(heading + 1)...])
  }

  func testExpectedUtterancesAreShorterThanTheServiceLimit() {
    for example in Self.speech {
      for utterance in example.content + Self.screenStops(example.slug)! {
        XCTAssertLessThan(utterance.count, 64, "\(example.slug): \(utterance)")
      }
    }
  }

  /// The screen check, on made-up walks.
  func testAWalkIsTakenOnlyFromItsOwnScreen() {
    let own = Self.screenStops("bad-fixed-direction")!
    let other = Self.screenStops("bad-directionality-only")!
    let heading = "Example عنوان"
    let body = Self.speech[3].content
    let cases: [(String, [String], Bool, Bool)] = [
      ("its own screen", own + [heading] + body, true, true),
      ("another example's screen", other + [heading] + body, true, false),
      ("another example's screen and heading", other + ["Example Heading"] + body, true, false),
      ("its own screen with the English heading", own + ["Example Heading"] + body, true, false),
      ("no title", Array(own.dropFirst()) + [heading] + body, true, false),
      ("an empty title", [""] + own.dropFirst() + [heading] + body, true, false),
      ("Back before the title", ["Back Button"] + own + [heading] + body, true, false),
      ("a cut-off defect line", own.dropLast() + [String(own.last!.prefix(20))] + [heading] + body, true, false),
      ("no heading", own + body, true, false),
      ("the end not reached", own + [heading] + body, false, false),
    ]
    for (what, stops, reachedEnd, taken) in cases {
      let content = Self.content(
        of: S17Walk.Result(stops: stops, reachedEnd: reachedEnd, end: "made up"), for: "bad-fixed-direction")
      XCTAssertEqual(content != nil, taken, what)
      if taken { XCTAssertEqual(content, body, what) }
    }
  }

  /// The collector on made-up readings: what each move forward read, in
  /// order, and what the one move back at a candidate end reads.
  func testTheCollectorKeepsEveryReadingAndNeedsAWitnessForTheEnd() {
    let own = Self.screenStops("bad-fixed-direction")!
    let heading = "Example عنوان"
    let body = Self.speech[3].content
    let walk = own + [heading] + body
    func run(_ reads: [String], back: String?) -> (S17Walk.Result, Int) {
      var i = 0
      var backs = 0
      let result = S17Walk.collect(max: 40, next: {
        defer { i += 1 }
        return i < reads.count ? reads[i] : reads.last!
      }, back: {
        backs += 1
        return back ?? "(no speech)"
      })
      return (result, backs)
    }
    let last = walk.last!
    let beforeLast = walk[walk.count - 2]
    // The end: the last stop, then two moves that read it again, and one
    // move back reads the stop before it.
    let (right, backs) = run(walk + [last, last], back: beforeLast)
    XCTAssertTrue(right.reachedEnd, "the end, with its witness")
    XCTAssertEqual(right.stops, walk)
    XCTAssertEqual(backs, 1)
    XCTAssertEqual(Self.content(of: right, for: "bad-fixed-direction"), body)
    // The title read twice: the second reading is a stop of its own, so the
    // screen check fails, though the end is reached.
    let (twiceTitle, _) = run([own[0]] + walk + [last, last], back: beforeLast)
    XCTAssertTrue(twiceTitle.reachedEnd)
    XCTAssertEqual(twiceTitle.stops, [own[0]] + walk)
    XCTAssertNil(Self.content(of: twiceTitle, for: "bad-fixed-direction"), "a duplicate title")
    // A step read twice in the middle: one stop too many in the content.
    let mid = own.count + 2
    let twiceStep = Array(walk[..<mid]) + [walk[mid - 1]] + Array(walk[mid...])
    let (twice, _) = run(twiceStep + [last, last], back: beforeLast)
    XCTAssertNotEqual(Self.content(of: twice, for: "bad-fixed-direction"), body, "a duplicate step")
    // Stale speech at the end: the cursor went on past the last stop read,
    // VoiceOver giving the old utterance; one move back reads the last stop
    // again, not the stop before it, so this is no end.
    let short = Array(walk.dropLast(2))
    let (stale, _) = run(short + [short.last!, short.last!], back: short.last!)
    XCTAssertFalse(stale.reachedEnd, "stale speech is not the end")
    XCTAssertNil(Self.content(of: stale, for: "bad-fixed-direction"))
    // Stale speech whose move back reads nothing: no end either.
    let (silent, _) = run(walk + [last, last], back: nil)
    XCTAssertFalse(silent.reachedEnd)
    // The last stop read twice as two elements, then the end: the move back
    // reads the duplicate, not the stop before it, so the walk never ends.
    let (lastTwice, _) = run(walk + [last, last, last], back: last)
    XCTAssertFalse(lastTwice.reachedEnd)
    // Too few stops to witness: no end.
    let (tooFew, _) = run(["x", "x", "x"], back: "x")
    XCTAssertFalse(tooFew.reachedEnd)
    // No repeat within the moves allowed: no end.
    var n = 0
    let endless = S17Walk.collect(max: 10, next: { n += 1; return "stop \(n)" }, back: { "x" })
    XCTAssertFalse(endless.reachedEnd)
  }

  func testVoiceOverSpeech() throws {
    for example in Self.speech {
      for utterance in example.content + Self.screenStops(example.slug)! where utterance.count >= 64 {
        XCTFail("\(example.slug): \"\(utterance)\" is 64 characters or more, which the service cuts")
        return
      }
    }
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in Self.speech {
      open(example.slug)
      let walk = try S17Walk.walk(voiceOver)
      let content = Self.content(of: walk, for: example.slug)
      print("S17VO \(example.slug) | \((content ?? walk.stops).joined(separator: " / "))")
      print("S17VO \(example.slug) end: \(walk.end)")
      XCTAssertNotNil(content, "\(example.slug): the walk was not of this screen, from its top to its end: \(walk)")
      XCTAssertEqual(content, example.content, example.slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}

/// S17's VoiceOver walk on iOS. Unlike C03's walk it keeps every reading,
/// one the same as the reading before it included: a stop read twice in
/// the middle of the walk stays two stops, and fails the comparison. The
/// end is where the last reading came three times in a row (the last stop,
/// then two moves forward that read it again), and only with a witness
/// that the cursor is on the last stop: one move backward must read the
/// stop before it. XCUIVoiceOverService gives speech and no cursor position,
/// so that move is the only witness of movement there is. It shows the
/// cursor was one element past the stop before the last, which a cursor
/// gone further with stale speech would not be; it cannot tell the end
/// from two elements read alike at the end of the screen (then the walk
/// does not end, and fails), nor show anything about elements after the
/// last that VoiceOver does not reach.
enum S17Walk {
  struct Result: Equatable {
    var stops: [String]
    var reachedEnd: Bool
    /// What the end rests on, or why there is none.
    var end: String
  }

  /// Reads utterances with `next`, one per move forward, at most `max`.
  /// At three equal readings in a row, `back` is called once, for one move
  /// backward: the walk ends there, its stops every reading but the last
  /// two, only if that move reads the stop before the last; otherwise it
  /// fails, with every reading kept.
  static func collect(max: Int = 30, next: () throws -> String, back: () throws -> String) rethrows -> Result {
    var raw: [String] = []
    for _ in 0..<max {
      raw.append(try next())
      let n = raw.count
      guard n >= 3, raw[n - 1] == raw[n - 2], raw[n - 2] == raw[n - 3] else { continue }
      let stops = Array(raw[..<(n - 2)])
      guard stops.count >= 2 else {
        return Result(stops: raw, reachedEnd: false, end: "too few stops to witness the end")
      }
      let backward = try back()
      let before = stops[stops.count - 2]
      if backward == before {
        return Result(stops: stops, reachedEnd: true, end: "one move back read \"\(backward)\", the stop before the last")
      }
      return Result(stops: raw, reachedEnd: false,
                    end: "one move back read \"\(backward)\", not \"\(before)\": no witness of the end")
    }
    return Result(stops: raw, reachedEnd: false, end: "no end within \(max) moves")
  }

  #if compiler(>=6.4)
  /// Reads VoiceOver's state, turns it on (checked), walks to the end of
  /// the screen, and puts back the state it found, checked, whether the
  /// walk passed or threw (S17VoiceOverState.withOn, V12's pattern): a
  /// failed restore fails the test, and is never swallowed. A move with no
  /// speech is resolved as C03's walk does it (VoiceOverWalk.afterNoSpeech);
  /// a move back with no speech is no witness.
  @available(iOS 27.0, *)
  static func walk(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    try S17VoiceOverState.withOn(voiceOver) { try walkWithVoiceOverOn(voiceOver) }
  }

  @available(iOS 27.0, *)
  private static func walkWithVoiceOverOn(_ voiceOver: XCUIVoiceOverService) throws -> Result {
    var last: String?
    return try collect(next: {
      let utterance: String
      do {
        utterance = VoiceOverWalk.normalized(try voiceOver.moveForward().utterance)
      } catch let error as NSError where VoiceOverWalk.isNoSpeech(error) {
        let back = VoiceOverWalk.normalized(try voiceOver.moveBackward().utterance)
        var again: String? = nil
        do {
          again = VoiceOverWalk.normalized(try voiceOver.moveForward().utterance)
        } catch let error as NSError where VoiceOverWalk.isNoSpeech(error) {}
        utterance = VoiceOverWalk.afterNoSpeech(previous: last, back: back, again: again)
      }
      last = utterance
      return utterance
    }, back: {
      do {
        return VoiceOverWalk.normalized(try voiceOver.moveBackward().utterance)
      } catch let error as NSError where VoiceOverWalk.isNoSpeech(error) {
        return "(no speech on the move back)"
      }
    })
  }
  #endif
}

// --- VoiceOver's on/off state -------------------------------------------
//
// S17's own copy of V12's V12VoiceOverState.swift (branch
// v12-detecting-accessibility-settings, read), with S17's names so that the
// two never meet in one target: a test reads VoiceOver's state before it
// changes anything and puts that state back afterwards, checked; a failed
// change or a failed restore is reported, never swallowed. Behind a
// protocol, so that made-up doubles drive every path, a failed walk and a
// failed cleanup included, which the real service cannot be made to give
// on purpose.

/// What S17's walk uses of VoiceOver's on/off switch.
protocol S17VoiceOverSwitch: AnyObject {
  var isEnabled: Bool { get }
  func enable() throws
  func disable() throws
}

#if compiler(>=6.4)
@available(iOS 27.0, *)
extension XCUIVoiceOverService: S17VoiceOverSwitch {}
#endif

/// A change of VoiceOver's state that did not take, or a restore that
/// failed.
struct S17VoiceOverStateError: Error, CustomStringConvertible, Equatable {
  let description: String
}

enum S17VoiceOverState {
  /// How long a change is waited for, in seconds.
  static var timeout: Double = 10

  /// Turns VoiceOver on or off and waits until `isEnabled` says so; throws
  /// if the call fails or the state does not follow.
  static func set(_ voiceOver: S17VoiceOverSwitch, on: Bool) throws {
    if voiceOver.isEnabled == on { return }
    do {
      if on { try voiceOver.enable() } else { try voiceOver.disable() }
    } catch {
      throw S17VoiceOverStateError(description: "VoiceOver could not be turned \(on ? "on" : "off"): \(error)")
    }
    let deadline = Date().addingTimeInterval(timeout)
    while voiceOver.isEnabled != on && Date() < deadline { usleep(100_000) }
    if voiceOver.isEnabled != on {
      throw S17VoiceOverStateError(
        description: "VoiceOver was told to turn \(on ? "on" : "off") and is still \(on ? "off" : "on")")
    }
  }

  /// Puts VoiceOver back to `original` and checks it; the problem, or nil.
  static func restore(_ voiceOver: S17VoiceOverSwitch, to original: Bool) -> String? {
    do {
      try set(voiceOver, on: original)
      return nil
    } catch {
      return "VoiceOver not put back \(original ? "on" : "off"): \(error)"
    }
  }

  /// Runs `body` with VoiceOver on, and puts back the state it found,
  /// checked, whether `body` returned or threw. A failed restore is thrown
  /// (with `body`'s own error, when it threw one too).
  static func withOn<T>(_ voiceOver: S17VoiceOverSwitch, _ body: () throws -> T) throws -> T {
    let original = voiceOver.isEnabled
    print("S17 VoiceOver was \(original ? "on" : "off") before the walk")
    let result: Swift.Result<T, Error>
    do {
      try set(voiceOver, on: true)
      result = .success(try body())
    } catch {
      result = .failure(error)
    }
    if let problem = restore(voiceOver, to: original) {
      if case .failure(let error) = result {
        throw S17VoiceOverStateError(description: "\(problem); and before it: \(error)")
      }
      throw S17VoiceOverStateError(description: problem)
    }
    print("S17 VoiceOver put back \(original ? "on" : "off")")
    return try result.get()
  }
}

/// A made-up VoiceOver for the tests of S17VoiceOverState: never the real
/// service. Each failure is set by the test.
final class S17FakeVoiceOver: S17VoiceOverSwitch {
  var isEnabled: Bool
  /// enable() throws.
  var enableThrows = false
  /// disable() throws.
  var disableThrows = false
  /// disable() returns but VoiceOver stays on.
  var disableIgnored = false
  /// Every call, in order: "enable", "disable".
  var calls: [String] = []

  init(on: Bool) { isEnabled = on }

  struct Failure: Error {}

  func enable() throws {
    calls.append("enable")
    if enableThrows { throw Failure() }
    isEnabled = true
  }

  func disable() throws {
    calls.append("disable")
    if disableThrows { throw Failure() }
    if !disableIgnored { isEnabled = false }
  }
}

struct S17WalkFailed: Error {}

/// The tests of S17VoiceOverState, on doubles, with no simulator state
/// touched. In the technique's own test class, so that the iOS layer, which
/// runs that class, runs them.
extension S17TextDirectionRtlUITests {
  /// Runs `body` with a short wait for a change: a double changes at once,
  /// or never.
  func withShortWait(_ body: () throws -> Void) rethrows {
    S17VoiceOverState.timeout = 0.3
    defer { S17VoiceOverState.timeout = 10 }
    try body()
  }

  func testVoiceOverStateAWalkFromOffTurnsItOnAndPutsItBackOff() throws {
    try withShortWait {
      let vo = S17FakeVoiceOver(on: false)
      let seen = try S17VoiceOverState.withOn(vo) { vo.isEnabled }
      XCTAssertTrue(seen, "on during the walk")
      XCTAssertFalse(vo.isEnabled, "put back off")
      XCTAssertEqual(vo.calls, ["enable", "disable"])
    }
  }

  func testVoiceOverStateAWalkFromOnLeavesItOn() throws {
    try withShortWait {
      let vo = S17FakeVoiceOver(on: true)
      let seen = try S17VoiceOverState.withOn(vo) { vo.isEnabled }
      XCTAssertTrue(seen)
      XCTAssertTrue(vo.isEnabled, "found on, left on")
      XCTAssertEqual(vo.calls, [], "nothing to change either way")
    }
  }

  func testVoiceOverStateAFailedWalkStillPutsItBackAndRethrows() throws {
    try withShortWait {
      let vo = S17FakeVoiceOver(on: false)
      XCTAssertThrowsError(try S17VoiceOverState.withOn(vo) { () throws -> Int in throw S17WalkFailed() }) { error in
        XCTAssertTrue(error is S17WalkFailed, "the walk's own error: \(error)")
      }
      XCTAssertFalse(vo.isEnabled, "put back off after the failed walk")
    }
  }

  func testVoiceOverStateAFailedCleanupFailsAWalkThatPassed() throws {
    try withShortWait {
      let vo = S17FakeVoiceOver(on: false)
      vo.disableThrows = true
      XCTAssertThrowsError(try S17VoiceOverState.withOn(vo) { 1 }) { error in
        XCTAssertTrue("\(error)".contains("not put back off"), "\(error)")
      }
      XCTAssertTrue(vo.isEnabled, "left on, and reported")
    }
  }

  func testVoiceOverStateACleanupThatDoesNotTakeIsReported() throws {
    try withShortWait {
      let vo = S17FakeVoiceOver(on: false)
      vo.disableIgnored = true
      XCTAssertThrowsError(try S17VoiceOverState.withOn(vo) { 1 }) { error in
        XCTAssertTrue("\(error)".contains("is still on"), "\(error)")
      }
    }
  }

  func testVoiceOverStateAFailedWalkAndAFailedCleanupAreBothReported() throws {
    try withShortWait {
      let vo = S17FakeVoiceOver(on: false)
      vo.disableThrows = true
      XCTAssertThrowsError(try S17VoiceOverState.withOn(vo) { () throws -> Int in throw S17WalkFailed() }) { error in
        let text = "\(error)"
        XCTAssertTrue(text.contains("not put back off") && text.contains("S17WalkFailed"), text)
      }
    }
  }

  func testVoiceOverStateOneThatWillNotTurnOnFailsTheWalkAndChangesNothing() throws {
    try withShortWait {
      let vo = S17FakeVoiceOver(on: false)
      vo.enableThrows = true
      var ran = false
      XCTAssertThrowsError(try S17VoiceOverState.withOn(vo) { ran = true })
      XCTAssertFalse(ran, "the walk is not made")
      XCTAssertFalse(vo.isEnabled)
    }
  }

  func testVoiceOverStateTheRestoreReportsWhatItCouldNotDo() {
    withShortWait {
      XCTAssertNil(S17VoiceOverState.restore(S17FakeVoiceOver(on: true), to: true))
      let off = S17FakeVoiceOver(on: true)
      XCTAssertNil(S17VoiceOverState.restore(off, to: false))
      XCTAssertFalse(off.isEnabled)
      let stuck = S17FakeVoiceOver(on: true)
      stuck.disableThrows = true
      XCTAssertNotNil(S17VoiceOverState.restore(stuck, to: false))
      let wontStart = S17FakeVoiceOver(on: false)
      wontStart.enableThrows = true
      XCTAssertNotNil(S17VoiceOverState.restore(wontStart, to: true))
    }
  }
}
