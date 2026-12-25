# Shortlist

A static React library for searching company interview questions and tracking practice. The home route downloads the company directory and visible assets. Question routes load a shared catalog plus one company file or the inverse company index. The command palette builds its MiniSearch index on first use. Hash routes work on static hosts without redirects.

## Run locally

Use Node 22.12+ with npm. The validated public JSON is included. From this directory run `npm ci` then `npm run dev`. Open the loopback address Vite prints. For a production check, run `npm run build` then `npm run preview`.

- Use Ctrl+K or Cmd+K for company, title, ID or topic search. Enter opens the highlighted result. A practice link opens the source platform. A lock marks a problem flagged as premium in the catalog.
- In All questions, select several companies for their intersection. Multiple required topics also match by intersection. #1 searches the exact visible problem number. Click a tag to filter, or a column heading to change order. Export includes every filtered page in sort order.
- The check circle records a solve. Bookmarks save questions or companies. The Saved page groups both. Recent visits, table filters and appearance live in this browser. Settings exports and restores a versioned JSON progress backup. Review the replacement summary before importing. Keep the same scheme, hostname and port for the same local storage.
- Each person has their own browser progress. There are no accounts or shared backend. Question lists are community observations and can include SQL, shell and other practice topics.

## Data coverage

The public catalog contains 6,664 unique questions across 1,771 companies and 41,386 distinct company links. A total of 6,126 questions carry company evidence. The other 538 are existing catalog entries. The [coverage table](reports/coverage.csv) compares each company with V1. [Evidence totals](reports/quality.json) count distinct publications, mentions, variants and employer coverage.

On company pages, Recommended prioritizes named problems in candidate accounts, then reported variants and progressively broader snapshot windows. Higher Frequency Score breaks ties within comparable groups. Most recent uses the candidate's post date. Report age uses calendar days from today, or six calendar months. List window refers to a fixed period in a published list. A company page offers only applicable choices. Use the information button on a row to check the company evidence and open practice versions.

The [source registry](scripts/sources.json) pins releases and dates. See [the selection rules](SOURCES.md), [V1 notices](public/sources.txt), [additional notices](public/v2-sources.txt), and [ingestion exceptions](reports/ingest.json). Progress backups still use version 1 and the original question and company keys.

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
py scripts/ingest.py --import-file private/links.txt --company "Personal"
py scripts/validate.py .cache/local-data
```

Supply the actual export date or omit it to show Undated. Repeat --import-file for all inputs in a snapshot. Each imported filename identifies a source. Use a distinct filename per input. The --company argument applies when the record omits a company. Standalone links can be found in All questions. A real company name should be used only when a source explicitly links it to the question. Import a TUF+ URL verbatim, including any path components needed to open it. Use shareable practice URLs without session credentials. The importer does not follow links. Different platforms keep their own practice links.

```text
title,url,difficulty,topics,company,frequency,recency
```

CSV and JSON accept the fields above. Use an absolute HTTP(S) practice URL. JSON also accepts questions, problems, bookmarks, links or items arrays, or one record per line in JSONL. TUF+ URL, tufPlusUrl, tufUrl and tufLink are recognized. Use an explicit URL per record. A title match alone cannot establish that two exercises are identical. Topics and companies accept arrays or pipe-separated strings. Difficulty can be Easy, Medium or Hard. Frequency stays specific to the file. Supply a window only when documented by the source. Supported values are 30, 60, 90, 3 months and 6 months. Calendar months have their own labels.

Reload the dev page after importing. Private output lives in .cache/local-data with reports in .cache/private-reports. The local Vite server serves this complete alternate index. Running the standard ingest command without import arguments switches back to the public snapshot and clears the generated local index. Source exports stay in private/. Progress is independent of each build. Keep the server on loopback for private material. Do not deploy the project root, private directory, caches, or local backups.

## Deploy

Run `npm ci` and `npm run build`. Publish only dist/ on Cloudflare Pages, GitHub Pages or another static host. The build copies public/ including the public data and credits. The local import middleware runs only in development. Relative asset paths allow deployment in a repository subdirectory. For a library shared with friends, each friend can run this project locally. For a hosted version, review the redistribution rights of the source material, logo marks and any added exports. A public host exposes the bundled JSON even if a link is hidden.

## Implementation

- src/main.tsx handles routing, search, settings and storage. src/library.ts holds common types and fetch caching.
- src/Companies.tsx handles home and directory. src/Terrain.tsx draws the responsive header mesh. src/Explorer.tsx lazily loads paginated TanStack tables and tools.
- scripts/ingest.py, scripts/validate.py and scripts/update_ids.py prepare the static data. Source dates and reported recency are separate. Review [source decisions](SOURCES.md) before changing the mix.

