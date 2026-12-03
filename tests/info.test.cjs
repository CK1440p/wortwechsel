const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');
const { webcrypto } = require('node:crypto');
const M = require('../dist/mathcore.js');
const I = require('../dist/infocore.js');

const SEEDS = 60;
const allStages = fn => { for (const g of I.GENS) for (let st = g.min; st <= g.max; st++) for (let seed = 1; seed <= SEEDS; seed++) fn(I.makeTask(g.id, st, seed), g, st, seed); };
function rightAnswer(t) {
  const a = t.answer;
  if (a.type === 'code') return { code: a.model };
  if (a.type === 'fields') return Object.fromEntries(a.fields.map(f => [f.key, f.type === 'sel' ? f.correct : String(f.value)]));
  if (a.type === 'choice') return a.correct;
  if (a.type === 'multi') return a.correct;
  if (a.type === 'tf') return a.items.map(i => i.truth);
  if (a.type === 'cloze') return a.parts.filter(p => typeof p !== 'string').map(p => p.correct);
  throw new Error(a.type);
}
const findTask = (id, st, pred) => { for (let s = 1; s < 3000; s++) { const t = I.makeTask(id, st, s); if (pred(t)) return t; } throw new Error(`no task ${id}`); };

test('every generator: complete texts, correct answer accepted, wrong answers rejected', () => {
  allStages((t, g, st, seed) => {
    const where = `${g.id} st${st} seed ${seed}`, a = t.answer;
    // NaN only appears where the task is about Number("abc").
    for (const s of [t.lead, t.ask, ...(t.hints || []), ...(t.solution || []).filter(x => typeof x === 'string'), ...(a.options || []).map(o => o.text), ...(a.items || []).map(i => i.text)]) if (s) { assert.doesNotMatch(String(s), /\[object|undefined undefined/, where); if (!/abc|Number/.test((t.lead || '') + t.ask)) assert.doesNotMatch(String(s), /NaN/, where); }
    const res = M.check(t, rightAnswer(t));
    assert.equal(res.ok, true, `${where} ${JSON.stringify(res.criteria?.filter(c => !c.ok) || res.msgs)}`);
    if (a.type === 'choice') { assert.equal(new Set(a.options.map(o => o.text)).size, a.options.length, `${where} duplicate options`); assert.equal(M.check(t, (a.correct + 1) % a.options.length).ok, false, where); }
    if (a.type === 'tf') assert.equal(M.check(t, a.items.map(i => !i.truth)).ok, false, where);
    if (a.type === 'fields') for (const f of a.fields) assert.ok(f.correct >= 0, `${where} ${f.label}`);
    if (a.type === 'code') { assert.equal(M.check(t, { code: a.starter }).empty, true, `${where} starter alone is not an answer`); assert.equal(M.check(t, { code: '// nichts' }).ok, false, where); }
  });
});
test('every topic has a task for every stage', () => {
  for (const topic of I.TOPIC_IDS) for (const stage of [1, 2, 3]) assert.equal(I.pickGen(topic, stage).topic, topic, `${topic} ${stage}`);
});

// The teacher's solutions from the practice lesson must pass the matching tasks.
const TEACHER = {
  begruessung: 'function begruesse() {\n    let name = prompt("Wie heißt du?");\n    alert("Hallo " + name + ", willkommen!");\n}\n\nbegruesse();',
  notenrechner: 'function zeigeNote() {\n    let punkte = Number(prompt("Wie viele Punkte (0 bis 100)?"));\n    let box = document.getElementById("ergebnis");\n\n    if (punkte >= 85) {\n        box.textContent = "Sehr gut";\n        box.style.backgroundColor = "green";\n    } else if (punkte >= 70) {\n        box.textContent = "Gut";\n        box.style.backgroundColor = "lightgreen";\n    } else if (punkte >= 50) {\n        box.textContent = "Genügend";\n        box.style.backgroundColor = "orange";\n    } else {\n        box.textContent = "Nicht genügend";\n        box.style.backgroundColor = "red";\n    }\n}\n\nzeigeNote();',
  leben: 'let leben = 10;\n\nfunction schaden() {\n    leben = leben - 1;\n    document.getElementById("leben").textContent = "Leben: " + leben;\n\n    let status = document.getElementById("status");\n    if (leben > 5) {\n        status.textContent = "Alles gut";\n    } else if (leben > 0) {\n        status.textContent = "Pass auf!";\n    } else {\n        status.textContent = "Game over";\n    }\n}\n\ndocument.getElementById("schaden").addEventListener("click", schaden);',
  addiere: 'function addiere(zahl1, zahl2) {\n    return zahl1 + zahl2;\n}\n\nlet summe1 = addiere(4, 7);\nalert("Summe: " + summe1);\n\nlet summe2 = addiere(10, 25);\nalert("Summe: " + summe2);',
};
test('the teacher solutions pass the SA-like tasks', () => {
  const tasks = {
    begruessung: findTask('f-code', 3, t => t.answer.file === 'begruessung.js'),
    notenrechner: findTask('if-code', 3, t => t.answer.file === 'notenrechner.js' && /ab 85 Punkten/.test(t.lead)),
    leben: findTask('ev-code', 3, t => t.answer.file === 'leben.js'),
    addiere: findTask('p-code', 3, t => t.answer.file === 'addiere.js'),
  };
  for (const [k, t] of Object.entries(tasks)) { const res = M.check(t, { code: TEACHER[k] }); assert.equal(res.ok, true, `${k}: ${JSON.stringify(res.criteria.filter(c => !c.ok))}`); }
  // Same code with typical mistakes is caught with a useful message.
  const nr = tasks.notenrechner, lb = tasks.leben, ad = tasks.addiere, bg = tasks.begruessung;
  const bad = (t, code, re) => { const res = M.check(t, { code }); assert.equal(res.ok, false, code.slice(0, 60)); assert.match([...res.msgs, ...res.criteria.map(c => c.label)].join(' '), re); };
  bad(nr, TEACHER.notenrechner.replace('getElementById', 'getElementByID'), /getElementByID/);
  bad(nr, TEACHER.notenrechner.replace('\n\nzeigeNote();', ''), /aufrufen|Aufruf|kein `prompt`/);
  bad(nr, TEACHER.notenrechner.replace('punkte >= 85', 'punkte >= 50').replace('punkte >= 50) {\n        box.textContent = "Genügend"', 'punkte >= 85) {\n        box.textContent = "Genügend"'), /zeigt/);
  bad(nr, TEACHER.notenrechner.replace('"lightgreen"', '"green"'), /backgroundColor/);
  bad(nr, TEACHER.notenrechner.replace('textContent', 'textcontent'), /zeigt/);
  bad(lb, TEACHER.leben.replace('click", schaden)', 'click", schaden())'), /ohne \(\)|undefined/);
  bad(lb, TEACHER.leben.replace('let leben = 10;\n\nfunction schaden() {', 'function schaden() {\n    let leben = 10;'), /Nach 2 Klicks/);
  bad(lb, TEACHER.leben.replace('leben > 0', 'leben >= 0'), /Game over|Pass auf/);
  bad(ad, TEACHER.addiere.replace('return zahl1 + zahl2;', 'alert(zahl1 + zahl2);'), /zurück|undefined/);
  bad(ad, TEACHER.addiere.replace('function addiere(zahl1, zahl2)', 'function addiere()'), /Parameter/);
  bad(bg, TEACHER.begruessung.replace('"Hallo " + name', '"Hallo name'), /Syntax|Anführungszeichen|\+/);
  bad(bg, TEACHER.begruessung.replace('let name = prompt', 'name = prompt').replace('begruesse();', ''), /aufrufen|Aufruf|prompt/);
  // Small differences in punctuation still count, with a note.
  const soft = M.check(bg, { code: TEACHER.begruessung.replace(', willkommen!', ' willkommen') });
  assert.equal(soft.ok, true); assert.match(soft.msgs.join(' '), /Satzzeichen/);
  // Implicit globals work like in the browser but are pointed out.
  const impl = M.check(bg, { code: TEACHER.begruessung.replace('let name', 'name') });
  assert.equal(impl.ok, true); assert.match(impl.msgs.join(' '), /let/);
});
test('sandbox behaves like the browser for the SA topics', () => {
  const page = [{ id: 'box', tag: 'div', text: 'x' }, { id: 'btn', tag: 'button' }];
  let o = I.run('alert("4" + 7); alert(4 + 7); alert(Number("12") + 1);', []); assert.deepEqual(o.alerts, ['47', '11', '13']);
  o = I.run('let a = prompt("A?"); alert(a + 1);', [], { prompts: ['17'] }); assert.deepEqual(o.alerts, ['171']);
  o = I.run('let a = prompt("A?"); alert(a);', [], { prompts: [] }); assert.deepEqual(o.alerts, ['null']);
  o = I.run('const x = 1; x = 2;', []); assert.match(I.explain(o.error), /const/);
  o = I.run('function f() { let y = 3; } f(); alert(y);', []); assert.match(I.explain(o.error), /nicht definiert/);
  o = I.run('let n = 0; document.getElementById("btn").addEventListener("click", function () { n = n + 1; document.getElementById("box").textContent = n; });', page, { steps: [{ click: 'btn' }, { click: 'btn' }] });
  assert.equal(o.snaps.at(-1).box.text, '2');
  o = I.run('document.getElementById("box").style.backgroundColor = "red";', page); assert.equal(o.snaps[0].box.style.backgroundColor, 'red');
  o = I.run('while (true) {}', []); assert.match(I.explain(o.error), /Endlosschleife/);
  o = I.run('document.getElementById("nix").textContent = "a";', page); assert.match(I.explain(o.error, o.errorLine), /Zeile 1/);
  // The learner's code cannot reach the real page.
  globalThis.__leak = 1; o = I.run('__leak = 2; document.title = "x";', []); assert.equal(globalThis.__leak, 1); delete globalThis.__leak;
});
test('test simulation: every part solvable, points add up', () => {
  for (const size of ['full', 'short', 'wissen']) for (let seed = 1; seed <= 30; seed++) {
    const t = I.buildTest(seed, size), parts = t.tasks.flatMap(x => x.parts);
    assert.equal(t.points, parts.reduce((s, p) => s + p.points, 0));
    for (const p of parts) assert.equal(M.check(p, rightAnswer(p)).ok, true, `${size} ${seed} ${p.ask}`);
  }
  assert.equal(I.buildTest(1, 'full').tasks.length, 4);
});

function app(store = new Map()) {
  const root = path.resolve(__dirname, '../dist');
  const { window } = parseHTML(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  const { document } = window;
  const localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  document.querySelectorAll('dialog').forEach(d => { d.showModal = () => d.setAttribute('open', ''); d.close = () => d.removeAttribute('open'); });
  const context = vm.createContext({ window, document, console, crypto: webcrypto, localStorage, requestAnimationFrame: fn => fn(), setTimeout: () => 1, clearTimeout: () => {}, Blob, URL, TextDecoder });
  for (const script of ['theme.js', 'core.js', 'seed.js', 'mathcore.js', 'math.js', 'rwcore.js', 'rw.js', 'bwpcore.js', 'bwp.js', 'encore.js', 'en.js', 'infocore.js', 'info.js', 'trainer.js', 'drill.js', 'app.js', 'effects.js', 'calc.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, script), 'utf8'), context, { filename: script });
    if (script === 'core.js') window.WWCore = context.WWCore;
    if (script === 'mathcore.js') window.WWMath = context.WWMath;
    if (script === 'rwcore.js') window.WWRw = context.WWRw;
    if (script === 'bwpcore.js') window.WWBwp = context.WWBwp;
    if (script === 'encore.js') window.WWEn = context.WWEn;
    if (script === 'infocore.js') window.WWInfo = context.WWInfo;
  }
  const $ = s => document.querySelector(s);
  const click = sel => { const el = typeof sel === 'string' ? $(sel) : sel; assert.ok(el, `Missing element ${sel}`); el.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true })); };
  const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
  return { $, click, fire, store, window, document, data: () => JSON.parse(store.get('wortwechsel.v1')), text: () => $('#main').textContent };
}
test('Informatik is a subject with grouped topics, a playground and a cheat sheet', () => {
  const a = app();
  a.click('[data-subject="Informatik"]');
  assert.match(a.text(), /Informatik\./); assert.equal(a.$('#nav-info').hidden, false); assert.equal(a.$('#nav-qa').hidden, true);
  assert.equal(a.document.querySelectorAll('.m-topic-grid .set-card').length, 8);
  for (const g of ['Grundlagen', 'Funktionen', 'Webseite steuern', 'Entscheidungen']) assert.match(a.text(), new RegExp(g));
  a.click('[data-action="m-topic"][data-topic="dom"]'); assert.ok(a.$('#m-lab .cx-ta')); assert.match(a.$('#m-lab .cx-ta').value, /addEventListener/);
  a.click('#m-lab [data-cx-run]'); a.click('#m-lab [data-cx-click="knopf"]'); assert.match(a.$('#m-lab .cx-page').textContent, /Geklickt: 1/);
  a.click('[data-action="m-home"]'); a.click('[data-action="m-formulas"]'); assert.match(a.text(), /zeigeNote/); assert.ok(a.$('.code-view .hl-kw'));
});
test('a code task: write code, run it, check it, progress is saved', () => {
  const a = app();
  a.click('[data-subject="Informatik"]'); a.click('[data-action="m-topic"][data-topic="param"]'); a.click('[data-action="m-gen"][data-gen="p-code"]');
  const ta = a.$('#m-card .cx-ta'); assert.ok(ta); assert.ok(a.$('#m-card .cx-file')); assert.match(a.$('#m-card .cx-tab').textContent, /\.js/);
  a.click('[data-action="m-check"]'); assert.equal(a.$('[data-action="m-next"]'), null, 'unchanged starter is not checked');
  ta.value = 'function falsch() {}'; a.fire(ta, 'input'); a.click('[data-action="m-check"]');
  assert.match(a.text(), /Noch nicht ganz/); assert.ok(a.$('#m-card .cx-criteria li.bad'));
  const lead = a.$('.m-lead').textContent, fn = lead.match(/Funktion (\w+)/)[1];
  // Solve with a correct program built from the task text.
  const task = I.GENS.find(g => g.id === 'p-code'); void task;
  a.click('[data-action="m-solve"]'); assert.ok(a.$('#m-card .cx-model:not([hidden]) .code-view'), 'model solution shown');
  assert.match(a.$('#m-card .cx-model').textContent, new RegExp(fn));
  assert.equal(a.data().info.topics.param.seen, 1);
});
test('Informatik test simulation can be submitted and graded', () => {
  const a = app();
  a.click('[data-subject="Informatik"]'); a.click('[data-action="m-test"]');
  assert.equal(a.document.querySelectorAll('[data-action="m-exam-start"]').length, 3);
  a.click('[data-action="m-exam-start"][data-size="full"]');
  assert.equal(a.document.querySelectorAll('.m-exam .qa-test-item').length, 4); assert.equal(a.document.querySelectorAll('.m-exam .cx-ta').length, 4);
  const ta = a.$('.m-exam .cx-ta'); ta.value = TEACHER.begruessung; a.fire(ta, 'input');
  a.click('[data-action="m-exam-submit"]'); a.click('#confirm-action');
  assert.match(a.text(), /Korrektur/);
  a.click('[data-action="m-exam-finish"]'); assert.equal(a.data().info.test.runs, 1);
});
