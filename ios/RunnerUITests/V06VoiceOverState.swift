// V06's copy of V03's V03VoiceOverState.swift (branch v03-dark-light-themes,
// pull request 225), itself V12's handling of VoiceOver's on/off state in
// its iOS tests (V12VoiceOverState.swift, on main since pull request 221),
// its names given V06's prefix so that the two files can share the test
// target), used by V06ReflowAdaptiveLayoutUITests.swift. A test reads the state before
// it changes anything and puts that state back afterwards, checked; a
// failed change or a failed restore is reported, never swallowed. Kept
// apart from the service behind a protocol, so that made-up doubles can
// drive every path, including a failed walk and a failed cleanup, which
// the real service cannot be made to give on purpose.
import XCTest

/// What V06's tests use of VoiceOver's on/off switch.
protocol V06VoiceOverSwitch: AnyObject {
  var isEnabled: Bool { get }
  func enable() throws
  func disable() throws
}

#if compiler(>=6.4)
@available(iOS 27.0, *)
extension XCUIVoiceOverService: V06VoiceOverSwitch {}
#endif

/// A change of VoiceOver's state that did not take, or a restore that
/// failed.
struct V06VoiceOverStateError: Error, CustomStringConvertible, Equatable {
  let description: String
}

enum V06VoiceOverState {
  /// How long a change is waited for, in seconds.
  static var timeout: Double = 10

  /// Turns VoiceOver on or off and waits until `isEnabled` says so; throws
  /// if the call fails or the state does not follow.
  static func set(_ voiceOver: V06VoiceOverSwitch, on: Bool) throws {
    if voiceOver.isEnabled == on { return }
    do {
      if on { try voiceOver.enable() } else { try voiceOver.disable() }
    } catch {
      throw V06VoiceOverStateError(description: "VoiceOver could not be turned \(on ? "on" : "off"): \(error)")
    }
    let deadline = Date().addingTimeInterval(timeout)
    while voiceOver.isEnabled != on && Date() < deadline { usleep(100_000) }
    if voiceOver.isEnabled != on {
      throw V06VoiceOverStateError(description: "VoiceOver was told to turn \(on ? "on" : "off") and is still \(on ? "off" : "on")")
    }
  }

  /// Puts VoiceOver back to `original` and checks it; the problem, or nil.
  static func restore(_ voiceOver: V06VoiceOverSwitch, to original: Bool) -> String? {
    do {
      try set(voiceOver, on: original)
      return nil
    } catch {
      return "VoiceOver not put back \(original ? "on" : "off"): \(error)"
    }
  }

  /// Runs `body` with VoiceOver on, and puts back the state it found,
  /// checked, whether `body` returned or threw. A failed restore is thrown
  /// (with `body`'s own error, when it threw one too).
  static func withOn<T>(_ voiceOver: V06VoiceOverSwitch, _ body: () throws -> T) throws -> T {
    let original = voiceOver.isEnabled
    let result: Swift.Result<T, Error>
    do {
      try set(voiceOver, on: true)
      result = .success(try body())
    } catch {
      result = .failure(error)
    }
    if let problem = restore(voiceOver, to: original) {
      if case .failure(let error) = result {
        throw V06VoiceOverStateError(description: "\(problem); and before it: \(error)")
      }
      throw V06VoiceOverStateError(description: problem)
    }
    return try result.get()
  }
}

extension XCTestCase {
  /// Reads VoiceOver's state, registers at once a teardown block that puts
  /// it back and fails the test if that does not take, and then sets the
  /// off baseline, checked. Returns the state found.
  @discardableResult
  func v06VoiceOverOffBaseline(_ voiceOver: V06VoiceOverSwitch, file: StaticString = #filePath, line: UInt = #line) throws -> Bool {
    let original = voiceOver.isEnabled
    print("V06 VoiceOver was \(original ? "on" : "off") before the test")
    addTeardownBlock {
      if let problem = V06VoiceOverState.restore(voiceOver, to: original) {
        XCTFail(problem, file: file, line: line)
      } else {
        print("V06 VoiceOver put back \(original ? "on" : "off")")
      }
    }
    try V06VoiceOverState.set(voiceOver, on: false)
    return original
  }
}

/// A made-up VoiceOver for the tests of V06VoiceOverState: never the real
/// service. Each failure is set by the test.
final class V06FakeVoiceOver: V06VoiceOverSwitch {
  var isEnabled: Bool
  /// enable() throws.
  var enableThrows = false
  /// disable() throws.
  var disableThrows = false
  /// disable() returns but VoiceOver stays on.
  var disableIgnored = false
  /// Every call, in order: "enable", "disable".
  var calls: [String] = []

  init(on: Bool) { isEnabled = on }

  struct Failure: Error {}

  func enable() throws {
    calls.append("enable")
    if enableThrows { throw Failure() }
    isEnabled = true
  }

  func disable() throws {
    calls.append("disable")
    if disableThrows { throw Failure() }
    if !disableIgnored { isEnabled = false }
  }
}

/// The tests of V06VoiceOverState, on doubles (V06FakeVoiceOver), with no
/// simulator state touched. They are in the technique's own test class, so
/// that the iOS layer, which runs that class, runs them.
struct V06WalkFailed: Error {}

