const { Pool } = require('pg');

const dbUrl = process.env.DATABASE_URL || '';
const pool = new Pool({
  connectionString: dbUrl,
  // Enable SSL for production or any cloud database URL (Neon, Supabase, etc.)
  ssl: (process.env.NODE_ENV === 'production' || dbUrl.includes('neon.tech') || dbUrl.includes('sslmode=require'))
    ? { rejectUnauthorized: false }
    : false,
});

// last_name/first_name drive alphabetical-by-surname sorting across the app
const FACULTY_SEED = [
  { name: 'Dr. Antoniette M. Almaden', last_name: 'Almaden', first_name: 'Antoniette' },
  { name: 'Engr. Rey Ann E. Bande', last_name: 'Bande', first_name: 'Rey Ann' },
  { name: 'Engr. Ella Marie Y. Barrioquinto', last_name: 'Barrioquinto', first_name: 'Ella Marie' },
  { name: 'Engr. Bernadette Joy R. Bendijo', last_name: 'Bendijo', first_name: 'Bernadette Joy' },
  { name: 'Engr. Mc Clyde Ann P. Boholst', last_name: 'Boholst', first_name: 'Mc Clyde Ann' },
  { name: 'Engr. Cheradee Ann M. Cabanlit', last_name: 'Cabanlit', first_name: 'Cheradee Ann' },
  { name: 'Engr. Kristan Ian D. Cabaña', last_name: 'Cabaña', first_name: 'Kristan Ian' },
  { name: 'Engr. Hanz R. Corbeta', last_name: 'Corbeta', first_name: 'Hanz' },
  { name: 'Engr. Lynne Ivy Illaga', last_name: 'Illaga', first_name: 'Lynne Ivy' },
  { name: 'Engr. Erlyn Ivy O. Rago', last_name: 'Rago', first_name: 'Erlyn Ivy' },
  { name: 'Engr. Kirk Lile A. Ramirez', last_name: 'Ramirez', first_name: 'Kirk Lile' },
  { name: 'Engr. Yeore Clyde J. Retada', last_name: 'Retada', first_name: 'Yeore Clyde' },
  { name: 'Engr. Aries M. Rivero', last_name: 'Rivero', first_name: 'Aries' },
  { name: 'Dr. Donna Marie Rivero', last_name: 'Rivero', first_name: 'Donna Marie' },
  { name: 'Engr. Rose Gabrielle Sangre', last_name: 'Sangre', first_name: 'Rose Gabrielle' },
];

