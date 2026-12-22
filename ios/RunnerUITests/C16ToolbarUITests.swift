// L3 (tree and keyboard) and L4 (VoiceOver) for C16 Toolbar on iOS.
// Spec: docs/specs/C16-toolbar.md.
//
// The keyboard is driven with XCUIElement.typeKey: Tab, Space and the arrow
// keys reach Flutter with no modifier (I02, I04). XCUITest does not see
// where Flutter's keyboard focus is, so every stop is named by what Space
// does there: each button of the example adds its name to the line
// "Pressed: ..." on the screen. Space is never pressed where focus could be
// on the screen's Back, which would leave the example.
import XCTest

final class C16ToolbarUITests: XCTestCase, TechniqueUITest {
  static let technique = "C16"
  let app = XCUIApplication()

  override func setUp() {
    continueAfterFailure = false
  }

  private static let all = ["good-material", "good-widgets", "bad-unnamed", "bad-no-keyboard"]
  /// The examples whose buttons take keyboard focus.
  private static let keyboard = ["good-material", "good-widgets", "bad-unnamed"]
  /// The examples whose toolbar is named, by a text before its buttons.
  private static let named = ["good-material", "good-widgets", "bad-unnamed"]
  private static let buttons = [("copy", "Copy"), ("share", "Share"), ("print", "Print")]
  private static let toolbar = "Note actions"

  private static let space = XCUIKeyboardKey.space.rawValue
  private static let tab = XCUIKeyboardKey.tab.rawValue
  private static let right = XCUIKeyboardKey.rightArrow.rawValue
  private static let left = XCUIKeyboardKey.leftArrow.rawValue

  private func control(_ slug: String, _ part: String) -> XCUIElement { element("c16-\(slug)-\(part)") }

  /// Opens `slug`; with `keyLog`, with the app's key log shown and the key
  /// modifiers warmed up (openWarmedUp), which is asserted to have pressed
  /// nothing and left the example on screen. A test that sends a key with a
  /// modifier opens its example so.
  private func open(_ slug: String, keyLog: Bool = false, file: StaticString = #filePath, line: UInt = #line) {
    if keyLog {
      openWarmedUp(slug, waitingFor: control(slug, "pressed"), file: file, line: line)
      XCTAssertTrue(control(slug, "pressed").exists, "\(slug): the warm-up left the example on screen", file: file, line: line)
      XCTAssertEqual(pressedLine(slug), "Pressed: none", "\(slug): the warm-up pressed nothing", file: file, line: line)
    } else {
      open(slug, waitingFor: control(slug, "pressed"), file: file, line: line)
    }
  }

  private func press(_ key: String, times: Int = 1, modifiers: XCUIElement.KeyModifierFlags = []) {
    for _ in 0..<times {
      app.typeKey(key, modifierFlags: modifiers)
      usleep(700_000)
    }
  }

  /// The line of buttons pressed, as on the screen: "Pressed: none".
  private func pressedLine(_ slug: String) -> String { control(slug, "pressed").label }

  func testEveryButtonIsANamedButtonThatATapPresses() {
    for slug in Self.all {
      open(slug)
      XCTAssertEqual(pressedLine(slug), "Pressed: none", slug)
      for (part, name) in Self.buttons {
        let button = control(slug, part)
        XCTAssertEqual(button.elementType, .button, "\(slug) \(part)")
        // The defect of bad-unnamed: Print has no label. Written to fail
        // when it gets one.
        XCTAssertEqual(button.label, slug == "bad-unnamed" && part == "print" ? "" : name, "\(slug) \(part)")
        button.tap()
        usleep(300_000)
      }
      XCTAssertEqual(pressedLine(slug), "Pressed: Copy, Share, Print", slug)
      // The toolbar's name, a text of its own.
      XCTAssertEqual(elements(labelled: Self.toolbar).count, Self.named.contains(slug) ? 1 : 0, slug)
    }
  }

  // Tab from the start: Back, then Copy, Share, Print and Save, each
  // pressed with Space where it stops.
  func testTabReachesEachButtonInTurn() {
    for slug in Self.keyboard {
      open(slug)
      press(Self.tab, times: 2)
      press(Self.space)
      for _ in 0..<3 {
        press(Self.tab)
        press(Self.space)
      }
      print("C16KEYS \(slug) | Tab: \(pressedLine(slug))")
      XCTAssertEqual(pressedLine(slug), "Pressed: Copy, Share, Print, Save", slug)
    }
  }

