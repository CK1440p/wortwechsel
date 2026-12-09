const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');
const { webcrypto } = require('node:crypto');
const M = require('../dist/mathcore.js');
const T = require('../dist/twacore.js');

const SEEDS = 150;
const allStages = fn => { for (const g of T.GENS) for (let st = g.min; st <= g.max; st++) for (let seed = 1; seed <= SEEDS; seed++) fn(T.makeTask(g.id, st, seed), g, st, seed); };
function rightAnswer(t) {
  const a = t.answer;
  if (a.type === 'fields') return Object.fromEntries(a.fields.map(f => [f.key, f.correct]));
  if (a.type === 'word') return Object.fromEntries(a.fields.map(f => [f.key, f.accept[0]]));
  if (a.type === 'choice' || a.type === 'multi') return a.correct;
  if (a.type === 'tf') return a.items.map(i => i.truth);
  if (a.type === 'cloze') return a.parts.filter(p => typeof p !== 'string').map(p => p.correct);
  if (a.type === 'selfcheck') return { ticks: a.checklist.length };
  throw new Error(a.type);
}
function texts(t) {
  const a = t.answer, out = [t.lead, t.ask, ...(t.hints || []), ...(t.solution || []), t.takeaway, a.model, ...(a.checklist || [])];
  if (a.fields) for (const f of a.fields) out.push(f.label, ...(f.options || []), ...(f.accept || []));
  if (a.options) a.options.forEach(o => out.push(o.text));
  if (a.items) a.items.forEach(i => out.push(i.text, i.why));
  if (a.parts) a.parts.forEach(p => typeof p === 'string' ? out.push(p) : p.options.forEach(o => out.push(o)));
  return out.filter(x => x !== undefined && x !== null && x !== '');
}

test('twa: every generator has complete texts', () => {
  allStages((t, g, st, seed) => { for (const s of texts(t)) { const where = `${g.id} st${st} seed ${seed}: ${s}`; assert.doesNotMatch(String(s), /NaN|undefined|\[object/, where); assert.equal(String(s).includes('$'), false, where); assert.doesNotMatch(String(s), /\[[^\]]*\|/, `${where} unparsed gap`); } });
});
test('twa: the right answer is accepted, a wrong one is not', () => {
  allStages((t, g, st, seed) => {
    const where = `${g.id} st${st} seed ${seed}`, a = t.answer;
    assert.equal(M.check(t, rightAnswer(t)).ok, true, where);
    if (a.type === 'fields') { for (const f of a.fields) { assert.ok(f.correct >= 0, `${where} ${f.label}`); assert.equal(new Set(f.options).size, f.options.length, `${where} duplicate options`); } assert.equal(M.check(t, Object.fromEntries(a.fields.map(f => [f.key, (f.correct + 1) % f.options.length]))).ok, false, where); }
    if (a.type === 'word') { assert.equal(M.check(t, Object.fromEntries(a.fields.map(f => [f.key, f.kind === 'num' ? '999' : 'QQQ']))).ok, false, where); assert.equal(M.check(t, {}).empty, true, where); }
    if (a.type === 'choice') { assert.equal(new Set(a.options.map(o => o.text)).size, a.options.length, `${where} duplicate options`); assert.equal(M.check(t, (a.correct + 1) % a.options.length).ok, false, where); }
    if (a.type === 'tf') assert.equal(M.check(t, a.items.map(i => !i.truth)).ok, false, where);
    if (a.type === 'cloze') for (const p of a.parts.filter(x => typeof x !== 'string')) assert.equal(new Set(p.options).size, p.options.length, `${where} duplicate gap options`);
  });
});
test('twa: every topic has a task for every stage', () => {
  for (const topic of T.TOPIC_IDS) for (const stage of [1, 2, 3]) assert.equal(T.pickGen(topic, stage).topic, topic, `${topic} ${stage}`);
});
test('twa ciphers match the solutions of the handout', () => {
  assert.equal(T.caesar('HALLO WELT', 3), 'KDOOR ZHOW');
  assert.equal(T.caesar('GUTEN MORGEN', 5), 'LZYJS RTWLJS');
  assert.equal(T.caesar('IW MWX IMR WGLSIRIV XEK', -4), 'ES IST EIN SCHOENER TAG');
  assert.equal(T.caesar('FRA UNAWNW PNAWN NCFJB WNDNB', -9), 'WIR LERNEN GERNE ETWAS NEUES');
  assert.equal(T.vigenere('ANGRIFF', 'KEY'), 'KREBMDP');
  assert.equal(T.vigenere('LERNEN', 'AB'), 'LFROEO');
  assert.equal(T.rail('GARTEN'), 'GREATN');
  assert.equal(T.distance('E', 'H'), 3);
});
test('twa typed answers ignore case and spaces, and name typical mistakes', () => {
  const t = T.makeTask('s-enc', 2, 7), f = t.answer.fields[0], goal = f.accept[0];
  assert.equal(M.check(t, { w: goal.toLowerCase() }).ok, true);
  assert.equal(M.check(t, { w: goal.replace(/ /g, '') }).ok, true);
  const plain = t.lead.match(/\*\*(.+)\*\*/)[1];
  const res = M.check(t, { w: plain });
  assert.equal(res.ok, false); assert.match(res.msgs.join(' '), /Klartext/);
  const keys = T.makeTask('s-keys', 3, 4), n = Number(keys.ask.match(/^(\d+)/)[1]);
  assert.equal(M.check(keys, { s: String(n * (n - 1) / 2), a: String(n) }).ok, true);
  assert.match(M.check(keys, { s: String(n * (n - 1)), a: String(n) }).msgs.join(' '), /durch 2/);
});
test('twa test simulation: full, short and theory', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const full = T.buildTest(seed, 'full');
    assert.deepEqual(full.tasks.map(t => t.title), ['Grundlagen', 'Cäsar-Verfahren', 'Synchron', 'Asynchron und Signatur', 'Hash-Funktionen', '2FA und Passkey', 'Datensicherheit']);
    assert.ok(full.points >= 40 && full.points <= 60, String(full.points));
    assert.equal(T.buildTest(seed, 'short').tasks.length, 3); assert.equal(T.buildTest(seed, 'theory').tasks.length, 5);
    assert.ok(!T.buildTest(seed, 'theory').tasks.some(t => t.title === 'Cäsar-Verfahren'));
  }
});

