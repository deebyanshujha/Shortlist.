# Source decisions

Data reviewed on 25 December 2026. Shortlist uses problem titles, IDs, URLs, difficulty, topic tags, premium flags and numeric company links. Original publishers retain their marks and content. All practice takes place through outbound links. The pipeline consumes versioned community releases. It makes no authenticated requests and imports no solutions.

## Included snapshots

- [Aman Anand](https://www.kaggle.com/datasets/yekahaaagayeham/leet-code-companies-wise-question) · CC0-1.0 · 2025-12-15. One public company CSV. Normalize the problem links, company and score. Exclude the source’s internal question numbers.
- [Krishna Yadu](https://www.kaggle.com/datasets/krishnayadav456wrsty/leetcode-3-9k-problems) · MIT · 2026-06-28. Use only catalog metadata from problems.csv. Its extra company_frequency file is topic-level and cannot support company-question links.
- [Huan Xu ](https://github.com/hxu296/leetcode-company-wise-problems-2022) · MIT · 2022-05. The author credits the Fishercoder problem list. Use the association CSV and skip ten broken count fields. May 2022 is the documented snapshot month, irrespective of later repository maintenance.
- [Doocs contributors](https://github.com/doocs/leetcode) · CC-BY-SA-4.0 · 2026-12-24. Use public problem directory names and IDs only. The title-to-slug mapping is adapted for ID lookup. The normalized mapping and script are included.

See the licence text in [credits](public/sources.txt), hashes and commit pins in [the registry](scripts/sources.json), and the exact record checks in [the ingestion report](reports/ingest.json).

## Evidence added in V2

- The company lists pinned on 12 July 2026 provide 17,806 distinct company links. Each CSV row has to match the ID, URL slug and title. Keep the full list, thirty days, three calendar months and six calendar months separate. Read the snapshot date as the version reviewed. A repository date cannot establish an interview date.
- The cross-platform catalog pinned on 11 October 2026 supplies Code360 company tags, platform mappings and GeeksforGeeks practice references. The tag belongs to the Code360 version. A practice version is a way to study a concept. Its presence adds no interview evidence. HackerRank and InterviewBit directories provide alternate practice links only. The April 2021 archive supplies legacy tags.
- The [candidate references](scripts/observations.json) record specific company, stage, publication day and problem links. Where a candidate describes a variant, the UI identifies the practice equivalent. A reported interview day or month is a separate field. [Earlier GeeksforGeeks reports](scripts/reports.json) supply archived campus references. Article update dates stay outside the rolling filters.
- Repeated lists and aliases add provenance to the same company–question entry. A copied list gets no additional rank. Preparation sheets alone are insufficient for a company association. [Source dates, licenses and pins](scripts/sources.json) and [credits](public/v2-sources.txt) identify the inputs. Platform tagging can be noisy. Treat the coverage figures as attributed community links.

## Frequency and historical counts

The original Frequency column comes from the December 2025 CSV. The importer reads Frequency directly. Its publisher gives neither a sampling window nor the formula. The July 2026 lists use a field called Frequency %. The importer validates the 0–100 range, strips the percent suffix and keeps that value. Neither publication provides enough information to infer the likelihood of a future interview. Switching the score list or its window changes the comparison set. An absent or conflicting value displays as a dash. An explicit numeric zero remains zero.

The May 2022 repository’s notebook reads the second field of the problem list’s pipe-delimited company tags into num_occur. Its pivot sums entries and fills missing cells with zeros. Shortlist uses the row-level CSV. It retains 3,853 positive historical company observations in the count field, taking the maximum within a duplicate pair. That number has no established annual denominator or interview period. It stays outside the table, export and sorting. Ten malformed historical records were rejected. [Original historical source](https://github.com/hxu296/leetcode-company-wise-problems-2022)

## Review scope

The library checks canonical URLs, identifiers, cross-platform aliases, employer membership and both directions of the company index. It checks link structure offline. Access depends on the destination platform. Candidate reports are self-reported and incomplete. The absence of a dated reference leaves recency unknown.

## Other sources reviewed

The following company repositories and newer alternatives had no reuse licence identified in the repository metadata checked. Public visibility and frequency labels alone do not establish permission to repackage the data.

- [liquidslr/leetcode-company-wise-problems](https://github.com/liquidslr/leetcode-company-wise-problems)
- [krishnadey30/LeetCode-Questions-CompanyWise](https://github.com/krishnadey30/LeetCode-Questions-CompanyWise)
- [snehasishroy/leetcode-companywise-interview-questions](https://github.com/snehasishroy/leetcode-companywise-interview-questions)
- [subhm2004/Leetcode-Company-wise-Questions-updated](https://github.com/subhm2004/Leetcode-Company-wise-Questions-updated)

Some community dashboards, including [LeetMap Pro](https://github.com/saitarrun/LeetMap-Pro), credit separate upstream company datasets. Reuse of those associations was unclear. Additional lists should come from authorized exports through the local importer.
