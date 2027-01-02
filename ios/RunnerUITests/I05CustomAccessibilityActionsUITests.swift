// L3 (tree, touch and keyboard) and L4 (VoiceOver) for I05 Custom
// accessibility actions on iOS.
// Spec: docs/specs/I05-custom-accessibility-actions.md.
//
// NOT COMPILED AND NOT RUN YET. Written on 2027-01-02 from I13's class, on a
// machine whose Xcode could not be used. Every expectation here is what the
// widget tests give for iOS, or what I13's recording says of the nearest
// stop; none was seen on a simulator. The first run decides.
//
// What was done to a trail is read from the status line and from the trail's
// own text. XCUITest does not see where Flutter's keyboard focus is, so a stop
// is named by what Space does there. Return is not used
// (docs/evidence/probes/f12/ios.txt: it pressed nothing in the simulator).
//
// Two things cannot be observed here. XCUITest gives an element's custom
// actions no property, and VoiceOver's actions rotor cannot be driven: the
// service has no call for it. So the actions are heard to be there
// ("Actions available") and not performed; their names and effect are the
// widget tests', run as iOS.
import XCTest

final class I05CustomAccessibilityActionsUITests: XCTestCase, TechniqueUITest {
  static let technique = "I05"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let trails = ["Lake loop", "Mill path", "Fern walk"]
  private static let nothing = "Nothing changed yet"
  private static let asItWas = "Not walked, not saved"
  private static let good = ["good-material", "good-cupertino"]
  private static let withButtons = good + ["bad-unnamed-stop"]
  private static let swiped = ["good-material", "good-cupertino", "bad-actions-only"]
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue

