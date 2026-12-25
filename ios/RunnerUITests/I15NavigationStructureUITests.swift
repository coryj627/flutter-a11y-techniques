// L3 (tree, keyboard) and L4 (VoiceOver) for I15 Navigation structure on
// iOS. Spec: docs/specs/I15-navigation-structure.md.
//
// Each example is a button that opens an app of three screens, Home, Orders
// and Account. XCUITest cannot read traits, so whether a title is a heading
// is shown only by what VoiceOver says; whether a destination is the current
// one is in both. XCUITest cannot read Flutter's keyboard focus either: the
// keyboard test shows where it is by what Enter or Space then opens.
import XCTest

final class I15NavigationStructureUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "I15"
  static let countLabel = "Activations"
  let app = XCUIApplication()

  static let slugs = ["good-navigation-bar", "bad-order-changes", "bad-no-current", "bad-no-bypass"]
  static let names = ["Home", "Orders", "Account"]
  static let texts = [
    "Two parcels are on their way.", "Three orders in the last 30 days.", "Signed in as Sam Fern.",
  ]
  static let actions = ["Track parcels", "Reorder tea", "Change address"]

  override func setUp() {
    continueAfterFailure = true
  }

  /// Waits up to 5 seconds for the page of the destination `i`.
  private func shows(_ i: Int) -> Bool {
    element(labelled: Self.texts[i]).waitForExistence(timeout: 5)
  }

  /// Opens the example and its app, on Home.
  private func openApp(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: element("i15-\(slug)-open"), settle: 500_000, file: file, line: line)
    element("i15-\(slug)-open").tap()
    XCTAssertTrue(shows(0), "\(slug): the app opened on Home", file: file, line: line)
    usleep(700_000)
  }

  /// The order of the destinations on the screen of the destination `i`.
  static func order(_ slug: String, _ i: Int) -> [Int] {
    slug == "bad-order-changes" ? [i] + [0, 1, 2].filter { $0 != i } : [0, 1, 2]
  }

  /// The labels of the destinations on that screen, in their order.
  static func labels(_ slug: String, _ i: Int) -> [String] {
    order(slug, i).enumerated().map { place, d in
      slug == "bad-no-current" ? names[d] : "\(names[d])\nTab \(place + 1) of 3"
    }
  }

  /// What an element of the screen says, as XCUITest gives it. Traits other
  /// than these are not to be had, and an identifier is not said.
  struct Said {
    var type: XCUIElement.ElementType = .other
    var label = ""
    var value = ""
    var title = ""
    var placeholder = ""
    var isSelected = false
    var isEnabled = true

    /// One line, or nil for an element that says nothing: an "other"
    /// element, the app or its window, with nothing else to say.
    var line: String? {
      let name = label.replacingOccurrences(of: "\n", with: " ")
      let more = [
        name, value.isEmpty ? "" : "value \(value)", title.isEmpty ? "" : "title \(title)",
        placeholder.isEmpty ? "" : "placeholder \(placeholder)", isSelected ? "selected" : "", isEnabled ? "" : "disabled",
      ].filter { !$0.isEmpty }
      if more.isEmpty && type == .other { return nil }
      let kinds: [XCUIElement.ElementType: String] = [.button: "button", .staticText: "text", .scrollView: "scroll view", .other: "other"]
      return ([kinds[type] ?? "type \(type.rawValue)"] + more).joined(separator: " | ")
    }
  }

  /// Every element in the app's windows that says something, in the order of
  /// one snapshot. The app and the windows themselves are left out: the
  /// app's label is its own name.
  private func screen() -> [String] {
    guard let root = try? app.snapshot() else { return ["(no snapshot)"] }
    var lines: [String] = []
    func walk(_ s: XCUIElementSnapshot) {
      if s.elementType != .application && s.elementType != .window {
        let said = Said(
          type: s.elementType, label: s.label, value: s.value.map { "\($0)" } ?? "", title: s.title,
          placeholder: s.placeholderValue ?? "", isSelected: s.isSelected, isEnabled: s.isEnabled)
        if let line = said.line { lines.append(line) }
      }
      s.children.forEach(walk)
    }
    walk(root)
    return lines
  }

  /// The whole screen of the destination `i`. The scroll view is the page's
  /// own, round its text and its button, and has no name.
  static func expected(_ slug: String, _ i: Int) -> [String] {
    let bar = zip(labels(slug, i), order(slug, i)).map { label, d in
      "button | " + label.replacingOccurrences(of: "\n", with: " ") + (d == i && slug != "bad-no-current" ? " | selected" : "")
    }
    let page = ["text | \(texts[i])", "button | \(actions[i])", "text | Activations: 0"]
    return slug == "bad-no-bypass"
      ? ["button | Back"] + bar + ["scroll view", "text | \(names[i])"] + page
      : ["button | Back", "other | \(names[i])", "scroll view"] + page + bar
  }

  /// The control for `screen()`, on made-up elements.
  func testAnElementThatSaysSomethingIsALine() {
    XCTAssertNil(Said().line, "a plain element")
    XCTAssertEqual(
      [
        Said(type: .alert), Said(type: .scrollView), Said(type: .image), Said(type: .button), Said(label: "Where to"),
        Said(value: "On"), Said(title: "Where to"), Said(placeholder: "Where to"), Said(isSelected: true), Said(isEnabled: false),
      ].map(\.line),
      [
        "type \(XCUIElement.ElementType.alert.rawValue)", "scroll view",
        "type \(XCUIElement.ElementType.image.rawValue)", "button", "other | Where to",
        "other | value On", "other | title Where to", "other | placeholder Where to", "other | selected", "other | disabled",
      ])
  }

  func testEachScreensDestinationsInTheirOrder() {
    for slug in Self.slugs {
      openApp(slug)
      for i in 0..<3 {
        if i > 0 {
          let place = Self.order(slug, i - 1).firstIndex(of: i)!
          app.buttons[Self.labels(slug, i - 1)[place]].tap()
          XCTAssertTrue(shows(i), "\(slug): \(Self.names[i]) opened")
          usleep(700_000)
        }
        // Everything on the screen, and nothing else.
        XCTAssertEqual(screen(), Self.expected(slug, i), "\(slug), \(Self.names[i]): the whole screen")
        // From left to right on the screen, every button but Back and the
        // page's own.
        let bar = app.buttons.allElementsBoundByIndex
          .filter { $0.label != "Back" && $0.label != Self.actions[i] }
          .sorted { $0.frame.minX < $1.frame.minX }
        XCTAssertEqual(bar.map(\.label), Self.labels(slug, i), "\(slug), \(Self.names[i])")
        // The defect of bad-no-current: none is selected.
        XCTAssertEqual(
          bar.map(\.isSelected), Self.order(slug, i).map { $0 == i && slug != "bad-no-current" },
          "\(slug), \(Self.names[i]): selected")
        // The page's title, once. XCUITest gives a heading as an "other"
        // element (the probe, p01) and plain text as static text: the
        // defect of bad-no-bypass. That a heading is said as one is in
        // the speech test.
        let title = app.descendants(matching: .any)
          .matching(NSPredicate(format: "label == %@", Self.names[i])).allElementsBoundByIndex
          .map(\.elementType).filter { $0 != .button }
        XCTAssertEqual(
          title, [slug == "bad-no-bypass" ? .staticText : .other], "\(slug), \(Self.names[i]): title")
        // The bar is below the page, but in bad-no-bypass above it.
        let text = element(labelled: Self.texts[i]).frame
        XCTAssertEqual(bar[0].frame.minY < text.minY, slug == "bad-no-bypass", "\(slug), \(Self.names[i]): place")
      }
    }
  }

  private func key(_ k: String) {
    app.typeKey(k, modifierFlags: [])
    usleep(900_000)
  }

  private let tab = XCUIKeyboardKey.tab.rawValue

  /// From the opened app: Tab to Orders, Enter, which opens it; Tab once
  /// more and Space, which opens Account. So each destination is one stop,
  /// after the page's controls (in bad-no-bypass, before them), and focus
  /// stays in its place in the bar when a page opens.
  func testTabReachesEachDestinationAndEnterAndSpaceOpenIt() {
    for slug in Self.slugs {
      openApp(slug)
      for _ in 0..<(slug == "bad-no-bypass" ? 3 : 4) { key(tab) }
      XCTAssertTrue(element(labelled: Self.texts[0]).exists, "\(slug): Tab opens nothing")
      key("\n")
      XCTAssertTrue(shows(1), "\(slug): Enter on Orders")
      key(tab)
      key(" ")
      XCTAssertTrue(shows(2), "\(slug): Tab, then Space on Account")
    }
  }

  /// Tab to the page's own button, second in every example but
  /// bad-no-bypass, where the three destinations come before it.
  func testTabReachesThePagesButton() {
    for slug in Self.slugs {
      openApp(slug)
      for _ in 0..<(slug == "bad-no-bypass" ? 5 : 2) { key(tab) }
      key(" ")
      expectCount(slug, 1)
      XCTAssertTrue(element(labelled: Self.texts[0]).exists, "\(slug): still Home")
    }
  }

  /// The third stop is Home: Right goes to Orders, which Enter opens (from
  /// Orders it would be Account). Then Left goes back to Home, which Space
  /// opens. Neither arrow opens anything.
  func testTheArrowKeysMoveBetweenTheDestinationsWithoutOpeningOne() {
    openApp("good-navigation-bar")
    for _ in 0..<3 { key(tab) }
    key(XCUIKeyboardKey.rightArrow.rawValue)
    XCTAssertTrue(element(labelled: Self.texts[0]).exists, "still on Home")
    key("\n")
    XCTAssertTrue(shows(1), "Enter on Orders")
    key(XCUIKeyboardKey.leftArrow.rawValue)
    XCTAssertTrue(element(labelled: Self.texts[1]).exists, "still on Orders")
    key(" ")
    XCTAssertTrue(shows(0), "Space on Home")
  }

  // L4. Five rows of the transcript for each example, all whole
  // utterances:
  //
  // - `<slug>-screen`: the cursor moved back to Back, the first element,
  //   and forward from there to the end of the Home screen, where moving on
  //   gives the last utterance again.
  // - `<slug>-opened`: the cursor moved back to Orders, Orders pressed with
  //   doubleTap() at its place, and currentSpeech() read every 0.15 s for
  //   six seconds, every read judged (judgeOpened). currentSpeech() gives
  //   the last utterance, however old, so where nothing new is expected
  //   these reads do not show where the cursor is:
  // - `<slug>-after`: one move forward and one back, which do. They read
  //   Account and then Orders, now said as selected, only if the cursor
  //   stayed in its place in the bar.
  // - `<slug>-pass1`: the Orders screen, walked as the first. Two forms are
  //   right, and the row says which was heard: the whole screen, or the one
  //   recorded (missed), in which the new title is passed over, or in
  //   bad-no-bypass the old title is met first and then the whole page.
  //   Plain UIKit can pass over the title too, moving back from a bar below
  //   the page (docs/evidence/probes/i15/ios_change.txt). It was not run on
  //   this test's path, nor with the bar above the page, and what decides
  //   between the two forms was not found.
  // - `<slug>-orders`: the same walk once more, always the whole screen. The
  //   title is a heading, and it is where the page starts.

  /// What VoiceOver says on the screen of the destination `i`, from the
  /// first element after Back to the last.
  static func spoken(_ slug: String, _ i: Int) -> [String] {
    let heading = slug == "bad-no-bypass" ? names[i] : "\(names[i]) Heading"
    let page = [heading, texts[i], "\(actions[i]) Button", "Activations: 0"]
    let bar = labels(slug, i).enumerated().map { place, label -> String in
      let selected = slug != "bad-no-current" && order(slug, i)[place] == i
      return (selected ? "selected " : "") + VoiceOverWalk.normalized(label) + " Button"
    }
    return slug == "bad-no-bypass" ? bar + page : page + bar
  }

  /// A walk: whether the moves back reached Back, and every stop forward
  /// from where they ended.
  struct Walk: Equatable {
    var reachedBack: Bool
    var stops: [String]
  }

  /// The whole Orders screen.
  static func whole(_ slug: String) -> Walk { Walk(reachedBack: true, stops: spoken(slug, 1)) }

  /// The first walk on the Orders screen when it passes over the new title.
  /// Going back sticks at the page's last text, and going forward from
  /// there starts after the title. In bad-no-bypass Back is reached, and
  /// the first title met going forward is still the Home screen's; the next
  /// move starts again at the first destination.
  static func missed(_ slug: String) -> Walk {
    let all = spoken(slug, 1)
    if slug == "bad-no-bypass" { return Walk(reachedBack: true, stops: all.prefix(3) + ["Home"] + all) }
    return Walk(reachedBack: false, stops: Array(all.dropFirst()))
  }

  /// Which of the two right forms the first walk has, or nil.
  static func firstForm(_ slug: String, _ walk: Walk) -> String? {
    if walk == whole(slug) { return "the whole page" }
    guard walk == missed(slug) else { return nil }
    return slug == "bad-no-bypass" ? "the old title, then the whole page" : "the new title passed over"
  }

  /// One move forward and one back from Orders' place once Orders is open.
  static func around(_ slug: String) -> [String] {
    let all = spoken(slug, 1)
    let bar = Array(slug == "bad-no-bypass" ? all.prefix(3) : all.suffix(3))
    return [bar[2], bar[1]]
  }

  /// nil when nothing new was said after the double tap on Orders, or why
  /// not: every read is still `from`. So it is in every example, also in
  /// bad-order-changes, where the cursor's place now holds Home: the user
  /// is not told.
  static func judgeOpened(before: S06Landing.Poll, polls: [S06Landing.Poll], from: String) -> String? {
    guard before == .speech(from), !from.isEmpty else { return "the capture was not live before: \(before)" }
    guard polls.count >= S06Landing.minimumReads else { return "only \(polls.count) reads" }
    for (i, p) in polls.enumerated() where p != .speech(from) { return "read \(i + 1) was \(p)" }
    return nil
  }

  func testWhatIsSaidRoundOrders() {
    XCTAssertEqual(
      Self.slugs.map(Self.around),
      [
        ["Account Tab 3 of 3 Button", "selected Orders Tab 2 of 3 Button"],
        ["Account Tab 3 of 3 Button", "Home Tab 2 of 3 Button"],
        ["Account Button", "Orders Button"],
        ["Account Tab 3 of 3 Button", "selected Orders Tab 2 of 3 Button"],
      ])
  }

  /// The first walk as the first recorded run heard it
  /// (docs/evidence/probes/i15/voiceover-ios_first_run.md).
  func testTheFirstWalkThatPassesOverTheTitle() {
    let text = "Three orders in the last 30 days."
    XCTAssertEqual(
      Self.slugs.map(Self.missed),
      [
        Walk(reachedBack: false, stops: [
          text, "Reorder tea Button", "Activations: 0", "Home Tab 1 of 3 Button",
          "selected Orders Tab 2 of 3 Button", "Account Tab 3 of 3 Button",
        ]),
        Walk(reachedBack: false, stops: [
          text, "Reorder tea Button", "Activations: 0", "selected Orders Tab 1 of 3 Button",
          "Home Tab 2 of 3 Button", "Account Tab 3 of 3 Button",
        ]),
        Walk(reachedBack: false, stops: [
          text, "Reorder tea Button", "Activations: 0", "Home Button", "Orders Button", "Account Button",
        ]),
        Walk(reachedBack: true, stops: [
          "Home Tab 1 of 3 Button", "selected Orders Tab 2 of 3 Button", "Account Tab 3 of 3 Button", "Home",
          "Home Tab 1 of 3 Button", "selected Orders Tab 2 of 3 Button", "Account Tab 3 of 3 Button", "Orders",
          text, "Reorder tea Button", "Activations: 0",
        ]),
      ])
  }

  func testWhatTheOtherFirstFormIsCalled() {
    XCTAssertEqual(
      Self.slugs.map { Self.firstForm($0, Self.missed($0)) },
      [
        "the new title passed over", "the new title passed over", "the new title passed over",
        "the old title, then the whole page",
      ])
  }

  /// The first walk has two right forms and no third; the second has one.
  func testTheWalksOnOrdersAreJudgedWhole() {
    for slug in Self.slugs {
      let whole = Self.whole(slug), missed = Self.missed(slug)
      XCTAssertEqual(Self.firstForm(slug, whole), "the whole page")
      XCTAssertNotEqual(missed, whole, "\(slug): the title missing on the second walk")
      let title = whole.stops.firstIndex(of: slug == "bad-no-bypass" ? "Orders" : "Orders Heading")!
      var wrong: [Walk] = [Walk(reachedBack: !whole.reachedBack, stops: whole.stops)]
      wrong.append(Walk(reachedBack: !missed.reachedBack, stops: missed.stops))
      // A wrong title, the old one with the whole new page, the other
      // role, none, and two empty stops.
      let role = slug == "bad-no-bypass" ? "Orders Heading" : "Orders"
      for other in [["Account Heading"], ["Home Heading"], ["Home"], [role], [], ["", ""]] {
        var stops = whole.stops
        stops.replaceSubrange(title...title, with: other)
        wrong.append(Walk(reachedBack: true, stops: stops))
      }
      // Either form with a stop left out, or one too many.
      for form in [whole, missed] {
        for i in form.stops.indices {
          var stops = form.stops
          stops.remove(at: i)
          wrong.append(Walk(reachedBack: true, stops: stops))
          if Walk(reachedBack: false, stops: stops) != missed {
            wrong.append(Walk(reachedBack: false, stops: stops))
          }
        }
        wrong.append(Walk(reachedBack: form.reachedBack, stops: form.stops + ["Orders Heading"]))
      }
      for w in wrong {
        XCTAssertNil(Self.firstForm(slug, w), "\(slug): \(w)")
        XCTAssertNotEqual(w, whole, "\(slug): \(w)")
      }
    }
  }

  func testJudgeOpened() {
    let from = "Orders Button", f = S06Landing.Poll.speech(from)
    let still = Array(repeating: f, count: 30)
    XCTAssertNil(Self.judgeOpened(before: f, polls: still, from: from))
    for bad in [S06Landing.Poll.speech("selected Orders Button"), .speech(""), .failed("x 3")] {
      XCTAssertNotNil(Self.judgeOpened(before: f, polls: still + [bad], from: from), "\(bad)")
      XCTAssertNotNil(Self.judgeOpened(before: bad, polls: still, from: from), "\(bad) before")
    }
    XCTAssertNotNil(Self.judgeOpened(before: f, polls: [f], from: from), "too few reads")
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func forward() -> String {
      VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent)
    }
    func back() -> String {
      VoiceOverWalk.normalized((try? voiceOver.moveBackward().utterance) ?? VoiceOverWalk.silent)
    }
    func poll() -> S06Landing.Poll {
      do {
        return .speech(VoiceOverWalk.normalized(try voiceOver.currentSpeech().utterance))
      } catch let error as NSError {
        return .failed("\(error.domain) \(error.code)")
      }
    }
    /// Moves back until `target` is said, 12 moves at most. The app's name
    /// can come before it, where the cursor was at the top already. This
    /// only places the cursor; what is judged is said after it.
    func rewind(to target: String) -> Bool {
      for _ in 0..<12 {
        let s = back()
        if s == target || s == "Flutter A11Y Techniques \(target)" { return true }
      }
      return false
    }
    /// Whether the moves back reached Back, and every stop forward from
    /// there, to the one that is said again.
    func walk() -> Walk {
      let reachedBack = rewind(to: "Back Button")
      var stops: [String] = []
      for _ in 0..<12 {
        let s = forward()
        if s == stops.last { break }
        stops.append(s)
      }
      return Walk(reachedBack: reachedBack, stops: stops)
    }

    for slug in Self.slugs {
      openApp(slug)
      let place = app.buttons[Self.labels(slug, 0)[1]].frame
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      let home = walk()
      print("I15VO \(slug)-screen | \(home.stops.joined(separator: " / "))")
      XCTAssertTrue(home.reachedBack, "\(slug): the cursor did not reach Back on Home")
      XCTAssertEqual(home.stops, Self.spoken(slug, 0), "\(slug): Home")

      let orders = VoiceOverWalk.normalized(Self.labels(slug, 0)[1]) + " Button"
      XCTAssertTrue(rewind(to: orders), "\(slug): the cursor did not reach Orders")
      let before = poll()
      app.coordinate(withNormalizedOffset: .zero)
        .withOffset(CGVector(dx: place.midX, dy: place.midY)).doubleTap()
      var polls: [S06Landing.Poll] = []
      let start = Date()
      while Date().timeIntervalSince(start) < 6 {
        polls.append(poll())
        usleep(150_000)
      }
      print("I15VO \(slug)-opened | \(S06Landing.heard([before] + polls).joined(separator: " / "))")
      let wrong = Self.judgeOpened(before: before, polls: polls, from: orders)
      XCTAssertNil(wrong, "\(slug) opened: \(wrong ?? "")")
      XCTAssertTrue(shows(1), "\(slug): Orders opened")

      let around = [forward(), back()]
      print("I15VO \(slug)-after | \(around.joined(separator: " / "))")
      XCTAssertEqual(around, Self.around(slug), "\(slug): one move on from Orders' place, and back")

      let first = walk()
      let form = Self.firstForm(slug, first)
      print("I15VO \(slug)-pass1 | [\(form ?? "neither known form")] \(first.stops.joined(separator: " / "))")
      XCTAssertNotNil(form, "\(slug): the first walk on Orders: \(first)")

      let page = walk()
      print("I15VO \(slug)-orders | \(page.stops.joined(separator: " / "))")
      XCTAssertEqual(page, Self.whole(slug), "\(slug): the second walk on Orders")
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
