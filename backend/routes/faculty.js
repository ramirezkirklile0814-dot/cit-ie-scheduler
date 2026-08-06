const express = require('express');
const router = express.Router();
const { pool, updateFacultyEmail } = require('../db');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.get('/', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM faculty ORDER BY last_name, first_name');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/email', async (req, res) => {
  try {
    const { email } = req.body;
    if (email && !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }
    const updated = await updateFacultyEmail(Number(req.params.id), email || null);
    if (!updated) return res.status(404).json({ error: 'Faculty member not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
