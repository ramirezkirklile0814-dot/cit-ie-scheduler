const express = require('express');
const router = express.Router();
const { getClassSchedule, createClassSchedule, updateClassSchedule, deleteClassScheduleById, THESIS_TRACKS } = require('../db');

function validate(body) {
  const { teacher_id, thesis_track, days_of_week, start_time, end_time, start_date, end_date } = body;

  if (!teacher_id || !thesis_track || !days_of_week || start_time == null || end_time == null || !start_date || !end_date) {
    return 'Missing required fields';
  }
  if (!THESIS_TRACKS.includes(thesis_track)) {
    return 'Unknown thesis track';
  }
  if (!Array.isArray(days_of_week) || days_of_week.length === 0) {
    return 'Select at least one day of the week';
  }
  if (days_of_week.some(d => !Number.isInteger(d) || d < 0 || d > 6)) {
    return 'days_of_week must contain integers between 0 and 6';
  }
  if (Number(start_time) >= Number(end_time)) {
    return 'start_time must be before end_time';
  }
  if (start_date > end_date) {
    return 'start_date must be on or before end_date';
  }
  return null;
}

router.get('/', async (_req, res) => {
  try {
    res.json(await getClassSchedule());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const error = validate(req.body);
    if (error) return res.status(400).json({ error });

    const { teacher_id, thesis_track, days_of_week, start_time, end_time, start_date, end_date } = req.body;
    const created = await createClassSchedule({
      teacher_id: Number(teacher_id), thesis_track, days_of_week,
      start_time: Number(start_time), end_time: Number(end_time), start_date, end_date,
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const error = validate(req.body);
    if (error) return res.status(400).json({ error });

    const { teacher_id, thesis_track, days_of_week, start_time, end_time, start_date, end_date } = req.body;
    const updated = await updateClassSchedule(Number(req.params.id), {
      teacher_id: Number(teacher_id), thesis_track, days_of_week,
      start_time: Number(start_time), end_time: Number(end_time), start_date, end_date,
    });
    if (!updated) return res.status(404).json({ error: 'Class schedule entry not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    await deleteClassScheduleById(Number(req.params.id));
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
