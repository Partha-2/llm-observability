const express = require('express');
const router = express.Router();
const pool = require('../db/client');

router.get('/', async (req, res) => {
  try {
    const statsResult = await pool.query(`
      SELECT
        COUNT(*) as total_requests,
        AVG(latency_ms) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours') as avg_latency_24h,
        COUNT(*) FILTER (WHERE status = 'error' AND created_at > NOW() - INTERVAL '24 hours') * 100.0 /
          NULLIF(COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours'), 0) as error_rate_24h,
        SUM(input_tokens + output_tokens) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours') as tokens_24h
      FROM inference_logs
    `);

    const hourlyResult = await pool.query(`
      SELECT
        date_trunc('hour', created_at) as hour,
        AVG(latency_ms) as avg_latency,
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'error') as errors
      FROM inference_logs
      WHERE created_at > NOW() - INTERVAL '24 hours'
      GROUP BY 1 ORDER BY 1
    `);

    res.json({
      stats: statsResult.rows[0],
      hourly: hourlyResult.rows,
    });
  } catch (err) {
    console.error('Error fetching stats:', err.message);
    res.status(500).json({ error: 'internal server error' });
  }
});

module.exports = router;
