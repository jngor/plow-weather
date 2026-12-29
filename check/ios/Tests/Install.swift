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
  // Opens the app from the Home Screen and only takes pictures: a question to the app while it starts can hold it up.
  func launch(_ icon: String, _ name: String) {
    XCUIDevice.shared.press(.home); sleep(2); board.swipeLeft(); sleep(2)
    let spot = board.icons[icon].firstMatch; print("STEP icon \(icon) there: \(spot.exists)"); spot.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4)).tap(); let tapped = Date()
    for _ in 0..<14 { let s = Date().timeIntervalSince(tapped); shot("\(name)-\(String(format: "%.1f", s))s"); usleep(s < 4 ? 100_000 : 2_000_000) }
  }
  func signal(_ on: Bool) { _ = try? String(contentsOf: URL(string: "http://localhost:8030/__\(on ? "on" : "off")")!, encoding: .utf8); sleep(1) }
  func testInstall() throws {
    continueAfterFailure = true
    safari.launch(); sleep(5)
    add("http://localhost:8030/plow-weather/get/#plow=3&salt=5", "plow"); launch("Plow Weather", "first"); sleep(8); shot("first-end", web); web.terminate()
    launch("Plow Weather", "second"); web.terminate(); signal(false); launch("Plow Weather", "off"); sleep(10); shot("off-end", web); signal(true)
  }
}
