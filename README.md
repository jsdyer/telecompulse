# Telecom Pulse

[Open on CoolCode.ca](https://coolcode.ca/telecompulse/). Compare coverage in two Canadian communities and see how both regional price histories compare with Canada. Start with Langley in BC or select Nova Scotia to browse Halifax. Change the area type, availability measure, service, survey market, plan, and mobile speed independently. The CSV keeps local coverage and regional prices in separate columns.

<!-- coolcode:guide -->
In Long Distance, try a ten-minute call from New York to Los Angeles in 1950. AT&T charged US$6.70 by day and US$5.50 at night. Dial 1994 to see the residential daytime price of US$2.80. These are the dollars of each year.

Open Last Payphone to watch the national rate fall from 61 to 8 payphones per 10,000 households from 2013 to 2025. Try Guess the year, inspect phone counts or check annual revenue per phone. The CRTC series covers large incumbent providers.

Compare Langley Township with Halifax. Zoom in to see small coverage differences. For the 2025 urban 50/10 Mbps plan, the BC offers came from Victoria and the Nova Scotia offers came from Halifax. Choose a survey year and open the offers to see who quoted each price. Try two example quotes to see how the cheaper offer changes between one and two years. Check your plan against a matching survey, then download both offers for Plan Cost or open CCTS Ledger for that province and service. Switch to World comparisons to see how internet use or subscriptions differ between two places in the same year.
<!-- /coolcode:guide -->

## Long Distance

[Price a call](https://coolcode.ca/telecompulse/long-distance/) or [check a 1994 business rate](https://coolcode.ca/telecompulse/long-distance/#route=nyc-sf-la&year=1994&minutes=10&period=day&line=bus). Pick one of 38 route groups, year, duration and time band. Drag the year dial, tap the chart or use the year selector. Guess the cheaper of two actual rates, then open either answer at its highlighted source row. Each share link holds public selections in the URL fragment. Edits do not create additional pageviews.

**Source and scope.** US Federal Communications Commission, *Statistics of Communications Common Carriers*, 1994, Table 7.1, “AT&T Historical Rates at Year End, 1950 Through 1994”, from the archived Lotus collection `947-all.zip`. Read the [transcribed table](web/long-distance/rates.csv), [introduction and notes](web/long-distance/notes.txt) and [FCC description of the report series](https://docs.fcc.gov/public/attachments/DOC-301504A1.pdf). The original 1994 download is no longer a dependable live dependency. The local table retains the 13 printed panels, group numbers and applicable note references. Each group corresponds to one printed block, including both cities where the FCC combined destinations.

There are 1,786 observations by route, year and line category. Each contains the published five- and ten-minute prices in nominal US dollars for up to three time bands. Empty evening cells before 1963 mean no separate price. Night/weekend in 1970–74 covers only night calls. The 1970 switch to direct dialling changes the service. Separate business and residential rows begin in 1993. The 9,728 numeric cells include both sets of rates. The receipt rounds to cents, while the CSV and table retain up to four decimals. The saving is the difference between the published prices before rounding. There is no interpolation for other durations.

**Reproduction and publication.** The weekly build copies this fixed edition from `web/long-distance/` to `dist/long-distance/` and includes it in the sitemap. No external API, private key or scheduled rate fetch is used. For a source check, export the Table 7.1 Lotus workbook with all 14 sheets in order (including the leading control sheet). Use rows of raw cells with null placeholders, trim only trailing blanks and omit blank rows. Never execute macros. For example, with a local copy of SheetJS and the public workbook:

```sh
node -e 'const x=require("xlsx"), w=x.readFile(process.argv[1]); console.log(JSON.stringify(w.SheetNames.map(s=>x.utils.sheet_to_json(w.Sheets[s],{header:1,raw:true,blankrows:false}).map(r=>{while(r.length && r.at(-1)==null)r.pop(); return r}))))' table-7-1.wk3 > /tmp/att-table.json
python3 scripts/import_long_distance.py /tmp/att-table.json --check
```

To refresh a corrected transcription, review the original headers and notes, rerun the importer without `--check`, and compare the regenerated CSV. Edit the defaults and era boundaries in `web/long-distance/model.mjs` only when the source warrants a change. Keep the first HTML result, reference notes and editorial examples in sync. Run `node --test tests/*.test.mjs`, `python3 scripts/build.py`, then `python3 scripts/check_browser.py`. For just this route, run `python3 scripts/check_long_distance.py` after building. Set `CHROMIUM_PATH` for a local browser and optionally `COOLCODE_ASSETS` for the hub's generated assets directory to exercise the shared toolbar offline. Push verified changes to main for the existing Pages deployment. Confirm the route, CSV and a copied link on the published site.

### Comparing AT&T, MCI and Sprint

[Five minutes cost more than ten?](https://coolcode.ca/telecompulse/long-distance/#route=bos-dal&year=1984&minutes=5&period=evening&line=res&view=carriers) In the 1984 Boston to Dallas evening comparison, Table 7.4 prints $4.34 for five minutes and $2.57 for ten. Table 7.1 lists $1.344 and $2.574. These are discrepancies in the archived data. Try the three puzzle links to inspect the underlying values and switch duration. To bookmark a comparison directly, append `&view=carriers` to the dial fragment.

[Try 1994](https://coolcode.ca/telecompulse/long-distance/#route=nyc-sf-la&year=1994&minutes=10&period=day&line=res) and choose **Compare carriers**. A ten-minute daytime call from New York to San Francisco or Los Angeles was listed at $2.799 on MCI and $2.80 on both rivals. All three round to the same cent. The difference in the table is $0.001, without a claim about actual billing. The comparison follows the dial for 1980–94. Earlier years preview 1980 for that route, period and duration.

The [carrier CSV](web/long-distance/carriers.csv) comes entirely from the FCC’s *Statistics of Communications Common Carriers*, 1994, **Table 7.4**. The 33 route groups × 17 year/line combinations × three carriers yield 1,683 rows and 9,900 prices. The 1980 MCI and 1980–81 Sprint evening rates are blank in both durations. Exclude blanks from comparisons and never treat a single available rate as a winner. The 1993–94 business and residential rows remain separate. Each difference is the published value minus the lowest available value in that block, using integer hundred-thousandths of a US dollar. The published time bands, access arrangements and discounts could vary by carrier.

Table 7.4 groups Dallas and Houston together for five additional origins (Los Angeles, Chicago, Detroit, San Francisco and Boston). The panel and group on the comparison refer to 7.4. The dial and quiz still use Table 7.1. Aligning each of the 38 dial routes to its comparative group yields 3,876 matching positions across time, duration and line type. In 1,195 positions AT&T’s published amounts differ, with 59 discrepancies exceeding half a cent. This counts both dial routes mapped to a shared cell. Boston–Philadelphia accounts for 54 of the 59. In 1993 the ten-minute New York–Detroit daytime residential rate is $2.00 in the comparison and $2.40 on the dial. The page flags disagreements and does not substitute one table for the other.

Use the same workbook export procedure as for 7.1 with the **Table 7.4** workbook. Check the result using `python3 scripts/import_carriers.py /tmp/att-comparison.json --check`. To regenerate after a reviewed correction, omit `--check`. Run the tests and browser checks above. If modifying `calls.mjs`, update the script query in `index.html` to the first 16 hexadecimal characters of its SHA-256 digest.

## The last payphone

[Open Last Payphone](https://coolcode.ca/telecompulse/lastpayphone/). [Guess the year](https://coolcode.ca/telecompulse/lastpayphone/#year=2013&mode=homes&from=2013&quiz=10) or open the [2019 phone count](https://coolcode.ca/telecompulse/lastpayphone/#year=2019&mode=count). The national rate uses 10,000 households. Mobile subscriptions use 100 people. The link uses the most recent shared Canada and US year at or before the selected year in the local World data, with the actual year in its label.

The weekly coverage and price build keeps the wireline edition fixed. Run `python3 scripts/import_data.py --check` in the nested directory to verify its CSV and JSON against the dated CRTC source ZIP. Follow the nested edition instructions before updating the series, the quiz and the source dates. Both data files remain available below the new page.

The source, tests and edition notes are in [merged/lastpayphone](merged/lastpayphone/). [Original revision 71955e5e76](https://github.com/jsdyer/lastpayphone/tree/71955e5e768b83af02bd9e23e3f9d130a7c5b26d). The parent build publishes the nested app under `/telecompulse/lastpayphone/` with the original `lastpayphone` visit counter. Run `node --test tests/*.test.mjs` in each directory and `python3 -m unittest discover -s tests` in the nested directory. After the parent build, run `python3 scripts/check_browser.py` from the root and `python3 tests/browser_smoke.py` from the nested directory.

[Open the Oxford coverage and price example](https://coolcode.ca/telecompulse/?example=oxford).

## Quick comparisons

Choose a broadband or mobile shortcut to update both coverage and plan prices. The 100/15 Mbps shortcut uses the CRTC’s 100 Mbps or faster coverage measure. The 5G and LTE shortcuts use a 20 GB price plan. See each card for the exact coverage measure, regional survey, year and surveyed towns. Use **More speeds** or **More plans** to change them independently.

Search by name or census code within a province, then select the area type you need. **Swap areas** keeps each place’s survey market and changes which market supplies the Canada comparison. **Copy link** shares only the public comparison. If clipboard access is unavailable, use **Link to this comparison**. The area directory also supports name and code searches.

## Compare quotes privately

[Try the 2025 urban 50/10 Mbps example](https://coolcode.ca/telecompulse/?province=BC&area=5915001-large&other=NS&compare=1209034-large&market=Urban&plan=50%2F10+Mbps&report-year=2025#quotes). Choose **Try two example offers**. A charges $50 for six months, then $70 from month seven, plus $60 setup. B charges a flat $66. The first year costs $780 ($65 per month) for A and $792 for B. After two years A costs $1,620 and B costs $1,584. B saves $36 over that longer period.

Enter one or two real quotes in Canadian dollars before sales tax. Use a decimal point and up to two digits for cents. Add ongoing fees only when they are separate from the monthly rate. Include one-time charges and an eligible first-bill credit once. Longer promotions apply only up to the chosen term. Savings compare totals in cents. A credit greater than the charges can produce a negative result. Check contract limits and refund terms.

After entering both offers, move the slider to compare total charges through any month from 1 to 24. The slider keeps the selected 12- or 24-month export term intact. In the example, Offer A costs less at month 12, the totals tie at month 15 and Offer B costs less at month 16. Check early cancellation charges separately.

Only tick an offer matching the displayed service, plan and mobile speed when applicable. Changing any of those clears the match. Missing averages and pooled mobile “Lowest price” rows cannot supply a same-tier comparison. Compare the service portion before extra fees or credits with the CRTC survey. In the example, A’s first-year service averages $60 monthly. This is $0.20 above the 2025 urban BC average of $59.80 from Victoria, even though the coverage selection is Langley Township. The survey can exclude discounts and cannot establish the price at a specific address.

The quote fields stay in the tab. The app omits them from browser storage, public links, the complaint search and the survey CSV. **Download both offers for Plan Cost** writes your figures to a private JSON file on your device. In [Plan Cost](https://coolcode.ca/plancost/#import-terms), open **Export or import offer terms** and select the file. Monthly fees travel inside each applicable service rate. Add tax, adjust the credit date or include a final buyout there. [CCTS Ledger](https://coolcode.ca/ccts-ledger/?place=British+Columbia&line=Internet#issues) opens its own latest reporting period with just the selected province or territory and service. Mobile maps to Wireless. Complaints measure reported issues and cannot establish a provider’s failure rate.

## World comparisons

[Compare Canada and the United Kingdom](https://coolcode.ca/telecompulse/#world). Pick two economies or regions and inspect any shared year. Regional aggregates may include the selected economy. A blank breaks the line. Percentage points measure gaps in internet use. Subscription gaps use subscriptions per 100 people, which can exceed 100. These figures cannot establish local availability or actual connection speed.

ITU figures from the [World Bank](https://data.worldbank.org/) are adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Opening a measure checks that collection's Data Drawer manifest and fetches changed decades from CoolCode. The selections stay in the browser unless you share the link. Data Drawer checks weekly. Local previews and failed checks use the dated fallback. The existing CRTC build and CSV retain their Canadian scope.

## Expand or customize

Edit the two fictional offers in `web/worksheet.mjs` and keep the illustrated calculation in `web/index.html` and the browser checks aligned. Quote arithmetic and the Plan Cost version 1 export are in `web/quotes.mjs`. The survey options come from the same weekly price archive as the charts. No extra data collection is needed.

The World tab reads every available series in the internet, broadband and mobile collections. New places and annual revisions arrive automatically. To update the offline copy, run `node scripts/refresh-drawer.mjs ../datadrawer/web/data` from this repo with a neighbouring checkout of Data Drawer. Review the dates, then run `node --test tests/*.test.mjs`, rebuild and run `python3 scripts/check_browser.py` before pushing to main. Pages builds and publishes on push.

## Compare areas and prices

The [coverage directory](https://coolcode.ca/telecompulse/areas/) groups the source by province and census subdivision. Each history keeps population-centre classes and reserve flags separate. Areas without any usable rate stay searchable and link to the explorer instead of generating an empty history. The weekly build generates these pages and their sitemap from the same records as the charts.

The two-area chart uses the latest common year for its percentage-point difference. Gaps break the lines. Coverage measures follow all 17 Table 9 service and speed labels. Broadband uses usual-resident dwellings and mobile uses residents. Rows with no province abbreviation stay excluded. See `data/missing-province.json` for their numeric province, subdivision, year, measure, area and reserve flag. In this edition they include duplicate demographic keys with zero values, so inferring the province could replace valid denominators.

The two local selections now drive both regional price histories. By default each area uses its urban or rural market. Choose “Same as first” to hold the market constant. Shared links from the earlier version with an explicit market apply it to both sides. Identical regional surveys share one line. Canada and the ranking use the first market. The summary compares the latest common year when available. The offer inspector can show a different year. A missing average stays blank in the CSV.

In the [Langley and Halifax example](https://coolcode.ca/telecompulse/?province=BC&area=5915001-large&other=NS&compare=1209034-large&market=Urban&plan=50%2F10+Mbps), the 2025 monthly averages were $59.80 in urban BC, $74.97 in urban Nova Scotia and $76.79 nationally for urban markets. The detailed rows name Victoria and Halifax. A town name in the offer file does not identify a census boundary or prove availability at a particular address. CoolCode shows the CRTC averages directly. The [2021 Standard Geographical Classification](https://www.statcan.gc.ca/sites/default/files/12-571-x2021001-fra.pdf) distinguishes the two Langley codes. The display calls 5915001 Langley Township and 5915002 Langley City while retaining the source labels in exports.

The ranking holds service, plan, market, tier and year fixed across the country. Coverage and survey prices can refer to different years and geographic areas. Prices are nominal monthly CAD. A coverage threshold does not identify the provider or the plan someone can buy. Census Lens links use subdivision codes to suggest whole 2021 census areas. Check boundaries and names before comparing them with a CRTC subarea.

The share link carries public area codes, measure and survey filters. It reopens the currently published edition. The CSV includes the raw numerators and denominators for both areas. Search text stays local.

## What happened in Oxford?

In CRTC coverage table `C-T9.csv`, filter to census subdivision 1211012, rural, reserve flag FALSE. The Gigabit row gives 13.37120304 covered usual-resident dwellings in both 2024 and 2025. The AllDemographics row gives 533, producing 2.51%. CRTC estimates coverage using geographic points representing multiple households. The 2022 and 2023 rows have a dwelling base but no Gigabit entry. In 2021 the published figures were 481.1949405 of 528 (91.14%). The table gives no local explanation for the break. CRTC calls the 2025 high-speed broadband figures preliminary. [Coverage methodology](https://crtc.gc.ca/eng/publications/reports/PolicyMonitoring/fac.htm) · [Release history](https://crtc.gc.ca/eng/publications/reports/policymonitoring/chg.htm).

The pricing archive's `Moyennes-Averages Internet.csv` gives $189.00 for rural Nova Scotia and $122.79 for rural Canada in 2024. In 2025 the respective 50/10 Mbps averages were $103.31 and $79.02. In `Prix-Prices.csv`, Bear River, Mahone Bay and Wedgeport each have one offer in 2024 (Starlink, $189). All three exchanges have Bell ($122), City Wide ($57.95) and Xplore ($129.99) in 2025. Oxford has no rows in this sample. Canadian rural averages combine provincial and northern averages. Each year describes that year's reported offers. [CRTC pricing method](https://crtc.gc.ca/eng/publications/reports/PolicyMonitoring/comm.htm).

## Data and interpretation

- [CRTC mobile and broadband availability](https://open.canada.ca/data/en/dataset/bd41f23a-6dbc-45ee-9419-422153aff567) Table 9. Coverage divides the published covered estimate by the matching AllDemographics estimate within the same census subdivision, population centre type, reserve-area flag, and year. Broadband uses usual resident dwellings and mobile uses population. Each area remains separate, and missing numerator/denominator pairs are unavailable.
- [CRTC reported prices](https://open.canada.ca/data/en/dataset/8bde476f-49e1-455d-9705-77e6ffab72ca) published Internet and Mobile Averages tables. These compare the same plan, speed and survey market by province and nationally. The archive includes newer rows than the catalogue title. The app shows each observation’s actual survey year. Survey prices are reported for December 1.
- Data is provided under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). See the CRTC [facilities survey methodology](https://crtc.gc.ca/eng/publications/reports/PolicyMonitoring/fac.htm) and [pricing survey methodology](https://crtc.gc.ca/eng/publications/reports/PolicyMonitoring/comm.htm).

Each location suggests a survey market that you can change. Prices describe the survey market and province. Coverage describes the local statistical area. These geographic scopes stay visible in the interface and download.

## Build

```sh
python3 scripts/build.py
node --test tests/*.test.mjs
python3 scripts/check_browser.py
python3 -m http.server --directory dist 8000
```

The browser check requires Playwright and Chrome, or set CHROMIUM_PATH to a Chromium executable. Edit MEASURES in scripts/build.py to change the published Table 9 columns. Preserve the first four offsets used by the static histories and update tests for any source changes. Edit the linked examples in web/index.html. Push to main to publish through the existing Pages workflow. No new collector is needed.

The Python build accepts `--availability-zip` and `--pricing-zip` to reproduce a local snapshot. It downloads both CRTC ZIPs by default. GitHub Pages builds on pushes to main, on demand, and weekly.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/telecompulse/actions) with the [published freshness data](https://coolcode.ca/telecompulse/data/manifest.json).
<!-- /schedule-reliability -->

## Site identity

The masthead illustration in `web/connections.webp` is decorative. Coverage and prices come from the CRTC tables. DM Sans, Space Grotesk and IBM Plex Mono are served locally with their open font licences in `web/fonts/`.

The masthead and browser tab use `web/phone.svg`, a local copy of the CoolCode directory icon at `assets/browser-icons/telecompulse.svg`. Keep both copies in sync when changing the logo. Rebuild the site to include the shared styles and logo on generated pages.
