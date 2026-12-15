# Changelog

## 1.0.0 (December 2026)

- First release: a weekly scorecard of the accessibility information in every Pennsylvania transit agency's GTFS feed that Transitland Atlas lists (33 agencies, 35 feeds).
- Three checks per agency: stop boarding (`wheelchair_boarding`), vehicle wheelchair space (`wheelchair_accessible`) and station paths (`pathways.txt`, `levels.txt`), plus whether the feed's schedule is still current.
- Counties served, found by placing each stop on a U.S. Census county map.
- Weekly GitHub Action with no dependencies: its own ZIP and CSV readers, download receipts with SHA-256 fingerprints, last good numbers kept when a feed is down, and an issue opened when a feed breaks or a schedule runs out.
- Open data: CSV and JSON under CC BY 4.0.
- English and Spanish.
