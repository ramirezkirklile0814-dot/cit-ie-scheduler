const express = require('express');
const router = express.Router();
const { findConflicts, checkTimeWindow, checkWeeklyTypeLimit, checkEditingBlockConflict } = require('../db');

router.post('/', async (req, res) => {
  try {
    const { date, start_time, end_time, activity_type, thesis_track, teacher_id, group_number, exclude_id } = req.body;

    if (!date || start_time == null || end_time == null || !teacher_id || !group_number) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const st = Number(start_time);
    const et = Number(end_time);

    if (st >= et) {
      return res.json({ has_conflict: false, conflicts: [], window_error: null, weekly_limit_error: null, editing_block_error: null });
    }

    const teacherId = Number(teacher_id);
    const excludeId = exclude_id != null ? Number(exclude_id) : null;

    const conflicts = await findConflicts(date, st, et, teacherId, group_number, excludeId);
    const windowError = activity_type ? await checkTimeWindow(activity_type, thesis_track, teacherId, date, st, et) : null;
    const weeklyLimitError = activity_type
      ? await checkWeeklyTypeLimit(date, activity_type, teacherId, group_number, excludeId)
      : null;

    const editingBlockConflicts = await checkEditingBlockConflict(teacherId, date, st, et, activity_type, thesis_track);
    const editingBlockError = editingBlockConflicts.length > 0
      ? `Conflict: instructor has an editing block for ${editingBlockConflicts[0].thesis_track} at this time.`
      : null;

    res.json({
      has_conflict: conflicts.length > 0,
      conflicts,
      window_error: windowError,
      weekly_limit_error: weeklyLimitError,
      editing_block_error: editingBlockError,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
