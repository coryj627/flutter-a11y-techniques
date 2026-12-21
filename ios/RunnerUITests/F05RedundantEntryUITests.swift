// L3 (tree) and L4 (VoiceOver) for F05 Redundant entry on iOS. Spec:
// docs/specs/F05-redundant-entry.md.
//
// What the user typed is carried forward, or copied by the box or the
// switch, as the value of a later field: the field element's value, which
// VoiceOver reads after its label. Typing is XCUITest's, into the field it
// tapped; it can be lost, so every typed value is read back from the field
// first (the positive control for key delivery). Return in a field moves
// focus on (its action is "next"), which puts the keyboard away when the
// next control is not a field: on iOS a tap outside a Flutter field does
// not end editing (FL-163). Taps go through `app.coordinate(...)` at the
// centre of the control's own frame. VoiceOver is off while typing and
// tapping, and on only for the walk.
import XCTest

final class F05RedundantEntryUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "F05"
  static let countLabel = "Changes"
  let app = XCUIApplication()

  static let street = "12 Test Lane"
  static let postal = "TE1 1ST"
  static let order = "ORD-0042"
  static let same = "Billing address same as shipping address"
  static let stepTitle = "Step 2 of 2: Confirm your return"

  override func setUp() {
    continueAfterFailure = false
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: countElement(slug), file: file, line: line)
  }

  /// A tap at the centre of the element's own frame.
  private func tapCentre(_ id: String, file: StaticString = #filePath, line: UInt = #line) {
    let e = element(id)
    XCTAssertTrue(e.waitForExistence(timeout: 5), "\(id) exists", file: file, line: line)
    let f = e.frame
    app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap()
    usleep(800_000)
  }

  private func value(_ id: String) -> String { (element(id).value as? String) ?? "" }

  private func waitForValue(_ id: String, _ expected: String, file: StaticString = #filePath, line: UInt = #line) {
    let deadline = Date().addingTimeInterval(5)
    while value(id) != expected && Date() < deadline { usleep(100_000) }
    XCTAssertEqual(value(id), expected, "value of \(id)", file: file, line: line)
  }

  /// Taps the field, types `text`, checks it arrived, and presses Return,
  /// which moves focus on.
  private func type(_ id: String, _ text: String, file: StaticString = #filePath, line: UInt = #line) {
    tapCentre(id, file: file, line: line)
    element(id).typeText(text)
    waitForValue(id, text, file: file, line: line)
    element(id).typeText("\n")
    usleep(800_000)
  }

  private static let addresses = ["good-same-as-shipping", "good-cupertino"]

  private func typeShipping(_ slug: String) {
    type("f05-\(slug)-ship-street", Self.street)
    type("f05-\(slug)-ship-postal", Self.postal)
    // Return on the last shipping field moved focus to the box or the
    // switch: no field is edited, so the keyboard is away.
    let deadline = Date().addingTimeInterval(5)
    while app.keyboards.count > 0 && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(app.keyboards.count, 0, "\(slug): the keyboard is away")
  }

  func testAddressFieldsAndTheControl() {
    for slug in Self.addresses {
      open(slug)
      for (part, name) in [("ship-street", "Shipping street address"), ("ship-postal", "Shipping postal code"),
                           ("bill-street", "Billing street address"), ("bill-postal", "Billing postal code")] {
        let id = "f05-\(slug)-\(part)"
        XCTAssertEqual(element(id).elementType, .textField, id)
        XCTAssertEqual(element(id).label, name, id)
        XCTAssertEqual(value(id), "", id)
      }
      // The box is a switch on iOS (FL-035), as Cupertino's is.
      let same = element("f05-\(slug)-same")
      XCTAssertEqual(same.elementType, .switch, slug)
      XCTAssertEqual(same.label, Self.same, slug)
      XCTAssertEqual(same.value as? String, "0", slug)
    }
  }

  func testTickingCopiesTheTypedShippingAddress() {
    for slug in Self.addresses {
      open(slug)
      typeShipping(slug)
      // The control: before the tick the billing fields are empty.
      XCTAssertEqual(value("f05-\(slug)-bill-street"), "", slug)
      XCTAssertEqual(value("f05-\(slug)-bill-postal"), "", slug)
      tapCentre("f05-\(slug)-same")
      waitForValue("f05-\(slug)-same", "1")
      waitForValue("f05-\(slug)-bill-street", Self.street)
      waitForValue("f05-\(slug)-bill-postal", Self.postal)
      XCTAssertEqual(element("f05-\(slug)-bill-street").label, "Billing street address", slug)
      // Unticking leaves the copy.
      tapCentre("f05-\(slug)-same")
      waitForValue("f05-\(slug)-same", "0")
      XCTAssertEqual(value("f05-\(slug)-bill-street"), Self.street, slug)
    }
  }

  private func toStepTwo(_ slug: String) {
    type("f05-\(slug)-order", Self.order)
    tapCentre("f05-\(slug)-next")
    XCTAssertTrue(element("f05-\(slug)-confirm-order").waitForExistence(timeout: 10), "\(slug): step 2 opened")
    usleep(1_000_000)
  }

  /// The control (good-steps) and the defect (bad-asks-again) through the
  /// same steps, in one test.
  func testTheSecondStepCarriesTheNumberAndTheBadOneAsksAgain() {
    for (slug, carried) in [("good-steps", Self.order), ("bad-asks-again", "")] {
      open(slug)
      toStepTwo(slug)
      let id = "f05-\(slug)-confirm-order"
      XCTAssertEqual(element(id).elementType, .textField, id)
      XCTAssertEqual(element(id).label, "Order number", id)
      XCTAssertEqual(value(id), carried, id)
      XCTAssertEqual(value("f05-\(slug)-reason"), "", slug)
      XCTAssertTrue(element(labelled: Self.stepTitle).exists, slug)
      if carried.isEmpty {
        // Nothing on the second step holds the number.
        let holding = app.descendants(matching: .any).matching(
          NSPredicate(format: "label CONTAINS %@ OR value CONTAINS %@", Self.order, Self.order))
        XCTAssertEqual(holding.count, 0, slug)
      }
    }
  }

  // L4. What VoiceOver says on each example after its setup, done with
  // VoiceOver off. Each line is VoiceOver's whole utterance, with or
  // without its usage hint: Xcode 27.2's XCUIVoiceOverService returned
  // both forms.
  private static func either(_ speech: String, _ hint: String) -> [String] { [speech, "\(speech) \(hint)"] }
  private static func field(_ name: String, _ value: String = "") -> [String] {
    either(value.isEmpty ? "\(name) Text field" : "\(name) \(value) Text field", "Double tap to edit.")
  }
  private static func toggle(_ name: String, _ on: Bool) -> [String] {
    either("\(name) Switch button \(on ? "on" : "off")", "Double tap to toggle setting.")
  }

  /// Address examples, after the shipping address was typed and the box or
  /// switch ticked: from the heading to the count.
  private static let ticked: [[String]] = [
    field("Shipping street address", street), field("Shipping postal code", postal),
    toggle(same, true),
    field("Billing street address", street), field("Billing postal code", postal),
  ]

  /// The second step, from its title to its count.
  private static func stepTwo(_ carried: String) -> [[String]] {
    [["\(stepTitle) Heading"], field("Order number", carried), field("Reason for return"),
     either("Send request Button", "Double tap to activate."), ["Requests sent: 0"]]
  }

  private func check(_ slug: String, _ spoken: [String], _ content: [String]?, _ expected: [[String]]) {
    print("F05VO \(slug) | \((content ?? spoken).joined(separator: " / "))")
    guard let content else { return XCTFail("\(slug): the walk did not run its whole length: \(spoken)") }
    XCTAssertEqual(content.count, expected.count, "\(slug): \(content)")
    for (heard, allowed) in zip(content, expected) {
      XCTAssertTrue(allowed.contains(heard), "\(slug): \"\(heard)\" is none of \(allowed)")
    }
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    let voiceOver = XCUIDevice.shared.voiceOverService
    continueAfterFailure = true
    for slug in Self.addresses {
      open(slug)
      typeShipping(slug)
      tapCentre("f05-\(slug)-same")
      waitForValue("f05-\(slug)-same", "1")
      waitForValue("f05-\(slug)-bill-street", Self.street)
      let spoken = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Changes:")
      check(slug, spoken, Self.exampleContent(spoken), Self.ticked)
    }
    for (slug, carried) in [("good-steps", Self.order), ("bad-asks-again", "")] {
      open(slug)
      toStepTwo(slug)
      waitForValue("f05-\(slug)-confirm-order", carried)
      let spoken = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Requests sent:")
      // From the second step's title on: the walk starts on its Back button.
      let start = spoken.lastIndex(where: { $0.hasPrefix(Self.stepTitle) })
      let content = start.flatMap { spoken.last?.hasPrefix("Requests sent:") == true ? Array(spoken[$0...]) : nil }
      check(slug, spoken, content, Self.stepTwo(carried))
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
