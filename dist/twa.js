// TWA (Kryptologie, Hash, 2FA/Passkey, Datensicherheit) as a course for the shared practice engine in math.js.
// Adds the answer type "word" (typed cipher text or a number, with an optional Cäsar strip as help) and three labs:
// a rotatable Cäsar wheel, a letter frequency counter and a live SHA-256 hash (crypto.subtle) that shows the avalanche effect.
(() => {
  const T = window.WWTwa, M = window.WWMath;
  if (!T || !M) return;
  const { rich } = M;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const mod = (n, m = 26) => ((n % m) + m) % m;

  // ================= Cäsar strip (help inside tasks) =================
  // Two halves (A–M, N–Z) so the strip fits a phone without scrolling.
  const stripHalf = (k, from) => `<div class="tw-strip-half"><div class="tw-strip-row"><span class="tw-strip-label">Klar</span>${[...A.slice(from, from + 13)].map(c => `<i>${c}</i>`).join('')}</div><div class="tw-strip-row tw-strip-enc"><span class="tw-strip-label">Geheim</span>${[...A.slice(from, from + 13)].map(c => `<i>${A[mod(A.indexOf(c) + k)]}</i>`).join('')}</div></div>`;
  const stripHtml = k => `<div class="tw-strip" data-k="${k}">${stripHalf(k, 0)}${stripHalf(k, 13)}</div>`;
  function mountStrip(box) {
    const out = box.querySelector('.tw-strip-wrap'), val = box.querySelector('[data-tw-k]');
    let k = 0;
    const paint = () => { out.innerHTML = stripHtml(k); val.textContent = String(k); };
    box.addEventListener('click', e => { const b = e.target.closest('[data-tw-step]'); if (!b) return; k = mod(k + Number(b.dataset.twStep)); paint(); });
    paint();
  }
  const helpHtml = () => `<details class="tw-help"><summary>Cäsar-Streifen als Hilfe</summary><div class="tw-help-body"><div class="tw-step"><button type="button" class="qa-filter-chip" data-tw-step="-1" aria-label="Verschiebung kleiner">−</button><span>Verschiebung <b data-tw-k>0</b></span><button type="button" class="qa-filter-chip" data-tw-step="1" aria-label="Verschiebung größer">+</button></div><div class="tw-strip-wrap"></div><p class="tw-note">Verschlüsseln: oben suchen, unten ablesen. Entschlüsseln: unten suchen, oben ablesen.</p></div></details>`;

  // ================= Answer type "word" =================
  function wordHtml(t, pid) {
    const a = t.answer;
    const field = f => { const id = `tw-${pid}-${f.key}`; return `<div class="m-field tw-word${f.kind === 'num' ? ' tw-num' : ''}" data-key="${f.key}"><label class="m-field-label" for="${id}">${rich(f.label)}</label><div class="m-input"><input id="${id}" type="text" ${f.kind === 'num' ? 'inputmode="numeric"' : 'autocapitalize="characters"'} autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${esc(f.placeholder || (f.kind === 'num' ? 'Zahl' : ''))}"></div><p class="m-field-msg"></p></div>`; };
    return `<div class="m-fields">${a.fields.map(field).join('')}</div>${a.wheel !== undefined ? helpHtml() : ''}`;
  }
  function wordMount(host, a, pid, onChange, base) {
    const input = f => host.querySelector(`[data-key="${f.key}"] input`), box = f => input(f).closest('.m-field');
    const mark = (el, cls) => { el.classList.remove('ok', 'bad'); if (cls) el.classList.add(cls); };
    a.fields.forEach(f => input(f).addEventListener('input', () => { mark(box(f)); box(f).querySelector('.m-field-msg').innerHTML = ''; onChange(); }));
    const help = host.querySelector('.tw-help'); if (help) mountStrip(help);
    return { ...base, read: () => Object.fromEntries(a.fields.map(f => [f.key, input(f).value])),
      show(res) { res.fields.forEach((r, i) => { const b = box(a.fields[i]); mark(b, r.state === 'ok' ? 'ok' : r.state === 'empty' ? '' : 'bad'); b.querySelector('.m-field-msg').innerHTML = r.msg ? rich(r.msg) : ''; }); },
      lock() { a.fields.forEach(f => { input(f).disabled = true; }); },
      final(res) { res.fields.forEach((r, i) => { const f = a.fields[i]; if (r.state !== 'ok') box(f).querySelector('.m-field-msg').innerHTML = `${r.msg ? `${rich(r.msg)} ` : ''}<strong>Richtig: ${esc(f.accept[0])}</strong>`; }); } };
  }
  M.types.word = { ...(M.types.word || {}), html: wordHtml, mount: wordMount };

  // ================= Labs =================
  // Wheel as in class: outside the cipher alphabet (fixed), inside the plain alphabet (turns).
  function wheelSvg(k) {
    const step = 360 / 26, R1 = 112, R2 = 80, at = (r, i) => { const a = (i * step - 90) * Math.PI / 180; return [130 + r * Math.cos(a), 130 + r * Math.sin(a)]; };
    const ring = (r, rot, cls) => [...A].map((c, i) => { const [x, y] = at(r, i); return `<text class="${cls}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${(i * step + rot).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})">${c}</text>`; }).join('');
    return `<svg class="tw-wheel" viewBox="0 0 260 260" role="img" aria-label="Cäsar-Rad mit Verschiebung ${k}"><circle class="tw-w-out" cx="130" cy="130" r="126"/><circle class="tw-w-mid" cx="130" cy="130" r="96"/><circle class="tw-w-in" cx="130" cy="130" r="64"/>${ring(R1, 0, 'tw-w-c')}<g class="tw-w-turn" style="transform:rotate(${(k * step).toFixed(2)}deg)">${ring(R2, 0, 'tw-w-p')}</g><path class="tw-w-mark" d="M130 6l-6 10h12z"/><text class="tw-w-k" x="130" y="128">${k}</text><text class="tw-w-kl" x="130" y="146">Verschiebung</text></svg>`;
  }
  const clean = s => String(s).toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS').replace(/[^A-Z ]/g, '');
  const caesarLab = host => {
    let k = 3;
    host.innerHTML = `<p class="m-lab-note">Außen steht der <b>Geheimtext</b> (fest), innen der <b>Klartext</b> (drehbar). Dreh das Rad und tipp einen Text: Er wird sofort ver- und entschlüsselt.</p>
      <div class="tw-lab-grid"><div class="tw-wheel-box"><div class="tw-wheel-host"></div><div class="tw-step"><button type="button" class="qa-filter-chip" data-tw-step="-1" aria-label="Verschiebung kleiner">−</button><input type="range" id="tw-lab-k" min="0" max="25" value="${k}" class="tw-range" aria-label="Verschiebung"><button type="button" class="qa-filter-chip" data-tw-step="1" aria-label="Verschiebung größer">+</button></div></div>
      <div class="tw-io"><label class="m-field-label" for="tw-lab-in">Klartext</label><div class="m-input"><input id="tw-lab-in" type="text" value="HALLO WELT" autocomplete="off" spellcheck="false"></div><div class="tw-out-label">Geheimtext</div><div class="tw-out" data-out></div><p class="tw-note">Die Unterlage: HALLO WELT mit 3 → KDOOR ZHOW.</p></div></div>`;
    const wheel = host.querySelector('.tw-wheel-host'), range = host.querySelector('.tw-range'), inp = host.querySelector('#tw-lab-in'), out = host.querySelector('[data-out]');
    const paint = () => { wheel.innerHTML = wheelSvg(k); range.value = String(k); out.textContent = T.caesar(clean(inp.value), k).trim() || '…'; };
    host.addEventListener('click', e => { const b = e.target.closest('[data-tw-step]'); if (!b) return; k = mod(k + Number(b.dataset.twStep)); paint(); });
    range.addEventListener('input', () => { k = Number(range.value); paint(); });
    inp.addEventListener('input', paint);
    paint();
  };
  // German letter frequencies (percent), as in the handout plus the usual values for the rest.
  const DE = { E: 17.4, N: 9.8, I: 7.6, S: 7.3, R: 7.0, A: 6.5, T: 6.2, D: 5.1, H: 4.8, U: 4.4, L: 3.4, C: 3.1, G: 3.0, M: 2.5, O: 2.5, B: 1.9, W: 1.9, F: 1.7, K: 1.2, Z: 1.1, P: 0.8, V: 0.7, J: 0.3, Y: 0.04, X: 0.03, Q: 0.02 };
  const freqLab = host => {
    host.innerHTML = `<p class="m-lab-note">Füge einen Cäsar-Geheimtext ein. Der häufigste Buchstabe steht vermutlich für <b>E</b>, daraus folgt die Verschiebung.</p>
      <div class="m-input tw-area"><textarea id="tw-freq-in" class="tw-freq-in" rows="3" spellcheck="false" aria-label="Geheimtext">KLY ALZA ILNPUUA TVYNLU BT GLOU BUK QLKLY IYHBJOA LPULU ISLPZAPMA</textarea></div>
      <div class="tw-bars" aria-hidden="true"></div><p class="tw-guess" aria-live="polite"></p>`;
    const ta = host.querySelector('textarea'), bars = host.querySelector('.tw-bars'), guess = host.querySelector('.tw-guess');
    const paint = () => {
      const c = T.counts(ta.value), total = Object.values(c).reduce((s, n) => s + n, 0) || 1, max = Math.max(1, ...Object.values(c));
      const best = Object.entries(c).sort((x, y) => y[1] - x[1])[0];
      bars.innerHTML = [...A].map(ch => { const n = c[ch] || 0; return `<div class="tw-bar${best && ch === best[0] ? ' top' : ''}"><span style="height:${(n / max * 100).toFixed(1)}%"></span><b>${ch}</b><small>${n ? Math.round(n / total * 100) : ''}</small></div>`; }).join('');
      if (!best) { guess.textContent = 'Tipp einen Text ein.'; return; }
      const k = T.distance('E', best[0]);
      guess.innerHTML = `Häufigster Buchstabe: <b>${best[0]}</b> (${best[1]}×) → vermutete Verschiebung <b>${k}</b><br><span class="tw-dec">${esc(T.caesar(clean(ta.value), -k))}</span>`;
    };
    ta.addEventListener('input', paint); paint();
  };
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  const hashLab = host => {
    host.innerHTML = `<p class="m-lab-note">Ein echter SHA-256-Hash, berechnet in deinem Browser. Ändere nur einen Buchstaben und schau, wie viel sich ändert (Lawineneffekt).</p>
      <div class="tw-hash-grid">${['hallo', 'Hallo'].map((v, i) => `<div class="tw-hash-col"><label class="m-field-label" for="tw-h${i}">Eingabe ${i + 1}</label><div class="m-input"><input id="tw-h${i}" type="text" value="${v}" autocomplete="off" spellcheck="false"></div><code class="tw-hash" data-h="${i}"></code></div>`).join('')}</div>
      <p class="tw-guess" data-diff aria-live="polite"></p>`;
    const ins = [...host.querySelectorAll('input')], outs = [...host.querySelectorAll('[data-h]')], diff = host.querySelector('[data-diff]');
    let run = 0;
    const paint = async () => {
      const id = ++run;
      if (!globalThis.crypto?.subtle) { diff.textContent = 'Dein Browser kann hier keinen Hash berechnen.'; return; }
      const hs = await Promise.all(ins.map(i => crypto.subtle.digest('SHA-256', new TextEncoder().encode(i.value)).then(hex)));
      if (id !== run) return;
      outs.forEach((o, n) => { o.innerHTML = [...hs[n]].map((ch, i) => `<i${ch !== hs[1 - n][i] ? ' class="d"' : ''}>${ch}</i>`).join(''); });
      const d = [...hs[0]].filter((ch, i) => ch !== hs[1][i]).length;
      diff.innerHTML = `Beide Hashes sind <b>64 Hex-Zeichen</b> lang (256 Bit), egal wie lang die Eingabe ist. ${ins[0].value === ins[1].value ? 'Gleiche Eingabe → <b>gleicher Hash</b> (deterministisch).' : `<b>${d} von 64</b> Zeichen sind verschieden.`}`;
    };
    ins.forEach(i => i.addEventListener('input', paint)); paint();
  };
  // The Synchron topic shows the wheel and, below it, the frequency counter.
  const LABS = { wheel(host) { host.innerHTML = '<div class="tw-lab-a"></div><h3 class="tw-lab-h">Häufigkeitsanalyse</h3><div class="tw-lab-b"></div>'; caesarLab(host.querySelector('.tw-lab-a')); freqLab(host.querySelector('.tw-lab-b')); }, hash: hashLab };

  // ================= Course =================
  const K = 'Kryptologie', H = 'Hash und Anmeldung', D = 'Datensicherheit';
  const TOPICS = [
    { id: 'basics', group: K, title: 'Grundbegriffe', sub: 'Schutzziele, Codierung, Steganographie', lab: null, intro: 'Kryptologie = Kryptographie (Verfahren entwickeln) + Kryptoanalyse (Verfahren knacken).',
      rules: [['Begriffe', 'Klartext → **Schlüssel** + Algorithmus → Geheimtext', 'Entschlüsseln: mit Schlüssel zurück. Knacken: ohne Schlüssel.'], ['Schutzziele', 'Vertraulichkeit · Integrität · Authentizität', 'Wer darf lesen? Wurde etwas verändert? Wer hat es geschickt?'], ['Kerckhoffs’ Prinzip', 'nur der **Schlüssel** ist geheim', 'Der Algorithmus darf öffentlich sein.'], ['Codierung ≠ Verschlüsselung', 'Codierung: anderes Format, **kein** Schlüssel', 'ASCII, Morse, QR-Code, Base64. Unlesbar aussehen heißt nicht verschlüsselt.'], ['Steganographie', 'versteckt, **dass** es eine Nachricht gibt', 'z. B. Text in einem Bild.']],
      pitfalls: ['Base64 und QR-Codes sind **keine** Verschlüsselung.', 'Die Kryptographie entwickelt, die Kryptoanalyse knackt.', 'Integrität heißt „nicht verändert“, nicht „geheim“.'] },
    { id: 'sym', group: K, title: 'Synchron (symmetrisch)', sub: 'Cäsar, Transposition, AES, Schlüsselanzahl', lab: 'wheel', intro: 'Ein gemeinsamer Schlüssel zum Ver- und Entschlüsseln. Schnell, aber der Schlüssel muss geheim übergeben werden.',
      rules: [['Substitution', 'Zeichen **ersetzen**', 'Cäsar: jeder Buchstabe k Stellen weiter, nach Z wieder A. Vigenère: wechselnde Verschiebung.'], ['Transposition', 'Reihenfolge **ändern**', 'Gartenzaun: abwechselnd auf 2 Zeilen schreiben, dann Zeile 1 + Zeile 2.'], ['Cäsar knacken', '25 Schlüssel · häufigster Buchstabe = E', 'Brute Force oder Häufigkeitsanalyse (E 17 %, N 10 %).'], ['AES', '128 / 192 / 256 Bit', 'Heutiger Standard: WLAN, HTTPS, Festplatten, Messenger.'], ['Schlüsselanzahl', 'n · (n − 1) / 2', '10 Personen → 45 Schlüssel, 100 → 4 950.']],
      pitfalls: ['Entschlüsseln heißt **zurück** zählen.', 'Leerzeichen bleiben bei Cäsar stehen.', 'Bei der Schlüsselanzahl durch 2 teilen.'] },
    { id: 'asym', group: K, title: 'Asynchron (asymmetrisch)', sub: 'Public Key, Private Key, hybrid', lab: null, intro: 'Jede Person hat ein Schlüsselpaar. Was mit dem Public Key verschlüsselt ist, öffnet nur der passende Private Key.',
      rules: [['Verschlüsseln', 'mit dem **Public Key des Empfängers**', 'Den darf jede:r kennen, wie den Schlitz eines Briefkastens.'], ['Entschlüsseln', 'mit dem **Private Key des Empfängers**', 'Er verlässt nie das Gerät.'], ['Vergleich', 'asynchron: kein geheimer Austausch, aber **langsamer**', 'n Personen brauchen nur n Schlüsselpaare.'], ['Hybrid', 'asynchron den Sitzungsschlüssel, dann AES', 'So arbeitet HTTPS.'], ['Zusatz', 'RSA (Primzahlen), Diffie-Hellman (Farben mischen)', '61 · 53 = 3233 ist leicht, das Zerlegen schwer.']],
      pitfalls: ['Mit dem Public Key kann man **nicht** entschlüsseln.', 'Beide Schlüssel beim Verschlüsseln gehören dem **Empfänger**.', 'Synchron = symmetrisch, asynchron = asymmetrisch.'] },
    { id: 'sign', group: K, title: 'Signatur und HTTPS', sub: 'Signieren, Zertifikate, Schloss-Symbol', lab: null, intro: 'Eine digitale Signatur beweist, wer etwas geschickt hat und dass es nicht verändert wurde.',
      rules: [['Signieren', 'Hash der Nachricht mit dem **Private Key des Absenders**', 'Prüfen mit dem **Public Key des Absenders**.'], ['Sichert', 'Authentizität + Integrität', 'Geheim ist die Nachricht dadurch nicht.'], ['Zertifikat', 'CA bestätigt: dieser Public Key gehört zu dieser Seite', 'Die CA signiert das Zertifikat.'], ['HTTPS', 'Zertifikat → prüfen → Sitzungsschlüssel → AES', 'Asynchron nur am Anfang.']],
      pitfalls: ['Verschlüsseln und Signieren sind **gegenläufig**.', 'Schloss-Symbol heißt nur „verschlüsselt“, nicht „vertrauenswürdig“.'] },
    { id: 'hash', group: H, title: 'Hash-Funktionen', sub: 'Eigenschaften, Passwörter, Salt', lab: 'hash', intro: 'Ein Hash ist ein digitaler Fingerabdruck fester Länge. Er ist keine Verschlüsselung und nicht umkehrbar.',
      rules: [['Eigenschaften', 'feste Länge · deterministisch · Einwegfunktion · Lawineneffekt · kollisionsresistent · schnell', 'SHA-256: immer 256 Bit = 64 Hex-Zeichen.'], ['Passwörter', 'gespeichert wird nur der **Hash**', 'Beim Login wird neu gehasht und verglichen.'], ['Salt', 'zufällig, pro Nutzer:in, **nicht geheim**', 'Gleiche Passwörter → verschiedene Hashes. Rainbow Tables werden nutzlos.'], ['Verfahren', 'MD5, SHA-1 gebrochen · SHA-256 · bcrypt/Argon2', 'Für Passwörter bewusst langsam.']],
      pitfalls: ['Hashen ≠ Verschlüsseln: kein Schlüssel, kein Zurück.', 'Das Salt muss **nicht** geheim sein.', 'Gleicher Hash ohne Salt = gleiches Passwort.'] },
    { id: 'auth', group: H, title: '2FA und Passkey', sub: 'Wissen, Besitz, Inhärenz', lab: null, intro: 'Bei 2FA weist du dich mit zwei Faktoren aus **verschiedenen** Kategorien aus.',
      rules: [['Wissen', 'Passwort, PIN, Sicherheitsfrage', 'etwas, das du weißt'], ['Besitz', 'Smartphone (App, SMS), Sicherheitsschlüssel, Bankomatkarte', 'etwas, das du hast'], ['Inhärenz', 'Fingerabdruck, Gesicht, Iris', 'etwas, das du bist'], ['Passkey', 'Private Key am Gerät, Public Key bei der Webseite', 'Login: Challenge → mit Private Key signieren → mit Public Key prüfen. Phishing-sicher, automatisch 2FA.']],
      pitfalls: ['Passwort + Sicherheitsfrage ist **keine** 2FA.', 'Beim Passkey verlässt der Private Key nie das Gerät.'] },
    { id: 'sec', group: D, title: 'Datensicherheit', sub: 'Datenschutz, Backup, Schadsoftware', lab: null, intro: 'Datensicherheit schützt alle Daten technisch vor Verlust und fremdem Zugriff. Datenschutz schützt Personen.',
      rules: [['Unterschied', 'Datensicherheit: alle Daten, technisch · Datenschutz: persönliche Daten, rechtlich (DSGVO)', ''], ['Backup', 'Voll · differenziell (seit Vollsicherung) · inkrementell (seit letzter Sicherung)', 'Inkrementell: zum Wiederherstellen alle Sicherungen nötig.'], ['3-2-1-Regel', '3 Kopien · 2 Medien · 1 außer Haus', ''], ['Bedrohungen', 'Virus · Wurm · Trojaner · Ransomware · Spyware · Phishing', 'Wurm verbreitet sich selbst, Virus braucht eine geöffnete Datei.'], ['Schutz', 'Backup · Updates · Firewall · Virenscanner · 2FA · USV · Verschlüsselung', '']],
      pitfalls: ['Ein Backup auf derselben Festplatte hilft bei einem Defekt nicht.', 'Datenschutz ≠ Datensicherheit.'] },
  ];
  const FIG = {
    basics: '<rect x="10" y="20" width="44" height="28" rx="5"/><path class="a" d="M22 20v-6a10 10 0 0 1 20 0v6"/><circle cx="32" cy="34" r="4"/>',
    sym: '<circle cx="32" cy="28" r="20"/><circle class="a" cx="32" cy="28" r="12"/><path d="M32 4v8"/>',
    asym: '<circle cx="18" cy="28" r="8"/><path d="M26 28h14l4 4 4-4"/><circle class="a" cx="46" cy="16" r="6"/><path class="a" d="M46 22v18"/>',
    sign: '<path d="M10 40c8-14 14-14 18-4s10 6 14-6 10-8 12 0"/><path class="a" d="M8 48h48"/>',
    hash: '<path d="M22 8l-6 40M40 8l-6 40M10 20h40M8 36h40"/><path class="a" d="M46 44l6 6"/>',
    auth: '<rect x="18" y="6" width="28" height="44" rx="6"/><path class="a" d="M26 26a6 6 0 0 1 12 0v6M24 34h16"/>',
    sec: '<path d="M32 6l20 8v14c0 12-8 20-20 24-12-4-20-12-20-24V14z"/><path class="a" d="M24 28l6 6 10-12"/>',
  };
  const fig = id => `<svg class="m-fig" viewBox="0 0 64 56" aria-hidden="true">${FIG[id]}</svg>`;
  // Hero: a key turning a Cäsar ring while letters swap.
  const art = still => `<div class="hero-art m-art twa-art" aria-hidden="true"><svg viewBox="0 0 224 130"><circle class="twa-ring" cx="70" cy="65" r="46"/><g class="twa-in">${still ? '' : '<animateTransform attributeName="transform" type="rotate" values="0 70 65;41.5 70 65;41.5 70 65;0 70 65" keyTimes="0;.35;.8;1" dur="7s" repeatCount="indefinite"/>'}<circle cx="70" cy="65" r="30"/>${[...'ABCDEFGH'].map((c, i) => { const a = (i * 45 - 90) * Math.PI / 180; return `<text x="${(70 + 21 * Math.cos(a)).toFixed(1)}" y="${(69 + 21 * Math.sin(a)).toFixed(1)}">${c}</text>`; }).join('')}</g>${[...'KDOOR'].map((c, i) => `<g class="twa-tile"><rect x="${128 + i * 18}" y="50" width="15" height="22" rx="4"/><text x="${135.5 + i * 18}" y="66">${c}</text></g>`).join('')}<path class="twa-key" d="M134 98h40m-10 0v8m-8-8v6"/><circle class="twa-key" cx="128" cy="98" r="7"/></svg></div>`;
  const cheatSheet = () => {
    const row = (a, b, c) => `<tr><td>${rich(a)}</td><td>${rich(b)}</td><td>${rich(c)}</td></tr>`;
    return `<section class="m-section"><h2>Welcher Schlüssel?</h2><div class="tw-sheet"><table class="tw-table"><thead><tr><th>Ich will …</th><th>Schlüssel</th><th>von wem?</th></tr></thead><tbody>
      ${row('verschlüsseln', 'Public Key', '**Empfänger**')}${row('entschlüsseln', 'Private Key', '**Empfänger**')}${row('signieren', 'Private Key', '**Absender**')}${row('Signatur prüfen', 'Public Key', '**Absender**')}</tbody></table></div></section>
      <section class="m-section"><h2>Cäsar in 10 Sekunden</h2><div class="tw-sheet">${stripHtml(3)}<p class="tw-note">Verschiebung 3: A → D. Verschlüsseln vorwärts, entschlüsseln zurück. Häufigster Geheimbuchstabe = E → Abstand von E = Schlüssel.</p></div></section>`;
  };

  window.WWTwaCourse = {
    key: 'twa', subject: 'TWA', engine: T, topics: TOPICS, fig, art, cheatSheet, labs: LABS, sheetTitle: 'Lernzettel', focusClass: 'twa-focus',
    line: `Kryptologie · ${TOPICS.length} Themen · Cäsar-Rad, Häufigkeit und echter SHA-256`, examTitle: 'TWA SA',
    testIntro: 'Wie in der SA: Begriffe, Cäsar per Hand (ver- und entschlüsseln, knacken), Schlüsselanzahl, welcher Schlüssel wofür, Hash-Funktionen, 2FA und Passkey, Datensicherheit. Die Erklärfragen vergleichst du am Ende mit der Musterlösung.',
    testSizes: [['full', 7, 'Ganze SA', '7 Aufgaben · etwa 45 Minuten'], ['short', 3, 'Kurztest', '3 Aufgaben · etwa 15 Minuten'], ['theory', 5, 'Nur Theorie', '5 Aufgaben ohne Cäsar · etwa 25 Minuten']],
  };
})();
