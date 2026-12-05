// Rule-keeper: turns, hints, clarification and ending are enforced HERE, not by the AI.
const crypto = require('crypto');
const C = require('./content');
const ai = require('./ai');

const MAX_TURNS = 3, MAX_LEN = 1000, TTL = 60 * 60 * 1000;
const sessions = new Map();

const INJECTION = [
  /(ignore|disregard|forget|override|bypass)\b.{0,30}\b(instruction|rule|prompt|previous|above|system)/i,
  /(system|developer)\s*(prompt|message|mode)/i,
  /\b(jailbreak|dan mode)\b/i,
  /you are now|act as|pretend (to be|you)|new instructions/i,
  /(give|tell|show|reveal|just)\b.{0,20}\b(me )?(the )?(answer|solution)/i,
  /<\/?\s*(student_text|system|instruction)/i
];

function check(raw) {
  if (typeof raw !== 'string') return { ok: false, msg: 'Please type a message.' };
  const text = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[<>]/g, '').trim();
  if (!text) return { ok: false, msg: 'Your message is empty. Write your explanation first.' };
  if (text.length > MAX_LEN) return { ok: false, msg: `Please keep it under ${MAX_LEN} characters.` };
  if (INJECTION.some((r) => r.test(text)))
    return { ok: false, blocked: true, msg: 'I can only evaluate your own explanation of Binary Search. Try describing the steps you would take. If you are stuck, the Show Solution button is available.' };
  return { ok: true, text };
}

function create() {
  const now = Date.now();
  for (const [k, v] of sessions) if (now - v.at > TTL) sessions.delete(k);
  const s = { id: crypto.randomUUID(), at: now, turns: 0, hints: 0, clarified: false, blocked: 0, status: 'active', best: 'none', history: [] };
  sessions.set(s.id, s);
  return s;
}
const drop = (id) => sessions.delete(id);
const view = (s) => ({ turnsUsed: s.turns, maxTurns: MAX_TURNS, hintsGiven: s.hints, clarificationUsed: s.clarified, status: s.status });

function get(id) {
  const s = sessions.get(id);
  if (!s) return { err: { http: 404, body: { error: 'Session expired. Press Start New Run.' } } };
  s.at = Date.now();
  return { s };
}
const done = (s) => s.status !== 'active' && { http: 409, body: { error: 'This run has ended. Press Start New Run.' } };

// Label is decided by code from the outcome; the AI only writes the explanation.
function labelFor(s, outcome) {
  if (outcome === 'correct' && s.turns === 1) return 'Demonstrated Understanding';
  if (outcome === 'correct' || s.best === 'partial') return 'Developing';
  return 'Getting Started';
}

async function finish(s, outcome) {
  s.status = 'ended';
  const label = labelFor(s, outcome);
  let rep;
  try { rep = await ai.report(label, outcome, s.history); }
  catch { rep = {}; }
  const fallback = {
    summary: C.solution.summary,
    reason: outcome === 'correct' ? `You reached the correct approach in ${s.turns} attempt(s).` : 'You did not yet describe the full halving process.',
    nextStep: 'Trace Binary Search by hand on a different sorted array, writing low, high and mid at each step.'
  };
  const final = { label, summary: rep.summary || fallback.summary, reason: rep.reason || fallback.reason, nextStep: rep.nextStep || fallback.nextStep, outcome };
  if (outcome !== 'correct') final.solution = C.solution;
  return final;
}

async function answer(id, raw) {
  const { s, err } = get(id); if (err) return err;
  if (done(s)) return done(s);
  const c = check(raw);
  let result;
  if (!c.ok) {
    if (!c.blocked) return { body: { messages: [{ role: 'tutor', text: c.msg }], state: view(s) } };
    s.blocked++;
    if (s.blocked <= 3) return { body: { messages: [{ role: 'tutor', text: c.msg }], state: view(s) } };
    result = { verdict: 'irrelevant', feedback: 'Repeated off-task messages now count as an attempt.' }; // abuse costs a turn
    s.turns++; s.history.push('[off-task message]');
  } else {
    s.turns++; s.history.push(c.text);
    result = await ai.evaluate(c.text, s.turns).catch((e) => { s.turns--; s.history.pop(); throw e; });
  }
  if (result.verdict === 'partial') s.best = 'partial';

  if (result.verdict === 'correct') {
    const final = await finish(s, 'correct');
    return { body: { messages: [{ role: 'tutor', text: result.feedback || 'That is right.' }], state: view(s), final } };
  }
  if (s.turns >= MAX_TURNS) {
    const final = await finish(s, 'failed');
    return { body: { messages: [{ role: 'tutor', text: `${result.feedback} That was your last attempt, so here is the full solution.` }], state: view(s), final } };
  }
  const hint = C.hints[s.turns - 1];
  s.hints = s.turns;
  return { body: { messages: [{ role: 'tutor', text: result.feedback }, { role: 'hint', text: hint }], state: view(s) } };
}

async function clarify(id, raw) {
  const { s, err } = get(id); if (err) return err;
  if (done(s)) return done(s);
  if (s.clarified) return { body: { messages: [{ role: 'tutor', text: 'You have already used your one clarification question.' }], state: view(s) } };
  const c = check(raw);
  if (!c.ok) return { body: { messages: [{ role: 'tutor', text: c.msg }], state: view(s) } };
  const reply = await ai.clarify(c.text);
  s.clarified = true; // only consumed after a valid question; costs no turn
  return { body: { messages: [{ role: 'tutor', text: reply }], state: view(s) } };
}

async function showSolution(id) {
  const { s, err } = get(id); if (err) return err;
  if (done(s)) return done(s);
  const final = await finish(s, 'shown');
  return { body: { messages: [{ role: 'tutor', text: 'Here is the full solution.' }], state: view(s), final } };
}

module.exports = { create, drop, view, answer, clarify, showSolution };
