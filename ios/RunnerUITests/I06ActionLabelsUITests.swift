// L3 (tree, touch and keyboard) and L4 (VoiceOver) for I06 Action labels on
// iOS. Spec: docs/specs/I06-action-labels.md.
//
// NOT COMPILED AND NOT RUN YET (2027-01-02): written while Xcode could not be
// used. What it expects is taken from Flutter's source and from S15's and
// I07's recordings. Take this note out after the first run.
//
// iOS has no label for a tap or a long press, and Flutter gives it neither
// onTapHint nor onLongPressHint (FL-911). So no defect of the bad examples
// can be seen or heard here: each control is a button with its name, and
// VoiceOver says the name and "Button" with nothing after it. The tests are
// written to fail when a label comes to iOS.
import XCTest

final class I06ActionLabelsUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "I06"
  static let countLabel = "Actions"
  let app = XCUIApplication()

  private struct Example {
    let slug: String
    /// The last part of the control's identifier; nil where it has none.
    let part: String?
    let name: String
    /// What a tap does.
    let did: String
    /// Every label that the code sets.
    let labels: [String]
  }

  private static let message = "Ana Ruiz\nLunch on Friday?"

  private static let examples = [
    Example(slug: "good-button", part: "order", name: "Order 1042", did: "order details shown",
            labels: ["show order details"]),
    Example(slug: "good-long-press", part: "message", name: message, did: "message opened",
            labels: ["open message", "pin message"]),
    Example(slug: "good-state", part: "downloads", name: "Downloads\nPaused", did: "downloads resumed",
            labels: ["resume downloads"]),
    Example(slug: "good-cupertino", part: "card", name: "Visa ending 4242", did: "payment card changed",
            labels: ["change payment card"]),
    Example(slug: "bad-label-lost", part: nil, name: "Order 1042", did: "order details shown",
            labels: ["show order details"]),
    Example(slug: "bad-gesture-in-label", part: "order", name: "Order 1042", did: "order details shown",
            labels: ["double-tap to show order details"]),
    Example(slug: "bad-sentence-label", part: "order", name: "Order 1042", did: "order details shown",
            labels: ["Shows the order details."]),
    Example(slug: "bad-stale-label", part: "downloads", name: "Downloads", did: "downloads resumed",
            labels: ["resume downloads"]),
    Example(slug: "bad-long-press-unlabelled", part: "message", name: message, did: "message opened",
            labels: ["open message"]),
  ]

  override func setUp() {
    continueAfterFailure = true
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: countElement(slug), file: file, line: line)
  }

  private func control(_ example: Example) -> XCUIElement {
    guard let part = example.part else { return app.buttons[example.name] }
    return element("i06-\(example.slug)-\(part)")
  }

  private func expectLast(_ slug: String, _ did: String, file: StaticString = #filePath, line: UInt = #line) {
    let last = element("i06-\(slug)-last")
    let deadline = Date().addingTimeInterval(5)
    while last.label != "Last action: \(did)" && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(last.label, "Last action: \(did)", slug, file: file, line: line)
  }

  func testEveryControlIsAButtonWithItsNameAndNoLabelIsInTheTree() {
    for example in Self.examples {
      open(example.slug)
      let button = control(example)
      XCTAssertEqual(button.elementType, .button, example.slug)
      XCTAssertEqual(button.label, example.name, example.slug)
      XCTAssertEqual(button.value as? String ?? "", "", example.slug)
      // The pin button's own name differs from the label in its capital.
      for label in example.labels {
        let found = app.descendants(matching: .any)
          .matching(NSPredicate(format: "label == %@ OR value == %@", label, label))
        XCTAssertEqual(found.count, 0, "\(example.slug): \"\(label)\" (FL-911)")
      }
      button.tap()
      expectCount(example.slug, 1)
      expectLast(example.slug, example.did)
    }
  }

  func testALongPressPinsTheMessageAndSoDoesTheButton() {
    for slug in ["good-long-press", "bad-long-press-unlabelled"] {
      open(slug)
      element("i06-\(slug)-message").press(forDuration: 1)
      expectCount(slug, 1)
      expectLast(slug, "message pinned")
      let pin = element("i06-\(slug)-pin")
      XCTAssertEqual(pin.label, "Unpin message", slug)
      pin.tap()
      expectCount(slug, 2)
      expectLast(slug, "message unpinned")
    }
  }

  /// Tab goes to Back and then to the control, and Space presses it.
  /// XCUITest does not see where Flutter's keyboard focus is: what Space
  /// does shows it.
  func testTabReachesEachGoodControlAndSpaceActs() {
    for example in Self.examples where example.slug.hasPrefix("good-") {
      open(example.slug)
      usleep(1_000_000)
      for key in [XCUIKeyboardKey.tab, .tab, .space] {
        app.typeKey(key.rawValue, modifierFlags: [])
        usleep(700_000)
      }
      expectCount(example.slug, 1)
      expectLast(example.slug, example.did)
    }
  }

  // L4. Everything VoiceOver says between the "Example" heading and the
  // count, the last element of every example: the name and the role, and
  // nothing of what the action does.
  private static let speech: [(slug: String, content: [String])] = [
    ("good-button", ["Order 1042 Button", "Last action: none"]),
    ("good-long-press", ["Ana Ruiz Lunch on Friday? Button", "Pin message Button", "Last action: none"]),
    ("good-state", ["Downloads Paused Button", "Last action: none"]),
    ("good-cupertino", ["Visa ending 4242 Button", "Last action: none"]),
    ("bad-label-lost", ["Order 1042 Button", "Last action: none"]),
    ("bad-gesture-in-label", ["Order 1042 Button", "Last action: none"]),
    ("bad-sentence-label", ["Order 1042 Button", "Last action: none"]),
    ("bad-stale-label", ["Paused", "Downloads Button", "Last action: none"]),
    ("bad-long-press-unlabelled",
     ["Ana Ruiz Lunch on Friday? Button", "Pin message Button", "Last action: none"]),
  ]

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in Self.speech {
      open(example.slug)
      let spoken = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Actions:")
      let content = Self.exampleContent(spoken)
      print("I06VO \(example.slug) | \((content ?? spoken).joined(separator: " / "))")
      XCTAssertNotNil(content, "\(example.slug): the walk did not run from the heading to the count: \(spoken)")
      XCTAssertEqual(content, example.content, example.slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
