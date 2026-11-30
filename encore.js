// Englisch (Business English, SA-Stoff): Internships, Company forms, Advertising, Entrepreneurship, Writing (Letter to the Editor, Blog entry), Useful language.
// Generators only, no DOM. All texts are written for this site (the repo is public), nothing is copied from the school book.
// Task formats follow the SA: true/false + first four words, matching, multiple choice, gap fill, writing with a model text.
(function (root, factory) {
  const M = root.WWMath || (typeof require === 'function' ? require('./mathcore.js') : null);
  const api = factory(M);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WWEn = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const { mc, makeRng } = M.kit;
  const GENS = [];
  const gen = (id, topic, label, min, max, rank, make) => GENS.push({ id, topic, label, min, max, rank, make });
  // One select per item, all with the same option list (matching like on paper).
  const selSame = (key, label, options, right) => ({ type: 'sel', key, label, options, correct: options.indexOf(right) });
  const sel = (r, key, label, right, wrong) => { const options = r.shuffle([right, ...wrong]); return { type: 'sel', key, label, options, correct: options.indexOf(right) }; };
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
  const blanks = text => [...text.matchAll(/\[([^|\]]+)/g)].map(m => m[1]);
  const fill = text => text.replace(/\[([^|\]]+)[^\]]*\]/g, '**$1**');
  const firstFour = s => s.split(/\s+/).slice(0, 4).join(' ');

  // ================= Reading texts (own texts, SA format: true/false + first four words) =================
  // Each sentence is one entry, paragraphs are arrays. Statements: [text, true?, index of the proving sentence].
  const READS = {
    intern: {
      title: 'My summer at Nordwind Logistics', by: 'a blog entry by Lena, 17',
      paras: [
        ['Last July I spent four weeks as an intern at Nordwind Logistics, a transport company in Linz.', 'To be honest, I was quite nervous on my first day.', 'My supervisor, Mr Haas, showed me around the office and introduced me to the whole team.'],
        ['During the first week I mainly did filing and data entry.', 'It was not very exciting, but it helped me understand how the company works.', 'In the second week I was allowed to answer customer calls in English.', 'That was the part I enjoyed most, because I could finally use what I had learned at school.'],
        ['Not everything was perfect, though.', 'The internship was unpaid, and I had to travel almost an hour every morning.', 'Some colleagues were so busy that they hardly had time to explain anything.'],
        ['All in all, I would recommend an internship to every student.', 'You learn to be punctual, reliable and to work in a team, and you get a reference letter for your CV.'],
      ],
      statements: [
        ['Lena felt completely relaxed when she started.', false, 1],
        ['Her supervisor introduced her to her colleagues.', true, 2],
        ['In her first week she mostly did routine office work.', true, 3],
        ['She found filing and data entry very exciting.', false, 4],
        ['She used her English on the phone.', true, 5],
        ['Lena earned some money during her internship.', false, 8],
        ['All her colleagues had a lot of time for her.', false, 9],
        ['Lena thinks internships are a good idea for students.', true, 10],
      ],
    },
    advert: {
      title: 'When the burger looks better than it tastes', by: 'an article from a youth magazine',
      paras: [
        ['Almost everyone knows the feeling: the burger on the poster looks huge and juicy, but the one on your tray is flat and small.', 'Advertisers call this the product shot.', 'Food stylists spend hours making products look perfect, sometimes using glue, paint or cardboard.'],
        ['Many consumers find this misleading.', 'In a survey of 1,000 young people, 72 per cent said they had felt disappointed after buying a product they had seen in an ad.', 'However, only a few of them complained to the company.'],
        ['Influencers make the problem even bigger.', 'Their photos are often edited with filters, so followers cannot see what a product really looks like.', 'Since sponsored posts must be marked with #ad, it is at least clear who is being paid.'],
        ['Some brands now try the opposite approach.', 'They show real customers and unedited pictures to win back trust.', 'Experts believe that honesty could become the next big trend in advertising.'],
      ],
      statements: [
        ['Food in adverts is sometimes made to look better with materials you cannot eat.', true, 2],
        ['Most young people in the survey had never been disappointed by an ad.', false, 4],
        ['Most disappointed customers complained to the company.', false, 5],
        ['Filters can hide what a product really looks like.', true, 7],
        ['Sponsored posts do not have to be marked.', false, 8],
        ['Some companies now use unedited photos of real customers.', true, 10],
        ['Experts are sure that honesty will never sell.', false, 11],
      ],
    },
    entre: {
      title: 'From the school canteen to her own start-up', by: 'an article from a business website',
      paras: [
        ['When Mia Gruber was 19, she was annoyed by the plastic waste in her school canteen.', 'She developed reusable lunch boxes made from recycled coffee grounds.', 'At first she produced them in her parents’ garage.'],
        ['To get money for a machine, Mia started a crowdfunding campaign.', 'Within six weeks, more than 800 people supported her idea online.', 'Later, a business angel invested 50,000 euros and helped her write a proper business plan.'],
        ['Today her company employs twelve people and sells its boxes in three countries.', 'Mia admits that the first two years were extremely hard.', 'She worked seven days a week and did not earn a regular salary.'],
        ['Her advice to young people is simple: start small, listen to your customers and do not be afraid of failure.', 'She also thinks that schools should teach more about entrepreneurship.'],
      ],
      statements: [
        ['Mia started her business because of a problem she saw at school.', true, 0],
        ['Her lunch boxes are made of new plastic.', false, 1],
        ['Her first products were made in a factory.', false, 2],
        ['Hundreds of people supported her online.', true, 4],
        ['A bank lent her 50,000 euros.', false, 5],
        ['Mia’s company now has employees.', true, 6],
        ['Mia found the first years easy.', false, 7],
        ['Mia believes students should learn more about starting a business.', true, 10],
      ],
    },
  };
  const sentences = t => t.paras.flat();
  const readLead = t => `**${t.title}**\n(${t.by})\n\n${t.paras.map(p => p.join(' ')).join('\n\n')}`;
  // True/false + the first four words of the sentence that proves the answer (also for true statements, like in the SA).
  function readTask(r, id, n) {
    const t = READS[id], all = sentences(t), list = r.sample(t.statements, n).sort((a, b) => a[2] - b[2]), fields = [];
    list.forEach(([text, truth, i], k) => {
      fields.push(selSame(`tf${k}`, `**${k + 1}.** ${text}`, ['True', 'False'], truth ? 'True' : 'False'));
      const others = r.sample(all.map(firstFour).filter(s => s !== firstFour(all[i])), 4);
      fields.push(sel(r, `ev${k}`, `First four words for ${k + 1}.`, firstFour(all[i]), others));
    });
    return {
      kicker: 'Reading', lead: readLead(t),
      ask: 'Decide whether the statements are **true** or **false**. Choose the first four words of the sentence that proves your answer.',
      answer: fieldsOf(fields),
      hints: ['Lies zuerst die Aussagen, dann den Text. Die Aussagen kommen in der Reihenfolge des Textes.', 'Der Text verwendet andere Wörter als die Aussage (Synonyme). „unpaid“ = „earned no money“.'],
      solution: list.map(([text, truth, i], k) => `**${k + 1}. ${truth ? 'True' : 'False'}** – „${all[i]}“`),
      takeaway: 'Auch bei **True** musst du in der SA die ersten vier Wörter des Beweis-Satzes hinschreiben.',
    };
  }

  // ================= 1) Internships =================
  const IN_VOCAB = [
    ['filing', 'Ablage machen'], ['data entry', 'Dateneingabe'], ['running errands', 'Botengänge erledigen'], ['reference letter', 'Arbeitszeugnis, Empfehlungsschreiben'],
    ['work placement', 'Praktikumsplatz'], ['supervisor', 'Betreuer, Vorgesetzter'], ['duties', 'Pflichten, Aufgaben'], ['to be exploited', 'ausgenutzt werden'],
    ['to gain experience', 'Erfahrung sammeln'], ['reliable', 'zuverlässig'], ['punctual', 'pünktlich'], ['eager to learn', 'lernbereit'],
    ['proactive', 'mit Eigeninitiative'], ['to take responsibility', 'Verantwortung übernehmen'], ['unpaid', 'unbezahlt'], ['CV', 'Lebenslauf'],
    ['to apply for a job', 'sich um eine Stelle bewerben'], ['colleague', 'Kollege, Kollegin'], ['working hours', 'Arbeitszeiten'], ['trainee', 'Auszubildende(r), Trainee'],
  ];
  gen('in-vocab', 'intern', 'Vokabeln Internship', 1, 2, 1, (r, st) => {
    const [en, de] = r.pick(IN_VOCAB), others = r.sample(IN_VOCAB.filter(v => v[0] !== en), 3);
    if (st === 1) return { kicker: 'Vocabulary', ask: `What does **${en}** mean?`, answer: mc(r, de, others.map(v => v[1])), solution: [`**${en}** = ${de}`] };
    return { kicker: 'Vocabulary', ask: `How do you say **${de}** in English?`, answer: mc(r, en, others.map(v => v[0])), solution: [`${de} = **${en}**`] };
  });
  const QUALITIES = [
    ['Anna is always at her desk at 8 o’clock sharp.', 'punctual'],
    ['When Tom has nothing to do, he asks his boss for new tasks.', 'proactive'],
    ['You can always count on Lisa: she finishes every task on time.', 'reliable'],
    ['Max asks lots of questions because he wants to learn as much as possible.', 'eager to learn'],
    ['Sophie helps her colleagues and shares information with the whole team.', 'a team player'],
    ['When plans change at short notice, Jan simply adapts.', 'flexible'],
    ['Even when customers are rude, Mira stays friendly.', 'polite'],
  ];
  gen('in-quality', 'intern', 'Was macht einen guten Praktikanten aus?', 1, 3, 2, r => {
    const [text, q] = r.pick(QUALITIES), wrong = r.sample(QUALITIES.map(x => x[1]).filter(x => x !== q), 3);
    return { kicker: 'A good intern', lead: text, ask: 'Which quality does this intern show?', answer: mc(r, q, wrong), solution: [`**${q}**`], takeaway: 'Diese Eigenschaften passen in jeden Blog oder Leserbrief über Praktika.' };
  });
  const IN_PROS = ['You gain real work experience.', 'You make useful contacts (networking).', 'You get a reference letter for your CV.', 'You find out which job suits you.'];
  const IN_CONS = ['It is often unpaid or badly paid.', 'You may only get boring tasks like making coffee.', 'You often get little real responsibility.', 'Some companies exploit interns as cheap workers.'];
  gen('in-pros', 'intern', 'Vor- und Nachteile', 2, 3, 3, r => {
    const pros = r.chance(0.5), right = r.sample(pros ? IN_PROS : IN_CONS, 3), wrong = r.sample(pros ? IN_CONS : IN_PROS, 3);
    return { kicker: 'Pros and cons', ask: `Choose all **${pros ? 'advantages' : 'disadvantages'}** of an internship.`, answer: multi(r, right, wrong), hints: ['Es sind genau drei richtig.'], solution: right.map(x => `**${x}**`) };
  });
  gen('in-read', 'intern', 'Reading: True/False + erste 4 Wörter', 2, 3, 4, (r, st) => readTask(r, 'intern', st === 2 ? 3 : 4));

  // ================= 2) Company forms and organigrams =================
  const FORMS = [
    ['sole trader', 'Einzelunternehmen', 'One owner runs the business alone and is personally liable for all its debts.'],
    ['partnership', 'OG (offene Gesellschaft)', 'Two or more partners run the business together, share the profits and are all personally liable.'],
    ['limited partnership', 'KG (Kommanditgesellschaft)', 'At least one partner has unlimited liability, the others only risk the money they have invested.'],
    ['private limited company (Ltd)', 'GmbH', 'The owners have limited liability, and the shares are not offered to the public.'],
    ['public limited company (plc)', 'AG (Aktiengesellschaft)', 'Its shares are traded on the stock exchange, and it needs a lot of starting capital.'],
    ['franchise', 'Franchise', 'A business pays a fee to use the brand name and business model of another company.'],
  ];
  gen('co-form', 'company', 'Rechtsform erkennen', 1, 3, 1, r => {
    const [name, , desc] = r.pick(FORMS), wrong = r.sample(FORMS.filter(f => f[0] !== name).map(f => f[0]), 3);
    return { kicker: 'Company forms', lead: desc, ask: 'Which company form is described?', answer: mc(r, name, wrong), solution: [`**${name}**`] };
  });
  gen('co-at', 'company', 'Englisch ↔ Österreich', 1, 2, 2, r => {
    const [name, at] = r.pick(FORMS), wrong = r.sample(FORMS.filter(f => f[0] !== name).map(f => f[1]), 3);
    return { kicker: 'Company forms', ask: `What is a **${name}** in Austria?`, answer: mc(r, at, wrong), solution: [`${name} = **${at}**`] };
  });
  const CO_TF = [
    ['A sole trader is personally liable for all business debts.', true, 'Unlimited liability: Der Einzelunternehmer haftet mit seinem Privatvermögen.'],
    ['Shareholders of a plc can lose their private house if the company fails.', false, 'Limited liability: Sie verlieren höchstens das Geld für ihre Aktien.'],
    ['A plc can sell shares on the stock exchange.', true, 'Das ist der Unterschied zur Ltd.'],
    ['A private limited company (Ltd) sells shares to the public.', false, 'Die Anteile einer Ltd (GmbH) werden nicht öffentlich verkauft.'],
    ['In a partnership, the profits are shared between the partners.', true, 'Und alle Partner haften persönlich.'],
    ['A franchisee pays a fee to use a well-known brand.', true, 'Dafür bekommt er Marke, Konzept und Unterstützung.'],
    ['Setting up as a sole trader is complicated and expensive.', false, 'Es ist die einfachste und billigste Rechtsform.'],
    ['In a limited partnership, all partners have unlimited liability.', false, 'Mindestens einer haftet unbeschränkt, die anderen nur mit ihrer Einlage.'],
  ];
  gen('co-tf', 'company', 'Haftung und Vor-/Nachteile', 2, 3, 3, (r, st) => {
    const list = r.sample(CO_TF, st === 2 ? 3 : 4);
    return { kicker: 'Company forms', ask: 'True or false?', answer: tf(list), solution: list.map(([t, v, why]) => `**${v ? 'True' : 'False'}:** ${t} – ${why}`) };
  });
  const DEPTS = [
    ['HR (Human Resources)', 'recruits new staff and organises training'],
    ['Finance / Accounts', 'pays invoices and prepares the budget'],
    ['R&D (Research and Development)', 'develops new products'],
    ['Sales', 'sells the products to customers'],
    ['Marketing', 'plans advertising campaigns and market research'],
    ['Production', 'manufactures the goods'],
    ['Purchasing', 'buys raw materials from suppliers'],
    ['Customer Service', 'deals with complaints and questions from customers'],
    ['IT', 'looks after the computers and the network'],
  ];
  gen('co-dept', 'company', 'Abteilungen zuordnen', 1, 3, 4, (r, st) => {
    const list = r.sample(DEPTS, st === 1 ? 3 : 4), options = DEPTS.map(d => d[0]);
    return { kicker: 'Departments', ask: 'Which department does this?', answer: fieldsOf(list.map(([d, task], i) => selSame(`d${i}`, `This department ${task}.`, options, d))), solution: list.map(([d, task]) => `**${d}** ${task}.`) };
  });
  const STRUCT = [
    ['Decisions are made quickly.', 'flat'], ['There is a long chain of command.', 'hierarchical (tall)'], ['Employees get a lot of responsibility.', 'flat'],
    ['Roles and promotion paths are very clear.', 'hierarchical (tall)'], ['Information is slow because it has to pass many levels.', 'hierarchical (tall)'],
    ['A manager is responsible for many employees (wide span of control).', 'flat'], ['Employees have two bosses: a department head and a project manager.', 'matrix'],
    ['Experts from different departments work together in project teams.', 'matrix'],
  ];
  gen('co-struct', 'company', 'Unternehmensstrukturen', 2, 3, 5, (r, st) => {
    const list = r.sample(STRUCT, st === 2 ? 3 : 4), options = ['flat', 'hierarchical (tall)', 'matrix'];
    return { kicker: 'Company structures', ask: 'Which structure does each statement describe?', answer: fieldsOf(list.map(([t, s], i) => selSame(`s${i}`, t, options, s))), solution: list.map(([t, s]) => `${t} → **${s}**`), takeaway: 'Flat: schnell, viel Verantwortung, aber unklare Rollen. Hierarchical: klare Rollen, aber langsam.' };
  });
  const NAMES = ['Sarah Klein', 'Tom Berger', 'Julia Moser', 'David Huber', 'Laura Wagner', 'Felix Bauer', 'Nina Gruber', 'Paul Winkler'];
  const FIRMS = ['Alpina Sports GmbH', 'Danube Foods Ltd', 'Bluebyte Software', 'Green Garden Ltd'];
  gen('co-organi', 'company', 'Organigramm beschreiben', 2, 3, 6, (r, st) => {
    const [md, s, f, a, m] = r.sample(NAMES, 5), firm = r.pick(FIRMS);
    const lead = `**${firm}**\nManaging Director: ${md}\n  ├ Sales – Head: ${s}\n  ├ Marketing – Head: ${m}\n  └ Finance – Head: ${f}\n        └ Accounts assistant: ${a}`;
    const lines = [`The company [is headed by|heads|is heading] ${md}.`, 'It [is divided into|divides|is consisting of] three departments.', `${s} [reports to|reports|is reported by] the managing director.`, `${f} [is in charge of|is in charge for|is charge of] the finance department.`, `The accounts assistant, ${a}, [works under|works above|is head of] ${f}.`];
    const text = (st === 2 ? lines.slice(0, 3) : lines).join(' ');
    return { kicker: 'Organigram', lead, ask: 'Describe the organigram: choose the right phrases.', answer: cloze(r, text), hints: ['Wer berichtet an wen? „X reports **to** Y“ – mit „to“.'], solution: [fill(text)], takeaway: 'Feste Wendungen: **is headed by**, **is divided into**, **reports to**, **is in charge of**, **is responsible for**.' };
  });

  // ================= 3) Advertising =================
  const AD_TERMS = [
    ['product placement', 'A brand appears in a film, series or video as part of the story.'],
    ['guerrilla marketing', 'Cheap, surprising advertising in public places that people do not expect.'],
    ['shock advertising', 'Ads with disturbing pictures that break taboos to get attention.'],
    ['influencer marketing', 'Companies pay popular social media users to present their products.'],
    ['USP (unique selling point)', 'The feature that makes a product different from all competing products.'],
    ['target group', 'The people a product or an advert is meant for.'],
    ['slogan', 'A short, catchy phrase that people connect with a brand.'],
    ['celebrity endorsement', 'A famous person recommends a product in an advert.'],
  ];
  gen('ad-term', 'advert', 'Werbebegriffe', 1, 2, 1, (r, st) => {
    const [term, def] = r.pick(AD_TERMS), others = r.sample(AD_TERMS.filter(t => t[0] !== term), 3);
    if (st === 1) return { kicker: 'Advertising', lead: def, ask: 'Which term is defined?', answer: mc(r, term, others.map(o => o[0])), solution: [`**${term}**`] };
    return { kicker: 'Advertising', ask: `What is **${term}**?`, answer: mc(r, def, others.map(o => o[1])), solution: [`**${term}:** ${def}`] };
  });
  const AD_EXAMPLES = [
    ['A famous footballer says he drinks only this sports drink.', 'celebrity endorsement'],
    ['Giant sneaker footprints are painted on the stairs of a train station.', 'guerrilla marketing'],
    ['The hero of an action film drives a brand-new BMW and checks the time on a Rolex.', 'product placement'],
    ['A poster shows a car crash victim to stop people from drink-driving.', 'shock advertising'],
    ['"Millions of people already use it – join them!"', 'bandwagon effect'],
    ['The burger on the poster is huge and juicy, the real one is flat and small.', 'product shot vs reality'],
    ['A TikTok creator shows her morning routine with a skincare brand and writes #ad.', 'influencer marketing'],
    ['A normal customer tells the camera how the product changed her life.', 'testimonial'],
  ];
  gen('ad-example', 'advert', 'Werbetechnik erkennen', 1, 3, 2, r => {
    const [ex, tech] = r.pick(AD_EXAMPLES), wrong = r.sample(AD_EXAMPLES.map(x => x[1]).filter(x => x !== tech), 3);
    return { kicker: 'Ad analysis', lead: ex, ask: 'Which advertising technique is used?', answer: mc(r, tech, wrong), solution: [`**${tech}**`], takeaway: 'Bei einer Ad analysis: Was sieht man? → Slogan → Zielgruppe → Technik → Wirkt sie?' };
  });
  const AIDA = [
    [['A huge, colourful billboard with the slogan "Run the city!"', 'Attention'], ['The ad explains that the shoe is made from recycled bottles and weighs only 200 g.', 'Interest'], ['A famous runner says these are the best shoes she has ever worn.', 'Desire'], ['"Order now and get 20 per cent off – this week only!"', 'Action']],
    [['A funny TikTok video with a dancing cat starts playing.', 'Attention'], ['The video shows how the camera of the new phone works at night.', 'Interest'], ['Happy friends share perfect party photos – you want to be one of them.', 'Desire'], ['"Link in bio: pre-order today!"', 'Action']],
  ];
  gen('ad-aida', 'advert', 'AIDA-Modell', 1, 2, 3, r => {
    const steps = r.shuffle(r.pick(AIDA)), options = ['Attention', 'Interest', 'Desire', 'Action'];
    return { kicker: 'AIDA', ask: 'Match each part of the ad with the AIDA step.', answer: fieldsOf(steps.map(([t, s], i) => selSame(`a${i}`, t, options, s))), solution: ['**A**ttention → **I**nterest → **D**esire → **A**ction', ...options.map(o => `**${o}:** ${steps.find(x => x[1] === o)[0]}`)] };
  });
  const AD_CMP = [
    ['reaches people who watch TV or read newspapers', 'traditional advertising'], ['can be targeted at a very specific group', 'social media advertising'],
    ['is usually very expensive (e.g. a TV commercial)', 'traditional advertising'], ['lets users like, comment on and share the ad', 'social media advertising'],
    ['is immediately recognised as advertising', 'traditional advertising'], ['can be measured exactly with clicks and views', 'social media advertising'],
    ['is one-way communication', 'traditional advertising'], ['has a problem with hidden ads if posts are not marked', 'social media advertising'],
  ];
  gen('ad-compare', 'advert', 'Traditional vs social media', 2, 3, 4, (r, st) => {
    const list = r.sample(AD_CMP, st === 2 ? 3 : 4), options = ['traditional advertising', 'social media advertising'];
    return { kicker: 'Traditional vs social media', ask: 'Which kind of advertising …', answer: fieldsOf(list.map(([t, k], i) => selSame(`c${i}`, `… ${t}?`, options, k))), solution: list.map(([t, k]) => `**${k}** ${t}`), takeaway: 'Genau diese Punkte brauchst du für „compare“ im Leserbrief: **whereas**, **on the other hand**, **compared to**.' };
  });
  const AD_TF = [
    ['Influencer advertising is usually cheaper than a TV commercial.', true, 'Darum nutzen Firmen es so gern.'],
    ['Sponsored posts must be marked, for example with #ad.', true, 'Sonst ist es versteckte Werbung (hidden advertising).'],
    ['Followers always recognise when a post is paid.', false, 'Gerade junge Follower erkennen bezahlte Posts oft nicht.'],
    ['Influencers mainly reach older people.', false, 'Sie erreichen vor allem eine junge Zielgruppe.'],
    ['Many followers trust influencers more than traditional ads.', true, 'Influencer wirken wie Freunde, nicht wie Werbung.'],
    ['Product placement only exists in films, never on social media.', false, 'Auch in YouTube-Videos und Serien wird Product Placement eingesetzt.'],
    ['Shock advertising tries to get attention by breaking taboos.', true, 'Kritik: Ist das noch ethisch?'],
  ];
  gen('ad-tf', 'advert', 'Influencer und Werbung', 2, 3, 5, (r, st) => {
    const list = r.sample(AD_TF, st === 2 ? 3 : 4);
    return { kicker: 'Advertising', ask: 'True or false?', answer: tf(list), solution: list.map(([t, v, why]) => `**${v ? 'True' : 'False'}:** ${t} – ${why}`) };
  });
  gen('ad-read', 'advert', 'Reading: True/False + erste 4 Wörter', 2, 3, 6, (r, st) => readTask(r, 'advert', st === 2 ? 3 : 4));

  // ================= 4) Entrepreneurship =================
  const WHO = [
    ['Tom left his job at a bank and founded a company with ten employees.', 'entrepreneur'],
    ['Sara works for a big car company and developed a new customer app inside the firm.', 'intrapreneur'],
    ['Jonas designs websites from home and runs his business completely alone.', 'solopreneur'],
    ['Mia borrowed money, opened a café and hired three waiters.', 'entrepreneur'],
    ['An engineer at 3M invented sticky notes while working on another project for the company.', 'intrapreneur'],
    ['Lea sells handmade jewellery online and does production, marketing and shipping herself.', 'solopreneur'],
    ['Ben uses the "20 per cent time" at his tech company to build a new product.', 'intrapreneur'],
    ['Anna founded a start-up and is looking for investors to grow it quickly.', 'entrepreneur'],
    ['A freelance photographer works for different clients without any staff.', 'solopreneur'],
  ];
  gen('en-who', 'entre', 'Entrepreneur, Intrapreneur, Solopreneur', 1, 3, 1, (r, st) => {
    const list = r.sample(WHO, st === 1 ? 3 : 4), options = ['entrepreneur', 'intrapreneur', 'solopreneur'];
    return { kicker: 'Who is who?', ask: 'Is the person an entrepreneur, an intrapreneur or a solopreneur?', answer: fieldsOf(list.map(([t, k], i) => selSame(`w${i}`, t, options, k))), solution: list.map(([t, k]) => `${t} → **${k}**`), takeaway: '**Intrapreneur** = Angestellter, der **in** einer Firma unternehmerisch denkt. **Solopreneur** = ganz allein, ohne Mitarbeiter.' };
  });
  const EN_TERMS = [
    ['venture capital', 'Money that investors put into young companies with high growth potential in return for shares.'],
    ['crowdfunding', 'Collecting small amounts of money from many people, usually online.'],
    ['business angel', 'A wealthy private person who invests their own money in a start-up and gives advice.'],
    ['business plan', 'A document that describes the business idea, the market, the costs and the expected profit.'],
    ['pitch', 'A short presentation to convince investors of a business idea.'],
    ['start-up', 'A young company with a new idea that wants to grow fast.'],
  ];
  gen('en-term', 'entre', 'Start-up-Begriffe', 1, 2, 2, (r, st) => {
    const [term, def] = r.pick(EN_TERMS), others = r.sample(EN_TERMS.filter(t => t[0] !== term), 3);
    if (st === 1) return { kicker: 'Start-ups', lead: def, ask: 'Which term is defined?', answer: mc(r, term, others.map(o => o[0])), solution: [`**${term}**`] };
    return { kicker: 'Start-ups', ask: `What is a **${term}**?`, answer: mc(r, def, others.map(o => o[1])), solution: [`**${term}:** ${def}`] };
  });
  const EN_GAPS = [
    'Before you talk to investors, you need a detailed [business plan|business angel|salary].',
    'She presented her idea to investors in a two-minute [pitch|profit|loss].',
    'Instead of taking a bank loan, they collected money from 500 people through [crowdfunding|a pitch|a business plan].',
    'Many start-ups make a [loss|profit|growth] in their first year because their costs are so high.',
    'Founders have to be [resilient|careless|lazy] because failures are part of the game.',
    'A [business angel|supervisor|colleague] invested 30,000 euros and gave the founders advice.',
  ];
  gen('en-gap', 'entre', 'Lückentext Start-up', 2, 3, 3, (r, st) => {
    const text = r.sample(EN_GAPS, st === 2 ? 3 : 4).join(' ');
    return { kicker: 'Start-ups', ask: 'Fill in the gaps.', answer: cloze(r, text), solution: [fill(text)] };
  });
  const EN_TF = [
    ['An intrapreneur takes the full financial risk of a new business.', false, 'Das Risiko trägt die Firma, in der der Intrapreneur angestellt ist.'],
    ['A solopreneur has no employees.', true, 'Er oder sie macht alles allein.'],
    ['Most start-ups are successful in their first years.', false, 'Die meisten Start-ups scheitern in den ersten Jahren.'],
    ['A business angel invests his or her own money.', true, 'Und hilft oft mit Erfahrung und Kontakten.'],
    ['Crowdfunding means borrowing a large sum from one bank.', false, 'Crowdfunding: viele kleine Beträge von vielen Menschen.'],
    ['Entrepreneurs often have no regular income at the beginning.', true, 'Ein Nachteil der Selbstständigkeit.'],
    ['Venture capital is usually given in return for shares in the company.', true, 'Die Investoren werden Miteigentümer.'],
  ];
  gen('en-tf', 'entre', 'Chancen und Risiken', 2, 3, 4, (r, st) => {
    const list = r.sample(EN_TF, st === 2 ? 3 : 4);
    return { kicker: 'Entrepreneurship', ask: 'True or false?', answer: tf(list), solution: list.map(([t, v, why]) => `**${v ? 'True' : 'False'}:** ${t} – ${why}`) };
  });
  gen('en-read', 'entre', 'Reading: True/False + erste 4 Wörter', 2, 3, 5, (r, st) => readTask(r, 'entre', st === 2 ? 3 : 4));

  // ================= 5) Writing: Letter to the Editor and Blog entry =================
  const FEATURES = [
    ['starts with "Dear Sir or Madam,"', 'Letter to the Editor'], ['ends with "Yours faithfully," and your name and town', 'Letter to the Editor'],
    ['refers to a newspaper article in the first paragraph', 'Letter to the Editor'], ['uses formal language without contractions (do not, not don’t)', 'Letter to the Editor'],
    ['has a catchy title', 'Blog entry'], ['uses contractions like I’m and don’t', 'Blog entry'], ['speaks to the readers directly with "you" and questions', 'Blog entry'],
    ['ends with "Let me know in the comments!"', 'Blog entry'], ['has one paragraph for each bullet point of the task', 'both'], ['uses linking words like however and furthermore', 'both'],
    ['gives a clear opinion with reasons and examples', 'both'],
  ];
  gen('wr-type', 'writing', 'Letter oder Blog?', 1, 3, 1, (r, st) => {
    const list = r.sample(FEATURES, st === 1 ? 3 : 4), options = ['Letter to the Editor', 'Blog entry', 'both'];
    return { kicker: 'Text types', ask: 'Which text type …', answer: fieldsOf(list.map(([t, k], i) => selSame(`f${i}`, `… ${t}?`, options, k))), solution: list.map(([t, k]) => `${t} → **${k}**`) };
  });
  const ORDERS = [
    ['Letter to the Editor', ['Dear Sir or Madam,', 'I am writing in response to your article …', 'First of all, I strongly believe that …', 'Therefore, I would suggest that …', 'To sum up, … I hope you will publish my letter.', 'Yours faithfully, Lisa Berger, Linz']],
    ['Blog entry', ['My Internship: Coffee Girl or Future Boss?', 'Hi everyone! Have you ever wondered …?', 'Let me start with …', 'So here are my top tips for you: …', 'What do you think? Let me know in the comments below!', 'Max']],
  ];
  gen('wr-order', 'writing', 'Aufbau in die richtige Reihenfolge', 1, 2, 2, r => {
    const [type, parts] = r.pick(ORDERS), options = parts.map((_, i) => `${i + 1}.`), order = r.shuffle(parts.map((p, i) => [p, i]));
    return { kicker: type, ask: `Put the parts of the **${type}** in the right order.`, answer: fieldsOf(order.map(([p, i], k) => selSame(`o${k}`, `„${p}“`, options, options[i]))), solution: parts.map((p, i) => `${i + 1}. ${p}`) };
  });
  const FORMAL = [
    ['Hey guys,', 'Dear Sir or Madam,', ['Hello you,', 'Dear friends,']],
    ['Bye!', 'Yours faithfully,', ['See you soon,', 'Cheers,']],
    ['I’m writing ’cause I read your article.', 'I am writing in response to your article.', ['I write because I have read your article.', 'I’m writing about the article, lol.']],
    ['Kids today are totally glued to their phones.', 'Many young people spend a great deal of time on their smartphones.', ['Kids today love their phones a lot.', 'Young people are glued to phones, that’s for sure.']],
    ['That idea is just crazy.', 'I strongly disagree with this idea.', ['That idea is really crazy.', 'I don’t like this crazy idea.']],
    ['You should totally make a law about it!', 'I would suggest that the government introduces a law.', ['The government should totally do a law.', 'Do a law about it, please!']],
    ['So yeah, that’s it.', 'To sum up, influencer advertising needs clear rules.', ['So, that was all from me.', 'OK, that’s my opinion.']],
  ];
  gen('wr-formal', 'writing', 'Formell schreiben', 2, 3, 3, r => {
    const [informal, formal, wrong] = r.pick(FORMAL);
    return { kicker: 'Letter to the Editor', lead: `Informal: „${informal}“`, ask: 'Which sentence is right for a **Letter to the Editor**?', answer: mc(r, formal, wrong), hints: ['Im Leserbrief: keine Kurzformen, kein Slang, vollständige Sätze.'], solution: [`**${formal}**`] };
  });
  const PHRASES = [
    ['You want to give your opinion.', 'In my opinion, …', ['However, …', 'As a result, …', 'For instance, …']],
    ['You want to add another argument.', 'Furthermore, …', ['To sum up, …', 'Whereas …', 'In my opinion, …']],
    ['You want to show a contrast.', 'On the other hand, …', ['In addition, …', 'Therefore, …', 'For example, …']],
    ['You want to give an example.', 'For example, …', ['Moreover, …', 'Consequently, …', 'All in all, …']],
    ['You want to show a result.', 'As a result, …', ['On the one hand, …', 'For instance, …', 'In addition, …']],
    ['You want to make a suggestion.', 'I would suggest that …', ['I am writing in response to …', 'To sum up, …', 'On the other hand, …']],
    ['You want to end your text.', 'To sum up, …', ['First of all, …', 'Furthermore, …', 'For example, …']],
    ['You want to start a Letter to the Editor.', 'I am writing in response to your article …', ['Hi everyone!', 'Let me start with …', 'To sum up, …']],
  ];
  gen('wr-phrase', 'writing', 'Die passende Phrase', 1, 3, 4, r => {
    const [sit, right, wrong] = r.pick(PHRASES);
    return { kicker: 'Useful phrases', lead: sit, ask: 'Which phrase fits?', answer: mc(r, right, wrong), solution: [`**${right}**`] };
  });
  // Writing tasks with a model text. The learner writes, then compares and ticks the checklist (SA: around 250 words).
  const LETTER_CHECK = ['Alle drei Punkte der Aufgabe, jeder in einem eigenen Absatz', 'Anrede **Dear Sir or Madam,** und Schluss **Yours faithfully,** + Name, Ort', 'Erster Satz bezieht sich auf den Artikel', 'Formell: keine Kurzformen, kein Slang', 'Mindestens vier Verbindungswörter (However, Furthermore, Therefore …)', 'Ungefähr 250 Wörter (225–275)'];
  const BLOG_CHECK = ['Alle drei Punkte der Aufgabe, jeder in einem eigenen Absatz', 'Ein Titel, der neugierig macht', 'Leser direkt angesprochen (you, Fragen)', 'Persönliche Erfahrung oder Beispiele', 'Schluss mit Frage an die Leser (Let me know in the comments!)', 'Ungefähr 250 Wörter (225–275)'];
  const WRITING = [
    { type: 'Letter to the Editor', check: LETTER_CHECK,
      task: 'You have read an article in the online magazine Business Today with the title **"Influencers – the new face of advertising"**. Write a **letter to the editor** in which you\n• **comment** on the influence of influencers on young consumers\n• **compare** influencer advertising with traditional advertising\n• **suggest** rules to make influencer advertising fairer\nWrite around 250 words.',
      model: 'Dear Sir or Madam,\n\nI am writing in response to your article "Influencers – the new face of advertising", which was published on 25 November. As a 17-year-old business student who spends a lot of time on social media, I would like to share my view on this topic.\n\nFirst of all, I strongly believe that influencers have a huge impact on young consumers. Many teenagers see them as friends rather than as advertisers. As a result, they trust their recommendations and often buy products without thinking twice. In my opinion, this is a problem, because most followers do not realise that influencers are paid for their posts.\n\nCompared to traditional advertising, influencer marketing has some clear advantages for companies. A TV commercial or a billboard is expensive and reaches a broad audience, whereas an influencer can target a specific group at a much lower cost. However, everyone knows that a TV commercial is an advertisement. On Instagram or TikTok, on the other hand, the line between personal opinion and paid content is often unclear.\n\nTherefore, I would suggest a few simple rules. Firstly, every sponsored post should be clearly marked with "#ad" at the beginning, not hidden at the end. Secondly, influencers should only promote products they have actually tested. Finally, schools could teach students how to recognise hidden advertising.\n\nTo sum up, influencer advertising is here to stay, but it has to become more transparent. I hope you will publish my letter and that other readers will share their opinions.\n\nYours faithfully,\nMax Huber, Graz' },
    { type: 'Letter to the Editor', check: LETTER_CHECK,
      task: 'Your local newspaper published an article with the title **"Unpaid internships should be banned"**. Write a **letter to the editor** in which you\n• **describe** your own experience or that of friends\n• **discuss** advantages and disadvantages of unpaid internships\n• **suggest** how internships could become fairer\nWrite around 250 words.',
      model: 'Dear Sir or Madam,\n\nI am writing in response to your article "Unpaid internships should be banned", which was published last week. As a business student who has just completed a four-week internship, I would like to add my point of view.\n\nLast summer I worked in the accounting department of a medium-sized company. Although I did not receive any money, I learned a lot about invoices, deadlines and teamwork. For example, I prepared reminders for customers who had not paid their bills. However, two of my friends had a very different experience. They spent most of their time making coffee and copying documents.\n\nOn the one hand, unpaid internships give young people the chance to gain experience and to get a reference letter for their CV. On the other hand, they are only affordable for students whose parents can support them. Furthermore, some companies use interns as cheap workers instead of employing staff. In addition, interns who are not paid are often less motivated, which is bad for the company as well.\n\nTherefore, I would suggest a few rules. Firstly, every intern should receive at least a small salary or a travel allowance. Secondly, companies should give interns a supervisor and a plan of their tasks. Finally, schools could check whether a placement is really useful before students accept it.\n\nTo sum up, I do not believe that unpaid internships should be banned completely, but they must become fairer. I hope you will publish my letter.\n\nYours faithfully,\nLisa Berger, Linz' },
    { type: 'Blog entry', check: BLOG_CHECK,
      task: 'You have just finished your internship. Write a **blog entry** for your school’s website in which you\n• **describe** the company and your tasks\n• **evaluate** your positive and negative experiences\n• **give advice** to future interns\nWrite around 250 words.',
      model: 'My Internship: Coffee Girl or Future Boss?\n\nHi everyone!\nHave you ever wondered what an internship is really like? Well, I’ve just finished four weeks at a travel agency in Graz, and today I want to tell you all about it.\n\nLet me start with the company. It’s a small agency with eight employees who organise trips for schools and businesses. My tasks were answering e-mails, updating the customer database and preparing brochures. In my last week I even helped to plan a class trip to London!\n\nWhat I really liked was the team. My supervisor took time to explain everything, and nobody made me feel stupid when I made mistakes. But of course, not everything was perfect. The first days were quite boring because I only did filing, and the internship was unpaid. That’s why I had to work in a café at the weekends.\n\nSo here are my top tips for you: First, be punctual and reliable – people notice it from day one. Also, ask questions instead of waiting for work. And most importantly, write down what you learn, because it will help you in job interviews later.\n\nAll in all, it was a great experience and I’d do it again. What about you? Have you ever done an internship? Let me know in the comments below!\n\nMax' },
    { type: 'Blog entry', check: BLOG_CHECK,
      task: 'A youth website asks: **"Would you start your own business?"** Write a **blog entry** in which you\n• **describe** a business idea you could imagine\n• **discuss** the chances and risks of being an entrepreneur\n• **explain** whether you would rather be an entrepreneur or an intrapreneur\nWrite around 250 words.',
      model: 'Be Your Own Boss – Dream or Nightmare?\n\nHi everyone!\nDo you ever dream of being your own boss? I do – at least sometimes. So today I want to share my thoughts on starting a business.\n\nLet me start with my idea. I’d love to open a small online shop that sells second-hand sports equipment. Lots of people buy expensive skis or bikes and hardly use them, so I think there’s a real market for it. As a solopreneur, I could start from my bedroom with almost no money.\n\nOf course, being an entrepreneur has great advantages. You can make your own decisions, work on something you love and maybe earn a lot of money. On the other hand, the risks are huge. You don’t have a regular salary, you often work seven days a week, and most start-ups fail in the first few years.\n\nThat’s why I’m not sure if I’d rather be an intrapreneur. An intrapreneur develops new ideas inside an existing company, so you can be creative without risking your own money. Personally, I think this would be a good way to gain experience first.\n\nAll in all, I’d like to start my own business one day, but not straight after school. What do you think? Would you dare to found a start-up? Let me know in the comments!\n\nLeo' },
  ];
  gen('wr-task', 'writing', 'Text schreiben + Mustertext', 3, 3, 5, r => {
    const w = r.pick(WRITING);
    return { kicker: w.type, lead: w.task, ask: `Write your **${w.type}**. Then compare it with the model text.`, answer: { type: 'selfcheck', model: w.model, checklist: w.check }, hints: [w.type === 'Blog entry' ? 'Titel → Hi everyone! → ein Absatz pro Punkt → Frage an die Leser.' : 'Dear Sir or Madam → Bezug auf den Artikel → ein Absatz pro Punkt → To sum up → Yours faithfully.'] };
  });

  // ================= 6) Useful language and typical mistakes =================
  const FEW = [
    'There are too [few|little|less] women in senior positions.',
    'We have very [little|few|fewer] time before the deadline.',
    'This year the company sold [fewer|little|few] cars than last year.',
    'Most start-ups have very [little|few|fewer] money at the beginning.',
    'Social media ads cost [less|fewer|few] money than TV commercials.',
    'There is too [little|few|fewer] information about the product.',
    'Only a [few|little|less] interns get a salary.',
  ];
  gen('la-few', 'language', 'few / little / fewer / less', 1, 3, 1, (r, st) => {
    const text = r.sample(FEW, st === 1 ? 2 : 3).join(' ');
    return { kicker: 'Grammar', ask: 'Choose the right word.', answer: cloze(r, text), hints: ['Zählbar (women, cars, interns) → **few / fewer**. Nicht zählbar (time, money, information) → **little / less**.'], solution: [fill(text)], takeaway: '„too less“ gibt es nicht: **too few** (zählbar) oder **too little** (nicht zählbar).' };
  });
  const MISTAKES = [
    ['I agree with your article.', ['I am agree with your article.', 'I am agreeing with your article.'], '„agree“ ist ein Verb: **I agree**, nie „I am agree“.'],
    ['She gave me some useful advice.', ['She gave me some useful advices.', 'She gave me an useful advices.'], '**advice** hat keinen Plural.'],
    ['We need more information about the product.', ['We need more informations about the product.', 'We need a more information about the product.'], '**information** hat keinen Plural.'],
    ['Most people use social media every day.', ['The most of people use social media every day.', 'The most people use social media every day.'], '„die meisten Leute“ = **most people**, ohne „the“.'],
    ['Many people are against shock advertising.', ['Many people is against shock advertising.', 'Many people was against shock advertising.'], '**people** ist Plural: people **are**.'],
    ['Last year I did an internship at a bank.', ['Last year I made an internship at a bank.', 'Last year I have done an internship at a bank.'], 'Man sagt **do an internship**. Mit „last year“ steht das Past simple.'],
    ['The employees love their new office.', ['The employees love there new office.', 'The employees love they’re new office.'], '**their** = ihr, **there** = dort, **they’re** = they are.'],
    ['There are too few women in management.', ['There are too less women in management.', 'There are too little women in management.'], '„women“ ist zählbar: **too few**.'],
    ['I have worked here for two years.', ['I work here since two years.', 'I am working here since two years.'], 'Seit-Zeitraum: Present perfect + **for**.'],
    ['He is responsible for the marketing department.', ['He is responsible of the marketing department.', 'He is responsible about the marketing department.'], '**responsible for** – immer mit „for“.'],
    ['The sales manager reports to the CEO.', ['The sales manager reports the CEO.', 'The sales manager is reporting at the CEO.'], '**reports to** someone – mit „to“.'],
  ];
  gen('la-mistake', 'language', 'Typische Fehler', 1, 3, 2, r => {
    const [right, wrong, why] = r.pick(MISTAKES);
    return { kicker: 'Typical mistakes', ask: 'Which sentence is correct?', answer: mc(r, right, wrong), solution: [`**${right}**`, why] };
  });
  const LINKS = [
    'Influencer marketing is cheap. [However|Therefore|For example], many followers do not recognise it as advertising.',
    'The internship was unpaid. [As a result|However|For instance], I had to work at the weekends.',
    'Start-ups face many risks. [Furthermore|Whereas|For example], most founders do not earn a regular salary.',
    'TV commercials reach a broad audience, [whereas|therefore|furthermore] social media ads can target a specific group.',
    'Some companies use guerrilla marketing, [for example|however|as a result] painted footprints on stairs.',
    '[Although|Because|Therefore] the tasks were boring, I learned a lot.',
    '[To sum up|For example|Whereas], internships are useful if companies treat interns fairly.',
  ];
  gen('la-link', 'language', 'Verbindungswörter', 2, 3, 3, (r, st) => {
    const text = r.sample(LINKS, st === 2 ? 2 : 3).join(' ');
    return { kicker: 'Linking words', ask: 'Choose the right linking word.', answer: cloze(r, text), hints: ['Gegensatz: however, whereas, although · Folge: as a result, therefore · Beispiel: for example · Ergänzung: furthermore · Schluss: to sum up'], solution: [fill(text)] };
  });
  const FUNCS = [
    ['In my opinion, …', 'Meinung'], ['From my point of view, …', 'Meinung'], ['However, …', 'Gegensatz'], ['On the other hand, …', 'Gegensatz'],
    ['As a result, …', 'Folge'], ['Therefore, …', 'Folge'], ['For instance, …', 'Beispiel'], ['… such as …', 'Beispiel'],
    ['Furthermore, …', 'Ergänzung'], ['In addition, …', 'Ergänzung'], ['To sum up, …', 'Schluss'], ['All in all, …', 'Schluss'],
    ['I would suggest that …', 'Vorschlag'], ['It would be a good idea to …', 'Vorschlag'],
  ];
  gen('la-func', 'language', 'Phrasen und ihre Funktion', 1, 3, 4, (r, st) => {
    const list = r.sample(FUNCS, st === 1 ? 3 : 4), options = ['Meinung', 'Gegensatz', 'Folge', 'Beispiel', 'Ergänzung', 'Vorschlag', 'Schluss'];
    return { kicker: 'Useful phrases', ask: 'What do you use the phrase for?', answer: fieldsOf(list.map(([p, f], i) => selSame(`p${i}`, `„${p}“`, options, f))), solution: list.map(([p, f]) => `„${p}“ → **${f}**`) };
  });

  // ================= Test simulation (like the SA: reading, matching, language, writing) =================
  const TOPIC_IDS = ['intern', 'company', 'advert', 'entre', 'writing', 'language'];
  const E_ = M.engine(GENS, TOPIC_IDS);
  const mk = (r, id, st = 3) => E_.makeTask(id, st, r.int(1, 1e9));
  const pts = t => t.answer.type === 'fields' ? t.answer.fields.length : t.answer.type === 'cloze' ? t.answer.parts.filter(p => typeof p !== 'string').length : t.answer.type === 'tf' ? t.answer.items.length : 1;
  // The part keeps its lead (example, organigram) in front of the question; en.css shows the line breaks.
  const part = (t, points = pts(t), ask) => ({ points, ask: ask || `${t.lead ? `${t.lead}\n\n` : ''}${t.ask}`, answer: t.answer, solution: t.solution });
  function testReading(r) {
    const t = mk(r, r.pick(['in-read', 'ad-read', 'en-read']), 3);
    return { title: 'Reading: True or false?', lead: t.lead, parts: [part(t, pts(t), t.ask)] };
  }
  function testMatching(r) {
    const list = [mk(r, 'co-dept'), mk(r, r.pick(['en-who', 'co-struct'])), mk(r, 'ad-compare')];
    return { title: 'Reading: Matching', lead: '', parts: list.map(t => part(t)) };
  }
  function testLanguage(r) {
    const list = [mk(r, 'la-link'), mk(r, 'la-few'), mk(r, 'co-organi'), mk(r, 'la-mistake'), mk(r, 'ad-example')];
    return { title: 'Language in use', lead: '', parts: list.map(t => part(t)) };
  }
  function testWriting(r) {
    const t = mk(r, 'wr-task');
    return { title: `Writing: ${t.kicker}`, lead: t.lead, parts: [{ points: 12, ask: t.ask, answer: t.answer, solution: [] }] };
  }
  function buildTest(seed, size = 'full') {
    const r = makeRng(seed);
    const list = size === 'write' ? [testWriting] : size === 'read' ? [testReading, testMatching, testLanguage] : [testReading, testMatching, testLanguage, testWriting];
    const tasks = list.map((make, n) => { const t = make(makeRng(r.int(1, 2 ** 31))); return { plots: [], ...t, parts: t.parts.map((p, i) => ({ ...p, id: `${n}-${i}`, label: String.fromCharCode(97 + i) })) }; });
    return { seed, size, tasks, points: tasks.flatMap(t => t.parts).reduce((s, p) => s + p.points, 0) };
  }
  return { ...E_, buildTest, READS, WRITING, firstFour, blanks };
});
