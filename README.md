# CIT-U IE Faculty Scheduler

Full-stack web app for the Industrial Engineering Department to manage faculty schedules with live conflict detection.

## Stack
- **Frontend:** React 18 + Tailwind CSS + Vite
- **Backend:** Node.js + Express
- **Database:** SQLite (WASM-based, no installation required)

## First-time setup

```bash
cd cit-ie-scheduler
npm run setup       # installs all backend + frontend deps
```

## Running locally

```bash
npm run dev         # starts both servers concurrently
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001

Or run separately:

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

## Features

| Feature | Details |
|---------|---------|
| Calendar view | Month grid, click any day for event detail panel |
| Consolidated view | 15 faculty × days-of-month grid, scrollable |
| Add/Edit form | Date, time, track, activity, teacher, group pickers |
| Live conflict check | Fires as you type — shows which event clashes before you save |
| Faculty filter | Narrows both views to one teacher |
| Auto-refresh | Polls every 30 s + refetches on window focus (multi-tab safe) |

## Conflict rules
Two events conflict when **all three** conditions hold:
1. Same date
2. Time ranges overlap (strict: back-to-back is **not** a conflict)
3. Same teacher **or** same group number

## Thesis tracks
`Design Project` · `Capstone` · `Feasibility Study` · `OJT` · `Systems` · `IRP`

## Activity types
`Consultation` · `RPF Defense` · `Final Defense` · `Revalida`

## API
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/faculty` | All 15 faculty members |
| GET | `/api/events?month=&year=&teacher_id=` | Events (filtered) |
| POST | `/api/events` | Create event |
| PUT | `/api/events/:id` | Update event |
| DELETE | `/api/events/:id` | Delete event |
| POST | `/api/check-conflict` | Live conflict preview |
