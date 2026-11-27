# PBL Program Intelligence & Grant Reporting Assistant

A Next.js + TypeScript app that turns three months of synthetic PBL school data into a monthly review dashboard and a traceable grant report section. All data is synthetic.

## Run it
```bash
npm install
npm run dev        # http://localhost:3000  (seeds the data first)
npm test           # unit tests, including a reconciliation check against the grant file
npm run build && npm start   # production mode
```
Needs Node 18.18 or newer. No database or API key is required.

## What it does
- **Program review (/)**: filters for month, district, block, grade and subject; KPI cards with month-over-month movement; a 3-month trend; best and worst districts and blocks, each with a plain-English reason; a structured review-meeting summary (achievements, changes, risks, priorities, discussion points).
- **Grant reports (/grants)**: choose a grant and month; see computed facts with their source, finance by budget line, milestones, linked evidence images, and a report preview where each sentence is tagged with the facts it uses. "Copy report text" and "Print or save as PDF" give a copy-ready export.

## Architecture
```
scripts/seed.ts   CSVs -> validated, normalized data/generated/db.json
lib/data.ts       loads the data (the only file that touches storage)
lib/metrics.ts    pure KPI maths, ranking, review summary
lib/risk.ts       thresholds + classify() + explain()
lib/grants.ts     grant facts, finance, reconciliation, rule-based report writer
app/              server-rendered pages; filters are plain GET forms (URL = state)
```
Metrics and risk code never import UI code, so they are easy to test and change.

## Data model
`schools` has one row per school per month: month, code, name, district, block, conducted, evidence, enrollment for Classes 6/7/8, and attendance for each class and subject (6 values). `finance`, `perf` and `media` hold the three grant CSVs as given. The CSVs live in `data/`.

## Risk logic
On Track >= 75%, Behind 60 to <75, At Risk 35 to <60, Critical < 35 (edit `lib/risk.ts`). Participation, evidence and attendance are each classified. A geography's **overall** score is the simple average of the three rates. `explain()` says how many points are needed to reach the next level.

## Assumptions
1. **Attendance rate** = attended / (enrollment x 2 sessions per student), matching the source data's own derived rate (the totals add Science and Math attendance for 3 classes while enrollment is counted once, so dividing by enrollment alone can exceed 100%). With a grade or subject filter the same rule is applied to the selected sessions only.
2. **Evidence rate** = schools with evidence / all schools (same as the grant file). Evidence is never "Yes" where PBL was not conducted.
3. All schools count in every denominator, so a school that did not run PBL lowers participation, evidence and attendance. Schools that teach only one subject or class are capped on the attendance rate; this is a known limitation of the source formula.
4. Enrollment is identical in all three months, so it shows no movement.
5. Blocks and districts with fewer than 3 schools are not ranked.
6. Grant numbers are recomputed from the monthly CSVs for the covered districts and checked against the grant file (all 9 grant-months match).
7. Media is shown for the grant and month where the index lists it; some months have none.

## AI approach
The report writer is a **rule-based generator** (`lib/grants.ts`): deterministic calculations -> structured facts -> templated sentences, each tagged with fact IDs. There is no runtime AI, so everything works with AI disabled. To add an LLM, send only the facts list (never raw rows), then reject any output containing a number that is not in the facts and fall back to the template.

## Limitations
No login, no writes, no persistence of actions. Data is loaded from a JSON file in memory (fine for ~7,000 rows). No charts library; the trend uses simple bars. Action tracking (owner, due date, status) is not built.

## Production notes and future work
Replace `lib/data.ts` with a Postgres or MongoDB repository and index month, district, block. Add authentication and role-based access, caching of monthly aggregates, an import job with validation reports, audit logs for generated reports, an LLM writer with the fact-validation guard above, PDF/DOCX export, and recommended actions with owners and due dates.
