// Geo (WGV-Test, 4KDA): Grundlagen der Volkswirtschaft, Produktionsfaktoren, Markt und Preis, Wirtschaftskreislauf und BIP.
// Generators only, no DOM. The 28 test questions are word for word the teacher's list ("Fragen und Punkte, WGV-Test, WS, 4KDA").
// The model answers quote the textbook (Trauner, "Grundlagen der Volkswirtschaft", pages 8–59). Every question has its book page;
// BOOK_MISSING is kept for a future question without one.
// Extra answer type "list": typed answers (names, Fachbegriffe) matched in any order with typo tolerance, registered in M.types.
(function (root, factory) {
  const M = root.WWMath || (typeof require === 'function' ? require('./mathcore.js') : null);
  const api = factory(M);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WWGeo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const { mc, makeRng } = M.kit;
  const GENS = [];
  const gen = (id, topic, label, min, max, rank, make) => GENS.push({ id, topic, label, min, max, rank, make });
  const BOOK_MISSING = 'Diese Buchseite fehlt noch: Die Antwort stammt vom Lernzettel und ist nicht mit dem Buch abgeglichen.';

  // ================= Answer helpers =================
  const selSame = (key, label, options, right) => ({ type: 'sel', key, label, options, correct: options.indexOf(right) });
  const fieldsOf = list => ({ type: 'fields', fields: list });
  const tf = items => ({ type: 'tf', items: items.map(([text, truth, why]) => ({ text, truth, why })) });
  function cloze(r, text) {
    const parts = [];
    let rest = text;
    for (let m = rest.match(/\[([^\]]+)\]/); m; m = rest.match(/\[([^\]]+)\]/)) {
      if (m.index) parts.push(rest.slice(0, m.index));
      const [right, ...wrong] = m[1].split('|'), options = r.shuffle([right, ...wrong]);
      parts.push({ options, correct: options.indexOf(right) });
      rest = rest.slice(m.index + m[0].length);
    }
    if (rest) parts.push(rest);
    return { type: 'cloze', parts };
  }
  const fill = text => text.replace(/\[([^|\]]+)[^\]]*\]/g, '**$1**');
  const explain = (model, checklist) => ({ type: 'selfcheck', model, checklist });
  function order(r, steps, prefix = 's') {
    const nums = steps.map((_, i) => String(i + 1)), idx = r.shuffle(steps.map((_, i) => i));
    return fieldsOf(idx.map(i => selSame(`${prefix}${i}`, steps[i], nums, nums[i])));
  }
  // Assign every example to one of the given categories (dropdown per row).
  const assign = (rows, cats, prefix = 'a') => fieldsOf(rows.map(([text, cat], i) => selSame(`${prefix}${i}`, text, cats, cat)));

  // ================= "list" answer type: typed terms, any order, small typos allowed =================
  // items: [{ name, keys }]; fields: [{ key, label, from }] (from = allowed item indices, null = all); traps: [{ keys, msg }].
  // A number field ({ num: { value, tol, unit } }) compares a number instead.
  const fold = s => String(s ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 99;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[b.length];
  }
  // Score of a typed answer for one item: exact key > key inside the answer > key with a typo. 0 = no match.
  function scoreItem(n, item) {
    let best = 0, near = false;
    for (const key of [item.name, ...item.keys]) {
      const k = fold(key);
      if (!k) continue;
      if (n === k) return { s: 1000 + k.length, near: false };
      if (k.length >= 4 && n.includes(k) && k.length > best) { best = k.length; near = false; }
      const tol = Math.floor(k.length / 6);
      if (tol && best < 1 && lev(n, k) <= tol) { best = 0.5; near = true; }
    }
    return { s: best, near };
  }
  const numOf = s => { const t = String(s ?? '').replace(/[\s%€]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return /^[-+−]?\d+(\.\d+)?$/.test(t) ? Number(t.replace('−', '-')) : NaN; };
  function checkList(a, response) {
    const used = new Set(), results = a.fields.map(f => {
      const raw = response?.[f.key];
      if (String(raw ?? '').trim() === '') return { state: 'empty' };
      if (f.num) {
        const v = numOf(raw);
        if (!Number.isFinite(v)) return { state: 'wrong', msg: 'Gib nur eine Zahl ein.' };
        if (Math.abs(v - f.num.value) <= (f.num.tol ?? 0.005)) return { state: 'ok' };
        if (f.num.sign && Math.abs(v + f.num.value) <= (f.num.tol ?? 0.005)) return { state: 'wrong', msg: f.num.sign };
        return { state: 'wrong', msg: '' };
      }
      const n = fold(raw), pool = f.from || a.items.map((_, i) => i);
      let top = null;
      a.items.forEach((item, i) => { const sc = scoreItem(n, item); if (sc.s > 0 && (!top || sc.s > top.s)) top = { i, ...sc }; });
      if (top && !pool.includes(top.i)) return { state: 'wrong', msg: `„${a.items[top.i].name}“ gehört nicht hierher.` };
      if (top && used.has(top.i)) return { state: 'wrong', msg: `„${a.items[top.i].name}“ hast du schon genannt.` };
      if (top) { used.add(top.i); return { state: 'ok', item: top.i, msg: top.near ? `Gemeint: **${a.items[top.i].name}** (Schreibweise prüfen).` : '' }; }
      const trap = (a.traps || []).find(t => t.keys.some(k => fold(k).length >= 4 && n.includes(fold(k))));
      return trap ? { state: 'trap', msg: trap.msg } : { state: 'wrong', msg: '' };
    });
    const right = results.filter(x => x.state === 'ok').length, empty = results.every(x => x.state === 'empty');
    const required = a.required ?? results.length;
    // Suggest missing items only up to the number needed for full credit.
    let remaining = required - right;
    results.forEach((result, i) => {
      const field = a.fields[i];
      if (result.state === 'ok' || field.num || remaining <= 0) return;
      const pool = field.from || a.items.map((_, j) => j);
      const missing = pool.find(j => !used.has(j));
      if (missing === undefined) return;
      used.add(missing);
      result.want = a.items[missing].name;
      remaining--;
    });
    return { empty, ok: right >= required, score: Math.min(1, right / required), fields: results, msgs: [...new Set(results.filter(x => x.msg && x.state !== 'ok').map(x => x.msg))] };
  }
  M.types.list = { ...(M.types.list || {}), check: checkList };
  const it = (name, ...keys) => ({ name, keys });
  const listAny = (items, n, o = {}) => ({ type: 'list', items, fields: Array.from({ length: n }, (_, i) => ({ key: `l${i}`, label: o.labels?.[i] || `${i + 1}.` })), traps: o.traps || [], ...(o.note ? { note: o.note } : {}) });
  const listOrdered = (items, labels) => ({ type: 'list', items, fields: items.map((_, i) => ({ key: `l${i}`, label: labels[i], from: [i] })), traps: [] });
  const numField = (key, label, value, o = {}) => ({ type: 'list', items: [], fields: [{ key, label, num: { value, tol: o.tol ?? 0.005, unit: o.unit || '', sign: o.sign || '' } }], traps: [] });
  // de-DE groups thousands with a dot like the book (2.800,00); de-AT would print a space.
  const euro = n => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const de = (n, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('de-DE', { maximumFractionDigits: d });

  // ================= Book content (word for word where marked „Buch“) =================
  const PYR = [
    ['Grundbedürfnisse', 'z. B. Essen, Trinken, Schlafen', ['grundbeduerfnis', 'grund']],
    ['Sicherheitsbedürfnisse', 'z. B. Gesundheit, finanzielle Sicherheit, sicherer Arbeitsplatz, sicheres Auto', ['sicherheit']],
    ['Soziale Bedürfnisse', 'z. B. Clique, Partnerschaft, Freundeskreis', ['sozial']],
    ['Bedürfnis nach Anerkennung', 'z. B. Wertschätzung durch die Mitmenschen, Erfolg, Karriere, tolles Auto', ['anerkennung', 'wertschaetzung']],
    ['Bedürfnisse nach Selbstverwirklichung', 'z. B. Talententfaltung, vom Hobby zum Traumberuf', ['selbstverwirklichung']],
  ];
  const PYR_ITEMS = PYR.map(([n, , k]) => it(n, ...k));
  const PYR_LABELS = ['Stufe 1 (ganz unten)', 'Stufe 2', 'Stufe 3', 'Stufe 4', 'Stufe 5 (Spitze)'];
  const GOALS = [
    ['Wirtschaftswachstum', 'Zunahme der wirtschaftlichen Leistungsfähigkeit einer Volkswirtschaft. Generell wird eine möglichst hohe Wachstumsrate angestrebt. Sie wird mit dem Bruttoinlandsprodukt (BIP) gemessen.', ['wachstum']],
    ['Geldwertstabilität (Preisstabilität)', 'Mit Geldwertstabilität meint man, dass der Wert und damit die Kaufkraft des Geldes stabil sein soll. Wenn der Wert des Geldes sinkt, steigt das allgemeine Preisniveau in einer Volkswirtschaft. Man spricht von Inflation. Umgekehrt spricht man bei Sinken des allgemeinen Preisniveaus von Deflation. Die Europäische Zentralbank (EZB) strebt eine jährliche Inflationsrate von knapp unter 2 % an.', ['geldwert', 'preisstabil', 'stabilepreise']],
    ['Vollbeschäftigung', 'Ist gegeben, wenn alle arbeitsfähigen und arbeitswilligen Erwerbspersonen eine Arbeit finden. Nach der Definition der Eurostat spricht man bereits von Vollbeschäftigung, wenn die Arbeitslosigkeit 4 % unterschreitet.', ['beschaeftigung']],
    ['Ausgeglichenes Budget', 'Haushaltsplan, in dem die zu erwartenden Einnahmen eines Staates (Bund, Land, Gemeinden) den geplanten Ausgaben gegenübergestellt werden. Es ist das Ziel, ein ausgeglichenes Budget zu erreichen, bei dem die Ausgaben und Einnahmen gleich hoch sind.', ['budget']],
    ['Gerechte Einkommensverteilung', 'Basierend auf einem breiten und anerkannten Wertesystem wird versucht, möglichst allen Menschen ein „gerechtes“ und „angemessenes“ wirtschaftliches Auskommen zu sichern.', ['einkommensverteilung', 'verteilung']],
    ['Schutz der Umwelt', 'Umbau zu einer nachhaltigen Volkswirtschaft mit dem Ziel, die Umwelt zu schützen. Dies soll u. a. durch einen Ausstieg aus fossilen Energieträgern (Kohle, Öl, Gas) und den vermehrten Einsatz von erneuerbaren Energieträgern erreicht werden.', ['umwelt']],
    ['Soziale Sicherheit', 'Für wirtschaftlich und bildungsmäßig benachteiligte Menschen werden im Rahmen der Sozialpolitik Maßnahmen getroffen. Beispiele dafür sind die aktive Arbeitsmarktpolitik, der soziale Wohnungsbau oder kostenlose Aus- und Weiterbildungsmöglichkeiten.', ['sozialesicherheit', 'sozial']],
    ['Außenwirtschaftliches Gleichgewicht', 'Hierbei soll ungefähr so viel aus dem Ausland eingeführt werden, wie ins Ausland ausgeführt wird. Ständige Überschüsse oder Defizite sind zu vermeiden. Eine Übersicht über sämtliche wirtschaftliche Beziehungen mit dem Ausland liefert die Zahlungsbilanz.', ['aussenwirtschaft', 'gleichgewicht']],
  ];
  const GOAL_ITEMS = GOALS.map(([n, , k]) => it(n, ...k));
  const FACTOR_ITEMS = [it('Boden', 'boden'), it('Arbeit', 'arbeit'), it('Kapital', 'kapital'), it('Bildung, Know-how, technischer Fortschritt', 'bildung', 'knowhow', 'fortschritt')];
  const SOIL_ITEMS = [it('Anbauboden', 'anbau'), it('Abbauboden', 'abbau'), it('Standortboden', 'standort')];
  const PRO = [it('Höherer Spezialisierungsgrad → höhere Produktivität', 'spezialisierung', 'produktivitaet'), it('Kürzere Einschulungszeit am Arbeitsplatz', 'einschulung', 'einarbeitung')];
  const CON = [it('Einseitige, monotone Arbeit → wenig Arbeitsfreude', 'monoton', 'einseitig', 'arbeitsfreude'), it('Geringe Flexibilität', 'flexib'), it('Entfremdung der Arbeit', 'entfremdung'), it('Teilweise verringerte Möglichkeiten beim Berufswechsel', 'berufswechsel')];
  const DIV_ITEMS = [it('Zwischenbetrieblich: international', 'international'), it('Zwischenbetrieblich: national', 'national'), it('Innerbetrieblich', 'innerbetrieb')];
  const DIV_TRAPS = [{ keys: ['zwischenbetrieb'], msg: 'Zwischenbetrieblich teilt sich in **international** und **national**: Schreib dazu, welche.' }, { keys: ['vertikal', 'horizontal'], msg: 'Vertikal und horizontal sind Formen der **nationalen** Arbeitsteilung.' }];
  const CAP_ITEMS = [it('Geldkapital', 'geldkapital', 'geld'), it('Real- oder Sachkapital', 'sachkapital', 'realkapital', 'sach', 'real'), it('Sozialkapital', 'sozialkapital', 'sozial')];
  const SAVE_ITEMS = [it('Zwecksparen', 'zweck'), it('Ertragssparen', 'ertrag'), it('Vorsorgesparen', 'vorsorge')];
  const INV_ITEMS = [it('Erweiterungsinvestitionen', 'erweiterung'), it('Rationalisierungsinvestitionen', 'rationalisierung'), it('Lagerinvestitionen', 'lager'), it('Ersatzinvestitionen (Reinvestitionen)', 'ersatz', 'reinvestition')];
  const INV_TRAPS = [{ keys: ['netto'], msg: 'Nettoinvestitionen sind keine eigene Art: Erweiterungs-, Rationalisierungs- und Lagerinvestitionen über der Abschreibung.' }];
  const PRICE_ITEMS = [it('Freie Marktpreise', 'freie', 'frei'), it('Staatlich beeinflusste Preise', 'beeinflusst'), it('Staatlich festgesetzte Preise', 'festgesetzt', 'festgelegt')];
  const POLY_ITEMS = [it('Annähernd gleichartige Güter', 'gleichartig', 'homogen'), it('Viele Marktteilnehmer', 'vielemarktteilnehmer', 'viele'), it('Geringe Marktanteile je Teilnehmer', 'marktanteil', 'geringe'), it('Hohe Markttransparenz', 'transparenz'), it('Leichter Marktzugang', 'marktzugang', 'zugang', 'leichter')];
  const STATE_ITEMS = [it('Subventionen (bei privaten Haushalten: Transferzahlungen)', 'subvention', 'transfer'), it('Steuern', 'steuer'), it('Höchstpreise', 'hoechstpreis', 'obergrenze'), it('Mindestpreise', 'mindestpreis', 'untergrenze')];
  // Kritikpunkte am BIP, Buch S. 54–56. Longest key wins, so „umweltschaed“ beats „umwelt“.
  const CRITIC_ITEMS = [
    it('Schäden (Umweltschäden, Unfälle, Spitalsaufenthalte, Rüstung) erhöhen das BIP', 'umweltschaed', 'unfall', 'unfaell', 'spital', 'krankenhaus', 'ruestung', 'militaer', 'katastroph', 'hochwasser', 'schaeden', 'wohlstandsgewinn'),
    it('Keine Aussage über die Verteilung (Arm und Reich)', 'armundreich', 'arm', 'verteil', 'reichtum', 'ungleich', 'einkommensverteil'),
    it('Nicht, ob ressourcen- und umweltschonend gewirtschaftet wird', 'ressourc', 'umweltschonend', 'nachhaltig', 'rohstoffverschwend'),
    it('Nicht, wie alt oder neu die Infrastruktur ist', 'infrastruktur'),
    it('Nicht, wie sauber die Umwelt ist', 'umwelt', 'sauber', 'leitungswasser', 'trinkwasser'),
    it('Nicht, wie gesund oder krank die Bevölkerung ist', 'gesund', 'krank', 'gesundheitszustand'),
    it('Nicht, wie gut die Gesundheitsversorgung ist', 'gesundheitsversorg', 'gesundheitssystem'),
    it('Nicht, wie hoch die Lebenserwartung ist', 'lebenserwart'),
    it('Nicht, wie hoch die Alphabetisierungsrate ist', 'alphabetisier', 'bildung', 'lesen'),
    it('Nicht, ob die Sicherheit gewährleistet ist', 'sicherheit'),
    it('Unentgeltliche Leistungen (Hausarbeit, Kindererziehung, Pflege, Ehrenamt) fehlen', 'unentgelt', 'hausarbeit', 'haushaltsarbeit', 'kindererzieh', 'pflege', 'ehrenamt', 'vereinstaet', 'gratis'),
    it('Heimwerkerarbeiten (Do-it-yourself) fehlen', 'heimwerk', 'doityourself', 'selbermach'),
    it('Schattenwirtschaft (Schwarzarbeit, Schwarzmarkt) fehlt', 'schattenwirt', 'schwarzarbeit', 'pfusch', 'schwarzmarkt'),
    it('Kein exaktes Maß für die Lebensqualität', 'lebensqualit'),
    it('Externe Kosten (Umweltschäden, Verschleiß des Bodens) fehlen', 'externekost', 'externkost', 'verschleiss', 'bodenschaetz'),
  ];
  const CIRCLE_ITEMS = [it('Unternehmen (Betriebe)', 'unternehm', 'betrieb', 'firma'), it('Private Haushalte', 'haushalt'), it('Staat', 'staat'), it('Banken (Kreditinstitute)', 'bank', 'kreditinstitut'), it('Ausland', 'ausland')];

  // ================= The 28 test questions (teacher's list, word for word) =================
  // kind: 'list' → typed list (auto-graded); 'self' → write, then compare with the book answer and tick the checklist.
  const Q = [
    { n: 1, topic: 'basics', p: 5, q: 'Skizziere die Maslowsche Bedürfnispyramide', page: 8, kind: 'list', answer: () => listOrdered(PYR_ITEMS, PYR_LABELS),
      testAnswer: PYR.map(([name]) => name),
      model: `Von unten nach oben:\n${PYR.map(([n, ex], i) => `${i + 1}. **${n}** (${ex})`).join('\n')}\nNach Abraham Maslow werden die Bedürfnisse nach der Dringlichkeit befriedigt.`, note: 'Laut Lernzettel muss man die Beispiele nicht wissen.' },
    { n: 2, topic: 'basics', p: 1, q: 'Was versteht man unter „Basic Needs“? Nenne hierfür 2 Beispiele', page: 9, kind: 'self',
      testAnswer: ['Basic Needs = Existenzbedürfnisse, z. B. ausreichende Ernährung und Kleidung'],
      model: '**Basic Needs = Existenzbedürfnisse**; sind z. B. ausreichende Ernährung, Kleidung, Wohnmöglichkeit, medizinische Versorgung, das Recht auf Bildung und die Möglichkeit, sich am politischen Prozess zu beteiligen.\nIn Entwicklungsländern können die meisten Menschen nur ihre Existenz absichern. Man nennt diese Bedürfnisse Basic Needs.',
      check: ['„Existenzbedürfnisse“ genannt', '2 Beispiele, z. B. ausreichende Ernährung und Kleidung'] },
    { n: 3, topic: 'basics', p: 6, q: 'Was versteht man unter a) Wirtschaftlichkeit, b) Produktivität, c) Rentabilität?', page: 10, kind: 'self',
      testAnswer: [
        'Wirtschaftlichkeit: wertmäßige Gegenüberstellung von Leistungen und Kosten',
        'Rationaler Umgang mit knappen Ressourcen',
        'Produktivität: mengenmäßige Gegenüberstellung von Output und Input',
        'Erzeugte Güter je eingesetztem Produktionsfaktor',
        'Rentabilität: Verzinsung des eingesetzten Kapitals',
        'Vergleich mit anderen Anlageformen (Sparbuch)',
      ],
      model: 'a) **Wirtschaftlichkeit:** Wertmäßige Gegenüberstellung von Leistungen und Kosten. Sie ist ein Maß für den rationalen Umgang mit knappen Ressourcen.\nb) **Produktivität:** Mengenmäßige Gegenüberstellung von Output und Input. Die Produktivität drückt das Verhältnis der erzeugten Güter zur Menge der eingesetzten Produktionsfaktoren aus.\nc) **Rentabilität:** Zeigt die Verzinsung des eingesetzten Kapitals. Ein Unternehmer möchte schließlich wissen, ob sich das Geld, das er ins Unternehmen investiert, besser verzinst als auf einem Sparbuch oder mit sonstigen alternativen Anlageformen.',
      check: ['Wirtschaftlichkeit: **wertmäßige** Gegenüberstellung von Leistungen und Kosten', 'Wirtschaftlichkeit: Maß für den rationalen Umgang mit knappen Ressourcen', 'Produktivität: **mengenmäßige** Gegenüberstellung von Output und Input', 'Produktivität: Verhältnis der erzeugten Güter zur Menge der eingesetzten Produktionsfaktoren', 'Rentabilität: Verzinsung des eingesetzten Kapitals', 'Rentabilität: Vergleich mit Sparbuch oder anderen Anlageformen'] },
    { n: 4, topic: 'vwl', p: 2, q: 'Worin besteht der Unterschied zwischen Betriebs- und Volkswirtschaftslehre?', page: 11, kind: 'self',
      testAnswer: ['BWL: Prozesse und Abläufe in einem Unternehmen', 'VWL: wirtschaftliches Verhalten von Individuen auf Märkten und gesamtwirtschaftliche Fragestellungen'],
      model: 'Die **BWL** beschäftigt sich mit Prozessen und Abläufen in einem Unternehmen und dessen Bereichen (z. B. Beschaffung, Marketing, Controlling).\nDie **VWL** beschäftigt sich mit dem wirtschaftlichen Verhalten von Individuen auf Märkten sowie mit gesamtwirtschaftlichen Fragestellungen.',
      check: ['BWL: Prozesse und Abläufe in einem Unternehmen', 'VWL: wirtschaftliches Verhalten von Individuen auf Märkten und gesamtwirtschaftliche Fragestellungen'] },
    { n: 5, topic: 'vwl', p: 2, q: 'Worin besteht der Unterschied zwischen Mikro- und Makroökonomie?', page: 12, kind: 'self',
      testAnswer: ['Mikroökonomie: einzelne kleinste Einheiten eines Wirtschaftssystems', 'Makroökonomie: gesamtwirtschaftliche Phänomene und Zusammenhänge'],
      model: 'Die **Mikroökonomie** betrachtet jede einzelne kleinste Einheit eines Wirtschaftssystems. Es wird das individuelle Verhalten der Wirtschaftsteilnehmer (private Haushalte, Unternehmen und Staat) untersucht.\nDie **Makroökonomie** beschäftigt sich mit gesamtwirtschaftlichen Phänomenen und Zusammenhängen. Makroökonomische Größen erhält man durch die Addition mikroökonomischer Größen, z. B. des Konsums aller österreichischen Haushalte.',
      check: ['Mikro: jede einzelne kleinste Einheit eines Wirtschaftssystems', 'Makro: gesamtwirtschaftliche Phänomene und Zusammenhänge'] },
    { n: 6, topic: 'vwl', p: 1, q: 'Was ist mit „Ceteris paribus“ gemeint?', page: 13, kind: 'self',
      testAnswer: ['Ceteris paribus = unter sonst gleichen Bedingungen'],
      model: 'Ceteris paribus heißt **„unter sonst gleichen Bedingungen“**. Mit diesem in der Volkswirtschaftstheorie üblichen Kunstgriff wird versucht, komplizierte Zusammenhänge im Wirtschaftsgeschehen vereinfacht darzustellen.',
      check: ['„unter sonst gleichen Bedingungen“'] },
    { n: 7, topic: 'vwl', p: 5, q: 'Nenne 3 Ziele des magischen Vielecks und beschreibe eines davon genauer', page: 15, kind: 'goal',
      testAnswer: [
        ['Wirtschaftswachstum', 'Geldwertstabilität', 'Vollbeschäftigung'],
        ['Vollbeschäftigung: Alle arbeitsfähigen und arbeitswilligen Erwerbspersonen finden eine Arbeit', 'Nach Eurostat: Arbeitslosigkeit unter 4 %'],
      ],
      model: `Die 8 Ziele: ${GOALS.map(g => g[0]).join(', ')}.\nZ. B. **Vollbeschäftigung:** ${GOALS[2][1]}`,
      check: ['Ein Ziel mit der Beschreibung aus dem Buch erklärt', 'Mit Detail, z. B. Messung mit dem BIP, 2 %-Ziel der EZB oder 4 % Arbeitslosigkeit'] },
    { n: 8, topic: 'factors', p: 2, q: 'Wie heißen die Produktionsfaktoren?', page: 18, kind: 'list', answer: () => listAny(FACTOR_ITEMS, 4),
      testAnswer: FACTOR_ITEMS.map(item => item.name),
      model: 'Die Volkswirtschaftslehre unterscheidet die Produktionsfaktoren **Boden, Arbeit und Kapital**. Heute werden auch **Bildung, Know-how und technischer Fortschritt** zu den Produktionsfaktoren gezählt.' },
    { n: 9, topic: 'factors', p: 3, q: 'In welchen 3 Bereichen trägt der Boden zur Güterherstellung bei?', page: 19, kind: 'list', answer: () => listAny(SOIL_ITEMS, 3),
      testAnswer: SOIL_ITEMS.map(item => item.name),
      model: '**Anbauboden** (Landwirtschaft, Forstwirtschaft), **Abbauboden** (Bodenschätze wie Kohle, Erze, Erdöl, Sand, Kies; Energiewirtschaft), **Standortboden** (Betriebe, Infrastruktur wie Flughafen, Wohnungen).' },
    { n: 10, topic: 'factors', p: 3, q: 'Was versteht man unter Arbeitsteilung und worin besteht ihr Ziel?', page: 22, kind: 'self',
      testAnswer: ['Aufteilung ursprünglich geschlossener Arbeitsvorgänge', 'Auf verschiedene Personen, Personengruppen oder Wirtschaftseinheiten', 'Ziel: Erhöhung der Produktion bzw. der Produktivität'],
      model: '**Arbeitsteilung** ist die Aufteilung ursprünglich geschlossener Arbeitsvorgänge auf verschiedene Personen, Personengruppen oder Wirtschaftseinheiten. Arbeitsteilung führte auch zu einer gewissen Spezialisierung.\n**Ziel der Arbeitsteilung** ist die Erhöhung der Produktion bzw. der Produktivität.',
      check: ['Aufteilung ursprünglich geschlossener Arbeitsvorgänge', 'auf verschiedene Personen, Personengruppen oder Wirtschaftseinheiten', 'Ziel: Erhöhung der Produktion bzw. der Produktivität'] },
    { n: 11, topic: 'factors', p: 2, q: 'Nenne je einen Vor- und einen Nachteil der Arbeitsteilung', page: 23, kind: 'list',
      testAnswer: ['Vorteil: Höhere Produktivität durch Spezialisierung', 'Nachteil: Entfremdung der Arbeit'],
      answer: () => ({ type: 'list', items: [...PRO, ...CON], fields: [{ key: 'v', label: 'Vorteil', from: [0, 1] }, { key: 'n', label: 'Nachteil', from: [2, 3, 4, 5] }], traps: [] }),
      model: `**Vorteile:** ${PRO.map(x => x.name).join('; ')}.\n**Nachteile:** ${CON.map(x => x.name).join('; ')}.` },
    { n: 12, topic: 'factors', p: 3, q: 'Welche Arten der Arbeitsteilung werden unterschieden?', page: 23, kind: 'list', answer: () => listAny(DIV_ITEMS, 3, { traps: DIV_TRAPS }),
      testAnswer: DIV_ITEMS.map(item => item.name),
      model: '**Zwischenbetrieblich:**\n– **international:** Spezialisierung einzelner Länder (z. B. Wolle aus Neuseeland)\n– **national:** Spezialisierung von Unternehmen innerhalb einer Volkswirtschaft, vertikal (Betriebe auf unterschiedlichen Produktionsstufen) oder horizontal (mehrere Betriebe auf der gleichen Produktionsstufe)\n**Innerbetrieblich:** Spezialisierung von Arbeitskräften, Verteilung der Arbeit auf verschiedene Mitarbeiter/innen und Bereiche' },
    { n: 13, topic: 'capital', p: 3, q: 'In welchen Formen kann Kapital verwendet werden?', page: 25, kind: 'list', answer: () => listAny(CAP_ITEMS, 3),
      testAnswer: CAP_ITEMS.map(item => item.name),
      model: '**Geldkapital:** finanzielle Mittel, die jederzeit in Sachkapital umgewandelt werden können (Bankguthaben, Anleihen, Bargeld)\n**Real- oder Sachkapital:** materielle und immaterielle Produktionsmittel, die der weiteren Gütererstellung dienen (Gebäude, Maschinen, Anlagen; Patente, Konzessionen)\n**Sozialkapital:** die Infrastruktur einer Volkswirtschaft, die den Entwicklungsstand bestimmt (Energieversorgung, Straßen, Bildungswesen)' },
    { n: 14, topic: 'capital', p: 3, q: 'Welche Sparmotive können unterschieden werden?', page: 25, kind: 'list', answer: () => listAny(SAVE_ITEMS, 3),
      testAnswer: ['Zwecksparen: Finanzierung künftigen Konsums', 'Ertragssparen: zusätzliche Einkommensquelle', 'Vorsorgesparen: Absicherung gegenüber unvorhersehbaren Ereignissen'],
      model: 'Finanzierung künftigen Konsums (**Zwecksparen**)\nSchaffung einer zusätzlichen Einkommensquelle (**Ertragssparen**)\nAbsicherung gegenüber unvorhersehbaren Ereignissen (**Vorsorgesparen**)' },
    { n: 15, topic: 'capital', p: 4, q: 'Welche Arten der Bruttoinvestitionen gibt es?', page: 26, kind: 'list', answer: () => listAny(INV_ITEMS, 4, { traps: INV_TRAPS }),
      testAnswer: INV_ITEMS.map(item => item.name),
      model: '**Erweiterungsinvestitionen:** dienen der Erhöhung oder der Vergrößerung der bisherigen betrieblichen Leistungsfähigkeit\n**Rationalisierungsinvestitionen:** eine Anlage wird durch eine wirtschaftlichere ersetzt, sodass eine bestimmte Menge (Output) mit geringerem Einsatz (Input) erbracht werden kann\n**Lagerinvestitionen:** Zuwachs der Lagerbestände in Handel, Gewerbe, Industrie\n**Ersatzinvestitionen (Reinvestitionen):** Ersatz einer unbrauchbaren Anlage durch eine neue Anlage. Die bisherige Produktion soll aufrechterhalten werden.' },
    { n: 16, topic: 'market', p: 2, q: 'Wie werden Angebot und Nachfrage definiert?', page: 32, kind: 'self',
      testAnswer: ['Angebot: Gütermenge, die man zu einem bestimmten Preis verkaufen will', 'Nachfrage: Gütermenge, die man zu einem bestimmten Preis kaufen will'],
      model: 'Als **Angebot** bezeichnet man jene Menge an Gütern, die bestimmte Wirtschaftssubjekte zu einem bestimmten Preis **verkaufen** wollen.\nAls **Nachfrage** wird jene Menge an Gütern bezeichnet, die bestimmte Wirtschaftssubjekte zu einem bestimmten Preis **kaufen** wollen.',
      check: ['Angebot: Menge an Gütern, die zu einem bestimmten Preis **verkauft** werden soll', 'Nachfrage: Menge an Gütern, die zu einem bestimmten Preis **gekauft** werden soll'] },
    { n: 17, topic: 'market', p: 5, q: 'Unter welchen Voraussetzungen gilt ein Markt als vollkommen?', page: 35, kind: 'self',
      testAnswer: ['Homogene Güter', 'Vollständige Markttransparenz: Anbieter, Nachfrager, Preise und Qualität bekannt', 'Keine räumliche oder zeitliche Differenzierung', 'Marktzugang für alle offen', 'Keine Präferenzen für Käufer oder Verkäufer'],
      model: '– Die Güter sind bezüglich Art und Beschaffenheit identisch (homogen).\n– Die Zahl der Anbieter und Nachfrager, die Preise, zu denen ein Angebot oder eine Nachfrage erfolgen, sowie die Qualität der Güter sind bekannt (vollständige Markttransparenz).\n– Es existiert keine räumliche oder zeitliche Differenzierung zwischen Angebot und Nachfrage.\n– Der Marktzugang ist allen Anbietern und Nachfragern offen.\n– Es gibt keine Präferenzen bezüglich bestimmter Käufer oder Verkäufer.',
      check: ['Güter identisch (homogen)', 'vollständige Markttransparenz (Anbieter, Nachfrager, Preise, Qualität bekannt)', 'keine räumliche oder zeitliche Differenzierung', 'Marktzugang für alle offen', 'keine Präferenzen für bestimmte Käufer oder Verkäufer'] },
    { n: 18, topic: 'price', p: 3, q: 'Welche Preisarten werden unterschieden?', page: 37, kind: 'list', answer: () => listAny(PRICE_ITEMS, 3),
      testAnswer: PRICE_ITEMS.map(item => item.name),
      model: '**Freie Marktpreise:** Die Preise ergeben sich aufgrund des freien Spiels von Angebot und Nachfrage.\n**Staatlich beeinflusste Preise:** Die Preise werden über vorgegebene Obergrenzen (Höchstpreise) bzw. Untergrenzen (Mindestpreise) sowie durch Steuern und Subventionen mitbestimmt.\n**Staatlich festgesetzte Preise:** Die Preise werden (häufig aus sozialen Gründen) vom Staat festgelegt.' },
    { n: 19, topic: 'market', p: 5, q: 'Nenne die Merkmale eines Polypols', page: 38, kind: 'list', answer: () => listAny(POLY_ITEMS, 5),
      testAnswer: POLY_ITEMS.map(item => item.name),
      model: 'Merkmale einer vollständigen Konkurrenz (Polypol):\n– Annähernd gleichartige Güter\n– Viele Marktteilnehmer\n– Geringe Marktanteile je Teilnehmer\n– Hohe Markttransparenz\n– Leichter Marktzugang' },
    { n: 20, topic: 'price', p: 2, q: 'Welche Möglichkeit hat ein Staat, Preise zu beeinflussen?', page: 39, pageEnd: 40, kind: 'list',
      answer: () => ({ ...listAny(STATE_ITEMS, 4, { labels: ['1.', '2.', '3. (freiwillig)', '4. (freiwillig)'] }), required: 2 }),
      testAnswer: ['Höchstpreis / Mindestpreis festlegen', 'Subventionen (Transferzahlungen)', 'Steuern'],
      model: 'Der Staat kann für bestimmte Produkte einen **Höchstpreis** oder einen **Mindestpreis** festlegen. Weiters kann er mittels **Subventionen und Transferzahlungen** sowie **Steuern** auf die Preisgestaltung Einfluss nehmen.\n(Seite 40: „Der Staat hat folgende Möglichkeiten, die Höhe des Preises zu beeinflussen: Subvention … Steuern …“)' },
    { n: 21, topic: 'price', p: 2, q: 'Wie errechnet sich die Preiselastizität?', page: 40, kind: 'self',
      testAnswer: ['Preiselastizität = prozentuelle Veränderung der Menge ÷ prozentuelle Veränderung des Preises'],
      model: '**Preiselastizität = Prozentuelle Veränderung der Menge ÷ Prozentuelle Veränderung des Preises**\nDie Preiselastizität stellt die prozentuale Veränderung der Nachfrage bzw. des Angebots bezogen auf die prozentuale Veränderung des Preises dar.',
      check: ['Zähler (oben): prozentuelle Veränderung der **Menge**', 'Nenner (unten): prozentuelle Veränderung des **Preises**'] },
    { n: 22, topic: 'price', p: 2, q: 'Was versteht man unter a) Substitutionsgütern und b) Komplementärgütern?', page: 42, kind: 'self',
      testAnswer: ['Substitutionsgüter: Güter, die einander ersetzen können', 'Komplementärgüter: Güter, die miteinander gebraucht werden'],
      model: 'a) **Substitutionsgüter** = Güter, die einander ersetzen können (z. B. Butter und Margarine).\nb) **Komplementärgüter** = Güter, die miteinander gebraucht werden (z. B. Skier und Skibindungen).',
      check: ['Substitutionsgüter: einander **ersetzen**', 'Komplementärgüter: **miteinander** gebraucht'] },
    { n: 23, topic: 'gdp', p: 3, q: 'Nenne die Teilnehmer eines Wirtschaftskreislaufes', page: 46, kind: 'list', answer: () => listAny(CIRCLE_ITEMS, 5),
      testAnswer: ['Unternehmen', 'Private Haushalte', 'Staat', 'Banken', 'Ausland'],
      model: '**Unternehmen (Betriebe)**, **private Haushalte**, **Staat**, **Banken (Kreditinstitute)** und **Ausland**.' },
    { n: 24, topic: 'gdp', p: 4, q: 'Worin besteht der Unterschied zwischen BIP und BNE?', page: 47, kind: 'self',
      testAnswer: [
        'BIP (Inlandsprinzip): Gesamtwert der Sachgüter und Dienstleistungen, innerhalb einer Volkswirtschaft von In- und Ausländern hergestellt.',
        'BNE (Inländerprinzip): Gesamtwert der Sachgüter und Dienstleistungen, von Inländern mit Hauptwohnsitz im Inland hergestellt.',
      ],
      model: '**Bruttoinlandsprodukt (BIP):** Das BIP erfasst den Gesamtwert aller Sachgüter und Dienstleistungen, die **innerhalb einer Volkswirtschaft** von In- und Ausländern in einem bestimmten Zeitabschnitt hergestellt wurden.\n→ Bruttoinlandsprodukt = **Inlandsprinzip**\n**Bruttonationaleinkommen (BNE):** Das BNE erfasst den Gesamtwert aller Sachgüter und Dienstleistungen, die in einem bestimmten Zeitabschnitt **von Inländern** (= Personen mit Hauptwohnsitz im Inland) hergestellt wurden.\n→ Bruttonationaleinkommen = **Inländerprinzip**\nBeispiel Österreich: Das BNE ergibt sich, indem man vom BIP die Einkommen abzieht, die von Ausländern in Österreich erzielt werden, und die Einkommen hinzufügt, die von Österreichern erbracht werden, die im Ausland leben.',
      check: ['BIP: Gesamtwert aller Sachgüter und Dienstleistungen **innerhalb einer Volkswirtschaft**, von In- und Ausländern hergestellt', 'BIP = **Inlandsprinzip**', 'BNE: Gesamtwert, der **von Inländern** (Hauptwohnsitz im Inland) hergestellt wurde', 'BNE = **Inländerprinzip**'],
      note: 'Der Lernzettel („BNE misst, was die Leute verdienen“) ist zu knapp für 4 Punkte: Schreib die Wörter **Inlandsprinzip** und **Inländerprinzip** dazu.' },
    { n: 25, topic: 'gdp', p: 2, q: 'Wie errechnet sich die Wertschöpfung?', page: 49, kind: 'self',
      testAnswer: ['Wertschöpfung je Produktionsstufe = Verkaufserlös je Produktionsstufe − Summe der Vorleistungen'],
      model: 'Die **Wertschöpfung** ist der Mehrwert bzw. Wertzuwachs, den ein Unternehmen innerhalb seines Produktionsprozesses schafft.\n  Verkaufserlös je Produktionsstufe\n− Summe der Vorleistungen\n= **Wertschöpfung je Produktionsstufe**\n**Vorleistungen** sind von anderen Unternehmen zugekaufte Sachgüter und Dienstleistungen, die im Produktionsprozess verbraucht, umgewandelt oder weiterverarbeitet werden.',
      check: ['Verkaufserlös je Produktionsstufe', 'minus Summe der Vorleistungen'] },
    { n: 26, topic: 'gdp', p: 2, q: 'Worin besteht der Unterschied zwischen nominellen und realen BIP?', page: 52, kind: 'self',
      testAnswer: ['Nominelles BIP: Preise des laufenden Jahres, Inflation erhöht das BIP', 'Reales BIP: Preise eines Basisjahres, um Preissteigerungen bereinigt'],
      model: '**Nominelles BIP:** Das BIP wird mit **Preisen des laufenden Jahres** bewertet. Die BIP-Veränderung stellt zum einen eine höhere Produktion und zum anderen eine Preissteigerung im Zeitablauf dar. Eine Zunahme des Preisniveaus (Inflation) erhöht das BIP. Ein Rückgang des Preisniveaus (Deflation) senkt das BIP.\n**Reales BIP:** Das BIP wird mit **Preisen eines bestimmten Basisjahres** bewertet, d. h., der Preis wird konstant gehalten: Die BIP-Veränderung stellt die reine Erhöhung der Produktion einer Volkswirtschaft im Zeitablauf dar. Das BIP ist um Preissteigerungen bereinigt.\nKurz: Nominelles BIP = BIP zu laufenden Preisen · Reales BIP = BIP zu konstanten Preisen',
      check: ['nominell: Preise des **laufenden** Jahres (Inflation erhöht das BIP)', 'real: Preise eines bestimmten **Basisjahres**, um Preissteigerungen bereinigt'] },
    { n: 27, topic: 'gdp', p: 1, q: 'Wie errechnet sich das BIP pro Kopf?', page: 53, kind: 'self',
      testAnswer: ['BIP pro Kopf = BIP ÷ Bevölkerungsanzahl'],
      model: '**BIP pro Kopf = BIP der Volkswirtschaft ÷ Bevölkerungsanzahl der Volkswirtschaft**',
      check: ['BIP der Volkswirtschaft geteilt durch die Bevölkerungsanzahl'] },
    { n: 28, topic: 'gdp', p: 2, q: 'Nenne 2 Kritikpunkte am BIP', page: 55, pageEnd: 56, kind: 'list', answer: () => listAny(CRITIC_ITEMS, 2),
      testAnswer: ['Keine Aussage über die Lebenserwartung', 'Keine Aussage über den Zustand der Infrastruktur'],
      model: 'Die Beseitigung von **Umweltschäden**, vermehrte **Unfälle**, vermehrte **Spitalsaufenthalte** oder **militärische Rüstung** können sogar eine Erhöhung des BIP mit sich bringen und so Wohlstandsgewinn vortäuschen. Weiters erfolgt keine Messung,\n– wer tatsächlich erwirtschaftet hat (Arm und Reich),\n– ob ressourcen- und umweltschonend gewirtschaftet wird,\n– wie alt oder neu die **Infrastruktur** ist,\n– wie sauber die Umwelt ist,\n– wie gesund oder krank eine **Bevölkerung** ist,\n– wie gut oder schlecht die Gesundheitsversorgung ist,\n– wie hoch die Lebenserwartung ist,\n– wie hoch die Alphabetisierungsrate ist,\n– ob die Sicherheit der Bevölkerung gewährleistet ist.\nS. 56 zusätzlich: **unentgeltliche Leistungen** (Hausarbeit, Kindererziehung, Pflege, Vereinstätigkeit), **Heimwerkerarbeiten**, **Schattenwirtschaft** (Schwarzarbeit, Schwarzmarkt) und **externe Kosten** werden nicht erfasst.' },
  ];
  const ptsText = p => `${p} ${p === 1 ? 'Punkt' : 'Punkte'}`;
  const testAnswer = (q, part = 0) => q.kind === 'goal' ? q.testAnswer[part] : q.testAnswer;
  const bookAnswer = q => q.missing ? `${BOOK_MISSING}\n${q.model}` : `Aus dem Buch (S. ${q.page}${q.pageEnd ? `–${q.pageEnd}` : ''}): ${q.model}`;
  const formattedTestAnswer = (q, part) => `**Testantwort:**\n${testAnswer(q, part).map((line, i) => `${q.n === 1 ? `${i + 1}.` : '–'} ${line}`).join('\n')}`;
  function saSolution(q, part, answer) {
    // The self-assessment widget already shows the short answer above the checklist.
    return [...(answer.type === 'selfcheck' ? [] : [formattedTestAnswer(q, part)]), bookAnswer(q), ...(q.note ? [`**Hinweis:** ${q.note}`] : [])];
  }
  // A test question as practice task (stage 3) or as exam part.
  function saAnswer(q, part = 0) {
    if (q.kind === 'list') return q.answer();
    if (q.kind === 'goal' && part === 0) return listAny(GOAL_ITEMS, 3);
    return explain(formattedTestAnswer(q, part), q.check);
  }
  function saTask(q, part = 0) {
    const goalPart = q.kind === 'goal';
    const ask = goalPart ? (part === 0 ? `${q.q}: **a)** Nenne 3 Ziele.` : `${q.q}: **b)** Beschreibe eines davon genauer.`) : q.q;
    const answer = saAnswer(q, part);
    return { kicker: `SA-Frage ${q.n} · ${ptsText(q.p)}`, ask, answer, hints: q.note ? [q.note] : [], solution: saSolution(q, part, answer) };
  }
  const QBY = Object.fromEntries(Q.map(q => [q.n, q]));

  // Grade the key ideas of the book answer in the question round, including common paraphrases.
  const normalizeText = text => String(text ?? '').toLowerCase().replace(/[äöüß]/g, c => fold(c)).replace(/\s+/g, ' ').trim();
  const covers = (text, ...ideas) => ideas.every(idea => idea.test(text));
  function defines(text, ...definitions) {
    const labels = new RegExp(`(${definitions.map(([label]) => label.source).join('|')})`);
    const sections = text.split(labels);
    return definitions.every(([label, ...ideas]) => sections.some((section, i) => i % 2 === 1 && label.test(section) && covers(sections[i + 1], ...ideas)));
  }
  const division = /(?:[÷/:]|\b(?:geteilt durch|dividiert durch|durch|im verhaeltnis zu[rm]?)\b)/;
  const subtraction = /(?:[−–-]|\b(?:minus|abzueglich|abgezogen)\b)/;
  const hasFormula = (text, first, operator, second) => new RegExp(`(?:${first.source})[^=.;]*?${operator.source}[^=.;]*?(?:${second.source})`).test(text);
  const balanced = /gleich hoch|gleich viel|genauso (?:hoch|viel)|gleich gross|gleich sein|decken sich|entsprechen|\bso viel\b.{0,80}\bwie\b/;
  const goalDetails = [
    [/bip|bruttoinlandsprodukt|(?:wirtschaft|produktion|leistungsfaehigkeit)\w* (?:waechst|steigt|zunimmt)|zunahme der wirtschaftlichen leistungsfaehigkeit/],
    [/stabile preise|preise (?:stabil|gleich)|kaufkraft.{0,30}(?:stabil|erhalt)|(?:inflation\w*|ezb).{0,55}2\s*%/],
    [/(?:alle|jeder|jede|moeglichst viele).{0,80}(?:eine|einen) (?:arbeit|arbeitsplatz|job)|(?:niedrige|geringe) arbeitslosigkeit|arbeitslosigkeit.{0,45}(?:unter|unterschreitet)\s*4\s*%/],
    [/einnahmen/, /ausgaben/, balanced],
    [/(?:gerecht\w*|fair\w*|gleichmaessig\w*).{0,45}(?:verteilt|einkommen)|(?:einkommen|verdienst).{0,45}(?:gerecht\w*|fair\w*|gleichmaessig\w*)/],
    [/nachhaltig|erneuerbar\w* energie|(?:weniger|ausstieg aus).{0,35}(?:fossil|emission|co2)/],
    [/sozialpolitik|wohnbau|weiterbildung|arbeitsmarktpolitik|benachteilig\w*|menschen.{0,40}absichern/],
    [/eingefuehrt|import/, /ausgefuehrt|export/, balanced],
  ];
  const sequenceChecks = {
    2: text => /existenzbeduerfn|grundbeduerfn|(?:ueberleben|existenz).{0,30}(?:noetig|notwendig|sicher|brauch)/.test(text) && [
      /ernaehr|nahrung|essen|lebensmittel/, /\btrink(?:en|wasser)\b|\bwasser\b/, /kleid/, /wohn|unterkunft|obdach/, /medizin|gesundheitsversorg/, /bildung|schule/, /politisch|mitbestimm/,
    ].filter(example => example.test(text)).length >= 2,
    3: text => defines(text,
      [/\bwirtschaftlichkeit\b/, /leistung|ertrag|ertraeg/, /kosten|aufwand/],
      [/\bproduktivitaet\b/, /output|erzeugt|ausbringungsmenge|produktionsmenge/, /input|einsatz|produktionsfaktor/],
      [/\brentabilitaet\b/, /verzins|rendite|gewinn/, /kapital|investiert/]),
    4: text => defines(text,
      [/\b(?:bwl|betriebswirtschaft(?:slehre)?)\b/, /betrieb|unternehmen|firma/, /prozess|ablauf|vorgaeng|beschaffung|marketing|controlling|einzeln|intern/],
      [/\b(?:vwl|volkswirtschaftslehre)\b/, /gesamtwirt|volkswirtschaft|wirtschaft\w* (?:eines|im ganzen)|maerkt|oekonomie\w* (?:eines|im ganzen)/]),
    5: text => defines(text,
      [/\bmikro(?:oekonomie)?\b/, /einzeln|kleinste|individuell|haushalt|unternehmen/],
      [/\bmakro(?:oekonomie)?\b/, /gesamtwirt|volkswirtschaft|ganze[nr]? wirtschaft|wirtschaft als ganzes|inflation|bruttoinlandsprodukt|\bbip\b/]),
    6: text => !/\bnicht (?:mehr )?(?:gleich|konstant|unveraendert)/.test(text) && /(?:unter (?:sonst |ansonsten )?gleich\w* bedingungen|(?:sonst|alle|restlich\w*|uebrig\w*).{0,65}\b(?:gleich|konstant|unveraendert)\b)/.test(text),
    7: text => {
      const compact = fold(text);
      return GOAL_ITEMS.some((goal, i) => scoreItem(compact, goal).s > 0 && covers(text, ...goalDetails[i]));
    },
    10: text => covers(text, /aufteil|verteil|zerleg/, /arbeit|aufgabe|taetigkeit/, /person|gruppe|wirtschaftseinheit|menschen|mitarbeit|arbeitskraeft|arbeitnehmer|betrieb/, /erhoeh|steiger|hoeher|mehr|verbesser/, /produktivitaet|produktion|output/),
    16: text => defines(text,
      [/\bangebot\b/, /menge|wie viel|anzahl/, /preis/, /verkauf|angeboten/],
      [/\bnachfrage\b/, /menge|wie viel|anzahl/, /preis/, /\bkauf|\bgekauf|nachgefragt|erwerb/]),
    17: text => covers(text, /homogen|identisch|gleichartig|gleich\w* (?:gueter|produkte)|gleich beschaffen/, /markttransparenz|(?:preise|qualitaet).{0,35}bekannt/, /(?:kein\w*|ohne).{0,50}(?:raeumlich|\bort\b)/, /(?:kein\w*|ohne).{0,50}(?:zeitlich|\bzeit\b)/, /(?:offen|frei|alle).{0,25}marktzugang|marktzugang.{0,35}(?:offen|frei|alle)|(?:jeder|alle).{0,25}(?:teilnehmen|eintreten)/, /(?:keine|ohne).{0,25}(?:praeferenz|bevorzug|vorliebe)/),
    21: text => hasFormula(text, /(?:prozent\w*|relativ\w*|%)\s*[^=.;]*?meng|meng\w*.{0,14}(?:in prozent|in\s*%)/, division, /(?:prozent\w*|relativ\w*|%)\s*[^=.;]*?preis|preis\w*.{0,14}(?:in prozent|in\s*%)/),
    22: text => defines(text,
      [/\b(?:substitut\w*|ersatzgueter)\b/, /ersetz|austausch|alternativ|butter.{0,25}margarine/],
      [/\b(?:komplement\w*|ergaenzungsgueter)\b/, /ergaenz|miteinander|gemeinsam|zusammen|ski(?:er)?.{0,25}bindung/]),
    24: text => defines(text,
      [/\b(?:bip|bruttoinlandsprodukt)\b/, /inlandsprinzip|(?:innerhalb|im) (?:\w+ ){0,2}(?:inland|land|volkswirtschaft)|in- und auslaender/],
      [/\b(?:bne|bruttonationaleinkommen)\b/, /inlaenderprinzip|\binlaender|hauptwohnsitz|ansaessig|wohnsitz/]),
    25: text => hasFormula(text, /verkaufserloes|umsatz|erloes|produktionswert/, subtraction, /vorleistung/),
    26: text => defines(text,
      [/\b(?:nominell|nominal)\w*\b/, /laufend|aktuell|jeweilig|gegenwaertig|nicht inflationsbereinigt|mit inflation/],
      [/\breal\w*\b/, /basisjahr|konstant\w* preis|(?<!nicht )(?:preisbereinigt|inflationsbereinigt|um preissteigerungen bereinigt)|ohne inflation/]),
    27: text => hasFormula(text.replace(/\bbip pro kopf\s*[:=]/, ''), /\bbip\b|bruttoinlandsprodukt/, division, /\bbevoelkerung(?:s(?:anzahl|zahl|groesse))?\b|\beinwohner(?:zahl|n)?\b/),
  };
  M.types.geoText = { check(answer, response) {
    const text = normalizeText(response);
    const ok = !!text && answer.matches(text);
    return { empty: !text, ok, score: Number(ok), msgs: [] };
  } };

  const saGen = (topic, label) => gen(`${topic}-sa`, topic, label, 3, 3, 99, r => { const q = r.pick(Q.filter(x => x.topic === topic)); return saTask(q, q.kind === 'goal' ? r.int(0, 1) : 0); });

  // ================= 1) Wirtschaften: Bedürfnisse, Wirtschaftlichkeitsprinzip, Kennzahlen =================
  gen('w-pyr', 'basics', 'Maslowsche Bedürfnispyramide', 1, 3, 1, (r, st) => {
    if (st === 1) return { kicker: 'Bedürfnispyramide', ask: 'Bring die Stufen in die richtige Reihenfolge (1 = ganz unten, am dringlichsten).', answer: order(r, PYR.map(p => p[0])), solution: PYR.map(([n], i) => `${i + 1}. **${n}**`), takeaway: 'Nach Abraham Maslow werden die Bedürfnisse nach der Dringlichkeit befriedigt: von unten nach oben.' };
    if (st === 2) { const [name, ex] = r.pick(PYR); return { kicker: 'Bedürfnispyramide', lead: `Beispiele aus dem Buch: ${ex.replace('z. B. ', '')}.`, ask: 'Zu welcher Stufe gehören die Beispiele?', answer: mc(r, name, r.sample(PYR.map(p => p[0]).filter(n => n !== name), 3)), solution: [`**${name}** (${ex})`] }; }
    return { kicker: 'Bedürfnispyramide', ask: 'Schreib die 5 Stufen von unten nach oben auf.', answer: listOrdered(PYR_ITEMS, PYR_LABELS), solution: PYR.map(([n, ex], i) => `${i + 1}. **${n}** (${ex})`) };
  });
  const TERMS = [
    ['Bedürfnis', 'Gefühl des Mangels an materiellen oder immateriellen Gütern, verbunden mit dem Wunsch, ihn zu beseitigen'],
    ['Bedarf', 'der Teil der Bedürfnisse, der befriedigt werden kann'],
    ['Güter', 'Mittel, die der Bedürfnisbefriedigung dienen (Wirtschaftsobjekte)'],
    ['Wirtschaftssubjekte', 'diejenigen, die wirtschaften (Haushalte, Unternehmen, Staat)'],
    ['Wirtschaften', 'bewusst mit knappen Ressourcen jene Güter herzustellen, die unsere Bedürfnisse möglichst gut befriedigen'],
    ['Basic Needs', 'Existenzbedürfnisse, z. B. ausreichende Ernährung, Kleidung, Wohnmöglichkeit, medizinische Versorgung'],
  ];
  gen('w-terms', 'basics', 'Begriffe aus dem Buch', 1, 2, 2, (r, st) => {
    const [term, def] = r.pick(TERMS), others = r.sample(TERMS.filter(t => t[0] !== term), 3);
    if (st === 1) return { kicker: 'Begriffe', ask: `Was ist **${term}**?`, answer: mc(r, def, others.map(t => t[1])), solution: [`**${term}** = ${def}.`] };
    return { kicker: 'Begriffe', ask: `Welcher Begriff passt: „${def}“?`, answer: mc(r, term, others.map(t => t[0])), solution: [`**${term}**`] };
  });
  const PRINC = [
    ['Fritz möchte um 150,00 EUR für möglichst viele seiner Freunde Weihnachtsgeschenke kaufen.', 'Maximalprinzip'],
    ['Susi sucht im Internet ein möglichst günstiges Smartphone.', 'Minimalprinzip'],
    ['Amir plant eine Weltreise – er möchte möglichst wenig dafür ausgeben.', 'Minimalprinzip'],
    ['Marlena und Paul möchten eine Traum-Hochzeitsreise auf den Malediven verbringen. Ihr Reisebudget für die geplanten drei Wochen beträgt 14.000,00 EUR.', 'Maximalprinzip'],
    ['Christian hat 80,00 EUR zur Verfügung. Da er seine Kenntnisse in Volkswirtschaft vertiefen möchte, kauft er sich darum zwei qualitativ besonders gute Bücher.', 'Maximalprinzip'],
    ['Ein Catering-Unternehmen hat einen Auftrag für eine Hochzeit mit 150 Gästen bekommen. Das Unternehmen versucht, mit möglichst wenig Personal auszukommen und trotzdem die erforderliche Qualität zu bieten.', 'Minimalprinzip'],
    ['Eine Druckmaschine einer großen Druckerei läuft im Dreischichtbetrieb (24 h/Tag) fünf Tage in der Woche. In dieser Zeit sollen möglichst viele Bögen Papier bedruckt werden.', 'Maximalprinzip'],
  ];
  const PRINC_CLOZE = '**Minimalprinzip:** Ein [bestimmtes Ziel|möglichst hohes Ziel] soll mit [möglichst geringem Mitteleinsatz|gegebenen Mitteln] erreicht werden. **Maximalprinzip:** Mit [gegebenen Mitteln|möglichst geringem Mitteleinsatz] soll ein [möglichst hohes Ziel|bestimmtes Ziel] erreicht werden.';
  gen('w-princ', 'basics', 'Minimal- oder Maximalprinzip', 1, 3, 3, (r, st) => {
    if (st === 1) return { kicker: 'Wirtschaftlichkeitsprinzip', ask: 'Ergänze die beiden Formen des Wirtschaftlichkeitsprinzips.', answer: cloze(r, PRINC_CLOZE), solution: [fill(PRINC_CLOZE)], takeaway: 'Minimal: Ziel fix, Mittel möglichst klein. Maximal: Mittel fix, Ziel möglichst groß.' };
    const list = r.sample(PRINC, st === 2 ? 3 : 5);
    return { kicker: 'Wirtschaftlichkeitsprinzip', ask: 'Wer handelt nach dem Maximalprinzip, wer nach dem Minimalprinzip?', answer: assign(list, ['Maximalprinzip', 'Minimalprinzip']), hints: ['Ist das **Geld (Mittel)** fix → Maximalprinzip. Ist das **Ziel** fix und man will wenig ausgeben → Minimalprinzip.'], solution: list.map(([t, p]) => `${t} → **${p}**`) };
  });
  const KZ = [
    ['Frau Schnell hat vier Taxis im Einsatz. Sie möchte vergleichen, wie viele Fahrten der Lenker im Vergleich zu den anderen pro Tag durchführt.', 'Produktivität'],
    ['Frau Schnell bietet Fahrten von Baden zum Flughafen Schwechat zu einem Pauschalpreis von 50,00 EUR an. Sie möchte überprüfen, ob sie mit diesem Preis überhaupt einen Gewinn erzielt.', 'Wirtschaftlichkeit'],
    ['Frau Schnell erbt 50.000,00 EUR, die auf einem Sparbuch mit 2,6 % p. a. verzinst werden. Sie überlegt, das Geld in ein weiteres Taxi zu investieren.', 'Rentabilität'],
    ['Die Fahrt von Wien nach Graz ist mit einem Mittelklasseauto günstiger, als würde man die Strecke in der gleichen Zeit mit einem Sportwagen zurücklegen.', 'Wirtschaftlichkeit'],
    ['Drei Arbeiter am Fließband erzeugen 200 Stück pro Stunde.', 'Produktivität'],
    ['Die Einlage eines Gesellschafters beträgt 40.000,00 EUR. Bei der Gewinnausschüttung bekommt er 2.000,00 EUR ausbezahlt.', 'Rentabilität'],
    ['Was wird durch eine Rationalisierungsinvestition in erster Linie verbessert?', 'Produktivität'],
  ];
  const KZ_CLOZE = '**Wirtschaftlichkeit:** [Wertmäßige|Mengenmäßige] Gegenüberstellung von [Leistungen und Kosten|Output und Input]. **Produktivität:** [Mengenmäßige|Wertmäßige] Gegenüberstellung von [Output und Input|Leistungen und Kosten]. **Rentabilität:** Zeigt die [Verzinsung des eingesetzten Kapitals|Menge der erzeugten Güter].';
  gen('w-kz', 'basics', 'Wirtschaftlichkeit, Produktivität, Rentabilität', 1, 3, 4, (r, st) => {
    if (st === 1) return { kicker: 'Kennzahlen', ask: 'Ergänze die Definitionen aus dem Buch.', answer: cloze(r, KZ_CLOZE), solution: [fill(KZ_CLOZE)], takeaway: '**W**irtschaftlichkeit = **W**ert (Geld). Produktivität = Menge. Rentabilität = Zinsen aufs Kapital.' };
    if (st === 2) { const [t, k] = r.pick(KZ); return { kicker: 'Kennzahlen', lead: t, ask: 'Welche Kennzahl ist gemeint?', answer: mc(r, k, ['Wirtschaftlichkeit', 'Produktivität', 'Rentabilität'].filter(x => x !== k)), solution: [`**${k}**`] }; }
    const cap = r.pick([20000, 25000, 40000, 50000, 60000, 80000]), rate = r.pick([2, 2.5, 4, 5, 6, 7.5, 8]), gain = cap * rate / 100;
    return { kicker: 'Rentabilität rechnen', lead: `Die Einlage eines Gesellschafters beträgt ${euro(cap)} EUR. Bei der Gewinnausschüttung am Ende des Jahres bekommt er ${euro(gain)} EUR ausbezahlt.`, ask: 'Wie hoch ist die Rentabilität in Prozent?', answer: numField('r', 'Rentabilität in %', rate, { tol: 0.01 }), hints: ['Gewinn ÷ eingesetztes Kapital · 100'], solution: [`${euro(gain)} ÷ ${euro(cap)} · 100 = **${de(rate)} %**`, 'Buchbeispiel: 2.000 ÷ 40.000 · 100 = 5 %.'] };
  });
  saGen('basics', 'SA-Fragen 1–3');

  // ================= 2) Volkswirtschaftslehre: BWL/VWL, Mikro/Makro, ceteris paribus, magisches Vieleck =================
  const HEAD = [
    ['Handelsriese mit Gewinneinbruch im dritten Quartal', 'BWL'],
    ['Unternehmer fordern Reform des Sozialstaats statt neuer Schulden', 'VWL'],
    ['Wie wirkt sich die Wahl von Präsident Trump auf die US-Wirtschaft aus?', 'VWL'],
    ['Der Umsatz der Austrian Airlines brach im letzten Jahr ein', 'BWL'],
    ['Die Inflation ist in Österreich weiterhin hoch', 'VWL'],
    ['China schmiedet mit 15 anderen Ländern die größte Freihandelszone', 'VWL'],
  ];
  const MIMA = [
    ['Welche Faktoren beeinflussen das Wirtschaftswachstum von Österreich?', 'Makroökonomie'],
    ['Wie verändert sich das Verhalten der Käufer/innen, wenn der Preis von Butter um 5 % steigt?', 'Mikroökonomie'],
    ['Wodurch entsteht Inflation?', 'Makroökonomie'],
    ['Durch welche Marketingmaßnahmen wird der Verkauf eines neuen Handys gesteigert?', 'BWL'],
  ];
  gen('v-bwl', 'vwl', 'BWL oder VWL, Mikro oder Makro', 1, 3, 1, (r, st) => {
    if (st === 1) {
      const c = '**BWL:** beschäftigt sich mit Prozessen und Abläufen in einem [Unternehmen|Markt|Staat] und dessen Bereichen (z. B. Beschaffung, Marketing, Controlling). **VWL:** beschäftigt sich mit dem wirtschaftlichen Verhalten von [Individuen auf Märkten|Abteilungen im Betrieb] sowie mit [gesamtwirtschaftlichen|betrieblichen] Fragestellungen.';
      return { kicker: 'BWL und VWL', ask: 'Ergänze die Definitionen aus dem Buch.', answer: cloze(r, c), solution: [fill(c)] };
    }
    if (st === 2) { const list = r.sample(HEAD, 4); return { kicker: 'Schlagzeilen', ask: 'Geht es um Betriebswirtschaft oder um Volkswirtschaft?', answer: assign(list, ['BWL', 'VWL']), solution: list.map(([t, k]) => `${t} → **${k}**`), takeaway: 'Ein einzelnes Unternehmen = BWL. Ein ganzes Land, Inflation, Handel zwischen Staaten = VWL.' }; }
    return { kicker: 'Mikro, Makro oder BWL', ask: 'Ordne die Fragen zu (Arbeitsaufgabe S. 13).', answer: assign(r.shuffle(MIMA), ['Mikroökonomie', 'Makroökonomie', 'BWL']), solution: MIMA.map(([t, k]) => `${t} → **${k}**`) };
  });
  const MIKRO_C = 'Die **Mikroökonomie** betrachtet jede [einzelne kleinste Einheit|gesamte Volkswirtschaft] eines Wirtschaftssystems. Die **Makroökonomie** beschäftigt sich mit [gesamtwirtschaftlichen Phänomenen und Zusammenhängen|einzelnen Haushalten]. Makroökonomische Größen erhält man durch die [Addition|Division] mikroökonomischer Größen, z. B. des Konsums aller österreichischen Haushalte.';
  const CP_C = 'Ceteris paribus heißt „[unter sonst gleichen Bedingungen|unter allen Umständen|mit steigenden Preisen]“. Mit diesem Kunstgriff wird versucht, komplizierte Zusammenhänge im Wirtschaftsgeschehen [vereinfacht|vollständig] darzustellen. Ein **Modell** ist ein stark vereinfachtes Abbild der [Wirklichkeit|Zukunft].';
  const VWL_TF = [
    ['Mikros (griech.) heißt klein, Makros heißt groß.', true, 'Buch S. 12, Randspalte.'],
    ['Die Mikroökonomie untersucht das individuelle Verhalten von Haushalten, Unternehmen und Staat.', true, 'Buch S. 12.'],
    ['Ob ein Sachverhalt mikro- oder makroökonomisch ist, kann man immer eindeutig festlegen.', false, 'Das kann **nicht immer eindeutig** festgestellt werden (S. 12).'],
    ['Ein Modell, das die ganze Buntheit der Wirklichkeit berücksichtigt, wäre so nützlich wie eine Landkarte im Maßstab 1:1.', false, 'Joan Robinson sagt: Es wäre **nicht nützlicher** als eine Landkarte im Maßstab 1:1.'],
    ['Steigt der Preis eines Gutes, nimmt – ceteris paribus – die nachgefragte Menge ab.', true, 'Das Beispiel aus dem Buch (S. 14).'],
    ['Die BWL und die VWL lassen sich immer klar trennen.', false, 'Es kann zu **Überschneidungen** kommen, vor allem beim Verhalten von Haushalten und Unternehmen (S. 11).'],
  ];
  gen('v-mikro', 'vwl', 'Mikro, Makro und ceteris paribus', 1, 3, 2, (r, st) => {
    if (st === 1) return { kicker: 'Mikro und Makro', ask: 'Ergänze den Text aus dem Buch.', answer: cloze(r, MIKRO_C), solution: [fill(MIKRO_C)] };
    if (st === 2) return { kicker: 'Ceteris paribus', ask: 'Ergänze den Text aus dem Buch.', answer: cloze(r, CP_C), solution: [fill(CP_C)] };
    return { kicker: 'Volkswirtschaftslehre', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample(VWL_TF, 4)) };
  });
  const MEASURES = [
    ['Um die Wirtschaft „anzukurbeln“, entschließt sich der Staat, verstärkt Autobahnen und öffentliche Gebäude (z. B. Schulen) zu sanieren.', 'Wirtschaftswachstum'],
    ['Die österreichische Bundesregierung hat ein umfangreiches Sparpaket beschlossen. Über die nächsten vier Jahre sollen rund zehn Milliarden Euro eingespart werden.', 'Ausgeglichenes Budget'],
    ['Das AMS finanziert und organisiert Umschulungen und Weiterbildungen für arbeitslose Menschen.', 'Vollbeschäftigung'],
    ['Mit einer Förderungsaktion für die Erneuerung der Fuhrparks (Lkw, Busse) möchte der Staat einen Beitrag zur Luftreinhaltung leisten.', 'Schutz der Umwelt'],
    ['Der Staat senkt die Transferzahlungen (an Haushalte). Damit haben die Haushalte weniger Geld zur Verfügung, was eine geringere Nachfrage nach Gütern zur Folge hat.', 'Geldwertstabilität (Preisstabilität)'],
  ];
  const GOAL_C = 'Alle Ziele sind voneinander [abhängig|unabhängig] bzw. können zueinander auch im [Widerspruch|Einklang] stehen. Deshalb heißt das Vieleck „magisch“: Es ist [schwer|leicht], diese Ziele gleichzeitig zu erreichen.';
  gen('v-goals', 'vwl', 'Das magische Vieleck', 1, 3, 3, (r, st) => {
    if (st === 1) { const [name, text] = r.pick(GOALS); const masked = text.replace(/Geldwertstabilität|Vollbeschäftigung|ausgeglichenes Budget/g, '…'); return { kicker: 'Magisches Vieleck', lead: masked, ask: 'Welches Ziel ist beschrieben?', answer: mc(r, name, r.sample(GOALS.map(g => g[0]).filter(n => n !== name), 3)), solution: [`**${name}:** ${text}`] }; }
    if (st === 2) { if (r.chance(0.35)) return { kicker: 'Magisches Vieleck', ask: 'Warum heißt das Vieleck „magisch“?', answer: cloze(r, GOAL_C), solution: [fill(GOAL_C)] }; const [t, g] = r.pick(MEASURES); return { kicker: 'Maßnahme und Ziel', lead: t, ask: 'Welches wirtschaftspolitische Ziel wird vor allem verfolgt?', answer: mc(r, g, r.sample(GOALS.map(x => x[0]).filter(n => n !== g), 3)), solution: [`**${g}**`, 'Arbeitsaufgabe S. 16 (Mehrfachantworten sind dort möglich).'] }; }
    return { kicker: 'Magisches Vieleck', ask: 'Nenne alle 8 Ziele des magischen Vielecks.', answer: listAny(GOAL_ITEMS, 8), solution: GOALS.map(([n]) => `**${n}**`) };
  });
  saGen('vwl', 'SA-Fragen 4–7');

  // ================= 3) Produktionsfaktoren Boden, Arbeit, Bildung =================
  const WEIZEN = [['Landwirt/in', 'Arbeit'], ['Feld', 'Boden'], ['Traktor, Saatgut', 'Kapital'], ['Fachschule', 'Bildung, Know-how']];
  const SOIL_EX = [
    ['Landwirtschaft', 'Anbauboden'], ['Forstwirtschaft', 'Anbauboden'], ['Bodenschätze (Kohle, Erze, Erdöl, Sand, Kies)', 'Abbauboden'], ['Energiewirtschaft', 'Abbauboden'], ['Betriebe', 'Standortboden'], ['Infrastruktur (Flughafen)', 'Standortboden'], ['Wohnungen', 'Standortboden'],
    ['Die Wasserkraftwerke in Österreich sorgen für ca. 61 % des Strombedarfs.', 'Abbauboden'], ['16 % der österreichischen Fläche werden als Agrarland verwendet.', 'Anbauboden'], ['Die Salinen Austria AG verkauft pro Jahr rund 1,2 Tonnen Salz.', 'Abbauboden'],
    ['Die Wohnungspreise in Salzburg sind in den letzten Jahren stark angestiegen.', 'Standortboden'], ['Das traumhafte Panorama der Alpen lockt viele Touristen an.', 'Standortboden'],
  ];
  const SOIL_FEAT = [['Unvermehrbarkeit', 'Boden kann – abgesehen von wenigen Ausnahmen – nicht vermehrt werden.'], ['Unbeweglichkeit', 'Boden kann nicht von Überschussgebieten in Mangelgebiete übertragen werden.'], ['Unzerstörbarkeit', 'Boden unterliegt keinem den anderen Produktionsmitteln vergleichbaren Werteverzehr.']];
  const PHASES = ['Phase 1: Der Ertrag steigt überproportional stark an (hohe Produktivität).', 'Phase 2: Die Ertragszunahme ist in etwa proportional zur Inputzunahme.', 'Phase 3: Der Ertragszuwachs ist kleiner als die Inputzunahme (unterproportional), der absolute Ertrag steigt aber noch.', 'Phase 4: Die Arbeiter stehen sich gegenseitig im Weg, der gesamte Ertrag sinkt.'];
  gen('p-factors', 'factors', 'Produktionsfaktoren und Boden', 1, 3, 1, (r, st) => {
    if (st === 1) { const list = r.shuffle(WEIZEN); return { kicker: 'Beispiel Weizen (S. 18)', ask: 'Welcher Produktionsfaktor ist es?', answer: assign(list, ['Arbeit', 'Boden', 'Kapital', 'Bildung, Know-how']), solution: list.map(([t, f]) => `${t} → **${f}**`) }; }
    if (st === 2) { const list = r.sample(SOIL_EX, 4); return { kicker: 'Boden', ask: 'Als was trägt der Boden zur Güterherstellung bei?', answer: assign(list, ['Anbauboden', 'Abbauboden', 'Standortboden']), hints: ['Anbau: Land- und Forstwirtschaft. Abbau: Bodenschätze und Energie. Standort: Betriebe, Infrastruktur, Wohnungen, Tourismus.'], solution: list.map(([t, f]) => `${t} → **${f}**`) }; }
    const [name, def] = r.pick(SOIL_FEAT);
    return { kicker: 'Merkmale des Bodens', lead: def, ask: 'Welches Merkmal des Bodens ist das?', answer: mc(r, name, SOIL_FEAT.map(x => x[0]).filter(x => x !== name)), solution: [`**${name}:** ${def}`], takeaway: 'Die Unzerstörbarkeit gilt z. B. nicht für den Bergbau und die Landwirtschaft. Die **Bodenrente** ist das Einkommen der Eigentümer von Grund und Boden (Miete oder Pacht).' };
  });
  gen('p-turgot', 'factors', 'Ertragsgesetz (Turgot)', 2, 3, 2, (r, st) => {
    if (st === 2) return { kicker: 'Gesetz des abnehmenden Ertragszuwachses', ask: 'Bring die Phasen in die richtige Reihenfolge.', answer: order(r, PHASES), solution: PHASES, takeaway: 'B (Boden) = konstanter Faktor, A (Arbeit) = variabler Faktor.' };
    return { kicker: 'Turgot und Malthus', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample([
      ['Beim Ertragsgesetz ist der Boden der konstante und die Arbeit der variable Faktor.', true, 'B = konstant, A = variabel.'],
      ['In Phase 4 steigt der Gesamtertrag noch, nur langsamer.', false, 'In Phase 4 nimmt der **gesamte** Ertrag ab.'],
      ['In Phase 3 sinkt der durchschnittliche Ertrag pro Arbeitskraft, der absolute Ertrag steigt noch.', true, 'Buch S. 20.'],
      ['Malthus: Die Bevölkerung wächst geometrisch (1, 2, 4, 8 …), die Nahrungsmittelmenge nur arithmetisch (1, 2, 3, 4 …).', true, 'Buch S. 21.'],
      ['Das Ertragsgesetz formulierte Adam Smith.', false, 'Es stammt von **Robert Jacques Turgot** (1727–1781).'],
    ], 4)) };
  });
  const LABOR_C = '**Arbeit** ist jede auf ein wirtschaftliches Ziel gerichtete, planmäßige [manuelle oder geistige|nur körperliche] Tätigkeit. **Arbeitsteilung** ist die Aufteilung ursprünglich [geschlossener|getrennter] Arbeitsvorgänge auf verschiedene Personen, Personengruppen oder [Wirtschaftseinheiten|Maschinen]. **Ziel der Arbeitsteilung** ist die Erhöhung der [Produktion bzw. der Produktivität|Löhne bzw. der Freizeit].';
  const DIV_EX = [
    ['Wolle aus Neuseeland', 'International'], ['Schuhe aus China', 'International'], ['Pkws aus Deutschland und Japan', 'International'],
    ['Baumwollanbau, Verarbeitung zu Garn, Jeans anfertigen, Handel', 'National vertikal'], ['Möbelindustrie: Wohnmöbel, Büromöbel, Schulmöbel, Gartenmöbel', 'National horizontal'],
    ['Abteilungen: Einkauf, Lager, Produktion, Verkauf, Geschäftsführung', 'Innerbetrieblich'],
  ];
  gen('p-labor', 'factors', 'Arbeit und Arbeitsteilung', 1, 3, 3, (r, st) => {
    if (st === 1) return { kicker: 'Arbeitsteilung', ask: 'Ergänze die Definitionen aus dem Buch.', answer: cloze(r, LABOR_C), solution: [fill(LABOR_C)] };
    if (st === 2) { const list = r.sample([...PRO, ...CON].map(x => [x.name, PRO.includes(x) ? 'Vorteil' : 'Nachteil']), 4); return { kicker: 'Vor- und Nachteile', ask: 'Vorteil oder Nachteil der Arbeitsteilung?', answer: assign(list, ['Vorteil', 'Nachteil']), solution: list.map(([t, k]) => `${t} → **${k}**`), takeaway: '**Entfremdung der Arbeit:** Der Bezug zum (End-)Produkt geht verloren. Gegenmittel: Jobenlargement (Aufgabenerweiterung) und Jobrotation (Aufgabenwechsel).' }; }
    const list = r.sample(DIV_EX, 4);
    return { kicker: 'Arten der Arbeitsteilung', ask: 'Welche Art der Arbeitsteilung ist es?', answer: assign(list, ['International', 'National vertikal', 'National horizontal', 'Innerbetrieblich']), hints: ['Vertikal: Betriebe auf **unterschiedlichen** Produktionsstufen. Horizontal: mehrere Betriebe auf der **gleichen** Produktionsstufe.'], solution: list.map(([t, k]) => `${t} → **${k}**`) };
  });
  gen('p-edu', 'factors', 'Bildung, Know-how, Fortschritt', 1, 2, 4, (r, st) => {
    if (st === 1) { const pillars = [['Erfindungen', 'sind die Grundlage des Fortschrittes, da sie den Wissensstand erhöhen'], ['Anwendung', 'die rechtliche Anwendungsmöglichkeit von fremden Erfindungen wird durch Lizenzerwerb gestaltet'], ['Nachahmung', 'bekannte Dinge werden aufgrund der Vorbildwirkung anderer Betriebe, der Beratung oder des Konkurrenzdrucks eingeführt']]; const [n, d] = r.pick(pillars); return { kicker: 'Technischer Fortschritt', lead: `Eine der drei Säulen: Sie ${d}.`, ask: 'Welche Säule ist es?', answer: mc(r, n, pillars.map(p => p[0]).filter(x => x !== n)), solution: [`**${n}**`, 'Die drei Säulen des technischen Fortschritts: Erfindungen, Anwendung, Nachahmung.'] }; }
    return { kicker: 'Bildung und Know-how', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample([
      ['Österreichs Patentbilanz ist negativ: Es werden mehr Patent- und Lizenzgebühren ans Ausland bezahlt als von dort zufließen.', true, 'Buch S. 28.'],
      ['Bildung führt unmittelbar zur Produktion von Gütern.', false, 'Bildung führt nur **mittelbar** zur Produktion, sie ist ein sehr produktiver Umweg.'],
      ['Mitarbeiter/innen mit unternehmerischem Verhalten nennt man Intrapreneure.', true, 'Buch S. 28, Randspalte.'],
      ['Beim technischen Fortschritt ändert sich der mengenmäßige Einsatz an Produktionsfaktoren.', false, 'Der quantitative Einsatz **ändert sich nicht**, das Produktionsniveau steigt.'],
      ['MINT-Berufe sind Berufe in Mathematik, Informatik, Naturwissenschaften und Technik.', true, 'Dort gibt es einen großen Mangel an Fachkräften.'],
    ], 4)) };
  });
  saGen('factors', 'SA-Fragen 8–12');

  // ================= 4) Kapital, Sparen, Investitionen =================
  const CAP_EX = [['Bankguthaben', 'Geldkapital'], ['Anleihen', 'Geldkapital'], ['Bargeld', 'Geldkapital'], ['Gebäude, Maschinen, Anlagen', 'Real- oder Sachkapital'], ['Patente, Konzessionen, gewerbliche Schutzrechte', 'Real- oder Sachkapital'], ['Energieversorgung', 'Sozialkapital'], ['Straßen', 'Sozialkapital'], ['Bildungswesen', 'Sozialkapital'], ['das Fließband und die Roboter zur Autofertigung', 'Real- oder Sachkapital']];
  const CAP_C = '**Kapital** im volkswirtschaftlichen Sinn sind alle an der Erzeugung von Gütern beteiligten [materiellen und immateriellen Produktionsmittel|Geldbeträge auf Sparbüchern] (= Kapitalstock). Die Kapitalbildung erfordert zumindest den vorübergehenden [Verzicht auf Konsum|Verzicht auf Arbeit] (= Sparen). **Sparen** ist vorübergehender Konsumverzicht, der in Zukunft einen [Mehrkonsum|Kredit] erlaubt.';
  gen('k-cap', 'capital', 'Formen des Kapitals', 1, 3, 1, (r, st) => {
    if (st === 1) return { kicker: 'Kapital', ask: 'Ergänze den Text aus dem Buch.', answer: cloze(r, CAP_C), solution: [fill(CAP_C)] };
    const list = r.sample(CAP_EX, st === 2 ? 3 : 5);
    return { kicker: 'Formen des Kapitals', ask: 'Welche Form des Kapitals ist es?', answer: assign(list, ['Geldkapital', 'Real- oder Sachkapital', 'Sozialkapital']), hints: ['Geldkapital: finanzielle Mittel. Sachkapital: Produktionsmittel. Sozialkapital: Infrastruktur einer Volkswirtschaft.'], solution: list.map(([t, k]) => `${t} → **${k}**`) };
  });
  const SAVE = [
    ['Esra möchte sich in zwei Jahren ein Auto kaufen. Dafür legt sie jeden Monat einen Teil ihres Einkommens auf ein Sparbuch.', 'Zwecksparen'],
    ['Stefanie braucht einen Teil ihres Geldes im Moment nicht und strebt beim Sparen möglichst hohe Erträge an.', 'Ertragssparen'],
    ['Finanzierung künftigen Konsums', 'Zwecksparen'], ['Schaffung einer zusätzlichen Einkommensquelle', 'Ertragssparen'], ['Absicherung gegenüber unvorhersehbaren Ereignissen', 'Vorsorgesparen'],
  ];
  gen('k-save', 'capital', 'Sparmotive und Sparquote', 1, 3, 2, (r, st) => {
    if (st < 3) { const [t, k] = r.pick(st === 1 ? SAVE.slice(2) : SAVE); return { kicker: 'Sparmotive', lead: t, ask: 'Welches Sparmotiv ist das?', answer: mc(r, k, ['Zwecksparen', 'Ertragssparen', 'Vorsorgesparen'].filter(x => x !== k)), solution: [`**${k}**`] }; }
    const inc = r.pick([2000, 2400, 2800, 3200, 3600, 4000]), q = r.pick([5, 10, 12.5, 15, 20]), sav = inc * q / 100;
    return { kicker: 'Sparquote', lead: `Eine Familie verfügt über ein monatliches Familieneinkommen von ${euro(inc)} EUR. Monatlich werden ${euro(sav)} EUR gespart.`, ask: 'Wie hoch ist die Sparquote?', answer: numField('q', 'Sparquote in %', q, { tol: 0.01 }), hints: ['**Sparquote** = Anteil der Ersparnisse am Einkommen.'], solution: [`${euro(sav)} ÷ ${euro(inc)} · 100 = **${de(q)} %**`, 'Buchbeispiel Familie Berger: 420 ÷ 2.800 · 100 = 15 %.'] };
  });
  const INV_EX = [
    ['Die voestalpine AG baut einen neuen Elektrolichtbogenofen.', 'Erweiterungsinvestition'], ['Der alte Fuhrpark wird durch Anschaffung neuer Fahrzeuge ersetzt.', 'Ersatzinvestition'], ['Im Kaltwalzwerk II werden schnellere Fertigungsbänder installiert.', 'Rationalisierungsinvestition'], ['Die voestalpine AG legt sich 1 Mio. Tonnen Eisenerz auf Lager.', 'Lagerinvestition'],
    ['Die Voestalpine baut am Standort Linz einen Elektrolichtbogenofen mit höherer Leistungsfähigkeit.', 'Erweiterungsinvestition'], ['Die Wiener Straßenmeisterei tauscht ihren alten Fuhrpark an Müllfahrzeugen durch neue Wagen aus.', 'Ersatzinvestition'], ['Das Handelsunternehmen METRO AG möchte seinen Reservebestand an Handelswaren vergrößern.', 'Lagerinvestition'],
  ];
  const INV_DEF = [['dienen der Erhöhung oder der Vergrößerung der bisherigen betrieblichen Leistungsfähigkeit', 'Erweiterungsinvestition'], ['eine Anlage wird durch eine wirtschaftlichere ersetzt, sodass eine bestimmte Menge (Output) mit geringerem Einsatz (Input) erbracht werden kann', 'Rationalisierungsinvestition'], ['Zuwachs der Lagerbestände in Handel, Gewerbe, Industrie', 'Lagerinvestition'], ['Ersatz einer unbrauchbaren Anlage durch eine neue Anlage; die bisherige Produktion soll aufrechterhalten werden', 'Ersatzinvestition']];
  const INV_TYPES = ['Erweiterungsinvestition', 'Rationalisierungsinvestition', 'Lagerinvestition', 'Ersatzinvestition'];
  gen('k-inv', 'capital', 'Investitionen', 1, 3, 3, (r, st) => {
    if (st === 1) { const [d, k] = r.pick(INV_DEF); return { kicker: 'Bruttoinvestitionen', lead: `Definition: ${d}.`, ask: 'Welche Investitionsart ist das?', answer: mc(r, k, INV_TYPES.filter(x => x !== k)), solution: [`**${k}**`], takeaway: '**Investieren** bedeutet die Umwandlung des gesparten Geldes in Produktionsmittel.' }; }
    if (st === 2) { const list = r.sample(INV_EX, 3); return { kicker: 'Investitionsarten', ask: 'Um welche Investitionsart handelt es sich?', answer: assign(list, INV_TYPES), solution: list.map(([t, k]) => `${t} → **${k}**`) }; }
    return { kicker: 'Investitionen', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample([
      ['Nettoinvestitionen sind ein Maß für zusätzlich geschaffene Produktionskapazitäten.', true, 'Erweiterungs-, Rationalisierungs- und Lagerinvestitionen über der Abschreibung.'],
      ['Ersatzinvestitionen zählen zu den Nettoinvestitionen.', false, 'Sie halten nur die bisherige Produktion aufrecht.'],
      ['Von Desinvestition spricht man, wenn der Bestand an Produktionsmitteln in einer Periode abnimmt.', true, 'Z. B. weil Ersatzinvestitionen unterlassen werden oder Lagerbestände sinken.'],
      ['Der Multiplikator wirkt umso stärker, je höher die Sparneigung ist.', false, 'Er wirkt umso stärker, je **niedriger** die Sparneigung ist (mehr Geld wird ausgegeben).'],
      ['Steuern und Importe schwächen die Multiplikatorwirkung ab.', true, 'Geldausgaben im Ausland kurbeln die Wirtschaft im Inland nicht an.'],
      ['Bruttoinvestitionen bezeichnen sämtliche Investitionen in einer Periode.', true, 'Buch S. 26.'],
    ], 4)) };
  });
  saGen('capital', 'SA-Fragen 13–15');

  // ================= 5) Markt: Angebot und Nachfrage, Nutzen, Marktformen =================
  const AN_C = 'Als **Angebot** bezeichnet man jene Menge an Gütern, die bestimmte Wirtschaftssubjekte zu einem bestimmten Preis [verkaufen|kaufen] wollen. Als **Nachfrage** wird jene Menge an Gütern bezeichnet, die bestimmte Wirtschaftssubjekte zu einem bestimmten Preis [kaufen|verkaufen] wollen. Je höher der Preis, desto [höher|geringer] das Angebot und desto [geringer|höher] die Nachfrage. Ein **Marktgleichgewicht** liegt vor, wenn die nachgefragte Menge mit der [angebotenen Menge|produzierten Menge des Vorjahres] übereinstimmt.';
  const INFL = [['Höhe der gesamten Produktionskosten', 'Angebot'], ['Rohstoffpreise', 'Angebot'], ['Entwicklung der Produktivität', 'Angebot'], ['Konkurrenzsituation am Markt', 'Angebot'], ['Einkommen der Haushalte', 'Nachfrage'], ['Nutzen des Gutes', 'Nachfrage'], ['Soziales Umfeld (z. B. Familie, Freunde)', 'Nachfrage'], ['Umweltbedingungen (z. B. Klima, Temperaturen)', 'Nachfrage'], ['Image des Gutes', 'Nachfrage']];
  gen('m-supply', 'market', 'Angebot und Nachfrage', 1, 3, 1, (r, st) => {
    if (st === 1) return { kicker: 'Angebot und Nachfrage', ask: 'Ergänze den Text aus dem Buch.', answer: cloze(r, AN_C), solution: [fill(AN_C)], takeaway: 'Angebot = verkaufen, Nachfrage = kaufen. S = Supply, D = Demand, E = Equilibrium.' };
    if (st === 2) { const list = r.sample(INFL, 4); return { kicker: 'Einflussfaktoren', ask: 'Beeinflusst der Faktor vor allem das Angebot oder die Nachfrage? (Der Preis wirkt auf beide.)', answer: assign(list, ['Angebot', 'Nachfrage']), solution: list.map(([t, k]) => `${t} → **${k}**`) }; }
    return { kicker: 'Inferiore Güter (S. 36)', lead: 'Jana verdient im ersten Arbeitsjahr 1.600,00 EUR netto und kauft ihr Brot nur im Supermarkt (20,00 EUR im Monat). Nachdem ihr Einkommen auf 1.900,00 EUR gestiegen ist, kauft sie öfters Brot vom Biobäcker. Der Konsum an Supermarkt-Brot sinkt auf 5,00 EUR im Monat.', ask: 'Welches Brot ist ein inferiores Gut?', answer: mc(r, 'Das Supermarkt-Brot: Seine Nachfrage sinkt bei steigendem Einkommen.', ['Das Brot vom Biobäcker: Es ist teurer.', 'Beide: Brot ist ein Grundbedürfnis.', 'Keines: Jana isst gleich viel Brot.']), solution: ['**Inferiore (geringwertige) Güter:** Ihre Nachfrage sinkt mit höherem Einkommen, sie werden häufig durch **superiore** (höherwertige) Güter ersetzt (z. B. Butter ersetzt Margarine).'] };
  });
  const GOSSEN_C = '**1. Gossen’sches Gesetz:** Der Nutzen eines Gutes nimmt mit zunehmender Bedürfnisbefriedigung [ab|zu], bis bei Sättigung des Bedürfnisses ein weiterer Konsum Widerwillen auslöst – der Grenznutzen wird [negativ|null]. Unter **Grenznutzen** versteht man jene Veränderung des [Gesamtnutzens|Preises], die durch eine weitere konsumierte Einheit eines Gutes eintritt.';
  gen('m-gossen', 'market', 'Nutzen und Gossen', 1, 2, 2, (r, st) => {
    if (st === 1) return { kicker: '1. Gossen’sches Gesetz', ask: 'Ergänze den Text aus dem Buch.', answer: cloze(r, GOSSEN_C), solution: [fill(GOSSEN_C)], takeaway: 'Beispiel Lieblingsspeise: Jede weitere Portion bringt weniger Befriedigung, bis einem übel wird.' };
    return { kicker: 'Nutzen', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample([
      ['Der Nutzen ist objektiv messbar.', false, 'Er ist **objektiv nicht messbar**, also nicht in Maßeinheiten ausdrückbar.'],
      ['Der Grenznutzen der ersten Einheit ist am größten.', true, 'Danach nimmt er stückweise ab.'],
      ['Beim Nutzenmaximum ist der Grenznutzen null.', true, 'Danach wird der Gesamtnutzen immer geringer, der Grenznutzen negativ.'],
      ['Je größer der Grenznutzen eines Produktes, desto weniger ist ein Konsument bereit zu zahlen.', false, 'Desto **mehr** ist er bereit zu zahlen.'],
      ['Weil der Grenznutzen abnimmt, kaufen Menschen weitere Mengen nur, wenn der Preis sinkt.', true, 'Darum fällt die Nachfragekurve.'],
    ], 4)) };
  });
  // Marktformen-Tabelle S. 35: Angebot (Zeile) × Nachfrage (Spalte).
  const FORMS = { 'einer|einer': 'Zweiseitiges Monopol', 'einer|wenige': 'Beschränktes Angebotsmonopol', 'einer|viele': 'Angebotsmonopol', 'wenige|einer': 'Beschränktes Nachfragemonopol', 'wenige|wenige': 'Zweiseitiges Oligopol', 'wenige|viele': 'Angebotsoligopol', 'viele|einer': 'Nachfragemonopol', 'viele|wenige': 'Nachfrageoligopol', 'viele|viele': 'Vollständige Konkurrenz (Polypol)' };
  const FORM_NAMES = Object.values(FORMS);
  const FORM_EX = [['Lebensmittelhandel: wenige Supermarktketten (Spar, Billa, Lidl, Hofer), viele Kunden', 'Angebotsoligopol'], ['Sportschuhmarkt: viele Anbieter (Nike, adidas, Puma), die Produkte sind nicht völlig gleichartig', 'Monopolistische Konkurrenz'], ['Aktienhandel an der Börse: kommt dem vollkommenen Markt am nächsten', 'Vollständige Konkurrenz (Polypol)'], ['Nachfrage nach militärischen Produkten in einem Staat: nur der Staat fragt nach', 'Nachfragemonopol']];
  gen('m-forms', 'market', 'Marktformen', 1, 3, 3, (r, st) => {
    if (st === 1) { const key = r.pick(Object.keys(FORMS)), [a, n] = key.split('|'), right = FORMS[key]; return { kicker: 'Marktformen (S. 35)', lead: `Angebot: **${a}**, Nachfrage: **${n}**.`, ask: 'Welche Marktform ist das?', answer: mc(r, right, r.sample(FORM_NAMES.filter(x => x !== right), 3)), solution: [`**${right}**`], takeaway: 'Die Marktform sagt aus, wie viele Anbieter und Nachfrager es auf dem Markt gibt.' }; }
    if (st === 2) { const list = r.sample(FORM_EX, 3); return { kicker: 'Marktformen', ask: 'Welche Marktform passt?', answer: assign(list, ['Angebotsoligopol', 'Monopolistische Konkurrenz', 'Vollständige Konkurrenz (Polypol)', 'Nachfragemonopol']), solution: list.map(([t, k]) => `${t} → **${k}**`) }; }
    return { kicker: 'Marktformen', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample([
      ['Die monopolistische Konkurrenz ist die am weitesten verbreitete Marktform.', true, 'Buch S. 38.'],
      ['Die vollständige Konkurrenz gibt es in der realen Marktwirtschaft oft.', false, 'Sie gibt es in der realen Marktwirtschaft **nicht**.'],
      ['Beim Oligopol besteht die Gefahr eines gemeinsamen Vorgehens der Anbieter (Kartell).', true, 'Buch S. 39.'],
      ['Im Bereich des monopolistischen Spielraums führt eine Preiserhöhung sofort zum Abwandern der Konsumenten.', false, 'Sie führt **nicht sofort** zum Abwandern.'],
      ['Beim Verkäufermarkt ist die Nachfrage größer als das Angebot.', true, 'Der Verkäufer ist in der stärkeren Position.'],
      ['Beim Käufermarkt ist das Angebot schwächer als die Nachfrage.', false, 'Beim Käufermarkt ist das Angebot **stärker** als die Nachfrage.'],
      ['Grenzkosten sind die Kosten der Produktion einer zusätzlichen Einheit eines Gutes.', true, 'Grenzerlös = Erlösmenge aus der Steigerung des Outputs um eine Einheit.'],
    ], 4)) };
  });
  const PERFECT = ['Die Güter sind bezüglich Art und Beschaffenheit identisch (homogen).', 'Die Zahl der Anbieter und Nachfrager, die Preise sowie die Qualität der Güter sind bekannt (vollständige Markttransparenz).', 'Es existiert keine räumliche oder zeitliche Differenzierung zwischen Angebot und Nachfrage.', 'Der Marktzugang ist allen Anbietern und Nachfragern offen.', 'Es gibt keine Präferenzen bezüglich bestimmter Käufer oder Verkäufer.'];
  const NOT_PERFECT = ['Die Anbieter haben viele Stammkunden, die sie bevorzugen.', 'Die Güter unterscheiden sich in der Qualität (heterogen).', 'Nur wenige Anbieter dürfen auf den Markt.', 'Die Käufer kennen die Preise der anderen Anbieter nicht.', 'Es gibt viele Anbieter mit großen Marktanteilen.'];
  gen('m-perfect', 'market', 'Vollkommener Markt und Polypol', 1, 3, 4, (r, st) => {
    if (st === 1) return { kicker: 'Vollkommener Markt', ask: 'Welche Aussagen sind Voraussetzungen für einen vollkommenen Markt?', answer: (() => { const rights = r.sample(PERFECT, 3), wrongs = r.sample(NOT_PERFECT, 2), options = r.shuffle([...rights.map(text => ({ text, ok: true })), ...wrongs.map(text => ({ text, ok: false }))]); return { type: 'multi', options, correct: options.map((o, i) => o.ok ? i : -1).filter(i => i >= 0) }; })(), solution: PERFECT.map(x => `– ${x}`), takeaway: 'In der Praxis gibt es fast nur unvollkommene Märkte. Der Aktienhandel an der Börse kommt dem vollkommenen Markt am nächsten.' };
    if (st === 2) { const right = r.pick(POLY_ITEMS).name; return { kicker: 'Polypol', ask: 'Welches ist ein Merkmal der vollständigen Konkurrenz (Polypol)?', answer: mc(r, right, r.sample(['Wenige Marktteilnehmer', 'Große Marktanteile je Teilnehmer', 'Geringe Markttransparenz', 'Schwerer Marktzugang', 'Völlig unterschiedliche Güter'], 3)), solution: POLY_ITEMS.map(x => `– ${x.name}`) }; }
    return { kicker: 'Vollkommener Markt', ask: 'Nenne die 5 Merkmale eines Polypols.', answer: listAny(POLY_ITEMS, 5), solution: POLY_ITEMS.map(x => `– **${x.name}**`) };
  });
  saGen('market', 'SA-Fragen 16, 17, 19');

  // ================= 6) Preis: Preisarten, Staat, Elastizität =================
  const PRICE_EX = [['Sportschuhe', 'Freie Marktpreise'], ['Handys', 'Freie Marktpreise'], ['Möbel', 'Freie Marktpreise'], ['Mindestpreise bei Zuckerrüben in der EU', 'Staatlich beeinflusste Preise'], ['Benzin (Mineralölsteuer)', 'Staatlich beeinflusste Preise'], ['Subventionen für E-Autos', 'Staatlich beeinflusste Preise'], ['Medikamente: Preisbildung ist gesetzlich geregelt', 'Staatlich festgesetzte Preise'], ['Briefmarken', 'Staatlich festgesetzte Preise']];
  const PRICE_NAMES = PRICE_ITEMS.map(x => x.name);
  gen('r-kinds', 'price', 'Preisarten', 1, 3, 1, (r, st) => {
    if (st === 1) { const [t, k] = r.pick(PRICE_EX); return { kicker: 'Preisarten (S. 37)', lead: `Beispiel: ${t}`, ask: 'Welche Preisart ist es?', answer: mc(r, k, PRICE_NAMES.filter(x => x !== k)), solution: [`**${k}**`], takeaway: 'Der **Preis** ist der in Geld ausgedrückte Tauschwert eines Gutes.' }; }
    if (st === 2) { const list = r.sample(PRICE_EX, 4); return { kicker: 'Preisarten', ask: 'Ordne die Beispiele aus dem Buch zu.', answer: assign(list, PRICE_NAMES), solution: list.map(([t, k]) => `${t} → **${k}**`) }; }
    return { kicker: 'Preisarten', ask: 'Nenne die drei Preisarten.', answer: listAny(PRICE_ITEMS, 3), solution: PRICE_NAMES.map(x => `**${x}**`) };
  });
  const MAX_C = 'Bei **Höchstpreisen** legt der Staat Preis[obergrenzen|untergrenzen] fest. Liegt der Höchstpreis [unter|über] dem Gleichgewichtspreis, entsteht ein [Nachfrageüberschuss|Angebotsüberschuss]. Bei großen Unterschieden kann sich ein [Schwarzmarkt|Kartell] entwickeln. Bei **Mindestpreisen** liegt der Preis [über|unter] dem Marktpreis, es entsteht ein [Angebotsüberschuss|Nachfrageüberschuss].';
  gen('r-state', 'price', 'Staat und Preise', 1, 3, 2, (r, st) => {
    if (st === 1) return { kicker: 'Höchst- und Mindestpreis', ask: 'Ergänze den Text aus dem Buch.', answer: cloze(r, MAX_C), solution: [fill(MAX_C)], takeaway: 'Höchstpreis unten → zu viele wollen kaufen (Schwarzmarkt, z. B. Fußballtickets). Mindestpreis oben → zu viel Angebot (z. B. Zuckerrüben).' };
    if (st === 2) return { kicker: 'Staatliche Preisbeeinflussung', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample([
      ['Die Preisstützung für Unternehmen heißt Subvention, für private Haushalte Transferzahlung.', true, 'Buch S. 40.'],
      ['Steuern verschieben die Angebotskurve nach oben, genau um den Steuerbetrag.', true, 'Die Nachfrage geht infolge höherer Preise zurück.'],
      ['Ein Mindestpreis unter dem Gleichgewichtspreis führt zu einem Angebotsüberschuss.', false, 'Unter dem Gleichgewichtspreis **ändert sich nichts**.'],
      ['Die Bedeutung staatlich beeinflusster Preise ist seit dem EU-Beitritt Österreichs stark gesunken.', true, 'Buch S. 39, Randspalte.'],
      ['Für 70 % der landwirtschaftlichen Produkte werden in der EU Mindestpreise festgelegt.', true, 'Buch S. 37, Randspalte.'],
    ], 4)) };
    return { kicker: 'Staat und Preise', ask: 'Nenne zwei Möglichkeiten, wie der Staat Preise beeinflussen kann.', answer: listAny(STATE_ITEMS, 2), solution: ['**Höchstpreis, Mindestpreis, Subventionen (Transferzahlungen), Steuern** (je zwei davon reichen)'] };
  });
  const elastClass = (e, side) => { const a = Math.abs(e); return a < 1 ? (side === 'D' ? 'preisunelastisch' : 'unelastisch') : a === 1 ? (side === 'D' ? 'preiseinheitselastisch' : 'einheitselastisch') : (side === 'D' ? 'preiselastisch' : 'elastisch'); };
  gen('r-elast', 'price', 'Preiselastizität rechnen', 1, 3, 3, (r, st) => {
    if (st === 1) {
      const c = '**Preiselastizität** = prozentuelle Veränderung der [Menge|des Preises] ÷ prozentuelle Veränderung [des Preises|der Menge]. Ist die Preiselastizität kleiner als 1, spricht man von [unelastischer|elastischer] Nachfrage. Bei der vollkommen unelastischen (starren) Nachfrage verläuft die Nachfragekurve [senkrecht|waagrecht], z. B. bei [lebensrettenden Medikamenten|Markenmode].';
      return { kicker: 'Preiselastizität', ask: 'Ergänze den Text aus dem Buch.', answer: cloze(r, c), solution: [fill(c)], takeaway: 'Die Preiselastizität der Nachfrage ist üblicherweise negativ. Bei der Interpretation zählt der **absolute Betrag**.' };
    }
    const demand = st === 2 ? true : r.chance(0.6);
    const pairs = demand ? [[10, 15], [10, 5], [5, 2], [20, 10], [10, 10], [4, 6], [8, 2], [5, 10], [20, 30], [10, 3]] : [[10, 5], [10, 20], [5, 5], [8, 4], [10, 15], [20, 5]];
    const [dp, dq] = r.pick(pairs), good = r.pick(demand ? ['Butter', 'Kinokarten', 'Dieseltreibstoff', 'Schokolade', 'Strom', 'Markenjeans'] : ['Zwiebeln', 'Erdbeeren', 'Eiscreme', 'Holz']);
    const e = demand ? -dq / dp : dq / dp, kind = elastClass(e, demand ? 'D' : 'S');
    const lead = demand ? `Steigt der Preis für ${good} um ${dp} %, werden ${dq} % weniger ${good} nachgefragt.` : `Steigt der Preis für ${good} um ${dp} %, werden ${dq} % mehr ${good} angeboten.`;
    if (st === 2) return { kicker: 'Preiselastizität der Nachfrage', lead, ask: 'Wie hoch ist die Preiselastizität der Nachfrage? (mit Vorzeichen)', answer: numField('e', 'Preiselastizität', e, { tol: 0.01, sign: 'Fast: Die Nachfrage sinkt, also ist das Ergebnis **negativ**.' }), hints: ['Mengenänderung ÷ Preisänderung. Weniger Menge = minus.'], solution: [`${demand ? '−' : ''}${dq} % ÷ ${dp} % = **${de(e)}**`, `Betrag ${de(Math.abs(e))} → **${kind}e Nachfrage**`] };
    const opts = demand ? ['preisunelastische Nachfrage', 'preiseinheitselastische Nachfrage', 'preiselastische Nachfrage'] : ['unelastisches Angebot', 'einheitselastisches Angebot', 'elastisches Angebot'];
    const right = demand ? `${kind}e Nachfrage` : `${kind}es Angebot`;
    return { kicker: demand ? 'Preiselastizität der Nachfrage' : 'Preiselastizität des Angebots', lead, ask: `Die Elastizität beträgt ${de(e)}. Wie nennt man das?`, answer: mc(r, right, opts.filter(x => x !== right)), solution: [`Betrag ${de(Math.abs(e))} ${Math.abs(e) < 1 ? '< 1' : Math.abs(e) === 1 ? '= 1' : '> 1'} → **${right}**`, demand ? (Math.abs(e) < 1 ? 'Eine zehnprozentige Preisänderung führt zu einer weniger als zehnprozentigen Mengenänderung.' : Math.abs(e) === 1 ? 'Eine zehnprozentige Preisänderung führt genau zu einer zehnprozentigen Mengenänderung.' : 'Eine zehnprozentige Preisänderung führt zu einer mehr als zehnprozentigen Mengenänderung.') : 'Die Preiselastizität des Angebots ist **positiv**, da Menge und Preis in die gleiche Richtung gehen.'] };
  });
  const CROSS = [['Butter und Margarine', 'Substitutionsgüter'], ['Skier und Skibindungen', 'Komplementärgüter'], ['Smartphone und Apps', 'Komplementärgüter'], ['Markenjeans und No-Name-Jeans', 'Substitutionsgüter'], ['Snowboards und Boots', 'Komplementärgüter'], ['Schokolade und Kekse', 'Substitutionsgüter'], ['Laptop und USB-Sticks', 'Komplementärgüter'], ['iPhone und AirPods', 'Komplementärgüter'], ['Fahrrad und Fahrradhelm', 'Komplementärgüter']];
  gen('r-cross', 'price', 'Substitutions- und Komplementärgüter', 1, 3, 4, (r, st) => {
    if (st === 1) return { kicker: 'Kreuzpreiselastizität', ask: 'Ergänze den Text aus dem Buch.', answer: cloze(r, '**Substitutionsgüter** = Güter, die einander [ersetzen können|miteinander gebraucht werden]. Ein Preisanstieg des anderen Gutes führt zu einer [Steigerung|Senkung] der Nachfrage. **Komplementärgüter** = Güter, die [miteinander gebraucht werden|einander ersetzen können]. Steigt der Preis für Skier, sinkt die Nachfrage nach Skiern und nach [Skibindungen|Margarine].'), solution: ['Substitutionsgüter: einander ersetzen; Preis des anderen steigt → Nachfrage steigt.', 'Komplementärgüter: miteinander gebraucht; Preis des einen steigt → Nachfrage nach beiden sinkt.'], takeaway: 'Substitutionsgüter haben **positive**, Komplementärgüter **negative** Kreuzpreiselastizitäten.' };
    const list = r.sample(CROSS, st === 2 ? 3 : 5);
    return { kicker: 'Substitution oder Komplement', ask: 'Komplementär- oder Substitutionsgüter?', answer: assign(list, ['Komplementärgüter', 'Substitutionsgüter']), solution: list.map(([t, k]) => `${t} → **${k}**`) };
  });
  saGen('price', 'SA-Fragen 18, 20–22');

  // ================= 7) Wirtschaftskreislauf und BIP =================
  const ACTORS = [
    ['Unternehmen (Betriebe)', 'produzieren Sachgüter bzw. stellen Dienstleistungen bereit, um die Bedürfnisse ihrer Kunden befriedigen zu können'],
    ['Private Haushalte', 'verdienen durch ihre Arbeit Geld und verwenden es, um Sachgüter und Dienstleistungen zu erwerben oder um es zu sparen'],
    ['Staat', 'greift mit Gesetzen regelnd ein, erhält Abgaben und kann Transferleistungen oder Subventionen vergeben'],
    ['Banken (Kreditinstitute)', 'nehmen Geld von Haushalten und Unternehmen als Geldanlage entgegen und stellen Kredite zur Verfügung'],
    ['Ausland', 'Unternehmen erwerben dort Rohstoffe oder verkaufen Güter an ausländische Abnehmer'],
  ];
  const FLOWS = [['Haushalte → Unternehmen', 'Arbeitskraft'], ['Unternehmen → Haushalte', 'Einkommen'], ['Staat → Haushalte', 'Transferzahlungen'], ['Staat → Unternehmen', 'Staatliche Aufträge, Subventionen'], ['Haushalte → Bank', 'Einlagen'], ['Bank → Haushalte', 'Zinsen'], ['Haushalte und Unternehmen → Staat', 'Abgaben (Steuern)'], ['Haushalte → Unternehmen (für Güter)', 'Konsumausgaben']];
  gen('g-circle', 'gdp', 'Wirtschaftskreislauf', 1, 3, 1, (r, st) => {
    if (st === 1) { const [n, d] = r.pick(ACTORS); return { kicker: 'Wirtschaftskreislauf (S. 46)', lead: `Dieser Teilnehmer: ${d}.`, ask: 'Welcher Teilnehmer ist beschrieben?', answer: mc(r, n, r.sample(ACTORS.map(a => a[0]).filter(x => x !== n), 3)), solution: [`**${n}**`], takeaway: 'Es gibt zwei gegenläufige Ströme: den **realen** Strom (Güter) und den **monetären** Strom (Geld).' }; }
    if (st === 2) { const list = r.sample(FLOWS, 4), opts = r.shuffle(list.map(f => f[1])); return { kicker: 'Ströme im Kreislauf', ask: 'Was fließt hier?', answer: fieldsOf(list.map(([dir, what], i) => selSame(`f${i}`, dir, opts, what))), solution: list.map(([d, w]) => `${d}: **${w}**`) }; }
    return { kicker: 'Wirtschaftskreislauf', ask: 'Nenne die 5 Teilnehmer des Wirtschaftskreislaufes.', answer: listAny(CIRCLE_ITEMS, 5), solution: CIRCLE_ITEMS.map(x => `**${x.name}**`) };
  });
  // Wertschöpfung: drei Produktionsstufen (Rechenschema vom Lernzettel).
  const CHAINS = [['Bauer (Weizen)', 'Mühle (Mehl)', 'Bäckerei (Brot)'], ['Forstbetrieb (Holz)', 'Sägewerk (Bretter)', 'Tischlerei (Schrank)'], ['Schafzucht (Wolle)', 'Spinnerei (Garn)', 'Strickerei (Pullover)'], ['Baumwollfarm (Baumwolle)', 'Weberei (Stoff)', 'Jeansfabrik (Jeans)']];
  gen('g-bip', 'gdp', 'BIP, Wertschöpfung, pro Kopf', 1, 3, 2, (r, st) => {
    if (st === 1) {
      const c = '**BIP** = Gesamtwert aller Sachgüter und Dienstleistungen für den [Endverbrauch|Export], die [innerhalb einer Volkswirtschaft|von Inländern weltweit] in einem bestimmten Zeitabschnitt hergestellt werden. Das **nominelle** BIP wird mit Preisen [des laufenden Jahres|eines Basisjahres] bewertet, das **reale** BIP mit Preisen [eines bestimmten Basisjahres|des laufenden Jahres].';
      return { kicker: 'BIP', ask: 'Ergänze die Definitionen.', answer: cloze(r, c), solution: [fill(c), 'Buch S. 15 und S. 52.'] };
    }
    if (st === 2) {
      const pop = r.pick([8.9, 9.0, 9.1, 9.2]), bip = r.pick([450, 470, 480, 500, 520]), perHead = bip * 1000 / pop;
      return { kicker: 'BIP pro Kopf', lead: `Ein Land hat ein BIP von ${bip} Mrd. EUR und ${de(pop, 1)} Mio. Einwohner/innen.`, ask: 'Wie hoch ist das BIP pro Kopf in EUR (auf ganze Euro gerundet)?', answer: numField('k', 'BIP pro Kopf in EUR', Math.round(perHead), { tol: 1.01 }), hints: ['BIP der Volkswirtschaft ÷ Bevölkerungsanzahl. Mrd. ÷ Mio. = Tausend.'], solution: [`${bip} Mrd. ÷ ${de(pop, 1)} Mio. = **${Math.round(perHead).toLocaleString('de-DE')} EUR** pro Kopf`] };
    }
    const ch = r.pick(CHAINS), v1 = r.pick([200, 300, 400, 500]), v2 = v1 + r.pick([200, 300, 400]), v3 = v2 + r.pick([300, 500, 700]), k = r.int(1, 2);
    const vor = k === 1 ? v1 : v2, sell = k === 1 ? v2 : v3;
    return { kicker: 'Wertschöpfung', lead: `${ch[0]} verkauft um ${v1} EUR an ${ch[1].split(' ')[0]}. ${ch[1]} verkauft um ${v2} EUR an ${ch[2].split(' ')[0]}. ${ch[2]} verkauft um ${v3} EUR an die Kund/innen.`, ask: `Wie hoch ist die Wertschöpfung der Stufe **${ch[k].split(' ')[0]}**?`, answer: numField('w', 'Wertschöpfung in EUR', sell - vor), hints: ['Verkaufserlös je Produktionsstufe − Summe der Vorleistungen.'], solution: [`${sell} − ${vor} = **${sell - vor} EUR**`, `Alle Stufen zusammen: ${v1} + ${v2 - v1} + ${v3 - v2} = ${v3} EUR = Wert des Endprodukts.`] };
  });
  // BIP oder BNE: Inlandsprinzip / Inländerprinzip (S. 47) und Fälle nach Arbeitsaufgabe 6 (S. 59).
  const BIP_CASES = [
    ['Eine Familie aus Deutschland verbringt ihren Sommerurlaub in Österreich.', true, 'Die Leistung (Hotel, Gastronomie) wird **in Österreich** erbracht.'],
    ['Julias Mutter lässt sich die Haare von einer Friseurin schneiden.', true, 'Bezahlte Dienstleistung im Inland.'],
    ['Sie bezahlen bei Ihrem Zahnarzt 600,00 Euro für eine neue Krone.', true, 'Bezahlte Dienstleistung im Inland.'],
    ['Ein Freund arbeitet ehrenamtlich bei der Rettung.', false, '**Unentgeltliche** Leistungen werden nicht erfasst (S. 56).'],
    ['Ein österreichischer Bäcker hat eine Filiale in Deutschland.', false, 'Hergestellt wird **in Deutschland** → deutsches BIP. Das Einkommen zählt aber zum österreichischen **BNE**.'],
    ['Sie fahren mit dem Zug von Bregenz nach Innsbruck.', true, 'Bezahlte Dienstleistung im Inland.'],
    ['Turhan pflegt seine Eltern bei sich zu Hause.', false, '**Unentgeltliche** Pflege von Angehörigen wird nicht erfasst (S. 56).'],
    ['Jemand renoviert sein Bad selbst und kauft dafür Fliesen im Baumarkt.', false, 'Heimwerkerarbeit wird nicht erfasst, **nur das gekaufte Material** (S. 56).'],
    ['Ein Maler streicht „ohne Rechnung“ eine Wohnung (Pfusch).', false, '**Schwarzarbeit** gehört zur Schattenwirtschaft und wird nicht erfasst (S. 56).'],
  ];
  gen('g-bne', 'gdp', 'BIP oder BNE', 1, 2, 2, (r, st) => {
    if (st === 1) {
      const c = 'Das **BIP** erfasst den Gesamtwert aller Sachgüter und Dienstleistungen, die [innerhalb einer Volkswirtschaft|von Inländern] von In- und Ausländern hergestellt wurden: [Inlandsprinzip|Inländerprinzip]. Das **BNE** erfasst den Gesamtwert, der [von Inländern|innerhalb einer Volkswirtschaft] (= Personen mit Hauptwohnsitz im Inland) hergestellt wurde: [Inländerprinzip|Inlandsprinzip].';
      return { kicker: 'BIP und BNE (S. 47)', ask: 'Ergänze.', answer: cloze(r, c), solution: [fill(c)], takeaway: 'BNE = BIP − Einkommen der Ausländer im Inland + Einkommen der Inländer aus dem Ausland.' };
    }
    const list = r.sample(BIP_CASES, 4);
    return { kicker: 'Österreichisches BIP (S. 59)', ask: 'Wirkt sich das auf das österreichische BIP aus? Richtig = ja.', answer: tf(list), solution: list.map(([t, y, w]) => (y ? '**Ja:** ' : '**Nein:** ') + t + ' ' + w) };
  });
  saGen('gdp', 'SA-Fragen 23–28');

  // ================= Engine and test simulation =================
  const TOPIC_IDS = ['basics', 'vwl', 'factors', 'capital', 'market', 'price', 'gdp'];
  const E_ = M.engine(GENS, TOPIC_IDS);
  // One exam task per test question; question 7 has two parts (3 + 2 points) like on the sheet.
  function questionTask(q) {
    const makePart = (index, points, ask) => {
      const answer = saAnswer(q, index);
      return { points, ask, answer, solution: saSolution(q, index, answer) };
    };
    const parts = q.kind === 'goal'
      ? [makePart(0, 3, 'Nenne 3 Ziele des magischen Vielecks.'), makePart(1, 2, 'Beschreibe eines davon genauer.')]
      : [makePart(0, q.p, q.q)];
    return { title: `Frage ${q.n}`, lead: '', plots: [], parts };
  }
  // "Fragen abfragen": the test questions one after another as practice tasks (question 7 as its parts a and b).
  // o.only = question numbers to repeat (the missed ones), o.shuffle = random order instead of 1–28.
  function sequence(o = {}, random = Math.random) {
    let list = Q.filter(q => !o.only?.length || o.only.includes(q.n));
    if (o.shuffle) list = makeRng(Math.floor(random() * 2 ** 31)).shuffle(list);
    // Number the packs before expanding question 7 so both parts stay together.
    const packCount = Math.max(1, Math.round(list.length / 4));
    return list.flatMap((q, index) => (q.kind === 'goal' ? [0, 1] : [0]).map(part => {
      const t = saTask(q, part);
      if (t.answer.type === 'selfcheck') {
        t.solution.unshift(t.answer.model);
        t.answer = { type: 'geoText', matches: sequenceChecks[q.n] };
      }
      return { lead: '', hints: [], solution: [], plots: [], ...t, kicker: q.kind === 'goal' ? `Frage ${q.n}${part ? 'b' : 'a'} · ${ptsText(part ? 2 : 3)}` : `Frage ${q.n} · ${ptsText(q.p)}`, gen: `${q.topic}-sa`, topic: q.topic, label: `Frage ${q.n}`, stage: 3, seed: 0, qn: q.n, pack: Math.floor(index * packCount / list.length) };
    }));
  }
  function buildTest(seed, size = 'full') {
    const r = makeRng(seed);
    const pick = size === 'short' ? r.sample(Q, 7) : size === 'half' ? r.sample(Q, 14) : Q;
    const list = [...pick].sort((a, b) => a.n - b.n);
    const tasks = list.map((q, n) => { const t = questionTask(q); return { ...t, parts: t.parts.map((p, i) => ({ ...p, id: `${n}-${i}`, label: String.fromCharCode(97 + i) })) }; });
    return { seed, size, tasks, points: tasks.flatMap(t => t.parts).reduce((s, p) => s + p.points, 0) };
  }
  return { ...E_, buildTest, sequence, testAnswer, bookAnswer, checkList, fold, Q, QBY, GOALS, PYR, BOOK_MISSING, TOPICS_OF: Object.fromEntries(TOPIC_IDS.map(t => [t, Q.filter(q => q.topic === t).map(q => q.n)])) };
});
