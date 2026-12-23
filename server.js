require('dotenv').config({ quiet: true });

const secret = process.env.JWT_SECRET;
if (!secret?.trim() || secret === 'replace-with-a-private-random-value' || secret === 'your-secret-key') {
  console.error('Set JWT_SECRET to a private random value before starting PharmaBridge.');
  process.exit(1);
}
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.HOST || '127.0.0.1';
const db = require('./database.js');

// Middleware
app.use(cors());
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (Number(req.headers['content-length']) > 16384) {
    return res.status(413).json({ error:'Request too large' });
  }
  if (req.method === 'POST' && (Number(req.headers['content-length']) > 0 || req.headers['transfer-encoding'])
      && !req.is('application/json')) {
    return res.status(415).json({ error:'Send JSON with Content-Type application/json' });
  }
  next();
});
app.use(express.json({ limit: '16kb' }));

// Serve static frontend files from the "public" folder
app.use(express.static(path.join(__dirname, 'public')));

// Publish only the course catalog. Exam answer keys stay on the server.
app.get('/data/courses.json', (req, res) => {
  res.sendFile(path.join(__dirname, 'data', 'courses.json'));
});
app.use('/data', (req, res) => res.sendStatus(404));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/results', require('./routes/results'));
app.use('/api/exams', require('./routes/exams'));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  if (err.status === 415) return res.status(415).json({ error:'Unsupported request encoding' });
  if (err.status === 400) return res.status(400).json({ error:'Invalid request' });
  if (err.code === 'SQLITE_BUSY' || err.code === 'SQLITE_LOCKED') {
    return res.status(503).set('Retry-After','1').json({ error:'Storage busy. Please try again.' });
  }
  console.error('Request failed:', err.code || err.name);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.use((req, res) => res.sendStatus(404));

db.ready.then(() => {
  const server = app.listen(PORT, HOST, () => {
    console.log(`PharmaBridge running on http://${HOST}:${server.address().port}`);
  });
  server.on('error', (err) => {
    console.error(`Could not start PharmaBridge (${err.code || 'listen error'}).`);
    db.close(() => { process.exitCode = 1; });
  });
}).catch(() => {
  console.error('Could not initialize SQLite. Check DATABASE_PATH and write permissions.');
  process.exitCode = 1;
});
