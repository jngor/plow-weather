# Plow weather

Weather for the Saber plow crew: inches due, when to plow, chance of ice, and when it gets too cold for salt in Clarence and South Buffalo.

- **Page:** https://jngor.github.io/plow-weather/
- **App for iPhone, Android and Windows:** https://jngor.github.io/plow-weather/get/

## How it works

`index.html` is the whole page. It has no server and no keys. Each phone gets the forecast straight from the [National Weather Service](https://www.weather.gov/documentation/services-web-api).

- **Plow times** are close, not exact. The Weather Service gives snow in 6-hour blocks, and the page spreads each block evenly.
- **Ice** is the page's own estimate from rain chance and temperature.
- **Salt** goes by air temperature, not pavement.
- The plow depth and salt limit are saved on each phone. The Share button puts them in the link.

The app is this page with its own icon. `manifest.webmanifest` gives it the name and the icon, and `sw.js` keeps a copy so it opens without signal. That's how it installs on an iPhone, on Android, and from Edge or Chrome on a PC. The setup file for Windows, made from `windows/`, is a small window that shows the same page. So a change to the page reaches every app by itself.

## Changing it

Edit `index.html` on the `main` branch. The live page updates a minute or two later. An app shows the change the next time it's opened.

| To change | Look for |
| --- | --- |
| Towns | `const TOWNS` (also the two links in the footer) |
| Starting plow depth (2 in) and salt limit (15°F) | `const set`, `const hash` and `const jar` |
| The choices in the two menus | `const PLOW` |
| The install steps | `get/index.html` |

The pages ask search engines not to list them (`noindex`), but anyone with the link can open them.

## The Windows app

It's made with [Tauri](https://tauri.app). It needs a new version only when something in `windows/` changes:

1. Raise the version in `windows/tauri.conf.json` and `windows/Cargo.toml`.
2. Push to `main`. GitHub builds the app, installs it on a clean Windows, tries it with and without internet, and then puts the new download online.

The app isn't signed, so Windows warns about it. A code signing certificate would take that warning away.

## Credits

Forecast data: National Weather Service. Icons: Phosphor Icons (MIT). Fonts: Source Sans 3 and Fraunces (SIL Open Font License). The Windows app is made with Tauri and other open source packages. License texts are in `licenses/`. The Saber name and logo belong to Saber Construction.
