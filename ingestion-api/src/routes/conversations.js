const express = require('express');
const router = express.Router();
const pool = require('../db/client');
const { validateMessage, validateConversation } = require('../middleware/validate');

router.post('/', async (req, res) => {
  const errors = validateConversation(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: 'validation failed', details: errors });
  }

  try {
    const result = await pool.query(
      `INSERT INTO conversations (title) VALUES ($1)
       RETURNING id, title, created_at, updated_at`,
      [req.body.title]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating conversation:', err.message);
    res.status(500).json({ error: 'internal server error' });
  }
});

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, title, created_at, updated_at,
        (SELECT COUNT(*) FROM messages WHERE conversation_id = conversations.id) as message_count
       FROM conversations
       WHERE deleted_at IS NULL
       ORDER BY updated_at DESC`
    );
    res.json({ conversations: result.rows });
  } catch (err) {
    console.error('Error listing conversations:', err.message);
    res.status(500).json({ error: 'internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const convResult = await pool.query(
      'SELECT id, title, created_at, updated_at FROM conversations WHERE id = $1 AND deleted_at IS NULL',
      [req.params.id]
    );
    if (convResult.rows.length === 0) {
      return res.status(404).json({ error: 'conversation not found' });
    }

    const msgResult = await pool.query(
      'SELECT id, role, content, created_at FROM messages WHERE conversation_id = $1 ORDER BY created_at',
      [req.params.id]
    );

    res.json({ conversation: convResult.rows[0], messages: msgResult.rows });
  } catch (err) {
    console.error('Error getting conversation:', err.message);
    res.status(500).json({ error: 'internal server error' });
  }
});

router.post('/:id/messages', async (req, res) => {
  const errors = validateMessage(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: 'validation failed', details: errors });
  }

  try {
    const convCheck = await pool.query(
      'SELECT id FROM conversations WHERE id = $1 AND deleted_at IS NULL',
      [req.params.id]
    );
    if (convCheck.rows.length === 0) {
      return res.status(404).json({ error: 'conversation not found' });
    }

    const result = await pool.query(
      `INSERT INTO messages (conversation_id, role, content) VALUES ($1, $2, $3)
       RETURNING id, role, content, created_at`,
      [req.params.id, req.body.role, req.body.content]
    );

    await pool.query(
      'UPDATE conversations SET updated_at = NOW() WHERE id = $1',
      [req.params.id]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error adding message:', err.message);
    res.status(500).json({ error: 'internal server error' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'UPDATE conversations SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL',
      [req.params.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'conversation not found' });
    }
    res.json({ deleted: true });
  } catch (err) {
    console.error('Error deleting conversation:', err.message);
    res.status(500).json({ error: 'internal server error' });
  }
});

module.exports = router;
