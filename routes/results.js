const express = require('express');
const db = require('../database.js');
const auth = require('../middleware/auth.js');
const router = express.Router();

// Save exam result (POST)
router.post('/', auth, (req, res) => {
  const { examId, examTitle, score, totalQuestions, passed } = req.body;

  if (!examId || score === undefined || !totalQuestions) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  db.run(
    `INSERT INTO exam_results (user_id, exam_id, exam_title, score, total_questions, passed)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [req.userId, examId, examTitle, score, totalQuestions, passed ? 1 : 0],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ message: 'Result saved', resultId: this.lastID });
    }
  );
});

// Get user's past results (GET)
router.get('/', auth, (req, res) => {
  db.all(
    `SELECT id, exam_id, exam_title, score, total_questions, passed, submitted_at
     FROM exam_results
     WHERE user_id = ?
     ORDER BY submitted_at DESC`,
    [req.userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

module.exports = router;