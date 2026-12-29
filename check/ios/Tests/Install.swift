import XCTest
final class Install: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"), board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let out = ProcessInfo.processInfo.environment["OUT"] ?? "/tmp/shots"
  var count = 0
  func shot(_ name: String, _ app: XCUIApplication? = nil) {
    count += 1; let base = "\(out)/\(String(format: "%02d", count))-\(name)"
    try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: base + ".png"))
    if let app { try? app.debugDescription.write(toFile: base + ".txt", atomically: true, encoding: .utf8) }
  }
  func tap(_ app: XCUIApplication, _ labels: [String], wait: Double = 6) -> Bool {
    for label in labels {
      let q = app.descendants(matching: .any).matching(NSPredicate(format: "label ==[c] %@ OR identifier == %@", label, label)).firstMatch
      if q.waitForExistence(timeout: wait) { if q.isHittable { q.tap() } else { q.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }; return true }
    }
    return false
  }
  func testInstall() throws {
    continueAfterFailure = true
    let address = ProcessInfo.processInfo.environment["PAGE"] ?? "https://jngor.github.io/plow-weather/#plow=4&salt=0"
    safari.launch(); sleep(4); shot("safari", safari)
    safari.open(URL(string: address)!); sleep(12); shot("page", safari)
    print("STEP menu", tap(safari, ["Page Menu", "PageFormatMenuButton", "More", "MoreMenuButton"])); sleep(2); shot("menu", safari)
    print("STEP share", tap(safari, ["Share", "ShareButton"])); sleep(3); shot("share", safari)
    print("STEP more", tap(safari, ["View More", "More"])); sleep(2); shot("share-more", safari)
    print("STEP add", tap(safari, ["Add to Home Screen"])); sleep(3); shot("add", safari)
    print("STEP confirm", tap(safari, ["Add"])); sleep(4); shot("home", board)
    print("STEP open", tap(board, ["Plow Weather"])); sleep(1); shot("opening"); sleep(10); shot("app", board)
  }
}
