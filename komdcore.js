// KOMD (4KDA): one subject with two parts, Video (Miniaturfilm) and Audio.
// Generators only, no DOM. Sources:
//   Video  = the class documents "01a Miniaturfilm_Sony_A7III_Laowa_Probe_Lens.pptx" (Folien), "Praesi-Miniaturfilm.pdf" (PDF)
//            and "01 Wichtig für Miniaturen.docx" (Merkblatt).
//   Audio  = only the teacher's list of 10 topics exists. The content is standard knowledge for these topics; device facts come from the
//            German Zoom H4n Pro manual and the German Adobe Audition manual (both published by the manufacturers).
// Reuses the answer type "list" of geocore.js (typed terms in any order) and adds "komdText" (typed sentence, graded by key ideas).
(function (root, factory) {
  const node = typeof require === 'function';
  const M = root.WWMath || (node ? require('./mathcore.js') : null);
  if (!M.types.list && node) require('./geocore.js');
  const api = factory(M);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WWKomd = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const { mc, makeRng } = M.kit;
  const GENS = [];
  const gen = (id, topic, label, min, max, rank, make) => GENS.push({ id, topic, label, min, max, rank, make });
  const PARTS = [
    { id: 'video', label: 'Video', topics: ['mini', 'probe', 'cam', 'depth', 'move', 'light'] },
    { id: 'audio', label: 'Audio', topics: ['wave', 'room', 'chain', 'mic', 'zoom', 'edit'] },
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
  // Put the steps in order: every step gets its number. Fixed shuffle (seeded by the question) outside of a generator.
  function order(r, steps) {
    const nums = steps.map((_, i) => String(i + 1)), idx = r.shuffle(steps.map((_, i) => i));
    return fieldsOf(idx.map(i => selSame(`s${i}`, steps[i], nums, nums[i])));
  }
  const it = (name, ...keys) => ({ name, keys });
  const listAny = (items, n, traps = []) => ({ type: 'list', items, fields: Array.from({ length: n }, (_, i) => ({ key: `l${i}`, label: `${i + 1}.` })), traps });
  const listOrdered = (items, labels) => ({ type: 'list', items, fields: items.map((_, i) => ({ key: `l${i}`, label: labels[i], from: [i] })), traps: [] });
  const numbers = list => ({ type: 'list', items: [], fields: list.map(([label, value, tol], i) => ({ key: `n${i}`, label, num: { value, tol: tol ?? 0.005, unit: '', sign: '' } })), traps: [] });

  // ================= "komdText": a typed sentence, graded by its key ideas =================
  // need: [[regex, 'name of the idea'], …]. A two-sided question uses sides: [[regex of the term, 'term', [[regex, 'idea'], …]], …];
  // an idea then only counts in the text after its own term, so swapped definitions are wrong.
  const norm = text => String(text ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/\s+/g, ' ').trim();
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
  M.types.komdText = { check(a, response) {
    const empty = !norm(response), missing = empty ? [] : missingIdeas(a, response);
    const total = (a.need || []).length + (a.sides || []).reduce((s, x) => s + x[2].length, 0);
    return { empty, ok: !empty && !missing.length, score: empty ? 0 : (total - missing.length) / total, msgs: missing.length ? [`Das fehlt noch: ${missing.join(' · ')}.`] : [] };
  } };

  // ================= Questions =================
  // Every question: short test answer first (a = lines), then one or two sentences of explanation (why) and the source.
  const Q = [];
  const add = q => { const part = partOf(q.topic), no = Q.filter(x => x.part === part.id).length + 1; Q.push({ ...q, n: Q.length + 1, no, part: part.id, label: `${part.label} ${no}` }); };
  const T = (topic, p, q, a, rule, why, src, check) => add({ kind: 'text', topic, p, q, a, rule: Array.isArray(rule) ? { need: rule } : rule, why, src, check: check || a });
  const L = (topic, p, q, items, n, why, src, traps) => add({ kind: 'list', topic, p, q, a: items.slice(0, n).map(i => i.name), more: items.slice(n).map(i => i.name), answer: () => listAny(items, n, traps), why, src });
  const LO = (topic, p, q, items, labels, why, src) => add({ kind: 'list', topic, p, q, a: items.map((x, i) => `${labels[i]}: ${x.name}`), answer: () => listOrdered(items, labels), why, src });
  const NUM = (topic, p, q, list, why, src) => add({ kind: 'num', topic, p, q, a: list.map(([l, v]) => `${l}: ${String(v).replace('.', ',')}`), answer: () => numbers(list), why, src });
  const ORD = (topic, p, q, steps, why, src) => add({ kind: 'order', topic, p, q, a: steps, steps, answer: () => order(makeRng(steps.join('').length), steps), why, src });
  const FOL = 'Folien Miniaturfilm', PDF = 'PDF Einführung Miniaturfilm', MERK = 'Merkblatt Miniaturen', STD = 'Grundlagenwissen (keine Schulunterlage)', ZOOM = 'Zoom-Handbuch H4n Pro', AUD = 'Audition-Handbuch von Adobe';

  // ---- Video 1: Miniaturen und Matching ----
  T('mini', 2, 'Was ist eine Miniatur im Film?', ['Ein Nachbau, kleiner als das Original.', 'So lassen sich sehr große Dinge einfach filmen.'],
    [[/nachbau|nachgebaut|nachgebild|modell/, 'Nachbau'], [/klein/, 'kleiner als das Original']], 'Eine Miniatur muss nicht winzig sein, nur **kleiner als die Originalgröße**. Trotz 3D-Animation wird sie wegen ihres Realismus noch immer verwendet.', PDF);
  L('mini', 3, 'Nenne 3 Dinge, die im Film oft als Miniatur gebaut werden.', [it('Raumschiffe (Star Wars, Star Trek)', 'raumschiff', 'starwars', 'startrek'), it('Städte (Herr der Ringe, Harry Potter)', 'stadt', 'staedte', 'herrderringe', 'harrypotter', 'schloss', 'gebaeude'), it('Monster (Godzilla, King Kong)', 'monster', 'godzilla', 'kingkong'), it('Explosionen (Inception)', 'explosion', 'inception')], 3, 'Nachgebaut wird vor allem, was in echt zu groß, zu teuer oder zu gefährlich wäre.', PDF);
  L('mini', 3, 'Nenne 3 gängige Maßstäbe für Miniaturen.', [it('1:12', '1zu12'), it('1:18', '1zu18'), it('1:35', '1zu35')], 3, '1:18 heißt: 1 cm am Modell sind 18 cm in echt. Je größer das Modell, desto leichter das Matching, aber desto schwieriger zu bauen und zu filmen.', MERK);
  T('mini', 2, 'Warum müssen alle Gegenstände denselben Maßstab haben?', ['Sonst stimmen die Größenverhältnisse nicht', 'und man erkennt sofort das Modell.'],
    [[/verhaeltnis|proportion|zu gross|zu klein|passt nicht|passen nicht|zusammenpass/, 'Größenverhältnisse'], [/erkenn|modell|unecht|verraet|auffall|auffaell|fake|realis|echt|glaub|merk/, 'wirkt sonst unecht']], 'Das gilt besonders für **Oberflächen und Maserungen**: Eine echte Holzmaserung ist für ein kleines Haus viel zu grob.', MERK);
  T('mini', 2, 'Warum vermeidet man bei Miniaturen Wasser und Feuer?', ['Tropfen und Flammen kann man nicht verkleinern.', 'Sie wirken zu groß.'],
    [[/gross|groess|massstab|verklein|skalier|verhaeltnis/, 'das Größenverhältnis stimmt nicht']], 'Ein Wassertropfen ist immer gleich groß. Neben einem kleinen Modellhaus wirkt er riesig.', MERK);
  T('mini', 2, 'Was bedeutet Matching?', ['Miniatur und Realaufnahme passen so zusammen,', 'dass sie wie eine einzige Aufnahme wirken.'],
    [[/miniatur|modell/, 'Miniatur'], [/real|original|echt|green|normal|footage|schauspiel/, 'echte Aufnahme'], [/pass|gleich|uebereinstimm|einheit|anpass|angleich|wie eine/, 'passen zusammen']], 'Ohne Matching wirkt die Person wie in das Bild hineingeklebt.', MERK);
  L('mini', 4, 'Nenne 4 Dinge, die beim Matching übereinstimmen müssen.', [it('Kameraposition (und Kamerabewegung)', 'kameraposition', 'position', 'kamerabewegung', 'perspektive', 'winkel', 'kamerahoehe'), it('Brennweite', 'brennweite', 'objektiv'), it('Licht', 'licht', 'beleuchtung', 'ausleuchtung', 'schatten', 'lichtrichtung'), it('Schärfentiefe (Bokeh)', 'schaerfentiefe', 'tiefenschaerfe', 'bokeh'), it('Belichtungseinstellungen', 'belichtung', 'belichtungseinstellung', 'blende', 'verschlusszeit'), it('Kontrast', 'kontrast')], 4, 'Am häufigsten verrät das Licht die Miniatur: falsche Schatten und falsche Glanzlichter.', `${PDF} und ${MERK}`);
  L('mini', 3, 'Nenne 3 Wege, wie man zu Miniaturen kommt.', [it('Selbst bauen (auch aus Abfällen)', 'selbst', 'selber', 'bauen', 'basteln', 'abfall', 'abfaelle'), it('Kaufen', 'kaufen', 'gekauft', 'kauf'), it('3D-drucken und bemalen', '3ddruck', '3dgedruckt', 'drucken', 'gedruckt', '3ddrucken')], 3, 'Bemalen und Altern macht auch gekaufte oder gedruckte Modelle glaubwürdiger.', PDF);

  // ---- Video 2: Probe Lens ----
  L('probe', 4, 'Nenne 4 Merkmale der Laowa Probe Lens.', [it('24 mm Weitwinkel', '24mm', 'weitwinkel', 'brennweite'), it('Makro bis 2:1', 'makro', '2zu1', 'abbildungsmassstab'), it('Langer, dünner Tubus', 'tubus', 'langesrohr', 'duenn', 'lang', 'rohr'), it('Beginnt bei f/14', 'f14', 'blende14', 'lichtschwach', 'blende'), it('Manueller Fokus, kein Autofokus', 'manuell', 'autofokus', 'fokus'), it('LED-Licht an der Spitze', 'ledlicht', 'led', 'licht'), it('Sehr kleine Frontlinse', 'frontlinse', 'kleinelinse')], 4, 'Durch den langen Tubus mit der kleinen Frontlinse kommt man in enge Zwischenräume der Modellwelt.', FOL);
  T('probe', 4, 'Vergleiche ein klassisches Makro und die Probe Lens: Brennweite und offenste Blende.', ['Makro: 50–100 mm, f/2,8', 'Probe Lens: 24 mm, f/14'],
    { sides: [[/makro/, 'Makro', [[/50|100/, '50–100 mm'], [/2[.,]8/, 'f/2,8']]], [/probe/, 'Probe Lens', [[/24/, '24 mm'], [/14/, 'f/14']]]] }, 'Makro: enges Sichtfeld und sehr geringe Schärfentiefe. Probe Lens: weites Sichtfeld und höhere Schärfentiefe.', PDF);
  T('probe', 2, 'Nenne einen Vorteil und einen Nachteil von Blende f/14.', ['Vorteil: große Schärfentiefe', 'Nachteil: braucht sehr viel Licht'],
    [[/schaerfentiefe|tiefenschaerfe|mehr (?:ist )?scharf|alles scharf|viel scharf/, 'Schärfentiefe'], [/licht|dunk|beleuch|iso/, 'viel Licht nötig']], 'Die Blende steuert zwei Dinge zugleich: **Belichtung** und **Schärfentiefe**.', `${FOL} und ${PDF}`);
  T('probe', 2, 'Was ist die Bug-Eye-Perspektive?', ['Die Frontlinse ist auf Höhe der Figur.', 'Man ist mitten in der Modellwelt.'],
    [[/figur|augenhoehe|boden|hoehe/, 'Linse auf Figurenhöhe'], [/mitten|eintauch|immersiv|in der|drin|teil|welt|von innen|dabei/, 'mitten in der Szene']], 'Sie wirkt immersiv (man fühlt sich mittendrin), statt von außen auf das Modell zu schauen.', FOL);
  L('probe', 3, 'Nenne 3 typische Shots mit der Probe Lens.', [it('Zwischen Modellautos durchfahren', 'auto', 'autos', 'zwischen'), it('Durch Türen oder Tunnel fahren', 'tuer', 'tueren', 'tunnel'), it('Knapp über einer Straße fahren', 'strasse', 'boden'), it('Entlang eines Zauns fahren', 'zaun', 'entlang'), it('Direkt auf eine Figur zufahren', 'figur', 'pushin')], 3, 'Alle fünf nutzen den langen Tubus: Eine normale Kamera passt dort nicht hinein.', FOL);

  // ---- Video 3: Kamera-Einstellungen ----
  LO('cam', 4, 'Wie lauten die Grundeinstellungen im Basis-Setup?', [it('Full HD (1920 × 1080)', 'fullhd', 'hd', '1080', '1080p', '1920x1080', '4k', '3840x2160', 'uhd'), it('25 fps', '25', '25p', '25bilder', '25bilderprosekunde'), it('1/50 s', '150', '50', '150sekunde', '150sek', '150sec'), it('f/14', '14', 'blende14')], ['Auflösung', 'Bildrate', 'Verschlusszeit', 'Start-Blende'], 'Die Folien sagen **Full HD**, die Grafik auf Folie 9 sagt **4K**. Beides zählt hier als richtig, frag zur Sicherheit nach. Belichtet wird immer **komplett manuell**.', FOL);
  T('cam', 2, 'Welche Regel gilt für die Verschlusszeit?', ['Doppelte Bildrate:', '25 fps → 1/50 s, 50 fps → 1/100 s'],
    [[/doppel|zweifach|mal (?:2|zwei)|x ?2|1\/50.*1\/100/, 'doppelte Bildrate']], 'So entsteht eine natürliche Bewegungsunschärfe.', `${FOL} und ${PDF}`);
  T('cam', 2, 'Warum stellt man den Weißabgleich manuell ein?', ['Damit die Farben in allen Shots gleich bleiben.'],
    [[/farb/, 'Farben'], [/gleich|konstant|konsist|nicht (?:ver)?aender|einheit|stabil/, 'bleiben gleich']], 'Die Automatik würde bei jedem Shot neu messen und die Farben verschieben. Beispielwert auf der Folie: 5.600 K.', FOL);
  T('cam', 2, 'Das Bild ist zu dunkel. Was machst du und warum?', ['Mehr Licht oder Licht näher stellen.', 'Hohe ISO erzeugt Bildrauschen.'],
    [[/licht|lampe|leuchte|led/, 'mehr Licht'], [/iso|rausch/, 'statt ISO, wegen Rauschen']], 'Die Blende der Probe Lens ist fix lichtschwach und die Verschlusszeit hängt an der Bildrate. Also bleibt: **lieber Licht erhöhen als ISO**.', `${FOL} und ${PDF}`);
  NUM('cam', 2, 'Welche ISO-Werte empfiehlt die Präsentation für die Sony A7 III?', [['Am besten ISO', 800], ['Nicht über ISO', 1600]], 'Die Folien nennen denselben Bereich, 800–1600, als Zielkorridor. Im Basis-Setup steht zusätzlich: ISO möglichst minimal.', PDF);
  T('cam', 2, 'Was bringt ein Picture Profile wie S-Log2 oder HLG3?', ['Maximalen Dynamikumfang:', 'mehr Details in hellen und dunklen Stellen.'],
    [[/dynami|kontrastumfang|hell.*dunk|dunk.*hell|lichter.*schatten|schatten.*lichter/, 'Dynamikumfang']], 'Das Bild sieht zuerst flau aus. Eine **LUT** (Farbtabelle) zeigt beim Filmen, wie es fertig wirkt. Für den Einstieg empfehlen die Folien dagegen **PP Off**.', PDF);
  T('cam', 2, 'Wie filmst du Zeitlupe für eine 25-fps-Timeline?', ['Mit 50 fps und 1/100 s filmen,', 'dann auf 50 % verlangsamen.'],
    [[/50 ?(?:fps|bilder|p\b|b\/s)/, '50 fps'], [/50 ?(?:%|prozent)|halb|haelfte/, 'auf 50 % verlangsamen']], 'Doppelt so viele Bilder, halb so schnell abgespielt. 50 fps brauchen aber **nochmals mehr Licht**.', FOL);

  // ---- Video 4: Perspektive und Tiefe ----
  LO('depth', 3, 'Nenne die drei Tiefenebenen eines Miniatur-Shots.', [it('Vordergrund (Zaun, Pflanze)', 'vordergrund', 'zaun', 'pflanze', 'vorne'), it('Mittelgrund (Figur, Auto)', 'mittelgrund', 'mitte', 'mittlere', 'figur', 'auto', 'hauptmotiv'), it('Hintergrund (Haus)', 'hintergrund', 'haus', 'hinten')], ['Ebene A (3–8 cm)', 'Ebene B (15–30 cm)', 'Ebene C (ab 50 cm)'], 'Mehrere Ebenen geben dem Bild Tiefe. Überlege dir auch, wo das Auge zuerst hinschaut.', `${FOL} und ${PDF}`);
  T('depth', 2, 'Was ist Parallaxe?', ['Bei einer Kamerafahrt bewegen sich nahe Dinge', 'schneller durchs Bild als entfernte.'],
    [[/nah|vorder|vorne|davor/, 'nahe Dinge'], [/schnell/, 'bewegen sich schneller'], [/entfernt|hinter|hinten|weit|fern/, 'als entfernte']], 'Dadurch entsteht ein Gefühl von räumlicher Tiefe, wie beim Blick aus dem Zugfenster.', FOL);
  T('depth', 2, 'Warum ist die Kamera nur 2–5 cm über dem Boden?', ['Das ist die Augenhöhe der Figur.', 'So wirkt die Szene realistisch.'],
    [[/augenhoehe|figur|person/, 'Augenhöhe der Figur'], [/realis|echt|gross|glaub|natuerlich|nicht wie ein modell|lebensecht/, 'wirkt realistisch']], 'Aus 30 cm wirkt es schnell wie ein Modell, aus 10 cm ist man näher dran, aus 3 cm wirkt es deutlich realistischer.', FOL);

  // ---- Video 5: Fokus und Bewegung ----
  ORD('move', 4, 'Bring die Schritte beim Fokussieren in die richtige Reihenfolge.', ['Kamera an die Startposition stellen', 'Manuell auf das wichtigste Motiv fokussieren', 'Schärfe mit dem Focus Magnifier prüfen', 'Probefahrt machen', 'Prüfen, ob das Motiv im entscheidenden Moment scharf ist', 'Aufnehmen'], 'Focus Peaking ist nur eine **Orientierung**. Genau prüfst du mit dem Focus Magnifier (Bildschirmlupe).', FOL);
  NUM('move', 2, 'Wie weit fährt die Kamera bei einem 5-Sekunden-Shot ungefähr?', [['Von (cm)', 20], ['Bis (cm)', 40]], 'Das sind nur 4–8 cm pro Sekunde, also extrem langsam.', FOL);
  T('move', 2, 'Warum muss die Kamerafahrt so langsam sein?', ['Jede Bewegung wirkt im kleinen Maßstab größer:', '5 cm wirken wie mehrere Meter.'],
    [[/gross|groess|meter|massstab|verhaeltnis|relativ|schneller|miniatur|modell/, 'Bewegung wirkt im Maßstab größer']], 'Aus demselben Grund vermeidet man Handkamera: Jeder Wackler **verrät den Maßstab**.', FOL);
  L('move', 3, 'Nenne 3 passende Kamerabewegungen oder Hilfsmittel.', [it('Slider oder Dolly', 'slider', 'dolly', 'schiene'), it('Tischstativ auf Rollen', 'tischstativ', 'rollen', 'stativ'), it('Push-in (langsam auf das Motiv zu)', 'pushin', 'zufahren', 'ranfahren', 'heranfahren'), it('Seitlicher Tracking Shot', 'tracking', 'seitlich', 'trackingshot', 'mitfahren'), it('Langsamer Reveal', 'reveal', 'enthuell')], 3, 'Das Tischstativ auf Rollen ist die günstige Alternative zum Slider.', FOL, [{ keys: ['handheld', 'handkamera', 'ausderhand'], msg: 'Handkamera **vermeiden**: Wackler verraten den Maßstab.' }]);
  T('move', 2, 'Was ist ein Focus Pull beim Reveal-Shot?', ['Die Schärfe wandert während der Aufnahme:', 'Vordergrund → Figur → Gebäude'],
    [[/schaerf|scharf|fokus/, 'Schärfe'], [/wander|verlager|wechsel|zieh|gezogen|verschieb|verschob|nacheinander|→|->|auf (?:die|das|den)|aender/, 'wandert im Shot']], 'Plane Fokuspunkt und Bewegung vorher. Während einer komplexen Fahrt nicht ständig nachfokussieren.', FOL);

  // ---- Video 6: Licht und GreenScreen ----
  L('light', 3, 'Nenne 3 Regeln für den GreenScreen-Dreh.', [it('Vordergrund und Hintergrund getrennt ausleuchten', 'getrennt', 'separat', 'einzeln', 'extraausleuchten'), it('GreenScreen gleichmäßig ausleuchten', 'gleichmaessig', 'keineschatten', 'ohneschatten', 'keinefalten'), it('Licht auf der Person passend zur Miniatur', 'passend', 'lichtgleich', 'gleicheslicht', 'lichtpass', 'lichtrichtung'), it('Aufnahmewinkel gleich wie bei der Miniatur', 'winkel', 'perspektive', 'aufnahmewinkel', 'kameraposition')], 3, 'Getrennt ausleuchten heißt: eigene Lampen für die Person und eigene für die grüne Fläche.', PDF);
  T('light', 2, 'Wie wirkt gerichtetes Licht von einer Seite?', ['Es wirft lange Schatten.', 'Objekte wirken dadurch größer.'],
    [[/schatten/, 'lange Schatten'], [/gross|groess/, 'wirkt größer']], 'Warmes Seitenlicht wirkt zusätzlich **heroisch**. So erzählt auch das Licht etwas (Storytelling).', PDF);
  T('light', 1, 'Wozu dient eine Lichtkante?', ['Sie trennt das Objekt vom Hintergrund.'],
    [[/hintergrund/, 'Hintergrund'], [/trenn|abheb|separ|loes|hebt/, 'trennt']], 'Die Lampe steht dafür schräg hinter dem Objekt und zeichnet einen hellen Rand.', PDF);
  L('light', 2, 'Welche 2 Lichtfehler verraten eine Miniatur oft?', [it('Falsche Schattenrichtung', 'schatten', 'schattenrichtung'), it('Falsche Glanzlichter', 'glanz', 'glanzlicht', 'highlight', 'reflexion', 'spiegelung')], 2, 'Das Licht muss bei Miniatur und Realaufnahme aus **derselben Richtung** kommen.', PDF);
  T('light', 2, 'Was bedeutet: mehrere Passes filmen?', ['Dieselbe Einstellung mehrmals filmen,', 'z. B. mit verschiedenem Licht.'],
    [[/mehr(?:mals|ere|fach)|oefter|variant|wiederhol|nochmal/, 'mehrmals filmen'], [/licht|leucht|einstellung|fahrt|shot|aufnahme/, 'z. B. mit anderem Licht']], 'Im Compositing (Zusammensetzen der Ebenen) hast du dann mehr Auswahl.', MERK);

  // ---- Audio 1: Schwingung, Welle, Grundton, Obertöne ----
  T('wave', 2, 'Was ist der Unterschied zwischen Schwingung und Welle?', ['Schwingung: regelmäßiges Hin und Her um eine Ruhelage', 'Welle: breitet die Schwingung im Raum aus'],
    { sides: [[/schwingung/, 'Schwingung', [[/hin|her\b|auf und ab|ruhelage|regelmaessig|wiederhol|bewegung/, 'Hin und Her']]], [/wellen?\b/, 'Welle', [[/breit|ausbreit|raum|weiter|transport|wander/, 'breitet sich aus']]]] }, 'Die Luft wandert nicht mit: Es werden nur **Energie und Druckschwankungen** weitergegeben.', STD, ['Schwingung: regelmäßiges Hin und Her um eine Ruhelage', 'Welle: breitet sich im Raum aus']);
  T('wave', 2, 'Wie entsteht Schall?', ['Ein Körper schwingt und drückt die Luft abwechselnd zusammen.', 'Diese Druckschwankungen breiten sich als Welle aus.'],
    [[/schwing|vibr/, 'etwas schwingt'], [/luft|druck|teilchen|medium|molekuel/, 'Luftdruck ändert sich']], 'Beispiele: Gitarrensaite, Stimmbänder, Lautsprechermembran. Im Vakuum gibt es keinen Schall, weil das Medium fehlt.', AUD);
  T('wave', 3, 'Was ist die Frequenz? Nenne auch Einheit und Höreindruck.', ['Schwingungen pro Sekunde', 'Einheit: Hertz (Hz)', 'Höreindruck: Tonhöhe'],
    [[/pro sekunde|in einer sekunde|je sekunde|\/ ?s\b/, 'pro Sekunde'], [/hertz|\bhz\b/, 'Hertz'], [/tonhoehe|hoeher|hoch|tief/, 'Tonhöhe']], 'Hohe Frequenz = hoher Ton, niedrige Frequenz = tiefer Ton.', AUD);
  T('wave', 2, 'Was ist die Amplitude und was hört man davon?', ['Die größte Auslenkung der Schwingung.', 'Höreindruck: Lautstärke'],
    [[/auslenk|ausschlag|hoehe der|staerke|druck|spitze/, 'größte Auslenkung'], [/laut|leise/, 'Lautstärke']], 'Große Amplitude = laut, kleine Amplitude = leise. Die Tonhöhe ändert sich dabei nicht.', AUD);
  T('wave', 2, 'Was ist die Periodendauer? Wie hängt sie mit der Frequenz zusammen?', ['Zeit für eine ganze Schwingung.', 'Je kürzer, desto höher die Frequenz.'],
    [[/zeit|wie lange|sekunden/, 'Zeit'], [/schwingung|zyklus|durchgang/, 'eine ganze Schwingung'], [/hoeher|hohe|groesser|steigt|umgekehrt|kehrwert|niedriger|tiefer|mehr/, 'kurz = hohe Frequenz']], 'Beides beschreibt dasselbe von zwei Seiten: Wer nur kurz für eine Schwingung braucht, schafft viele pro Sekunde.', STD);
  NUM('wave', 2, 'Welchen Frequenzbereich hört ein junger Mensch ungefähr?', [['Von (Hz)', 20], ['Bis (Hz)', 20000]], 'Darunter liegt Infraschall, darüber Ultraschall. Mit dem Alter hört man die hohen Töne schlechter.', STD);
  T('wave', 4, 'Was sind Grundton und Obertöne?', ['Grundton: tiefster Teilton, bestimmt die Tonhöhe', 'Obertöne: höhere Teiltöne, bestimmen die Klangfarbe'],
    { sides: [[/grundt(?:on|oene)/, 'Grundton', [[/tief|tonhoehe|niedrig/, 'tiefster Ton, Tonhöhe']]], [/obert(?:on|oene)/, 'Obertöne', [[/klangfarbe|klang|hoeher|vielfach|darueber/, 'höher, Klangfarbe']]]] }, 'Obertöne sind ganzzahlige Vielfache: Zum Grundton 100 Hz gehören 200 Hz, 300 Hz, 400 Hz und so weiter.', STD);
  T('wave', 2, 'Warum klingen Geige und Trompete beim selben Ton verschieden?', ['Gleicher Grundton, aber verschieden starke Obertöne.', 'Das ergibt eine andere Klangfarbe.'],
    [[/oberto/, 'Obertöne'], [/klangfarbe|stark|staerk|verschieden|anders|andere|unterschied/, 'verschieden stark, andere Klangfarbe']], 'Die Mischung der Obertöne ist wie ein Fingerabdruck des Instruments.', AUD);

  // ---- Audio 2: Schall im Raum ----
  T('room', 3, 'Erkläre Reflexion, Beugung und Absorption.', ['Reflexion: Schall wird zurückgeworfen', 'Beugung: Schall läuft um Hindernisse herum', 'Absorption: Schall wird geschluckt'],
    { sides: [[/reflexion/, 'Reflexion', [[/zurueck|abprall|prallt|reflektiert|geworfen/, 'zurückgeworfen']]], [/beugung/, 'Beugung', [[/herum|hindernis|ecke|um /, 'um Hindernisse herum']]], [/absorption/, 'Absorption', [[/schluck|aufgenommen|aufgesaugt|waerme|gedaempft|daempf|verschluck|absorbiert/, 'wird geschluckt']]]] }, 'Harte, glatte Flächen reflektieren. Weiche, poröse Stoffe absorbieren: Die Schallenergie wird dort zu Wärme.', STD);
  L('room', 3, 'Nenne 3 Dinge, die Schall gut absorbieren.', [it('Vorhänge', 'vorhang', 'vorhaenge', 'stoff', 'molton'), it('Teppich', 'teppich'), it('Akustikschaumstoff', 'schaumstoff', 'noppen', 'schaum', 'akustikpaneel', 'paneel', 'absorber'), it('Polstermöbel', 'polster', 'sofa', 'couch', 'matratze', 'kissen'), it('Mineralwolle', 'mineralwolle', 'steinwolle', 'glaswolle', 'wolle', 'daemmung'), it('Decken', 'decke', 'decken'), it('Menschen (Publikum)', 'mensch', 'publikum', 'personen', 'leute', 'kleidung')], 3, 'Dünne Stoffe schlucken vor allem **hohe** Töne. Für Bässe braucht es dicke Absorber.', STD, [{ keys: ['beton', 'glas', 'fliese', 'fliesen', 'stein', 'metall', 'spiegel'], msg: 'Harte, glatte Flächen **reflektieren** den Schall.' }]);
  T('room', 2, 'Warum hört man Musik hinter einer Hausecke vor allem dumpf?', ['Tiefe Töne haben lange Wellen.', 'Sie werden stark um die Ecke gebeugt, hohe kaum.'],
    [[/tief|bass|baess/, 'tiefe Töne'], [/beug|lange|herum/, 'lange Wellen werden gebeugt']], 'Hohe Töne mit kurzen Wellen werden vom Hindernis abgeschattet. Darum fehlen hinter der Ecke die Höhen.', STD);
  LO('room', 3, 'Nenne die drei Teile eines Schallfeldes im Raum in zeitlicher Reihenfolge.', [it('Direktschall', 'direkt', 'direktschall'), it('Erste Reflexionen', 'erstereflexion', 'erstereflexionen', 'fruehereflexion', 'fruehereflexionen', 'reflexion', 'reflexionen'), it('Nachhall', 'nachhall', 'hall', 'diffusschall')], ['Zuerst', 'Dann', 'Zum Schluss'], 'Der Direktschall nimmt den kürzesten Weg, darum ist er immer der Erste.', STD);
  T('room', 2, 'Was ist Direktschall?', ['Schall auf dem kürzesten Weg von der Quelle zum Ohr,', 'ohne Reflexion.'],
    [[/kuerzest|gerade|ohne (?:umweg|reflexion|eine reflexion)|zuerst|als erst|nicht reflektiert|auf direktem weg|direkt (?:von|zum|ans)/, 'kürzester Weg, ohne Reflexion']], 'Am Direktschall erkennen wir, **aus welcher Richtung** ein Geräusch kommt.', STD);
  T('room', 2, 'Was sind erste Reflexionen und was verraten sie?', ['Schall, der einmal von Wand, Decke oder Boden zurückkommt.', 'Er verrät die Raumgröße.'],
    [[/wand|waend|decke|boden|flaech|zurueck/, 'kommt von Wänden zurück'], [/groesse|gross|klein|raumeindruck/, 'Raumgröße']], 'Sie treffen kurz nach dem Direktschall einzeln ein. Kommen sie spät, wirkt der Raum groß.', STD);
  T('room', 2, 'Was ist Nachhall?', ['Sehr viele dichte Reflexionen,', 'die ineinander übergehen und immer leiser werden.'],
    [[/viel|dicht|mehrfach|reflexion|reflektier/, 'viele Reflexionen'], [/leiser|auskling|abkling|verschwind|abnehm|schwaech/, 'werden leiser']], 'Beim **Echo** hört man die Wiederholung einzeln, beim Nachhall verschwimmt alles.', STD);
  L('room', 2, 'Deine Aufnahme klingt zu hallig. Nenne 2 Gegenmaßnahmen.', [it('Mikrofon näher an die Quelle', 'naeher', 'nah', 'abstand'), it('Raum mit weichen Stoffen dämpfen', 'daempfen', 'vorhang', 'teppich', 'decke', 'decken', 'absorber', 'absorbieren', 'stoff', 'schaumstoff', 'weich'), it('Gerichtetes Mikrofon verwenden (Niere)', 'gerichtet', 'niere', 'richtmikrofon', 'keule', 'richtcharakteristik'), it('Anderen Raum wählen', 'andererraum', 'anderenraum', 'kleinererraum', 'kleinerenraum', 'raumwechsel')], 2, 'Am meisten bringt der kleinere Abstand: Der Direktschall wird lauter, der Nachhall bleibt gleich.', STD);

  // ---- Audio 3: Übertragung und Kabel ----
  ORD('chain', 4, 'Bring den Weg der elektroakustischen Schallübertragung in die richtige Reihenfolge.', ['Schallquelle (z. B. Stimme)', 'Mikrofon', 'Vorverstärker', 'Mischpult oder Recorder', 'Endverstärker', 'Lautsprecher', 'Ohr'], 'Merksatz: **Schall → Strom → Schall**. Das Mikrofon macht Strom daraus, der Lautsprecher wieder Schall.', STD);
  T('chain', 2, 'Was macht ein Mikrofon, was ein Lautsprecher?', ['Mikrofon: wandelt Schall in Strom', 'Lautsprecher: wandelt Strom in Schall'],
    { sides: [[/mikro(?:fon|phon)?e?/, 'Mikrofon', [[/schall.*(?:strom|spannung|elektr|signal)|in (?:strom|spannung|elektr|ein elektr)/, 'Schall → Strom']]], [/lautsprecher/, 'Lautsprecher', [[/(?:strom|spannung|elektr|signal).*(?:schall|schwing|ton)|in (?:schall|schwing|hoerbar)|umgekehrt/, 'Strom → Schall']]]] }, 'Beide sind **Schallwandler** und arbeiten genau umgekehrt.', AUD);
  T('chain', 2, 'Wozu braucht man einen Vorverstärker?', ['Das Mikrofonsignal ist sehr schwach.', 'Er hebt es auf Line-Pegel an.'],
    [[/schwach|leise|klein|gering|niedrig/, 'Signal ist schwach'], [/line|verstaerk|anheb|hebt|lauter/, 'wird verstärkt']], 'Line-Pegel ist der normale Pegel zwischen Geräten. Im Zoom H4n Pro ist der Vorverstärker schon eingebaut.', STD);
  T('chain', 4, 'Was geben Abtastrate und Bittiefe an?', ['Abtastrate: Messungen pro Sekunde (z. B. 48 kHz)', 'Bittiefe: Feinheit der Lautstärkestufen (z. B. 24 Bit)'],
    { sides: [[/abtastrate|samplerate|samplingrate/, 'Abtastrate', [[/pro sekunde|je sekunde|\/ ?s\b|sekunde/, 'Messungen pro Sekunde']]], [/bittiefe|bitrate|bit-tiefe/, 'Bittiefe', [[/laut|stufe|dynami|amplitud|genau|fein/, 'Feinheit der Lautstärke']]]] }, 'Die Abtastrate muss mindestens **doppelt so hoch** sein wie die höchste Frequenz. Darum 44,1 kHz für 20 kHz Hörbereich.', AUD);
  T('chain', 4, 'Vergleiche symmetrische und unsymmetrische Kabel.', ['Symmetrisch: 3 Leiter, störsicher, auch für lange Strecken', 'Unsymmetrisch: 2 Leiter, störanfällig, nur kurz'],
    { sides: [[/\bsymmetrisch\w*/, 'symmetrisch', [[/stoer|lang|drei|\b3\b|ausloesch|weit/, 'störsicher, lang']]], [/\b(?:un|a)symmetrisch\w*/, 'unsymmetrisch', [[/stoer|kurz|zwei|\b2\b|brumm|anfaellig/, 'störanfällig, kurz']]]] }, 'Symmetrisch: XLR und TRS-Klinke. Unsymmetrisch: TS-Klinke (Gitarre) und Cinch.', STD);
  T('chain', 3, 'Wie löscht ein symmetrisches Kabel Störungen aus?', ['Das Signal läuft zweimal, einmal umgedreht.', 'Am Ende wird zurückgedreht: Die Störung hebt sich auf.'],
    [[/zwei|doppelt|2 ?(?:mal|x|leiter|ader)|einmal/, 'Signal läuft zweimal'], [/umgedreht|invert|verpolt|phase|gedreht|gespiegelt|gegen|minus/, 'einmal umgedreht'], [/heb|ausgeloescht|ausloesch|loesch|weg|verschwind|aufgehoben/, 'Störung hebt sich auf']], 'Die Störung trifft beide Leiter gleich. Beim Zurückdrehen steht sie einmal positiv und einmal negativ da, die Summe ist null.', STD);
  L('chain', 3, 'Nenne 3 Audiostecker.', [it('XLR', 'xlr', 'cannon'), it('6,3-mm-Klinke', 'klinke', '63mm', '63klinke', 'grosseklinke', 'trs'), it('3,5-mm-Miniklinke', 'miniklinke', '35mm', '35mmklinke', '35klinke', 'kleineklinke', 'aux'), it('Cinch (RCA)', 'cinch', 'rca', 'chinch'), it('Speakon', 'speakon')], 3, 'XLR: Mikrofone. 6,3-mm-Klinke: Instrumente. Miniklinke: Kopfhörer, Kamera. Cinch: HiFi-Geräte.', STD);
  LO('chain', 3, 'Ordne den XLR-Pins zu: Masse, Hot, Cold.', [it('Masse', 'masse', 'ground', 'schirm', 'gnd', 'erde'), it('Hot (+)', 'hot', 'plus', 'positiv'), it('Cold (−)', 'cold', 'minus', 'negativ')], ['Pin 1', 'Pin 2', 'Pin 3'], 'Hot ist das normale Signal, Cold das umgedrehte. Merkhilfe: X-L-R = e**X**ternal (Masse), **L**ive (Hot), **R**eturn (Cold).', STD);

  // ---- Audio 4: Mikrofone und Richtcharakteristik ----
  T('mic', 2, 'Wie funktioniert ein dynamisches Mikrofon?', ['Die Membran bewegt eine Spule im Magnetfeld.', 'Dadurch entsteht Strom.'],
    [[/spule/, 'Spule'], [/magnet/, 'Magnetfeld']], 'Das Prinzip heißt **Induktion**. Ein Lautsprecher ist genauso gebaut, nur umgekehrt betrieben.', STD);
  T('mic', 2, 'Wie funktioniert ein Kondensatormikrofon?', ['Membran und Gegenplatte bilden einen Kondensator.', 'Der Schall ändert den Abstand und damit die Spannung.'],
    [[/membran|platte|elektrode/, 'Membran und Gegenplatte'], [/abstand|kapazitaet/, 'Abstand ändert sich']], 'Damit das klappt, muss der Kondensator geladen sein. Darum braucht es eine Stromversorgung.', STD);
  T('mic', 4, 'Vergleiche dynamische und Kondensatormikrofone.', ['Dynamisch: robust, für laute Quellen, ohne Phantomspeisung', 'Kondensator: empfindlich, detailreich, braucht 48 V'],
    { sides: [[/dynamisch\w*/, 'dynamisch', [[/robust|unempfindlich|laut|ohne|kein|buehne|live/, 'robust, ohne Strom']]], [/kondensator\w*/, 'Kondensator', [[/phantom|48|strom/, 'braucht Phantomspeisung'], [/empfindlich|detail|fein|genau|studio|klar|hoehen|leise/, 'empfindlich, detailreich']]]] }, 'Dynamisch: Bühne, Gitarrenverstärker, Trommel. Kondensator: Studio, Sprache, leise und feine Klänge.', STD);
  T('mic', 2, 'Was ist Phantomspeisung?', ['48 V Strom über das XLR-Kabel', 'für Kondensatormikrofone'],
    [[/48|strom|spannung|versorg/, '48 V Spannung'], [/kondensator/, 'für Kondensatormikrofone']], 'Sie kommt vom Mischpult oder Recorder. Symmetrisch angeschlossene dynamische Mikrofone stört sie normalerweise nicht.', STD);
  T('mic', 2, 'Was beschreibt die Richtcharakteristik?', ['Wie empfindlich ein Mikrofon', 'für Schall aus verschiedenen Richtungen ist.'],
    [[/richtung|seite|winkel|vorne|woher/, 'Richtungen'], [/empfindlich|aufn|aufnimmt|hoert|stark|gut/, 'wie empfindlich']], 'Dargestellt wird sie im **Polardiagramm**: Je weiter die Kurve außen liegt, desto empfindlicher ist das Mikrofon dort.', STD);
  L('mic', 4, 'Nenne 4 Richtcharakteristiken.', [it('Kugel', 'kugel', 'omni'), it('Niere', 'niere', 'cardioid', 'kardioide'), it('Acht', 'acht', '8', 'figur8', 'achter'), it('Keule', 'keule', 'richtrohr', 'shotgun'), it('Superniere', 'superniere'), it('Hyperniere', 'hyperniere'), it('Breite Niere', 'breiteniere')], 4, 'Von breit nach eng: Kugel, breite Niere, Niere, Superniere, Hyperniere, Keule.', STD);
  T('mic', 3, 'Woher nehmen Kugel, Niere und Acht den Schall auf?', ['Kugel: von allen Seiten', 'Niere: von vorne', 'Acht: von vorne und hinten'],
    { sides: [[/kugel/, 'Kugel', [[/all|ueberall|rundum|jede/, 'alle Seiten']]], [/niere/, 'Niere', [[/vorne|vorn|vorder|front/, 'vorne']]], [/\bacht/, 'Acht', [[/hinten|rueck|beide/, 'vorne und hinten']]]] }, 'Die Niere blendet Schall von **hinten** aus, die Acht Schall von den **Seiten**.', STD);
  T('mic', 2, 'Wofür nimmt man ein Mikrofon mit Keule (Richtrohr)?', ['Für Filmton und Interviews aus etwas Entfernung.', 'Es nimmt fast nur von vorne auf.'],
    [[/film|entfern|distanz|weit|interview|fernseh|dreh|angel|dialog|video/, 'Film, aus Entfernung'], [/vorne|vorn|eng|schmal|gericht|seite|richtung/, 'nur von vorne']], 'Am Filmset hängt es oft an der Tonangel, knapp außerhalb des Bildes.', STD);

  // ---- Audio 5: Zoom H4n Pro ----
  ORD('zoom', 5, 'Zoom H4n Pro: Bring die Schritte einer Stereo-Aufnahme in die richtige Reihenfolge.', ['REC drücken: Aufnahmebereitschaft, Taste blinkt', 'Eingang wählen: MIC, 1 oder 2', 'Pegel mit REC LEVEL einstellen', 'REC nochmals drücken: Aufnahme läuft, Taste leuchtet', 'STOP drücken'], 'Der wichtigste Punkt ist das **zweite** Drücken von REC. Vorher nimmt das Gerät nichts auf.', `${ZOOM}, S. 47`);
  T('zoom', 2, 'Die REC-Taste blinkt. Nimmt das Gerät schon auf?', ['Nein, es ist nur bereit.', 'REC nochmals drücken, dann leuchtet die Taste.'],
    [[/nein|nicht|noch kein|nur bereit|bereitschaft|standby/, 'Nein, nur bereit'], [/nochmal|erneut|zweit|wieder|noch einmal|drueck|2\. ?mal/, 'REC nochmals drücken']], 'Blinkt = Bereitschaft oder Pause. Leuchtet durchgehend und der Counter läuft = Aufnahme.', `${ZOOM}, S. 47`);
  L('zoom', 4, 'Nenne die 4 Betriebsarten des Zoom H4n Pro.', [it('STEREO', 'stereo'), it('4CH', '4channel', '4kanal', '4channels'), it('MTR (Multitrack)', 'mtr', 'multitrack', 'mehrspur'), it('STAMINA', 'stamina')], 4, 'STEREO = normal. 4CH = interne und externe Mikrofone **gleichzeitig**. MTR = Spuren nacheinander aufnehmen. STAMINA = Akku sparen (bis etwa 11 Stunden).', `${ZOOM}, S. 35`);
  NUM('zoom', 2, 'Auf welche zwei Winkel lassen sich die internen XY-Mikrofone drehen?', [['Schmal (Grad)', 90], ['Breit (Grad)', 120]], '90° für eine Quelle in der Mitte, 120° für ein breites Klangbild, zum Beispiel eine Gruppe.', `${ZOOM}, S. 28`);
  T('zoom', 2, 'Welchen Vorteil hat die XY-Anordnung der Mikrofone?', ['Der Schall erreicht beide Mikrofone gleichzeitig.', 'So gibt es keine Phasenauslöschung.'],
    [[/gleichzeitig|phase|ausloesch|zeitversatz|zeitunterschied|laufzeit|selben zeit/, 'gleichzeitig, keine Phasenauslöschung']], 'Phasenauslöschung heißt: Zwei verschobene Wellen heben sich teilweise auf und es klingt dünn.', `${ZOOM}, S. 28`);
  L('zoom', 2, 'Welche 2 Anschlüsse hat der Zoom H4n Pro für externe Mikrofone?', [it('INPUT 1 und 2 (XLR/Klinke)', 'xlr', 'input1', 'input2', 'input12', 'kombibuchse', 'xlrklinke'), it('INPUT MIC (Miniklinke, Rückseite)', 'miniklinke', '35mm', 'inputmic', 'stereomikrofon', 'klinke35', '35mmklinke', 'plugin')], 2, 'INPUT 1/2 liefert auf Wunsch Phantomspeisung. INPUT MIC ist für Stereomikrofone mit Plug-in-Power und geht **nicht gleichzeitig** mit den internen Mikrofonen.', `${ZOOM}, S. 13–14 und 29`);
  ORD('zoom', 4, 'Bring die Schritte für ein externes Kondensatormikrofon in die richtige Reihenfolge.', ['Mikrofon mit XLR-Kabel an INPUT 1 anschließen', 'MENU länger als 2 Sekunden drücken', 'INPUT und dann PHANTOM wählen', '48 V einschalten', 'Taste 1 drücken und Pegel einstellen'], 'Phantomspeisung lässt sich **nicht während** der Aufnahme einschalten. Mit 24 V hält der Akku länger, aber manche Mikrofone laufen damit nicht.', `${ZOOM}, S. 29–30`);
  T('zoom', 2, 'Was ist Clipping und was machst du dagegen?', ['Der Pegel erreicht 0 dB, der Ton verzerrt.', 'REC LEVEL senken.'],
    [[/verzerr|uebersteuer|0 ?db|abgeschnitt|zu laut/, 'Verzerrung ab 0 dB'], [/senk|runter|niedrig|reduz|zurueck|verringer|leiser|weniger/, 'Pegel senken']], 'Am Zoom **blinkt** dann die Taste des Eingangs. Clipping lässt sich später kaum reparieren, darum etwas Reserve lassen.', `${ZOOM}, S. 21`);
  T('zoom', 2, 'Wozu dient LO CUT?', ['Filtert tiefe Frequenzen weg,', 'gegen Wind- und Poppgeräusche.'],
    [[/wind|popp|rumpel|trittschall|stoergeraeusch/, 'gegen Wind und Popp'], [/tief|bass|baess/, 'tiefe Frequenzen']], 'Die Einsatzfrequenz ist von 80 bis 237 Hz wählbar. Bei tiefen Stimmen nicht zu hoch einstellen.', `${ZOOM}, S. 66`);
  T('zoom', 4, 'Vergleiche WAV und MP3.', ['WAV: unkomprimiert, beste Qualität, große Datei', 'MP3: komprimiert, schlechtere Qualität, kleine Datei'],
    { sides: [[/\bwav\b/, 'WAV', [[/unkomprimiert|nicht komprimiert|ohne kompression|beste|bessere|hohe|gute|gross/, 'unkomprimiert, bessere Qualität']]], [/\bmp3\b/, 'MP3', [[/\bkomprimiert|kompression|klein|schlecht|weniger|verlust/, 'komprimiert, kleiner']]]] }, 'Das Format muss **vor** der Aufnahme gewählt werden. Für Film üblich: WAV, 48 kHz, 24 Bit.', `${ZOOM}, S. 49`);

  // ---- Audio 6: Adobe Audition ----
  T('edit', 4, 'Vergleiche Wellenform-Editor und Multitrack-Editor in Audition.', ['Wellenform: eine Datei, ändert das Original (destruktiv)', 'Multitrack: mehrere Spuren, Original bleibt (nicht destruktiv)'],
    { sides: [[/wellenform\w*(?:-editor)?|waveform/, 'Wellenform', [[/eine|einzeln|destruktiv|zerstoer|dauerhaft|original|aendert/, 'eine Datei, destruktiv']]], [/multitrack\w*(?:-editor)?|mehrspur\w*/, 'Multitrack', [[/mehrere|viele|spuren|mix|misch|nicht destruktiv|nicht zerstoer/, 'mehrere Spuren, nicht destruktiv']]]] }, 'Wechseln kannst du per **Doppelklick** auf einen Clip im Multitrack: Er öffnet sich im Wellenform-Editor.', AUD);
  ORD('edit', 4, 'Bring die Schritte der Rauschminderung in die richtige Reihenfolge.', ['Stelle markieren, an der nur Rauschen ist', 'Geräuschmuster speichern', 'Den ganzen Bereich markieren, der entrauscht werden soll', 'Effekt Rauschminderung öffnen', 'Stärke einstellen und anwenden'], 'Die Stelle muss mindestens eine halbe Sekunde lang sein. Nimm darum vor jeder Aufnahme ein paar Sekunden **Stille im Raum** auf. Zu viel Rauschminderung klingt blechern.', AUD);
  T('edit', 2, 'Was macht Normalisieren?', ['Es hebt die ganze Datei gleichmäßig an,', 'bis die lauteste Stelle den Zielwert erreicht.'],
    [[/laut|spitz|pegel|maxim|lauteste/, 'lauteste Stelle erreicht den Zielwert'], [/gleich|ganz|gesamt|verstaerk|anheb|heb|alles/, 'gleichmäßig anheben']], 'Auch leises **Rauschen** wird mit angehoben. Die Unterschiede zwischen laut und leise bleiben gleich.', AUD);
  T('edit', 2, 'Wozu verwendet man Fade-in und Fade-out?', ['Der Ton wird langsam lauter oder leiser.', 'So gibt es keine harten Schnitte und Knackser.'],
    [[/langsam|allmaehlich|weich|sanft|lauter|leiser|ein- und aus|einblend|ausblend/, 'langsam lauter oder leiser']], 'Überlappen sich zwei Clips, entsteht eine Überblendung (Crossfade).', AUD);
  T('edit', 2, 'Was steckt in einer Session-Datei (.sesx)?', ['Nur Verweise auf die Audiodateien und alle Einstellungen,', 'kein Ton.'],
    [[/verweis|link|verknuepf|pfad|einstellung|anordnung|spuren/, 'Verweise und Einstellungen'], [/kein|nicht|nur|ohne/, 'kein Ton enthalten']], 'Darum immer den **ganzen Ordner** mit den Audiodateien weitergeben, nicht nur die Session.', AUD);
  T('edit', 3, 'Wie bekommst du aus der Session eine fertige Datei? Welches Format wofür?', ['Exportieren als Multitrack-Abmischung', 'WAV: zum Weiterarbeiten', 'MP3: fürs Internet'],
    [[/export|abmisch|mixdown/, 'Exportieren'], [/wav/, 'WAV'], [/mp3/, 'MP3']], 'Menü: Datei > Exportieren > Multitrack-Abmischung. Eine MP3 nicht mehrmals neu speichern, jedes Mal geht Qualität verloren.', AUD);
  L('edit', 3, 'Nenne 3 Effekte in Audition und ihren Zweck.', [it('Rauschminderung (Rauschen entfernen)', 'rauschminderung', 'rauschen', 'entrauschen', 'rauschverminderung'), it('Equalizer (Höhen und Bässe anpassen)', 'equalizer', 'equaliser', 'parametrisch', 'eq'), it('DeEsser (scharfe S-Laute mildern)', 'deesser', 'slaute', 'zischen'), it('Kompressor (Lautstärke ausgleichen)', 'kompressor', 'dynamikverarbeitung', 'compressor', 'dynamik'), it('Normalisieren (Spitzenpegel festlegen)', 'normalisieren', 'normalisierung'), it('Hall (Raum dazugeben)', 'nachhall', 'hall', 'reverb'), it('Klickentferner (Knackser entfernen)', 'klickentfern', 'klick', 'knack'), it('Verzögerung (Echo)', 'verzoegerung', 'delay', 'echo')], 3, 'Übliche Reihenfolge bei Sprache: zuerst Rauschen weg, dann Equalizer, dann Kompressor, am Schluss normalisieren.', AUD);

  const QBY = Object.fromEntries(Q.map(q => [q.n, q]));
  const ptsText = p => `${p} ${p === 1 ? 'Punkt' : 'Punkte'}`;
  const shortAnswer = q => `**Testantwort:**\n${q.a.map((line, i) => `${q.kind === 'order' ? `${i + 1}.` : '–'} ${line}`).join('\n')}`;
  // Short test answer first, then the reason, then where it comes from.
  const solutionOf = (q, withShort = true) => [...(withShort ? [shortAnswer(q)] : []), ...(q.more?.length ? [`Auch richtig: ${q.more.join(', ')}.`] : []), q.why, `Quelle: ${q.src}.`];
  const gradedAnswer = q => q.kind === 'text' ? { type: 'komdText', ...q.rule } : q.answer();
  const selfAnswer = q => q.kind === 'text' ? { type: 'selfcheck', model: shortAnswer(q), checklist: q.check } : q.answer();
  const questionTask = (q, answer) => ({ kicker: `${q.label} · ${ptsText(q.p)}`, ask: q.q, answer, solution: solutionOf(q, answer.type !== 'selfcheck') });

  // ================= Practice generators =================
  const clozeGen = (topic, label, texts) => gen(`${topic}-cloze`, topic, label, 1, 1, 1, r => { const [kicker, text, take] = r.pick(texts); return { kicker, ask: 'Ergänze die Lücken.', answer: cloze(r, text), solution: [fill(text)], ...(take ? { takeaway: take } : {}) }; });
  const tfGen = (topic, facts) => gen(`${topic}-tf`, topic, 'Richtig oder falsch', 1, 2, 2, r => {
    // Always two true and two false statements at most, so guessing one side never works.
    const yes = r.sample(facts.filter(f => f[1]), 2), no = r.sample(facts.filter(f => !f[1]), 2), list = r.shuffle([...yes, ...no]);
    return { kicker: 'Verständnis', ask: 'Richtig oder falsch?', answer: { type: 'tf', items: list.map(([text, truth, why]) => ({ text, truth, why })) }, solution: list.map(([t, y, w]) => `${y ? '**Richtig:**' : '**Falsch:**'} ${t} ${w}`) };
  });
  const sortGen = (topic, label, sets) => gen(`${topic}-sort`, topic, label, 2, 3, 3, r => {
    const { ask, cats, rows, take } = r.pick(sets), list = r.sample(rows, Math.min(5, rows.length));
    return { kicker: label, ask, answer: fieldsOf(list.map(([text, cat], i) => selSame(`a${i}`, text, cats, cat))), solution: list.map(([t, c, w]) => `${t}: **${c}**${w ? `. ${w}` : ''}`), ...(take ? { takeaway: take } : {}) };
  });
  const caseGen = (topic, cases) => gen(`${topic}-case`, topic, 'Situationen am Set', 2, 3, 4, r => { const [lead, ask, right, wrong, why] = r.pick(cases); return { kicker: 'Situation', lead, ask, answer: mc(r, right, wrong), solution: [`**${right}**`, why] }; });
  const saGen = topic => gen(`${topic}-sa`, topic, 'SA-Fragen', 3, 3, 99, r => { const q = r.pick(Q.filter(x => x.topic === topic)); return questionTask(q, selfAnswer(q)); });
  const dec = (n, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('de-DE', { maximumFractionDigits: d });

  // ---- Video ----
  clozeGen('mini', 'Miniaturen: Grundlagen', [
    ['Miniatur', 'Eine Miniatur ist ein Nachbau, der [kleiner als das Original|größer als das Original|genau so groß wie das Original] ist. Alle Teile haben [denselben Maßstab|verschiedene Maßstäbe].'],
    ['Maßstab', 'Je **größer** die Miniatur, desto [einfacher|schwieriger] ist das Matching, aber desto [schwieriger|einfacher] ist sie zu bauen und zu filmen.'],
    ['Matching', 'Beim Matching müssen [Kameraposition und Brennweite|Ton und Musik], [Licht|Dateiname] und [Schärfentiefe|Schnittgeschwindigkeit] zusammenpassen.'],
  ]);
  tfGen('mini', [
    ['Eine Miniatur muss winzig sein.', false, 'Sie muss nur kleiner als das Original sein.'],
    ['Wasser und Feuer sind für Miniaturen gut geeignet.', false, 'Tropfen und Flammen wirken zu groß.'],
    ['Alle Gegenstände einer Szene haben dieselbe Skalierung.', true, 'Sonst stimmen die Größenverhältnisse nicht.'],
    ['Auch Oberflächen und Maserungen müssen zum Maßstab passen.', true, 'Grobe Strukturen verraten das Modell.'],
    ['Seit es 3D-Animation gibt, verwendet niemand mehr Miniaturen.', false, 'Sie werden wegen ihres Realismus noch immer verwendet.'],
    ['1:12 ist ein größeres Modell als 1:35.', true, 'Bei 1:12 ist das Modell nur 12-mal kleiner als das Original.'],
    ['Beim Matching ist nur die Farbe wichtig.', false, 'Kameraposition, Brennweite, Licht, Kontrast und Schärfentiefe gehören dazu.'],
  ]);
  gen('mini-scale', 'mini', 'Maßstab umrechnen', 2, 3, 3, (r, st) => {
    const s = r.pick([12, 18, 35]);
    if (st === 2) { const cm = r.pick([2, 3, 5, 10]); return { kicker: 'Maßstab', lead: `Ein Modell im Maßstab 1:${s} ist ${cm} cm hoch.`, ask: 'Wie hoch ist das Original in cm?', answer: numbers([['Original in cm', cm * s]]), hints: [`1:${s} heißt: Das Original ist ${s}-mal so groß.`], solution: [`${cm} · ${s} = **${cm * s} cm**`] }; }
    const real = r.pick([180, 360, 420, 900]), v = real / s;
    return { kicker: 'Maßstab', lead: `Etwas ist in echt ${real} cm groß. Du baust es im Maßstab 1:${s}.`, ask: 'Wie groß wird das Modell in cm (auf eine Kommastelle)?', answer: numbers([['Modell in cm', Math.round(v * 10) / 10, 0.051]]), hints: ['Original durch die Maßstabszahl teilen.'], solution: [`${real} ÷ ${s} = **${dec(v, 1)} cm**`] };
  });
  caseGen('mini', [
    ['Du stellst vor ein Haus im Maßstab 1:35 ein Auto im Maßstab 1:18.', 'Was passiert?', 'Das Auto wirkt viel zu groß für das Haus', ['Das Haus wirkt viel zu groß für das Auto', 'Nichts, beide sind Modelle', 'Das Bild wird unscharf'], '1:18 ist fast doppelt so groß wie 1:35. Alle Teile brauchen denselben Maßstab.'],
    ['Person und Miniatur-Stadt sind zusammengesetzt. Der Schatten der Person fällt nach links, der Schatten der Häuser nach rechts.', 'Welcher Fehler ist das?', 'Das Licht matcht nicht', ['Die Bildrate matcht nicht', 'Der Maßstab ist falsch', 'Der Weißabgleich fehlt'], 'Falsche Schattenrichtung verrät die Miniatur oft.'],
    ['Du willst eine Überschwemmung zeigen und nur eine Miniatur verwenden.', 'Was ist das Problem?', 'Wassertropfen lassen sich nicht verkleinern', ['Wasser ist zu dunkel für f/14', 'Wasser hat keine Parallaxe', 'Wasser braucht 25 fps'], 'Das Größenverhältnis stimmt nicht. Darum Wasser und Feuer vermeiden.'],
  ]);
  saGen('mini');

  clozeGen('probe', 'Probe Lens: Daten', [
    ['Laowa Probe Lens', 'Die Probe Lens hat eine Brennweite von [24 mm|50 mm|100 mm] und beginnt bei Blende [f/14|f/2,8|f/5,6]. Fokussiert wird [manuell|mit Autofokus].'],
    ['Probe Lens und Makro', 'Klassische Makros haben eher [50–100 mm|14–24 mm] und damit ein [enges|weites] Sichtfeld. Die Probe Lens hat ein [weites|enges] Sichtfeld.'],
    ['Blende', 'f/14 ergibt eine [größere|kleinere] Schärfentiefe als f/2,8, lässt aber [weniger|mehr] Licht durch.'],
  ]);
  tfGen('probe', [
    ['Die Probe Lens hat einen schnellen Autofokus.', false, 'Sie wird nur manuell fokussiert.'],
    ['An der Spitze der Probe Lens sitzt ein LED-Licht.', true, 'Es hellt das Motiv direkt vor der Linse auf.'],
    ['Die Probe Lens verbindet Weitwinkel und Makro.', true, '24 mm und Makro bis 2:1. So sieht man Motiv und Umgebung zugleich.'],
    ['f/14 ist lichtstärker als f/2,8.', false, 'Eine größere Blendenzahl bedeutet eine kleinere Öffnung und weniger Licht.'],
    ['Durch den langen Tubus kann man durch Miniaturen hindurchfahren.', true, 'Die Frontlinse hat nur etwa 8 mm Durchmesser.'],
    ['Die Bug-Eye-Perspektive zeigt das Modell von weit oben.', false, 'Die Frontlinse ist auf Figurenhöhe.'],
    ['Die Probe Lens eignet sich auch für ungewöhnliche Produktaufnahmen.', true, 'Auch für Detailshots ist sie geeignet.'],
  ]);
  sortGen('probe', 'Makro oder Probe Lens', [{ ask: 'Zu welchem Objektiv passt das?', cats: ['Klassisches Makro', 'Probe Lens'], rows: [['50–100 mm Brennweite', 'Klassisches Makro'], ['24 mm Brennweite', 'Probe Lens'], ['offenste Blende f/2,8', 'Klassisches Makro'], ['offenste Blende f/14', 'Probe Lens'], ['sehr geringe Schärfentiefe', 'Klassisches Makro'], ['langer, dünner Tubus', 'Probe Lens'], ['enges Sichtfeld', 'Klassisches Makro'], ['weites Sichtfeld', 'Probe Lens']] }]);
  caseGen('probe', [
    ['Du willst durch das offene Tor einer Modellburg fahren.', 'Warum nimmst du die Probe Lens?', 'Der dünne Tubus passt durch das Tor', ['Sie hat den schnellsten Autofokus', 'Sie ist besonders lichtstark', 'Sie vergrößert das Tor'], 'Fahrten durch Türen und Tunnel sind typische Probe-Lens-Shots.'],
    ['Mit der Probe Lens ist dein Bild trotz Raumlicht fast schwarz.', 'Woran liegt das?', 'f/14 lässt nur wenig Licht durch', ['Der Tubus ist zu kurz', '24 mm ist zu weitwinkelig', 'Der Weißabgleich ist falsch'], 'Lösung: kräftige LED-Flächenleuchten verwenden oder das Licht näher stellen.'],
    ['Figur und Haus dahinter sollen beide gut erkennbar sein.', 'Was hilft dabei?', 'Kleine Blendenöffnung wie f/14', ['Offene Blende wie f/2,8', 'Höhere Bildrate', 'Automatischer Weißabgleich'], 'Kleine Öffnung = große Schärfentiefe.'],
  ]);
  saGen('probe');

  clozeGen('cam', 'Kamera-Einstellungen', [
    ['Basis-Setup', 'Standard sind [25 fps|30 fps|60 fps] mit einer Verschlusszeit von [1/50 s|1/25 s|1/200 s]. Die Belichtung wird [komplett manuell|automatisch] eingestellt.'],
    ['ISO', 'Empfohlen ist ISO [800|100|6400], aber nicht über [1600|400|12800]. Ist es zu dunkel, dann lieber [mehr Licht|mehr ISO].'],
    ['Expose to the right', 'Bei Log-Profilen belichtet man [1–1,5 Blendenstufen heller|1–1,5 Blendenstufen dunkler|genau neutral]. Beim Filmen hilft eine [LUT|MP3] als Vorschau.', 'Expose to the right: Das Histogramm rückt nach rechts, also heller. So rauschen die dunklen Stellen weniger.'],
  ]);
  tfGen('cam', [
    ['Bei 25 fps verwendet man 1/50 s.', true, 'Verschlusszeit = doppelte Bildrate.'],
    ['Der Weißabgleich bleibt am besten auf Automatik.', false, 'Manuell, sonst ändern sich die Farben zwischen den Shots.'],
    ['Am Stativ oder Slider schaltet man die Bildstabilisierung aus.', true, 'So steht es im Basis-Setup.'],
    ['Ist das Bild zu dunkel, stellt man zuerst ISO 6400 ein.', false, 'Zuerst mehr Licht. ISO über 1600 vermeiden.'],
    ['50 fps brauchen mehr Licht als 25 fps.', true, 'Die Verschlusszeit ist mit 1/100 s nur halb so lang.'],
    ['S-Log2 und HLG3 verkleinern den Dynamikumfang.', false, 'Sie maximieren ihn.'],
    ['Eine LUT zeigt beim Filmen, wie das fertige Bild etwa aussieht.', true, 'Das Log-Bild selbst wirkt flau.'],
  ]);
  gen('cam-shutter', 'cam', 'Verschlusszeit', 2, 3, 3, (r, st) => {
    const fps = r.pick([24, 25, 30, 50, 60, 100]);
    if (st === 2) return { kicker: 'Verschlusszeit', lead: `Du filmst mit ${fps} fps.`, ask: 'Welche Verschlusszeit passt? Gib den Nenner an: 1/…', answer: numbers([['1 / …', fps * 2]]), hints: ['Verschlusszeit = doppelte Bildrate.'], solution: [`${fps} · 2 = ${fps * 2} → **1/${fps * 2} s**`] };
    const slow = r.pick([50, 100]);
    return { kicker: 'Zeitlupe', lead: `Du filmst mit ${slow} fps. Die Timeline hat 25 fps und soll jedes Bild zeigen.`, ask: 'Auf wie viel Prozent stellst du die Geschwindigkeit? Welcher Nenner gilt für die Verschlusszeit?', answer: numbers([['Geschwindigkeit in %', 2500 / slow], ['Verschlusszeit 1 / …', slow * 2]]), hints: ['Timeline-fps geteilt durch Aufnahme-fps.'], solution: [`25 ÷ ${slow} = **${2500 / slow} %**`, `${slow} · 2 = ${slow * 2} → **1/${slow * 2} s**`] };
  });
  caseGen('cam', [
    ['Shot 1 ist bläulich, Shot 2 orange, obwohl das Licht gleich war.', 'Was war falsch eingestellt?', 'Weißabgleich auf Automatik', ['Bildrate auf 25 fps', 'Blende auf f/14', 'Fokus auf manuell'], 'Manueller Weißabgleich hält die Farben zwischen den Shots konstant.'],
    ['Deine Aufnahme rauscht stark. ISO steht auf 6400.', 'Was ist die beste Lösung?', 'ISO senken und mehr Licht setzen', ['ISO noch höher stellen', 'Autofokus einschalten', 'Bildrate verdoppeln'], 'Zielkorridor ist ISO 800–1600. Lieber Licht erhöhen.'],
    ['Du filmst zum ersten Mal eine Miniatur und willst danach nicht viel Farbkorrektur machen.', 'Welches Picture Profile empfehlen die Folien?', 'PP Off', ['S-Log2', 'HLG3', 'Automatik mit LUT'], 'PP Off gilt als Einstieg. S-Log2 und HLG3 bringen mehr Dynamik, brauchen aber Nachbearbeitung.'],
  ]);
  saGen('cam');

  clozeGen('depth', 'Tiefe im Bild', [
    ['Kamerahöhe', 'Die Frontlinse ist etwa [2–5 cm|30 cm|1 m] über dem Boden, also auf [Augenhöhe der Figur|Augenhöhe der Kamerafrau]. Aus 30 cm wirkt es schnell wie [ein Modell|die Realität].'],
    ['Parallaxe', 'Bei einer Kamerafahrt wandern **nahe** Dinge [schneller|langsamer] durchs Bild als entfernte. Dadurch entsteht [räumliche Tiefe|Bildrauschen].'],
    ['Tiefenebenen', 'Vordergrund: [3–8 cm|50+ cm|1 m], Figur oder Auto: [15–30 cm|3–8 cm], Hintergrund: [50+ cm|3–8 cm].'],
  ]);
  tfGen('depth', [
    ['Aus 30 cm Höhe wirkt eine Miniatur am realistischsten.', false, 'Aus 3 cm, weil das der Höhe der Figur entspricht.'],
    ['Ein Zaun ganz nah vor der Linse gibt dem Bild mehr Tiefe.', true, 'Er bildet die vorderste Tiefenebene.'],
    ['Bei Parallaxe bewegen sich nahe und ferne Dinge gleich schnell.', false, 'Nahe Dinge wandern schneller durchs Bild.'],
    ['Eine helle Stelle im Vordergrund kann den Blick lenken.', true, 'Das Auge schaut zuerst dorthin.'],
    ['Ein Shot braucht nur den Hintergrund, der Rest lenkt ab.', false, 'Vorder-, Mittel- und Hintergrund geben Tiefe.'],
    ['Eine 5 cm hohe Figur filmt man oft aus 3–5 cm Höhe.', true, 'Das ist ihre Augenhöhe.'],
  ]);
  sortGen('depth', 'Ebenen zuordnen', [{ ask: 'In welche Tiefenebene gehört das?', cats: ['Vordergrund', 'Mittelgrund', 'Hintergrund'], rows: [['Grashalme 5 cm vor der Linse', 'Vordergrund'], ['Zaunlatte 3 cm vor der Linse', 'Vordergrund'], ['Figur in 20 cm Entfernung', 'Mittelgrund'], ['Modellauto in 25 cm Entfernung', 'Mittelgrund'], ['Hausfassade in 60 cm Entfernung', 'Hintergrund'], ['Gemalter Himmel in 1 m Entfernung', 'Hintergrund']], take: 'A: 3–8 cm, B: 15–30 cm, C: ab 50 cm.' }]);
  caseGen('depth', [
    ['Alle sagen, dein Shot sieht „wie Spielzeug“ aus. Die Kamera steht 30 cm hoch und schaut schräg hinunter.', 'Was änderst du zuerst?', 'Kamera auf Figurenhöhe bringen', ['Bildrate auf 60 fps stellen', 'Hintergrund weglassen', 'ISO erhöhen'], 'Perspektive auf Figurenhöhe wirkt deutlich realistischer.'],
    ['Deine Kamerafahrt wirkt flach, obwohl die Kamera sich bewegt.', 'Was fehlt wahrscheinlich?', 'Ein Objekt im nahen Vordergrund', ['Ein anderes Picture Profile', 'Eine höhere Auflösung', 'Ein Autofokus'], 'Erst mit nahen und fernen Ebenen sieht man Parallaxe.'],
  ]);
  saGen('depth');

  clozeGen('move', 'Fokus und Fahrt', [
    ['Kamerafahrt', 'Bei Miniaturen fährt die Kamera [extrem langsam|möglichst schnell]. Ein Shot von 5 Sekunden braucht nur etwa [20–40 cm|2–4 m|1–2 cm] Weg.'],
    ['Fokus', 'Fokussiert wird [manuell|mit Autofokus] auf das wichtigste Motiv. Geprüft wird mit dem [Focus Magnifier|Weißabgleich]. Focus Peaking ist nur [eine Orientierung|der genaue Beweis].'],
    ['Focus Pull', 'Beim Reveal-Shot wandert die Schärfe vom [Vordergrund|Gebäude] über die Figur zum [Gebäude|Vordergrund].'],
  ]);
  tfGen('move', [
    ['Handkamera macht Miniaturen realistischer.', false, 'Wackler verraten den Maßstab.'],
    ['5 cm Fahrt können wie mehrere Meter wirken.', true, 'Die Bewegung ist im Verhältnis zur Modellwelt groß.'],
    ['Focus Peaking reicht zum genauen Scharfstellen.', false, 'Es ist nur eine Orientierung. Genau geht es mit dem Focus Magnifier.'],
    ['Vor der Aufnahme macht man eine Probefahrt.', true, 'So sieht man, ob das Motiv im entscheidenden Moment scharf ist.'],
    ['Ein Tischstativ auf Rollen kann einen Slider ersetzen.', true, 'Es ist die günstige Alternative.'],
    ['Während einer schwierigen Fahrt soll man ständig nachfokussieren.', false, 'Zuerst Fokuspunkt und Bewegung planen.'],
  ]);
  gen('move-scale', 'move', 'Wie weit wirkt die Fahrt?', 2, 3, 3, (r, st) => {
    const s = r.pick([12, 18, 35]), cm = r.pick(st === 2 ? [10, 20] : [5, 25, 30, 40]), m = cm * s / 100;
    return { kicker: 'Kamerafahrt', lead: `Die Kamera fährt ${cm} cm durch eine Miniatur im Maßstab 1:${s}.`, ask: 'Wie vielen Metern entspricht das in echt?', answer: numbers([['Meter in echt', m, 0.051]]), hints: [`${cm} cm mal ${s}, dann durch 100.`], solution: [`${cm} · ${s} = ${cm * s} cm = **${dec(m)} m**`], takeaway: 'Darum wirkt schon eine kurze Fahrt schnell.' };
  });
  caseGen('move', [
    ['Die Figur ist am Start scharf, am Ende der Fahrt unscharf.', 'Welcher Schritt hat gefehlt?', 'Probefahrt mit Schärfekontrolle', ['Weißabgleich', 'LUT laden', 'GreenScreen ausleuchten'], 'Zuerst Probefahrt, dann prüfen, erst danach aufnehmen.'],
    ['Deine Fahrt wirkt, als würde ein Riese mit der Kamera laufen.', 'Was ist die Ursache?', 'Zu schnelle oder wackelige Bewegung', ['Zu viel Schärfentiefe', 'Zu niedrige ISO', 'Zu langer Tubus'], 'Extrem langsam und mit Slider oder Rollen fahren.'],
  ]);
  saGen('move');

  clozeGen('light', 'Licht und GreenScreen', [
    ['GreenScreen', 'Person und GreenScreen werden [getrennt|mit derselben Lampe] ausgeleuchtet. Die grüne Fläche soll möglichst [gleichmäßig|kontrastreich] hell sein.'],
    ['Seitenlicht', 'Gerichtetes Licht von einer Seite macht [lange|keine] Schatten. Dadurch wirken Objekte [größer|kleiner].'],
    ['Lichtkante', 'Eine Lichtkante trennt das Objekt vom [Hintergrund|Vordergrund]. Warmes Seitenlicht wirkt [heroisch|traurig].'],
  ]);
  tfGen('light', [
    ['Falten im GreenScreen sind egal.', false, 'Sie machen Schatten, die Fläche soll gleichmäßig sein.'],
    ['Der Aufnahmewinkel der Person muss zur Miniatur passen.', true, 'Sonst stimmt die Perspektive nicht.'],
    ['Licht direkt von vorne lässt Miniaturen am größten wirken.', false, 'Seitliches, gerichtetes Licht mit langen Schatten.'],
    ['Mehrere Passes geben mehr Auswahl beim Zusammensetzen.', true, 'Zum Beispiel mit verschiedenen Ausleuchtungen.'],
    ['Falsche Glanzlichter können eine Miniatur verraten.', true, 'Ebenso falsche Schatten.'],
    ['Für f/14 reicht eine normale Schreibtischlampe immer aus.', false, 'Empfohlen sind kräftige LED-Flächenleuchten.'],
  ]);
  sortGen('light', 'Licht und Wirkung', [{ ask: 'Welche Wirkung hat das Licht?', cats: ['Objekt wirkt größer', 'Trennt vom Hintergrund', 'Wirkt heroisch', 'Lenkt den Blick'], rows: [['Gerichtetes Licht mit langen Schatten', 'Objekt wirkt größer'], ['Heller Rand um die Figur', 'Trennt vom Hintergrund'], ['Warmes Licht von der Seite', 'Wirkt heroisch'], ['Eine Stelle heller als der Rest', 'Lenkt den Blick']] }]);
  caseGen('light', [
    ['Beim Keying bleibt rund um die Person ein fleckiger grüner Rest.', 'Was war das Problem?', 'GreenScreen ungleichmäßig ausgeleuchtet', ['Zu viele Passes gefilmt', 'Zu langsame Kamerafahrt', 'Zu kleiner Maßstab'], 'Keying heißt: Grün wird durchsichtig gemacht. Das klappt nur bei gleichmäßigem Grün.'],
    ['In der Miniatur kommt die Sonne von rechts. Jetzt filmst du die Person vor Grün.', 'Wie leuchtest du sie aus?', 'Ebenfalls von rechts', ['Von links, als Ausgleich', 'Gleichmäßig von vorne', 'Nur mit dem Licht vom GreenScreen'], 'Das Licht muss zur Miniatur passen.'],
  ]);
  saGen('light');

  // ---- Audio ----
  clozeGen('wave', 'Schwingung und Welle', [
    ['Frequenz', 'Die Frequenz sagt, wie viele Schwingungen es [pro Sekunde|pro Meter|pro Minute] gibt. Einheit: [Hertz|Dezibel|Volt]. Man hört sie als [Tonhöhe|Lautstärke].'],
    ['Amplitude', 'Die Amplitude ist die [größte Auslenkung|Dauer] der Schwingung. Man hört sie als [Lautstärke|Tonhöhe].'],
    ['Periodendauer', 'Die Periodendauer ist die Zeit für [eine|hundert] ganze Schwingung. Wird sie kürzer, dann wird die Frequenz [höher|tiefer].'],
    ['Grundton und Obertöne', 'Der [Grundton|Oberton] bestimmt die Tonhöhe. Die [Obertöne|Grundtöne] bestimmen die [Klangfarbe|Lautstärke].'],
  ]);
  tfGen('wave', [
    ['Ein lauter Ton hat immer eine höhere Frequenz.', false, 'Lautstärke = Amplitude, Tonhöhe = Frequenz.'],
    ['Bei einer Schallwelle fliegen die Luftteilchen bis zum Ohr.', false, 'Sie schwingen nur hin und her. Die Welle wandert weiter.'],
    ['Tiefe Töne haben lange Wellen.', true, 'Hohe Töne haben kurze Wellen.'],
    ['Im Weltall hört man Explosionen nicht.', true, 'Im Vakuum fehlt das Medium.'],
    ['Obertöne sind ganzzahlige Vielfache des Grundtons.', true, 'Zu 100 Hz gehören 200, 300, 400 Hz.'],
    ['Ohne Obertöne klingen alle Instrumente noch verschiedener.', false, 'Ohne Obertöne bleibt ein reiner Sinuston, dann klingt alles ähnlich.'],
    ['Kurze Periodendauer bedeutet hohe Frequenz.', true, 'Dann passen mehr Schwingungen in eine Sekunde.'],
  ]);
  sortGen('wave', 'Begriff und Wirkung', [
    { ask: 'Was ändert sich?', cats: ['Frequenz', 'Amplitude', 'Obertöne'], rows: [['Du drehst die Musik lauter', 'Amplitude'], ['Du singst einen höheren Ton', 'Frequenz'], ['Geige statt Flöte, gleicher Ton', 'Obertöne'], ['Du flüsterst statt zu sprechen, der Ton wird leiser', 'Amplitude'], ['Die Gitarrensaite wird straffer gespannt', 'Frequenz'], ['Der Equalizer dämpft die Höhen, der Klang wird dumpf', 'Obertöne']], take: 'Frequenz = Tonhöhe, Amplitude = Lautstärke, Obertöne = Klangfarbe.' },
  ]);
  // Two waves as a picture: which one is higher, which one is louder?
  gen('wave-fig', 'wave', 'Wellen vergleichen', 1, 2, 3, (r, st) => {
    const f = r.shuffle([2, 5]), a = r.shuffle([0.45, 1]), pitch = r.chance(0.5), right = pitch ? (f[0] > f[1] ? 'A' : 'B') : (a[0] > a[1] ? 'A' : 'B');
    const figure = { kind: 'waves', a: { f: f[0], a: a[0] }, b: { f: f[1], a: a[1] } };
    if (st === 1) return { kicker: 'Wellenform lesen', figure, ask: pitch ? 'Welcher Ton ist höher?' : 'Welcher Ton ist lauter?', answer: mc(r, `Ton ${right}`, [`Ton ${right === 'A' ? 'B' : 'A'}`, 'Beide gleich']), solution: [pitch ? `**Ton ${right}**: mehr Schwingungen in derselben Zeit, also höhere Frequenz.` : `**Ton ${right}**: größerer Ausschlag, also größere Amplitude.`] };
    const hi = f[0] > f[1] ? 'Ton A' : 'Ton B', loud = a[0] > a[1] ? 'Ton A' : 'Ton B', long = f[0] < f[1] ? 'Ton A' : 'Ton B', opts = ['Ton A', 'Ton B'];
    return { kicker: 'Wellenform lesen', figure, ask: 'Welcher Ton ist es?', answer: fieldsOf([selSame('h', 'höherer Ton', opts, hi), selSame('l', 'lauterer Ton', opts, loud), selSame('p', 'längere Periodendauer', opts, long)]), solution: [`Höher: **${hi}** (mehr Schwingungen)`, `Lauter: **${loud}** (größerer Ausschlag)`, `Längere Periodendauer: **${long}** (eine Schwingung braucht mehr Platz)`] };
  });
  caseGen('wave', [
    ['Ein Ton hat den Grundton 200 Hz.', 'Welche Frequenz ist ein Oberton davon?', '600 Hz', ['250 Hz', '100 Hz', '330 Hz'], 'Obertöne sind ganzzahlige Vielfache: 400, 600, 800 Hz.'],
    ['Auf dem Bildschirm liegen die Wellenberge plötzlich enger beieinander, sind aber gleich hoch.', 'Was hört man?', 'Der Ton wird höher', ['Der Ton wird lauter', 'Der Ton wird leiser', 'Die Klangfarbe wird dumpfer'], 'Enger = mehr Schwingungen pro Sekunde = höhere Frequenz.'],
  ]);
  saGen('wave');

  clozeGen('room', 'Schall im Raum', [
    ['Reflexion und Absorption', 'Harte, glatte Wände [reflektieren|absorbieren] den Schall. Weiche, poröse Stoffe [absorbieren|reflektieren] ihn und wandeln ihn in [Wärme|Licht] um.'],
    ['Beugung', 'Schall läuft um Hindernisse herum, das heißt [Beugung|Absorption|Reflexion]. Das klappt bei [tiefen|hohen] Tönen besser, weil ihre Wellen [länger|kürzer] sind.'],
    ['Schallfeld', 'Zuerst kommt der [Direktschall|Nachhall], dann die [ersten Reflexionen|Obertöne], am Schluss der [Nachhall|Direktschall].'],
  ]);
  tfGen('room', [
    ['Der Nachhall kommt vor dem Direktschall an.', false, 'Der Direktschall hat den kürzesten Weg.'],
    ['Bei der Reflexion gilt: Einfallswinkel = Ausfallswinkel.', true, 'Wie bei einem Ball an der Wand.'],
    ['Fliesen schlucken viel Schall.', false, 'Sie sind hart und glatt, also reflektieren sie.'],
    ['Ein voller Saal klingt trockener als ein leerer.', true, 'Das Publikum absorbiert Schall.'],
    ['Hohe Töne werden stärker um Ecken gebeugt als tiefe.', false, 'Tiefe Töne haben längere Wellen und werden stärker gebeugt.'],
    ['In einer Kirche ist der Nachhall lang.', true, 'Großer Raum mit harten Flächen.'],
    ['Echo und Nachhall sind dasselbe.', false, 'Ein Echo hört man als einzelne Wiederholung, Nachhall verschwimmt.'],
  ]);
  sortGen('room', 'Reflexion, Beugung, Absorption', [
    { ask: 'Welcher Effekt ist das?', cats: ['Reflexion', 'Beugung', 'Absorption'], rows: [['Im leeren Badezimmer hallt deine Stimme', 'Reflexion'], ['Du hörst jemanden um die Ecke reden', 'Beugung'], ['Vorhänge machen das Zimmer leiser', 'Absorption'], ['Ein Ruf kommt von der Bergwand zurück', 'Reflexion'], ['Schaumstoff an der Studiowand', 'Absorption'], ['Der Bass ist hinter der Säule noch zu hören', 'Beugung']] },
    { ask: 'Welcher Teil des Schallfeldes ist das?', cats: ['Direktschall', 'Erste Reflexionen', 'Nachhall'], rows: [['Kommt ohne Umweg an', 'Direktschall'], ['Zeigt dir die Richtung der Quelle', 'Direktschall'], ['Kommt einzeln von der nächsten Wand', 'Erste Reflexionen'], ['Verrät die Raumgröße', 'Erste Reflexionen'], ['Viele Reflexionen verschwimmen', 'Nachhall'], ['Klingt langsam aus', 'Nachhall']] },
  ]);
  caseGen('room', [
    ['Du musst im leeren Klassenzimmer ein Interview aufnehmen und es hallt.', 'Was hilft am schnellsten?', 'Mikrofon näher an den Mund', ['Pegel höher drehen', 'MP3 statt WAV aufnehmen', 'Fenster zumachen'], 'Dann ist der Direktschall viel lauter als der Nachhall.'],
    ['Zwischen Direktschall und erster Reflexion vergeht ungewöhnlich viel Zeit.', 'Wie wirkt der Raum?', 'Groß', ['Klein', 'Gedämpft', 'Wie im Freien ohne Wände'], 'Ein langer Weg zur Wand und zurück braucht mehr Zeit.'],
    ['Für ein Voice-over hast du nur dein Zimmer.', 'Wo nimmst du auf?', 'Beim vollen Kleiderschrank oder unter einer Decke', ['Im gefliesten Bad', 'Im leeren Vorzimmer', 'Direkt an der Fensterscheibe'], 'Kleidung und Decken absorbieren den Schall.'],
  ]);
  saGen('room');

  clozeGen('chain', 'Übertragung und Kabel', [
    ['Schallwandler', 'Ein Mikrofon wandelt [Schall in Strom|Strom in Schall] um, ein Lautsprecher [Strom in Schall|Schall in Strom].'],
    ['Vorverstärker', 'Mikrofone liefern ein sehr [schwaches|starkes] Signal. Der [Vorverstärker|Lautsprecher] hebt es auf [Line-Pegel|0 Hertz].'],
    ['Kabel', 'Ein symmetrisches Kabel hat [3|2|1] Leiter und ist [störsicher|störanfällig]. Typischer Stecker: [XLR|Cinch].'],
    ['Digital', 'Die Abtastrate sagt, wie oft [pro Sekunde|pro Minute] gemessen wird. Die Bittiefe bestimmt die Feinheit der [Lautstärke|Tonhöhe].'],
  ]);
  tfGen('chain', [
    ['Ein Lautsprecher ist ein Schallwandler.', true, 'Er macht aus Strom wieder Schall.'],
    ['Cinch-Kabel sind symmetrisch.', false, 'Sie haben nur Signal und Masse.'],
    ['Für 30 Meter Mikrofonkabel nimmt man XLR.', true, 'Symmetrisch, also störsicher auf langen Strecken.'],
    ['Der Vorverstärker sitzt zwischen Verstärker und Lautsprecher.', false, 'Er kommt direkt nach dem Mikrofon.'],
    ['Eine TRS-Klinke hat drei Kontakte.', true, 'Tip, Ring und Sleeve (Spitze, Ring, Schaft).'],
    ['Eine höhere Bittiefe macht den Ton höher.', false, 'Sie macht die Lautstärkestufen feiner.'],
    ['Mit 44,1 kHz lassen sich Töne bis etwa 22 kHz aufnehmen.', true, 'Die Abtastrate muss doppelt so hoch sein.'],
  ]);
  sortGen('chain', 'Symmetrisch oder unsymmetrisch', [
    { ask: 'Welche Art Verbindung ist das?', cats: ['symmetrisch', 'unsymmetrisch'], rows: [['XLR-Mikrofonkabel', 'symmetrisch'], ['Gitarrenkabel mit TS-Klinke', 'unsymmetrisch'], ['Cinch vom Plattenspieler', 'unsymmetrisch'], ['TRS-Klinke zwischen Mischpult und Monitorbox', 'symmetrisch'], ['3 Leiter: Hot, Cold, Masse', 'symmetrisch'], ['2 Leiter: Signal und Masse', 'unsymmetrisch']] },
    { ask: 'Welcher Stecker passt?', cats: ['XLR', '6,3-mm-Klinke', '3,5-mm-Miniklinke', 'Cinch'], rows: [['Studiomikrofon', 'XLR'], ['E-Gitarre', '6,3-mm-Klinke'], ['Handy-Kopfhörer mit Kabel', '3,5-mm-Miniklinke'], ['Mikrofoneingang einer Kamera', '3,5-mm-Miniklinke'], ['Plattenspieler am HiFi-Verstärker', 'Cinch']] },
  ]);
  caseGen('chain', [
    ['Bei einer Aufführung liegt das Mikrofonkabel 20 m neben Stromkabeln. Es brummt.', 'Welches Kabel hilft?', 'Symmetrisches XLR-Kabel', ['Cinch-Kabel', 'TS-Klinkenkabel', 'Längeres Miniklinkenkabel'], 'Symmetrische Kabel löschen Störungen aus.'],
    ['Du steckst ein Mikrofon direkt in einen Line-Eingang. Es ist fast nichts zu hören.', 'Was fehlt?', 'Ein Vorverstärker', ['Ein Lautsprecher mit mehr Watt', 'Eine höhere Abtastrate', 'Ein Kompressor'], 'Das Mikrofonsignal ist viel schwächer als Line-Pegel.'],
  ]);
  saGen('chain');

  clozeGen('mic', 'Mikrofontypen', [
    ['Dynamisches Mikrofon', 'Beim dynamischen Mikrofon bewegt die Membran eine [Spule|Platte] in einem [Magnetfeld|Vakuum]. Es ist [robust|sehr empfindlich] und braucht [keine|48 V] Phantomspeisung.'],
    ['Kondensatormikrofon', 'Beim Kondensatormikrofon ändert der Schall den [Abstand|Magneten] zwischen Membran und Gegenplatte. Es braucht [Phantomspeisung|keinen Strom] und klingt [detailreich|grob].'],
    ['Richtcharakteristik', 'Die [Niere|Kugel|Acht] nimmt vor allem von vorne auf, die [Kugel|Niere|Keule] von allen Seiten, die [Acht|Keule|Niere] von vorne und hinten.'],
  ]);
  tfGen('mic', [
    ['Dynamische Mikrofone brauchen 48 V Phantomspeisung.', false, 'Das gilt für Kondensatormikrofone.'],
    ['Die Niere dämpft Schall von hinten.', true, 'Darum ist sie auf der Bühne beliebt: weniger Rückkopplung.'],
    ['Kondensatormikrofone sind empfindlicher als dynamische.', true, 'Sie haben eine sehr leichte Membran.'],
    ['Ein Mikrofon mit Kugelcharakteristik blendet Publikum hinter dir aus.', false, 'Die Kugel nimmt aus allen Richtungen auf.'],
    ['Geht man mit einer Niere sehr nah heran, werden die Bässe lauter.', true, 'Das heißt Nahbesprechungseffekt.'],
    ['Eine Acht nimmt vor allem von den Seiten auf.', false, 'Von vorne und hinten, die Seiten sind ausgeblendet.'],
    ['Eine Keule ist stärker gerichtet als eine Niere.', true, 'Darum nimmt man sie für Filmton.'],
  ]);
  sortGen('mic', 'Welches Mikrofon passt?', [
    { ask: 'Dynamisch oder Kondensator?', cats: ['dynamisch', 'Kondensator'], rows: [['Laute Trommel', 'dynamisch'], ['Voice-over im Studio', 'Kondensator'], ['Gesang auf der Rockbühne', 'dynamisch'], ['Leise Akustikgitarre', 'Kondensator'], ['Lauter Gitarrenverstärker', 'dynamisch'], ['Feine Geräusche für Sounddesign', 'Kondensator']], take: 'Laut und rau: dynamisch. Leise und fein: Kondensator.' },
    { ask: 'Welche Richtcharakteristik passt am besten?', cats: ['Kugel', 'Niere', 'Acht', 'Keule'], rows: [['Atmosphäre im ganzen Raum', 'Kugel'], ['Eine Sprecherin, hinten ist Lärm', 'Niere'], ['Zwei Personen sitzen sich gegenüber, ein Mikrofon in der Mitte', 'Acht'], ['Filmdialog, Mikrofon außerhalb des Bildes', 'Keule'], ['Ansteckmikrofon, das auch verrutscht noch funktioniert', 'Kugel'], ['Gesang auf der Bühne', 'Niere']] },
  ]);
  const PATTERN = { omni: 'Kugel', cardioid: 'Niere', figure8: 'Acht', shotgun: 'Keule' };
  gen('mic-fig', 'mic', 'Polardiagramme lesen', 1, 2, 3, (r, st) => {
    const id = r.pick(Object.keys(PATTERN)), right = PATTERN[id], where = { omni: 'Alle Richtungen sind gleich stark.', cardioid: 'Vorne stark, hinten fast nichts.', figure8: 'Vorne und hinten stark, die Seiten fast nichts.', shotgun: 'Nur ein schmaler Bereich vorne ist stark.' };
    const base = { kicker: 'Polardiagramm', figure: { kind: 'polar', id } };
    if (st === 1) return { ...base, ask: 'Welche Richtcharakteristik ist das?', answer: mc(r, right, Object.values(PATTERN).filter(x => x !== right)), solution: [`**${right}**. ${where[id]}`] };
    const use = { omni: 'Raumklang von allen Seiten', cardioid: 'Gesang, Lärm kommt von hinten', figure8: 'Interview mit zwei gegenübersitzenden Personen', shotgun: 'Filmdialog aus Entfernung' };
    return { ...base, ask: 'Wofür passt dieses Mikrofon am besten?', answer: mc(r, use[id], Object.entries(use).filter(([k]) => k !== id).map(x => x[1])), solution: [`**${use[id]}**. Es ist die ${right}: ${where[id]}`] };
  });
  caseGen('mic', [
    ['Dein Kondensatormikrofon hängt am Recorder, aber es kommt kein Ton.', 'Was prüfst du zuerst?', 'Ist die Phantomspeisung an?', ['Ist die Spule kaputt?', 'Ist LO CUT aus?', 'Ist die Datei eine MP3?'], 'Ohne 48 V liefert ein Kondensatormikrofon kein Signal.'],
    ['Auf der Bühne pfeift es, sobald die Sängerin zum Lautsprecher geht.', 'Was hilft?', 'Niere so drehen, dass der Lautsprecher hinter dem Mikrofon ist', ['Kugelmikrofon verwenden', 'Phantomspeisung einschalten', 'Pegel erhöhen'], 'Das Pfeifen heißt Rückkopplung. Die Niere blendet hinten aus.'],
  ]);
  saGen('mic');

  clozeGen('zoom', 'Zoom H4n Pro bedienen', [
    ['Aufnahme starten', 'Einmal REC: Das Gerät ist [bereit|auf Aufnahme], die Taste [blinkt|leuchtet dauerhaft]. Nochmals REC: Die Aufnahme [läuft|stoppt].'],
    ['Pegel', 'Den Aufnahmepegel stellst du mit [REC LEVEL|VOLUME|LO CUT] ein. VOLUME ändert nur [die Abhörlautstärke|die Aufnahme]. Bei [0 dB|50 dB] verzerrt der Ton.'],
    ['Interne Mikrofone', 'Die internen Mikrofone sind [Kondensatormikrofone|dynamische Mikrofone] in [XY-Anordnung|einer Reihe]. Sie lassen sich auf [90° oder 120°|45° oder 180°] drehen.'],
    ['Betriebsarten', 'Interne und externe Mikrofone gleichzeitig: Modus [4CH|STEREO|STAMINA]. Möglichst lange mit Batterien: [STAMINA|MTR|4CH].'],
  ]);
  tfGen('zoom', [
    ['Wenn REC blinkt, läuft die Aufnahme.', false, 'Blinken heißt bereit oder Pause. Nochmals REC drücken.'],
    ['Die SD-Karte darf man im Betrieb wechseln.', false, 'Zuerst ausschalten, sonst können Daten zerstört werden.'],
    ['Für ein Mikrofon an INPUT 1 drückt man die Taste 1.', true, 'Für die internen Mikrofone drückt man MIC.'],
    ['VOLUME macht die Aufnahme lauter.', false, 'VOLUME ändert nur Lautsprecher und Kopfhörer. Für die Aufnahme ist REC LEVEL da.'],
    ['PRE REC nimmt auch die 2 Sekunden vor dem Drücken auf.', true, 'So geht der Anfang nicht verloren.'],
    ['Mit HOLD sperrt man die Tasten.', true, 'So stoppt man die Aufnahme nicht aus Versehen.'],
    ['Phantomspeisung lässt sich während der Aufnahme einschalten.', false, 'Das geht nur vor der Aufnahme.'],
  ]);
  sortGen('zoom', 'Welche Taste, welcher Modus?', [
    { ask: 'Welche Taste oder Funktion brauchst du?', cats: ['REC', 'REC LEVEL', 'VOLUME', 'LO CUT', 'PHANTOM', 'HOLD'], rows: [['Aufnahme starten', 'REC'], ['Aufnahme ist zu leise', 'REC LEVEL'], ['Kopfhörer sind zu leise', 'VOLUME'], ['Wind rumpelt im Mikrofon', 'LO CUT'], ['Kondensatormikrofon braucht Strom', 'PHANTOM'], ['Tasten vor Versehen schützen', 'HOLD']] },
    { ask: 'Welcher Modus passt?', cats: ['STEREO', '4CH', 'MTR', 'STAMINA'], rows: [['Atmo mit den internen Mikrofonen', 'STEREO'], ['Interne und zwei externe Mikrofone gleichzeitig', '4CH'], ['Zuerst Gitarre, danach Gesang dazu aufnehmen', 'MTR'], ['Ganztägige Konferenz ohne Steckdose', 'STAMINA']] },
  ]);
  caseGen('zoom', [
    ['Nach dem Interview ist keine Datei auf der Karte. Du hast REC genau einmal gedrückt.', 'Was ist passiert?', 'Das Gerät war nur in Bereitschaft', ['Die Karte war voll', 'Der Pegel war zu hoch', 'LO CUT hat alles gelöscht'], 'Erst das zweite Drücken startet die Aufnahme. Immer auf den laufenden Counter schauen.'],
    ['Die Taste 1 blinkt während der Probe und der Ton knackt.', 'Was machst du?', 'REC LEVEL senken', ['VOLUME senken', 'Auf MP3 umstellen', 'Phantomspeisung ausschalten'], 'Der Eingang übersteuert (Clipping).'],
    ['Eine Person spricht direkt vor dem Gerät.', 'Welchen XY-Winkel nimmst du und welchen Abstand?', '90° und etwa 30–50 cm', ['120° und 3 m', '90° und 2 cm', '180° und 1 m'], '90° betont die Mitte. Das Handbuch empfiehlt für direkte Aufnahmen 30–50 cm.'],
  ]);
  saGen('zoom');

  clozeGen('edit', 'Audition: Grundlagen', [
    ['Editoren', 'Im [Wellenform-Editor|Multitrack-Editor] bearbeitest du eine einzelne Datei dauerhaft. Im [Multitrack-Editor|Wellenform-Editor] mischst du mehrere Spuren, das Original bleibt [unverändert|gelöscht].'],
    ['Rauschminderung', 'Zuerst markierst du eine Stelle [nur mit Rauschen|mit Sprache], dann speicherst du das [Geräuschmuster|Fade-out]. Danach wendest du den Effekt auf [den ganzen Bereich|nur diese Stelle] an.'],
    ['Export', 'Die Session hat die Endung [.sesx|.mp3] und enthält [keinen Ton|den ganzen Ton]. Für die Weiterverarbeitung exportierst du [WAV|MP3].'],
  ]);
  tfGen('edit', [
    ['Im Multitrack-Editor wird die Originaldatei verändert.', false, 'Er arbeitet nicht destruktiv.'],
    ['Normalisieren hebt auch das Rauschen mit an.', true, 'Die ganze Datei wird gleichmäßig verstärkt.'],
    ['Eine .sesx-Datei allein reicht, um die Session weiterzugeben.', false, 'Sie verweist nur auf die Audiodateien. Die müssen mit.'],
    ['Mit einem Fade vermeidet man Knackser am Schnitt.', true, 'Die Lautstärke ändert sich weich.'],
    ['MP3 sollte man möglichst oft neu speichern.', false, 'Jedes Mal geht Qualität verloren.'],
    ['Ein DeEsser mildert scharfe S-Laute.', true, 'Er senkt nur den Zischbereich in den Höhen.'],
    ['Für Rauschminderung braucht man eine Stelle mit reinem Rauschen.', true, 'Mindestens eine halbe Sekunde.'],
  ]);
  sortGen('edit', 'Welcher Effekt hilft?', [{ ask: 'Welcher Effekt löst das Problem?', cats: ['Rauschminderung', 'DeEsser', 'Equalizer', 'Kompressor', 'Fade'], rows: [['Gleichmäßiges Brummen im Hintergrund', 'Rauschminderung'], ['S-Laute zischen unangenehm', 'DeEsser'], ['Die Stimme klingt dumpf', 'Equalizer', 'Höhen anheben'], ['Manche Wörter sind laut, andere leise', 'Kompressor'], ['Die Musik endet abrupt', 'Fade']] }]);
  caseGen('edit', [
    ['Du willst Sprecher, Musik und Atmo zusammenmischen.', 'Wo arbeitest du?', 'Im Multitrack-Editor', ['Im Wellenform-Editor', 'In der Spektralanzeige', 'In den Voreinstellungen'], 'Mehrere Spuren mischt man im Multitrack-Editor.'],
    ['Nach der Rauschminderung klingt die Stimme blechern.', 'Was war falsch?', 'Der Effekt war zu stark eingestellt', ['Das Geräuschmuster war zu lang', 'Die Session war nicht gespeichert', 'Der Fade war zu kurz'], 'Lieber schwächer einstellen und etwas Restrauschen lassen.'],
    ['Deine Freundin öffnet deine .sesx-Datei und Audition meldet fehlende Dateien.', 'Was hast du vergessen?', 'Die Audiodateien mitzuschicken', ['Die Datei als MP3 zu speichern', 'Die Spuren zu normalisieren', 'Die Phantomspeisung'], 'Die Session enthält nur Verweise.'],
  ]);
  saGen('edit');

  // ================= Engine, question round, test simulation =================
  const E_ = M.engine(GENS, TOPIC_IDS);
  const inTopics = ids => ids?.length ? Q.filter(q => ids.includes(q.topic)) : Q;
  // "Fragen abfragen": packs of about four questions. o.topics = only one part, o.only = question numbers to repeat.
  function sequence(o = {}, random = Math.random) {
    let list = inTopics(o.topics).filter(q => !o.only?.length || o.only.includes(q.n));
    if (o.shuffle) list = makeRng(Math.floor(random() * 2 ** 31)).shuffle(list);
    const packCount = Math.max(1, Math.round(list.length / 4));
    return list.map((q, i) => ({ lead: '', hints: [], plots: [], ...questionTask(q, gradedAnswer(q)), gen: `${q.topic}-sa`, topic: q.topic, label: q.label, stage: 3, seed: 0, qn: q.n, pack: Math.floor(i * packCount / list.length) }));
  }
  const SIZES = { full: 12, short: 6 };
  // Test: questions spread over all active topics, in catalogue order.
  function buildTest(seed, size = 'full', o = {}) {
    const r = makeRng(seed), count = SIZES[size] || SIZES.full, ids = o.topics?.length ? o.topics : TOPIC_IDS;
    const pools = r.shuffle(ids).map(id => r.shuffle(Q.filter(q => q.topic === id))), pick = [];
    for (let i = 0; pick.length < count && pools.some(p => p.length); i++) { const q = pools[i % pools.length].pop(); if (q) pick.push(q); }
    const tasks = pick.sort((a, b) => a.n - b.n).map((q, n) => ({ title: `${partOf(q.topic).label}: ${TITLE[q.topic]}`, lead: '', plots: [], parts: [{ id: `${n}-0`, label: 'a', points: q.p, ask: q.q, answer: selfAnswer(q), solution: solutionOf(q, q.kind !== 'text') }] }));
    return { seed, size, tasks, points: tasks.reduce((s, t) => s + t.parts[0].points, 0) };
  }
  const TITLE = { mini: 'Miniaturen', probe: 'Probe Lens', cam: 'Kamera', depth: 'Tiefe', move: 'Fokus und Fahrt', light: 'Licht', wave: 'Schwingung und Welle', room: 'Schall im Raum', chain: 'Übertragung und Kabel', mic: 'Mikrofone', zoom: 'Zoom H4n Pro', edit: 'Adobe Audition' };
  // Sensitivity of a microphone pattern for an angle in degrees (0 = front), 0 … 1. Used by the figure and the lab.
  const POLAR = { omni: () => 1, cardioid: c => 0.5 + 0.5 * c, hyper: c => Math.abs(0.25 + 0.75 * c), figure8: c => Math.abs(c), shotgun: c => Math.max(0.06, Math.max(0, c) ** 5) };
  const polar = (id, deg) => POLAR[id](Math.cos(deg * Math.PI / 180));
  return { ...E_, buildTest, sequence, Q, QBY, PARTS, TITLE, partOf, shortAnswer, solutionOf, missingIdeas, polar };
});
