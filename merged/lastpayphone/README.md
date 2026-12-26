# Last Payphone

Part of [Telecom Pulse](../../README.md). [Open the integrated tool](https://coolcode.ca/telecompulse/lastpayphone/). [Original source revision](https://github.com/jsdyer/lastpayphone/tree/71955e5e768b83af02bd9e23e3f9d130a7c5b26d). Use the parent build and workflow to deploy.

[Open the interactive example](https://coolcode.ca/telecompulse/lastpayphone/#year=2025&mode=homes&from=2013)

Watch the phone lights go out, compare years or guess when the rate first fell below ten per 10,000 households.

<!-- coolcode:guide -->
Press Play to watch the rate fall from 61 to 8 payphones per 10,000 households between 2013 and 2025. Tap Guess the year for five questions. Choose Phone count for the original 100-phone wall or Revenue for annual dollars per phone.
<!-- /coolcode:guide -->

## Compare or play

- The skyline uses the published national rate for large incumbent providers. Each lit handset represents one payphone per 10,000 households. Unlit positions show the rest of the highest rate in the series. Drag the slider, step one year, or play the series. From and To compare two annual rates. Swapping years also changes the percentage denominator.
- [Guess the year](https://coolcode.ca/telecompulse/lastpayphone/#year=2013&mode=homes&from=2013&quiz=10) asks for the first observed year strictly below a mark. Each correct answer scores one point. The next questions use the remaining marks in shuffled order. Copy question opens a fresh game starting with that mark. Exit quiz returns to the current year.
- The original [phone count](https://coolcode.ca/telecompulse/lastpayphone/#year=2019&mode=count) and [revenue](https://coolcode.ca/telecompulse/lastpayphone/#year=2025&mode=revenue) questions use a different scale. Compare each year to 2013, rounded to 100 icons. Select a year in the chart to see all six published measures.

## Sources and interpretation

[CRTC](https://crtc.gc.ca/eng/publications/reports/PolicyMonitoring/cmrd.htm) · 2013–2025 · checked 2026-12-24.

- [ZIP of CSV](https://applications.crtc.gc.ca/OpenData/CASP/COMMUNICATION%20MONITORING%20REPORTS/Telecommunications%20Overview/English/open-data-local-ld.zip) · In LLD7.csv compare 2013 and 2025 in rows 5 and 7. Counts are 84,870 and 13,429, with 95.7% coin-operated in 2025. In LLD6.csv read row 5 to find annual revenue per phone of $559.15 and $96.91.

The CRTC reports the rate per 1,000 households to one decimal place in LLD7.csv, row 6 (header on row 4). Multiplying by ten changes the scale without adding precision. The rates of 6.1 in 2013 and 0.8 in 2025 yield 61 and 8 per 10,000. The relative change is (8 − 61) ÷ 61, about −86.9%. Dividing 10,000 by 8 gives about 1,250 households per phone. This illustration cannot locate working phones, estimate walking distances or describe a particular community.

Number of phones and revenue from CRTC tables LLD7 and LLD6. The 2025 count divided by the 2013 count is 13,429 / 84,870, about 15.8%. Equipment totals do not tell us whether a particular booth survived.

The wall divides each year's count by the 2013 count, or annual revenue per phone by the 2013 amount, then rounds to 100 icons. The same providers’ totals cannot identify surviving booths, locations or service status. Revenue is before expenses. CRTC tables LLD7 and LLD6 report totals and averages separately. TTY means teletype capability. Adapted under the Open Government Licence – Canada.

## Expand or customize

1. Add a preset to `scripts/edition.json`, for example `["Another view", "year=2020&mode=revenue"]`. The menu comes from that file. You can also copy the fragment from any valid view. All captured values remain selectable. For a rate comparison use `year=2024&mode=homes&from=2023`. Append `&quiz=10` for the matching challenge. Edit `thresholds` for distinct positive integer marks crossed in the series and `interval_ms` for the rate animation speed (at least 300 ms). Rebuild the edition after edits.
2. Run `python3 scripts/import_data.py` to rebuild the JSON and CSV from the dated archive. Add `--check` to compare without writing. Use `python3 scripts/import_data.py --fetch --check` for a voluntary publisher check. The regular build and tests work offline.
3. This is a fixed, reviewed edition. Check the annual release for revised columns. Match by table title and year, since tables move within the ZIP. A changed download fails the hash check before writing. To publish a new edition, save new inputs under a new `archive/YYYY-MM-DD/` folder, keep the previous captures, confirm definitions and units, and review source URLs, hashes, expected fields, ranges, examples and checks before changing the edition date. Review the normalized output against independent source totals and update labels and dates in the page and guide. Earlier editions remain reproducible from Git.
4. Run the checks and inspect the built site. Playwright is only needed for browser tests.

```sh
python3 scripts/import_data.py --check
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

5. Commit reviewed source, tests and data to main. A successful Pages workflow publishes `dist/` on pushes to main. Verify the public example and CSV, then reconcile the [CoolCode lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) including the catalogue, guide and edition review. This project has no scheduled collector.

## Privacy

The initial requests load public assets and shared CoolCode navigation and aggregate counting. The page computes the charts and game locally. The copied URL includes the selected view in its fragment. Guesses are kept in the tab. Following a source link opens the publisher’s site.

By Jeffrey Dyer
