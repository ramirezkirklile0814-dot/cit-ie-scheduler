const express = require('express');
const router = express.Router();
const { findConflicts } = require('../db');

router.post('/', async (req, res) => {
  try {
    const { date, start_time, end_time, teacher_id, group_number, exclude_id } = req.body;

    if (!date || start_time == null || end_time == null || !teacher_id || !group_number) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const st = Number(start_time);
    const et = Number(end_time);

    if (st >= et) {
      return res.json({ has_conflict: false, conflicts: [] });
    }

    const conflicts = await findConflicts(
      date, st, et,
      Number(teacher_id), Number(group_number),
      exclude_id != null ? Number(exclude_id) : null
    );

    res.json({ has_conflict: conflicts.length > 0, conflicts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
