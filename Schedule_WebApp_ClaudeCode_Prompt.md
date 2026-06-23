# Prompt: CIT-U IE Dept Faculty Schedule Planner — Web App

Build a full-stack web application for the Industrial Engineering department to manage faculty schedules with live conflict detection. Multiple people (faculty + admin) will use this simultaneously from a shared link, so it needs a real backend with a shared database — not a local file.

## Stack (recommended, adjust if you have a better default)

- **Frontend:** React + Tailwind
- **Backend:** Node.js/Express or Python/FastAPI — your choice
- **Database:** PostgreSQL or SQLite (PostgreSQL preferred since multiple users write concurrently)
- **Deploy target:** should run locally first (`npm run dev` / equivalent), structured so it can later be deployed to a host (Vercel, Railway, Render, etc.)

## Core data model

**Faculty** (15 members, seed data):
Dr. Antoniette M. Almaden, Engr. Rey Ann E. Bande, Engr. Ella Marie Y. Barrioquinto, Engr. Bernadette Joy R. Bendijo, Engr. Mc Clyde Ann P. Boholst, Engr. Cheradee Ann M. Cabanlit, Engr. Kristan Ian D. Cabaña, Engr. Hanz R. Corbeta, Engr. Lynne Ivy Illaga, Engr. Erlyn Ivy O. Rago, Engr. Kirk Lile A. Ramirez, Engr. Yeore Clyde J. Retada, Engr. Aries M. Rivero, Engr. Donna Marie Rivero, Engr. Rose Gabrielle Sangre.

**Event** (one row per scheduled session):
- `id`
- `date` (actual date type, not separate month/day fields)
- `start_time`, `end_time` (time type, or store as minutes-since-midnight integers for easy comparison)
- `thesis_track` (enum: Design Project, Capstone, Feasibility Study, OJT, Systems, IRP)
- `activity_type` (enum: Consultation, RPF Defense, Final Defense, Revalida)
- `teacher_id` (FK to Faculty)
- `group_number` (1–5)
- `session_name` (free text, optional)
- `created_at`

**Conflict status** is *computed*, not stored — calculate it server-side whenever events are read or written (see logic below). Don't denormalize a stale "status" column into the database; derive it live.

## Pages / Views

1. **Calendar Dashboard** — month view, switch year/month. Shows all events as cards/blocks on their date. Conflicting events are visually flagged (red border/badge). Click a day to see all events that day.
2. **Consolidated View** — table/grid: 15 faculty as rows, days of the selected month as columns. Each cell shows event(s) as small chips: `time · track · group`. Hover/click for full detail. Conflicting cells highlighted red.
3. **Add/Edit Event form** — date picker, start/end time pickers (15-min or hourly increments), thesis track dropdown, activity type dropdown, teacher dropdown, group number dropdown (1–5), session name field. **Live conflict preview** before submitting: as soon as date+time+teacher (or date+time+group) are filled, show a green "No conflict" or red "Conflict with [existing event]" banner — call a `/api/check-conflict` endpoint on every change (debounced).
4. **Faculty Filter** — on both Calendar and Consolidated views, a dropdown to filter to one teacher's events only, or "All" to show everyone.

## Conflict detection logic (the part that's easy to get wrong)

Two events conflict when **all** of these are true:
- Same date
- Time ranges overlap using **strict** comparison: `eventA.start < eventB.end` AND `eventA.end > eventB.start`. This means back-to-back bookings (one ends exactly when the next starts) are **NOT** a conflict.
- Same teacher **OR** same group number (either match is enough to flag it — two different teachers can't double-book the same group, and one teacher can't be double-booked even across different groups)

Implement this as a real SQL query / array filter on the backend, not as a giant spreadsheet formula. Example (pseudocode):

```sql
SELECT * FROM events e2
WHERE e2.id != :this_event_id
  AND e2.date = :this_date
  AND e2.start_time < :this_end_time
  AND e2.end_time > :this_start_time
  AND (e2.teacher_id = :this_teacher_id OR e2.group_number = :this_group_number)
```

If this query returns any rows, the event is in conflict — return those conflicting rows to the frontend so it can show *which* event it clashes with, not just a generic "conflict" flag.

## API endpoints (minimum)

- `GET /api/faculty` — list all 15 teachers
- `GET /api/events?month=&year=&teacher_id=` — list events, optionally filtered
- `POST /api/events` — create event (reject or warn if conflicting — your call whether to hard-block or soft-warn)
- `PUT /api/events/:id` — edit event
- `DELETE /api/events/:id` — delete event
- `POST /api/check-conflict` — given a draft date/time/teacher/group (no id yet), return whether it conflicts and with what, for the live form preview

## Explicitly excluded

Do **not** build a separate student-facing "Group Booking" self-service form/page. Only faculty/admin add and edit events directly through the Add/Edit Event form above.

## Acceptance tests

- Same teacher, same date, overlapping time → conflict detected, shows which event it clashes with
- Same teacher, same date, back-to-back time (end = next start) → no conflict
- Different teacher, different group, same date+time → no conflict
- Same group (different teachers), overlapping time → conflict detected
- Faculty filter narrows both Calendar and Consolidated views correctly
- Creating an event with a live conflict shows the warning *before* submission, not just after
- Multiple browser tabs/users can add events and all see updates (refresh or polling/websocket — your choice of how live)
