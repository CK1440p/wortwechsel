const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');
const { webcrypto } = require('node:crypto');
const M = require('../dist/mathcore.js');
const EN = require('../dist/encore.js');

const SEEDS = 150;
const allStages = fn => { for (const g of EN.GENS) for (let st = g.min; st <= g.max; st++) for (let seed = 1; seed <= SEEDS; seed++) fn(EN.makeTask(g.id, st, seed), g, st, seed); };
function rightAnswer(t) {
  const a = t.answer;
  if (a.type === 'fields') return Object.fromEntries(a.fields.map(f => [f.key, f.correct]));
  if (a.type === 'choice' || a.type === 'multi') return a.correct;
  if (a.type === 'tf') return a.items.map(i => i.truth);
  if (a.type === 'cloze') return a.parts.filter(p => typeof p !== 'string').map(p => p.correct);
  if (a.type === 'selfcheck') return { ticks: a.checklist.length };
  throw new Error(a.type);
}
function texts(t) {
  const a = t.answer, out = [t.lead, t.ask, ...(t.hints || []), ...(t.solution || []), t.takeaway, a.model, ...(a.checklist || [])];
  if (a.fields) for (const f of a.fields) out.push(f.label, ...f.options);
  if (a.options) a.options.forEach(o => out.push(o.text));
  if (a.items) a.items.forEach(i => out.push(i.text, i.why));
  if (a.parts) a.parts.forEach(p => typeof p === 'string' ? out.push(p) : p.options.forEach(o => out.push(o)));
  return out.filter(x => x !== undefined && x !== null && x !== '');
}

test('english: every generator has complete texts without formula marks', () => {
  allStages((t, g, st, seed) => { for (const s of texts(t)) { const where = `${g.id} st${st} seed ${seed}: ${s}`; assert.doesNotMatch(String(s), /NaN|undefined|\[object/, where); assert.equal(String(s).includes('$'), false, where); assert.doesNotMatch(String(s), /\[[^\]]*\|/, `${where} unparsed gap`); } });
});
test('english: the right answer is accepted, a wrong one is not', () => {
  allStages((t, g, st, seed) => {
    const where = `${g.id} st${st} seed ${seed}`, a = t.answer;
    assert.equal(M.check(t, rightAnswer(t)).ok, true, where);
    if (a.type === 'fields') for (const f of a.fields) { assert.equal(f.type, 'sel', where); assert.ok(f.correct >= 0, `${where} ${f.label}`); assert.equal(new Set(f.options).size, f.options.length, `${where} duplicate options`); }
    if (a.type === 'fields') assert.equal(M.check(t, Object.fromEntries(a.fields.map(f => [f.key, (f.correct + 1) % f.options.length]))).ok, false, where);
    if (a.type === 'choice') { assert.equal(new Set(a.options.map(o => o.text)).size, a.options.length, `${where} duplicate options`); assert.equal(M.check(t, (a.correct + 1) % a.options.length).ok, false, where); }
    if (a.type === 'tf') assert.equal(M.check(t, a.items.map(i => !i.truth)).ok, false, where);
    if (a.type === 'cloze') for (const p of a.parts.filter(x => typeof x !== 'string')) assert.equal(new Set(p.options).size, p.options.length, `${where} duplicate gap options`);
  });
});
test('english: every topic has a task for every stage', () => {
  for (const topic of EN.TOPIC_IDS) for (const stage of [1, 2, 3]) assert.equal(EN.pickGen(topic, stage).topic, topic, `${topic} ${stage}`);
});
test('english reading: proof sentences exist and their first four words are unique', () => {
  for (const [id, r] of Object.entries(EN.READS)) {
    const all = r.paras.flat(), starts = all.map(EN.firstFour);
    assert.equal(new Set(starts).size, starts.length, `${id} first four words`);
    for (const [text, , i] of r.statements) assert.ok(all[i], `${id}: ${text}`);
  }
  // The proof select offers the real sentence start of the right sentence.
  const t = EN.makeTask('in-read', 3, 5), ev = t.answer.fields.filter(f => f.key.startsWith('ev'));
  assert.equal(ev.length, 4); for (const f of ev) assert.ok(EN.READS.intern.paras.flat().map(EN.firstFour).includes(f.options[f.correct]));
});
test('english writing: models are around 250 words and follow the text type', () => {
  for (const w of EN.WRITING) {
    const body = w.model.split('\n').filter(l => !/^(Dear |Yours |Hi everyone)/.test(l)).join(' '), words = body.split(/\s+/).filter(Boolean).length;
    assert.ok(words >= 215 && words <= 290, `${w.type}: ${words} words`);
    if (w.type === 'Letter to the Editor') { assert.match(w.model, /^Dear Sir or Madam,/); assert.match(w.model, /Yours faithfully,/); assert.doesNotMatch(w.model, /\b(don|can|isn|I|it|that|you)’(t|m|s|re|d|ll)\b/, 'no contractions in a letter'); }
    else { assert.match(w.model, /comments/); assert.match(w.model, /Hi everyone!/); }
  }
});
test('english test simulation: reading, matching, language and writing', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const full = EN.buildTest(seed, 'full');
    assert.deepEqual(full.tasks.map(t => t.title.split(':')[0]), ['Reading', 'Reading', 'Language in use', 'Writing']);
    assert.ok(full.points >= 40 && full.points <= 50, String(full.points));
    assert.equal(EN.buildTest(seed, 'write').tasks.length, 1); assert.equal(EN.buildTest(seed, 'read').tasks.length, 3);
  }
});

