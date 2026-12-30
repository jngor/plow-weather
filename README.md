# Plow weather

Weather and a work list for the Saber plow crew.

- **Page:** https://jngor.github.io/plow-weather/
- **App for iPhone, Android and Windows:** https://jngor.github.io/plow-weather/get/
- **Setting up the crew list:** https://jngor.github.io/plow-weather/#crew=setup

It has 4 pages:

- **Weather:** inches due, when to plow, chance of ice, and when it gets too cold for salt. The locations can be changed, up to 6.
- **Properties:** a list to check off as plowed or salted.
- **Map:** the same properties on a map, colored by what is done.
- **Totals:** how often each property was plowed and salted, by day, property and person, with a download for a spreadsheet.

## How it works

`index.html` is the whole page. It has no server and no keys. Each phone gets the forecast straight from the [National Weather Service](https://www.weather.gov/documentation/services-web-api).

- **Plow times** are close, not exact. The Weather Service gives snow in 6-hour blocks, and the page spreads each block evenly.
- **Ice** is the page's own estimate from rain chance and temperature.
- **Salt** goes by air temperature, not pavement.
- The plow depth and salt limit are saved on each phone. The Share button puts them in the link.
- **Checks** clear with "New round", or by themselves 12 hours after the last one. The log and the totals keep them.

The app is this page with its own icon. `manifest.webmanifest` gives it the name and the icon, and `sw.js` keeps a copy so it opens without signal. That's how it installs on an iPhone, on Android, and from Edge or Chrome on a PC. The setup file for Windows, made from `windows/`, is a small window that shows the same page. So a change to the page reaches every app by itself.

## The crew list

Properties and check-offs start out on 1 phone only. To share them, the owner connects a Google Sheet once, with the steps in the app. After that, everyone who has the crew link sees the same list, usually within half a minute.

- **Where it is:** in the owner's Google Sheet and on the crew's phones. Nothing about customers is in this repository, and nothing should be put here: it's public.
- **How it works:** the script in `crew/Code.gs` runs inside the sheet and can only use that 1 sheet. The app copies the script for you. Phones send what was checked off and ask for news every 20 seconds while the app is open. Without signal, checks wait on the phone. When 2 phones change the same thing, the newest change wins.
- **By hand:** the Properties and Log tabs can be edited, sorted and given more columns. Keep the titles in row 1. A row that is deleted in the sheet goes away on the phones within a day.
- **Who can see it:** anyone with the crew link can see and change the list. To lock out old phones, change the crew code in the Settings tab, type the new code in your own app, and share the new crew link from there.

## Changing it

Edit `index.html` on the `main` branch. The live page updates a minute or two later. An app shows the change the next time it's opened.

| To change | Look for |
| --- | --- |
| The locations that a new phone starts with | `const FIRST` |
| Starting plow depth (2 in) and salt limit (15°F) | `const set`, `const plain` and `const jar` |
| The choices in the two menus | `const PLOW` |
| How long checks stay | `const REST` |
| The install steps | `get/index.html` |

The pages ask search engines not to list them (`noindex`), but anyone with the link can open them.

## The Windows app

It's made with [Tauri](https://tauri.app). It needs a new version only when something in `windows/` changes:

1. Raise the version in `windows/tauri.conf.json` and `windows/Cargo.toml`.
2. Push to `main`. GitHub builds the app, installs it on a clean Windows, tries it with and without internet, and then puts the new download online.

The app isn't signed, so Windows warns about it. A code signing certificate would take that warning away.

## Credits

Forecast: National Weather Service. Addresses: New York State ITS Geospatial Services and OpenStreetMap. Map: OpenFreeMap, OpenMapTiles and OpenStreetMap contributors, drawn with MapLibre GL JS (BSD). Aerial photos: NYS ITS Geospatial Services. Towns and ZIP codes around Buffalo: GeoNames (CC BY 4.0) and the zipcodes package (BSD). Icons: Phosphor Icons (MIT). Scan codes: Lean QR (MIT). Fonts: Source Sans 3 and Fraunces (SIL Open Font License). The Windows app is made with Tauri and other open source packages. License texts are in `licenses/`. The Saber name and logo belong to Saber Construction.
