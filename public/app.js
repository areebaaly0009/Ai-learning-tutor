const $ = (id) => document.getElementById(id);
let sessionId = null, busy = false, ended = false, clarUsed = false;

async function api(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId, ...body }) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
// textContent only: never innerHTML with server/AI/student text.
function add(role, text) {
  const d = document.createElement('div');
  d.className = 'msg ' + role; d.textContent = text;
  $('log').appendChild(d); $('log').scrollTop = $('log').scrollHeight;
}
function setState(s) {
  $('dots').replaceChildren(...Array.from({ length: s.maxTurns }, (_, i) => { const e = document.createElement('i'); if (i < s.turnsUsed) e.className = 'on'; return e; }));
  $('meta').textContent = `Attempt ${Math.min(s.turnsUsed + 1, s.maxTurns)} of ${s.maxTurns} · Hints used: ${s.hintsGiven}/2`;
  clarUsed = s.clarificationUsed; ended = s.status !== 'active';
  refresh();
}
function refresh() {
  $('input').disabled = $('send').disabled = $('solution').disabled = busy || ended;
  $('clarify').disabled = busy || ended || clarUsed;
}
function section(title, text) {
  const h = document.createElement('h4'); h.textContent = title;
  const p = document.createElement('p'); p.textContent = text; return [h, p];
}
function showFinal(f) {
  const box = $('final'); box.replaceChildren(); box.hidden = false;
  const l = document.createElement('span'); l.className = 'label'; l.textContent = f.label; box.append(l);
  if (f.solution) {
    const h = document.createElement('h4'); h.textContent = 'Reference solution';
    const ol = document.createElement('ol');
    f.solution.steps.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ol.append(li); });
    box.append(h, ol);
  }
  box.append(...section('Understanding summary', f.summary), ...section('Why you received this label', f.reason), ...section('Your next step', f.nextStep));
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
async function run(path, body, echo) {
  if (busy) return; busy = true; refresh();
  try {
    if (echo) add('student', echo);
    const d = await api(path, body);
    d.messages.forEach((m) => add(m.role, m.text));
    setState(d.state);
    if (d.final) showFinal(d.final);
    if (echo && !d.final) $('input').value = '';
  } catch (e) { add('tutor', e.message); }
  busy = false; refresh();
}
async function start() {
  busy = true; refresh();
  try {
    const d = await api('/api/session', {});
    sessionId = d.sessionId; const c = d.content;
    $('lesson').replaceChildren(...c.lesson.map((t) => { const p = document.createElement('p'); p.textContent = t; return p; }));
    $('array').replaceChildren(...c.array.map((n, i) => { const s = document.createElement('span'); s.textContent = n; if (n === c.target) s.className = 't'; const sm = document.createElement('small'); sm.textContent = 'i=' + i; s.append(sm); return s; }));
    $('target').textContent = c.target; $('problem').textContent = c.problem;
    $('log').replaceChildren(); $('final').hidden = true; $('input').value = '';
    add('tutor', 'Read the lesson, then explain in your own words how Binary Search would find 31. I will guide you with hints, not answers.');
    busy = false; setState(d.state);
  } catch (e) { busy = false; add('tutor', e.message); }
}
$('send').onclick = () => run('/api/answer', { text: $('input').value }, $('input').value.trim() || null);
$('clarify').onclick = () => run('/api/clarify', { text: $('input').value }, $('input').value.trim() || null);
$('solution').onclick = () => run('/api/solution', {});
$('newRun').onclick = start;
$('input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('send').click(); });
start();
