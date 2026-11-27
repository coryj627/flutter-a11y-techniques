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
  static let note = "Once opened, the app reads as Arabic until restarted."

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
  // (C03Walk), judged whole: the stops before the "Example" heading must be
  // this example's own screen (Back, its title as a heading, its lines),
  // so that a capture of another screen, or of none, cannot pass; the
  // stops after it are compared as a whole list, so a stop after the
  // expected ones fails too. Utterances are cut at 64 characters; every
  // expected one is shorter, and the test refuses one that is not.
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
  static func content(of walk: C03Walk.Result, for slug: String) -> [String]? {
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
      let content = Self.content(of: C03Walk.Result(stops: stops, reachedEnd: reachedEnd), for: "bad-fixed-direction")
      XCTAssertEqual(content != nil, taken, what)
      if taken { XCTAssertEqual(content, body, what) }
    }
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
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in Self.speech {
      open(example.slug)
      let walk = try C03Walk.walk(voiceOver)
      let content = Self.content(of: walk, for: example.slug)
      print("S17VO \(example.slug) | \((content ?? walk.stops).joined(separator: " / "))")
      XCTAssertNotNil(content, "\(example.slug): the walk was not of this screen, from its top to its end: \(walk)")
      XCTAssertEqual(content, example.content, example.slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
