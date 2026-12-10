const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');
const { webcrypto } = require('node:crypto');
const M = require('../dist/mathcore.js');
const G = require('../dist/geocore.js');

const SEEDS = 150;
const allStages = fn => { for (const g of G.GENS) for (let st = g.min; st <= g.max; st++) for (let seed = 1; seed <= SEEDS; seed++) fn(G.makeTask(g.id, st, seed), g, st, seed); };
// A right answer for the "list" type: every field gets a different allowed item (or the number).
function listRight(a) {
  const used = new Set();
  return Object.fromEntries(a.fields.map(f => {
    if (f.num) return [f.key, String(f.num.value).replace('.', ',')];
    const i = (f.from || a.items.map((_, j) => j)).find(j => !used.has(j)); used.add(i); return [f.key, a.items[i].name];
  }));
}
function rightAnswer(t) {
  const a = t.answer;
  if (a.type === 'fields') return Object.fromEntries(a.fields.map(f => [f.key, f.correct]));
  if (a.type === 'list') return listRight(a);
  if (a.type === 'choice' || a.type === 'multi') return a.correct;
  if (a.type === 'tf') return a.items.map(i => i.truth);
  if (a.type === 'cloze') return a.parts.filter(p => typeof p !== 'string').map(p => p.correct);
  if (a.type === 'selfcheck') return { ticks: a.checklist.length };
  if (a.type === 'geoText') return G.QBY[t.qn].model;
  throw new Error(a.type);
}
function texts(t) {
  const a = t.answer, out = [t.lead, t.ask, ...(t.hints || []), ...(t.solution || []), t.takeaway, a.model, ...(a.checklist || [])];
  if (a.fields) for (const f of a.fields) out.push(f.label, ...(f.options || []));
  if (a.items) a.items.forEach(i => out.push(i.name ?? i.text, i.why));
  if (a.options) a.options.forEach(o => out.push(o.text));
  if (a.parts) a.parts.forEach(p => typeof p === 'string' ? out.push(p) : p.options.forEach(o => out.push(o)));
  return out.filter(x => x !== undefined && x !== null && x !== '');
}

