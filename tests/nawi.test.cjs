const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');
const { webcrypto } = require('node:crypto');
const M = require('../dist/mathcore.js');
const K = require('../dist/nawicore.js');

const SEEDS = 80;
const allStages = fn => { for (const g of K.GENS) for (let st = g.min; st <= g.max; st++) for (let seed = 1; seed <= SEEDS; seed++) fn(K.makeTask(g.id, st, seed), g, st, seed); };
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
  if (a.type === 'choice') return a.correct;
  if (a.type === 'tf') return a.items.map(i => i.truth);
  if (a.type === 'cloze') return a.parts.filter(p => typeof p !== 'string').map(p => p.correct);
  if (a.type === 'selfcheck') return { ticks: a.checklist.length };
  if (a.type === 'nawiText') return K.QBY[t.qn].a.join('\n');
  throw new Error(a.type);
}
function texts(t) {
  const a = t.answer, out = [t.kicker, t.lead, t.ask, ...(t.hints || []), ...(t.solution || []), t.takeaway, a.model, ...(a.checklist || [])];
  if (a.fields) for (const f of a.fields) out.push(f.label, ...(f.options || []));
  if (a.items) a.items.forEach(i => out.push(i.name ?? i.text, i.why));
  if (a.options) a.options.forEach(o => out.push(o.text));
  if (a.parts) a.parts.forEach(p => typeof p === 'string' ? out.push(p) : p.options.forEach(o => out.push(o)));
  return out.filter(x => x !== undefined && x !== null && x !== '');
}
const question = start => { const q = K.Q.find(x => x.q.startsWith(start)); assert.ok(q, start); return K.sequence({ only: [q.n] })[0]; };


