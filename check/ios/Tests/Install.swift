import XCTest
final class Install: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"), board = XCUIApplication(bundleIdentifier: "com.apple.springboard"), web = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let out = ProcessInfo.processInfo.environment["OUT"] ?? "/tmp/shots"
  var count = 0
  func shot(_ name: String, _ app: XCUIApplication? = nil) {
    count += 1; let base = "\(out)/\(String(format: "%02d", count))-\(name)"
    try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: base + ".png"))
    if let app { try? app.debugDescription.write(toFile: base + ".txt", atomically: true, encoding: .utf8) }
  }
  @discardableResult func tap(_ app: XCUIApplication, _ labels: [String], wait: Double = 5) -> String {
    for label in labels {
      let all = app.descendants(matching: .any).matching(NSPredicate(format: "label ==[c] %@ OR identifier == %@", label, label))
      if all.firstMatch.waitForExistence(timeout: wait) {
        let hit = all.allElementsBoundByIndex.first { $0.isHittable } ?? all.firstMatch
        if hit.isHittable { hit.tap() } else { hit.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
        print("STEP tapped \(label)"); return label
      }
    }
    print("STEP none of \(labels)"); return ""
  }
  func add(_ address: String, _ name: String) {
    safari.activate(); sleep(2); safari.open(URL(string: address)!); sleep(10); shot("\(name)-page")
    tap(safari, ["Page Menu", "More"]); sleep(2); tap(safari, ["Share"]); sleep(4)
    let row = safari.descendants(matching: .any).matching(NSPredicate(format: "label ==[c] 'Add to Home Screen'")).firstMatch
    if !row.exists || !row.isHittable { tap(safari, ["View More"]); sleep(2) }
    if !row.isHittable { safari.swipeUp(); sleep(1) }
    tap(safari, ["Add to Home Screen"]); sleep(6); shot("\(name)-sheet"); tap(safari, ["Add"]); sleep(4)
  }
  // Opens an app from the Home Screen and takes a picture every other second until the page has words in it.
  func launch(_ icon: String, _ name: String, _ word: String, limit: Double = 90) {
    XCUIDevice.shared.press(.home); sleep(2); board.swipeLeft(); sleep(2); let start = Date()
    tap(board, [icon]); let tapped = Date()
    for n in 0..<120 {
      let s = Date().timeIntervalSince(tapped); if n < 9 || n % 5 == 0 { shot("\(name)-\(String(format: "%.1f", s))s") }; if n < 5 { continue }
      if web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", word)).firstMatch.exists { print("STEP \(name) shows after \(String(format: "%.1f", Date().timeIntervalSince(tapped))) s"); break }
      if s > limit { print("STEP \(name) still empty after \(Int(s)) s"); break }
      usleep(1_000_000)
    }
    sleep(4); shot("\(name)-done", web); _ = start
  }
  func signal(_ on: Bool) { _ = try? String(contentsOf: URL(string: "http://localhost:8030/__\(on ? "on" : "off")")!, encoding: .utf8); sleep(1) }
  func testInstall() throws {
    continueAfterFailure = true
    safari.launch(); sleep(5)
    add("http://localhost:8030/plow-weather/plain.html", "plain"); launch("Plain", "plain-first", "Plain page"); if web.exists { web.terminate() }; launch("Plain", "plain-second", "Plain page"); if web.exists { web.terminate() }
    add("http://localhost:8030/plow-weather/get/#plow=3&salt=5", "plow"); launch("Plow Weather", "plow-first", "Clarence"); if web.exists { web.terminate() }; launch("Plow Weather", "plow-second", "Clarence")
    shot("plow-now"); if web.exists { web.terminate() }; signal(false); launch("Plow Weather", "plow-off", "Clarence"); sleep(15); shot("plow-off-later", web); signal(true)
  }
}