function app(store = new Map()) {
  const root = path.resolve(__dirname, '../dist');
  const { window } = parseHTML(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  const { document } = window;
  const localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  document.querySelectorAll('dialog').forEach(d => { d.showModal = () => d.setAttribute('open', ''); d.close = () => d.removeAttribute('open'); });
  const context = vm.createContext({ window, document, console, crypto: webcrypto, localStorage, requestAnimationFrame: fn => fn(), setTimeout: () => 1, clearTimeout: () => {}, Blob, URL, TextDecoder, TextEncoder });
  for (const script of ['theme.js', 'core.js', 'seed.js', 'mathcore.js', 'math.js', 'rwcore.js', 'rw.js', 'bwpcore.js', 'bwp.js', 'encore.js', 'en.js', 'twacore.js', 'twa.js', 'trainer.js', 'drill.js', 'app.js', 'effects.js', 'calc.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, script), 'utf8'), context, { filename: script });
    if (script === 'core.js') window.WWCore = context.WWCore;
    if (script === 'mathcore.js') window.WWMath = context.WWMath;
    if (script === 'rwcore.js') window.WWRw = context.WWRw;
    if (script === 'bwpcore.js') window.WWBwp = context.WWBwp;
    if (script === 'encore.js') window.WWEn = context.WWEn;
    if (script === 'twacore.js') window.WWTwa = context.WWTwa;
  }
  const $ = s => document.querySelector(s);
  const click = sel => { const el = typeof sel === 'string' ? $(sel) : sel; assert.ok(el, `Missing element ${sel}`); el.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true })); };
  const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
  return { $, click, fire, store, window, document, data: () => JSON.parse(store.get('wortwechsel.v1')), text: () => $('#main').textContent };
}

test('TWA is its own subject with seven topics, labs and a cheat sheet', () => {
  const a = app();
  a.click('[data-subject="TWA"]');
  assert.match(a.text(), /TWA\./); assert.equal(a.$('#nav-twa').hidden, false); assert.equal(a.$('#nav-info').hidden, true); assert.equal(a.$('#nav-qa').hidden, true);
  assert.equal(a.document.body.classList.contains('subject-twa'), true);
  assert.equal(a.document.querySelectorAll('.m-topic-grid .set-card').length, 7);
  for (const s of ['Grundbegriffe', 'Synchron', 'Asynchron', 'Hash-Funktionen', '2FA und Passkey', 'Datensicherheit']) assert.match(a.text(), new RegExp(s));
  a.click('[data-action="m-formulas"]'); assert.match(a.text(), /Welcher Schlüssel/); assert.match(a.text(), /Empfänger/);
  a.click('[data-action="m-home"]'); a.click('[data-action="m-topic"][data-topic="sym"]');
  assert.ok(a.$('#m-lab .tw-wheel'), 'Cäsar wheel'); assert.ok(a.$('#m-lab .tw-bars .tw-bar.top'), 'frequency bars');
  assert.match(a.$('#m-lab .tw-out').textContent, /KDOOR ZHOW/);
  a.click('[data-subject="BWP"]'); assert.equal(a.document.body.classList.contains('subject-twa'), false);
});
test('a typed Cäsar task is answered and saved as progress', () => {
  const a = app();
  a.click('[data-subject="TWA"]'); a.click('[data-action="m-topic"][data-topic="sym"]'); a.click('[data-action="m-gen"][data-gen="s-enc"]');
  const lead = a.$('.m-lead').textContent, plain = lead.replace('Klartext:', '').trim(), k = Number(a.$('.m-ask').textContent.match(/Verschiebung (\d+)/)[1]);
  assert.ok(a.$('.tw-help .tw-strip-wrap'), 'Cäsar strip as help');
  const input = a.$('[data-answer="main"] .tw-word input');
  input.value = T.caesar(plain, k).toLowerCase(); a.fire(input, 'input');
  a.click('[data-action="m-check"]');
  assert.equal(a.document.querySelectorAll('[data-answer="main"] .m-field.ok').length, 1, a.$('#m-verdict')?.textContent);
  assert.equal(a.data().twa.topics.sym.right, 1);
});
test('twa test simulation can be submitted and graded', () => {
  const a = app();
  a.click('[data-subject="TWA"]'); a.click('[data-action="m-test"]');
  assert.equal(a.document.querySelectorAll('[data-action="m-exam-start"]').length, 3);
  a.click('[data-action="m-exam-start"][data-size="full"]');
  assert.equal(a.document.querySelectorAll('.m-exam .qa-test-item').length, 7); assert.ok(a.$('.m-exam .tw-word input'), 'typed cipher field');
  a.click('[data-action="m-exam-submit"]'); a.click('#confirm-action');
  assert.match(a.text(), /Korrektur/);
  a.click('[data-action="m-exam-finish"]'); assert.equal(a.data().twa.test.runs, 1); assert.equal(a.data().en.test.runs, 0);
});
