// L3 (tree, swipe and keyboard) and L4 (VoiceOver) for C17 Carousel on iOS.
// Spec: docs/specs/C17-carousel.md.
//
// Which slide is shown is read from the slides' own elements and from the
// line "Slide 2 of 5", and the two must agree. XCUITest does not see where
// Flutter's keyboard focus is, so it is named by what Space does there.
// Return is not used (docs/evidence/probes/f12/ios.txt: it pressed nothing
// in the simulator).
//
// bad-tappable-slides: XCUITest does not read the tap action or Flutter's
// focus, and VoiceOver reads the slide as text. The defect on iOS is
// asserted in the widget tests, run as iOS.
import XCTest

final class C17CarouselUITests: XCTestCase, TechniqueUITest {
  static let technique = "C17"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let slides = [
    ("Lentil soup", "Red lentils and cumin. Ready in 30 minutes."),
    ("Herb omelette", "Three eggs and chives. Ready in 10 minutes."),
    ("Bean chilli", "Black beans and smoked paprika. Ready in 45 minutes."),
    ("Tomato pasta", "Cherry tomatoes and basil. Ready in 20 minutes."),
    ("Apple crumble", "Baked apples and oats. Ready in 50 minutes."),
  ]
  private static let good = ["good-widgets", "good-material"]
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: button(slug == "bad-swipe-only" ? "Save Lentil soup" : "Next slide"),
         settle: 1_000_000, file: file, line: line)
  }

  private func button(_ label: String) -> XCUIElement { app.buttons[label].firstMatch }
  private func position(_ slug: String) -> XCUIElement { element("c17-\(slug)-position") }
  private func saved(_ slug: String) -> XCUIElement { element("c17-\(slug)-saved") }

  /// The names of the slides of which the tree has anything: the name, the
  /// text or the button.
  private func shown() -> [String] {
    Self.slides.filter { name, text in
      let any = NSPredicate(format: "label BEGINSWITH %@ OR label == %@ OR label == %@", name, text, "Save \(name)")
      return app.descendants(matching: .any).matching(any).firstMatch.exists
    }.map(\.0)
  }

  private func wait(
    _ what: String, for expected: String, file: StaticString = #filePath, line: UInt = #line, _ read: () -> String
  ) {
    let end = Date().addingTimeInterval(5)
    while Date() < end && read() != expected { usleep(100_000) }
    XCTAssertEqual(read(), expected, what, file: file, line: line)
  }

  /// Slide `n` is in the tree, alone, and the line says so.
  private func expectSlide(_ what: String, _ slug: String, _ n: Int, file: StaticString = #filePath, line: UInt = #line) {
    wait("\(what): the slides in the tree", for: Self.slides[n - 1].0, file: file, line: line) {
      shown().joined(separator: ", ")
    }
    wait("\(what): the position", for: "Slide \(n) of 5", file: file, line: line) { position(slug).label }
  }

  private func press(_ key: String) {
    app.typeKey(key, modifierFlags: [])
    usleep(700_000)
  }

  /// One finger over 0.6 of the screen's width, along slide `n`'s text;
  /// `by` 1 to the next slide, -1 to the one before.
  private func swipe(_ n: Int, _ by: CGFloat) {
    let y = element(labelled: Self.slides[n - 1].1).frame.midY
    let width = app.frame.width
    func at(_ x: CGFloat) -> XCUICoordinate {
      app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: width * x, dy: y))
    }
    at(0.5 + 0.3 * by).press(forDuration: 0.05, thenDragTo: at(0.5 - 0.3 * by))
    usleep(1_500_000)
  }

  func testTheCarouselHoldsTheButtonsThePositionAndOneSlide() {
    for slug in Self.good {
      open(slug)
      XCTAssertTrue(element(labelled: "Recipes of the week").exists, slug)
      XCTAssertEqual(
        app.buttons.allElementsBoundByIndex.map(\.label), ["Back", "Previous slide", "Next slide", "Save Lentil soup"], slug)
      XCTAssertEqual(elements(labelled: Self.slides[0].0).count, 1, "\(slug): the slide's name")
      XCTAssertTrue(element(labelled: Self.slides[0].1).exists, "\(slug): the slide's text")
      expectSlide(slug, slug, 1)
    }
  }

  func testTheButtonsGoThroughTheSlidesAndRound_andBack() {
    for slug in Self.good {
      open(slug)
      for n in [2, 3, 4, 5, 1, 2] {
        button("Next slide").tap()
        expectSlide("\(slug): Next", slug, n)
      }
      for n in [1, 5, 4, 3, 2, 1, 5] {
        button("Previous slide").tap()
        expectSlide("\(slug): Previous", slug, n)
      }
      button("Save Apple crumble").tap()
      wait("\(slug): saved", for: "Saved: Apple crumble") { saved(slug).label }
    }
  }

  func testASwipeChangesTheSlide_toTheLast() {
    for slug in Self.good + ["bad-swipe-only"] {
      open(slug)
      for n in 1...4 {
        swipe(n, 1)
        expectSlide("\(slug): swipe from \(n)", slug, n + 1)
      }
      swipe(5, -1)
      expectSlide("\(slug): swipe back", slug, 4)
    }
  }

  /// Tab goes Back, Previous, Next, Save, and round: Space on Next changes
  /// the slide each time, so focus stays; one Tab on, Space saves the shown
  /// slide; and three more, past Back and Previous, it is Next again.
  func testSpaceOnNextKeepsFocus_andTabGoesToTheShownSlide() {
    for slug in Self.good {
      open(slug)
      for _ in 0..<3 { press(Self.tab) }
      for n in 2...3 {
        press(Self.space)
        expectSlide("\(slug): Space", slug, n)
      }
      press(Self.tab)
      press(Self.space)
      wait("\(slug): saved", for: "Saved: Bean chilli") { saved(slug).label }
      expectSlide("\(slug): after Save", slug, 3)
      for _ in 0..<3 { press(Self.tab) }
      press(Self.space)
      expectSlide("\(slug): Back, Previous, Next", slug, 4)
    }
  }

  func testBadNoStop_theSlideChangesByItself() {
    open("bad-no-stop")
    var seen = Set<String>()
    let end = Date().addingTimeInterval(13)
    while Date() < end { seen.insert(position("bad-no-stop").label); usleep(300_000) }
    XCTAssertGreaterThanOrEqual(seen.count, 3, "\(seen)")
    open("good-widgets")
    sleep(9)
    expectSlide("the control", "good-widgets", 1)
  }

  func testBadSwipeOnly_hasNoButtonForTheSlides() {
    open("bad-swipe-only")
    XCTAssertEqual(app.buttons.allElementsBoundByIndex.map(\.label), ["Back", "Save Lentil soup"])
  }

  func testBadDotsOnly_nothingSaysWhichSlide() {
    open("bad-dots-only")
    for n in 1...3 {
      wait("the slide", for: Self.slides[n - 1].0) { shown().joined(separator: ", ") }
      let labels = app.descendants(matching: .any).allElementsBoundByIndex.map(\.label)
      XCTAssertFalse(labels.contains { $0.range(of: "\\d of \\d|Slide \\d|Tab \\d", options: .regularExpression) != nil }, "\(labels)")
      button("Next slide").tap()
    }
  }

  // What VoiceOver reads from Next slide on, by moveForward(), after a double
  // tap on it. In the two examples made of a CarouselView one move after the
  // position gives no speech (docs/evidence/probes/c17/ios.txt); a second
  // such move, or one anywhere else, fails.
  private static func slide(_ slug: String) -> [String] {
    ["Slide 2 of 5"] + (slug == "good-material" ? [VoiceOverWalk.silent] : [])
      + ["Herb omelette", "Three eggs and chives. Ready in 10 minutes.", "Save Herb omelette Button", "Saved: none"]
  }

  /// L4. With VoiceOver on, tap() moves its cursor to Next slide, which it
  /// reads; a double tap presses it, and what VoiceOver says by itself over
  /// five seconds is read; then the cursor goes forward from the button into
  /// the new slide. Nothing is read from the tree with XCUITest between the
  /// double tap and the end of that walk.
  func testVoiceOverSpeech() throws {
    // Every example is walked and printed, whatever an earlier one gave.
    continueAfterFailure = true
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String { VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent) }
    // Only the service's own "no speech" is a silent stop; any other error is
    // written as one, which no expected list holds.
    func forward() -> String {
      do { return VoiceOverWalk.normalized(try voiceOver.moveForward().utterance) } catch let error as NSError {
        return VoiceOverWalk.isNoSpeech(error) ? VoiceOverWalk.silent : "(error \(error.code))"
      }
    }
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
    func walk(until last: String) -> [String] {
      var walk: [String] = []
      while walk.count < 12 && walk.last != last { walk.append(forward()) }
      return walk
    }
    for slug in Self.good + ["bad-dots-only"] {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      button("Next slide").tap()
      sleep(2)
      let onButton = now()
      button("Next slide").doubleTap()
      let after = listen(5, after: onButton)
      let read = walk(until: "Saved: none")
      try voiceOver.disable()
      print("C17VO \(slug) | next: \(onButton) / after the double tap: "
        + "\(after.isEmpty ? "(nothing new)" : after.joined(separator: " / ")) / forward: \(read.joined(separator: " / "))")
      XCTAssertEqual(onButton, "Next slide Button", slug)
      if slug == "bad-dots-only" {
        XCTAssertEqual(after, [], slug)
        XCTAssertEqual(read, Array(Self.slide(slug).dropFirst()), slug)
      } else {
        XCTAssertEqual(after, ["Slide 2 of 5"], slug)
        XCTAssertEqual(read, Self.slide(slug), slug)
      }
    }
    for slug in ["bad-swipe-only", "bad-tappable-slides"] {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      position(slug).tap()
      sleep(2)
      let first = now()
      let read = slug == "bad-swipe-only" ? walk(until: "Saved: none") : [forward(), forward()]
      try voiceOver.disable()
      print("C17VO \(slug) | \(([first] + read).joined(separator: " / "))")
      XCTAssertEqual([first] + read, slug == "bad-swipe-only"
        ? ["Slide 1 of 5", "Lentil soup", "Red lentils and cumin. Ready in 30 minutes.", "Save Lentil soup Button", "Saved: none"]
        : ["Slide 1 of 5", VoiceOverWalk.silent, "Lentil soup Red lentils and cumin. Ready in 30 minutes."], slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27")
    #endif
  }
}
