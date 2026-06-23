const { Pool } = require('pg');

const dbUrl = process.env.DATABASE_URL || '';
const pool = new Pool({
  connectionString: dbUrl,
  // Enable SSL for production or any cloud database URL (Neon, Supabase, etc.)
  ssl: (process.env.NODE_ENV === 'production' || dbUrl.includes('neon.tech') || dbUrl.includes('sslmode=require'))
    ? { rejectUnauthorized: false }
    : false,
});

const FACULTY_SEED = [
  'Dr. Antoniette M. Almaden',
  'Engr. Rey Ann E. Bande',
  'Engr. Ella Marie Y. Barrioquinto',
  'Engr. Bernadette Joy R. Bendijo',
  'Engr. Mc Clyde Ann P. Boholst',
  'Engr. Cheradee Ann M. Cabanlit',
  'Engr. Kristan Ian D. Cabaña',
  'Engr. Hanz R. Corbeta',
  'Engr. Lynne Ivy Illaga',
  'Engr. Erlyn Ivy O. Rago',
  'Engr. Kirk Lile A. Ramirez',
  'Engr. Yeore Clyde J. Retada',
  'Engr. Aries M. Rivero',
  'Engr. Donna Marie Rivero',
  'Engr. Rose Gabrielle Sangre',
];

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
        CHECK(thesis_track IN ('Design Project','Capstone','Feasibility Study','OJT','Systems','IRP')),
      activity_type TEXT NOT NULL
        CHECK(activity_type IN ('Consultation','RPF Defense','Final Defense','Revalida')),
      teacher_id INTEGER NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
      group_number INTEGER NOT NULL CHECK(group_number BETWEEN 1 AND 5),
      session_name TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CHECK(start_time < end_time)
    );

    CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);
    CREATE INDEX IF NOT EXISTS idx_events_teacher ON events(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_events_date_teacher ON events(date, teacher_id);
  `);

  const { rows } = await pool.query('SELECT COUNT(*) AS count FROM faculty');
  if (Number(rows[0].count) === 0) {
    for (const name of FACULTY_SEED) {
      await pool.query('INSERT INTO faculty (name) VALUES ($1) ON CONFLICT DO NOTHING', [name]);
    }
    console.log('Faculty seed data inserted.');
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

module.exports = { pool, initDb, findConflicts, formatEvent, minutesToTime };
