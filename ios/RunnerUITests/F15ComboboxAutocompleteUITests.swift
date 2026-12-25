// L3 (tree, keyboard) and L4 (VoiceOver) for F15 Combobox and autocomplete
// on iOS. Spec: docs/specs/F15-combobox-autocomplete.md.
//
// The keyboard is driven as in F13: letters are typed into the field with
// typeText, which XCUITest can lose, so every typing is checked against the
// field's value before anything is judged; the arrow keys, Enter ("\n")
// and later letters are sent with typeKey, which needs no focused element;
// Escape is Command+period, judged only in a launch where the app's
// test-only key log (`?keylog=1`) counted it (I08). XCUITest does not see
// where Flutter's keyboard focus is, so focus is named by what a letter
// typed next does: it lands in the field or nowhere.
//
// iOS has no Back key, and VoiceOver's escape gesture cannot be made from
// XCUITest (I08), so what Back does is left to the widget tests.
import XCTest

final class F15ComboboxAutocompleteUITests: XCTestCase, TechniqueUITest {
  static let technique = "F15"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let all = ["good-autocomplete", "good-dropdown-menu", "bad-no-label"]
  private static let autocompletes = ["good-autocomplete", "bad-no-label"]
  private static let dropdown = "good-dropdown-menu"
  private static let places = ["Lisbon", "London", "Lyon", "Madrid", "Paris", "Prague", "Rome", "Vienna"]
  private static let forL = ["Lisbon", "London", "Lyon"]

  private static let enter = "\n"
  private static let down = XCUIKeyboardKey.downArrow.rawValue

  private func status(_ slug: String) -> XCUIElement { element("f15-\(slug)-status") }

  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    if keyLog {
      openWarmedUp(slug, waitingFor: status(slug), shift: false, file: file, line: line)
      XCTAssertTrue(status(slug).exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
    } else {
      open(slug, waitingFor: status(slug), file: file, line: line)
    }
  }

  /// The example's one text field.
  private var field: XCUIElement { app.textFields.firstMatch }

  /// The app's accessibility tree is gone: the app is on screen as before,
  /// and nothing of it can be read.
  private struct TreeLost: Error {}

  /// Throws TreeLost when nothing at all in the app's window can be read
  /// for three seconds: no element has a label or an identifier. A window
  /// that has lost only a part of the example, Back included, is a failure
  /// of the example and is reported as one.
  private func checkTree() throws {
    if app.buttons["Back"].waitForExistence(timeout: 3) { return }
    func bare(_ e: XCUIElementSnapshot) -> Bool {
      e.label.isEmpty && e.identifier.isEmpty && e.children.allSatisfy(bare)
    }
    // The app's window comes first; the keyboard has windows of its own.
    if bare(try app.windows.firstMatch.snapshot()) { throw TreeLost() }
    XCTFail("Back is not in the tree, and other parts of the app are")
  }

  /// Whether this test has set a launch aside for a lost tree.
  private var treeLostBefore = false

  /// The label or value `read` takes from `element`. A read that fails is
  /// TreeLost if the whole tree is gone, and else an error of its own.
  private func read(_ element: XCUIElement, _ read: (XCUIElementSnapshot) -> String) throws -> String {
    if let snapshot = try? element.snapshot() { return read(snapshot) }
    try checkTree()
    return read(try element.snapshot())
  }

  /// The field's text.
  private var value: String {
    get throws { try read(field) { $0.value as? String ?? "" } }
  }