extension V06ReflowAdaptiveLayoutUITests {
  /// Runs `body` with a short wait for a change: a double changes at once,
  /// or never.
  func v06WithShortWait(_ body: () throws -> Void) rethrows {
    V06VoiceOverState.timeout = 0.3
    defer { V06VoiceOverState.timeout = 10 }
    try body()
  }

  func testV06VoiceOverStateAWalkFromOffTurnsItOnAndPutsItBackOff() throws {
    try v06WithShortWait {
      let vo = V06FakeVoiceOver(on: false)
      let seen = try V06VoiceOverState.withOn(vo) { vo.isEnabled }
      XCTAssertTrue(seen, "on during the walk")
      XCTAssertFalse(vo.isEnabled, "put back off")
      XCTAssertEqual(vo.calls, ["enable", "disable"])
    }
  }

  func testV06VoiceOverStateAWalkFromOnLeavesItOn() throws {
    try v06WithShortWait {
      let vo = V06FakeVoiceOver(on: true)
      let seen = try V06VoiceOverState.withOn(vo) { vo.isEnabled }
      XCTAssertTrue(seen)
      XCTAssertTrue(vo.isEnabled, "found on, left on")
      XCTAssertEqual(vo.calls, [], "nothing to change either way")
    }
  }

  func testV06VoiceOverStateAFailedWalkStillPutsItBackAndRethrows() throws {
    try v06WithShortWait {
      let vo = V06FakeVoiceOver(on: false)
      XCTAssertThrowsError(try V06VoiceOverState.withOn(vo) { () throws -> Int in throw V06WalkFailed() }) { error in
        XCTAssertTrue(error is V06WalkFailed, "the walk's own error: \(error)")
      }
      XCTAssertFalse(vo.isEnabled, "put back off after the failed walk")
    }
  }

  func testV06VoiceOverStateAFailedCleanupFailsAWalkThatPassed() throws {
    try v06WithShortWait {
      let vo = V06FakeVoiceOver(on: false)
      vo.disableThrows = true
      XCTAssertThrowsError(try V06VoiceOverState.withOn(vo) { 1 }) { error in
        XCTAssertTrue("\(error)".contains("not put back off"), "\(error)")
      }
      XCTAssertTrue(vo.isEnabled, "left on, and reported")
    }
  }

  func testV06VoiceOverStateACleanupThatDoesNotTakeIsReported() throws {
    try v06WithShortWait {
      let vo = V06FakeVoiceOver(on: false)
      vo.disableIgnored = true
      XCTAssertThrowsError(try V06VoiceOverState.withOn(vo) { 1 }) { error in
        XCTAssertTrue("\(error)".contains("is still on"), "\(error)")
      }
    }
  }

  func testV06VoiceOverStateAFailedWalkAndAFailedCleanupAreBothReported() throws {
    try v06WithShortWait {
      let vo = V06FakeVoiceOver(on: false)
      vo.disableThrows = true
      XCTAssertThrowsError(try V06VoiceOverState.withOn(vo) { () throws -> Int in throw V06WalkFailed() }) { error in
        let text = "\(error)"
        XCTAssertTrue(text.contains("not put back off") && text.contains("V06WalkFailed"), text)
      }
    }
  }

  func testV06VoiceOverStateOneThatWillNotTurnOnFailsTheWalkAndChangesNothing() throws {
    try v06WithShortWait {
      let vo = V06FakeVoiceOver(on: false)
      vo.enableThrows = true
      var ran = false
      XCTAssertThrowsError(try V06VoiceOverState.withOn(vo) { ran = true }) { error in
        XCTAssertTrue("\(error)".contains("VoiceOver could not be turned on"), "refused for the failed turn on: \(error)")
      }
      XCTAssertFalse(ran, "the walk is not made")
      XCTAssertFalse(vo.isEnabled)
    }
  }

  func testV06VoiceOverStateTheRestoreReportsWhatItCouldNotDo() {
    v06WithShortWait {
      let on = V06FakeVoiceOver(on: true)
      XCTAssertNil(V06VoiceOverState.restore(on, to: true))
      let off = V06FakeVoiceOver(on: true)
      XCTAssertNil(V06VoiceOverState.restore(off, to: false))
      XCTAssertFalse(off.isEnabled)
      let stuck = V06FakeVoiceOver(on: true)
      stuck.disableThrows = true
      XCTAssertEqual(V06VoiceOverState.restore(stuck, to: false)?.hasPrefix("VoiceOver not put back off: VoiceOver could not be turned off"), true)
      let wontStart = V06FakeVoiceOver(on: false)
      wontStart.enableThrows = true
      XCTAssertEqual(V06VoiceOverState.restore(wontStart, to: true)?.hasPrefix("VoiceOver not put back on: VoiceOver could not be turned on"), true)
    }
  }

  func testV06VoiceOverStateTheOffBaselineFromOnAndFromOff() throws {
    try v06WithShortWait {
      for start in [true, false] {
        let vo = V06FakeVoiceOver(on: start)
        try V06VoiceOverState.set(vo, on: false)
        XCTAssertFalse(vo.isEnabled, "baseline off, from \(start ? "on" : "off")")
      }
      let stuck = V06FakeVoiceOver(on: true)
      stuck.disableIgnored = true
      XCTAssertThrowsError(try V06VoiceOverState.set(stuck, on: false), "a baseline that does not take fails") { error in
        XCTAssertEqual("\(error)", "VoiceOver was told to turn off and is still on")
      }
    }
  }
}
