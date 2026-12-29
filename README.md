# Plow weather

A phone page for the Saber plow crew: inches due, when to plow, chance of ice, and when it gets too cold for salt in Clarence and South Buffalo.

Live page: https://jngor.github.io/plow-weather/

## How it works

`index.html` is the whole page. It has no server and no keys. Each phone gets the forecast straight from the [National Weather Service](https://www.weather.gov/documentation/services-web-api).

- **Plow times** are close, not exact. The Weather Service gives snow in 6-hour blocks, and the page spreads each block evenly.
- **Ice** is the page's own estimate from rain chance and temperature.
- **Salt** goes by air temperature, not pavement.
- The plow depth and salt limit are saved on each phone. The Share button puts them in the link.

## Changing it

Edit `index.html` on the `main` branch. The live page updates a minute or two later.

| To change | Look for |
| --- | --- |
| Towns | `const TOWNS` (also the two links in the footer) |
| Starting plow depth (2 in) and salt limit (15°F) | `const set` and `const hash` |
| The choices in the two menus | `const PLOW` |

The page asks search engines not to list it (`noindex`), but anyone with the link can open it.

## Credits

Forecast data: National Weather Service. Icons: Phosphor Icons (MIT). Fonts: Source Sans 3 and Fraunces (SIL Open Font License). License texts are in `licenses/`. The Saber name and logo belong to Saber Construction.
