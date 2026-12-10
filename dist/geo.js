// Geo (WGV-Test 4KDA, Volkswirtschaft) as a course for the shared practice engine in math.js.
// Adds the answer type "list" (typed terms in any order, or a number) and two labs: the Maslow pyramid with hidden labels
// and a price elasticity calculator with a demand curve. The cheat sheet is the full catalogue of the 28 test questions.
(() => {
  const G = window.WWGeo, M = window.WWMath;
  if (!G || !M) return;
  const { rich } = M;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const lines = text => String(text).split('\n').map(l => rich(l)).join('<br>');

  // ================= Answer type "list" =================
  function listHtml(t, pid) {
    const a = t.answer;
    const field = f => { const id = `geo-${pid}-${f.key}`; return `<div class="m-field geo-field${f.num ? ' geo-num' : ''}" data-key="${f.key}"><label class="m-field-label" for="${id}">${rich(f.label)}</label><div class="m-input"><input id="${id}" type="text" ${f.num ? 'inputmode="decimal"' : ''} autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${f.num ? 'Zahl' : 'Begriff'}"></div><p class="m-field-msg"></p></div>`; };
    const any = !a.fields.some(f => f.from || f.num) && a.fields.length > 1;
    return `<div class="m-fields geo-list">${a.fields.map(field).join('')}</div>${any ? '<p class="geo-note">Reihenfolge egal, kleine Tippfehler zählen.</p>' : ''}`;
  }
  function listMount(host, a, pid, onChange, base) {
    const input = f => host.querySelector(`[data-key="${f.key}"] input`), box = f => input(f).closest('.m-field');
    const mark = (el, cls) => { el.classList.remove('ok', 'bad'); if (cls) el.classList.add(cls); };
    a.fields.forEach(f => input(f).addEventListener('input', () => { mark(box(f)); box(f).querySelector('.m-field-msg').innerHTML = ''; onChange(); }));
    return { ...base, read: () => Object.fromEntries(a.fields.map(f => [f.key, input(f).value])),
      show(res) { res.fields.forEach((r, i) => { const b = box(a.fields[i]); mark(b, r.state === 'ok' ? 'ok' : r.state === 'empty' ? '' : 'bad'); b.querySelector('.m-field-msg').innerHTML = r.msg ? rich(r.msg) : ''; }); },
      lock() { a.fields.forEach(f => { input(f).disabled = true; }); },
      final(res) { res.fields.forEach((r, i) => { const f = a.fields[i]; if (r.state === 'ok') return; const want = f.num ? String(f.num.value).replace('.', ',') : r.want; if (want) box(f).querySelector('.m-field-msg').innerHTML = `${r.msg ? `${rich(r.msg)} ` : ''}<strong>Richtig: ${esc(want)}</strong>`; }); } };
  }
  M.types.list = { ...(M.types.list || {}), html: listHtml, mount: listMount };

  M.types.geoText.html = (_task, pid) => `<textarea id="geo-${pid}-answer" class="qa-typed m-text" rows="3" placeholder="Deine Antwort …" aria-label="Deine Antwort"></textarea>`;
  M.types.geoText.mount = (host, _answer, _pid, onChange, base) => {
    const text = host.querySelector('textarea');
    text.addEventListener('input', onChange);
    return { ...base, read: () => text.value, lock() { text.readOnly = true; } };
  };

  // ================= Labs =================
  // Maslow pyramid as in the book: five levels, labels can be hidden and revealed one by one (for the "Skizziere" question).
  // The two top levels are too narrow for their names: they show the number, the list next to the pyramid shows the name.
  function pyramidLab(host) {
    const P = G.PYR, W = 360, H = 250, step = H / 5;
    const level = (i, shown) => {
      const y1 = H - (i + 1) * step, y2 = H - i * step, half = y => (W / 2) * (y / H), cx = W / 2;
      const pts = `${cx - half(y2)},${y2} ${cx + half(y2)},${y2} ${cx + half(y1)},${y1 + 3} ${cx - half(y1)},${y1 + 3}`;
      return `<g class="geo-lvl${shown ? ' on' : ''}" data-lvl="${i}" role="button" tabindex="0" aria-label="Stufe ${i + 1}"><polygon points="${pts}"/><text x="${cx}" y="${(y1 + y2) / 2 + 5}">${shown ? (i >= 3 ? String(i + 1) : esc(P[i][0])) : (i >= 3 ? '?' : `Stufe ${i + 1} ?`)}</text></g>`;
    };
    const shown = new Set([0, 1, 2, 3, 4]);
    host.innerHTML = `<p class="m-lab-note">So musst du die Pyramide in der SA skizzieren (Frage 1, 5 Punkte). Verdeck die Stufen und tipp sie einzeln an, um dich abzufragen.</p>
      <div class="geo-pyr-wrap"><svg class="geo-pyr" viewBox="0 0 ${W} ${H + 4}" aria-label="Maslowsche Bedürfnispyramide"></svg><ol class="geo-pyr-list" reversed></ol></div>
      <div class="geo-row"><button type="button" class="button secondary" data-geo="hide">Alle verdecken</button><button type="button" class="button secondary" data-geo="show">Alle zeigen</button></div>`;
    const svg = host.querySelector('svg'), list = host.querySelector('.geo-pyr-list');
    const paint = () => { svg.innerHTML = [0, 1, 2, 3, 4].map(i => level(i, shown.has(i))).join(''); list.innerHTML = [4, 3, 2, 1, 0].map(i => `<li class="${shown.has(i) ? '' : 'off'}"><b>${shown.has(i) ? esc(P[i][0]) : '…'}</b><span>${shown.has(i) ? esc(P[i][1]) : ''}</span></li>`).join(''); };
    const flip = i => { if (shown.has(i)) shown.delete(i); else shown.add(i); paint(); };
    svg.addEventListener('click', e => { const g = e.target.closest('[data-lvl]'); if (g) flip(Number(g.dataset.lvl)); });
    svg.addEventListener('keydown', e => { const g = e.target.closest('[data-lvl]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); flip(Number(g.dataset.lvl)); } });
    host.addEventListener('click', e => { const b = e.target.closest('[data-geo]'); if (!b) return; if (b.dataset.geo === 'hide') shown.clear(); else [0, 1, 2, 3, 4].forEach(i => shown.add(i)); paint(); });
    paint();
  }
  // Price elasticity of demand: price rises by p %, quantity falls by q %, e = −q / p.
  function elastLab(host) {
    const st = { p: 10, q: 15 };
    host.innerHTML = `<p class="m-lab-note">Wie im Buchbeispiel Butter: Der Preis steigt um 10 %, die Nachfrage sinkt um 15 %. Verändere die Werte und schau, wie steil die Nachfragekurve wird.</p>
      <div class="geo-el-grid"><div class="geo-el-ctl">${[['p', 'Preis steigt um', 1, 40], ['q', 'Menge sinkt um', 0, 60]].map(([k, l, a, b]) => `<label class="geo-el-row"><span>${l} <b data-out="${k}"></b></span><input type="range" id="geo-el-${k}" min="${a}" max="${b}" value="${st[k]}" data-k="${k}" aria-label="${l}"></label>`).join('')}<div class="geo-el-res" aria-live="polite"></div></div><svg class="geo-el-plot" viewBox="0 0 240 190" aria-hidden="true"></svg></div>`;
    const res = host.querySelector('.geo-el-res'), svg = host.querySelector('svg');
    const fmt = n => (Math.round(n * 100) / 100).toLocaleString('de-DE', { maximumFractionDigits: 2 });
    const paint = () => {
      const e = -st.q / st.p, a = Math.abs(e), kind = st.q === 0 ? 'vollkommen unelastische (starre) Nachfrage' : a < 1 ? 'preisunelastische Nachfrage' : a === 1 ? 'preiseinheitselastische Nachfrage' : 'preiselastische Nachfrage';
      host.querySelector('[data-out="p"]').textContent = `${st.p} %`; host.querySelector('[data-out="q"]').textContent = `${st.q} %`;
      res.innerHTML = `<div class="geo-el-f">e = −${st.q} % ÷ ${st.p} % = <b>${fmt(e)}</b></div><div>Betrag ${fmt(a)} ${a < 1 ? '&lt; 1' : a === 1 ? '= 1' : '&gt; 1'} → <b>${kind}</b></div>`;
      // Curve through (Q1, P1) and (Q2, P2) with Q1 = 120, P1 = 130 (SVG units).
      const Q1 = 120, P1 = 130, P2 = P1 - st.p * 2, Q2 = Q1 - Q1 * st.q / 100, ox = 30, oy = 170;
      // SVG y grows downwards, so a higher price is a smaller y. The curve is cut where it leaves the plot.
      const slope = (P2 - P1) / ((Q2 - Q1) || -0.001), x = q => ox + q, y = p => p, clampQ = q => Math.max(0, Math.min(196, q));
      const qAt = p => Q1 + (p - P1) / slope, qa = clampQ(qAt(24)), qb = clampQ(qAt(oy - 2)), lineAt = q => P1 + slope * (q - Q1);
      const xa = Math.min(qa, qb), xb = Math.max(qa, qb);
      svg.innerHTML = `<path class="geo-ax" d="M${ox} 12V${oy}H232"/><text class="geo-axl" x="${ox + 4}" y="14">Preis</text><text class="geo-axl" x="228" y="${oy - 6}" text-anchor="end">Menge</text>
        ${st.q === 0 ? `<path class="geo-curve" d="M${x(Q1)} 24V${oy}"/>` : `<path class="geo-curve" d="M${x(xa)} ${y(lineAt(xa)) }L${x(xb)} ${y(lineAt(xb))}"/>`}
        <path class="geo-guide" d="M${ox} ${y(P1)}H${x(Q1)}V${oy}M${ox} ${y(P2)}H${x(Q2)}V${oy}"/><circle class="geo-dot" cx="${x(Q1)}" cy="${y(P1)}" r="4"/><circle class="geo-dot b" cx="${x(Q2)}" cy="${y(P2)}" r="4"/>
        <text class="geo-axl" x="${ox - 4}" y="${y(P1) + 4}" text-anchor="end">P₁</text><text class="geo-axl" x="${ox - 4}" y="${y(P2) + 4}" text-anchor="end">P₂</text><text class="geo-axl" x="${x(Q1)}" y="${oy + 14}" text-anchor="middle">Q₁</text><text class="geo-axl" x="${x(Q2) - (st.q < 8 ? 12 : 0)}" y="${oy + 14}" text-anchor="middle">Q₂</text>`;
    };
    host.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => { st[el.dataset.k] = Number(el.value); paint(); }));
    paint();
  }
  const LABS = { pyramid: pyramidLab, elast: elastLab };

  // ================= Course =================
  const V = 'Grundlagen der Volkswirtschaft', P = 'Produktionsfaktoren', MP = 'Markt und Preis', K = 'Volkswirtschaftliche Kennzahlen';
  const qs = topic => G.TOPICS_OF[topic].join(', ');
  const TOPICS = [
    { id: 'basics', group: V, title: 'Wirtschaften', sub: `Bedürfnisse, Kennzahlen · Fragen ${qs('basics')}`, lab: 'pyramid', intro: 'Wirtschaften heißt, bewusst mit knappen Ressourcen jene Güter herzustellen, die unsere Bedürfnisse möglichst gut befriedigen.',
      rules: [['Maslow (von unten)', 'Grund · Sicherheit · Soziale · Anerkennung · Selbstverwirklichung', 'Nach der Dringlichkeit befriedigt.'], ['Basic Needs', '= Existenzbedürfnisse', 'z. B. ausreichende Ernährung, Kleidung, Wohnmöglichkeit, medizinische Versorgung'], ['Minimalprinzip', 'Ziel fix, Mitteleinsatz möglichst gering', ''], ['Maximalprinzip', 'Mittel fix, Ziel möglichst hoch', ''], ['Kennzahlen', 'Wirtschaftlichkeit = **wertmäßig** (Leistungen : Kosten) · Produktivität = **mengenmäßig** (Output : Input) · Rentabilität = Verzinsung des Kapitals', '']],
      pitfalls: ['Wirtschaftlichkeit ist wertmäßig (Geld), Produktivität mengenmäßig.', 'Bei Basic Needs auch das Wort **Existenzbedürfnisse** nennen, nicht nur Beispiele.'] },
    { id: 'vwl', group: V, title: 'Volkswirtschaftslehre und Ziele', sub: `BWL/VWL, Mikro/Makro, Vieleck · Fragen ${qs('vwl')}`, lab: null, intro: 'Die Wirtschaftswissenschaften gliedern sich in Betriebswirtschaftslehre (BWL) und Volkswirtschaftslehre (VWL).',
      rules: [['BWL', 'Prozesse und Abläufe in einem Unternehmen', 'z. B. Beschaffung, Marketing, Controlling'], ['VWL', 'Verhalten von Individuen auf Märkten + gesamtwirtschaftliche Fragestellungen', ''], ['Mikro / Makro', 'kleinste Einheit / gesamtwirtschaftliche Phänomene', 'Mikros = klein, Makros = groß'], ['Ceteris paribus', '„unter sonst gleichen Bedingungen“', ''], ['Magisches Vieleck', 'Wachstum · Geldwertstabilität · Vollbeschäftigung · Budget · Einkommensverteilung · Umwelt · soziale Sicherheit · außenwirtschaftliches Gleichgewicht', '„magisch“: schwer gleichzeitig zu erreichen']],
      pitfalls: ['Vollbeschäftigung laut Eurostat: Arbeitslosigkeit unter **4 %**.', 'EZB-Ziel: Inflationsrate knapp unter **2 %**.'] },
    { id: 'factors', group: P, title: 'Boden, Arbeit, Bildung', sub: `Arbeitsteilung, Ertragsgesetz · Fragen ${qs('factors')}`, lab: null, intro: 'Produktionsfaktoren sind die eingesetzten Mittel, die für die Produktion von Sachgütern oder für die Erbringung von Dienstleistungen benötigt werden.',
      rules: [['Produktionsfaktoren', 'Boden, Arbeit, Kapital + Bildung, Know-how, technischer Fortschritt', ''], ['Boden als', 'Anbau · Abbau · Standort', 'Merkmale: unvermehrbar, unbeweglich, unzerstörbar'], ['Arbeitsteilung', 'Aufteilung ursprünglich geschlossener Arbeitsvorgänge auf verschiedene Personen, Personengruppen oder Wirtschaftseinheiten', 'Ziel: Erhöhung der Produktion bzw. der Produktivität'], ['Arten', 'zwischenbetrieblich (international, national) · innerbetrieblich', 'national: vertikal oder horizontal']],
      pitfalls: ['„Zwischenbetrieblich“ allein reicht nicht: international **und** national nennen.', 'Ertragsgesetz: Boden konstant, Arbeit variabel (Turgot).'] },
    { id: 'capital', group: P, title: 'Kapital, Sparen, Investieren', sub: `Kapitalformen, Sparmotive · Fragen ${qs('capital')}`, lab: null, intro: 'Kapital im volkswirtschaftlichen Sinn sind alle an der Erzeugung von Gütern beteiligten materiellen und immateriellen Produktionsmittel (= Kapitalstock).',
      rules: [['Kapitalformen', 'Geldkapital · Real- oder Sachkapital · Sozialkapital', 'Sozialkapital = Infrastruktur'], ['Sparmotive', 'Zwecksparen · Ertragssparen · Vorsorgesparen', 'Sparquote = Anteil der Ersparnisse am Einkommen'], ['Bruttoinvestitionen', 'Erweiterung · Rationalisierung · Lager · Ersatz (Reinvestition)', 'Netto = über der Abschreibung'], ['Multiplikator', 'je niedriger die Sparneigung, desto stärker', '']],
      pitfalls: ['Ersatzinvestitionen sind **keine** Nettoinvestitionen.', 'Rationalisierungsinvestition verbessert in erster Linie die **Produktivität**.'] },
    { id: 'market', group: MP, title: 'Markt', sub: `Angebot, Nachfrage, Marktformen · Fragen ${qs('market')}`, lab: null, intro: 'Ein Markt liegt vor, wenn Nachfrager und Anbieter zusammentreffen und in wirtschaftliche Beziehung treten.',
      rules: [['Angebot', 'Menge, die zu einem bestimmten Preis **verkauft** werden soll', 'steigende Angebotsfunktion'], ['Nachfrage', 'Menge, die zu einem bestimmten Preis **gekauft** werden soll', 'fallende Nachfragefunktion'], ['Vollkommener Markt', 'homogen · Markttransparenz · keine räumliche/zeitliche Differenzierung · offener Zugang · keine Präferenzen', ''], ['Polypol', 'gleichartige Güter · viele Teilnehmer · geringe Marktanteile · hohe Transparenz · leichter Zugang', ''], ['1. Gossen', 'Nutzen nimmt mit jeder weiteren Einheit ab', 'Grenznutzen kann negativ werden']],
      pitfalls: ['Vollkommener Markt (Frage 17) und Polypol (Frage 19) nicht verwechseln: ähnlich, aber andere Wörter.', 'Die vollständige Konkurrenz gibt es in der Realität nicht.'] },
    { id: 'price', group: MP, title: 'Preis', sub: `Preisarten, Staat, Elastizität · Fragen ${qs('price')}`, lab: 'elast', intro: 'Der Preis ist der in Geld ausgedrückte Tauschwert eines Gutes.',
      rules: [['Preisarten', 'frei · staatlich beeinflusst · staatlich festgesetzt', ''], ['Staat', 'Höchstpreis · Mindestpreis · Subventionen/Transferzahlungen · Steuern', ''], ['Preiselastizität', '% Veränderung der Menge ÷ % Veränderung des Preises', '< 1 unelastisch · = 1 einheitselastisch · > 1 elastisch'], ['Substitution / Komplement', 'einander ersetzen / miteinander gebraucht', 'Butter–Margarine / Skier–Skibindungen']],
      pitfalls: ['Die Elastizität der Nachfrage ist meist negativ: interpretiert wird der **Betrag**.', 'Höchstpreis → Nachfrageüberschuss, Mindestpreis → Angebotsüberschuss.'] },
    { id: 'gdp', group: K, title: 'Kreislauf und BIP', sub: `Wirtschaftskreislauf, BIP, BNE · Fragen ${qs('gdp')}`, lab: null, intro: 'Die Wirtschaft funktioniert wie ein Kreislauf nach dem Prinzip „Geben und Nehmen“ zwischen den Wirtschaftsteilnehmern.',
      rules: [['Teilnehmer', 'Unternehmen · private Haushalte · Staat · Banken · Ausland', ''], ['Ströme', 'realer Strom (Güter) · monetärer Strom (Geld)', ''], ['Wertschöpfung', 'Verkaufserlös je Stufe − Summe der Vorleistungen', ''], ['BIP / BNE', 'Inlandsprinzip / Inländerprinzip', 'S. 47'], ['BIP pro Kopf', 'BIP ÷ Bevölkerungsanzahl', ''], ['nominell / real', 'Preise des laufenden Jahres / eines Basisjahres', '']],
      pitfalls: ['BIP = innerhalb der Volkswirtschaft hergestellt (Inlandsprinzip). BNE = von Inländern hergestellt (Inländerprinzip).', 'Unentgeltliche Leistungen, Heimwerken und Schwarzarbeit zählen nicht zum BIP.'] },
  ];
  const FIG = {
    basics: '<path d="M32 6L56 50H8z"/><path class="a" d="M18 32h28M13 41h38M23 23h18"/>',
    vwl: '<circle cx="32" cy="28" r="20"/><path class="a" d="M32 8v40M12 28h40"/><circle cx="32" cy="28" r="7"/>',
    factors: '<path d="M8 46h48"/><path class="a" d="M14 46V30l10-8 10 8v16"/><path d="M40 46V20h10v26"/>',
    capital: '<circle cx="24" cy="32" r="14"/><circle class="a" cx="40" cy="24" r="14"/>',
    market: '<path d="M10 10v38h46"/><path class="a" d="M14 14l36 30M14 44l36-30"/>',
    price: '<path d="M10 22L30 8h22v22L32 50z"/><circle class="a" cx="42" cy="18" r="4"/>',
    gdp: '<path d="M10 46h46"/><path class="a" d="M14 46V34M26 46V26M38 46V18M50 46V10"/>',
  };
  const fig = id => `<svg class="m-fig" viewBox="0 0 64 56" aria-hidden="true">${FIG[id]}</svg>`;
  // Hero: supply and demand cross while the equilibrium dot pulses.
  const art = still => `<div class="hero-art m-art geo-art" aria-hidden="true"><svg viewBox="0 0 224 130"><path class="geo-a-ax" d="M24 12v104h188"/><path class="geo-a-s" d="M40 108L196 22"/><path class="geo-a-d" d="M40 22L196 108"/><circle class="geo-a-e" cx="118" cy="65" r="7">${still ? '' : '<animate attributeName="r" values="6;10;6" dur="2.6s" repeatCount="indefinite"/>'}</circle><text x="200" y="20">S</text><text x="200" y="116">D</text><text x="128" y="58">E</text></svg></div>`;
  // Cheat sheet: short exam answers followed by the book answers.
  const cheatSheet = () => {
    const short = (q, part, label) => {
      const list = q.n === 1 ? 'ol' : 'ul';
      return `<p><strong>${label}</strong></p><${list}>${G.testAnswer(q, part).map(line => `<li><strong>${rich(line)}</strong></li>`).join('')}</${list}>`;
    };
    const card = q => {
      const answers = q.kind === 'goal' ? short(q, 0, 'Testantwort 7a') + short(q, 1, 'Testantwort 7b') : short(q, 0, 'Testantwort');
      return `<article class="geo-q${q.missing ? ' missing' : ''}"><header><span class="geo-qn">${q.n}</span><h3>${esc(q.q)}</h3><span class="geo-qp">${q.p} P.</span></header><div class="geo-qa">${answers}<p>${lines(G.bookAnswer(q))}</p></div>${q.note ? `<p class="geo-qnote">${rich(q.note)}</p>` : ''}</article>`;
    };
    const total = G.Q.reduce((s, q) => s + q.p, 0);
    return `<section class="m-section"><h2>Alle ${G.Q.length} Testfragen · ${total} Punkte</h2><p class="geo-sheet-intro">Zu jeder Frage steht zuerst die kurze Testantwort, danach die Erklärung aus dem Buch.</p><div class="geo-seq-start"><button class="button primary" data-action="m-seq">Der Reihe nach abfragen</button><button class="button secondary" data-action="m-seq" data-order="mix">Zufällige Reihenfolge</button></div><div class="geo-sheet">${G.Q.map(card).join('')}</div></section>`;
  };

  window.WWGeoCourse = {
    key: 'geo', subject: 'Geo', engine: G, topics: TOPICS, fig, art, cheatSheet, labs: LABS, sheetTitle: 'Alle Testfragen', focusClass: 'geo-focus',
    // Fragen abfragen: all 28 questions one by one, answered and graded right away (math.js startRound({ seq })).
    sequence: o => G.sequence(o), sequenceTitle: 'Testfragen abfragen', sequenceShort: 'Abfragen',
    line: `Volkswirtschaft · ${G.Q.length} Testfragen · ${TOPICS.length} Themen`, examTitle: 'WGV-Test',
    testIntro: 'Die echten Testfragen vom Fragenblatt mit ihren Punkten. Aufzählungen werden automatisch korrigiert, Erklärungen vergleichst du am Ende mit dem Buch und hakst die Punkte selbst ab.',
    testSizes: [['full', 28, 'Ganzer Test', 'alle 28 Fragen · 80 Punkte · etwa 50 Minuten'], ['half', 14, 'Halber Test', '14 zufällige Fragen · etwa 25 Minuten'], ['short', 7, 'Kurztest', '7 zufällige Fragen · etwa 12 Minuten']],
  };
})();
