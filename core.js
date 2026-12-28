// Outils, stockage (compte ou navigateur), accès facultatif à Claude, consignes de rédaction.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plur = (n, un, des) => `${n} ${n > 1 ? des || un + 's' : un}`;
const safeUrl = u => /^https?:\/\//i.test(String(u || '')) ? String(u) : '';
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

// Dates locales (jamais toISOString pour un jour).
const pad = n => String(n).padStart(2, '0');
const day = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const asDate = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (s, n) => { const d = asDate(s); d.setDate(d.getDate() + n); return day(d); };
const daysBetween = (a, b) => Math.round((asDate(b) - asDate(a)) / 864e5);
const fmt = (s, o = { day: 'numeric', month: 'long', year: 'numeric' }) => { const d = String(s).length > 10 ? new Date(s) : asDate(s); return isNaN(d) ? '' : d.toLocaleDateString('fr-FR', o); };
const fmtTime = s => new Date(s).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
function weekKey(s = day()) { const d = asDate(s), n = (d.getDay() + 6) % 7; d.setDate(d.getDate() - n + 3); const y = d.getFullYear(), j4 = new Date(y, 0, 4, 12); return `${y}-W${pad(1 + Math.round(((d - j4) / 864e5 - 3 + (j4.getDay() + 6) % 7) / 7))}`; }
function weekStart(k) { const [y, w] = k.split('-W').map(Number), d = new Date(y, 0, 4, 12); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + (w - 1) * 7); return day(d); }

// Domaines : identifiant, nom affiché.
const DOMAINES = [['histoire', 'Histoire'], ['sciences', 'Sciences'], ['geographie', 'Géographie'], ['economie', 'Économie'], ['startups', 'Start-up et innovation'], ['technologie', 'Technologie'], ['sante', 'Santé'], ['psychologie', 'Psychologie'], ['environnement', 'Environnement'], ['arts', 'Arts'], ['litterature', 'Littérature'], ['philosophie', 'Philosophie'], ['religions', 'Religions'], ['politique', 'Politique'], ['geopolitique', 'Géopolitique'], ['sport', 'Sport'], ['insolite', 'Vie quotidienne'], ['societe', 'Société'], ['general', 'Culture générale']].map(([id, nom]) => ({ id, nom }));
const DOM = Object.fromEntries(DOMAINES.map(d => [d.id, d]));
const nomDom = d => (DOM[d] || DOM.general).nom;
// Huit familles, une couleur chacune, partout la même.
const FAM = [['histoire', 'Histoire', ['histoire']], ['sciences', 'Sciences', ['sciences']], ['terre', 'Terre et monde', ['geographie', 'geopolitique', 'environnement']], ['arts', 'Arts et lettres', ['arts', 'litterature']], ['corps', 'Corps et esprit', ['sante', 'psychologie']], ['idees', 'Idées et société', ['philosophie', 'religions', 'politique', 'societe']], ['eco', 'Économie et techniques', ['economie', 'startups', 'technologie']], ['vie', 'Sport et quotidien', ['sport', 'insolite', 'general']]].map(([id, nom, d]) => ({ id, nom, d }));
const FAMILLE = Object.fromEntries(FAM.flatMap(f => f.d.map(d => [d, f])));
const fam = d => FAMILLE[d] || FAM[7];
const J7 = 'Récapitulatif général et évaluation';

// Contenu écrit d'avance : un fichier par sujet, chargé à la demande. Fonctionne aussi sans serveur (double-clic sur index.html).
const Data = {}, attend = {};
function D(n, d) { Data[n] = d; }
function charge(n) {
  if (Data[n]) return Promise.resolve(Data[n]);
  return attend[n] ||= new Promise((ok, ko) => { const s = document.createElement('script'); s.src = `donnees/${n}.js`; s.onload = () => { s.remove(); Data[n] ? ok(Data[n]) : ko(); }; s.onerror = () => { delete attend[n]; s.remove(); ko(); }; document.head.append(s); });
}