function app(store = new Map()) {
  const root = path.resolve(__dirname, '../dist');
  const { window } = parseHTML(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  const { document } = window;
  const localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  document.querySelectorAll('dialog').forEach(d => { d.showModal = () => d.setAttribute('open', ''); d.close = () => d.removeAttribute('open'); });
  const context = vm.createContext({ window, document, console, crypto: webcrypto, localStorage, requestAnimationFrame: fn => fn(), setTimeout: () => 1, clearTimeout: () => {}, Blob, URL, TextDecoder });
  for (const script of ['theme.js', 'core.js', 'seed.js', 'mathcore.js', 'math.js', 'rwcore.js', 'rw.js', 'bwpcore.js', 'bwp.js', 'encore.js', 'en.js', 'trainer.js', 'drill.js', 'app.js', 'effects.js', 'calc.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, script), 'utf8'), context, { filename: script });
    if (script === 'core.js') window.WWCore = context.WWCore;
    if (script === 'mathcore.js') window.WWMath = context.WWMath;
    if (script === 'rwcore.js') window.WWRw = context.WWRw;
    if (script === 'bwpcore.js') window.WWBwp = context.WWBwp;
    if (script === 'encore.js') window.WWEn = context.WWEn;
  }
  const $ = s => document.querySelector(s);
  const click = sel => { const el = typeof sel === 'string' ? $(sel) : sel; assert.ok(el, `Missing element ${sel}`); el.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true })); };
  const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
  return { $, click, fire, store, window, document, data: () => JSON.parse(store.get('wortwechsel.v1')), text: () => $('#main').textContent };
}

test('Englisch is its own subject with six SA topics and a cheat sheet', () => {
  const a = app();
  a.click('[data-subject="Englisch"]');
  assert.match(a.text(), /Englisch\./); assert.equal(a.$('#nav-en').hidden, false); assert.equal(a.$('#nav-bwp').hidden, true); assert.equal(a.$('#nav-qa').hidden, true);
  assert.equal(a.document.body.classList.contains('subject-en'), true); assert.equal(a.document.body.classList.contains('calc-on'), false);
  assert.equal(a.document.querySelectorAll('.m-topic-grid .set-card').length, 6);
  for (const s of ['Internships', 'Company forms', 'Advertising', 'Entrepreneurship', 'Writing', 'Useful language']) assert.match(a.text(), new RegExp(s));
  a.click('[data-action="m-formulas"]'); assert.match(a.text(), /Yours faithfully/); assert.match(a.text(), /reports to/);
  a.click('[data-subject="BWP"]'); assert.equal(a.document.body.classList.contains('subject-en'), false);
});
test('an english matching task is answered and saved as progress', () => {
  const a = app();
  a.click('[data-subject="Englisch"]'); a.click('[data-action="m-topic"][data-topic="company"]'); a.click('[data-action="m-gen"][data-gen="co-dept"]');
  const fields = [...a.document.querySelectorAll('[data-answer="main"] .m-field')];
  assert.ok(fields.length >= 3);
  const want = { 'recruits new staff': 'HR (Human Resources)', 'pays invoices': 'Finance / Accounts', 'develops new products': 'R&D (Research and Development)', 'sells the products': 'Sales', 'plans advertising': 'Marketing', 'manufactures': 'Production', 'buys raw materials': 'Purchasing', 'deals with complaints': 'Customer Service', 'looks after the computers': 'IT' };
  for (const box of fields) {
    const label = box.querySelector('.m-field-label').textContent, dept = Object.entries(want).find(([k]) => label.includes(k))[1], sel = box.querySelector('select');
    const idx = [...sel.querySelectorAll('option')].findIndex(o => o.textContent === dept) - 1;
    sel.querySelectorAll('option').forEach(o => o.toggleAttribute('selected', o.getAttribute('value') === String(idx))); sel.value = String(idx); a.fire(sel, 'change');
  }
  a.click('[data-action="m-check"]');
  assert.equal(a.document.querySelectorAll('[data-answer="main"] .m-field.ok').length, fields.length, a.$('#m-verdict')?.textContent);
  assert.equal(a.data().en.topics.company.right, 1);
});
test('english test simulation can be submitted and graded', () => {
  const a = app();
  a.click('[data-subject="Englisch"]'); a.click('[data-action="m-test"]');
  assert.equal(a.document.querySelectorAll('[data-action="m-exam-start"]').length, 3);
  a.click('[data-action="m-exam-start"][data-size="full"]');
  assert.equal(a.document.querySelectorAll('.m-exam .qa-test-item').length, 4); assert.ok(a.$('.m-exam textarea.m-text'), 'writing box');
  a.click('[data-action="m-exam-submit"]'); a.click('#confirm-action');
  assert.match(a.text(), /Korrektur/); assert.match(a.text(), /So könnte es lauten/);
  a.click('[data-action="m-exam-finish"]'); assert.equal(a.data().en.test.runs, 1); assert.equal(a.data().bwp.test.runs, 0);
});
