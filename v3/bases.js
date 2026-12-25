/* Page « Bases chères » : meilleures bases Magic par type et test d'une base trouvée. Elle ne modifie pas le craft en cours. */
{
const $ = i => document.getElementById(i), E = PoeEngine, D = PoeDemand, M = PoeMagic, I = PoeItem;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const KEY = 'atelier-poe2-v3-bases', files = {};
let idx, all, tradeIds = {}, cls, base, mods = [], groups = [], profils = [], shown = [], seq = 0, seqTop = 0;
let st = { cls: 'Bows', base: 'Fanatic Bow', ilvl: 82, baseEx: 6, p: null, s: null };   // p et s : { g, tier } ou null
const G = id => groups.find(g => g.id === id);
const jewel = () => cls.group === 'jewel';
function money(v) { if (v >= 1) return nf(v, v < 10 ? 1 : 0) + ' div'; const c = v * idx.rates.chaos; return c >= 1 ? nf(c, c < 10 ? 1 : 0) + ' chaos' : nf(v * idx.rates.exalted, 1) + ' ex'; }
const pct = p => p >= .9995 ? '100 %' : p >= .1 ? nf(p * 100, 0) + ' %' : p >= .001 ? nf(p * 100, 1) + ' %' : p > 0 ? 'moins de 0,1 %' : '0 %';
const LABEL = { str: 'Armour', dex: 'Evasion', int: 'Energy Shield', str_dex: 'Armour / Evasion', str_int: 'Armour / Energy Shield', dex_int: 'Evasion / Energy Shield', str_dex_int: 'Toutes défenses' };
const clsName = c => c.group === 'jewel' ? c.bases[0].n : c.label + (c.attr ? ' (' + LABEL[c.attr] + ')' : '');
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { } };

