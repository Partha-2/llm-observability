const express = require('express');
const router = express.Router();
const pool = require('../db/client');
const { validateLog } = require('../middleware/validate');

router.post('/', async (req, res) => {
  const errors = validateLog(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: 'validation failed', details: errors });
  }

  const {
    session_id, model, provider, latency_ms,
    input_tokens, output_tokens, status, error_message,
    input_preview, output_preview, timestamp
  } = req.body;

  try {
    await pool.query(
      `INSERT INTO inference_logs
        (session_id, model, provider, latency_ms, input_tokens, output_tokens,
         status, error_message, input_preview, output_preview, timestamp)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [session_id, model, provider, latency_ms || 0,
       input_tokens || 0, output_tokens || 0,
       status, error_message || null,
       input_preview || null, output_preview || null, timestamp]
    );
    res.status(202).json({ received: true });
  } catch (err) {
    console.error('Error inserting log:', err.message);
    res.status(500).json({ error: 'internal server error' });
  }
});

router.get('/', async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 50, 100);
  const offset = parseInt(req.query.offset) || 0;

  try {
    const result = await pool.query(
      'SELECT * FROM inference_logs ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [limit, offset]
    );
    res.json({ logs: result.rows, limit, offset });
  } catch (err) {
    console.error('Error fetching logs:', err.message);
    res.status(500).json({ error: 'internal server error' });
  }
});

module.exports = router;
