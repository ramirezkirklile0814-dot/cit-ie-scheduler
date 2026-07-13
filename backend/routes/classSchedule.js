const express = require('express');
const router = express.Router();
const { getClassSchedule, upsertClassSchedule, deleteClassSchedule, THESIS_TRACKS } = require('../db');

router.get('/', async (_req, res) => {
  try {
    res.json(await getClassSchedule());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:thesis_track', async (req, res) => {
  try {
    const { thesis_track } = req.params;
    const { day_of_week, start_time, end_time } = req.body;

    if (!THESIS_TRACKS.includes(thesis_track)) {
      return res.status(400).json({ error: 'Unknown thesis track' });
    }
    if (day_of_week == null || start_time == null || end_time == null) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const dow = Number(day_of_week);
    const st = Number(start_time);
    const et = Number(end_time);
    if (dow < 0 || dow > 6) {
      return res.status(400).json({ error: 'day_of_week must be between 0 and 6' });
    }
    if (st >= et) {
      return res.status(400).json({ error: 'start_time must be before end_time' });
    }

    res.json(await upsertClassSchedule(thesis_track, dow, st, et));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:thesis_track', async (req, res) => {
  try {
    await deleteClassSchedule(req.params.thesis_track);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
