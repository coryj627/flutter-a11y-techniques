// What every technique's L3 and L4 test class on iOS shares: opening an
// example, finding elements, waiting for a count, and walking an example
// with VoiceOver. A technique's class conforms to TechniqueUITest, or to
// CountedTechniqueUITest when every one of its examples ends with a count.
import XCTest

/// A technique's test class.
protocol TechniqueUITest: XCTestCase {
  /// The technique's id, as in the app's routes: "C01".
  static var technique: String { get }
  var app: XCUIApplication { get }
}

extension TechniqueUITest {
  /// The element with the test identifier `id`.
  func element(_ id: String) -> XCUIElement {
    app.descendants(matching: .any)[id]
  }

  /// Every element whose label is exactly `label`.
  func elements(labelled label: String) -> XCUIElementQuery {
    app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label))
  }

  /// The first element whose label is exactly `label`.
  func element(labelled label: String) -> XCUIElement {
    elements(labelled: label).firstMatch
  }

  /// Cold-starts the app on the example `slug` through the `fluttera11y` URL
  /// scheme and waits up to 30 seconds for `marker`, then `settle`
  /// microseconds more.
  ///
  /// On a slow simulator the first launch can come up without the example
  /// (seen once on CI: the app started but the screen never appeared), so the
  /// launch is tried up to three times before the test fails.
  func open(
    _ slug: String, waitingFor marker: @autoclosure () -> XCUIElement, settle: useconds_t = 0,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    let url = URL(string: "fluttera11y:///t/\(Self.technique)/\(slug)")!
    for attempt in 1...3 {
      app.terminate()
      app.open(url)
      if marker().waitForExistence(timeout: 30) {
        if settle > 0 { usleep(settle) }
        return
      }
      print("\(Self.technique) open \(slug): attempt \(attempt) did not show the example")
    }
    XCTFail("\(slug) did not open after three attempts", file: file, line: line)
  }

  /// Sends Command+period, right after an example opened with the app's
  /// key log (`?keylog=1`), until the log counts one as Escape: at most six,
  /// then the test fails. Call it before anything has keyboard focus or is
  /// open, where neither Escape nor a plain "." does anything.
  ///
  /// This is for tests whose only modifier is Command. It does not keep
  /// Shift: a test that sends Shift opens its example with openWarmedUp.
  ///
  /// On CI's iOS 26.5 simulator a Command+period lost its modifier only
  /// at the start of a launch (docs/evidence/probes/ios-modifiers/
  /// README.md). The first Command+period of a launch arrived as a plain
  /// "." in 72 of 78 launches and the second in a few of those; none of
  /// the 122 sent after the first that arrived lost its modifier. A test that set such a launch
  /// aside and opened the example again was back at the start, which is
  /// why three launches could each lose the key (C10, C14 and F15 on wave
  /// 6's pull requests). After this, the keys a test judges are sent in
  /// the part of the launch where modifiers arrive. On iOS 27 the first
  /// Command+period arrives.
  ///
  /// The Escapes sent here are in the log's count, so a test compares the
  /// count before and after its own Escape, never with a fixed number.
  func warmUpKeyModifiers(_ context: String, file: StaticString = #filePath, line: UInt = #line) {
    func escapes() -> Int? {
      let log = element("key-log")
      let text = log.exists ? log.label : ""
      guard let range = text.range(of: #"Escapes: (\d+)$"#, options: .regularExpression) else { return nil }
      return Int(text[range].dropFirst("Escapes: ".count))
    }
    guard let before = escapes() else {
      XCTFail("\(context): the key log cannot be read before the warm-up", file: file, line: line)
      return
    }
    for sent in 1...6 {
      app.typeKey(".", modifierFlags: .command)
      let deadline = Date().addingTimeInterval(2.5)
      while (escapes() ?? before) <= before && Date() < deadline { usleep(150_000) }
      if (escapes() ?? before) > before {
        if sent > 1 {
          print("\(Self.technique)KEYS \(context): warm-up, Command+period arrived as Escape on press \(sent)")
        }
        usleep(500_000)
        return
      }
    }
    XCTFail("\(context): no Command+period of six arrived as Escape in the warm-up", file: file, line: line)
  }

  /// Opens `slug` with the app's key log and warms up both modifiers the
  /// tests send: Command (warmUpKeyModifiers), then Shift, by Shift+period
  /// until the log counts one that arrived with its Shift. For a test that
  /// sends a key with Shift.
  ///
  /// Each modifier has to be seen to arrive itself. On the local iOS 27.2
  /// simulator, with Command+period seen to arrive, the first Shift+Tab
  /// still lost its Shift in 12 of 24 launches; in the 41 of 48 launches
  /// where a Shift+period or Shift+Enter had been seen to arrive, none of
  /// the 164 Shift+Tabs after it did
  /// (docs/evidence/probes/ios-modifiers/README.md). Like Command+period,
  /// Shift+period does nothing before anything has keyboard focus. It took
  /// up to eight presses, and in 7 launches more, so 20 are sent; a launch
  /// in which none arrives is given up before any key a test judges, and
  /// the example opened again, up to three launches.
  func openWarmedUp(
    _ slug: String, waitingFor marker: @autoclosure () -> XCUIElement, settle: useconds_t = 0,
    file: StaticString = #filePath, line: UInt = #line
  ) {
    func shifted() -> Int {
      let log = element("key-log")
      let text = log.exists ? log.label : ""
      guard let range = text.range(of: #"Shifted: \d+"#, options: .regularExpression) else { return 0 }
      return Int(text[range].dropFirst("Shifted: ".count)) ?? 0
    }
    for launch in 1...3 {
      open("\(slug)?keylog=1", waitingFor: marker(), settle: settle, file: file, line: line)
      warmUpKeyModifiers(slug, file: file, line: line)
      for sent in 1...20 {
        app.typeKey(".", modifierFlags: .shift)
        let deadline = Date().addingTimeInterval(0.7)
        while shifted() == 0 && Date() < deadline { usleep(100_000) }
        if shifted() > 0 {
          if sent > 1 { print("\(Self.technique)KEYS \(slug): warm-up, Shift arrived on press \(sent)") }
          usleep(500_000)
          return
        }
      }
      print("\(Self.technique)KEYS \(slug): warm-up, no Shift of 20 arrived in launch \(launch)")
    }
    XCTFail("\(slug): no Shift arrived in the warm-up in three launches", file: file, line: line)
  }

  /// Scrolls the screen to its end, with VoiceOver off, as a person scrolls
  /// down to an example whose lines above it push its end below the view:
  /// for a custom solution, its note (docs/custom-solutions.md). VoiceOver's
  /// moves forward stop at the last element in view, so a walk to an
  /// element below the view never reaches it. On a screen that does not
  /// scroll this moves nothing.
  func scrollToEnd() {
    app.swipeUp()
    usleep(1_000_000)
  }
}

/// A technique whose examples each end with a count: an element identified
/// `<id>-<slug>-count` whose label is "<countLabel>: <n>".
protocol CountedTechniqueUITest: TechniqueUITest {
  /// What the count counts: "Activations" or "Changes".
  static var countLabel: String { get }
}

extension CountedTechniqueUITest {
  /// The count of the example `slug`.
  func countElement(_ slug: String) -> XCUIElement {
    element("\(Self.technique.lowercased())-\(slug)-count")
  }

  /// Waits up to 5 seconds for the count of `slug` to be `n`.
  func expectCount(_ slug: String, _ n: Int, file: StaticString = #filePath, line: UInt = #line) {
    let count = countElement(slug)
    let expected = "\(Self.countLabel): \(n)"
    let deadline = Date().addingTimeInterval(5)
    while count.label != expected && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(count.label, expected, slug, file: file, line: line)
  }

  /// The utterances of the example itself: those after the last "Example
  /// Heading" and before the count. Returns nil when the walk did not pass
  /// the heading or did not end on the count, so an incomplete walk cannot
  /// pass.
  static func exampleContent(_ spoken: [String]) -> [String]? {
    VoiceOverWalk.content(spoken, endingWith: "\(countLabel):")
  }
}

/// Reading what VoiceOver says. The functions that need no device are
/// tested in S04FunctionalImagesUITests.
enum VoiceOverWalk {
  /// What a walk records for a stop at which VoiceOver said nothing.
  static let silent = "(no speech)"

  /// One utterance with every run of whitespace made one space: VoiceOver
  /// separates a label and its role with other whitespace than one space.
  static func normalized(_ utterance: String) -> String {
    utterance.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
  }

  static func isNoSpeech(_ error: NSError) -> Bool {
    error.domain == "com.apple.xctest.voiceoverservice" && error.code == 3
  }

  /// What to record for a move forward that gave no speech. `previous` is
  /// the utterance before that move, `back` what one move back then said,
  /// and `again` what the move forward after that said (nil for no speech).
  ///
  /// The stop is silent only if the move back read `previous`, which shows
  /// the cursor had gone one element past it, and the second move forward
  /// was silent as well. If the second move speaks, the first was a late
  /// answer and the speech is the element. Anything else is recorded as not
  /// known, which no expected list contains.
  static func afterNoSpeech(previous: String?, back: String, again: String?) -> String {
    guard let previous, previous != silent, back == previous else {
      return "(no speech; the cursor's position is not known)"
    }
    return again ?? silent
  }

  /// The utterances after the last "Example Heading" and before the last
  /// one, which must start with `prefix`; nil when the walk did not pass
  /// the heading or did not end there.
  static func content(_ spoken: [String], endingWith prefix: String) -> [String]? {
    guard let last = spoken.last, last.hasPrefix(prefix),
          let heading = spoken.lastIndex(of: "Example Heading") else { return nil }
    return Array(spoken[(heading + 1)..<(spoken.count - 1)])
  }
}

// XCUIVoiceOverService is in the iOS 27 SDK (Xcode 27, Swift 6.4). With an
// older Xcode the symbol does not exist, so an availability check alone
// would not compile; this is compiled only where the SDK has it.
#if compiler(>=6.4)
@available(iOS 27.0, *)
extension VoiceOverWalk {
  /// Switches VoiceOver on, swipes right until an utterance starts with
  /// `prefix` (at most 20 moves), and switches VoiceOver off; returns what
  /// was said, normalized. A move with no speech does not show that the
  /// cursor moved, so the walk steps back and forward again to find out
  /// where it is (afterNoSpeech). Any other error ends the walk, and the
  /// test, with VoiceOver switched off.
  static func forward(_ voiceOver: XCUIVoiceOverService, toUtteranceStartingWith prefix: String) throws -> [String] {
    try voiceOver.enable()
    var voiceOverOn = true
    defer { if voiceOverOn { try? voiceOver.disable() } }
    var spoken: [String] = []
    for _ in 0..<20 {
      do {
        spoken.append(normalized(try voiceOver.moveForward().utterance))
      } catch let error as NSError where isNoSpeech(error) {
        let back = normalized(try voiceOver.moveBackward().utterance)
        var again: String? = nil
        do {
          again = normalized(try voiceOver.moveForward().utterance)
        } catch let error as NSError where isNoSpeech(error) {}
        spoken.append(afterNoSpeech(previous: spoken.last, back: back, again: again))
      }
      if spoken.last!.hasPrefix(prefix) { break }
    }
    try voiceOver.disable()
    voiceOverOn = false
    return spoken
  }

  /// Switches VoiceOver on, swipes right to the end of the screen, where
  /// the last element repeats (at most 24 moves), and switches VoiceOver
  /// off; returns what was said, with line breaks made spaces. A move that
  /// fails is skipped.
  static func forwardToRepeat(_ voiceOver: XCUIVoiceOverService) throws -> [String] {
    try voiceOver.enable()
    var spoken: [String] = []
    for _ in 0..<24 {
      guard let utterance = try? voiceOver.moveForward().utterance else { continue }
      let text = utterance.replacingOccurrences(of: "\n", with: " ")
      if spoken.last == text { break }
      spoken.append(text)
    }
    try voiceOver.disable()
    return spoken
  }
}
#endif
