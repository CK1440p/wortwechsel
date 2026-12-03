// Informatik: JavaScript-Grundlagen für die SA. Generators, a small browser sandbox and the check of written code. No DOM needed.
// Code tasks run the learner's code and the model solution against the same page and inputs and compare what the user would see:
// the alerts, the number of prompts, the text and style of every element after loading and after every click, and return values.
(function (root, factory) {
  const M = root.WWMath || (typeof require === 'function' ? require('./mathcore.js') : null);
  const api = factory(M);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WWInfo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const { fields, mc, makeRng } = M.kit;

  // ================= Sandbox =================
  // Names the learner's code may use from the real JavaScript runtime. Everything else is looked up in the sandbox scope.
  const ALLOW = new Set(['Number', 'String', 'Boolean', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'JSON', 'Array', 'Object', 'Date', 'undefined', 'NaN', 'Infinity', 'Error', 'TypeError', 'RangeError', 'Symbol']);
  const PREFIX_LINES = 1, FN_HEADER_LINES = 2;
  function makeEl(spec, onChange) {
    const el = { id: spec.id || '', tagName: String(spec.tag || 'div').toUpperCase(), style: {}, value: spec.value ?? '', onclick: null, _listeners: {}, _text: spec.text ?? '' };
    for (const k of ['textContent', 'innerText', 'innerHTML']) Object.defineProperty(el, k, { enumerable: false, get: () => el._text, set: v => { el._text = v === null || v === undefined ? '' : String(v); onChange?.(); } });
    el.addEventListener = (type, fn) => {
      if (typeof fn !== 'function') throw new TypeError(`addEventListener braucht als zweites eine Funktion, du hast ${fn === undefined ? 'undefined (hast du die Funktion mit () schon aufgerufen?)' : JSON.stringify(fn)} übergeben`);
      (el._listeners[type] ||= []).push(fn);
    };
    el.removeEventListener = (type, fn) => { el._listeners[type] = (el._listeners[type] || []).filter(f => f !== fn); };
    el.click = () => fire(el, 'click');
    el.getAttribute = k => k === 'id' ? el.id : null;
    return el;
  }
  function fire(el, type) {
    const ev = { type, target: el, currentTarget: el, preventDefault() {}, stopPropagation() {} };
    for (const fn of [...(el._listeners[type] || [])]) fn.call(el, ev);
    const own = el['on' + type];
    if (typeof own === 'function') own.call(el, ev);
  }
  // A seeded Math.random so the model solution and the learner's code roll the same dice.
  function seededMath(seed) {
    const r = makeRng(seed || 1), m = Object.create(Math);
    m.random = () => r.next();
    return m;
  }
  // Adds a call to a step counter at the start of every loop body, so an endless loop stops instead of freezing the page.
  const guardLoops = code => code.replace(/\b(while|for)\s*\((?:[^()]|\([^()]*\))*\)\s*\{/g, m => `${m}__g();`);
  // The getter sits at the top of the learner's block, so it still sees the functions when the code stops with an error.
  function compile(code, expose) {
    const get = `__expose(() => ({ ${expose.map(n => `${JSON.stringify(n)}: (() => { try { return typeof ${n} === 'function' ? ${n} : undefined; } catch (e) { return undefined; } })()`).join(', ')} }));`;
    return new Function('__s', `with (__s) { ${get}\n${guardLoops(String(code))}\n}`);
  }
  /** Runs code against a page. scenario: { prompts: [...], steps: [{ click: id } | { call: [name, args] }], seed, live: { prompt(msg) } } */
  function run(code, page, scenario = {}, expose = []) {
    const out = { error: null, errorLine: null, alerts: [], prompts: [], logs: [], snaps: [], returns: [], implicit: [], fns: {} };
    const els = new Map(), list = [];
    for (const spec of page || []) { const el = makeEl(spec, scenario.live?.onChange); list.push(el); if (spec.id) els.set(spec.id, el); }
    const body = makeEl({ tag: 'body' }), docListeners = {};
    const answers = [...(scenario.prompts || [])];
    const env = {
      document: {
        getElementById: id => els.get(String(id)) || null,
        querySelector: sel => { const s = String(sel).trim(); if (s.startsWith('#')) return els.get(s.slice(1)) || null; return list.find(e => e.tagName === s.toUpperCase()) || null; },
        body, title: '', addEventListener: (t, fn) => { (docListeners[t] ||= []).push(fn); },
      },
      prompt: msg => { out.prompts.push(msg === undefined ? '' : String(msg)); if (scenario.live) return scenario.live.prompt(msg); return answers.length ? String(answers.shift()) : null; },
      alert: (...a) => { const text = a.length ? String(a[0]) : ''; out.alerts.push(text); scenario.live?.alert?.(text); },
      confirm: () => true,
      console: { log: (...a) => { const t = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.logs.push(t); scenario.live?.log?.(t); }, error: (...a) => out.logs.push(a.join(' ')), warn: (...a) => out.logs.push(a.join(' ')) },
      setTimeout: () => 0, setInterval: () => 0, clearTimeout: () => {}, clearInterval: () => {},
      Math: seededMath(scenario.seed),
      __expose: f => { getter = f; },
      __g: (() => { let n = 0; return () => { if (++n > 200000) throw new Error('__LOOP__'); }; })(),
    };
    env.window = { ...env, addEventListener: (t, fn) => { (docListeners[t] ||= []).push(fn); } };
    const store = Object.create(null);
    let exposing = false, getter = null;
    const collect = () => { if (!getter) return {}; exposing = true; try { return getter(); } catch { return {}; } finally { exposing = false; } };
    const scope = new Proxy(store, {
      has: (t, k) => typeof k === 'string' && !ALLOW.has(k),
      get: (t, k) => {
        if (k === Symbol.unscopables) return undefined;
        if (k === '__exposing') return exposing;
        if (k in t) return t[k];
        if (k in env) return env[k];
        if (exposing) return undefined;
        throw new ReferenceError(`${String(k)} is not defined`);
      },
      set: (t, k, v) => { if (k === '__exposing') { exposing = !!v; return true; } if (!(k in t) && !(k in env)) out.implicit.push(k); t[k] = v; return true; },
    });
    const snap = () => Object.fromEntries([...els].map(([id, el]) => [id, { text: el._text, style: { ...el.style } }]));
    const fail = e => { out.error = e; const m = String(e?.stack || '').match(/<anonymous>:(\d+):\d+/); if (m) out.errorLine = Math.max(1, Number(m[1]) - FN_HEADER_LINES - PREFIX_LINES); };
    let fn;
    try { fn = compile(code, expose); } catch (e) { out.error = e; out.syntax = true; out.snaps.push(snap()); return out; }
    try { fn(scope); for (const f of [...(docListeners.DOMContentLoaded || []), ...(docListeners.load || [])]) f(); if (typeof env.window.onload === 'function') env.window.onload(); } catch (e) { fail(e); }
    out.fns = collect();
    out.snaps.push(snap());
    for (const step of scenario.steps || []) {
      const before = out.alerts.length;
      try {
        if (step.click) { const el = els.get(step.click); if (el) fire(el, 'click'); }
        if (step.call) { const [name, args] = step.call, f = out.fns[name]; out.returns.push(typeof f === 'function' ? { value: f(...args) } : { missing: true }); }
      } catch (e) { if (!out.error) fail(e); if (step.call) out.returns.push({ error: true }); }
      out.snaps.push(snap());
      step.alerts = out.alerts.length - before;
    }
    out.els = els;
    return out;
  }

  // ---- Error messages in German with a hint what to look for ----
  function explain(err, line) {
    const msg = String(err?.message || err), at = line ? ` (Zeile ${line})` : '';
    if (msg === '__LOOP__') return 'Dein Code hört nicht mehr auf (Endlosschleife).';
    let m;
    if ((m = msg.match(/^(.+) is not defined$/))) return /^(Alert|Prompt|Document|Number\(|function|Function)$/.test(m[1]) ? `**${m[1]}** gibt es nicht${at}. JavaScript unterscheidet Groß- und Kleinschreibung.` : `**${m[1]}** ist nicht definiert${at}. Tippfehler, falsche Groß-/Kleinschreibung oder fehlt \`let\`? Eine Variable, die in einer Funktion mit \`let\` angelegt wird, gibt es außerhalb nicht.`;
    if ((m = msg.match(/Cannot read propert(?:y|ies) of null \(reading '(.+)'\)/))) return `\`getElementById\` hat kein Element gefunden, deshalb geht **.${m[1]}** nicht${at}. Stimmt die id genau mit dem HTML überein (ohne #, in Anführungszeichen)?`;
    if ((m = msg.match(/Cannot set propert(?:y|ies) of (?:null|undefined) \(setting '(.+)'\)/))) return `**.${m[1]}** kann nicht gesetzt werden${at}: Das Element davor wurde nicht gefunden. Prüfe die id und die Schreibweise.`;
    if ((m = msg.match(/Cannot read propert(?:y|ies) of undefined \(reading '(.+)'\)/))) return `**.${m[1]}** geht nicht${at}, weil davor etwas undefined ist. Häufig: \`style\` falsch geschrieben oder eine Variable ohne Wert.`;
    if ((m = msg.match(/^(.+) is not a function$/))) return `**${m[1]}** ist keine Funktion${at}. Tippfehler im Namen (z. B. getElementByID statt getElementById) oder du rufst eine Variable auf.`;
    if (/Assignment to constant variable/.test(msg)) return `Einer \`const\`-Variable kann man keinen neuen Wert geben${at}. Nimm \`let\`, wenn sich der Wert ändert.`;
    if ((m = msg.match(/Identifier '(.+)' has already been declared/))) return `**${m[1]}** wurde zweimal mit let/const angelegt. Beim zweiten Mal ohne \`let\` schreiben.`;
    if (/Unexpected end of input/.test(msg)) return 'Am Ende fehlt etwas: meistens eine schließende **}** oder **)**.';
    if (/missing \) after argument list/.test(msg)) return 'Eine **)** fehlt, oder beim Verbinden von Text fehlt ein **+** bzw. ein Anführungszeichen.';
    if (/Unexpected token '\{'/.test(msg)) return 'Vor einer **{** fehlt etwas: meistens die schließende **)** der Klammer davor.';
    if (/Unexpected token '\}'/.test(msg)) return 'Da ist eine **}** zu viel oder an der falschen Stelle.';
    if (/Unexpected token 'else'/.test(msg)) return '**else** passt hier nicht: Steht direkt davor die schließende **}** vom if? Und kein **;** nach der Klammer?';
    if (/Invalid or unexpected token/.test(msg)) return 'Ein Zeichen passt nicht: oft ein fehlendes Anführungszeichen oder „schöne“ Anführungszeichen „…“ statt "…".';
    if (/Unexpected string/.test(msg)) return 'Zwischen Text und Variable fehlt ein **+**.';
    if (/Unexpected identifier/.test(msg)) return 'Da steht ein Wort an einer Stelle, wo es nicht hinpasst: fehlt ein **+**, ein **,** oder eine Klammer?';
    if (/Unexpected number/.test(msg)) return 'Da steht eine Zahl an einer falschen Stelle: fehlt ein **+** oder ein **,**?';
    if (/Unexpected token/.test(msg)) return `Syntaxfehler: ${msg}. Prüfe Klammern, Anführungszeichen und Strichpunkte.`;
    if (/addEventListener braucht/.test(msg)) return msg + '.';
    if (/Maximum call stack/.test(msg)) return 'Eine Funktion ruft sich immer wieder selbst auf.';
    return `Fehler${at}: ${msg}`;
  }

  // ---- Comparing what the user sees ----
  const tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim();
  const loose = s => tidy(s).toLowerCase().replace(/[.,!?:;"'„“”‚‘’«»()\-–]/g, '').replace(/\s+/g, ' ').trim();
  const COLORS = { green: '#008000', lightgreen: '#90ee90', orange: '#ffa500', red: '#ff0000', yellow: '#ffff00', blue: '#0000ff', lightblue: '#add8e6', white: '#ffffff', black: '#000000', gray: '#808080', grey: '#808080', purple: '#800080', pink: '#ffc0cb', gold: '#ffd700', lime: '#00ff00' };
  const color = v => { const s = String(v ?? '').trim().toLowerCase().replace(/\s+/g, ''); return COLORS[s] || s; };
  const sameStyle = (a, b) => color(a) === color(b);
  const q = s => `„${tidy(s)}“`;
  function diffSnap(want, got, label = id => `#${id}`) {
    for (const id of Object.keys(want)) {
      const w = want[id], g = got[id];
      if (!g) return { msg: `${label(id)} fehlt.` };
      if (tidy(w.text) !== tidy(g.text)) {
        if (loose(w.text) === loose(g.text)) continue;
        return { msg: `${label(id)} zeigt ${g.text === '' ? 'nichts' : q(g.text)}, richtig wäre ${q(w.text)}.` };
      }
      for (const k of Object.keys(w.style)) if (!sameStyle(w.style[k], g.style[k])) return { msg: `${label(id)}: \`style.${k}\` ist ${g.style[k] === undefined ? 'nicht gesetzt' : q(g.style[k])}, richtig wäre ${q(w.style[k])}.` };
    }
    return null;
  }
  function diffAlerts(want, got) {
    for (let i = 0; i < Math.max(want.length, got.length); i++) {
      if (i >= got.length) return { msg: want.length - got.length === 1 && !got.length ? `Es kommt kein \`alert\`. Erwartet: ${q(want[i])}.` : `Es fehlt ein \`alert\` mit ${q(want[i])}.` };
      if (i >= want.length) return { msg: `Ein \`alert\` zu viel: ${q(got[i])}.` };
      if (tidy(want[i]) !== tidy(got[i])) {
        if (loose(want[i]) === loose(got[i])) continue;
        return { msg: `\`alert\` zeigt ${q(got[i])}, richtig wäre ${q(want[i])}.` };
      }
    }
    return null;
  }
  // Small cosmetic differences (punctuation, capitals) still count as right but are mentioned once.
  function cosmetic(model, mine) {
    const pairs = [...model.alerts.map((a, i) => [a, mine.alerts[i]]), ...model.snaps.flatMap((s, i) => Object.keys(s).map(id => [s[id].text, mine.snaps[i]?.[id]?.text]))];
    return pairs.some(([a, b]) => b !== undefined && tidy(a) !== tidy(b) && loose(a) === loose(b));
  }
  const fmtVal = v => typeof v === 'string' ? `"${v}"` : v === undefined ? 'undefined (kein return)' : String(v);

  /** Checks a code answer: runs model and learner code for every test and returns criteria like the sketch check. */
  function checkCode(a, response) {
    const code = String(response?.code ?? '');
    if (!code.trim() || code.trim() === String(a.starter || '').trim()) return { empty: true, ok: false, score: 0, msgs: ['Schreib zuerst deinen Code.'] };
    const expose = a.expose || [], criteria = [], msgs = [];
    const probe = run(code, a.page, { prompts: (a.tests[0]?.prompts || []), seed: 7 }, expose);
    if (probe.syntax) return { ok: false, score: 0, criteria: [{ ok: false, label: `Syntaxfehler: ${explain(probe.error)}` }], msgs: [explain(probe.error)], error: true };
    // Requirements from the task text.
    for (const need of a.needs || []) {
      if (need.fn) {
        const f = probe.fns[need.fn];
        const ok = typeof f === 'function' && (need.params === undefined || f.length === need.params);
        criteria.push({ ok, label: typeof f !== 'function' ? `Es gibt keine Funktion \`${need.fn}\`. Achte auf den genauen Namen.` : ok ? `Funktion \`${need.fn}\`${need.params ? ` mit ${need.params} Parameter${need.params > 1 ? 'n' : ''}` : ''}` : `\`${need.fn}\` braucht ${need.params === 0 ? 'keine Parameter' : `${need.params} Parameter${need.params > 1 ? ' (in der Klammer, mit Komma getrennt)' : ''}`}.` });
      }
      if (need.re) criteria.push({ ok: need.re.test(code), label: need.label });
    }
    let soft = false;
    for (const test of a.tests) {
      const steps = (test.steps || []).map(s => ({ ...s }));
      const model = run(a.model, a.page, { prompts: test.prompts, steps: steps.map(s => ({ ...s })), seed: test.seed || 7 }, expose);
      const mine = run(code, a.page, { prompts: test.prompts, steps, seed: test.seed || 7 }, expose);
      let d = null;
      if (mine.error && !model.error) d = { msg: explain(mine.error, mine.errorLine), error: true };
      if (!d && model.prompts.length !== mine.prompts.length) d = { msg: mine.prompts.length < model.prompts.length ? (mine.prompts.length ? 'Es wird zu wenig mit `prompt` gefragt.' : 'Es kommt kein `prompt`. Wird die Funktion aufgerufen?') : 'Es wird zu oft mit `prompt` gefragt.' };
      if (!d) d = diffAlerts(model.alerts, mine.alerts);
      if (!d) for (let i = 0; i < model.snaps.length && !d; i++) { d = diffSnap(model.snaps[i], mine.snaps[i] || {}, id => a.names?.[id] || `#${id}`); if (d && i > 0 && test.stepLabel) d.msg = `${test.stepLabel(i)}: ${d.msg}`; }
      if (!d) for (let i = 0; i < model.returns.length && !d; i++) {
        const w = model.returns[i], g = mine.returns[i] || {}, [name, args] = test.steps.filter(s => s.call)[i].call;
        if (g.missing) d = { msg: `Es gibt keine Funktion \`${name}\`.` };
        else if (g.error) d = { msg: `\`${name}(${args.join(', ')})\` löst einen Fehler aus.` };
        else if (w.value !== g.value && !(typeof w.value === 'number' && typeof g.value === 'number' && Math.abs(w.value - g.value) < 1e-9)) d = { msg: `\`${name}(${args.join(', ')})\` gibt ${fmtVal(g.value)} zurück, richtig wäre ${fmtVal(w.value)}.${g.value === undefined ? ' Fehlt `return`?' : typeof g.value === 'string' && typeof w.value === 'number' ? ' Das ist Text statt einer Zahl.' : ''}` };
      }
      if (!d && cosmetic(model, mine)) soft = true;
      criteria.push({ ok: !d, label: d ? `${test.label}: ${d.msg}` : test.label });
      if (d && !msgs.length) msgs.push(d.msg);
    }
    // Typical causes, said once.
    const wrong = criteria.filter(c => !c.ok).length;
    if (wrong && /prompt\s*\(/.test(code) && !/Number\s*\(|parseInt|parseFloat/.test(code) && a.needsNumber) msgs.push('`prompt` liefert immer **Text**. Zum Rechnen zuerst mit `Number(...)` umwandeln.');
    if (wrong && !probe.error && a.needs?.some(n => n.fn) && !probe.prompts.length && !probe.alerts.length && a.callsOnLoad) msgs.push(`Rufe die Funktion am Ende auf: \`${a.needs.find(n => n.fn).fn}();\``);
    if (wrong && a.click && /addEventListener\s*\(\s*["']click["']\s*,\s*\w+\s*\(\s*\)/.test(code)) msgs.push('Bei `addEventListener("click", name)` den Funktionsnamen **ohne ()** schreiben, sonst wird sie sofort aufgerufen.');
    if (wrong && a.click && !/addEventListener|onclick/.test(code)) msgs.push('Der Button muss mit `addEventListener("click", …)` mit deiner Funktion verbunden werden.');
    if (soft && !wrong) msgs.push('Kleinigkeit: Satzzeichen oder Groß-/Kleinschreibung weichen etwas ab. In der SA möglichst genau wie in der Angabe schreiben.');
    const implicit = [...new Set(probe.implicit)].filter(n => !new RegExp(`\\bvar\\s+${n}\\b`).test(code));
    if (implicit.length) msgs.push(`Lege Variablen mit \`let\` an: ${implicit.map(n => `\`${n}\``).join(', ')}.`);
    const right = criteria.filter(c => c.ok).length, ok = right === criteria.length;
    return { ok, score: criteria.length ? right / criteria.length : 0, criteria, msgs: [...new Set(msgs)] };
  }
  M.types.code = { check: checkCode, tries: 99 };

  // ================= Task builders =================
  const GENS = [];
  const gen = (id, topic, label, min, max, rank, make) => GENS.push({ id, topic, label, min, max, rank, make });
  const lines = (...l) => l.join('\n');
  // The HTML file exactly like the teacher's templates.
  function htmlFile(title, page, file, style = '') {
    const body = page.map(e => `    <${e.tag}${e.id ? ` id="${e.id}"` : ''}>${e.text ?? ''}</${e.tag}>`).join('\n');
    return lines('<!DOCTYPE html>', '<html lang="de">', '<head>', '    <meta charset="UTF-8">', `    <title>${title}</title>`, ...(style ? ['    <style>', `        ${style}`, '    </style>'] : []), '</head>', '<body>', body, `    <script src="${file}"></script>`, '</body>', '</html>');
  }
  const BOX = 'border: 1px solid #999; padding: 20px; margin: 10px 0; width: 300px; text-align: center;';
  function codeTask(o) {
    return { type: 'code', file: o.file, html: htmlFile(o.title, o.page, o.file, o.css), css: o.css || '', page: o.page, starter: o.starter, model: o.model, expose: o.expose || [], needs: o.needs || [], tests: o.tests, names: o.names, needsNumber: !!o.needsNumber, callsOnLoad: o.callsOnLoad !== false, click: !!o.click };
  }
  // Stage 1 shows the skeleton, stage 2 the steps as comments, stage 3 an empty file like in the SA.
  const starterFor = (st, header, skeleton, steps) => st === 1 ? lines(header, '', skeleton) : st === 2 ? lines(header, ...steps.map(s => `// ${s}`), '', '') : lines(header, '', '');
  const shuffleNames = r => r.pick(['Hans Maulwurf', 'Lea', 'Amir', 'Sophie', 'Jonas', 'Mia', 'Luca']);

  // ---------- A: Funktion mit prompt und alert (wie „Begrüßung“) ----------
  const GREET = [
    { fn: 'begruesse', file: 'begruessung.js', title: 'Begrüßung', ask: 'nach dem Namen', q: 'Wie heißt du?', out: n => `"Hallo " + ${n} + ", willkommen!"`, ex: 'Hallo Hans Maulwurf, willkommen!', v: 'name', inputs: r => [shuffleNames(r), 'Lea'] },
    { fn: 'verabschiede', file: 'abschied.js', title: 'Abschied', ask: 'nach dem Namen', q: 'Wie heißt du?', out: n => `"Tschüss " + ${n} + ", bis morgen!"`, ex: 'Tschüss Lea, bis morgen!', v: 'name', inputs: r => [shuffleNames(r), 'Amir'] },
    { fn: 'frageFarbe', file: 'farbe.js', title: 'Lieblingsfarbe', ask: 'nach der Lieblingsfarbe', q: 'Was ist deine Lieblingsfarbe?', out: n => `"Deine Lieblingsfarbe ist " + ${n} + "."`, ex: 'Deine Lieblingsfarbe ist blau.', v: 'farbe', inputs: r => [r.pick(['blau', 'grün', 'rot']), 'gelb'] },
    { fn: 'frageStadt', file: 'stadt.js', title: 'Wohnort', ask: 'nach der Stadt, in der man wohnt', q: 'In welcher Stadt wohnst du?', out: n => `"Schön, " + ${n} + " ist eine tolle Stadt!"`, ex: 'Schön, Linz ist eine tolle Stadt!', v: 'stadt', inputs: r => [r.pick(['Linz', 'Wien', 'Graz']), 'Salzburg'] },
  ];
  const AGE = [
    { fn: 'naechstesJahr', file: 'alter.js', title: 'Alter', ask: 'nach dem Alter', q: 'Wie alt bist du?', calc: v => `(${v} + 1)`, out: e => `"Nächstes Jahr bist du " + ${e} + " Jahre alt."`, ex: 'Nächstes Jahr bist du 18 Jahre alt.', v: 'alter', inputs: () => ['17', '9'] },
    { fn: 'inMinuten', file: 'minuten.js', title: 'Minuten', ask: 'nach einer Anzahl an Stunden', q: 'Wie viele Stunden?', calc: v => `${v} * 60`, out: e => `"Das sind " + ${e} + " Minuten."`, ex: 'Das sind 120 Minuten.', v: 'stunden', inputs: () => ['2', '5'] },
    { fn: 'verdopple', file: 'verdoppeln.js', title: 'Verdoppeln', ask: 'nach einer Zahl', q: 'Gib eine Zahl ein:', calc: v => `${v} * 2`, out: e => `"Das Doppelte ist " + ${e} + "."`, ex: 'Das Doppelte ist 14.', v: 'zahl', inputs: () => ['7', '21'] },
    { fn: 'plusZehn', file: 'plus.js', title: 'Plus zehn', ask: 'nach einer Zahl', q: 'Gib eine Zahl ein:', calc: v => `(${v} + 10)`, out: e => `"Plus 10 ergibt " + ${e} + "."`, ex: 'Plus 10 ergibt 15.', v: 'zahl', inputs: () => ['5', '32'] },
  ];
  gen('f-code', 'func', 'Funktion mit prompt und alert schreiben', 1, 3, 1, (r, st) => {
    const g = r.pick(GREET), page = [{ tag: 'h1', text: g.title }], [a1, a2] = g.inputs(r);
    const model = lines(`function ${g.fn}() {`, `    let ${g.v} = prompt("${g.q}");`, `    alert(${g.out(g.v)});`, '}', '', `${g.fn}();`);
    const header = `// Aufgabe: ${g.title} (${g.file})`;
    const starter = starterFor(st, header, lines(`function ${g.fn}() {`, `    // 1. mit prompt ${g.ask} fragen und in einer Variable speichern`, '    // 2. mit alert die Ausgabe zeigen', '}', '', '// 3. die Funktion aufrufen'), [`Funktion ${g.fn} schreiben`, `darin mit prompt ${g.ask} fragen`, 'mit alert die Ausgabe zeigen', 'die Funktion aufrufen']);
    return { kicker: 'Programmieren', lead: `Schreibe eine Funktion **${g.fn}**. In der Funktion fragst du mit \`prompt\` ${g.ask}. Danach gibst du mit \`alert\` eine Ausgabe aus, z. B. „${g.ex}“. Rufe die Funktion in deinem JavaScript-File auf.`, ask: `Schreibe ${g.file}.`,
      answer: codeTask({ file: g.file, title: g.title, page, starter, model, expose: [g.fn], needs: [{ fn: g.fn, params: 0 }], tests: [{ label: `Eingabe „${a1}“`, prompts: [a1] }, { label: `Eingabe „${a2}“`, prompts: [a2] }] }),
      hints: ['Aufbau: `function name() { … }` und darunter `name();` zum Aufrufen.', `In der Funktion: \`let ${g.v} = prompt("${g.q}");\``, `Text und Variable mit **+** verbinden: \`alert(${g.out(g.v)});\``], solution: [{ code: model }] };
  });
  gen('io-code', 'io', 'Rechnen mit prompt und Number', 2, 3, 2, (r, st) => {
    const g = r.pick(AGE), page = [{ tag: 'h1', text: g.title }], [a1, a2] = g.inputs(r);
    const model = lines(`function ${g.fn}() {`, `    let ${g.v} = Number(prompt("${g.q}"));`, `    alert(${g.out(g.calc(g.v))});`, '}', '', `${g.fn}();`);
    const header = `// Aufgabe: ${g.title} (${g.file})`;
    const starter = starterFor(st, header, lines(`function ${g.fn}() {`, `    // mit prompt fragen und mit Number in eine Zahl umwandeln`, '    // rechnen und mit alert ausgeben', '}', '', `${g.fn}();`), [`Funktion ${g.fn}`, `prompt ${g.ask}, mit Number umwandeln`, 'rechnen und mit alert ausgeben', 'Funktion aufrufen']);
    return { kicker: 'Programmieren', lead: `Schreibe eine Funktion **${g.fn}**. Sie fragt mit \`prompt\` ${g.ask} und gibt mit \`alert\` das Ergebnis aus, z. B. „${g.ex}“. Rufe die Funktion auf.`, ask: `Schreibe ${g.file}.`,
      answer: codeTask({ file: g.file, title: g.title, page, starter, model, expose: [g.fn], needs: [{ fn: g.fn, params: 0 }], needsNumber: true, tests: [{ label: `Eingabe ${a1}`, prompts: [a1] }, { label: `Eingabe ${a2}`, prompts: [a2] }] }),
      hints: ['`prompt` liefert Text. `"17" + 1` ergibt "171".', `Mit Number umwandeln: \`let ${g.v} = Number(prompt("${g.q}"));\``, 'Beim Ausgeben die Rechnung in Klammern setzen, damit zuerst gerechnet wird.'], solution: [{ code: model }] };
  });
  gen('io-zwei', 'io', 'Zwei Eingaben verrechnen', 2, 3, 3, (r, st) => {
    const k = r.pick([{ fn: 'summe', title: 'Summe', op: '+', word: 'Summe' }, { fn: 'produkt', title: 'Produkt', op: '*', word: 'Produkt' }, { fn: 'differenz', title: 'Differenz', op: '-', word: 'Differenz' }]);
    const page = [{ tag: 'h1', text: k.title }];
    const model = lines(`function ${k.fn}() {`, '    let a = Number(prompt("Erste Zahl:"));', '    let b = Number(prompt("Zweite Zahl:"));', `    alert("${k.word}: " + (a ${k.op} b));`, '}', '', `${k.fn}();`);
    const starter = starterFor(st, `// Aufgabe: ${k.title}`, lines(`function ${k.fn}() {`, '    let a = Number(prompt("Erste Zahl:"));', '    // zweite Zahl fragen', '    // Ergebnis mit alert ausgeben', '}', '', `${k.fn}();`), [`Funktion ${k.fn}`, 'zwei Zahlen mit prompt fragen und umwandeln', 'Ergebnis ausgeben', 'Funktion aufrufen']);
    return { kicker: 'Programmieren', lead: `Schreibe eine Funktion **${k.fn}**, die mit zwei \`prompt\` nach zwei Zahlen fragt und mit \`alert\` „${k.word}: …“ ausgibt. Rufe sie auf.`, ask: `Schreibe ${k.fn}.js.`,
      answer: codeTask({ file: `${k.fn}.js`, title: k.title, page, starter, model, expose: [k.fn], needs: [{ fn: k.fn, params: 0 }], needsNumber: true, tests: [{ label: 'Eingaben 4 und 7', prompts: ['4', '7'] }, { label: 'Eingaben 12 und 30', prompts: ['12', '30'] }] }),
      hints: ['Zwei Variablen, beide mit `Number(prompt(...))`.', `\`alert("${k.word}: " + (a ${k.op} b));\` mit Klammern.`], solution: [{ code: model }] };
  });

  // ---------- B: if / else if mit Box (wie „Notenrechner“) ----------
  function ladderCases(r) {
    const hi = r.pick([[85, 70, 50], [90, 75, 60], [88, 72, 55], [80, 65, 50]]);
    return r.pick([
      { fn: 'zeigeNote', file: 'notenrechner.js', title: 'Notenrechner', box: 'ergebnis', boxText: 'Noch keine Note', q: 'Wie viele Punkte (0 bis 100)?', v: 'punkte', what: 'nach den Punkten (0 bis 100)', range: [0, 100], unit: ' Punkten',
        steps: [[hi[0], 'Sehr gut', 'green'], [hi[1], 'Gut', 'lightgreen'], [hi[2], 'Genügend', 'orange'], [null, 'Nicht genügend', 'red']] },
      { fn: 'zeigeTemperatur', file: 'temperatur.js', title: 'Temperatur', box: 'anzeige', boxText: 'Noch keine Temperatur', q: 'Wie viel Grad hat es?', v: 'grad', what: 'nach der Temperatur in Grad', range: [-10, 40], unit: ' Grad',
        steps: [[30, 'Heiß', 'red'], [20, 'Warm', 'orange'], [10, 'Mild', 'yellow'], [null, 'Kalt', 'lightblue']] },
      { fn: 'zeigeAkku', file: 'akku.js', title: 'Akku', box: 'akku', boxText: 'Akku unbekannt', q: 'Wie viel Prozent Akku?', v: 'prozent', what: 'nach dem Akkustand in Prozent', range: [0, 100], unit: ' %',
        steps: [[80, 'Voll', 'green'], [30, 'Halb voll', 'yellow'], [10, 'Fast leer', 'orange'], [null, 'Leer', 'red']] },
      { fn: 'zeigeStufe', file: 'level.js', title: 'Level', box: 'level', boxText: 'Kein Level', q: 'Wie viele Punkte hast du im Spiel?', v: 'punkte', what: 'nach den Spielpunkten', range: [0, 5000], unit: ' Punkten',
        steps: [[3000, 'Profi', 'gold'], [1000, 'Fortgeschritten', 'lightgreen'], [null, 'Anfänger', 'lightblue']] },
    ]);
  }
  function ladderModel(c, inFn = true) {
    const body = c.steps.map(([t, text, col], i) => {
      const head = t === null ? '} else {' : `${i ? '} else if' : 'if'} (${c.v} >= ${t}) {`;
      return lines(`    ${head}`, `        box.textContent = "${text}";`, `        box.style.backgroundColor = "${col}";`);
    }).join('\n');
    const inner = lines(`    let ${c.v} = Number(prompt("${c.q}"));`, `    let box = document.getElementById("${c.box}");`, '', body, '    }');
    return inFn ? lines(`function ${c.fn}() {`, inner, '}', '', `${c.fn}();`) : inner;
  }
  const ladderTests = c => {
    const vals = new Set();
    for (const [t] of c.steps) if (t !== null) { vals.add(t); vals.add(t - 1); }
    vals.add(c.range[0]); vals.add(c.range[1]);
    return [...vals].sort((a, b) => b - a).map(v => ({ label: `Eingabe ${v}`, prompts: [String(v)] }));
  };
  const ladderText = c => c.steps.map(([t, text, col], i) => t === null ? `darunter: „${text}“, Boxfärbung: ${col}` : `ab ${t}${c.unit}: „${text}“, Boxfärbung: ${col}`).join(' · ');
  gen('if-code', 'if', 'if / else if mit Box (wie Notenrechner)', 1, 3, 1, (r, st) => {
    const c = ladderCases(r), page = [{ tag: 'h1', text: c.title }, { tag: 'div', id: c.box, text: c.boxText }], model = ladderModel(c);
    const header = `// Aufgabe: ${c.title} (${c.file})`;
    const skel = lines(`function ${c.fn}() {`, `    let ${c.v} = Number(prompt("${c.q}"));`, `    let box = document.getElementById("${c.box}");`, '', `    if (${c.v} >= ${c.steps[0][0]}) {`, `        box.textContent = "${c.steps[0][1]}";`, `        box.style.backgroundColor = "${c.steps[0][2]}";`, '    } else if (/* … */) {', '        // …', '    } else {', '        // …', '    }', '}', '', `${c.fn}();`);
    return { kicker: 'Programmieren', lead: `Auf der Seite gibt es eine Box mit der id **${c.box}**. Schreibe eine Funktion **${c.fn}**. Sie fragt mit \`prompt\` ${c.what}. Je nach Wert steht in der Box: ${ladderText(c)}. Rufe die Funktion am Ende auf.`, ask: `Schreibe ${c.file}.`,
      answer: codeTask({ file: c.file, title: c.title, page, css: `#${c.box} { ${BOX} }`, starter: starterFor(st, header, skel, [`Funktion ${c.fn}`, 'mit prompt fragen, mit Number umwandeln', 'die Box mit getElementById holen', 'if / else if / else: textContent und style.backgroundColor setzen', 'Funktion aufrufen']), model, expose: [c.fn], needs: [{ fn: c.fn, params: 0 }], names: { [c.box]: 'Die Box' }, tests: ladderTests(c) }),
      hints: ['Mit dem **größten** Wert anfangen: `if (x >= 85)`, dann `else if (x >= 70)` …, zum Schluss `else`.', `Box holen: \`let box = document.getElementById("${c.box}");\``, 'Farbe: `box.style.backgroundColor = "green";` (backgroundColor in einem Wort, C groß).'], solution: [{ code: model }] };
  });

  // ---------- C: Klick-Events mit Zähler (wie „Lebensanzeige“) ----------
  function counterCases(r) {
    return r.pick([
      { file: 'leben.js', title: 'Lebensanzeige', v: 'leben', start: 10, delta: -1, show: 'leben', showText: n => `"Leben: " + ${n}`, btn: 'schaden', btnText: 'Schaden', fn: 'schaden', status: 'status', ladder: [['> 5', 'Alles gut'], ['> 0', 'Pass auf!'], [null, 'Game over']], text: 'mehr als 5 Leben: „Alles gut“ · 1 bis 5 Leben: „Pass auf!“ · 0 oder weniger: „Game over“', story: 'Bei jedem Klick auf „Schaden“ geht ein Leben verloren.' },
      { file: 'punkte.js', title: 'Punktezähler', v: 'punkte', start: 0, delta: 1, show: 'punkte', showText: n => `"Punkte: " + ${n}`, btn: 'treffer', btnText: 'Treffer', fn: 'treffer', status: 'status', ladder: [['>= 10', 'Gewonnen!'], ['>= 5', 'Super'], [null, 'Weiter so']], text: 'ab 10 Punkten: „Gewonnen!“ · ab 5 Punkten: „Super“ · darunter: „Weiter so“', story: 'Bei jedem Klick auf „Treffer“ gibt es einen Punkt dazu.' },
      { file: 'wasser.js', title: 'Wasser trinken', v: 'glaeser', start: 0, delta: 1, show: 'glaeser', showText: n => `"Gläser: " + ${n}`, btn: 'trinken', btnText: 'Glas getrunken', fn: 'trinken', status: 'status', ladder: [['>= 8', 'Genug getrunken'], ['>= 4', 'Halbzeit'], [null, 'Trink mehr!']], text: 'ab 8 Gläsern: „Genug getrunken“ · ab 4 Gläsern: „Halbzeit“ · darunter: „Trink mehr!“', story: 'Bei jedem Klick auf „Glas getrunken“ kommt ein Glas dazu.' },
      { file: 'akkuspiel.js', title: 'Akku', v: 'akku', start: 100, delta: -10, show: 'akku', showText: n => `"Akku: " + ${n} + " %"`, btn: 'benutzen', btnText: 'Handy benutzen', fn: 'benutzen', status: 'status', ladder: [['> 50', 'Gut'], ['> 20', 'Bald laden'], [null, 'Jetzt laden!']], text: 'mehr als 50 %: „Gut“ · mehr als 20 %: „Bald laden“ · sonst: „Jetzt laden!“', story: 'Bei jedem Klick auf „Handy benutzen“ sinkt der Akku um 10.' },
    ]);
  }
  function counterModel(c) {
    const ladder = c.ladder.map(([cond, text], i) => cond === null ? lines('    } else {', `        status.textContent = "${text}";`) : lines(`    ${i ? '} else if' : 'if'} (${c.v} ${cond}) {`, `        status.textContent = "${text}";`)).join('\n');
    return lines(`let ${c.v} = ${c.start};`, '', `function ${c.fn}() {`, `    ${c.v} = ${c.v} ${c.delta < 0 ? '-' : '+'} ${Math.abs(c.delta)};`, `    document.getElementById("${c.show}").textContent = ${c.showText(c.v)};`, '', `    let status = document.getElementById("${c.status}");`, ladder, '    }', '}', '', `document.getElementById("${c.btn}").addEventListener("click", ${c.fn});`);
  }
  gen('ev-code', 'event', 'Button-Klick mit Zähler (wie Lebensanzeige)', 1, 3, 1, (r, st) => {
    const c = counterCases(r);
    // The start text of the status box follows the same rules as after a click.
    const statusAt = n => { const v = n; for (const [cond, text] of c.ladder) { if (cond === null) return text; const [op, lim] = cond.split(' '); const l = Number(lim); if ((op === '>' && v > l) || (op === '>=' && v >= l)) return text; } return ''; };
    const page = [{ tag: 'h1', text: c.title }, { tag: 'p', id: c.show, text: run(`document.getElementById("x").textContent = ${c.showText(String(c.start))};`, [{ id: 'x', tag: 'p' }]).snaps[0].x.text }, { tag: 'div', id: c.status, text: statusAt(c.start) }, { tag: 'button', id: c.btn, text: c.btnText }];
    const model = counterModel(c), header = `// Aufgabe: ${c.title} (${c.file})`;
    const skel = lines(`let ${c.v} = ${c.start};`, '', `function ${c.fn}() {`, `    // ${c.v} ändern`, `    // Anzeige #${c.show} aktualisieren`, `    // Box #${c.status} mit if / else if / else setzen`, '}', '', `document.getElementById("${c.btn}").addEventListener("click", ${c.fn});`);
    const n = 12;
    return { kicker: 'Programmieren', lead: `Auf der Seite gibt es die Anzeige **${c.show}** (startet bei ${c.start}), eine Box **${c.status}** und den Button **${c.btn}**. ${c.story} Die Anzeige ${c.show} zeigt den aktuellen Wert, z. B. ${run(`document.getElementById("x").textContent = ${c.showText(String(c.start + c.delta * 3))};`, [{ id: 'x', tag: 'p' }]).snaps[0].x.text}. Die Box ${c.status} zeigt: ${c.text}.`, ask: `Schreibe ${c.file}.`,
      answer: codeTask({ file: c.file, title: c.title, page, css: `#${c.status} { ${BOX} }`, starter: starterFor(st, header, skel, ['globale Variable mit dem Startwert', `Funktion ${c.fn}: Wert ändern, Anzeige und Box setzen`, 'Button mit addEventListener verbinden']), model, expose: [c.fn], needs: [], click: true, callsOnLoad: false, names: { [c.show]: `Die Anzeige #${c.show}`, [c.status]: `Die Box #${c.status}` },
        tests: [{ label: `${n}-mal auf „${c.btnText}“ klicken`, steps: Array.from({ length: n }, () => ({ click: c.btn })), stepLabel: i => `Nach ${i} Klick${i > 1 ? 's' : ''}` }] }),
      hints: [`Die Variable muss **außerhalb** der Funktion stehen (global), sonst startet sie bei jedem Klick neu.`, `Button verbinden: \`document.getElementById("${c.btn}").addEventListener("click", ${c.fn});\` (ohne Klammern nach ${c.fn}).`, 'Text zusammenbauen: `"Leben: " + leben`.'], solution: [{ code: model }] };
  });

  // ---------- D: Parameter und return (wie „Zwei Zahlen addieren“) ----------
  const RET = [
    { fn: 'addiere', ps: ['zahl1', 'zahl2'], body: 'zahl1 + zahl2', calls: [[4, 7], [10, 25]], out: 'Summe: ', file: 'addiere.js', title: 'Addieren', task: 'die Summe der beiden Zahlen' },
    { fn: 'multipliziere', ps: ['a', 'b'], body: 'a * b', calls: [[3, 5], [6, 7]], out: 'Produkt: ', file: 'multipliziere.js', title: 'Multiplizieren', task: 'das Produkt der beiden Zahlen' },
    { fn: 'flaeche', ps: ['breite', 'hoehe'], body: 'breite * hoehe', calls: [[4, 5], [12, 3]], out: 'Fläche: ', file: 'flaeche.js', title: 'Rechteck', task: 'die Fläche eines Rechtecks (Breite mal Höhe)' },
    { fn: 'durchschnitt', ps: ['a', 'b'], body: '(a + b) / 2', calls: [[4, 8], [7, 10]], out: 'Durchschnitt: ', file: 'durchschnitt.js', title: 'Durchschnitt', task: 'den Durchschnitt der beiden Zahlen' },
    { fn: 'bruttopreis', ps: ['netto'], body: 'netto * 1.2', calls: [[50], [120]], out: 'Brutto: ', file: 'brutto.js', title: 'Bruttopreis', task: 'den Preis mit 20 % Umsatzsteuer (netto mal 1.2)' },
    { fn: 'differenz', ps: ['a', 'b'], body: 'a - b', calls: [[20, 8], [5, 9]], out: 'Differenz: ', file: 'differenz.js', title: 'Differenz', task: 'die Differenz der beiden Zahlen (erste minus zweite)' },
  ];
  gen('p-code', 'param', 'Parameter und return (wie addiere)', 1, 3, 1, (r, st) => {
    const g = r.pick(RET), n = g.ps.length, page = [{ tag: 'h1', text: g.title }];
    const vars = ['ergebnis1', 'ergebnis2'];
    const model = lines(`function ${g.fn}(${g.ps.join(', ')}) {`, `    return ${g.body};`, '}', '', ...g.calls.flatMap((c, i) => [`let ${vars[i]} = ${g.fn}(${c.join(', ')});`, `alert("${g.out}" + ${vars[i]});`, '']).slice(0, -1));
    const header = `// Aufgabe: ${g.title} (${g.file})`;
    const skel = lines(`function ${g.fn}(${g.ps.join(', ')}) {`, '    // Ergebnis mit return zurückgeben', '}', '', `let ${vars[0]} = ${g.fn}(${g.calls[0].join(', ')});`, `// ${vars[0]} mit alert ausgeben`, '', `// noch einmal mit ${g.calls[1].join(' und ')} aufrufen`);
    const tests = [{ label: `Aufrufe mit ${g.calls.map(c => c.join(' und ')).join(', dann ')}` }, { label: `${g.fn}(${(n === 2 ? [2, 3] : [10]).join(', ')}) und ${g.fn}(${(n === 2 ? [0, 9] : [75]).join(', ')}) geben das Richtige zurück`, steps: [{ call: [g.fn, n === 2 ? [2, 3] : [10]] }, { call: [g.fn, n === 2 ? [0, 9] : [75]] }] }];
    return { kicker: 'Programmieren', lead: `Schreibe eine Funktion **${g.fn}** mit ${n === 2 ? 'zwei Parametern' : 'einem Parameter'}. Die Funktion gibt ${g.task} mit \`return\` zurück. Rufe sie mit ${g.calls[0].join(' und ')} auf, speichere das Ergebnis in einer Variable und gib es mit \`alert\` aus („${g.out}…“). Rufe die Funktion danach noch einmal mit ${g.calls[1].join(' und ')} auf.`, ask: `Schreibe ${g.file}.`,
      answer: codeTask({ file: g.file, title: g.title, page, starter: starterFor(st, header, skel, [`Funktion ${g.fn} mit Parametern`, 'Ergebnis mit return zurückgeben', 'aufrufen, in Variable speichern, mit alert ausgeben', 'zweiter Aufruf']), model, expose: [g.fn], needs: [{ fn: g.fn, params: n }], tests }),
      hints: [`Kopf: \`function ${g.fn}(${g.ps.join(', ')}) {\``, `Innen nur: \`return ${g.body};\``, `Aufruf: \`let ${vars[0]} = ${g.fn}(${g.calls[0].join(', ')});\` und dann \`alert("${g.out}" + ${vars[0]});\``], solution: [{ code: model }] };
  });
  gen('p-wuerfel', 'param', 'Würfel mit Seitenanzahl', 2, 3, 2, (r, st) => {
    const model = lines('function wuerfelnMitSeiten(seitenAnzahl) {', '    let wurf = Math.floor(Math.random() * seitenAnzahl) + 1;', '    return wurf;', '}', '', 'let wurf1 = wuerfelnMitSeiten(6);', 'alert("Du hast eine " + wurf1 + " gewürfelt");', '', 'let wurf2 = wuerfelnMitSeiten(20);', 'alert("Du hast eine " + wurf2 + " gewürfelt");');
    const given = lines('// Übung: Der Würfel hat immer 6 Seiten.', '// Baue die Funktion so um, dass die Seitenanzahl beim Aufruf mitgegeben wird.', '', 'function wuerfelnMitSeiten() {', '    let seitenAnzahl = 6;', '    let wurf = Math.floor(Math.random() * seitenAnzahl) + 1;', '    return wurf;', '}');
    return { kicker: 'Programmieren', lead: 'Der Würfel hat immer 6 Seiten. Baue **wuerfelnMitSeiten** so um, dass die Seitenanzahl beim Aufruf als **Parameter** mitgegeben wird. Würfle dann einmal mit 6 und einmal mit 20 Seiten und gib beide Würfe mit `alert` aus („Du hast eine … gewürfelt“).', ask: 'Ändere den Code.',
      answer: codeTask({ file: 'uebung4.js', title: 'uebung4', page: [{ tag: 'h1', text: 'uebung4' }], starter: st === 3 ? '// Übung: Würfel mit Seitenanzahl\n\n' : given, model, expose: ['wuerfelnMitSeiten'], needs: [{ fn: 'wuerfelnMitSeiten', params: 1 }], tests: [{ label: 'Würfe mit 6 und 20 Seiten', seed: 3 }, { label: 'wuerfelnMitSeiten(100) und (2) würfeln im richtigen Bereich', seed: 11, steps: [{ call: ['wuerfelnMitSeiten', [100]] }, { call: ['wuerfelnMitSeiten', [2]] }] }] }),
      hints: ['Die Zeile `let seitenAnzahl = 6;` fällt weg, `seitenAnzahl` kommt in die Klammer: `function wuerfelnMitSeiten(seitenAnzahl)`.', 'Aufruf: `let wurf1 = wuerfelnMitSeiten(6);`'], solution: [{ code: model }] };
  });

  // ---------- E: Seite ändern ohne Abfrage ----------
  const DOMS = [
    { id: 'titel', tag: 'h1', start: 'Willkommen', text: 'Hallo Informatik!', prop: 'color', val: 'blue', what: 'die Schriftfarbe', file: 'titel.js' },
    { id: 'box', tag: 'div', start: 'Leer', text: 'Heute ist Schularbeit', prop: 'backgroundColor', val: 'yellow', what: 'die Hintergrundfarbe', file: 'box.js' },
    { id: 'hinweis', tag: 'p', start: '…', text: 'Bitte leise sein!', prop: 'backgroundColor', val: 'orange', what: 'die Hintergrundfarbe', file: 'hinweis.js' },
    { id: 'preis', tag: 'p', start: 'Preis: ?', text: 'Preis: 19,90 €', prop: 'color', val: 'red', what: 'die Schriftfarbe', file: 'preis.js' },
  ];
  gen('d-code', 'dom', 'Text und Farbe ändern', 1, 3, 1, (r, st) => {
    const d = r.pick(DOMS), page = [{ tag: d.tag, id: d.id, text: d.start }];
    const model = lines(`let element = document.getElementById("${d.id}");`, `element.textContent = "${d.text}";`, `element.style.${d.prop} = "${d.val}";`);
    const header = `// Aufgabe: Seite ändern (${d.file})`;
    return { kicker: 'Programmieren', lead: `Auf der Seite gibt es ein Element mit der id **${d.id}**. Ändere mit JavaScript den Text auf „${d.text}“ und setze ${d.what} auf **${d.val}**.`, ask: `Schreibe ${d.file}.`,
      answer: codeTask({ file: d.file, title: 'Seite ändern', page, starter: starterFor(st, header, lines(`let element = document.getElementById("${d.id}");`, '// Text ändern', `// ${d.what} ändern`), ['Element mit getElementById holen', 'textContent setzen', `style.${d.prop} setzen`]), model, needs: [], callsOnLoad: false, names: { [d.id]: `#${d.id}` }, tests: [{ label: 'Nach dem Laden der Seite' }] }),
      hints: [`\`document.getElementById("${d.id}")\` (Id mit großem I, kleinem d).`, `Text: \`.textContent = "…";\``, `Farbe: \`.style.${d.prop} = "${d.val}";\``], solution: [{ code: model }] };
  });
  gen('d-prompt', 'dom', 'Eingabe auf die Seite schreiben', 2, 3, 2, (r, st) => {
    const k = r.pick([{ q: 'Wie heißt du?', pre: 'Hallo ', post: '!', id: 'gruss', start: 'Hallo!', ins: ['Lea', 'Hans Maulwurf'] }, { q: 'Was ist dein Lieblingsfach?', pre: 'Lieblingsfach: ', post: '', id: 'fach', start: 'Lieblingsfach: ?', ins: ['Informatik', 'Mathe'] }, { q: 'Wie heißt dein Haustier?', pre: 'Mein Haustier heißt ', post: '.', id: 'tier', start: 'Kein Haustier', ins: ['Bello', 'Mimi'] }]);
    const model = lines('function zeigeEingabe() {', `    let eingabe = prompt("${k.q}");`, `    document.getElementById("${k.id}").textContent = "${k.pre}" + eingabe${k.post ? ` + "${k.post}"` : ''};`, '}', '', 'zeigeEingabe();');
    return { kicker: 'Programmieren', lead: `Schreibe eine Funktion **zeigeEingabe**. Sie fragt mit \`prompt\` „${k.q}“ und schreibt die Antwort in das Element **${k.id}**, z. B. „${k.pre}${k.ins[0]}${k.post}“. Rufe die Funktion auf.`, ask: 'Schreibe den Code.',
      answer: codeTask({ file: 'eingabe.js', title: 'Eingabe', page: [{ tag: 'h1', id: k.id, text: k.start }], starter: starterFor(st, '// Aufgabe: Eingabe auf die Seite', lines('function zeigeEingabe() {', `    let eingabe = prompt("${k.q}");`, '    // Text in das Element schreiben', '}', '', 'zeigeEingabe();'), ['Funktion zeigeEingabe', 'prompt', 'textContent setzen', 'aufrufen']), model, expose: ['zeigeEingabe'], needs: [{ fn: 'zeigeEingabe', params: 0 }], names: { [k.id]: `#${k.id}` }, tests: k.ins.map(x => ({ label: `Eingabe „${x}“`, prompts: [x] })) }),
      hints: ['Statt `alert` schreibst du in `.textContent`.', `\`document.getElementById("${k.id}").textContent = "${k.pre}" + eingabe${k.post ? ` + "${k.post}"` : ''};\``], solution: [{ code: model }] };
  });

  // ================= Knowledge tasks =================
  // Output tasks are computed by actually running the snippet, so the answer is always what a browser would show.
  const outputOf = (code, prompts = []) => { const o = run(code, [], { prompts }); return o.error ? `Fehler: ${explain(o.error).replace(/\*\*/g, '').replace(/`/g, '').split('.')[0]}` : o.alerts.join(' · '); };
  const ERRTXT = 'Fehlermeldung (Code bricht ab)';
  function predict(r, { code, prompts = [], wrongs, ask = 'Was zeigt `alert` an?', why, kicker = 'Was kommt heraus?', input }) {
    const o = run(code, [], { prompts }), right = o.error ? ERRTXT : o.alerts.map(a => `„${a}“`).join(' und dann ');
    const opts = [...new Set(wrongs.map(w => w === ERRTXT ? w : w).filter(w => w !== right))].slice(0, 3);
    return { kicker, lead: input ? `Eingabe beim \`prompt\`: **${input}**` : '', snippet: { code }, ask, answer: mc(r, right, opts), hints: ['Lies den Code Zeile für Zeile und merke dir die Werte der Variablen.'], solution: [o.error ? `Der Code bricht mit einem Fehler ab: ${explain(o.error)}` : `Ausgabe: ${right}.`, ...(why ? [why] : [])] };
  }
  const al = vals => vals.map(v => `„${v}“`).join(' und dann ');

  // ---- Variablen und Datentypen ----
  gen('v-plus', 'var', 'Text und Zahlen mit + verbinden', 1, 3, 1, (r, st) => {
    const a = r.int(2, 9), b = r.int(2, 9), name = r.pick(['Lea', 'Amir', 'Mia']);
    const k = r.int(0, st === 1 ? 2 : 4);
    if (k === 0) return predict(r, { code: lines(`let a = "${a}";`, `let b = ${b};`, 'alert(a + b);'), wrongs: [`„${a + b}“`, `„${a} + ${b}“`, ERRTXT], why: 'Ist einer der beiden Werte **Text**, verbindet `+` die Texte, statt zu rechnen.' });
    if (k === 1) return predict(r, { code: lines(`let a = ${a};`, `let b = ${b};`, 'alert(a + b);'), wrongs: [`„${a}${b}“`, '„a + b“', `„${a} + ${b}“`], why: 'Zwei Zahlen: `+` rechnet.' });
    if (k === 2) return predict(r, { code: lines(`let name = "${name}";`, 'alert("Hallo " + name + "!");'), wrongs: ['„Hallo name!“', `„Hallo${name}!“`, `„"Hallo " + ${name} + "!"“`], why: 'Die Variable steht **ohne** Anführungszeichen, dann wird ihr Wert eingesetzt.' });
    if (k === 3) return predict(r, { code: lines(`let x = ${a};`, `let y = ${b};`, 'alert("Summe: " + x + y);'), wrongs: [`„Summe: ${a + b}“`, '„Summe: x + y“', ERRTXT], why: 'Von links nach rechts: Zuerst wird "Summe: " mit x verbunden, das Ergebnis ist Text, dann wird y angehängt. Mit Klammern `(x + y)` wird zuerst gerechnet.' });
    return predict(r, { code: lines(`let x = ${a};`, `let y = ${b};`, 'alert(x + y + " Äpfel");'), wrongs: [`„${a}${b} Äpfel“`, '„x + y Äpfel“', ERRTXT], why: 'Von links nach rechts: zuerst x + y gerechnet (beides Zahlen), dann der Text angehängt.' });
  });
  const TYPE_OF = [['"5"', 'String (Text)'], ['5', 'Number (Zahl)'], ['3.14', 'Number (Zahl)'], ['"Hallo"', 'String (Text)'], ['true', 'Boolean (wahr/falsch)'], ['false', 'Boolean (wahr/falsch)'], ['"true"', 'String (Text)'], ['prompt("Alter?")', 'String (Text)'], ['Number("12")', 'Number (Zahl)'], ['7 > 3', 'Boolean (wahr/falsch)'], ['"7" + 3', 'String (Text)'], ['7 + 3', 'Number (Zahl)']];
  gen('v-typ', 'var', 'Datentypen erkennen', 1, 3, 2, (r, st) => {
    const opts = ['String (Text)', 'Number (Zahl)', 'Boolean (wahr/falsch)'];
    if (st === 1) { const [v, t] = r.pick(TYPE_OF); return { kicker: 'Datentypen', ask: `Welchen Datentyp hat \`${v}\`?`, answer: mc(r, t, opts.filter(x => x !== t)), hints: ['In Anführungszeichen ist es immer Text, auch "5" oder "true".'], solution: [`\`${v}\` ist **${t}**.`] }; }
    const list = r.sample(TYPE_OF, st === 2 ? 3 : 4);
    return { kicker: 'Datentypen', ask: 'Welcher Datentyp ist das?', answer: fields(list.map(([v, t], i) => ({ type: 'sel', key: `t${i}`, label: `\`${v}\``, options: opts, correct: opts.indexOf(t) }))), hints: ['`prompt` liefert immer Text. Ein Vergleich wie `7 > 3` ergibt true oder false.'], solution: list.map(([v, t]) => `\`${v}\` → **${t}**`) };
  });
  const LETCONST = [
    ['`const pi = 3.14; pi = 3;` …', 'führt zu einem Fehler, weil eine const-Variable nicht geändert werden darf', ['funktioniert, pi ist danach 3', 'funktioniert, pi bleibt 3.14 ohne Fehler', 'macht aus pi automatisch eine let-Variable']],
    ['Wann verwendet man `let`?', 'Wenn sich der Wert der Variable später noch ändert', ['Wenn der Wert nie geändert werden darf', 'Nur für Text', 'Nur innerhalb von Funktionen']],
    ['Wann verwendet man `const`?', 'Wenn der Wert nach dem Festlegen nicht mehr geändert wird', ['Wenn der Wert sich bei jedem Klick ändert', 'Für Zähler wie leben oder punkte', 'Nur für Zahlen']],
    ['`let leben = 10;` und später `leben = leben - 1;` …', 'leben hat danach den Wert 9', ['führt zu einem Fehler, weil let zweimal fehlt', 'leben hat danach den Wert 10', 'leben ist danach der Text "leben - 1"']],
    ['Welcher Variablenname ist erlaubt?', 'meinAlter', ['mein Alter', '2alter', 'let']],
    ['`let punkte = 5;` und danach nochmal `let punkte = 7;` …', 'führt zu einem Fehler, weil punkte schon angelegt wurde', ['punkte ist danach 7', 'punkte ist danach 12', 'punkte ist danach 5']],
    ['Sind `name` und `Name` dieselbe Variable?', 'Nein, JavaScript unterscheidet Groß- und Kleinschreibung', ['Ja, Groß- und Kleinschreibung ist egal', 'Ja, aber nur bei let', 'Nur in Funktionen']],
    ['Was bewirkt `let zaehler;` ohne Wert?', 'zaehler existiert, hat aber den Wert undefined', ['Es gibt einen Fehler', 'zaehler hat den Wert 0', 'zaehler hat den Wert ""']],
  ];
  gen('v-letconst', 'var', 'let und const', 1, 3, 3, (r) => {
    const [qq, right, wrong] = r.pick(LETCONST);
    return { kicker: 'Variablen', ask: qq, answer: mc(r, right, wrong), hints: ['`let`: darf sich ändern. `const`: bleibt gleich.'], solution: [`**${right}**.`] };
  });

  // ---- prompt, alert, Number ----
  gen('io-predict', 'io', 'Was passiert mit der Eingabe?', 1, 3, 1, (r, st) => {
    const n = r.int(12, 19), k = r.int(0, st === 1 ? 1 : 3);
    if (k === 0) return predict(r, { input: n, prompts: [String(n)], code: lines('let alter = prompt("Wie alt bist du?");', 'alert(alter + 1);'), wrongs: [`„${n + 1}“`, `„alter + 1“`, ERRTXT], why: '`prompt` liefert Text. Text + 1 hängt die 1 an.' });
    if (k === 1) return predict(r, { input: n, prompts: [String(n)], code: lines('let alter = Number(prompt("Wie alt bist du?"));', 'alert(alter + 1);'), wrongs: [`„${n}1“`, `„alter + 1“`, ERRTXT], why: 'Mit `Number(...)` wird aus dem Text eine Zahl, dann wird gerechnet.' });
    if (k === 2) return predict(r, { input: n, prompts: [String(n)], code: lines('let zahl = prompt("Zahl?");', 'alert(zahl * 2);'), wrongs: [`„${n}${n}“`, `„${n}2“`, ERRTXT], why: 'Bei `*`, `-` und `/` wandelt JavaScript Text selbst in eine Zahl um. Nur `+` verbindet Texte. Trotzdem: immer `Number()` nehmen.' });
    return predict(r, { input: 'abc', prompts: ['abc'], code: lines('let zahl = Number(prompt("Zahl?"));', 'alert(zahl);'), wrongs: ['„abc“', '„0“', ERRTXT], why: '`Number("abc")` ergibt **NaN** (Not a Number), weil „abc“ keine Zahl ist.' });
  });
  const IO_MC = [
    ['Was liefert `prompt(...)` zurück?', 'Den eingegebenen Text (String)', ['Immer eine Zahl', 'Nichts, es zeigt nur etwas an', 'true oder false']],
    ['Was macht `alert("Hallo")`?', 'Zeigt ein Fenster mit „Hallo“ und einem OK-Knopf', ['Fragt nach einer Eingabe', 'Schreibt „Hallo“ auf die Webseite', 'Speichert „Hallo“ in einer Variable']],
    ['Was liefert `prompt`, wenn man auf „Abbrechen“ klickt?', 'null', ['Einen leeren Text ""', '0', 'Einen Fehler']],
    ['Was ergibt `Number("42")`?', 'Die Zahl 42', ['Den Text "42"', 'NaN', '4 und 2']],
    ['Wozu braucht man `Number(prompt(...))`?', 'Damit man mit der Eingabe rechnen kann', ['Damit der prompt schöner aussieht', 'Damit nur Text eingegeben werden kann', 'Damit alert funktioniert']],
    ['Was ist der Unterschied zwischen `prompt` und `alert`?', '`prompt` fragt etwas und liefert die Antwort, `alert` zeigt nur etwas an', ['Es gibt keinen', '`alert` fragt etwas, `prompt` zeigt nur an', '`prompt` funktioniert nur mit Zahlen']],
  ];
  gen('io-mc', 'io', 'prompt, alert und Number', 1, 3, 4, (r) => {
    const [qq, right, wrong] = r.pick(IO_MC);
    return { kicker: 'Ein- und Ausgabe', ask: qq, answer: mc(r, right, wrong), hints: ['`prompt` = fragen, `alert` = anzeigen, `Number` = in Zahl umwandeln.'], solution: [`**${right}**.`] };
  });
  const blank = (r, right, wrong) => { const options = r.shuffle([right, ...wrong]); return { options, correct: options.indexOf(right) }; };
  gen('io-cloze', 'io', 'Code ergänzen', 1, 3, 5, (r) => {
    const parts = ['let zahl =', blank(r, 'Number', ['String', 'alert', 'let']), '(', blank(r, 'prompt', ['alert', 'Number', 'console']), '("Gib eine Zahl ein:"));', blank(r, 'alert', ['prompt', 'Number', 'return']), '("Das Doppelte ist " + zahl * 2);'];
    return { kicker: 'Code ergänzen', ask: 'Ergänze den Code: Frag nach einer Zahl und zeig das Doppelte an.', answer: { type: 'cloze', parts }, hints: ['Fragen = prompt, Anzeigen = alert, Umwandeln = Number.'], solution: [{ code: 'let zahl = Number(prompt("Gib eine Zahl ein:"));\nalert("Das Doppelte ist " + zahl * 2);' }] };
  });

  // ---- Lokale und globale Variablen ----
  gen('sc-predict', 'scope', 'Lokal oder global?', 1, 3, 1, (r, st) => {
    const a = r.int(2, 9), b = r.int(10, 20), k = r.int(0, st === 1 ? 2 : 4);
    if (k === 0) return predict(r, { code: lines(`let x = ${a};`, '', 'function zeige() {', `    let x = ${b};`, '    alert(x);', '}', '', 'zeige();', 'alert(x);'), wrongs: [al([b, b]), al([a, a]), al([a, b])], ask: 'Was zeigen die beiden `alert` an?', why: `Das \`let x\` in der Funktion ist eine **neue, lokale** Variable. Außerhalb gilt weiter das globale x = ${a}.` });
    if (k === 1) return predict(r, { code: lines('function rechne() {', `    let ergebnis = ${a} * ${a};`, '}', '', 'rechne();', 'alert(ergebnis);'), wrongs: [`„${a * a}“`, '„undefined“', '„ergebnis“'], why: '`ergebnis` ist **lokal** in der Funktion angelegt. Außerhalb gibt es diese Variable nicht.' });
    if (k === 2) return predict(r, { code: lines('let zaehler = 0;', '', 'function plus() {', '    zaehler = zaehler + 1;', '}', '', ...Array.from({ length: a % 3 + 2 }, () => 'plus();'), 'alert(zaehler);'), wrongs: ['„0“', '„1“', ERRTXT], why: '`zaehler` ist **global**. Die Funktion ändert ohne `let` genau diese Variable, jeder Aufruf zählt mit.' });
    if (k === 3) return predict(r, { code: lines('function plus() {', '    let zaehler = 0;', '    zaehler = zaehler + 1;', '    alert(zaehler);', '}', '', 'plus();', 'plus();'), wrongs: [al([1, 2]), al([0, 1]), al([2, 2])], ask: 'Was zeigen die beiden `alert` an?', why: 'Die Variable wird **in** der Funktion angelegt und startet bei jedem Aufruf wieder bei 0. Darum steht der Zähler bei der Lebensanzeige außerhalb.' });
    return predict(r, { code: lines(`let punkte = ${a};`, '', 'function bonus() {', `    punkte = punkte + ${b};`, '}', '', 'alert(punkte);', 'bonus();', 'alert(punkte);'), wrongs: [al([a + b, a + b]), al([a, a]), al([b, a + b])], ask: 'Was zeigen die beiden `alert` an?', why: 'Beim ersten alert wurde bonus() noch nicht aufgerufen.' });
  });
  const SCOPE_TF = [
    ['Eine Variable, die in einer Funktion mit `let` angelegt wird, gibt es nur in dieser Funktion.', true, 'Sie ist **lokal**.'],
    ['Eine globale Variable steht außerhalb aller Funktionen und kann überall benutzt werden.', true, 'Auch Funktionen können sie lesen und ändern.'],
    ['Eine lokale Variable behält ihren Wert bis zum nächsten Aufruf der Funktion.', false, 'Sie wird bei jedem Aufruf neu angelegt.'],
    ['Für einen Zähler, der bei jedem Klick weiterzählen soll, braucht man eine globale Variable.', true, 'Eine lokale Variable würde jedes Mal neu starten.'],
    ['Parameter einer Funktion sind lokale Variablen dieser Funktion.', true, 'Sie gelten nur innerhalb der Funktion.'],
    ['Eine lokale Variable kann man nach dem Funktionsaufruf mit alert ausgeben.', false, 'Außerhalb der Funktion gibt es sie nicht: Fehler „… is not defined“.'],
  ];
  gen('sc-tf', 'scope', 'Richtig oder falsch?', 1, 3, 2, (r, st) => {
    const items = r.sample(SCOPE_TF, st + 1);
    return { kicker: 'Lokal und global', ask: 'Richtig oder falsch?', answer: { type: 'tf', items: items.map(([text, truth, why]) => ({ text, truth, why })) }, hints: ['Lokal = in der Funktion, global = außerhalb.'], solution: items.map(([t, v, w]) => `${v ? 'Richtig' : 'Falsch'}: ${t} ${w}`) };
  });

  // ---- Funktionen ----
  const FUNC_MC = [
    ['Was passiert bei diesem Code?\n`function hallo() { alert("Hi"); }`', 'Nichts, die Funktion wird nur festgelegt, aber nicht aufgerufen', ['Es kommt ein alert mit „Hi“', 'Es kommt ein Fehler', 'Es kommt ein prompt']],
    ['Wie ruft man die Funktion `hallo` auf?', '`hallo();`', ['`hallo;`', '`function hallo();`', '`call hallo;`']],
    ['Wie oft kommt der alert?\n`function f() { alert("A"); }` `f(); f(); f();`', 'Dreimal', ['Einmal', 'Gar nicht', 'Viermal']],
    ['Warum schreibt man Code in eine Funktion?', 'Damit man ihn mehrmals und genau dann ausführen kann, wenn man ihn braucht', ['Damit er schneller ist', 'Weil alert nur in Funktionen geht', 'Weil man sonst keine Variablen hat']],
    ['Welcher Funktionskopf ist richtig?', '`function zeigeNote() {`', ['`function zeigeNote {`', '`zeigeNote function() {`', '`function: zeigeNote() {`']],
  ];
  gen('f-mc', 'func', 'Funktionen verstehen', 1, 3, 2, (r) => {
    const [qq, right, wrong] = r.pick(FUNC_MC);
    return { kicker: 'Funktionen', ask: qq.replace('\n', ' '), answer: mc(r, right, wrong), hints: ['Festlegen mit `function name() { … }`, ausführen mit `name();`.'], solution: [`**${right.replace(/`/g, '')}**.`] };
  });
  gen('f-cloze', 'func', 'Funktion ergänzen', 1, 3, 3, (r) => {
    const parts = [blank(r, 'function', ['let', 'return', 'if']), 'begruesse() {   let name =', blank(r, 'prompt', ['alert', 'Number', 'return']), '("Wie heißt du?");', blank(r, 'alert', ['prompt', 'return', 'document']), '("Hallo " + name + ", willkommen!");   }', blank(r, 'begruesse();', ['begruesse;', 'function begruesse();', 'return begruesse;'])];
    return { kicker: 'Code ergänzen', ask: 'Ergänze die Funktion und ihren Aufruf.', answer: { type: 'cloze', parts }, hints: ['Funktion festlegen mit `function`, aufrufen mit Name und `();`'], solution: [{ code: 'function begruesse() {\n    let name = prompt("Wie heißt du?");\n    alert("Hallo " + name + ", willkommen!");\n}\n\nbegruesse();' }] };
  });

  // ---- Parameter und Rückgabewert ----
  gen('p-predict', 'param', 'Was gibt die Funktion zurück?', 1, 3, 3, (r, st) => {
    const a = r.int(2, 9), b = r.int(2, 9), k = r.int(0, st === 1 ? 1 : 3);
    if (k === 0) return predict(r, { code: lines('function verdopple(zahl) {', '    return zahl * 2;', '}', '', `let ergebnis = verdopple(${a}) + 1;`, 'alert(ergebnis);'), wrongs: [`„${a * 2}“`, `„${(a + 1) * 2}“`, '„undefined“'], why: `verdopple(${a}) gibt ${a * 2} zurück, dazu kommt 1.` });
    if (k === 1) return predict(r, { code: lines('function addiere(x, y) {', '    return x + y;', '}', '', `alert(addiere(${a}, ${b}));`), wrongs: [`„${a}${b}“`, '„x + y“', '„undefined“'], why: `Beim Aufruf bekommt x den Wert ${a} und y den Wert ${b}.` });
    if (k === 2) return predict(r, { code: lines('function zeige(zahl) {', '    alert(zahl * 2);', '}', '', `let ergebnis = zeige(${a});`, 'alert(ergebnis);'), wrongs: [al([a * 2, a * 2]), al([a * 2]), al([a, a * 2])], ask: 'Was zeigen die `alert` an?', why: 'Die Funktion hat **kein return**. Sie zeigt zwar etwas an, liefert aber `undefined` zurück.' });
    return predict(r, { code: lines('function teste(a, b) {', '    return a - b;', '}', '', `alert(teste(${b}, ${a}));`), wrongs: [`„${a - b}“`, `„${b}${a}“`, '„a - b“'], why: 'Die Werte kommen in der Reihenfolge der Parameter an: der erste Wert in a, der zweite in b.' });
  });
  const PARAM_MC = [
    ['Was macht `return` in einer Funktion?', 'Es gibt einen Wert an die Stelle zurück, an der die Funktion aufgerufen wurde', ['Es zeigt den Wert in einem Fenster an', 'Es startet die Funktion neu', 'Es fragt nach einer Eingabe']],
    ['`function flaeche(breite, hoehe)`: Was sind breite und hoehe?', 'Parameter: Platzhalter für die Werte beim Aufruf', ['Globale Variablen', 'Rückgabewerte', 'Fehlermeldungen']],
    ['Bei `addiere(4, 7)`: Welchen Wert hat der erste Parameter?', '4', ['7', '11', 'undefined']],
    ['Was liefert eine Funktion ohne `return`?', 'undefined', ['0', 'Den letzten berechneten Wert', 'Einen Fehler']],
    ['Wie speichert man das Ergebnis von `addiere(4, 7)`?', '`let summe = addiere(4, 7);`', ['`addiere(4, 7) = summe;`', '`let summe = addiere;`', '`return addiere(4, 7);`']],
    ['Was passiert mit Code, der in einer Funktion nach `return` steht?', 'Er wird nicht mehr ausgeführt', ['Er wird vor dem return ausgeführt', 'Er wird beim nächsten Aufruf ausgeführt', 'Er erzeugt einen Fehler']],
  ];
  gen('p-mc', 'param', 'Parameter und return verstehen', 1, 3, 4, (r) => {
    const [qq, right, wrong] = r.pick(PARAM_MC);
    return { kicker: 'Parameter', ask: qq, answer: mc(r, right, wrong), hints: ['Parameter bringen Werte **in** die Funktion, return bringt einen Wert **heraus**.'], solution: [`**${right.replace(/`/g, '')}**.`] };
  });

  // ---- Elemente holen, Text und Aussehen ändern ----
  const DOM_ERR = [
    { code: 'let box = document.getElementByID("box");', fix: '`getElementById`: am Ende ein großes I und ein kleines d.' },
    { code: 'let box = document.getElementById(box);', fix: 'Die id muss in Anführungszeichen stehen: `getElementById("box")`.' },
    { code: 'let box = document.getElementById("#box");', fix: 'Bei getElementById ohne #: `getElementById("box")`.' },
    { code: 'box.textcontent = "Hallo";', fix: '`textContent` mit großem C.' },
    { code: 'box.style.background-color = "red";', fix: 'In JavaScript ohne Bindestrich: `style.backgroundColor`.' },
    { code: 'box.style.backgroundColor = red;', fix: 'Farben sind Text und brauchen Anführungszeichen: `"red"`.' },
    { code: 'box.backgroundColor = "red";', fix: 'Dazwischen gehört `.style`: `box.style.backgroundColor`.' },
  ];
  const DOM_OK = ['let box = document.getElementById("box");', 'box.textContent = "Hallo";', 'box.style.backgroundColor = "red";', 'box.style.color = "white";'];
  gen('d-fehler', 'dom', 'Finde den Fehler', 1, 3, 3, (r) => {
    const e = r.pick(DOM_ERR), ok = r.sample(DOM_OK.filter(x => x.split('.')[1] !== e.code.split('.')[1]), 3);
    const opts = r.shuffle([e.code, ...ok]);
    return { kicker: 'Fehlersuche', ask: 'Welche Zeile ist falsch?', answer: { type: 'choice', options: opts.map(text => ({ text: `\`${text}\``, ok: text === e.code })), correct: opts.indexOf(e.code) }, hints: ['Achte auf Groß-/Kleinschreibung, Anführungszeichen und `.style`.'], solution: [`\`${e.code}\` ist falsch. ${e.fix}`] };
  });
  gen('d-cloze', 'dom', 'Element ändern ergänzen', 1, 3, 4, (r) => {
    const parts = ['let box = document.', blank(r, 'getElementById', ['getElementByID', 'getElement', 'querySelectorAll']), '("ergebnis");   box.', blank(r, 'textContent', ['textcontent', 'text', 'value']), '= "Sehr gut";   box.', blank(r, 'style', ['css', 'color', 'design']), '.', blank(r, 'backgroundColor', ['background-color', 'backgroundcolor', 'bgColor']), '= "green";'];
    return { kicker: 'Code ergänzen', ask: 'Ergänze den Code: In die Box „ergebnis“ soll „Sehr gut“ auf grünem Hintergrund.', answer: { type: 'cloze', parts }, hints: ['Genau so schreiben: getElementById, textContent, style.backgroundColor.'], solution: [{ code: 'let box = document.getElementById("ergebnis");\nbox.textContent = "Sehr gut";\nbox.style.backgroundColor = "green";' }] };
  });
  const STYLE_MC = [['die Hintergrundfarbe', 'backgroundColor'], ['die Schriftfarbe', 'color'], ['die Schriftgröße', 'fontSize'], ['die Breite', 'width'], ['den Rahmen', 'border']];
  gen('d-style', 'dom', 'Welche style-Eigenschaft?', 1, 2, 5, (r) => {
    const [what, prop] = r.pick(STYLE_MC), wrong = r.sample(STYLE_MC.filter(x => x[1] !== prop).map(x => `\`box.style.${x[1]}\``), 2).concat(prop === 'backgroundColor' ? ['`box.style.background-color`'] : ['`box.' + prop + '`']);
    return { kicker: 'Aussehen ändern', ask: `Womit änderst du ${what} von \`box\`?`, answer: mc(r, `\`box.style.${prop}\``, wrong), hints: ['Immer über `.style.` und ohne Bindestrich (zusammengeschrieben, zweites Wort groß).'], solution: [`\`box.style.${prop} = …;\``] };
  });
  gen('d-predict', 'dom', 'Was steht danach auf der Seite?', 2, 3, 6, (r) => {
    const t1 = r.pick(['Hallo', 'Start', 'Bitte warten']), t2 = r.pick(['Fertig', 'Geschafft', 'Los geht’s']);
    const code = lines('let box = document.getElementById("box");', `box.textContent = "${t1}";`, `box.textContent = "${t2}";`, 'box.style.backgroundColor = "green";', 'box.style.backgroundColor = "red";');
    const right = `„${t2}“ auf rotem Hintergrund`;
    return { kicker: 'Was passiert?', snippet: { code }, ask: 'Was zeigt die Box am Ende?', answer: mc(r, right, [`„${t1}“ auf grünem Hintergrund`, `„${t1}${t2}“ auf rotem Hintergrund`, `„${t2}“ auf grünem Hintergrund`]), hints: ['Jede Zuweisung **ersetzt** den alten Wert.'], solution: [`${right}: Der zweite Wert überschreibt jeweils den ersten.`] };
  });

  // ---- Klick-Events ----
  const EV_MC = [
    ['Wie verbindet man den Button „schaden“ richtig mit der Funktion schaden?', '`document.getElementById("schaden").addEventListener("click", schaden);`', ['`document.getElementById("schaden").addEventListener("click", schaden());`', '`document.getElementById("schaden").addEventListener(schaden, "click");`', '`document.getElementById("schaden").addEventListener("onclick", schaden);`']],
    ['Was passiert bei `addEventListener("click", schaden())` mit Klammern?', 'schaden wird sofort einmal beim Laden ausgeführt, beim Klick passiert nichts', ['Es funktioniert genauso wie ohne Klammern', 'schaden wird bei jedem Klick zweimal ausgeführt', 'Der Button verschwindet']],
    ['Wie heißt das Ereignis für einen Mausklick?', '`"click"`', ['`"onclick"`', '`"press"`', '`"mouse"`']],
    ['Warum steht `let leben = 10;` außerhalb der Funktion?', 'Damit der Wert zwischen den Klicks erhalten bleibt', ['Weil let in Funktionen verboten ist', 'Damit der Button schneller reagiert', 'Damit leben bei jedem Klick wieder 10 ist']],
    ['Wann wird die Funktion bei `addEventListener("click", schaden)` ausgeführt?', 'Jedes Mal, wenn auf den Button geklickt wird', ['Einmal beim Laden der Seite', 'Nur beim ersten Klick', 'Nie']],
  ];
  gen('ev-mc', 'event', 'Klick-Events verstehen', 1, 3, 2, (r) => {
    const [qq, right, wrong] = r.pick(EV_MC);
    return { kicker: 'Klick-Events', ask: qq, answer: mc(r, right, wrong), hints: ['Den Funktionsnamen **ohne** Klammern übergeben: Der Browser ruft sie beim Klick auf.'], solution: [`**${right.replace(/`/g, '')}**`] };
  });
  gen('ev-predict', 'event', 'Was steht nach den Klicks da?', 2, 3, 3, (r) => {
    const start = r.pick([10, 5, 3]), clicks = r.int(2, 4) + (start > 5 ? 3 : 0), local = r.chance(0.35);
    const code = local ? lines('function schaden() {', `    let leben = ${start};`, '    leben = leben - 1;', '    document.getElementById("leben").textContent = "Leben: " + leben;', '}', '', 'document.getElementById("schaden").addEventListener("click", schaden);') : lines(`let leben = ${start};`, '', 'function schaden() {', '    leben = leben - 1;', '    document.getElementById("leben").textContent = "Leben: " + leben;', '}', '', 'document.getElementById("schaden").addEventListener("click", schaden);');
    const o = run(code, [{ id: 'leben', tag: 'p', text: `Leben: ${start}` }, { id: 'schaden', tag: 'button' }], { steps: Array.from({ length: clicks }, () => ({ click: 'schaden' })) });
    const right = `„${o.snaps.at(-1).leben.text}“`, wrongs = [...new Set([`„Leben: ${start - clicks}“`, `„Leben: ${start - 1}“`, `„Leben: ${start}“`, `„Leben: ${start - clicks + 1}“`])].filter(x => x !== right).slice(0, 3);
    return { kicker: 'Was passiert?', snippet: { code }, ask: `Der Button „schaden“ wird ${clicks}-mal geklickt. Was steht danach in #leben?`, answer: mc(r, right, wrongs), hints: ['Wo wird die Variable angelegt: in der Funktion oder außerhalb?'], solution: [`${right}. ${local ? 'Die Variable wird **in** der Funktion angelegt und startet bei jedem Klick wieder neu.' : 'Die globale Variable zählt bei jedem Klick weiter.'}`] };
  });

  // ---- if, else if, else und Vergleiche ----
  gen('if-ops', 'if', 'Vergleichsoperatoren', 1, 3, 2, (r, st) => {
    const make = () => {
      const a = r.int(1, 9), b = r.chance(0.4) ? a : r.int(1, 9), op = r.pick(['==', '!=', '<', '>', '<=', '>=']);
      const lhs = r.chance(0.15) && op === '==' ? `"${a}"` : String(a);
      const truth = { '==': a == b, '!=': a != b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[op]; // eslint-disable-line eqeqeq
      return [`\`${lhs} ${op} ${b}\``, truth, lhs.startsWith('"') ? '`==` vergleicht nur den Wert, "5" und 5 gelten als gleich.' : { '==': 'gleich', '!=': 'ungleich', '<': 'kleiner', '>': 'größer', '<=': 'kleiner oder gleich', '>=': 'größer oder gleich' }[op] + '.'];
    };
    const items = Array.from({ length: st + 1 }, make);
    return { kicker: 'Vergleiche', ask: 'Ist der Vergleich wahr (true) oder falsch (false)?', answer: { type: 'tf', items: items.map(([text, truth, why]) => ({ text, truth, why })) }, hints: ['`>=` heißt größer **oder gleich**: `7 >= 7` ist true. `!=` heißt ungleich.'], solution: items.map(([t, v, w]) => `${t} ist **${v}**: ${w}`) };
  });
  gen('if-predict', 'if', 'Welcher Zweig wird ausgeführt?', 1, 3, 3, (r, st) => {
    const lim = r.pick([[85, 70, 50], [90, 75, 60]]), wrongOrder = st === 3 && r.chance(0.5);
    const val = r.pick([lim[0], lim[0] + 3, lim[1], lim[1] - 1, lim[2], lim[2] - 1, 100, 0]);
    const order = wrongOrder ? [[lim[2], 'Genügend'], [lim[1], 'Gut'], [lim[0], 'Sehr gut']] : [[lim[0], 'Sehr gut'], [lim[1], 'Gut'], [lim[2], 'Genügend']];
    const code = lines(`let punkte = ${val};`, '', ...order.map(([t, txt], i) => `${i ? '} else if' : 'if'} (punkte >= ${t}) {\n    alert("${txt}");`), '} else {', '    alert("Nicht genügend");', '}');
    const o = run(code, []), right = `„${o.alerts[0]}“`;
    return { kicker: 'Was kommt heraus?', snippet: { code }, ask: 'Was zeigt der `alert` an?', answer: mc(r, right, ['„Sehr gut“', '„Gut“', '„Genügend“', '„Nicht genügend“'].filter(x => x !== right).slice(0, 3)), hints: ['Es wird von oben geprüft. Der **erste** passende Zweig gewinnt, danach werden die anderen übersprungen.'], solution: [`${right}.${wrongOrder ? ' Achtung: Hier ist die Reihenfolge falsch. Weil `>= ' + lim[2] + '` zuerst geprüft wird, kommt „Sehr gut“ nie dran. Richtig ist: mit dem größten Wert anfangen.' : ''}`] };
  });
  const IF_ERR = [
    { code: 'if (punkte => 85) {', fix: 'Größer-gleich heißt `>=`, nicht `=>`.' },
    { code: 'if punkte >= 85 {', fix: 'Die Bedingung muss in runden Klammern stehen: `if (punkte >= 85) {`.' },
    { code: '} elseif (punkte >= 70) {', fix: '`else if` wird getrennt geschrieben.' },
    { code: 'if (punkte = 100) {', fix: '`=` weist einen Wert zu. Vergleichen mit `==`.' },
    { code: '} else (punkte < 50) {', fix: 'Nach `else` steht keine Bedingung. Mit Bedingung heißt es `else if`.' },
  ];
  gen('if-fehler', 'if', 'Finde den Fehler', 2, 3, 4, (r) => {
    const e = r.pick(IF_ERR), ok = r.sample(['if (punkte >= 85) {', '} else if (punkte >= 70) {', '} else {', 'if (leben <= 0) {', '} else if (punkte != 0) {'], 3), opts = r.shuffle([e.code, ...ok]);
    return { kicker: 'Fehlersuche', ask: 'Welche Zeile ist falsch?', answer: { type: 'choice', options: opts.map(text => ({ text: `\`${text}\``, ok: text === e.code })), correct: opts.indexOf(e.code) }, hints: ['Klammern um die Bedingung, `>=` und `else if` getrennt.'], solution: [`\`${e.code}\` ist falsch. ${e.fix}`] };
  });

  // ================= Topics, engine, test =================
  const TOPIC_IDS = ['var', 'io', 'scope', 'func', 'param', 'dom', 'event', 'if'];
  const E_ = M.engine(GENS, TOPIC_IDS);
  const mk = (r, id, st = 3) => E_.makeTask(id, st, r.int(1, 1e9));
  const part = (t, points, ask) => ({ points, ask: ask || `${t.lead ? `${t.lead} ` : ''}${t.ask}`, answer: t.answer, solution: t.solution, table: t.table, snippet: t.snippet });
  function codePart(r, id, points, title) { const t = mk(r, id, 3); return { title, lead: '', parts: [part(t, points)] }; }
  function testWissen(r) {
    const list = [mk(r, 'v-plus'), mk(r, 'io-predict'), mk(r, 'sc-predict'), mk(r, 'p-predict'), mk(r, 'if-ops'), mk(r, 'ev-mc'), mk(r, 'd-fehler')];
    return { title: 'Wissensfragen', lead: '', parts: list.map(t => part(t, t.answer.type === 'tf' ? 2 : 1, t.ask)) };
  }
  function buildTest(seed, size = 'full') {
    const r = makeRng(seed);
    const list = size === 'wissen' ? [testWissen] : size === 'short' ? [rr => codePart(rr, 'f-code', 4, 'Aufgabe 1: Funktion mit prompt und alert'), rr => codePart(rr, 'p-code', 5, 'Aufgabe 2: Parameter und return')]
      : [rr => codePart(rr, 'f-code', 4, 'Aufgabe 1: Funktion mit prompt und alert'), rr => codePart(rr, 'if-code', 8, 'Aufgabe 2: if / else if mit Box'), rr => codePart(rr, 'ev-code', 8, 'Aufgabe 3: Klick-Event mit Zähler'), rr => codePart(rr, 'p-code', 5, 'Aufgabe 4: Parameter und return')];
    const tasks = list.map((make, n) => { const t = make(makeRng(r.int(1, 2 ** 31))); return { plots: [], ...t, parts: t.parts.map((p, i) => ({ ...p, id: `${n}-${i}`, label: String.fromCharCode(97 + i) })) }; });
    return { seed, size, tasks, points: tasks.flatMap(t => t.parts).reduce((s, p) => s + p.points, 0) };
  }

  // ---- Syntax highlighting (shared with the editor) ----
  const KW = new Set(['let', 'const', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'true', 'false', 'null', 'undefined', 'new']);
  const BUILTIN = new Set(['document', 'prompt', 'alert', 'Number', 'Math', 'console', 'getElementById', 'addEventListener', 'textContent', 'style', 'backgroundColor', 'color']);
  function highlight(src, lang = 'js') {
    const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    if (lang === 'html') return esc(src).replace(/(&lt;\/?)([a-zA-Z0-9!]+)/g, '$1<span class="hl-tag">$2</span>').replace(/(\s)([a-z-]+)=(&quot;|")([^"]*)"/g, '$1<span class="hl-attr">$2</span>=<span class="hl-str">"$4"</span>');
    let out = '';
    const re = /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|([\s\S])/g;
    let m;
    while ((m = re.exec(src))) {
      if (m[1]) out += `<span class="hl-com">${esc(m[1])}</span>`;
      else if (m[2]) out += `<span class="hl-str">${esc(m[2])}</span>`;
      else if (m[3]) out += `<span class="hl-num">${m[3]}</span>`;
      else if (m[4]) { const w = m[4], next = src.slice(re.lastIndex).match(/^\s*\(/); out += KW.has(w) ? `<span class="hl-kw">${w}</span>` : BUILTIN.has(w) ? `<span class="hl-bi">${w}</span>` : next ? `<span class="hl-fn">${w}</span>` : esc(w); }
      else out += esc(m[5]);
    }
    return out;
  }
  M.ext.snippet = s => `<pre class="code-view"><code>${highlight(s.code, s.lang)}</code></pre>`;

  return { ...E_, buildTest, run, explain, checkCode, highlight, htmlFile, outputOf };
});