  /// Runs `steps` on `slug` in a new launch, and in up to two more while
  /// `steps` returns false. One launch in the whole test may be set aside
  /// because the app's tree was lost; a second one fails the test.
  ///
  /// On CI's iOS 26.5 a key now and then empties the app's whole tree, as
  /// the on-screen keyboard comes back after it: 1 of 308 keys in a probe,
  /// where the tree did not come back in 45 seconds, nor after a key, a tap
  /// or Home, and the next launch had it again. Why is not known
  /// (docs/evidence/probes/ios-lost-input/README.md). At that rate two in
  /// one test, of at most 30 keys, are not to be expected, so an example
  /// that itself loses its tree every time, or often, still fails. The
  /// launch set aside prints an F15TREE line, so that it can be counted.
  private func judge(
    _ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line, _ steps: () throws -> Bool
  ) throws {
    for launch in 1...3 {
      open(slug, keyLog: keyLog, file: file, line: line)
      do {
        if try steps() { return }
      } catch is TreeLost {
        print("F15TREE \(slug) launch \(launch): the app's accessibility tree is gone")
        if treeLostBefore {
          XCTFail("\(slug): the app's accessibility tree was lost a second time in this test", file: file, line: line)
        }
        treeLostBefore = true
      }
    }
    XCTFail("\(slug): not judged in three launches (see the F15TREE and F15KEYS lines)", file: file, line: line)
  }

  /// A suggestion: the element labelled `place` that is not the field.
  private func suggestion(_ place: String) -> XCUIElement {
    app.descendants(matching: .any)
      .matching(NSPredicate(format: "label == %@ AND elementType != %d", place, XCUIElement.ElementType.textField.rawValue))
      .firstMatch
  }

  /// The suggestions shown, in the order of the places.
  /// None is believed only while the rest of the app can be read.
  private func shown() throws -> [String] {
    let places = Self.places.filter { suggestion($0).exists }
    if places.isEmpty { try checkTree() }
    return places
  }

  private func goingTo(_ slug: String) throws -> String { try read(status(slug)) { $0.label } }

