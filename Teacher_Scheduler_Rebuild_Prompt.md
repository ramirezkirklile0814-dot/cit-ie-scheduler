# Prompt: Build a CIT-U IE Department Faculty Schedule Planner (Excel)

Build a multi-sheet Excel workbook (.xlsx) for the Industrial Engineering department to manage faculty schedules and student thesis-group bookings, with live conflict detection. Use openpyxl. This is a from-scratch rebuild — follow the spec and the "Known Pitfalls" section exactly, since several formula approaches silently fail in LibreOffice/Excel and were already debugged once.

## Sheets required

1. **Dashboard** — MS-Calendar-style month grid (year + month selector), settings (teacher name, year), an "Add New Meeting" panel with live conflict preview, legend, month quick-nav links.
2. **Consolidated** — MS-Teams-style grid: 15 faculty members as rows, days 1–31 as columns, pulling live from `_Events`. Each cell shows `time · thesis track · group · teacher` (omit teacher when a faculty filter is active). Conflict cells show `⛔` in red; OK cells show `●` color-coded by thesis track.
3. **Jan–Dec (12 tabs)** — Same MS-Calendar grid layout as Dashboard, one per month. **Each month tab must have a Faculty Filter dropdown** (cell C3): blank = show all teachers' events with names visible; selecting a teacher = show only that teacher's events (name omitted since it's implied).
4. **Group Booking** — 5-step guided form for students: Group Number (1–5) → Activity Type → Thesis Track → Date (Month/Day/Year dropdowns) → Start/End Time dropdowns → Teacher dropdown → live conflict checker (3 layers: time-order validity, teacher conflict, group conflict) → existing-bookings table for the selected group.
5. **_Teachers** (hidden helper) — lookup lists for named ranges: `TeachersList` (15 names, alphabetical by last name), `TimeSlots` (24 hourly slots, 12:00 AM–11:00 PM), `DaysList` (1–31), `MonthsList` (January–December), `YearsList` (2024–2030), `ActivitiesList` (4 items: Consultation, RPF Defense, Final Defense, Revalida), `GroupsList` (Group 1–5), `ThesisTrackList` (6 items: Design Project, Capstone, Feasibility Study, OJT, Systems, IRP — **do not include "Thesis" itself as an option**).
6. **_Events** (data store) — see column spec below.

## Faculty list (sort alphabetically by last name)

Dr. Antoniette M. Almaden, Engr. Rey Ann E. Bande, Engr. Ella Marie Y. Barrioquinto, Engr. Bernadette Joy R. Bendijo, Engr. Mc Clyde Ann P. Boholst, Engr. Cheradee Ann M. Cabanlit, Engr. Kristan Ian D. Cabaña, Engr. Hanz R. Corbeta, Engr. Lynne Ivy Illaga, Engr. Erlyn Ivy O. Rago, Engr. Kirk Lile A. Ramirez, Engr. Yeore Clyde J. Retada, Engr. Aries M. Rivero, Engr. Donna Marie Rivero, Engr. Rose Gabrielle Sangre.

## `_Events` column spec

| Col | Name | Type | Notes |
|---|---|---|---|
| A | # | formula | row counter, blank if row empty |
| B | Date (auto) | formula | `=IF(OR(I="",J=""),"",DATE(Dashboard!F4,MATCH(I,MonthsList,0),J))`, format `MMM DD, YYYY` |
| C | Start Time | dropdown | `TimeSlots` |
| D | End Time | dropdown | `TimeSlots` |
| E | Thesis Track / Session | dropdown | `ThesisTrackList` |
| F | Type | dropdown | `ActivitiesList` |
| G | Teacher | dropdown | `TeachersList` |
| H | Status | formula | `OK` / `CONFLICT` — see conflict logic below |
| I | Month ▼ | dropdown | `MonthsList` |
| J | Day ▼ | dropdown | `DaysList` |
| K | Date Key | formula | `=TEXT(B,"YYYYMMDD")&"_"&COUNTIF($B$2:B,B)` — Nth event on this date, any teacher |
| L | Teacher+Date Key | formula | `=TEXT(B,"YYYYMMDD")&"_"&G&"_"&COUNTIFS($B$2:B,B,$G$2:G,G)` |
| M | Group | dropdown | `GroupsList` |
| N | Group+Date Key | formula | same pattern, keyed on group |
| O | Group Occ. Key | formula | `=M&"_"&COUNTIFS($M$2:M,M)` |

Calendar cells (Dashboard, Consolidated, month tabs) look up events via `MATCH` on these key columns + `INDEX` into the display columns — never use `AGGREGATE` (see pitfalls).

## Conflict logic (the part that's easy to get wrong)

A row is `CONFLICT` when **another row** has:
- the **same month** (col I, text match) **and same day** (col J, number match) — *do not compare col B directly, even though it looks like the obvious choice*
- a **time overlap**: `other_start < this_end` AND `other_end > this_start`, using `MATCH(time, TimeSlots, 0)` position for ordering, with **strict** `<` / `>` so back-to-back bookings (end = next start) are NOT a conflict
- **same teacher OR same group**

```
=IF(OR(I2="",J2="",C2="",D2=""),"",IF(SUMPRODUCT(
  (I$2:I$101=I2)*(J$2:J$101=J2)*
  (ROW(I$2:I$101)<>ROW(I2))*
  (I$2:I$101<>"")*(J$2:J$101<>"")*
  (IFERROR(MATCH(C$2:C$101,_Teachers!$C$2:$C$25,0),0)>0)*
  (IFERROR(MATCH(D$2:D$101,_Teachers!$C$2:$C$25,0),0)>0)*
  (IFERROR(MATCH(C$2:C$101,_Teachers!$C$2:$C$25,0),0)<IFERROR(MATCH(D2,_Teachers!$C$2:$C$25,0),0))*
  (IFERROR(MATCH(D$2:D$101,_Teachers!$C$2:$C$25,0),0)>IFERROR(MATCH(C2,_Teachers!$C$2:$C$25,0),0))*
  (1-(1-(G$2:G$101=G2))*(1-(M$2:M$101=M2)))
)>0,"CONFLICT","OK"))
```

## Known pitfalls — avoid repeating these bugs

1. **Never use `AGGREGATE()` for array lookups.** It silently fails (returns blank, no error) in LibreOffice when used inside `INDEX(...,AGGREGATE(15,6,...))`. Use a **helper key column** (`TEXT(date,"YYYYMMDD")&"_"&occurrence_number`) + plain `MATCH`/`INDEX` instead. This is why cols K, L, N, O exist.
2. **Never use `MIN(1, a+b)` inside `SUMPRODUCT`** to cap an OR condition at 1. `MIN()` is not reliably array-aware inside `SUMPRODUCT` and will silently collapse the whole product to 0 even when a real match exists. Use the arithmetic OR identity instead: `1-(1-a)*(1-b)`.
3. **Never compare date columns directly with `=` or `TEXT(...)=TEXT(...)`** when one side might be a formula result and the other a stored `datetime` value (or vice versa) — type mismatches cause silent `FALSE` results. Compare the **raw month name (text) and day number (integer)** that the user actually picked from dropdowns instead of re-deriving and comparing the computed date.
4. **Always uppercase function names** before saving (`aggregate(` → `AGGREGATE(`, etc.) — openpyxl does not case-correct formulas, and LibreOffice's recalculation engine treats lowercase function names as unknown (`#NAME?`).
5. **When building Consolidated/calendar display strings with string concatenation across many nested `IF`s**, verify parenthesis balance programmatically before saving (count `(` vs `)` character by character) — a single unbalanced paren across thousands of generated formulas is easy to introduce silently and produces `#VALUE!` everywhere.
6. **After any formula rebuild, always recalculate with LibreOffice headless and check `total_errors == 0`** before considering the task done. Then **additionally** write a real test case directly into the data (e.g., two rows with identical teacher/date/time) and confirm the conflict actually fires — a clean recalc with 0 errors does NOT prove the business logic is correct, only that the formulas are syntactically valid.
7. When unmerging cells with openpyxl before rewriting them, you may hit `AttributeError: 'MergedCell' object attribute 'value' is read-only` — fix by saving and reloading the workbook between the unmerge and the rewrite, not in the same pass.
8. Large per-cell conditional-formatting rules (thousands of individual `FormulaRule`s, one per grid cell) can cause the save step to time out. Apply CF rules to **entire ranges at once** instead of cell-by-cell wherever the highlight logic is identical (e.g., one rule for the whole Consolidated data range rather than one per teacher/day/slot).

## Acceptance tests (run all of these before delivering)

- [ ] Two events, same teacher, same month+day, overlapping times → `CONFLICT`
- [ ] Two events, same teacher, same month+day, **adjacent** times (end of one = start of next) → `OK`
- [ ] Two events, different teachers, different groups, same month+day+time → `OK`
- [ ] Two events, same date, different times, no overlap → `OK`
- [ ] Two events, same group (different teachers), overlapping time → `CONFLICT`
- [ ] Selecting a Faculty Filter on a month tab shows only that teacher's events, others disappear
- [ ] Clearing the Faculty Filter shows all teachers again, with each event labeled by teacher name
- [ ] Full-workbook LibreOffice recalculation reports `0` errors
