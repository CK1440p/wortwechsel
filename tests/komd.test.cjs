const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');
const { webcrypto } = require('node:crypto');
const M = require('../dist/mathcore.js');
const K = require('../dist/komdcore.js');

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
  if (a.type === 'komdText') return K.QBY[t.qn].a.join('\n');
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

test('komd: every generator has complete texts', () => {
  allStages((t, g, st, seed) => { for (const s of texts(t)) { const where = `${g.id} st${st} seed ${seed}: ${s}`; assert.doesNotMatch(String(s), /NaN|undefined|\[object|Infinity/, where); assert.equal(String(s).includes('$'), false, where); assert.doesNotMatch(String(s), /\[[^\]]*\|/, `${where} unparsed gap`); } assert.ok(t.solution.length, g.id); });
});
test('komd: the right answer is accepted, a wrong one is not', () => {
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
test('komd: two parts with six topics each, every topic has each stage and questions', () => {
  assert.deepEqual(K.PARTS.map(p => [p.id, p.topics.length]), [['video', 6], ['audio', 6]]);
  for (const topic of K.TOPIC_IDS) { for (const stage of [1, 2, 3]) assert.equal(K.pickGen(topic, stage).topic, topic, `${topic} ${stage}`); assert.ok(K.Q.filter(q => q.topic === topic).length >= 3, topic); }
});
test('komd: every short test answer passes its own grading and stays short', () => {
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
test('komd: typed sentences accept paraphrases and reject swapped or wrong answers', () => {
  const cases = [
    ['Was ist eine Miniatur', 'ein modell das kleiner ist als in echt', 'ein kleiner Film'],
    ['Vergleiche ein klassisches Makro', 'Makro 100mm und f2.8, Probe Lens 24mm f14', 'Makro 24 mm f/14, Probe Lens 100 mm f/2,8'],
    ['Welche Regel gilt für die Verschlusszeit', 'immer das doppelte der fps', 'gleich wie die fps'],
    ['Was ist Parallaxe', 'nahe sachen bewegen sich schneller als weit entfernte', 'alles bewegt sich gleich'],
    ['Wie filmst du Zeitlupe', 'mit 50fps filmen und halb so schnell abspielen', 'mit 25 fps filmen'],
    ['Was ist der Unterschied zwischen Schwingung und Welle', 'Schwingung ist eine Bewegung hin und her, eine Welle breitet sich aus', 'Schwingung breitet sich aus, Welle geht hin und her'],
    ['Was ist die Frequenz', 'wie oft es pro Sekunde schwingt, in Hz, man hört die Tonhöhe', 'die Lautstärke in Dezibel'],
    ['Was ist die Amplitude', 'der größte Ausschlag, man hört wie laut es ist', 'die Tonhöhe'],
    ['Was sind Grundton und Obertöne', 'Der Grundton ist der tiefste Ton. Obertöne liegen darüber und machen die Klangfarbe', 'Grundton macht die Klangfarbe, Obertöne sind die tiefsten'],
    ['Erkläre Reflexion', 'Reflexion: prallt ab. Beugung: geht um die Ecke herum. Absorption: wird verschluckt', 'Reflexion: wird verschluckt. Beugung: prallt ab. Absorption: geht um die Ecke'],
    ['Was macht ein Mikrofon', 'Mikrofon macht aus Schall Strom, Lautsprecher macht aus Strom Schall', 'Mikrofon macht lauter, Lautsprecher macht leiser'],
    ['Vergleiche symmetrische', 'symmetrisch hat 3 leiter und keine störungen, unsymmetrisch hat 2 leiter', 'beide sind gleich'],
    ['Vergleiche dynamische', 'dynamische sind robust, kondensatormikrofone brauchen phantomspeisung und sind empfindlicher', 'dynamische brauchen 48 V, Kondensator ist robust'],
    ['Woher nehmen Kugel', 'Kugel überall, Niere vorne, Acht vorne und hinten', 'Kugel vorne, Niere überall, Acht seitlich'],
    ['Die REC-Taste blinkt', 'nein, man muss nochmal drücken', 'ja'],
    ['Was ist Clipping', 'wenn der ton übersteuert, man muss den pegel runter drehen', 'wenn der Akku leer ist'],
    ['Vergleiche WAV und MP3', 'WAV ist unkomprimiert, MP3 ist komprimiert und kleiner', 'WAV ist klein, MP3 ist groß'],
    ['Vergleiche Wellenform-Editor', 'Wellenform für eine einzelne Datei, Multitrack für mehrere Spuren', 'Wellenform ist blau, Multitrack ist grün'],
  ];
  for (const [start, right, wrong] of cases) {
    const t = question(start);
    assert.equal(M.check(t, right).ok, true, `${start}: ${M.check(t, right).msgs}`);
    assert.equal(M.check(t, wrong).ok, false, `${start}: wrong answer accepted`);
    assert.match(M.check(t, wrong).msgs.join(' '), /Das fehlt noch/);
    assert.equal(M.check(t, '  ').empty, true);
  }
});
test('komd: typed lists accept normal spellings', () => {
  const list = (start, values) => { const t = question(start); return M.check(t, Object.fromEntries(t.answer.fields.map((f, i) => [f.key, values[i] ?? '']))); };
  for (const [start, values] of [
    ['Nenne 3 gängige Maßstäbe', ['1:35', '1/12', '1 zu 18']],
    ['Nenne 4 Dinge, die beim Matching', ['Belichtung', 'Licht', 'Brennweite', 'Tiefenschärfe']],
    ['Wie lauten die Grundeinstellungen', ['1920x1080', '25', '1/50', 'f14']],
    ['Nenne die drei Teile eines Schallfeldes', ['Direktschall', 'erste Reflexion', 'Nachhall']],
    ['Nenne 4 Richtcharakteristiken', ['Niere', 'Superniere', 'Kugel', 'Keule']],
    ['Nenne die 4 Betriebsarten', ['MTR', 'stereo', 'stamina', '4CH']],
    ['Nenne 3 Audiostecker', ['XLR', '3,5 mm Klinke', '6,3 mm Klinke']],
    ['Ordne den XLR-Pins', ['Masse', '+', 'cold']],
    ['Welchen Frequenzbereich', ['20', '20.000']],
  ]) { const res = list(start, values); if (values.includes('+')) assert.equal(res.ok, false, start); else assert.equal(res.ok, true, `${start}: ${JSON.stringify(res)}`); }
  assert.match(list('Nenne 3 Dinge, die Schall gut', ['Beton', 'Vorhang', 'Teppich']).msgs.join(' '), /reflektieren/);
  assert.match(list('Nenne 3 passende Kamerabewegungen', ['Handkamera', 'Slider', 'Reveal']).msgs.join(' '), /vermeiden/i);
});
test('komd: question packs and tests can be limited to one part', () => {
  for (const part of K.PARTS) {
    const seq = K.sequence({ topics: part.topics }), sizes = seq.reduce((o, t) => (o[t.pack] = (o[t.pack] || 0) + 1, o), {});
    assert.equal(seq.length, K.Q.filter(q => q.part === part.id).length); assert.ok(seq.every(t => part.topics.includes(t.topic)));
    assert.ok(Object.values(sizes).every(n => n >= 3 && n <= 5), JSON.stringify(sizes)); assert.equal(seq[0].label, `${part.label} 1`);
    for (let seed = 1; seed <= 20; seed++) for (const [size, n] of [['full', 12], ['short', 6]]) {
      const t = K.buildTest(seed, size, { topics: part.topics });
      assert.equal(t.tasks.length, n); assert.ok(t.tasks.every(x => x.title.startsWith(part.label)));
      assert.equal(t.points, t.tasks.reduce((s, x) => s + x.parts[0].points, 0)); assert.equal(new Set(t.tasks.map(x => x.parts[0].ask)).size, n);
    }
  }
  const both = K.buildTest(3, 'full');
  assert.equal(both.tasks.filter(t => t.title.startsWith('Video')).length, 6);
});
test('komd: polar patterns behave like the real ones', () => {
  assert.equal(K.polar('omni', 180), 1); assert.ok(K.polar('cardioid', 180) < 0.01); assert.ok(K.polar('cardioid', 0) === 1);
  assert.ok(K.polar('figure8', 90) < 0.01); assert.equal(Math.round(K.polar('figure8', 180)), 1);
  assert.ok(K.polar('shotgun', 60) < K.polar('hyper', 60)); assert.ok(K.polar('hyper', 60) < K.polar('cardioid', 60));
});

function app(store = new Map()) {
  const root = path.resolve(__dirname, '../dist');
  const { window } = parseHTML(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  const { document } = window;
  const localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  document.querySelectorAll('dialog').forEach(d => { d.showModal = () => d.setAttribute('open', ''); d.close = () => d.removeAttribute('open'); });
  const context = vm.createContext({ window, document, console, crypto: webcrypto, localStorage, requestAnimationFrame: fn => fn(), setTimeout: () => 1, clearTimeout: () => {}, Blob, URL, TextDecoder, TextEncoder });
  const exported = { 'core.js': 'WWCore', 'mathcore.js': 'WWMath', 'rwcore.js': 'WWRw', 'bwpcore.js': 'WWBwp', 'encore.js': 'WWEn', 'infocore.js': 'WWInfo', 'twacore.js': 'WWTwa', 'geocore.js': 'WWGeo', 'komdcore.js': 'WWKomd' };
  for (const script of ['theme.js', 'core.js', 'seed.js', 'mathcore.js', 'math.js', 'rwcore.js', 'rw.js', 'bwpcore.js', 'bwp.js', 'encore.js', 'en.js', 'twacore.js', 'twa.js', 'geocore.js', 'geo.js', 'komdcore.js', 'komd.js', 'trainer.js', 'drill.js', 'app.js', 'effects.js', 'calc.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, script), 'utf8'), context, { filename: script });
    if (exported[script]) window[exported[script]] = context[exported[script]];
  }
  const $ = s => document.querySelector(s);
  const click = sel => { const el = typeof sel === 'string' ? $(sel) : sel; assert.ok(el, `Missing element ${sel}`); el.dispatchEvent(new window.Event('click', { bubbles: true, cancelable: true })); };
  const fire = (el, type) => el.dispatchEvent(new window.Event(type, { bubbles: true }));
  return { $, click, fire, store, window, document, data: () => JSON.parse(store.get('wortwechsel.v1')), text: () => $('#main').textContent };
}

test('KOMD is its own subject and the part switch limits overview, cheat sheet and is remembered', () => {
  const a = app(), cards = () => a.document.querySelectorAll('.m-topic-grid .set-card').length;
  a.click('[data-subject="KOMD"]');
  assert.equal(a.$('#nav-komd').hidden, false); assert.equal(a.$('#nav-geo').hidden, true); assert.equal(a.$('#nav-qa').hidden, true);
  assert.equal(a.document.body.classList.contains('subject-komd'), true); assert.equal(cards(), 12);
  a.click('[data-action="m-part"][data-pick="audio"]');
  assert.equal(cards(), 6); assert.match(a.text(), /Zoom H4n Pro/); assert.doesNotMatch(a.text(), /Probe Lens/);
  a.click('#nav-komd-formulas');
  assert.equal(a.document.querySelectorAll('.ko-fold').length, 6); assert.equal(a.document.querySelectorAll('.ko-q').length, K.Q.filter(q => q.part === 'audio').length);
  a.click('[data-action="m-part"][data-pick="video"]'); assert.match(a.text(), /Probe Lens/); assert.doesNotMatch(a.text(), /Zoom H4n Pro/);
  const b = app(a.store); b.click('[data-subject="KOMD"]');
  assert.equal(b.$('[data-pick="video"]').getAttribute('aria-pressed'), 'true');
  b.click('[data-pick=""]'); assert.equal(b.document.querySelectorAll('.m-topic-grid .set-card').length, 12);
});
test('KOMD: questions are asked in packs, graded, saved; the test uses the chosen part', () => {
  const a = app();
  a.click('[data-subject="KOMD"]'); a.click('[data-action="m-part"][data-pick="audio"]'); a.click('#nav-komd-seq');
  assert.match(a.$('.qa-card-meta .qa-chip').textContent, /^Audio 1 · 2 Punkte$/);
  const ta = a.$('[data-answer="main"] textarea'); ta.value = 'Schwingung: hin und her'; a.fire(ta, 'input'); a.click('[data-action="m-check"]');
  assert.equal(a.$('#m-verdict strong').textContent, 'Falsch.'); assert.match(a.$('#m-verdict').textContent, /Das fehlt noch: Welle/); assert.match(a.$('#m-reveal').textContent, /Testantwort/);
  a.click('[data-action="m-next"]');
  const two = a.$('[data-answer="main"] textarea'); two.value = K.Q.find(q => q.label === 'Audio 2').a.join(' '); a.fire(two, 'input'); a.click('[data-action="m-check"]');
  assert.equal(a.$('#m-verdict strong').textContent, 'Richtig.');
  assert.ok(a.data().komd.topics.wave.right >= 1);
  const b = app(a.store);
  b.click('[data-subject="KOMD"]'); b.click('#nav-komd-test'); b.click('[data-action="m-exam-start"][data-size="full"]');
  assert.equal(b.document.querySelectorAll('.qa-test-item').length, 12); assert.doesNotMatch(b.text(), /Video:/);
  b.click('[data-action="m-exam-submit"]');
});
test('KOMD labs: Zoom recording needs input, phantom power, a clean level and REC twice', () => {
  const a = app(), open = topic => { if (!a.$('[data-view="komd"]') || a.$('#nav-komd').hidden) a.click('[data-subject="KOMD"]'); a.click('#nav-komd [data-action="m-home"]'); a.click(`[data-action="m-topic"][data-topic="${topic}"]`); };
  for (const t of K.TOPIC_IDS) { open(t); assert.match(a.text(), /Das Wichtigste/); }
  open('zoom');
  const key = k => a.click(`[data-key="${k}"]`), msg = () => a.$('.ko-res').textContent;
  key('rec'); assert.match(msg(), /nur bereit/); key('stop'); assert.match(msg(), /nichts aufgenommen/);
  key('rec'); key('1'); assert.match(msg(), /Phantomspeisung/); key('phantom'); assert.match(msg(), /Zu leise/);
  key('up'); assert.match(msg(), /nochmals REC/); for (let i = 0; i < 4; i++) key('up'); assert.match(msg(), /Clipping/);
  key('down'); key('down'); key('rec'); assert.match(msg(), /Du nimmst auf/); key('phantom'); assert.match(msg(), /nicht während/); key('stop'); assert.match(msg(), /Geschafft/);
});
