// L3 (tree and keyboard) and L4 (VoiceOver) for F16 Date and time pickers
// on iOS.
// Spec: docs/specs/F16-date-time-pickers.md.
//
// The pickers are Flutter's own, so their parts have no test identifiers:
// a part is found by its label. The picker is shown when its OK button is
// on the screen.
//
// The keyboard is driven with XCUIElement.typeKey; Tab, Space, the arrow
// keys, Home, End, Page Up and Page Down reach Flutter, Enter is typed as
// "\n", and Escape is sent as Command+period, which arrives in Flutter as
// Escape on iOS 27 (I08, docs/evidence/probes/i08/README.md). On CI's iOS
// 26.5 the first key with a modifier sent after a launch can lose it (C08's
// showByShiftTab), so every launch that will send one is opened with
// the key log and warmed up (openWarmedUp), then sends Shift+Enter,
// while nothing has keyboard focus, and checks it did nothing.
//
// XCUITest does not see where Flutter's keyboard focus is, so a stop is
// named by what Space does there: on a day it chooses the day, and the
// picker's header, "Select departure date" and the chosen date, says
// which; on Book it books the date; on the button that opens a picker it
// opens it. Every check that a key did nothing is followed in the same
// launch by a key that does act there.
//
// The simulator's clock is the time format's source: the local iPhone 17
// shows 24-hour time ("09:30", no AM or PM), so the time checks read the
// format the app shows.
import XCTest

