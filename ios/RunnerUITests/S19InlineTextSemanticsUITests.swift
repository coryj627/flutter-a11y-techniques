// L3 (tree) and L4 (VoiceOver) for S19 Inline text semantics on iOS.
// Spec: docs/specs/S19-inline-text-semantics.md.
//
// NOT COMPILED AND NOT RUN. This file was written while Xcode could not be
// used. What is taken from tests that did run: opening an example and reading
// its labels (S16LanguagePagePartsUITests.swift), and the walk to the end of
// the screen (S16Walk.walk, in that file). What is expected is what Android
// and the web gave, and the form of a heading is the one S16 recorded.
//
// XCUITest gives a label as plain text: an attribute on a part of it, which is
// where iOS would have a style's meaning, is not in a snapshot
// (docs/evidence/probes/s16/ios.txt). So the tree test holds the words, and
// whether VoiceOver says more than the words is the walk's.
import XCTest

final class S19InlineTextSemanticsUITests: XCTestCase, TechniqueUITest {
  static let technique = "S19"
  let app = XCUIApplication()

  /// An example: what its screen shows above the "Example" heading, and each
  /// of its texts as it is to be read.
  struct Expected {
    let slug: String
    let title: String
    /// The defect of a bad example, without the word "Defect:".
    let defect: String?
    let texts: [String]

    /// The lines between the title and the "Example" heading.
    var lines: [String] {
      let kind = defect == nil ? "Good" : "Bad"
      return ["\(kind) example for Inline text semantics. Widgets layer."] + (defect.map { ["Defect: \($0)"] } ?? [])
    }

    /// Everything VoiceOver is to say, from the title to the end.
    var speech: [String] { ["\(title) Heading"] + lines + ["Example Heading"] + texts }
  }

  private static let ingredients = "Ingredients: wheat flour, sugar, milk, salt."

  static let examples: [Expected] = [
    Expected(slug: "good-words", title: "Prices with words", defect: nil, texts: ["Was $20, now $15"]),
    Expected(slug: "good-label", title: "Prices with a label", defect: nil, texts: ["Was $20, now $15"]),
    Expected(
      slug: "good-span-label", title: "Power with a label", defect: nil,
      texts: ["The sample held 10 to the power of 6 cells."]),
    Expected(
      slug: "good-allergens", title: "Allergens named", defect: nil,
      texts: [ingredients, "Allergens: wheat and milk."]),
    // The defects (FL-021): the letters, and nothing of the style. Each is
    // written to fail if Flutter adds anything for it.
    Expected(
      slug: "bad-line-through", title: "Old price by a line only",
      defect: "Nothing but the line says which price is the old one.", texts: ["$20 $15"]),
    Expected(
      slug: "bad-bold", title: "Allergens by bold only",
      defect: "Nothing but the bold says which are the allergens.",
      texts: [ingredients, "Allergens are in bold."]),
    Expected(
      slug: "bad-raised", title: "Power by its place only",
      defect: "Nothing but its place says that the 6 is a power.", texts: ["The sample held 10 6 cells."]),
  ]

  override func setUp() {
    continueAfterFailure = true
  }

  private func open(_ example: Expected, file: StaticString = #filePath, line: UInt = #line) {
    open(example.slug, waitingFor: element(labelled: example.title), file: file, line: line)
  }

  /// The type, label and value of each element with a label after the
  /// "Example" heading, in the tree's order. Runs of white space are made one
  /// space: bad-raised has line breaks round its 6.
  private func content() -> [String] {
    guard let root = try? app.snapshot() else { return ["(no snapshot)"] }
    var found: [XCUIElementSnapshot] = []
    func walk(_ s: XCUIElementSnapshot) {
      if s.elementType != .window && s.elementType != .application && !s.label.isEmpty { found.append(s) }
      for c in s.children { walk(c) }
    }
    walk(root)
    guard let heading = found.lastIndex(where: { $0.label == "Example" }) else { return ["(no Example heading)"] }
    return found[(heading + 1)...].map { s in
      let type = s.elementType == .staticText ? "text" : "type \(s.elementType.rawValue)"
      let value = (s.value as? String).map { $0.isEmpty ? "" : " value \($0)" } ?? ""
      return "\(type) \(VoiceOverWalk.normalized(s.label))\(value)"
    }
  }

  func testEachTextIsItsWords() {
    for example in Self.examples {
      open(example)
      XCTAssertEqual(content(), example.texts.map { "text \($0)" }, example.slug)
    }
  }

  /// XCUIVoiceOverService cuts an utterance of 64 characters or more.
  func testExpectedUtterancesAreShortEnough() {
    for example in Self.examples {
      for utterance in example.speech {
        XCTAssertLessThan(utterance.count, 64, "\(example.slug): \"\(utterance)\"")
      }
    }
  }

  func testVoiceOverSpeech() throws {
    #if compiler(>=6.4)
    guard #available(iOS 27.0, *) else { throw XCTSkip("XCUIVoiceOverService needs iOS 27") }
    let voiceOver = XCUIDevice.shared.voiceOverService
    for example in Self.examples {
      open(example)
      let walk = try S16Walk.walk(voiceOver)
      let said = walk.stops.map(VoiceOverWalk.normalized)
      let heading = said.lastIndex(of: "Example Heading")
      let shown = heading.map { Array(said[($0 + 1)...]) } ?? said
      print("S19VO \(example.slug) | \(shown.joined(separator: " / "))")
      // The whole walk: this example's own title and lines first, so that
      // another screen's speech cannot pass, and nothing after the last text.
      if let problem = walk.problem { XCTFail("\(example.slug): \(problem)") }
      XCTAssertTrue(walk.reachedEnd, "\(example.slug): the walk did not reach the end of the screen")
      XCTAssertEqual(said, example.speech, example.slug)
    }
    #else
    throw XCTSkip("XCUIVoiceOverService needs Xcode 27 or later")
    #endif
  }
}
