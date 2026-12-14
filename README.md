# chandlerscandles.github.io

The website of Chandler's Candles: natural beeswax candles with wooden wicks, handmade in London. Live at https://chandlerscandles.com/.

## How it's built

Hand-written HTML, with styles and scripts in `assets/`. There's no build step: GitHub Pages publishes `main` as it is, a few minutes after each push. `CNAME` gives the site its address, chandlerscandles.com; deleting it takes the site off that address.

| Page | File |
| --- | --- |
| Home | `index.html` |
| Candle care | `care/index.html` |
| Page not found | `404.html` |

Keep `google93c5e2cbbca9d79c.html`: it lets Google Search Console confirm who owns the site. `sitemap.xml` and `robots.txt` are for search engines; add any new page to `sitemap.xml`.

## Previewing it

From this folder, start a local web server:

    python3 -m http.server 8000

then open http://localhost:8000/.
