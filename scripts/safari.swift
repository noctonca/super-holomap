// A page in the engine of this Mac's Safari, in a window behind all others that never takes the keyboard and that nobody hears.
// Reads one order in JSON on each line, and answers each with a line. For safari.mjs.
import AppKit
import WebKit

/// Takes keys without being in front.
final class Window: NSWindow {
    override var isKeyWindow: Bool { true }
    override var canBecomeKey: Bool { true }
}

final class Host: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    let (url, folder, width, height) = (CommandLine.arguments[1], CommandLine.arguments[2], Double(CommandLine.arguments[3])!, Double(CommandLine.arguments[4])!)
    var window: Window!, web: WKWebView!

    func applicationDidFinishLaunching(_: Notification) {
        let set = WKWebViewConfiguration()
        // As Safari has it: nothing is heard before the user did something.
        set.mediaTypesRequiringUserActionForPlayback = .audio
        set.preferences.isElementFullscreenEnabled = true
        set.websiteDataStore = .nonPersistent()
        set.userContentController.add(self, name: "said")
        set.userContentController.addUserScript(WKUserScript(source: """
            for (const n of ['error', 'warn', 'log']) { const f = console[n]; console[n] = (...a) => { webkit.messageHandlers.said.postMessage(a.map(x => x?.stack ? x + ' ' + x.stack : String(x)).join(' ')); f.apply(console, a) } }
            addEventListener('error', e => webkit.messageHandlers.said.postMessage(String(e.message)))
            addEventListener('unhandledrejection', e => webkit.messageHandlers.said.postMessage('rejected: ' + e.reason))
            """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let box = NSRect(x: 0, y: 0, width: width, height: height)
        web = WKWebView(frame: box, configuration: set)
        web.uiDelegate = self
        web.navigationDelegate = self
        // Both are WebKit's own and may go in any version. Without the first it draws nothing behind other windows.
        for (key, value) in [("windowOcclusionDetectionEnabled", 0), ("pageMuted", 1)] {
            let name = "_set\(key.prefix(1).uppercased())\(key.dropFirst()):"
            guard web.responds(to: NSSelectorFromString(name)) else { fatalError("WebKit has no \(name)") }
            web.setValue(value, forKey: key)
        }
        window = Window(contentRect: box, styleMask: [.borderless], backing: .buffered, defer: false)
        window.contentView = web
        window.orderBack(nil)
        window.makeFirstResponder(web)
        web.load(URLRequest(url: URL(string: url)!))
    }

    func answer(_ id: Int, _ value: Any?, _ wrong: String? = nil) {
        var out: [String: Any] = ["id": id]
        if let value { out["value"] = value }
        if let wrong { out["wrong"] = wrong }
        say(out)
    }

    func say(_ out: [String: Any]) {
        FileHandle.standardOutput.write(try! JSONSerialization.data(withJSONObject: out, options: .fragmentsAllowed) + Data("\n".utf8))
    }

    func webView(_: WKWebView, didFinish _: WKNavigation!) {
        say(["ready": true])
        Thread.detachNewThread {
            while let line = readLine() {
                let order = try! JSONSerialization.jsonObject(with: Data(line.utf8)) as! [String: Any]
                DispatchQueue.main.async { self.take(order) }
            }
            exit(0)
        }
    }

    func take(_ o: [String: Any]) {
        let id = o["id"] as! Int
        switch o["order"] as! String {
        case "run":
            web.callAsyncJavaScript("return await (\(o["code"] as! String))", in: nil, in: .page) { r in
                switch r {
                case .success(let value): self.answer(id, value is NSNull ? nil : value)
                case .failure(let x): self.answer(id, nil, ((x as NSError).userInfo["WKJavaScriptExceptionMessage"] as? String) ?? "\(x)")
                }
            }
        case "key":
            let (text, code) = (o["text"] as! String, UInt16(o["code"] as! Int))
            let special: NSEvent.ModifierFlags = o["special"] as! Bool ? [.function, .numericPad] : []
            for type in [NSEvent.EventType.keyDown, .keyUp] {
                window.sendEvent(NSEvent.keyEvent(with: type, location: .zero, modifierFlags: special, timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, characters: text, charactersIgnoringModifiers: text, isARepeat: false, keyCode: code)!)
            }
            answer(id, true)
        case "mouse":
            let kind = o["kind"] as! String
            let type: NSEvent.EventType = ["down": .leftMouseDown, "up": .leftMouseUp, "drag": .leftMouseDragged][kind]!
            let at = NSPoint(x: o["x"] as! Double, y: height - (o["y"] as! Double))
            let e = NSEvent.mouseEvent(with: type, location: at, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: type == .leftMouseUp ? 0 : 1)!
            // Not by the window, which keeps the first click on one that isn't in front to itself.
            switch kind {
            case "down": web.mouseDown(with: e)
            case "up": web.mouseUp(with: e)
            default: web.mouseDragged(with: e)
            }
            answer(id, true)
        case "picture":
            web.takeSnapshot(with: nil) { image, x in
                guard let data = image?.tiffRepresentation, let png = NSBitmapImageRep(data: data)?.representation(using: .png, properties: [:]) else { return self.answer(id, nil, "\(String(describing: x))") }
                self.answer(id, png.base64EncodedString())
            }
        default: answer(id, nil, "no such order")
        }
    }

    // The page asks for a folder, and this is the user's answer.
    func webView(_: WKWebView, runOpenPanelWith asked: WKOpenPanelParameters, initiatedByFrame _: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        say(["asked": asked.allowsDirectories ? "a folder" : "files"])
        completionHandler([URL(fileURLWithPath: folder, isDirectory: true)])
    }

    func userContentController(_: WKUserContentController, didReceive m: WKScriptMessage) { say(["said": "\(m.body)"]) }
    func webViewWebContentProcessDidTerminate(_: WKWebView) { say(["said": "the page's process crashed"]); exit(1) }
    func webView(_: WKWebView, didFailProvisionalNavigation _: WKNavigation!, withError x: Error) { say(["said": "\(x)"]); exit(1) }
}

let host = Host()
NSApplication.shared.setActivationPolicy(.accessory)
NSApplication.shared.delegate = host
NSApplication.shared.run()
