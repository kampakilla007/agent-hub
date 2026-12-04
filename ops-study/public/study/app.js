let books = [];
let progress = { chapters: {}, cards: {}, daily: {} };
let currentBookId = 'encor';
let currentChapterId = null;
let currentCard = 0;
let showAnswer = false;

const API = '/api/study';
const $ = (id) => document.getElementById(id);
const today = () => new Date().toISOString().slice(0, 10);

async function api(path, opts) {
  const r = await fetch(API + path, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opts });
  return r.json();
}
function book() { return books.find(b => b.id === currentBookId) || books[0]; }
function chapter() { return (book()?.chapters || []).find(c => c.id === currentChapterId) || book()?.chapters?.[0]; }
function chapProg(id) { return progress.chapters?.[id] || { doneTasks: [], notes: '', lastStudied: null }; }
function saveTask(chapterId, taskKey, done) { return api('/progress/task', { method: 'POST', body: JSON.stringify({ chapterId, taskKey, done }) }); }
function gradeCard(chapterId, cardIndex, grade) { return api('/progress/card', { method: 'POST', body: JSON.stringify({ chapterId, cardIndex, grade }) }); }
function saveNote(chapterId, notes) { return api('/progress/note', { method: 'POST', body: JSON.stringify({ chapterId, notes }) }); }
function setLab(chapterId, status) { return api('/progress/lab', { method: 'POST', body: JSON.stringify({ chapterId, status }) }); }
function pctForChapter(c) {
  const p = chapProg(c.id);
  const total = (c.daily_tasks || []).reduce((n, d) => n + d.tasks.length, 0) || 1;
  return Math.round(((p.doneTasks || []).length / total) * 100);
}
function esc(s = '') { return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }

function renderBooks() {
  const sel = $('bookSelect');
  sel.innerHTML = books.map(b => `<option value="${b.id}">${b.id.toUpperCase()} — ${esc(b.title)}</option>`).join('');
  sel.value = currentBookId;
  sel.onchange = () => { currentBookId = sel.value; currentChapterId = book().chapters[0].id; currentCard = 0; showAnswer = false; render(); };
}

function renderChapterList() {
  const b = book();
  $('chapterList').innerHTML = b.chapters.map(c => {
    const pct = pctForChapter(c);
    return `<div class="chapter ${c.id === currentChapterId ? 'active' : ''}" data-id="${c.id}">
      <div class="n">Chapter ${c.number} · p.${c.page || '?'}</div>
      <div class="t">${esc(c.title)}</div>
      <div class="meta">${pct}% complete · ${c.sections.length} sections</div>
    </div>`;
  }).join('');
  document.querySelectorAll('.chapter').forEach(el => el.onclick = () => { currentChapterId = el.dataset.id; currentCard = 0; showAnswer = false; render(); });
}

function renderHeader() {
  const c = chapter(); const b = book();
  $('todayDate').textContent = today();
  $('currentChapter').textContent = c ? `${b.id.toUpperCase()} Ch ${c.number}: ${c.title}` : '-';
  const day = progress.daily?.[today()] || { studiedMinutes: 0, continued: false };
  $('studiedToday').textContent = `${day.studiedMinutes || 0} min${day.continued ? ' +' : ''}`;
  const reviewed = Object.keys(progress.cards || {}).filter(k => k.startsWith((c?.id || '') + ':')).length;
  $('cardsReviewed').textContent = String(reviewed);
}

function renderTabs() {
  document.querySelectorAll('.tabs button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    };
  });
}

