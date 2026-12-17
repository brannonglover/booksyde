// Renders a local HTML page to a PNG with macOS's built-in WebKit (no Chrome needed).
// Usage: swift marketing/app-store/render.swift <file.html#hash> <width> <height> <out.png>
// The PNG is opaque RGB (no alpha channel), ready for App Store Connect.
import AppKit
import WebKit

let args = CommandLine.arguments
guard args.count == 5, let width = Double(args[2]), let height = Double(args[3]) else {
  FileHandle.standardError.write("usage: render.swift <file.html#hash> <width> <height> <out.png>\n".data(using: .utf8)!)
  exit(2)
}
let parts = args[1].split(separator: "#", maxSplits: 1).map(String.init)
let fileURL = URL(fileURLWithPath: parts[0]).standardizedFileURL
var comps = URLComponents(url: fileURL, resolvingAgainstBaseURL: false)!
if parts.count > 1 { comps.fragment = parts[1] }
let outPath = args[4]

final class Renderer: NSObject, WKNavigationDelegate {
  let web: WKWebView
  init(size: CGSize) {
    web = WKWebView(frame: CGRect(origin: .zero, size: size))
    super.init()
    web.navigationDelegate = self
  }
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    // Wait for web fonts and images, then a beat for layout.
    webView.evaluateJavaScript("document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.decode().catch(() => {})))).then(() => true)") { _, _ in
      DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) { self.snap() }
    }
  }
  func snap() {
    let config = WKSnapshotConfiguration()
    config.rect = web.bounds
    config.snapshotWidth = NSNumber(value: Double(web.bounds.width))  // 1 CSS px = 1 image px
    config.afterScreenUpdates = true
    web.takeSnapshot(with: config) { image, error in
      // Draw onto an opaque RGB bitmap: App Store Connect rejects PNGs with an alpha channel.
      let w = Int(self.web.bounds.width), h = Int(self.web.bounds.height)
      var rect = CGRect(x: 0, y: 0, width: w, height: h)
      guard let image, let cg = image.cgImage(forProposedRect: &rect, context: nil, hints: nil),
            let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                                space: CGColorSpace(name: CGColorSpace.sRGB)!,
                                bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else {
        FileHandle.standardError.write("snapshot failed: \(String(describing: error))\n".data(using: .utf8)!)
        exit(1)
      }
      ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
      ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
      ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
      guard let flat = ctx.makeImage(),
            let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: outPath) as CFURL, "public.png" as CFString, 1, nil) else { exit(1) }
      CGImageDestinationAddImage(dest, flat, nil)
      exit(CGImageDestinationFinalize(dest) ? 0 : 1)
    }
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let renderer = Renderer(size: CGSize(width: width, height: height))
renderer.web.loadFileURL(comps.url!, allowingReadAccessTo: fileURL.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline: .now() + 60) {
  FileHandle.standardError.write("timed out\n".data(using: .utf8)!)
  exit(1)
}
app.run()