const CONSULTATION_TYPES = ['Consultation', 'Editing'];
const CONSULTATION_WINDOW_START = 8 * 60; // 08:00
const CONSULTATION_WINDOW_END = 22 * 60; // 22:00

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS faculty (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS events (
      id SERIAL PRIMARY KEY,
      date TEXT NOT NULL,
      start_time INTEGER NOT NULL,
      end_time INTEGER NOT NULL,
      thesis_track TEXT NOT NULL
        CHECK(thesis_track IN ('Capstone','Design Project','Feasibility Study','IRP','OJT','Systems')),
      activity_type TEXT NOT NULL
        CHECK(activity_type IN ('Consultation','Editing','RPF Defense','Final Defense','Revalida')),
      teacher_id INTEGER NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
      group_number INTEGER NOT NULL CHECK(group_number BETWEEN 1 AND 5),
      session_name TEXT,
      notes TEXT,
      status TEXT CHECK(status IN ('Done','No Show')),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CHECK(start_time < end_time)
    );

    CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);
    CREATE INDEX IF NOT EXISTS idx_events_teacher ON events(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_events_date_teacher ON events(date, teacher_id);

    -- One official weekly meeting block per Thesis Track, used to bound Editing sessions
    CREATE TABLE IF NOT EXISTS class_schedule (
      thesis_track TEXT PRIMARY KEY
        CHECK(thesis_track IN ('Capstone','Design Project','Feasibility Study','IRP','OJT','Systems')),
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
      start_time INTEGER NOT NULL,
      end_time INTEGER NOT NULL,
      CHECK(start_time < end_time)
    );
  `);

  // Additive migrations for databases created before these columns existed
  await pool.query(`ALTER TABLE faculty ADD COLUMN IF NOT EXISTS last_name TEXT`);
  await pool.query(`ALTER TABLE faculty ADD COLUMN IF NOT EXISTS first_name TEXT`);
  await pool.query(`ALTER TABLE events ADD COLUMN IF NOT EXISTS notes TEXT`);
  await pool.query(`ALTER TABLE events ADD COLUMN IF NOT EXISTS status TEXT`);

  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE events ADD CONSTRAINT events_status_check CHECK(status IN ('Done','No Show'));
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `);
  await pool.query(`ALTER TABLE events DROP CONSTRAINT IF EXISTS events_activity_type_check`);
  await pool.query(`
    ALTER TABLE events ADD CONSTRAINT events_activity_type_check
      CHECK(activity_type IN ('Consultation','Editing','RPF Defense','Final Defense','Revalida'))
  `);

  const { rows } = await pool.query('SELECT COUNT(*) AS count FROM faculty');
  if (Number(rows[0].count) === 0) {
    for (const f of FACULTY_SEED) {
      await pool.query(
        'INSERT INTO faculty (name, last_name, first_name) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
        [f.name, f.last_name, f.first_name]
      );
    }
    console.log('Faculty seed data inserted.');
  } else {
    // Backfill last_name/first_name + fix Donna Marie Rivero's title on pre-existing rows.
    // Matches on both name parts since two faculty share the "Rivero" surname.
    for (const f of FACULTY_SEED) {
      await pool.query(
        `UPDATE faculty SET last_name = $2, first_name = $3
         WHERE last_name IS NULL AND name ILIKE '%' || $1 || '%' AND name ILIKE '%' || $4 || '%'`,
        [f.last_name, f.last_name, f.first_name, f.first_name]
      );
    }
    await pool.query(
      `UPDATE faculty SET name = 'Dr. Donna Marie Rivero'
       WHERE name = 'Engr. Donna Marie Rivero'`
    );
  }

  console.log('Database ready.');
}