test('nawi: every generator has complete texts', () => {
  allStages((t, g, st, seed) => { for (const s of texts(t)) { const where = `${g.id} st${st} seed ${seed}: ${s}`; assert.doesNotMatch(String(s), /NaN|undefined|\[object|Infinity/, where); assert.equal(String(s).includes('$'), false, where); assert.doesNotMatch(String(s), /\[[^\]]*\|/, `${where} unparsed gap`); } assert.ok(t.solution.length, g.id); });
});
test('nawi: the right answer is accepted, a wrong one is not', () => {
  allStages((t, g, st, seed) => {
    const where = `${g.id} st${st} seed ${seed}`, a = t.answer;
    assert.equal(M.check(t, rightAnswer(t)).ok, true, where);
    if (a.type === 'fields') for (const f of a.fields) { assert.ok(f.correct >= 0, `${where} ${f.label}`); assert.equal(new Set(f.options).size, f.options.length, `${where} duplicate options`); }
    if (a.type === 'list') { assert.equal(M.check(t, Object.fromEntries(a.fields.map(f => [f.key, f.num ? '999999' : 'Quatsch']))).ok, false, where); assert.equal(M.check(t, {}).empty, true, where); }
    if (a.type === 'choice') { assert.equal(new Set(a.options.map(o => o.text)).size, a.options.length, `${where} duplicate options`); assert.equal(M.check(t, (a.correct + 1) % a.options.length).ok, false, where); }
    if (a.type === 'tf') { assert.equal(a.items.length, 4, where); assert.equal(M.check(t, a.items.map(i => !i.truth)).ok, false, where); }
    if (a.type === 'cloze') for (const p of a.parts.filter(x => typeof x !== 'string')) assert.equal(new Set(p.options).size, p.options.length, `${where} duplicate gap options`);
  });
});
test('nawi: three parts, every topic has each stage and at least 4 questions', () => {
  assert.deepEqual(K.PARTS.map(p => [p.id, p.topics.length]), [['mol', 2], ['leben', 4], ['zelle', 5]]);
  for (const topic of K.TOPIC_IDS) { for (const stage of [1, 2, 3]) assert.equal(K.pickGen(topic, stage).topic, topic, `${topic} ${stage}`); assert.ok(K.Q.filter(q => q.topic === topic).length >= 4, topic); }
});
test('nawi: every short test answer passes its own grading and stays short', () => {
  const limit = [0, 12, 20, 25, 35, 40];
  for (const t of K.sequence()) {
    const q = K.QBY[t.qn], where = `${q.label} ${q.q}`;
    assert.equal(M.check(t, rightAnswer(t)).ok, true, where);
    if (q.kind === 'text') assert.ok(q.a.join(' ').split(/\s+/).length <= limit[q.p], `${where}: too long`);
    if (q.kind === 'text') assert.equal(M.check(t, 'weiß ich nicht').ok, false, where);
    assert.ok(q.why.length > 20 && q.src, `${where}: needs a reason and a source`);
    assert.match(t.solution[0], /^\*\*Testantwort:\*\*/, where);
  }
});
test('nawi: typed sentences accept paraphrases and reject swapped or wrong answers', () => {
  const cases = [
    ['Warum ist eine Kerzenflamme', 'weil sie keine zellen hat', 'weil sie zu heiß ist'],
    ['Was bedeutet Stoffwechsel', 'Es nimmt Nahrung auf, holt Energie raus und scheidet den Rest aus', 'es wächst'],
    ['Wann gehören zwei Individuen', 'wenn sie zusammen Kinder bekommen können die wieder fruchtbar sind', 'wenn sie gleich aussehen'],
    ['Pferd und Esel', 'Nein, weil das Maultier unfruchtbar ist', 'Ja, weil sie ein Junges bekommen'],
    ['Woraus bestehen die Zellwände', 'Pilze aus Chitin, Pflanzen aus Zellulose', 'Pilze aus Cellulose, Pflanzen aus Chitin'],
    ['Wie lautet die Wortgleichung', 'CO2 + H2O -> Glucose + O2', 'Zucker + Sauerstoff -> Kohlendioxid + Wasser'],
    ['Welche Wirbeltiere sind wechselwarm', 'wechselwarm sind Fische, Amphibien und Reptilien, gleichwarm Vögel und Säuger', 'wechselwarm: Vögel und Säuger, gleichwarm: Fische, Amphibien, Reptilien'],
    ['Wie unterscheiden sich Amphibien', 'Amphibien haben feuchte Haut, Reptilien Schuppen', 'Amphibien Schuppen, Reptilien feucht'],
    ['Warum klappt der Stoffaustausch', 'weil die Oberfläche im Verhältnis zum Volumen groß ist', 'weil sie schnell sind'],
    ['Welche Aufgabe hat der Zellkern', 'enthält die DNA und steuert alles', 'macht Energie'],
    ['Was bedeuten hydrophil', 'hydrophil = wasserliebend, hydrophob = wasserabweisend', 'hydrophil = wasserabweisend, hydrophob = wasserliebend'],
    ['Wie sind die zwei Membranen', 'die äußere ist glatt, die innere gefaltet', 'die äußere ist gefaltet, die innere glatt'],
    ['Wofür steht ATP', 'Adenosintriphosphat', 'Aminosäure'],
    ['Was ist der Unterschied zwischen rauem', 'raues ER macht Proteine, glattes ER Lipide', 'raues ER macht Lipide, glattes ER Proteine'],
    ['Was geschieht mit alten', 'sie werden von Enzymen abgebaut und recycelt', 'sie bleiben in der Zelle'],
    ['Was sind Saccharide', 'Saccharide sind Zucker, Lipide sind Fette', 'Saccharide sind Fette, Lipide sind Zucker'],
    ['Wie ist 1 u', 'ein Zwölftel der Masse von einem C Atom', 'die Masse von einem Wasserstoffatom'],
    ['Was sind Isomere', 'gleiche Summenformel, aber anders aufgebaut', 'Moleküle mit Kohlenstoff'],
  ];
  for (const [start, right, wrong] of cases) {
    const t = question(start);
    assert.equal(M.check(t, right).ok, true, `${start}: ${M.check(t, right).msgs}`);
    assert.equal(M.check(t, wrong).ok, false, `${start}: wrong answer accepted`);
    assert.match(M.check(t, wrong).msgs.join(' '), /Das fehlt noch/);
  }
});
test('nawi: typed lists accept normal spellings and catch traps', () => {
  const list = (start, values) => { const t = question(start); return M.check(t, Object.fromEntries(t.answer.fields.map((f, i) => [f.key, values[i] ?? '']))); };
  for (const [start, values] of [
    ['Nenne die 4 Gruppen biologischer', ['Lipide', 'Zucker', 'Nucleotide', 'Aminosäuren']],
    ['Nenne die 5 Klassen der Wirbeltiere', ['Säuger', 'Vögel', 'Lurche', 'Reptilien', 'Fische']],
    ['Die rund 2 Mio.', ['Bakterien', 'Protisten', 'Pilze', 'Pflanzen', 'Tiere']],
    ['Welche Formen bilden', ['unverzweigte Ketten', 'verzweigte Ketten', 'Ringe']],
    ['Zwischen welchen Atomen', ['C-H', 'C-O', 'C-N', 'C-C']],
    ['Nenne die 3 Arten von Membranproteinen', ['integral', 'peripher', 'transmembran']],
    ['Wie viele Elektronen', ['6', '4']],
  ]) assert.equal(list(start, values).ok, true, `${start}: ${JSON.stringify(list(start, values))}`);
  assert.match(list('Nenne die 4 Gruppen biologischer', ['Proteine']).msgs.join(' '), /Aminosäuren/);
  assert.match(list('Nenne 5 Bestandteile einer tierischen', ['Zellwand']).msgs.join(' '), /Pflanzenzelle/);
});
test('nawi: packs and tests can be limited to one part', () => {
  for (const part of K.PARTS) {
    const seq = K.sequence({ topics: part.topics }), sizes = seq.reduce((o, t) => (o[t.pack] = (o[t.pack] || 0) + 1, o), {});
    assert.equal(seq.length, K.Q.filter(q => q.part === part.id).length); assert.ok(Object.values(sizes).every(n => n >= 3 && n <= 5), JSON.stringify(sizes));
    for (let seed = 1; seed <= 20; seed++) for (const [size, n] of [['full', 12], ['short', 6]]) {
      const t = K.buildTest(seed, size, { topics: part.topics });
      assert.equal(t.tasks.length, n); assert.ok(t.tasks.every(x => x.title.startsWith(part.label)));
      assert.equal(new Set(t.tasks.map(x => x.parts[0].ask)).size, n);
    }
  }
});

function app(store = new Map()) {
  const root = path.resolve(__dirname, '../dist');
  const { window } = parseHTML(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  const { document } = window;
  const localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  document.querySelectorAll('dialog').forEach(d => { d.showModal = () => d.setAttribute('open', ''); d.close = () => d.removeAttribute('open'); });
  const context = vm.createContext({ window, document, console, crypto: webcrypto, localStorage, requestAnimationFrame: fn => fn(), setTimeout: () => 1, clearTimeout: () => {}, Blob, URL, TextDecoder, TextEncoder });
  const exported = { 'core.js': 'WWCore', 'mathcore.js': 'WWMath', 'rwcore.js': 'WWRw', 'bwpcore.js': 'WWBwp', 'encore.js': 'WWEn', 'infocore.js': 'WWInfo', 'twacore.js': 'WWTwa', 'geocore.js': 'WWGeo', 'komdcore.js': 'WWKomd', 'nawicore.js': 'WWNawi' };
  for (const script of ['theme.js', 'core.js', 'seed.js', 'mathcore.js', 'math.js', 'rwcore.js', 'rw.js', 'bwpcore.js', 'bwp.js', 'encore.js', 'en.js', 'twacore.js', 'twa.js', 'geocore.js', 'geo.js', 'komdcore.js', 'komd.js', 'nawicore.js', 'nawi.js', 'trainer.js', 'drill.js', 'app.js', 'effects.js', 'calc.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, script), 'utf8'), context, { filename: script });
    if (exported[script]) window[exported[script]] = context[exported[script]];
  }
  const $ = s => document.querySelector(s);
  const click = sel => { const el = typeof sel === 'string' ? $(sel) : sel; assert.ok(el, `Missing element ${sel}`); el.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true })); };
  const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
  return { $, click, fire, store, window, document, data: () => JSON.parse(store.get('wortwechsel.v1')), text: () => $('#main').textContent };
}


