// TWA (SA-Stoff Kryptologie): Grundbegriffe, Verschlüsselung synchron/asynchron, Signatur und HTTPS, Hash-Funktionen, 2FA und Passkey, Datensicherheit.
// Generators only, no DOM. Content follows Adam's "Lernunterlage Kryptologie" and the class diagram (Kryptographie/Kryptoanalyse, Steganographie,
// Substitution/Transposition). Datensicherheit is not in that handout: it is standard school content, written for this site.
// Extra answer type "word": typed text (Cäsar results, keys) compared letter by letter, registered in M.types like the code editor of Informatik.
(function (root, factory) {
  const M = root.WWMath || (typeof require === 'function' ? require('./mathcore.js') : null);
  const api = factory(M);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WWTwa = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const { mc, makeRng } = M.kit;
  const GENS = [];
  const gen = (id, topic, label, min, max, rank, make) => GENS.push({ id, topic, label, min, max, rank, make });

  // ================= Answer helpers =================
  const selSame = (key, label, options, right) => ({ type: 'sel', key, label, options, correct: options.indexOf(right) });
  const fieldsOf = list => ({ type: 'fields', fields: list });
  const tf = items => ({ type: 'tf', items: items.map(([text, truth, why]) => ({ text, truth, why })) });
  function multi(r, rights, wrongs) { const options = r.shuffle([...rights.map(text => ({ text, ok: true })), ...wrongs.map(text => ({ text, ok: false }))]); return { type: 'multi', options, correct: options.map((o, i) => o.ok ? i : -1).filter(i => i >= 0) }; }
  // Gap text from "word [right|wrong|wrong] word": every blank becomes a dropdown with shuffled options.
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
  // Explanation in own words, then model answer + checklist (like the free-text questions of the SA).
  const explain = (model, checklist) => ({ type: 'selfcheck', model, checklist });
  // Put steps in order: every step gets a select "1 … n".
  function order(r, steps, prefix = 's') {
    const nums = steps.map((_, i) => String(i + 1)), idx = r.shuffle(steps.map((_, i) => i));
    return fieldsOf(idx.map(i => selSame(`${prefix}${i}`, steps[i], nums, nums[i])));
  }

  // ================= "word" answer type: typed letters or a whole number =================
  const norm = s => String(s ?? '').toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS').replace(/[^A-Z]/g, '');
  const normNum = s => { const t = String(s ?? '').replace(/[\s.]/g, '').replace(',', '.'); return /^[-+]?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; };
  const wordField = (key, label, accept, o = {}) => ({ key, label, accept: [].concat(accept).map(String), kind: o.kind || 'text', traps: (o.traps || []).filter(t => t.value !== undefined), placeholder: o.placeholder || '' });
  const words = (list, extra = {}) => ({ type: 'word', fields: list, ...extra });
  function checkWordField(f, raw) {
    if (f.kind === 'num') {
      if (String(raw ?? '').trim() === '') return { state: 'empty' };
      const v = normNum(raw);
      if (!Number.isFinite(v)) return { state: 'wrong', msg: 'Gib nur eine Zahl ein.' };
      if (f.accept.some(a => Number(a) === v)) return { state: 'ok' };
      const trap = f.traps.find(t => Number(t.value) === v);
      return trap ? { state: 'trap', msg: trap.msg } : { state: 'wrong', msg: '' };
    }
    const n = norm(raw);
    if (!n) return { state: 'empty' };
    const goal = f.accept.map(norm);
    if (goal.includes(n)) return { state: 'ok' };
    const trap = f.traps.find(t => norm(t.value) === n);
    if (trap) return { state: 'trap', msg: trap.msg };
    const g = goal[0];
    if (n.length === g.length) { let d = 0; for (let i = 0; i < g.length; i++) if (n[i] !== g[i]) d++; if (d <= Math.max(1, Math.floor(g.length / 8))) return { state: 'near', msg: `Fast: ${d === 1 ? '1 Buchstabe stimmt' : `${d} Buchstaben stimmen`} noch nicht.` }; }
    if (n.length !== g.length) return { state: 'wrong', msg: `Die Länge passt nicht: ${g.length} Buchstaben erwartet, du hast ${n.length}.` };
    return { state: 'wrong', msg: '' };
  }
  function checkWord(a, response) {
    const results = a.fields.map(f => ({ key: f.key, ...checkWordField(f, response?.[f.key]) }));
    const right = results.filter(x => x.state === 'ok').length, empty = results.every(x => x.state === 'empty');
    return { empty, ok: right === results.length, score: right / results.length, fields: results, msgs: [...new Set(results.filter(x => x.msg).map(x => x.msg))] };
  }
  M.types.word = { ...(M.types.word || {}), check: checkWord };

  // ================= Ciphers =================
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const shiftChar = (c, k) => { const i = A.indexOf(c); return i < 0 ? c : A[((i + k) % 26 + 26) % 26]; };
  const caesar = (text, k) => [...text].map(c => shiftChar(c, k)).join('');
  // Vigenère: A = 0, B = 1 …; the keyword only moves on letters.
  function vigenere(text, key, dir = 1) { let n = 0; return [...text].map(c => { if (!A.includes(c)) return c; const k = A.indexOf(key[n++ % key.length]); return shiftChar(c, dir * k); }).join(''); }
  // Gartenzaun (rail fence with two rows): letters alternately on two rows, then row 1 followed by row 2.
  const rail = word => { const w = norm(word); return [...w].filter((_, i) => i % 2 === 0).join('') + [...w].filter((_, i) => i % 2 === 1).join(''); };
  const counts = text => { const c = {}; for (const ch of norm(text)) c[ch] = (c[ch] || 0) + 1; return c; };
  const top = text => { const c = counts(text), list = Object.entries(c).sort((x, y) => y[1] - x[1]); return { letter: list[0][0], n: list[0][1], unique: !list[1] || list[1][1] < list[0][1] }; };
  const distance = (from, to) => (A.indexOf(to) - A.indexOf(from) + 26) % 26;

  const WORDS = ['HALLO', 'SCHULE', 'PAUSE', 'TAFEL', 'KLASSE', 'GARTEN', 'WINTER', 'SOMMER', 'APFEL', 'LAMPE', 'KATZE', 'NEBEL', 'REGEN', 'STERN', 'SONNE', 'TISCH', 'ZUCKER', 'WOLKE', 'BRIEF', 'NACHT', 'MORGEN', 'FREUND', 'GEHEIM', 'SCHLOSS', 'KARTE', 'PIZZA', 'MUSIK', 'WASSER', 'FENSTER', 'ZEBRA', 'BANANE', 'HIMMEL'];
  const PAIRS2 = ['GUTEN TAG', 'HALLO WELT', 'BIS MORGEN', 'TREFFEN HEUTE', 'KOMM SCHNELL', 'GEHEIME NACHRICHT', 'SCHULE AUS', 'ALLES KLAR', 'NEUER PLAN', 'ZUM BAHNHOF', 'BIS BALD', 'NICHT JETZT', 'TOR DREI', 'ROTE TASCHE'];
  const SENT3 = ['WIR TREFFEN UNS UM ACHT', 'DAS PASSWORT IST GEHEIM', 'TREFFPUNKT IST DER BAHNHOF', 'MORGEN SCHREIBEN WIR DEN TEST', 'DIE PIZZA KOMMT UM SIEBEN', 'HEUTE KEINE HAUSAUFGABE', 'DER SCHATZ LIEGT IM KELLER', 'BITTE NICHT WEITERSAGEN', 'DAS FEST BEGINNT UM NEUN', 'WIR SEHEN UNS IM PARK'];
  // For cracking: texts in which E is clearly the most frequent letter (checked by the generator).
  const CRACK = ['DER LEHRER ERKLAERT DIE REGELN', 'ES REGNET SEIT ZEHN TAGEN', 'WIR LESEN EINEN SPANNENDEN TEXT', 'MEINE ELTERN SEHEN GERNE FERN', 'DER SCHNEE BEDECKT DIE WIESE', 'JEDER BENUTZER BRAUCHT EIN PASSWORT', 'DIESE NACHRICHT BLEIBT GEHEIM', 'WIR TREFFEN UNS NEBEN DER KIRCHE', 'HEUTE GEHEN WIR SEHR GERNE ESSEN', 'DER SERVER WURDE SEHR SCHNELL GEHACKT', 'DIE BESTEN IDEEN KOMMEN BEIM GEHEN'];
  const cipherText = (r, st) => st === 1 ? r.pick(WORDS) : st === 2 ? r.pick(PAIRS2) : r.pick(SENT3);

  // ================= 1) Grundbegriffe =================
  const TERMS = [
    ['Klartext', 'die ursprüngliche, lesbare Nachricht'],
    ['Geheimtext', 'die verschlüsselte, unlesbare Nachricht'],
    ['Schlüssel', 'die geheime Information, die bestimmt, wie ver- und entschlüsselt wird'],
    ['Algorithmus', 'die Rechenvorschrift, nach der ver- oder entschlüsselt wird'],
    ['Kryptographie', 'entwickelt Verfahren, um Informationen zu schützen'],
    ['Kryptoanalyse', 'versucht, Verfahren zu knacken, also Geheimtexte ohne Schlüssel zu lesen'],
    ['Steganographie', 'versteckt, dass es überhaupt eine Nachricht gibt, z. B. Text in einem Bild'],
    ['Knacken', 'den Geheimtext ohne berechtigten Zugang zum Schlüssel lesen'],
    ['Kryptologie', 'die Wissenschaft von der Geheimhaltung von Informationen (Oberbegriff)'],
  ];
  gen('b-terms', 'basics', 'Begriffe', 1, 2, 1, (r, st) => {
    const [term, def] = r.pick(TERMS), others = r.sample(TERMS.filter(t => t[0] !== term), 3);
    if (st === 1) return { kicker: 'Begriffe', ask: `Was bedeutet **${term}**?`, answer: mc(r, def, others.map(t => t[1])), solution: [`**${term}**: ${def}.`] };
    return { kicker: 'Begriffe', ask: `Welcher Begriff passt: „${def}“?`, answer: mc(r, term, others.map(t => t[0])), solution: [`**${term}**`] };
  });
  const GOALS = [
    ['Nur du und deine Freundin können euren Chat lesen.', 'Vertraulichkeit'],
    ['Der Betrag einer Überweisung wird unterwegs nicht verändert.', 'Integrität'],
    ['Die E-Mail kommt wirklich von deiner Bank und nicht von Betrügern.', 'Authentizität'],
    ['Niemand im WLAN des Cafés kann mitlesen, welche Nachrichten du schickst.', 'Vertraulichkeit'],
    ['Die heruntergeladene Datei ist genau die Datei, die der Hersteller hochgeladen hat.', 'Integrität'],
    ['Du kannst sicher sein, dass das Update wirklich von Microsoft stammt.', 'Authentizität'],
    ['Die Noten in der Schuldatenbank kann kein Schüler heimlich ändern.', 'Integrität'],
    ['Deine Arztbefunde kann nur deine Ärztin lesen.', 'Vertraulichkeit'],
    ['Der Online-Shop beweist mit einem Zertifikat, dass er wirklich der Shop ist.', 'Authentizität'],
    ['Ein Angreifer kann den Inhalt eines Vertrags nicht unbemerkt austauschen.', 'Integrität'],
  ];
  const GOAL_DEF = { Vertraulichkeit: 'Nur Berechtigte können die Information lesen.', Integrität: 'Die Information wurde unterwegs nicht verändert.', Authentizität: 'Der Absender ist wirklich der, der er vorgibt zu sein.' };
  gen('b-goal', 'basics', 'Schutzziele erkennen', 1, 3, 2, (r, st) => {
    if (st === 3) {
      const list = r.sample(GOALS, 4);
      return { kicker: 'Schutzziele', ask: 'Welches Schutzziel ist jeweils gemeint?', answer: fieldsOf(list.map(([text, g], i) => selSame(`g${i}`, text, ['Vertraulichkeit', 'Integrität', 'Authentizität'], g))), solution: list.map(([text, g]) => `${text} → **${g}**`) };
    }
    const [text, g] = r.pick(GOALS);
    return { kicker: 'Schutzziele', lead: text, ask: 'Um welches Schutzziel geht es?', answer: mc(r, g, ['Vertraulichkeit', 'Integrität', 'Authentizität'].filter(x => x !== g)), solution: [`**${g}**: ${GOAL_DEF[g]}`], takeaway: 'Vertraulichkeit = lesen, Integrität = verändern, Authentizität = wer schickt es.' };
  });
  const CODES = [
    ['ein QR-Code auf einem Plakat', 'Codierung', 'Jede:r kann ihn mit einer App lesen, kein Schlüssel.'],
    ['eine WhatsApp-Nachricht mit Ende-zu-Ende-Verschlüsselung', 'Verschlüsselung', 'Nur Absender und Empfänger haben die Schlüssel.'],
    ['ein Text in Morsezeichen', 'Codierung', 'Die Morse-Tabelle ist öffentlich.'],
    ['ein mit Passwort geschütztes PDF', 'Verschlüsselung', 'Ohne Passwort nicht lesbar.'],
    ['der Buchstabe A als 01000001 (ASCII)', 'Codierung', 'Jeder Computer kennt die ASCII-Tabelle.'],
    ['ein Strichcode (Barcode) auf einer Milchpackung', 'Codierung', 'Jede Kassa kann ihn lesen.'],
    ['ein Text in Brailleschrift', 'Codierung', 'Die Blindenschrift ist eine öffentliche Darstellung.'],
    ['ein Text in Base64', 'Codierung', 'Sieht unlesbar aus, aber jede:r kann ihn mit einem Tool zurückwandeln.'],
    ['ein Satz, mit dem Cäsar-Rad und Verschiebung 7 umgewandelt', 'Verschlüsselung', 'Man braucht den Schlüssel 7.'],
    ['eine verschlüsselte Festplatte (BitLocker)', 'Verschlüsselung', 'Ohne Schlüssel bleiben die Daten unlesbar.'],
    ['eine ZIP-Datei mit Passwort', 'Verschlüsselung', 'Ohne Passwort lässt sie sich nicht öffnen.'],
    ['eine Webseite über HTTPS', 'Verschlüsselung', 'Die Verbindung ist mit AES verschlüsselt.'],
    ['eine Zahl im Binärcode (1010 = 10)', 'Codierung', 'Das Binärsystem kennt jede:r.'],
  ];
  gen('b-code', 'basics', 'Codierung oder Verschlüsselung?', 1, 3, 3, (r, st) => {
    const list = r.sample(CODES, st === 1 ? 3 : 4);
    return { kicker: 'Codierung oder Verschlüsselung', ask: 'Ist das eine **Codierung** oder eine **Verschlüsselung**?', answer: fieldsOf(list.map(([text, kind], i) => selSame(`c${i}`, text, ['Codierung', 'Verschlüsselung'], kind))),
      hints: ['Frag dich: Braucht man einen **geheimen Schlüssel**, um es zu lesen?'], solution: list.map(([text, kind, why]) => `${text}: **${kind}**. ${why}`), takeaway: 'Codierung = anderes Format, für alle lesbar. Verschlüsselung = ohne Schlüssel nicht lesbar.' };
  });
  const TREE = [
    'Die **Kryptologie** ist der Oberbegriff. Sie besteht aus der [Kryptographie|Kryptoanalyse|Steganographie], die Verfahren zum Schutz entwickelt, und der [Kryptoanalyse|Kryptographie|Substitution], die versucht, sie zu knacken.',
    'Die [Steganographie|Transposition|Kryptoanalyse] versteckt eine Nachricht, z. B. Text in einem Bild. Die [Verschlüsselung|Codierung|Steganographie] macht den Inhalt unlesbar.',
    'Bei der synchronen Verschlüsselung gibt es [einen gemeinsamen Schlüssel|zwei Schlüssel|keinen Schlüssel], bei der asynchronen [zwei Schlüssel|einen Schlüssel|keinen Schlüssel].',
    'Die [Substitution|Transposition|Steganographie] ersetzt Zeichen durch andere, z. B. Cäsar. Die [Transposition|Substitution|Codierung] verändert nur die Reihenfolge der Zeichen.',
  ];
  gen('b-tree', 'basics', 'Das Tafelbild', 2, 3, 4, (r, st) => {
    const text = (st === 2 ? r.sample(TREE, 2) : TREE).join(' ');
    return { kicker: 'Überblick', ask: 'Ergänze den Überblick aus dem Unterricht.', answer: cloze(r, text), solution: [fill(text)], takeaway: 'Kryptologie → Kryptographie (Steganographie, Verschlüsselung: synchron mit Substitution/Transposition, asynchron) und Kryptoanalyse.' };
  });
  const BASIC_TF = [
    ['Ein Verfahren ist nur sicher, wenn der Algorithmus geheim bleibt.', false, 'Kerckhoffs’ Prinzip: Nur der **Schlüssel** muss geheim bleiben, gute Verfahren sind öffentlich.'],
    ['Nach Kerckhoffs’ Prinzip darf der Algorithmus öffentlich bekannt sein.', true, 'Die Sicherheit hängt nur am Schlüssel.'],
    ['Morsezeichen sind eine Verschlüsselung, weil man sie nicht sofort lesen kann.', false, 'Die Morse-Tabelle ist öffentlich: Codierung.'],
    ['Steganographie versteckt, dass es überhaupt eine Nachricht gibt.', true, 'Z. B. Text in einem Bild.'],
    ['Die Kryptoanalyse entwickelt neue Verschlüsselungsverfahren.', false, 'Das macht die Kryptographie. Die Kryptoanalyse knackt.'],
    ['Zum Entschlüsseln braucht man den richtigen Schlüssel.', true, 'Ohne Schlüssel wäre es „Knacken“.'],
    ['Base64 ist eine sichere Verschlüsselung.', false, 'Base64 ist nur eine Codierung, jede:r kann sie zurückwandeln.'],
    ['Kryptos heißt auf Griechisch „verborgen“.', true, 'Logos = Lehre.'],
  ];
  gen('b-tf', 'basics', 'Richtig oder falsch?', 2, 3, 5, (r, st) => ({ kicker: 'Richtig oder falsch', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample(BASIC_TF, st === 2 ? 3 : 4)) }));
  const BASIC_EX = [
    ['Nenne die drei Schutzziele und erkläre jedes in einem Satz.', 'Vertraulichkeit: Nur Berechtigte können die Information lesen. Integrität: Die Daten wurden unterwegs nicht unbemerkt verändert. Authentizität: Der Absender ist wirklich der, der er vorgibt zu sein.', ['Vertraulichkeit mit „nur Berechtigte lesen“', 'Integrität mit „nicht verändert“', 'Authentizität mit „Absender ist echt“']],
    ['Erkläre den Unterschied zwischen Codierung und Verschlüsselung und nenne je ein Beispiel.', 'Codierung bringt Daten in eine andere Darstellung, die jede:r ohne Schlüssel zurückwandeln kann, z. B. ASCII oder ein QR-Code. Verschlüsselung hält Daten geheim: Ohne den richtigen Schlüssel kann man sie nicht lesen, z. B. AES oder das Cäsar-Rad.', ['Codierung: anderes Format, kein Schlüssel', 'Verschlüsselung: Geheimhaltung, Schlüssel nötig', 'je ein passendes Beispiel']],
    ['Was besagt Kerckhoffs’ Prinzip?', 'Die Sicherheit eines Verfahrens darf nicht davon abhängen, dass der Algorithmus geheim bleibt, sondern nur davon, dass der Schlüssel geheim bleibt. Gute Verfahren sind öffentlich und von vielen Fachleuten geprüft.', ['Algorithmus darf bekannt sein', 'nur der Schlüssel muss geheim bleiben']],
    ['Was ist der Unterschied zwischen Steganographie und Verschlüsselung?', 'Die Steganographie versteckt, dass es überhaupt eine Nachricht gibt, z. B. Text in einem Bild. Die Verschlüsselung macht den Inhalt unlesbar, man sieht aber, dass es eine Nachricht gibt.', ['Steganographie: Existenz wird versteckt', 'Verschlüsselung: Inhalt wird unlesbar', 'ein Beispiel, z. B. Text im Bild']],
  ];
  gen('b-explain', 'basics', 'Erklären wie in der SA', 3, 3, 6, r => { const [q, model, check] = r.pick(BASIC_EX); return { kicker: 'Erklären', ask: q, answer: explain(model, check), solution: [model] }; });

  // ================= 2) Synchron (symmetrisch) =================
  const encTraps = (plain, k) => [{ value: plain, msg: 'Das ist noch der Klartext. Jeder Buchstabe muss verschoben werden.' }, { value: caesar(plain, -k), msg: `Falsche Richtung: Beim Verschlüsseln geht es im Alphabet ${k} Stellen **vorwärts**.` }];
  const decTraps = (plain, k) => [{ value: caesar(plain, 2 * k), msg: `Falsche Richtung: Beim Entschlüsseln geht es ${k} Stellen **zurück**.` }];
  gen('s-enc', 'sym', 'Cäsar: verschlüsseln', 1, 3, 1, (r, st) => {
    const plain = cipherText(r, st), k = r.int(1, 25), enc = caesar(plain, k);
    return { kicker: 'Cäsar-Verfahren', lead: `Klartext: **${plain}**`, ask: `Verschlüssele mit dem Cäsar-Verfahren, Verschiebung **${k}**.`, answer: words([wordField('w', 'Geheimtext', enc, { traps: encTraps(plain, k), placeholder: 'Geheimtext' })], { wheel: k }),
      hints: [`A wird zu ${shiftChar('A', k)}. Jeder Buchstabe geht ${k} Stellen weiter, nach Z geht es bei A weiter.`, `Der erste Buchstabe: ${plain[0]} → ${enc[0]}.`], solution: [`${plain} → **${enc}**`], takeaway: 'Leerzeichen bleiben gleich. Groß/klein ist hier egal.' };
  });
  gen('s-dec', 'sym', 'Cäsar: entschlüsseln', 1, 3, 2, (r, st) => {
    const plain = cipherText(r, st), k = r.int(1, 25), enc = caesar(plain, k);
    return { kicker: 'Cäsar-Verfahren', lead: `Geheimtext: **${enc}**`, ask: `Entschlüssele, die Verschiebung beträgt **${k}**.`, answer: words([wordField('w', 'Klartext', plain, { traps: decTraps(plain, k), placeholder: 'Klartext' })], { wheel: k }),
      hints: [`Jeder Buchstabe geht ${k} Stellen **zurück**: ${shiftChar('A', k)} wird zu A.`, `Der erste Buchstabe: ${enc[0]} → ${plain[0]}.`], solution: [`${enc} → **${plain}**`] };
  });
  gen('s-key', 'sym', 'Cäsar: Schlüssel ablesen', 1, 2, 3, (r, st) => {
    const plain = st === 1 ? r.pick(WORDS) : r.pick(PAIRS2), k = r.int(1, 25), enc = caesar(plain, k);
    return { kicker: 'Schlüssel finden', lead: `Klartext: **${plain}**\nGeheimtext: **${enc}**`, ask: 'Um wie viele Stellen wurde verschoben?', answer: words([wordField('k', 'Verschiebung', k, { kind: 'num', traps: [{ value: 26 - k, msg: 'Andersherum gezählt: vom Klartext zum Geheimtext, also vorwärts.' }] })], { wheel: 0 }),
      hints: [`Zähle von ${plain[0]} bis ${enc[0]} im Alphabet.`], solution: [`${plain[0]} → ${enc[0]}: **${k}** Stellen`] };
  });
  gen('s-freq', 'sym', 'Häufigkeitsanalyse', 1, 3, 4, (r, st) => {
    const k = r.int(1, 25), most = shiftChar('E', k);
    if (st === 1) return { kicker: 'Häufigkeitsanalyse', lead: `In einem langen deutschen Geheimtext (Cäsar) kommt **${most}** am häufigsten vor.`, ask: 'Welche Verschiebung wurde wahrscheinlich verwendet?', answer: words([wordField('k', 'Verschiebung', k, { kind: 'num', traps: [{ value: 26 - k, msg: 'Andersherum: Von E bis zum häufigsten Buchstaben zählen.' }] })]),
      hints: ['Der häufigste Buchstabe im Deutschen ist **E** (etwa 17 %).', `Zähle von E bis ${most}.`], solution: [`${most} steht vermutlich für E: von E bis ${most} sind es **${k}** Stellen.`], takeaway: 'Bei Cäsar bleibt die Buchstabenhäufigkeit erhalten: Der häufigste Buchstabe ist meist das E.' };
    const options = ['E', 'N', 'I', 'S', 'R', 'A'];
    return { kicker: 'Häufigkeitsanalyse', ask: 'Welcher Buchstabe ist im Deutschen der häufigste, welcher der zweithäufigste?', answer: fieldsOf([selSame('a', 'häufigster Buchstabe', options, 'E'), selSame('b', 'zweithäufigster Buchstabe', options, 'N')]),
      solution: ['E (etwa 17 %), dann N (etwa 10 %), danach I, S, R, A.'], takeaway: `Beispiel: Kommt im Geheimtext ${most} am häufigsten vor, war die Verschiebung wahrscheinlich ${k}.` };
  });
  gen('s-crack', 'sym', 'Cäsar knacken', 2, 3, 5, (r, st) => {
    const plain = M.kit.repeat(() => { const p = r.pick(CRACK); const t = top(p); return t.letter === 'E' && t.unique ? p : null; }), k = r.int(2, 24), enc = caesar(plain, k), t = top(enc);
    const fields = [wordField('k', 'Schlüssel (Verschiebung)', k, { kind: 'num', traps: [{ value: 26 - k, msg: 'Andersherum gezählt: von E zum häufigsten Buchstaben im Geheimtext.' }] })];
    if (st === 3) fields.push(wordField('p', 'Klartext', plain, { traps: decTraps(plain, k) }));
    return { kicker: 'Kryptoanalyse', lead: `Abgefangener Geheimtext: **${enc}**`, ask: st === 3 ? 'Der Schlüssel ist unbekannt. Ermittle Schlüssel und Klartext.' : 'Der Schlüssel ist unbekannt. Ermittle ihn mit der Häufigkeitsanalyse.', answer: words(fields, { wheel: 0 }),
      hints: [`Zähle die Buchstaben: **${t.letter}** kommt ${t.n}-mal vor, öfter als jeder andere.`, `${t.letter} steht vermutlich für E. Von E bis ${t.letter} sind es ${k} Stellen.`], solution: [`Häufigster Buchstabe ${t.letter} = E → Verschiebung **${k}**`, `Klartext: **${plain}**`], takeaway: 'Ohne Häufigkeitsanalyse geht es auch mit Brute Force: alle 25 Verschiebungen durchprobieren.' };
  });
  const SUBTRANS = [
    w => [rail(w), 'Transposition', 'Gartenzaun: dieselben Buchstaben, nur in anderer Reihenfolge.'],
    w => [[...w].reverse().join(''), 'Transposition', 'Rückwärts geschrieben: dieselben Buchstaben, andere Reihenfolge.'],
    w => [caesar(w, 3), 'Substitution', 'Cäsar: Jeder Buchstabe wird durch einen anderen ersetzt.'],
    w => [caesar(w, 13), 'Substitution', 'Jeder Buchstabe wird durch einen anderen ersetzt (Verschiebung 13).'],
    w => [vigenere(w, 'KEY'), 'Substitution', 'Vigenère: Buchstaben werden ersetzt, nur mit wechselnder Verschiebung.'],
  ];
  gen('s-subtrans', 'sym', 'Substitution oder Transposition?', 1, 3, 6, (r, st) => {
    const list = r.sample(SUBTRANS, st === 1 ? 2 : 3).map(f => { const w = r.pick(WORDS.filter(x => x.length >= 6 && new Set(x).size > 4)); return [w, ...f(w)]; });
    return { kicker: 'Synchrone Verfahren', ask: 'Wurde hier **substituiert** (Zeichen ersetzen) oder **transponiert** (Reihenfolge ändern)?', answer: fieldsOf(list.map(([w, enc, kind], i) => selSame(`t${i}`, `${w} → ${enc}`, ['Substitution', 'Transposition'], kind))),
      hints: ['Kommen im Geheimtext genau dieselben Buchstaben vor wie im Klartext? Dann wurde nur die Reihenfolge geändert.'], solution: list.map(([w, enc, kind, why]) => `${w} → ${enc}: **${kind}**. ${why}`), takeaway: 'Substitution = Ersetzen von Zeichen. Transposition = Veränderung der Zeichenfolge.' };
  });
  gen('s-rail', 'sym', 'Transposition: Gartenzaun', 2, 3, 7, r => {
    const w = r.pick(WORDS.filter(x => x.length >= 5)), enc = rail(w), up = [...w].filter((_, i) => i % 2 === 0).join(''), down = [...w].filter((_, i) => i % 2 === 1).join('');
    return { kicker: 'Transposition', lead: `Gartenzaun-Verfahren: Die Buchstaben werden abwechselnd auf zwei Zeilen geschrieben (1., 3., 5. … oben, 2., 4., 6. … unten). Dann liest man zuerst die obere, dann die untere Zeile.\nKlartext: **${w}**`, ask: 'Wie lautet der Geheimtext?', answer: words([wordField('w', 'Geheimtext', enc, { traps: [{ value: down + up, msg: 'Zuerst die **obere** Zeile lesen (1., 3., 5. Buchstabe).' }] })]),
      hints: [`Obere Zeile: ${up}`, `Untere Zeile: ${down}`], solution: [`oben ${up}, unten ${down} → **${enc}**`], takeaway: 'Bei der Transposition bleiben alle Buchstaben gleich, nur die Reihenfolge ändert sich.' };
  });
  gen('s-keys', 'sym', 'Wie viele Schlüssel?', 1, 3, 8, (r, st) => {
    const n = r.pick([4, 5, 6, 8, 10, 12, 15, 20, 25, 30]), sym = n * (n - 1) / 2;
    const fields = [wordField('s', `Schlüssel bei **synchroner** Verschlüsselung (${n} Personen)`, sym, { kind: 'num', traps: [{ value: n * (n - 1), msg: 'Jeder Schlüssel gilt für ein Paar, also durch 2 teilen.' }, { value: n, msg: 'Jedes **Paar** braucht einen eigenen Schlüssel.' }] })];
    if (st >= 2) fields.push(wordField('a', `Schlüsselpaare bei **asynchroner** Verschlüsselung (${n} Personen)`, n, { kind: 'num', traps: [{ value: sym, msg: 'Asynchron braucht jede Person nur **ein** Schlüsselpaar.' }] }));
    return { kicker: 'Schlüsselanzahl', ask: `${n} Personen wollen untereinander geheim kommunizieren. Jede:r mit jedem/jeder.`, answer: words(fields), hints: ['Synchron: n · (n − 1) / 2', 'Asynchron: ein Schlüsselpaar pro Person'], solution: [`synchron: ${n} · ${n - 1} / 2 = **${sym}**`, ...(st >= 2 ? [`asynchron: **${n}** Schlüsselpaare`] : [])], takeaway: 'Das Hauptproblem bei synchron: Jeder Schlüssel muss geheim und sicher übergeben werden.' };
  });
  gen('s-vig', 'sym', 'Vigenère (Zusatz)', 3, 3, 9, r => {
    const w = r.pick(WORDS.filter(x => x.length <= 7)), key = r.pick(['AB', 'BC', 'AC', 'KEY', 'ABC', 'BAD']), enc = vigenere(w, key);
    const rep = [...w].map((_, i) => key[i % key.length]).join('');
    return { kicker: 'Vigenère (Zusatz)', lead: `Klartext: **${w}**, Schlüsselwort: **${key}** (A = 0, B = 1, C = 2 …)`, ask: 'Verschlüssele mit dem Vigenère-Verfahren.', answer: words([wordField('w', 'Geheimtext', enc, { traps: [{ value: w, msg: 'Das ist noch der Klartext.' }] })]),
      hints: [`Schlüsselwort wiederholen: ${rep}`, `Erster Buchstabe: ${w[0]} + ${A.indexOf(rep[0])} = ${enc[0]}`], solution: [`${[...w].map((c, i) => `${c}+${A.indexOf(rep[i])}=${enc[i]}`).join(', ')}`, `→ **${enc}**`], takeaway: 'Gleiche Buchstaben werden verschieden verschlüsselt: Die einfache Häufigkeitsanalyse funktioniert nicht mehr.' };
  });
  const SYM_FACTS = [
    ['Wie viele sinnvolle Schlüssel hat das Cäsar-Verfahren?', '25', ['26', '24', '100'], 'Das Alphabet hat 26 Buchstaben, also gibt es die Verschiebungen 0 bis 25. **Verschiebung 0** ändert nichts (Geheimtext = Klartext), und **26** ist wieder dasselbe wie 0. Sinnvoll sind nur **1 bis 25**, also 25 Schlüssel. Darum ist Cäsar per Brute Force sofort geknackt.'],
    ['Wie heißt der heutige Standard für synchrone Verschlüsselung?', 'AES', ['RSA', 'SHA-256', 'Base64'], 'AES (Advanced Encryption Standard) ist synchron. RSA ist asynchron, SHA-256 eine Hash-Funktion, Base64 nur eine Codierung.'],
    ['Welche Schlüssellängen hat AES?', '128, 192 oder 256 Bit', ['8, 16 oder 32 Bit', '25 Stellen', '64 Hex-Zeichen'], 'Schon 128 Bit ergeben etwa 3,4 · 10³⁸ mögliche Schlüssel, zu viele zum Durchprobieren.'],
    ['Wo steckt AES zum Beispiel drin?', 'im WLAN (WPA2/WPA3) und in HTTPS', ['im QR-Code', 'in der Morse-Tabelle', 'im Barcode'], 'Auch in Messengern und verschlüsselten Festplatten. QR-Code, Morse und Barcode sind nur Codierungen.'],
    ['Was ist der größte Nachteil der synchronen Verschlüsselung?', 'Der Schlüssel muss sicher zum Empfänger kommen.', ['Sie ist sehr langsam.', 'Man braucht zwei Schlüssel pro Person.', 'Sie ist nur für Bilder geeignet.'], 'Beide brauchen denselben geheimen Schlüssel. Wer ihn bei der Übergabe abfängt, kann alles lesen. Synchron ist dafür **schnell**.'],
    ['Wie nennt man das Durchprobieren aller Schlüssel?', 'Brute Force', ['Häufigkeitsanalyse', 'Steganographie', 'Salt'], 'Brute Force = rohe Gewalt: alle Schlüssel der Reihe nach probieren. Bei Cäsar sind das nur 25.'],
    ['Wie viel Prozent eines deutschen Textes sind ungefähr der Buchstabe E?', 'etwa 17 %', ['etwa 4 %', 'etwa 40 %', 'etwa 1 %'], 'E 17,4 %, dann N 9,8 %, I 7,6 %. Etwa 40 % sind alle Selbstlaute zusammen.'],
  ];
  gen('s-facts', 'sym', 'Wissen: synchron', 1, 2, 10, r => { const [q, right, wrong, why] = r.pick(SYM_FACTS); return { kicker: 'Synchron', ask: q, answer: mc(r, right, wrong), solution: [`**${right}**`, why] }; });
  const SYM_EX = [
    ['Warum ist das Cäsar-Verfahren mit dem Computer in Sekundenbruchteilen zu knacken? Nenne die entscheidende Zahl.', 'Es gibt nur 25 mögliche Schlüssel (Verschiebung 1 bis 25). Ein Computer probiert alle sofort durch (Brute Force). Außerdem verrät die Buchstabenhäufigkeit den Schlüssel.', ['nur 25 Schlüssel', 'Brute Force: alle durchprobieren', 'Häufigkeitsanalyse erwähnt']],
    ['Beschreibe, wie du einen Cäsar-Geheimtext ohne Schlüssel knacken kannst.', 'Häufigkeitsanalyse: den häufigsten Buchstaben im Geheimtext suchen, annehmen, dass er für E steht, die Verschiebung von E dorthin zählen und mit einem Textstück prüfen. Oder Brute Force: alle 25 Verschiebungen durchprobieren, bis ein lesbarer Text herauskommt.', ['häufigster Buchstabe = E', 'Verschiebung ausrechnen und prüfen', 'Brute Force als zweiter Weg']],
    ['Erkläre den Unterschied zwischen Substitution und Transposition mit je einem Beispiel.', 'Bei der Substitution wird jedes Zeichen durch ein anderes ersetzt, z. B. beim Cäsar-Verfahren. Bei der Transposition bleiben die Zeichen gleich, nur ihre Reihenfolge wird verändert, z. B. beim Gartenzaun-Verfahren.', ['Substitution: Zeichen ersetzen', 'Transposition: Reihenfolge ändern', 'je ein Beispiel']],
  ];
  gen('s-explain', 'sym', 'Erklären wie in der SA', 3, 3, 11, r => { const [q, model, check] = r.pick(SYM_EX); return { kicker: 'Erklären', ask: q, answer: explain(model, check), solution: [model] }; });

  // ================= 3) Asynchron (asymmetrisch) =================
  const NAMES = ['Anna', 'Ben', 'Lena', 'Max', 'Sara', 'Tim', 'Mia', 'Jonas', 'Lea', 'Paul'];
  const gen2 = n => /[sx]$/.test(n) ? `${n}’` : `${n}s`;
  const keyOpts = (x, y) => [`${gen2(x)} Public Key`, `${gen2(x)} Private Key`, `${gen2(y)} Public Key`, `${gen2(y)} Private Key`];
  const keyQ = (r, mode) => {
    const [x, y] = r.sample(NAMES, 2), [xp, xs, yp, ys] = keyOpts(x, y);
    const Q = {
      enc: [`${x} möchte ${y} eine vertrauliche Nachricht schicken. Mit welchem Schlüssel verschlüsselt ${x}?`, yp, 'Verschlüsselt wird mit dem **Public Key des Empfängers**.'],
      dec: [`${x} hat ${y} eine verschlüsselte Nachricht geschickt. Mit welchem Schlüssel entschlüsselt ${y}?`, ys, 'Entschlüsselt wird mit dem **Private Key des Empfängers**.'],
      sign: [`${x} möchte eine Nachricht an ${y} digital signieren. Mit welchem Schlüssel signiert ${x}?`, xs, 'Signiert wird mit dem **Private Key des Absenders**: Nur er besitzt ihn.'],
      verify: [`${y} bekommt eine signierte Nachricht von ${x}. Mit welchem Schlüssel prüft ${y} die Signatur?`, xp, 'Geprüft wird mit dem **Public Key des Absenders**: Den darf jede:r kennen.'],
    }[mode];
    return { q: Q[0], right: Q[1], wrong: [xp, xs, yp, ys].filter(k => k !== Q[1]), why: Q[2] };
  };
  gen('a-key', 'asym', 'Welcher Schlüssel?', 1, 3, 1, (r, st) => {
    if (st === 3) {
      const [x, y] = r.sample(NAMES, 2), opts = keyOpts(x, y);
      return { kicker: 'Schlüsselpaar', ask: `${x} schickt ${y} eine vertrauliche Nachricht.`, answer: fieldsOf([selSame('e', `Mit welchem Schlüssel verschlüsselt ${x}?`, opts, opts[2]), selSame('d', `Mit welchem Schlüssel entschlüsselt ${y}?`, opts, opts[3])]),
        solution: [`Verschlüsseln: **${opts[2]}**`, `Entschlüsseln: **${opts[3]}**`], takeaway: 'Beide Schlüssel gehören dem **Empfänger**.' };
    }
    const k = keyQ(r, r.pick(['enc', 'dec']));
    return { kicker: 'Asynchron', ask: k.q, answer: mc(r, k.right, k.wrong), solution: [`**${k.right}**. ${k.why}`], takeaway: 'Verschlüsseln mit dem Public Key des Empfängers, entschlüsseln mit seinem Private Key.' };
  });
  const ASYM_STEPS = (x, y) => [`${y} erzeugt ein Schlüsselpaar: Public Key und Private Key.`, `${y} veröffentlicht den Public Key, den Private Key behält ${y.endsWith('a') ? 'sie' : 'er'}.`, `${x} verschlüsselt die Nachricht mit ${gen2(y)} Public Key.`, 'Die Nachricht geht über das Internet. Wer sie abfängt, sieht nur Geheimtext.', `${y} entschlüsselt sie mit dem Private Key.`];
  gen('a-steps', 'asym', 'Ablauf in die richtige Reihenfolge', 2, 3, 2, r => {
    const [x, y] = r.sample(NAMES, 2), steps = ASYM_STEPS(x, y);
    return { kicker: 'Ablauf', ask: `So schickt ${x} ${y} eine geheime Nachricht. Bring die Schritte in die richtige Reihenfolge.`, answer: order(r, steps), solution: steps.map((s, i) => `${i + 1}. ${s}`) };
  });
  const COMPARE = [
    ['ein gemeinsamer Schlüssel für Ver- und Entschlüsseln', 'synchron'],
    ['Schlüsselpaar aus Public Key und Private Key', 'asynchron'],
    ['sehr schnell', 'synchron'],
    ['deutlich langsamer', 'asynchron'],
    ['der Schlüssel muss geheim übergeben werden', 'synchron'],
    ['der Schlüssel zum Verschlüsseln darf öffentlich sein', 'asynchron'],
    ['n · (n − 1) / 2 Schlüssel für n Personen', 'synchron'],
    ['n Schlüsselpaare für n Personen', 'asynchron'],
    ['Beispiele: Cäsar, Vigenère, AES', 'synchron'],
    ['Beispiele: RSA, Diffie-Hellman', 'asynchron'],
  ];
  gen('a-compare', 'asym', 'Synchron oder asynchron?', 1, 3, 3, (r, st) => {
    const list = r.sample(COMPARE, st === 1 ? 3 : st === 2 ? 4 : 5);
    return { kicker: 'Vergleich', ask: 'Gehört das zur **synchronen** (symmetrischen) oder **asynchronen** (asymmetrischen) Verschlüsselung?', answer: fieldsOf(list.map(([text, kind], i) => selSame(`v${i}`, text, ['synchron', 'asynchron'], kind))), solution: list.map(([text, kind]) => `${text}: **${kind}**`), takeaway: 'Synchron = symmetrisch = ein Schlüssel. Asynchron = asymmetrisch = zwei Schlüssel.' };
  });
  const ASYM_TF = [
    ['Mit dem Public Key kann man eine Nachricht entschlüsseln.', false, 'Mit dem Public Key kann man nur verschlüsseln (bzw. Signaturen prüfen).'],
    ['Der Private Key verlässt nie das Gerät des Besitzers.', true, 'Er bleibt streng geheim.'],
    ['Eve kennt Bens Public Key. Damit kann sie Nachrichten an Ben lesen.', false, 'Damit kann sie nur verschlüsseln, nicht entschlüsseln.'],
    ['Aus dem Public Key lässt sich der Private Key praktisch nicht berechnen.', true, 'Das beruht auf Einwegfunktionen, z. B. dem Faktorisieren großer Zahlen.'],
    ['Asynchrone Verfahren sind schneller als synchrone.', false, 'Sie sind deutlich langsamer.'],
    ['RSA beruht darauf, dass man das Produkt zweier großer Primzahlen kaum zerlegen kann.', true, '61 · 53 = 3233 ist leicht, die Zerlegung von 3233 mühsam.'],
    ['Bei hybrider Verschlüsselung werden die Daten selbst asynchron verschlüsselt.', false, 'Die Daten werden schnell **synchron** (AES) verschlüsselt, asynchron nur der Sitzungsschlüssel.'],
    ['Den Public Key darf jede:r kennen.', true, 'Wie ein Briefkasten-Schlitz: Jede:r kann etwas einwerfen.'],
    ['Beim Diffie-Hellman-Verfahren wird der gemeinsame Schlüssel offen verschickt.', false, 'Es werden nur Mischungen verschickt, aus denen Eve den Schlüssel nicht berechnen kann.'],
  ];
  gen('a-tf', 'asym', 'Richtig oder falsch?', 2, 3, 4, (r, st) => ({ kicker: 'Asynchron', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample(ASYM_TF, st === 2 ? 3 : 4)) }));
  const HYBRID = 'In der Praxis verwendet man [hybride|synchrone|codierte] Verschlüsselung. Mit einem [asynchronen|synchronen|steganographischen] Verfahren wird ein zufälliger [Sitzungsschlüssel|Hashwert|Private Key] sicher übertragen. Die eigentlichen Daten werden dann schnell mit [AES|RSA|SHA-256] verschlüsselt. So funktioniert zum Beispiel [HTTPS|der QR-Code|Base64].';
  const DH = 'Diffie-Hellman mit Farben: Anna und Ben einigen sich öffentlich auf eine [Grundfarbe|geheime Farbe|Endfarbe]. Jede:r mischt eine [geheime|öffentliche|gemeinsame] Farbe dazu und schickt die Mischung. Eve sieht die Mischungen, kann sie aber nicht [entmischen|verschicken|sehen]. Am Ende haben beide dieselbe [Endfarbe|Grundfarbe|Mischung von Eve], die als Schlüssel für [AES|Base64|Morse] dient.';
  gen('a-hybrid', 'asym', 'Hybrid und Diffie-Hellman', 2, 3, 5, (r, st) => {
    const text = st === 2 ? HYBRID : r.pick([HYBRID, DH]);
    return { kicker: text === HYBRID ? 'Hybride Verschlüsselung' : 'Diffie-Hellman (Zusatz)', ask: 'Ergänze den Text.', answer: cloze(r, text), solution: [fill(text)] };
  });
  const ASYM_EX = [
    ['Lena schickt Max eine vertrauliche Nachricht. Eve kennt Max’ Public Key und fängt die Nachricht ab. Warum kann sie sie trotzdem nicht lesen?', 'Mit dem Public Key kann man nur verschlüsseln, nicht entschlüsseln. Entschlüsseln geht nur mit Max’ Private Key, und der bleibt geheim auf seinem Gerät. Aus dem Public Key lässt er sich praktisch nicht berechnen.', ['Public Key kann nur verschlüsseln', 'Private Key bleibt geheim', 'Private Key nicht aus Public Key berechenbar']],
    ['Nenne je einen Vorteil und einen Nachteil der asynchronen gegenüber der synchronen Verschlüsselung und erkläre, wie man beide kombiniert.', 'Vorteil: Es ist kein geheimer Schlüsselaustausch nötig, der Public Key darf öffentlich sein, und man braucht weniger Schlüssel. Nachteil: Es ist deutlich langsamer. Kombination (hybrid): asynchron wird ein Sitzungsschlüssel sicher übertragen, die Daten werden dann synchron mit AES verschlüsselt.', ['Vorteil: kein geheimer Schlüsselaustausch', 'Nachteil: langsamer', 'hybrid: Sitzungsschlüssel asynchron, Daten mit AES']],
    ['Erkläre die Briefkasten-Analogie der asynchronen Verschlüsselung.', 'Der Public Key ist wie ein Briefkasten mit Einwurfschlitz: Jede:r kann eine Nachricht einwerfen, also verschlüsseln. Nur der Besitzer hat den Schlüssel zum Briefkasten, den Private Key, und kann die Nachrichten herausholen, also entschlüsseln.', ['Einwurfschlitz = Public Key, jede:r kann verschlüsseln', 'Briefkastenschlüssel = Private Key', 'nur der Besitzer kann entschlüsseln']],
  ];
  gen('a-explain', 'asym', 'Erklären wie in der SA', 3, 3, 6, r => { const [q, model, check] = r.pick(ASYM_EX); return { kicker: 'Erklären', ask: q, answer: explain(model, check), solution: [model] }; });

  // ================= 4) Digitale Signatur, Zertifikate, HTTPS =================
  gen('g-key', 'sign', 'Signieren: welcher Schlüssel?', 1, 3, 1, (r, st) => {
    if (st === 3) {
      const [x, y] = r.sample(NAMES, 2), opts = keyOpts(x, y), modes = r.shuffle(['enc', 'dec', 'sign', 'verify']).slice(0, 3);
      const Q = { enc: [`${x} verschlüsselt eine Nachricht an ${y} mit …`, opts[2]], dec: [`${y} entschlüsselt sie mit …`, opts[3]], sign: [`${x} signiert eine Nachricht an ${y} mit …`, opts[1]], verify: [`${y} prüft ${gen2(x)} Signatur mit …`, opts[0]] };
      return { kicker: 'Verschlüsseln und Signieren', ask: 'Welcher Schlüssel wird verwendet?', answer: fieldsOf(modes.map((m, i) => selSame(`k${i}`, Q[m][0], opts, Q[m][1]))), solution: modes.map(m => `${Q[m][0]} **${Q[m][1]}**`), takeaway: 'Verschlüsseln: Schlüssel des Empfängers. Signieren: Schlüssel des Absenders.' };
    }
    const k = keyQ(r, r.pick(['sign', 'verify']));
    return { kicker: 'Digitale Signatur', ask: k.q, answer: mc(r, k.right, k.wrong), solution: [`**${k.right}**. ${k.why}`], takeaway: 'Verschlüsseln und Signieren sind gegenläufig.' };
  });
  gen('g-goal', 'sign', 'Was sichert die Signatur?', 1, 2, 2, (r, st) => {
    if (st === 1) return { kicker: 'Digitale Signatur', ask: 'Welche zwei Schutzziele sichert eine digitale Signatur?', answer: multi(r, ['Authentizität', 'Integrität'], ['Vertraulichkeit']), hints: ['Eine signierte Nachricht ist nicht automatisch geheim.'], solution: ['**Authentizität** (sie stammt wirklich vom Absender) und **Integrität** (sie wurde nicht verändert).'], takeaway: 'Signieren macht nichts geheim. Dafür braucht man Verschlüsselung.' };
    const list = [['Server schickt sein Zertifikat, Browser prüft es', 'Authentizität'], ['alle Daten werden mit AES verschlüsselt', 'Vertraulichkeit'], ['die Daten werden gegen Veränderung gesichert', 'Integrität']];
    return { kicker: 'HTTPS', ask: 'Welches Schutzziel sichert dieser Teil von HTTPS?', answer: fieldsOf(r.shuffle(list).map(([text, g], i) => selSame(`h${i}`, text, ['Vertraulichkeit', 'Integrität', 'Authentizität'], g))), solution: list.map(([text, g]) => `${text}: **${g}**`) };
  });
  const SIGN_STEPS = x => [`${x} berechnet den Hashwert der Nachricht.`, `${x} signiert den Hashwert mit dem eigenen Private Key und schickt Nachricht + Signatur.`, `Der Empfänger prüft die Signatur mit ${gen2(x)} Public Key und berechnet selbst den Hash der Nachricht.`, 'Stimmen beide Werte überein, stammt die Nachricht vom Absender und ist unverändert.'];
  const HTTPS_STEPS = ['Der Server schickt dem Browser sein Zertifikat mit dem Public Key.', 'Der Browser prüft die Signatur der Zertifizierungsstelle (CA) und ob das Zertifikat zur Adresse passt.', 'Browser und Server vereinbaren asynchron einen gemeinsamen Sitzungsschlüssel.', 'Alle weiteren Daten werden synchron mit AES verschlüsselt.'];
  gen('g-steps', 'sign', 'Signatur und HTTPS: Ablauf', 2, 3, 3, r => {
    const https = r.chance(0.5), steps = https ? HTTPS_STEPS : SIGN_STEPS(r.pick(NAMES));
    return { kicker: https ? 'HTTPS' : 'Digitale Signatur', ask: `Bring die Schritte ${https ? 'beim Aufruf einer HTTPS-Seite' : 'einer digitalen Signatur'} in die richtige Reihenfolge.`, answer: order(r, steps), solution: steps.map((s, i) => `${i + 1}. ${s}`) };
  });
  const SIGN_TF = [
    ['Das Schloss-Symbol bedeutet, dass man der Seite bedenkenlos vertrauen kann.', false, 'Es zeigt nur, dass die Verbindung verschlüsselt ist und das Zertifikat zur Adresse passt. Auch Betrüger nutzen HTTPS.'],
    ['Eine Zertifizierungsstelle (CA) bestätigt, dass ein Public Key zu einer bestimmten Webseite gehört.', true, 'Sie signiert das Zertifikat mit ihrem eigenen Private Key.'],
    ['Beim Signieren wird meist der Hashwert der Nachricht unterschrieben, nicht die ganze Datei.', true, 'Das ist schneller und reicht, weil der Hash die Nachricht eindeutig abbildet.'],
    ['Eine digitale Signatur macht eine Nachricht geheim.', false, 'Sie beweist Herkunft und Unverändertheit, geheim ist die Nachricht dadurch nicht.'],
    ['Nur der Besitzer des Private Keys kann signieren, aber jede:r kann die Signatur prüfen.', true, 'Geprüft wird mit dem Public Key.'],
    ['Bei HTTPS werden die eigentlichen Daten asynchron verschlüsselt.', false, 'Nur der Sitzungsschlüssel wird asynchron vereinbart, die Daten laufen mit AES.'],
    ['„sparkasse-login.example“ mit Schloss-Symbol ist sicher die echte Bank.', false, 'Die Adresse selbst prüfen: .example gehört sicher nicht zu einer Bank.'],
    ['Ohne Zertifikate könnte Eve dir ihren eigenen Public Key unterjubeln.', true, 'Zertifikate klären, wem ein Public Key gehört.'],
  ];
  gen('g-tf', 'sign', 'Richtig oder falsch?', 2, 3, 4, (r, st) => ({ kicker: 'Signatur und HTTPS', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample(SIGN_TF, st === 2 ? 3 : 4)) }));
  const SIGN_EX = [
    ['Lena möchte eine Nachricht digital signieren, damit Max sicher ist, dass sie von ihr stammt. Welche Schlüssel werden verwendet, und welche Schutzziele sichert die Signatur?', 'Lena signiert mit ihrem Private Key. Max prüft die Signatur mit Lenas Public Key. Die Signatur sichert die Authentizität (die Nachricht stammt von Lena) und die Integrität (sie wurde nicht verändert).', ['Signieren: Lenas Private Key', 'Prüfen: Lenas Public Key', 'Authentizität und Integrität']],
    ['Du siehst ein Schloss-Symbol bei „sparkasse-login.example“. Darf man der Seite deshalb vertrauen? Begründe.', 'Nein. Das Schloss zeigt nur, dass die Verbindung verschlüsselt ist und das Zertifikat zur Adresse passt. Auch Betrüger können HTTPS nutzen. Man muss die Adresse selbst prüfen: .example gehört sicher nicht zu einer echten Bank.', ['Nein', 'Schloss = nur verschlüsselte Verbindung', 'Adresse selbst prüfen']],
    ['Was ist ein Zertifikat und wozu braucht man es?', 'Ein Zertifikat ist die Bestätigung einer vertrauenswürdigen Zertifizierungsstelle (CA), dass ein Public Key zu einer bestimmten Webseite oder Person gehört. Die CA signiert es. So kann niemand einen fremden Public Key unterschieben.', ['CA bestätigt die Zuordnung Public Key ↔ Webseite', 'mit Signatur der CA', 'verhindert untergeschobene Schlüssel']],
  ];
  gen('g-explain', 'sign', 'Erklären wie in der SA', 3, 3, 5, r => { const [q, model, check] = r.pick(SIGN_EX); return { kicker: 'Erklären', ask: q, answer: explain(model, check), solution: [model] }; });

  // ================= 5) Hash-Funktionen =================
  const PROPS = [
    ['Feste Ausgabelänge', 'Der Hashwert hat immer dieselbe Länge, egal wie groß die Eingabe ist.', 'Der Hash eines einzelnen Wortes und der Hash eines ganzen Films sind gleich lang.'],
    ['Deterministisch', 'Dieselbe Eingabe ergibt immer denselben Hashwert.', 'Du hashst heute und morgen „Sommer“ und bekommst jedes Mal genau denselben Wert.'],
    ['Einwegfunktion', 'Aus dem Hashwert kann man die Eingabe nicht zurückrechnen.', 'Der Admin sieht deinen gespeicherten Hash, kann daraus aber dein Passwort nicht berechnen.'],
    ['Lawineneffekt', 'Eine winzige Änderung der Eingabe verändert den Hashwert komplett.', 'Aus „hallo“ wird „Hallo“, und der Hashwert sieht völlig anders aus.'],
    ['Kollisionsresistenz', 'Es ist praktisch unmöglich, zwei verschiedene Eingaben mit gleichem Hashwert zu finden.', 'Niemand schafft es, eine gefälschte Datei mit genau demselben Hashwert wie das Original zu bauen.'],
    ['Schnell berechenbar', 'Der Hashwert lässt sich für jede Eingabe rasch berechnen.', 'Auch für eine große Datei ist der Hashwert in einem Augenblick fertig.'],
  ];
  const PROP_NAMES = PROPS.map(p => p[0]);
  gen('h-prop', 'hash', 'Eigenschaften zuordnen', 1, 3, 1, (r, st) => {
    if (st === 1) { const [name, def] = r.pick(PROPS); return { kicker: 'Hash-Funktionen', ask: `Welche Eigenschaft ist gemeint: „${def}“`, answer: mc(r, name, r.sample(PROP_NAMES.filter(n => n !== name), 3)), solution: [`**${name}**`] }; }
    const list = r.sample(PROPS, st === 2 ? 3 : 4);
    return { kicker: 'Hash-Funktionen', ask: 'Welche Eigenschaft einer Hash-Funktion zeigt das Beispiel?', answer: fieldsOf(list.map(([name, , ex], i) => selSame(`p${i}`, ex, PROP_NAMES, name))), solution: list.map(([name, def]) => `**${name}**: ${def}`) };
  });
  gen('h-use', 'hash', 'Wofür braucht man Hashes?', 1, 2, 2, r => ({ kicker: 'Hash-Funktionen', ask: 'Wofür verwendet man Hash-Funktionen? Wähle alle richtigen aus.', answer: multi(r, r.sample(['Passwörter speichern', 'prüfen, ob eine heruntergeladene Datei unverändert ist', 'digitale Signaturen (der Hash wird unterschrieben)', 'Blockchain'], 3), r.sample(['Nachrichten so verschlüsseln, dass der Empfänger sie zurückrechnen kann', 'Text in einem Bild verstecken', 'einen QR-Code erzeugen'], 2)), hints: ['Ein Hash lässt sich **nicht** zurückrechnen.'], solution: ['Passwörter speichern, Integrität prüfen, Signaturen, Datenbanken und Blockchain.'] }));
  const HASH_TF = [
    ['Hashen ist eine Art Verschlüsselung.', false, 'Es gibt keinen Schlüssel und keinen Weg zurück (Einwegfunktion).'],
    ['Ein SHA-256-Hash ist immer 256 Bit (64 Hex-Zeichen) lang.', true, 'Egal wie lang die Eingabe ist.'],
    ['Zwei Nutzer:innen mit demselben Passwort haben ohne Salt denselben Hashwert.', true, 'Gleiche Eingabe ergibt immer gleichen Hash.'],
    ['Das Salt muss geheim gehalten werden.', false, 'Es wird neben dem Hash gespeichert und muss nicht geheim sein.'],
    ['MD5 und SHA-1 gelten heute als gebrochen.', true, 'Man kann Kollisionen finden. Heute SHA-256 oder neuer.'],
    ['Seriöse Webseiten speichern dein Passwort im Klartext.', false, 'Sie speichern nur den Hashwert.'],
    ['Für Passwörter nimmt man bewusst langsame Verfahren wie bcrypt oder Argon2.', true, 'So wird das Durchprobieren teuer.'],
    ['Ein Salt wird für alle Nutzer:innen gleich gewählt.', false, 'Für jede:n Nutzer:in wird ein neues zufälliges Salt erzeugt.'],
    ['Eine Rainbow Table ist eine Liste mit Hashes häufiger Passwörter.', true, 'Gegen sie hilft das Salt.'],
    ['Beim Login wird der gespeicherte Hash entschlüsselt und mit dem Passwort verglichen.', false, 'Das eingegebene Passwort wird neu gehasht und die **Hashwerte** werden verglichen.'],
  ];
  gen('h-tf', 'hash', 'Richtig oder falsch?', 2, 3, 3, (r, st) => ({ kicker: 'Hash und Passwörter', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample(HASH_TF, st === 2 ? 3 : 4)) }));
  const SALT = 'Ohne Salt haben zwei Nutzer:innen mit demselben Passwort [denselben Hashwert|verschiedene Hashwerte|keinen Hashwert]. Angreifer nutzen fertige Listen, sogenannte [Rainbow Tables|Zertifikate|Passkeys]. Ein Salt ist eine [zufällige Zeichenfolge|geheime Primzahl|feste Zahl], die für jede:n Nutzer:in neu erzeugt und [vor dem Hashen an das Passwort gehängt|nach dem Hashen gelöscht|per SMS verschickt] wird. Dadurch ergeben gleiche Passwörter [verschiedene Hashwerte|denselben Hashwert|gar keinen Hashwert].';
  const LOGIN = 'Bei der Registrierung wird [der Hashwert|das Passwort im Klartext|der Private Key] des Passworts gespeichert. Beim Login wird das eingegebene Passwort [erneut gehasht|entschlüsselt|per Mail geschickt] und mit dem gespeicherten Wert [verglichen|verschlüsselt|zurückgerechnet]. Wird die Datenbank gestohlen, ist das Passwort [nicht direkt lesbar|sofort lesbar|gelöscht].';
  gen('h-salt', 'hash', 'Passwörter und Salt', 2, 3, 4, (r, st) => { const text = st === 2 ? LOGIN : SALT; return { kicker: st === 2 ? 'Passwörter speichern' : 'Salt', ask: 'Ergänze den Text.', answer: cloze(r, text), solution: [fill(text)] }; });
  gen('h-len', 'hash', 'Länge eines Hashwerts', 1, 2, 5, r => {
    const what = r.pick(['das Wort „Hallo“', 'ein Roman mit 400 Seiten', 'ein zweistündiger Film', 'die Zahl 7', 'eine leere Datei']);
    return { kicker: 'SHA-256', ask: `Wie lang ist der SHA-256-Hash für ${what}?`, answer: mc(r, '256 Bit, also 64 Hex-Zeichen', ['je länger die Eingabe, desto länger der Hash', 'genau so lang wie die Eingabe', '25 Zeichen']), solution: ['Immer **256 Bit = 64 Hex-Zeichen**: feste Ausgabelänge.'] };
  });
  const HASH_EX = [
    ['In einer Datenbank ohne Salt haben zwei Nutzer:innen denselben Hashwert. Was folgt daraus, warum ist das ein Problem, und wie löst ein Salt es?', 'Beide haben dasselbe Passwort, weil gleiche Eingabe immer gleichen Hash ergibt. Angreifer erkennen solche Gleichheiten und können mit fertigen Listen (Rainbow Tables) Passwörter finden. Ein Salt ist eine zufällige Zeichenfolge pro Nutzer:in, die vor dem Hashen angehängt wird. Dadurch ergeben gleiche Passwörter verschiedene Hashes, und fertige Listen sind nutzlos.', ['gleicher Hash = gleiches Passwort', 'Rainbow Tables / Gleichheit erkennbar', 'Salt: zufällig, pro Nutzer:in, vor dem Hashen angehängt']],
    ['Warum ist Hashen keine Verschlüsselung?', 'Beim Hashen gibt es keinen Schlüssel und keinen Weg zurück zum Klartext, es ist eine Einwegfunktion. Eine Verschlüsselung kann man dagegen mit dem Schlüssel wieder umkehren.', ['kein Schlüssel', 'nicht umkehrbar (Einwegfunktion)', 'Verschlüsselung ist umkehrbar']],
    ['Nenne drei Eigenschaften einer Hash-Funktion und erkläre jede kurz.', 'Feste Ausgabelänge: Der Hash ist immer gleich lang. Deterministisch: Gleiche Eingabe ergibt immer denselben Hash. Lawineneffekt: Eine kleine Änderung ergibt einen völlig anderen Hash. Auch möglich: Einwegfunktion, Kollisionsresistenz, schnell berechenbar.', ['drei Eigenschaften genannt', 'jede kurz richtig erklärt']],
  ];
  gen('h-explain', 'hash', 'Erklären wie in der SA', 3, 3, 6, r => { const [q, model, check] = r.pick(HASH_EX); return { kicker: 'Erklären', ask: q, answer: explain(model, check), solution: [model] }; });

  // ================= 6) 2-Faktor-Authentifizierung und Passkey =================
  const FACTORS = [
    ['Passwort', 'Wissen'], ['PIN', 'Wissen'], ['Sicherheitsfrage', 'Wissen'], ['Entsperrmuster am Handy', 'Wissen'],
    ['Code aus einer Authenticator-App am Smartphone', 'Besitz'], ['SMS-Code', 'Besitz'], ['Sicherheitsschlüssel (USB-Stick)', 'Besitz'], ['Bankomatkarte', 'Besitz'], ['TAN-Code vom Handy', 'Besitz'],
    ['Fingerabdruck', 'Inhärenz'], ['Gesichtserkennung', 'Inhärenz'], ['Iris-Scan', 'Inhärenz'],
  ];
  const CATS = ['Wissen', 'Besitz', 'Inhärenz'], CAT_DEF = { Wissen: 'etwas, das du weißt', Besitz: 'etwas, das du hast', Inhärenz: 'etwas, das du bist' };
  gen('f-factor', 'auth', 'Faktoren zuordnen', 1, 3, 1, (r, st) => {
    const list = r.sample(FACTORS, st === 1 ? 3 : st === 2 ? 4 : 5);
    return { kicker: 'Faktoren', ask: 'Zu welcher Kategorie gehört der Faktor?', answer: fieldsOf(list.map(([f, c], i) => selSame(`f${i}`, f, CATS, c))), hints: ['Wissen = etwas, das du weißt. Besitz = etwas, das du hast. Inhärenz = etwas, das du bist.'], solution: list.map(([f, c]) => `${f}: **${c}** (${CAT_DEF[c]})`) };
  });
  const combo = (r, real) => { for (;;) { const [a, b] = r.sample(FACTORS, 2); if ((a[1] !== b[1]) === real) return [a, b]; } };
  gen('f-2fa', 'auth', 'Echte 2FA?', 1, 3, 2, (r, st) => {
    if (st === 1) { const real = r.chance(0.5), [a, b] = combo(r, real); return { kicker: '2-Faktor-Authentifizierung', ask: `Ist **${a[0]} + ${b[0]}** eine echte 2-Faktor-Authentifizierung?`, answer: mc(r, real ? 'Ja, zwei verschiedene Kategorien' : 'Nein, beides dieselbe Kategorie', [real ? 'Nein, beides dieselbe Kategorie' : 'Ja, zwei verschiedene Kategorien', 'Ja, weil zwei Abfragen stattfinden']), solution: [`${a[0]} = ${a[1]}, ${b[0]} = ${b[1]} → **${real ? 'echte 2FA' : 'keine 2FA'}**`], takeaway: 'Zwei Faktoren aus **derselben** Kategorie sind keine 2FA.' }; }
    const items = r.shuffle([true, false, r.chance(0.5), ...(st === 3 ? [r.chance(0.5)] : [])]).map(real => { const [a, b] = combo(r, real); return [`${a[0]} + ${b[0]} ist eine echte 2FA.`, real, `${a[1]} + ${b[1]}`]; });
    return { kicker: '2-Faktor-Authentifizierung', ask: 'Richtig oder falsch?', answer: tf(items), takeaway: 'Echte 2FA braucht zwei **verschiedene** Kategorien.' };
  });
  const PASSKEY = 'Beim Einrichten eines Passkeys wird auf deinem Gerät ein [Schlüsselpaar|Passwort|Hashwert] erzeugt. Der [Public Key|Private Key|Fingerabdruck] wird an die Webseite geschickt, der [Private Key|Public Key|SMS-Code] bleibt auf dem Gerät. Beim Login schickt die Webseite eine zufällige [Challenge|Rainbow Table|Zertifikatsliste]. Dein Gerät [signiert sie mit dem Private Key|verschlüsselt sie mit dem Public Key|schickt das Passwort], nachdem du sie mit Fingerabdruck, Gesicht oder PIN freigegeben hast. Die Webseite [prüft die Signatur mit dem Public Key|entschlüsselt das Passwort|vergleicht Hashwerte].';
  gen('f-passkey', 'auth', 'So funktioniert ein Passkey', 2, 3, 3, r => ({ kicker: 'Passkey', ask: 'Ergänze den Text.', answer: cloze(r, PASSKEY), solution: [fill(PASSKEY)], takeaway: 'Passkey = Schlüsselpaar: Private Key am Gerät signiert, Public Key bei der Webseite prüft.' }));
  const AUTH_TF = [
    ['Beim Passkey liegt auf dem Server nur der Public Key.', true, 'Wird die Datenbank gestohlen, ist er für Angreifer wertlos.'],
    ['Ein Passkey funktioniert auch auf einer gefälschten Phishing-Seite.', false, 'Er ist an die echte Webseitenadresse gebunden.'],
    ['Passwort + Sicherheitsfrage ist eine 2-Faktor-Authentifizierung.', false, 'Beides ist Wissen.'],
    ['Ein Passkey ist automatisch eine 2FA.', true, 'Besitz des Geräts (Private Key) + Fingerabdruck/Gesicht oder PIN.'],
    ['Beim Passkey-Login wird der Private Key an die Webseite geschickt.', false, 'Er verlässt das Gerät nie. Gesendet wird nur die Signatur.'],
    ['Authentifizierung heißt nachzuweisen, dass du wirklich du bist.', true, ''],
    ['Bankomatkarte + PIN ist eine echte 2FA.', true, 'Besitz + Wissen.'],
    ['Bei einem Passkey muss man sich ein langes Passwort merken.', false, 'Es gibt gar kein Passwort.'],
  ];
  gen('f-tf', 'auth', 'Richtig oder falsch?', 2, 3, 4, (r, st) => ({ kicker: '2FA und Passkey', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample(AUTH_TF, st === 2 ? 3 : 4)) }));
  const AUTH_EX = [
    ['Erkläre, warum ein Passkey besser vor Datendiebstahl und Phishing schützt als ein Passwort. Beziehe dich auf Private und Public Key.', 'Auf dem Server liegt nur der Public Key, der Angreifern nichts nützt. Der Private Key bleibt auf dem Gerät. Beim Login wird eine Challenge mit dem Private Key signiert, ohne dass ein Geheimnis übertragen wird. Der Passkey ist an die echte Webseite gebunden und funktioniert auf Phishing-Seiten nicht.', ['Server hat nur den Public Key', 'Private Key bleibt am Gerät, signiert die Challenge', 'an die echte Adresse gebunden → Phishing nutzlos']],
    ['Was ist eine 2-Faktor-Authentifizierung? Nenne die drei Kategorien mit Beispielen.', 'Bei der 2FA muss man zwei Faktoren aus verschiedenen Kategorien nachweisen. Wissen: etwas, das man weiß, z. B. Passwort oder PIN. Besitz: etwas, das man hat, z. B. Smartphone oder Bankomatkarte. Inhärenz: etwas, das man ist, z. B. Fingerabdruck.', ['zwei Faktoren aus verschiedenen Kategorien', 'Wissen, Besitz, Inhärenz', 'je ein Beispiel']],
  ];
  gen('f-explain', 'auth', 'Erklären wie in der SA', 3, 3, 5, r => { const [q, model, check] = r.pick(AUTH_EX); return { kicker: 'Erklären', ask: q, answer: explain(model, check), solution: [model] }; });

  // ================= 7) Datensicherheit (not in the handout: standard school content) =================
  const SEC_VS = [
    ['Eine Firma gibt Kundenadressen ohne Zustimmung an einen Werbepartner weiter.', 'Datenschutz'],
    ['Die Schule sichert jede Nacht alle Daten auf eine externe Festplatte.', 'Datensicherheit'],
    ['Du verlangst von einem Online-Shop Auskunft, welche Daten er über dich speichert.', 'Datenschutz'],
    ['Ein Server ist über eine USV vor Stromausfall geschützt.', 'Datensicherheit'],
    ['Eine App fragt, ob sie deinen Standort verwenden darf.', 'Datenschutz'],
    ['Ein Virenscanner prüft jede heruntergeladene Datei.', 'Datensicherheit'],
    ['Die Ärztin darf deine Befunde nicht an deinen Arbeitgeber weitergeben.', 'Datenschutz'],
    ['Der Serverraum ist versperrt, nur die Admins haben einen Schlüssel.', 'Datensicherheit'],
    ['Eine Webseite fragt per Cookie-Banner, ob sie dein Surfverhalten auswerten darf.', 'Datenschutz'],
    ['Zwei Festplatten speichern dasselbe (Spiegelung), damit beim Ausfall einer Platte nichts verloren geht.', 'Datensicherheit'],
  ];
  gen('d-vs', 'sec', 'Datensicherheit oder Datenschutz?', 1, 3, 1, (r, st) => {
    const list = r.sample(SEC_VS, st === 1 ? 3 : 4);
    return { kicker: 'Datensicherheit', ask: 'Geht es um **Datensicherheit** oder um **Datenschutz**?', answer: fieldsOf(list.map(([text, k], i) => selSame(`d${i}`, text, ['Datensicherheit', 'Datenschutz'], k))),
      hints: ['Datenschutz schützt **Personen** und ihre persönlichen Daten (DSGVO). Datensicherheit schützt **alle Daten** technisch vor Verlust, Zerstörung und fremdem Zugriff.'], solution: list.map(([text, k]) => `${text} → **${k}**`), takeaway: 'Datenschutz = darf man das mit meinen Daten? Datensicherheit = sind die Daten technisch geschützt?' };
  });
  const MALWARE = [
    ['Virus', 'hängt sich an Programme oder Dateien und verbreitet sich, wenn sie geöffnet werden'],
    ['Wurm', 'verbreitet sich selbstständig über das Netzwerk, ohne dass jemand eine Datei öffnet'],
    ['Trojaner', 'tarnt sich als nützliches Programm, z. B. ein Gratis-Spiel, und öffnet heimlich eine Hintertür'],
    ['Ransomware', 'verschlüsselt alle Daten und verlangt Lösegeld für den Schlüssel'],
    ['Spyware', 'spioniert heimlich Eingaben, Passwörter oder das Surfverhalten aus'],
    ['Phishing', 'gefälschte E-Mail oder Webseite, die dich zur Eingabe deiner Zugangsdaten bringen soll'],
  ];
  gen('d-malware', 'sec', 'Schadsoftware erkennen', 1, 3, 2, (r, st) => {
    if (st === 3) { const list = r.sample(MALWARE, 4); return { kicker: 'Bedrohungen', ask: 'Welche Bedrohung ist beschrieben?', answer: fieldsOf(list.map(([n, d], i) => selSame(`m${i}`, d, MALWARE.map(x => x[0]), n))), solution: list.map(([n, d]) => `**${n}**: ${d}`) }; }
    const [name, def] = r.pick(MALWARE);
    return { kicker: 'Bedrohungen', lead: `Etwas ${def}.`, ask: 'Wie heißt das?', answer: mc(r, name, r.sample(MALWARE.map(x => x[0]).filter(x => x !== name), 3)), solution: [`**${name}**: ${def}.`] };
  });
  const MEASURES = [
    ['Stromausfall im Serverraum', 'USV (unterbrechungsfreie Stromversorgung)'],
    ['Die Festplatte des Laptops geht kaputt.', 'regelmäßiges Backup'],
    ['Im Betriebssystem ist eine bekannte Sicherheitslücke.', 'Updates installieren'],
    ['Angreifer aus dem Internet versuchen, auf offene Ports zuzugreifen.', 'Firewall'],
    ['Ein Download enthält Schadsoftware.', 'Virenscanner'],
    ['Dein Passwort wurde bei einem Datenleck gestohlen.', '2-Faktor-Authentifizierung'],
    ['Der Firmenlaptop wird im Zug gestohlen.', 'Festplatte verschlüsseln'],
    ['Mitarbeiter:innen klicken auf Links in gefälschten E-Mails.', 'Schulung der Mitarbeiter:innen'],
  ];
  gen('d-measure', 'sec', 'Die passende Schutzmaßnahme', 1, 3, 3, (r, st) => {
    if (st === 3) { const list = r.sample(MEASURES, 4), opts = r.shuffle(list.map(x => x[1])); return { kicker: 'Schutzmaßnahmen', ask: 'Welche Maßnahme hilft gegen die Bedrohung am besten?', answer: fieldsOf(list.map(([t, m], i) => selSame(`x${i}`, t, opts, m))), solution: list.map(([t, m]) => `${t} → **${m}**`) }; }
    const [threat, m] = r.pick(MEASURES);
    return { kicker: 'Schutzmaßnahmen', lead: threat, ask: 'Welche Maßnahme hilft am besten?', answer: mc(r, m, r.sample(MEASURES.map(x => x[1]).filter(x => x !== m), 3)), solution: [`**${m}**`] };
  });
  const BACKUP = [
    ['Vollsicherung', 'sichert jedes Mal alle Daten'],
    ['Differenzielle Sicherung', 'sichert alle Änderungen seit der letzten Vollsicherung'],
    ['Inkrementelle Sicherung', 'sichert nur die Änderungen seit der letzten Sicherung, egal welcher Art'],
  ];
  const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'];
  gen('d-backup', 'sec', 'Backup-Arten', 1, 3, 4, (r, st) => {
    if (st === 1) { const [name, def] = r.pick(BACKUP); return { kicker: 'Backup', ask: `Welche Sicherung ${def}?`, answer: mc(r, name, BACKUP.map(b => b[0]).filter(x => x !== name)), solution: [`**${name}**: ${def}.`] }; }
    const inc = r.chance(0.5), n = r.int(3, 4), days = DAYS.slice(0, n), fail = DAYS[n];
    const right = inc ? ['Vollsicherung vom Sonntag', ...days.map(d => `Sicherung vom ${d}`)] : ['Vollsicherung vom Sonntag', `Sicherung vom ${days.at(-1)}`];
    const all = ['Vollsicherung vom Sonntag', ...days.map(d => `Sicherung vom ${d}`)];
    return { kicker: 'Backup wiederherstellen', lead: `Am Sonntag gibt es eine Vollsicherung, ${days[0]} bis ${days.at(-1)} jeweils eine **${inc ? 'inkrementelle' : 'differenzielle'}** Sicherung. Am ${fail} fällt die Festplatte aus.`, ask: 'Welche Sicherungen brauchst du, um den letzten Stand wiederherzustellen?', answer: { type: 'multi', options: all.map(text => ({ text, ok: right.includes(text) })), correct: all.map((t, i) => right.includes(t) ? i : -1).filter(i => i >= 0) },
      hints: [inc ? 'Inkrementell: jede Sicherung enthält nur die Änderungen seit der **vorherigen** Sicherung.' : 'Differenziell: jede Sicherung enthält alle Änderungen seit der **Vollsicherung**.'], solution: [`**${right.join(' + ')}**`], takeaway: 'Inkrementell spart Speicher, braucht beim Wiederherstellen aber alle Sicherungen. Differenziell: Vollsicherung + die letzte.' };
  });
  const RULE321 = 'Die 3-2-1-Regel: Halte [3|2|1] Kopien deiner Daten, auf [2|3|1] verschiedenen Speichermedien, und [1|2|3] Kopie davon [außer Haus|im selben Raum|auf dem gleichen Laufwerk], z. B. in der Cloud. So schützt ein Backup auch gegen [Feuer, Diebstahl und Ransomware|Tippfehler|langsames Internet].';
  const SEC_TF = [
    ['Datensicherheit schützt nur personenbezogene Daten.', false, 'Sie schützt **alle** Daten. Personenbezogene Daten sind Thema des Datenschutzes.'],
    ['Ein Backup auf derselben Festplatte schützt vor einem Festplattendefekt.', false, 'Das Backup gehört auf ein anderes Medium, eine Kopie außer Haus.'],
    ['Ransomware verschlüsselt Daten und verlangt Lösegeld.', true, 'Am besten hilft ein Backup, das nicht dauerhaft angesteckt ist.'],
    ['Ein Wurm braucht, dass jemand eine Datei öffnet.', false, 'Das ist der Virus. Ein Wurm verbreitet sich selbstständig.'],
    ['Eine USV überbrückt einen Stromausfall.', true, 'Unterbrechungsfreie Stromversorgung.'],
    ['Updates schließen bekannte Sicherheitslücken.', true, 'Darum sollte man sie bald installieren.'],
    ['Ein Trojaner tarnt sich als nützliches Programm.', true, 'Wie das Trojanische Pferd.'],
  ];
  gen('d-321', 'sec', '3-2-1-Regel und Wissen', 2, 3, 5, (r, st) => st === 2 ? { kicker: '3-2-1-Regel', ask: 'Ergänze die Backup-Regel.', answer: cloze(r, RULE321), solution: [fill(RULE321)] } : { kicker: 'Datensicherheit', ask: 'Sind die Aussagen richtig oder falsch?', answer: tf(r.sample(SEC_TF, 4)) });
  const SEC_EX = [
    ['Erkläre den Unterschied zwischen Datensicherheit und Datenschutz.', 'Datensicherheit schützt alle Daten mit technischen und organisatorischen Maßnahmen vor Verlust, Zerstörung, Veränderung und unbefugtem Zugriff, z. B. mit Backups, Firewall oder Verschlüsselung. Datenschutz schützt Personen davor, dass mit ihren persönlichen Daten Missbrauch getrieben wird, geregelt z. B. in der DSGVO.', ['Datensicherheit: alle Daten, technisch/organisatorisch', 'Datenschutz: persönliche Daten, rechtlich (DSGVO)', 'je ein Beispiel']],
    ['Erkläre den Unterschied zwischen inkrementeller und differenzieller Sicherung.', 'Die inkrementelle Sicherung speichert nur die Änderungen seit der letzten Sicherung. Sie braucht wenig Platz, beim Wiederherstellen braucht man aber die Vollsicherung und alle inkrementellen Sicherungen. Die differenzielle Sicherung speichert alle Änderungen seit der letzten Vollsicherung. Zum Wiederherstellen reichen die Vollsicherung und die letzte differenzielle Sicherung.', ['inkrementell: seit der letzten Sicherung', 'differenziell: seit der letzten Vollsicherung', 'Wiederherstellen richtig beschrieben']],
    ['Nenne vier Maßnahmen, mit denen man seine Daten schützen kann.', 'Regelmäßige Backups nach der 3-2-1-Regel, Updates installieren, Virenscanner und Firewall verwenden, starke Passwörter mit 2-Faktor-Authentifizierung, Festplatte verschlüsseln, eine USV gegen Stromausfall.', ['Backup', 'Updates', 'Virenscanner / Firewall', 'Passwörter / 2FA / Verschlüsselung']],
  ];
  gen('d-explain', 'sec', 'Erklären wie in der SA', 3, 3, 6, r => { const [q, model, check] = r.pick(SEC_EX); return { kicker: 'Erklären', ask: q, answer: explain(model, check), solution: [model] }; });

  // ================= Test simulation =================
  const TOPIC_IDS = ['basics', 'sym', 'asym', 'sign', 'hash', 'auth', 'sec'];
  const E_ = M.engine(GENS, TOPIC_IDS);
  const mk = (r, id, st = 3) => E_.makeTask(id, st, r.int(1, 1e9));
  const pts = t => { const a = t.answer; return a.type === 'fields' || a.type === 'word' ? a.fields.length : a.type === 'cloze' ? a.parts.filter(p => typeof p !== 'string').length : a.type === 'tf' ? a.items.length : a.type === 'selfcheck' ? a.checklist.length : a.type === 'multi' ? 2 : 1; };
  const part = t => ({ points: pts(t), ask: `${t.lead ? `${t.lead}\n\n` : ''}${t.ask}`, answer: t.answer, solution: t.solution });
  const block = (title, list) => ({ title, lead: '', parts: list.map(part) });
  const T = {
    basics: r => block('Grundlagen', [mk(r, 'b-code', 2), mk(r, 'b-goal', 3)]),
    caesar: r => block('Cäsar-Verfahren', [mk(r, 's-enc', r.int(2, 3)), mk(r, 's-dec', r.int(2, 3)), mk(r, 's-crack', 3)]),
    sym: r => block('Synchron', [mk(r, 's-subtrans', 2), mk(r, 's-keys', 3)]),
    asym: r => block('Asynchron und Signatur', [mk(r, 'g-key', 3), mk(r, r.pick(['a-explain', 'g-explain']))]),
    hash: r => block('Hash-Funktionen', [mk(r, 'h-prop', 3), mk(r, 'h-explain')]),
    auth: r => block('2FA und Passkey', [mk(r, 'f-factor', 2), mk(r, 'f-2fa', 2), mk(r, r.pick(['f-passkey', 'f-explain']))]),
    sec: r => block('Datensicherheit', [mk(r, 'd-malware', 3), mk(r, 'd-backup', 2)]),
  };
  function buildTest(seed, size = 'full') {
    const r = makeRng(seed);
    const list = size === 'short' ? [T.caesar, r.pick([T.asym, T.hash]), r.pick([T.auth, T.sec])] : size === 'theory' ? [T.basics, T.asym, T.hash, T.auth, T.sec] : [T.basics, T.caesar, T.sym, T.asym, T.hash, T.auth, T.sec];
    const tasks = list.map((make, n) => { const t = make(makeRng(r.int(1, 2 ** 31))); return { plots: [], ...t, parts: t.parts.map((p, i) => ({ ...p, id: `${n}-${i}`, label: String.fromCharCode(97 + i) })) }; });
    return { seed, size, tasks, points: tasks.flatMap(t => t.parts).reduce((s, p) => s + p.points, 0) };
  }
  return { ...E_, buildTest, caesar, vigenere, rail, norm, counts, top, distance, checkWord, TERMS, PROPS, FACTORS, MALWARE };
});