function minutesToTime(minutes) {
  if (minutes == null) return '';
  const h = Math.floor(minutes / 60).toString().padStart(2, '0');
  const m = (minutes % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function formatEvent(event) {
  return {
    ...event,
    start_time: Number(event.start_time),
    end_time: Number(event.end_time),
    start_time_str: minutesToTime(Number(event.start_time)),
    end_time_str: minutesToTime(Number(event.end_time)),
  };
}

async function findConflicts(date, startTime, endTime, teacherId, groupNumber, excludeId) {
  let sql = `
    SELECT e.*, f.name AS teacher_name
    FROM events e
    JOIN faculty f ON e.teacher_id = f.id
    WHERE e.date = $1
      AND e.start_time < $2
      AND e.end_time > $3
      AND (e.teacher_id = $4 OR e.group_number = $5)
  `;
  const params = [date, endTime, startTime, teacherId, groupNumber];

  if (excludeId != null) {
    sql += ` AND e.id != $6`;
    params.push(excludeId);
  }

  const { rows } = await pool.query(sql, params);
  return rows.map(formatEvent);
}

const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function dateToDayOfWeek(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

// Consultation: flexible, but must fall within the 8:00 AM - 10:00 PM window.
// Editing: fixed to the Thesis Track's official class hours (see class_schedule).
async function checkTimeWindow(activityType, thesisTrack, date, startTime, endTime) {
  if (activityType === 'Consultation') {
    if (startTime < CONSULTATION_WINDOW_START || endTime > CONSULTATION_WINDOW_END) {
      return 'Consultation sessions must be scheduled between 8:00 AM and 10:00 PM.';
    }
    return null;
  }

  if (activityType === 'Editing') {
    const { rows } = await pool.query(
      'SELECT day_of_week, start_time, end_time FROM class_schedule WHERE thesis_track = $1',
      [thesisTrack]
    );
    if (!rows.length) {
      return `No class schedule is set up for ${thesisTrack} yet. Set its official class hours in Class Schedule settings before booking an Editing session.`;
    }
    const cls = rows[0];
    if (dateToDayOfWeek(date) !== cls.day_of_week) {
      return `Editing sessions for ${thesisTrack} can only be booked on ${DOW_NAMES[cls.day_of_week]}s (the class's scheduled day).`;
    }
    if (startTime < cls.start_time || endTime > cls.end_time) {
      return `Editing sessions for ${thesisTrack} must fall within the class's scheduled hours (${minutesToTime(cls.start_time)}–${minutesToTime(cls.end_time)}).`;
    }
    return null;
  }

  return null;
}

// A group/student may book at most one Consultation and one Editing session
// with a given teacher per calendar week (Mon-Sun).
async function checkWeeklyTypeLimit(date, activityType, teacherId, groupNumber, excludeId) {
  if (!CONSULTATION_TYPES.includes(activityType)) return null;

  let sql = `
    SELECT id, activity_type FROM events
    WHERE teacher_id = $1 AND group_number = $2
      AND activity_type IN ('Consultation','Editing')
      AND date_trunc('week', date::date) = date_trunc('week', $3::date)
  `;
  const params = [teacherId, groupNumber, date];

  if (excludeId != null) {
    sql += ` AND id != $4`;
    params.push(excludeId);
  }

  const { rows } = await pool.query(sql, params);

  if (rows.some(r => r.activity_type === activityType)) {
    return `This group already has a ${activityType} session scheduled this week. Only one Consultation and one Editing session are allowed per week.`;
  }
  if (rows.length >= 2) {
    return 'This group has already reached the limit of 2 consultation/editing sessions this week.';
  }
  return null;
}

// Any new event (whatever its own activity_type) is blocked if it overlaps, by
// instructor + weekday + time, with an existing Editing-type event for that same
// instructor — even on a different calendar date, as long as the weekday matches.
// Editing entries are the only ones that create this recurring-weekday block;
// no other activity_type participates on either side of this check.
async function checkEditingBlockConflict(teacherId, date, startTime, endTime, excludeId) {
  let sql = `
    SELECT e.*, f.name AS teacher_name
    FROM events e
    JOIN faculty f ON e.teacher_id = f.id
    WHERE e.teacher_id = $1
      AND e.activity_type = 'Editing'
      AND EXTRACT(DOW FROM e.date::date) = $2
      AND e.start_time < $3
      AND e.end_time > $4
  `;
  const params = [teacherId, dateToDayOfWeek(date), endTime, startTime];

  if (excludeId != null) {
    sql += ` AND e.id != $5`;
    params.push(excludeId);
  }

  const { rows } = await pool.query(sql, params);
  return rows.map(formatEvent);
}

function sessionHasStarted(date, startTime) {
  const [y, m, d] = date.split('-').map(Number);
  const sessionStart = new Date(y, m - 1, d, Math.floor(startTime / 60), startTime % 60);
  return new Date() >= sessionStart;
}

const THESIS_TRACKS = ['Capstone', 'Design Project', 'Feasibility Study', 'IRP', 'OJT', 'Systems'];

async function getClassSchedule() {
  const { rows } = await pool.query('SELECT thesis_track, day_of_week, start_time, end_time FROM class_schedule');
  const byTrack = Object.fromEntries(rows.map(r => [r.thesis_track, r]));
  return THESIS_TRACKS.map(track => byTrack[track] || {
    thesis_track: track, day_of_week: null, start_time: null, end_time: null,
  });
}

async function upsertClassSchedule(thesisTrack, dayOfWeek, startTime, endTime) {
  const { rows } = await pool.query(
    `INSERT INTO class_schedule (thesis_track, day_of_week, start_time, end_time)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (thesis_track) DO UPDATE SET day_of_week = $2, start_time = $3, end_time = $4
     RETURNING thesis_track, day_of_week, start_time, end_time`,
    [thesisTrack, dayOfWeek, startTime, endTime]
  );
  return rows[0];
}

async function deleteClassSchedule(thesisTrack) {
  await pool.query('DELETE FROM class_schedule WHERE thesis_track = $1', [thesisTrack]);
}

module.exports = {
  pool, initDb, findConflicts, formatEvent, minutesToTime,
  checkTimeWindow, checkWeeklyTypeLimit, checkEditingBlockConflict, sessionHasStarted,
  getClassSchedule, upsertClassSchedule, deleteClassSchedule,
  CONSULTATION_TYPES, THESIS_TRACKS, DOW_NAMES,
};
