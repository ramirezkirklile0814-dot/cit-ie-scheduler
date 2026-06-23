# Prompt: Build a CIT-U IE Dept Faculty Schedule Planner (Excel)

Build a multi-sheet .xlsx with openpyxl for an IE department: faculty schedules + student thesis-group bookings, with live conflict detection. Follow this spec and the pitfalls exactly — several formula approaches silently fail in LibreOffice/Excel and were already debugged once.

## Sheets

1. **Dashboard** — MS-Calendar month grid (year/month selector), settings, "Add Meeting" panel with live conflict preview, legend, month nav.
2. **Consolidated** — MS-Teams grid: 15 faculty rows × days 1–31 cols, pulling from `_Events`. Cells show `time · track · group · teacher` (omit teacher if faculty filter active). Conflicts show `⛔` red; OK shows `●` colored by thesis track.
3. **Jan–Dec (12 tabs)** — Same MS-Calendar grid. Each tab has a **Faculty Filter dropdown** (cell C3): blank = show all teachers (names visible); pick one = filter to that teacher (name omitted, implied).
4. **Group Booking** — 5-step student form: Group (1–5) → Activity Type → Thesis Track → Date (Month/Day/Year dropdowns) → Start/End Time → Teacher → live 3-layer conflict check (time-order, teacher, group) → existing-bookings table for the group.
5. **_Teachers** (hidden) — named ranges: `TeachersList` (15 names, sorted by last name), `TimeSlots` (24 hourly slots), `DaysList` (1–31), `MonthsList` (Jan–Dec), `YearsList` (2024–2030), `ActivitiesList` (Consultation, RPF Defense, Final Defense, Revalida), `GroupsList` (Group 1–5), `ThesisTrackList` (Design Project, Capstone, Feasibility Study, OJT, Systems, IRP — no "Thesis" itself).
6. **_Events** (data store) — see column spec.

## Faculty (sort by last name)

Dr. Antoniette M. Almaden, Engr. Rey Ann E. Bande, Engr. Ella Marie Y. Barrioquinto, Engr. Bernadette Joy R. Bendijo, Engr. Mc Clyde Ann P. Boholst, Engr. Cheradee Ann M. Cabanlit, Engr. Kristan Ian D. Cabaña, Engr. Hanz R. Corbeta, Engr. Lynne Ivy Illaga, Engr. Erlyn Ivy O. Rago, Engr. Kirk Lile A. Ramirez, Engr. Yeore Clyde J. Retada, Engr. Aries M. Rivero, Engr. Donna Marie Rivero, Engr. Rose Gabrielle Sangre.

## `_Events` columns

A=row#(formula) · B=Date auto `=IF(OR(I="",J=""),"",DATE(Dashboard!F4,MATCH(I,MonthsList,0),J))` fmt `MMM DD, YYYY` · C=Start(dropdown TimeSlots) · D=End(dropdown TimeSlots) · E=ThesisTrack(dropdown) · F=Type(dropdown ActivitiesList) · G=Teacher(dropdown) · H=Status(formula, see below) · I=Month▼ · J=Day▼ · K=DateKey `=TEXT(B,"YYYYMMDD")&"_"&COUNTIF($B$2:B,B)` · L=Teacher+DateKey (same + `&G&`) · M=Group(dropdown) · N=Group+DateKey · O=GroupOccKey `=M&"_"&COUNTIFS($M$2:M,M)`.

Calendar lookups: `MATCH` on K/L/N keys + `INDEX` — **never `AGGREGATE`** (see pitfalls).

## Conflict formula (H column)

CONFLICT when another row has: same month(I, text) + same day(J, number) — *not* col B directly — AND time overlap (`other_start<this_end` AND `other_end>this_start`, strict, via `MATCH` position in TimeSlots, so back-to-back is OK) AND same teacher OR same group:

```
=IF(OR(I2="",J2="",C2="",D2=""),"",IF(SUMPRODUCT(
  (I$2:I$101=I2)*(J$2:J$101=J2)*(ROW(I$2:I$101)<>ROW(I2))*
  (I$2:I$101<>"")*(J$2:J$101<>"")*
  (IFERROR(MATCH(C$2:C$101,_Teachers!$C$2:$C$25,0),0)>0)*
  (IFERROR(MATCH(D$2:D$101,_Teachers!$C$2:$C$25,0),0)>0)*
  (IFERROR(MATCH(C$2:C$101,_Teachers!$C$2:$C$25,0),0)<IFERROR(MATCH(D2,_Teachers!$C$2:$C$25,0),0))*
  (IFERROR(MATCH(D$2:D$101,_Teachers!$C$2:$C$25,0),0)>IFERROR(MATCH(C2,_Teachers!$C$2:$C$25,0),0))*
  (1-(1-(G$2:G$101=G2))*(1-(M$2:M$101=M2)))
)>0,"CONFLICT","OK"))
```

## Pitfalls — don't repeat these

1. **Never `AGGREGATE()`** for lookups — silently returns blank in LibreOffice. Use helper key cols (K/L/N/O) + `MATCH`/`INDEX`.
2. **Never `MIN(1,a+b)` inside `SUMPRODUCT`** for OR — not array-safe, silently zeros out real matches. Use `1-(1-a)*(1-b)`.
3. **Never compare date cols directly** (`=` or `TEXT()=TEXT()`) when one side is a formula result and other is stored `datetime` — type mismatch = silent `FALSE`. Compare raw **month text + day integer** the user picked instead.
4. **Uppercase all function names** before saving — openpyxl won't, and LibreOffice treats lowercase as `#NAME?`.
5. **Verify parenthesis balance programmatically** when generating nested-IF display strings in bulk — one unbalanced paren across thousands of cells → `#VALUE!` everywhere.
6. **Zero recalc errors ≠ correct logic.** Always also inject a real test row (duplicate teacher/date/time) and confirm CONFLICT actually fires.
7. Unmerging cells then immediately rewriting in the same openpyxl pass throws `MergedCell value is read-only` — save + reload between unmerge and rewrite.
8. Thousands of per-cell `FormulaRule`s can time out the save — apply CF to whole ranges at once, not cell-by-cell.

## Acceptance tests

- Same teacher, same day, overlapping time → CONFLICT
- Same teacher, same day, adjacent time (end=next start) → OK
- Different teacher+group, same day+time → OK
- Same date, non-overlapping time → OK
- Same group (diff teachers), overlapping time → CONFLICT
- Faculty filter set → only that teacher's events show
- Faculty filter cleared → all teachers show, names visible
- Full recalc → 0 errors