  private func status(_ slug: String) -> XCUIElement { element("i05-\(slug)-status") }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: status(slug), settle: 1_000_000, file: file, line: line)
  }

  /// The text of the row of `trail` in `slug`, its name and, but in
  /// bad-swipe-only, what it says below it.
  private func text(_ trail: String, _ slug: String, _ details: String = asItWas) -> String {
    slug == "bad-swipe-only" ? trail : "\(trail)\n\(details)"
  }

  private func row(_ trail: String, _ slug: String, _ details: String = asItWas) -> XCUIElement {
    element(labelled: text(trail, slug, details))
  }

  private func waitStatus(
    _ slug: String, _ expected: String, _ what: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let end = Date().addingTimeInterval(5)
    while Date() < end && status(slug).label != expected { usleep(100_000) }
    XCTAssertEqual(status(slug).label, expected, "\(slug): \(what)", file: file, line: line)
  }

  private func press(_ key: String) {
    app.typeKey(key, modifierFlags: [])
    usleep(700_000)
  }

  private func button(_ label: String) -> XCUIElement { app.buttons[label].firstMatch }

  /// A finger drawn over most of the row, from right to left.
  private func swipe(_ row: XCUIElement) {
    let from = row.coordinate(withNormalizedOffset: CGVector(dx: 0.6, dy: 0.5))
    from.press(forDuration: 0.05, thenDragTo: row.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.5)))
    usleep(1_500_000)
  }

  func testEachRowIsOneElement_withTheTrailsNameAndText_andItsButtonsAreElementsToo() {
    for slug in Self.withButtons + ["bad-swipe-only", "bad-actions-only"] {
      open(slug)
      for trail in Self.trails {
        XCTAssertEqual(elements(labelled: text(trail, slug)).count, 1, "\(slug): \(trail)")
        XCTAssertNotEqual(row(trail, slug).elementType, .button, "\(slug): \(trail)")
      }
      let buttons = Self.withButtons.contains(slug)
        ? Self.trails.flatMap { ["Mark \($0) as walked", "Save \($0)"] } : []
      XCTAssertEqual(app.buttons.allElementsBoundByIndex.map(\.label), ["Back"] + buttons, slug)
    }
  }

  func testTheButtonsDoItAllByATap() {
    for slug in Self.withButtons {
      open(slug)
      for (name, now, details) in [
        ("Mark Mill path as walked", "walked", "Walked, not saved"),
        ("Save Mill path", "saved", "Walked, saved"),
        ("Mark Mill path as not walked", "not walked", "Not walked, saved"),
        ("Do not save Mill path", "not saved", Self.asItWas),
      ] {
        button(name).tap()
        waitStatus(slug, "Mill path is now \(now)", name)
        XCTAssertTrue(row("Mill path", slug, details).exists, "\(slug): the row after \(name)")
      }
    }
  }

  func testTheKeyboardReachesEveryButtonInOrder_andFocusStaysOnIt() {
    for slug in Self.withButtons {
      open(slug)
      press(Self.tab)  // Back
      for trail in Self.trails {
        for what in ["walked", "saved"] {
          press(Self.tab)
          press(Self.space)
          waitStatus(slug, "\(trail) is now \(what)", "Space on the next stop")
          // Focus is still there: the same key takes it back.
          press(Self.space)
          waitStatus(slug, "\(trail) is now not \(what)", "Space again")
        }
      }
    }
  }

  func testASwipeMarksTheTrail_whichStays() {
    for slug in Self.swiped {
      open(slug)
      swipe(row("Mill path", slug))
      waitStatus(slug, "Mill path is now walked", "a swipe")
      XCTAssertTrue(row("Mill path", slug, "Walked, not saved").exists, slug)
    }
  }

  // Space on Back leaves the example: the proof that keys arrive.
  func testNoTapAndNoKeyDoesIt_whereThereIsNoControl() {
    for slug in ["bad-swipe-only", "bad-actions-only"] {
      open(slug)
      row("Mill path", slug).tap()
      for key in [XCUIKeyboardKey.delete, .leftArrow, .rightArrow].map(\.rawValue) { press(key) }
      XCTAssertEqual(status(slug).label, Self.nothing, slug)
      press(Self.tab)
      press(Self.space)
      XCTAssertTrue(status(slug).waitForNonExistence(timeout: 5), "\(slug): Space on Back leaves the example")
      open(slug)
      swipe(row("Mill path", slug))
      waitStatus(slug, slug == "bad-swipe-only" ? "Mill path was removed" : "Mill path is now walked", "a swipe")
    }
  }

  // L4. With VoiceOver on, tap() moves its cursor to the first trail, which it
  // reads, and then, where there is one, to its first button; a double tap
  // presses that, and what VoiceOver says by itself over five seconds is read.
  // In bad-unnamed-stop the cursor first goes one back from the trail, to the
  // stop that has the actions. Written before the first run.
  private static let speech: [String: [String]] = {
    let pressed = ["Mark Lake loop as walked Button", "Lake loop is now walked"]
    let row = "Lake loop \(asItWas) Actions available"
    return [
      "good-material": [row] + pressed,
      "good-cupertino": [row] + pressed,
      // The defect: no word of any action.
      "bad-swipe-only": ["Lake loop"],
      "bad-actions-only": [row],
      // The defect: the trail has no actions, and the stop before it, which
      // has them, no name.
      "bad-unnamed-stop": ["Lake loop \(asItWas)", "Actions available"],
    ]
  }()

  func testVoiceOverSpeech() throws {
    // Every example is walked and printed, whatever an earlier one gave.
    continueAfterFailure = true
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String { VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent) }
    /// Every change of what VoiceOver last said over `seconds`, after `first`.
    func listen(_ seconds: Double, after first: String) -> [String] {
      var heard: [String] = []
      var last = first
      let end = Date().addingTimeInterval(seconds)
      while Date() < end {
        let s = now()
        if s != last { heard.append(s); last = s }
        usleep(150_000)
      }
      return heard
    }
    for slug in Self.withButtons + ["bad-swipe-only", "bad-actions-only"] {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      row("Lake loop", slug).tap()
      sleep(2)
      var said = [now()]
      if slug == "bad-unnamed-stop" {
        said.append(VoiceOverWalk.normalized((try? voiceOver.moveBackward().utterance) ?? VoiceOverWalk.silent))
      } else if Self.good.contains(slug) {
        let first = button("Mark Lake loop as walked")
        first.tap()
        sleep(2)
        said.append(now())
        first.doubleTap()
        said += listen(5, after: said[1])
      }
      try voiceOver.disable()
      print("I05VO \(slug) | \(said.joined(separator: " / "))")
      XCTAssertEqual(said, Self.speech[slug], slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27")
    #endif
  }
}
