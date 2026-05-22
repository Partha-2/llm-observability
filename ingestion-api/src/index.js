const express = require('express');
const cors = require('cors');
const logsRouter = require('./routes/logs');
const conversationsRouter = require('./routes/conversations');
const statsRouter = require('./routes/stats');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/logs', logsRouter);
app.use('/conversations', conversationsRouter);
app.use('/stats', statsRouter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Ingestion API running on port ${PORT}`);
});
