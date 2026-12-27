/* Page « Craft », version 4 : on part de l'objet du joueur. L'app juge ses affixes, propose les affixes idéaux,
   puis les prochaines orbes ; le joueur indique ce qu'il a obtenu et tout se met à jour. */
{
const $ = i => document.getElementById(i), E = PoeEngine, D = PoeDemand, M = PoeMagic, A = PoeAdvice, I = PoeItem, U = PoeEmu, Tip = PoeDescribe, Mem = PoeMemory;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const KEY = 'atelier-poe2-v4', files = {}, SIDE = { p: 'Préfixe', s: 'Suffixe' };
/* mods : [{ g, tier }] ou [{ s }] si l'affixe est inutile et non précisé ; own : avis du joueur ; fr, de, cr : Fractured, Desecrated, Crafted.
   skip : affixes idéaux écartés ; level : palier choisi (nombre d'affixes utiles) ; hist : objets précédents. */
let st = { cls: 'Rings', base: 'Sapphire Ring', ilvl: 82, baseEx: 6, r: 0, mods: [], style: null, skip: [], level: null, hist: [] };
let idx, cls, base, mods = [], groups = [], profils = [], ctx, seq = 0, sols = null, open = null, used = false, rid = null, V = null, note = '';
const G = id => groups.find(g => g.id === id), max = () => cls.group === 'jewel' ? 2 : 3, room = () => st.r === 2 ? max() : st.r;
const money = v => { if (!isFinite(v)) return 'prix inconnu'; if (v >= 1) return nf(v, v < 10 ? 1 : 0) + ' div'; const c = v * idx.rates.chaos; return c >= 1 ? nf(c, c < 10 ? 1 : 0) + ' chaos' : nf(v * idx.rates.exalted, 1) + ' ex'; };
const pct = p => p >= .9995 ? '100 %' : p >= .1 ? nf(p * 100, 0) + ' %' : p >= .001 ? nf(p * 100, p >= .01 ? 1 : 2) + ' %' : p > 0 ? '1 sur ' + nf(1 / p, 0) : '0 %';
const one = p => p >= .995 ? 'Garanti' : p <= 0 ? 'Aucune' : p > .4 ? pct(p) : `1 sur ${nf(1 / p, 1 / p < 10 ? 1 : 0)}`;
const tone = p => p >= .3 ? 'good' : p >= .08 ? 'mid' : 'bad';
const LABEL = { str: 'Armour', dex: 'Evasion', int: 'Energy Shield', str_dex: 'Armour / Evasion', str_int: 'Armour / Energy Shield', dex_int: 'Evasion / Energy Shield', str_dex_int: 'Toutes défenses' };
const clsName = c => c.group === 'jewel' ? c.bases[0].n : c.label + (c.attr ? ' (' + LABEL[c.attr] + ')' : '');
const RATE = { top: 'Essentiel', ok: 'Utile', low: 'Tier trop bas', no: 'Peu utile' };
const side = x => x.g ? G(x.g).s : x.s, tierOf = x => G(x.g).tiers[x.tier], KC = g => 'k-' + I.kind(g)[0];

/* ---------- calculs en arrière-plan : les solutions d'abord, les paliers à part ---------- */
function lane() {
  const wait = new Map(); let w = null, jid = 0;
  const start = () => { try { w?.terminate(); w = new Worker('worker.js'); w.onmessage = e => { wait.get(e.data.id)?.res(e.data.r); wait.delete(e.data.id); }; w.onerror = () => { w = null; for (const x of wait.values()) x.res(PoeJob(x.m)); wait.clear(); }; } catch { w = null; } };
  start();
  return { job: m => new Promise(res => { m.id = ++jid; if (w) { wait.set(m.id, { res, m }); w.postMessage(m); } else setTimeout(() => { let r; try { r = PoeJob(m); } catch { r = { ok: false }; } res(r); }, 20); }), clear: () => { if (wait.size && w) { wait.clear(); start(); } } };
}
Tip.context = () => ({ mods, cls });
const L1 = lane(), L2 = lane();

/* ---------- choix de la base ---------- */
let found = [], cur = -1;
const closeR = () => { $('results').hidden = true; $('q').setAttribute('aria-expanded', 'false'); };
function search() {
  const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean); found = []; cur = -1;
  for (const c of idx.classes) for (const b of c.bases) { const n = b.n.toLowerCase(); if (words.every(w => (n + ' ' + clsName(c).toLowerCase()).includes(w))) found.push([c, b, n === words.join(' ') ? 2 : words.length && n.startsWith(words[0]) ? 1 : 0]); }
  found.sort((a, b) => b[2] - a[2] || b[1].lv - a[1].lv || a[1].n.localeCompare(b[1].n)); const more = found.length - 80; found = found.slice(0, 80);
  $('results').innerHTML = found.map(([c, b], i) => `<button type="button" role="option" id="r${i}" data-i="${i}"><b>${esc(b.n)}</b><small>${esc(clsName(c))} · niv. ${b.lv}</small></button>`).join('') + (more > 0 ? `<p class="dim" style="padding:10px">${more} autres bases : précise ta recherche.</p>` : found.length ? '' : '<p style="padding:12px">Aucune base ne correspond. Les noms sont en anglais.</p>');
  $('results').hidden = false; $('q').setAttribute('aria-expanded', 'true');
}
$('q').addEventListener('focus', () => { $('q').select(); search(); }); $('q').addEventListener('input', search);
$('q').addEventListener('keydown', e => {
  if (e.key === 'Escape') return closeR(); if ($('results').hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, Math.min(found.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); document.querySelectorAll('#results button').forEach((b, i) => b.classList.toggle('on', i === cur)); $('r' + cur)?.scrollIntoView({ block: 'nearest' }); $('q').setAttribute('aria-activedescendant', 'r' + cur); }
  if (e.key === 'Enter' && found.length) { e.preventDefault(); choose(...found[Math.max(cur, 0)]); }
});
$('results').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(...found[b.dataset.i]); });
document.addEventListener('click', e => { if (!e.target.closest('.finder')) closeR(); });
for (const t of ['change', 'click']) document.addEventListener(t, () => used = true, true);   // l'objet montré à l'ouverture n'est pas une recherche
const blank = () => Object.assign(st, { r: 0, mods: [], hist: [], level: null });
function choose(c, b) { closeR(); $('q').blur(); rid = null; if (c.id !== st.cls) Object.assign(st, { style: null, skip: [] }); st.cls = c.id; st.base = b.n; blank(); return load(); }
$('ilvl').addEventListener('change', e => { st.ilvl = Math.min(100, Math.max(1, parseInt(e.target.value) || 82)); e.target.value = st.ilvl; level(); });
$('basecost').addEventListener('change', e => { st.baseEx = Math.max(0, parseFloat(e.target.value) || 0); render(); });
async function load(later) {
  cls = idx.classes.find(c => c.id === st.cls) || idx.classes[0]; base = cls.bases.find(b => b.n === st.base) || cls.bases[0]; st.cls = cls.id; st.base = base.n; $('q').value = base.n; $('ilvl').value = st.ilvl; $('basecost').value = st.baseEx; const want = cls.id;
  try { files[want] = files[want] || await fetch('../data/' + want + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(E.tuneWeights); } catch { $('it').innerHTML = '<p class="bad" style="padding:16px">Les affixes de cette base n’ont pas pu être chargés. Recharge la page.</p>'; return; }
  if (cls.id !== want) return; mods = files[want]; groups = E.groupMods(mods); if (!later) level();
}
function level() {
  ctx = U.make(mods, cls, st.ilvl); profils = D.presets(cls.label, cls.group, groups, st.ilvl, max());
  const n = { p: 0, s: 0 }; st.mods = st.mods.filter(x => (x.g ? G(x.g)?.tiers[x.tier] : x.s === 'p' || x.s === 's') && ++n[side(x)] <= max()); if (st.r < 2 && (n.p > st.r || n.s > st.r)) st.r = n.p > 1 || n.s > 1 ? 2 : 1;
  if (st.style != null && !profils[st.style]) st.style = null; render();
}

/* ---------- jugement de l'objet ---------- */
function view() {
  const items = st.mods.map(x => ({ ...x, id: x.g, g: x.g ? G(x.g) : null, s: side(x) })), si = st.style ?? A.style(items, profils), prof = profils[si], rates = items.map(x => A.rate(x, prof, st.ilvl));
  const kept = items.filter((x, i) => A.KEEP[rates[i]]), ideal = {}, n = s => kept.filter(k => k.g.s === s).length;
  for (const s of ['p', 's']) ideal[s] = A.ideals(s, kept, prof, groups, st.ilvl, st.skip, max() - n(s));
  const lv = A.levels(n('p'), n('s'), max()).filter(l => (l.l = l.l.filter(([p, s]) => A.goal(kept, ideal, p, s, st.ilvl))).length), def = max() === 2 ? 3 : 4;
  const goalN = lv.find(l => l.n === st.level) || lv.find(l => l.n === def) || lv[0] || null;
  return { items, si, prof, rates, kept, ideal, lv, level: goalN, n };
}
const emu = () => ({ r: st.r, a: st.mods.map(x => ({ i: x.g ? ctx.at.get(tierOf(x)) : -1, s: side(x), ...(x.fr && { fr: 1 }), ...(x.de && { de: 1 }), ...(x.cr && { cr: 1 }) })) });
const actOf = m => { const k = Object.keys(m), cat = k.find(n => /Catalyst$/.test(n)); return { n: k.find(n => !/^Omen/.test(n) && n !== cat) || k[0], om: k.filter(n => /^Omen/.test(n)), cat: cat || null }; };
const wantOf = l => l.map(x => { const t = x.g.tiers[x.tier]; return { k: x.g.k, s: x.g.s, f: x.g.f, g: x.g.g, l: t.l, low: E.nums(t.t)[0] ?? 0 }; });
const cfg = (list, goal) => ({ mods, cls: cls.id, group: cls.group, ilvl: st.ilvl, prices: idx.prices, priceKey: idx.date, baseCost: st.baseEx / idx.rates.exalted, disabled: A.OFF, goal, targets: list.map(x => M.target(x.g, x.tier)) });
const call = (l, [p, s]) => { const g = A.goal(V.kept, V.ideal, p, s, st.ilvl); return l.job({ type: 'options', cfg: cfg(g.list, g.goal), state: A.state(st.r, V.items, g.list) }).then(r => ({ ...r, split: [p, s] })); };

/* ---------- affichage ---------- */
function renderItem() {
  const opened = [...document.querySelectorAll('#it details[open]')].map(d => d.dataset.k), R = room();
  const row = (x, i) => { const g = x.g, t = g && g.tiers[x.tier], r = V.rates[i]; return `<div class="line ${g ? KC(g) : ''}"><div class="t"><b>${g ? esc(t.t) : SIDE[x.s] + ' sans intérêt'}</b><span class="tags">${g ? I.badge(x.tier) : ''}<span class="rate ${r}">${RATE[r]}</span>${x.fr ? '<span class="tag">Fractured</span>' : ''}${x.de ? '<span class="tag">Desecrated</span>' : ''}${x.cr ? '<span class="tag">Crafted</span>' : ''}</span></div>
    <details data-k="${i}"${opened.includes(String(i)) ? ' open' : ''}><summary>Modifier</summary><div class="row">${g ? `<label>Tier<select data-m="tier" data-i="${i}">${g.tiers.map((t, k) => `<option value="${k}"${k === x.tier ? ' selected' : ''}>T${k + 1} · ${esc(I.values(t.t))}</option>`).join('')}</select></label><label>Mon avis<select data-m="own" data-i="${i}">${[['', 'Avis de l’app'], ['ok', 'Je le garde'], ['no', 'Il ne me sert pas']].map(([v, n]) => `<option value="${v}"${(x.own || '') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}<label>État<select data-m="flag" data-i="${i}">${[['', 'Normal'], ['fr', 'Fractured'], ['de', 'Desecrated'], ['cr', 'Crafted']].map(([v, n]) => `<option value="${v}"${(x.fr ? 'fr' : x.de ? 'de' : x.cr ? 'cr' : '') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div><button type="button" data-del="${i}">Retirer cet affixe</button></details></div>`; };
  const part = s => { const l = V.items.map((x, i) => [x, i]).filter(([x]) => x.s === s), used = V.items.filter(x => x.g).map(x => x.g.f); return `<section class="affixes ${s}"><div class="side"><b>${SIDE[s]}s</b><span>${l.length} sur ${R || max()}</span></div>${l.map(([x, i]) => row(x, i)).join('')}${l.length < max() ? `<div class="line empty"><select class="stat none" data-add="${s}" aria-label="Ajouter un ${SIDE[s].toLowerCase()} présent sur l’objet"><option value="">Ajouter un ${SIDE[s].toLowerCase()} déjà présent</option>${I.options({ groups, side: s, ilvl: st.ilvl, used, src: g => g.src })}<optgroup label="Sans détail"><option value="#">Un ${SIDE[s].toLowerCase()} sans intérêt</option></optgroup></select></div>` : ''}</section>`; };
  const junk = V.rates.filter(r => r === 'low' || r === 'no').length, box = $('it'); box.className = 'item r' + st.r;
  box.innerHTML = `<header>${esc(base.n)}<small>${esc(clsName(cls))} · item level ${st.ilvl}</small></header>${base.im ? `<div class="props">${base.im.map(x => `<b>${esc(x)}</b>`).join('')}</div>` : ''}<div class="side"><span>Rareté</span><select id="rar">${['Normal', 'Magic', 'Rare'].map((n, i) => `<option value="${i}"${i === st.r ? ' selected' : ''}>${n}</option>`).join('')}</select></div>${part('p')}${part('s')}`;
  $('tools').innerHTML = `<button type="button" data-t="undo"${st.hist.length ? '' : ' disabled'}>Annuler</button><button type="button" data-t="blank"${st.mods.length || st.r ? '' : ' disabled'}>Repartir d’une base blanche</button>`;
  return junk;
}
function renderIdeal() {
  const end = finished(), list = ['p', 's'].flatMap(s => V.ideal[s]), best = sols?.list?.[0], O = best && U.odds(ctx, emu(), actOf(best.mats), wantOf(list)), taken = s => V.items.filter((x, i) => x.s === s && !A.KEEP[V.rates[i]]).length;
  const n = V.kept.length, bad = V.items.length - n, sum = !V.items.length ? 'Ta base est vierge. Voici ce qu’il faut chercher en premier.' : `${n ? `${n} affixe${n > 1 ? 's' : ''} à garder` : 'Aucun affixe à garder'}${bad ? `, ${bad} qui ${bad > 1 ? 'prennent' : 'prend'} une place pour rien` : ''}. ${end ? list.length ? 'Ton objet est terminé. Pour être optimal, il lui manque seulement ceci.' : 'Ton objet est terminé.' : list.length ? 'Voici les meilleurs pour compléter.' : 'Rien à ajouter.'}`;
  $('ideal').innerHTML = `<p class="lead">${sum}</p>${profils.length > 1 ? `<label class="field short">Style de l’objet<select id="style"><option value="">Choisi par l’app : ${esc(profils[A.style(V.items, profils)].name)}</option>${profils.map((p, i) => `<option value="${i}"${st.style === i ? ' selected' : ''}>${esc(p.name)}, ${esc(p.desc.toLowerCase())}</option>`).join('')}</select></label>` : ''}
  <ul class="goals">${list.map((x, i) => `<li class="${x.g.s} ${KC(x.g)}"><b>${esc(x.g.g)}</b><small>${SIDE[x.g.s]}, T${x.tier + 1}${x.tier ? ' ou mieux' : ''} : ${esc(I.values(x.g.tiers[x.tier].t))}</small><strong>${O?.each?.[i] != null && O.adds ? `<span class="${tone(O.each[i])}">${pct(O.each[i])}</span><small>prochaine orbe</small>` : ''}</strong><button type="button" class="x" data-skip="${esc(x.g.id)}" aria-label="Remplacer ${esc(x.g.g)}">✕</button></li>`).join('')}</ul>
  ${['p', 's'].filter(s => !end && taken(s) && V.ideal[s].length > max() - V.items.filter(x => x.s === s).length).map(s => `<p class="mid">${taken(s)} ${SIDE[s].toLowerCase()}${taken(s) > 1 ? 's' : ''} sans intérêt : il faudra ${taken(s) > 1 ? 'les' : 'le'} remplacer pour avoir tous ces ${SIDE[s].toLowerCase()}s.</p>`).join('')}
  <p class="dim">La croix remplace un affixe qui ne sert pas à ton personnage.${st.skip.length ? ' <button type="button" class="ghost" id="unskip">Remettre les affixes écartés</button>' : ''} Le classement vient de guides de la 1.0, pas de ventes réelles.</p>`;
}
const WHY = { best: 'Conseillé', plain: 'Sans omen', chance: 'Plus de chances à ce tirage', other: 'Autre méthode' };
const NAME = n => max() === 2 ? { 2: 'Jewel correct', 3: 'Bon Jewel', 4: 'Jewel optimal' }[n] : { 3: 'Objet correct', 4: 'Bon objet', 5: 'Très bon objet', 6: 'Objet optimal' }[n];
const matsText = m => Object.entries(m).map(([n, q]) => `<span class="mat">${q > 1 ? q + ' × ' : ''}${Tip.name(n)}</span>`).join('');
/* Ce que la méthode retire et ajoute sur cet objet précis, en une phrase. */
function effect(a) {
  const { P, gone, no } = steps(a); if (no) return `${esc(no)}.`; const om = Object.keys(a.mats), has = x => om.some(n => n.includes(x)), only = has('Sinistral') ? 'préfixe' : has('Dextral') ? 'suffixe' : 'affixe', out = [...new Set(gone.map(i => SIDE[V.items[i].s].toLowerCase()))], one = `un ${out.length === 1 ? out[0] : 'affixe'} au hasard`, got = P.give && (P.give.length > 1 ? 'un affixe de l’Essence' : P.give[0].t);
  if (a.type === 'desecrate') return risky(a) ? `Retire d’abord ${one}, puis te montre 3 ${only}s : tu en gardes un.` : `Te montre 3 ${only}s : tu en gardes un. Ne retire rien, car il reste une place.`;
  if (a.type === 'annul') return has('of Light') ? 'Retire l’affixe Desecrated, sans rien ajouter.' : `Retire ${one}, sans rien ajouter.`;
  if (a.type === 'chaos') return `Retire ${has('Whittling') ? 'l’affixe de plus petit niveau' : one}, puis ajoute un affixe au hasard.`;
  if (a.type === 'pessence') return `Retire ${one}, puis ajoute ${got}.`;
  if (a.type === 'fracture') return 'Fixe un affixe au hasard : il ne pourra plus partir. Ne retire et n’ajoute rien.';
  if (a.type === 'essence') return `Rend l’objet Rare et ajoute ${got}. Ne retire rien.`;
  const n = P.add?.n || 1; return `${{ transmute: 'Rend l’objet Magic et ajoute', regal: 'Rend l’objet Rare et ajoute', alchemy: 'Rend l’objet Rare et ajoute' }[a.type] || 'Ajoute'} ${n > 1 ? n : 'un'} ${only}${n > 1 ? 's' : ''} au hasard${a.type === 'catalyse' ? ', en favorisant un type de stat' : ''}. Ne retire rien.`;
}
/* Une désécration qui commence par retirer un affixe : toutes les places utiles sont prises. */
const risky = a => a.type === 'desecrate' && steps(a).gone?.length > 0;
/* Objet plein avec au plus un affixe sans intérêt : le modifier fait surtout perdre. */
const finished = () => st.r === 2 && V.items.length === 2 * max() && V.kept.length >= 2 * max() - 1;
function renderNext() {
  const box = $('next'), S = sols, said = note ? `<p><b>${esc(note)}</b></p>` : ''; box.classList.toggle('busy', S === 'wait');
  const end = finished(), folded = [...box.querySelectorAll('details[open]')].length > 0;
  if (end) {
    const n = V.kept.length, all = 2 * max(), top = `${said}<p class="verdict good">Objet terminé, garde-le</p><p>Ses ${all} places sont prises et ${n === all ? 'tous ses affixes sont utiles' : `${n} affixes sur ${all} sont utiles`}. ${n === all ? '' : 'Continuer risque surtout de lui faire perdre un bon affixe. '}${Tip.name('Divine Orb', 'Un Divine Orb')} peut relancer les valeurs, sans changer les affixes : une bonne valeur peut baisser.</p>`;
    const ok = V.level && S !== 'wait' && S?.ok && S.list?.length; box.innerHTML = top + (V.level && (S === 'wait' || !S) ? '<p class="dim">Calcul des tentatives possibles en cours.</p>' : ok ? risk(S.list.map((a, i) => i), `Pour passer au palier « ${NAME(V.level.n)} », ${V.level.n} affixes utiles, il faut ${money(S.x)} en moyenne, en comptant les objets perdus. Tu as ${pct(S.save)} de chances d’y arriver sans perdre celui-ci.`, folded) : ''); return;
  }
  if (!V.level) { box.innerHTML = `${said}<p class="verdict mid">Aucun autre affixe idéal à cet item level.</p><p>Change le style de l’objet ou remets les affixes écartés pour continuer.</p>`; return; }
  if (S === 'wait' || !S) { box.innerHTML = `${said}<p>Calcul des solutions en cours, quelques secondes.</p>`; return; }
  if (!S.ok || S.done || !S.list?.length) { box.innerHTML = `<p class="verdict bad">Arrête cet objet</p><p>Aucune orbe ne permet d’atteindre ce palier depuis cet état. Repars d’une base blanche ou choisis un autre palier.</p>`; return; }
  const warn = S.cheaper && st.mods.length ? `<div class="panel"><p class="verdict bad">Mieux vaut repartir d’une base blanche</p><p>Cet objet a trop peu de chances d’aboutir : une orbe de plus dessus coûterait plus qu’elle ne rapporte. Depuis une base blanche, ce palier demande <b>${money(S.blank)}</b> en moyenne.</p><button type="button" class="main" data-go="blank">Repartir d’une base blanche</button></div>` : st.mods.length && S.blank - S.x < .1 * S.blank ? `<p class="mid">Cet objet ne t’avance presque pas : finir coûte ${money(S.x)} en moyenne, contre ${money(S.blank)} depuis une base blanche.</p>` : '';
  const L = S.list.map((a, i) => i), safe = L.filter(i => !risky(S.list[i])), bad = L.filter(i => risky(S.list[i]));
  box.innerHTML = `${said}<p class="lead">Palier visé : <b>${NAME(V.level.n)}</b>, ${V.level.n} affixes utiles. ${S.cheaper && st.mods.length ? '' : st.mods.length ? `Tu as ${pct(S.save)} de chances d’y arriver sans jeter cet objet.` : `Il faut environ ${nf(Math.max(1, S.bases), S.bases < 10 ? 1 : 0)} bases en moyenne.`}</p>${warn}${cards(safe, warn && S.cheaper, true)}${safe.length ? '' : '<p>Toutes les places utiles sont prises : il ne reste que des tentatives qui retirent d’abord un affixe.</p>'}${bad.length ? risk(bad, 'Toutes les places utiles sont prises : ces méthodes retirent d’abord un affixe au hasard.', folded || open != null && bad.includes(open)) : ''}<p class="dim">Survole ou touche le nom d’une orbe pour lire ce qu’elle fait.</p>`;
}
/* Tentatives qui peuvent abîmer l'objet, dans une partie fermée. */
const risk = (l, intro, opened) => `<details class="fold risk"${opened || l.includes(open) ? ' open' : ''}><summary><b>Tenter mieux (risqué)</b><small>Tu peux perdre un bon affixe</small></summary><div class="in"><p>${intro}</p>${cards(l, true, false)}<p class="dim">Survole ou touche le nom d’une orbe pour lire ce qu’elle fait.</p></div></details>`;
/* l : rangs des solutions à montrer. best : la première est mise en avant. */
function cards(l, off, best) {
  const S = sols, act = emu(), W = wantOf(A.goal(V.kept, V.ideal, ...S.split, st.ilvl).list);   // chances exactes, les mêmes que dans le Simulateur
  return l.length ? `<div class="sols">${l.map((i, k) => {
    const a = S.list[i], O = U.odds(ctx, act, actOf(a.mats), W); if (!O.no) { a.gain = O.fracture ?? O.gain; a.lost = O.loss; }
    const adds = !['annul', 'fracture'].includes(a.type), main = best && !k, held = main && S.cheaper && st.mods.length, lose = (steps(a).gone || []).filter(g => A.KEEP[V.rates[g]]).map(g => V.items[g].g.tiers[V.items[g].tier].t), why = main ? held ? 'Si tu continues quand même' : WHY.best : best || a.why !== 'best' ? WHY[a.why === 'best' ? 'other' : a.why] : 'La moins chère';
    return `<article class="sol ${main && !off ? 'best' : ''}"><span class="why">${why}</span><div class="mats">${matsText(a.mats)}</div><p>${effect(a)}</p>${!best && lose.length ? `<p class="bad">Tu peux perdre : ${lose.map(esc).join(' ; ')}.</p>` : ''}<dl>${adds ? `<dt>Chance d’avoir un affixe utile</dt><dd class="${tone(a.gain)}">${one(a.gain)}</dd>` : a.type === 'fracture' ? `<dt>Chance de fixer un affixe utile</dt><dd class="${tone(a.gain)}">${one(a.gain)}</dd>` : ''}${a.lost > 1e-6 ? `<dt>Risque de perdre un affixe utile</dt><dd class="bad">${one(a.lost)}</dd>` : ''}<dt>Prix de ce tirage</dt><dd>${money(a.cost)}</dd><dt>Coût moyen jusqu’au palier</dt><dd>${money(a.x + (st.mods.length ? 0 : st.baseEx / idx.rates.exalted))}</dd></dl>${open === i ? form(a) : `<button type="button" class="${main && !held ? 'main' : ''}" data-use="${i}">J’ai utilisé cette orbe</button>`}</article>`;
  }).join('')}</div>` : '';
}
/* Saisie du résultat : ce qui a disparu, puis ce qui est apparu. */
const steps = a => { const it = emu(), P = U.plan(ctx, it, actOf(a.mats)); if (P.no) return P; const gone = [...new Set(P.pre.flatMap(([, x]) => it.a.filter(e => !x.a.some(y => y === e || y.fr && !e.fr && y.i === e.i && y.s === e.s)).map(e => it.a.indexOf(e))))]; return { P, gone: P.pre.some(([, x]) => x.a.length < it.a.length) ? gone : [], mayStay: P.pre.some(([, x]) => x.a.length === it.a.length), r: P.pre[0][1].r }; };
function form(a) {
  const T = steps(a); if (T.no) return `<p class="mid">${esc(T.no)}.</p>`; const { P, gone } = T, name = i => { const x = V.items[i]; return x.g ? x.g.tiers[x.tier].t : SIDE[x.s] + ' sans intérêt'; }, on = P.add?.side || (P.reveal && new Set(P.pre.map(x => x[2])).size === 1 ? P.pre[0][2] : null), n = P.add?.n || (P.reveal ? 1 : 0), lim = T.r === 2 ? max() : T.r, sides = (on ? [on] : ['p', 's']).filter(s => P.pre.some(([, x]) => U.count(ctx, x, s) < lim)), used = V.items.filter(x => x.g).map(x => x.g.f), all = ['p', 's'].flatMap(s => V.ideal[s]);
  const opt = () => `<option value="">Choisir</option><optgroup label="Affixes idéaux">${all.filter(x => sides.includes(x.g.s)).map(x => `<option value="${esc(x.g.id)}">${esc(x.g.g)}</option>`).join('')}</optgroup><optgroup label="Raté, sans détail">${sides.map(s => `<option value="#${s}">Un ${SIDE[s].toLowerCase()} sans intérêt</option>`).join('')}</optgroup>${sides.map(s => I.options({ groups: groups.filter(g => g.k === 'n' || P.reveal && (g.k === (P.reveal.alt ? 'o' : 'd'))), side: s, ilvl: st.ilvl, used }).replace(/label="/g, `label="${SIDE[s]}s, `)).join('')}`;
  return `<div class="res" id="res">${P.fracture ? `<label>Affixe fixé<select data-fix>${st.mods.map((x, i) => x.de ? '' : `<option value="${i}">${esc(name(i))}</option>`).join('')}</select></label>` : ''}${gone.length > 1 || gone.length && T.mayStay ? `<label>Affixe disparu<select data-gone>${T.mayStay ? '<option value="">Aucun</option>' : ''}${gone.map(i => `<option value="${i}">${esc(name(i))}</option>`).join('')}</select></label>` : ''}${P.give && P.give.length > 1 ? `<label>Affixe reçu<select data-give>${P.give.map((m, i) => `<option value="${i}">${esc(m.t)}</option>`).join('')}</select></label>` : ''}${Array.from({ length: n }, (_, k) => `<div><label>${P.reveal ? 'Affixe choisi' : n > 1 ? `Affixe obtenu, ${k + 1} sur ${n}` : 'Affixe obtenu'}<select data-got="${k}">${opt()}</select></label><div data-tier="${k}"></div></div>`).join('')}<p class="bad" id="res-msg" role="status" hidden></p><div class="outs"><button type="button" class="main" data-ok>Valider le résultat</button><button type="button" class="ghost" data-cancel>Fermer</button></div></div>`;
}
function submit(a) {
  const T = steps(a), R = $('res'), P = T.P, err = t => { $('res-msg').hidden = false; $('res-msg').textContent = t; }; let l = structuredClone(st.mods);
  if (P.fracture) l[+R.querySelector('[data-fix]').value].fr = 1;
  const g = R.querySelector('[data-gone]'), out = g ? g.value : T.gone.length === 1 ? T.gone[0] : ''; if (out !== '') l.splice(+out, 1);
  if (P.give) { const m = P.give[+(R.querySelector('[data-give]')?.value || 0)], w = place(m); l.push({ ...(w || { s: m.s }), cr: 1, ...(P.br && { fr: 1 }) }); }
  for (const s of R.querySelectorAll('[data-got]')) {
    if (!s.value) return err('Indique ce que tu as obtenu.'); const f = P.reveal ? { de: 1 } : {};
    if (s.value[0] === '#') l.push({ s: s.value[1], ...f }); else { if (l.some(x => x.g && G(x.g).f === G(s.value).f)) return err('L’objet a déjà un affixe de cette famille.'); l.push({ g: s.value, tier: +R.querySelector(`[data-tier="${s.dataset.got}"] select`).value, ...f }); }
  }
  for (const s of ['p', 's']) if (l.filter(x => side(x) === s).length > (T.r === 2 ? max() : T.r)) return err(`Il n’y a plus de place pour ce ${SIDE[s].toLowerCase()}. Vérifie le résultat.`);
  const before = st.mods.map(x => x.g || x.s), had = V.items.length; change({ r: T.r, mods: l });
  const got = V.items.map((x, i) => [x, i]).filter(([x]) => !before.includes(x.g?.id || x.s)).concat(l.length > had ? V.items.map((x, i) => [x, i]).filter(([x, i]) => !x.g && i === l.length - 1 && before.includes(x.s)) : []);
  note = `Résultat noté. ${got.map(([x, i]) => x.g ? `${x.g.tiers[x.tier].t} : ${RATE[V.rates[i]].toLowerCase()}.` : `Un ${SIDE[x.s].toLowerCase()} sans intérêt.`).join(' ')}`; renderNext(); $('suite').scrollIntoView();
}
/* Affixe d'une Essence, exprimé avec le tier normal équivalent quand il existe. */
function place(m) {
  const own = groups.find(g => g.tiers.includes(m)); if (own) return { g: own.id, tier: own.tiers.indexOf(m) };
  const g = groups.find(g => g.k === 'n' && g.s === m.s && g.f === m.f && U.same(m, g)), v = x => { const n = E.nums(x.t); return n.length > 1 ? (n[0] + n[1]) / 2 : n[0]; }; if (!g) return null;
  const k = g.tiers.findIndex(t => (E.nums(t.t)[0] ?? 0) <= v(m)); return { g: g.id, tier: k < 0 ? g.tiers.length - 1 : k };
}
function change(o) { st.hist.push({ r: st.r, mods: st.mods }); if (st.hist.length > 60) st.hist.shift(); Object.assign(st, o); note = ''; render(); }

function renderLevels(R) {
  const now = V.kept.length; $('levels').innerHTML = `${V.lv.length ? `<ul class="lv">${V.lv.map(l => { const r = R[l.n]; return `<li><button type="button" data-lv="${l.n}" aria-pressed="${V.level === l}"><span>${NAME(l.n) || l.n + ' affixes utiles'}</span><small>${l.n} affixes utiles${r?.ok ? `, 9 fois sur 10 sous ${money(r.q[180] + (st.mods.length ? 0 : st.baseEx / idx.rates.exalted))}` : ''}</small><strong>${r ? r.ok && r.list?.length ? money(st.mods.length ? Math.min(r.x, r.blank) : r.x + st.baseEx / idx.rates.exalted) : 'Impossible' : '…'}</strong></button></li>`; }).join('')}</ul>` : ''}<p class="dim">${now ? `Ton objet a ${now} affixe${now > 1 ? 's' : ''} utile${now > 1 ? 's' : ''}. ` : ''}Un affixe est utile à 2 tiers au plus du meilleur accessible. Prix des orbes du ${idx.date.split('-').reverse().join('/')}. Forgemarks et Bloodvials ne sont pas proposés ici.</p>`;
}
function renderRecents() {
  const l = Mem.list('craft').sort((a, b) => (b.pin || 0) - (a.pin || 0) || b.ts - a.ts);
  $('recents').innerHTML = l.length ? `<details class="fold"><summary><b>Mes objets récents</b><small>${l.length} dans ce navigateur</small></summary><div class="in"><ul class="saved">${l.map(x => `<li class="${x.pin ? 'on' : ''}"><div><b>${esc(x.name)}</b><small>${esc(x.info)}</small><small>${Mem.ago(x.ts)}${x.pin ? ', gardé' : ''}</small></div><button type="button" data-r="open" data-id="${esc(x.id)}">Ouvrir</button><button type="button" data-r="pin" data-id="${esc(x.id)}">${x.pin ? 'Ne plus garder' : 'Garder'}</button><button type="button" class="ghost" data-r="forget" data-id="${esc(x.id)}">Supprimer</button></li>`).join('')}</ul></div></details>` : '';
}
const snap = () => { const { hist, ...o } = st; return structuredClone(o); };
async function render() {
  const my = ++seq; open = null; V = view(); sols = V.level ? 'wait' : null; const all = V.level ? A.goal(V.kept, V.ideal, ...V.level.l[0], st.ilvl).list : [];
  Mem.put(KEY, { ...st, targets: all.map(x => ({ g: x.g.id, tier: x.tier })) });
  if (used && st.mods.length) rid = Mem.remember('craft', rid, { key: JSON.stringify([st.base, st.ilvl, st.r, st.mods]), name: base.n, info: V.items.map(x => x.g ? `${I.short(x.g)} T${x.tier + 1}` : SIDE[x.s] + ' sans intérêt').join(', '), st: snap() });
  renderItem(); renderIdeal(); renderNext(); const R = {}; renderLevels(R); renderRecents(); if (!V.level) return;
  L1.clear(); L2.clear(); const pick = l => l.filter(r => r?.ok && r.list?.length).sort((a, b) => a.x - b.x)[0] || { ok: false };
  const lv = V.level, r = []; for (const c of lv.l) { r.push(await call(L1, c)); if (my !== seq) return; }
  R[lv.n] = sols = pick(r); renderIdeal(); renderNext(); renderLevels(R);
  for (const l of V.lv) if (l !== lv) { const r = []; for (const c of l.l) { r.push(await call(L2, c)); if (my !== seq) return; } R[l.n] = pick(r); renderLevels(R); }
}

/* ---------- actions ---------- */
$('it').addEventListener('change', e => {
  const t = e.target, l = structuredClone(st.mods), n = s => l.filter(x => side(x) === s).length; let r = st.r;
  if (t.id === 'rar') { r = +t.value; const k = { p: 0, s: 0 }; return change({ r, mods: l.filter(x => ++k[side(x)] <= (r === 2 ? max() : r)) }); }
  if (t.dataset.add && t.value) { const g = t.value !== '#' && G(t.value); l.push(g ? { g: g.id, tier: Math.max(0, M.topTier(g, st.ilvl)), ...(g.k === 'd' || g.k === 'o' ? { de: 1 } : g.k === 'e' ? { cr: 1 } : {}) } : { s: t.dataset.add }); r = Math.max(r, n('p') > 1 || n('s') > 1 ? 2 : 1); }
  else if (t.dataset.m) { const x = l[+t.dataset.i]; if (t.dataset.m === 'tier') x.tier = +t.value; if (t.dataset.m === 'own') { delete x.own; if (t.value) x.own = t.value; } if (t.dataset.m === 'flag') { for (const f of ['fr', 'de', 'cr']) { delete x[f]; if (t.value === f) l.forEach(y => delete y[f]); } if (t.value) x[t.value] = 1; } } else return;
  change({ r, mods: l });
});
$('it').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (b) { const l = structuredClone(st.mods); l.splice(+b.dataset.del, 1); change({ mods: l }); } });
const toBlank = () => { rid = null; change({ r: 0, mods: [] }); };
$('tools').addEventListener('click', e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t === 'undo') { Object.assign(st, st.hist.pop()); note = ''; render(); } if (t === 'blank') toBlank(); });
$('ideal').addEventListener('click', e => { const b = e.target.closest('[data-skip]'); if (b) { st.skip.push(b.dataset.skip); render(); } if (e.target.id === 'unskip') { st.skip = []; render(); } });
$('ideal').addEventListener('change', e => { if (e.target.id === 'style') { st.style = e.target.value === '' ? null : +e.target.value; st.skip = []; render(); } });
$('levels').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (b) { st.level = +b.dataset.lv; render(); $('suite').scrollIntoView(); } });
$('next').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) { toBlank(); return $('objet').scrollIntoView(); }
  if (b.dataset.use) { open = +b.dataset.use; renderNext(); const f = $('res')?.querySelector('select,button'); f?.focus({ preventScroll: true }); $('res')?.scrollIntoView({ block: 'nearest' }); }
  if ('cancel' in b.dataset) { open = null; renderNext(); } if ('ok' in b.dataset) submit(sols.list[open]);
});
$('next').addEventListener('change', e => {
  const k = e.target.dataset.got; if (k == null) return; const g = e.target.value && e.target.value[0] !== '#' && G(e.target.value), a = sols.list[open], F = U.orb(ctx, actOf(a.mats).n).F || 0, best = g && Math.max(0, M.topTier(g, st.ilvl));
  $('res').querySelector(`[data-tier="${k}"]`).innerHTML = g ? `<label style="margin-top:8px">Tier obtenu<select>${g.tiers.map((t, i) => t.l <= st.ilvl && (t.l >= F || i === best || g.k !== 'n') ? `<option value="${i}">T${i + 1} · ${esc(I.values(t.t))}</option>` : '').join('')}</select></label>` : ''; $('res-msg').hidden = true;
});
$('readpaste').addEventListener('click', async () => {
  const raw = $('paste').value, msg = $('pastemsg'), h = raw.trim() && I.header(raw, idx.classes); if (!h) { msg.textContent = raw.trim() ? 'Base non reconnue. Le texte doit venir du jeu en anglais.' : 'Colle d’abord le texte de l’objet.'; return; }
  if (h.cls.id !== st.cls) Object.assign(st, { style: null, skip: [] }); st.cls = h.cls.id; st.base = h.base.n; blank(); rid = null; if (h.ilvl) st.ilvl = Math.min(100, h.ilvl); await load(true);
  let { out, miss } = I.mods(raw, groups); if (!out.length && h.r) { const n = groups.filter(g => g.k === 'n'); out = I.linesOf(raw).map(I.tidy).map(x => /\d/.test(x) && I.match(x, n)).filter(Boolean); }
  st.r = h.r; st.mods = out.map(x => ({ ...(x.g ? { g: x.g, tier: x.tier } : { s: x.s }), ...(x.fr && { fr: 1 }), ...(x.de && { de: 1 }), ...(x.cr && { cr: 1 }) })); level();
  msg.textContent = !h.r ? 'Base blanche reconnue.' : `${st.mods.length} affixe${st.mods.length > 1 ? 's' : ''} lu${st.mods.length > 1 ? 's' : ''}${miss.length ? `, dont non reconnus : ${miss.join(' ; ')}` : ''}.${st.mods.length ? '' : ' Utilise Ctrl+Alt+C en jeu, ou ajoute les affixes à la main.'}`;
  if (st.mods.length && !miss.length) { $('pastebox').open = false; $('it').scrollIntoView({ block: 'nearest' }); }
});
$('recents').addEventListener('click', e => { const b = e.target.closest('[data-r]'), x = b && Mem.list('craft').find(x => x.id === b.dataset.id); if (!x) return; if (b.dataset.r === 'open') { st = tidy(x.st); rid = x.id; load(); $('objet').scrollIntoView(); } else { Mem[b.dataset.r]('craft', x.id); renderRecents(); } });
PoeFeedback.context = () => ({ text: V ? `Page : Craft\nBase : ${base.n}, item level ${st.ilvl}, ${['Normal', 'Magic', 'Rare'][st.r]}\nAffixes : ${V.items.map((x, i) => `${x.g ? x.g.tiers[x.tier].t : x.s} (${RATE[V.rates[i]]})`).join(' ; ') || 'aucun'}\nAffixes idéaux : ${['p', 's'].flatMap(s => V.ideal[s]).map(x => x.g.g).join(' ; ')}\nSolutions : ${sols?.list?.map(a => Object.keys(a.mats).join(' + ')).join(' | ') || 'aucune'}\nPrix du ${idx.date}` : 'Page : Craft' });