  private func press(_ key: String, times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: [])
      usleep(700_000)
    }
  }

  private func waitFor(
    _ what: @autoclosure () throws -> String, file: StaticString = #filePath, line: UInt = #line, _ done: () throws -> Bool
  ) throws {
    let deadline = Date().addingTimeInterval(5)
    while try !done() && Date() < deadline { usleep(200_000) }
    if try !done() { XCTFail(try what(), file: file, line: line) }
  }

  /// Waits up to five seconds for the status line to say `place`.
  private func expectGoingTo(_ slug: String, _ place: String, _ context: String, file: StaticString = #filePath, line: UInt = #line) throws {
    let expected = "Going to: \(place)"
    try waitFor("\(context): \(goingTo(slug)), not \(expected)", file: file, line: line) { try goingTo(slug) == expected }
  }

  /// Taps the field, so that the soft keyboard comes up, and scrolls the
  /// screen up by a drag on the status line (with VoiceOver off): the field
  /// brings itself into view at the keyboard's edge, with the room for its
  /// list below it, out of view and so out of the tree. Drags to the end,
  /// where the room is in view above the keyboard. Moves no focus.
  private func focusWithRoomForTheList(_ slug: String) {
    field.tap()
    sleep(1)
    let line = status(slug)
    if line.exists {
      line.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        .press(forDuration: 0.1, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.05)))
      sleep(1)
    }
  }

  /// Taps the field and types "l" into it; a typing XCUITest lost is tried
  /// once more. Fails unless the field then holds "l" and the list shows.
  private func typeL(_ slug: String, file: StaticString = #filePath, line: UInt = #line) throws {
    XCTAssertEqual(app.textFields.count, 1, "\(slug): one text field", file: file, line: line)
    focusWithRoomForTheList(slug)
    field.typeText("l")
    if try value != "l" {
      sleep(1)
      if try value.isEmpty { field.typeText("l") }
    }
    try waitFor("\(slug): typed \"\(value)\", not \"l\"", file: file, line: line) { try value == "l" }
    try waitFor("\(slug): suggestions for l: \(shown())", file: file, line: line) { try shown() == Self.forL }
  }

  // What the field and its suggestions are (4.1.2). The field is a text
  // field named by its label (none in bad-no-label); Autocomplete's
  // suggestions are buttons, the DropdownMenu's entries plain text; none
  // is selected or has a value (FL-662). A tap on London chooses it.
  func testEachFieldIsATextFieldAndItsSuggestionsHaveNoState() throws {
    for slug in Self.all {
      try judge(slug) {
        XCTAssertEqual(field.label, slug == "bad-no-label" ? "" : "Destination", "\(slug): the field's label")
        let empty = try value
        XCTAssertEqual(empty, "", "\(slug): its value")
        if slug == "bad-no-label" {
          XCTAssertTrue(app.staticTexts["Destination"].exists, "\(slug): the label is text of its own")
        }
        try typeL(slug)
        for place in Self.forL {
          let s = suggestion(place)
          XCTAssertEqual(s.elementType, slug == Self.dropdown ? .staticText : .button, "\(slug) \(place)")
          XCTAssertFalse(s.isSelected, "\(slug) \(place): selected (FL-662)")
          XCTAssertEqual(s.value as? String ?? "", "", "\(slug) \(place): its value")
        }
        suggestion("London").tap()
        try expectGoingTo(slug, "London", "\(slug): a tap on London")
        try waitFor("\(slug): the field after the tap: \(value)") { try value == "London" }
        try waitFor("\(slug): the list closes: \(shown())") { try shown().isEmpty }
        return true
      }
    }
  }

  // Down and Enter. In Autocomplete Down leaves the text "l" (the
  // highlight it moves is seen only, FL-662) and Enter chooses London; a
  // letter typed next lands in the field, which kept focus. In the
  // DropdownMenu Down writes London into the field and Enter chooses it;
  // a letter typed next lands nowhere, as focus went to no control
  // (FL-461). Each is the other's control, in the same test.
  func testDownAndEnterChoose() throws {
    for slug in Self.all {
      try judge(slug) {
        try typeL(slug)
        press(Self.down)
        sleep(1)
        let afterDown = slug == Self.dropdown ? "London" : "l"
        try waitFor("\(slug): the field after Down: \(value), not \(afterDown)") { try value == afterDown }
        let chosen = try goingTo(slug)
        XCTAssertEqual(chosen, "Going to: not chosen", "\(slug): Down chose")
        press(Self.enter)
        try expectGoingTo(slug, "London", "\(slug): Enter after Down")
        try waitFor("\(slug): the list closes after Enter: \(shown())") { try shown().isEmpty }
        try waitFor("\(slug): the field after Enter: \(value)") { try value == "London" }
        press("x")
        sleep(1)
        let afterX = slug == Self.dropdown ? "London" : "Londonx"
        let text = try value
        XCTAssertEqual(text, afterX, "\(slug): a letter typed after Enter")
        return true
      }
    }
  }

  /// How many Escapes the app's key log has seen ("Last key: Escape,
  /// Escapes: 1"), or nil when it cannot be read.
  private var escapesLogged: Int? {
    let log = element("key-log")
    let text = log.exists ? log.label : ""
    guard let range = text.range(of: #"Escapes: (\d+)$"#, options: .regularExpression) else { return nil }
    return Int(text[range].dropFirst("Escapes: ".count))
  }

  // Escape closes the list with nothing chosen, and the field keeps focus
  // and its text: a letter typed next lands in it. Judged only in a launch
  // where the key log counted Escape (I08), up to three launches.
  func testEscapeClosesTheList() throws {
    for slug in Self.all {
      try judge(slug, keyLog: true) {
        try typeL(slug)
        try checkTree()
        guard let before = escapesLogged else {
          XCTFail("\(slug): the key log cannot be read before Escape")
          return true
        }
        app.typeKey(".", modifierFlags: .command)
        let deadline = Date().addingTimeInterval(3)
        while (escapesLogged ?? before) <= before && Date() < deadline { usleep(200_000) }
        try checkTree()
        guard let after = escapesLogged else {
          XCTFail("\(slug): the key log cannot be read after Escape")
          return true
        }
        if after <= before {
          print("F15KEYS \(slug): set aside, Command+period did not arrive as Escape")
          return false
        }
        try waitFor("\(slug): Escape closed the list: \(shown())") { try shown().isEmpty }
        sleep(1)
        let still = try shown()
        XCTAssertEqual(still, [], "\(slug): still closed a second later")
        let text = try value
        XCTAssertEqual(text, "l", "\(slug): the text after Escape")
        let chosen = try goingTo(slug)
        XCTAssertEqual(chosen, "Going to: not chosen", "\(slug): Escape chose")
        press("o")
        try waitFor("\(slug): a letter after Escape: \(value)") { try value == "lo" }
        return true
      }
    }
  }

  // L4. First, with VoiceOver off, the field is tapped and the screen
  // dragged so that the list's room is in view (focusWithRoomForTheList).
  // Then with VoiceOver on: tap() moves its cursor to the field (`field`),
  // doubleTap() activates it (`editing`); "l", "o", "x" are typed and the
  // x deleted (`typed`, `narrowed`, `emptied`, `refilled`): the list
  // opens, narrows to London, empties and comes back. tap() moves the
  // cursor to London (`option`), doubleTap() chooses it (`chosen`). Each
  // row is every distinct utterance heard for five seconds after its step,
  // read every 150 ms, without the first when it is the one the row before
  // ended with; "(nothing new)" when there is no other.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String {
      VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
    }
    var last = ""
    func heard(_ seconds: Double = 5) -> String {
      var out: [String] = []
      var previous = last
      let end = Date().addingTimeInterval(seconds)
      while Date() < end {
        let s = now()
        if s != previous {
          out.append(s)
          previous = s
        }
        usleep(150_000)
      }
      last = previous
      return out.isEmpty ? "(nothing new)" : out.joined(separator: " / ")
    }
    var failures: [String] = []
    let rows = ["field", "editing", "typed", "narrowed", "emptied", "refilled", "option", "chosen"]
    for slug in Self.all {
      open(slug)
      // With VoiceOver off: the keyboard up, the list's room in view.
      focusWithRoomForTheList(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      last = now()
      var got: [String: String] = [:]
      field.tap()
      got["field"] = heard(4)
      field.doubleTap()
      got["editing"] = heard(4)
      for (row, text) in [("typed", "l"), ("narrowed", "o"), ("emptied", "x"), ("refilled", XCUIKeyboardKey.delete.rawValue)] {
        app.typeText(text)
        got[row] = heard()
      }
      let typed = (try? value) ?? "(no field)"
      let london = suggestion("London")
      if london.exists {
        london.tap()
        got["option"] = heard(3)
        london.doubleTap()
        got["chosen"] = heard()
      } else {
        got["option"] = "(no London)"
        got["chosen"] = "(no London)"
      }
      try voiceOver.disable()
      print("F15VO \(slug) | " + rows.map { "\($0): \(got[$0] ?? "")" }.joined(separator: " // "))
      if typed != "lo" { failures.append("\(slug): the field held \"\(typed)\" after the typing, not \"lo\"") }
      if !(status(slug).exists && status(slug).label == "Going to: London") {
        failures.append("\(slug): London not chosen by the double tap: \(status(slug).exists ? status(slug).label : "(no status)")")
      }
      for row in rows where got[row] != Self.expected[slug]?[row] {
        failures.append("\(slug) \(row): \"\(got[row] ?? "")\", not \"\(Self.expected[slug]?[row] ?? "")\"")
      }
    }
    XCTAssertTrue(failures.isEmpty, failures.joined(separator: "\n"))
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }

  /// What each row must be, whole. Autocomplete's field announces "Search
  /// results found" and "No results found" as its list appears and empties
  /// (and nothing while it only narrows); the DropdownMenu announces
  /// nothing (FL-663). After a choice VoiceOver goes to Back (FL-668).
  private static let expected: [String: [String: String]] = [
    "good-autocomplete": [
      "field": "Destination Text field Is editing Character mode insertion point at start",
      "editing": "(nothing new)",
      "typed": "Search results found",
      "narrowed": "o",
      "emptied": "No results found",
      "refilled": "Search results found",
      "option": "London Button",
      "chosen": "ndon / Back Button",
    ],
    "good-dropdown-menu": [
      "field": "Destination Text field Is editing Character mode insertion point at start Collapsed",
      "editing": "(nothing new)",
      "typed": "l",
      "narrowed": "o",
      "emptied": "x",
      "refilled": "(nothing new)",
      "option": "London",
      "chosen": "ndon / Back Button",
    ],
    "bad-no-label": [
      "field": "Text field Is editing Character mode insertion point at start",
      "editing": "(nothing new)",
      "typed": "Search results found",
      "narrowed": "o",
      "emptied": "No results found",
      "refilled": "Search results found",
      "option": "London Button",
      "chosen": "ndon / Back Button",
    ],
  ]

  // PROBE, NOT FOR MERGE: the first probe's keys and reads, unchanged, until
  // the app's tree empties; then the app is asked for its own state, and to
  // try to bring the tree back.
  func testProbeTree() throws {
    let budget = Double(ProcessInfo.processInfo.environment["PROBE_SECONDS"] ?? "") ?? 2700
    let end = Date().addingTimeInterval(budget)
    continueAfterFailure = true
    var launches = 0, keys = 0, lost = 0
    func now() -> String { String(format: "%.3f", Date().timeIntervalSince1970) }
    func ask(_ name: String) {
      CFNotificationCenterPostNotification(
        CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(name as CFString), nil, nil, true)
    }
    func report(_ what: String) { print("F15PROBE \(now()) \(what): fields \(app.textFields.count) texts \(app.staticTexts.count)") }
    while Date() < end && lost < 2 {
      let slug = launches % 2 == 0 ? "bad-no-label" : "good-autocomplete"
      launches += 1
      open(slug)
      focusWithRoomForTheList(slug)
      var typed = false
      for _ in 1...2 where !typed {
        field.typeText("l")
        let start = Date()
        while !typed && Date().timeIntervalSince(start) < 4 { typed = (field.value as? String) == "l" }
      }
      if !typed { report("NOT TYPED \(slug) launch \(launches)"); continue }
      if budget < 200 {
        // The short job: does an update that names an unknown child empty
        // the tree by itself?
        ask("probe.dump"); sleep(2)
        for n in 1...40 {
          ask("probe.poison")
          usleep(1_200_000)
          let left = app.textFields.count
          if left == 0 || n % 10 == 0 { report("POISON launch \(launches) try \(n)") }
          if left == 0 { ask("probe.dump"); sleep(2); break }
        }
        continue
      }
      for n in 1...8 {
        app.typeKey(n % 2 == 1 ? "o" : XCUIKeyboardKey.delete.rawValue, modifierFlags: [])
        keys += 1
        let start = Date()
        var gone = false
        while Date().timeIntervalSince(start) < 2.2 {
          let f = app.textFields.count
          _ = app.keyboards.count
          if f == 0 { gone = true; break }
        }
        if !gone { continue }
        lost += 1
        print("F15PROBE \(now()) LOST \(slug) launch \(launches) key \(n)\n" + app.debugDescription)
        sleep(5)
        report("after 5 s")
        ask("probe.dump"); sleep(3)
        report("after the dump")
        for name in ["probe.layoutChanged", "probe.screenChanged", "probe.reset"] {
          ask(name); sleep(3)
          report("after \(name)")
        }
        ask("probe.dump"); sleep(2)
        print("F15PROBE \(now()) END\n" + app.debugDescription)
        break
      }
      print("F15PROBE \(now()) total launches \(launches) keys \(keys) lost \(lost)")
    }
  }
}
