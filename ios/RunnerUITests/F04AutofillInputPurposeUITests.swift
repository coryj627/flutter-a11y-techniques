// L3 (tree and keyboard) and L4 (VoiceOver) for F04 Autofill and input
// purpose on iOS. Spec: docs/specs/F04-autofill-input-purpose.md.
//
// On iOS a field's purpose is the text content type of the view that iOS
// edits for it, which Flutter sets from the first autofill hint when editing
// starts (engine source, FlutterTextInputPlugin.mm). No XCUITest query can
// read a content type, and the app is not changed to expose one, so here the
// purpose itself is not verified: a probe with a temporary native hook read
// it (docs/evidence/probes/f04). What XCUITest can see is what iOS shows
// outside the app for a password form while a field is edited (probe, round
// 2): for good-new-account's new password, in a group with its email, the
// "Use Strong Password?" offer in place of the keyboard; for bad-no-group's
// new password, alone, only the "Passwords" button above the keyboard. That
// is bad-no-group's defect as iOS shows it, with good-new-account as its
// positive control in the same test. Nothing in the offer is ever tapped.
// `bad-autofill-off` and `bad-wrong-hint` leave no trace, and cannot be told
// apart from good fields here.
//
// Every field is looked at in a freshly opened example, so that a keyboard
// left up by the field before cannot cover it: on iOS a tap outside a
// Flutter field does not end editing (F03, FL-163). Nothing is typed into a
// password field: no value is ever offered to iOS to save.
import XCTest

