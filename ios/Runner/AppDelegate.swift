import Flutter
import ObjectiveC
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    AXProbe.start()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
  }
}

/// PROBE, NOT FOR MERGE. Logs, from inside the app, what its Flutter view
/// gives the accessibility system, to tmp/axprobe.log in its container.
enum AXProbe {
  static var file: FileHandle?

  static func log(_ s: String) {
    let line = String(format: "%.3f native ", Date().timeIntervalSince1970) + s + "\n"
    file?.seekToEndOfFile()
    file?.write(line.data(using: .utf8)!)
  }

  static func start() {
    let path = NSTemporaryDirectory() + "axprobe.log"
    if !FileManager.default.fileExists(atPath: path) { FileManager.default.createFile(atPath: path, contents: nil) }
    file = FileHandle(forWritingAtPath: path)
    log("LAUNCH")
    watchSetter()
    for name in [
      UIApplication.didBecomeActiveNotification, UIApplication.willResignActiveNotification,
      UIApplication.didEnterBackgroundNotification, UIScene.didActivateNotification,
      UIScene.willDeactivateNotification, UIScene.didDisconnectNotification,
      UIResponder.keyboardWillShowNotification, UIResponder.keyboardDidShowNotification,
      UIResponder.keyboardWillHideNotification, UIResponder.keyboardDidHideNotification,
      UIAccessibility.voiceOverStatusDidChangeNotification, UIApplication.didReceiveMemoryWarningNotification,
      UIWindow.didBecomeKeyNotification, UIWindow.didResignKeyNotification,
      UIWindow.didBecomeVisibleNotification, UIWindow.didBecomeHiddenNotification,
    ] {
      NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { n in
        let of = n.object.map { String(describing: type(of: $0)) } ?? "-"
        log("NOTE \(name.rawValue) \(of)")
      }
    }
    // Nothing here reads an accessibility element until the test, having
    // lost the tree, asks for it.
    listen("probe.dump") {
      log("DUMP " + state())
      dumpViews()
      FileManager.default.createFile(atPath: NSTemporaryDirectory() + "axprobe-ask", contents: nil)
    }
    listen("probe.layoutChanged") { UIAccessibility.post(notification: .layoutChanged, argument: nil) }
    listen("probe.screenChanged") { UIAccessibility.post(notification: .screenChanged, argument: nil) }
    listen("probe.poison") {
      FileManager.default.createFile(atPath: NSTemporaryDirectory() + "axprobe-poison", contents: nil)
    }
    listen("probe.reset") {
      guard let v = flutterView() else { return }
      let list = v.accessibilityElements
      v.accessibilityElements = nil
      v.accessibilityElements = list
    }
  }

  static var actions: [String: () -> Void] = [:]
  static func listen(_ name: String, _ action: @escaping () -> Void) {
    actions[name] = action
    CFNotificationCenterAddObserver(
      CFNotificationCenterGetDarwinNotifyCenter(), nil,
      { _, _, name, _, _ in
        let key = name!.rawValue as String
        DispatchQueue.main.async { AXProbe.log("ASKED \(key)"); AXProbe.actions[key]?() }
      }, name as CFString, nil, .deliverImmediately)
  }

