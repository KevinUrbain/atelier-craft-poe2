/* Page « Simulateur » : le joueur clique des orbes sur un objet virtuel. Les règles et les chances viennent de emu.js. */
{
const $ = i => document.getElementById(i), E = PoeEngine, I = PoeItem, U = PoeEmu, Tip = PoeDescribe, Mem = PoeMemory;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
const KEY = 'atelier-poe2-v3-sim', files = {}, SIDE = { p: 'Préfixe', s: 'Suffixe' };
let idx, cls, base, mods = [], groups = [], ctx, where = new Map(), all = false, polled = '';
const empty = () => ({ r: 0, a: [] });
/* log : tirages faits ; pos : où l'on en est (annuler et rétablir) ; past : dépense des bases précédentes. */
let st = { cls: 'Boots_dex', base: '', ilvl: 82, baseEx: 6, start: empty(), log: [], pos: 0, past: 0, bases: 1, want: [], sel: null, pend: null, runs: 100000 };
const G = id => groups.find(g => g.id === id), max = () => cls.group === 'jewel' ? 2 : 3;
const now = () => st.pos ? st.log[st.pos - 1].item : st.start;
const money = v => { if (!isFinite(v)) return 'prix inconnu'; if (v >= 1) return nf(v, v < 10 ? 1 : 0) + ' div'; const c = v * idx.rates.chaos; return c >= 1 ? nf(c, c < 10 ? 1 : 0) + ' chaos' : nf(v * idx.rates.exalted, 1) + ' ex'; };
const pct = p => p >= .9995 ? '100 %' : p >= .1 ? nf(p * 100, 0) + ' %' : p >= .001 ? nf(p * 100, p >= .01 ? 1 : 2) + ' %' : p > 0 ? '1 sur ' + nf(1 / p, 0) : '0 %';
const tone = p => p >= .3 ? 'good' : p >= .08 ? 'mid' : 'bad';
const LABEL = { str: 'Armour', dex: 'Evasion', int: 'Energy Shield', str_dex: 'Armour / Evasion', str_int: 'Armour / Energy Shield', dex_int: 'Evasion / Energy Shield', str_dex_int: 'Toutes défenses' };
const clsName = c => c.group === 'jewel' ? c.bases[0].n : c.label + (c.attr ? ' (' + LABEL[c.attr] + ')' : '');
const wants = () => st.want.map(w => { const g = G(w.g), t = g.tiers[w.tier]; return { k: g.k, s: g.s, f: g.f, g: g.g, l: t.l, low: E.nums(t.t)[0] ?? 0 }; });
const save = () => Mem.put(KEY, { ...st, size: mods.length, log: st.log.slice(-200) });
const act = () => st.sel && { n: st.sel.n, om: st.sel.om, cat: st.sel.cat };
const actName = a => Object.entries(U.mats(a)).map(([n, q]) => (q > 1 ? q + ' × ' : '') + n).join(' + ');
const actHtml = a => Object.entries(U.mats(a)).map(([n, q]) => (q > 1 ? q + ' × ' : '') + Tip.name(n)).join(' + ');
Tip.context = () => ({ mods, cls });
const price = a => U.cost(a, idx.prices), paid = v => isFinite(v) ? v : 0;
const kcls = m => 'k-' + I.kind({ g: m.g || m.t })[0], tierTag = m => { const w = where.get(m); return w ? I.badge(w[1]) : m.k === 'e' ? '<span class="tag">Essence</span>' : ''; };
const text = e => e.v || U.M(ctx, e).t;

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
const wipe = () => Object.assign(st, { start: empty(), log: [], pos: 0, past: 0, bases: 1, pend: null });
function choose(c, b) { closeR(); $('q').blur(); if (c.id !== st.cls) { st.want = []; st.sel = null; } st.cls = c.id; st.base = b.n; wipe(); return load(); }
$('ilvl').addEventListener('change', e => { st.ilvl = Math.min(100, Math.max(1, parseInt(e.target.value) || 82)); e.target.value = st.ilvl; wipe(); level(); });
$('basecost').addEventListener('change', e => { st.baseEx = Math.max(0, parseFloat(e.target.value) || 0); render(); });
async function load(size) {
  cls = idx.classes.find(c => c.id === st.cls) || idx.classes[0]; base = cls.bases.find(b => b.n === st.base) || cls.bases[cls.bases.length - 1]; st.cls = cls.id; st.base = base.n; $('q').value = base.n; const want = cls.id;
  try { files[want] = files[want] || await fetch('../data/' + want + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(E.tuneWeights); } catch { $('it').innerHTML = '<p class="bad" style="padding:16px">Les affixes de cette base n’ont pas pu être chargés. Recharge la page.</p>'; return; }
  if (cls.id !== want) return; mods = files[want]; groups = E.groupMods(mods); where = new Map(groups.flatMap(g => g.tiers.map((t, i) => [t, [g, i]])));
  if (size != null && size !== mods.length) wipe();   // les données ont changé depuis la dernière visite
  level();
}
function level() {
  ctx = U.make(mods, cls, st.ilvl);
  st.want = st.want.filter(w => { const g = G(w.g), i = g ? g.tiers.findIndex(t => t.l <= st.ilvl) : -1; if (i < 0) return false; w.tier = Math.min(g.tiers.length - 1, Math.max(i, w.tier | 0)); return true; });
  if (!st.sel || !U.orb(ctx, st.sel.n)) st.sel = { n: 'Orb of Transmutation', om: [] }; render();
}

/* ---------- objet ---------- */
function lines(it, s, fresh, editable) {
  const l = it.a.map((e, i) => [e, i]).filter(([e]) => U.M(ctx, e).s === s), W = wants(), room = Math.max(0, (it.r === 2 ? max() : it.r) - l.length);
  return `<section class="affixes ${s}"><div class="side"><b>${SIDE[s]}s</b><span>${l.length} sur ${it.r === 2 ? max() : it.r}</span></div>${l.map(([e, i]) => { const m = U.M(ctx, e), hit = W.some(t => U.fits(m, t)); return `<div class="it-line ${kcls(m)}${fresh.includes(i) ? ' new' : ''}"><b>${esc(text(e))}</b><span class="tags">${tierTag(m)}${e.fr ? '<span class="tag">Fractured</span>' : ''}${e.de ? '<span class="tag">Desecrated</span>' : ''}${e.cr ? '<span class="tag">Crafted</span>' : ''}${hit ? '<span class="tag hit">Voulu</span>' : ''}</span>${editable ? `<button type="button" class="x" data-del="${i}" aria-label="Retirer ${esc(text(e))}">✕</button>` : ''}</div>`; }).join('') || `<div class="it-line empty">${room ? 'Aucun pour l’instant' : 'Un objet Normal n’a pas d’affixe'}</div>`}</section>`;
}
function renderItem() {
  const it = now(), prev = st.pos ? (st.pos > 1 ? st.log[st.pos - 2].item : st.start) : it, old = prev.a.map(e => JSON.stringify(e)), fresh = st.pos ? it.a.map((e, i) => old.includes(JSON.stringify(e)) ? -1 : i) : [], box = $('it'), P = st.pend;
  box.className = 'item r' + it.r;
  box.innerHTML = `<header>${esc(base.n)}<small>${['Normal', 'Magic', 'Rare'][it.r]} · ${esc(clsName(cls))} · item level ${st.ilvl}</small></header>${base.im ? `<div class="props">${base.im.map(x => `<b>${esc(x)}</b>`).join('')}</div>` : ''}${P ? `<div class="choices"><p><b>Choisis 1 affixe parmi les 3 révélés</b></p>${P.options.map((o, i) => { const m = U.M(ctx, o); return `<button type="button" class="${kcls(m)}" data-opt="${i}">${SIDE[m.s]} : ${esc(text(o))} ${tierTag(m)}</button>`; }).join('')}${P.echo ? '<button type="button" class="ghost" data-opt="again">Relancer les 3 choix (Omen of Abyssal Echoes)</button>' : ''}</div>` : ''}${lines(P ? P.item : it, 'p', P ? [] : fresh)}${lines(P ? P.item : it, 's', P ? [] : fresh)}`;
  $('tools').innerHTML = `<button type="button" data-t="undo"${st.pos || P ? '' : ' disabled'}>Annuler</button><button type="button" data-t="redo"${st.pos < st.log.length && !P ? '' : ' disabled'}>Rétablir</button><button type="button" data-t="new"${st.pos ? '' : ' disabled'}>Prendre une nouvelle base</button><button type="button" class="ghost" data-t="zero">Remettre à zéro</button>`;
  const own = st.log.slice(0, st.pos).reduce((a, x) => a + paid(x.cost), 0) + (P ? paid(P.cost) : 0), bc = st.baseEx / idx.rates.exalted;
  $('spent').innerHTML = `<div><b>${money(own + st.past + st.bases * bc)}</b><span>dépensé en tout, bases comprises</span></div><div><b>${money(own)}</b><span>d’orbes sur cet objet</span></div><div><b>${st.bases}</b><span>base${st.bases > 1 ? 's' : ''} utilisée${st.bases > 1 ? 's' : ''}</span></div>`;
  $('loglist').innerHTML = st.log.slice(0, st.pos).map(x => `<li><b>${actHtml(x.act)}</b><small>${x.lost.map(t => `Retiré : ${esc(t)}. `).join('')}${x.got.map(t => `Obtenu : ${esc(t)}. `).join('') || (x.lost.length ? '' : 'Valeurs relancées ou affixe fixé.')}</small></li>`).join('') || '<li>Aucun tirage pour l’instant.</li>';
}
const diff = (a, b) => { const k = l => l.map(e => e.i + '|' + e.v), A = k(a.a), B = k(b.a); return { lost: a.a.filter((e, i) => !B.includes(A[i])).map(text), got: b.a.filter((e, i) => !A.includes(B[i])).map(text) }; };
function push(item, a, cost) { const d = diff(now(), item); st.log = st.log.slice(0, st.pos); st.log.push({ item, act: a, cost: isFinite(cost) ? cost : 0, ...d }); st.pos++; st.pend = null; st.mass = null; }
function use() {
  if (st.pend || !st.sel) return; const a = act(), R = U.apply(ctx, now(), a); if (R.no) return; const c = price(a);
  if (R.options) { st.pend = { item: R.item, options: R.options, side: R.side, R: R.R, echo: !!R.again, act: a, cost: isFinite(c) ? c : 0 }; render(); $('objet').scrollIntoView(); return; }
  push(R.item, a, c); render();
}
$('it').addEventListener('click', e => { const b = e.target.closest('[data-opt]'), P = st.pend; if (!b || !P) return; if (b.dataset.opt === 'again') { P.options = U.three(ctx, P.item, P.side, P.R); P.echo = false; } else push(U.take(P.item, P.options[b.dataset.opt]), P.act, P.cost); render(); });
$('tools').addEventListener('click', e => {
  const t = e.target.closest('[data-t]')?.dataset.t; if (!t) return;
  if (t === 'undo') { if (st.pend) st.pend = null; else st.pos--; } if (t === 'redo') st.pos++;
  if (t === 'new') { st.past += st.log.slice(0, st.pos).reduce((a, x) => a + x.cost, 0); st.bases++; st.last = st.log.slice(0, st.pos).map(x => x.act); st.log = []; st.pos = 0; st.pend = null; }
  if (t === 'zero') { wipe(); st.last = null; }
  render();
});

/* ---------- objet de départ écrit à la main ou collé ---------- */
function renderEdit() {
  const it = st.start, used = it.a.map(e => U.M(ctx, e).f), side = s => it.a.filter(e => U.M(ctx, e).s === s).length < max();
  $('editbox').innerHTML = `<p>Ajoute les affixes de ton objet. Le simulateur repart de lui à chaque nouvelle base.</p>
  <label class="field">Rareté<select id="e-r">${['Normal', 'Magic', 'Rare'].map((n, i) => `<option value="${i}"${i === it.r ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
  ${it.r ? lines(it, 'p', [], true) + lines(it, 's', [], true) : ''}
  ${it.r ? ['p', 's'].filter(side).map(s => `<label class="field">Ajouter un ${SIDE[s].toLowerCase()}<select data-add="${s}" class="stat none"><option value="">Choisir</option>${I.options({ groups: groups.filter(g => g.k !== 'e'), side: s, ilvl: st.ilvl, used })}</select></label>`).join('') : ''}
  <label class="field">Ou colle le texte copié en jeu (Ctrl+Alt+C, jeu en anglais)<textarea id="e-paste" rows="4"></textarea></label><button type="button" id="e-read">Lire l’objet</button><p id="e-msg" role="status">${esc(polled)}</p>`;
}
const setStart = s => { const w = st.start; wipe(); st.start = s || w; };
$('editbox').addEventListener('change', e => {
  const s = structuredClone(st.start);
  if (e.target.id === 'e-r') { s.r = +e.target.value; const n = { p: 0, s: 0 }; s.a = s.a.filter(x => ++n[U.M(ctx, x).s] <= (s.r === 2 ? max() : s.r)); }
  else if (e.target.dataset.add && e.target.value) { const g = G(e.target.value), m = g.tiers.find(t => t.l <= st.ilvl); s.a.push(U.entry(ctx, m, { v: m.t, ...(g.k === 'd' || g.k === 'o' ? { de: 1 } : {}) })); if (s.a.length > 2 || s.a.filter(x => U.M(ctx, x).s === g.s).length > 1) s.r = 2; }
  else return; polled = ''; setStart(s); render();
});
$('editbox').addEventListener('click', async e => {
  const d = e.target.closest('[data-del]'); if (d) { const s = structuredClone(st.start); s.a.splice(+d.dataset.del, 1); setStart(s); return render(); }
  if (e.target.id !== 'e-read') return; const raw = $('e-paste').value, h = raw.trim() && I.header(raw, idx.classes); if (!h) { $('e-msg').textContent = 'Base non reconnue. Le texte doit venir du jeu en anglais.'; return; }
  if (h.ilvl) st.ilvl = Math.min(100, h.ilvl); $('ilvl').value = st.ilvl; await choose(h.cls, h.base); const { out, miss, txt } = I.mods(raw, groups);
  setStart({ r: h.r, a: out.map((x, i) => { const f = { v: txt[i], ...(x.fr && { fr: 1 }), ...(x.de && { de: 1 }), ...(x.cr && { cr: 1 }) }; return x.g ? U.entry(ctx, G(x.g).tiers[x.tier], f) : { i: -1, s: x.s, ...f }; }) });
  polled = `${out.length} affixe${out.length > 1 ? 's' : ''} lu${out.length > 1 ? 's' : ''}${miss.length ? `, non reconnus : ${miss.join(' ; ')}` : ''}.`; render();
});

/* ---------- affixes voulus ---------- */
function renderWant(O) {
  const n = s => st.want.filter(w => G(w.g).s === s).length, used = st.want.map(w => G(w.g).f), had = U.have(ctx, now(), wants());
  $('want').innerHTML = `<ul class="wants">${st.want.map((w, i) => { const g = G(w.g); return `<li class="${g.s} k-${I.kind(g)[0]}"><b>${esc(g.g)}</b><span class="odd">${had[i] ? '<strong class="good">Obtenu</strong>' : O && O.each?.[i] != null && O.adds ? `<strong>${pct(O.each[i])}</strong> avec cette orbe` : 'Pas avec cette orbe'}</span><select data-tier="${i}" aria-label="Tier minimal">${g.tiers.map((t, k) => t.l <= st.ilvl ? `<option value="${k}"${k === w.tier ? ' selected' : ''}>T${k + 1}${k ? ' ou mieux' : ''}</option>` : '').join('')}</select><button type="button" class="x" data-rm="${i}" aria-label="Ne plus viser ${esc(g.g)}">✕</button></li>`; }).join('')}</ul>
  ${['p', 's'].filter(s => n(s) < max()).map(s => `<label class="field">Ajouter un ${SIDE[s].toLowerCase()}<select data-want="${s}" class="stat none"><option value="">Choisir</option>${I.options({ groups, side: s, ilvl: st.ilvl, used, src: g => g.src })}</select></label>`).join('')}
  <div class="outs"><button type="button" id="fromcraft">Reprendre les affixes idéaux de l’onglet Craft</button></div><p id="w-msg" role="status"></p>`;
}
$('want').addEventListener('change', e => {
  const t = e.target; if (t.dataset.want && t.value) { const g = G(t.value), top = g.tiers.findIndex(x => x.l <= st.ilvl); st.want.push({ g: g.id, tier: Math.min(g.tiers.length - 1, Math.max(top, 1)) }); }
  else if (t.dataset.tier) st.want[t.dataset.tier].tier = +t.value; else return; st.mass = null; render();
});
$('want').addEventListener('click', async e => {
  const d = e.target.closest('[data-rm]'); if (d) { st.want.splice(+d.dataset.rm, 1); st.mass = null; return render(); }
  if (e.target.id !== 'fromcraft') return; let c = null; try { c = JSON.parse(localStorage.getItem('atelier-poe2-v4')); } catch { }
  const k = c && idx.classes.find(x => x.id === c.cls), b = k?.bases.find(x => x.n === c.base), l = Array.isArray(c?.targets) ? c.targets.filter(t => t.role !== 'opt') : [];
  if (!b || !l.length) { $('w-msg').textContent = 'Aucun affixe idéal trouvé. Ouvre d’abord ton objet dans l’onglet Craft.'; return; }
  st.ilvl = Math.min(100, Math.max(1, +c.ilvl || 82)); $('ilvl').value = st.ilvl; await choose(k, b); const room = { p: max(), s: max() };
  st.want = l.filter(t => { const g = G(t.g); return g && g.tiers.some(x => x.l <= st.ilvl) && room[g.s]-- > 0; }).map(t => ({ g: t.g, tier: +t.tier || 0 })); level();
});

/* ---------- orbes ---------- */
function renderOrbs() {
  const it = now(), W = wants(), L = U.orbs(ctx), ok = [], cant = [];
  for (const o of L) { const O = U.odds(ctx, it, { n: o.n, om: [] }, W); (O.no ? cant : ok).push([o, O]); }
  $('orblead').textContent = W.length ? 'Le pourcentage est la chance d’obtenir au moins un des affixes voulus qui te manquent.' : 'Voici les orbes utilisables sur ton objet, dans son état actuel.';
  $('orblead').textContent += ' Survole une orbe, ou touche son « i », pour lire ce qu’elle fait. Pas encore simulés : Forgemarks, Bloodvials et Vaal Orb.';
  const btn = ([o, O]) => `<div class="withi"><button type="button" class="orb" data-tip="${esc(o.n)}" data-orb="${esc(o.n)}" aria-pressed="${st.sel?.n === o.n}"><span>${esc(o.n)}</span><small>${money(price({ n: o.n }))}${O.loss > 1e-9 ? `, retire un voulu : ${pct(O.loss)}` : ''}</small>${W.length && O.adds ? `<strong class="${tone(O.gain)}">${pct(O.gain)}</strong>` : ''}</button>${Tip.info(o.n)}</div>`;
  const cats = [...new Set(ok.map(x => x[0].cat))], opened = [...document.querySelectorAll('#orbs details[open]')].map(d => d.dataset.c);
  $('orbs').innerHTML = cats.map(c => { const l = ok.filter(x => x[0].cat === c); if (!/^Essences/.test(c)) return `<h3>${esc(c)}</h3><div class="orbs">${l.map(btn).join('')}</div>`; if (W.length) l.sort((a, b) => b[1].gain - a[1].gain); return `<details class="fold" data-c="${esc(c)}"${opened.includes(c) ? ' open' : ''}><summary><b>${esc(c)}</b><small>${l.length} choix${W.length && l[0][1].gain ? `, meilleure chance ${pct(l[0][1].gain)}` : ''}</small></summary><div class="in"><div class="orbs">${l.map(btn).join('')}</div></div></details>`; }).join('')
    + (cant.length ? `<details data-c="non"${opened.includes('non') ? ' open' : ''}><summary>${cant.length} orbes inutilisables pour l’instant</summary><ul class="cant">${cant.map(([o, O]) => `<li><b>${Tip.name(o.n)}</b> : ${esc(O.no)}</li>`).join('')}</ul></details>` : '');
}
$('orbs').addEventListener('click', e => { const b = e.target.closest('[data-orb]'); if (!b) return; if (st.sel?.n !== b.dataset.orb) st.sel = { n: b.dataset.orb, om: [] }; render(); });

/* ---------- chances de l'orbe choisie ---------- */
function renderTable(O) {
  const a = act(), o = U.orb(ctx, a.n), it = now(), W = wants(), box = $('table'), T = U.table(ctx, it, a);
  $('tabtitle').textContent = `Ce qui peut tomber : ${a.n}`;
  const omens = o.om.length ? `<fieldset class="omens"><legend>Ajouter un omen</legend>${o.om.map(x => `<div class="withi"><label class="check" data-tip="${esc(x)}"><input type="checkbox" data-om="${esc(x)}"${a.om.includes(x) ? ' checked' : ''}><span>${esc(x)} <small>${money(idx.prices[x] ?? NaN)}</small></span></label>${Tip.info(x)}</div>`).join('')}</fieldset>${a.om.includes('Omen of Catalysing Exaltation') ? `<label class="field short">Catalyst (20 utilisés)<select id="cat"><option value="">Choisir</option>${U.catalysts(ctx).map(c => `<option${c === a.cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>${a.cat ? `<p>${Tip.name(a.cat)}</p>` : ''}` : ''}` : '';
  if (T.no) { box.innerHTML = omens + `<p class="mid">${esc(T.no)}. Choisis une autre orbe${o.om.length ? ' ou change les omens' : ''}.</p>`; return; }
  const by = new Map(); for (const [m, p] of T.list) { const w = where.get(m), id = w ? w[0].id : 'x' + m.t; if (!by.has(id)) by.set(id, { m, g: w?.[0], p: 0, l: [] }); const x = by.get(id); x.p += p; x.l.push([w ? w[1] : -1, p]); }
  if (!by.size) { box.innerHTML = omens + `<p>${O.fracture != null ? `Cette orbe fixe un affixe au hasard.${W.length ? ` Chance de fixer un affixe voulu : <b>${pct(O.fracture)}</b>.` : ''}` : o.type === 'divine' ? 'Cette orbe relance les valeurs dans la fourchette de chaque tier. Elle ne change pas les affixes.' : `Cette orbe retire un affixe sans en ajouter.${W.length ? ` Risque de retirer un affixe voulu : <b>${pct(O.loss)}</b>.` : ''}`}</p>`; return; }
  const q = ($('pq')?.value || '').toLowerCase(), LIM = 10;
  const col = s => { const l = [...by.values()].filter(x => x.m.s === s).sort((x, y) => y.p - x.p); if (!l.length) return ''; const top = l[0].p, wanted = x => W.some(t => t.s === x.m.s && t.f === x.m.f && t.g === x.m.g);
    const f = l.filter(x => !q || (x.m.g || x.m.t).toLowerCase().includes(q)), show = q || all ? f : [...f.filter(wanted), ...f.filter(x => !wanted(x)).slice(0, LIM)];
    return `<div class="${s}"><h3>${SIDE[s]}s${T.reveal ? '' : `, ${pct(Math.min(1, l.reduce((a, x) => a + x.p, 0)))}`}</h3><ul>${show.map(x => `<li class="${wanted(x) ? 'on ' : ''}"><b>${esc(x.g ? x.g.g : x.m.t)}</b><strong>${pct(x.p)}</strong><span class="bar"><i style="width:${(100 * x.p / top).toFixed(1)}%"></i></span><small>${x.m.k === 'd' || x.m.k === 'o' ? 'Desecrated uniquement. ' : ''}${x.l.sort((a, b) => a[0] - b[0]).filter(t => t[0] >= 0).map(([t, p]) => `T${t + 1} ${pct(p)}`).join(', ')}</small></li>`).join('') || '<li>Aucun affixe ne correspond.</li>'}</ul>${f.length > show.length ? `<p class="dim">${f.length - show.length} autres, moins fréquents.</p>` : ''}</div>`; };
  const two = a.om.includes('Omen of Greater Exaltation'), had = document.activeElement?.id === 'pq';
  box.innerHTML = omens + `<p class="lead">${T.reveal ? 'Chance de voir chaque affixe parmi les 3 choix révélés.' : two || o.type === 'alchemy' ? 'Chance de chaque affixe, sur l’ensemble des affixes ajoutés.' : 'Chance de chaque affixe sur le prochain tirage.'}${T.approx ? ' Estimé sur un grand nombre d’essais.' : ''}${mods.some(m => m.e) || cls.est ? ' Certains poids sont estimés, car le jeu ne les publie pas.' : ''}</p>
  <label class="field short">Filtrer par affixe<input id="pq" type="search" autocomplete="off" value="${esc(q)}" placeholder="Par exemple Life"></label><div class="pool">${col('p')}${col('s')}</div>${q ? '' : `<div class="outs"><button type="button" id="more">${all ? 'Afficher seulement les plus fréquents' : 'Afficher tous les affixes'}</button></div>`}`;
  if (had) { const i = $('pq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
$('table').addEventListener('input', e => { if (e.target.id === 'pq') renderTable(U.odds(ctx, now(), act(), wants())); });
$('table').addEventListener('click', e => { if (e.target.id === 'more') { all = !all; render(); } });
$('table').addEventListener('change', e => {
  const o = e.target.dataset.om; if (o) { const k = U.kindOf(o); st.sel.om = st.sel.om.filter(x => x !== o && (!e.target.checked || U.kindOf(x) !== k)); if (e.target.checked) st.sel.om.push(o); render(); [...document.querySelectorAll('[data-om]')].find(x => x.dataset.om === o)?.focus(); }
  if (e.target.id === 'cat') { st.sel.cat = e.target.value || null; render(); $('cat')?.focus(); }
});
function renderBar(O) {
  const a = act(), W = wants(), L = st.pos ? st.log[st.pos - 1] : null, last = L ? [...L.lost.map(t => 'Retiré : ' + t), ...L.got.map(t => 'Obtenu : ' + t)].join('. ') : '';
  $('bar').innerHTML = `<div class="wrap"><p><b>${actHtml(a)}</b> <span>${money(price(a))}</span>${st.pend ? '<small>Choisis d’abord un affixe sur l’objet.</small>' : O.no ? `<small class="mid">${esc(O.no)}</small>` : `${W.length ? `<small>${O.fracture != null ? `Fixe un affixe voulu : ${pct(O.fracture)}` : [O.adds ? `Affixe voulu : ${pct(O.gain)}` : '', O.loss > 1e-9 ? `Risque d’en retirer un : ${pct(O.loss)}` : ''].filter(Boolean).join('. ') || 'N’ajoute pas d’affixe'}</small>` : ''}`}${last && !st.pend ? `<small>${esc(last)}</small>` : ''}</p>${st.pend ? '<button type="button" class="main" id="goto">Voir les 3 choix</button>' : O.no ? '<button type="button" class="main" id="next">Choisir l’orbe suivante</button>' : '<button type="button" class="main" id="use">Utiliser cette orbe</button>'}</div>`;
  document.body.style.setProperty('--bar', $('bar').offsetHeight + 'px');
}
$('bar').addEventListener('click', e => { if (e.target.id === 'use') { use(); ($('use') || $('next') || $('goto')).focus({ preventScroll: true }); } if (e.target.id === 'next') $('orbes').scrollIntoView(); if (e.target.id === 'goto') $('objet').scrollIntoView(); });

/* ---------- série de tirages ---------- */
const suite = () => st.pos ? st.log.slice(0, st.pos).map(x => x.act) : st.last || [];
let running = 0;
function renderMass() {
  const S = suite(), W = wants(), m = st.mass, box = $('mass');
  if (!S.length || !W.length) { box.innerHTML = `<p class="lead">L’app peut refaire ta suite d’orbes sur des milliers de bases et te dire combien coûte un objet réussi. ${!W.length ? 'Choisis d’abord les affixes que tu veux.' : 'Utilise d’abord quelques orbes sur ton objet : elles formeront la suite à rejouer.'}</p>`; return; }
  const keep = st.keep || [], bc = st.baseEx / idx.rates.exalted; let out = '';
  if (m) { const spent = m.spent.reduce((a, r, j) => a + r * paid(price(S[j])), 0) + m.n * bc; out = `<div class="facts"><div><b>${pct(m.win / m.n)}</b><span>des bases donnent tous les affixes voulus</span></div><div><b>${m.win ? money(spent / m.win) : 'Aucune réussite'}</b><span>${m.win ? 'en moyenne par objet réussi, bases comprises' : `sur ${nf(m.n, 0)} bases`}</span></div><div><b>${m.win ? nf(m.n / m.win, 0) : 'Plus de ' + nf(m.n, 0)}</b><span>bases pour un objet réussi</span></div></div>${m.win && m.win < 30 ? `<p class="mid">Seulement ${m.win} réussite${m.win > 1 ? 's' : ''} : ce chiffre est approximatif. Lance plus de bases pour le préciser.</p>` : ''}<h3>Affixes présents à la fin</h3><ul>${W.map((t, i) => `<li>${esc(t.g)} : ${pct(m.got[i] / m.n)}</li>`).join('')}</ul>`; }
  box.innerHTML = `<p class="lead">L’app refait cette suite sur des bases neuves et compte les objets qui ont tous les affixes voulus.${st.pos ? '' : ' C’est la suite utilisée sur ta base précédente.'}</p>
  <ol class="steps">${S.map((a, j) => `<li><b>${actHtml(a)}</b>${m ? `<span class="res">Atteinte par ${pct(m.spent[j] / m.n)} des bases</span>` : ''}${j < S.length - 1 ? `<label class="check"><input type="checkbox" data-stop="${j}"${keep[j] ? '' : ' checked'}>Jeter la base si cette étape n’apporte pas un affixe voulu</label>` : ''}</li>`).join('')}</ol>
  <div class="price"><label>Bases à tester<select id="runs">${[1000, 10000, 100000, 1000000].map(n => `<option value="${n}"${n === st.runs ? ' selected' : ''}>${nf(n, 0)}</option>`).join('')}</select></label><button type="button" class="main" id="run">Lancer la série</button></div><p id="m-msg" role="status"></p>${out}`;
}
$('mass').addEventListener('change', e => { if (e.target.dataset.stop) { st.keep = st.keep || []; st.keep[e.target.dataset.stop] = !e.target.checked; st.mass = null; } else if (e.target.id === 'runs') st.runs = +e.target.value; else return; renderMass(); save(); });
$('mass').addEventListener('click', e => {
  if (e.target.id !== 'run') return; const id = ++running, S = suite(), W = wants(), start = structuredClone(st.start), c = ctx, N = st.runs, steps = S.map((a, j) => { const t = U.orb(c, a.n).type; return { ...a, stop: !(st.keep || [])[j], adds: !/annul|fracture|divine/.test(t) }; }); let A = null; e.target.disabled = true;
  const go = () => { if (id !== running) return; const t = performance.now(); do A = U.tries(c, start, steps, W, Math.min(250, N - (A?.n || 0)), A); while (A.n < N && performance.now() - t < 60);
    if (A.n < N) { $('m-msg').textContent = `${nf(A.n, 0)} bases sur ${nf(N, 0)}`; setTimeout(go); } else { st.mass = { n: A.n, win: A.win, got: A.got, spent: A.reach }; renderMass(); save(); } };
  go();
});

function render() {
  running++; const O = U.odds(ctx, now(), act(), wants());
  renderItem(); renderWant(O); renderOrbs(); renderTable(O); renderMass(); renderEdit(); renderBar(O); save();
}
PoeFeedback.context = () => ({ text: base && ctx ? `Page : Simulateur\nBase : ${base.n}, item level ${st.ilvl}\nObjet : ${now().a.map(text).join(' ; ') || 'aucun affixe'}\nSuite : ${suite().map(actName).join(' > ') || 'vide'}\nAffixes voulus : ${st.want.map(w => `${G(w.g).g} T${w.tier + 1}`).join(' ; ') || 'aucun'}\nPrix du ${idx.date}` : 'Page : Simulateur' });

async function begin() {
  let size; try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.start && Array.isArray(s.log) && Array.isArray(s.want) && s.pos <= s.log.length) { size = s.size; delete s.size; st = { ...st, ...s }; } } catch { }
  try { const get = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }), [a, b] = await Promise.all([get('../data/index.json'), get('../data/prices.json')]); idx = I.tidyIndex({ ...a, ...b }); } catch { $('it').innerHTML = '<p class="bad" style="padding:16px">Les données n’ont pas pu être chargées. Recharge la page.</p>'; return; }
  $('ilvl').value = st.ilvl; $('basecost').value = st.baseEx; load(size);
}
begin();
}
