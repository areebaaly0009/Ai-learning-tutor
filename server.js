require('dotenv').config();
const express = require('express');
const path = require('path');
const engine = require('./src/engine');
const content = require('./src/content');

if (!process.env.GEMINI_API_KEY) {
  console.error('Missing GEMINI_API_KEY. Copy .env.example to .env and add your key.');
  process.exit(1);
}

const app = express();
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Wrap handlers so errors become clean JSON (never leak internals or the key).
const h = (fn) => async (req, res) => {
  try {
    const out = await fn(req.body || {});
    res.status(out.http || 200).json(out.body);
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ error: 'The tutor is unavailable right now. Please try again.' });
  }
};

app.post('/api/session', h(async (b) => {
  engine.drop(b.sessionId);
  const s = engine.create();
  return { body: { sessionId: s.id, content: content.public, state: engine.view(s) } };
}));
app.post('/api/answer', h((b) => engine.answer(b.sessionId, b.text)));
app.post('/api/clarify', h((b) => engine.clarify(b.sessionId, b.text)));
app.post('/api/solution', h((b) => engine.showSolution(b.sessionId)));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`AI Learning Companion running at http://localhost:${port}`));
