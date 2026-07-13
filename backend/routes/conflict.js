const express = require('express');
const router = express.Router();
const { findConflicts, checkTimeWindow, checkWeeklyTypeLimit } = require('../db');

router.post('/', async (req, res) => {
  try {
    const { date, start_time, end_time, activity_type, thesis_track, teacher_id, group_number, exclude_id } = req.body;

    if (!date || start_time == null || end_time == null || !teacher_id || !group_number) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const st = Number(start_time);
    const et = Number(end_time);

    if (st >= et) {
      return res.json({ has_conflict: false, conflicts: [], window_error: null, weekly_limit_error: null });
    }

    const excludeId = exclude_id != null ? Number(exclude_id) : null;

    const conflicts = await findConflicts(date, st, et, Number(teacher_id), Number(group_number), excludeId);
    const windowError = activity_type ? await checkTimeWindow(activity_type, thesis_track, date, st, et) : null;
    const weeklyLimitError = activity_type
      ? await checkWeeklyTypeLimit(date, activity_type, Number(teacher_id), Number(group_number), excludeId)
      : null;

    res.json({
      has_conflict: conflicts.length > 0,
      conflicts,
      window_error: windowError,
      weekly_limit_error: weeklyLimitError,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