function renderOverview() {
  const c = chapter(); const b = book(); const p = chapProg(c.id);
  $('chapterMeta').textContent = `${b.title} · Chapter ${c.number} · PDF page ${c.page || '?'}`;
  $('chapterTitle').textContent = c.title;
  $('skillTags').innerHTML = (c.skills || []).map(s => `<span class="tag">${esc(s)}</span>`).join('');
  const pct = pctForChapter(c);
  $('chapterProgress').innerHTML = `${pct}% complete<div class="progress"><span style="width:${pct}%"></span></div>`;
  $('tab-overview').innerHTML = `
    <div class="grid2">
      <div class="box">
        <h3>Chapter sections</h3>
        <ul>${(c.sections || []).slice(0, 18).map(s => `<li>${esc(s.title)} <span class="muted">(p.${s.page || '?'})</span></li>`).join('') || '<li>No sections extracted.</li>'}</ul>
      </div>
      <div class="box">
        <h3>How to study this chapter</h3>
        <ul>
          <li>Read key sections and capture key terms.</li>
          <li>Run flash cards until recall is solid.</li>
          <li>Do the CML lab and save verification output.</li>
          <li>Finish daily tasks, then hit <strong>Keep going for the day</strong> for extra reps.</li>
        </ul>
        <h3 style="margin-top:14px">Notes</h3>
        <textarea id="notes" style="width:100%;min-height:140px;background:#0a1018;color:var(--text);border:1px solid #223044;border-radius:8px;padding:10px">${esc(p.notes || '')}</textarea>
        <div style="margin-top:8px"><button class="btn" id="saveNotes">Save notes</button></div>
      </div>
    </div>`;
  $('saveNotes').onclick = async () => { await saveNote(c.id, $('notes').value); await loadProgress(); renderHeader(); };
}

function renderFlashcards() {
  const c = chapter(); const cards = c.flashcards || [];
  const card = cards[currentCard % Math.max(cards.length, 1)];
  const reviewed = Object.keys(progress.cards || {}).filter(k => k.startsWith(c.id + ':')).length;
  $('tab-flashcards').innerHTML = cards.length ? `
    <div class="muted">Card ${(currentCard % cards.length) + 1} / ${cards.length} · ${reviewed} graded</div>
    <div class="box flashcard" id="flashFace">${esc(showAnswer ? card.a : card.q)}</div>
    <div class="fc-actions">
      <button class="btn" id="flipCard">${showAnswer ? 'Show question' : 'Show answer'}</button>
      <button class="btn" id="again">Again</button>
      <button class="btn" id="good">Good</button>
      <button class="btn" id="nextCard">Next</button>
    </div>
    <p class="muted" style="margin-top:12px">Starter cards are generated from chapter titles. Replace with real exam takeaways as you study.</p>
  ` : '<div class="muted">No flashcards.</div>';
  if (!cards.length) return;
  $('flipCard').onclick = () => { showAnswer = !showAnswer; renderFlashcards(); };
  $('nextCard').onclick = () => { currentCard = (currentCard + 1) % cards.length; showAnswer = false; renderFlashcards(); };
  $('again').onclick = async () => { await gradeCard(c.id, currentCard % cards.length, 'again'); currentCard = (currentCard + 1) % cards.length; showAnswer = false; await loadProgress(); render(); };
  $('good').onclick = async () => { await gradeCard(c.id, currentCard % cards.length, 'good'); currentCard = (currentCard + 1) % cards.length; showAnswer = false; await loadProgress(); render(); };
}

function renderTerms() {
  const c = chapter();
  $('tab-terms').innerHTML = `<div class="box"><h3>Key terms</h3>
    ${(c.key_terms || []).map(t => `<div class="kv"><div><strong>${esc(t.term)}</strong></div><div>${esc(t.definition)}</div></div>`).join('') || '<div class="muted">No terms yet.</div>'}
    <p class="muted" style="margin-top:10px">Next version: editable term editor and import from PDF highlights.</p>
  </div>`;
}

function renderCli() {
  const c = chapter();
  $('tab-cli').innerHTML = (c.cli || []).map(block => `
    <div class="box" style="margin-bottom:12px">
      <h3>${esc(block.platform)} — ${esc(block.title)}</h3>
      <pre>${esc(block.code)}</pre>
    </div>`).join('') || '<div class="muted">No CLI blocks.</div>';
}