final class F04AutofillInputPurposeUITests: XCTestCase, CountedTechniqueUITest {
  static let technique = "F04"
  static let countLabel = "Changes"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = true
  }

  private func open(_ slug: String, file: StaticString = #filePath, line: UInt = #line) {
    open(slug, waitingFor: countElement(slug), file: file, line: line)
  }

  /// A field, and what iOS shows while it is edited: the "Passwords"
  /// button above the keyboard, or the offer of a strong password in place
  /// of the keyboard.
  private struct Field {
    let slug: String
    let id: String
    let label: String
    var secure = false
    var passwords = false
    var strongPassword = false
  }

  private static let fields: [Field] = [
    Field(slug: "good-address", id: "f04-good-address-name", label: "Full name"),
    Field(slug: "good-address", id: "f04-good-address-street", label: "Street address"),
    Field(slug: "good-address", id: "f04-good-address-city", label: "City"),
    Field(slug: "good-address", id: "f04-good-address-region", label: "State or region"),
    Field(slug: "good-address", id: "f04-good-address-postal", label: "Postal code"),
    Field(slug: "good-new-account", id: "f04-good-new-account-email", label: "Email"),
    // In a group with an email, iOS takes the new password for a new
    // account's and offers to make one.
    Field(slug: "good-new-account", id: "f04-good-new-account-password", label: "New password",
          secure: true, strongPassword: true),
    Field(slug: "good-one-time-code", id: "f04-good-one-time-code-code", label: "Verification code"),
    Field(slug: "good-cupertino", id: "f04-good-cupertino-given", label: "Given name"),
    Field(slug: "good-cupertino", id: "f04-good-cupertino-family", label: "Family name"),
    // No trace of the defect: the content type is "" here (probe), which
    // nothing above the keyboard shows.
    Field(slug: "bad-autofill-off", id: "f04-bad-autofill-off-postal", label: "Postal code"),
    // No trace of the defect: the content type is "name" (probe).
    Field(slug: "bad-wrong-hint", id: "f04-bad-wrong-hint-family", label: "Family name"),
    Field(slug: "bad-no-group", id: "f04-bad-no-group-email", label: "Email"),
    // The defect: alone, the new password gets no offer of a strong
    // password, only the saved passwords. Written to fail if the offer
    // comes.
    Field(slug: "bad-no-group", id: "f04-bad-no-group-password", label: "New password",
          secure: true, passwords: true),
  ]

  private static let slugs = ["good-address", "good-new-account", "good-one-time-code", "good-cupertino",
                              "bad-autofill-off", "bad-wrong-hint", "bad-no-group"]

  /// Whether the QuickType bar has the button for saved passwords.
  private func offersPasswords() -> Bool {
    app.buttons.matching(NSPredicate(format: "label == %@", "Passwords")).count > 0
  }

  /// Whether iOS offers to make a strong password ("Use Strong Password?",
  /// its button "Fill Strong Password").
  private func offersStrongPassword() -> Bool {
    app.buttons["GenerateStrongPasswordButton"].exists
  }

  func testEveryFieldIsATextFieldWithItsName() {
    for slug in Self.slugs {
      open(slug)
      for field in Self.fields where field.slug == slug {
        let e = element(field.id)
        // Not being edited, an obscured field is a plain text field (FL-042).
        XCTAssertEqual(e.elementType, .textField, field.id)
        XCTAssertEqual(e.label, field.label, field.id)
      }
    }
  }

  func testEveryFieldWhileEdited() {
    for field in Self.fields {
      open(field.slug)
      element(field.id).tap()
      // Wait for what iOS shows for the field: the keyboard, or the offer
      // of a strong password; for a field that gets the Passwords button,
      // that too. Then a second more for anything that comes later.
      let deadline = Date().addingTimeInterval(8)
      while Date() < deadline {
        let shown = field.strongPassword ? offersStrongPassword() : app.keyboards.count > 0
        if shown && (!field.passwords || offersPasswords()) { break }
        usleep(200_000)
      }
      sleep(1)
      let keyboards = app.keyboards.count
      let passwords = offersPasswords()
      let strong = offersStrongPassword()
      print("F04TREE \(field.id) type=\(element(field.id).elementType.rawValue) keyboards=\(keyboards) passwords=\(passwords) strongPassword=\(strong)")
      XCTAssertEqual(strong, field.strongPassword, "\(field.id): the offer of a strong password")
      XCTAssertEqual(keyboards, field.strongPassword ? 0 : 1, "\(field.id): a keyboard")
      XCTAssertEqual(passwords, field.passwords, "\(field.id): Passwords above the keyboard")
      // While it is being edited an obscured field is a secure text field
      // (FL-042).
      XCTAssertEqual(element(field.id).elementType, field.secure ? .secureTextField : .textField, field.id)
      XCTAssertEqual(element(field.id).label, field.label, "\(field.id) while editing")
    }
  }

  /// The passwords are left out: nothing is typed into one on iOS (see the
  /// top of this file). The widget tests and the web spec type into them.
  func testTypingReachesEveryFieldButThePasswords() {
    for slug in Self.slugs {
      for field in Self.fields where field.slug == slug && !field.secure {
        // A fresh example for each field, so no keyboard covers the next.
        open(slug)
        element(field.id).tap()
        element(field.id).typeText("ab")
        expectCount(slug, 2)
      }
    }
  }

  func testCreateAccountActs() {
    open("good-new-account")
    // Nothing is typed first: nothing is offered to iOS to save.
    element("f04-good-new-account-create").tap()
    XCTAssertTrue(element(labelled: "Accounts created: 1").waitForExistence(timeout: 5),
                  "the press acted")
  }

  // L4. Everything VoiceOver says between the "Example" heading and the
  // change count, which is the last element of every example
  // (VoiceOverWalk.forward). The purpose is not heard: a field is read the
  // same whatever hint it has.
  private static func field(_ name: String) -> String { "\(name) Text field Double tap to edit." }
  private let speech: [(slug: String, content: [String])] = [
    ("good-address", [field("Full name"), field("Street address"), field("City"), field("State or region"),
                      field("Postal code")]),
    // Not being edited, the new password is read as a plain text field
    // (FL-042).
    ("good-new-account", [field("Email"), field("New password"), "Create account Button", "Accounts created: 0"]),
    ("good-one-time-code", [field("Verification code")]),
    ("good-cupertino", [field("Given name"), field("Family name")]),
    ("bad-autofill-off", [field("Postal code")]),
    ("bad-wrong-hint", [field("Family name")]),
    ("bad-no-group", [field("Email"), field("New password")]),
  ]

  func testVoiceOverSpeech() throws {
    // XCUIVoiceOverService is in the iOS 27 SDK (Xcode 27, Swift 6.4). With an
    // older Xcode the symbol does not exist, so an availability check alone
    // would not compile; the body is compiled only where the SDK has it.
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    try skipWhereVoiceOverTestsAreOff()
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in speech {
      open(example.slug)
      let spoken = try VoiceOverWalk.forward(voiceOver, toUtteranceStartingWith: "Changes:")
      let content = Self.exampleContent(spoken)
      print("F04VO \(example.slug) | \((content ?? spoken).joined(separator: " / "))")
      XCTAssertNotNil(content, "\(example.slug): the walk did not run from the heading to the count: \(spoken)")
      XCTAssertEqual(content, example.content, example.slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
