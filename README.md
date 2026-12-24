# Shortlist

A static React library for searching company interview questions and tracking practice. The home route downloads the company directory and visible assets. Question routes load a shared catalog plus one company file or the inverse company index. The command palette builds its MiniSearch index on first use. Hash routes work on static hosts without redirects.

## Run locally

Use Node 22.12+ with npm. The validated public JSON is included. From this directory run `npm ci` then `npm run dev`. Open the loopback address Vite prints. For a production check, run `npm run build` then `npm run preview`.

- Use Ctrl+K or Cmd+K for company, title, ID or topic search. Enter opens the highlighted result. A practice link opens the source platform. A lock marks a problem flagged as premium in the catalog.
- In All questions, select several companies for their intersection. Multiple required topics also match by intersection. #1 searches the exact visible problem number. Click a tag to filter, or a column heading to change order. Export includes every filtered page in sort order.
- The check circle records a solve. Bookmarks save questions or companies. The Saved page groups both. Recent visits, table filters and appearance live in this browser. Settings exports and restores a versioned JSON progress backup. Review the replacement summary before importing. Keep the same scheme, hostname and port for the same local storage.
- Each person has their own browser progress. There are no accounts or shared backend. Question lists are community observations and can include SQL, shell and other practice topics.

## Data coverage

The public snapshot contains 3,977 unique questions, 486 companies and 10,418 distinct associations. 2,206 questions have a stated company and another 1,771 have catalog metadata only. Every association can be traced to a source. There are 7,715 scored company links and 3,853 historical links, with 1,150 present in both. After normalization 1,151 repeated associations were consolidated, including overlap within historical records. The 11,569 merged question rows include ordinary cross-company reuse.

- **Company lists, 15 Dec 2025**. Aman Anand's CC0 CSV has at most 100 entries per company. Its internal IDs are not LeetCode's display IDs. Frequency is the dataset's numeric score. The data does not specify a rolling time window.
- **Historical lists, May 2022**. MIT-licensed company occurrence counts from a community-maintained problem list. Old links and aliases were normalized. Ten misaligned records with text in the numeric field were rejected. Historical observations can outlive the original company name.
- **Metadata, 28 Jun 2026**. Krishna Yadu’s MIT catalog supplies titles, slugs, difficulty, access flags and tags. Catalog metadata wins on conflicts. 43 conflicts were logged, including older problem names. 120 questions lack topic tags. 774 are marked paid-only by the snapshot.
- **Public IDs, 24 Dec 2026**. The pinned Doocs directory listing supplies problem numbers. Only directory identifiers were matched, ignoring punctuation and spacing. The derived mapping is distributed under CC BY-SA 4.0. The association dates shown on company pages are independent of this identifier refresh.

Check [the source registry](scripts/sources.json) for URLs, hashes, dates and pinned revisions, [credits](public/sources.txt) for licence notices, and [the run report](reports/ingest.json) for per-record exceptions. The score and historical count have different units. A missing value renders as a dash. Company filters use only recorded associations. No company popularity metric is tracked. The home page features eight commonly requested companies.

## Rebuild or update

The importer uses the Python 3.10+ standard library and curl. On Windows run the following in the project folder. On macOS/Linux substitute python3 for py.

```powershell
py scripts/ingest.py
py scripts/validate.py
npm run build
```

The first ingestion downloads public data archives from the registry and verifies Kaggle archive hashes and the historical Git commit. Later runs reuse .cache. Scripts are independent of the website and do not sign in to practice platforms. To update a source, review the new version, licence, names and columns, replace the relevant cached ZIP, and update the version, date and reviewed digest or revision in scripts/sources.json. Update public/sources.txt with attribution. If problem titles or numbering change, run `py scripts/update_ids.py` against a matching pinned directory tree, review unmatched IDs, and run ingestion again.

The pipeline normalizes slugs, public numbers, tags and company spellings. It keeps one question per canonical link, and a single edge with source identifiers per company and question. The generated question array is shared. Company shards hold offsets, numeric values and sources. The associations array is the reverse lookup. Validation cross-checks the published partitions, level counts, duplicate IDs and links, association uniqueness, tags, provenance, window keys and URL structure. Reports include provenance.json and links.json for source membership and original URL variants. Review ingestion issues before shipping. URL checks are structural. They do not make thousands of requests or test access to premium content.

## Authorized personal lists and TUF+

Create a private directory beside scripts. Put only exports, bookmarks or links you are allowed to use there. Supply the supported fields in UTF-8. Importing is local and does not require TUF credentials. Use a text file containing one full link per line for a quick list. A Markdown link, CSV file, exported browser bookmark HTML or JSON array of objects or URLs also works. A JSON object with a questions array is supported. Export specific bookmarks so unrelated browsing links stay out of the catalog.

```powershell
py scripts/ingest.py --import-file private/links.txt --company "Personal" --date 2026-12-24
py scripts/validate.py .cache/local-data
```

Supply the actual export date or omit it to show Undated. Repeat --import-file for all inputs in a snapshot. Each imported filename identifies a source. Use a distinct filename per input. The --company argument applies when the record omits a company. Standalone links can be found in All questions. A real company name should be used only when a source explicitly links it to the question. Import a TUF+ URL verbatim, including any path components needed to open it. Use shareable practice URLs without session credentials. The importer does not follow links. Different platforms keep their own practice links.

```text
title,url,difficulty,topics,company,frequency,recency
```

CSV and JSON accept the fields above. The only mandatory value is an absolute HTTP(S) URL. JSON can use arrays of companies or topics. Separate multiple CSV companies or topics with a vertical bar. Use Easy, Medium or Hard. ID is optional. Frequency is a nonnegative source score. Supported recency observations are 30 days, 60 days, 90 days and 6 months. Include them only when explicitly reported. Markdown tables use the header order above. For bookmarks, Markdown links and plain links, optional metadata remains unknown. The default public snapshots have no verified rolling windows, so the period selector appears only on company lists with this data.

Reload the dev page after importing. Private output lives in .cache/local-data with reports in .cache/private-reports. The local Vite server serves this complete alternate index. Running the standard ingest command without import arguments switches back to the public snapshot and clears the generated local index. Source exports stay in private/. Progress is independent of each build. Keep the server on loopback for private material. Do not deploy the project root, private directory, caches, or local backups.

## Deploy

Run `npm ci` and `npm run build`. Publish only dist/ on Cloudflare Pages, GitHub Pages or another static host. The build copies public/ including the public data and credits. The local import middleware runs only in development. Relative asset paths allow deployment in a repository subdirectory. For a library shared with friends, each friend can run this project locally. For a hosted version, review the redistribution rights of the source material, logo marks and any added exports. A public host exposes the bundled JSON even if a link is hidden.

## Implementation

- src/main.tsx handles routing, search, settings and storage. src/library.ts holds common types and fetch caching.
- src/Companies.tsx handles home and directory. src/Terrain.tsx draws the responsive header mesh. src/Explorer.tsx lazily loads paginated TanStack tables and tools.
- scripts/ingest.py, scripts/validate.py and scripts/update_ids.py prepare the static data. Source dates and reported recency are separate. Review [source decisions](SOURCES.md) before changing the mix.