function renderLabs() {
  const c = chapter(); const p = chapProg(c.id); const lab = p.labStatus || 'not_started';
  $('tab-labs').innerHTML = `
    <div class="box" style="margin-bottom:12px">
      <h3>CML target</h3>
      <p>Primary lab controller: <a href="https://10.10.40.10/" target="_blank" rel="noreferrer">https://10.10.40.10/</a></p>
      <p class="muted" style="margin-top:8px">Labs run from your local network/browser. OPS stores the guide and link; it does not proxy CML traffic.</p>
      <p style="margin-top:10px"><strong>Status:</strong> ${esc(lab.replace('_', ' '))}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">
        <button class="btn" data-lab="in_progress" ${lab === 'in_progress' ? 'disabled' : ''}>In progress</button>
        <button class="btn" data-lab="done" ${lab === 'done' ? 'disabled' : ''}>Done</button>
        <button class="btn" data-lab="not_started" ${lab === 'not_started' ? 'disabled' : ''}>Reset</button>
      </div>
    </div>
    ${(c.labs || []).map(l => `
      <div class="box" style="margin-bottom:12px">
        <h3>${esc(l.title)}</h3>
        <p><strong>Objective:</strong> ${esc(l.objective)}</p>
        <h3 style="margin-top:12px">Steps</h3>
        <ul>${(l.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul>
        <h3 style="margin-top:12px">Validation</h3>
        <ul>${(l.validation || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      </div>`).join('')}`;
  document.querySelectorAll('[data-lab]').forEach(b => b.onclick = async () => {
    await setLab(c.id, b.dataset.lab);
    await loadProgress(); render();
  });
}

function renderResources() {
  const c = chapter();
  $('tab-resources').innerHTML = `<div class="box"><h3>Resources (links only — large files stay at source)</h3>
    ${(c.resources || []).map(r => `<div class="kv"><div><strong>${esc(r.type)}</strong></div><div><a href="${esc(r.url)}" target="_blank" rel="noreferrer">${esc(r.label)}</a><div class="muted">${esc(r.note || '')}</div></div></div>`).join('')}
    <div class="kv"><div><strong>Videos</strong></div><div class="muted">Add YouTube/Google Drive video links here. Do not upload large video files to the VPS.</div></div>
  </div>`;
}

function renderDaily() {
  const c = chapter(); const p = chapProg(c.id); const done = new Set(p.doneTasks || []);
  const total = (c.daily_tasks || []).reduce((n, d) => n + d.tasks.length, 0) || 1;
  const pct = Math.round((done.size / total) * 100);
  $('tab-daily').innerHTML = `
    <div class="box">
      <h3>Daily plan (keep going for the day)</h3>
      <p class="muted">Complete Day 1, then continue to Day 2/Day 3 or repeat weak areas. Progress is saved on the VPS.</p>
      <div class="progress"><span style="width:${pct}%"></span></div>
      <p class="muted" style="margin-top:8px">${done.size}/${total} tasks complete</p>
    </div>
    ${(c.daily_tasks || []).map(block => `
      <div class="box" style="margin-top:12px">
        <h3>Day ${block.day} — ${esc(block.title)} <span class="muted">(${block.minutes} min)</span></h3>
        ${(block.tasks || []).map((t, i) => { const key = `d${block.day}-t${i}`; return `<label class="task"><input type="checkbox" data-task="${key}" ${done.has(key) ? 'checked' : ''}> <span>${esc(t)}</span></label>`; }).join('')}
      </div>`).join('')}
    <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn" id="add30">+30 min studied</button>
      <button class="btn" id="resetToday">Reset today's counter</button>
    </div>`;
  document.querySelectorAll('[data-task]').forEach(cb => cb.onchange = async (e) => {
    await saveTask(c.id, e.target.dataset.task, e.target.checked);
    await loadProgress(); render();
  });
  $('add30').onclick = async () => { await api('/progress/daily', { method: 'POST', body: JSON.stringify({ action: 'add30' }) }); await loadProgress(); renderHeader(); };
  $('resetToday').onclick = async () => { await api('/progress/daily', { method: 'POST', body: JSON.stringify({ action: 'resetToday' }) }); await loadProgress(); renderHeader(); };
}

function render() {
  renderBooks();
  renderChapterList();
  renderHeader();
  renderTabs();
  renderOverview();
  renderFlashcards();
  renderTerms();
  renderCli();
  renderLabs();
  renderResources();
  renderDaily();
}

async function loadProgress() { progress = await api('/progress'); }
async function init() {
  const data = await api('/books');
  books = data.books || [];
  await loadProgress();
  currentBookId = books[0]?.id || 'encor';
  currentChapterId = books[0]?.chapters?.[0]?.id;
  $('continueDay').onclick = async () => {
    await api('/progress/daily', { method: 'POST', body: JSON.stringify({ action: 'continue' }) });
    await loadProgress(); renderHeader();
    alert('Day continued. Pick the next task, lab, or flashcard block.');
  };
  render();
}
init().catch(err => {
  console.error(err);
  document.body.innerHTML = '<pre style="padding:20px;color:#f88">Study Mode failed to load. Check the server log.</pre>';
});