test('NAWI is its own subject with three parts, labs and a folded cheat sheet', () => {
  const a = app(), cards = () => a.document.querySelectorAll('.m-topic-grid .set-card').length;
  a.click('[data-subject="NAWI"]');
  assert.equal(a.$('#nav-nawi').hidden, false); assert.equal(a.$('#nav-komd').hidden, true); assert.equal(a.$('#nav-qa').hidden, true);
  assert.equal(a.document.body.classList.contains('subject-nawi'), true);
  assert.equal(a.$('[data-action="m-part"][data-pick="mol"]').getAttribute('aria-pressed'), 'true'); assert.equal(cards(), 2);
  assert.equal(a.$('[data-action="m-part"][data-pick=""]').textContent, 'Alles');
  a.click('#nav-nawi-formulas'); assert.equal(a.document.querySelectorAll('.ko-fold').length, 2);
  a.click('#nav-nawi [data-action="m-home"]'); a.click('[data-action="m-part"][data-pick=""]'); assert.equal(cards(), 11);
  const back = app(a.store); back.click('[data-subject="NAWI"]'); assert.equal(back.document.querySelectorAll('.m-topic-grid .set-card').length, 11);
  const open = topic => { a.click('#nav-nawi [data-action="m-home"]'); a.click(`[data-action="m-topic"][data-topic="${topic}"]`); };
  for (const t of K.TOPIC_IDS) { open(t); assert.match(a.text(), /Das Wichtigste/); }
  open('zelle');
  a.click('[data-org="golgi"]'); assert.match(a.$('.nw-res').textContent, /Golgi-Apparat: .*Vesikel/);
  a.click('[data-mode="quiz"]'); const want = a.$('.nw-res b').textContent; const id = { Zellkern: 'kern', Cytoplasma: 'cyto', Zellmembran: 'mem', Mitochondrium: 'mito', 'Raues ER': 'rer', 'Glattes ER': 'ser', 'Golgi-Apparat': 'golgi', Vesikel: 'ves', Lysosom: 'lyso', Ribosomen: 'ribo' }[want];
  a.click(`[data-org="${id}"]`); assert.match(a.$('.nw-res').textContent, /^Richtig/);
  open('carbon'); a.click('[data-bond="2"]'); assert.match(a.$('.nw-res').textContent, /Ethen/); assert.equal(a.document.querySelectorAll('.nw-h').length, 4);
});
test('NAWI: questions are graded and saved, the test runs', () => {
  const a = app();
  a.click('[data-subject="NAWI"]'); a.click('#nav-nawi-seq');
  assert.match(a.$('.qa-card-meta .qa-chip').textContent, /^Moleküle 1 · 4 Punkte$/);
  ['Lipide', 'Zucker', 'Nukleotide', 'Aminosäuren'].forEach((v, i) => { const inp = a.document.querySelectorAll('[data-answer="main"] input')[i]; inp.value = v; a.fire(inp, 'input'); });
  a.click('[data-action="m-check"]'); assert.equal(a.$('#m-verdict strong').textContent, 'Richtig.');
  a.click('[data-action="m-next"]');
  const ta = a.$('[data-answer="main"] textarea'); ta.value = 'organische Chemie, Kohlenwasserstoffe'; a.fire(ta, 'input'); a.click('[data-action="m-check"]');
  assert.equal(a.$('#m-verdict strong').textContent, 'Richtig.');
  assert.ok(a.data().nawi.topics.mol.right >= 1);
  const b = app(a.store); b.click('[data-subject="NAWI"]'); b.click('#nav-nawi-test'); b.click('[data-action="m-exam-start"][data-size="full"]');
  assert.equal(b.document.querySelectorAll('.qa-test-item').length, 12);
});
