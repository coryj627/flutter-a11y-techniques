// L3 (tree) and L4 (VoiceOver) for S18 Pronunciation on iOS.
// Spec: docs/specs/S18-pronunciation.md.
//
// WRITTEN 2027-01-02 AND NEVER COMPILED OR RUN: Xcode was not ready on the
// machine. What VoiceOver is expected to say here is a guess from the labels
// and from other techniques' recordings, to be checked against the first
// recording and not the other way round.
//
// XCUITest cannot read a label's speech attributes, as S16's probe showed for
// a language, so the tree tests check the words alone, and a marked code and
// an unmarked one are the same to them. VoiceOver's service gives words too:
// each utterance is printed as the service gave it, because in S16 a part in
// another language had a second space round it, and a spelled-out one may
// show in the same way. If the first recording shows a difference between
// good-spelled-code and bad-unmarked, it is to be asserted here.
import XCTest

final class S18PronunciationUITests: XCTestCase, TechniqueUITest {
  static let technique = "S18"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = true
  }

  private struct Example {
    let slug: String
    let title: String
    /// What it is and its defect, above the "Example" heading.
    let about: [String]
    /// The example's one text, as its label.
    let text: String
  }

  private static func good(_ slug: String, _ title: String, _ variant: String, _ text: String) -> Example {
    Example(slug: slug, title: title, about: ["Good example for Pronunciation. \(variant)."], text: text)
  }

  private static func bad(_ slug: String, _ title: String, _ defect: String, _ text: String) -> Example {
    Example(
      slug: slug, title: title,
      about: ["Bad example for Pronunciation. Widgets layer.", "Defect: \(defect)"], text: text)
  }

  private static let examples = [
    good("good-spelled-code", "Code read by character", "Widgets layer", "Your code is 2525."),
    good("good-card-tile", "Card number in a list tile", "Material", "Payment card\nEnding in 2525"),
    good(
      "good-pronunciation", "Pronunciation after the word", "Widgets layer",
      "Bass (pronounced \u{201C}base\u{201D}) workshop"),
    // The same words as good-spelled-code: the missing mark cannot be read.
    bad(
      "bad-unmarked", "Code not marked",
      "A screen reader is not told to read the code character by character.", "Your code is 2525."),
    // The defect: the respelling, and not "JSON".
    bad(
      "bad-respelled", "Word respelled for speech",
      "Assistive technology is given \u{201C}Jason\u{201D}, not the word shown.", "The file is in Jason format."),
    // The defect: no pronunciation.
    bad(
      "bad-ambiguous", "Pronunciation not given",
      "Nothing says which \u{201C}bass\u{201D} is meant, the fish or the low sound.", "Bass workshop"),
  ]

  private func open(_ example: Example) {
    open(example.slug, waitingFor: element(labelled: example.title), settle: 300_000)
  }

  func testEachExampleIsOneTextWithItsWords() {
    for example in Self.examples {
      open(example)
      // Every text on the screen, each as many times as it is there. The two
      // headings are no static texts to XCUITest.
      let texts = app.staticTexts.allElementsBoundByIndex.map(\.label).filter { !$0.isEmpty }
      XCTAssertEqual(texts.sorted(), (example.about + [example.text]).sorted(), example.slug)
      XCTAssertEqual(app.buttons.allElementsBoundByIndex.map(\.label), ["Back"], "\(example.slug): no other button")
    }
  }

  // MARK: VoiceOver

  /// The whole walk of a screen, each utterance with its white space made
  /// single (VoiceOverWalk.normalized).
  private static func whole(_ example: Example) -> [String] {
    ["\(example.title) Heading"] + example.about + ["Example Heading", VoiceOverWalk.normalized(example.text)]
  }

  /// Why `walk` is not the reading `want`, or nil. The service can give back
  /// the first 64 characters of a longer utterance, or all of it (C27).
  private static func problem(_ walk: C03Walk.Result, _ want: [String]) -> String? {
    guard walk.reachedEnd else { return "the walk did not reach the end: \(walk.stops)" }
    guard walk.repeatedInside.isEmpty else { return "said twice in a row: \(walk.repeatedInside)" }
    guard walk.stops.count == want.count else { return "\(walk.stops) where \(want) was expected" }
    for (said, wanted) in zip(walk.stops, want) {
      guard said == wanted || (wanted.count > 64 && said == String(wanted.prefix(64))) else {
        return "\"\(said)\" where \"\(wanted)\" was expected"
      }
    }
    return nil
  }

  func testTheWalkJudgeRefusesEveryOtherReading() {
    for example in Self.examples {
      let want = Self.whole(example)
      func judge(_ stops: [String], end: Bool = true) -> String? {
        Self.problem(C03Walk.Result(stops: stops, reachedEnd: end), want)
      }
      XCTAssertNil(judge(want), example.slug)
      XCTAssertNotNil(judge(want, end: false), "\(example.slug): did not reach the end")
      XCTAssertNotNil(judge(want + ["Image"]), "\(example.slug): a stop too many")
      for i in want.indices {
        var other = want
        other.remove(at: i)
        XCTAssertNotNil(judge(other), "\(example.slug): stop \(i + 1) missing")
        other = want
        other[i] = "JSON"
        XCTAssertNotNil(judge(other), "\(example.slug): stop \(i + 1) wrong")
      }
    }
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in Self.examples {
      open(example)
      let walk = try C03Walk.walk(voiceOver)
      print("S18VO \(example.slug) | \((C03Walk.content(walk) ?? walk.stops).joined(separator: " / "))")
      if let problem = Self.problem(walk, Self.whole(example)) { XCTFail("\(example.slug): \(problem)") }
      try printRaw(example, voiceOver)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }

  #if compiler(>=6.4)
  /// Prints, and does not judge, the example's text as the service gives it,
  /// with its own white space: walks forward again until an utterance has the
  /// text's words.
  @available(iOS 27.0, *)
  private func printRaw(_ example: Example, _ voiceOver: XCUIVoiceOverService) throws {
    open(example)
    try voiceOver.enable()
    defer { try? voiceOver.disable() }
    for _ in 0..<12 {
      guard let raw = try? voiceOver.moveForward().utterance else { continue }
      if VoiceOverWalk.normalized(raw) == VoiceOverWalk.normalized(example.text) {
        print("S18VORAW \(example.slug) | \(raw.debugDescription)")
        return
      }
    }
    print("S18VORAW \(example.slug) | (not reached)")
  }
  #endif
}