test('geo: every generator has complete texts', () => {
  allStages((t, g, st, seed) => { for (const s of texts(t)) { const where = `${g.id} st${st} seed ${seed}: ${s}`; assert.doesNotMatch(String(s), /NaN|undefined|\[object|Infinity/, where); assert.equal(String(s).includes('$'), false, where); assert.doesNotMatch(String(s), /\[[^\]]*\|/, `${where} unparsed gap`); } });
});
test('geo: the right answer is accepted, a wrong one is not', () => {
  allStages((t, g, st, seed) => {
    const where = `${g.id} st${st} seed ${seed}`, a = t.answer;
    assert.equal(M.check(t, rightAnswer(t)).ok, true, where);
    if (a.type === 'fields') { for (const f of a.fields) { assert.ok(f.correct >= 0, `${where} ${f.label}`); assert.equal(new Set(f.options).size, f.options.length, `${where} duplicate options`); } if (a.fields.some(f => f.options.length > 1)) assert.equal(M.check(t, Object.fromEntries(a.fields.map(f => [f.key, (f.correct + 1) % f.options.length]))).ok, false, where); }
    if (a.type === 'list') { assert.equal(M.check(t, Object.fromEntries(a.fields.map(f => [f.key, f.num ? '999999' : 'Quatsch']))).ok, false, where); assert.equal(M.check(t, {}).empty, true, where); }
    if (a.type === 'choice') { assert.equal(new Set(a.options.map(o => o.text)).size, a.options.length, `${where} duplicate options`); assert.equal(M.check(t, (a.correct + 1) % a.options.length).ok, false, where); }
    if (a.type === 'tf') assert.equal(M.check(t, a.items.map(i => !i.truth)).ok, false, where);
    if (a.type === 'cloze') for (const p of a.parts.filter(x => typeof x !== 'string')) assert.equal(new Set(p.options).size, p.options.length, `${where} duplicate gap options`);
  });
});
test('geo: every topic has a task for every stage', () => {
  for (const topic of G.TOPIC_IDS) for (const stage of [1, 2, 3]) assert.equal(G.pickGen(topic, stage).topic, topic, `${topic} ${stage}`);
});
test('geo: the 28 test questions are word for word the sheet and add up to 80 points', () => {
  assert.equal(G.Q.length, 28); assert.deepEqual(G.Q.map(q => q.n), Array.from({ length: 28 }, (_, i) => i + 1));
  assert.equal(G.Q.reduce((s, q) => s + q.p, 0), 80);
  assert.equal(G.QBY[1].q, 'Skizziere die Maslowsche Bedürfnispyramide');
  assert.equal(G.QBY[20].q, 'Welche Möglichkeit hat ein Staat, Preise zu beeinflussen?');
  assert.equal(G.QBY[28].q, 'Nenne 2 Kritikpunkte am BIP');
  for (const q of G.Q) { assert.ok(!q.missing, `question ${q.n} is checked against the book`); assert.ok(q.page >= 8 && q.page <= 59, `question ${q.n} page`); }
  assert.match(G.QBY[24].model, /Inlandsprinzip/); assert.match(G.QBY[24].model, /Inländerprinzip/);
  const crit = { answer: G.QBY[28].answer() };
  assert.equal(M.check(crit, { l0: 'sagt nichts über die Infrastruktur aus', l1: 'wie gesund oder krank die Bevölkerung ist' }).ok, true, 'Lernzettel answers count');
  assert.equal(M.check(crit, { l0: 'Schwarzarbeit (Pfusch)', l1: 'Umweltschäden erhöhen das BIP' }).ok, true);
  assert.equal(M.check(crit, { l0: 'Pfusch', l1: 'Schwarzmarkt' }).ok, false, 'both are Schattenwirtschaft');
});
test('geo: typed lists accept any order, typos and book synonyms, and name typical mistakes', () => {
  const sa = n => { const q = G.QBY[n]; return { answer: q.answer() }; };
  assert.equal(M.check(sa(14), { l0: 'Vorsorgesparen', l1: 'zwecksparen', l2: 'Ertragsparen' }).ok, true);
  assert.equal(M.check(sa(9), { l0: 'Standort', l1: 'Anbau-Boden', l2: 'abbauboden' }).ok, true);
  assert.equal(M.check(sa(12), { l0: 'innerbetrieblich', l1: 'zwischenbetrieblich national', l2: 'international' }).ok, true);
  assert.match(M.check(sa(12), { l0: 'zwischenbetrieblich', l1: '', l2: '' }).msgs.join(' '), /international/);
  const dup = M.check(sa(13), { l0: 'Geldkapital', l1: 'Geld', l2: 'Sozialkapital' });
  assert.equal(dup.ok, false); assert.match(dup.msgs.join(' '), /schon genannt/);
  const maslow = M.check(sa(1), { l0: 'Grundbedürfnisse', l1: 'Soziale Bedürfnisse', l2: 'Sicherheit', l3: 'Anerkennung', l4: 'Selbstverwirklichung' });
  assert.equal(maslow.ok, false); assert.equal(maslow.score, 0.6); assert.match(maslow.msgs.join(' '), /gehört nicht hierher/);
  assert.equal(M.check(sa(11), { v: 'kürzere Einschulungszeit', n: 'Entfremdung der Arbeit' }).ok, true);
  assert.equal(M.check(sa(11), { v: 'Entfremdung', n: 'monotone Arbeit' }).ok, false);
  const twoMeasures = M.check(sa(20), { l0: 'Höchstpreis', l1: 'Subventionen' });
  assert.equal(twoMeasures.ok, true);
  assert.equal(twoMeasures.score, 1);
  assert.equal(twoMeasures.fields.some(field => field.want), false);
  assert.equal(M.check(sa(20), { l0: 'Höchstpreis' }).score, 0.5);
  assert.match(M.check(sa(15), { l0: 'Nettoinvestition', l1: '', l2: '', l3: '' }).msgs.join(' '), /Abschreibung/);
});
test('geo: book numbers come out right (elasticity, Sparquote, Rentabilität)', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const t = G.makeTask('r-elast', 2, seed), lead = t.lead, [dp, dq] = [...lead.matchAll(/(\d+) %/g)].map(m => Number(m[1]));
    assert.equal(M.check(t, { e: String(-dq / dp).replace('.', ',') }).ok, true, lead);
    if (dq) assert.match(M.check(t, { e: String(dq / dp).replace('.', ',') }).msgs.join(' '), /negativ/, lead);
  }
  const q = G.makeTask('k-save', 3, 5), [inc, sav] = [...q.lead.matchAll(/([\d.]+),00 EUR/g)].map(m => Number(m[1].replace(/\./g, '')));
  assert.equal(M.check(q, { q: String(sav / inc * 100).replace('.', ',') }).ok, true);
});
test('geo test simulation: full test is the whole sheet, half and short are random parts', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const full = G.buildTest(seed, 'full');
    assert.equal(full.tasks.length, 28); assert.equal(full.points, 80);
    assert.deepEqual(full.tasks.map(t => t.title), G.Q.map(q => `Frage ${q.n}`));
    assert.equal(full.tasks[6].parts.length, 2);
    const half = G.buildTest(seed, 'half'), short = G.buildTest(seed, 'short');
    assert.equal(half.tasks.length, 14); assert.equal(short.tasks.length, 7);
    const nums = short.tasks.map(t => Number(t.title.slice(6))); assert.deepEqual(nums, [...nums].sort((x, y) => x - y));
  }
});
test('all 29 short exam answers pass their own grading and fit the point-based word limits', () => {
  const wordLimits = [0, 12, 20, 25, 35, 35, 35];
  const sequence = G.sequence();
  const exam = G.buildTest(1, 'full');
  const parts = exam.tasks.flatMap((task, i) => task.parts.map((part, index) => ({ q: G.Q[i], part, index })));
  assert.equal(sequence.length, 29);
  assert.equal(parts.length, sequence.length);
  parts.forEach(({ q, part, index }, i) => {
    const task = sequence[i], where = task.kicker;
    const lines = G.testAnswer(q, index);
    assert.equal(task.qn, q.n, where);
    assert.ok(lines.join(' ').trim().split(/\s+/).length <= wordLimits[part.points], where);
    let response = lines.join('\n');
    if (task.answer.type === 'list') {
      const entries = lines.flatMap(line => line.split(' / '));
      assert.equal(entries.length, task.answer.fields.length, where);
      response = Object.fromEntries(task.answer.fields.map((field, j) => [field.key, entries[j]]));
      assert.equal(M.check(part, response).ok, true, `exam ${where}`);
    }
    const result = M.check(task, response);
    assert.equal(result.ok, true, where);
    if (q.n === 20) {
      assert.equal(result.fields.filter(field => field.state === 'ok').length, 4);
      assert.equal(task.solution.length, 2);
    }
    assert.match(task.solution[0], /^\*\*Testantwort:\*\*/);
    for (const line of lines) assert.ok(task.solution[0].includes(line), where);
    assert.match(task.solution[1], /^Aus dem Buch \(S\. \d+(?:–\d+)?\): /);
    assert.ok(task.solution[1].endsWith(q.model), where);
    if (part.answer.type === 'selfcheck') {
      assert.equal(part.answer.model, task.solution[0], where);
      assert.deepEqual(part.answer.checklist, q.check, where);
      assert.equal(part.solution[0], task.solution[1], where);
    } else {
      assert.deepEqual(part.solution, task.solution, where);
    }
  });
});

