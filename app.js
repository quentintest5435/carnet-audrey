// Le carnet d'Audrey : écrans, leçons, journal, frise, jeux, révisions. Tout le contenu est local ; Claude est une option.

const vue = $('#vue'), B = Data.base;
const SEM = Object.fromEntries(B.sem.map((s, i) => [s.id, { ...s, n: i }]));
let R = { v: 'accueil', a: '' }, play = null, rev = null, ligne = null;
let chat = { id: '', turns: [], busy: false, draft: '' }, filtre = { mots: '', pays: '', tri: 'nom', q: '' }, vuAn = null;
const Jobs = new Map(), once = new Set();
const go = h => { if (location.hash.slice(1) === h) render(); else location.hash = h; };
const stamp = () => new Date().toISOString();
const dlocal = iso => iso ? day(new Date(iso)) : '';
const avecClaude = () => !!window.claude?.use;
const items = () => Store.all('items'), lus = () => items().filter(i => i.readAt);

/* ---------- Petits morceaux ---------- */
const I = {
  va: '<path d="M5 12h14M13 6l6 6-6 6"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', non: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>', son: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>',
  stop: '<path d="M7 7h10v10H7z"/>', fav: '<path d="M7 4h10v16l-5-4-5 4z"/>', bas: '<path d="M12 5v14M6 13l6 6 6-6"/>', des: '<path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c2 0 3-1.500 4-3.200M13 10.200c1-1.700 2-3.200 4-3.200h3M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500"/>',
};
const nbf = (v, o) => v.toLocaleString('fr-FR', o).replace(/\u202f/g, '\u00a0');
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const wiki = t => 'https://fr.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_')).replace(/%2C/g, ',').replace(/%3A/g, ':');
const lien = s => typeof s === 'string' ? `<a href="${esc(wiki(s))}" target="_blank" rel="noopener">${esc(s.replace(/'/g, '’'))}</a>` : `<a href="${esc(safeUrl(s.u))}" target="_blank" rel="noopener">${esc(s.t)}</a>`;
const source = l => `<small class="src">${l.length > 1 ? 'Sources' : 'Source'} : ${l.map(s => lien(s) + (typeof s === 'string' ? ', Wikipédia' : '')).join(' ; ')}</small>`;
const vign = (v, cls = '') => { if (!v) return ''; const p = B.planches[v[0]]; return `<span class="vign ${cls}" aria-hidden="true" style="background-image:url(img/${v[0]}-${v[1]}.webp);background-size:${p.c * 100}% ${p.r * 100}%;background-position:${p.c > 1 ? v[2] / (p.c - 1) * 100 : 0}% ${p.r > 1 ? v[3] / (p.r - 1) * 100 : 0}%"></span>`; };
const ini = n => `<span class="vign ini" aria-hidden="true">${esc(n.split(/[\s-]/).filter(x => /^\p{Lu}/u.test(x)).map(x => x[0]).slice(0, 2).join(''))}</span>`;
const sansPt = s => s.replace(/[.\s]+$/, '');
const estFav = k => !!Store.profil.fav?.[k];
const btnFav = k => `<button class="rond" data-do="fav" data-k="${esc(k)}" aria-pressed="${estFav(k)}" aria-label="Garder dans mes favoris">${ico('fav')}</button>`;
const C = d => 'f-' + fam(d).id;
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const ABR = ['Janv.', 'Févr.', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
const jm = d => { const [, m, j] = d.split('-').map(Number); return `${j === 1 ? '1er' : j} ${MOIS[m - 1].toLowerCase()}`; };
const anT = y => y < 0 ? `${-y < 10000 ? -y : nbf(-y)} av. J.-C.` : String(y);
const jourN = () => Math.floor(asDate(day()).getTime() / 864e5);
const points = (id, cls = '') => `<ol class="points ${cls}" aria-label="${plur(nbFaits(id), 'leçon lue', 'leçons lues')} sur 7">${[1, 2, 3, 4, 5, 6, 7].map(n => `<li class="${pas(id, n) ? 'ok' : n === suivante(id) ? 'ici' : ''}"></li>`).join('')}</ol>`;
function hasard(graine) { let a = graine >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const melGraine = (l, g) => { const r = hasard(g); l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

/* ---------- Progression ---------- */
const pas = (id, n) => Store.profil.pas?.[`${id}-${n}`];
const nbFaits = id => [1, 2, 3, 4, 5, 6, 7].filter(n => pas(id, n)).length;
const suivante = id => [1, 2, 3, 4, 5, 6, 7].find(n => !pas(id, n)) || 0;
const fini = id => !suivante(id);
// L'année : 52 semaines de sept jours à partir du premier jour d'ouverture.
function ordre() { const l = arr(Store.profil.ordre).filter(id => SEM[id]), v = new Set(l); return [...l, ...B.sem.map(s => s.id).filter(id => !v.has(id))]; }
const debut = () => Store.profil.debut || day();
const semaineN = () => Math.max(0, Math.floor(daysBetween(debut(), day()) / 7));
const jourX = () => Math.max(0, daysBetween(debut(), day())) % 7 + 1;
const sujetSem = k => SEM[ordre()[k % B.sem.length]];
const courant = () => sujetSem(semaineN());
const rang = id => ordre().indexOf(id);
const luAuj = id => [1, 2, 3, 4, 5, 6, 7].some(n => pas(id, n) === day());
// Sujet d'une semaine passée resté en chemin.
const enRetard = () => { const k = Math.min(semaineN(), B.sem.length); for (let i = 0; i < k; i++) { const s = sujetSem(i); if (!fini(s.id)) return s; } return null; };
function ouvrirAnnee() { // une seule fois, quand les données sont là
  if (!Store.loaded || Store.profil.debut) return;
  const p = { debut: day() }, l = B.sem.map(s => s.id);
  if (Object.keys(Store.profil.pas || {}).length) { const enc = l.filter(id => nbFaits(id) && !fini(id)).sort((a, b) => (b === Store.profil.sujet) - (a === Store.profil.sujet)), fin = l.filter(fini); p.ordre = [...enc, ...l.filter(id => !nbFaits(id)), ...fin]; }
  Store.setDoc('profil', p);
}
const joursActifs = () => new Set([...Object.values(Store.profil.pas || {}), ...lus().map(i => dlocal(i.readAt)), ...Store.all('results').map(r => dlocal(r.at)), ...(Store.profil.rev || []), ...(Store.profil.jl || [])]);
function serie() { const s = joursActifs(); let d = day(), n = 0; if (!s.has(d)) d = addDays(d, -1); while (s.has(d)) { n++; d = addDays(d, -1); } return n; }
function terminerEtape(id, n, nq) {
  const k = `${id}-${n}`, r = { ...(Store.carnet.r || {}) };
  for (let i = 0; i < nq; i++) if (!r[`${k}-${i}`]) r[`${k}-${i}`] = [0, addDays(day(), 1)];
  if (nq) Store.setDoc('carnet', { r });
  if (!pas(id, n)) Store.setDoc('profil', { pas: { ...(Store.profil.pas || {}), [k]: day() }, sujet: id });
}

const PAS = [1, 3, 7, 16, 35, 80, 180];
function dues() {
  const t = day(), out = [];
  for (const [k, [n, d]] of Object.entries(Store.carnet.r || {})) if (d <= t) out.push({ r: k });
  for (const it of lus()) arr(it.cards).forEach(c => { if (c.due && c.due <= t) out.push({ it: it.id, q: c.q, a: c.a, from: it.title }); });
  arr(Store.carnet.cards).forEach(c => { if (c.due <= t) out.push({ it: null, q: c.q, a: c.a, from: 'Question manquée' }); });
  return out;
}
function noteCarte(c, g) { // 0 oublié, 1 hésitant, 2 su
  const suite = n => g === 0 ? 0 : g === 1 ? Math.max(0, n || 0) : Math.min(PAS.length - 1, (n || 0) + 1);
  if (c.r) { const r = { ...Store.carnet.r }, n = suite(r[c.r]?.[0]); r[c.r] = [n, addDays(day(), PAS[n])]; return Store.setDoc('carnet', { r }); }
  const l = c.it ? Store.get('items', c.it)?.cards : Store.carnet.cards; if (!l) return;
  const next = l.map(x => x.q === c.q ? { ...x, n: suite(x.n), due: addDays(day(), PAS[suite(x.n)]) } : x);
  c.it ? Store.patch('items', c.it, { cards: next }) : Store.setDoc('carnet', { cards: next });
}

/* ---------- Écrans ---------- */
const NOMS = { gens: 'Personnalités', faits: 'Peu connu', mots: 'Les mots pour débattre', debats: 'Débats', pays: 'Pays du monde' };
const tete = (t, s) => `<header class="bandeau"><h1>${esc(t)}</h1>${s ? `<p>${esc(s)}</p>` : ''}</header>`;
const fond = s => s.c ? `style="background-image:url(img/c-${s.id}.webp)"` : '';
const couv = s => `<span class="couv" ${fond(s)}></span>`;
const carteSujet = s => `<a class="sujet ${C(s.d)}${s.c ? '' : ' nu'}" href="#semaine-${s.id}">${couv(s)}${fini(s.id) ? `<span class="fini">${ico('ok')}<span class="sr">Terminé</span></span>` : ''}<span class="sujet-t"><small>${esc(nomDom(s.d))}</small><b>${esc(s.t)}</b>${nbFaits(s.id) && !fini(s.id) ? points(s.id) : ''}</span></a>`;
const minutes = (s, n) => n < 7 ? s.e[n - 1][2] + 4 : 10;
const titreL = (s, n) => n < 7 ? s.e[n - 1][0] : s.deb;
const puces = (v, a) => `<nav class="puces scroll" aria-label="Domaines"><a href="#${v}"${a ? '' : ' aria-pressed="true"'}>Tout</a>${FAM.map(f => `<a class="dom f-${f.id}" href="#${v}-${f.id}"${a === f.id ? ' aria-pressed="true"' : ''}>${esc(f.nom)}</a>`).join('')}</nav>`;
const EMPLOI = [['Une semaine, un sujet', 'Sept leçons courtes, une par jour. La dernière est un débat. Au bout d’un an, vous aurez vu 52 sujets.'], ['Un jour, trois pas', 'La leçon, le journal du jour, puis quelques questions. Comptez un quart d’heure.'], ['Un jour manqué ?', 'Rien n’est supprimé : la leçon vous attend et se décale au jour suivant. Si la semaine se termine avant vous, l’accueil vous propose de reprendre le sujet, et toute la suite se décale.'], ['Rien ne se perd', 'Les questions reviennent de plus en plus tard, juste avant l’oubli.']];
const emploi = () => `<ol>${EMPLOI.map(([t, x], i) => `<li><b>${i + 1}</b><div><h3>${t}</h3><p>${x}</p></div></li>`).join('')}</ol>`;

// Le journal d'un jour donné : mêmes contenus chaque année, événements compris.
function journal(d) {
  const md = d.slice(5), [ig, jf, im] = B.cal[md], g = B.gens[ig], f = B.faits[jf], m = B.mots[im], auj = d === day(), o = g.o || [], lu = arr(Store.profil.jl).includes(d), av = Store.profil.av?.[m.m];
  const jour = o[1] === md && o[0] != null ? `naissance un ${jm(d)}, en ${anT(o[0])}` : o[3] === md && o[2] != null ? `mort un ${jm(d)}, en ${anT(o[2])}` : '';
  return `<section class="journal" id="journal"><h2 class="gros">Le journal du ${jm(d)}</h2>
    <nav class="jnav" aria-label="Autres jours"><a href="#journal-${addDays(d, -1)}"><span class="arr">${ico('va')}</span>${auj ? 'Hier' : 'La veille'}</a>${auj ? '' : `<a href="#journal-${day()}">Aujourd’hui</a><a href="#journal-${addDays(d, 1)}">Le lendemain${ico('va')}</a>`}</nav>
    <div class="colonnes">
      <article class="cejour f-histoire"><p class="dom">Ce jour-là</p><h3 class="titre">C’était un ${jm(d)}</h3><div id="ephe" data-d="${d}"><p class="soft">Chargement…</p></div></article>
      <article class="peu ${C(f.d)}">${vign(f.v, 'large')}<div><p class="dom">Peu connu${f.j === md ? `, un ${jm(d)}` : ''}</p><h3>${esc(f.t)}</h3><p>${inline(f.x)}</p>${source(f.s)}<div class="acts"><a href="#faits">Tous les faits peu connus</a>${btnFav('fait:' + f.t)}</div></div></article>
      <article class="quid ${C(g.d)}">${vign(g.v) || ini(g.n)}<div><p class="dom">Personnalité du jour</p><h3>${esc(g.n)}</h3><p class="qui">${esc(g.r)}${jour ? `, ${jour}` : g.a ? `, ${esc(g.a)}` : ''}</p><p class="x">${inline(g.x)}</p>${source(g.s)}<div class="acts"><a href="#gens">Toutes les personnalités</a>${btnFav('gens:' + g.n)}</div></div></article>
      <article class="debattre"><p class="dom ${C(m.d)}">Le mot pour débattre</p><h3>${esc(m.m)}</h3><p class="def">${inline(m.x)}${m.n ? ' ' + inline(m.n) : ''}</p><p class="qu">${esc(m.q[0])}</p>
        <div class="votes" data-m="${esc(m.m)}"><button data-do="vote" data-v="o" aria-pressed="${av === 'o'}">Oui</button><button data-do="vote" data-v="n" aria-pressed="${av === 'n'}">Non</button></div>
        <div class="args" id="args"${av ? '' : ' hidden'}>${arguments_(m, av)}</div>${source(m.s)}<div class="acts"><a href="#mots">Tous les mots</a>${btnFav('mot:' + m.m)}</div></article>
    </div>${auj ? `<div class="finj"><p>${lu ? 'Journal lu. Le prochain paraît demain.' : 'C’est tout pour aujourd’hui.'}</p>${lu ? '' : `<button class="btn" data-do="journalLu">J’ai lu le journal${ico('ok')}</button>`}</div>` : ''}</section>`;
}
const arguments_ = (m, av) => { const o = `<p><b>Pour le oui</b>${inline(m.q[1])}</p>`, n = `<p class="contre"><b>Pour le non</b>${inline(m.q[2])}</p>`; return av === 'n' ? n + o : o + n; };

const V = {
  accueil() {
    const s = courant(), k = semaineN(), x = jourX(), n = suivante(s.id), lue = luAuj(s.id), retard = enRetard(), av = n > x || !n, rat = n && !lue ? x - n : 0, du = dues().length, an = Math.floor(k / B.sem.length);
    const leconOk = lue || av, jl = arr(Store.profil.jl).includes(day()), res = Store.all('results'), defi = res.find(r => r.jeu === 'defi-' + day()), revu = arr(Store.profil.rev).includes(day());
    const faits3 = [leconOk, jl, du ? false : revu || !!defi], ici = faits3.indexOf(false), suiv = sujetSem(k + 1), but = n ? `#etape-${s.id}-${n}` : `#semaine-${s.id}`;
    const P = [
      [`href="${but}"`, n ? (leconOk ? 'La leçon du jour est lue' : `La leçon : ${titreL(s, n).replace(/\s*\?$/, '\u202f?')}`) : 'Le sujet est terminé', n ? (leconOk ? `Prendre de l’avance : ${sansPt(titreL(s, n))}` : `Leçon ${n} sur 7, ${minutes(s, n)} minutes${rat > 0 ? `. ${plur(rat, 'leçon')} à rattraper, à votre rythme` : ''}`) : 'Les sept leçons sont lues'],
      ['href="#journal" data-do="descendre"', 'Le journal du jour', jl ? 'Lu. Le prochain paraît demain' : 'Ce jour-là, un fait peu connu, une personnalité, un mot, 3 minutes'],
      du ? ['href="#revision"', plur(du, 'question') + ' à revoir', 'Ce que vous avez lu ces derniers jours, 2 minutes'] : revu && !defi ? ['href="#jeux"', 'Les questions sont revues', 'Envie de jouer ? Le défi du jour vous attend'] : ['href="#jeux" data-do="defi"', 'Le défi du jour', defi ? `C’est fait : ${defi.p} sur ${defi.t}` : 'Dix questions sur tous les domaines, 2 minutes'],
    ];
    return `<div class="bande"><span>${fmt(day(), { weekday: 'long', day: 'numeric', month: 'long' })}</span><span>Semaine ${k % B.sem.length + 1}<i class="gd"> sur ${B.sem.length}</i>, jour ${x}</span></div>
    ${Store.late ? '<p class="avis emploi">Vos données n’arrivent pas encore. La page se mettra à jour toute seule.</p>' : ''}
    <div class="aujour"><a class="une${s.c ? '' : ' sansphoto'}" href="${but}">
      <div class="corps" ${fond(s)}>${s.c ? '' : `<span class="mot-num" aria-hidden="true">${k % B.sem.length + 1}</span>`}<p>Le sujet de la semaine</p><h1>${esc(s.t)}</h1><p class="sous">${esc(s.s)}</p>${points(s.id)}</div>
      <div class="ouvre"><div><b>${!n ? 'Revoir ce sujet' : nbFaits(s.id) ? 'Continuer' : 'Commencer'}</b><small>${n ? `Leçon ${n} : ${esc(titreL(s, n))}` : 'Les sept leçons sont lues'}</small></div><span class="fl">${ico('va')}</span></div></a>
    <section class="prog" aria-label="Programme"><h2>Le programme du jour</h2><ol class="pas-jour">${P.map(([h, t, d], i) => `<li class="${faits3[i] ? 'ok' : i === ici ? 'ici' : ''}"><a ${h}><span class="n">${faits3[i] ? ico('ok') : i + 1}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span>${ico('va')}</a></li>`).join('')}</ol>
      <p class="acts"><a href="#semaine-${s.id}">Toute la semaine</a><a href="#sujets-annee">Toute l’année</a></p>
      ${ici < 0 ? '<p class="bravo">Votre journée est faite. À demain.</p>' : ''}</section></div>
    ${an && !retard ? `<section class="emploi"><h2>Une année est passée</h2><p>Vous pouvez recommencer le programme : les sujets changent d’ordre, vos avis et vos révisions restent.</p><button class="btn" data-do="nouvelAn">Commencer une nouvelle année</button></section>` : retard && !Store.profil.sauter?.includes(retard.id) ? `<section class="emploi ${C(retard.d)}"><h2>« ${esc(retard.t)} » n’est pas terminé</h2><p>Il reste ${plur(7 - nbFaits(retard.id), 'leçon')}. Vous pouvez les lire quand vous voulez, ou en refaire le sujet de cette semaine : la suite du programme se décale.</p><p class="acts"><button class="btn" data-do="reprendre" data-id="${retard.id}">Le reprendre cette semaine</button><button class="btn clair" data-do="sauter" data-id="${retard.id}">Continuer sans</button></p></section>` : ''}
    ${Store.profil.vu ? '' : `<section class="emploi" id="emploi"><h2>Comment ça marche</h2>${emploi()}<button class="btn" data-do="vuEmploi">J’ai compris</button></section>`}
    ${journal(day())}
    <section class="journal suitej"><div class="apres"><a class="${C(suiv.d)}" href="#semaine-${suiv.id}">${couv(suiv)}<span><small>La semaine prochaine</small><b>${esc(suiv.t)}</b></span></a><a class="fr-lien" href="#frise"><span class="couv ruban-mini" aria-hidden="true">${ERES.map(e => `<i class="e-${e.id}"></i>`).join('')}</span><span><small>La frise</small><b>Du Big Bang à 2026, année par année</b></span></a></div></section>`;
  },
  journal(a) { const d = /^\d{4}-\d\d-\d\d$/.test(a) && a <= day() && !isNaN(asDate(a)) ? a : day(); return `<div class="bande"><span>${fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span></div>${journal(d)}`; },
  semaine(a) {
    const s = SEM[a] || courant(), act = suivante(s.id), cur = courant().id === s.id, k = semaineN(), r = rang(s.id), d0 = addDays(debut(), Math.floor(k / B.sem.length) * B.sem.length * 7 + r * 7), quand = cur ? 'Le sujet de cette semaine' : d0 > day() ? `Prévu la semaine du ${fmt(d0, { day: 'numeric', month: 'long' })}` : nomDom(s.d);
    return `<header class="bandeau ${s.c ? 'photo-c' : ''}" ${fond(s)}><p class="haut">${quand}</p><h1>${esc(s.t)}</h1><p>${esc(s.s)}</p></header>
    <section class="page"><p class="intro">${inline(s.i)}</p>
      <ol class="chemin">${[1, 2, 3, 4, 5, 6, 7].map(n => { const e = s.e[n - 1], ok = pas(s.id, n); return `<li class="${ok ? 'ok' : n === act ? 'ici' : ''}"><a href="#etape-${s.id}-${n}"><span class="num">${ok ? ico('ok') : n}</span><span><b>${n < 7 ? esc(e[0]) : 'Le débat et le bilan'}</b><small>${n < 7 ? esc(e[1]) : esc(s.deb)}</small><small class="min">${ok ? 'Lue le ' + fmt(ok, { day: 'numeric', month: 'long' }) : `${cur ? `${fmt(addDays(d0, n - 1), { weekday: 'long' }).replace(/^./, c => c.toUpperCase())}, ` : ''}${minutes(s, n)} min`}</small></span></a></li>`; }).join('')}</ol>
      <div class="acts">${act ? `<a class="btn" href="#etape-${s.id}-${act}">${nbFaits(s.id) ? 'Continuer' : 'Commencer'}${ico('va')}</a>` : `<button class="btn" data-do="bilan" data-id="${s.id}">Refaire le bilan</button>`}${!cur && act ? `<button class="btn clair" data-do="choisir" data-id="${s.id}">En faire mon sujet de la semaine</button>` : ''}</div></section>
    ${aussi(s)}`;
  },
  etape(a) {
    const i = a.lastIndexOf('-'), id = a.slice(0, i), n = +a.slice(i + 1), s = SEM[id]; if (!s || !(n > 0 && n < 8)) return V.sujets('');
    const w = Data['s-' + id]; if (!w) { charge('s-' + id).then(() => R.v === 'etape' && R.a === a && render(true), () => { $('#txt') && ($('#txt').innerHTML = '<p class="avis">Le texte n’a pas pu être chargé. Vérifiez la connexion, puis rouvrez la leçon.</p>'); }); return `<article class="lecture"><header class="ouverture"><h1>${esc(n < 7 ? s.e[n - 1][0] : s.deb)}</h1></header><div class="texte" id="txt"><p class="soft">Chargement…</p></div></article>`; }
    const haut = `<p class="rub"><a href="#semaine-${id}">${esc(s.t)}</a>, leçon ${n} sur 7</p>`;
    const outils = `<div class="outils">${'speechSynthesis' in window ? `<button class="outil" data-do="ecouter">${ico('son')}<span>Écouter</span></button>` : ''}<button class="outil" data-do="taille"><span class="sr">Taille du texte : </span>Aa<span>${Store.profil.texte === 'g' ? 'Réduire' : 'Agrandir'}</span></button>${btnFav('etape:' + a)}</div>`;
    if (n === 7) return `<article class="lecture"><header class="ouverture">${haut}<h1>${esc(w.deb.q)}</h1><p class="accroche">Voici les meilleurs arguments de chaque côté. À vous de les peser.</p>${outils}</header>
      <div class="texte"><div class="camps"><section class="pour"><h2>D’un côté</h2>${w.deb.p.map(x => `<h3>${esc(x.t)}</h3><p>${inline(x.d)}</p>`).join('')}</section><section class="contre"><h2>De l’autre</h2>${w.deb.c.map(x => `<h3>${esc(x.t)}</h3><p>${inline(x.d)}</p>`).join('')}</section></div>
      ${w.deb.n.map(x => `<aside class="nuancebloc"><h3>${esc(x.t)}</h3><p>${inline(x.d)}</p></aside>`).join('')}
      <h2>Et vous ?</h2><p>Écrivez votre avis en quelques phrases. Il n’y a pas de bonne réponse, et ce texte reste dans votre carnet.</p><label class="sr" for="avis">Mon avis</label><textarea id="avis" rows="5" data-k="${a}" placeholder="Je pense que… parce que… Mais on peut m’opposer que…">${esc(Store.profil.notes?.[a] || '')}</textarea>
      <h2>Ce qu’il faut garder de ce sujet</h2><ul class="cles">${w.k.map(x => `<li>${inline(x)}</li>`).join('')}</ul></div>
      ${w.src.length ? `<section class="sources"><h2>Sources du sujet</h2><ul>${w.src.map(x => `<li>${lien(x)}, ${esc(x.o)}</li>`).join('')}</ul><p>Chaque leçon indique aussi ses pages de référence.</p></section>` : ''}
      <div class="suite"><button class="btn" data-do="bilan" data-id="${id}">Passer au bilan, 12 questions${ico('va')}</button></div>${blocChat(a)}</article>`;
    const e = w.e[n - 1], cr = e.cr;
    return `<article class="lecture"><header class="ouverture">${haut}<h1>${esc(e.t)}</h1><p class="accroche">${inline(e.a)}</p>${outils}</header>
      ${e.img ? `<figure class="photo"><img src="img/${a}.webp" alt="${esc(cr[0])}" width="${cr[4]}" height="${cr[5]}"><figcaption>${esc(cr[0])}. <a href="${esc(safeUrl(cr[3]))}" target="_blank" rel="noopener">${esc(cr[1])}, ${esc(cr[2])}</a></figcaption></figure>` : ''}
      <div class="texte" id="txt">${e.x.map(t => t.startsWith('## ') ? `<h2>${inline(t.slice(3))}</h2>` : `<p>${inline(t)}</p>`).join('')}
      <aside class="reperes"><h2>Repères</h2><dl>${e.r.map(([k, v]) => `<div><dt>${inline(k)}</dt><dd>${inline(v)}</dd></div>`).join('')}</dl></aside>
      <aside class="insolite"><h2>Le saviez-vous ?</h2><p>${inline(e.i)}</p></aside>
      <section class="loin"><h2>Aller plus loin</h2>${e.p.map(t => t.startsWith('## ') ? `<h3>${inline(t.slice(3))}</h3>` : `<p>${inline(t)}</p>`).join('')}</section>
      ${e.w ? `<aside class="parler"><h2>Pour en parler</h2><p>${inline(e.w)}</p></aside>` : ''}</div>
      <details class="sources"><summary>Sources et pages de référence</summary><ul>${e.s.map(x => `<li>${lien(x)}, Wikipédia</li>`).join('')}${w.src.map(x => `<li>${lien(x)}, ${esc(x.o)}</li>`).join('')}</ul></details>
      <div class="suite"><button class="btn" data-do="questions" data-id="${id}" data-n="${n}">Passer aux questions${ico('va')}</button>${pas(id, n) ? `<a class="btn clair" href="#etape-${id}-${n + 1}">Leçon suivante</a>` : ''}</div>${blocChat(a)}</article>`;
  },
  sujets(a) {
    const f = FAM.find(x => x.id === a), an = a === 'annee', k = semaineN() % B.sem.length;
    const onglets = `<nav class="onglets" aria-label="Classement"><a href="#sujets"${an ? '' : ' aria-current="page"'}>Par domaine</a><a href="#sujets-annee"${an ? ' aria-current="page"' : ''}>Mon année</a></nav>`;
    const creer = avecClaude() ? '<div class="option"><h2>Un sujet manque ?</h2><p>Claude peut en préparer un pour vous, en sept leçons, sources à l’appui.</p><a class="btn" href="#creer">Créer un sujet</a></div>' : '';
    if (an) return `<header class="fr-tete"><h1>Mon année</h1><p>${B.sem.length} semaines, un sujet par semaine, un domaine différent à chaque fois.</p></header><section class="page large sanshaut">${onglets}
      <ol class="annee">${ordre().map((id, i) => { const s = SEM[id], d = addDays(debut(), i * 7); return `<li><a class="${C(s.d)}${i === k ? ' auj' : ''}${fini(id) ? ' passe' : ''}" href="#semaine-${id}"${i === k ? ' aria-current="date"' : ''} title="Semaine du ${fmt(d, { day: 'numeric', month: 'long', year: 'numeric' })}"><b>${i + 1}</b><span>${esc(s.t)}</span>${fini(id) ? ico('ok') : ''}</a></li>`; }).join('')}</ol>
      <p class="legende">${FAM.map(x => `<span class="dom f-${x.id}">${x.nom}</span>`).join('')}</p>
      <p class="soft">Pour avancer un sujet, ouvrez-le et choisissez « En faire mon sujet de la semaine ».</p></section>`;
    return `<header class="fr-tete"><h1>Tous les sujets</h1><p>${B.sem.length} sujets dans huit domaines. Chaque domaine garde toujours la même couleur.</p></header><section class="page large sanshaut" style="padding-bottom:18px">${onglets}</section>
    <div class="colle"><nav class="puces scroll" aria-label="Domaines">${FAM.map(x => `<button class="dom f-${x.id}" data-do="famille" data-id="${x.id}">${esc(x.nom)}</button>`).join('')}</nav></div>
    <section class="page large sanshaut">${FAM.map(x => { const l = B.sem.filter(s => fam(s.d) === x).map(s => SEM[s.id]), c = L => L.filter(y => fam(y.d) === x).length; return `<section class="famille f-${x.id}" id="fam-${x.id}"><h2>${esc(x.nom)}</h2><p class="soft">${plur(l.length, 'sujet')}. Et aussi : <a href="#gens-${x.id}">${plur(c(B.gens), 'personnalité')}</a>, <a href="#faits-${x.id}">${plur(c(B.faits), 'fait peu connu', 'faits peu connus')}</a>, <a href="#mots-${x.id}">${plur(c(B.mots), 'mot')}</a></p><div class="kiosque">${l.map(carteSujet).join('')}</div></section>`; }).join('')}
      <h2 class="gros" style="margin-top:64px">À feuilleter</h2>${aFeuilleter()}${mesThemes()}${creer}</section>`;
  },
  gens(a) {
    const l = B.gens.filter(x => !a || fam(x.d).id === a);
    return `${tete(NOMS.gens, 'Qui ils sont, ce qu’ils ont fait, et pourquoi on en parle encore. Une nouvelle chaque jour dans le journal.')}<div class="colle">${puces('gens', a)}</div>
    <section class="page large"><ul class="galerie">${l.map(x => `<li class="${C(x.d)}"><button data-do="gens" data-n="${esc(x.n)}">${vign(x.v) || ini(x.n)}<b>${esc(x.n)}</b><small>${esc(x.r)}</small></button></li>`).join('')}</ul><p class="acts"><button class="btn" data-do="jeu" data-j="qui">Jouer à « Qui suis-je ? »</button></p></section>`;
  },
  faits(a) {
    const l = melGraine(B.faits.filter(x => !a || fam(x.d).id === a), jourN()), v = l.slice(0, filtre.nf || 48);
    return `${tete(NOMS.faits, 'Des choses vraies que presque personne ne sait, et que l’on a envie de raconter.')}<div class="colle">${puces('faits', a)}</div><section class="page large"><div class="faits">${v.map(x => `<article class="${C(x.d)}">${vign(x.v, 'large')}<div><p class="dom">${esc(nomDom(x.d))}</p><h2>${esc(x.t)}</h2><p>${inline(x.x)}</p>${source(x.s)}</div>${btnFav('fait:' + x.t)}</article>`).join('')}</div>${l.length > v.length ? `<p class="acts"><button class="btn" data-do="plusFaits">En lire d’autres</button><span class="soft">${v.length} sur ${l.length}</span></p>` : ''}</section>`;
  },
  mots(a) {
    const l = B.mots.filter(x => !a || fam(x.d).id === a).sort((x, y) => x.m.localeCompare(y.m, 'fr')), q = slug(filtre.mots);
    return `${tete(NOMS.mots, 'Une définition claire, puis une question avec un argument de chaque côté.')}<div class="colle">${puces('mots', a)}</div><section class="page"><label class="sr" for="fm">Filtrer</label><input id="fm" type="search" data-f="mots" value="${esc(filtre.mots)}" placeholder="Filtrer les ${l.length} mots" autocomplete="off"><dl class="mots">${l.map(x => { const z = slug(x.m + ' ' + x.x).slice(0, 400); return `<div class="${C(x.d)}"${q && !z.includes(q) ? ' hidden' : ''} data-s="${z}"><dt>${esc(x.m)}</dt><dd>${inline(x.x)}${x.n ? ` ${inline(x.n)}` : ''}</dd><dd><details class="deb"><summary>${esc(x.q[0])}</summary><p><b>Pour le oui</b>${inline(x.q[1])}</p><p><b>Pour le non</b>${inline(x.q[2])}</p></details></dd></div>`; }).join('')}</dl><p class="acts"><button class="btn" data-do="jeu" data-j="mot">Jouer au « mot juste »</button></p></section>`;
  },
  debats() { return `${tete(NOMS.debats, 'Une question par sujet, les meilleurs arguments de chaque côté, sans conclusion imposée.')}<section class="page"><ul class="lignes">${B.sem.map(s => `<li><a href="#etape-${s.id}-7"><span class="dom ${C(s.d)}">${esc(s.t)}</span><b>${esc(s.deb)}</b>${Store.profil.notes?.[s.id + '-7'] ? '<small>Votre avis est noté</small>' : ''}</a></li>`).join('')}</ul></section>`; },
  pays() {
    const regs = [...new Set(B.pays.map(p => p.r))].sort((a, b) => a.localeCompare(b, 'fr')), f = filtre.pays, tri = filtre.tri, l = B.pays.filter(p => !f || p.r === f).sort((a, b) => tri === 'nom' ? a.n.localeCompare(b.n, 'fr') : (b[tri] ?? -1) - (a[tri] ?? -1)), nb = v => v == null ? 'n. d.' : nbf(Math.round(v)), pop = v => v == null ? 'n. d.' : v >= 1e9 ? nbf((v / 1e9), { maximumFractionDigits: 2 }) + ' Md' : v >= 1e6 ? nbf((v / 1e6), { maximumFractionDigits: 1 }) + ' M' : nb(v);
    return `${tete(NOMS.pays, 'Capitale, population, richesse par habitant et espérance de vie, selon la Banque mondiale.')}<section class="page large"><p class="filtre"><label for="fr">Région</label><select id="fr" data-f="pays"><option value="">Toutes</option>${regs.map(r => `<option${r === f ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select><label for="ft">Classer par</label><select id="ft" data-f="tri">${[['nom', 'Nom'], ['pop', 'Population'], ['pib', 'PIB par habitant'], ['vie', 'Espérance de vie'], ['sup', 'Superficie']].map(([v, t]) => `<option value="${v}"${v === tri ? ' selected' : ''}>${t}</option>`).join('')}</select></p>
    <ul class="pays">${l.map((p, i) => `<li><span class="rang">${tri === 'nom' ? '' : i + 1}</span><span class="pn"><b>${esc(p.n)}</b><small>${esc(p.c || 'Capitale non indiquée')}</small></span><span><b>${pop(p.pop)}</b><small>habitants</small></span><span><b>${p.pib == null ? 'n. d.' : nb(p.pib) + ' $'}</b><small>PIB par hab.</small></span><span><b>${p.vie == null ? 'n. d.' : nbf(p.vie, { maximumFractionDigits: 1 }) + ' ans'}</b><small>espérance de vie</small></span><span><b>${nb(p.sup)}</b><small>km²</small></span></li>`).join('')}</ul>
    <p class="acts"><button class="btn" data-do="jeu" data-j="capitales">Jouer aux capitales</button></p><p class="soft">Source : <a href="https://data.worldbank.org/" target="_blank" rel="noopener">Banque mondiale, données ouvertes</a> (CC BY 4.0), dernières valeurs publiées entre 2018 et 2025. Le PIB est en dollars courants. Le Vatican et Taïwan ne figurent pas dans ces données. Cette liste ne prend pas position sur les frontières contestées.</p></section>`;
  },
  frise(a) {
    const F = Data.frise; if (!F) { charge('frise').then(() => R.v === 'frise' && render(true), () => { if (R.v === 'frise') $('#fr-att').textContent = 'La frise n’a pas pu être chargée. Vérifiez la connexion, puis rouvrez-la.'; }); return `<header class="fr-tete"><h1>La frise</h1><p id="fr-att">Chargement…</p></header>`; }
    if (/^-?\d+$/.test(a)) return ecranAn(+a);
    const e = ERES.find(x => x.id === a); return e ? ecranEre(e) : ecranFrise();
  },
  chercher() { return `${tete('Chercher', 'Dans les sujets, la frise, les personnalités, les faits, les mots et les pays.')}<section class="page"><form id="find" class="cherche" role="search"><label class="sr" for="q">Chercher</label><input id="q" type="search" value="${esc(filtre.q)}" placeholder="Napoléon, inflation, Pérou, 1969…" autocomplete="off" enterkeyhint="search"></form><div id="res">${resultats()}</div></section>`; },
  aide() { return `${tete('Comment ça marche', 'Un peu de culture chaque jour, pendant un an.')}<section class="page"><div class="emploi seul">${emploi()}</div>
    <h2>Les cinq rubriques</h2><ul class="lignes">${[['accueil', 'Le journal', 'Le sujet de la semaine, le programme du jour et le journal. C’est la seule page à ouvrir chaque matin.'], ['sujets', 'Sujets', 'Tous les sujets classés par domaine, et votre année semaine par semaine.'], ['frise', 'Frise', 'Touchez une époque pour vous rapprocher, puis une année pour voir ses événements, date par date.'], ['jeux', 'Jeux', 'Six jeux et le défi du jour, pour vérifier ce qui reste.'], ['carnet', 'Mon carnet', 'Votre progression, vos favoris et vos avis.']].map(([h, t, x]) => `<li><a href="#${h}"><b>${t}</b><small>${x}</small></a></li>`).join('')}</ul>
    <h2>Les couleurs</h2><p class="legende">${FAM.map(x => `<span class="dom f-${x.id}">${x.nom}</span>`).join('')}</p><p class="soft">Une couleur par domaine, la même partout. L’œil finit par la reconnaître avant de lire.</p></section>`; },
  jeux() {
    const du = dues().length, best = j => { const l = Store.all('results').filter(r => r.jeu === j); return l.length ? `Votre record : ${Math.max(...l.map(r => r.p))} sur ${l[0].t}` : ''; }, k = 'defi-' + day(), defi = Store.all('results').find(r => r.jeu === k);
    const J = [['frise', 'Avant ou après ?', 'Placez huit événements au bon endroit dans le temps.', 'histoire', '#jeu-frise'], ['qui', 'Qui suis-je ?', 'Un indice, quatre noms.', 'arts'], ['capitales', 'Capitales', 'Dix pays, dix capitales.', 'terre'], ['vf', 'Vrai ou faux', 'Dix affirmations, parfois trompeuses.', 'vie'], ['mot', 'Le mot juste', 'Une définition, quatre mots.', 'idees'], ['eclair', 'Mes sujets', 'Dix questions sur ce que vous avez déjà lu.', 'corps']];
    return `${tete('Jeux', 'Pour vérifier ce qui reste, sans chronomètre.')}<section class="page large"><div class="defi"><div><h2>Le défi du jour</h2><p>${defi ? `C’est fait : ${defi.p} sur ${defi.t}. Un nouveau vous attend demain.` : 'Dix questions sur tous les domaines, les mêmes toute la journée.'}</p></div><button class="btn blanc" data-do="jeu" data-j="defi">${defi ? 'Le refaire' : 'Relever le défi'}</button></div>
    <ul class="jeux">${J.map(([j, t, d, f, h]) => `<li class="f-${f}">${h ? `<a href="${h}">` : `<button data-do="jeu" data-j="${j}">`}<b>${t}</b><span>${d}</span><small>${best(j)}</small>${h ? '</a>' : '</button>'}</li>`).join('')}</ul>
    <div class="option"><h2>Réviser</h2><p>${du ? `${plur(du, 'question')} ${du > 1 ? 'sont prêtes' : 'est prête'} à revenir.` : 'Rien à revoir aujourd’hui.'}</p>${du ? '<a class="btn" href="#revision">Commencer</a>' : ''}</div></section>`;
  },
  partie() {
    if (!play) return V.jeux();
    if (play.fin) return finPartie();
    const q = play.qs[play.i], r = play.rep[play.i], n = play.qs.length;
    const opts = q.k === 'v' ? [['Vrai', true], ['Faux', false]] : q.ord.map(i => [q.c[i], i]);
    return `<section class="partie"><div class="barre"><button class="rond" data-do="quitter" aria-label="Quitter">${ico('non')}</button><span class="jauge" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${play.i}"><i style="width:${(play.i + (r ? 1 : 0)) / n * 100}%"></i></span><span>${play.i + 1} / ${n}</span></div>
      <div class="qzone">${q.d ? `<p class="dom ${C(q.d)}">${esc(nomDom(q.d))}</p>` : ''}<h1>${inline(q.q)}</h1><div class="choix ${q.k === 'v' ? 'deux' : ''}">${opts.map(([t, v], i) => `<button data-do="rep" data-v="${v}" ${r ? 'disabled' : ''} class="${!r ? '' : v === q.b ? 'bon' : v === r.v ? 'mauvais' : 'terne'}"><span class="lettre">${r && v === q.b ? ico('ok') : r && v === r.v ? ico('non') : 'ABCD'[i]}</span>${esc(t)}</button>`).join('')}</div></div>
      ${r ? `<div class="verdict ${r.ok ? 'oui' : 'non'}" role="status"><div><h2>${r.ok ? ['Exact', 'Bien vu', 'Oui', 'C’est ça'][play.i % 4] : q.k === 'v' ? `C’est ${q.b ? 'vrai' : 'faux'}` : `Réponse : ${esc(sansPt(q.c[q.b]))}`}</h2><p>${inline(q.e)}</p><button class="btn" id="suite" data-do="suivant">${play.i + 1 < n ? 'Continuer' : 'Voir le résultat'}</button></div></div>` : ''}</section>`;
  },
  jeu(a) { return a === 'frise' ? ecranLigne() : V.jeux(); },
  revision() {
    if (!Data.quiz) { charge('quiz').then(() => R.v === 'revision' && render()); return '<section class="partie"><p class="soft">Chargement…</p></section>'; }
    if (!rev) { const Q = parId(); rev = { l: mix(dues().map(c => c.r ? (Q[c.r] ? { ...c, ...enCarte(Q[c.r]) } : null) : c).filter(Boolean)).slice(0, 20), i: 0, vu: false, su: 0 }; }
    const c = rev.l[rev.i], n = rev.l.length;
    if (!c) return `<section class="partie fin"><h1>${n ? 'Révision terminée' : 'Rien à revoir'}</h1><p>${n ? `${rev.su} ${rev.su > 1 ? 'réponses sues' : 'réponse sue'} sur ${n}. Le reste reviendra dès demain.` : 'Terminez une leçon : ses questions reviendront demain, puis à trois jours, une semaine, et ainsi de suite.'}</p><div class="acts">${dues().length ? '<button class="btn" data-do="revSuite">Continuer</button>' : ''}<a class="btn clair" href="#accueil">Retour à l’accueil</a></div></section>`;
    return `<section class="partie"><div class="barre"><a class="rond" href="#jeux" aria-label="Quitter">${ico('non')}</a><span class="jauge"><i style="width:${rev.i / n * 100}%"></i></span><span>${rev.i + 1} / ${n}</span></div><div class="qzone"><p class="rub">${esc(c.from || '')}</p><h1>${inline(c.q)}</h1>${rev.vu ? `<div class="reponse"><p>${inline(c.a)}</p>${c.e ? `<p class="soft">${inline(c.e)}</p>` : ''}</div><p>Le saviez-vous ?</p><div class="notes"><button data-do="note" data-g="0">Oublié<small>demain</small></button><button data-do="note" data-g="1">Hésitant<small>bientôt</small></button><button data-do="note" data-g="2">Je savais<small>plus tard</small></button></div>` : '<button class="btn" data-do="voir">Voir la réponse</button>'}</div></section>`;
  },
  carnet() {
    const p = Store.profil, et = Object.keys(p.pas || {}).length, res = Store.all('results'), ok = res.reduce((a, r) => a + (r.p || 0), 0), tot = res.reduce((a, r) => a + (r.t || 0), 0), act = joursActifs(), s = serie(), fin = B.sem.filter(x => fini(x.id)), enc = B.sem.filter(x => nbFaits(x.id) && !fini(x.id)), favs = Object.keys(p.fav || {}).filter(k => p.fav[k]), notes = Object.entries(p.notes || {}).filter(([, t]) => t.trim());
    const fiches = items().filter(i => i.kind !== 'actu').sort((a, b) => String(b.createdAt).localeCompare(a.createdAt)), jours = Array.from({ length: 28 }, (_, i) => addDays(day(), i - 27));
    return `${tete('Mon carnet', s ? `${plur(s, 'jour')} de suite.` : 'Votre première leçon ouvrira ce carnet.')}<section class="page large">
      <p class="acts" style="margin:0 0 30px"><a class="btn clair" href="#aide">Comment ça marche</a><a class="btn clair" href="#sujets-annee">Mon année</a></p><div class="bilans"><p><b>${et}</b>${et > 1 ? 'leçons lues' : 'leçon lue'}</p><p><b>${fin.length}</b>${fin.length > 1 ? 'sujets terminés' : 'sujet terminé'}</p><p><b>${tot ? Math.round(ok / tot * 100) + ' %' : '0'}</b>de bonnes réponses</p><p><b>${Object.keys(Store.carnet.r || {}).length + arr(Store.carnet.cards).length}</b>questions en mémoire</p></div>
      <div class="mois" role="img" aria-label="${jours.filter(d => act.has(d)).length} jours actifs sur les 28 derniers">${jours.map(d => `<i class="${act.has(d) ? 'ok' : ''}${d === day() ? ' auj' : ''}" title="${fmt(d, { day: 'numeric', month: 'long' })}"></i>`).join('')}</div><p class="soft">Vos 28 derniers jours.</p>
      ${enc.length || fin.length ? `<h2>Mes sujets</h2><div class="rayon">${[...enc, ...fin].map(x => carteSujet(SEM[x.id])).join('')}</div>` : ''}
      <h2>Mes favoris</h2>${favs.length ? `<ul class="lignes">${favs.map(ligneFav).join('')}</ul>` : '<p class="soft">Touchez le marque-page d’une leçon, d’un fait ou d’un mot pour le retrouver ici.</p>'}
      ${notes.length ? `<h2>Mes avis</h2><ul class="lignes">${notes.map(([k, t]) => `<li><a href="#etape-${k}"><b>${esc(SEM[k.slice(0, -2)]?.deb || '')}</b><small>${esc(t.slice(0, 180))}${t.length > 180 ? '…' : ''}</small></a></li>`).join('')}</ul>` : ''}
      ${mesThemes()}${fiches.length ? `<h2>Fiches écrites avec Claude</h2><ul class="lignes">${fiches.slice(0, 40).map(i => `<li><a href="#lire-${i.id}"><b>${esc(i.title)}</b><small>${fmt(i.date)}${i.readAt ? ', lue' : ''}</small></a></li>`).join('')}</ul>` : ''}
      <h2>Réglages</h2><div class="reglages"><p><span>Semaine ${semaineN() % B.sem.length + 1}, commencée le ${fmt(addDays(debut(), semaineN() * 7), { day: 'numeric', month: 'long' })}</span><button class="btn clair" data-do="aujourdhui">La faire commencer aujourd’hui</button></p>${p.ordre ? '<p><span>L’ordre des sujets a été modifié</span><button class="btn clair" data-do="ordreOrigine">Reprendre l’ordre d’origine</button></p>' : ''}<p><label for="rt">Taille du texte des leçons</label><select id="rt" data-r="texte"><option value="n">Normale</option><option value="g"${p.texte === 'g' ? ' selected' : ''}>Grande</option></select></p>${avecClaude() ? `<p><label for="rn">Niveau des fiches de Claude</label><select id="rn" data-r="niveau">${Object.entries(NIVEAUX).map(([k, v]) => `<option value="${k}"${niveau() === k ? ' selected' : ''}>${v}</option>`).join('')}</select></p>` : ''}</div>
      <p class="acts"><button class="btn clair" data-do="exporter">Copier ma progression</button><button class="btn clair" data-do="importer">Reprendre une progression</button><button class="btn clair" data-do="effacer">Repartir de zéro</button></p>
      <h2>À propos</h2><div class="apropos"><p>Les textes, les jeux et la frise sont écrits d’avance : l’application n’a besoin ni d’actualités, ni de Claude pour fonctionner.${avecClaude() ? ' Claude n’intervient que si vous lui posez une question ou lui demandez un nouveau sujet.' : ''}</p><p>Les leçons ont été rédigées avec une intelligence artificielle, à partir des pages citées en bas de chaque texte. Les dates et les chiffres ont été comparés à ces pages. Une erreur reste possible : en cas de doute, ouvrez la source.</p><p>Votre progression est enregistrée ${Store.mode === 'compte' ? 'dans votre compte, et vous suit d’un appareil à l’autre' : 'dans ce navigateur, sur cet appareil'}.</p><p>Textes de référence et éphéméride : Wikipédia (CC BY-SA 4.0). Images : Wikimedia Commons, Smithsonian et Metropolitan Museum of Art, auteur et licence indiqués. Pays : Banque mondiale (CC BY 4.0). Signature : dessinée avec la police Ballet. Autres polices : Gloock, Literata et Schibsted Grotesk (toutes OFL). <a href="#credits">Crédits des images</a></p></div></section>`;
  },
  credits() {
    if (!Data.credits) { charge('credits').then(() => R.v === 'credits' && render(true), () => {}); return tete('Crédits des images') + '<section class="page"><p class="soft">Chargement…</p></section>'; }
    return `${tete('Crédits des images', 'Elles viennent de Wikimedia Commons, des musées du Smithsonian et du Metropolitan Museum of Art. Les couvertures ont été recadrées et recolorées, les autres recadrées ou réduites.')}<section class="page"><ul class="credits">${Data.credits.map(c => `<li>${esc(c[0])} : <a href="${esc(safeUrl(c[3]))}" target="_blank" rel="noopener">${esc(c[1] || 'auteur non indiqué')}</a>, ${esc(c[2])}</li>`).join('')}</ul></section>`;
  },
  creer() {
    return `${tete('Créer un sujet', 'Claude prépare un parcours de sept leçons, puis écrit chaque leçon à la demande.')}<section class="page">${avecClaude() ? `<form id="plan"><label for="pt">De quoi voulez-vous parler ?</label><input id="pt" maxlength="160" placeholder="Les volcans, le jazz, la bourse…" autocomplete="off"><button class="btn">Préparer le parcours</button></form><p class="soft">Chaque leçon demande une à deux minutes d’écriture. Claude cherche des sources sur le web et les indique ; vérifiez celles qui comptent pour vous.</p><div id="plan-etat"></div>` : '<p class="avis">Cette option demande d’ouvrir l’application dans Claude, connecté à votre compte. Tout le reste fonctionne sans.</p>'}${mesThemes()}</section>`;
  },
  theme(a) {
    const t = Store.get('themes', a); if (!t) return V.creer();
    return `${tete(t.title, 'Un parcours préparé avec Claude.')}<section class="page"><ol class="chemin">${t.days.map((j, i) => { const id = j.itemId || `${t.id}-j${i + 1}`, it = Store.get('items', id), jb = Jobs.get(id); return `<li class="${it?.readAt ? 'ok' : ''}"><button data-do="jourTheme" data-t="${t.id}" data-n="${i + 1}"><span class="num">${it?.readAt ? ico('ok') : i + 1}</span><span><b>${esc(it?.title || j.t)}</b><small>${jb?.on ? 'Écriture en cours…' : it ? (it.readAt ? 'Lue' : 'Prête à lire') : 'À écrire par Claude'}</small></span></button></li>`; }).join('')}</ol><p class="acts"><button class="btn clair" data-do="supprTheme" data-id="${t.id}">Supprimer ce sujet</button></p></section>`;
  },
  lire(a) {
    const it = Store.get('items', a), j = Jobs.get(a);
    if (!it && !j) return tete('Fiche introuvable') + `<section class="page"><p>${Store.loaded ? 'Elle a peut-être été supprimée.' : 'Chargement de vos fiches…'}</p><a class="btn" href="#carnet">Mon carnet</a></section>`;
    if (j) return `<article class="lecture"><header class="ouverture"><p class="rub">${j.on ? 'Claude écrit cette leçon' : 'Interrompu'}</p><h1 id="ftitre">${esc(j.topic)}</h1><p class="accroche" id="fhook"></p></header><div class="texte" id="flux">${j.err ? `<p class="avis">${esc(j.err)}</p><button class="btn" data-do="relancer" data-id="${a}">Réessayer</button>` : '<p class="soft">Recherche de sources fiables…</p>'}</div>${j.on ? `<div class="suite"><button class="btn clair" data-do="arreter" data-id="${a}">Arrêter</button></div>` : ''}</article>`;
    return `<article class="lecture"><header class="ouverture"><p class="rub">${it.theme && Store.get('themes', it.theme) ? `<a href="#theme-${it.theme}">${esc(Store.get('themes', it.theme).title)}</a>, leçon ${it.jour}` : 'Fiche écrite avec Claude'}</p><h1>${esc(it.title)}</h1><p class="accroche">${esc(it.hook || '')}</p></header><div class="texte" id="corps"><p class="soft">Chargement…</p></div>${blocChat(a)}</article>`;
  },
};
Object.assign(V, { actu: () => V.accueil(), explorer: () => V.sujets(''), programme: () => V.sujets('') });

/* ---------- La frise : époques, années, jours ---------- */
const ERES = [['avant', 'Avant nous', -14e9, -7e6, 'De 13,8 milliards à 7 millions d’années', 'Jusqu’à 7 millions d’années', 'L’Univers, la Terre, puis la vie.'], ['prehistoire', 'Préhistoire', -7e6, -3300, 'De 7 millions d’années à 3300 av. J.-C.', 'Jusqu’à 3300 av. J.-C.', 'Les premiers humains, le feu, l’art, les villages.'], ['antiquite', 'Antiquité', -3300, 476, 'De 3300 av. J.-C. à 476', '3300 av. J.-C. à 476', 'De l’invention de l’écriture à la chute de Rome.'], ['moyenage', 'Moyen Âge', 476, 1492, 'De 476 à 1492', '476 à 1492', 'Mille ans de royaumes, de villes et d’échanges.'], ['modernes', 'Temps modernes', 1492, 1789, 'De 1492 à 1789', '1492 à 1789', 'Les grands voyages, la Renaissance, les Lumières.'], ['revolutions', 'Siècle des révolutions', 1789, 1914, 'De 1789 à 1914', '1789 à 1914', 'Politiques, industrielles et scientifiques.'], ['xx', 'XXe siècle', 1914, 2000, 'De 1914 à 2000', '1914 à 2000', 'Deux guerres mondiales, puis un monde qui accélère.'], ['xxi', 'XXIe siècle', 2000, 2027, 'De 2000 à 2026', '2000 à 2026', 'Notre époque, année par année.']].map(([id, nom, a, b, quand, bref, sous]) => ({ id, nom, a, b, quand, bref, sous }));
const ereDe = y => ERES.find(e => y < e.b) || ERES[7];
const nomEre = e => /^XXI?e/.test(e.nom) ? `<span>${e.nom.replace(/^(XXI?)e/, '$1<sup>e</sup>')}</span>` : e.nom;
const nbAn = y => Data.frise.n[y] || 0;
const court = y => y <= -1e9 ? [nbf(-y / 1e9, { maximumFractionDigits: 1 }), 'milliards d’années'] : y <= -1e6 ? [nbf(-y / 1e6, { maximumFractionDigits: 1 }), -y / 1e6 < 2 ? 'million d’années' : 'millions d’années'] : y < 0 ? [-y < 10000 ? String(-y) : nbf(-y), 'av. J.-C.'] : [String(y), ''];
let ANS; const annees = () => ANS ||= [...new Set([...Data.frise.e.map(x => x.y), ...Object.keys(Data.frise.n).map(Number)])].sort((a, b) => a - b);
const allerA = `<form id="va" class="vers"><label for="vy">Aller à une année</label><input id="vy" inputmode="text" autocomplete="off" placeholder="1789" enterkeyhint="go"><button class="btn">Y aller</button><button type="button" class="btn clair" data-do="auHasard">${ico('des')}Au hasard</button><small class="soft">Avant notre ère, mettez un moins : -44 pour la mort de César.</small></form>`;
function ecranFrise() {
  const F = Data.frise.e;
  return `<header class="fr-tete"><h1>La frise</h1><p>Touchez une époque pour vous rapprocher, puis une année pour voir tout ce qui s’y est passé.</p></header>
  <nav class="ruban" aria-label="Les époques">${ERES.map(e => { const l = F.filter(x => x.y >= e.a && x.y < e.b), k = [l[Math.floor(l.length * .2)], l[Math.floor(l.length * .5)], l[Math.floor(l.length * .85)]]; return `<a class="ere e-${e.id}" href="#frise-${e.id}" data-zoom="${esc(e.nom)}"><span class="im" style="background-image:url(img/e-${e.id}.webp)"></span><span class="tx"><h2>${nomEre(e)}</h2><span class="quand">${e.bref}</span><ul>${k.map(x => `<li><b>${court(x.y)[0]}${x.y <= -1e6 ? (x.y <= -1e9 ? ' milliards' : ' millions') : ''}</b> ${esc(x.t)}</li>`).join('')}</ul></span></a>`; }).join('')}</nav>
  ${allerA}<p class="fr-note soft">${nbf(Object.values(Data.frise.n).reduce((a, b) => a + b, 0) + F.length)} événements datés, dans ${nbf(annees().length)} années. <a href="#jeu-frise">Jouer à « Avant ou après ? »</a></p>`;
}
function ecranEre(e) {
  const F = Data.frise.e, l = annees().filter(y => y >= e.a && y < e.b), par = {}; for (const x of F) (par[x.y] ||= []).push(x);
  const max = Math.max(...l.map(nbAn), 1), H = [16, 118, 64], pas_ = e.b - e.a <= 130 ? 10 : 100, i = ERES.indexOf(e); let g = 0;
  const sauts = e.a < -5000 ? [] : [...new Set(l.map(y => Math.floor(y / pas_) * pas_))].filter(y => pas_ === 10 || e.id !== 'antiquite' || y > -1000 || y % 500 === 0);
  const nomS = y => pas_ === 10 ? `${y}` : y < 0 ? `${-y} av.` : String(y || 'An 1');
  return `<header class="ere-t e-${e.id}"><a class="retourf" href="#frise"><span class="arr">${ico('va')}</span>Toute la frise</a><h1>${nomEre(e)}</h1><p>${e.sous} ${sansPt(e.quand)}.</p></header>
  ${sauts.length ? `<div class="sauts e-${e.id}" role="group" aria-label="Aller à">${sauts.map(y => `<button data-do="saut" data-y="${y}">${nomS(y)}</button>`).join('')}</div>` : ''}
  <div class="regle e-${e.id}" id="regle" tabindex="0" role="group" aria-label="Années de la période">${l.map(y => { const c = nbAn(y), gr = par[y], [b, u] = court(y), vu = y === vuAn ? ' vu' : ''; return gr ? `<a class="an gr${vu}" href="#frise-${y}" data-y="${y}" data-zoom="${b}" style="--h:${H[g++ % 3]}px"><span class="dr">${gr.slice(0, 2).map(x => `<span>${esc(x.t)}</span>`).join('')}</span><span class="bar"></span><b>${b}</b><small>${u || (c ? plur(c, 'date') : '&nbsp;')}</small></a>` : `<a class="an${vu}" href="#frise-${y}" data-y="${y}" data-zoom="${b}" style="--h:${Math.round(8 + 120 * Math.sqrt(c / max))}px" aria-label="${anT(y)}, ${plur(c, 'événement')}"><span class="bar"></span><b>${nbf(Math.abs(y), { useGrouping: false })}</b><small>${y < 0 ? 'av.' : '&nbsp;'}</small></a>`; }).join('')}</div>
  <nav class="fr-suite">${i ? `<a class="btn clair" href="#frise-${ERES[i - 1].id}"><span class="arr">${ico('va')}</span>${nomEre(ERES[i - 1])}</a>` : '<span></span>'}${i < 7 ? `<a class="btn clair" href="#frise-${ERES[i + 1].id}">${nomEre(ERES[i + 1])}${ico('va')}</a>` : ''}</nav>
  ${e.a < -5000 ? '' : `<p class="fr-note soft">Plus la barre est haute, plus l’année compte d’événements datés.</p>`}${allerA}`;
}
const fichierAn = y => { const p = Data.frise.per; let i = 0; while (i + 1 < p.length && p[i + 1] <= y) i++; return 'a-' + i; };
function ecranAn(y) {
  vuAn = y; const e = ereDe(y), L = annees(), i = L.findIndex(x => x >= y), prec = L[(i < 0 ? L.length : i) - 1], suiv = L[i] === y ? L[i + 1] : L[i], gr = Data.frise.e.filter(x => x.y === y), n = nbAn(y);
  const nes = B.gens.filter(g => g.o?.[0] === y), morts = B.gens.filter(g => g.o?.[2] === y), [b, u] = court(y), ev = n ? Data[fichierAn(y)]?.[y] : [];
  if (n && !ev) charge(fichierAn(y)).then(() => R.v === 'frise' && +R.a === y && render(true), () => { const x = $('#jours'); if (x) x.innerHTML = '<p class="avis">Le détail de l’année n’a pas pu être chargé. Vérifiez la connexion, puis rouvrez-la.</p>'; });
  const parM = Array.from({ length: 12 }, (_, m) => (ev || []).filter(x => Math.floor(x[0] / 100) === m + 1)), mx = Math.max(...parM.map(x => x.length), 1);
  const pers = (t, l) => l.length ? `<h2>${t}</h2><div class="nes">${l.map(g => `<button class="${C(g.d)}" data-do="gens" data-n="${esc(g.n)}">${vign(g.v) || ini(g.n)}<span><b>${esc(g.n)}</b><small>${esc(g.r)}</small></span></button>`).join('')}</div>` : '';
  const lien_ = (x, av) => x == null ? '<span></span>' : `<a class="retourf" href="#frise-${x}">${av ? `<span class="arr">${ico('va')}</span>` : ''}${x <= -1e6 ? court(x)[0] + (x <= -1e9 ? ' milliards d’années' : ' millions d’années') : anT(x)}${av ? '' : ico('va')}</a>`;
  return `<header class="an-t e-${e.id}"><div class="nav"><a class="retourf" href="#frise-${e.id}"><span class="arr">${ico('va')}</span>${nomEre(e)}</a></div><h1${u ? ' class="long"' : ''}>${y <= -1e6 ? `Il y a ${b} ${u}` : u ? `${b} ${u}` : b}</h1>
    <p>${n || gr.length ? [gr.length ? plur(gr.length, 'grand repère', 'grands repères') : '', n ? plur(n, 'événement daté', 'événements datés') : '', nes.length + morts.length ? plur(nes.length + morts.length, 'personnalité') : ''].filter(Boolean).join(', ') : 'Aucun événement retenu pour cette année.'}</p><div class="nav">${lien_(prec, 1)}${lien_(suiv, 0)}</div></header>
    ${n ? `<div class="douze e-${e.id}" role="group" aria-label="Les douze mois">${parM.map((x, m) => `<button data-do="mois" data-m="${m + 1}" ${x.length ? '' : 'disabled'} aria-label="${MOIS[m]}, ${plur(x.length, 'événement')}"><i style="--h:${x.length / mx * 72}%"></i><span aria-hidden="true">${innerWidth < 640 ? MOIS[m][0] : ABR[m]}</span></button>`).join('')}</div>` : ''}
    <section class="page e-${e.id}">${gr.length ? `<h2>L’essentiel</h2><div class="grands">${gr.map(x => `<article><h3>${esc(x.t)}</h3><p>${inline(x.x)}</p><small><span class="dom ${C(x.d)}">${esc(nomDom(x.d))}</span></small>${source(x.s)}</article>`).join('')}</div>` : ''}
      ${pers(nes.length > 1 ? 'Ils et elles naissent cette année' : 'Naissance', nes)}${pers(morts.length > 1 ? 'Ils et elles meurent cette année' : 'Mort', morts)}
      ${n ? `<h2>Jour par jour</h2><div class="jours" id="jours">${ev ? parM.map((x, m) => x.length ? `<h3 id="m${m + 1}">${MOIS[m]}</h3><ul>${x.map(([d, t, p]) => `<li><b>${d % 100 || '…'}</b><span>${esc(t)}${p?.length ? `<small>${p.map(lien).join(', ')}</small>` : ''}</span></li>`).join('')}</ul>` : '').join('') + '<small class="src">Source : Wikipédia (CC BY-SA). Ces listes sont reprises telles quelles ; ouvrez la page liée pour vérifier un point.</small>' : '<p class="soft">Chargement…</p>'}</div>` : ''}
      <nav class="acts">${suiv != null ? `<a class="btn" href="#frise-${suiv}">Année suivante${ico('va')}</a>` : ''}<a class="btn clair" href="#frise-${e.id}">Revenir à la frise</a></nav></section>`;
}
// Le zoom : la case touchée grandit jusqu'à remplir l'écran, puis laisse la place.
function zoomer(el, h, t, cls) {
  const z = $('#zoom'); if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || !z.animate) return go(h);
  const r = el.getBoundingClientRect(), a = Math.max(0, r.top), g = Math.max(0, r.left), d = Math.max(0, innerWidth - r.right), b = Math.max(0, innerHeight - r.bottom);
  z.className = cls; z.firstElementChild.textContent = t; z.hidden = false;
  z.firstElementChild.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
  z.animate([{ clipPath: `inset(${a}px ${d}px ${b}px ${g}px round 14px)` }, { clipPath: 'inset(0 0 0 0 round 0)' }], { duration: 380, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' }).onfinish = () => { go(h); const f = z.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 60, fill: 'both' }); f.onfinish = () => { z.hidden = true; z.getAnimations().forEach(x => x.cancel()); }; };
}
const aFeuilleter = () => `<div class="rubriques">${[['gens', `${B.gens.length} femmes et hommes à connaître`, 'arts'], ['faits', `${B.faits.length} faits vrais et surprenants`, 'vie'], ['mots', `${B.mots.length} notions, et une question pour chacune`, 'idees'], ['debats', `${B.sem.length} questions, les deux points de vue`, 'eco'], ['pays', `${B.pays.length} pays : capitale, population, richesse`, 'terre']].map(([h, t, f]) => `<a class="f-${f}" href="#${h}"><b>${NOMS[h]}</b><span>${t}</span></a>`).join('')}</div>`;
const aussi = s => { const l = B.sem.filter(x => x.id !== s.id && fam(x.d) === fam(s.d)).slice(0, 8).map(x => SEM[x.id]); return l.length ? `<section class="page large sanshaut"><h2>Dans le même domaine</h2><div class="rayon">${l.map(carteSujet).join('')}</div></section>` : ''; };

/* ---------- Listes et recherche ---------- */
function ligneFav(k) {
  const i = k.indexOf(':'), t = k.slice(0, i), v = k.slice(i + 1);
  if (t === 'etape') { const [, id, n] = v.match(/^(.+)-(\d)$/) || [], s = SEM[id]; return s ? `<li><a href="#etape-${v}"><b>${esc(+n < 7 ? s.e[n - 1][0] : s.deb)}</b><small>${esc(s.t)}</small></a></li>` : ''; }
  const x = t === 'fait' ? B.faits.find(f => f.t === v) : t === 'mot' ? B.mots.find(m => m.m === v) : t === 'gens' ? B.gens.find(g => g.n === v) : null;
  return x ? `<li>${t === 'gens' ? `<button data-do="gens" data-n="${esc(v)}">` : '<div>'}<b>${esc(v)}</b><small>${inline(x.x)}</small>${t === 'gens' ? '</button>' : '</div>'}${btnFav(k)}</li>` : '';
}
const mesThemes = () => { const l = Store.all('themes').filter(t => arr(t.days).length); return l.length ? `<h2>Mes sujets créés avec Claude</h2><ul class="lignes">${l.map(t => `<li><a href="#theme-${t.id}"><b>${esc(t.title)}</b><small>${plur(t.days.filter((d, i) => Store.get('items', d.itemId || `${t.id}-j${i + 1}`)?.readAt).length, 'leçon lue', 'leçons lues')} sur ${t.days.length}</small></a></li>`).join('')}</ul>` : ''; };
let INDEX; const norme = s => ' ' + String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
function index() {
  if (INDEX && INDEX.f === !!Data.frise) return INDEX;
  const l = [], a = (k, t, x, h, poids, d = '') => l.push({ k, t, x, h, p: poids, nt: norme(t), nx: norme(x + ' ' + d) });
  for (const s of B.sem) { a('Sujet', s.t, s.s, `href="#semaine-${s.id}"`, 5, s.i); s.e.forEach((e, i) => a('Leçon', e[0], `${e[1]} (${s.t})`, `href="#etape-${s.id}-${i + 1}"`, 4)); a('Débat', s.deb, s.t, `href="#etape-${s.id}-7"`, 2); }
  for (const g of B.gens) a('Personnalité', g.n, `${g.r}. ${g.x}`, `data-do="gens" data-n="${esc(g.n)}"`, 5);
  for (const m of B.mots) a('Mot pour débattre', m.m, m.x, `data-do="mot" data-n="${esc(m.m)}"`, 4, `${m.n || ''} ${m.q[0]}`);
  for (const f of B.faits) a('Peu connu', f.t, f.x, '', 2);
  for (const p of B.pays) a('Pays', p.n, `Capitale : ${p.c || 'non indiquée'}. ${p.pop ? nbf(Math.round(p.pop)) + ' habitants.' : ''}`, 'href="#pays"', 4);
  (Data.frise?.e || []).forEach(e => a('Frise', `${e.l} : ${e.t}`, e.x, `href="#frise-${e.y}"`, 3));
  l.f = !!Data.frise; return INDEX = l;
}
function resultats() {
  const q = norme(filtre.q).trim(); if (q.length < 2) return '<p class="soft">Écrivez au moins deux lettres.</p>';
  if (!Data.frise) charge('frise').then(() => R.v === 'chercher' && ($('#res').innerHTML = resultats()));
  const m = q.split(' '), l = index().map(x => { let s = 0; for (const w of m) { const t = x.nt.includes(' ' + w) ? 6 : x.nx.includes(' ' + w) ? 2 : 0; if (!t) return null; s += t; } return { x, s: s + x.p + (x.nt.trim() === q ? 20 : 0) }; }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 40);
  const ia = avecClaude() ? `<div class="option"><h2>${l.length ? 'Vous cherchiez autre chose ?' : 'Rien ici pour l’instant'}</h2><p>Claude peut écrire une fiche sourcée sur « ${esc(filtre.q)} ».</p><button class="btn" data-do="fiche">Écrire cette fiche</button></div>` : '';
  const an = /^-?\d{1,4}$/.test(filtre.q.trim()) && +filtre.q <= 2026 ? +filtre.q : null;
  return (an ? `<p class="acts" style="margin:0 0 10px"><a class="btn" href="#frise-${an}">Ouvrir l’année ${anT(an)}${ico('va')}</a></p>` : '') + (l.length ? `<ul class="lignes">${l.map(({ x }) => `<li>${x.h ? `<${x.h.startsWith('href') ? 'a' : 'button'} ${x.h}>` : '<div>'}<b>${esc(x.t)}</b><small>${esc(x.k)}. ${inline(x.x.length > 230 ? x.x.slice(0, 220) + '…' : x.x)}</small>${x.h ? (x.h.startsWith('href') ? '</a>' : '</button>') : '</div>'}</li>`).join('')}</ul>` : ia ? '' : '<p>Rien ne correspond. Essayez un mot plus court.</p>') + ia;
}
function fichePerso(n) { const g = B.gens.find(x => x.n === n); if (!g) return; ouvrir(`<div class="perso ${C(g.d)}">${vign(g.v) || ini(g.n)}<div><p class="dom">${esc(nomDom(g.d))}</p><h2>${esc(g.n)}</h2><p class="soft">${esc(g.r)}${g.a ? `, ${esc(g.a)}` : ''}</p><p>${inline(g.x)}</p>${source(g.s)}</div></div><div class="acts"><button class="btn" data-do="fermer">Fermer</button>${g.o?.[0] != null ? `<a href="#frise-${g.o[0]}">Voir l’année ${anT(g.o[0])}</a>` : ''}${btnFav('gens:' + g.n)}</div>`); }
function ouvrir(h) { const d = $('#dlg'); d.innerHTML = h; if (!d.open) d.showModal(); }

/* ---------- Questions ---------- */
let IDS; const parId = () => IDS ||= Object.fromEntries(Data.quiz.map(q => [q.id, q]));
const enCarte = q => ({ q: q.k === 'v' ? `Vrai ou faux : ${q.q}` : q.q, a: q.k === 'v' ? (q.b ? 'Vrai.' : 'Faux.') : `**${sansPt(q.c[0])}**`, e: q.e, from: SEM[q.id.replace(/-\d+-\d+$/, '')]?.t || nomDom(q.d) });
function lancer(qs, label, opt = {}) { play = { qs: qs.map(q => q.k === 'v' ? q : { ...q, ord: q.ord || mix(q.c.map((_, i) => i)) }), i: 0, rep: [], label, ...opt }; go('partie'); }
const leurres = (l, n, ok, champ) => { const v = [], s = new Set([ok[champ]]); for (const x of mix(l)) if (!s.has(x[champ])) { s.add(x[champ]); v.push(x[champ]); if (v.length === n) break; } return v; };
async function jeu(j) {
  if (j === 'defi') { await charge('quiz'); const v = Data.quiz.filter(q => q.k === 'c'), f = Data.quiz.filter(q => q.k === 'v'), g = jourN(); return lancer(melGraine([...melGraine(v, g).slice(0, 7), ...melGraine(f, g).slice(0, 3)], g + 1), 'Défi du jour', { jeu: 'defi-' + day(), retour: 'jeux' }); }
  if (j === 'vf') { await charge('quiz'); return lancer(mix(Data.quiz.filter(q => q.k === 'v')).slice(0, 10), 'Vrai ou faux', { jeu: j, retour: 'jeux' }); }
  if (j === 'eclair') { await charge('quiz'); const l = Data.quiz.filter(q => Store.profil.pas?.[q.id.replace(/-\d+$/, '')]); if (l.length < 4) return toast('Lisez d’abord une leçon : ce jeu reprend ce que vous avez vu.'); return lancer(mix(l).slice(0, 10), 'Mes sujets', { jeu: j, retour: 'jeux' }); }
  if (j === 'qui') return lancer(mix(B.gens).slice(0, 10).map(g => ({ k: 'c', d: g.d, q: `« ${g.i} »`, c: [g.n, ...leurres(B.gens.filter(x => x.d === g.d).length > 4 ? B.gens.filter(x => x.d === g.d) : B.gens, 3, g, 'n')], b: 0, e: `${g.r}${g.a ? ` (${g.a})` : ''}. ${g.x}` })), 'Qui suis-je ?', { jeu: j, retour: 'jeux', libre: true });
  if (j === 'mot') return lancer(mix(B.mots).slice(0, 10).map(m => ({ k: 'c', d: m.d, q: m.x, c: [m.m, ...leurres(B.mots.filter(x => x.d === m.d).length > 4 ? B.mots.filter(x => x.d === m.d) : B.mots, 3, m, 'm')], b: 0, e: m.n || `Pour en débattre : ${m.q[0]}` })), 'Le mot juste', { jeu: j, retour: 'jeux', libre: true });
  if (j === 'capitales') { const P = B.pays.filter(p => p.j !== 0 && p.pop > 1e6 && p.c !== p.n); return lancer(mix(P).slice(0, 10).map(p => ({ k: 'c', d: 'geographie', q: `Quelle est la capitale de ce pays : ${p.n} ?`, c: [p.c, ...leurres(P.filter(x => x.r === p.r), 3, p, 'c')], b: 0, e: `${p.n}, ${p.r}. Environ ${nbf((p.pop / 1e6), { maximumFractionDigits: 1 })} millions d’habitants.` })), 'Capitales', { jeu: j, retour: 'jeux', libre: true }); }
}
function repondre(v) { const q = play.qs[play.i]; if (play.rep[play.i]) return; play.rep[play.i] = { v, ok: v === q.b }; const y = scrollY; render(true); scrollTo(0, y); $('#suite')?.focus({ preventScroll: true }); }
function terminer() {
  const p = play, ok = p.rep.filter(r => r.ok).length, dom = {}; p.fin = true; p.ok = ok;
  p.qs.forEach((q, i) => { const d = dom[q.d || 'general'] ||= [0, 0]; d[1]++; if (p.rep[i].ok) d[0]++; });
  Store.put('results', uid(), { at: stamp(), label: p.label, p: ok, t: p.qs.length, dom, jeu: p.jeu || 'etape' });
  const r = { ...(Store.carnet.r || {}) }; let ch = false;
  p.qs.forEach((q, i) => { if (q.id && !p.rep[i].ok) { r[q.id] = [0, addDays(day(), 1)]; ch = true; } });
  if (ch) Store.setDoc('carnet', { r });
  if (p.etape) terminerEtape(p.etape[0], p.etape[1], p.etape[1] < 7 ? p.qs.length : 0);
  render(); scrollTo(0, 0);
}
function finPartie() {
  const p = play, n = p.qs.length, rate = p.qs.filter((q, i) => !p.rep[i].ok), pc = p.ok / n, e = p.etape;
  const der = e && fini(e[0]), proch = e && !der && suivante(e[0]);
  return `<section class="partie fin">${e ? `${points(e[0], 'grands')}<h1>${der ? 'Sujet terminé' : `Leçon ${e[1]} terminée`}</h1>` : `<p class="rub">${esc(p.label)}</p><h1>${p.ok} sur ${n}</h1>`}
    <p class="sous">${e ? `${p.ok} ${p.ok > 1 ? 'bonnes réponses' : 'bonne réponse'} sur ${n}. ${der ? `Vous pouvez parler de « ${esc(SEM[e[0]].t)} » avec n’importe qui.` : 'Ces questions reviendront demain, pour ancrer.'}` : pc === 1 ? 'Sans faute.' : pc >= .7 ? 'Solide.' : pc >= .4 ? 'La moitié du chemin est faite.' : 'C’est en se trompant que l’on retient le mieux.'}</p>
    ${e ? `<p class="serie"><b>${serie()}</b> ${serie() > 1 ? 'jours de suite' : 'jour de suite'}</p>` : ''}
    <div class="acts">${e ? (der ? `<a class="btn" href="#accueil">Continuer le programme${ico('va')}</a>` : `<a class="btn" href="#accueil">Continuer le programme du jour${ico('va')}</a><a class="btn clair" href="#etape-${e[0]}-${proch}">Lire déjà la leçon ${proch}</a>`) : `<button class="btn" data-do="rejouer">Rejouer</button><a class="btn clair" href="#${p.retour || 'jeux'}">Autres jeux</a>`}</div>
    ${rate.length ? `<h2>À revoir</h2><ul class="lignes">${rate.map(q => `<li><div><b>${inline(q.q)}</b><small>${q.k === 'v' ? (q.b ? 'Vrai. ' : 'Faux. ') : `${esc(sansPt(q.c[q.b]))}. `}${inline(q.e)}</small></div></li>`).join('')}</ul>` : ''}</section>`;
}

/* ---------- Avant ou après ? ---------- */
function ecranLigne() {
  if (!Data.frise) { charge('frise').then(() => R.v === 'jeu' && render()); return '<section class="partie"><p class="soft">Chargement…</p></section>'; }
  if (!ligne) { const l = []; for (const e of mix(Data.frise.e.filter(x => x.y > -4000))) if (!l.some(x => Math.abs(x.y - e.y) < 3)) { l.push(e); if (l.length === 9) break; } ligne = { place: [{ ...l[0], ok: 1 }], reste: l.slice(1), n: 0, bon: 0, last: null }; }
  const g = ligne, e = g.reste[0];
  if (!e) return `<section class="partie fin"><p class="rub">Avant ou après ?</p><h1>${g.bon} sur 8</h1><p class="sous">Voici votre frise, remise dans l’ordre.</p><div class="acts"><button class="btn" data-do="ligneNew">Rejouer</button><a class="btn clair" href="#frise">Ouvrir la frise</a></div><ol class="ligne">${g.place.map(x => `<li class="${x.ok ? 'ok' : 'ko'}"><b>${esc(x.l)}</b><span>${esc(x.t)}</span></li>`).join('')}</ol></section>`;
  const trou = i => `<li class="trou"><button data-do="placer" data-i="${i}">${i === 0 ? 'Avant' : i === g.place.length ? 'Après' : 'Entre les deux'}</button></li>`;
  return `<section class="partie"><div class="barre"><a class="rond" href="#jeux" aria-label="Quitter">${ico('non')}</a><span class="jauge"><i style="width:${g.n / 8 * 100}%"></i></span><span>${g.n + 1} / 8</span></div>
    ${g.last ? `<p class="retour ${g.last.ok ? 'oui' : 'non'}" role="status">${g.last.ok ? 'Exact' : 'Pas tout à fait'} : ${esc(g.last.t)}, ${esc(g.last.l)}.</p>` : ''}
    <div class="aplacer"><small>À placer</small><h1>${esc(e.t)}</h1><p>${inline(e.x.replace(/\b\d{3,4}\b/g, '…'))}</p></div>
    <ol class="ligne">${trou(0)}${g.place.map((x, i) => `<li class="${x.ok ? 'ok' : 'ko'}"><b>${esc(x.l)}</b><span>${esc(x.t)}</span></li>${trou(i + 1)}`).join('')}</ol></section>`;
}
function placer(i) { const g = ligne, e = g.reste.shift(), av = g.place[i - 1], ap = g.place[i], ok = (!av || av.y <= e.y) && (!ap || e.y <= ap.y); g.place.push({ ...e, ok }); g.place.sort((a, b) => a.y - b.y); g.n++; if (ok) g.bon++; g.last = { ...e, ok }; if (!g.reste.length) Store.put('results', uid(), { at: stamp(), label: 'Avant ou après ?', p: g.bon, t: 8, dom: { histoire: [g.bon, 8] }, jeu: 'frise' }); render(true); scrollTo(0, 0); }

/* ---------- Lecture à voix haute (voix du navigateur) ---------- */
const Voix = {
  on: false, l: [], i: 0,
  lire() { this.l = $$('.ouverture h1, .ouverture .accroche, .texte p, .texte h2, .texte h3, .texte dt, .texte dd, .texte li').filter(e => e.textContent.trim() && !e.closest('textarea')); this.i = 0; this.on = true; this.un(); this.bouton(); },
  un() { const e = this.l[this.i]; $$('.dit').forEach(x => x.classList.remove('dit')); if (!e || !this.on) return this.stop(); e.classList.add('dit'); const r = e.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 90) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); const u = new SpeechSynthesisUtterance(e.textContent); u.lang = 'fr-FR'; u.rate = 1; const v = speechSynthesis.getVoices().find(v => /^fr/i.test(v.lang)); if (v) u.voice = v; u.onend = () => { if (this.on) { this.i++; this.un(); } }; u.onerror = x => { if (this.on && x.error !== 'interrupted' && x.error !== 'canceled') { this.stop(); toast('La lecture à voix haute n’est pas disponible sur cet appareil.'); } }; speechSynthesis.speak(u); },
  stop() { if (!this.on) return; this.on = false; speechSynthesis.cancel(); $$('.dit').forEach(x => x.classList.remove('dit')); this.bouton(); },
  bouton() { const b = $('[data-do=ecouter]'); if (b) b.innerHTML = `${ico(this.on ? 'stop' : 'son')}<span>${this.on ? 'Arrêter' : 'Écouter'}</span>`; },
};

/* ---------- Option : Claude ---------- */
async function ecrire(spec, open = true) {
  if (Jobs.get(spec.id)?.on) return open && go('lire-' + spec.id);
  const j = { ...spec, on: true, text: '', ctl: new AbortController() }; Jobs.set(spec.id, j); if (open) go('lire-' + spec.id); travail();
  try {
    const r = await AI.ask(spec.prompt, { web: true, signal: j.ctl.signal, onText: ({ text }) => { j.text = text; flux(j); } }); garder(j, r); Jobs.delete(spec.id);
    if (R.v === 'lire' && R.a === spec.id) render(); else toast(`« ${Store.get('items', spec.id)?.title} » est prête à lire.`);
  } catch (e) { j.on = false; if (e?.code === 'cancelled' || e?.code === 'aborted') { Jobs.delete(spec.id); if (R.v === 'lire' && R.a === spec.id) go(spec.meta?.theme ? 'theme-' + spec.meta.theme : 'sujets'); } else { j.err = errText(e); if (R.v === 'lire' && R.a === spec.id) render(true); } }
  travail();
}
function garder(j, r) {
  const p = splitText(r.text); if (p.md.length < 250) throw { code: 'invalid_json' };
  const d = parseJSON(p.tail) || {}, cat = j.cat || domId(d.domaine) || 'general', now = stamp();
  const cards = arr(d.cartes).map(c => ({ q: str(c?.q, 300), a: str(c?.a || c?.r, 400), n: 0 })).filter(c => c.q && c.a).slice(0, 6);
  Store.saveBig('bodies', j.id, { md: p.md, quiz: cleanQuiz(d.quiz, cat) });
  Store.put('items', j.id, { kind: j.kind, cat, topic: j.topic || '', title: p.title || j.topic, hook: p.hook, date: day(), createdAt: now, updatedAt: now, points: arr(d.points).map(x => str(x, 400)).filter(Boolean).slice(0, 6), termes: arr(d.termes).map(x => ({ t: str(x?.t, 80), d: str(x?.d, 400) })).filter(x => x.t && x.d).slice(0, 10), cards, sources: cleanSources(d.sources, r.sources), minutes: Math.max(2, Math.round(p.md.split(/\s+/).length / 210)), web: r.web, ...j.meta });
}
let raf; function flux(j) { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const e = $('#flux'); if (!e || !(R.v === 'lire' && R.a === j.id)) return; const p = splitText(j.text); if (p.title) { $('#ftitre').textContent = p.title; $('#fhook').textContent = p.hook; } e.innerHTML = p.md ? md(p.md.replace(/\s*\[\d[\d, ]*\]?/g, '')) : '<p class="soft">Lecture et croisement des sources…</p>'; }); }
function travail() { const l = [...Jobs.values()].filter(j => j.on && !(R.v === 'lire' && R.a === j.id)), b = $('#job'); b.hidden = !l.length; if (l.length) b.innerHTML = `<span class="spin"></span><span>Claude écrit « ${esc(l[0].topic)} »</span><a href="#lire-${l[0].id}">Suivre</a>`; }
function jourTheme(t, n) {
  const j = t.days[n - 1], id = j.itemId || `${t.id}-j${n}`; if (Store.get('items', id) || Jobs.has(id)) return go('lire-' + id);
  const prev = t.days.slice(0, n - 1).map((x, i) => Store.get('items', x.itemId || `${t.id}-j${i + 1}`)).filter(Boolean), meta = { theme: t.id, jour: n };
  ecrire(n === 7 ? { id, kind: 'theme', topic: `${t.title} : récapitulatif`, cat: t.cat, meta, prompt: PROMPTS.recap(t.title, prev.map(p => `- ${p.title} : ${arr(p.points).join(' ')}`).join('\n')) } : { id, kind: 'theme', topic: j.t, cat: t.cat, meta, prompt: PROMPTS.lecon(j.t, t.cat, `Cette leçon est la leçon ${n} d’un parcours en sept leçons sur « ${t.title} ». Programme : ${t.days.map((x, i) => `${i + 1}. ${x.t}`).join(' ; ')}. N’empiète pas sur les autres leçons.`) });
}
async function remplir(id) {
  const it = Store.get('items', id), b = await Store.load('bodies', id), e = $('#corps'); if (R.v !== 'lire' || R.a !== id || !it || !e) return;
  if (!b) { e.innerHTML = '<p class="avis">Le texte de cette fiche n’a pas pu être chargé.</p>'; return; }
  const n = arr(it.sources).length, q = arr(b.quiz).filter(x => x.type === 'qcm' || x.type === 'vf');
  e.innerHTML = `${md(b.md, n)}${n ? `<section class="sources"><h2 id="sources">Sources</h2><ol>${it.sources.map((s, i) => `<li id="s${i + 1}"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>, ${esc(s.org || host(s.url))}${s.ok ? '' : ' (adresse à vérifier)'}</li>`).join('')}</ol></section>` : ''}<div class="suite">${q.length ? `<button class="btn" data-do="quizFiche" data-id="${id}">Passer aux questions</button>` : ''}${it.readAt ? '' : `<button class="btn clair" data-do="lu" data-id="${id}">J’ai terminé</button>`}<button class="btn clair" data-do="suppr" data-id="${id}">Supprimer</button></div>`;
  poserTypo(e);
}
const blocChat = id => avecClaude() ? `<section class="demander" data-id="${esc(id)}"><h2>Une question ?</h2><p class="soft">Claude répond à partir de ce texte. C’est une option : rien n’est envoyé tant que vous n’écrivez pas.</p><div id="tours"></div><div class="puces">${['Explique-moi plus simplement', 'Donne-moi un exemple concret', 'Qu’est-ce qui est encore discuté ?'].map(t => `<button data-do="demande" data-t="${t}">${t}</button>`).join('')}</div><form id="cf"><label class="sr" for="cq">Votre question</label><textarea id="cq" rows="2" placeholder="Votre question"></textarea><button class="btn" id="cgo">Envoyer</button></form></section>` : '';
function contexte(id) {
  const it = Store.get('items', id); if (it) return { it, md: Store.bodies.get(id)?.md };
  const m = id.match(/^(.+)-(\d)$/), w = m && Data['s-' + m[1]]; if (!w) return null; const n = +m[2], s = SEM[m[1]];
  if (n === 7) return { it: { title: w.deb.q, sources: w.src.map(x => ({ title: x.t, url: x.u })) }, md: [...w.deb.p, ...w.deb.c, ...w.deb.n].map(x => `## ${x.t}\n${x.d}`).join('\n') + '\n' + w.k.join('\n') };
  const e = w.e[n - 1]; return { it: { title: `${s.t} : ${e.t}`, sources: e.s.map(t => ({ title: t + ', Wikipédia', url: wiki(t) })) }, md: [...e.x, 'Le saviez-vous : ' + e.i, ...e.p, e.w || '', ...e.r.map(r => r.join(' : '))].join('\n') };
}
async function ouvrirChat(id) { const c = 'q-' + id, old = Store.get('items', id) ? id : c; if (chat.id !== old) { chat = { id: old, ref: id, turns: [], busy: false, draft: '' }; const th = await Store.load('threads', old); if (chat.id === old && !chat.turns.length) chat.turns = arr(th?.turns); } paintChat(); }
function paintChat() {
  const e = $('#tours'); if (!e) return; const ns = arr(contexte(chat.ref)?.it.sources).length;
  e.innerHTML = chat.turns.map(t => `<div class="t ${t.role === 'user' ? 'moi' : 'lui'}">${t.role === 'user' ? `<p>${esc(t.content)}</p>` : md(t.content, ns) + (arr(t.sources).length ? `<small class="src">${t.sources.map(s => `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(s.title || host(s.url))}</a>`).join(' ; ')}</small>` : '')}</div>`).join('') + (chat.busy ? '<div class="t lui" id="live"><p class="soft"><span class="spin"></span> Réflexion en cours…</p></div>' : '') + (chat.err ? `<p class="avis">${esc(chat.err)}</p>` : '');
  const b = $('#cgo'); if (b) b.textContent = chat.busy ? 'Arrêter' : 'Envoyer';
}
async function envoyer(q) {
  if (chat.busy) return chat.ctl?.abort(); q = q.trim(); if (!q) return; const c = chat, x = contexte(c.ref); if (!x) return;
  c.turns = [...c.turns, { role: 'user', content: q, at: stamp() }]; c.busy = true; c.err = ''; c.ctl = new AbortController(); if ($('#cq')) $('#cq').value = ''; paintChat();
  try {
    const r = await AI.ask([{ role: 'user', content: PROMPTS.chat(x.it, x.md) }, ...c.turns.slice(-12).map(({ role, content }) => ({ role, content }))], { web: true, signal: c.ctl.signal, onText: ({ text }) => { const l = chat === c && $('#live'); if (l) l.innerHTML = md(text, arr(x.it.sources).length); } });
    c.turns = [...c.turns, { role: 'assistant', content: r.text, at: stamp(), sources: r.sources.slice(0, 6).map(s => ({ title: str(s.title, 200), url: s.url })) }];
  } catch (e) { if (e?.text) c.turns = [...c.turns, { role: 'assistant', content: e.text + '\n\n*Réponse interrompue.*', at: stamp() }]; if (e?.code !== 'cancelled' && e?.code !== 'aborted') c.err = errText(e); }
  c.busy = false; c.turns = c.turns.slice(-40); Store.saveBig('threads', c.id, { turns: c.turns }); if (chat === c) paintChat();
}

/* ---------- Actions ---------- */
function confirmer(t, d, bouton, ok) { ouvrir(`<h2>${esc(t)}</h2><p>${esc(d)}</p><div class="acts"><button class="btn" id="dok">${esc(bouton)}</button><button class="btn clair" data-do="fermer">Annuler</button></div>`); $('#dok').onclick = () => { $('#dlg').close(); ok(); }; }
const doux = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
const ACT = {
  descendre() { $('#journal').scrollIntoView({ behavior: doux() }); },
  fav(d, b) { const f = { ...(Store.profil.fav || {}) }; f[d.k] = !f[d.k]; if (!f[d.k]) delete f[d.k]; Store.setDoc('profil', { fav: f }); b.setAttribute('aria-pressed', !!f[d.k]); toast(f[d.k] ? 'Gardé dans votre carnet.' : 'Retiré de vos favoris.'); if (R.v === 'carnet') render(true); },
  gens(d) { fichePerso(d.n); }, mot(d) { const m = B.mots.find(x => x.m === d.n); if (m) ouvrir(`<p class="dom ${C(m.d)}">${esc(nomDom(m.d))}</p><h2>${esc(m.m)}</h2><p>${inline(m.x)}</p>${m.n ? `<p class="nuance">${inline(m.n)}</p>` : ''}<p><b>${esc(m.q[0])}</b></p><p>Pour le oui : ${inline(m.q[1])}</p><p>Pour le non : ${inline(m.q[2])}</p>${source(m.s)}<div class="acts"><button class="btn" data-do="fermer">Fermer</button>${btnFav('mot:' + m.m)}</div>`); },
  fermer() { $('#dlg').close(); },
  journalLu() { Store.setDoc('profil', { jl: [...new Set([...arr(Store.profil.jl), day()])].slice(-400) }); render(true); toast('Journal lu. À demain pour le prochain.'); },
  vote(d, b) { const z = b.closest('.votes'), m = B.mots.find(x => x.m === z.dataset.m), a = $('#args'); Store.setDoc('profil', { av: { ...(Store.profil.av || {}), [m.m]: d.v } }); $$('button', z).forEach(x => x.setAttribute('aria-pressed', x === b)); a.innerHTML = arguments_(m, d.v); a.hidden = false; },
  vuEmploi() { Store.setDoc('profil', { vu: 1 }); $('#emploi')?.remove(); toast('Vous le retrouverez dans votre carnet.'); },
  defi() { ACT.jeu({ j: 'defi' }); },
  famille(d) { const e = $('#fam-' + d.id); scrollTo({ top: e.getBoundingClientRect().top + scrollY - 128, behavior: doux() }); },
  choisir(d) { const l = ordre(), k = semaineN() % l.length, i = l.indexOf(d.id); [l[k], l[i]] = [l[i], l[k]]; Store.setDoc('profil', { ordre: l }); toast('C’est votre sujet de la semaine.'); go('accueil'); },
  reprendre(d) { Store.setDoc('profil', { debut: addDays(day(), -7 * rang(d.id)) }); render(true); scrollTo(0, 0); toast('Votre semaine recommence avec ce sujet.'); },
  sauter(d) { Store.setDoc('profil', { sauter: [...arr(Store.profil.sauter), d.id] }); render(true); },
  aujourdhui() { Store.setDoc('profil', { debut: addDays(day(), -7 * semaineN()) }); render(true); toast('Votre semaine commence aujourd’hui.'); },
  ordreOrigine() { Store.setDoc('profil', { ordre: null }); render(true); toast('Ordre d’origine repris.'); },
  nouvelAn() { confirmer('Commencer une nouvelle année ?', 'Les leçons redeviennent à lire, dans un nouvel ordre. Vos avis, vos favoris et vos révisions restent.', 'Commencer', () => { const o = ordre(), n = 5 + jourN() % 40; Store.setDoc('profil', { pas: {}, debut: day(), sauter: [], ordre: [...o.slice(n), ...o.slice(0, n)] }); render(); scrollTo(0, 0); }); },
  plusFaits() { filtre.nf = (filtre.nf || 48) + 48; const y = scrollY; render(true); scrollTo(0, y); },
  saut(d) { const r = $('#regle'), e = $$('.an', r).find(x => +x.dataset.y >= +d.y); if (e) r.scrollTo({ left: e.offsetLeft - parseFloat(getComputedStyle(r).paddingLeft), behavior: doux() }); },
  mois(d) { const e = $('#m' + d.m); if (e) scrollTo({ top: e.getBoundingClientRect().top + scrollY - 84, behavior: doux() }); },
  auHasard(d, b) { const l = annees().filter(y => y > -3300 && (nbAn(y) > 4 || Data.frise.e.some(x => x.y === y))), y = l[Math.floor(Math.random() * l.length)]; zoomer(b, 'frise-' + y, court(y)[0], 'e-' + ereDe(y).id); },
  ecouter() { Voix.on ? Voix.stop() : Voix.lire(); },
  taille() { const g = Store.profil.texte === 'g' ? 'n' : 'g'; Store.setDoc('profil', { texte: g }); const y = scrollY; render(true); scrollTo(0, y); },
  async questions(d) { const w = await charge('s-' + d.id), e = w.e[d.n - 1]; lancer(e.q.map((q, i) => ({ ...q, id: `${d.id}-${d.n}-${i}`, d: SEM[d.id].d })), e.t, { etape: [d.id, +d.n], retour: `etape-${d.id}-${d.n}` }); },
  async bilan(d) { const w = await charge('s-' + d.id), l = w.e.flatMap((e, n) => mix(e.q.map((q, i) => ({ ...q, id: `${d.id}-${n + 1}-${i}`, d: SEM[d.id].d }))).slice(0, 2)); lancer(mix(l), 'Bilan', { etape: [d.id, 7], retour: `etape-${d.id}-7` }); },
  jeu(d) { jeu(d.j).catch(() => toast('Les questions n’ont pas pu être chargées.')); },
  rep(d) { repondre(d.v === 'true' ? true : d.v === 'false' ? false : +d.v); },
  suivant() { if (play.i + 1 < play.qs.length) { play.i++; render(true); scrollTo(0, 0); $('.qzone h1')?.focus?.(); } else terminer(); },
  quitter() { const r = play?.retour || 'jeux'; if (!play?.rep.length) { play = null; return go(r); } confirmer('Quitter la partie ?', 'Vos réponses ne seront pas comptées.', 'Quitter', () => { play = null; go(r); }); },
  rejouer() { const j = play.jeu; play = null; jeu(j.startsWith('defi') ? 'defi' : j); },
  placer(d) { placer(+d.i); }, ligneNew() { ligne = null; render(); scrollTo(0, 0); },
  voir() { rev.vu = true; render(true); }, note(d) { const g = +d.g; noteCarte(rev.l[rev.i], g); if (g === 2) rev.su++; rev.i++; rev.vu = false; if (rev.i >= rev.l.length) Store.setDoc('profil', { rev: [...new Set([...(Store.profil.rev || []), day()])].slice(-400) }); render(true); scrollTo(0, 0); }, revSuite() { rev = null; render(); },
  exporter() { const t = JSON.stringify({ v: 2, profil: Store.profil, carnet: Store.carnet }); (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast('Copié. Collez ce texte dans une note pour le garder.'), () => { ouvrir(`<h2>Ma progression</h2><p>Copiez ce texte et gardez-le.</p><textarea rows="6" readonly id="ex"></textarea><div class="acts"><button class="btn" data-do="fermer">Fermer</button></div>`); $('#ex').value = t; $('#ex').select(); }); },
  importer() { ouvrir('<h2>Reprendre une progression</h2><p>Collez le texte copié depuis un autre appareil. Il remplacera la progression actuelle.</p><textarea rows="6" id="im"></textarea><div class="acts"><button class="btn" id="imok">Reprendre</button><button class="btn clair" data-do="fermer">Annuler</button></div>'); $('#imok').onclick = () => { const o = parseJSON($('#im').value); if (!o?.profil) return toast('Ce texte n’est pas une progression valide.'); Store.setDoc('profil', o.profil); if (o.carnet) Store.setDoc('carnet', o.carnet); $('#dlg').close(); render(); toast('Progression reprise.'); }; },
  effacer() { confirmer('Repartir de zéro ?', 'Vos leçons, vos révisions, vos favoris et vos avis seront effacés. Les fiches écrites avec Claude restent.', 'Tout effacer', () => { Store.setDoc('profil', { pas: {}, fav: {}, notes: {}, sujet: '', rev: [], jl: [], av: {}, sauter: [], ordre: null, debut: day() }); Store.setDoc('carnet', { r: {}, cards: [] }); for (const r of Store.all('results')) Store.del('results', r.id); render(); toast('C’est fait.'); }); },
  demande(d) { envoyer(d.t); }, source(d) { const e = $('#s' + d.n); if (e) { const dt = e.closest('details'); if (dt) dt.open = true; e.scrollIntoView({ block: 'center' }); } else { const s = $('details.sources'); if (s) { s.open = true; s.scrollIntoView({ block: 'center' }); } } },
  fiche() { const q = filtre.q.trim(), id = 'libre-' + slug(q) + '-' + uid(); ecrire({ id, kind: 'libre', topic: q, cat: '', prompt: PROMPTS.lecon(q, '') }); },
  jourTheme(d) { const t = Store.get('themes', d.t); if (t) jourTheme(t, +d.n); },
  relancer(d) { const j = Jobs.get(d.id); if (j) { Jobs.delete(d.id); ecrire(j); render(); } }, arreter(d) { Jobs.get(d.id)?.ctl.abort(); },
  lu(d) { marquerLu(d.id); toast('Bien. Ses questions reviendront demain.'); render(true); },
  quizFiche(d) { const it = Store.get('items', d.id), q = arr(Store.bodies.get(d.id)?.quiz).filter(x => x.type === 'qcm' || x.type === 'vf').map(x => ({ k: x.type === 'vf' ? 'v' : 'c', q: x.q, c: x.choix, b: x.bonne, e: x.exp, d: it.cat })); marquerLu(d.id); lancer(q, it.title, { retour: 'lire-' + d.id, jeu: 'fiche' }); },
  suppr(d) { confirmer('Supprimer cette fiche ?', 'Le texte et vos échanges seront effacés.', 'Supprimer', () => { const t = Store.get('items', d.id)?.theme; Store.del('items', d.id); go(t ? 'theme-' + t : 'carnet'); }); },
  supprTheme(d) { confirmer('Supprimer ce sujet ?', 'Les leçons déjà écrites restent dans votre carnet.', 'Supprimer', () => { Store.del('themes', d.id); go('sujets'); }); },
};
function marquerLu(id) { const it = Store.get('items', id); if (it && !it.readAt) Store.patch('items', id, { readAt: stamp(), cards: arr(it.cards).map(c => ({ ...c, due: c.due || addDays(day(), 1) })) }); }
const SUB = {
  va(f) { const v = $('#vy').value.replace(/\s/g, '').replace('−', '-'), y = +v; if (!/^-?\d+$/.test(v) || !y || y > 2026) return toast(y > 2026 ? 'La frise s’arrête en 2026.' : 'Écrivez une année, par exemple 1789.'); zoomer($('.btn', f), 'frise-' + y, court(y)[0], 'e-' + ereDe(y).id); },
  find() { filtre.q = $('#q').value; go('chercher'); },
  cf() { envoyer($('#cq').value); },
  async plan(f) {
    const t = $('#pt').value.trim(), e = $('#plan-etat'); if (t.length < 2) return $('#pt').focus(); const b = f.querySelector('button'); b.disabled = true; e.innerHTML = '<p class="soft"><span class="spin"></span> Préparation du parcours…</p>';
    try { const o = parseJSON((await AI.ask(PROMPTS.plan(t))).text), j = arr(o?.jours).map(x => str(x, 160)).filter(Boolean); if (j.length < 7) throw { code: 'invalid_json' }; const id = 'theme-' + slug(t).slice(0, 24) + '-' + uid(); Store.put('themes', id, { at: stamp(), start: day(), title: str(o.titre, 90) || t, cat: domId(o.domaine) || 'general', days: j.slice(0, 7).map(x => ({ t: x })) }); go('theme-' + id); }
    catch (x) { e.innerHTML = `<p class="avis">${esc(errText(x))}</p>`; b.disabled = false; }
  },
};
document.addEventListener('click', e => { const z = e.target.closest('a[data-zoom]'); if (z && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); return zoomer(z, z.hash.slice(1), z.dataset.zoom, z.className.match(/e-\w+/)?.[0] || z.closest('[class*="e-"]')?.className.match(/\be-\w+/)?.[0] || ''); }
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; if (b.tagName === 'A') e.preventDefault(); ACT[b.dataset.do]?.(b.dataset, b); });
document.addEventListener('submit', e => { e.preventDefault(); SUB[e.target.id]?.(e.target); });
document.addEventListener('change', e => { const f = e.target.dataset.f, r = e.target.dataset.r; if (f && e.target.tagName === 'SELECT') { filtre[f] = e.target.value; render(true); } if (r) { Store.setDoc('profil', { [r]: e.target.value }); document.documentElement.dataset.texte = Store.profil.texte || 'n'; } });
let nT; document.addEventListener('input', e => {
  if (e.target.id === 'fm') { filtre.mots = e.target.value; const q = slug(e.target.value); for (const x of $$('.mots > div')) x.hidden = q && !x.dataset.s.includes(q); }
  if (e.target.id === 'q' && R.v === 'chercher') { filtre.q = e.target.value; $('#res').innerHTML = resultats(); }
  if (e.target.id === 'avis') { clearTimeout(nT); const k = e.target.dataset.k, v = e.target.value; nT = setTimeout(() => Store.setDoc('profil', { notes: { ...(Store.profil.notes || {}), [k]: v.slice(0, 4000) } }), 500); }
});
document.addEventListener('keydown', e => { if (R.v !== 'partie' || !play || play.fin || $('#dlg').open || e.target.closest('input,textarea')) return; const b = $$('.choix button')[+e.key - 1]; if (b && !b.disabled) b.click(); });

/* ---------- Navigation ---------- */
const PLEIN = new Set(['partie', 'revision', 'jeu']), ONGLET = { etape: 'accueil', semaine: 'accueil', journal: 'accueil', actu: 'accueil', theme: 'sujets', creer: 'sujets', lire: 'carnet', gens: 'sujets', faits: 'sujets', mots: 'sujets', debats: 'sujets', pays: 'sujets', programme: 'sujets', explorer: 'sujets', chercher: '', partie: 'jeux', revision: 'jeux', jeu: 'jeux', credits: 'carnet', aide: 'carnet' };
const TITRES = { accueil: '', journal: 'Le journal', sujets: 'Sujets', frise: 'La frise', jeux: 'Jeux', carnet: 'Mon carnet', aide: 'Comment ça marche', chercher: 'Chercher', ...NOMS };
function lireHash() { const h = decodeURIComponent(location.hash.slice(1)) || 'accueil', i = h.indexOf('-'), v = i < 0 ? h : h.slice(0, i); return V[v] ? { v, a: i < 0 ? '' : h.slice(i + 1) } : { v: 'accueil', a: '' }; }
// La couleur de la page est celle du domaine que l'on lit.
function teinte() {
  const { v, a } = R, s = v === 'accueil' ? courant() : v === 'semaine' ? SEM[a] || courant() : v === 'etape' ? SEM[a.slice(0, a.lastIndexOf('-'))] : v === 'partie' && play?.etape ? SEM[play.etape[0]] : null;
  if (s) return C(s.d); return ['gens', 'faits', 'mots'].includes(v) && a ? 'f-' + a : '';
}
function render(garde) {
  const p = R; R = lireHash(); if (R.v === 'partie' && !play) R = { v: 'jeux', a: '' }; const neuf = p.v !== R.v || p.a !== R.a;
  if (neuf || R.v !== 'etape') Voix.stop(); if (neuf && R.v !== 'revision') rev = null; if (neuf && R.v !== 'jeu') ligne = null; if (neuf) filtre.nf = 0;
  vue.innerHTML = V[R.v](R.a); document.body.dataset.v = R.v; document.body.className = teinte() + (PLEIN.has(R.v) ? ' plein' : ''); document.documentElement.dataset.texte = Store.profil.texte || 'n';
  const actif = ONGLET[R.v] ?? R.v; for (const a of $$('#nav a')) a.hash.slice(1) === actif ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  document.title = (TITRES[R.v] ? TITRES[R.v] + ', ' : '') + 'Le carnet d’Audrey';
  if ($('#ephe')) ephe(); if (R.v === 'lire' && Store.get('items', R.a)) remplir(R.a); if ((R.v === 'etape' || R.v === 'lire') && $('.demander')) ouvrirChat(R.a);
  if (neuf && !garde) { scrollTo(0, 0); if ($('#dlg').open) $('#dlg').close(); }
  const reg = $('#regle'), vu = reg && $('.vu', reg); if (vu) reg.scrollLeft = vu.offsetLeft - innerWidth / 2 + vu.offsetWidth / 2;
  if (R.v === 'sujets' && neuf && FAM.some(f => f.id === R.a)) requestAnimationFrame(() => ACT.famille({ id: R.a }));
  if (R.v === 'chercher' && neuf) $('#q').focus(); avance(); travail();
}
function ephe() { charge('jours').then(J => { const e = $('#ephe'); if (!e) return; const l = J[e.dataset.d.slice(5)]; e.innerHTML = l?.length ? `<ol>${l.map(([y, t]) => `<li><a href="#frise-${+y}" data-zoom="${esc(String(y).replace('-', ''))}" class="e-${ereDe(+y).id}"><b>${esc(anT(+y))}</b><span>${esc(t)}</span></a></li>`).join('')}</ol><p class="acts"><span class="soft">Touchez une année pour la voir en entier.</span></p><small class="src">Source : Wikipédia (CC BY-SA)</small>` : '<p>Pas d’événement retenu pour cette date.</p>'; }, () => $('#ephe')?.closest('article').remove()); }
let rT; function rafraichir() { clearTimeout(rT); rT = setTimeout(() => { ouvrirAnnee(); if (['partie', 'revision', 'jeu', 'chercher', 'creer', 'frise', 'mots', 'pays', 'faits', 'gens', 'debats', 'aide', 'journal'].includes(R.v) || document.activeElement?.matches('input,textarea,select') || Voix.on || $('#dlg').open) return; if (R.v === 'etape' && $('#txt') || R.v === 'lire' && $('#corps')) return; const y = scrollY; render(true); scrollTo(0, y); }, 80); }
const avance = () => { const l = $('#lu'); if (R.v !== 'etape') { l.style.transform = 'scaleX(0)'; return; } const h = document.documentElement.scrollHeight - innerHeight; l.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
addEventListener('hashchange', () => render()); addEventListener('scroll', () => { avance(); document.body.classList.toggle('bas', scrollY > 60); }, { passive: true }); addEventListener('pagehide', () => Voix.stop());
let jourVu = day(); document.addEventListener('visibilitychange', () => { if (!document.hidden && day() !== jourVu) { jourVu = day(); rafraichir(); } });
Store.subs.add(rafraichir); render(); Store.init();
