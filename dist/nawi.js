// NAWI (4KDA, Biologie) as a course for the shared practice engine in math.js: Lebewesen, Zelle, Moleküle.
// Adds the typed-sentence answer "nawiText" and three labs: an animal cell to explore and to quiz yourself on,
// surface to volume of a cube cell, and carbon bonds (ethane, ethene, ethyne).
(() => {
  const N = window.WWNawi, M = window.WWMath;
  if (!N || !M) return;
  const { rich } = M;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const lines = text => String(text).split('\n').map(l => rich(l)).join('<br>');
  const de = (n, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('de-DE', { maximumFractionDigits: d });

  // ================= Answer type "nawiText" =================
  M.types.nawiText.html = (_task, pid) => `<textarea id="nawi-${pid}-answer" class="qa-typed m-text" rows="3" placeholder="Stichworte reichen …" aria-label="Deine Antwort"></textarea>`;
  M.types.nawiText.mount = (host, _answer, _pid, onChange, base) => {
    const text = host.querySelector('textarea');
    text.addEventListener('input', onChange);
    return { ...base, read: () => text.value, lock() { text.readOnly = true; } };
  };

  // ================= Labs =================
  const chips = (key, list, on) => `<div class="nw-chips" role="group">${list.map(([id, text]) => `<button type="button" class="qa-filter-chip" data-${key}="${id}" aria-pressed="${id === on}">${text}</button>`).join('')}</div>`;
  const press = (host, key, value) => host.querySelectorAll(`[data-${key}]`).forEach(b => { const on = b.dataset[key] === String(value); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('active', on); });

  // Animal cell: tap a part to read what it does, or let the lab name a part and find it.
  const ORG = [
    ['kern', 'Zellkern', 'Enthält die DNS und steuert die Zelle.'],
    ['cyto', 'Cytoplasma', 'Grundsubstanz (Matrix), in der alle Organellen liegen.'],
    ['mem', 'Zellmembran', 'Lipid-Doppelschicht: grenzt die Zelle nach außen ab.'],
    ['mito', 'Mitochondrium', 'Kraftwerk der Zelle: baut durch Oxidation ATP auf. Außen glatt, innen gefaltet.'],
    ['rer', 'Raues ER', 'Mit Ribosomen besetzt: Ort der Proteinsynthese.'],
    ['ser', 'Glattes ER', 'Ohne Ribosomen: Ort der Lipidsynthese.'],
    ['golgi', 'Golgi-Apparat', 'Nimmt Proteine und Lipide vom ER, passt sie an und verpackt sie in Vesikel.'],
    ['ves', 'Vesikel', 'Bläschen, in denen Stoffe transportiert werden.'],
    ['lyso', 'Lysosom', 'Hier bauen Enzyme Stoffe und alte Organellen ab.'],
    ['ribo', 'Ribosomen', 'Bauen Proteine, frei im Cytoplasma oder am rauen ER.'],
  ];
  const ORG_BY = Object.fromEntries(ORG.map(o => [o[0], o]));
  const part = (id, inner) => `<g class="nw-o nw-${id}" data-org="${id}" role="button" tabindex="0" aria-label="${ORG_BY[id][1]}">${inner}</g>`;
  const mito = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><ellipse rx="30" ry="14"/><path class="nw-cris" d="M-22 0l5-8 5 15 5-15 5 15 5-15 5 15 5-15 5 8"/></g>`;
  const CELL = `<svg class="nw-cell" viewBox="0 0 360 240" role="img" aria-label="Tierische Zelle">
    ${part('cyto', '<ellipse cx="180" cy="120" rx="164" ry="106"/>')}
    ${part('mem', '<ellipse class="nw-mem-line" cx="180" cy="120" rx="164" ry="106"/><ellipse class="nw-hit" cx="180" cy="120" rx="164" ry="106"/>')}
    ${part('rer', '<path d="M178 62c16 6 22 22 18 40M190 54c22 10 30 32 24 56M202 50c26 14 36 40 28 66M176 170c16-4 26-16 28-30M188 182c22-6 34-24 36-44"/><g class="nw-dots">' + [[184, 70], [192, 84], [196, 98], [200, 64], [210, 80], [214, 96], [218, 58], [228, 78], [232, 98], [184, 168], [196, 160], [202, 148], [198, 178], [212, 170], [222, 156]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6"/>`).join('') + '</g>')}
    ${part('ser', '<path d="M60 160c10-10 24 4 34-6s24 4 34-6M64 176c10-10 24 4 34-6s24 4 34-6M72 192c10-10 22 4 32-6"/>')}
    ${part('kern', '<circle cx="130" cy="112" r="40"/><circle class="nw-nucleolus" cx="138" cy="104" r="12"/>')}
    ${part('golgi', '<path d="M248 58c18-8 38-8 54 4M244 72c20-8 44-8 62 4M244 86c20-8 44-8 62 4M248 100c18-8 38-8 54 4"/>')}
    ${part('ves', '<circle cx="318" cy="88" r="6"/><circle cx="312" cy="112" r="5"/><circle cx="296" cy="124" r="6"/><circle cx="238" cy="46" r="5"/>')}
    ${part('mito', mito(262, 168, -18) + mito(84, 82, 28))}
    ${part('lyso', '<circle cx="306" cy="160" r="10"/><circle cx="210" cy="206" r="8"/>')}
    ${part('ribo', [[60, 112], [72, 96], [244, 128], [252, 138], [150, 192], [160, 200], [300, 192], [118, 210]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3"/>`).join(''))}
  </svg>`;
  function cellLab(host) {
    let mode = 'look', target = null, queue = [], right = 0, tries = 0;
    host.innerHTML = `<p class="m-lab-note">So sieht eine tierische Zelle schematisch aus. Tipp einen Teil an oder lass dich abfragen.</p>${chips('mode', [['look', 'Erkunden'], ['quiz', 'Abfragen']], mode)}
      <div class="nw-cell-wrap">${CELL}</div><div class="nw-res" aria-live="polite"></div>`;
    const res = host.querySelector('.nw-res'), svg = host.querySelector('svg');
    const mark = (id, cls) => { svg.querySelectorAll('.nw-o').forEach(g => g.classList.remove('on', 'ok', 'bad')); if (id) svg.querySelector(`[data-org="${id}"]`).classList.add(cls); };
    const ask = () => {
      if (!queue.length) { target = null; res.innerHTML = `<b>Fertig:</b> ${right} von ${ORG.length} beim ersten Versuch richtig. <button type="button" class="button secondary nw-again" data-mode="quiz">Nochmal</button>`; return; }
      target = queue.shift(); tries = 0; res.innerHTML = `Tippe auf: <b>${ORG_BY[target][1]}</b>`;
    };
    const start = m => { mode = m; press(host, 'mode', m); mark(null); if (m === 'quiz') { queue = ORG.map(o => o[0]).sort(() => Math.random() - 0.5); right = 0; ask(); } else res.innerHTML = 'Tippe auf einen Teil der Zelle.'; };
    const pick = id => {
      const [, name, info] = ORG_BY[id];
      if (mode === 'look' || !target) { mark(id, 'on'); res.innerHTML = `<b>${name}</b>: ${info}`; return; }
      if (id === target) { if (!tries) right++; mark(id, 'ok'); res.innerHTML = `Richtig: <b>${name}</b>. ${info}`; setTimeout(ask, 1100); target = null; }
      else { tries++; mark(id, 'bad'); res.innerHTML = `Das ist <b>${name}</b>. Gesucht: <b>${ORG_BY[target][1]}</b>.`; }
    };
    svg.addEventListener('click', e => { const g = e.target.closest('[data-org]'); if (g) pick(g.dataset.org); });
    svg.addEventListener('keydown', e => { const g = e.target.closest('[data-org]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g.dataset.org); } });
    host.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) start(b.dataset.mode); });
    start('look');
  }

  // Cube cell: surface grows with a², volume with a³, so the ratio 6/a falls.
  function ovLab(host) {
    let a = 2;
    host.innerHTML = `<p class="m-lab-note">Stell dir die Zelle als Würfel vor. Mach sie größer und schau, was mit dem Verhältnis Oberfläche : Volumen passiert.</p>
      <label class="nw-row"><span>Kantenlänge <b data-out="a"></b></span><input type="range" name="nw-a" min="1" max="10" value="${a}" aria-label="Kantenlänge"></label>
      <div class="nw-ov"><svg viewBox="0 0 200 170" aria-hidden="true"></svg><div class="nw-ov-num" aria-live="polite"></div></div>`;
    const paint = () => {
      const O = 6 * a * a, V = a ** 3, s = 10 + a * 11, d = s * 0.45, x = 20, y = 150 - s;
      host.querySelector('[data-out="a"]').textContent = `${a} µm`;
      host.querySelector('svg').innerHTML = `<path class="nw-cube-t" d="M${x} ${y}l${d} ${-d}h${s}l${-d} ${d}z"/><path class="nw-cube-s" d="M${x + s} ${y}l${d} ${-d}v${s}l${-d} ${d}z"/><rect class="nw-cube-f" x="${x}" y="${y}" width="${s}" height="${s}"/>`;
      host.querySelector('.nw-ov-num').innerHTML = `<div>Oberfläche = 6 · ${a}² = <b>${O} µm²</b></div><div>Volumen = ${a}³ = <b>${V} µm³</b></div><div class="nw-ratio">O : V = <b>${de(O / V)}</b></div><div class="nw-bar"><i style="width:${(6 / a / 6 * 100).toFixed(1)}%"></i></div><p>${a <= 2 ? 'Klein: viel Oberfläche pro Volumen, schneller Stoffaustausch.' : a <= 5 ? 'Das Volumen wächst schneller als die Oberfläche.' : 'Groß: wenig Oberfläche pro Volumen. Die Zelle braucht Faltungen, Kompartimente und ein Transportsystem.'}</p>`;
    };
    host.querySelector('input').addEventListener('input', e => { a = Number(e.target.value); paint(); });
    paint();
  }

  // Two carbon atoms with a single, double or triple bond; every C keeps exactly 4 bonds.
  const BONDS = { 1: ['Ethan', 'C₂H₆', 3], 2: ['Ethen', 'C₂H₄', 2], 3: ['Ethin', 'C₂H₂', 1] };
  function carbonLab(host) {
    let k = 1;
    host.innerHTML = `<p class="m-lab-note">Jedes C-Atom hat 4 Außenelektronen und damit genau 4 Bindungen. Wähl die Bindung zwischen den beiden C-Atomen.</p>${chips('bond', [['1', 'Einfach C–C'], ['2', 'Doppel C=C'], ['3', 'Dreifach C≡C']], '1')}
      <svg class="nw-mol" viewBox="0 0 320 160" role="img" aria-label="Strukturformel"></svg><div class="nw-res" aria-live="polite"></div>`;
    const H = { 3: [[-1, 0], [0, -1], [0, 1]], 2: [[-0.7, -0.7], [-0.7, 0.7]], 1: [[-1, 0]] };
    const paint = () => {
      const [name, formula, h] = BONDS[k], c1 = [120, 80], c2 = [200, 80], L = 52, atoms = [];
      let s = '';
      for (let i = 0; i < k; i++) { const off = (i - (k - 1) / 2) * 9; s += `<path class="nw-bond" d="M${c1[0] + 16} ${c1[1] + off}H${c2[0] - 16}"/>`; }
      for (const [cx, cy, dir] of [[...c1, 1], [...c2, -1]]) for (const [dx, dy] of H[h]) {
        const hx = cx + dx * dir * L, hy = cy + dy * L;
        s += `<path class="nw-bond" d="M${cx + dx * dir * 16} ${cy + dy * 16}L${hx - dx * dir * 12} ${hy - dy * 12}"/>`; atoms.push(`<g class="nw-h"><circle cx="${hx}" cy="${hy}" r="12"/><text x="${hx}" y="${hy + 5}">H</text></g>`);
      }
      s += atoms.join('') + [c1, c2].map(([x, y]) => `<g class="nw-c"><circle cx="${x}" cy="${y}" r="16"/><text x="${x}" y="${y + 6}">C</text></g>`).join('');
      press(host, 'bond', k); host.querySelector('svg').innerHTML = s;
      host.querySelector('.nw-res').innerHTML = `<b>${name}</b> (${formula})<br>Jedes C: ${k} Bindung${k > 1 ? 'en' : ''} zum anderen C + ${h} zu H = <b>4</b>`;
    };
    host.addEventListener('click', e => { const b = e.target.closest('[data-bond]'); if (b) { k = Number(b.dataset.bond); paint(); } });
    paint();
  }
  const LABS = { cell: cellLab, ov: ovLab, carbon: carbonLab };

  // ================= Course =================
  const LW = 'Lebewesen', Z = 'Die Zelle', MO = 'Biologische Moleküle (Wiederholung)';
  const count = topic => `${N.Q.filter(q => q.topic === topic).length} SA-Fragen`;
  const TOPICS = [
    { id: 'bio', group: LW, title: 'Teilgebiete der Biologie', sub: `Zoologie, Botanik … · ${count('bio')}`, lab: null, intro: 'Die Biologie ist die Lehre vom Leben. Jedes Teilgebiet untersucht einen anderen Ausschnitt.',
      rules: [['Zoologie', 'Tierwelt', ''], ['Botanik', 'Pflanzenwelt', ''], ['Genetik', 'Vererbung', ''], ['Ökologie', 'Wechselwirkung der Lebewesen mit ihrer Umwelt', ''], ['Humanbiologie', 'Biologie des Menschen', ''], ['Weitere', 'Evolutionsforschung · Mikrobiologie · Anatomie · Physiologie', '']],
      pitfalls: ['Zoologie = Tiere, Botanik = Pflanzen. Nicht vertauschen.'] },
    { id: 'life', group: LW, title: 'Merkmale des Lebens', sub: `7 Merkmale, Artbegriff · ${count('life')}`, lab: null, intro: 'Damit etwas als Lebewesen zählt, müssen alle Merkmale zutreffen.',
      rules: [['Stoffe', 'alle aus denselben Stoffen: C, O, H, N, S, P, Ca …', ''], ['Bedürfnisse', 'Licht, Sauerstoff, Wärme, Wasser', 'mit ganz wenigen Ausnahmen'], ['Reize', 'wahrnehmen und reagieren', ''], ['Stoffwechsel', 'Stoff A aufnehmen → Energie entziehen → Stoff B abgeben', ''], ['Wachstum', 'wachsen und sich anpassen', ''], ['Fortpflanzung', 'sich fortpflanzen und Merkmale vererben', ''], ['Zellen', 'alle aus Zellen aufgebaut', 'Kerzenflamme: alles außer diesem Punkt'], ['Art', 'Fortpflanzung möglich + Nachkommen wieder fortpflanzungsfähig', 'Pferd + Esel → Maultier (unfruchtbar)']],
      pitfalls: ['Beim Artbegriff beide Teile nennen: fortpflanzen **und** fruchtbare Nachkommen.'] },
    { id: 'reiche', group: LW, title: 'Die fünf Reiche', sub: `Bakterien, Pilze, Pflanzen · ${count('reiche')}`, lab: null, intro: 'Rund 2 Mio. bekannte Arten werden in 5 Reiche eingeteilt.',
      rules: [['Prokaryoten', 'ohne echten Zellkern, nur Einzeller', 'v. a. Bakterien, ca. 10.000 Arten'], ['Eukaryotische Einzeller', 'mit Zellkern, einzellig', 'fehlt in der Mitschrift'], ['Pilze', 'ca. 150.000 · Chitin · Sporen · Zersetzer · keine Fotosynthese', 'Hefen sind einzellig'], ['Pflanzen', 'ca. 500.000 · Cellulose · Fotosynthese', 'Moose, Farne, Samenpflanzen'], ['Fotosynthese', 'Kohlendioxid + Wasser → Zucker + Sauerstoff', ''], ['Tiere', 'ca. 1,5 Mio. · heterotroph', '']],
      pitfalls: ['Chitin = Pilze, Cellulose = Pflanzen.', 'Pilze sind **keine** Pflanzen: keine Fotosynthese.'] },
    { id: 'tiere', group: LW, title: 'Reich der Tiere', sub: `Gruppen, Wirbeltiere · ${count('tiere')}`, lab: null, intro: 'Tiere ernähren sich von anderen Lebewesen. Die Wirbeltiere teilt man in fünf Klassen.',
      rules: [['Gruppen', 'Hohltiere · Würmer · Weichtiere · Gliederfüßer · Wirbeltiere', ''], ['Fische', 'Kiemen', 'Knorpelfische (Hai, Rochen), Knochenfische'], ['Amphibien', 'feuchte, kalte Haut', 'Frosch, Kröte, Unke, Salamander'], ['Reptilien', 'trockene Haut, Schuppen, Panzer', 'Schlange, Krokodil, Schildkröte, Echse'], ['Vögel', 'Federn, Lungen, Eier', ''], ['Säugetiere', 'säugen ihre Jungen, Fell', 'auch Wale, Delfine, Robben'], ['Wechselwarm', 'Körpertemperatur hängt von der Umgebung ab', 'Fische, Amphibien, Reptilien']],
      pitfalls: ['Salamander = Amphibium, Chamäleon = Reptil.', 'Delfine und Wale sind Säuger, keine Fische.'] },
    { id: 'ebenen', group: Z, title: 'Zelle, Gewebe, Organ', sub: `Organisationsebenen · ${count('ebenen')}`, lab: null, intro: 'Ähnliche Zellen bilden Gewebe, Gewebe bilden Organe, Organe bilden Organsysteme.',
      rules: [['Zelle', 'kleinste lebende Einheit', 'Mensch: ca. 10 Billionen Zellen, 220 Zelltypen'], ['Gewebe', 'Zellen mit ähnlichem Aufbau und Aufgabe', 'Binde-, Muskelgewebe'], ['Organ', 'mehrere Gewebe', 'Herz, Lunge, Muskeln'], ['Reihenfolge', 'Atom → Molekül → Makromolekül → Zellorganell → Zelle → Gewebe → Organ → Organsystem → Organismus → Population → Ökosystem → Erde', '']],
      pitfalls: ['Organ besteht aus Geweben, nicht umgekehrt.'] },
    { id: 'euk', group: Z, title: 'Zelle der Eukaryoten', sub: `Oberfläche, Diffusion · ${count('euk')}`, lab: 'ov', intro: 'Eukaryoten sind viel größer als Prokaryoten. Darum brauchen sie Kompartimente und ein Transportsystem.',
      rules: [['Größe', '100- bis 1000-mal größer als Prokaryoten', ''], ['Kleine Zellen', 'große Oberfläche im Verhältnis zum Volumen', 'schneller Stoffaustausch'], ['Große Zellen', 'Einstülpungen, Faltungen → Kompartimente', 'Räume für Stoffwechselreaktionen'], ['Diffusion', 'hängt von der Entfernung ab', 'µm: 1/1000 s · lange Wege: ewig'], ['Folge', 'große Zellen brauchen ein Transportsystem', '']],
      pitfalls: ['Wächst eine Zelle, wächst das Volumen schneller als die Oberfläche.'] },
    { id: 'zelle', group: Z, title: 'Aufbau der Zelle', sub: `Organellen, Membran · ${count('zelle')}`, lab: 'cell', intro: 'Die tierische Zelle ist in Organellen mit eigenen Aufgaben gegliedert.',
      rules: [['Zellkern', 'DNS, Steuerung', ''], ['Cytoplasma', 'Grundsubstanz (Matrix)', ''], ['Zellmembran', 'Abgrenzung nach außen', 'Lipid-Doppelschicht'], ['Mitochondrium', 'Kraftwerk der Zelle', ''], ['ER', 'rau: Proteine · glatt: Lipide', ''], ['Golgi-Apparat', 'verpackt in Vesikel', ''], ['Lysosomen', 'Enzyme bauen Stoffe ab', ''], ['Membranlipide', 'Kopf hydrophil (polar) · Schwanz hydrophob (unpolar)', ''], ['Membranproteine', 'peripher · integral · transmembran', ''], ['Reiz', 'Reiz → Rezeptor → Auswirkung → Effektor → Zelle reagiert', '']],
      pitfalls: ['Tierische Zellen haben **keine** Zellwand.', 'hydrophil = wasserliebend, hydrophob = wasserabweisend.'] },
    { id: 'mito', group: Z, title: 'Mitochondrien', sub: `ATP, zwei Membranen · ${count('mito')}`, lab: 'cell', intro: 'Mitochondrien sind der Ort der Energiegewinnung: Durch Oxidation bauen sie ATP auf.',
      rules: [['ATP', 'Adenosintriphosphat', 'Energieträger der Zelle'], ['Größe', 'ca. 1 µm, bis mehrere tausend pro Zelle', ''], ['Vermehrung', 'Zweiteilung', ''], ['Äußere Membran', 'glatt', ''], ['Innere Membran', 'stark gefaltet → große Oberfläche', ''], ['H⁺-Ionen', 'werden angesammelt → elektrochemischer Gradient → ATP', '']],
      pitfalls: ['In deiner Mitschrift sind die Membranen **vertauscht**. Richtig: außen glatt, innen gefaltet.'] },
    { id: 'er', group: Z, title: 'ER und Golgi-Apparat', sub: `Proteine, Lipide, Vesikel · ${count('er')}`, lab: 'cell', intro: 'ER und Golgi-Apparat arbeiten eng mit dem Zellkern zusammen.',
      rules: [['Raues ER', 'Proteinsynthese', 'mit Ribosomen'], ['Glattes ER', 'Lipidsynthese', ''], ['Golgi-Apparat', 'nimmt Proteine + Lipide vom ER, passt sie an, verpackt sie in Vesikel', ''], ['Vesikel', 'Bläschen für den Transport', ''], ['Alte Organellen', 'Abbau durch Enzyme + Recycling', '']],
      pitfalls: ['Rau = Proteine (Ribosomen), glatt = Lipide.'] },
    { id: 'mol', group: MO, title: 'Biologische Moleküle', sub: `Bausteine, Dalton · ${count('mol')}`, lab: null, intro: 'Die Moleküle der Zelle gehören zur organischen Chemie: Es sind Kohlenwasserstoffe.',
      rules: [['Aminosäuren', 'Bausteine der Proteine', ''], ['Saccharide', 'Zucker', ''], ['Lipide', 'Fette, Wachse', ''], ['Nukleotide', 'Bausteine von DNS und RNS', ''], ['Rolle', 'Zwischenprodukte im Stoffwechsel + Bausteine von Makromolekülen', ''], ['Masse', 'einige tausend bis einige Milliarden Dalton', '1 Da = 1 u = 1/12 der Masse eines C-Atoms']],
      pitfalls: ['Proteine sind die großen Moleküle, Aminosäuren ihre Bausteine.'] },
    { id: 'carbon', group: MO, title: 'Kohlenstoff', sub: `4 Bindungen, Ketten · ${count('carbon')}`, lab: 'carbon', intro: 'Kohlenstoff ist das Gerüst aller biologischen Moleküle.',
      rules: [['Elektronen', '6 insgesamt, 4 in der äußeren Schale', 'darum max. 4 Bindungen'], ['Bindungen', 'C–C · C=C · C≡C', 'einfach, doppelt, dreifach'], ['Formen', 'Ringe · verzweigte · unverzweigte Ketten', ''], ['Stabil', 'C–C · C–H · C–N · C–O', ''], ['Isomere', 'gleiche Summenformel, andere Struktur', 'nicht in deinen Notizen']],
      pitfalls: ['Eine Doppelbindung zählt wie 2 der 4 Bindungen.'] },
  ];
  const FIG = {
    bio: '<circle cx="24" cy="28" r="14"/><circle class="a" cx="40" cy="28" r="14"/>',
    life: '<path class="a" d="M32 50C14 38 8 26 14 16s16-6 18 2c2-8 12-12 18-2s0 22-18 34z"/>',
    reiche: '<circle cx="14" cy="16" r="6"/><circle cx="32" cy="16" r="6"/><circle cx="50" cy="16" r="6"/><circle class="a" cx="23" cy="38" r="6"/><circle cx="41" cy="38" r="6"/>',
    tiere: '<path d="M8 34c8-14 24-18 36-10l10-8v24l-10-8c-12 8-28 4-36-6z"/><circle class="a" cx="20" cy="30" r="3"/>',
    ebenen: '<rect x="6" y="34" width="14" height="14" rx="3"/><rect x="24" y="24" width="14" height="24" rx="3"/><rect class="a" x="42" y="10" width="14" height="38" rx="3"/>',
    euk: '<rect x="8" y="22" width="16" height="16"/><rect class="a" x="30" y="10" width="28" height="28"/>',
    zelle: '<ellipse cx="32" cy="28" rx="26" ry="20"/><circle class="a" cx="26" cy="26" r="8"/>',
    mito: '<ellipse cx="32" cy="28" rx="26" ry="14"/><path class="a" d="M12 28l6-8 6 16 6-16 6 16 6-16 6 16 4-8"/>',
    er: '<path class="a" d="M10 16c10 6 34 6 44 0M10 28c10 6 34 6 44 0M10 40c10 6 34 6 44 0"/>',
    mol: '<circle cx="16" cy="28" r="7"/><circle class="a" cx="32" cy="18" r="7"/><circle cx="48" cy="28" r="7"/><path d="M22 24l4-3M38 21l4 3"/>',
    carbon: '<path d="M32 8v40M12 28h40"/><circle class="a" cx="32" cy="28" r="9"/>',
  };
  const fig = id => `<svg class="m-fig" viewBox="0 0 64 56" aria-hidden="true">${FIG[id]}</svg>`;
  // Hero: a cell with its nucleus and two mitochondria; the nucleus breathes.
  const art = still => `<div class="hero-art m-art nawi-art" aria-hidden="true"><svg viewBox="0 0 224 130"><ellipse class="nw-h-cell" cx="112" cy="65" rx="96" ry="54"/><circle class="nw-h-kern" cx="88" cy="62" r="22">${still ? '' : '<animate attributeName="r" values="21;24;21" dur="3.2s" repeatCount="indefinite"/>'}</circle><circle class="nw-h-nuc" cx="93" cy="57" r="7"/>${[[156, 44, -15], [150, 90, 20]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse class="nw-h-mito" rx="20" ry="9"/><path class="nw-h-cris" d="M-14 0l4-5 4 10 4-10 4 10 4-10 4 5"/></g>`).join('')}</svg></div>`;
  const cheatSheet = ids => {
    const topics = TOPICS.filter(t => ids.includes(t.id)), total = N.Q.filter(q => ids.includes(q.topic)).length;
    const card = q => `<article class="ko-q"><h3><span>${esc(q.label)} · ${q.p} P.</span>${esc(q.q)}</h3><p class="ko-short">${lines(N.shortAnswer(q).replace('**Testantwort:**\n', ''))}</p><p class="ko-why">${N.solutionOf(q, false).map(rich).join('<br>')}</p></article>`;
    return `<section class="m-section"><h2>${total} mögliche SA-Fragen</h2><p class="ko-note">Aus deinen Mitschriften im Ordner NAWI/4KDA und der Wiederholung vom 16.12. Was nicht in den Notizen steht, ist als <b>Grundwissen</b> markiert. Bei den Mitochondrien ist deine Mitschrift korrigiert.</p><div class="ko-btns"><button class="button primary" data-action="m-seq">Der Reihe nach abfragen</button><button class="button secondary" data-action="m-seq" data-order="mix">Zufällige Reihenfolge</button></div>${topics.map(t => `<details class="ko-fold"><summary>${esc(t.title)}<small>${count(t.id)}</small></summary>${N.Q.filter(q => q.topic === t.id).map(card).join('')}</details>`).join('')}</section>`;
  };

  window.WWNawiCourse = {
    key: 'nawi', subject: 'NAWI', engine: N, topics: TOPICS, parts: N.PARTS, allLabel: 'Alles', defaultPart: 'mol', fig, art, cheatSheet, labs: LABS, sheetTitle: 'Lernzettel', focusClass: 'nawi-focus',
    sequence: o => N.sequence(o), sequenceTitle: 'SA-Fragen abfragen', sequenceShort: 'Abfragen',
    line: 'Biologie: Moleküle (Wiederholung), Lebewesen, Zelle', examTitle: 'NAWI-Test',
    testIntro: 'Wähl einen Teil oder alles. Aufzählungen werden automatisch korrigiert, Erklärungen vergleichst du am Ende und hakst die Punkte selbst ab.',
    testSizes: [['full', 12, 'Ganzer Test', '12 Fragen · etwa 35 Minuten'], ['short', 6, 'Kurztest', '6 Fragen · etwa 15 Minuten']],
  };
})();
