# Tonight's sky planetarium

An interactive planetarium with a guided tour of the night sky for any place and date. It works in English, Simplified Chinese and Traditional Chinese, and has a Kids mode with simple words, picture instructions and activities.

It is a static site with no build step. Open `index.html` in a browser, or serve this folder with any web server.

| File | What it holds |
| --- | --- |
| `index.html` | Page layout, styles and the fixed English wording |
| `app.js` | Sky drawing, tour planner, controls |
| `tour.js` | Tour stops and star facts in English |
| `kids.js` | Kids mode wording in English |
| `zh-hans.js`, `zh-hant.js` | All Chinese wording and star names |
| `sky-data.js` | Star, constellation and Milky Way data |

## Credits

- Star, constellation and Milky Way data, and Chinese star names: [d3-celestial](https://github.com/ofrohn/d3-celestial), BSD 3-Clause. The licence text is at the top of `sky-data.js`.
- Sun, Moon and planet positions: [Astronomy Engine](https://github.com/cosinekitty/astronomy) by Don Cross, MIT.

The skyline is an illustration.
