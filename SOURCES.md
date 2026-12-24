# Source decisions

Data reviewed on 24 December 2026. Shortlist uses problem titles, IDs, URLs, difficulty, topic tags, premium flags and numeric company links. Original publishers retain their marks and content. All practice takes place through outbound links. The pipeline consumes versioned community releases. It makes no authenticated requests and imports no solutions.

## Included snapshots

- [Aman Anand](https://www.kaggle.com/datasets/yekahaaagayeham/leet-code-companies-wise-question) · CC0-1.0 · 2025-12-15. One public company CSV. Normalize the problem links, company and score. Exclude the source’s internal question numbers.
- [Krishna Yadu](https://www.kaggle.com/datasets/krishnayadav456wrsty/leetcode-3-9k-problems) · MIT · 2026-06-28. Use only catalog metadata from problems.csv. Its extra company_frequency file is topic-level and cannot support company-question links.
- [Huan Xu ](https://github.com/hxu296/leetcode-company-wise-problems-2022) · MIT · 2022-05. The author credits the Fishercoder problem list. Use the association CSV and skip ten broken count fields. May 2022 is the documented snapshot month, irrespective of later repository maintenance.
- [Doocs contributors](https://github.com/doocs/leetcode) · CC-BY-SA-4.0 · 2026-12-24. Use public problem directory names and IDs only. The title-to-slug mapping is adapted for ID lookup. The normalized mapping and script are included.

See the licence text in [credits](public/sources.txt), hashes and commit pins in [the registry](scripts/sources.json), and the exact record checks in [the ingestion report](reports/ingest.json).

## Other sources reviewed

The following company repositories and newer alternatives had no reuse licence identified in the repository metadata checked. Public visibility and frequency labels alone do not establish permission to repackage the data.

- [liquidslr/leetcode-company-wise-problems](https://github.com/liquidslr/leetcode-company-wise-problems)
- [krishnadey30/LeetCode-Questions-CompanyWise](https://github.com/krishnadey30/LeetCode-Questions-CompanyWise)
- [snehasishroy/leetcode-companywise-interview-questions](https://github.com/snehasishroy/leetcode-companywise-interview-questions)
- [subhm2004/Leetcode-Company-wise-Questions-updated](https://github.com/subhm2004/Leetcode-Company-wise-Questions-updated)

Some community dashboards, including [LeetMap Pro](https://github.com/saitarrun/LeetMap-Pro), credit separate upstream company datasets. Reuse of those associations was unclear. Additional lists should come from authorized exports through the local importer.
