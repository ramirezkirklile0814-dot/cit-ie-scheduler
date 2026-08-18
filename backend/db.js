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
const THESIS_TRACKS = ['Capstone', 'Design Project', 'Feasibility Study', 'IRP', 'OJT', 'Systems'];
const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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
      group_number TEXT NOT NULL,
      session_name TEXT,
      notes TEXT,
      status TEXT CHECK(status IN ('Done','No Show')),
      approval_status TEXT NOT NULL DEFAULT 'Not Approved' CHECK(approval_status IN ('Approved','Not Approved')),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CHECK(start_time < end_time)
    );

    CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);
    CREATE INDEX IF NOT EXISTS idx_events_teacher ON events(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_events_date_teacher ON events(date, teacher_id);
  `);

  // Additive migrations for databases created before these columns existed
  await pool.query(`ALTER TABLE faculty ADD COLUMN IF NOT EXISTS last_name TEXT`);
  await pool.query(`ALTER TABLE faculty ADD COLUMN IF NOT EXISTS first_name TEXT`);
  // Email notifications were tried and dropped in favor of an in-app approval status instead.
  await pool.query(`ALTER TABLE faculty DROP COLUMN IF EXISTS email`);
  await pool.query(`ALTER TABLE events ADD COLUMN IF NOT EXISTS notes TEXT`);
  await pool.query(`ALTER TABLE events ADD COLUMN IF NOT EXISTS status TEXT`);
  await pool.query(`ALTER TABLE events ADD COLUMN IF NOT EXISTS approval_status TEXT DEFAULT 'Not Approved'`);
  await pool.query(`UPDATE events SET approval_status = 'Not Approved' WHERE approval_status IS NULL`);
  await pool.query(`ALTER TABLE events ALTER COLUMN approval_status SET NOT NULL`);
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE events ADD CONSTRAINT events_approval_status_check CHECK(approval_status IN ('Approved','Not Approved'));
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `);

  // group_number used to be an INTEGER capped 1-5; it's now a generated
  // [TrackInitial][AdviserInitials][sequence] code (e.g. "CKLAR1") with no cap.
  await pool.query(`ALTER TABLE events DROP CONSTRAINT IF EXISTS events_group_number_check`);
  await pool.query(`ALTER TABLE events ALTER COLUMN group_number TYPE TEXT USING group_number::TEXT`);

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

  // class_schedule used to be one row per Thesis Track (no instructor, no date range).
  // It's now instructor-scoped with a start/end date, and also serves as the source
  // for the recurring editing-block conflict check. Old-shape rows can't be reconciled
  // automatically (no instructor to attribute them to), so they're preserved aside
  // rather than dropped.
  const { rows: hasTeacherCol } = await pool.query(`
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'class_schedule' AND column_name = 'teacher_id'
  `);
  if (!hasTeacherCol.length) {
    await pool.query(`ALTER TABLE IF EXISTS class_schedule RENAME TO class_schedule_legacy`);
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS class_schedule (
      id SERIAL PRIMARY KEY,
      teacher_id INTEGER NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
      thesis_track TEXT NOT NULL
        CHECK(thesis_track IN ('Capstone','Design Project','Feasibility Study','IRP','OJT','Systems')),
      start_time INTEGER NOT NULL,
      end_time INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      CHECK(start_time < end_time),
      CHECK(start_date <= end_date)
    );
    CREATE INDEX IF NOT EXISTS idx_class_schedule_teacher ON class_schedule(teacher_id);
  `);
  // Schedules now recur only on specific selected weekdays within the date range
  // (e.g. Mon/Wed/Fri), rather than every day. Existing rows predate this and had no
  // day restriction at all, so they're backfilled to all 7 days to preserve their
  // current behavior exactly.
  await pool.query(`ALTER TABLE class_schedule ADD COLUMN IF NOT EXISTS days_of_week INTEGER[]`);
  await pool.query(`UPDATE class_schedule SET days_of_week = '{0,1,2,3,4,5,6}' WHERE days_of_week IS NULL`);
  await pool.query(`ALTER TABLE class_schedule ALTER COLUMN days_of_week SET NOT NULL`);
  await pool.query(`
    DO $$ BEGIN
      ALTER TABLE class_schedule ADD CONSTRAINT class_schedule_days_of_week_check CHECK(array_length(days_of_week, 1) > 0);
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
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

function dateToDayOfWeek(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

// Consultation: flexible, but must fall within the 8:00 AM - 10:00 PM window.
// Editing: fixed to this instructor's official class hours for the track, on whichever
// of the schedule's selected weekdays, within whichever of their class_schedule entries
// is active (date-range-wise) on this date.
async function checkTimeWindow(activityType, thesisTrack, teacherId, date, startTime, endTime) {
  if (activityType === 'Consultation') {
    if (startTime < CONSULTATION_WINDOW_START || endTime > CONSULTATION_WINDOW_END) {
      return 'Consultation sessions must be scheduled between 8:00 AM and 10:00 PM.';
    }
    return null;
  }

  if (activityType === 'Editing') {
    const { rows } = await pool.query(
      `SELECT start_time, end_time, start_date, end_date, days_of_week FROM class_schedule
       WHERE teacher_id = $1 AND thesis_track = $2`,
      [teacherId, thesisTrack]
    );
    if (!rows.length) {
      return `No class schedule is set up for this instructor's ${thesisTrack} yet. Set it up in Class Schedule settings before booking an Editing session.`;
    }

    const active = rows.filter(r => date >= r.start_date && date <= r.end_date);
    if (!active.length) {
      return `This instructor's ${thesisTrack} class schedule doesn't cover ${date}. Check the date range in Class Schedule settings.`;
    }

    const dow = dateToDayOfWeek(date);
    const onDay = active.filter(r => r.days_of_week.includes(dow));
    if (!onDay.length) {
      const allowedDays = [...new Set(active.flatMap(r => r.days_of_week))].sort((a, b) => a - b).map(d => DOW_NAMES[d]).join(', ');
      return `Editing sessions for this instructor's ${thesisTrack} can only be booked on ${allowedDays}.`;
    }

    const inWindow = onDay.find(r => startTime >= r.start_time && endTime <= r.end_time);
    if (!inWindow) {
      const windows = [...new Set(onDay.map(r => `${minutesToTime(r.start_time)}–${minutesToTime(r.end_time)}`))].join(', ');
      return `Editing sessions for this instructor's ${thesisTrack} must fall within the class's scheduled hours (${windows}).`;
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
// instructor + time, with a Class Schedule entry that's active on the new event's date —
// meaning that date falls in the entry's date range AND its weekday is one of the
// entry's selected days. Exception: an Editing booking for the SAME track as the
// schedule entry isn't a conflict against it — that's the legitimate booking the
// schedule window exists to allow (its own fit is already enforced by checkTimeWindow).
async function checkEditingBlockConflict(teacherId, date, startTime, endTime, activityType, thesisTrack) {
  const dow = dateToDayOfWeek(date);
  let sql = `
    SELECT cs.*, f.name AS teacher_name
    FROM class_schedule cs
    JOIN faculty f ON cs.teacher_id = f.id
    WHERE cs.teacher_id = $1
      AND cs.start_date <= $2 AND cs.end_date >= $2
      AND $3 = ANY(cs.days_of_week)
      AND cs.start_time < $4
      AND cs.end_time > $5
  `;
  const params = [teacherId, date, dow, endTime, startTime];

  if (activityType === 'Editing' && thesisTrack) {
    sql += ` AND cs.thesis_track != $6`;
    params.push(thesisTrack);
  }

  const { rows } = await pool.query(sql, params);
  return rows;
}

function sessionHasStarted(date, startTime) {
  const [y, m, d] = date.split('-').map(Number);
  const sessionStart = new Date(y, m - 1, d, Math.floor(startTime / 60), startTime % 60);
  return new Date() >= sessionStart;
}

function getTrackInitial(track) {
  return track.charAt(0).toUpperCase();
}

// "Kirk Lile A. Ramirez" -> "KLAR" (title dropped, first letter of every remaining token)
function getInitials(fullName) {
  const withoutTitle = fullName.replace(/^(Dr\.|Engr\.)\s*/i, '');
  return withoutTitle
    .split(/\s+/)
    .map(tok => tok.replace(/[^A-Za-z]/g, '').charAt(0))
    .filter(Boolean)
    .join('')
    .toUpperCase();
}

async function getGroupCodePrefix(teacherId, thesisTrack) {
  const { rows } = await pool.query('SELECT name FROM faculty WHERE id = $1', [teacherId]);
  if (!rows.length) throw new Error('Teacher not found');
  return getTrackInitial(thesisTrack) + getInitials(rows[0].name);
}

// Next unused sequence number for this instructor+track's group code, e.g. "CKLAR3"
async function getNextGroupCode(teacherId, thesisTrack) {
  const prefix = await getGroupCodePrefix(teacherId, thesisTrack);
  const { rows } = await pool.query('SELECT group_number FROM events WHERE group_number LIKE $1', [prefix + '%']);
  const re = new RegExp(`^${prefix}(\\d+)$`);
  let max = 0;
  for (const r of rows) {
    const m = re.exec(r.group_number);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return prefix + (max + 1);
}

// Existing group codes already used for this instructor+track pairing, oldest first
async function getExistingGroupCodes(teacherId, thesisTrack) {
  const prefix = await getGroupCodePrefix(teacherId, thesisTrack);
  const { rows } = await pool.query('SELECT DISTINCT group_number FROM events WHERE group_number LIKE $1', [prefix + '%']);
  const re = new RegExp(`^${prefix}(\\d+)$`);
  return rows
    .map(r => r.group_number)
    .filter(code => re.test(code))
    .sort((a, b) => parseInt(re.exec(a)[1], 10) - parseInt(re.exec(b)[1], 10));
}

async function getClassSchedule() {
  const { rows } = await pool.query(`
    SELECT cs.*, f.name AS teacher_name
    FROM class_schedule cs
    JOIN faculty f ON cs.teacher_id = f.id
    ORDER BY cs.thesis_track, f.last_name, cs.start_date
  `);
  return rows;
}

async function createClassSchedule({ teacher_id, thesis_track, days_of_week, start_time, end_time, start_date, end_date }) {
  const { rows } = await pool.query(
    `INSERT INTO class_schedule (teacher_id, thesis_track, days_of_week, start_time, end_time, start_date, end_date)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [teacher_id, thesis_track, days_of_week, start_time, end_time, start_date, end_date]
  );
  return rows[0];
}

async function updateClassSchedule(id, { teacher_id, thesis_track, days_of_week, start_time, end_time, start_date, end_date }) {
  const { rows } = await pool.query(
    `UPDATE class_schedule SET teacher_id=$1, thesis_track=$2, days_of_week=$3, start_time=$4, end_time=$5, start_date=$6, end_date=$7
     WHERE id=$8 RETURNING *`,
    [teacher_id, thesis_track, days_of_week, start_time, end_time, start_date, end_date, id]
  );
  return rows[0];
}

async function deleteClassScheduleById(id) {
  await pool.query('DELETE FROM class_schedule WHERE id = $1', [id]);
}

module.exports = {
  pool, initDb, findConflicts, formatEvent, minutesToTime,
  checkTimeWindow, checkWeeklyTypeLimit, checkEditingBlockConflict, sessionHasStarted,
  getClassSchedule, createClassSchedule, updateClassSchedule, deleteClassScheduleById,
  getNextGroupCode, getExistingGroupCodes,
  CONSULTATION_TYPES, THESIS_TRACKS, DOW_NAMES,
};
