// KOMD (4KDA) as a course for the shared practice engine in math.js: two parts, Video (Miniaturfilm) and Audio.
// Adds the typed-sentence answer "komdText", two task figures (two waves, polar diagram) and six labs:
// scale calculator, parallax, sound wave with tone, room sound over time, polar pattern, Zoom H4n Pro recording.
(() => {
  const K = window.WWKomd, M = window.WWMath;
  if (!K || !M) return;
  const { rich } = M;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const lines = text => String(text).split('\n').map(l => rich(l)).join('<br>');
  const de = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('de-DE', { maximumFractionDigits: d });

  // ================= Answer type "komdText" =================
  M.types.komdText.html = (_task, pid) => `<textarea id="komd-${pid}-answer" class="qa-typed m-text" rows="3" placeholder="Stichworte reichen …" aria-label="Deine Antwort"></textarea>`;
  M.types.komdText.mount = (host, _answer, _pid, onChange, base) => {
    const text = host.querySelector('textarea');
    text.addEventListener('input', onChange);
    return { ...base, read: () => text.value, lock() { text.readOnly = true; } };
  };

  // ================= Figures =================
  // Wave path: f = number of periods, a = 0 … 1, over = strength of the overtones (0 = pure sine).
  function wavePath(f, a, { w = 300, y = 45, h = 36, over = 0 } = {}) {
    const v = p => Math.sin(p) + over * (0.5 * Math.sin(2 * p) + 0.35 * Math.sin(3 * p) + 0.2 * Math.sin(5 * p)), norm = 1 + over * 0.6;
    let d = '';
    for (let i = 0; i <= 240; i++) d += `${i ? 'L' : 'M'}${(i / 240 * w).toFixed(1)} ${(y - v(i / 240 * f * 2 * Math.PI) / norm * a * h).toFixed(1)}`;
    return d;
  }
  // Polar diagram with the microphone in the middle, front = up.
  function polarSvg(id, angle = null) {
    const R = 88, at = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [110 + r * R * Math.cos(a), 110 + r * R * Math.sin(a)]; };
    let d = '', src = '';
    for (let deg = 0; deg <= 360; deg += 4) { const [x, y] = at(deg, K.polar(id, deg)); d += `${deg ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }
    if (angle !== null) { const [x, y] = at(angle, 1.02); src = `<path class="ko-ray" d="M110 110L${x.toFixed(1)} ${y.toFixed(1)}"/><circle class="ko-src" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8"/>`; }
    return `<svg class="ko-polar" viewBox="0 -4 220 228" role="img" aria-label="Polardiagramm eines Mikrofons, vorne ist oben"><g class="ko-grid"><circle cx="110" cy="110" r="${R}"/><circle cx="110" cy="110" r="${(R * 2 / 3).toFixed(1)}"/><circle cx="110" cy="110" r="${(R / 3).toFixed(1)}"/><path d="M110 22V198M22 110H198"/></g><path class="ko-shape" d="${d}Z"/>${src}<circle class="ko-mic" cx="110" cy="110" r="5"/><text x="110" y="8">vorne</text><text x="110" y="220">hinten</text></svg>`;
  }
  function figure(f) {
    if (f.kind === 'polar') return `<div class="ko-fig ko-fig-polar">${polarSvg(f.id)}</div>`;
    const row = (name, w) => `<div class="ko-wave-row"><b>${name}</b><svg viewBox="0 0 300 90" role="img" aria-label="${name}"><path class="ko-axis" d="M0 45H300"/><path class="ko-wave" d="${wavePath(w.f, w.a)}"/></svg></div>`;
    return `<div class="ko-fig">${row('Ton A', f.a)}${row('Ton B', f.b)}</div>`;
  }

  // ================= Labs =================
  const slider = (id, label, min, max, value, step = 1) => `<label class="ko-row"><span>${label} <b data-out="${id}"></b></span><input type="range" name="ko-${id}" min="${min}" max="${max}" step="${step}" value="${value}" data-in="${id}" aria-label="${label}"></label>`;
  const chips = (key, list, on) => `<div class="ko-chips" role="group">${list.map(([id, text]) => `<button type="button" class="qa-filter-chip" data-${key}="${id}" aria-pressed="${id === on}">${text}</button>`).join('')}</div>`;
  const press = (host, key, value) => host.querySelectorAll(`[data-${key}]`).forEach(b => { const on = b.dataset[key] === String(value); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('active', on); });

  // Model ↔ real size, the same factor also applies to the camera move.
  function scaleLab(host) {
    let s = 18, cm = 20;
    host.innerHTML = `<p class="m-lab-note">Wähl einen Maßstab und schau, wie groß eine kleine Bewegung in der Modellwelt wirkt.</p>${chips('scale', [['12', '1:12'], ['18', '1:18'], ['35', '1:35']], '18')}
      ${slider('cm', 'Am Modell', 1, 40, cm)}<div class="ko-res" aria-live="polite"></div>`;
    const paint = () => { press(host, 'scale', s); host.querySelector('[data-out="cm"]').textContent = `${cm} cm`; host.querySelector('.ko-res').innerHTML = `${cm} cm · ${s} = <b>${de(cm * s / 100, 2)} m</b> in echt.<br>Als Kamerafahrt in 5 Sekunden wirkt das wie <b>${de(cm * s / 100 / 5 * 3.6)} km/h</b>.`; };
    host.addEventListener('click', e => { const b = e.target.closest('[data-scale]'); if (b) { s = Number(b.dataset.scale); paint(); } });
    host.querySelector('input').addEventListener('input', e => { cm = Number(e.target.value); paint(); });
    paint();
  }
  // Three depth layers: the near one moves most when the camera slides.
  function depthLab(host) {
    let x = 0;
    host.innerHTML = `<p class="m-lab-note">Schieb die Kamera zur Seite. Der nahe Zaun wandert schnell, das ferne Haus fast gar nicht: Das ist <b>Parallaxe</b>.</p>
      <svg class="ko-depth" viewBox="0 0 320 170" role="img" aria-label="Miniaturszene mit drei Tiefenebenen"><rect class="ko-sky" width="320" height="170"/><g data-l="c"><path class="ko-c" d="M190 118V70l34-24 34 24v48z"/><path class="ko-c2" d="M214 118V92h20v26z"/><path class="ko-c" d="M40 118V84h46v34z"/></g><rect class="ko-ground" y="118" width="320" height="52"/><g data-l="b"><circle class="ko-b" cx="150" cy="76" r="10"/><path class="ko-b" d="M138 142v-40a12 12 0 0 1 24 0v40z"/></g><g data-l="a">${[-160, -80, 0, 80, 160, 240, 320, 400].map(i => `<path class="ko-a" d="M${i} 170V120l9-10 9 10v50z"/>`).join('')}<path class="ko-a" d="M-200 138H520v8H-200z"/></g></svg>
      ${slider('x', 'Kamera', -20, 20, 0)}<div class="ko-legend"><span class="a">A Zaun 3–8 cm</span><span class="b">B Figur 15–30 cm</span><span class="c">C Haus ab 50 cm</span></div>`;
    const paint = () => { host.querySelector('[data-out="x"]').textContent = x === 0 ? 'Mitte' : `${Math.abs(x)} mm ${x < 0 ? 'links' : 'rechts'}`; for (const [l, k] of [['a', 5.5], ['b', 1.5], ['c', 0.5]]) host.querySelector(`[data-l="${l}"]`).setAttribute('transform', `translate(${(-x * k).toFixed(1)} 0)`); };
    host.querySelector('input').addEventListener('input', e => { x = Number(e.target.value); paint(); });
    paint();
  }
  // Frequency, amplitude and overtones as picture and (only on click) as a quiet tone of 1.2 s.
  let audio = null;
  function playTone(f, a, over) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio = audio || new Ctx(); audio.resume?.();
    const t = audio.currentTime, gain = audio.createGain(), osc = audio.createOscillator(), h = [0, 1, 0.5 * over, 0.35 * over, 0, 0.2 * over];
    osc.setPeriodicWave(audio.createPeriodicWave(new Float32Array(h.length), new Float32Array(h)));
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(0.16 * a, t + 0.03); gain.gain.setValueAtTime(0.16 * a, t + 1.05); gain.gain.linearRampToValueAtTime(0, t + 1.2);
    osc.connect(gain); gain.connect(audio.destination); osc.start(t); osc.stop(t + 1.25);
  }
  function waveLab(host) {
    const st = { f: 200, a: 70, o: 0 };
    host.innerHTML = `<p class="m-lab-note">Das Bild zeigt 20 Millisekunden. Verändere immer nur einen Regler und hör dir den Unterschied an.</p>
      <svg class="ko-scope" viewBox="0 0 300 112" role="img" aria-label="Schallwelle"><path class="ko-axis" d="M0 46H300"/><path class="ko-wave" d=""/><path class="ko-period" d=""/><text class="ko-period-t" x="2" y="108"></text></svg>
      ${slider('f', 'Frequenz', 100, 600, st.f, 50)}${slider('a', 'Amplitude', 10, 100, st.a, 10)}${slider('o', 'Obertöne', 0, 100, st.o, 25)}
      <div class="ko-res" aria-live="polite"></div><div class="ko-btns"><button type="button" class="button primary" data-tone>Ton anhören</button></div>`;
    const out = k => host.querySelector(`[data-out="${k}"]`), paint = () => {
      const periods = st.f * 0.02, w = (300 / periods).toFixed(1);
      out('f').textContent = `${st.f} Hz`; out('a').textContent = `${st.a} %`; out('o').textContent = st.o ? `${st.o} %` : 'keine';
      host.querySelector('.ko-wave').setAttribute('d', wavePath(periods, st.a / 100, { y: 46, h: 40, over: st.o / 100 }));
      host.querySelector('.ko-period').setAttribute('d', `M1 97v-6M1 94H${w}M${w} 97v-6`);
      host.querySelector('.ko-period-t').textContent = `Periodendauer ${de(1000 / st.f)} ms`;
      host.querySelector('.ko-res').textContent = `${st.f < 250 ? 'Tiefer' : st.f < 450 ? 'Mittlerer' : 'Höherer'} Ton · ${st.a < 40 ? 'leise' : st.a < 75 ? 'mittel laut' : 'laut'} · ${st.o ? 'voller Klang mit Obertönen' : 'reiner Sinuston'}`;
    };
    host.addEventListener('input', e => { const k = e.target.dataset.in; if (k) { st[k] = Number(e.target.value); paint(); } });
    host.querySelector('[data-tone]').addEventListener('click', () => playTone(st.f, st.a / 100, st.o / 100));
    paint();
  }
  // What reaches the ear after a clap, as bars over time. Simplified values, only meant to compare rooms.
  const ROOMS = { closet: ['Voller Kleiderschrank', 3, 0.18, 'Fast nur Direktschall: klingt trocken, gut für Sprache.'], class: ['Klassenzimmer', 12, 0.62, 'Reflexionen kommen schnell: klingt nach kleinem Raum mit etwas Hall.'], church: ['Kirche', 34, 0.9, 'Reflexionen kommen spät und der Nachhall dauert lange: klingt groß.'] };
  function roomLab(host) {
    let id = 'class';
    host.innerHTML = `<p class="m-lab-note">Jemand klatscht einmal. So kommt der Schall nacheinander bei dir an (vereinfacht gezeichnet).</p>${chips('room', Object.entries(ROOMS).map(([k, r]) => [k, r[0]]), id)}
      <svg class="ko-room" viewBox="0 0 320 150" role="img" aria-label="Direktschall, erste Reflexionen und Nachhall über die Zeit"></svg><div class="ko-legend"><span class="b">Direktschall</span><span class="a">Erste Reflexionen</span><span class="c">Nachhall</span></div><div class="ko-res" aria-live="polite"></div>`;
    const bar = (x, h, cls) => `<rect class="${cls}" x="${x.toFixed(1)}" y="${(128 - h).toFixed(1)}" width="4" height="${h.toFixed(1)}" rx="2"/>`;
    const paint = () => {
      const [, gap, keep, text] = ROOMS[id], first = 26 + gap, step = 7 + gap * 0.35;
      press(host, 'room', id);
      let s = `<path class="ko-axis" d="M10 128H312"/><text x="312" y="145" text-anchor="end">Zeit →</text>${bar(16, 108, 'ko-b')}`;
      for (let i = 0; i < 4; i++) s += bar(first + i * step, 78 * keep * (1 - i * 0.13), 'ko-a');
      for (let x = first + 4 * step + 4, h = 46 * keep; x < 308 && h > 1.5; x += 6, h *= 0.82 + keep * 0.16) s += bar(x, h, 'ko-c');
      host.querySelector('svg').innerHTML = s; host.querySelector('.ko-res').textContent = text;
    };
    host.addEventListener('click', e => { const b = e.target.closest('[data-room]'); if (b) { id = b.dataset.room; paint(); } });
    paint();
  }
  const PATTERNS = [['omni', 'Kugel'], ['cardioid', 'Niere'], ['hyper', 'Hyperniere'], ['figure8', 'Acht'], ['shotgun', 'Keule']];
  function polarLab(host) {
    let id = 'cardioid', angle = 60;
    host.innerHTML = `<p class="m-lab-note">Der Punkt ist die Schallquelle. Dreh sie um das Mikrofon und schau, wie viel davon noch aufgenommen wird.</p>${chips('pat', PATTERNS, id)}
      <div class="ko-split"><div data-svg></div><div>${slider('deg', 'Richtung der Quelle:', 0, 180, angle, 5)}<div class="ko-meter"><i></i></div><div class="ko-res" aria-live="polite"></div></div></div>`;
    const paint = () => {
      const v = Math.round(K.polar(id, angle) * 100); press(host, 'pat', id);
      host.querySelector('[data-svg]').innerHTML = polarSvg(id, angle);
      host.querySelector('[data-out="deg"]').textContent = angle < 20 ? 'vorne' : angle > 160 ? 'hinten' : Math.abs(angle - 90) < 20 ? 'seitlich' : `${angle}°`;
      host.querySelector('.ko-meter i').style.width = `${v}%`;
      host.querySelector('.ko-res').innerHTML = `Empfindlichkeit: <b>${v} %</b><br>${v > 70 ? 'Gut hörbar.' : v > 25 ? 'Deutlich leiser.' : 'Fast ausgeblendet.'}`;
    };
    host.addEventListener('click', e => { const b = e.target.closest('[data-pat]'); if (b) { id = b.dataset.pat; paint(); } });
    host.querySelector('input').addEventListener('input', e => { angle = Number(e.target.value); paint(); });
    paint();
  }
  // Recording with the Zoom H4n Pro in STEREO mode: REC = ready (blinks), REC again = recording. Same logic as manual page 47.
  function zoomLab(host) {
    const st = { mode: 'stop', input: 'mic', level: 40, phantom: false }, CLIP = { mic: 62, 1: 78 };
    let msg = 'Drück zuerst REC.';
    host.innerHTML = `<p class="m-lab-note">Auftrag: Nimm mit dem <b>Kondensatormikrofon an INPUT 1</b> auf, ohne Clipping.</p>
      <div class="ko-zoom"><div class="ko-lcd"><div><span data-z="state"></span><span data-z="phantom"></span></div><strong data-z="count"></strong><div class="ko-meter"><i></i></div></div>
      <div class="ko-keys"><button type="button" data-key="mic">MIC</button><button type="button" data-key="1">1</button><button type="button" data-key="down" aria-label="REC LEVEL minus">REC LEVEL −</button><button type="button" data-key="up" aria-label="REC LEVEL plus">REC LEVEL +</button><button type="button" data-key="phantom">PHANTOM 48 V</button><button type="button" data-key="stop">STOP</button><button type="button" class="rec" data-key="rec">REC</button></div></div>
      <div class="ko-res" aria-live="polite"></div>`;
    const signal = () => st.input === '1' && !st.phantom ? 0 : st.level * 100 / CLIP[st.input];
    const good = () => st.input === '1' && st.phantom && signal() >= 55 && signal() < 100;
    const hint = () => st.input !== '1' ? 'Wähl den Eingang: Dein Mikrofon hängt an <b>INPUT 1</b>.' : !st.phantom ? 'Kein Signal: Ein Kondensatormikrofon braucht <b>Phantomspeisung</b>.' : signal() >= 100 ? '<b>Clipping!</b> Senk den Pegel.' : signal() < 55 ? 'Zu leise. Dreh den Pegel höher.' : st.mode === 'ready' ? 'Pegel passt. Jetzt <b>nochmals REC</b> drücken.' : 'Pegel passt.';
    const paint = () => {
      const s = Math.round(signal()), z = k => host.querySelector(`[data-z="${k}"]`), bar = host.querySelector('.ko-lcd .ko-meter'), rec = host.querySelector('.rec');
      z('state').textContent = { stop: 'STOPP', ready: 'BEREIT', rec: 'AUFNAHME' }[st.mode]; z('phantom').textContent = st.phantom ? '48 V' : ''; z('count').textContent = `${st.input === '1' ? 'INPUT 1' : 'MIC'} · Pegel ${st.level}`;
      bar.classList.toggle('clip', s >= 100); bar.querySelector('i').style.width = `${Math.min(100, s)}%`;
      const on = { mic: st.input === 'mic', 1: st.input === '1', phantom: st.phantom };
      host.querySelectorAll('[data-key]').forEach(b => { if (b.dataset.key in on) { b.classList.toggle('on', on[b.dataset.key]); b.setAttribute('aria-pressed', String(on[b.dataset.key])); } });
      rec.classList.toggle('blink', st.mode === 'ready'); rec.classList.toggle('on', st.mode === 'rec');
      host.querySelector('.ko-res').innerHTML = msg;
    };
    const keys = {
      rec() {
        if (st.mode === 'stop') { st.mode = 'ready'; msg = `REC blinkt: nur <b>bereit</b>, noch keine Aufnahme. ${hint()}`; }
        else if (st.mode === 'ready') { st.mode = 'rec'; msg = good() ? 'REC leuchtet, der Counter läuft: Du nimmst auf. Mit <b>STOP</b> beenden.' : `Die Aufnahme läuft, aber: ${hint()}`; }
        else msg = 'Während der Aufnahme setzt REC einen <b>Marker</b> (nur bei WAV).';
      },
      stop() {
        msg = st.mode === 'rec' ? (good() ? '<b>Geschafft!</b> Die Datei ist sauber gespeichert.' : 'Gespeichert, aber nicht brauchbar. Probier es nochmal.') : st.mode === 'ready' ? 'Es wurde <b>nichts</b> aufgenommen: REC war nur einmal gedrückt.' : 'Das Gerät ist schon gestoppt.';
        st.mode = 'stop';
      },
      phantom() {
        if (st.mode === 'rec') { msg = 'Phantomspeisung lässt sich <b>nicht während</b> der Aufnahme ändern. Zuerst STOP.'; return; }
        st.phantom = !st.phantom; msg = st.mode === 'stop' ? 'In echt: MENU halten → INPUT → PHANTOM → 48 V. Jetzt REC drücken.' : hint();
      },
    };
    host.addEventListener('click', e => {
      const k = e.target.closest('[data-key]')?.dataset.key; if (!k) return;
      if (keys[k]) keys[k]();
      else { if (k === 'up') st.level = Math.min(100, st.level + 10); else if (k === 'down') st.level = Math.max(10, st.level - 10); else st.input = k; msg = st.mode === 'stop' ? 'Drück REC, damit du den Pegel prüfen kannst.' : hint(); }
      paint();
    });
    paint();
  }
  const LABS = { scale: scaleLab, depth: depthLab, wave: waveLab, room: roomLab, polar: polarLab, zoom: zoomLab };

  // ================= Course =================
  const V = 'Video: Miniaturfilm', A = 'Audio';
  const count = topic => `${K.Q.filter(q => q.topic === topic).length} SA-Fragen`;
  const TOPICS = [
    { id: 'mini', group: V, title: 'Miniaturen und Matching', sub: `Maßstab, Einsatz · ${count('mini')}`, lab: 'scale', intro: 'Eine Miniatur ist ein Nachbau, der kleiner als das Original ist. Sie muss zur Realaufnahme passen.',
      rules: [['Maßstab', '1:12 · 1:18 · 1:35', 'Alles in derselben Skalierung, auch Oberflächen und Maserungen.'], ['Matching', 'Kameraposition · Brennweite · Licht · Kontrast · Schärfentiefe', 'Miniatur und Realaufnahme wirken wie ein Bild.'], ['Vermeiden', 'Wasser und Feuer', 'Tropfen und Flammen lassen sich nicht verkleinern.'], ['Größe', 'größer = leichter zu matchen', 'Dafür schwieriger zu bauen und zu filmen.']],
      pitfalls: ['Miniatur heißt nicht winzig, sondern nur kleiner als das Original.', 'Falsche Schatten und Glanzlichter verraten das Modell am schnellsten.'] },
    { id: 'probe', group: V, title: 'Probe Lens', sub: `Laowa 24 mm f/14 · ${count('probe')}`, lab: null, intro: 'Die Probe Lens ist ein langes, dünnes Weitwinkel-Makro. Damit taucht die Kamera in die Modellwelt ein.',
      rules: [['Daten', '24 mm · Makro 2:1 · ab f/14', 'Manueller Fokus, LED-Licht an der Spitze.'], ['Makro zum Vergleich', '50–100 mm · f/2,8', 'Enges Sichtfeld, sehr geringe Schärfentiefe.'], ['Bug-Eye-Perspektive', 'Frontlinse auf Figurenhöhe', 'Man ist mitten in der Szene statt davor.'], ['Typische Shots', 'zwischen Autos · durch Türen und Tunnel', 'Auch knapp über der Straße oder am Zaun entlang.']],
      pitfalls: ['f/14 ist **lichtschwach**: ohne kräftige Lampen wird das Bild dunkel.', 'Es gibt **keinen Autofokus**.'] },
    { id: 'cam', group: V, title: 'Kamera-Einstellungen', sub: `Sony A7 III · ${count('cam')}`, lab: null, intro: 'Alles wird manuell eingestellt, damit sich zwischen den Shots nichts verändert.',
      rules: [['Basis-Setup', 'Full HD · 25 fps · 1/50 s · f/14', 'Die Grafik der Folien nennt 4K.'], ['Verschlusszeit', 'doppelte Bildrate', '25 fps → 1/50 s, 50 fps → 1/100 s'], ['ISO', '800, höchstens 1600', 'Lieber mehr Licht als mehr ISO.'], ['Weißabgleich', 'manuell, z. B. 5.600 K', 'Farben bleiben gleich.'], ['Zeitlupe', '50 fps auf 50 %', 'In der 25-fps-Timeline.']],
      pitfalls: ['Einstieg: **PP Off**. Für mehr Dynamik: **S-Log2 oder HLG3**. Beides steht in deinen Unterlagen.', 'Stabilisierung am Stativ oder Slider ausschalten.'] },
    { id: 'depth', group: V, title: 'Perspektive und Tiefe', sub: `Ebenen, Parallaxe · ${count('depth')}`, lab: 'depth', intro: 'Niedrige Kamera und mehrere Ebenen lassen die kleine Welt groß wirken.',
      rules: [['Kamerahöhe', '2–5 cm über dem Boden', 'Das ist die Augenhöhe der Figur.'], ['Tiefenebenen', 'A 3–8 cm · B 15–30 cm · C ab 50 cm', 'Vordergrund, Figur, Hintergrund'], ['Parallaxe', 'Nahes wandert schneller als Fernes', 'Erzeugt räumliche Tiefe.']],
      pitfalls: ['Aus 30 cm Höhe sieht man sofort, dass es ein Modell ist.'] },
    { id: 'move', group: V, title: 'Fokus und Kamerafahrt', sub: `Slider, Focus Pull · ${count('move')}`, lab: 'scale', intro: 'Zuerst den Fokuspunkt und die Bewegung planen, dann proben, dann aufnehmen.',
      rules: [['Fokus', 'Startposition → Motiv → Magnifier → Probefahrt → Aufnahme', 'Nach der Probefahrt die Schärfe prüfen.'], ['Tempo', '5 Sekunden = 20–40 cm', 'Extrem langsam, weil jede Bewegung größer wirkt.'], ['Bewegungen', 'Push-in · Tracking Shot · Reveal', 'Mit Slider, Dolly oder Tischstativ auf Rollen.'], ['Focus Pull', 'Vordergrund → Figur → Gebäude', 'Die Schärfe wandert im Shot.']],
      pitfalls: ['Handkamera verrät den Maßstab.', 'Focus Peaking ist nur eine Orientierung.'] },
    { id: 'light', group: V, title: 'Licht und GreenScreen', sub: `Schatten, Passes · ${count('light')}`, lab: null, intro: 'Licht entscheidet, ob eine Miniatur echt wirkt und ob sich die Person einfügen lässt.',
      rules: [['GreenScreen', 'gleichmäßig und getrennt ausleuchten', 'Licht und Winkel passend zur Miniatur.'], ['Seitenlicht', 'lange Schatten → Objekte wirken größer', 'Warm wirkt es heroisch.'], ['Lichtkante', 'trennt das Objekt vom Hintergrund', 'Lampe schräg hinter dem Objekt.'], ['Passes', 'dieselbe Einstellung mehrmals filmen', 'Mehr Auswahl im Compositing.']],
      pitfalls: ['Das Licht auf der Person muss aus derselben Richtung kommen wie in der Miniatur.'] },
    { id: 'wave', group: A, title: 'Schwingung und Welle', sub: `Themen 1–2 · ${count('wave')}`, lab: 'wave', intro: 'Schall entsteht, wenn etwas schwingt. Die Schwingung breitet sich als Welle in der Luft aus.',
      rules: [['Frequenz', 'Schwingungen pro Sekunde (Hertz)', 'Hört man als **Tonhöhe**.'], ['Amplitude', 'größte Auslenkung', 'Hört man als **Lautstärke**.'], ['Periodendauer', 'Zeit für eine ganze Schwingung', 'Kurz = hohe Frequenz.'], ['Grundton', 'tiefster Teilton', 'Bestimmt die Tonhöhe.'], ['Obertöne', 'ganzzahlige Vielfache des Grundtons', 'Bestimmen die **Klangfarbe**.']],
      pitfalls: ['Laut ist nicht hoch: Lautstärke = Amplitude, Tonhöhe = Frequenz.', 'Die Luft fliegt nicht mit, sie schwingt nur hin und her.'] },
    { id: 'room', group: A, title: 'Schall im Raum', sub: `Themen 3–4 · ${count('room')}`, lab: 'room', intro: 'Im Raum trifft Schall auf Flächen und Hindernisse. Darum klingt jeder Raum anders.',
      rules: [['Reflexion', 'Schall wird zurückgeworfen', 'Harte, glatte Flächen.'], ['Beugung', 'Schall läuft um Hindernisse herum', 'Vor allem tiefe Töne.'], ['Absorption', 'Schall wird geschluckt', 'Weiche, poröse Stoffe.'], ['Zeitlicher Aufbau', 'Direktschall → erste Reflexionen → Nachhall', 'Richtung → Raumgröße → Ausklang']],
      pitfalls: ['Echo = einzelne Wiederholung, Nachhall = verschwimmt.', 'Gegen Hall hilft zuerst: näher ans Mikrofon.'] },
    { id: 'chain', group: A, title: 'Übertragung und Kabel', sub: `Themen 5 und 9 · ${count('chain')}`, lab: null, intro: 'Elektroakustisch heißt: Schall wird zu Strom, übertragen und wieder zu Schall.',
      rules: [['Kette', 'Mikrofon → Vorverstärker → Recorder → Verstärker → Lautsprecher', 'Schall → Strom → Schall'], ['Symmetrisch', '3 Leiter, störsicher', 'XLR, TRS-Klinke'], ['Unsymmetrisch', '2 Leiter, störanfällig', 'TS-Klinke, Cinch, nur kurze Wege'], ['XLR-Pins', '1 Masse · 2 Hot · 3 Cold', 'Cold ist das umgedrehte Signal.'], ['Digital', 'Abtastrate = Messungen pro Sekunde', 'Bittiefe = Feinheit der Lautstärkestufen']],
      pitfalls: ['Der **Vorverstärker** kommt gleich nach dem Mikrofon, der Endverstärker erst vor dem Lautsprecher.', 'Klinke ist nicht gleich Klinke: TS hat 2 Kontakte, TRS hat 3.'] },
    { id: 'mic', group: A, title: 'Mikrofone', sub: `Themen 6–7 · ${count('mic')}`, lab: 'polar', intro: 'Zwei Fragen entscheiden: Wie wandelt das Mikrofon um und aus welcher Richtung hört es?',
      rules: [['Dynamisch', 'Spule im Magnetfeld', 'Robust, für laute Quellen, ohne Phantomspeisung.'], ['Kondensator', 'Membran und Gegenplatte', 'Empfindlich, detailreich, braucht 48 V.'], ['Kugel', 'alle Richtungen', 'Für Atmo.'], ['Niere', 'vorne', 'Für Stimme und Bühne.'], ['Acht', 'vorne und hinten', 'Für Zweiergespräche.'], ['Keule', 'nur schmal vorne', 'Für Filmton.']],
      pitfalls: ['Kondensatormikrofon ohne Phantomspeisung = kein Ton.', 'Sehr nah an der Niere werden die Bässe lauter (Nahbesprechungseffekt).'] },
    { id: 'zoom', group: A, title: 'Zoom H4n Pro', sub: `Thema 8 · ${count('zoom')}`, lab: 'zoom', intro: 'Der wichtigste Merksatz: REC einmal = bereit, REC zweimal = Aufnahme.',
      rules: [['Ablauf', 'REC (blinkt) → Eingang → Pegel → REC (leuchtet) → STOP', ''], ['Intern', 'Taste MIC, XY 90° oder 120°', 'Eingebaute Kondensatormikrofone.'], ['Extern', 'Taste 1 oder 2, XLR oder Klinke', 'Kondensator: PHANTOM 48 V einschalten.'], ['Betriebsarten', 'STEREO · 4CH · MTR · STAMINA', '4CH = intern und extern gleichzeitig.'], ['Format', 'WAV = beste Qualität · MP3 = kleine Datei', 'Vor der Aufnahme wählen.']],
      pitfalls: ['**REC LEVEL** ändert die Aufnahme, **VOLUME** nur den Kopfhörer.', 'SD-Karte nur bei ausgeschaltetem Gerät wechseln.'] },
    { id: 'edit', group: A, title: 'Adobe Audition', sub: `Thema 10 · ${count('edit')}`, lab: null, intro: 'Eine Datei putzt du im Wellenform-Editor, mehrere Spuren mischst du im Multitrack-Editor.',
      rules: [['Wellenform', 'eine Datei, destruktiv', 'Ändert das Original.'], ['Multitrack', 'mehrere Spuren, nicht destruktiv', 'Session = .sesx, enthält keinen Ton.'], ['Rauschminderung', 'Rauschen markieren → Geräuschmuster speichern → alles markieren → Effekt', ''], ['Normalisieren', 'hebt alles gleichmäßig bis zum Zielwert', 'Auch das Rauschen.'], ['Export', 'Datei > Exportieren > Multitrack-Abmischung', 'WAV zum Weiterarbeiten, MP3 fürs Internet.']],
      pitfalls: ['Bei der Session immer die Audiodateien mitgeben.', 'Zu starke Rauschminderung klingt blechern.'] },
  ];
  const FIG = {
    mini: '<path d="M8 48V26l14-10 14 10v22z"/><path class="a" d="M42 48V38l7-5 7 5v10z"/>',
    probe: '<rect x="6" y="18" width="20" height="20" rx="4"/><path class="a" d="M26 25h32v6H26z"/>',
    cam: '<rect x="8" y="16" width="48" height="30" rx="6"/><circle class="a" cx="32" cy="31" r="9"/>',
    depth: '<path d="M34 8h22v22H34z"/><path d="M22 18h22v22H22z"/><path class="a" d="M8 28h22v22H8z"/>',
    move: '<path d="M8 44h48"/><path class="a" d="M14 24h30M36 16l10 8-10 8"/>',
    light: '<path d="M32 8v8M12 18l7 5M52 18l-7 5"/><circle class="a" cx="32" cy="34" r="11"/>',
    wave: '<path class="a" d="M6 28c6-22 12-22 18 0s12 22 18 0 10-18 16-4"/>',
    room: '<path d="M10 10h44v36H10z"/><path class="a" d="M16 40l16-30 16 30"/>',
    chain: '<circle cx="12" cy="28" r="6"/><circle cx="52" cy="28" r="6"/><path class="a" d="M18 28h28"/>',
    mic: '<rect class="a" x="24" y="6" width="16" height="26" rx="8"/><path d="M16 26a16 16 0 0 0 32 0M32 42v8"/>',
    zoom: '<rect x="18" y="14" width="28" height="38" rx="5"/><path class="a" d="M22 14l6-9M42 14l-6-9"/><circle class="a" cx="32" cy="40" r="4"/>',
    edit: '<path d="M8 28h48"/><path class="a" d="M14 20v16M22 12v32M30 22v12M38 8v40M46 18v20"/>',
  };
  const fig = id => `<svg class="m-fig" viewBox="0 0 64 56" aria-hidden="true">${FIG[id]}</svg>`;
  // Hero: a film frame on the left, sound bars on the right.
  const art = still => `<div class="hero-art m-art komd-art" aria-hidden="true"><svg viewBox="0 0 224 130"><rect class="ko-h-frame" x="14" y="28" width="92" height="74" rx="12"/><path class="ko-h-play" d="M50 48v34l28-17z"/>${[24, 48, 78, 56, 90, 40, 64, 30].map((h, i) => { const dur = `${(2.2 + i % 3 * 0.4).toFixed(1)}s`; return `<rect class="ko-h-bar" x="${120 + i * 12}" y="${65 - h / 2}" width="6" height="${h}" rx="3">${still ? '' : `<animate attributeName="height" values="${h};${(h * 0.6).toFixed(1)};${h}" dur="${dur}" repeatCount="indefinite"/><animate attributeName="y" values="${65 - h / 2};${(65 - h * 0.3).toFixed(1)};${65 - h / 2}" dur="${dur}" repeatCount="indefinite"/>`}</rect>`; }).join('')}</svg></div>`;
  // Cheat sheet: the questions are folded per topic, so the page stays short. Each shows the short test answer, then the reason.
  const cheatSheet = ids => {
    const topics = TOPICS.filter(t => ids.includes(t.id)), total = K.Q.filter(q => ids.includes(q.topic)).length;
    const card = q => `<article class="ko-q"><h3><span>${esc(q.label)} · ${q.p} P.</span>${esc(q.q)}</h3><p class="ko-short">${lines(K.shortAnswer(q).replace('**Testantwort:**\n', ''))}</p><p class="ko-why">${K.solutionOf(q, false).map(rich).join('<br>')}</p></article>`;
    return `<section class="m-section"><h2>${total} mögliche SA-Fragen</h2><p class="ko-note"><b>Video</b> kommt aus euren Folien, dem PDF und dem Merkblatt. <b>Audio</b> folgt der Themenliste, der Inhalt ist Grundlagenwissen plus Handbücher. Vergleich ihn mit deiner Mitschrift.</p><div class="ko-btns"><button class="button primary" data-action="m-seq">Der Reihe nach abfragen</button><button class="button secondary" data-action="m-seq" data-order="mix">Zufällige Reihenfolge</button></div>${topics.map(t => `<details class="ko-fold"><summary>${esc(t.title)}<small>${count(t.id)}</small></summary>${K.Q.filter(q => q.topic === t.id).map(card).join('')}</details>`).join('')}</section>`;
  };

  window.WWKomdCourse = {
    key: 'komd', subject: 'KOMD', engine: K, topics: TOPICS, parts: K.PARTS, fig, art, figure, cheatSheet, labs: LABS, sheetTitle: 'Lernzettel', focusClass: 'komd-focus',
    sequence: o => K.sequence(o), sequenceTitle: 'SA-Fragen abfragen', sequenceShort: 'Abfragen',
    line: 'Video (Miniaturfilm) und Audio', examTitle: 'KOMD SA',
    testIntro: 'Wähl Video, Audio oder beides. Aufzählungen werden automatisch korrigiert, Erklärungen vergleichst du am Ende und hakst die Punkte selbst ab.',
    testSizes: [['full', 12, 'Ganze SA', '12 Fragen · etwa 40 Minuten'], ['short', 6, 'Kurztest', '6 Fragen · etwa 15 Minuten']],
  };
})();
