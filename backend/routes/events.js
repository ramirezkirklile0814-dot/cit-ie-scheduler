const express = require('express');
const router = express.Router();
const {
  pool, findConflicts, formatEvent,
  checkTimeWindow, checkWeeklyTypeLimit, checkEditingBlockConflict, sessionHasStarted,
  getNextGroupCode,
} = require('../db');

const NEW_GROUP_SENTINEL = '__new__';
const APPROVAL_STATUSES = ['Approved', 'Not Approved'];

async function withConflicts(event) {
  const conflicts = await findConflicts(
    event.date, event.start_time, event.end_time,
    event.teacher_id, event.group_number, event.id
  );
  return { ...formatEvent(event), has_conflict: conflicts.length > 0, conflicts };
}

async function resolveGroupNumber(groupNumber, teacherId, thesisTrack) {
  if (groupNumber === NEW_GROUP_SENTINEL) {
    return getNextGroupCode(teacherId, thesisTrack);
  }
  return groupNumber;
}

router.get('/', async (req, res) => {
  try {
    const { month, year, teacher_id, activity_type } = req.query;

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

    if (activity_type) {
      sql += ` AND e.activity_type = $${idx++}`;
      params.push(activity_type);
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
    const { date, start_time, end_time, thesis_track, activity_type, teacher_id, group_number, session_name, notes, status, approval_status } = req.body;

    if (!date || start_time == null || end_time == null || !thesis_track || !activity_type || !teacher_id || !group_number) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const st = Number(start_time);
    const et = Number(end_time);
    if (st >= et) {
      return res.status(400).json({ error: 'start_time must be before end_time' });
    }
    const teacherId = Number(teacher_id);

    const windowError = await checkTimeWindow(activity_type, thesis_track, teacherId, date, st, et);
    if (windowError) return res.status(400).json({ error: windowError });

    const resolvedGroup = await resolveGroupNumber(group_number, teacherId, thesis_track);

    const weeklyLimitError = await checkWeeklyTypeLimit(date, activity_type, teacherId, resolvedGroup, null);
    if (weeklyLimitError) return res.status(400).json({ error: weeklyLimitError });

    const editingBlockConflicts = await checkEditingBlockConflict(teacherId, date, st, et, activity_type, thesis_track);
    if (editingBlockConflicts.length > 0) {
      const c = editingBlockConflicts[0];
      return res.status(400).json({ error: `Conflict: instructor has an editing block for ${c.thesis_track} at this time.` });
    }

    if ((notes || status) && !sessionHasStarted(date, st)) {
      return res.status(400).json({ error: 'Notes and status can only be set once the session has started.' });
    }
    if (status && !['Done', 'No Show'].includes(status)) {
      return res.status(400).json({ error: 'Status must be "Done" or "No Show"' });
    }
    if (approval_status && !APPROVAL_STATUSES.includes(approval_status)) {
      return res.status(400).json({ error: 'Approval status must be "Approved" or "Not Approved"' });
    }

    const { rows } = await pool.query(
      `INSERT INTO events (date, start_time, end_time, thesis_track, activity_type, teacher_id, group_number, session_name, notes, status, approval_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [date, st, et, thesis_track, activity_type,
       teacherId, resolvedGroup, session_name || null, notes || null, status || null, approval_status || 'Not Approved']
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
    const { date, start_time, end_time, thesis_track, activity_type, teacher_id, group_number, session_name, notes, status, approval_status } = req.body;

    if (!date || start_time == null || end_time == null || !thesis_track || !activity_type || !teacher_id || !group_number) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const st = Number(start_time);
    const et = Number(end_time);
    if (st >= et) {
      return res.status(400).json({ error: 'start_time must be before end_time' });
    }
    const teacherId = Number(teacher_id);

    const { rows: existing } = await pool.query('SELECT * FROM events WHERE id = $1', [id]);
    if (!existing.length) return res.status(404).json({ error: 'Event not found' });
    const current = existing[0];

    const windowError = await checkTimeWindow(activity_type, thesis_track, teacherId, date, st, et);
    if (windowError) return res.status(400).json({ error: windowError });

    const resolvedGroup = await resolveGroupNumber(group_number, teacherId, thesis_track);

    const weeklyLimitError = await checkWeeklyTypeLimit(date, activity_type, teacherId, resolvedGroup, Number(id));
    if (weeklyLimitError) return res.status(400).json({ error: weeklyLimitError });

    const editingBlockConflicts = await checkEditingBlockConflict(teacherId, date, st, et, activity_type, thesis_track);
    if (editingBlockConflicts.length > 0) {
      const c = editingBlockConflicts[0];
      return res.status(400).json({ error: `Conflict: instructor has an editing block for ${c.thesis_track} at this time.` });
    }

    const notesChanged = (notes || null) !== current.notes;
    const statusChanged = (status || null) !== current.status;
    if ((notesChanged || statusChanged) && !sessionHasStarted(current.date, Number(current.start_time))) {
      return res.status(400).json({ error: 'Notes and status can only be edited once the session has started.' });
    }
    if (status && !['Done', 'No Show'].includes(status)) {
      return res.status(400).json({ error: 'Status must be "Done" or "No Show"' });
    }
    if (approval_status && !APPROVAL_STATUSES.includes(approval_status)) {
      return res.status(400).json({ error: 'Approval status must be "Approved" or "Not Approved"' });
    }

    await pool.query(
      `UPDATE events SET date=$1, start_time=$2, end_time=$3, thesis_track=$4, activity_type=$5,
        teacher_id=$6, group_number=$7, session_name=$8, notes=$9, status=$10, approval_status=$11 WHERE id=$12`,
      [date, st, et, thesis_track, activity_type,
       teacherId, resolvedGroup, session_name || null, notes || null, status || null,
       approval_status || current.approval_status || 'Not Approved', Number(id)]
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
