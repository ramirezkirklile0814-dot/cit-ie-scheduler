const express = require('express');
const router = express.Router();
const { pool, findConflicts, formatEvent } = require('../db');

async function withConflicts(event) {
  const conflicts = await findConflicts(
    event.date, event.start_time, event.end_time,
    event.teacher_id, event.group_number, event.id
  );
  return { ...formatEvent(event), has_conflict: conflicts.length > 0, conflicts };
}

router.get('/', async (req, res) => {
  try {
    const { month, year, teacher_id } = req.query;

    let sql = `
      SELECT e.*, f.name AS teacher_name
      FROM events e
      JOIN faculty f ON e.teacher_id = f.id
      WHERE 1=1
    `;
    const params = [];
    let idx = 1;

    if (year && month) {
      sql += ` AND LEFT(e.date, 7) = $${idx++}`;
      params.push(`${year}-${String(month).padStart(2, '0')}`);
    } else if (year) {
      sql += ` AND LEFT(e.date, 4) = $${idx++}`;
      params.push(String(year));
    }

    if (teacher_id) {
      sql += ` AND e.teacher_id = $${idx++}`;
      params.push(Number(teacher_id));
    }

    sql += ' ORDER BY e.date, e.start_time';

    const { rows: events } = await pool.query(sql, params);
    const enriched = await Promise.all(events.map(withConflicts));
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { date, start_time, end_time, thesis_track, activity_type, teacher_id, group_number, session_name } = req.body;

    if (!date || start_time == null || end_time == null || !thesis_track || !activity_type || !teacher_id || !group_number) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    if (Number(start_time) >= Number(end_time)) {
      return res.status(400).json({ error: 'start_time must be before end_time' });
    }

    const { rows } = await pool.query(
      `INSERT INTO events (date, start_time, end_time, thesis_track, activity_type, teacher_id, group_number, session_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [date, Number(start_time), Number(end_time), thesis_track, activity_type,
       Number(teacher_id), Number(group_number), session_name || null]
    );

    const newId = rows[0].id;
    const { rows: created } = await pool.query(
      `SELECT e.*, f.name AS teacher_name FROM events e JOIN faculty f ON e.teacher_id = f.id WHERE e.id = $1`,
      [newId]
    );

    res.status(201).json(await withConflicts(created[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { date, start_time, end_time, thesis_track, activity_type, teacher_id, group_number, session_name } = req.body;

    if (!date || start_time == null || end_time == null || !thesis_track || !activity_type || !teacher_id || !group_number) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    if (Number(start_time) >= Number(end_time)) {
      return res.status(400).json({ error: 'start_time must be before end_time' });
    }

    const { rows: existing } = await pool.query('SELECT id FROM events WHERE id = $1', [id]);
    if (!existing.length) return res.status(404).json({ error: 'Event not found' });

    await pool.query(
      `UPDATE events SET date=$1, start_time=$2, end_time=$3, thesis_track=$4, activity_type=$5,
        teacher_id=$6, group_number=$7, session_name=$8 WHERE id=$9`,
      [date, Number(start_time), Number(end_time), thesis_track, activity_type,
       Number(teacher_id), Number(group_number), session_name || null, Number(id)]
    );

    const { rows: updated } = await pool.query(
      `SELECT e.*, f.name AS teacher_name FROM events e JOIN faculty f ON e.teacher_id = f.id WHERE e.id = $1`,
      [id]
    );

    res.json(await withConflicts(updated[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const { rows: existing } = await pool.query('SELECT id FROM events WHERE id = $1', [id]);
    if (!existing.length) return res.status(404).json({ error: 'Event not found' });

    await pool.query('DELETE FROM events WHERE id = $1', [Number(id)]);
    res.json({ success: true, id: Number(id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
