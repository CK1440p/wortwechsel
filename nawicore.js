// NAWI (4KDA, Biologie): Lebewesen, die Zelle und biologische Moleküle. Generators only, no DOM.
// Sources: Adam's class notes in iCloud "Schule/NAWI/4KDA" (Zoologie, Pilze, Zellen, Zelle der Eukaryoten, Schematischer Aufbau der Zelle,
// Mitochondrien, Der ER, Wiederholung 16.12.) and the handwritten page "Aufbau & Eigenschaften der biologischen Moleküle".
// Where the notes stop (5th kingdom, gleichwarm, isomerism: the note "Die Isomerie" only holds a copy of the Zoologie text) the content is
// standard school knowledge and says so in its source. The notes swap the two mitochondrial membranes: here the outer one is smooth.
// Reuses the answer type "list" of geocore.js and adds "nawiText" (typed sentence, graded by key ideas, like komdText).
(function (root, factory) {
  const node = typeof require === 'function';
  const M = root.WWMath || (node ? require('./mathcore.js') : null);
  if (!M.types.list && node) require('./geocore.js');
  const api = factory(M);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WWNawi = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const { mc, makeRng } = M.kit;
  const GENS = [];
  const gen = (id, topic, label, min, max, rank, make) => GENS.push({ id, topic, label, min, max, rank, make });
  // "Moleküle" is the page "Aufbau & Eigenschaften der biologischen Moleküle" (Wiederholung 16.12.). It comes first and is the default part.
  const PARTS = [
    { id: 'mol', label: 'Moleküle', topics: ['mol', 'carbon'] },
    { id: 'leben', label: 'Lebewesen', topics: ['bio', 'life', 'reiche', 'tiere'] },
    { id: 'zelle', label: 'Zelle', topics: ['ebenen', 'euk', 'zelle', 'mito', 'er'] },
  ];
  const TOPIC_IDS = PARTS.flatMap(p => p.topics);
  const partOf = topic => PARTS.find(p => p.topics.includes(topic));

  // ================= Answer helpers =================
  const selSame = (key, label, options, right) => ({ type: 'sel', key, label, options, correct: options.indexOf(right) });
  const fieldsOf = list => ({ type: 'fields', fields: list });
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
  function order(r, steps) {
    const nums = steps.map((_, i) => String(i + 1)), idx = r.shuffle(steps.map((_, i) => i));
    return fieldsOf(idx.map(i => selSame(`s${i}`, steps[i], nums, nums[i])));
  }
  const it = (name, ...keys) => ({ name, keys });
  const listAny = (items, n, traps = []) => ({ type: 'list', items, fields: Array.from({ length: n }, (_, i) => ({ key: `l${i}`, label: `${i + 1}.` })), traps });
  const listOrdered = (items, labels) => ({ type: 'list', items, fields: items.map((_, i) => ({ key: `l${i}`, label: labels[i], from: [i] })), traps: [] });
  const numbers = list => ({ type: 'list', items: [], fields: list.map(([label, value, tol], i) => ({ key: `n${i}`, label, num: { value, tol: tol ?? 0.005, unit: '', sign: '' } })), traps: [] });

  // ================= "nawiText": a typed sentence, graded by its key ideas =================
  // need: [[regex, 'idea'], …]. sides: [[regex of the term, 'term', [[regex, 'idea'], …]], …]: an idea only counts after its own term.
  const norm = text => String(text ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[–—−]/g, '-').replace(/\s+/g, ' ').trim();
  function missingIdeas(a, raw) {
    const text = norm(raw), out = [];
    for (const [re, name] of a.need || []) if (!re.test(text)) out.push(name);
    if (a.sides) {
      const label = new RegExp(`(${a.sides.map(([re]) => re.source).join('|')})`), sections = text.split(label);
      for (const [re, name, ideas] of a.sides) {
        const own = sections.filter((_, i) => i % 2 === 0 && i > 0 && re.test(sections[i - 1])).join(' ');
        for (const [idea, what] of ideas) if (!idea.test(own)) out.push(`${name}: ${what}`);
      }
    }
    return out;
  }
  M.types.nawiText = { check(a, response) {
    const empty = !norm(response), missing = empty ? [] : missingIdeas(a, response);
    const total = (a.need || []).length + (a.sides || []).reduce((s, x) => s + x[2].length, 0);
    return { empty, ok: !empty && !missing.length, score: empty ? 0 : (total - missing.length) / total, msgs: missing.length ? [`Das fehlt noch: ${missing.join(' · ')}.`] : [] };
  } };

  // ================= Questions =================
  const Q = [];
  const add = q => { const part = partOf(q.topic), no = Q.filter(x => x.part === part.id).length + 1; Q.push({ ...q, n: Q.length + 1, no, part: part.id, label: `${part.label} ${no}` }); };
  const T = (topic, p, q, a, rule, why, src, check) => add({ kind: 'text', topic, p, q, a, rule: Array.isArray(rule) ? { need: rule } : rule, why, src, check: check || a });
  const L = (topic, p, q, items, n, why, src, traps) => add({ kind: 'list', topic, p, q, a: items.slice(0, n).map(i => i.name), more: items.slice(n).map(i => i.name), answer: () => listAny(items, n, traps), why, src });
  const LO = (topic, p, q, items, labels, why, src) => add({ kind: 'list', topic, p, q, a: items.map((x, i) => `${labels[i]}: ${x.name}`), answer: () => listOrdered(items, labels), why, src });
  const NUM = (topic, p, q, list, why, src) => add({ kind: 'num', topic, p, q, a: list.map(([l, v]) => `${l}: ${String(v).replace('.', ',')}`), answer: () => numbers(list), why, src });
  const ORD = (topic, p, q, steps, why, src) => add({ kind: 'order', topic, p, q, a: steps, steps, answer: () => order(makeRng(steps.join('').length), steps), why, src });
  const ZOO = 'Mitschrift „Zoologie“', PILZ = 'Mitschrift „Pilze“', ZEL = 'Mitschrift „Zellen“', EUK = 'Mitschrift „Zelle der Eukaryoten“', AUF = 'Mitschrift „Schematischer Aufbau der Zelle“', MIT = 'Mitschrift „Mitochondrien“', ER = 'Mitschrift „Der ER“', WH = 'Wiederholung (16.12.) und Notiz „Biologische Moleküle“', STD = 'Grundwissen (steht nicht in deinen Notizen)';

  // ---- Lebewesen 1: Teilgebiete der Biologie ----
  const FIELDS = [it('Zoologie', 'zoolog'), it('Botanik', 'botanik'), it('Genetik', 'genetik'), it('Ökologie', 'oekolog', 'okolog'), it('Humanbiologie', 'humanbio'), it('Evolutionsforschung', 'evolution'), it('Mikrobiologie', 'mikrobio', 'microbio'), it('Anatomie', 'anatomie'), it('Physiologie', 'physiolog')];
  L('bio', 4, 'Nenne 4 Teilgebiete der Biologie.', FIELDS, 4, 'Die Biologie ist die Lehre vom Leben. Jedes Teilgebiet schaut auf einen anderen Ausschnitt.', ZOO);
  T('bio', 1, 'Womit beschäftigt sich die Zoologie?', ['Mit der Tierwelt.'], [[/tier/, 'Tiere']], 'Zoon heißt auf Griechisch „Lebewesen, Tier“.', ZOO);
  T('bio', 1, 'Womit beschäftigt sich die Botanik?', ['Mit der Pflanzenwelt.'], [[/pflanz/, 'Pflanzen']], 'Ein botanischer Garten zeigt Pflanzen aus aller Welt.', ZOO);
  T('bio', 1, 'Womit beschäftigt sich die Genetik?', ['Mit der Vererbung.'], [[/vererb|gene\b|dns|dna|erbgut|erbinfo/, 'Vererbung']], 'Sie erklärt, wie Merkmale von Eltern an Nachkommen weitergegeben werden.', ZOO);
  T('bio', 2, 'Was untersucht die Ökologie?', ['Die Wechselwirkungen der Lebewesen', 'mit ihrer Umwelt.'], [[/wechselwirk|beziehung|zusammenspiel|einfluss|zusammenhang|wirken/, 'Wechselwirkung'], [/umwelt|umgebung|lebensraum|natur/, 'Umwelt']], 'Zum Beispiel: Wie verändert ein Rudel Wölfe den Wald?', ZOO);

  // ---- Lebewesen 2: Merkmale des Lebens, Artbegriff ----
  const SIGNS = [
    it('Aus denselben Stoffen aufgebaut (C, O, H, N, S, P, Ca …)', 'stoffe', 'elemente', 'chemisch', 'gleichenstoffe'),
    it('Brauchen Licht, Sauerstoff, Wärme und Wasser', 'licht', 'sauerstoff', 'waerme', 'wasser'),
    it('Nehmen Reize wahr und reagieren darauf', 'reiz', 'reagier', 'reaktion', 'wahrnehm'),
    it('Haben einen Stoffwechsel', 'stoffwechsel', 'energie', 'ernaehr', 'nahrung'),
    it('Wachsen und passen sich an', 'wachs', 'wachstum', 'anpass'),
    it('Pflanzen sich fort und vererben Merkmale', 'fortpflanz', 'vermehr', 'vererb', 'nachkommen'),
    it('Sind aus Zellen aufgebaut', 'zelle', 'zellen'),
  ];
  L('life', 5, 'Nenne 5 Merkmale des Lebens.', SIGNS, 5, 'Damit etwas als Lebewesen zählt, müssen **alle** Merkmale zutreffen.', ZOO);
  T('life', 2, 'Warum ist eine Kerzenflamme kein Lebewesen?', ['Sie erfüllt fast alle Merkmale,', 'ist aber nicht aus Zellen aufgebaut.'], [[/zell/, 'nicht aus Zellen']], 'Sie „wächst“, „atmet“ Sauerstoff und gibt Stoffe ab. Nur das letzte Merkmal fehlt, und das reicht.', ZOO);
  T('life', 3, 'Was bedeutet Stoffwechsel?', ['Ein Lebewesen nimmt Stoffe auf,', 'gewinnt daraus Energie', 'und gibt andere Stoffe ab.'],
    [[/aufn|nimmt|aufgenommen|zufuhr|isst|frisst|nahrung|stoff a/, 'Stoffe aufnehmen'], [/energie/, 'Energie gewinnen'], [/ab ?(geb|gib|gab)|gibt[^.]*\bab\b|scheid|ausgeschied|abfall|stoff b/, 'Stoffe abgeben']], 'In der Mitschrift: Stoff A aufnehmen, Energie entziehen, Stoff B abgeben.', ZOO);
  T('life', 2, 'Wann gehören zwei Individuen zur selben Art?', ['Wenn sie sich miteinander fortpflanzen können', 'und ihre Nachkommen wieder fortpflanzungsfähig sind.'],
    [[/fortpflanz|vermehr|paaren|nachwuchs|kinder|nachkommen|junge/, 'miteinander fortpflanzen'], [/fortpflanzungsfaehig|fruchtbar|(nachkommen|kinder|junge|nachwuchs)[^.]*(fortpflanz|vermehr|zeugungsf)/, 'Nachkommen wieder fortpflanzungsfähig']],
    'Beide Teile sind nötig: Pferd und Esel bekommen zwar ein Maultier, das ist aber unfruchtbar.', ZOO);
  T('life', 2, 'Pferd und Esel bekommen ein Maultier. Gehören sie zur selben Art? Begründe.', ['Nein:', 'Das Maultier ist nicht fortpflanzungsfähig.'],
    [[/nein|nicht (die )?(selbe|gleiche)|verschiedene|unterschiedliche|keine (gleiche|selbe)|andere art/, 'nein'], [/unfruchtbar|nicht (fortpflanz|fruchtbar|vermehr|zeugungs)|kann sich nicht|keine (nachkommen|kinder|jungen)|steril/, 'Maultier ist unfruchtbar']],
    'Genauso Blaumeise und Kohlmeise: Auch sie haben keine fortpflanzungsfähigen Nachkommen.', ZOO);

  // ---- Lebewesen 3: Die 5 Reiche ----
  const KINGDOMS = [it('Prokaryoten (Bakterien)', 'prokaryot', 'bakterie', 'monera', 'prokaryotischemikroorganismen'), it('Eukaryotische Einzeller (Protisten)', 'protist', 'eukaryotischeeinzeller', 'protozo', 'protoctist'), it('Pilze', 'pilz'), it('Pflanzen', 'pflanze'), it('Tiere', 'tier')];
  L('reiche', 5, 'Die rund 2 Mio. bekannten Arten werden in 5 Reiche eingeteilt. Nenne sie.', KINGDOMS, 5, 'Die eukaryotischen Einzeller (z. B. Amöben, Pantoffeltierchen) fehlen in deiner Mitschrift. Sie sind das übliche fünfte Reich.', `${ZOO}, ${PILZ} und ${STD}`,
    [{ keys: ['einzeller'], msg: 'Welche Einzeller? **Prokaryoten** (ohne Kern) und **eukaryotische Einzeller** sind zwei verschiedene Reiche.' }]);
  T('reiche', 2, 'Was bedeutet „prokaryotisch“?', ['pro = vor, karyon = Kern:', 'Zellen ohne echten Zellkern (ohne Kernmembran).'], [[/ohne|kein|nicht|fehlt/, 'ohne'], [/kern/, 'Zellkern']], 'Prokaryoten sind ausschließlich Einzeller, vor allem Bakterien (ca. 10.000 bekannte Arten).', ZOO);
  T('reiche', 2, 'Woraus bestehen die Zellwände von Pilzen und von Pflanzen?', ['Pilze: Chitin (ein Polysaccharid)', 'Pflanzen: Cellulose'],
    { sides: [[/pilz/, 'Pilze', [[/chitin/, 'Chitin']]], [/pflanz/, 'Pflanzen', [[/[cz]ellulose/, 'Cellulose']]]] }, 'Chitin ist für uns unverdaulich, „füttert“ aber das Mikrobiom im Darm.', PILZ);
  T('reiche', 1, 'Wie vermehren sich Pilze?', ['Über Sporen.'], [[/spore/, 'Sporen']], 'Pflanzen (Samenpflanzen) vermehren sich dagegen über Samen.', PILZ);
  T('reiche', 2, 'Welche Rolle haben Pilze im Ökosystem?', ['Sie sind Zersetzer:', 'Sie leben von organischen Abfällen (Holz, Blätter, Kot, Knochen).'],
    [[/zersetz|abbau|baut|recyc|zerleg|verwert/, 'Zersetzer'], [/abfall|abfaelle|tot|holz|blaett|laub|kot|knochen|reste|organisch/, 'organische Abfälle']], 'Ohne Zersetzer würde sich totes Material im Wald immer weiter anhäufen.', PILZ);
  T('reiche', 2, 'Wie lautet die Wortgleichung der Fotosynthese?', ['Kohlendioxid + Wasser → Zucker + Sauerstoff'],
    [[/kohlen(stoff)?dioxid|co2/, 'Kohlendioxid'], [/wasser|h2o/, 'Wasser'], [/zucker|glu[ck]ose|traubenzucker/, 'Zucker'], [/sauerstoff|o2/, 'Sauerstoff'], [/(kohlen(stoff)?dioxid|co2|wasser|h2o)[^]*(zucker|glu[ck]ose)/, 'richtige Richtung (links Kohlendioxid und Wasser)']],
    'Dafür brauchen Pflanzen Licht. Pilze und Tiere können keine Fotosynthese.', PILZ);
  T('reiche', 2, 'Warum sind Pilze keine Pflanzen?', ['Sie betreiben keine Fotosynthese', 'und ihre Zellwände sind aus Chitin statt Cellulose.'],
    [[/foto|photo|chlorophyll|licht/, 'keine Fotosynthese'], [/chitin|zellwand|[cz]ellulose/, 'Zellwand aus Chitin']], 'Pilze ernähren sich wie Tiere von anderen Lebewesen bzw. deren Resten.', PILZ);

  // ---- Lebewesen 4: Reich der Tiere ----
  L('tiere', 5, 'Nenne die 5 Klassen der Wirbeltiere.', [it('Fische', 'fisch'), it('Amphibien (Lurche)', 'amphib', 'lurch'), it('Reptilien (Kriechtiere)', 'reptil', 'kriechtier'), it('Vögel', 'vogel', 'voegel'), it('Säugetiere', 'saeuge', 'saeuger')], 5, 'Merkhilfe: **F**ische, **A**mphibien, **R**eptilien, **V**ögel, **S**äuger, vom Wasser an Land.', ZOO);
  L('tiere', 4, 'Nenne 4 Gruppen im Reich der Tiere.', [it('Hohltiere (Quallen, Nesseltiere)', 'hohltier', 'nesseltier', 'qualle'), it('Würmer', 'wurm', 'wuermer'), it('Weichtiere (Schnecken, Muscheln, Kopffüßer)', 'weichtier', 'schnecke', 'muschel', 'kopffuess'), it('Gliederfüßer (Spinnen, Insekten)', 'gliederfuess', 'spinne', 'insekt', 'arthropod'), it('Wirbeltiere', 'wirbeltier')], 4, 'Tiere sind **heterotroph**: Sie ernähren sich von anderen Lebewesen.', ZOO);
  T('tiere', 2, 'Was bedeutet heterotroph?', ['Sie ernähren sich von anderen Lebewesen', '(Pflanzen-, Fleisch- oder Aasfresser).'],
    [[/ernaehr|fress|essen|nahrung|leben von/, 'ernähren sich'], [/andere|lebewesen|organism|pflanzenfress|fleischfress|aas|fremd/, 'von anderen Lebewesen']], 'Das Gegenteil sind Pflanzen: Sie stellen ihre Nahrung mit Fotosynthese selbst her (autotroph).', ZOO);
  T('tiere', 2, 'Was bedeutet wechselwarm?', ['Die Körpertemperatur', 'hängt von der Umgebungstemperatur ab.'], [[/temperatur|warm|kalt|waerme/, 'Körpertemperatur'], [/umgebung|umwelt|aussen|draussen|wetter|sonne/, 'hängt von der Umgebung ab']], 'Eine Eidechse wärmt sich darum morgens in der Sonne auf.', ZOO);
  T('tiere', 3, 'Welche Wirbeltiere sind wechselwarm, welche gleichwarm?', ['Wechselwarm: Fische, Amphibien, Reptilien', 'Gleichwarm: Vögel, Säugetiere'],
    { sides: [[/wechselwarm/, 'Wechselwarm', [[/fisch/, 'Fische'], [/amphib|lurch/, 'Amphibien'], [/reptil|kriech/, 'Reptilien']]], [/gleichwarm/, 'Gleichwarm', [[/vogel|voegel/, 'Vögel'], [/saeug/, 'Säugetiere']]]] },
    'Gleichwarme Tiere halten ihre Körpertemperatur selbst konstant. Das Wort steht nicht in deiner Mitschrift, ist aber das Gegenstück.', `${ZOO} und ${STD}`);
  T('tiere', 2, 'Wie unterscheiden sich Amphibien und Reptilien an der Haut?', ['Amphibien: feuchte, kalte Haut', 'Reptilien: trockene Haut mit Schuppen oder Panzer'],
    { sides: [[/amphib|lurch/, 'Amphibien', [[/feucht|nass|schleim/, 'feucht']]], [/reptil|kriech/, 'Reptilien', [[/trocken|schupp|panzer|horn/, 'trocken, Schuppen']]]] }, 'Frösche, Kröten, Unken und Salamander sind Amphibien. Schlangen, Krokodile, Schildkröten und Echsen sind Reptilien.', ZOO);
  T('tiere', 1, 'Womit atmen Fische?', ['Mit Kiemen.'], [[/kieme/, 'Kiemen']], 'Es gibt Knorpelfische (Haie, Rochen) und Knochenfische.', ZOO);
  L('tiere', 3, 'Nenne 3 Merkmale der Vögel.', [it('Federn', 'feder'), it('Atmen mit Lungen', 'lunge'), it('Legen Eier', 'eier', 'ei legen', 'eierlegend'), it('Gleichwarm', 'gleichwarm'), it('Schnabel', 'schnabel')], 3, 'In der Mitschrift: Federn, Lungen, Eier legend.', ZOO);
  T('tiere', 1, 'Was haben alle Säugetiere gemeinsam?', ['Sie säugen ihre Jungen (mit Milch).'], [[/saeug|milch|stillen|gesaeugt/, 'säugen ihre Jungen']], 'Fast alle tragen Fell. Auch Wale, Delfine und Robben sind Säuger.', ZOO);

  // ---- Zelle 1: Zellen, Gewebe, Organe ----
  T('ebenen', 2, 'Was ist eine Zelle?', ['Die kleinste lebende Einheit', 'eines Organismus.'], [[/kleinst/, 'kleinste'], [/einheit|baustein|teil|bestandteil/, 'Einheit']], 'Unterschiedliche Zelltypen haben unterschiedliche Aufgaben, z. B. Muskel- oder Nervenzellen.', ZEL);
  T('ebenen', 2, 'Was ist ein Gewebe?', ['Zellen mit ähnlichem Aufbau', 'und ähnlicher Aufgabe zusammen.'], [[/zelle/, 'Zellen'], [/aehnlich|gleich|selb/, 'ähnlicher Aufbau und Aufgabe']], 'Beispiele: Bindegewebe, Muskelgewebe. Ein Gewebe erledigt übergeordnete Aufgaben.', ZEL);
  T('ebenen', 2, 'Was ist ein Organ?', ['Mehrere Gewebe zusammen,', 'die eine Aufgabe erfüllen (z. B. Herz, Lunge).'], [[/gewebe/, 'aus Geweben'], [/mehrere|verschiedene|viele|zusammen|gemeinsam|unterschiedlich/, 'mehrere']], 'Mehrere Organe bilden ein Organsystem, alle Organsysteme zusammen den Organismus.', ZEL);
  ORD('ebenen', 3, 'Ordne vom Kleinsten zum Größten: Zelle, Gewebe, Organ, Organsystem, Organismus.', ['Zelle', 'Gewebe', 'Organ', 'Organsystem', 'Organismus'], 'Jede Ebene kann Aufgaben erfüllen, die die Ebene darunter allein nicht schafft.', ZEL);
  ORD('ebenen', 3, 'Ordne vom Kleinsten zum Größten: Atom, Molekül, Makromolekül, Zellorganell, Zelle.', ['Atom', 'Molekül', 'Makromolekül', 'Zellorganell', 'Zelle'], 'Noch kleiner: Elektronen, Protonen, Neutronen (e⁻, p⁺, n).', ZEL);
  ORD('ebenen', 3, 'Ordne vom Kleinsten zum Größten: Organismus, Population, Ökosystem, Erde.', ['Organismus', 'Population', 'Ökosystem', 'Erde'], 'Danach geht es weiter: Planeten, Sonnensystem, Galaxie, Universum.', ZEL);
  NUM('ebenen', 2, 'Wie viele Zellen und wie viele Zelltypen hat der Mensch ungefähr?', [['Zellen in Billionen', 10, 0.5], ['Zelltypen', 220, 1]], 'So steht es in deiner Mitschrift. Neuere Schätzungen sprechen von etwa 30 Billionen Zellen, in der SA zählt aber die Zahl aus dem Unterricht.', ZEL);
  L('ebenen', 2, 'Nenne 2 Arten von Gewebe.', [it('Bindegewebe', 'binde'), it('Muskelgewebe', 'muskel'), it('Nervengewebe', 'nerv'), it('Deckgewebe (Epithel)', 'deckgewebe', 'epithel', 'haut')], 2, 'Binde- und Muskelgewebe stehen in deiner Mitschrift.', ZEL);

  // ---- Zelle 2: Zelle der Eukaryoten ----
  T('euk', 2, 'Wie groß sind Eukaryotenzellen im Vergleich zu Prokaryoten?', ['Etwa 100- bis 1000-mal größer.'], [[/100|1000|1\.000|hundert|tausend/, 'Faktor 100 bis 1000'], [/groess|gross/, 'größer']], 'Darum brauchen sie einen anderen Aufbau: Kompartimente und ein Transportsystem.', EUK);
  T('euk', 2, 'Warum klappt der Stoffaustausch bei kleinen Zellen besser?', ['Sie haben im Verhältnis zum Volumen eine große Oberfläche.', 'So geht der Austausch besser und schneller.'], [[/oberflaeche|flaeche/, 'Oberfläche'], [/volumen|verhaeltnis|im vergleich|relativ/, 'im Verhältnis zum Volumen']], 'Wird eine Zelle doppelt so lang, wächst die Oberfläche 4-mal, das Volumen aber 8-mal.', EUK);
  T('euk', 2, 'Wie vergrößern große Zellen ihre innere Oberfläche?', ['Durch Einstülpungen und Faltungen.', 'Dabei entstehen Kompartimente.'], [[/einstuelp|falt|kompartiment|hohlraeum|membran/, 'Einstülpungen, Faltungen']], 'Ein Beispiel ist die gefaltete innere Membran der Mitochondrien.', EUK);
  T('euk', 2, 'Was sind Kompartimente?', ['Abgetrennte Hohlräume in der Zelle,', 'in denen Stoffwechselreaktionen ablaufen.'],
    [[/raum|raeume|hohlr|abgetrennt|abgegrenzt|bereich|abteil|kammer/, 'abgetrennte Räume'], [/stoffwechsel|reaktion|ablauf|prozess|arbeit|aufgabe/, 'für Reaktionen']], 'So können in einer Zelle verschiedene Reaktionen gleichzeitig getrennt voneinander ablaufen.', EUK);
  T('euk', 3, 'Wovon hängt die Diffusion vor allem ab? Warum brauchen große Zellen ein Transportsystem?', ['Von der Entfernung: kurze Wege (µm) gehen in ca. 1/1000 s.', 'Lange Wege dauern ewig, darum braucht es Transport.'],
    [[/entfernung|weg|strecke|abstand|distanz|laenge/, 'Entfernung'], [/lang|ewig|dauert|zu langsam|weit|jahre/, 'lange Wege dauern zu lange']], 'In deiner Mitschrift: lange Diffusionswege dauern „ca. 200 Jahre“.', EUK);
  T('euk', 2, 'Was ist Diffusion?', ['Teilchen verteilen sich von selbst', 'von hoher zu niedriger Konzentration.'],
    [[/verteil|bewegen|wander|ausbreit|ausgleich|vermisch/, 'verteilen sich'], [/konzentration|viel[^.]*wenig|hoch[^.]*niedrig|dicht/, 'von hoch nach niedrig']], 'Ein Tropfen Tinte im Wasser verteilt sich so ganz ohne Umrühren.', STD);

  // ---- Zelle 3: Schematischer Aufbau der tierischen Zelle ----
  const PARTS_CELL = [it('Zellkern', 'kern', 'nucleus', 'nukleus'), it('Cytoplasma', 'cytoplasma', 'zytoplasma', 'plasma'), it('Zellmembran', 'membran'), it('Mitochondrium', 'mitochond'), it('Endoplasmatisches Retikulum (ER)', 'er', 'retikulum', 'endoplasma'), it('Golgi-Apparat', 'golgi'), it('Lysosomen', 'lysosom'), it('Ribosomen', 'ribosom'), it('Vesikel', 'vesikel', 'blaeschen')];
  L('zelle', 5, 'Nenne 5 Bestandteile einer tierischen Zelle.', PARTS_CELL, 5, 'Zellwand, Vakuole und Chloroplasten gehören zur Pflanzenzelle, nicht zur tierischen.', AUF,
    [{ keys: ['zellwand', 'chloroplast', 'vakuole'], msg: 'Das gibt es nur in der **Pflanzenzelle**.' }]);
  T('zelle', 2, 'Welche Aufgabe hat der Zellkern?', ['Er enthält die DNS (Erbinformation)', 'und steuert die Zelle.'], [[/dns|dna|erb|gene|chromosom/, 'DNS'], [/steuer|kontroll|zentrale|befehl|lenkt|regelt|leitet/, 'Steuerung']], 'Er ist die Steuerzentrale: Von hier kommen die Baupläne für die Proteine.', AUF);
  T('zelle', 1, 'Welche Aufgabe hat die Zellmembran?', ['Sie grenzt die Zelle nach außen ab.'], [[/abgrenz|grenzt|trennt|huelle|schutz|schuetzt|aussen|umgibt|umhuell/, 'Abgrenzung nach außen']], 'Sie regelt auch, was hinein- und hinausdarf.', AUF);
  T('zelle', 1, 'Welche Aufgabe haben Lysosomen?', ['Enzyme bauen dort Stoffe ab.'], [[/enzym|abbau|abgebaut|baut|verdau|zerleg|recyc/, 'Abbau durch Enzyme']], 'Auch alte Organellen werden so zerlegt und das Material recycelt.', AUF);
  T('zelle', 3, 'Wie ist die Zellmembran aufgebaut?', ['Doppelschicht aus Lipiden:', 'Köpfe hydrophil (polar) nach außen,', 'Schwänze hydrophob (unpolar) nach innen.'],
    [[/doppel|zwei ?schicht|2 ?schicht|zweilag|doppelt/, 'Doppelschicht'], [/hydrophil|wasserlieb|(^|[^n])polar/, 'hydrophiler Kopf'], [/hydrophob|wasserabweis|wassermeid|unpolar/, 'hydrophober Schwanz']], 'Wasser ist innen und außen, darum zeigen die wasserliebenden Köpfe dorthin. Die Schwänze verstecken sich in der Mitte.', `${AUF} (Zeichnung)`);
  T('zelle', 2, 'Was bedeuten hydrophil und hydrophob?', ['hydrophil: wasserliebend (polar)', 'hydrophob: wasserabweisend (unpolar)'],
    { sides: [[/hydrophil/, 'hydrophil', [[/wasserlieb|wasser ?freund|liebt wasser|mag wasser|loest sich|(^|[^n])polar|zieht wasser/, 'wasserliebend']]], [/hydrophob/, 'hydrophob', [[/abweis|meid|mag kein|hasst|stoesst|unpolar|fuerchtet|angst|nicht loes/, 'wasserabweisend']]]] }, 'hydro = Wasser, philos = Freund, phobos = Furcht.', AUF);
  L('zelle', 3, 'Nenne die 3 Arten von Membranproteinen.', [it('Periphere Membranproteine', 'peripher'), it('Integrale Membranproteine', 'integral'), it('Transmembrane Proteine', 'transmembran')], 3, 'Periphere liegen nur außen an, integrale stecken in der Membran, transmembrane gehen ganz hindurch.', AUF);
  ORD('zelle', 3, 'Wie reagiert eine Zelle auf einen Reiz? Bring in die Reihenfolge.', ['Reiz', 'Rezeptor', 'Auswirkung (Signal in der Zelle)', 'Effektor', 'Die Zelle reagiert'], 'Die Umwelt steuert die Zellfunktion: von außerhalb und innerhalb des Körpers, über Hormone und sogar über Gedanken.', AUF);

  // ---- Zelle 4: Mitochondrien ----
  T('mito', 2, 'Was ist die Aufgabe der Mitochondrien?', ['Energiegewinnung („Kraftwerk der Zelle“):', 'Durch Oxidation wird ATP aufgebaut.'], [[/energie|kraftwerk/, 'Energiegewinnung'], [/atp|adenosin/, 'ATP']], 'ATP ist der Energieträger, den die ganze Zelle verwendet.', MIT);
  T('mito', 1, 'Wofür steht ATP?', ['Adenosintriphosphat (Energieträger der Zelle).'], [[/adenos.{0,3}n ?-?tri ?-?phos?phat/, 'Adenosintriphosphat']], 'Tri = drei: drei Phosphatgruppen. Wird eine abgespalten, wird Energie frei.', MIT);
  T('mito', 2, 'Wie sind die zwei Membranen eines Mitochondriums gebaut?', ['Äußere Membran: glatt', 'Innere Membran: stark gefaltet → große Oberfläche'],
    { sides: [[/aeusser|aussen/, 'Äußere', [[/glatt|eben|ungefaltet/, 'glatt']]], [/inner|innen/, 'Innere', [[/falt|crist|einstuelp/, 'stark gefaltet']]]] },
    'Achtung: In deiner Mitschrift steht es **vertauscht**. Richtig ist: außen glatt, innen gefaltet (die Falten heißen Cristae).', `${MIT} (korrigiert)`);
  T('mito', 2, 'Warum ist die innere Membran stark gefaltet?', ['Für eine sehr große Oberfläche:', 'Dort wird ATP gebildet.'], [[/oberflaeche|flaeche|platz/, 'große Oberfläche'], [/atp|energie/, 'mehr ATP']], 'Mehr Fläche heißt mehr Platz für die Energiegewinnung.', MIT);
  T('mito', 2, 'Wie groß ist ein Mitochondrium und wie viele gibt es pro Zelle?', ['Ca. 1 µm Durchmesser,', 'zum Teil mehrere tausend pro Zelle.'], [[/\b1 ?(µm|um|mikro|mym|my)|ein mikro|ein µm/, '1 µm'], [/tausend|1000|1\.000/, 'bis mehrere tausend']], 'Zellen mit viel Energiebedarf (z. B. Muskelzellen) haben besonders viele.', MIT);
  T('mito', 1, 'Wie vermehren sich Mitochondrien?', ['Durch Zweiteilung.'], [[/teil/, 'Teilung']], 'Sie teilen sich selbst, ähnlich wie Bakterien.', MIT);
  T('mito', 2, 'Was passiert mit den H⁺-Ionen im Mitochondrium?', ['Sie werden zwischen den Membranen angesammelt.', 'Der elektrochemische Gradient treibt den ATP-Aufbau an.'],
    [[/samm|staut|gestaut|pump|konzentr|anreicher|angehaeuft|haeuf/, 'angesammelt'], [/gradient|gefaelle|atp/, 'Gradient → ATP']], 'Wie Wasser hinter einem Staudamm: Wenn die H⁺-Ionen zurückströmen, wird ATP gebaut.', MIT);

  // ---- Zelle 5: ER, Golgi, Abbau ----
  T('er', 2, 'Was ist der Unterschied zwischen rauem und glattem ER?', ['Raues ER: Proteinsynthese', 'Glattes ER: Lipidsynthese'],
    { sides: [[/rau/, 'Raues ER', [[/protein|eiweiss|ribosom/, 'Proteine']]], [/glatt/, 'Glattes ER', [[/lipid|fett/, 'Lipide']]]] }, 'ER = endoplasmatisches Retikulum. Beide arbeiten eng mit dem Zellkern zusammen.', ER);
  T('er', 1, 'Warum heißt das raue ER „rau“?', ['Auf ihm sitzen Ribosomen.'], [[/ribosom/, 'Ribosomen']], 'An den Ribosomen werden die Proteine gebaut.', AUF);
  T('er', 3, 'Welche Aufgabe hat der Golgi-Apparat?', ['Er nimmt Proteine und Lipide vom ER, passt sie an', 'und verpackt sie in Vesikel zum Transport.'],
    [[/protein|lipid|stoffe|eiweiss|fett/, 'Proteine und Lipide vom ER'], [/verpack|vesikel|blaeschen|paket/, 'verpackt in Vesikel'], [/transport|versend|verschick|weiter|ausschleus|bringt/, 'zum Transport']], 'Wie eine Post: annehmen, bearbeiten, verpacken, verschicken.', ER);
  T('er', 2, 'Was sind Vesikel?', ['Kleine Bläschen aus Membran,', 'in denen Stoffe transportiert werden.'], [[/blaeschen|blase|kugel|paeckchen|behaelter|kapsel/, 'Bläschen'], [/transport|bringen|befoerder/, 'für den Transport']], 'Sie schnüren sich vom Golgi-Apparat ab.', ER);
  T('er', 2, 'Was geschieht mit alten, funktionslosen Organellen?', ['Sie werden durch Enzyme abgebaut', 'und das Material wird recycelt.'],
    [[/enzym|abbau|abgebaut|zerleg|verdau|lysosom/, 'Abbau durch Enzyme'], [/recyc|wiederverwert|wieder ?verwend|neu (ver|ge)|wiederbenutz/, 'Recycling']], 'Das passiert in den Lysosomen.', ER);
  ORD('er', 3, 'Der Weg eines Proteins aus der Zelle: Bring in die Reihenfolge.', ['Zellkern (Bauplan in der DNS)', 'Ribosomen am rauen ER', 'Golgi-Apparat', 'Vesikel', 'Zellmembran'], 'Kern liefert den Plan, das raue ER baut, der Golgi verpackt, das Vesikel liefert.', `${ER} und ${AUF}`);

  // ---- Moleküle 1: Aufbau und Eigenschaften der biologischen Moleküle ----
  const MOLS = [it('Aminosäuren', 'aminos'), it('Saccharide (Zucker)', 'sacchar', 'zucker'), it('Lipide (Fette, Wachse)', 'lipid', 'fett', 'wachs'), it('Nukleotide', 'nukleotid', 'nucleotid')];
  L('mol', 4, 'Nenne die 4 Gruppen biologischer Moleküle aus der Wiederholung.', MOLS, 4, 'Aminosäuren bauen Proteine, Nukleotide bauen DNS und RNS.', WH,
    [{ keys: ['protein', 'eiweiss'], msg: 'Proteine sind die großen Moleküle. Ihre Bausteine heißen **Aminosäuren**.' }, { keys: ['dns', 'dna', 'rns', 'rna'], msg: 'Die Bausteine von DNS und RNS heißen **Nukleotide**.' }]);
  T('mol', 2, 'Zu welchem Gebiet gehören die Moleküle einer Zelle? Was sind sie chemisch?', ['Zur organischen Biologie (Chemie):', 'Kohlenwasserstoffe.'], [[/organisch/, 'organisch'], [/kohlen/, 'Kohlenwasserstoffe']], 'Organisch heißt: Das Gerüst besteht aus Kohlenstoff.', WH);
  T('mol', 1, 'Woraus sind Proteine aufgebaut?', ['Aus Aminosäuren.'], [[/aminos/, 'Aminosäuren']], 'Proteine heißen auch Eiweiße.', `${WH} und ${ER}`);
  T('mol', 1, 'Was sind die Bausteine von DNS und RNS?', ['Nukleotide.'], [[/nu[ck]leotid/, 'Nukleotide']], 'DNS = Desoxyribonukleinsäure, RNS = Ribonukleinsäure.', WH);
  T('mol', 2, 'Was sind Saccharide, was sind Lipide?', ['Saccharide: Zucker', 'Lipide: Fette und Wachse'],
    { sides: [[/sacchar/, 'Saccharide', [[/zucker|glu[ck]ose|staerke/, 'Zucker']]], [/lipid/, 'Lipide', [[/fett|wachs|oel/, 'Fette, Wachse']]]] }, 'Chitin (Pilze) und Cellulose (Pflanzen) sind Polysaccharide: lange Zuckerketten.', WH);
  T('mol', 2, 'Welche zwei Rollen haben diese Moleküle in der Zelle?', ['Zwischenprodukte im Stoffwechsel', 'und Bausteine von Makromolekülen.'],
    [[/stoffwechsel|zwischenprodukt/, 'Zwischenprodukte im Stoffwechsel'], [/baustein|makromolek|groesser|bauen|aufbau/, 'Bausteine von Makromolekülen']], 'Aus kleinen Bausteinen werden große Moleküle, z. B. aus Aminosäuren Proteine.', WH);
  T('mol', 2, 'Was sind Makromoleküle?', ['Sehr große Moleküle', 'aus vielen kleinen Bausteinen (z. B. Proteine, DNS).'], [[/gross|riesig/, 'sehr groß'], [/baustein|viele|kette|zusammen|kleine/, 'aus vielen Bausteinen']], 'Makros heißt groß. Ihre Masse geht bis in die Milliarden Dalton.', WH);
  T('mol', 2, 'In welcher Einheit misst man die Masse von Biomolekülen? Wie groß ist sie?', ['In Dalton (1 Da = 1 u),', 'von einigen tausend bis einigen Milliarden Da.'],
    [[/dalton|daulton|\bda\b|\bu\b|atomare masse/, 'Dalton'], [/tausend|milliard|1000/, 'tausend bis Milliarden']], 'Zum Vergleich: Ein Wasserstoffatom hat etwa 1 u.', WH);
  T('mol', 2, 'Wie ist 1 u (= 1 Dalton) festgelegt?', ['1/12 der Masse eines Kohlenstoffatoms (¹²C).'], [[/1 ?\/ ?12|zwoelftel|12 ?tel|1 ?zwoelf/, '1/12'], [/kohlenstoff|\bc\b|c ?-? ?12|12 ?c/, 'Kohlenstoffatom']], 'Ein C-Atom hat damit genau 12 u.', WH);

  // ---- Moleküle 2: Kohlenstoff und Isomerie ----
  NUM('carbon', 2, 'Wie viele Elektronen hat ein Kohlenstoffatom? Wie viele davon in der äußeren Schale?', [['Insgesamt', 6], ['Äußere Schale', 4]], 'Die 4 Außenelektronen sind an den Bindungen beteiligt.', WH);
  T('carbon', 2, 'Warum kann Kohlenstoff höchstens 4 Bindungen eingehen?', ['Er hat 4 Elektronen in der äußeren Schale.', 'Nur diese 4 sind an Bindungen beteiligt.'], [[/\b4\b|vier/, '4 Elektronen'], [/aeusser|aussen|valenz|schale/, 'äußere Schale']], 'Darum ist ein C-Atom immer an genau 4 Bindungsstriche gebunden.', WH);
  L('carbon', 3, 'Welche 3 Bindungsarten kann Kohlenstoff eingehen?', [it('Einfachbindung (C–C)', 'einfach', '1fach', 'cc', 'c-c'), it('Doppelbindung (C=C)', 'doppel', '2fach', 'c=c'), it('Dreifachbindung (C≡C)', 'dreifach', '3fach')], 3, 'Eine Doppelbindung zählt wie 2 Bindungen, eine Dreifachbindung wie 3.', WH);
  L('carbon', 3, 'Welche Formen bilden Kohlenstoffatome? Nenne 3.', [it('Ringe', 'ring'), it('Verzweigte Ketten', 'verzweigt'), it('Unverzweigte Ketten', 'unverzweigt', 'gerade', 'linear')], 3, 'Weil C vier Bindungen hat, kann eine Kette jederzeit abzweigen.', WH);
  L('carbon', 4, 'Zwischen welchen Atomen bildet Kohlenstoff stabile Bindungen? Nenne 4.', [it('C–C', 'cc', 'kohlenstoffkohlenstoff'), it('C–H', 'ch', 'wasserstoff'), it('C–N', 'cn', 'stickstoff'), it('C–O', 'co', 'sauerstoff')], 4, 'C = Kohlenstoff, H = Wasserstoff, N = Stickstoff, O = Sauerstoff.', WH);
  T('carbon', 2, 'Was sind Isomere?', ['Moleküle mit gleicher Summenformel,', 'aber unterschiedlicher Struktur.'],
    [[/gleich|selb/, 'gleiche Summenformel'], [/unterschiedl|ander|verschied/, 'andere Struktur']], 'Deine Notiz „Die Isomerie“ enthält nur den Zoologie-Text. Frag nach, ob das Thema zur SA gehört.', STD);
  T('carbon', 1, 'Nenne ein Beispiel für Isomere.', ['Glucose und Fructose (beide C₆H₁₂O₆).'], [[/glu[ck]ose|fru[ck]tose|galaktose|butan|methylpropan|ethanol|dimethylether/, 'Beispiel']], 'Auch Butan und Isobutan (beide C₄H₁₀): einmal gerade, einmal verzweigt.', STD);

  const QBY = Object.fromEntries(Q.map(q => [q.n, q]));
  const ptsText = p => `${p} ${p === 1 ? 'Punkt' : 'Punkte'}`;
  const shortAnswer = q => `**Testantwort:**\n${q.a.map((line, i) => `${q.kind === 'order' ? `${i + 1}.` : '–'} ${line}`).join('\n')}`;
  const solutionOf = (q, withShort = true) => [...(withShort ? [shortAnswer(q)] : []), ...(q.more?.length ? [`Auch richtig: ${q.more.join(', ')}.`] : []), q.why, `Quelle: ${q.src}.`];
  const gradedAnswer = q => q.kind === 'text' ? { type: 'nawiText', ...q.rule } : q.answer();
  const selfAnswer = q => q.kind === 'text' ? { type: 'selfcheck', model: shortAnswer(q), checklist: q.check } : q.answer();
  const questionTask = (q, answer) => ({ kicker: `${q.label} · ${ptsText(q.p)}`, ask: q.q, answer, solution: solutionOf(q, answer.type !== 'selfcheck') });

  // ================= Practice generators =================
  const clozeGen = (topic, label, texts) => gen(`${topic}-cloze`, topic, label, 1, 1, 1, r => { const [kicker, text] = r.pick(texts); return { kicker, ask: 'Ergänze die Lücken.', answer: cloze(r, text), solution: [fill(text)] }; });
  const tfGen = (topic, facts) => gen(`${topic}-tf`, topic, 'Richtig oder falsch', 1, 2, 2, r => {
    const yes = r.sample(facts.filter(f => f[1]), 2), no = r.sample(facts.filter(f => !f[1]), 2), list = r.shuffle([...yes, ...no]);
    return { kicker: 'Verständnis', ask: 'Richtig oder falsch?', answer: { type: 'tf', items: list.map(([text, truth, why]) => ({ text, truth, why })) }, solution: list.map(([t, y, w]) => `${y ? '**Richtig:**' : '**Falsch:**'} ${t} ${w}`) };
  });
  const sortGen = (topic, label, sets) => gen(`${topic}-sort`, topic, label, 2, 3, 3, r => {
    const { ask, cats, rows } = r.pick(sets), list = r.sample(rows, Math.min(5, rows.length));
    return { kicker: label, ask, answer: fieldsOf(list.map(([text, cat], i) => selSame(`a${i}`, text, cats, cat))), solution: list.map(([t, c, w]) => `${t}: **${c}**${w ? `. ${w}` : ''}`) };
  });
  const caseGen = (topic, label, cases) => gen(`${topic}-case`, topic, label, 2, 3, 4, r => { const [lead, ask, right, wrong, why] = r.pick(cases); return { kicker: label, lead, ask, answer: mc(r, right, wrong), solution: [`**${right}**`, why] }; });
  const saGen = topic => gen(`${topic}-sa`, topic, 'SA-Fragen', 3, 3, 99, r => { const q = r.pick(Q.filter(x => x.topic === topic)); return questionTask(q, selfAnswer(q)); });
  const de = (n, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('de-DE', { maximumFractionDigits: d });

  // ---- Lebewesen ----
  clozeGen('bio', 'Teilgebiete', [
    ['Zoologie und Botanik', 'Die [Zoologie|Botanik|Genetik] untersucht die Tierwelt, die [Botanik|Ökologie|Anatomie] die Pflanzenwelt.'],
    ['Genetik und Ökologie', 'Mit der Vererbung beschäftigt sich die [Genetik|Physiologie|Zoologie]. Die Wechselwirkung der Lebewesen mit ihrer Umwelt untersucht die [Ökologie|Botanik|Humanbiologie].'],
    ['Mensch und Mikroben', 'Die Biologie des Menschen heißt [Humanbiologie|Anatomie|Zoologie]. Bakterien und andere winzige Lebewesen untersucht die [Mikrobiologie|Ökologie|Botanik].'],
  ]);
  tfGen('bio', [
    ['Die Botanik untersucht die Pflanzenwelt.', true, ''], ['Die Genetik beschäftigt sich mit der Vererbung.', true, ''], ['Die Ökologie untersucht Wechselwirkungen zwischen Lebewesen und Umwelt.', true, ''],
    ['Die Zoologie untersucht die Pflanzenwelt.', false, 'Zoologie = Tierwelt.'], ['Die Ökologie ist die Lehre vom Bau des Körpers.', false, 'Das ist die Anatomie.'], ['Die Mikrobiologie untersucht große Säugetiere.', false, 'Sie untersucht Mikroorganismen wie Bakterien.'],
  ]);
  sortGen('bio', 'Welches Teilgebiet?', [{ ask: 'Welches Teilgebiet der Biologie forscht hier?', cats: ['Zoologie', 'Botanik', 'Genetik', 'Ökologie', 'Humanbiologie', 'Mikrobiologie'], rows: [
    ['Wie Bienen einander den Weg zeigen', 'Zoologie'], ['Warum Sonnenblumen sich zur Sonne drehen', 'Botanik'], ['Ob die Augenfarbe von den Eltern stammt', 'Genetik'], ['Wie Wölfe einen Wald verändern', 'Ökologie'],
    ['Wie das menschliche Herz pumpt', 'Humanbiologie'], ['Welche Bakterien Joghurt machen', 'Mikrobiologie'], ['Wie Moose Wasser speichern', 'Botanik'], ['Warum ein Fluss nach Dünger verschmutzt', 'Ökologie']] }]);
  saGen('bio');

  clozeGen('life', 'Merkmale des Lebens', [
    ['Alle Merkmale', 'Etwas ist nur dann ein Lebewesen, wenn [alle|die meisten|drei] Merkmale zutreffen. Eine Kerzenflamme ist kein Lebewesen, weil sie nicht aus [Zellen|Wasser|Kohlenstoff] besteht.'],
    ['Stoffwechsel', 'Beim Stoffwechsel nimmt ein Lebewesen Stoff A [auf|ab], entzieht ihm [Energie|Wasser|Zellen] und gibt Stoff B [ab|auf].'],
    ['Artbegriff', 'Zwei Individuen gehören zur selben Art, wenn ihre Nachkommen wieder [fortpflanzungsfähig|gleich groß|gesund] sind. Das Maultier ist [unfruchtbar|fruchtbar], also sind Pferd und Esel [verschiedene Arten|eine Art].'],
  ]);
  tfGen('life', [
    ['Alle Lebewesen sind aus Zellen aufgebaut.', true, ''], ['Lebewesen nehmen Reize wahr und reagieren darauf.', true, ''], ['Eine Kerzenflamme erfüllt alle Merkmale außer einem.', true, 'Ihr fehlen die Zellen.'], ['Lebewesen vererben ihre Merkmale an die Nachkommen.', true, ''],
    ['Für ein Lebewesen reicht es, wenn etwas wächst.', false, 'Alle Merkmale müssen zutreffen.'], ['Ein Maultier kann eigene Nachkommen bekommen.', false, 'Es ist unfruchtbar.'], ['Blaumeise und Kohlmeise gehören zur selben Art.', false, 'Sie haben keine fortpflanzungsfähigen Nachkommen.'], ['Lebewesen bestehen aus ganz anderen Elementen als die übrige Natur.', false, 'Alle sind aus denselben Stoffen gebaut: C, O, H, N, S, P, Ca …'],
  ]);
  sortGen('life', 'Welches Merkmal?', [{ ask: 'Welches Merkmal des Lebens zeigt sich hier?', cats: ['Reize und Reaktion', 'Stoffwechsel', 'Wachstum', 'Fortpflanzung', 'Aufbau aus Zellen'], rows: [
    ['Eine Pflanze dreht ihre Blätter zum Licht', 'Reize und Reaktion'], ['Ein Hund frisst und scheidet Kot aus', 'Stoffwechsel'], ['Aus einem Samen wird ein Baum', 'Wachstum'], ['Eine Katze bekommt Junge', 'Fortpflanzung'],
    ['Unter dem Mikroskop sieht man viele kleine Kammern', 'Aufbau aus Zellen'], ['Du ziehst die Hand von der heißen Herdplatte weg', 'Reize und Reaktion'], ['Hefe verwandelt Zucker und gibt Gas ab', 'Stoffwechsel']] }]);
  caseGen('life', 'Lebt das?', [
    ['Ein Salzkristall wächst in einer Lösung immer weiter.', 'Ist der Kristall ein Lebewesen?', 'Nein, er erfüllt nicht alle Merkmale', ['Ja, weil er wächst', 'Ja, weil er aus Stoffen besteht', 'Nein, weil er zu klein ist'], 'Wachstum allein reicht nicht: Er hat z. B. keinen Stoffwechsel und keine Zellen.'],
    ['Ein Feuer braucht Sauerstoff, wächst und gibt Stoffe ab.', 'Welches Merkmal fehlt ihm?', 'Der Aufbau aus Zellen', ['Der Stoffwechsel', 'Das Wachstum', 'Die Abgabe von Stoffen'], 'Wie die Kerzenflamme aus dem Unterricht.'],
    ['Ein Zebra und ein Pferd bekommen ein Fohlen, das selbst keine Jungen bekommen kann.', 'Was folgt daraus?', 'Zebra und Pferd sind verschiedene Arten', ['Sie sind dieselbe Art', 'Das Fohlen ist eine neue Art', 'Das sagt nichts über die Art'], 'Die Nachkommen müssen wieder fortpflanzungsfähig sein.'],
  ]);
  saGen('life');

  clozeGen('reiche', 'Die fünf Reiche', [
    ['Prokaryoten', 'Prokaryoten haben [keinen echten Zellkern|einen großen Zellkern|zwei Zellkerne]. Es sind ausschließlich [Einzeller|Vielzeller], vor allem [Bakterien|Pilze|Moose].'],
    ['Pilze', 'Pilze vermehren sich über [Sporen|Samen|Knospen] und betreiben [keine|viel] Fotosynthese. Ihre Zellwände bestehen aus [Chitin|Cellulose|Kalk].'],
    ['Pflanzen', 'Pflanzen betreiben Fotosynthese: [Kohlendioxid|Sauerstoff] + Wasser → Zucker + [Sauerstoff|Kohlendioxid]. Ihre Zellwände sind aus [Cellulose|Chitin].'],
    ['Artenzahlen', 'Bekannt sind etwa [1,5 Mio.|150.000|10.000] Tierarten, [500.000|1,5 Mio.|10.000] Pflanzenarten und [150.000|2 Mio.|500.000] Pilzarten.'],
  ]);
  tfGen('reiche', [
    ['Hefen sind einzellige Pilze.', true, ''], ['Pilze ernähren sich von organischen Abfällen.', true, 'Sie sind Zersetzer.'], ['Chitin ist für uns Menschen unverdaulich.', true, 'Es füttert aber das Mikrobiom.'], ['Bakterien haben keinen echten Zellkern.', true, 'Sie sind Prokaryoten.'],
    ['Pilze betreiben Fotosynthese.', false, 'Pilze haben keine Fotosynthese.'], ['Pflanzenzellwände bestehen aus Chitin.', false, 'Aus Cellulose. Chitin haben Pilze.'], ['Es gibt mehr bekannte Pflanzen- als Tierarten.', false, 'Tiere: ca. 1,5 Mio., Pflanzen: ca. 500.000.'], ['Prokaryoten sind Vielzeller.', false, 'Sie sind ausschließlich Einzeller.'],
  ]);
  sortGen('reiche', 'Welches Reich?', [{ ask: 'Zu welchem Reich gehört das?', cats: ['Prokaryoten', 'Pilze', 'Pflanzen', 'Tiere'], rows: [
    ['Hefe', 'Pilze'], ['Champignon', 'Pilze'], ['Schimmel auf dem Brot', 'Pilze'], ['Farn', 'Pflanzen'], ['Moos', 'Pflanzen'], ['Qualle', 'Tiere'], ['Schnecke', 'Tiere'], ['Milchsäurebakterium', 'Prokaryoten']] }]);
  caseGen('reiche', 'Welches Reich?', [
    ['Ein Lebewesen ist ein Einzeller ohne Zellkern.', 'Zu welchem Reich gehört es?', 'Prokaryoten', ['Pilze', 'Pflanzen', 'Eukaryotische Einzeller'], 'Pro-karyon = vor dem Kern: kein echter Zellkern.'],
    ['Ein Organismus hat Zellwände aus Chitin und lebt von totem Holz.', 'Was ist es?', 'Ein Pilz', ['Eine Pflanze', 'Ein Bakterium', 'Ein Tier'], 'Chitin und Zersetzer: typisch Pilz.'],
    ['Ein grünes Lebewesen macht aus Kohlendioxid und Wasser Zucker.', 'Zu welchem Reich gehört es?', 'Pflanzen', ['Pilze', 'Tiere', 'Prokaryoten'], 'Das ist die Fotosynthese.'],
    ['Ein Lebewesen frisst andere Lebewesen und hat keine Zellwand.', 'Zu welchem Reich gehört es?', 'Tiere', ['Pilze', 'Pflanzen', 'Prokaryoten'], 'Tiere sind heterotroph und haben keine Zellwand.'],
  ]);
  saGen('reiche');

  clozeGen('tiere', 'Wirbeltiere', [
    ['Fische', 'Fische atmen mit [Kiemen|Lungen|der Haut]. Haie und Rochen sind [Knorpelfische|Knochenfische|Amphibien].'],
    ['Haut', 'Amphibien haben eine [feuchte|trockene] Haut, Reptilien eine [trockene|feuchte] Haut mit Schuppen oder Panzer.'],
    ['Vögel und Säuger', 'Vögel haben [Federn|Fell|Schuppen], atmen mit [Lungen|Kiemen] und legen Eier. Säugetiere [säugen ihre Jungen|legen immer Eier|atmen mit Kiemen].'],
    ['Temperatur', 'Bei wechselwarmen Tieren hängt die Körpertemperatur von der [Umgebung|Nahrung|Größe] ab. Vögel und Säuger sind [gleichwarm|wechselwarm].'],
  ]);
  tfGen('tiere', [
    ['Haie sind Knorpelfische.', true, ''], ['Reptilien haben trockene Haut mit Schuppen.', true, ''], ['Delfine und Wale sind Säugetiere.', true, 'Sie säugen ihre Jungen.'], ['Tiere sind heterotroph.', true, 'Sie ernähren sich von anderen Lebewesen.'],
    ['Ein Salamander ist ein Reptil.', false, 'Er ist ein Amphibium.'], ['Wechselwarme Tiere halten ihre Temperatur immer gleich.', false, 'Sie hängt von der Umgebung ab.'], ['Fische atmen mit Lungen.', false, 'Mit Kiemen.'], ['Spinnen sind Weichtiere.', false, 'Sie sind Gliederfüßer.'],
  ]);
  sortGen('tiere', 'Welche Gruppe?', [
    { ask: 'Zu welcher Wirbeltierklasse gehört das Tier?', cats: ['Fische', 'Amphibien', 'Reptilien', 'Vögel', 'Säugetiere'], rows: [['Hai', 'Fische'], ['Rochen', 'Fische'], ['Salamander', 'Amphibien'], ['Unke', 'Amphibien'], ['Kröte', 'Amphibien'], ['Chamäleon', 'Reptilien'], ['Krokodil', 'Reptilien'], ['Schildkröte', 'Reptilien'], ['Delfin', 'Säugetiere'], ['Robbe', 'Säugetiere'], ['Pinguin', 'Vögel']] },
    { ask: 'Zu welcher Tiergruppe gehört das Tier?', cats: ['Hohltiere', 'Würmer', 'Weichtiere', 'Gliederfüßer', 'Wirbeltiere'], rows: [['Qualle', 'Hohltiere'], ['Regenwurm', 'Würmer'], ['Schnecke', 'Weichtiere'], ['Muschel', 'Weichtiere'], ['Tintenfisch', 'Weichtiere', 'Ein Kopffüßer'], ['Spinne', 'Gliederfüßer'], ['Frosch', 'Wirbeltiere']] },
  ]);
  saGen('tiere');

  // ---- Zelle ----
  clozeGen('ebenen', 'Zelle, Gewebe, Organ', [
    ['Gewebe', 'Zellen mit ähnlichem Aufbau und ähnlichen Aufgaben bilden ein [Gewebe|Organ|Organsystem], z. B. [Muskelgewebe|das Herz|den Blutkreislauf].'],
    ['Organ', 'Ein Organ ist aus mehreren [Geweben|Organismen|Atomen] aufgebaut, z. B. [Herz und Lunge|Muskelzellen|Bindegewebe].'],
    ['Zahlen', 'Der Mensch besteht laut Mitschrift aus ca. [10 Billionen|10 Millionen|10 Tausend] Zellen mit etwa [220|22|2.200] Zelltypen.'],
  ]);
  tfGen('ebenen', [
    ['Die Zelle ist die kleinste lebende Einheit.', true, ''], ['Organe bestehen aus mehreren Geweben.', true, ''], ['Alle Organsysteme bilden zusammen den Organismus.', true, ''], ['Moleküle sind kleiner als Zellorganellen.', true, ''],
    ['Ein Gewebe besteht aus mehreren Organen.', false, 'Umgekehrt: Ein Organ besteht aus mehreren Geweben.'], ['Alle Zellen im Körper sehen gleich aus.', false, 'Es gibt ca. 220 Zelltypen mit verschiedenen Aufgaben.'], ['Eine Population ist kleiner als ein Organismus.', false, 'Eine Population besteht aus vielen Organismen.'], ['Atome sind lebendig.', false, 'Erst die Zelle ist lebendig.'],
  ]);
  sortGen('ebenen', 'Welche Ebene?', [{ ask: 'Welche Ebene ist das?', cats: ['Zelle', 'Gewebe', 'Organ', 'Organsystem'], rows: [['Herz', 'Organ'], ['Lunge', 'Organ'], ['Muskelzelle', 'Zelle'], ['Nervenzelle', 'Zelle'], ['Muskelgewebe', 'Gewebe'], ['Bindegewebe', 'Gewebe'], ['Blutkreislauf', 'Organsystem'], ['Verdauungssystem', 'Organsystem']] }]);
  saGen('ebenen');

  clozeGen('euk', 'Große und kleine Zellen', [
    ['Größe', 'Eukaryoten sind etwa [100- bis 1000-mal|2-mal|1 Million Mal] größer als Prokaryoten.'],
    ['Oberfläche', 'Kleine Zellen haben im Verhältnis zum Volumen eine [große|kleine] Oberfläche. Der Stoffaustausch geht deshalb [schneller|langsamer].'],
    ['Kompartimente', 'Große Zellen bilden [Einstülpungen und Faltungen|dickere Wände|mehr Zellkerne]. So entstehen [Kompartimente|Gewebe|Organe].'],
    ['Diffusion', 'Diffusion hängt vor allem von der [Entfernung|Farbe|Temperatur des Kerns] ab. Kurze Wege im µm-Bereich dauern etwa [1/1000 s|1 Stunde|200 Jahre].'],
  ]);
  tfGen('euk', [
    ['Kleine Zellen haben im Verhältnis zum Volumen eine große Oberfläche.', true, ''], ['Große Zellen brauchen ein Transportsystem.', true, 'Diffusion wäre über lange Wege viel zu langsam.'], ['In Kompartimenten laufen Stoffwechselreaktionen ab.', true, ''], ['Diffusion über wenige µm geht sehr schnell.', true, 'Etwa 1/1000 s.'],
    ['Wenn eine Zelle wächst, wächst die Oberfläche schneller als das Volumen.', false, 'Das Volumen wächst schneller (hoch 3 statt hoch 2).'], ['Prokaryoten sind größer als Eukaryoten.', false, 'Eukaryoten sind 100- bis 1000-mal größer.'], ['Diffusion ist über lange Wege besonders schnell.', false, 'Sie dauert dann ewig.'],
  ]);
  gen('euk-ov', 'euk', 'Oberfläche und Volumen', 2, 3, 3, (r, st) => {
    const a = st === 2 ? r.pick([1, 2, 3]) : r.pick([4, 5, 6]), O = 6 * a * a, V = a ** 3;
    return { kicker: 'Würfelmodell', lead: `Stell dir eine Zelle als Würfel mit **${a} µm** Kantenlänge vor.`, ask: 'Berechne Oberfläche, Volumen und das Verhältnis Oberfläche : Volumen.',
      answer: numbers([['Oberfläche in µm²', O], ['Volumen in µm³', V], ['O : V', Math.round(O / V * 100) / 100, 0.02]]),
      solution: [`Oberfläche = 6 · ${a}² = **${O} µm²**`, `Volumen = ${a}³ = **${V} µm³**`, `O : V = ${O} : ${V} = **${de(O / V)}**`, 'Je größer der Würfel, desto kleiner das Verhältnis. Darum haben kleine Zellen einen schnelleren Stoffaustausch.'] };
  });
  saGen('euk');

  clozeGen('zelle', 'Aufbau der Zelle', [
    ['Kern und Membran', 'Der [Zellkern|Golgi-Apparat|Lysosom] enthält die DNS und steuert die Zelle. Die [Zellmembran|Zellwand|Mitochondrienmembran] grenzt die Zelle nach außen ab.'],
    ['Organellen', 'Das [Mitochondrium|Lysosom|Ribosom] ist das Kraftwerk der Zelle. In den [Lysosomen|Ribosomen|Vesikeln] bauen Enzyme Stoffe ab.'],
    ['Membran', 'Die Köpfe der Membranlipide sind [hydrophil|hydrophob] (weil polar), die Schwänze [hydrophob|hydrophil] (weil unpolar).'],
    ['Reiz', 'Ein Reiz trifft auf einen [Rezeptor|Effektor|Golgi-Apparat]. Am Ende reagiert die Zelle über einen [Effektor|Rezeptor|Zellkern].'],
  ]);
  tfGen('zelle', [
    ['Der Zellkern enthält die DNS.', true, ''], ['Am rauen ER sitzen Ribosomen.', true, ''], ['Hydrophob heißt wasserabweisend.', true, ''], ['Transmembrane Proteine gehen ganz durch die Membran.', true, ''],
    ['Tierische Zellen haben eine Zellwand.', false, 'Nur Pflanzen-, Pilz- und Bakterienzellen haben eine Zellwand.'], ['Die Köpfe der Membranlipide sind hydrophob.', false, 'Sie sind hydrophil (polar).'], ['Das Cytoplasma ist das Kraftwerk der Zelle.', false, 'Das ist das Mitochondrium.'], ['Lysosomen stellen Proteine her.', false, 'Sie bauen Stoffe mit Enzymen ab.'],
  ]);
  sortGen('zelle', 'Welches Organell?', [{ ask: 'Welcher Zellbestandteil passt?', cats: ['Zellkern', 'Zellmembran', 'Cytoplasma', 'Mitochondrium', 'Raues ER', 'Glattes ER', 'Golgi-Apparat', 'Lysosom'], rows: [
    ['Kraftwerk der Zelle', 'Mitochondrium'], ['Enthält die DNS und steuert', 'Zellkern'], ['Proteinsynthese mit Ribosomen', 'Raues ER'], ['Lipidsynthese', 'Glattes ER'], ['Verpackt Stoffe in Vesikel', 'Golgi-Apparat'],
    ['Enzyme bauen Stoffe ab', 'Lysosom'], ['Grenzt nach außen ab', 'Zellmembran'], ['Grundsubstanz, in der alles liegt', 'Cytoplasma']] }]);
  saGen('zelle');

  clozeGen('mito', 'Mitochondrien', [
    ['Aufgabe', 'Mitochondrien sind der Ort der [Energiegewinnung|Proteinsynthese|Vererbung]. Durch Oxidation bauen sie [ATP|DNS|Chitin] auf.'],
    ['Membranen', 'Die äußere Membran ist [glatt|stark gefaltet], die innere [stark gefaltet|glatt]. So entsteht eine sehr große [Oberfläche|Zellwand].'],
    ['Daten', 'Ein Mitochondrium ist etwa [1 µm|1 mm|1 cm] groß. Eine Zelle kann [mehrere tausend|höchstens zwei|genau eines] davon haben. Sie vermehren sich durch [Zweiteilung|Sporen|Knospung].'],
  ]);
  tfGen('mito', [
    ['ATP ist der Energieträger der Zelle.', true, ''], ['Mitochondrien vermehren sich durch Zweiteilung.', true, ''], ['Die innere Mitochondrienmembran ist stark gefaltet.', true, 'Die Falten heißen Cristae.'], ['H⁺-Ionen werden angesammelt und bilden einen Gradienten.', true, ''],
    ['Die äußere Mitochondrienmembran ist stark gefaltet.', false, 'Außen glatt, innen gefaltet. In der Mitschrift steht es vertauscht.'], ['Jede Zelle hat genau ein Mitochondrium.', false, 'Zum Teil mehrere tausend.'], ['Mitochondrien sind etwa 1 mm groß.', false, 'Etwa 1 µm.'], ['ATP steht für Aminotriprotein.', false, 'Adenosintriphosphat.'],
  ]);
  caseGen('mito', 'Was folgt daraus?', [
    ['Muskelzellen brauchen sehr viel Energie.', 'Was erwartest du in ihnen?', 'Besonders viele Mitochondrien', ['Besonders viele Lysosomen', 'Keinen Zellkern', 'Eine Zellwand'], 'Mitochondrien sind die Kraftwerke der Zelle.'],
    ['Die innere Membran eines Mitochondriums wäre glatt statt gefaltet.', 'Was wäre die Folge?', 'Weniger Oberfläche, also weniger ATP', ['Mehr ATP', 'Keine Folge', 'Das Mitochondrium würde sich schneller teilen'], 'Die Falten vergrößern die Oberfläche für die Energiegewinnung.'],
    ['Ein Gift lässt die H⁺-Ionen ungehindert durch die innere Membran.', 'Was passiert?', 'Der Gradient bricht zusammen, es entsteht kaum ATP', ['Es entsteht mehr ATP', 'Die Zelle teilt sich', 'Es bilden sich mehr Ribosomen'], 'Der elektrochemische Gradient treibt den ATP-Aufbau an.'],
  ]);
  saGen('mito');

  clozeGen('er', 'ER und Golgi', [
    ['ER', 'Am [rauen|glatten] ER werden Proteine gebaut, am [glatten|rauen] ER Lipide.'],
    ['Golgi', 'Der Golgi-Apparat nimmt Proteine und Lipide vom [ER|Zellkern|Mitochondrium], passt sie an und verpackt sie in [Vesikel|Ribosomen|Chromosomen].'],
    ['Abbau', 'Alte, funktionslose Organellen werden durch [Enzyme|Ribosomen|Hormone] abgebaut, das Material wird [recycelt|ausgeschieden|eingefroren].'],
  ]);
  tfGen('er', [
    ['Das raue ER ist der Ort der Proteinsynthese.', true, ''], ['Vesikel sind kleine Bläschen für den Transport.', true, ''], ['ER und Golgi-Apparat arbeiten eng zusammen.', true, ''], ['Alte Organellen werden recycelt.', true, ''],
    ['Das glatte ER trägt Ribosomen.', false, 'Das raue ER trägt Ribosomen.'], ['Der Golgi-Apparat stellt die DNS her.', false, 'Er verpackt Proteine und Lipide.'], ['Am rauen ER werden Fette gebaut.', false, 'Lipide entstehen am glatten ER.'],
  ]);
  sortGen('er', 'Wo passiert das?', [{ ask: 'Wo passiert das?', cats: ['Raues ER', 'Glattes ER', 'Golgi-Apparat', 'Lysosom', 'Zellkern'], rows: [
    ['Proteine werden gebaut', 'Raues ER'], ['Lipide werden gebaut', 'Glattes ER'], ['Stoffe werden in Vesikel verpackt', 'Golgi-Apparat'], ['Alte Organellen werden abgebaut', 'Lysosom'], ['Der Bauplan liegt als DNS vor', 'Zellkern'], ['Proteine werden für den Transport angepasst', 'Golgi-Apparat']] }]);
  saGen('er');

  // ---- Moleküle ----
  clozeGen('mol', 'Biologische Moleküle', [
    ['Bausteine', '[Aminosäuren|Nukleotide|Lipide] sind die Bausteine der Proteine, [Nukleotide|Aminosäuren|Saccharide] die Bausteine von DNS und RNS.'],
    ['Gruppen', 'Saccharide sind [Zucker|Fette|Eiweiße], Lipide sind [Fette und Wachse|Zucker|Bausteine der DNS].'],
    ['Masse', 'Die Masse biologischer Moleküle liegt zwischen einigen [tausend|hundert] und einigen [Milliarden|Millionen|tausend] Dalton. 1 Da = 1 [u|g|kg].'],
    ['Definition u', '1 u ist [1/12|1/6|1/2] der Masse eines [Kohlenstoffatoms|Wasserstoffatoms|Sauerstoffatoms].'],
  ]);
  tfGen('mol', [
    ['1 Da entspricht 1 u.', true, ''], ['Lipide sind Fette und Wachse.', true, ''], ['Chitin und Cellulose sind Polysaccharide.', true, 'Lange Zuckerketten.'], ['Biologische Moleküle sind Zwischenprodukte im Stoffwechsel.', true, 'Und Bausteine von Makromolekülen.'],
    ['Aminosäuren sind die Bausteine der DNS.', false, 'Das sind Nukleotide.'], ['Biologische Moleküle enthalten keinen Kohlenstoff.', false, 'Sie sind Kohlenstoffverbindungen (organisch).'], ['Makromoleküle wiegen meist unter 1 Da.', false, 'Tausende bis Milliarden Dalton.'], ['1 u ist die Masse eines ganzen Kohlenstoffatoms.', false, 'Nur 1/12 davon.'],
  ]);
  sortGen('mol', 'Welche Gruppe?', [{ ask: 'Zu welcher Gruppe gehört das?', cats: ['Aminosäuren', 'Saccharide', 'Lipide', 'Nukleotide'], rows: [
    ['Traubenzucker', 'Saccharide'], ['Stärke', 'Saccharide', 'Ein Polysaccharid'], ['Chitin', 'Saccharide', 'Ein Polysaccharid'], ['Bienenwachs', 'Lipide'], ['Butterfett', 'Lipide'],
    ['Baustein der DNS', 'Nukleotide'], ['Baustein der RNS', 'Nukleotide'], ['Baustein eines Eiweißes', 'Aminosäuren']] }]);
  // Molecular mass with whole-number atomic masses: shows what the unit u means.
  const MASS = { C: 12, H: 1, O: 16, N: 14 };
  const MOLS_MASS = [['Wasser', { H: 2, O: 1 }], ['Kohlendioxid', { C: 1, O: 2 }], ['Methan', { C: 1, H: 4 }], ['Glucose (Traubenzucker)', { C: 6, H: 12, O: 6 }], ['Glycin (eine Aminosäure)', { C: 2, H: 5, O: 2, N: 1 }], ['Ethanol', { C: 2, H: 6, O: 1 }]];
  const SUB = n => n === 1 ? '' : String(n).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
  gen('mol-mass', 'mol', 'Masse in u', 2, 3, 3, (r, st) => {
    const [name, f] = r.pick(st === 2 ? MOLS_MASS.slice(0, 3) : MOLS_MASS.slice(3)), formula = Object.entries(f).map(([el, n]) => el + SUB(n)).join(''), total = Object.entries(f).reduce((s, [el, n]) => s + MASS[el] * n, 0);
    return { kicker: 'Rechnen mit u', lead: `Atommassen: C = 12 u, H = 1 u, O = 16 u, N = 14 u.`, ask: `Wie schwer ist ein Molekül **${name}** (${formula})?`, answer: numbers([['Masse in u', total]]),
      solution: [Object.entries(f).map(([el, n]) => `${n} · ${MASS[el]} u`).join(' + ') + ` = **${total} u**`, `Das sind ${total} Da. Ein Protein hat zum Vergleich Zehntausende Dalton.`] };
  });
  saGen('mol');

  clozeGen('carbon', 'Kohlenstoff', [
    ['Elektronen', 'Kohlenstoff hat [6|4|12] Elektronen, davon [4|2|6] in der äußeren Schale. Darum geht er höchstens [4|2|6] Bindungen ein.'],
    ['Bindungen', 'Zwischen zwei C-Atomen gibt es Einfach-, [Doppel- und Dreifachbindungen|nur Einfachbindungen|Vierfachbindungen]. Eine Doppelbindung schreibt man [C=C|C–C|C≡C].'],
    ['Formen', 'Kohlenstoff bildet [Ringe|Würfel|Kugeln] sowie verzweigte und [unverzweigte|gefaltete] Ketten.'],
    ['Isomere', 'Isomere haben die [gleiche|unterschiedliche] Summenformel, aber eine [andere|gleiche] Struktur.'],
  ]);
  tfGen('carbon', [
    ['Ein Kohlenstoffatom hat 4 Außenelektronen.', true, ''], ['Kohlenstoff kann Ringe bilden.', true, ''], ['C–H- und C–O-Bindungen sind stabil.', true, ''], ['Glucose und Fructose sind Isomere.', true, 'Beide sind C₆H₁₂O₆.'],
    ['Kohlenstoff kann 6 Bindungen eingehen.', false, 'Höchstens 4.'], ['Zwischen zwei C-Atomen gibt es nur Einfachbindungen.', false, 'Auch Doppel- und Dreifachbindungen.'], ['Isomere haben unterschiedliche Summenformeln.', false, 'Gleiche Summenformel, andere Struktur.'], ['Kohlenstoff hat 4 Elektronen insgesamt.', false, '6 insgesamt, 4 davon außen.'],
  ]);
  // How many bonds are left for hydrogen? Every C has exactly 4 bonds.
  gen('carbon-h', 'carbon', 'Bindungen zählen', 2, 3, 3, (r, st) => {
    if (st === 2) {
      const [kind, used] = r.pick([['Einfachbindung', 1], ['Doppelbindung', 2], ['Dreifachbindung', 3]]);
      return { kicker: 'Vier Bindungen', ask: `Ein C-Atom hat eine **${kind}** zu einem anderen C-Atom. Wie viele H-Atome kann es noch binden?`, answer: numbers([['H-Atome', 4 - used]]),
        solution: [`4 Bindungen − ${used} = **${4 - used}**`, `Eine ${kind} zählt wie ${used} Bindung${used > 1 ? 'en' : ''}.`] };
    }
    const n = r.pick([2, 3, 4]), extra = r.pick([0, 1, 2]), h = 2 * n + 2 - 2 * extra, kind = ['nur Einfachbindungen', 'genau eine Doppelbindung', 'genau eine Dreifachbindung'][extra];
    return { kicker: 'Kette aus C-Atomen', ask: `Eine unverzweigte Kette aus **${n} C-Atomen** hat ${kind}. Alle anderen Bindungen gehen zu H. Wie viele H-Atome hat das Molekül?`, answer: numbers([['H-Atome', h]]),
      solution: [`Nur Einfachbindungen: 2 · ${n} + 2 = ${2 * n + 2} H.`, ...(extra ? [`Jede zusätzliche Bindung zwischen C-Atomen kostet 2 H: ${2 * n + 2} − ${2 * extra} = **${h} H**.`] : [`Also **${h} H**.`]), `Summenformel: C${SUB(n)}H${SUB(h)}`] };
  });
  saGen('carbon');

  // ================= Engine, question round, test simulation =================
  const E_ = M.engine(GENS, TOPIC_IDS);
  const inTopics = ids => ids?.length ? Q.filter(q => ids.includes(q.topic)) : Q;
  function sequence(o = {}, random = Math.random) {
    let list = inTopics(o.topics).filter(q => !o.only?.length || o.only.includes(q.n));
    if (o.shuffle) list = makeRng(Math.floor(random() * 2 ** 31)).shuffle(list);
    const packCount = Math.max(1, Math.round(list.length / 4));
    return list.map((q, i) => ({ lead: '', hints: [], plots: [], ...questionTask(q, gradedAnswer(q)), gen: `${q.topic}-sa`, topic: q.topic, label: q.label, stage: 3, seed: 0, qn: q.n, pack: Math.floor(i * packCount / list.length) }));
  }
  const SIZES = { full: 12, short: 6 };
  function buildTest(seed, size = 'full', o = {}) {
    const r = makeRng(seed), count = SIZES[size] || SIZES.full, ids = o.topics?.length ? o.topics : TOPIC_IDS;
    const pools = r.shuffle(ids).map(id => r.shuffle(Q.filter(q => q.topic === id))), pick = [];
    for (let i = 0; pick.length < count && pools.some(p => p.length); i++) { const q = pools[i % pools.length].pop(); if (q) pick.push(q); }
    const tasks = pick.sort((a, b) => a.n - b.n).map((q, n) => ({ title: `${partOf(q.topic).label}: ${TITLE[q.topic]}`, lead: '', plots: [], parts: [{ id: `${n}-0`, label: 'a', points: q.p, ask: q.q, answer: selfAnswer(q), solution: solutionOf(q, q.kind !== 'text') }] }));
    return { seed, size, tasks, points: tasks.reduce((s, t) => s + t.parts[0].points, 0) };
  }
  const TITLE = { bio: 'Teilgebiete der Biologie', life: 'Merkmale des Lebens', reiche: 'Die fünf Reiche', tiere: 'Reich der Tiere', ebenen: 'Zelle, Gewebe, Organ', euk: 'Zelle der Eukaryoten', zelle: 'Aufbau der Zelle', mito: 'Mitochondrien', er: 'ER und Golgi-Apparat', mol: 'Biologische Moleküle', carbon: 'Kohlenstoff' };
  return { ...E_, buildTest, sequence, Q, QBY, PARTS, TITLE, partOf, shortAnswer, solutionOf, missingIdeas };
});
