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
  static var last = ""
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
    Timer.scheduledTimer(withTimeInterval: 0.2, repeats: true) { _ in
      let now = state()
      if now != last { last = now; log("STATE " + now) }
    }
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