function app(store = new Map()) {
  const root = path.resolve(__dirname, '../dist');
  const { window } = parseHTML(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  const { document } = window;
  const localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  document.querySelectorAll('dialog').forEach(d => { d.showModal = () => d.setAttribute('open', ''); d.close = () => d.removeAttribute('open'); });
  const context = vm.createContext({ window, document, console, crypto: webcrypto, localStorage, requestAnimationFrame: fn => fn(), setTimeout: () => 1, clearTimeout: () => {}, Blob, URL, TextDecoder, TextEncoder });
  for (const script of ['theme.js', 'core.js', 'seed.js', 'mathcore.js', 'math.js', 'rwcore.js', 'rw.js', 'bwpcore.js', 'bwp.js', 'encore.js', 'en.js', 'twacore.js', 'twa.js', 'geocore.js', 'geo.js', 'trainer.js', 'drill.js', 'app.js', 'effects.js', 'calc.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, script), 'utf8'), context, { filename: script });
    if (script === 'core.js') window.WWCore = context.WWCore;
    if (script === 'mathcore.js') window.WWMath = context.WWMath;
    if (script === 'rwcore.js') window.WWRw = context.WWRw;
    if (script === 'bwpcore.js') window.WWBwp = context.WWBwp;
    if (script === 'encore.js') window.WWEn = context.WWEn;
    if (script === 'twacore.js') window.WWTwa = context.WWTwa;
    if (script === 'geocore.js') window.WWGeo = context.WWGeo;
  }
  const $ = s => document.querySelector(s);
  const click = sel => { const el = typeof sel === 'string' ? $(sel) : sel; assert.ok(el, `Missing element ${sel}`); el.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true })); };
  const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
  return { $, click, fire, store, window, document, data: () => JSON.parse(store.get('wortwechsel.v1')), text: () => $('#main').textContent };
}