  static func flutterView() -> UIView? {
    for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
      for w in scene.windows {
        if let v = w.rootViewController?.viewIfLoaded, String(describing: type(of: v)) == "FlutterView" { return v }
      }
    }
    return nil
  }

  /// The views above the Flutter view, and its elements down to two levels.
  static func dumpViews() {
    var v: UIView? = flutterView()
    while let u = v {
      log("VIEW \(type(of: u)) \(u.frame) hidden=\(u.isHidden) axHidden=\(u.accessibilityElementsHidden) modal=\(u.accessibilityViewIsModal) elements=\(u.accessibilityElements?.count ?? -1)")
      v = u.superview
    }
    guard let top = flutterView()?.accessibilityElements?.first as? NSObject else { return log("no element") }
    if top.responds(to: NSSelectorFromString("semanticsObject")) {
      log("CONTAINER semanticsObject=\(String(describing: top.value(forKey: "semanticsObject")))")
    }
    func show(_ e: NSObject, _ depth: Int) {
      log(String(repeating: "  ", count: depth) + describe(e) + " label=\(e.accessibilityLabel ?? "-")")
      guard depth < 9, String(describing: type(of: e)) == "SemanticsObjectContainer" else { return }
      for i in 0..<e.accessibilityElementCount() {
        if let kid = e.accessibilityElement(at: i) as? NSObject { show(kid, depth + 1) }
      }
    }
    show(top, 0)
  }

  /// Logs each time the Flutter view's accessibilityElements are set.
  static func watchSetter() {
    guard let cls: AnyClass = NSClassFromString("FlutterView") else { return log("no FlutterView class") }
    let sel = NSSelectorFromString("setAccessibilityElements:")
    guard let method = class_getInstanceMethod(cls, sel) else { return log("no setter") }
    typealias Setter = @convention(c) (AnyObject, Selector, AnyObject?) -> Void
    let original = unsafeBitCast(method_getImplementation(method), to: Setter.self)
    let block: @convention(block) (AnyObject, AnyObject?) -> Void = { me, value in
      let what = (value as? [Any]).map { "\($0.count) \($0.map { String(describing: type(of: $0)) })" } ?? "nil"
      let stack = Thread.callStackSymbols.dropFirst(2).prefix(12).map { $0.split(separator: " ", maxSplits: 3).dropFirst().joined(separator: " ") }
      log("SET accessibilityElements = \(what) from \(stack.joined(separator: " | "))")
      original(me, sel, value)
    }
    class_addMethod(cls, sel, imp_implementationWithBlock(block), method_getTypeEncoding(method))
  }

  static func describe(_ e: NSObject) -> String {
    var s = String(describing: type(of: e))
    if e.responds(to: NSSelectorFromString("uid")) { s += "#\(e.value(forKey: "uid") ?? "?")" }
    if e.responds(to: NSSelectorFromString("isAccessibilityBridgeAlive")) {
      s += " alive=\(e.value(forKey: "isAccessibilityBridgeAlive") ?? "?")"
    }
    let f = e.accessibilityFrame
    return s + String(format: " %.0fx%.0f", f.width, f.height)
  }

  static func count(_ e: NSObject, _ n: inout Int, _ labels: inout Int) {
    n += 1
    if n > 2000 { return }
    if !(e.accessibilityLabel ?? "").isEmpty { labels += 1 }
    guard String(describing: type(of: e)) == "SemanticsObjectContainer" else { return }
    for i in 0..<e.accessibilityElementCount() {
      if let kid = e.accessibilityElement(at: i) as? NSObject { count(kid, &n, &labels) }
    }
  }

  static func state() -> String {
    var out: [String] = []
    for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
      out.append("scene \(scene.activationState.rawValue)")
      for w in scene.windows {
        guard let v = w.rootViewController?.viewIfLoaded, String(describing: type(of: v)) == "FlutterView" else {
          out.append("window \(type(of: w)) hidden=\(w.isHidden)")
          continue
        }
        var s = "flutter window key=\(w.isKeyWindow) hidden=\(w.isHidden) axHidden=\(w.accessibilityElementsHidden)/\(v.accessibilityElementsHidden)"
        s += " presented=\(w.rootViewController?.presentedViewController.map { String(describing: type(of: $0)) } ?? "no")"
        if let list = v.accessibilityElements {
          s += " elements=\(list.count)"
          if let first = list.first as? NSObject {
            var n = 0, labels = 0
            count(first, &n, &labels)
            s += " [\(describe(first)) kids=\(first.accessibilityElementCount())"
            if let root = first.accessibilityElement(at: 0) as? NSObject { s += " root=\(describe(root))" }
            s += " total=\(n) labels=\(labels)]"
          }
        } else {
          s += " elements=NIL"
        }
        s += " subviews=" + v.subviews.map {
          "\(type(of: $0))(\(Int($0.frame.width))x\(Int($0.frame.height)) axHidden=\($0.accessibilityElementsHidden) first=\($0.isFirstResponder) subs=\($0.subviews.map { "\(type(of: $0)) axHidden=\($0.accessibilityElementsHidden) first=\($0.isFirstResponder)" }))"
        }.joined(separator: ",")
        out.append(s)
      }
    }
    return out.joined(separator: "; ")
  }
}