/* ---------- calculs en arrière-plan ---------- */
let worker = null, jid = 0; const wait = new Map();
try { worker = new Worker('worker.js'); worker.onmessage = e => { wait.get(e.data.id)?.res(e.data.r); wait.delete(e.data.id); }; worker.onerror = () => { worker = null; for (const w of wait.values()) w.res(PoeJob(w.m)); wait.clear(); }; } catch { worker = null; }
const job = m => new Promise(res => { m.id = ++jid; if (worker) { wait.set(m.id, { res, m }); worker.postMessage(m); } else setTimeout(() => { try { res(PoeJob(m)); } catch { res({ ok: false }); } }, 20); });
const cfg = extra => ({ mods, cls: cls.id, group: cls.group, ilvl: st.ilvl, prices: idx.prices, priceKey: idx.date, baseCost: st.baseEx / idx.rates.exalted, disabled: [], ...extra });
const costs = lists => job({ type: 'magic', cfg: cfg({ disabled: M.OFF, magic: true }), lists: lists.map(l => l.map(x => M.target(x.g, x.tier))) });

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
function choose(c, b, mine) { closeR(); $('q').blur(); used = true; rid = null; if (c.id !== st.cls) st.p = st.s = null; st.cls = c.id; st.base = b.n; if (mine) Object.assign(st, mine); return load(); }
$('ilvl').addEventListener('change', e => { st.ilvl = Math.min(100, Math.max(1, parseInt(e.target.value) || 82)); e.target.value = st.ilvl; level(); });
$('basecost').addEventListener('change', e => { st.baseEx = Math.max(0, parseFloat(e.target.value) || 0); level(); });
async function load() {
  cls = idx.classes.find(c => c.id === st.cls) || idx.classes[0]; base = cls.bases.find(b => b.n === st.base) || cls.bases[0]; st.cls = cls.id; st.base = base.n; $('q').value = base.n; const want = cls.id;
  try { files[want] = files[want] || await fetch('../data/' + want + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(E.tuneWeights); } catch { $('verdict').innerHTML = '<p class="bad">Les affixes de cette base n’ont pas pu être chargés. Recharge la page.</p>'; return; }
  if (cls.id !== want) return; mods = files[want]; groups = E.groupMods(mods); level();
}
function level() {
  profils = D.presets(cls.label, cls.group, groups, st.ilvl, jewel() ? 2 : 3);
  for (const s of ['p', 's']) { const g = st[s] && G(st[s].g); if (!g || g.s !== s || g.k !== 'n' || M.topTier(g, st.ilvl) < 0) st[s] = null; else st[s].tier = Math.min(g.tiers.length - 1, Math.max(st[s].tier, M.topTier(g, st.ilvl))); }
  renderTop(); render();
}

/* ---------- base trouvée ---------- */
function render() {
  save();
  const slot = (s, name) => {
    const x = st[s], g = x && G(x.g);
    return `<section class="affixes ${s}"><div class="side"><b>${name}</b><span class="tags">${g ? I.badge(x.tier) + I.pill(g) : ''}</span></div><div class="mod"><select id="mod-${s}" class="stat ${g ? 'k-' + I.kind(g)[0] : 'none'}" aria-label="${name}"><option value="">Aucun ${name.toLowerCase()}</option>${I.options({ groups, side: s, ilvl: st.ilvl, current: x?.g, all: false })}</select>${g ? `<select id="tier-${s}" aria-label="Tier obtenu">${M.reach(g, st.ilvl).map(t => { const i = g.tiers.indexOf(t); return `<option value="${i}"${i === x.tier ? ' selected' : ''}>T${i + 1} · ${esc(I.values(t.t))}</option>`; }).join('')}</select>` : ''}</div></section>`;
  };
  $('mine').innerHTML = `<header>${esc(base.n)}<small>Magic · ${esc(clsName(cls))} · item level ${st.ilvl}</small></header>${base.im ? `<div class="props">${base.im.map(x => `<b>${esc(x)}</b>`).join('')}</div>` : ''}${slot('p', 'Préfixe')}${slot('s', 'Suffixe')}`;
  check();
}
$('mine').addEventListener('change', e => {
  const m = e.target.id.match(/^(mod|tier)-([ps])$/); if (!m) return; const s = m[2];
  if (m[1] === 'tier') st[s].tier = +e.target.value; else st[s] = e.target.value ? { g: e.target.value, tier: M.topTier(G(e.target.value), st.ilvl) } : null;
  const id = e.target.id; render(); $(id)?.focus();
});
const line = x => `${esc(I.short(x.g))} T${x.tier + 1}`;
function trade(list) {
  const f = list.map(x => I.statFilters(tradeIds, cls, x.g, x.tier)), miss = list.filter((x, i) => !f[i]);
  return { href: I.tradeHref(idx.league, base.n, [{ type: 'and', filters: f.flatMap(a => a || []) }], 'magic'), miss };
}
const tradeLink = (list, text) => { const u = trade(list); return `<a href="${esc(u.href)}" target="_blank" rel="noopener">${text}</a>${u.miss.length ? ` <span class="dim">(filtre à ajouter à la main : ${u.miss.map(line).join(', ')})</span>` : ''}`; };
const mats = m => esc(Object.entries(m).map(([n, q]) => (q > 1 ? q + ' × ' : '') + n).join(' + '));
/* Lien vers la page de craft, avec cette base et l'objet Rare conseillé. */
function craftLink(items, P) {
  const o = { base: st.base, cls: st.cls, ilvl: st.ilvl, mode: 'souple', preset: null, targets: P.list.map(t => ({ g: t.g.id, tier: t.tier, role: t.role })), any: { p: P.any.p || 1, s: P.any.s || 1 }, item: { r: 1, mods: items.map(x => ({ g: x.g.id, tier: x.tier })) } };
  o.start = o.item;   // la recette part de cette base
  return './#c=' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function check() {
  const my = ++seq, box = $('verdict'), items = ['p', 's'].filter(s => st[s]).map(s => ({ g: G(st[s].g), tier: st[s].tier }));
  if (!items.length) { box.classList.remove('busy'); box.innerHTML = '<div class="panel"><p class="verdict">Choisis les affixes de ta base</p><p>Une base Magic a un affixe au minimum, et au maximum un préfixe et un suffixe. Le verdict s’affiche dès le premier choix.</p></div>'; return; }
  const kept = items.filter(x => M.isStrong(x.g, x.tier)), bad = items.filter(x => !kept.includes(x));
  const why = bad.map(x => `<li>${line(x)} : ${D.demand(x.g) < .55 ? 'affixe peu recherché' : 'affixe recherché, mais tier trop bas'}. Il occupe un emplacement.</li>`), good = kept.map(x => `<li>${line(x)} : ${D.demand(x.g) >= .8 ? 'affixe très recherché' : 'affixe recherché'}${x.tier ? '' : ', au meilleur tier'}.</li>`), list = `<ul>${good.join('')}${why.join('')}</ul>`;
  const low = st.ilvl < 75 ? `<p class="mid">Item level ${st.ilvl} : les meilleurs tiers des autres affixes ne sont pas tous accessibles. Vise 75 ou plus, 82 pour tout avoir.</p>` : '';
  if (!kept.length) { remember(items, 'À laisser', 'bad'); box.classList.remove('busy'); box.innerHTML = `<div class="panel"><p class="verdict bad">À laisser</p>${list}<p>Aucun affixe ne mérite un craft. Une base blanche est un meilleur départ : ses emplacements sont libres.</p>${low}</div>`; return; }
  const top = kept.filter(x => D.demand(x.g) >= .75 && x.tier < 2).length, clean = !bad.length;
  const V = top === 2 ? ['good', 'Très bonne base'] : top && clean ? ['good', 'Bonne base'] : top ? ['mid', 'Bon affixe, base imparfaite'] : ['mid', 'Base correcte'];
  box.classList.add('busy'); box.innerHTML = `<div class="panel"><p class="verdict ${V[0]}">${V[1]}</p>${list}${low}<p class="dim">Calcul du craft en cours, quelques secondes.</p></div>`;
  const P = M.plan(kept, groups, profils, st.ilvl, jewel()), state = { r: 1, m: P.list.reduce((m, t, i) => t.role === 'req' ? m | 1 << i : m, 0), k: P.list.reduce((k, t, i) => bad.some(x => x.g.f === t.g.f && x.g.s === t.g.s) ? k | 1 << i : k, 0), p: bad.filter(x => x.g.s === 'p').length, s: bad.filter(x => x.g.s === 's').length, f: 0, d: 0, c: 0 };
  const c = cfg({ goal: P.goal, targets: P.list.map(t => M.target(t.g, t.tier)) }), a = await job({ type: 'advise', cfg: c, state }); if (my !== seq) return;
  const w = await job({ type: 'starts', cfg: c, states: [state] }); if (my !== seq) return;
  const again = await costs([kept]); if (my !== seq) return; box.classList.remove('busy');
  if (!a.ok || !w.ok) { box.innerHTML = `<div class="panel"><p class="verdict mid">Non calculable</p>${list}<p>${kept.some(x => x.g.tiers[x.tier].l > st.ilvl) ? `Un de ces tiers n’existe pas à l’item level ${st.ilvl}. Vérifie l’item level ou le tier.` : 'Aucun craft complet n’est possible à cet item level.'}</p>${low}</div>`; return; }
  const worth = w.list[0].worth, save = a.d.save;
  // coût cumulé pour finir, nouvelles bases comprises : 1 fois sur 2 et 9 fois sur 10
  const half = a.q[100], most = a.q[180];
  const K = a.d.restart || worth <= 0 ? ['bad', 'Ne la craft pas : une base blanche revient moins cher.'] : save < .2 ? ['bad', 'Poker : tu finiras presque toujours par la jeter. Vends-la plutôt telle quelle.'] : save < .5 ? ['mid', 'Craftable, mais risqué : plus d’une fois sur deux, il faudra une autre base.'] : a.d.value > 20 ? ['mid', 'Craftable, mais cher à finir. Compare avec son prix de vente telle quelle.'] : ['good', 'Craftable : tu peux continuer sur cette base.'];
  const names = s => P.list.filter(t => t.role === 'any' && t.g.s === s).map(t => `${line(t)} ou mieux`).join(', '), need = ['p', 's'].filter(s => P.any[s]).map(s => `<li>${P.any[s]} ${s === 'p' ? 'préfixe' : 'suffixe'}${P.any[s] > 1 ? 's' : ''} parmi : ${names(s)}</li>`).join('');
  remember(items, V[1], K[0]);
  box.innerHTML = `<div class="panel"><p class="verdict ${V[0]}">${V[1]}</p>${list}${low}
  <p class="verdict small ${K[0]}">${K[1]}</p>
  <div class="facts"><div><b>${pct(save)}</b><span>de chances de finir sans jeter cette base</span></div><div><b>${money(a.d.value)}</b><span>en moyenne pour finir</span></div><div><b>${worth > 0 ? money(worth) : '0'}</b><span>prix maximal à payer pour cette base</span></div></div>
  <p>Une fois sur deux, finir coûte moins de <b>${money(half)}</b>. Neuf fois sur dix, moins de <b>${money(most)}</b>.</p>
  <p class="dim">Le prix maximal est ce que cette base fait économiser face à une base blanche, pour le même objet fini. Refaire seulement ${kept.length > 1 ? 'ces deux affixes' : 'cet affixe'} coûte ${again.list?.[0] ? money(again.list[0]) : 'un prix inconnu'} en moyenne.</p>
  <p>${tradeLink(kept, 'Voir les bases Magic comparables sur le trade')}</p></div>
  <div class="panel"><h3>Craft conseillé</h3><p>Objet Rare visé : garder ${kept.map(line).join(' et ')}, puis obtenir :</p><ul>${need}</ul>
  ${a.d.restart || !a.d.mats ? '' : `<p>Prochaine étape : <b>${mats(a.d.mats)}</b>, pour ${money(a.d.cost)}.</p>`}
  <p><a class="btn main" href="${craftLink(items, P)}">Ouvrir ce craft</a></p><p class="dim">Il remplace le craft ouvert dans l’onglet Craft. Enregistre celui-ci avant si tu veux le garder.</p></div>`;
}

/* ---------- bases testées, gardées dans le navigateur ---------- */
const Mem = PoeMemory; let used = false, rid = null;   // used : l'utilisateur a agi, la base affichée à l'ouverture n'est pas une recherche
for (const t of ['change', 'click']) document.addEventListener(t, () => used = true, true);
function remember(items, verdict, tone) {
  if (used) rid = Mem.remember('bases', rid, { key: JSON.stringify([st.base, st.ilvl, st.p, st.s]), name: base.n, info: items.map(x => `${I.short(x.g)} T${x.tier + 1}`).join(', '), verdict, tone, st: { cls: st.cls, base: st.base, ilvl: st.ilvl, baseEx: st.baseEx, p: st.p, s: st.s } });
  renderRecents();
}
function renderRecents() {
  const l = Mem.list('bases').sort((a, b) => (b.pin || 0) - (a.pin || 0) || b.ts - a.ts);
  $('recents').innerHTML = l.length ? `<h3>Mes bases testées</h3><ul class="saved">${l.map(x => `<li class="${x.pin ? 'on' : ''}"><div><b>${esc(x.name)}</b><small>${esc(x.info)}</small><small>${esc(x.verdict)}, ${Mem.ago(x.ts)}${x.pin ? ', gardée' : ''}</small></div><button type="button" data-r="open" data-id="${esc(x.id)}">Ouvrir</button><button type="button" data-r="pin" data-id="${esc(x.id)}">${x.pin ? 'Ne plus garder' : 'Garder'}</button><button type="button" class="ghost" data-r="forget" data-id="${esc(x.id)}">Supprimer</button></li>`).join('')}</ul><p class="dim">Les 15 dernières bases testées restent dans ce navigateur, plus celles que tu choisis de garder.</p>` : '';
}
$('recents').addEventListener('click', e => {
  const b = e.target.closest('[data-r]'); if (!b) return; const x = Mem.list('bases').find(x => x.id === b.dataset.id); if (!x) return;
  if (b.dataset.r === 'open') { rid = x.id; st = tidySt(x.st); $('ilvl').value = st.ilvl; $('basecost').value = st.baseEx; load(); $('test').scrollIntoView(); }
  else { Mem[b.dataset.r]('bases', x.id); renderRecents(); }
});
PoeFeedback.context = () => ({ text: base ? `Page : Bases chères\nBase : ${base.n}, item level ${st.ilvl}\nAffixes : ${['p', 's'].filter(s => st[s] && G(st[s].g)).map(s => `${G(st[s].g).tiers[st[s].tier].t} (T${st[s].tier + 1})`).join(' ; ') || 'aucun'}\nPrix du ${idx.date}` : 'Page : Bases chères' });

/* ---------- meilleures bases du type choisi ---------- */
async function renderTop() {
  const my = ++seqTop, tg = g => ({ g, tier: M.topTier(g, st.ilvl) }), p = M.best(groups, st.ilvl, 'p', 4), s = M.best(groups, st.ilvl, 's', 4);
  $('toptitle').textContent = `Les plus fortes : ${clsName(cls)}`;
  const l = [...M.pairs(p, s, profils, 5).map(([i, j]) => [tg(p[i]), tg(s[j])]), ...p.map(g => [tg(g)]), ...s.map(g => [tg(g)])]; if (!l.length) { $('top').innerHTML = '<p>Aucun affixe recherché à cet item level.</p>'; shown = []; return; }
  $('top').classList.add('busy'); const r = await costs(l); if (my !== seqTop) return; $('top').classList.remove('busy'); shown = l;
  const row = i => `<li><div class="t">${l[i].map(x => `<span class="ln ${x.g.s} k-${I.kind(x.g)[0]}">${esc(x.g.tiers[x.tier].t)}</span>`).join('')}</div><b>${r.ok && r.list[i] ? money(r.list[i]) : '—'}${l[i].some(x => x.g.tiers[x.tier].e) ? '<small>poids estimé</small>' : ''}</b><div class="acts"><button type="button" data-top="${i}">Tester</button>${tradeLink(l[i], 'Trade')}</div></li>`;
  const sec = (n, f) => { const k = l.map((x, i) => i).filter(i => f(l[i])); return k.length ? `<h3>${n}</h3><ul class="magic">${k.map(row).join('')}</ul>` : ''; };
  $('top').innerHTML = `<div class="two even"><div>${sec('Deux affixes', x => x.length > 1)}</div><div>${sec('Un seul préfixe', x => x.length < 2 && x[0].g.s === 'p')}${sec('Un seul suffixe', x => x.length < 2 && x[0].g.s === 's')}</div></div><p class="dim">Ces affixes sont possibles sur toutes les bases ${esc(clsName(cls))}. Le lien de trade cherche ${esc(base.n)}.</p>`;
}
const pickMine = l => { st.p = st.s = null; for (const x of l) st[x.g.s] = { g: x.g.id, tier: x.tier }; };
$('top').addEventListener('click', e => { const b = e.target.closest('[data-top]'); if (!b) return; pickMine(shown[b.dataset.top]); render(); $('test').scrollIntoView(); });

/* ---------- toutes les bases ---------- */
function renderAll() {
  const w = $('aq').value.toLowerCase().split(/\s+/).filter(Boolean), f = $('fam').value, l = [];
  for (const t of all.list) { const c = idx.classes.find(c => c.id === t.id); if (!c || f && c.group !== f) continue; const ps = t.pairs.map((p, i) => [p, i]).filter(([p]) => w.every(x => (clsName(c) + ' ' + c.group + ' ' + p.t.join(' ')).toLowerCase().includes(x))); if (ps.length) l.push([c, t, ps, Math.max(...ps.map(([p]) => p.x))]); }
  l.sort((a, b) => b[3] - a[3]);
  const row = (c, [p, i]) => `<li><div class="t">${p.t.map((x, i) => `<span class="ln ${i ? 's' : 'p'} k-${I.kind({ g: x })[0]}">${esc(x)}</span>`).join('')}</div><b>${money(p.x)}${p.e ? '<small>poids estimé</small>' : ''}</b><div class="acts"><button type="button" data-all="${esc(c.id)}" data-i="${i}">Tester</button></div></li>`, ul = (c, a) => `<ul class="magic">${a.map(x => row(c, x)).join('')}</ul>`;
  // sans filtre, un seul couple visible par type : le plus cher
  $('all').innerHTML = l.map(([c, , ps]) => { const a = [...ps].sort((x, y) => y[0].x - x[0].x); return `<article class="kind"><h3>${esc(clsName(c))}</h3>${ul(c, a.slice(0, 1))}${a.length > 1 ? `<details><summary>${a.length - 1} autre${a.length > 2 ? 's' : ''} couple${a.length > 2 ? 's' : ''}</summary>${ul(c, a.slice(1))}</details>` : ''}</article>`; }).join('') || '<p style="padding-top:16px">Aucune base ne correspond à ce filtre.</p>';
}
$('aq').addEventListener('input', renderAll); $('fam').addEventListener('change', renderAll);
$('all').addEventListener('click', async e => {
  const b = e.target.closest('[data-all]'); if (!b) return; const t = all.list.find(t => t.id === b.dataset.all), c = idx.classes.find(c => c.id === t.id), p = t.pairs[b.dataset.i];
  st.ilvl = all.ilvl; $('ilvl').value = st.ilvl; $('test').scrollIntoView();
  await choose(c, c.bases.find(x => x.n === t.base) || c.bases[0], { p: { g: p.g[0], tier: 0 }, s: { g: p.g[1], tier: 0 } });
});

/* ---------- objet collé ---------- */
$('readpaste').addEventListener('click', async () => {
  const raw = $('paste').value, msg = $('pastemsg'), h = raw.trim() && I.header(raw, idx.classes); if (!h) { msg.textContent = raw.trim() ? 'Base non reconnue. Le texte doit venir du jeu en anglais.' : 'Colle d’abord le texte de l’objet.'; return; }
  if (h.r === 2) { msg.textContent = 'Cet objet est Rare. Lis-le dans l’onglet Craft, partie « Où j’en suis ».'; return; }
  if (h.ilvl) { st.ilvl = Math.min(100, h.ilvl); $('ilvl').value = st.ilvl; }
  await choose(h.cls, h.base, { p: null, s: null });
  let { out, miss } = I.mods(raw, groups);
  if (!out.length) { const l = I.linesOf(raw).map(I.tidy), n = groups.filter(g => g.k === 'n'); out = l.map(x => /\d/.test(x) && I.match(x, n)).filter(Boolean); }   // copie simple, sans en-têtes d'affixes
  pickMine(out.filter(x => x.g).map(x => ({ g: G(x.g), tier: x.tier })).filter(x => x.g.k === 'n')); render();
  msg.textContent = st.p || st.s ? `${(st.p ? 1 : 0) + (st.s ? 1 : 0)} affixe${st.p && st.s ? 's' : ''} reconnu${st.p && st.s ? 's' : ''}${miss.length ? `, non reconnus : ${miss.join(' ; ')}` : ''}.` : 'Aucun affixe reconnu. Choisis-les dans les listes.';
});

const tidySt = s => {
  const int = (v, a, b, d) => Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : d, mod = x => x && typeof x.g === 'string' ? { g: x.g, tier: int(x.tier, 0, 40, 0) } : null;
  return { cls: String(s.cls), base: String(s.base), ilvl: int(s.ilvl, 1, 100, 82), baseEx: s.baseEx >= 0 ? +s.baseEx : 6, p: mod(s.p), s: mod(s.s) };
};
async function start() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('atelier-poe2-v2-bases') || 'null'); if (s?.cls) st = tidySt(s); } catch { }
  try { const get = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }), [a, b, m, t] = await Promise.all([get('../data/index.json'), get('../data/prices.json'), get('data/magic.json'), get('data/trade-stats.json').catch(() => ({}))]); idx = PoeItem.tidyIndex({ ...a, ...b }); all = m; tradeIds = t; } catch { $('verdict').innerHTML = '<p class="bad">Les données n’ont pas pu être chargées. Recharge la page.</p>'; return; }
  $('ilvl').value = st.ilvl; $('basecost').value = st.baseEx;
  $('alllead').textContent = `Les trois meilleurs couples d’affixes de chaque type, au meilleur tier, item level ${all.ilvl}, avec une base blanche à 6 Exalted. Prix des orbes du ${all.date.split('-').reverse().join('/')}, les plus chères d’abord.`;
  renderAll(); renderRecents(); load();
}
start();
}
