// Informatik as a course for the shared practice engine in math.js, plus the code editor answer type (editor + mini browser).
(() => {
  const I = window.WWInfo, M = window.WWMath;
  if (!I || !M) return;
  const { rich } = M;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ICON = d => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const PLAY = ICON('<path d="M7 5v14l11-7z"/>'), RESET = ICON('<path d="M4 4v6h6"/><path d="M20 12a8 8 0 0 1-14.9 4M4 10a8 8 0 0 1 14.9-4"/>');
  const KEYS = ['{', '}', '(', ')', ';', '"', '=', '+', '<', '>', '.', ','];

  // ================= Code editor answer type =================
  function editorHtml(a, pid, o = {}) {
    const name = a.file || 'script.js', page = (a.file || 'index.js').replace(/\.js$/, '.html');
    return `<div class="cx" data-cx="${pid}">
      ${o.noFile ? '' : `<details class="cx-file"><summary>${ICON('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>')}<span>So sieht <b>${esc(page)}</b> aus</span></summary><pre class="code-view"><code>${I.highlight(a.html, 'html')}</code></pre></details>`}
      <div class="cx-grid">
        <div class="cx-editor">
          <div class="cx-tab"><span class="cx-js">JS</span>${esc(name)}<button type="button" class="cx-reset" data-cx-reset title="Auf den Anfang zurücksetzen" aria-label="Code zurücksetzen">${RESET}</button></div>
          <div class="cx-ed"><div class="cx-lines" aria-hidden="true"></div><div class="cx-area"><pre class="cx-hl" aria-hidden="true"><code></code></pre><textarea class="cx-ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Dein JavaScript-Code"></textarea></div></div>
          <div class="cx-keys" aria-label="Sonderzeichen">${KEYS.map(k => `<button type="button" data-k="${esc(k)}" tabindex="-1">${esc(k)}</button>`).join('')}<button type="button" data-k="tab" tabindex="-1" class="cx-tabkey">⇥</button></div>
        </div>
        <div class="cx-browser">
          <div class="cx-bar"><span class="cx-dots"><i></i><i></i><i></i></span><span class="cx-url">${esc(page)}</span><button type="button" class="cx-run" data-cx-run>${PLAY}Ausführen</button></div>
          <div class="cx-page"></div>
          <div class="cx-log" aria-live="polite"><p class="cx-empty">Tippe auf „Ausführen“, um deinen Code wie im Browser zu starten.</p></div>
        </div>
      </div>
      <ul class="m-criteria cx-criteria" hidden></ul>
      <div class="cx-model" hidden></div>
    </div>`;
  }
  // The preview shows the page elements with the text and style the sandbox gave them; buttons can be clicked.
  function renderPage(host, a, els) {
    const box = host.querySelector('.cx-page'); box.textContent = '';
    for (const spec of a.page) {
      const node = document.createElement(['h1', 'h2', 'p', 'div', 'button', 'span'].includes(spec.tag) ? spec.tag : 'div');
      const el = spec.id ? els?.get(spec.id) : null;
      node.textContent = el ? el._text.replace(/<[^>]*>/g, '') : spec.text ?? '';
      if (spec.id && (a.css || '').includes(`#${spec.id}`)) node.classList.add('cx-boxed');
      if (el) for (const [k, v] of Object.entries(el.style)) { try { node.style[k] = String(v); } catch {} }
      if (spec.tag === 'button') { node.type = 'button'; node.dataset.cxClick = spec.id || ''; }
      box.append(node);
    }
  }
  function mountEditor(host, a, pid, onChange, base) {
    const root = host.querySelector('.cx'), ta = root.querySelector('.cx-ta'), hl = root.querySelector('.cx-hl code'), pre = root.querySelector('.cx-hl'), gutter = root.querySelector('.cx-lines'), log = root.querySelector('.cx-log');
    let locked = false, live = null;
    ta.value = a.starter || '';
    const paint = () => {
      hl.innerHTML = I.highlight(ta.value) + '\n';
      const n = ta.value.split('\n').length;
      gutter.innerHTML = Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join('');
      ta.style.height = 'auto'; ta.style.height = `${Math.max(ta.scrollHeight, 220)}px`;
    };
    const sync = () => { pre.scrollLeft = ta.scrollLeft; };
    const insert = (text, back = 0) => {
      const s = ta.selectionStart, e = ta.selectionEnd;
      ta.setRangeText(text, s, e, 'end');
      if (back) ta.selectionStart = ta.selectionEnd = ta.selectionStart - back;
      paint(); onChange();
    };
    ta.addEventListener('input', () => { paint(); onChange(); });
    ta.addEventListener('scroll', sync);
    ta.addEventListener('keydown', e => {
      if (locked) return;
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); document.querySelector('[data-action="m-check"]')?.click(); return; }
      if (e.key === 'Tab') {
        e.preventDefault();
        const s = ta.selectionStart, lineStart = ta.value.lastIndexOf('\n', s - 1) + 1;
        if (e.shiftKey) { if (ta.value.slice(lineStart, lineStart + 4) === '    ') { ta.setRangeText('', lineStart, lineStart + 4, 'preserve'); ta.selectionStart = ta.selectionEnd = Math.max(lineStart, s - 4); paint(); onChange(); } }
        else insert('    ');
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const s = ta.selectionStart, line = ta.value.slice(ta.value.lastIndexOf('\n', s - 1) + 1, s), indent = line.match(/^\s*/)[0];
        const open = /[{(]\s*$/.test(line), close = /^\s*[})]/.test(ta.value.slice(s));
        if (open && close) { insert(`\n${indent}    \n${indent}`, indent.length + 1); return; }
        insert(`\n${indent}${open ? '    ' : ''}`);
        return;
      }
      if (e.key === '}') {
        const s = ta.selectionStart, lineStart = ta.value.lastIndexOf('\n', s - 1) + 1, before = ta.value.slice(lineStart, s);
        if (/^\s+$/.test(before) && before.length >= 4) { e.preventDefault(); ta.setRangeText('}', s - 4, s, 'end'); paint(); onChange(); }
      }
    });
    root.querySelector('.cx-keys').addEventListener('pointerdown', e => e.preventDefault());
    root.querySelector('.cx-keys').addEventListener('click', e => {
      const b = e.target.closest('[data-k]'); if (!b || locked) return;
      const k = b.dataset.k;
      if (k === 'tab') insert('    '); else if (k === '"') insert('""', 1); else if (k === '(') insert('()', 1); else if (k === '{') insert('{}', 1); else insert(k);
      ta.focus({ preventScroll: true });
    });
    root.querySelector('[data-cx-reset]').addEventListener('click', () => { if (locked) return; ta.value = a.starter || ''; paint(); onChange(); });
    const addLog = (cls, label, text) => { log.querySelector('.cx-empty')?.remove(); const li = document.createElement('div'); li.className = `cx-msg ${cls}`; li.innerHTML = `<b>${esc(label)}</b><span></span>`; li.querySelector('span').textContent = text; log.append(li); log.scrollTop = log.scrollHeight; };
    function runLive() {
      log.innerHTML = '';
      live = I.run(ta.value, a.page, { live: {
        prompt: msg => { const v = window.prompt(msg ?? ''); addLog('in', `prompt: ${msg ?? ''}`, v === null ? 'Abbrechen (null)' : v); return v; },
        alert: t => addLog('al', 'alert', t), log: t => addLog('lg', 'console.log', t), onChange: () => {},
      } }, a.expose || []);
      if (live.error) addLog('err', 'Fehler', I.explain(live.error, live.errorLine).replace(/\*\*|`/g, ''));
      else if (!log.children.length) addLog('ok', 'Fertig', a.page.some(p => p.tag === 'button') ? 'Code ist gelaufen. Klick auf den Button in der Seite.' : 'Code ist gelaufen.');
      renderPage(root, a, live.els);
    }
    root.querySelector('[data-cx-run]').addEventListener('click', runLive);
    root.querySelector('.cx-page').addEventListener('click', e => {
      const b = e.target.closest('[data-cx-click]'); if (!b) return;
      if (!live?.els) { addLog('lg', 'Hinweis', 'Zuerst „Ausführen“ drücken, dann reagiert der Button.'); return; }
      const el = live.els.get(b.dataset.cxClick);
      try { el?.click(); } catch (err) { addLog('err', 'Fehler', I.explain(err).replace(/\*\*|`/g, '')); }
      renderPage(root, a, live.els);
    });
    renderPage(root, a, null); paint();
    const list = root.querySelector('.cx-criteria');
    return { ...base, read: () => ({ code: ta.value }),
      show(res) { list.hidden = !res.criteria?.length; list.innerHTML = (res.criteria || []).map(c => `<li class="${c.ok ? 'ok' : 'bad'}">${ICON(c.ok ? '<path d="m5 12 5 5 9-10"/>' : '<path d="M6 6l12 12M18 6 6 18"/>')}<span>${rich(c.label)}</span></li>`).join(''); },
      lock() { locked = true; ta.readOnly = true; root.classList.add('locked'); },
      final() { const m = root.querySelector('.cx-model'); if (!a.model) return; m.hidden = false; m.innerHTML = `<div class="qa-solution-label">${ICON('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/>')}Musterlösung</div><pre class="code-view"><code>${I.highlight(a.model)}</code></pre>`; } };
  }
  M.types.code = { ...(M.types.code || {}), html: (t, pid) => editorHtml(t.answer, pid), mount: (host, a, pid, onChange, base) => mountEditor(host, a, pid, onChange, base) };

  // ================= Course =================
  const G = 'Grundlagen', F = 'Funktionen', W = 'Webseite steuern', D = 'Entscheidungen';
  const TOPICS = [
    { id: 'var', group: G, title: 'Variablen und Datentypen', sub: 'let, const, Text und Zahlen, +', lab: null, intro: 'Variablen speichern Werte. Ob ein Wert Text oder Zahl ist, entscheidet, was `+` macht.',
      rules: [['let', '`let leben = 10;`', 'Für Werte, die sich ändern. Später ohne let: `leben = leben - 1;`'], ['const', '`const max = 100;`', 'Für Werte, die gleich bleiben. Neu zuweisen gibt einen Fehler.'], ['Datentypen', 'String `"Hallo"` · Number `42` · Boolean `true`', 'Alles in Anführungszeichen ist Text, auch `"5"`.'], ['Text verbinden', '`"Hallo " + name + "!"`', 'Ist ein Teil Text, verbindet `+`. Nur Zahlen werden gerechnet: `"4" + 7` ergibt "47".']],
      pitfalls: ['`"Summe: " + a + b` hängt a und b nur an. Mit Klammern rechnen: `"Summe: " + (a + b)`.', 'Eine Variable nur **einmal** mit let anlegen.', 'Variablennamen ohne Leerzeichen, nicht mit einer Zahl anfangen, `name` und `Name` sind verschieden.'] },
    { id: 'io', group: G, title: 'prompt, alert und Number', sub: 'Eingabe, Ausgabe, umwandeln', lab: null, intro: '`prompt` fragt, `alert` zeigt an, `Number` macht aus Text eine Zahl.',
      rules: [['prompt', '`let name = prompt("Wie heißt du?");`', 'Liefert immer **Text** (bei Abbrechen null).'], ['alert', '`alert("Hallo " + name);`', 'Zeigt ein Fenster mit OK-Knopf.'], ['Number', '`let zahl = Number(prompt("Zahl?"));`', 'Ohne Number: `"17" + 1` ergibt "171". `Number("abc")` ergibt NaN.']],
      pitfalls: ['Zum Rechnen **immer** `Number(prompt(...))`.', '`prompt` speichert man in einer Variable, `alert` braucht man nicht zu speichern.', 'Text immer in **gerade** Anführungszeichen "…", nicht „…“.'] },
    { id: 'scope', group: G, title: 'Lokale und globale Variablen', sub: 'Wo gilt eine Variable?', lab: null, intro: 'Eine Variable gilt dort, wo sie angelegt wird: in der Funktion (lokal) oder außerhalb (global).',
      rules: [['Global', 'außerhalb aller Funktionen', 'Gilt überall. Funktionen können sie lesen und ändern. Für Zähler wie `leben`.'], ['Lokal', 'mit let **in** einer Funktion', 'Gibt es nur in der Funktion und wird bei jedem Aufruf neu angelegt.'], ['Ändern statt neu anlegen', '`leben = leben - 1;` (ohne let)', 'Mit let in der Funktion entsteht eine neue lokale Variable mit gleichem Namen.']],
      pitfalls: ['Ein Zähler **in** der Funktion startet bei jedem Klick neu.', 'Lokale Variablen außerhalb benutzen gibt „… is not defined“.', 'Parameter sind auch lokal.'] },
    { id: 'func', group: F, title: 'Funktionen schreiben und aufrufen', sub: 'function, Aufruf, prompt und alert darin', lab: null, intro: 'Eine Funktion fasst Code unter einem Namen zusammen. Er läuft erst, wenn man sie aufruft.',
      rules: [['Festlegen', '`function begruesse() { … }`', 'Name, runde Klammern, geschwungene Klammern.'], ['Aufrufen', '`begruesse();`', 'Ohne Aufruf passiert nichts. In der SA: „Rufe die Funktion auf“ → ganz unten hinschreiben.'], ['Mit prompt und alert', '`let name = prompt("…"); alert("Hallo " + name);`', 'Beides steht **in** der Funktion.']],
      pitfalls: ['Den Aufruf am Ende nicht vergessen: `zeigeNote();`', 'Funktionsnamen genau wie in der Angabe schreiben (Groß/klein).', 'Jede `{` braucht eine `}`.'] },
    { id: 'param', group: F, title: 'Parameter und Rückgabewert', sub: 'Werte hinein, Ergebnis mit return heraus', lab: null, intro: 'Parameter bringen Werte in die Funktion, `return` gibt ein Ergebnis zurück.',
      rules: [['Parameter', '`function addiere(zahl1, zahl2) {`', 'Platzhalter, die beim Aufruf Werte bekommen: `addiere(4, 7)`.'], ['return', '`return zahl1 + zahl2;`', 'Gibt das Ergebnis an die Aufrufstelle zurück. Danach endet die Funktion.'], ['Ergebnis speichern', '`let summe = addiere(4, 7); alert("Summe: " + summe);`', 'Die Funktion selbst zeigt nichts an, das macht der alert danach.']],
      pitfalls: ['Ohne `return` kommt **undefined** zurück.', '`alert` in der Funktion ist kein Rückgabewert.', 'Die Reihenfolge zählt: Der erste Wert kommt in den ersten Parameter.'] },
    { id: 'dom', group: W, title: 'Elemente holen und ändern', sub: 'getElementById, textContent, style', lab: 'play', intro: 'Mit JavaScript kann man die Webseite ändern: Element holen, Text oder Aussehen setzen.',
      rules: [['Element holen', '`let box = document.getElementById("ergebnis");`', 'Die id aus dem HTML, in Anführungszeichen, ohne #.'], ['Text ändern', '`box.textContent = "Sehr gut";`', 'Ersetzt den ganzen Text.'], ['Aussehen ändern', '`box.style.backgroundColor = "green";`', 'Auch `style.color`, `style.fontSize = "30px"`. Ohne Bindestrich, zweites Wort groß.']],
      pitfalls: ['`getElementById`: großes **I**, kleines **d**.', '`textContent` mit großem **C**.', '`style.background-color` geht nicht, richtig: `style.backgroundColor`.', 'Farbwerte in Anführungszeichen: `"red"`.'] },
    { id: 'event', group: W, title: 'Klick-Events', sub: 'addEventListener und Zähler', lab: null, intro: 'Ein Event-Listener führt eine Funktion aus, wenn auf einen Button geklickt wird.',
      rules: [['Verbinden', '`document.getElementById("schaden").addEventListener("click", schaden);`', 'Der Funktionsname **ohne** Klammern.'], ['Zähler', '`let leben = 10;` außerhalb, in der Funktion `leben = leben - 1;`', 'Global, damit der Wert zwischen den Klicks bleibt.'], ['Anzeige', '`… .textContent = "Leben: " + leben;`', 'Nach jeder Änderung neu hineinschreiben.']],
      pitfalls: ['`addEventListener("click", schaden())` ruft die Funktion **sofort** auf.', 'Das Ereignis heißt `"click"`, nicht `"onclick"`.', 'Zähler nicht in der Funktion mit let anlegen.'] },
    { id: 'if', group: D, title: 'if, else if, else', sub: 'Entscheidungen und Vergleiche', lab: null, intro: 'Mit if prüft man eine Bedingung. Mit else if prüft man weitere, else fängt den Rest.',
      rules: [['Aufbau', '`if (punkte >= 85) { … } else if (punkte >= 70) { … } else { … }`', 'Der erste passende Zweig wird ausgeführt, der Rest übersprungen.'], ['Reihenfolge', 'Mit dem größten Wert anfangen', 'Bei `>=` zuerst 85, dann 70, dann 50.'], ['Vergleiche', '`==` gleich · `!=` ungleich · `<` `>` · `<=` `>=`', '`=` ist Zuweisung, kein Vergleich.']],
      pitfalls: ['`=>` ist kein Vergleich, richtig: `>=`.', '`else if` getrennt schreiben, nach `else` keine Bedingung.', 'Die Bedingung immer in runde Klammern.'] },
  ];
  const FIG = {
    var: '<rect x="10" y="16" width="20" height="24" rx="4"/><rect class="a" x="34" y="16" width="20" height="24" rx="4"/><path d="M16 28h8M40 28h8"/>',
    io: '<rect x="8" y="12" width="48" height="32" rx="6"/><path class="a" d="M16 24h20M16 32h12"/><path d="M42 30l4 4 4-4"/>',
    scope: '<rect x="6" y="8" width="52" height="40" rx="6"/><rect class="a" x="18" y="18" width="28" height="20" rx="4"/>',
    func: '<path d="M18 10c-6 0-6 6-6 10s-4 8-4 8 4 4 4 8 0 10 6 10M46 10c6 0 6 6 6 10s4 8 4 8-4 4-4 8 0 10-6 10"/><path class="a" d="M26 28h12"/>',
    param: '<path d="M6 28h14M44 28h14"/><rect x="20" y="16" width="24" height="24" rx="5"/><path class="a" d="M14 22l6 6-6 6M52 22l6 6-6 6"/>',
    dom: '<rect x="8" y="10" width="48" height="36" rx="5"/><path d="M8 20h48"/><rect class="a" x="16" y="26" width="32" height="12" rx="3"/>',
    event: '<rect x="12" y="18" width="34" height="16" rx="8"/><path class="a" d="M36 30l14 6-6 2-2 6z"/>',
    if: '<path d="M32 6v14M32 20 16 36M32 20l16 16"/><circle class="a" cx="16" cy="42" r="6"/><circle cx="48" cy="42" r="6"/>',
  };
  const fig = id => `<svg class="m-fig" viewBox="0 0 64 56" aria-hidden="true">${FIG[id]}</svg>`;
  // A code window that types itself and a popup that pops.
  const art = still => `<div class="hero-art m-art info-art" aria-hidden="true"><svg viewBox="0 0 224 130"><rect class="info-win" x="30" y="14" width="164" height="102" rx="12"/><path class="info-bar" d="M30 34h164"/><circle class="info-dot" cx="44" cy="24" r="3.5"/><circle class="info-dot" cx="56" cy="24" r="3.5"/><circle class="info-dot" cx="68" cy="24" r="3.5"/>${[[46, 50, 60], [58, 64, 92], [58, 78, 70], [46, 92, 34]].map(([x, y, w], i) => `<rect class="info-line${i === 1 ? ' b' : ''}" x="${x}" y="${y}" height="7" rx="3.5" width="${w}">${still ? '' : `<animate attributeName="width" values="0;${w};${w};0" keyTimes="0;.25;.85;1" dur="6s" begin="${i * 0.5}s" repeatCount="indefinite"/>`}</rect>`).join('')}<g class="info-pop">${still ? '' : '<animateTransform attributeName="transform" type="scale" values="0;1;1;0" keyTimes="0;.45;.85;1" dur="6s" repeatCount="indefinite" additive="sum"/>'}<rect x="120" y="70" width="64" height="34" rx="8"/><path d="M130 82h40M130 92h22"/></g></svg></div>`;
  const cheatSheet = () => {
    const block = (title, code, note) => `<article class="m-rule info-sheet"><span>${esc(title)}</span><pre class="code-view"><code>${I.highlight(code)}</code></pre>${note ? `<p>${rich(note)}</p>` : ''}</article>`;
    return `<section class="m-section"><h2>Die vier SA-Aufgaben als Muster</h2><div class="m-rules info-sheets">${[
      ['1. Funktion mit prompt und alert', 'function begruesse() {\n    let name = prompt("Wie heißt du?");\n    alert("Hallo " + name + ", willkommen!");\n}\n\nbegruesse();', 'Funktion schreiben und **unten aufrufen**.'],
      ['2. if / else if mit Box', 'function zeigeNote() {\n    let punkte = Number(prompt("Wie viele Punkte (0 bis 100)?"));\n    let box = document.getElementById("ergebnis");\n\n    if (punkte >= 85) {\n        box.textContent = "Sehr gut";\n        box.style.backgroundColor = "green";\n    } else if (punkte >= 70) {\n        box.textContent = "Gut";\n        box.style.backgroundColor = "lightgreen";\n    } else if (punkte >= 50) {\n        box.textContent = "Genügend";\n        box.style.backgroundColor = "orange";\n    } else {\n        box.textContent = "Nicht genügend";\n        box.style.backgroundColor = "red";\n    }\n}\n\nzeigeNote();', 'Mit dem **größten** Wert anfangen.'],
      ['3. Klick-Event mit Zähler', 'let leben = 10;\n\nfunction schaden() {\n    leben = leben - 1;\n    document.getElementById("leben").textContent = "Leben: " + leben;\n\n    let status = document.getElementById("status");\n    if (leben > 5) {\n        status.textContent = "Alles gut";\n    } else if (leben > 0) {\n        status.textContent = "Pass auf!";\n    } else {\n        status.textContent = "Game over";\n    }\n}\n\ndocument.getElementById("schaden").addEventListener("click", schaden);', 'Zähler **global**, Funktionsname im Listener **ohne ()**.'],
      ['4. Parameter und return', 'function addiere(zahl1, zahl2) {\n    return zahl1 + zahl2;\n}\n\nlet summe1 = addiere(4, 7);\nalert("Summe: " + summe1);\n\nlet summe2 = addiere(10, 25);\nalert("Summe: " + summe2);', 'Ergebnis in einer Variable speichern, dann ausgeben.'],
    ].map(x => block(...x)).join('')}</div></section>`;
  };
  // ---- Lab: free playground with a box and a button ----
  const PLAY_PAGE = [{ tag: 'h1', id: 'titel', text: 'Spielwiese' }, { tag: 'div', id: 'box', text: 'Ich bin die Box' }, { tag: 'button', id: 'knopf', text: 'Klick mich' }];
  const PLAY_CODE = 'let klicks = 0;\nlet box = document.getElementById("box");\n\nfunction geklickt() {\n    klicks = klicks + 1;\n    box.textContent = "Geklickt: " + klicks;\n    if (klicks >= 5) {\n        box.style.backgroundColor = "lightgreen";\n    }\n}\n\ndocument.getElementById("knopf").addEventListener("click", geklickt);\n';
  const LABS = {
    play(host) {
      const a = { type: 'code', file: 'spielwiese.js', page: PLAY_PAGE, css: '#box {}', starter: PLAY_CODE, expose: [], html: I.htmlFile('Spielwiese', PLAY_PAGE, 'spielwiese.js', '#box { border: 1px solid #999; padding: 20px; }') };
      host.innerHTML = `<p class="m-lab-note">Probier alles aus: Elemente <b>titel</b>, <b>box</b> und der Button <b>knopf</b>. Ändere den Code und drück „Ausführen“.</p>${editorHtml(a, 'lab')}`;
      mountEditor(host, a, 'lab', () => {}, { read: () => null, show() {}, lock() {}, final() {}, hint() {} });
    },
  };

  window.WWInfoCourse = {
    key: 'info', subject: 'Informatik', engine: I, topics: TOPICS, fig, art, cheatSheet, labs: LABS, sheetTitle: 'Lernzettel', focusClass: 'info-focus',
    line: `JavaScript · ${TOPICS.length} Themen · echter Code mit Mini-Browser`, examTitle: 'Informatik SA',
    testIntro: 'Wie in der SA: Du schreibst vier JavaScript-Dateien (Funktion mit prompt und alert, Notenrechner mit if/else if, Klick-Event mit Zähler, Parameter und return). Dein Code wird erst am Ende mit vielen Eingaben getestet. Mit „Ausführen“ kannst du ihn vorher selbst ausprobieren.',
    testSizes: [['full', 4, 'Ganze SA', '4 Programmieraufgaben · etwa 50 Minuten'], ['short', 2, 'Kurztest', '2 Programmieraufgaben · etwa 20 Minuten'], ['wissen', 7, 'Wissensfragen', '7 Fragen ohne Programmieren · etwa 10 Minuten']],
  };
})();