/* ---------- Stockage ---------- */
const COLS = ['items', 'results', 'themes', 'editions', 'weeks'];
const Store = {
  mode: 'attente', loaded: false, late: false, map: Object.fromEntries(COLS.map(c => [c, new Map()])), profil: {}, carnet: { cards: [] },
  db: null, base: '', subs: new Set(), bodies: new Map(), threads: new Map(), q: {}, busy: {}, exists: new Set(),
  emit() { for (const f of this.subs) f(); },
  all(c) { return [...this.map[c].entries()].map(([id, d]) => ({ id, ...d })); },
  get(c, id) { const d = this.map[c].get(id); return d ? { id, ...d } : null; },
  async init() {
    let db = null, id = null;
    if (window.claude?.use) {
      const [d, u] = await Promise.all([claude.use('db').catch(() => null), claude.use('user').catch(() => null)]);
      db = d; id = u ? await u.id().catch(() => null) : null;
    }
    if (!db || !id) return this.initLocal();
    this.db = db; this.base = `data/users/${id}`; this.mode = 'compte';
    const wait = new Set([...COLS, 'profil', 'carnet']);
    const seen = k => { wait.delete(k); if (!wait.size && !this.loaded) { this.loaded = true; this.late = false; } this.emit(); };
    const timer = setTimeout(() => { if (!this.loaded) { this.late = true; this.emit(); } }, 10000);
    const fail = () => { clearTimeout(timer); this.late = true; this.emit(); };
    for (const c of COLS) {
      this.db.collection(`${this.base}/lists/${c}`).orderBy(c === 'items' ? 'createdAt' : 'at', 'desc').limit(c === 'items' ? 1000 : 400).onSnapshot(s => {
        const m = new Map();
        for (const d of s.docs) { const p = `lists/${c}/${d.id}`; this.exists.add(p); m.set(d.id, this.q[p] || this.busy[p] ? this.map[c].get(d.id) || d.data() : d.data()); }
        for (const [k, v] of this.map[c]) { const p = `lists/${c}/${k}`; if (!m.has(k) && (this.q[p]?.op !== 'del') && (this.q[p] || this.busy[p])) m.set(k, v); }
        this.map[c] = m;
        if (!s.metadata.fromCache) seen(c); else this.emit();
      }, fail);
    }
    for (const k of ['profil', 'carnet']) this.db.doc(`${this.base}/${k}`).onSnapshot(s => {
      if (s.exists) { this.exists.add(k); if (!this.q[k] && !this.busy[k]) this[k] = s.data(); }
      if (!s.metadata.fromCache) seen(k); else this.emit();
    }, fail);
  },
  initLocal() {
    this.mode = 'local';
    try {
      const o = JSON.parse(localStorage.getItem('cabinet-v1') || '{}');
      for (const c of COLS) this.map[c] = new Map(Object.entries(o[c] || {}));
      for (const c of ['bodies', 'threads']) this[c] = new Map(Object.entries(o[c] || {}));
      this.profil = o.profil || {}; this.carnet = o.carnet || { cards: [] };
    } catch { /* stockage du navigateur indisponible : la session reste utilisable */ }
    this.loaded = true; this.emit();
  },
  saveLocal() {
    try { localStorage.setItem('cabinet-v1', JSON.stringify({ ...Object.fromEntries([...COLS, 'bodies', 'threads'].map(c => [c, Object.fromEntries(this[c] || this.map[c])])), profil: this.profil, carnet: this.carnet })); } catch { /* plein ou refusé */ }
  },
  write(path, op, data) {
    if (this.mode !== 'compte') return this.saveLocal();
    const clean = data && JSON.parse(JSON.stringify(data)), cur = this.q[path];
    this.q[path] = op === 'patch' && cur && cur.op !== 'del' ? { op: cur.op, data: { ...cur.data, ...clean } } : { op, data: clean };
    if (!this.busy[path]) this.flush(path);
  },
  async flush(path) {
    this.busy[path] = true;
    while (this.q[path]) {
      const { op, data } = this.q[path]; delete this.q[path];
      const ref = this.db.doc(`${this.base}/${path}`);
      const go = () => op === 'del' ? ref.delete() : op === 'patch' && this.exists.has(path) ? ref.update(data) : ref.set(data);
      try { await go().catch(async e => { if (e?.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); return go(); }); op === 'del' ? this.exists.delete(path) : this.exists.add(path); }
      catch (e) { toast(e?.code === 'quota_exceeded' ? 'Votre espace est plein : supprimez d’anciennes fiches dans le carnet.' : 'Un enregistrement n’a pas abouti. Vérifiez la connexion.'); }
    }
    this.busy[path] = false;
  },
  put(c, id, d) { this.map[c].set(id, d); this.write(`lists/${c}/${id}`, 'set', d); this.emit(); },
  patch(c, id, p) { const d = this.map[c].get(id); if (!d) return; const n = { ...d, ...p }; this.map[c].set(id, n); this.exists.has(`lists/${c}/${id}`) ? this.write(`lists/${c}/${id}`, 'patch', p) : this.write(`lists/${c}/${id}`, 'set', n); this.emit(); },
  del(c, id) { this.map[c].delete(id); this.write(`lists/${c}/${id}`, 'del'); if (c === 'items') { this.bodies.delete(id); this.threads.delete(id); this.write(`lists/bodies/${id}`, 'del'); this.write(`lists/threads/${id}`, 'del'); } this.emit(); },
  setDoc(k, p) { const had = this.exists.has(k); this[k] = { ...this[k], ...p }; had ? this.write(k, 'patch', p) : this.write(k, 'set', this[k]); this.emit(); },
  async load(c, id) { // corps d'une fiche ou discussion, chargés à la demande
    if (this[c].has(id)) return this[c].get(id);
    if (this.mode !== 'compte') return null;
    const s = await this.db.doc(`${this.base}/lists/${c}/${id}`).get().catch(() => null);
    if (!s?.exists) return null;
    this.exists.add(`lists/${c}/${id}`); this[c].set(id, s.data()); return s.data();
  },
  saveBig(c, id, d) { this[c].set(id, d); this.write(`lists/${c}/${id}`, 'set', d); },
};
const niveau = () => Store.profil.niveau || 'intermediaire';
const NIVEAUX = { decouverte: 'Découverte', intermediaire: 'Intermédiaire', avance: 'Avancé' };

