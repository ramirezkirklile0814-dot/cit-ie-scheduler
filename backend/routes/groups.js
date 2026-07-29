const express = require('express');
const router = express.Router();
const { getNextGroupCode, getExistingGroupCodes } = require('../db');

router.get('/', async (req, res) => {
  try {
    const { teacher_id, thesis_track } = req.query;
    if (!teacher_id || !thesis_track) {
      return res.status(400).json({ error: 'teacher_id and thesis_track are required' });
    }

    const teacherId = Number(teacher_id);
    const [existing, next_code] = await Promise.all([
      getExistingGroupCodes(teacherId, thesis_track),
      getNextGroupCode(teacherId, thesis_track),
    ]);

    res.json({ existing, next_code });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
