// L3 (tree, keyboard) and L4 (VoiceOver) for C15 Menubar on iOS. Spec:
// docs/specs/C15-menubar.md.
//
// NOT YET COMPILED OR RUN (2027-01-02). It was written from C14's and I16's
// classes while Xcode could not be used. What it expects comes from the
// widget tests as iOS, batch 0's probe and C14's recordings on iOS, and the
// first run decides it. To look at first: whether `typeKey` with F10
// arrives in Flutter as F10, what XCUITest calls the checkbox and radio
// items, and every expected utterance.
//
// The keyboard is driven as in C14: Tab, Space and the arrow keys reach
// Flutter, and Escape is sent as Command+period, after openWarmedUp has seen
// one arrive. XCUITest does not see where Flutter's keyboard focus is, so a
// stop is named by what a key does there. iOS has no Back key; what Back
// does is left to the widget tests.
import XCTest

final class C15MenubarUITests: XCTestCase, TechniqueUITest {
  static let technique = "C15"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let good = ["good-shortcut", "good-accelerators"]
  private static let all = good + ["bad-no-shortcut", "bad-accelerators-only"]
  /// Each menu, by an item of it.
  private static let menus = [("file", "new"), ("export", "pdf"), ("view", "grid")]

  private static let f10 = XCUIKeyboardKey.F10.rawValue
  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue
  private static let down = XCUIKeyboardKey.downArrow.rawValue
  private static let right = XCUIKeyboardKey.rightArrow.rawValue

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("c15-\(slug)-\(part)") }

  /// Opens the example and, with its button, the page that has the bar.
  private func open(_ slug: String, warm: Bool = false) {
    if warm {
      openWarmedUp(slug, waitingFor: control(slug, "open"), shift: false)
    } else {
      open(slug, waitingFor: control(slug, "open"), settle: 500_000)
    }
    control(slug, "open").tap()
    XCTAssertTrue(control(slug, "status").waitForExistence(timeout: 10), "\(slug): the page opened")
    usleep(700_000)
  }

  private func press(_ keys: String...) {
    for key in keys {
      app.typeKey(key, modifierFlags: [])
      usleep(700_000)
    }
  }

  /// The menus that are open.
  private func openMenus(_ slug: String) -> [String] {
    Self.menus.filter { control(slug, $0.1).exists }.map { $0.0 }
  }

  /// Waits up to five seconds for the open menus to be `menus`.
  private func expectMenus(
    _ slug: String, _ menus: [String], _ context: String, file: StaticString = #filePath, line: UInt = #line
  ) {
    let deadline = Date().addingTimeInterval(5)
    while openMenus(slug) != menus && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(openMenus(slug), menus, "\(slug): \(context)", file: file, line: line)
  }

  private func expectLast(_ slug: String, _ command: String, file: StaticString = #filePath, line: UInt = #line) {
    let expected = "Last command: \(command)"
    let deadline = Date().addingTimeInterval(5)
    while control(slug, "status").label != expected && Date() < deadline { usleep(200_000) }
    XCTAssertEqual(control(slug, "status").label, expected, slug, file: file, line: line)
  }

  // What the bar's buttons and items are (4.1.2). None is a button (FL-023),
  // and no value says whether a menu is open (FL-260).
  func testEveryExampleExposesItsButtonsAndItems() {
    for slug in Self.all {
      open(slug)
      XCTAssertEqual(control(slug, "bar").label, "Plan menus", slug)
      for (part, name) in [("file", "File"), ("view", "View")] {
        XCTAssertEqual(control(slug, part).label, name, slug)
        XCTAssertEqual(control(slug, part).elementType, .staticText, "\(slug) \(part)")
        XCTAssertEqual(control(slug, part).value as? String ?? "", "", "\(slug) \(part): value")
      }
      control(slug, "file").tap()
      expectMenus(slug, ["file"], "a tap on File")
      XCTAssertEqual(control(slug, "file").value as? String ?? "", "", "\(slug) file, open: value")
      for (part, name) in [("new", "New"), ("export", "Export"), ("print", "Print"), ("close", "Close")] {
        XCTAssertEqual(control(slug, part).label, name, slug)
        XCTAssertNotEqual(control(slug, part).elementType, .button, "\(slug) \(part)")
      }
      XCTAssertFalse(control(slug, "close").isEnabled, "\(slug): Close")
      // A menu is not modal: the page behind it is in the tree.
      XCTAssertTrue(control(slug, "next").exists, slug)
      control(slug, "view").tap()
      expectMenus(slug, ["view"], "a tap on View")
      for (part, name) in [("grid", "Grid"), ("small", "Small"), ("large", "Large")] {
        XCTAssertEqual(control(slug, part).label, name, slug)
      }
      control(slug, "grid").tap()
      expectLast(slug, "Grid on")
      expectMenus(slug, [], "a tap on Grid")
    }
  }

  // 2.1.1, the good examples: F10 opens File, the arrow keys go through the
  // menus and the bar, Space chooses, and F10 again closes the bar.
  func testF10OpensTheBarAndTheArrowKeysMove() {
    for slug in Self.good {
      open(slug)
      press(Self.tab, Self.tab, Self.f10)
      expectMenus(slug, ["file"], "F10")
      press(Self.f10)
      expectMenus(slug, [], "F10 again")
      press(Self.f10, Self.down, Self.down)
      expectMenus(slug, ["file", "export"], "Down to Export")
      press(Self.right, Self.down, Self.space)
      expectLast(slug, "Plain text")
      press(Self.f10, Self.right)
      expectMenus(slug, ["view"], "Right from File")
      press(Self.down, Self.space)
      expectLast(slug, "Grid on")
      expectMenus(slug, [], "Space on Grid")
    }
  }

  // Escape closes every menu at once (FL-948).
  func testEscapeClosesTheMenus() {
    for slug in Self.good {
      open(slug, warm: true)
      press(Self.f10, Self.down, Self.down, Self.right)
      expectMenus(slug, ["file", "export"], "Right into Export")
      app.typeKey(".", modifierFlags: .command)
      expectMenus(slug, [], "Escape")
      expectLast(slug, "none")
    }
  }

  // The defect of both bad examples: no key opens the bar. Tab goes past it
  // (FL-945); F10 does nothing; and Option with F does nothing, with
  // accelerators too, which Flutter turns off on iOS. A tap opens File, and
  // then keys act, which shows that they arrive.
  func testNoKeyOpensTheBarOfTheBadExamples() {
    for slug in ["bad-no-shortcut", "bad-accelerators-only"] {
      open(slug, warm: true)
      for key in [Self.tab, Self.tab, Self.space, Self.f10, Self.down, Self.space] {
        press(key)
        XCTAssertEqual(openMenus(slug), [], "\(slug): a key opened a menu")
      }
      app.typeKey("f", modifierFlags: .option)
      sleep(1)
      XCTAssertEqual(openMenus(slug), [], "\(slug): Option+F")
      control(slug, "file").tap()
      expectMenus(slug, ["file"], "a tap on File")
      press(Self.down, Self.space)
      expectLast(slug, "New")
    }
  }

  // L4. With VoiceOver on, tap() moves its cursor and doubleTap() activates:
  // File, closed; File after the double tap; then the items of its menu, which
  // come next after it, by moves forward. Expected from C14's recordings of
  // the same item widgets ("Name", "Date": no role, FL-776), not heard.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    func now() -> String {
      VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
    }
    for slug in Self.all {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      control(slug, "file").tap()
      sleep(2)
      let file = now()
      control(slug, "file").doubleTap()
      sleep(3)
      let opened = now()
      var items: [String] = []
      for _ in 0..<4 {
        items.append(VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent))
      }
      try voiceOver.disable()
      print("C15VO \(slug) | file: \(file) / opened: \(opened) / items: \(items.joined(separator: " / "))")
      XCTAssertEqual(openMenus(slug), ["file"], "\(slug): the double tap opened File")
      XCTAssertEqual(file, "File", "\(slug): no role (FL-023)")
      XCTAssertEqual(opened, "File", "\(slug): nothing says that it is open (FL-260)")
      XCTAssertEqual(items, ["New", "Export", "Print", "Close dimmed"], slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