test('Geo is its own subject with seven topics, labs and the question catalogue', () => {
  const a = app();
  a.click('[data-subject="Geo"]');
  assert.equal(a.$('#nav-geo').hidden, false); assert.equal(a.$('#nav-twa').hidden, true); assert.equal(a.$('#nav-qa').hidden, true);
  assert.equal(a.document.body.classList.contains('subject-geo'), true);
  assert.equal(a.document.querySelectorAll('.m-topic-grid .set-card').length, 7);
  for (const s of ['Wirtschaften', 'Boden, Arbeit, Bildung', 'Markt', 'Preis', 'Kreislauf und BIP']) assert.match(a.text(), new RegExp(s));
  a.click('[data-action="m-formulas"]'); assert.equal(a.document.querySelectorAll('.geo-q').length, 28); assert.match(a.text(), /80 Punkte/); assert.equal(a.document.querySelectorAll('.geo-q.missing').length, 0);
  const goal = a.document.querySelectorAll('.geo-q .geo-qa')[6];
  const [aLabel, aAnswer, bLabel, bAnswer, book] = [...goal.children];
  assert.equal(aLabel.textContent, 'Testantwort 7a');
  assert.equal(aAnswer.querySelectorAll('li > strong').length, 3);
  assert.equal(bLabel.textContent, 'Testantwort 7b');
  assert.equal(bAnswer.querySelectorAll('li > strong').length, 2);
  assert.match(book.textContent, /^Aus dem Buch \(S\. 15\):/);
  a.click('[data-action="m-home"]'); a.click('[data-action="m-topic"][data-topic="basics"]');
  assert.equal(a.document.querySelectorAll('#m-lab .geo-lvl.on').length, 5);
  a.click('#m-lab [data-geo="hide"]'); assert.equal(a.document.querySelectorAll('#m-lab .geo-lvl.on').length, 0);
  a.click('[data-action="m-home"]'); a.click('[data-action="m-topic"][data-topic="price"]');
  assert.match(a.$('#m-lab .geo-el-res').textContent, /-1,5|−1,5/); assert.match(a.$('#m-lab .geo-el-res').textContent, /preiselastische Nachfrage/);
  a.click('[data-subject="TWA"]'); assert.equal(a.document.body.classList.contains('subject-geo'), false);
});
test('a typed list task is answered and saved as progress', () => {
  const a = app();
  a.click('[data-subject="Geo"]'); a.click('[data-action="m-topic"][data-topic="capital"]'); a.click('[data-action="m-gen"][data-gen="capital-sa"]');
  const inputs = [...a.document.querySelectorAll('[data-answer="main"] .geo-field input')];
  assert.ok(inputs.length >= 3, 'typed fields');
  const ask = a.$('.m-ask').textContent;
  const q = G.Q.find(x => ask.includes(x.q)), want = listRight(q.answer());
  inputs.forEach((inp, i) => { inp.value = Object.values(want)[i].toLowerCase(); a.fire(inp, 'input'); });
  a.click('[data-action="m-check"]');
  assert.equal(a.document.querySelectorAll('[data-answer="main"] .m-field.ok').length, inputs.length, a.$('#m-verdict')?.textContent);
  assert.equal(a.data().geo.topics.capital.right, 1);
});
test('geo test simulation can be submitted and graded', () => {
  const a = app();
  a.click('[data-subject="Geo"]'); a.click('[data-action="m-test"]');
  assert.equal(a.document.querySelectorAll('[data-action="m-exam-start"]').length, 3);
  a.click('[data-action="m-exam-start"][data-size="full"]');
  assert.equal(a.document.querySelectorAll('.m-exam .qa-test-item').length, 28); assert.ok(a.$('.m-exam .geo-field input'), 'typed list field');
  a.click('[data-action="m-exam-submit"]'); a.click('#confirm-action');
  assert.match(a.text(), /Korrektur/);
  const listSteps = a.$('[data-part-box="0-0"] .m-steps');
  assert.match(listSteps.children[0].textContent, /^Testantwort:/);
  assert.match(listSteps.children[1].textContent, /^Aus dem Buch \(S\. 8\):/);
  const written = a.$('[data-part-box="1-0"]');
  assert.ok(written.querySelector('[data-tick]'), 'self-assessment is still available in the test');
  assert.match(written.querySelector('.m-compare .qa-answer').textContent, /^Testantwort:.*Existenzbedürfnisse/s);
  assert.match(written.querySelector('.m-steps').textContent, /^Aus dem Buch \(S\. 9\):/);
  a.click('[data-action="m-exam-finish"]'); assert.equal(a.data().geo.test.runs, 1); assert.equal(a.data().twa.test.runs, 0);
});
test('geo sequence: the test questions in order, 7 as a and b, only-the-missed and shuffled variants', () => {
  const all = G.sequence();
  assert.equal(all.length, 29); assert.deepEqual([...new Set(all.map(t => t.qn))], G.Q.map(q => q.n));
  assert.match(all[6].kicker, /Frage 7a/); assert.match(all[7].kicker, /Frage 7b/);
  for (const t of all) { assert.ok(t.ask && t.answer && t.topic && G.genById(t.gen), `task ${t.qn}`); assert.equal(t.stage, 3); }
  assert.deepEqual(G.sequence({ only: [28, 3] }).map(t => t.qn), [3, 28], 'only keeps the sheet order');
  const mixed = G.sequence({ shuffle: true }, () => 0.42);
  const ids = mixed.map(t => t.qn);
  assert.deepEqual([...ids].sort((x, y) => x - y), all.map(t => t.qn)); assert.notDeepEqual(ids, all.map(t => t.qn));
  for (const tasks of [all, mixed]) {
    const sizes = Array.from({ length: 7 }, (_, pack) => tasks.filter(t => t.pack === pack).length).sort();
    assert.deepEqual(sizes, [4, 4, 4, 4, 4, 4, 5]);
    const [a, b] = tasks.filter(t => t.qn === 7);
    assert.equal(a.pack, b.pack);
  }
});
test('Geo marks free-text answers against the key ideas of each question', () => {
  const answers = [
    [2, 'Grundbedürfnisse, zum Beispiel Essen und Wohnen.', 'Existenzbedürfnisse wie warme Kleidung.'],
    [3, 'Wirtschaftlichkeit vergleicht Erträge mit Kosten. Produktivität ist Output durch Input. Rentabilität ist der Gewinn im Verhältnis zum Kapital.', 'Wirtschaftlichkeit ist Output pro Input. Produktivität sind Leistungen pro Kosten. Rentabilität ist die Verzinsung des Kapitals.'],
    [4, 'BWL betrachtet einzelne Unternehmen, VWL die Wirtschaft eines Landes.', 'BWL betrachtet die Volkswirtschaft, VWL die Abläufe in einem Unternehmen.'],
    [5, 'Mikro schaut auf einzelne Haushalte, Makro auf die ganze Wirtschaft.', 'Mikro untersucht die ganze Wirtschaft, Makro die einzelnen Betriebe.'],
    [6, 'Alle anderen Faktoren bleiben konstant.', 'Alle anderen Faktoren bleiben nicht konstant.'],
    [7, 'Ausgeglichenes Budget bedeutet, dass Einnahmen und Ausgaben gleich hoch sind.', 'Beim ausgeglichenen Budget sind die Einnahmen höher als die Ausgaben.'],
    [10, 'Man verteilt Aufgaben auf mehrere Personen, um die Produktivität zu steigern.', 'Man verteilt die Arbeit auf mehrere Personen.'],
    [16, 'Angebot ist die Menge, die zu einem Preis verkauft wird. Nachfrage ist die Menge, die zu einem Preis gekauft wird.', 'Angebot ist die Menge, die man zu einem Preis kauft. Nachfrage ist die Menge, die man zu einem Preis verkauft.'],
    [17, 'Homogene Güter, Markttransparenz, keine räumlichen oder zeitlichen Unterschiede, freier Marktzugang, keine Präferenzen.', 'Homogene Güter, Markttransparenz, keine räumlichen Unterschiede, freier Marktzugang, keine Präferenzen.'],
    [21, 'Mengenänderung in % / Preisänderung in %', 'Prozentuale Preisänderung / prozentuale Mengenänderung'],
    [22, 'Substitute ersetzen einander, Komplementärgüter nutzt man zusammen.', 'Substitute werden zusammen genutzt. Komplementärgüter können einander ersetzen.'],
    [24, 'BIP folgt dem Inlandsprinzip, BNE dem Inländerprinzip.', 'BIP folgt dem Inländerprinzip, BNE dem Inlandsprinzip.'],
    [25, 'Umsatz minus Vorleistungen', 'Vorleistungen minus Umsatz'],
    [26, 'Nominal: aktuelle Preise. Real: Preise eines Basisjahres.', 'Nominal: Preise eines Basisjahres. Real: nicht inflationsbereinigt.'],
    [27, 'BIP geteilt durch die Einwohnerzahl', 'Einwohnerzahl geteilt durch das BIP'],
  ];
  const tasks = G.sequence().filter(t => t.answer.type === 'geoText');
  assert.deepEqual(tasks.map(t => t.qn), answers.map(([n]) => n));
  tasks.forEach((task, i) => {
    const [n, right, wrong] = answers[i];
    assert.equal(M.check(task, G.QBY[n].model).ok, true, `model answer ${n}`);
    assert.equal(M.check(task, right).ok, true, `paraphrase ${n}`);
    assert.equal(M.check(task, wrong).ok, false, `wrong answer ${n}`);
    assert.equal(M.check(task, '  ').empty, true, `empty answer ${n}`);
  });
});
test('Fragen abfragen: finish a pack only after getting each of its questions right', () => {
  const a = app();
  a.click('[data-subject="Geo"]'); a.click('#nav-geo-seq');
  assert.equal(a.$('#nav-geo-seq').classList.contains('active'), true);
  const tasks = G.sequence();
  const answer = (task, correct = true) => {
    const { qn, kicker } = task;
    assert.equal(a.$('.qa-card-meta .qa-chip').textContent, kicker);
    const fields = [...a.document.querySelectorAll('[data-answer="main"] .geo-field input')];
    if (fields.length) {
      const values = correct ? Object.values(rightAnswer(task)) : ['weiß ich nicht'];
      fields.forEach((input, j) => { input.value = values[j] || ''; a.fire(input, 'input'); });
    } else {
      const ta = a.$('[data-answer="main"] textarea');
      ta.value = correct ? rightAnswer(task) : 'weiß ich nicht';
      a.fire(ta, 'input');
    }
    a.click('[data-action="m-check"]');
    assert.equal(a.$('#m-verdict strong').textContent, correct ? 'Richtig.' : 'Falsch.');
    assert.equal(a.$('[data-tick]'), null);
    assert.match(a.$('#m-reveal.open').textContent, /Musterlösung/);
    if (qn === 2) assert.match(a.$('#m-reveal').textContent, /Existenzbedürfnisse/);
  };
  const next = () => a.click('[data-action="m-next"]');
  const count = () => a.$('.qa-round-count').textContent;
  const title = () => a.$('.learning-set-name').textContent;
  const nextLabel = () => a.$('[data-action="m-next"]').textContent.trim();

  assert.equal(title(), 'Paket 1 / 7');
  assert.equal(count(), '1 / 4');
  for (const task of tasks.slice(0, 4)) {
    answer(task, task.qn === 1 || task.qn === 3);
    if (task.qn === 4) {
      assert.equal(nextLabel(), 'Offene wiederholen (2)');
      assert.equal(a.$('[data-action="m-next"][data-skip="1"]').textContent.trim(), 'Nächstes Paket');
    }
    next();
  }
  assert.equal(title(), 'Paket 1 / 7 · Wiederholung');
  assert.equal(count(), '1 / 2');
  answer(tasks[1]); next();
  answer(tasks[3], false); next();
  assert.equal(title(), 'Paket 1 / 7 · Wiederholung');
  assert.equal(count(), '1 / 1');
  answer(tasks[3]);
  assert.equal(nextLabel(), 'Nächstes Paket');
  next();
  assert.equal(title(), 'Paket 2 / 7');
  assert.equal(count(), '1 / 5');

  for (const task of tasks.slice(4)) { answer(task); next(); }
  assert.match(a.text(), /Runde geschafft.*allen 7 Paketen/);
  const stats = [...a.document.querySelectorAll('.result-stats > div')].map(el => el.textContent);
  assert.deepEqual(stats, ['29richtig', '3Fehlversuche']);
  assert.ok(a.data().geo.topics.basics.seen > 0);
});

test('Fragen abfragen: open questions never block the next pack', () => {
  const a = app();
  a.click('[data-subject="Geo"]'); a.click('#nav-geo-seq');
  for (let i = 0; i < 4; i++) {
    a.click('[data-action="m-solve"]');
    if (i < 3) a.click('[data-action="m-next"]');
  }
  const skip = a.$('[data-action="m-next"][data-skip="1"]');
  assert.equal(skip.textContent.trim(), 'Nächstes Paket');
  a.click('[data-action="m-next"][data-skip="1"]');
  assert.equal(a.$('.learning-set-name').textContent, 'Paket 2 / 7');
  assert.equal(a.$('.qa-round-count').textContent, '1 / 5');
});
