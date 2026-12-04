// Renders an HTML page to a PNG with WebKit (no Chrome needed).
// Usage: swift marketing/facebook/render.swift <file.html#n> <out.png> [width] [height]
import AppKit
import WebKit

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: render.swift <page.html#n> <out.png> [w] [h]"); exit(1) }
let parts = args[1].split(separator: "#", maxSplits: 1).map(String.init)
let fileURL = URL(fileURLWithPath: parts[0]).standardizedFileURL
var comps = URLComponents(url: fileURL, resolvingAgainstBaseURL: false)!
if parts.count > 1 { comps.fragment = parts[1] }
let out = URL(fileURLWithPath: args[2])
let w = args.count > 3 ? Double(args[3])! : 1080
let h = args.count > 4 ? Double(args[4])! : 1080

final class Renderer: NSObject, WKNavigationDelegate {
  let view: WKWebView
  init(w: Double, h: Double) {
    view = WKWebView(frame: NSRect(x: 0, y: 0, width: w, height: h))
    super.init()
    view.navigationDelegate = self
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    // Wait for web fonts and images before taking the picture.
    webView.evaluateJavaScript("document.fonts.ready.then(() => true)") { _, _ in
      DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
        let cfg = WKSnapshotConfiguration()
        cfg.snapshotWidth = NSNumber(value: w) // 1 CSS px = 1 output px
        webView.takeSnapshot(with: cfg) { image, error in
          guard let image, let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                let png = rep.representation(using: .png, properties: [:]) else {
            print("snapshot failed: \(String(describing: error))"); exit(1)
          }
          try! png.write(to: out)
          print("wrote \(out.path) \(rep.pixelsWide)×\(rep.pixelsHigh)")
          exit(0)
        }
      }
    }
  }
}

let app = NSApplication.shared
let r = Renderer(w: w, h: h)
r.view.loadFileURL(comps.url!, allowingReadAccessTo: fileURL.deletingLastPathComponent().deletingLastPathComponent())
app.run()