final class F16DateTimePickersUITests: XCTestCase, TechniqueUITest {
  static let technique = "F16"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
    // A run that stopped inside another technique's VoiceOver test can
    // leave VoiceOver on in the simulator (seen 2026-12-18: every tap then
    // only moved VoiceOver's cursor). Every test here but the VoiceOver one
    // needs it off; that one turns it on and off itself. The service is in
    // the iOS 27 SDK only, so an older Xcode must not compile this at all.
    #if compiler(>=6.4)
    if #available(iOS 27.0, *), !name.contains("testVoiceOverSpeech") {
      try? XCUIDevice.shared.voiceOverService.disable()
    }
    #endif
  }

  private static let dateTitle = "Select departure date"
  private static let timeTitle = "Select departure time"
  private static let jan15 = "15, Friday, January 15, 2027"
  private static let jan12 = "12, Tuesday, January 12, 2027, Today"
  private static let jan20 = "20, Wednesday, January 20, 2027"

  private static let adjustable = " adjustable Swipe up or down with one finger to adjust the value."
  private static let enter = "\n"
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("f16-\(slug)-\(part)") }

  private func firstId(_ slug: String) -> String {
    switch slug {
    case "bad-read-only-field": return "field"
    case "bad-cupertino-wheel": return "chosen"
    default: return "open"
    }
  }

  /// Opens `slug`; with `keyLog`, with the app's key log shown and the key
  /// modifiers warmed up (openWarmedUp), which is asserted to have
  /// opened nothing and left the example on screen. Every test that sends a
  /// key with a modifier opens its example so.
  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    if keyLog {
      openWarmedUp(slug, waitingFor: control(slug, firstId(slug)), settle: 500_000, file: file, line: line)
      XCTAssertTrue(control(slug, firstId(slug)).exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
      XCTAssertFalse(pickerShown, "\(slug): the warm-up opened nothing", file: file, line: line)
    } else {
      open(slug, waitingFor: control(slug, firstId(slug)), settle: 500_000, file: file, line: line)
    }
  }

  private func press(_ key: String, _ flags: XCUIElement.KeyModifierFlags = [], times: Int = 1) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: flags)
      usleep(700_000)
    }
  }

  /// Escape, as Command+period (see the top of the file).
  private func escape() {
    app.typeKey(".", modifierFlags: .command)
    usleep(900_000)
  }

  /// Command+period arrived as Escape every time on iOS 27 only (I08).
  private func requireEscapeKey() throws {
    if ProcessInfo.processInfo.operatingSystemVersion.majorVersion < 27 {
      throw XCTSkip("Command+period does not arrive as Escape every time before iOS 27")
    }
  }

  /// Sends Shift alone and Shift+Enter right after a launch, before any
  /// Tab, so the first key with a modifier a test counts is not the first
  /// of the launch (see the top of the file); asserts they opened nothing.
  private func warmUpModifiers(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    app.typeKey(XCUIKeyboardKey.shift.rawValue, modifierFlags: [])
    usleep(700_000)
    app.typeKey(Self.enter, modifierFlags: .shift)
    usleep(700_000)
    XCTAssertFalse(pickerShown, "\(slug): Shift and Shift+Enter before any Tab opened nothing", file: file, line: line)
    XCTAssertTrue(control(slug, firstId(slug)).exists, "\(slug): the example is still on screen", file: file, line: line)
  }

  private var pickerShown: Bool {
    app.buttons["OK"].exists && app.buttons["Cancel"].exists
  }

  private func expectPicker(
    _ shown: Bool, _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let deadline = Date().addingTimeInterval(5)
    while pickerShown != shown && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(pickerShown, shown, "\(context): the picker \(shown ? "is not shown" : "is still shown")",
                   file: file, line: line)
  }

  /// The date picker's header: its title and the date chosen, "Fri, Jan 15".
  private func header() -> String {
    let found = app.descendants(matching: .any)
      .matching(NSPredicate(format: "label BEGINSWITH %@", "\(Self.dateTitle)\n")).firstMatch
    return found.exists ? found.label : "(no header)"
  }

  private func expectHeader(_ date: String, _ context: String, file: StaticString = #filePath, line: UInt = #line) {
    let want = "\(Self.dateTitle)\n\(date)"
    let deadline = Date().addingTimeInterval(3)
    while header() != want && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(header(), want, context, file: file, line: line)
  }

  /// Opens `slug`, warms up the modifiers, tabs to its button (Back
  /// first) and presses Enter: the picker shows.
  private func showByKeyboard(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, keyLog: true, file: file, line: line)
    warmUpModifiers(slug, file: file, line: line)
    press(Self.tab, times: 2)
    press(Self.enter)
    expectPicker(true, "\(slug): Enter on its button", file: file, line: line)
  }

  func testEachButtonIsNamedByWhatItSetsAndItsValue() {
    for slug in ["good-date", "good-time", "bad-dial-only"] {
      open(slug)
      let button = control(slug, "open")
      XCTAssertEqual(button.elementType, .button, slug)
      if slug == "good-date" {
        XCTAssertEqual(button.label, "Departure date: Friday, January 15, 2027", slug)
      } else {
        XCTAssertTrue(["Departure time: 9:30 AM", "Departure time: 09:30"].contains(button.label), "\(slug): \(button.label)")
      }
    }
  }

  // The picker has an element named by its title (Semantics namesRoute
  // with a label round it), and the screen behind is not there.
  func testEachPickerIsNamedByItsTitle() {
    for (slug, title) in [("good-date", Self.dateTitle), ("good-time", Self.timeTitle), ("bad-dial-only", Self.timeTitle)] {
      open(slug)
      control(slug, "open").tap()
      expectPicker(true, slug)
      XCTAssertTrue(element(labelled: title).exists, "\(slug): an element named \(title)")
      XCTAssertFalse(control(slug, "open").exists, "\(slug): the button behind the picker")
      XCTAssertEqual(elements(labelled: "Ferry to Brier Island").count, 0, slug)
    }
  }

  func testTheCalendarsDaysAreButtonsNamedByTheirDate() {
    open("good-date")
    control("good-date", "open").tap()
    expectPicker(true, "good-date")
    let days = app.buttons.matching(NSPredicate(format: "label MATCHES %@", "^[0-9]+, [A-Za-z]+day, January [0-9]+, 2027.*"))
    XCTAssertEqual(days.count, 31)
    let chosen = app.buttons[Self.jan15]
    XCTAssertTrue(chosen.isSelected, "the chosen day is selected")
    XCTAssertEqual(days.allElementsBoundByIndex.filter { $0.isSelected }.map(\.label), [Self.jan15])
    XCTAssertTrue(app.buttons[Self.jan12].exists)
    XCTAssertFalse(app.buttons[Self.jan20].isEnabled, "the 20th is disabled")
    // FL-670: the weekday letters over the columns are not elements.
    for letter in ["S", "M", "T", "W", "F"] {
      XCTAssertEqual(elements(labelled: letter).count, 0, letter)
    }
    for name in ["Previous month", "Next month", "Switch to input", "Select year\nJanuary 2027"] {
      XCTAssertTrue(app.buttons[name].exists, name)
    }
    XCTAssertEqual(header(), "\(Self.dateTitle)\nFri, Jan 15")
  }

  // Tab reaches the chosen day (the fifth stop); the arrows move a day and
  // a week; Space chooses, as the header shows; Tab to OK and Enter close
  // the picker with focus back on the button, which names the new date and
  // which Space opens again.
  func testTheKeyboardChoosesADate() {
    let slug = "good-date"
    showByKeyboard(slug)
    press(Self.tab, times: 5)
    press(XCUIKeyboardKey.rightArrow.rawValue)
    press(Self.space)
    expectHeader("Sat, Jan 16", "Right, then Space")
    press(XCUIKeyboardKey.downArrow.rawValue)
    press(Self.space)
    expectHeader("Sat, Jan 23", "Down, then Space")
    press(XCUIKeyboardKey.leftArrow.rawValue)
    press(Self.space)
    expectHeader("Fri, Jan 22", "Left, then Space")
    // From the day: Cancel, then OK.
    press(Self.tab, times: 2)
    press(Self.enter)
    expectPicker(false, "Enter on OK")
    XCTAssertEqual(control(slug, "open").label, "Departure date: Friday, January 22, 2027")
    press(Self.space)
    expectPicker(true, "Space on the button after the picker closed")
  }

  // FL-671: of the APG date picker's keys only the arrows move. Each key
  // alone on the 15th, then Space: the 15th is still the day chosen. Then
  // Left and Space choose the 14th.
  func testHomeEndAndPageKeysMoveNothingInTheCalendar() {
    let keys: [(String, String, XCUIElement.KeyModifierFlags)] = [
      ("Home", XCUIKeyboardKey.home.rawValue, []),
      ("End", XCUIKeyboardKey.end.rawValue, []),
      ("Page Up", XCUIKeyboardKey.pageUp.rawValue, []),
      ("Page Down", XCUIKeyboardKey.pageDown.rawValue, []),
      ("Shift+Page Up", XCUIKeyboardKey.pageUp.rawValue, .shift),
      ("Shift+Page Down", XCUIKeyboardKey.pageDown.rawValue, .shift),
    ]
    showByKeyboard("good-date")
    press(Self.tab, times: 5)
    for (what, key, flags) in keys {
      press(key, flags)
      sleep(1)
      press(Self.space)
      expectHeader("Fri, Jan 15", "\(what), then Space")
      XCTAssertTrue(app.buttons["Select year\nJanuary 2027"].exists, what)
    }
    press(XCUIKeyboardKey.leftArrow.rawValue)
    press(Self.space)
    expectHeader("Thu, Jan 14", "Left, then Space")
  }

  func testEscapeClosesThePickerWithFocusBackOnTheButton() throws {
    try requireEscapeKey()
    for slug in ["good-date", "good-time"] {
      showByKeyboard(slug)
      press(Self.tab)
      escape()
      expectPicker(false, "\(slug): Escape")
      press(Self.space)
      expectPicker(true, "\(slug): Space on the button after Escape")
    }
  }

  func testTheTimePickersHourAndMinuteAreAdjustable() {
    let slug = "good-time"
    open(slug)
    control(slug, "open").tap()
    expectPicker(true, slug)
    let hour = app.descendants(matching: .any).matching(NSPredicate(format: "value BEGINSWITH %@", "Select hours")).firstMatch
    let minute = app.descendants(matching: .any).matching(NSPredicate(format: "value BEGINSWITH %@", "Select minutes")).firstMatch
    print("F16TREE \(slug) | hour: \"\(hour.label)\" \(String(describing: hour.value)) | minute: \"\(minute.label)\" \(String(describing: minute.value))")
    XCTAssertTrue(["Select hours 9", "Select hours 09"].contains(hour.value as? String ?? ""), "\(String(describing: hour.value))")
    XCTAssertEqual(minute.value as? String, "Select minutes 30")
    XCTAssertEqual(hour.label, "", "the hour has no name")
    XCTAssertTrue(app.buttons["Switch to text input mode"].exists)
  }

  // FL-672: with dialOnly, on the hour (the first Tab) the arrow keys, a
  // digit, Page Up and Page Down change nothing. Then, in the same launch,
  // Space opens the picker again from its button and Tab and Space on
  // Cancel close it: keys reach the picker.
  func testNoKeyChangesTheTimeInTheDialOnlyPicker() {
    let slug = "bad-dial-only"
    showByKeyboard(slug)
    XCTAssertFalse(app.buttons["Switch to text input mode"].exists)
    XCTAssertEqual(app.textFields.count, 0)
    let hour = app.descendants(matching: .any).matching(NSPredicate(format: "value BEGINSWITH %@", "Select hours")).firstMatch
    let minute = app.descendants(matching: .any).matching(NSPredicate(format: "value BEGINSWITH %@", "Select minutes")).firstMatch
    let startHour = hour.value as? String ?? ""
    XCTAssertTrue(["Select hours 9", "Select hours 09"].contains(startHour), startHour)
    let twelveHour = app.buttons["AM"].exists
    press(Self.tab)
    for (what, key) in [("Up", XCUIKeyboardKey.upArrow.rawValue), ("Down", XCUIKeyboardKey.downArrow.rawValue),
                        ("1", "1"), ("Page Up", XCUIKeyboardKey.pageUp.rawValue),
                        ("Page Down", XCUIKeyboardKey.pageDown.rawValue)] {
      press(key)
      sleep(1)
      XCTAssertEqual(hour.value as? String, startHour, what)
      XCTAssertEqual(minute.value as? String, "Select minutes 30", what)
    }
    // An arrow key can move focus between the hour and the minute, so the
    // positive control starts again from a known stop: a tap on Cancel
    // closes the picker, focus goes back to the button, and Space opens it
    // again; then the stops are the hour, the minute, AM and PM in 12-hour
    // time, then Cancel, where Space closes it.
    app.buttons["Cancel"].tap()
    expectPicker(false, "\(slug): a tap on Cancel")
    press(Self.space)
    expectPicker(true, "\(slug): Space on the button")
    press(Self.tab, times: twelveHour ? 5 : 3)
    press(Self.space)
    expectPicker(false, "\(slug): Space on Cancel")
    XCTAssertTrue(["Departure time: 9:30 AM", "Departure time: 09:30"].contains(control(slug, "open").label))
  }

  func testTheReadOnlyFieldIsNamedWithItsValue() {
    let slug = "bad-read-only-field"
    open(slug)
    let field = control(slug, "field")
    print("F16TREE \(slug) | type \(field.elementType.rawValue) label \"\(field.label)\" value \(String(describing: field.value))")
    XCTAssertEqual(field.label, "Departure date")
    XCTAssertEqual(field.value as? String, "Friday, January 15, 2027")
  }

  // The defect: on the field (the second stop, after Back) Enter and Space
  // open nothing. Each key in a launch of its own: two Tabs reach the
  // field, the key is pressed, and nothing opens. Then, in the same launch,
  // the stop is shown to have been the field all along: Shift+Tab reaches
  // Back, and Enter there leaves the screen, a key that acts. Last, a tap
  // on the field opens the picker.
  func testNoKeyOpensThePickerFromTheReadOnlyField() {
    let slug = "bad-read-only-field"
    for (what, key) in [("Enter", Self.enter), ("Space", Self.space)] {
      open(slug, keyLog: true)
      warmUpModifiers(slug)
      press(Self.tab, times: 2)
      press(key)
      sleep(1)
      XCTAssertFalse(pickerShown, "\(what) on the field")
      XCTAssertEqual(control(slug, "shown").label, "Picker shown: no", what)
      XCTAssertTrue(control(slug, "field").exists, "\(what): the screen is still shown")
      press(Self.tab, .shift)
      press(Self.enter)
      let deadline = Date().addingTimeInterval(5)
      while control(slug, "field").exists && Date() < deadline { usleep(200_000) }
      XCTAssertFalse(control(slug, "field").exists,
                     "\(what): Shift+Tab, then Enter, pressed Back: the stop had been the field")
    }
    open(slug)
    control(slug, "field").tap()
    expectPicker(true, "a tap on the field")
    XCTAssertTrue(element(labelled: Self.dateTitle).exists)
  }

  func testTheWheelsAreAdjustableWithNoName() {
    let slug = "bad-cupertino-wheel"
    open(slug)
    let wheels = app.descendants(matching: .any).matching(NSPredicate(format: "value IN %@", ["January", "15", "2027"]))
    let found = wheels.allElementsBoundByIndex.map { "\"\($0.label)\" = \(String(describing: $0.value))" }
    print("F16TREE \(slug) | wheels: \(found.joined(separator: " ; "))")
    XCTAssertEqual(wheels.count, 3)
    for wheel in wheels.allElementsBoundByIndex { XCTAssertEqual(wheel.label, "", "a wheel has no name") }
  }

  // FL-673: Tab goes from Back to Book (the second stop), past the wheels;
  // no key turns them; Space on Book then books the date.
  func testTheKeyboardPassesTheWheels() {
    let slug = "bad-cupertino-wheel"
    open(slug)
    press(Self.tab, times: 2)
    for (what, key) in [("Up", XCUIKeyboardKey.upArrow.rawValue), ("Down", XCUIKeyboardKey.downArrow.rawValue),
                        ("Page Down", XCUIKeyboardKey.pageDown.rawValue)] {
      press(key)
      sleep(1)
      XCTAssertEqual(control(slug, "chosen").label, "Chosen: Friday, January 15, 2027", what)
    }
    press(Self.space)
    let booked = control(slug, "booked")
    let deadline = Date().addingTimeInterval(3)
    while booked.label != "Booked: Friday, January 15, 2027" && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(booked.label, "Booked: Friday, January 15, 2027")
  }

  // L4. With VoiceOver on, tap() moves its cursor and doubleTap()
  // activates. For each picker: the button, what VoiceOver says over the
  // six seconds after the double tap, then moves forward to a given part,
  // and for an adjustable part a swipe up and what VoiceOver says after it.
  // The read-only field is read and double-tapped, and whether the picker
  // opened is recorded. The wheels are walked and one is swiped up.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    // Every example's rows are printed even when an earlier check fails,
    // so that one run records the whole transcript.
    continueAfterFailure = true
    let voiceOver = XCUIDevice.shared.voiceOverService
    func current() -> String { VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent) }
    func listen(_ seconds: Double) -> [String] {
      var heard: [String] = []
      let end = Date().addingTimeInterval(seconds)
      while Date() < end {
        let s = current()
        if heard.last != s { heard.append(s) }
        usleep(150_000)
      }
      return heard
    }
    func forward(until prefix: String, max: Int = 40) -> [String] {
      var walk: [String] = []
      for _ in 0..<max {
        let next = VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent)
        walk.append(next)
        if next.hasPrefix(prefix) { break }
      }
      return walk
    }
    func onto(_ target: XCUIElement, startingWith prefix: String) -> String {
      for _ in 0..<5 {
        target.tap()
        usleep(1_500_000)
        if current().hasPrefix(prefix) { break }
      }
      return current()
    }

    // good-date
    open("good-date")
    try voiceOver.enable()
    sleep(2)
    let dateButton = onto(control("good-date", "open"), startingWith: "Departure date")
    control("good-date", "open").doubleTap()
    let dateOpened = listen(6)
    let dateWalk = forward(until: "21,")
    try voiceOver.disable()
    print("F16VO good-date | button: \(dateButton)")
    print("F16VO good-date | opened: \(dateOpened.joined(separator: " / "))")
    print("F16VO good-date | moves: \(dateWalk.joined(separator: " / "))")
    XCTAssertEqual(dateButton, "Departure date: Friday, January 15, 2027 Button")
    // The picker's name is an utterance of its own, the title alone. The
    // header, "09:30 Select departure time" in the time picker, is not it:
    // the unnamed picker of the probe said only that (probes/f16/ios.txt).
    func namesPicker(_ heard: [String], _ title: String) -> Bool { heard.contains(title) }
    XCTAssertFalse(namesPicker(["09:30 \(Self.timeTitle)"], Self.timeTitle), "the header alone is not the name")
    XCTAssertFalse(namesPicker(["\(Self.dateTitle) Fri, Jan 15"], Self.dateTitle), "the header alone is not the name")
    XCTAssertTrue(namesPicker(dateOpened, Self.dateTitle), "the picker's name: \(dateOpened)")
    XCTAssertTrue(dateWalk.contains("\(Self.dateTitle) Fri, Jan 15"), "\(dateWalk)")
    XCTAssertTrue(dateWalk.contains("Switch to input Button"), "\(dateWalk)")
    // Whole utterances, as the first recording (2026-12-18) measured them:
    // the year and month buttons; the chosen day "selected"; today; the 20th
    // "dimmed". No row or column is said (FL-670).
    for want in ["Select year January 2027 Button", "Previous month Button", "Next month Button",
                 "selected \(Self.jan15) Button", "\(Self.jan12) Button", "\(Self.jan20) dimmed Button"] {
      XCTAssertTrue(dateWalk.contains(want), "\(want): \(dateWalk)")
    }
    XCTAssertFalse(dateWalk.contains { $0.hasPrefix("Departure date") || $0.hasPrefix("Ferry") }, "\(dateWalk)")

    // good-time
    open("good-time")
    try voiceOver.enable()
    sleep(2)
    let timeButton = onto(control("good-time", "open"), startingWith: "Departure time")
    control("good-time", "open").doubleTap()
    let timeOpened = listen(6)
    let timeWalk = forward(until: "Select hours")
    app.swipeUp()
    let timeChanged = listen(3)
    let timeRest = forward(until: "OK", max: 8)
    try voiceOver.disable()
    print("F16VO good-time | button: \(timeButton)")
    print("F16VO good-time | opened: \(timeOpened.joined(separator: " / "))")
    print("F16VO good-time | moves: \(timeWalk.joined(separator: " / "))")
    print("F16VO good-time | swipe up: \(timeChanged.joined(separator: " / "))")
    print("F16VO good-time | moves: \(timeRest.joined(separator: " / "))")
    // The simulator's clock gives 24-hour time ("09:30"); a 12-hour one, "9:30 AM".
    XCTAssertTrue(["Departure time: 09:30 Button", "Departure time: 9:30 AM Button"].contains(timeButton), timeButton)
    XCTAssertTrue(namesPicker(timeOpened, Self.timeTitle), "the picker's name: \(timeOpened)")
    XCTAssertTrue(["Select hours 09\(Self.adjustable)", "Select hours 9\(Self.adjustable)"].contains(timeWalk.last ?? ""), "\(timeWalk)")
    XCTAssertTrue(timeChanged.contains("Select hours 10"), "\(timeChanged)")
    XCTAssertTrue(timeRest.contains("Select minutes 30\(Self.adjustable)"), "\(timeRest)")

    // bad-read-only-field
    open("bad-read-only-field")
    try voiceOver.enable()
    sleep(2)
    let field = onto(control("bad-read-only-field", "field"), startingWith: "Departure date")
    control("bad-read-only-field", "field").doubleTap()
    let fieldAfter = listen(5)
    let opened = pickerShown
    try voiceOver.disable()
    print("F16VO bad-read-only-field | field: \(field)")
    print("F16VO bad-read-only-field | double tap: \(fieldAfter.joined(separator: " / ")) | picker shown: \(opened ? "yes" : "no")")
    // Its label and value, with no trait: nothing says it is a field or a
    // button. VoiceOver's double tap, a tap, opens the picker: the defect is
    // the keyboard's.
    XCTAssertEqual(field, "Departure date Friday, January 15, 2027")
    XCTAssertTrue(opened, "VoiceOver's double tap on the field opens the picker")

    // bad-cupertino-wheel
    open("bad-cupertino-wheel")
    try voiceOver.enable()
    sleep(2)
    let label = onto(element(labelled: "Departure date"), startingWith: "Departure date")
    let wheelWalk = forward(until: "Book", max: 8)
    var back: [String] = []
    for _ in 0..<6 {
      let s = VoiceOverWalk.normalized((try? voiceOver.moveBackward().utterance) ?? VoiceOverWalk.silent)
      back.append(s)
      if s.hasPrefix("January") { break }
    }
    app.swipeUp()
    let wheelChanged = listen(3)
    try voiceOver.disable()
    print("F16VO bad-cupertino-wheel | label: \(label)")
    print("F16VO bad-cupertino-wheel | moves: \(wheelWalk.joined(separator: " / "))")
    print("F16VO bad-cupertino-wheel | back to the month: \(back.joined(separator: " / "))")
    print("F16VO bad-cupertino-wheel | swipe up: \(wheelChanged.joined(separator: " / "))")
    // Each wheel read by its value alone (FL-673).
    for want in ["January", "15", "2027"] {
      XCTAssertTrue(wheelWalk.contains("\(want)\(Self.adjustable)"), "\(want): \(wheelWalk)")
    }
    XCTAssertTrue(wheelChanged.contains("February"), "\(wheelChanged)")
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