  // The app's default shortcuts on iOS map the arrow keys to
  // DirectionalFocusIntent: Right moves on from Copy, stays on Print, and
  // Left moves back.
  func testTheArrowKeysMoveBetweenTheButtons() {
    for slug in Self.keyboard {
      open(slug)
      press(Self.tab, times: 2)
      for key in [Self.right, Self.right, Self.right, Self.left, Self.left] {
        press(key)
        press(Self.space)
      }
      print("C16KEYS \(slug) | arrows: \(pressedLine(slug))")
      XCTAssertEqual(pressedLine(slug), "Pressed: Share, Print, Print, Share, Copy", slug)
    }
  }

  // good-widgets: its FocusScope's node stops the arrow keys at both ends
  // (directionalTraversalEdgeBehavior: stop) and lets Tab and Shift+Tab
  // leave (traversalEdgeBehavior: parentScope). Each stop is named by what
  // Space presses there. Written to fail when an arrow key leaves the
  // toolbar or wraps, or when Tab is kept in it.
  func testTheArrowKeysStopAtTheEndsOfTheGroupAndTabLeavesIt() {
    let slug = "good-widgets"
    open(slug, keyLog: true)
    press(Self.tab, times: 2)
    press(Self.left, times: 2)
    press(Self.space)
    press(Self.right, times: 3)
    press(Self.space)
    press(Self.tab)
    press(Self.space)
    for _ in 0..<3 {
      press(Self.tab, modifiers: .shift)
      press(Self.space)
    }
    print("C16KEYS \(slug) | ends: \(pressedLine(slug))")
    XCTAssertEqual(pressedLine(slug), "Pressed: Copy, Print, Save, Print, Share, Copy", slug)
  }

  // The defect: Tab goes from Back to Save, past the toolbar, and round
  // again. Written to fail when a button of the toolbar takes focus.
  func testTabGoesPastBadNoKeyboard() {
    let slug = "bad-no-keyboard"
    open(slug)
    press(Self.tab, times: 2)
    press(Self.space)
    press(Self.tab, times: 2)
    press(Self.space)
    print("C16KEYS \(slug) | Tab: \(pressedLine(slug))")
    XCTAssertEqual(pressedLine(slug), "Pressed: Save, Save", slug)
    // The positive control: a tap presses its buttons.
    control(slug, "copy").tap()
    usleep(300_000)
    XCTAssertEqual(pressedLine(slug), "Pressed: Save, Save, Copy", slug)
  }

  // L4. With VoiceOver on, tap() moves its cursor to Copy, which it reads;
  // then three moves forward, to Share, to Print and past the toolbar; then
  // the cursor is put on Copy again and moved back once, to what comes
  // before the buttons.
  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    for slug in Self.all {
      open(slug)
      try voiceOver.enable()
      defer { try? voiceOver.disable() }
      sleep(2)
      let copy = control(slug, "copy")
      copy.tap()
      sleep(2)
      let onCopy = VoiceOverWalk.normalized((try? voiceOver.currentSpeech().utterance) ?? VoiceOverWalk.silent)
      var forward: [String] = []
      for _ in 0..<3 {
        forward.append(VoiceOverWalk.normalized((try? voiceOver.moveForward().utterance) ?? VoiceOverWalk.silent))
      }
      copy.tap()
      sleep(2)
      let back = VoiceOverWalk.normalized((try? voiceOver.moveBackward().utterance) ?? VoiceOverWalk.silent)
      try voiceOver.disable()
      print("C16VO \(slug) | on Copy: \(onCopy) / forward: \(forward.joined(separator: " / ")) / back: \(back)")
      XCTAssertEqual(onCopy, "Copy Button", slug)
      XCTAssertEqual(forward.count, 3, slug)
      XCTAssertEqual(forward[0], "Share Button", slug)
      XCTAssertEqual(forward[1], slug == "bad-unnamed" ? "Button" : "Print Button", slug)
      // Past the toolbar: the note's text.
      XCTAssertEqual(forward[2], "Eggs, bread, apples.", slug)
      XCTAssertEqual(back, Self.named.contains(slug) ? Self.toolbar : "Shopping list", slug)
      // No toolbar role on iOS, which has none (FL-790): nothing says it.
      for spoken in [onCopy, back] + forward {
        XCTAssertFalse(spoken.lowercased().contains("toolbar"), "\(slug): \(spoken)")
      }
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
