# Step-Free PA

Static GitHub Pages site that answers "Can you tell before you ride?" for Pennsylvania transit riders: how much accessibility information each transit agency publishes in its GTFS feed. Plain HTML/CSS/JS, no build step, no backend. Opening `index.html` straight from disk must keep working. The primary users are Disabled riders, and the advocates and agency staff who back them up.

## Commands
- `npm test`: pipeline tests (ZIP, CSV, GTFS scoring, counties), core logic, and page/data/copy rules (CSP, contrast, both languages, no em dashes, published data matches). No network. Must pass before any commit.
- `node scripts/check-feeds.js [--only agency-id]`: the weekly check. Needs network. Rewrites `data/`, `js/scorecard-data.js`, `receipts/` and the numbers block in `README.md`.
- `node .github/a11y/axe-check.mjs`: accessibility check (install: `npm install --no-save --no-package-lock --prefix .github/a11y playwright@1 @axe-core/playwright@4`).
- `python3 -m http.server 8080`, then open http://localhost:8080.

## Where things live
- `js/feeds.js`: the agency list, feed URLs, sources and `listVerified` date. Routine changes (a new agency, a moved feed) go here and nowhere else.
- `scripts/check-feeds.js` and `scripts/lib/`: the pipeline. `zip.js` and `csv.js` are dependency-free readers; `gtfs.js` does the counting; `geo.js` places stops in counties using `data/pa-counties.geojson`.
- `js/core.js`: pure shared logic (percentages, levels, summary, sorting, search, dates, link state). Used by the page, the pipeline and the tests. Add a test in `tests/core.test.js` for anything new.
- `js/i18n.js`: all interface text, English and Spanish. `js/app.js`: DOM only. `css/styles.css`: tokens at the top.
- Generated, never hand-edited: `data/scorecard.json`, `data/scorecard.csv`, `js/scorecard-data.js`, `receipts/feeds.json`.

## Rules
- IMPORTANT: Never type in or estimate a number. Every figure on the page comes from the weekly check reading an agency's own feed. If a feed can't be read, show the last good numbers with their date, or say there are none.
- This measures published information, not how accessible service is. Never call an agency "inaccessible" or rank agencies as better or worse places to ride. "Doesn't say" is not "no."
- No composite score or letter grade. Show the three counts as they are.
- Nonpartisan: no policy positions, no praise or blame for agencies or officials.
- Never store, log or put what someone types in a URL. Links hold only the agency id, the sort and the language. GoatCounter counts the page path only.
- Identity-first language ("Disabled riders"). Plain words, short sentences. No em dashes in copy. Official agency names stay verbatim.
- WCAG 2.2 AA: visible focus, meaning never by color alone (bars are `aria-hidden`; the legend text carries the numbers), `role="status"` messages (no `alert()`), targets at least 24px, no sideways scrolling at 375px, reduced motion respected. Build DOM with `textContent`, never `innerHTML`.
- No new frameworks, build tools, CDNs or trackers without asking. Adding an outside host means updating the CSP meta tag in `index.html`, the CSP test, and the Privacy section of `README.md`.
- Keep `.github/a11y/axe-check.mjs` identical to the copy in Nico's other repos.

## Workflow
- Work on a branch and open a pull request. A push to `main` goes live on GitHub Pages.
- The `feeds.yml` workflow commits new numbers to `main` every Monday, and right after a merge that changes `js/feeds.js` or `scripts/`; that's expected. On a PR that touches them it runs without committing and puts the results in the job summary (and a `feed-check` artifact). Read them before merging.
- Bump `version` in `js/feeds.js`, `package.json` and `CITATION.cff` together (`npm test` checks this), and add a `CHANGELOG.md` entry.
- After UI changes: `npm test`, the axe check, and look at 375px and 1280px, keyboard only, at 200% zoom and in Spanish.
- When the agency list changes, update `listVerified` in `js/feeds.js` and the "Feed list last verified" line in `README.md` (a test checks they match).