/* ---------- Claude ---------- */
const ERR = {
  not_granted: 'Vous n’avez pas autorisé cette page à utiliser Claude. Rechargez-la pour que la question soit posée de nouveau.',
  sampling_disabled: 'Claude n’est pas disponible pour ce compte.', rate_limited: 'Limite d’utilisation atteinte pour le moment. Réessayez un peu plus tard.',
  session_expired: 'Votre session a expiré : reconnectez-vous à Claude.', refused: 'Claude n’a pas souhaité traiter cette demande. Reformulez-la.',
  invalid_json: 'La réponse est arrivée incomplète. Réessayez.', prompt_too_large: 'Le texte envoyé est trop long.', web_search_unavailable: 'La recherche web n’est pas disponible ici.',
  absent: 'Claude n’est pas joignable ici. Tout le reste de l’application fonctionne sans lui.',
};
const errText = e => ERR[e?.code] || 'La demande n’a pas abouti. Réessayez dans un instant.';
const AI = {
  p: null,
  ready() { return this.p ||= (async () => { const s = window.claude?.use ? await claude.use('sample').catch(() => null) : null; if (!s) return null; const l = await s.limits().catch(() => null); return { s, web: !!l?.webSearch }; })(); },
  async ask(input, { web = false, onText, signal, tier } = {}) {
    const a = await this.ready(); if (!a) throw { code: 'absent' };
    const o = { cache: false }; if (onText) o.onText = onText; if (signal) o.signal = signal; if (tier) o.modelTier = tier; if (web && a.web) o.webSearch = true;
    const r = await a.s(input, o); return { ...r, web: !!(web && a.web), sources: (r.sources || []).filter(x => safeUrl(x.url)) };
  },
};
function parseJSON(t) {
  t = String(t || ''); const f = [...t.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map(m => m[1]);
  const cut = (a, b) => { const i = t.indexOf(a), j = t.lastIndexOf(b); return i >= 0 && j > i ? t.slice(i, j + 1) : ''; };
  const o = t.indexOf('{'), r = t.indexOf('['), tries = [t, ...f.reverse(), ...(r >= 0 && (o < 0 || r < o) ? [cut('[', ']'), cut('{', '}')] : [cut('{', '}'), cut('[', ']')])];
  for (const c of tries) if (c) try { const v = JSON.parse(c); if (v && typeof v === 'object') return v; } catch { /* essai suivant */ }
  return null;
}

const TON = {
  decouverte: 'Niveau « Découverte » : phrases courtes, aucun prérequis, chaque terme technique est défini, beaucoup d’images du quotidien.',
  intermediaire: 'Niveau « Intermédiaire » : lecteur curieux sans formation spécialisée ; les termes techniques sont définis à la première apparition.',
  avance: 'Niveau « Avancé » : lecteur déjà à l’aise ; entre dans les mécanismes, les ordres de grandeur et les débats entre spécialistes.',
};
const REGLES = () => `Tu écris en français pour une application personnelle de culture générale, « Le carnet d’Audrey ». Nous sommes le ${fmt(day(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.
${TON[niveau()]}

Règles impératives :
- Neutralité : n’oriente jamais le lecteur sur le plan politique, idéologique ou personnel. Sur un sujet sensible, expose les arguments des parties avec une place équitable et ne conclus pas à leur place.
- Appuie-toi sur des sources scientifiques, institutionnelles, universitaires ou de presse reconnues, et croise-les. Si elles se contredisent, dis-le et donne les deux versions.
- N’invente rien : ni chiffre, ni citation, ni étude, ni adresse web. Si une information manque ou n’est pas assez fiable, écris-le.
- Donne la date des informations qui vieillissent.
- Signale le statut des affirmations qui le méritent par une étiquette entre crochets placée juste avant la phrase, exactement : [Fait établi] [Estimation] [Hypothèse] [Débattu] [Position]. « Position » sert à l’avis d’un acteur. N’étiquette que les phrases où cela aide.
- Renvoie aux sources par leur numéro entre crochets, par exemple [1] ou [2], selon l’ordre de la liste « sources ».
- Style clair et concret, phrases complètes, pas de remplissage ni de formule d’accroche creuse.`;

const FORMAT_DONNEES = nq => `Termine par une ligne contenant exactement ===DONNEES=== puis un seul objet JSON valide, sans bloc de code :
{"domaine":"un identifiant parmi ${DOMAINES.map(d => d.id).join(', ')}",
"points":["4 ou 5 phrases courtes à retenir"],
"termes":[{"t":"terme","d":"définition en une phrase"}],
"quiz":[${nq} questions variées, parmi ces formes :
 {"type":"qcm","q":"...","choix":["...","...","...","..."],"bonne":0,"exp":"pourquoi c’est juste et pourquoi les autres sont faux"},
 {"type":"vf","q":"affirmation","bonne":true,"exp":"..."},
 {"type":"assoc","q":"consigne","paires":[["gauche","droite"],["...","..."],["...","..."]],"exp":"..."},
 {"type":"ouverte","q":"...","attendu":"éléments attendus"},
 {"type":"reflexion","q":"...","attendu":"arguments attendus de part et d’autre"}],
"cartes":[{"q":"question courte","a":"réponse courte"} — 4 cartes de révision],
"associes":["4 sujets proches ou d’autres domaines, formulés comme des titres"],
"sources":[{"titre":"...","url":"https://...","org":"éditeur ou institution","date":"AAAA-MM-JJ si connue, sinon vide","type":"scientifique | institution | presse | encyclopédie"}]}
Ne cite dans « sources » que des pages réellement trouvées pendant ta recherche, avec leur adresse exacte.`;

const FORMAT_LECON = `Écris en Markdown, entre 900 et 1300 mots, exactement dans cet ordre :
# Titre qui présente clairement le sujet
> Une phrase qui donne envie et dit ce que l’on va comprendre
## Introduction
puis 2 à 4 parties « ## » dont le titre énonce l’idée
## Des exemples concrets
## Chiffres et dates (liste « - **repère** : explication » ; saute cette partie si rien n’est pertinent)
## Ce qui est certain, ce qui est débattu
## Pour aller plus loin
## À retenir (3 à 5 puces)`;

const PROMPTS = {
  lecon: (sujet, dom, extra = '') => `${REGLES()}\n\nCherche sur le web des sources fiables, puis rédige une leçon.\nDomaine : ${DOM[dom]?.nom || 'à déterminer'}.\nSujet : ${sujet}\n${extra}\n\n${FORMAT_LECON}\n\n${FORMAT_DONNEES(5)}`,
  recap: (theme, points) => `${REGLES()}\n\nRédige le septième et dernier jour d’un parcours consacré à « ${theme} » : un récapitulatif général. Relie entre elles les notions vues, corrige les confusions fréquentes et montre la vue d’ensemble. Voici ce qui a été retenu les jours précédents :\n${points || '(les jours précédents n’ont pas été étudiés : couvre l’essentiel du thème)'}\n\n${FORMAT_LECON}\n\n${FORMAT_DONNEES(10)}`,
  chat: (it, md) => `${REGLES()}\n\nTu es le professeur qui accompagne le lecteur sur la fiche ci-dessous. Réponds à ses questions librement : expliquer autrement, définir un terme, comparer, donner des exemples, présenter plusieurs théories, relier à d’autres domaines, ou lui poser une question pour vérifier qu’il a compris. Réponds d’abord à la question, en 80 à 250 mots sauf demande contraire. Reste cohérent avec la fiche ; si tu vois une erreur dans la fiche, dis-le. Indique tes limites et ce qui reste incertain. Pas de titre « # ». N’utilise les numéros [1], [2] que pour les sources de la fiche.\n\nFICHE « ${it.title} »\n${(md || '').slice(0, 14000)}\n\nSOURCES DE LA FICHE\n${(it.sources || []).map((s, i) => `[${i + 1}] ${s.title} — ${s.url}`).join('\n')}`,
  noter: (q, rep) => `Tu corriges avec bienveillance et précision la réponse d’un apprenant, en français.\nQuestion : ${q.q}\nÉléments attendus (repères, non exhaustifs) : ${q.attendu || ''}\nRéponse de l’apprenant : ${rep}\n${q.type === 'reflexion' ? 'C’est une question de réflexion : évalue la qualité du raisonnement et la prise en compte de plusieurs points de vue, jamais l’opinion exprimée.' : ''}\nRéponds uniquement par un objet JSON : {"note":0 à 1 par pas de 0.25,"juste":"ce qui est juste, une ou deux phrases","manque":"ce qui manque ou est inexact, une ou deux phrases","modele":"une réponse modèle en 2 à 4 phrases"}`,
  quiz: (dom, types, n, deja) => `Compose ${n} questions de culture générale en français, ${dom === 'tous' ? 'sur des domaines variés' : 'dans le domaine « ' + DOM[dom].nom + ' »'}.\n${TON[niveau()]}\nTypes demandés : ${types}. N’utilise que des faits solidement établis et stables dans le temps ; aucune question d’opinion, une seule bonne réponse possible. Évite ces questions déjà posées :\n${deja}\n\nRéponds uniquement par un tableau JSON d’objets, avec ces formes :\n{"type":"qcm","domaine":"id","q":"...","choix":["...","...","...","..."],"bonne":0,"exp":"..."}\n{"type":"vf","domaine":"id","q":"...","bonne":false,"exp":"..."}\n{"type":"assoc","domaine":"id","q":"...","paires":[["a","b"],["c","d"],["e","f"],["g","h"]],"exp":"..."}\n{"type":"ouverte","domaine":"id","q":"...","attendu":"..."}\n{"type":"reflexion","domaine":"id","q":"...","attendu":"..."}\nIdentifiants de domaine : ${DOMAINES.map(d => d.id).join(', ')}.`,
  plan: t => `Conçois un parcours de sept jours, en français, pour comprendre en profondeur : « ${t} ». Les jours 1 à 6 vont du général au précis ; le jour 6 traite des recherches en cours, des débats et des idées reçues ; le jour 7 est « ${J7} ». Réponds uniquement par un objet JSON : {"titre":"titre court","domaine":"${DOMAINES.map(d => d.id).join('|')}","jours":["7 titres"]}`,
  bilan: (l, dates) => `${REGLES()}\n\nRédige la synthèse de la semaine d’apprentissage ${dates}, à partir de ces fiches étudiées :\n${l}\n\nEn Markdown, 300 à 450 mots, sans titre « # » :\n## Ce que cette semaine vous a appris\n## Les liens entre ces sujets (relations réelles entre domaines, sans forcer)\n## Les notions à consolider\nN’ajoute aucun fait absent de ces fiches et n’emploie pas de renvois numérotés.`,
};

/* ---------- Lecture des réponses ---------- */
const MARK = /\n\s*=+\s*DONN[ÉE]ES\s*=+\s*/i;
function splitText(t) { // { title, hook, md, tail }
  t = String(t || ''); let tail = '';
  const m = t.match(MARK); if (m) { tail = t.slice(m.index + m[0].length); t = t.slice(0, m.index); }
  else { const i = t.search(/\n```json|\n\{\s*"(domaine|points)"/); if (i > 0) { tail = t.slice(i); t = t.slice(0, i); } t = t.replace(/\n\s*=+[^\n]*$/, ''); }
  const h = t.search(/^# .+/m); if (h < 0) return { title: '', hook: '', md: '', tail };
  t = t.slice(h); const title = t.match(/^# (.+)/)[1].replace(/[*_]/g, '').trim(); t = t.replace(/^# .+\n*/, '');
  let hook = ''; const b = t.match(/^\s*>\s?(.+)\n*/); if (b) { hook = b[1].replace(/\*\*/g, '').trim(); t = t.slice(b[0].length); }
  return { title, hook, md: t.trim(), tail };
}
const str = (v, n = 1200) => typeof v === 'string' ? v.trim().slice(0, n) : typeof v === 'number' ? String(v) : '';
const arr = v => Array.isArray(v) ? v : [];
const domId = v => { const s = slug(v || ''); return DOM[s] ? s : DOMAINES.find(d => slug(d.nom) === s)?.id || null; };
function cleanQuiz(l, cat) {
  return arr(l).map(q => {
    const o = { type: str(q?.type), q: str(q?.q), cat: domId(q?.domaine) || domId(q?.cat) || cat || 'general', exp: str(q?.exp) };
    if (!o.q) return null;
    if (o.type === 'qcm') { o.choix = arr(q.choix).map(c => str(c, 240)).filter(Boolean); o.bonne = Number(q.bonne); return o.choix.length > 1 && o.choix[o.bonne] !== undefined ? o : null; }
    if (o.type === 'vf') { if (typeof q.bonne !== 'boolean') return null; o.bonne = q.bonne; return o; }
    if (o.type === 'assoc') { o.paires = arr(q.paires).filter(p => arr(p).length === 2).map(p => [str(p[0], 120), str(p[1], 160)]).slice(0, 6); return o.paires.length > 1 && new Set(o.paires.map(p => p[1])).size === o.paires.length ? o : null; }
    if (o.type === 'ouverte' || o.type === 'reflexion') { o.attendu = str(q.attendu); return o; }
    return null;
  }).filter(Boolean);
}
const normUrl = u => String(u).replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase();
function cleanSources(l, found = []) {
  const ok = new Set(found.map(f => normUrl(f.url)));
  const out = arr(l).map(s => ({ title: str(s?.titre || s?.title, 220) || host(s?.url), url: safeUrl(s?.url), org: str(s?.org, 90), date: /^\d{4}(-\d\d){0,2}$/.test(s?.date || '') ? s.date : '', type: str(s?.type, 30) })).filter(s => s.url).map(s => ({ ...s, ok: ok.has(normUrl(s.url)) }));
  const have = new Set(out.map(s => normUrl(s.url)));
  for (const f of found) if (!have.has(normUrl(f.url)) && out.length < 14) { have.add(normUrl(f.url)); out.push({ title: str(f.title, 220) || host(f.url), url: f.url, org: host(f.url), date: '', type: '', ok: true, plus: true }); }
  return out;
}

// Markdown réduit : tout est échappé d'abord, puis seuls nos propres éléments sont ajoutés.
const TAGS = { 'Fait établi': 'fait', 'Estimation': 'esti', 'Hypothèse': 'hypo', 'Débattu': 'deba', 'Position': 'posi' };
// Espaces insécables de la typographie française, posées sur le texte affiché
const typo = s => s.replace(/ ([;:!?»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (?=(?:km|m|kg|h|min|°C|millions?|milliards?|euros?)\b|\d{3}\b)/g, '$1\u00a0');
function poserTypo(root) { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const v = typo(n.nodeValue); if (v !== n.nodeValue && n.parentNode?.tagName !== 'TEXTAREA') n.nodeValue = v; } }
function inline(s, nsrc = 0) {
  return esc(s)
    .replace(/\[(Fait établi|Estimation|Hypothèse|Débattu|Position)\]/g, (_, t) => `<span class="tag ${TAGS[t]}">${t}</span>`)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`)
    .replace(/\s*\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g, (m, l) => { const n = l.split(',').map(x => +x).filter(x => x >= 1 && x <= nsrc); return n.length ? n.map(x => `<button class="ref" data-do="source" data-n="${x}" aria-label="Voir la source ${x}">${x}</button>`).join('') : nsrc ? '' : m; })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/`([^`]+)`/g, '<code>$1</code>');
}
function md(t, nsrc = 0) {
  const out = []; let list = null, para = [], tab = null;
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '), nsrc)}</p>`); para = []; } if (list) { out.push(`<${list.k}>${list.i.map(x => `<li>${inline(x, nsrc)}</li>`).join('')}</${list.k}>`); list = null; } if (tab) { const [h, ...r] = tab; out.push(`<div class="scroll"><table><thead><tr>${h.map(c => `<th>${inline(c, nsrc)}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr>${x.map(c => `<td>${inline(c, nsrc)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); tab = null; } };
  let n = 0;
  for (const raw of String(t || '').split('\n')) {
    const l = raw.trim(); let m;
    if (!l) { if (!list) flush(); continue; }
    if ((m = l.match(/^(#{2,4})\s+(.+)/))) { flush(); const k = m[1].length; out.push(`<h${k}${k === 2 ? ` id="p${++n}"` : ''}>${inline(m[2].replace(/[*#]+/g, ''), nsrc)}</h${k}>`); }
    else if (/^(-{3,}|\*{3,})$/.test(l)) flush();
    else if (l[0] === '|' && l.endsWith('|')) { if (!tab) flush(); if (/^\|[\s:|-]+\|$/.test(l)) continue; (tab ||= []).push(l.slice(1, -1).split('|').map(c => c.trim())); }
    else if ((m = l.match(/^([-*•]|\d+[.)])\s+(.+)/))) { const k = /\d/.test(m[1]) ? 'ol' : 'ul'; if (para.length || tab || (list && list.k !== k)) flush(); (list ||= { k, i: [] }).i.push(m[2]); }
    else if ((m = l.match(/^>\s?(.*)/))) { flush(); out.push(`<blockquote>${inline(m[1], nsrc)}</blockquote>`); }
    else { if (list && /^\s{2,}/.test(raw)) list.i[list.i.length - 1] += ' ' + l; else { if (list || tab) flush(); para.push(l); } }
  }
  flush(); return out.join('');
}

let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 5000); }
