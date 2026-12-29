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
  func signal(_ on: Bool) { let flag = "\(out)/offline.flag"; if on { try? FileManager.default.removeItem(atPath: flag) } else { FileManager.default.createFile(atPath: flag, contents: nil) }; sleep(6) }
  func testInstall() throws {
    continueAfterFailure = true
    safari.launch(); sleep(5); shot("safari", safari)
    safari.open(URL(string: "https://jngor.github.io/plow-weather/get/#plow=4&salt=0")!); sleep(10); shot("get-page", safari)
    tap(safari, ["Page Menu", "PageFormatMenuButton", "More", "MoreMenuButton"]); sleep(2); shot("menu", safari)
    tap(safari, ["Share", "ShareButton"]); sleep(4); shot("share", safari)
    let add = safari.descendants(matching: .any).matching(NSPredicate(format: "label ==[c] 'Add to Home Screen'")).firstMatch
    if !add.exists || !add.isHittable { tap(safari, ["View More"]); sleep(2); shot("view-more", safari) }
    if !add.isHittable { safari.swipeUp(); sleep(1); shot("scrolled", safari) }
    tap(safari, ["Add to Home Screen"]); sleep(3); shot("add", safari)
    tap(safari, ["Add"]); sleep(4); shot("home", board)
    tap(board, ["Plow Weather"]); usleep(250_000); shot("opening-1"); usleep(300_000); shot("opening-2"); sleep(12); shot("app", web)
    web.swipeUp(); web.swipeUp(); web.swipeUp(); sleep(1); shot("app-lower"); web.swipeDown(velocity: .fast); web.swipeDown(velocity: .fast); web.swipeDown(velocity: .fast); sleep(1); shot("app-top")
    signal(false); web.terminate(); XCUIDevice.shared.press(.home); sleep(2)
    tap(board, ["Plow Weather"]); sleep(3); shot("no-signal-1"); sleep(20); shot("no-signal-2", web); signal(true)
  }
}