/* Remet en forme un état lu dans le navigateur ou dans un lien. */
const tidy = s => {
  const mod = x => x && (typeof x.g === 'string' ? { g: x.g, tier: Math.max(0, x.tier | 0) } : { s: x.s === 's' ? 's' : 'p' }), f = x => ({ ...mod(x), ...(['ok', 'no'].includes(x.own) && { own: x.own }), ...(x.fr && { fr: 1 }), ...(x.de && { de: 1 }), ...(x.cr && { cr: 1 }) }), list = l => Array.isArray(l) ? l.filter(Boolean).map(f) : [], r = v => Math.min(2, Math.max(0, v | 0));
  return { cls: String(s.cls), base: String(s.base), ilvl: Math.min(100, Math.max(1, s.ilvl | 0 || 82)), baseEx: s.baseEx >= 0 ? +s.baseEx : 6, r: r(s.r), mods: list(s.mods), style: Number.isInteger(s.style) ? s.style : null, skip: Array.isArray(s.skip) ? s.skip.filter(x => typeof x === 'string') : [], level: Number.isInteger(s.level) ? s.level : null, hist: Array.isArray(s.hist) ? s.hist.filter(Boolean).map(h => ({ r: r(h.r), mods: list(h.mods) })) : [] };
};
async function start() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.cls) st = tidy(s); } catch { }
  const link = location.hash.match(/^#c=([\w-]+)/);   // lien de l'onglet Bases chères
  if (link) try { const o = JSON.parse(decodeURIComponent(escape(atob(link[1].replace(/-/g, '+').replace(/_/g, '/'))))); st = tidy({ ...o, baseEx: st.baseEx, r: o.item?.r, mods: o.item?.mods, hist: [] }); used = true; history.replaceState(null, '', location.pathname); } catch { }
  try { const get = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }), [a, b] = await Promise.all([get('../data/index.json'), get('../data/prices.json')]); idx = I.tidyIndex({ ...a, ...b }); } catch { $('it').innerHTML = '<p class="bad" style="padding:16px">Les données n’ont pas pu être chargées. Recharge la page.</p>'; return; }
  load();
}
start();
}
