# Step-Free PA

[![Tests](https://github.com/meyeringn/step-free-PA/actions/workflows/tests.yml/badge.svg)](https://github.com/meyeringn/step-free-PA/actions/workflows/tests.yml) [![Accessibility check](https://github.com/meyeringn/step-free-PA/actions/workflows/accessibility.yml/badge.svg)](https://github.com/meyeringn/step-free-PA/actions/workflows/accessibility.yml) [![Weekly feed check](https://github.com/meyeringn/step-free-PA/actions/workflows/feeds.yml/badge.svg)](https://github.com/meyeringn/step-free-PA/actions/workflows/feeds.yml) [![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/meyeringn/step-free-PA/badge)](https://scorecard.dev/viewer/?uri=github.com/meyeringn/step-free-PA)

[![Share card for Step-Free PA: the headline Can you tell before you ride? beside a gold transit line whose stops show question marks, leading to a gold keystone with a ramp symbol.](og-image.png)](https://meyeringn.github.io/step-free-PA/)

**Can you tell before you ride?** A free, nonpartisan scorecard of how much accessibility information every Pennsylvania transit agency publishes for trip planning apps. Checked automatically every Monday.

**Live scorecard:** https://meyeringn.github.io/step-free-PA/

**Feed list last verified:** December 15, 2026 · **Numbers:** updated every Monday by the [weekly feed check](.github/workflows/feeds.yml)

---

## Why it exists

Google Maps, Transit and other trip planners don't visit bus stops. They show what each agency publishes in its GTFS feed, the public data file behind its schedules. When the accessibility fields are blank, the app can't say whether you can board, so Disabled riders find out at the curb.

Since Report Year 2023, the Federal Transit Administration has required agencies that report fixed-route service to the National Transit Database to publish a GTFS feed. The feeds exist. Step-Free PA checks how much accessibility information is in them, for every agency in the state, every week.

A blank answer doesn't mean a stop is inaccessible. It means the agency hasn't said. This scorecard measures the information agencies publish, not how accessible their service is.

## By the numbers

<!-- numbers:start -->
*From the weekly check on December 15, 2026.*

- **33 of 33** agencies' feeds read
- **13,794 of 36,697** stops (38%) say whether you can board with a wheelchair
- **1** agencies say it for every stop. **31** say it for none.
- **65,150 of 104,619** scheduled trips (62%) say whether the vehicle has a wheelchair space
- **1 of 1** agencies with stations publish step-by-step station paths
<!-- numbers:end -->

## What it checks

For each agency, from its own GTFS feed ([GTFS Schedule reference](https://gtfs.org/documentation/schedule/reference/)):

| Check | Question | GTFS field |
|---|---|---|
| Stops | Does each stop or platform say whether you can board with a wheelchair? | `stops.txt` `wheelchair_boarding` |
| Trips | Does each scheduled trip say whether the vehicle has a wheelchair space? | `trips.txt` `wheelchair_accessible` |
| Stations | For agencies with stations: are the paths from street to platform published, elevators included? | `pathways.txt`, `levels.txt` |
| Schedule | Does the schedule in the feed still run? | `calendar.txt`, `calendar_dates.txt` |

Rules the counts follow:

- Only `1` (yes) and `2` (no) count as an answer. Blank, `0` and anything else count as "doesn't say."
- Stops means places riders board: stops and platforms (`location_type` 0 or blank). Station buildings, entrances and other nodes aren't counted.
- A platform with no answer takes its parent station's answer, as the GTFS rules say. The page shows how many did.
- Counties come from placing each stop on a U.S. Census county map. A county is listed when at least 3 of an agency's stops are in it.
- When a feed can't be downloaded, the agency keeps its last complete numbers, shown with their date.

## How it works

```
js/feeds.js            the 33 agencies and 35 feed addresses (from Transitland Atlas)
scripts/check-feeds.js downloads each feed, counts, writes everything below
scripts/lib/           zip.js, csv.js, gtfs.js, geo.js: no dependencies
data/scorecard.json    full results          data/scorecard.csv   one row per agency
js/scorecard-data.js   the same, for the page (so index.html works from disk)
receipts/feeds.json    each download: HTTP status, size, SHA-256 fingerprint
```

The [weekly feed check](.github/workflows/feeds.yml) runs every Monday. It commits only when something changed, so the git history of `data/` and `receipts/` is the record of what each feed said and when. When a feed stops working or a schedule runs out, it opens an issue for a person to look at. It also runs right after a merge that changes the feed list or the pipeline. On a pull request that touches them, it runs the same check without committing and shows the results in the job summary for review.

## Who's included

Pennsylvania public transit agencies that report to the National Transit Database and publish a GTFS Schedule feed listed in [Transitland Atlas](https://github.com/transitland/transitland-atlas). Campus and hospital shuttles aren't included. Missing an agency, or a feed that moved? [Tell us](https://github.com/meyeringn/step-free-PA/issues/new?template=data-error.yml).

## For transit agencies

These fields are free to fill in, and you control them. Start with GTFS's guide, [Pathways and physical accessibility](https://gtfs.org/schedule/examples/pathways/). When your updated feed is online, the scorecard picks it up the next Monday.

## Data sources

- Agency list, NTD IDs and feed addresses: [Transitland Atlas](https://github.com/transitland/transitland-atlas) (CC BY 4.0). Each agency in `js/feeds.js` links to its registry record.
- The numbers: each agency's own GTFS feed, downloaded weekly. Feeds belong to their agencies and aren't redistributed here.
- Field meanings: [GTFS Schedule reference](https://gtfs.org/documentation/schedule/reference/).
- Why every agency has a feed: [FTA, General Transit Feed Specification Weblinks](https://catalog.data.gov/dataset/general-transit-feed-specification-weblinks).
- County boundaries: U.S. Census Bureau cartographic boundary files, 2017 edition, via [us-atlas](https://github.com/topojson/us-atlas).

## Get the data

- [`data/scorecard.csv`](data/scorecard.csv): one row per agency
- [`data/scorecard.json`](data/scorecard.json): everything, including per-feed numbers and counties
- [`receipts/feeds.json`](receipts/feeds.json): what each download returned

Data is [CC BY 4.0](LICENSE-DATA.md). To cite the project, use **Cite this repository** on GitHub ([`CITATION.cff`](CITATION.cff)).

## Privacy

No account, no cookies and no server. The search box filters the list in your browser; nothing you type is sent anywhere or put in a link. Page visits are counted anonymously with GoatCounter, using the page path only.

## Independent and nonpartisan

Step-Free PA isn't affiliated with any transit agency, PennDOT or any government. It reports what each agency's public data says and takes no position on policy.

## Run it yourself

Node 22, no dependencies, no build step. Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8080      # then open http://localhost:8080
npm test                         # pipeline, data and page tests (no network)
node scripts/check-feeds.js      # run the weekly check (needs network)
node scripts/check-feeds.js --only septa
```

## License

Code: [MIT](LICENSE). Data: [CC BY 4.0](LICENSE-DATA.md). Built by [Nico Meyering](https://meyeringn.github.io/), a Disabled transit rider in Philadelphia.
