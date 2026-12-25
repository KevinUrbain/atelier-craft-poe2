{
const $ = i => document.getElementById(i), E = PoeEngine, D = PoeDemand;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
let idx, groups = [], mods = [], cls, base, profils = [], timer, seq = 0, pickCb = null, hist = [];
// mode : 'strict' (affixes obligatoires) ou 'souple' (au moins n affixes parmi une liste). role d'un affixe visé : req, any ou opt.
let st = { base: 'Sapphire Ring', cls: 'Rings', ilvl: 82, baseEx: 6, preset: null, mode: 'strict', targets: [], alt: {}, any: { p: 1, s: 2 }, variant: null, budget: null, unit: 'div', cid: null, off: [], prices: {}, start: { r: 0, mods: [] }, item: { r: 0, mods: [] } };
let db = { crafts: [], obs: [] }, tradeIds = {}, last = null, shareNote = '';
const KEY = 'atelier-poe2-v3', KEYDB = 'atelier-poe2-v3-crafts';
// première ouverture : on reprend une copie de ce qui était enregistré dans la version 2
const stored = k => JSON.parse(localStorage.getItem(k) || localStorage.getItem(k.replace('v3', 'v2')) || 'null');
const PERSO = ['off', 'prices', 'baseEx', 'cid'];
const snapshot = () => { const o = structuredClone(st); PERSO.forEach(k => delete o[k]); return o; };
const saveDb = () => PoeMemory.put(KEYDB, db);
const save = () => { const c = db.crafts.find(c => c.id === st.cid); if (c) { c.st = snapshot(); saveDb(); } try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { } };
const blank = keep => ({ r: 0, mods: [], ...(keep && st.item.spent ? { spent: st.item.spent } : {}) });
/* Objet de départ : base blanche tant qu'aucun affixe n'est indiqué. */
const hasStart = () => st.start.r > 0 && st.start.mods.length > 0, started = () => hasStart() && !st.start.skip;   // skip : recette demandée depuis une base blanche, l'objet reste noté
const atStart = () => !st.item.mods.length || !st.start.skip && JSON.stringify([st.item.r, st.item.mods]) === JSON.stringify([st.start.r, st.start.mods]);
const fresh = () => { st.item = started() ? structuredClone(st.start) : blank(); hist = []; st.cid = null; st.variant = null; };

/* ---------- calculs en arrière-plan ---------- */
/* Deux files : la recette d'abord, les comparaisons ensuite, sans se bloquer l'une l'autre. */
function lane() {
  const wait = new Map(); let worker = null, jid = 0;
  const open = () => { try { worker?.terminate(); worker = new Worker('worker.js'); worker.onmessage = e => { wait.get(e.data.id)?.res(e.data.r); wait.delete(e.data.id); }; worker.onerror = () => { worker = null; for (const w of wait.values()) w.res(PoeJob(w.m)); wait.clear(); }; } catch { worker = null; } };
  open();
  return {
    job: m => new Promise(res => { m.id = ++jid; if (worker) { wait.set(m.id, { res, m }); worker.postMessage(m); } else setTimeout(() => { let r; try { r = PoeJob(m); } catch (x) { r = { ok: false, error: String(x) }; } res(r); }, 20); }),
    clear: () => { if (wait.size && worker) { wait.clear(); open(); } }
  };
}
const main = lane(), side2 = lane(), job = main.job;

/* ---------- prix ---------- */
const allPrices = () => ({ ...idx.prices, ...st.prices });
const ex = () => 1 / idx.rates.exalted;
function money(v) { if (!isFinite(v)) return '—'; if (v >= 1) return nf(v, v < 10 ? 1 : 0) + ' div'; const c = v * idx.rates.chaos; if (c >= 1) return nf(c, c < 10 ? 1 : 0) + ' chaos'; return nf(v * idx.rates.exalted, 1) + ' ex'; }
const pct = p => p >= .9995 ? '100 %' : p >= .1 ? nf(p * 100, 0) + ' %' : p >= .001 ? nf(p * 100, p >= .01 ? 1 : 2) + ' %' : p > 0 ? '1 sur ' + nf(1 / p, 0) : '0 %';

/* ---------- affixes ---------- */
const G = id => groups.find(g => g.id === id);
const maxA = () => cls.group === 'jewel' ? 2 : 3;
const reach = g => g.tiers.filter(t => t.l <= st.ilvl);
const SRC = { d: 'Desecrated', b: 'Bloodforged', o: 'Altered Collarbone' };
const srcOf = g => g.k === 'e' ? g.src : SRC[g.k];
const short = PoeItem.short;
const engineTarget = t => { const g = G(t.g), a = g.tiers[Math.min(t.tier, g.tiers.length - 1)]; return { k: g.k, s: g.s, f: g.f, g: g.g, lord: g.lord, t: a.t, minLevel: a.l, low: E.nums(a.t)[0] ?? 0 }; };
const souple = () => st.mode === 'souple';
const need = () => st.targets.filter(t => t.role !== 'opt' && G(t.g)).slice(0, E.MAXT);
const inSide = (s, role) => need().filter(t => G(t.g).s === s && t.role === role).length;
/* nombre d'affixes « au choix » exigés d'un côté, borné par les emplacements libres */
const wants = s => souple() ? Math.max(0, Math.min(Math.max(1, st.any[s]), inSide(s, 'any'), maxA() - inSide(s, 'req'))) : 0;
const slots = () => souple() ? inSide('p', 'req') + inSide('s', 'req') + wants('p') + wants('s') : need().length;
function goal() {
  if (!souple()) return undefined; const T = need(), mask = (s, role) => T.reduce((m, t, i) => t.role === role && (!s || G(t.g).s === s) ? m | 1 << i : m, 0);
  return { req: mask(null, 'req'), any: ['p', 's'].filter(s => wants(s)).map(s => ({ s: s === 'p' ? 0 : 1, n: wants(s), mask: mask(s, 'any') })) };
}
const cfg = (targets, plain) => ({ mods, cls: cls.id, group: cls.group, ilvl: st.ilvl, prices: allPrices(), priceKey: JSON.stringify([st.prices, idx.date]), baseCost: st.baseEx * ex(), disabled: plain ? [] : [...st.off, ...(st.variant?.off || [])], effort: plain ? 0 : st.variant?.effort || 0, goal: plain ? undefined : goal(), targets });

/* ---------- icônes : une forme par famille de currency ---------- */
const HUE = { Transmutation: '#7f9bd8', Augmentation: '#74b6d8', Regal: '#d8c06a', Exalted: '#e8d9a0', Chaos: '#c98a5a', Annulment: '#d6d6e6', Fracturing: '#d07ad0', Alchemy: '#e0b050', Divine: '#f2e6b0', Vaal: '#c94f4f' };
function icon(n) {
  let c = '#a8c0b0', s;
  if (/^Omen/.test(n)) s = '<rect x="5" y="2" width="12" height="18" rx="2" fill="#5d4a7a" stroke="#c9b4ee"/><circle cx="11" cy="11" r="3" fill="#c9b4ee"/>';
  else if (/Essence/.test(n)) s = '<path d="M11 2C15 8 18 11 18 14.500A7 6 0 0 1 4 14.500C4 11 7 8 11 2Z" fill="#6fc7b4" stroke="#cdf3ea"/>';
  else if (/Collarbone|Jawbone|Rib$|Cranium/.test(n)) s = '<path d="M4 6a3 3 0 0 1 5-1l8 8a3 3 0 1 1-3 4L6 9a3 3 0 0 1-2-3Z" fill="#dfe6cf" stroke="#7d8c62"/>';
  else if (/Iron|Hide|Gold|Bloodstone|Alloy/.test(n)) s = '<path d="M3 15l4-8h8l4 8Z" fill="#e08a5b" stroke="#ffd0b0"/>';
  else if (/Bloodvial/.test(n)) s = '<path d="M9 2h4v5l4 8a3 3 0 0 1-3 5H8a3 3 0 0 1-3-5l4-8Z" fill="#c23b48" stroke="#ffb3b3"/>';
  else { for (const k in HUE) if (n.includes(k)) c = HUE[k]; s = `<circle cx="11" cy="11" r="8.500" fill="${c}"/><circle cx="8.500" cy="8" r="2.500" fill="#fff" opacity=".55"/>`; if (/Perfect/.test(n)) s += '<circle cx="11" cy="11" r="9.500" fill="none" stroke="#f5e58a" stroke-width="2"/>'; else if (/Greater/.test(n)) s += '<circle cx="11" cy="11" r="9.500" fill="none" stroke="#a9b2ff" stroke-width="1.500"/>'; }
  return `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">${s}</svg>`;
}
const matsHtml = m => `<div class="mats">${Object.entries(m).sort((a, b) => /^Omen/.test(b[0]) - /^Omen/.test(a[0])).map(([n, q]) => `<span class="mat">${icon(n)}${q > 1 ? q + ' × ' : ''}${esc(n)}</span>`).join('')}</div>`;
const matsTxt = m => Object.entries(m || {}).sort((a, b) => /^Omen/.test(b[0]) - /^Omen/.test(a[0])).map(([n, q]) => (q > 1 ? q + ' × ' : '') + n).join(' + ');

/* ---------- choix de la base ---------- */
const LABEL = { str: 'Armour', dex: 'Evasion', int: 'Energy Shield', str_dex: 'Armour / Evasion', str_int: 'Armour / Energy Shield', dex_int: 'Evasion / Energy Shield', str_dex_int: 'Toutes défenses' };
const clsName = c => c.group === 'jewel' ? 'Jewels' : c.label + (c.attr ? ' (' + LABEL[c.attr] + ')' : '');
let found = [], cur = -1;
function search() {
  const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean), f = $('cls').value; found = [];
  for (const c of idx.classes) { if (f && clsName(c) !== f) continue; for (const b of c.bases) { const h = (b.n + ' ' + clsName(c)).toLowerCase(); if (words.every(w => h.includes(w))) found.push([c, b, b.n.toLowerCase() === words.join(' ') ? 2 : words.length && b.n.toLowerCase().startsWith(words[0]) ? 1 : 0]); } }
  found.sort((a, b) => b[2] - a[2] || b[1].lv - a[1].lv || /^Rune/.test(a[1].n) - /^Rune/.test(b[1].n) || a[1].n.localeCompare(b[1].n)); const total = found.length; found = found.slice(0, 80); cur = -1;
  $('results').innerHTML = found.map(([c, b], i) => `<button type="button" role="option" id="r${i}" data-i="${i}"><b>${esc(b.n)}</b><small>${esc(clsName(c))} · niv. ${b.lv}</small>${b.im ? `<small class="i">${esc(b.im.join(' · '))}</small>` : b.pr ? `<small class="i">${esc(b.pr.slice(0, 3).join(' · '))}</small>` : ''}</button>`).join('') + (total > 80 ? `<p class="dim" style="padding:10px">${total - 80} autres bases : précise ta recherche.</p>` : total ? '' : '<p style="padding:12px">Aucune base ne correspond. Les noms sont en anglais.</p>');
  $('results').hidden = false; $('q').setAttribute('aria-expanded', 'true');
}
const closeR = () => { $('results').hidden = true; $('q').setAttribute('aria-expanded', 'false'); };
$('q').addEventListener('focus', () => { $('q').select(); search(); }); $('q').addEventListener('input', search);
$('q').addEventListener('keydown', e => {
  if (e.key === 'Escape') return closeR(); if ($('results').hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, Math.min(found.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); document.querySelectorAll('#results button').forEach((b, i) => b.classList.toggle('on', i === cur)); $('r' + cur)?.scrollIntoView({ block: 'nearest' }); $('q').setAttribute('aria-activedescendant', 'r' + cur); }
  if (e.key === 'Enter' && found.length) { e.preventDefault(); choose(...found[Math.max(cur, 0)]); }
});
$('results').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(...found[b.dataset.i]); });
document.addEventListener('click', e => { if (!e.target.closest('.finder')) closeR(); });
$('cls').addEventListener('change', () => { $('q').value = ''; $('q').focus(); search(); });
function choose(c, b) { closeR(); $('q').blur(); used = true; rid = null; st.cls = c.id; st.base = b.n; st.preset = null; st.targets = []; st.alt = {}; st.start = blank(); fresh(); loadCls(); }

const files = {};
async function loadCls() {
  cls = idx.classes.find(c => c.id === st.cls) || idx.classes[0]; base = cls.bases.find(b => b.n === st.base) || cls.bases[0]; $('q').value = base.n; const want = cls.id;
  $('card').classList.add('busy');
  try { files[want] = files[want] || await fetch('../data/' + want + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(E.tuneWeights); } catch { $('summary').innerHTML = '<p class="bad">Les affixes de cette base n’ont pas pu être chargés. Recharge la page.</p>'; return; }
  if (cls.id !== want) return; mods = files[want]; groups = E.groupMods(mods); refreshLevel();
}
/* Profils construits autour d'un affixe exclusif Desecrated, ajoutés à la version la plus demandée. */
function desProfiles() {
  const b = profils[0]; if (!b) return []; const res = /Resistances?$/, out = [];
  const rate = g => /Thorns|Herald|Recently|Duration|Afflict|minion area/.test(g.g) ? 0 : D.demand(g);
  for (const g of groups.filter(g => g.k === 'd' && reach(g).length && rate(g) > 0).sort((x, y) => rate(y) - rate(x))) {
    if (out.length > 1) break; if (out.some(o => o.ex.f === g.f || res.test(o.ex.g) && res.test(g.g))) continue;
    const put = side => { const l = b[side].filter(x => x.f !== g.f); return g.s === side ? [g, ...l].slice(0, maxA()) : l; };
    out.push({ name: 'Avec Desecrated', desc: short(g), p: put('p'), s: put('s'), ex: g });
  }
  return out;
}
function refreshLevel() {
  profils = D.presets(cls.label, cls.group, groups, st.ilvl, maxA());
  profils.push(...desProfiles());
  st.targets = st.targets.filter(t => G(t.g) && reach(G(t.g)).length); st.targets.forEach(t => { const g = G(t.g); t.tier = Math.min(g.tiers.length - 1, Math.max(t.tier, g.tiers.indexOf(reach(g)[0]))); });
  for (const it of [st.item, st.start]) { it.mods = it.mods.filter(m => !m.g || G(m.g)); it.mods.forEach(m => { if (m.g) m.tier = Math.min(m.tier, G(m.g).tiers.length - 1); }); }
  if (!st.targets.length && profils.length) usePreset(0); else render();
}
function usePreset(i) {
  const p = profils[i], jw = cls.group === 'jewel'; st.preset = i; st.alt = {};
  const mk = (g, drop, role) => { const a = g.tiers.indexOf(reach(g)[0]); return { g: g.id, tier: Math.min(a + Math.min(drop, reach(g).length - 1), g.tiers.length - 1), role }; };
  if (!souple()) st.targets = [...p.p, ...p.s].map((g, k) => mk(g, reach(g).length > 2 ? 1 : 0, (p.p.includes(g) ? k : k - p.p.length) < (jw ? 1 : 2) ? 'req' : 'opt'));
  else {
    // le premier préfixe reste obligatoire (sauf Jewels, limités à 2 par côté), le reste est au choix, avec un suffixe recherché de plus par rapport au profil
    const used = new Set([...p.p, ...p.s].map(g => g.f)), more = groups.filter(g => g.k === 'n' && g.s === 's' && reach(g).length && !used.has(g.f) && D.demand(g) >= .55).sort((a, b) => D.demand(b) - D.demand(a)).slice(0, 1);
    st.targets = [...p.p.map((g, k) => mk(g, 2, g === p.ex || !k && !jw && p.ex?.s !== 'p' ? 'req' : 'any')), ...[...p.s, ...more].map(g => mk(g, 2, g === p.ex ? 'req' : 'any'))]; st.any = { p: 1, s: jw || p.ex?.s === 's' ? 1 : 2 };
    if (jw && p.ex) st.targets.forEach(t => { if (t.g !== p.ex.id && G(t.g).s === p.ex.s) t.role = 'opt'; });   // 2 affixes suffisent sur un Jewel
  }
  fresh(); render();
}
function setMode(m) {
  if (m === st.mode) return; st.alt[st.mode] = st.targets; const old = st.targets; st.mode = m; st.variant = null; hist = [];
  if (st.alt[m]) { st.targets = st.alt[m]; return render(); }
  if (st.preset != null && profils[st.preset]) { const it = st.item, c = st.cid, a = st.alt; usePreset(st.preset); st.alt = a; st.item = it; st.cid = c; return render(); }
  const n = { p: 0, s: 0 }; st.targets = old.map(t => ({ ...t, role: m === 'souple' ? t.role === 'opt' ? 'any' : t.role : t.role === 'any' ? 'opt' : t.role })).filter(t => m === 'souple' || n[G(t.g).s]++ < maxA()); render();
}

/* ---------- objet visé ---------- */
function share(t) { const g = G(t.g); if (g.k !== 'n') return null; const min = g.tiers[t.tier].l; let h = 0, w = 0; for (const m of mods) if (m.k === 'n' && m.s === g.s && m.l <= st.ilvl) { w += m.w; if (m.f === g.f && m.g === g.g && m.l >= min) h += m.w; } return h / w; }
const head = r => `<header>${esc(base.n)}<small>${['Normal', 'Magic', 'Rare'][r]} · ${esc(clsName(cls))}</small></header>`;
const props = () => (base.pr || base.im) ? `<div class="props">${esc((base.pr || []).join(' · '))}${(base.im || []).map(x => `<b>${esc(x)}</b>`).join('')}</div>` : '';
const statSel = (id, s, used, current, empty = 'Aucun', extra = '') => { const g = current && G(current); return `<select id="${id}" class="stat ${g ? 'k-' + PoeItem.kind(g)[0] : 'none'}" aria-label="${s === 'p' ? 'Préfixe' : 'Suffixe'}"><option value="">${empty}</option>${extra}${PoeItem.options({ groups, side: s, ilvl: st.ilvl, used: used.filter(t => t.g).map(t => G(t.g).f), current, src: srcOf })}</select>`; };
function tierSel(id, t) { const g = G(t.g), r = reach(g); return g.tiers.length > 1 ? `<select id="${id}" aria-label="Tier">${r.map(x => { const i = g.tiers.indexOf(x); return `<option value="${i}"${i === t.tier ? ' selected' : ''}>T${i + 1} · ${esc(PoeItem.values(x.t))}</option>`; }).join('')}</select>` : ''; }
const ROLE = [['req', 'Obligatoire'], ['any', 'Au choix'], ['opt', 'Bonus']];
function renderCard() {
  const soft = souple(), cap = soft ? 5 : maxA();
  const role = (t, i) => `<select id="tr${i}" aria-label="Rôle de l’affixe">${ROLE.filter(([k]) => soft || k !== 'any').map(([k, n]) => `<option value="${k}"${t.role === k ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
  const row = (t, i) => { const g = G(t.g), sh = share(t), T = g.tiers[t.tier]; return `<div class="mod ${t.role === 'opt' ? 'bonus' : ''}"><div class="tags">${g.k === 'n' ? PoeItem.badge(t.tier, t.tier ? ' ou mieux' : '') : `<span class="tag">${esc(srcOf(g))}</span>`}${PoeItem.pill(g)}${g.k === 'n' ? `<small>poids ${pct(sh)}${T.e ? ', estimé' : ''}</small>` : ''}</div><button type="button" class="x ghost" data-del="${i}" aria-label="Retirer ${esc(short(g))}">✕</button>${statSel('ts' + i, g.s, st.targets, t.g)}<div class="row">${tierSel('tt' + i, t) || `<span class="fixed">${esc(T.t)}</span>`}${role(t, i)}</div></div>`; };
  const sec = (s, n, one) => {
    const l = st.targets.map((t, i) => [t, i]).filter(([t]) => G(t.g).s === s), free = maxA() - inSide(s, 'req'), nb = Math.min(free, inSide(s, 'any'));
    const pickN = soft && nb > 0 ? `<label class="check" for="any-${s}">Au moins <select id="any-${s}">${Array.from({ length: nb }, (_, k) => `<option${k + 1 === wants(s) ? ' selected' : ''}>${k + 1}</option>`).join('')}</select> au choix</label>` : soft ? '' : `<span>${l.length} / ${maxA()}</span>`;
    return `<section class="affixes ${s}"><div class="side"><b>${n}</b> ${pickN}</div>${l.map(a => row(...a)).join('')}${l.length < cap ? `<div class="mod new">${statSel('add-' + s, s, st.targets, null, `Ajouter un ${one}…`)}</div>` : ''}</section>`;
  };
  $('card').classList.remove('busy'); $('card').innerHTML = head(2) + props() + sec('p', 'Préfixes', 'préfixe') + sec('s', 'Suffixes', 'suffixe');
  document.querySelectorAll('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === st.mode));
  $('modehelp').textContent = soft ? `L’objet est réussi avec tous les affixes obligatoires et le nombre voulu d’affixes au choix. C’est bien moins cher qu’un objet exact. ${E.MAXT} affixes suivis au maximum.` : 'Tous les affixes marqués « Obligatoire » doivent être présents, au tier choisi ou mieux.';
  $('preset').innerHTML = profils.map((p, i) => `<option value="${i}"${st.preset === i ? ' selected' : ''}>${esc(p.name)} : ${esc(p.desc)}</option>`).join('') + `<option value="x"${st.preset == null ? ' selected' : ''}>${st.targets.length ? 'Ma propre sélection' : 'Objet vide, je choisis mes affixes'}</option>${st.preset == null && st.targets.length ? '<option value="x">Repartir d’un objet vide</option>' : ''}`;
}
$('mode').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); });
$('preset').addEventListener('change', e => { if (e.target.value === 'x') { st.targets = []; st.preset = null; st.alt = {}; fresh(); render(); } else usePreset(+e.target.value); });
$('card').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (b) { st.targets.splice(+b.dataset.del, 1); st.variant = null; st.preset = null; render(); } });
function addTarget(g) { const full = inSide(g.s, 'req') >= maxA(); st.targets.push({ g: g.id, tier: g.tiers.indexOf(reach(g)[0]), role: need().length >= E.MAXT ? 'opt' : souple() && (full || inSide(g.s, 'any')) ? 'any' : 'req' }); }
$('card').addEventListener('change', e => {
  const n = e.target.id.match(/^any-([ps])$/); if (n) { st.any[n[1]] = +e.target.value; st.variant = null; return render(); }
  const v = e.target.value, add = /^add-[ps]$/.test(e.target.id); if (add) { if (!v) return; addTarget(G(v)); st.variant = null; st.preset = null; return render(); }
  const m = e.target.id.match(/^(ts|tt|tr)(\d+)$/); if (!m) return; const t = st.targets[+m[2]]; st.variant = null;
  if (m[1] === 'ts') { st.preset = null; if (v) Object.assign(t, { g: v, tier: G(v).tiers.indexOf(reach(G(v))[0]) }); else st.targets.splice(+m[2], 1); return render(); }
  if (m[1] === 'tt') t.tier = +v;
  else { const s = G(t.g).s; t.role = 'opt'; t.role = v !== 'opt' && need().length >= E.MAXT ? 'opt' : v === 'req' && inSide(s, 'req') >= maxA() ? 'any' : v; }
  render();
});

/* ---------- recette ---------- */
const tname = i => short(G(need()[i].g)), names = mask => need().map((_, i) => mask >> i & 1 ? tname(i) : null).filter(Boolean);
const VERB = { transmute: 'Passe la base en Magic', augment: 'Ajoute un second affixe', alchemy: 'Passe la base en Rare avec 4 affixes', regal: 'Passe l’objet en Rare', exalt: 'Ajoute un affixe', annul: 'Retire un affixe', chaos: 'Remplace un affixe', essence: 'Passe en Rare avec un affixe garanti', pessence: 'Remplace un affixe par un affixe garanti', fracture: 'Verrouille un affixe au hasard', catalyse: 'Monte la qualité du Catalyst à 20 %, puis ajoute un affixe orienté vers ce type', desecrate: 'Désacralise, puis choisis parmi 3 options au Well of Souls', forge: 'Marque les affixes ratés, puis passe au Reforging Bench', blood: 'Marque un suffixe raté, puis passe au Reforging Bench' };
const either = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' ou ' + l.at(-1) : l[0];
function aim(d, next) {
  const p = d.pick; if (!p) return VERB[d.type];
  if (d.type === 'fracture') return `Verrouille un affixe au hasard. Tu veux ${either(names(d.state.m))}`;
  if (p.gain && E.pop(p.gain) > 1) return `${VERB[d.type]}. Tu vises ${names(p.gain).join(' et ')} d’un coup`;
  if (p.gain) { const all = d.outs.reduce((m, o) => m | (o.gain || 0), 0), l = names(all); return `${VERB[d.type]}. Tu vises ${either(l)}${l.length > 1 && next ? `. La suite suppose ${names(p.gain).join(' et ')}` : ''}`; }
  if (d.type === 'annul' || d.type === 'chaos') return `${VERB[d.type]} pour te débarrasser d’un raté`;
  if (next?.type === 'fracture') return 'Complète l’objet pour atteindre les 4 affixes exigés par le Fracturing Orb';
  if (next?.type === 'forge') return 'Ajoute un affixe qui servira de support à une Forgemark';
  return VERB[d.type] + (d.type === 'exalt' ? ', n’importe lequel convient' : '');
}
const failTxt = f => f.restart || f.next?.restart ? 'repars d’une nouvelle base' : f.next?.mats ? 'utilise ' + matsTxt(f.next.mats) : 'l’objet est déjà bon';
function stepHtml(d, next, planB) {
  if (d.restart) return '<li><div>Repars d’une nouvelle base.</div></li>';
  const good = d.pick?.gain || d.type === 'fracture', p = good ? d.type === 'fracture' ? d.outs.filter(o => o.fract).reduce((s, o) => s + o.p, 0) : d.outs.filter(o => o.gain && (E.pop(d.pick.gain) < 2 || (o.gain & d.pick.gain) === d.pick.gain)).reduce((s, o) => s + o.p, 0) : 1, sure = p > .9995;
  return `<li><div>${good ? `<span class="chance ${p < .1 ? 'bad' : p < .4 ? 'mid' : 'good'}">${pct(p)}<small>de réussite</small></span>` : ''}${matsHtml(d.mats)}<div>${esc(aim(d, next))}.</div>${good && !sure ? `<div class="bar"><i class="${p < .1 ? 'bad' : p < .4 ? 'mid' : 'good'}" style="width:${Math.max(p * 100, .5)}%"></i></div>` : ''}<div class="odds">${good && !sure ? `<span>1 chance sur ${nf(1 / p, p > .3 ? 1 : 0)}</span>` : ''}<span class="dim">${money(d.cost)} par essai</span></div>${good && !sure && d.fail.length ? `<div class="fail"><b>Si c’est raté :</b> ${esc([...new Set(d.fail.map(failTxt))].slice(0, 2).join(', ou '))}.</div>` : ''}${planB ? '<p class="flag"><a href="#desec">Plan B possible ici : désécration</a></p>' : ''}</div></li>`;
}
const LINE = (n, q) => `<li><b>${nf(q, q < 10 ? 1 : 0)}</b> ${icon(n)} ${esc(n)}</li>`;
function finishing() {
  const g = cls.group, out = [], bonus = st.targets.filter(t => t.role === 'opt'), caster = /Wands|Staves|Sceptres/.test(cls.label);
  if (slots() < 2 * maxA()) out.push(`Remplis les emplacements libres avec des Perfect Exalted Orb, un Omen of Greater Exaltation en pose deux d’un coup.${bonus.length ? ' Bonus à espérer : ' + bonus.map(t => short(G(t.g))).join(', ') + '.' : ''}`);
  if (g === 'weapon') out.push(cls.label === 'Quivers' ? 'Un Quiver ne prend pas de qualité avec les currencies d’arme.' : `Monte la qualité à 20 % avec ${caster ? 'Arcanist’s Etcher' : 'Blacksmith’s Whetstone'}, puis ajoute des sockets avec Artificer’s Orb.`);
  if (g === 'armour') out.push('Monte la qualité à 20 % avec Armourer’s Scrap, puis ajoute des sockets avec Artificer’s Orb.');
  if (g === 'jewellery' && cls.label !== 'Belts' || g === 'jewel') { const c = {}; for (const t of need()) for (const x of G(t.g).tags) if (D.CATALYST[x]) c[x] = (c[x] || 0) + 1; const k = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; if (k) out.push(`Applique ${g === 'jewel' ? 'Refined ' : ''}${D.CATALYST[k]} : la qualité renforce ${c[k] > 1 ? 'tes affixes' : 'ton affixe'} de ce type.`); }
  out.push(`Utilise des Divine Orb (${money(1)}) si les valeurs sont basses dans leur tier. Les affixes fracturés ne changent pas.`);
  return out;
}
/* ---------- désécration : étape numérotée, ou plan B hors de la suite favorable ---------- */
const desOff = () => st.off.includes('desecrate') || st.variant?.id === 'simple';
const taken = (o, s) => need().filter((t, i) => o.m >> i & 1 && G(t.g).s === s).length + o[s];
/* Étape après laquelle le plan B peut servir : la dernière dont l'objet, déjà Rare, n'a pas plus d'affixes que dans ce cas. */
function planBStep(r) {
  const d = r.des; if (desOff() || !d.top || d.times < .02 || r.steps.some(x => x.type === 'desecrate')) return -1;
  const total = o => taken(o, 'p') + taken(o, 's'), n = total(d.top.state); let k = -1;
  r.steps.forEach((x, i) => { const o = r.steps[i + 1]?.state || x.pick?.state; if (o?.r === 2 && (k < 0 || total(o) <= n)) k = i; });
  return k;
}
function often(t) {
  if (t >= 1.5) return `environ ${nf(t, t < 10 ? 1 : 0)} fois par objet fini`; if (t > .9) return 'environ 1 fois par objet fini';
  const d = [2, 3, 4, 5, 10, 20, 50].find(d => Math.round(t * d) >= 1 && Math.abs(Math.round(t * d) / d - t) <= .12 * t) || 50, n = Math.max(1, Math.round(t * d)); return `environ ${n} fois pour ${d} objets finis`;
}
const OMEN = { 'Omen of Sinistral Necromancy': 'pour viser un préfixe', 'Omen of Dextral Necromancy': 'pour viser un suffixe', 'Omen of Abyssal Echoes': 'pour pouvoir relancer une fois les trois options' };
function thenTxt(n) {
  if (!n) return ''; if (n.restart) return 'Le plus souvent, repars d’une nouvelle base.';
  const why = n.type === 'annul' ? (n.mats['Omen of Light'] ? ' pour retirer seulement l’affixe Desecrated' : ' pour retirer un affixe') : n.type === 'chaos' ? ' pour remplacer un affixe' : n.type === 'forge' || n.type === 'blood' ? ' et le Reforging Bench' : '';
  return `Le plus souvent, utilise ${matsTxt(n.mats)}${why}, puis indique le résultat dans « Où j’en suis ».`;
}
function desHtml(r, T, at) {
  const d = r.des, k = r.steps.findIndex(x => x.type === 'desecrate'), exo = T.some(t => G(t.g).k === 'd'), wrap = (title, body) => `<h3>${title}</h3>${body}`;
  const rare = exo ? '<p id="rare">Les chances supposent que tous les affixes exclusifs Desecrated sont aussi fréquents. Des relevés de joueurs montrent que certains sortent bien moins souvent.</p>' : '';
  if (desOff()) return wrap('Désécration', rare + '<p class="dim">La désécration est désactivée pour cette recette.</p>');
  if (!d.top || k < 0 && d.times < .02) return wrap('Désécration', rare + '<p class="dim">Tu n’en as pas besoin ici : elle ne fait pas baisser le coût de cet objet aux prix actuels.</p>');
  const o = d.top.state, m = d.top.mats, max = maxA(), have = names(o.m), miss = missing(o), full = s => taken(o, s) >= max, word = { p: 'préfixe', s: 'suffixe' };
  const only = m['Omen of Sinistral Necromancy'] ? 'p' : m['Omen of Dextral Necromancy'] ? 's' : null, both = full('p') && full('s');
  const room = both ? 'Ses emplacements sont tous pris.' : full('p') || full('s') ? `Ses ${max} ${full('p') ? 'préfixes' : 'suffixes'} sont déjà pris, mais il reste de la place en ${full('p') ? 'suffixe' : 'préfixe'}.` : 'Il reste de la place pour un affixe.';
  const lock = o.f && o.f < E.JP ? ` ${tname(o.f - 1)} est déjà Fractured, il ne peut pas être retiré.` : '';
  const lose = only && full(only) ? ` Comme les ${word[only]}s sont pleins, un ${word[only]} est retiré au hasard.` : !only && both ? ' Comme l’objet est plein, un affixe est retiré au hasard.' : '';
  const omens = Object.keys(m).filter(n => /^Omen/.test(n)), bone = Object.keys(m).find(n => !/^Omen/.test(n)), aimed = either(names(d.top.outs.reduce((a, x) => a | (x.gain || 0), 0)));
  const R = d.res, row = (x, cls, txt) => x && x.p > .0005 ? `<li><b class="chance ${cls}">${pct(x.p)}</b><span>${txt} ${esc(thenTxt(x.next))}</span></li>` : '';
  return wrap(k >= 0 ? `Désécration : étape ${k + 1}` : `Plan B : désécration${at >= 0 ? `, après l’étape ${at + 1}` : ''}`, `<div class="planb">${rare}
  <p>${k >= 0 ? 'C’est une étape normale de la recette. Voici comment la faire.' : 'Si toutes les étapes réussissent, tu n’en as pas besoin. Voici le cas le plus fréquent où elle sert.'}</p>
  <h4>Quand ?</h4><p>Ton objet est Rare. ${have.length ? `Il a ${esc(have.length > 1 ? have.slice(0, -1).join(', ') + ' et ' + have.at(-1) : have[0])}` : 'Il n’a encore aucun affixe visé'}${miss.length ? `${have.length ? ', mais il manque' : '. Il manque'} ${esc(miss.length > 1 ? miss.slice(0, -1).join(', ') + ' et ' + miss.at(-1) : miss[0])}` : ''}.${esc(lock)} ${room}</p>
  <h4>Comment ?</h4><ol>${omens.map(n => `<li>Active <span class="mat">${icon(n)}${esc(n)}</span>${OMEN[n] ? `, ${OMEN[n]}` : ', pour garantir un affixe exclusif de ce seigneur'}.</li>`).join('')}<li>Utilise <span class="mat">${icon(bone)}${esc(bone)}</span> sur l’objet.${lose}</li><li>Va au Well of Souls et choisis ${esc(aimed)} si l’option est proposée.</li></ol>
  <h4>Résultat, pour ${money(d.top.cost)} par essai</h4><ul class="res">${row(R.done, 'good', 'L’objet est fini.')}${row(R.gain, 'good', 'Tu gagnes un affixe visé sans rien perdre.')}${row(R.miss, 'mid', have.length ? 'Raté, mais tes bons affixes sont toujours là.' : 'Raté.')}${row(R.lost, 'bad', `Tu perds ${esc(either(names(d.top.outs.reduce((a, x) => a | (x.lost || 0), 0))) || 'l’objet')}.`)}</ul>
  <p><b>Fréquence :</b> ${often(d.times)}, tous cas confondus.</p></div>`);
}
/* Ce que l'objet de départ change par rapport à une base blanche. */
function fromHtml(r, c) {
  const f = r.from, w = ['', 'ta base Magic', 'ton objet Rare'][st.start.r]; title = t => `<h3 class="origin">Recette depuis ${t}</h3>`;
  if (!f && hasStart()) return `${title('une base blanche')}<p>Ton objet de départ n’est pas utilisé ici.</p><p><button type="button" data-blank="0">Voir la recette depuis ${w}</button></p>`;
  if (!f) return title('une base blanche') + (st.start.r ? `<p class="dim">Indique les affixes de ${w} : pour l’instant, la recette part d’une base blanche.</p>` : '');
  if (f.again) {
    const bad = st.start.mods.filter(m => !targetOf(m)).map(m => m.g ? `${short(G(m.g))} T${m.tier + 1}` : `un ${m.s === 'p' ? 'préfixe' : 'suffixe'} non précisé`), near = f.v < f.blank * 1.05;
    return `${title(w)}<p class="verdict mid">${near ? 'Recommencer coûterait à peu près autant' : 'Recommencer coûterait moins cher'}</p>${f.stuck ? '<p>Aucune méthode autorisée ne permet de finir cet objet : il faut une nouvelle base.</p>' : ''}${bad.length ? `<p>${bad.length > 1 ? 'Ces affixes ne servent' : 'Cet affixe ne sert'} pas ton objectif et ${bad.length > 1 ? 'prennent' : 'prend'} de la place : <b>${esc(bad.join(', '))}</b>.</p>` : ''}<p><button type="button" data-blank="1">Voir la recette depuis une base blanche</button></p>`;
  }
  if (f.done) return title(w);
  const good = f.worth > Math.max(.02 * f.v, ex()), it = st.start.r === 1 ? 'Elle' : 'Il';
  return `${title(w)}<p>${good ? `${it} te fait économiser <b>${money(f.worth)}</b> face à une base blanche : c’est le prix maximal à payer pour l’acheter.` : `${it} n’apporte presque rien de plus qu’une base blanche.`}${f.save < .9995 ? ' En cas d’échec, la suite repart d’une base blanche : ce coût est compris.' : ''}</p>`;
}
async function renderRecipe() {
  const my = ++seq, T = need(); main.clear(); side2.clear(); last = null; renderCrafts();
  const lead = $('summary'); $('recette').classList.add('busy');
  if (!T.length) { $('recette').classList.remove('busy'); lead.innerHTML = '<p>Ajoute un affixe, ou marque-en un comme obligatoire, pour obtenir une recette.</p>'; $('buy').innerHTML = $('steps').innerHTML = $('desec').innerHTML = $('after').innerHTML = $('advice').innerHTML = $('plan').innerHTML = $('starts').innerHTML = $('finals').innerHTML = ''; renderValue(my); return; }
  const c = cfg(T.map(engineTarget)), r = await job({ type: 'solve', cfg: c, start: started() ? toState(st.start) : null }); if (my !== seq) return; $('recette').classList.remove('busy'); if (r.ok) { const own = !!r.from; last = { hold: own && r.from.again, x: r.x, total: own ? r.from.v : r.x + c.baseCost, q: r.q, base: own ? 0 : c.baseCost, start: own ? toState(st.start) : null }; remember(); }
  if (!r.ok) { lead.innerHTML = '<p class="bad verdict">Aucune recette ne permet cet objet.</p><p>Vérifie l’item level, retire un affixe obligatoire ou réactive une méthode plus bas.</p>' + (st.variant ? '<button type="button" data-v="best">Revenir à la méthode la moins chère</button>' : '') + ''; $('buy').innerHTML = $('steps').innerHTML = $('desec').innerHTML = $('after').innerHTML = $('advice').innerHTML = $('plan').innerHTML = $('starts').innerHTML = $('finals').innerHTML = ''; renderValue(my); return; }
  const total = last.total, own = !!last.start, minL = Math.max(...T.map(t => G(t.g).k === 'n' ? G(t.g).tiers[t.tier].l : G(t.g).k === 'e' ? 1 : 65)), est = T.some(t => G(t.g).tiers[t.tier].e);
  lead.innerHTML = `${fromHtml(r, c)}<div class="facts"><div><b>${money(total)}</b><span>${own ? `en moyenne pour finir ${st.start.r === 1 ? 'ta base' : 'ton objet'}` : 'coût moyen'}</span></div>${last.hold ? `<div><b>${money(r.from.blank)}</b><span>en repartant d’une base blanche</span></div>` : own ? `<div><b>${pct(r.from.save)}</b><span>de chances de finir sans changer de base</span></div>` : `<div><b>${nf(Math.max(1, r.use.bases + 1 > 1 && r.perTry < 1 ? 1 / r.perTry : 1), 0)}</b><span>bases utilisées en moyenne</span></div>`}<div><b>${minL}</b><span>item level conseillé</span></div></div>${total > 500 ? `<p class="mid">Objet hors de portée pour la plupart des joueurs. ${souple() ? 'Accepte des tiers plus bas ou demande moins d’affixes au choix' : 'Accepte un tier plus bas ou passe en craft souple'} : le coût chute vite.</p>` : ''}${est ? '<p class="dim" id="sens">Le poids d’au moins un affixe visé est estimé, le coût l’est donc aussi.</p>' : ''}`;
  renderBuy(); const at = planBStep(r); $('steps').innerHTML = r.from?.done ? '<li><div>Ton objet de départ a déjà tout ce que tu vises. Passe aux finitions.</div></li>' : r.steps.map((d, i) => stepHtml(d, r.steps[i + 1], i === at)).join('');
  $('desec').innerHTML = desHtml(r, T, at);
  const mult = r.perTry < 1 ? 1 / r.perTry : 1, shop = Object.entries(r.use.mats).map(([n, q]) => [n, q * mult]).filter(a => a[1] >= .05).sort((a, b) => b[1] * (c.prices[b[0]] || 0) - a[1] * (c.prices[a[0]] || 0)).slice(0, 14);
  $('after').innerHTML = `<h3 style="margin-top:20px">Finitions</h3><ul>${finishing().map(x => `<li>${esc(x)}</li>`).join('')}</ul><details id="shop"><summary>Quantités moyennes à prévoir</summary><ul class="shop">${shop.map(a => LINE(...a)).join('')}</ul><p class="dim">C’est une moyenne, reprises comprises.</p></details>`;
  renderPlan(); renderAdvice(my, c); renderValue(my); extras(my, c, T, est);
}

/* ---------- objet réel ---------- */
const side = m => m.g ? G(m.g).s : m.s;
/* Affixe voulu que ce mod empêche d'obtenir : même famille, mais tier trop bas ou variante différente. */
const blocks = (m, T, mask) => { const g = m.g && G(m.g); return g ? T.findIndex((t, j) => t.f === g.f && t.s === g.s && !(mask >> j & 1)) : -1; };
function toState(it = st.item) {
  const T = need().map(engineTarget), o = { r: it.r, m: 0, k: 0, p: 0, s: 0, f: 0, d: 0, c: 0 };
  for (const m of it.mods) { const g = m.g && G(m.g); let i = -1; if (g) i = T.findIndex((t, j) => t.k === g.k && t.s === g.s && t.f === g.f && t.g === g.g && !(o.m >> j & 1) && (g.k !== 'n' || g.tiers[m.tier].l >= t.minLevel)); const b = i < 0 ? blocks(m, T, 0) : -1; if (i >= 0) o.m |= 1 << i; else o[side(m)]++; if (b >= 0) o.k |= 1 << b; const code = i >= 0 ? i + 1 : b >= 0 ? E.JB + b : side(m) === 'p' ? E.JP : E.JS; if (m.fr) o.f = code; if (m.de) o.d = code; if (m.cr) o.c = code; }
  return o;
}
function applyState(n) {
  hist.push(JSON.stringify(st.item)); const T = need(), o = toState(), et = T.map(engineTarget), it = st.item;
  const matchI = m => { const g = m.g && G(m.g); return g ? et.findIndex(t => t.k === g.k && t.s === g.s && t.f === g.f && t.g === g.g && (g.k !== 'n' || g.tiers[m.tier].l >= t.minLevel)) : -1; };
  const blk = m => matchI(m) < 0 ? blocks(m, et, 0) : -1;
  let ms = it.mods.filter(m => { const i = matchI(m), b = blk(m); return i >= 0 ? n.m >> i & 1 : b < 0 || n.k >> b & 1; });
  T.forEach((t, i) => { if (n.m >> i & 1 && !(o.m >> i & 1)) ms.push({ g: t.g, tier: t.tier }); });
  for (const s of ['p', 's']) { let j = ms.filter(m => matchI(m) < 0 && side(m) === s); while (j.length > n[s]) { const x = j.find(m => !m.g && !m.fr) || j.find(m => !m.fr && blk(m) < 0) || j.find(m => !m.fr) || j[0]; ms.splice(ms.indexOf(x), 1); j = j.filter(m => m !== x); } for (let k = j.length; k < n[s]; k++) ms.push({ s }); }
  const flag = (k, code) => { ms.forEach(m => delete m[k]); if (!code) return; const c = ms.filter(m => code >= E.JB ? blk(m) === code - E.JB : code >= E.JP ? matchI(m) < 0 && side(m) === (code === E.JP ? 'p' : 's') : matchI(m) === code - 1); if (c.length) c[c.length - 1][k] = 1; };
  flag('fr', n.f); flag('de', n.d); flag('cr', n.c); st.item = { r: n.r, mods: ms, ...(st.item.spent ? { spent: st.item.spent } : {}) }; render();
}
const STATE = [['Normal', []], ['Fractured', ['fr']], ['Desecrated', ['de']], ['Crafted', ['cr']], ['Fractured et Crafted', ['fr', 'cr']]];
const kindOf = g => ({ g: g.id, tier: g.tiers.indexOf(reach(g)[0]), ...(g.k === 'd' || g.k === 'o' ? { de: 1 } : g.k === 'b' ? { fr: 1 } : g.k === 'e' ? { cr: 1 } : {}) });
/* Affixes d'un objet, en menus déroulants. x : préfixe des identifiants, 'm' pour « Mon objet », 'b' pour l'objet de départ. */
function editHtml(it, x) {
  const cap = it.r === 0 ? 0 : it.r === 1 ? 1 : maxA();
  const row = (m, i) => { const g = m.g && G(m.g), si = side(m), state = STATE.findIndex(x => ['fr', 'de', 'cr'].every(k => !!m[k] === x[1].includes(k))); return `<div class="mod"><div class="tags">${g ? (g.k === 'n' ? PoeItem.badge(m.tier) : `<span class="tag">${esc(srcOf(g))}</span>`) + PoeItem.pill(g) : '<span class="tier t5">?</span><small>Affixe non précisé</small>'}</div><button type="button" class="x ghost" data-del="${i}" aria-label="Retirer cet affixe">✕</button>${statSel(x + 's' + i, si, it.mods, m.g, `Autre ${si === 'p' ? 'préfixe' : 'suffixe'}, non précisé`)}<div class="row">${g ? tierSel(x + 't' + i, m) || `<span class="fixed">${esc(g.tiers[m.tier].t)}</span>` : ''}${it.r < 2 && x === 'b' ? '' : `<select id="${x}f${i}" aria-label="État de l’affixe">${STATE.map(([n], k) => `<option value="${k}"${k === Math.max(state, 0) ? ' selected' : ''}>${n}</option>`).join('')}</select>`}</div></div>`; };
  const sec = (s, n) => { const l = it.mods.map((m, i) => [m, i]).filter(([m]) => side(m) === s), one = s === 'p' ? 'préfixe' : 'suffixe'; return cap ? `<section class="affixes ${s}"><div class="side"><b>${n}</b> <span>${l.length} / ${cap}</span></div>${l.map(a => row(...a)).join('')}${l.length < cap ? `<div class="mod new">${statSel(x + 'add-' + s, s, it.mods, null, `Ajouter le ${one}${x === 'm' ? ' obtenu' : ''}…`, `<option value="?">Autre ${one}, non précisé</option>`)}</div>` : ''}</section>` : ''; };
  return sec('p', 'Préfixes') + sec('s', 'Suffixes');
}
/* Départ, position actuelle et objectif, pour situer l'objet en cours. */
function renderWhere() {
  const T = need(), on = !atStart() || !!st.item.spent; $('go').innerHTML = T.length ? `<a class="btn main" href="#suivi">${on ? 'Reprendre mon craft' : 'Commencer ce craft'}</a>${on ? '' : '<p class="dim">Fais la première action en jeu, puis note le résultat dans « Où j’en suis ».</p>'}` : '';
  if (!T.length) { $('where').innerHTML = ''; return; }
  const m = toState().m, g = goal(), total = g ? E.pop(g.req) + g.any.reduce((a, x) => a + x.n, 0) : T.length, have = g ? E.pop(m & g.req) + g.any.reduce((a, x) => a + Math.min(x.n, E.pop(m & x.mask)), 0) : E.pop(m), R = ['Base blanche', 'Base Magic', 'Objet Rare'];
  $('where').innerHTML = `<ol class="route"><li><b>Départ</b>${R[started() ? st.start.r : 0]}</li><li class="now"><b>Maintenant</b>${R[st.item.r]}, ${have} affixe${have > 1 ? 's' : ''} voulu${have > 1 ? 's' : ''} sur ${total}</li><li><b>Objectif${souple() ? ', par exemple' : ''}</b>${esc(ideal().map(t => `${short(G(t.g))} T${t.tier + 1}`).join(', '))}</li></ol>`;
}
function renderMine() {
  const it = st.item;
  $('mine').className = 'item r' + it.r;
  $('mine').innerHTML = head(it.r) + props() + `<div class="side"><label class="check" for="rar">Rareté</label><select id="rar" style="width:auto">${['Normal', 'Magic', 'Rare'].map((n, i) => `<option value="${i}"${i === it.r ? ' selected' : ''}>${n}</option>`).join('')}</select><button type="button" data-undo ${hist.length ? '' : 'disabled'}>Annuler</button>${started() && !atStart() ? '<button type="button" data-tostart>Objet de départ</button>' : ''}<button type="button" data-reset>Nouvelle base</button></div>` + editHtml(it, 'm');
}
/* ---------- point de départ ---------- */
const targetOf = m => { const g = m.g && G(m.g); return g ? need().find(t => t.g === m.g && (g.k !== 'n' || m.tier <= t.tier)) : null; };
function renderStart() {
  const it = st.start; document.querySelectorAll('#from button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.f === it.r));
  if (!it.r) { $('startitem').innerHTML = ''; return; }
  const out = it.mods.map((m, i) => [m, i]).filter(([m]) => m.g && !targetOf(m)).map(([m, i]) => { const t = need().find(t => G(t.g).f === G(m.g).f && G(t.g).s === G(m.g).s); return `<p><b>${esc(short(G(m.g)))} T${m.tier + 1}</b> ${t ? 'bloque l’affixe que tu vises : il faudra le retirer.' : 'n’est pas dans ton objectif : il compte comme un raté.'}</p><div class="outs"><button type="button" data-want="${i}">Viser cet affixe</button></div>`; });
  $('startitem').innerHTML = `<article class="item r${it.r}">${head(it.r)}${editHtml(it, 'b')}</article>${out.length ? `<div class="aside">${out.join('')}</div>` : ''}<p class="dim">${it.skip ? 'La recette affichée part d’une base blanche, pas de cet objet.' : it.mods.length ? 'Cet objet est repris dans « Où j’en suis », où tu notes chaque résultat.' : 'Indique ses affixes ici, ou <a href="#pastebox">colle le texte copié en jeu</a>.'}</p>`;
}
/* Tout changement de l'objet de départ remet « Mon objet » au départ ; « Annuler » le rétablit. */
/* Bascule entre la recette depuis l'objet et celle depuis une base blanche. Un craft déjà avancé n'est pas touché. */
function fromBlank(on) {
  const move = atStart(), spent = st.item.spent; if (on) st.start.skip = 1; else delete st.start.skip; st.variant = null;
  if (move) { hist = []; st.item = { ...(on ? blank() : structuredClone(st.start)), ...(spent ? { spent } : {}) }; } render();
}
$('summary').addEventListener('click', e => { const b = e.target.closest('[data-blank]'); if (b) fromBlank(b.dataset.blank === '1'); });
const setStart = f => { hist.push(JSON.stringify(st.item)); f(st.start); delete st.start.skip; const spent = st.item.spent; st.item = started() ? structuredClone(st.start) : blank(); if (spent) st.item.spent = spent; st.variant = null; render(); };
const cutMods = it => { const c = it.r === 0 ? 0 : it.r === 1 ? 1 : maxA(); for (const s of ['p', 's']) while (it.mods.filter(m => side(m) === s).length > c) it.mods.splice(it.mods.findLastIndex(m => side(m) === s), 1); };
$('from').addEventListener('click', e => { const b = e.target.closest('button'); if (b && +b.dataset.f !== st.start.r) setStart(it => { it.r = +b.dataset.f; if (it.r === 1) it.mods.forEach(m => { delete m.fr; delete m.de; delete m.cr; }); cutMods(it); }); });
$('startitem').addEventListener('change', e => { const f = editChange(e.target, st.start, 'b'); if (f) setStart(f); });
$('startitem').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.del) return setStart(it => it.mods.splice(+b.dataset.del, 1));
  const m = st.start.mods[b.dataset.want]; if (!m) return; const g = G(m.g), kept = t => st.start.mods.some(x => x.g === t.g);
  // l'affixe devient obligatoire ; s'il n'y a plus de place de ce côté, il remplace le dernier affixe que l'objet n'a pas
  st.targets = st.targets.filter(t => !(G(t.g).f === g.f && G(t.g).s === g.s)); const l = () => st.targets.filter(t => G(t.g).s === g.s && (!souple() || t.role === 'req')), drop = () => l().filter(t => !kept(t)).at(-1) || l().at(-1);
  while (l().length >= maxA()) st.targets.splice(st.targets.indexOf(drop()), 1);
  st.targets.push({ g: m.g, tier: m.tier, role: 'req' }); while (need().length < st.targets.filter(t => t.role !== 'opt').length) st.targets.splice(st.targets.findLastIndex(t => t.role === 'any'), 1);
  st.preset = null; st.variant = null; delete st.start.skip; if (!st.item.mods.length) st.item = { ...structuredClone(st.start), ...(st.item.spent ? { spent: st.item.spent } : {}) }; render();
});
/* Nouvelle base : si l'on gardait un objet qui coûte plus cher que recommencer, la recette repart aussi d'une base blanche. */
const newBase = () => { st.item = blank(1); if (last?.hold) st.start.skip = 1; };
const touch = f => { hist.push(JSON.stringify(st.item)); f(); render(); };
$('mine').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('undo' in d && hist.length) { st.item = JSON.parse(hist.pop()); render(); }
  if ('reset' in d) touch(newBase);
  if ('tostart' in d) touch(() => st.item = { ...structuredClone(st.start), ...(st.item.spent ? { spent: st.item.spent } : {}) });
  if (d.del) touch(() => st.item.mods.splice(+d.del, 1));
});
$('mine').addEventListener('change', e => {
  const id = e.target.id; if (id === 'rar') return touch(() => { const r = +e.target.value, c = r === 0 ? 0 : r === 1 ? 1 : 3; st.item.r = r; for (const s of ['p', 's']) while (st.item.mods.filter(m => side(m) === s).length > c) st.item.mods.splice(st.item.mods.findLastIndex(m => side(m) === s), 1); });
  const f = editChange(e.target, st.item, 'm'); if (f) touch(() => f(st.item));
});
/* Modification demandée par un menu de l'éditeur, ou null. */
function editChange(el, item, x) {
  const v = el.value, m = el.id.match(/^([mb])(add-|[stf])([ps]|\d+)$/); if (!m || m[1] !== x) return null; const k = m[2], i = +m[3];
  if (k === 't') return it => { it.mods[i].tier = +v; };
  if (k === 'f') return it => { const f = STATE[+v][1]; it.mods.forEach((o, j) => { for (const k of ['fr', 'de', 'cr']) if (j === i) { if (f.includes(k)) o[k] = 1; else delete o[k]; } else if (f.includes(k)) delete o[k]; }); };
  if (k === 'add-') return v ? it => { it.mods.push(v === '?' ? { s: m[3] } : kindOf(G(v))); } : null;
  return it => { it.mods[i] = v ? kindOf(G(v)) : { s: side(it.mods[i]) }; };
}
let outs = [], actCost = 0;
function outLabel(o, from) {
  if (o.restart && !o.state) return 'Raté, l’objet est perdu pour ce craft'; const n = o.state, a = [];
  if (n.f && !from.f) return n.f < E.JP ? `${tname(n.f - 1)} est verrouillé` : 'Mauvais affixe verrouillé';
  if (o.gain) a.push('Obtenu : ' + names(o.gain).join(' et ')); if (o.lost) a.push('Perdu : ' + names(o.lost).join(' et '));
  const freed = (from.k || 0) & ~(n.k || 0), off = { p: 0, s: 0 }; need().forEach((t, i) => { if (freed >> i & 1) off[G(t.g).s]++; });
  if (freed) a.push(`Retiré : l’affixe qui bloque ${names(freed).join(' et ')}`);
  for (const [k, w] of [['p', 'préfixe'], ['s', 'suffixe']]) { const v = n[k] - from[k] + off[k]; if (v > 0) a.push(v > 1 ? `${v} autres ${w}s` : `Autre ${w}`); if (v < 0) a.push(`Un ${w} raté retiré`); }
  return a.join(', ') || 'Un raté remplacé par un autre';
}
function missing(o) {
  const T = need(), out = T.map((t, i) => i).filter(i => T[i].role === 'req' && !(o.m >> i & 1)).map(tname), g = goal();
  for (const a of g ? g.any : []) { const n = a.n - E.pop(o.m & a.mask); if (n > 0) out.push(`${n} ${a.s ? 'suffixe' : 'préfixe'}${n > 1 ? 's' : ''} parmi ${names(a.mask & ~o.m).join(', ')}`); }
  return out;
}
async function renderAdvice(my, c) {
  const o = toState(), r = await job({ type: 'advise', cfg: c, state: o, hold: !!last?.hold }); if (my !== seq) return; const box = $('advice');
  if (!r.ok) { box.innerHTML = '<div class="panel"><p class="bad">Impossible de calculer une suite pour cet objet.</p></div>'; return; }
  const d = r.d, miss = missing(o);
  if (d.done) { outs = []; box.innerHTML = `<div class="panel"><p class="verdict good">Objectif atteint</p><p>Ton objet a tout ce que tu voulais. Passe aux finitions :</p><ul>${finishing().map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`; return; }
  const warn = o.k ? `<p class="mid">${esc(names(o.k).join(', '))} : l’objet porte déjà une version trop basse ou différente, qui bloque celle que tu vises. Il faut d’abord la retirer, et le calcul en tient compte.</p>` : '';
  const act = d.restart ? d.forced : d; actCost = act ? act.cost : 0; outs = act ? act.outs.filter(x => x.p > .0005).sort((a, b) => !!b.gain - !!a.gain || b.p - a.p) : [];
  { const by = new Map(); for (const x of outs) { const l = outLabel(x, o); if (by.has(l)) by.get(l).p += x.p; else by.set(l, { ...x }); } outs = [...by.values()].slice(0, 9); }
  const s = d.save, early = o.r < 2, lvl = r.cheaper && !d.restart ? ['mid', 'Tu gardes ton objet, mais recommencer coûterait moins cher'] : early ? d.restart ? ['mid', 'Repars d’une nouvelle base'] : ['good', 'Continue, l’essai est bon marché'] : d.restart || s < .02 ? ['bad', 'Quasi impossible à sauver'] : s < .1 ? ['bad', 'Très difficile'] : s < .4 ? ['mid', 'Risqué, mais jouable'] : ['good', 'Bien parti'];
  const started = o.r > 0, gain = act ? act.outs.filter(x => x.gain).reduce((a, x) => a + x.p, 0) : 0, lost = act ? act.pLost : 0;
  box.innerHTML = `<div class="panel">${started ? `<p class="verdict ${lvl[0]}">${lvl[1]}</p>` : '<p class="verdict">Base prête à crafter</p>'}${warn}
  ${started ? `<p>Il manque ${esc(miss.join(' ; '))}. ${d.restart ? early ? `À ce stade, une nouvelle base coûte moins cher que de rattraper celle-ci.` : `Continuer sur cet objet coûterait en moyenne plus cher que repartir d’une base (${money(r.x + c.baseCost)}). Vends-le ou garde-le en l’état.` : r.cheaper ? `Le finir coûte ${money(d.value)} en moyenne, contre ${money(r.x + c.baseCost)} avec une nouvelle base.` : `Tu as ${pct(s)} de chances de finir sans changer de base, pour ${money(d.value)} en moyenne au total.`}</p>${budgetDiv() ? `<p>Avec ton budget de ${money(budgetDiv())}${spent() ? `, dont ${money(spent())} déjà dépensés` : ''} : <b>${pct(E.within(r.q, Math.max(0, budgetDiv() - spent())))}</b> de chances d’y arriver.</p>` : ''}` : ''}
  ${act ? `<h3>${d.restart ? 'Si tu veux tenter quand même' : 'Prochaine action'}</h3>${matsHtml(act.mats)}<p style="margin-top:6px">${esc(VERB[act.type])}. ${gain ? `Chance d’obtenir un affixe visé : <b class="good">${pct(gain)}</b>.` : 'Cette étape prépare la suivante.'}${lost > .0005 ? ` Risque de perdre un bon affixe : <b class="bad">${pct(lost)}</b>.` : ''} <span class="dim">${money(act.cost)}</span></p>
  <h3>Qu’as-tu obtenu ?</h3><div class="outs">${outs.map((x, i) => `<button type="button" class="${x.gain ? 'win' : ''}" data-o="${i}">${esc(outLabel(x, o))} <span class="dim">${pct(x.p)}</span></button>`).join('')}</div>` : ''}${d.restart || r.cheaper ? '<div class="outs"><button type="button" class="main" data-new>Repartir d’une nouvelle base</button></div>' : ''}</div>`;
}
$('advice').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('new' in b.dataset) return touch(newBase); const x = outs[+b.dataset.o]; if (!x) return;
  // chaque clic ajoute la dépense de l'action ; la base compte à sa première utilisation. « Annuler » la retire.
  const pay = actCost + (st.item.r === 0 ? st.baseEx * ex() : 0), paid = { v: (st.item.spent?.v || 0) + pay, n: (st.item.spent?.n || 0) + 1 };
  if (x.state) { applyState(x.state); st.item.spent = paid; render(); } else touch(() => { st.item = blank(); st.item.spent = paid; }); });

/* ---------- valeur ---------- */
const MULT = { div: () => 1, ex: () => ex(), chaos: () => 1 / idx.rates.chaos };
const toDiv = (v, u) => (parseFloat(v) || 0) * (MULT[u] || MULT.div)();
const budgetDiv = () => toDiv(st.budget, st.unit), spent = () => st.item.spent?.v || 0;
/* Objet complet visé : obligatoires, puis les affixes au choix les plus recherchés. */
function ideal() {
  const T = need(), out = T.filter(t => t.role === 'req');
  for (const s of ['p', 's']) out.push(...T.filter(t => t.role === 'any' && G(t.g).s === s).sort((a, b) => D.demand(G(b.g)) - D.demand(G(a.g))).slice(0, wants(s)));
  return out;
}

/* ---------- valeur : barème, puis correction par les prix vus sur le trade ---------- */
const median = a => { const b = [...a].sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : Math.sqrt(b[n / 2 - 1] * b[n / 2]); };
const signature = list => JSON.stringify([st.base, st.ilvl >= 75, list.map(t => [t.g, t.tier]).sort()]);
const level = () => D.LEVEL[cls.label] || 1;   // les prix enregistrés avant cette correction n'ont pas de champ lv
function calibration() {
  const l = db.obs.filter(o => o.c === cls.label && o.raw > 0).map(o => Math.log(o.p / (o.raw * (o.lv ? 1 : level())))), n = l.length; if (!n) return { n, f: 1, span: 2 };
  const m = l.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, n - 1));
  return { n, f: Math.exp(l.reduce((a, b) => a + b, 0) / (n + 1)), span: n < 3 ? 2 : Math.min(2.5, Math.max(1.3, Math.exp(sd))) };
}
async function appraise(list, rare = true) {
  const known = list.filter(m => m.g), items = known.map(m => { const g = G(m.g); return { group: g, rank: Math.max(0, reach(g).indexOf(g.tiers[m.tier])) }; });
  const strong = known.filter((m, i) => D.demand(G(m.g)) >= .55 && items[i].rank <= 2).slice(0, 6);
  let v = D.appraise(items, profils).div, craft = null;
  if (strong.length) { const r = await side2.job({ type: 'cost', cfg: cfg(strong.map(engineTarget), true) }); if (r.ok) { craft = r.x + st.baseEx * ex(); v = craft > v ? Math.pow(v, .6) * Math.pow(craft, .4) : craft * 1.15; } }
  if (!rare) v = Math.min(v, .5); const raw = Math.max(v * level(), .5 * ex()), cal = calibration(), seen = db.obs.filter(o => o.k === signature(known)).map(o => o.p);
  return seen.length ? { raw, v: median(seen), span: seen.length > 2 ? 1.2 : 1.35, seen: seen.length, strong, craft, cal } : { raw, v: raw * cal.f, span: cal.span, seen: 0, strong, craft, cal };
}

/* ---------- recherche préremplie sur le site de trade ---------- */
const statFilters = (t, kind) => PoeItem.statFilters(tradeIds, cls, G(t.g), t.tier, kind);
function tradeUrl({ all = [], groupsAny = [], rarity, fractured }) {
  const miss = [], get = (l, kind) => l.flatMap(t => { const f = statFilters(t, kind); if (!f) miss.push(short(G(t.g))); return f || []; });
  const stats = [{ type: 'and', filters: [...get(all), ...get(fractured || [], 'fractured')] }];
  for (const g of groupsAny) { const l = g.list.filter(t => { const f = statFilters(t); if (!f || f.length > 1) { miss.push(short(G(t.g))); return false; } return true; }); if (l.length >= g.n) stats.push({ type: 'count', value: { min: g.n }, filters: get(l) }); }
  return { href: PoeItem.tradeHref(idx.league, base.n, stats, rarity), miss };
}
function targetUrl() { const T = need(); return tradeUrl({ all: T.filter(t => t.role === 'req'), groupsAny: ['p', 's'].filter(s => wants(s)).map(s => ({ n: wants(s), list: T.filter(t => t.role === 'any' && G(t.g).s === s) })) }); }
const missTxt = m => m.length ? `<p class="dim">Filtre à ajouter à la main : ${esc([...new Set(m)].join(', '))}.</p>` : '';
const askPrice = id => `<form class="price" data-ask="${id}"><label class="grow">Prix vu pour un objet comparable<input type="number" min="0" step="any" inputmode="decimal" required></label><label>Monnaie<select><option value="div">Divine</option><option value="ex">Exalted</option><option value="chaos">Chaos</option></select></label><button>Enregistrer ce prix</button></form>`;
const known = {};
const trust = a => a.seen ? `Médiane de ${a.seen} prix que tu as relevé${a.seen > 1 ? 's' : ''} pour cet objet.` : a.cal.n ? `Estimation corrigée par ${a.cal.n} prix relevé${a.cal.n > 1 ? 's' : ''} sur ce type d’objet${a.cal.n < 3 ? '. Il en faut au moins 3 pour qu’elle devienne utile' : ''}.` : 'Estimation à partir d’un barème, sans aucune vente réelle. Vérifie sur le trade et enregistre le prix vu : l’outil se corrige.';

async function renderValue(my) {
  const it = st.item, box = $('value'), list = it.mods.filter(m => m.g);
  if (!list.length) { box.innerHTML = '<div class="panel"><h3>Valeur estimée</h3><p class="dim">Renseigne les affixes obtenus pour voir une estimation.</p></div>'; renderFinals(my); return; }
  const a = await appraise(list, it.r === 2); if (my !== seq) return; known.mine = { raw: a.raw, k: signature(list) };
  const u = tradeUrl({ all: list.filter(m => D.demand(G(m.g)) >= .5) });
  box.innerHTML = `<div class="panel"><h3>Valeur estimée</h3><p class="big">${money(a.v / a.span)} à ${money(a.v * a.span)}</p><p>${a.strong.length ? `Ce qui fait le prix : ${esc(a.strong.map(m => short(G(m.g))).join(', '))}.` : 'Aucun affixe vraiment recherché à un bon tier.'}${a.craft ? ` Refaire ces affixes coûterait environ ${money(a.craft)}.` : ''}</p><p class="dim">${trust(a)}</p><p><a href="${esc(u.href)}" target="_blank" rel="noopener">Chercher des objets comparables sur le trade</a></p>${missTxt(u.miss)}${askPrice('mine')}</div>`;
  renderFinals(my, a);
}
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-ask]'); if (!f) return; e.preventDefault(); const p = toDiv(f.querySelector('input').value, f.querySelector('select').value), k = known[f.dataset.ask]; if (!(p > 0) || !k) return;
  db.obs.push({ c: cls.label, n: base.n, p, raw: k.raw, lv: 1, k: k.k, d: new Date().toISOString().slice(0, 10) }); db.obs = db.obs.slice(-300); saveDb(); render();
});

/* ---------- acheter ou crafter ---------- */
function renderBuy() {
  const l = ideal(); if (!last || !l.length) { $('buy').innerHTML = ''; return; }
  known.target = { raw: 0, k: signature(l) };   // raw est complété quand l'estimation est prête
  const seen = db.obs.filter(o => o.k === known.target.k), p = seen.at(-1)?.p, c = last.total, u = targetUrl(), r = p / c;
  const V = !p ? null : r < .8 ? ['mid', 'Achète-le plutôt'] : r > 1.25 ? ['good', 'Crafte-le plutôt'] : ['mid', 'Les deux se valent'], win = p ? E.within(last.q, p - last.base) : 0;
  $('buy').innerHTML = `<div class="panel"><h3>Acheter ou crafter ?</h3>${V ? `<p class="verdict ${V[0]}">${V[1]}</p><p>Prix vu : <b>${money(p)}</b>. Craft : <b>${money(c)}</b> en moyenne${r < .8 ? `, soit ${nf(c / p, c / p < 10 ? 1 : 0)} fois plus cher` : r > 1.25 ? `, soit ${nf(r, r < 10 ? 1 : 0)} fois moins cher` : ''}. Tu dépenserais moins que ce prix dans ${pct(win)} des crafts.</p><button type="button" data-unsee>Effacer ce prix</button>` : '<p>Cherche cet objet sur le trade, puis note le prix le plus bas qui te semble sérieux.</p>'}
  <p style="margin-top:12px"><a href="${esc(u.href)}" target="_blank" rel="noopener">Voir cet objet sur le trade</a></p>${missTxt(u.miss)}${askPrice('target').replace('Prix vu pour un objet comparable', p ? 'Nouveau prix vu sur le trade' : 'Prix vu sur le trade')}</div>`;
}
$('buy').addEventListener('click', e => { if (!e.target.closest('[data-unsee]')) return; const i = db.obs.findLastIndex(o => o.k === known.target?.k); if (i >= 0) { db.obs.splice(i, 1); saveDb(); render(); } });

/* ---------- budget, risque, comparaison, rentabilité ---------- */
function renderPlan() {
  if (!last) return; const { q, base: b } = last, at = p => q[Math.round(p * 200)] + b, B = budgetDiv();
  $('plan').innerHTML = `<h3>Budget et risque</h3><p>Une fois sur deux, il faut moins de <b>${money(at(.5))}</b>. Neuf fois sur dix, moins de <b>${money(at(.9))}</b>.</p>${B ? `<p class="verdict ${chance(E.within(q, B - b))}">${pct(E.within(q, B - b))} de chances de réussir avec ${money(B)}</p>${E.within(q, B - b) < .25 ? `<p>${souple() ? 'Baisse un tier ou demande moins d’affixes au choix.' : 'Le craft souple ou un tier plus bas augmente nettement tes chances.'}</p>` : ''}` : ''}<div id="compare"><p class="dim">Comparaison des méthodes en cours.</p></div><div id="profit"></div>`;
}
const chance = p => p < .25 ? 'bad' : p < .6 ? 'mid' : 'good';
const METHOD = { best: ['La moins chère', 'Le plus petit coût moyen.'], few: ['Le moins de bases', 'Moins de manipulations et de bases à acheter, orbes plus chères.'], simple: ['La plus simple', 'Sans omen, désécration, Fracturing Orb ni Reforging Bench.'] };
async function extras(my, c, T, est) {
  const { base: b0, start } = last, plain = { ...c, disabled: st.off, effort: 0 }, r = await side2.job({ type: 'compare', cfg: plain, start }); if (my !== seq) return;
  const B = budgetDiv(), cur = st.variant?.id || 'best', score = x => B ? -E.within(x.q, B - b0) : x.q[180];
  if (r.ok) {
    const safe = [...r.rows].sort((a, b) => score(a) - score(b))[0];
    $('compare').innerHTML = `<h3>Choisir une méthode</h3><div class="cmp">${r.rows.map(x => `<div class="${x.id === cur ? 'on' : ''}"><b>${METHOD[x.id][0]}</b>${x === safe && r.rows.length > 1 ? `<span class="tag">${B ? 'Meilleures chances' : 'Moins risquée'}</span>` : ''}<p>${METHOD[x.id][1]}</p><p>${money(x.x + b0)} en moyenne, ${start ? x.bases < .05 ? 'sans autre base' : `${nf(x.bases, x.bases < 10 ? 1 : 0)} base${x.bases >= 2 ? 's' : ''} blanche${x.bases >= 2 ? 's' : ''} en plus` : `${nf(Math.max(1, x.bases), 0)} base${x.bases >= 1.5 ? 's' : ''}`}<br>${B ? `${pct(E.within(x.q, B - b0))} de chances avec ton budget` : `9 fois sur 10 sous ${money(x.q[180] + b0)}`}</p>${x.id === cur ? '<span class="dim">Recette affichée</span>' : `<button type="button" data-v="${x.id}">Afficher cette recette</button>`}</div>`).join('')}</div>`;
    rows = r.rows;
  } else $('compare').innerHTML = '';
  if (est) { const s = await side2.job({ type: 'sens', cfg: plain, start }); if (my !== seq) return; const b = $('sens'); if (b && s.ok) b.textContent = `Le poids d’au moins un affixe visé est estimé. S’il est faux de moitié en plus ou en moins, le coût moyen reste entre ${money(s.lo + b0)} et ${money(s.hi + b0)}.`; }
  if (T.some(t => G(t.g).k === 'd')) { const z = await side2.job({ type: 'rare', cfg: plain, start }); if (my !== seq) return; if (z.ok && $('rare')) $('rare').textContent += ` Si le tien est cinq fois plus rare, le coût moyen passe à ${money(z.x + b0)}.`; }
  await renderProfit(my); if (my !== seq) return;
  if (start) { $('starts').innerHTML = ''; return; }
  // bases déjà commencées : Magic avec un affixe visé, ou Rare avec cet affixe fracturé et 3 ratés
  const jw = cls.group === 'jewel', states = [], meta = [];
  T.forEach((t, i) => { if (G(t.g).k !== 'n') return; const s = G(t.g).s; states.push({ r: 1, m: 1 << i, p: 0, s: 0, f: 0, d: 0, c: 0 }); meta.push([t, 'magic']); states.push({ r: 2, m: 1 << i, p: jw ? (s === 'p' ? 1 : 2) : s === 'p' ? 1 : 2, s: jw ? (s === 's' ? 1 : 2) : s === 's' ? 1 : 2, f: i + 1, d: 0, c: 0 }); meta.push([t, 'rare']); });
  const z = states.length ? await side2.job({ type: 'starts', cfg: plain, states }) : { ok: false }; if (my !== seq) return;
  const good = z.ok ? z.list.filter(x => x.worth > Math.max(3 * c.baseCost, 5 * ex())).sort((a, b) => b.worth - a.worth).slice(0, 5) : [];
  $('starts').innerHTML = `<h3>Partir d’une base déjà commencée</h3>${good.length ? `<p>Prix maximal à payer pour que l’achat soit rentable face à une base blanche.</p><ul class="buy">${good.map(x => { const [t, k] = meta[x.i], u = tradeUrl(k === 'magic' ? { all: [t], rarity: 'magic' } : { fractured: [t], rarity: 'rare' }); return `<li><b>${money(x.worth)}</b><span>${k === 'magic' ? 'Magic avec' : 'Rare avec'} ${esc(short(G(t.g)))} T${t.tier + 1}${t.tier ? ' ou mieux' : ''}${k === 'magic' ? ' seul' : ' Fractured'} <a href="${esc(u.href)}" target="_blank" rel="noopener">Chercher</a></span></li>`; }).join('')}</ul>` : '<p class="dim">Aucune base commencée ne vaut nettement plus qu’une base blanche pour cet objet.</p>'}`;
}
let rows = [];
document.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; const x = rows.find(r => r.id === b.dataset.v); st.variant = !x || x.id === 'best' ? null : { id: x.id, off: x.off, effort: x.effort }; render(); $('recette').scrollIntoView(); });
async function renderProfit(my) {
  const l = ideal(); if (!l.length || !last) return; const a = await appraise(l); if (my !== seq) return; known.target = { raw: a.raw, k: signature(l) };
  const todo = db.obs.filter(o => !o.raw && o.k === known.target.k); if (todo.length) { todo.forEach(o => o.raw = a.raw); saveDb(); }
  const gain = a.v - last.total, p = E.within(last.q, a.v - last.base), c = db.crafts.find(c => c.id === st.cid); if (c) { Object.assign(c, { sale: a.v, seen: a.seen, cost: last.total, win: p }); saveDb(); renderCrafts(); }
  $('profit').innerHTML = `<h3>Rentabilité</h3><p>Revente estimée : <b>${money(a.v / a.span)} à ${money(a.v * a.span)}</b>. ${a.seen || a.cal.n >= 3 ? `En moyenne, ce craft ${gain >= 0 ? `rapporte <b class="good">${money(gain)}</b>` : `perd <b class="bad">${money(-gain)}</b>`}, et tu es gagnant ${pct(p)} du temps.` : 'Note un prix vu sur le trade dans « Acheter ou crafter ? » pour savoir si ce craft est rentable.'}</p><p class="dim">${trust(a)}</p>`;
}

/* ---------- finitions risquées ---------- */
let gamble = { up: 1.5, down: .2 }, fin = null;
async function renderFinals(my, mine) {
  const done = st.item.r === 2 && mine && st.item.mods.filter(m => m.g).length >= 3; fin = null;
  const a = done ? mine : last && ideal().length ? await appraise(ideal()) : null; if (my !== seq) return; if (!a) { $('finals').innerHTML = ''; return; }
  fin = { v: a.v, n: done ? st.item.mods.length : Math.max(1, slots()), done }; drawFinals();
}
function drawFinals() {
  if (!fin) return; const { v, n, done } = fin, P = allPrices(), g = cls.group, jewel = g === 'jewel', noSocket = g === 'jewellery' || cls.label === 'Quivers';
  const up = noSocket ? .25 : .5, same = noSocket ? .5 : .25, ev = same * v + up * v * gamble.up + .25 * v * gamble.down, cost = P['Vaal Orb'] ?? 0, d = ev - v - cost, be = (1 - same - .25 * gamble.down + cost / v) / up;
  const cor = [...new Set(mods.filter(m => m.k === 'c').map(m => m.t))].slice(0, 3), all = Math.pow(23 / 45, n), sc = (P['Omen of Sanctification'] ?? 0) + (P['Divine Orb'] ?? 1);
  $('finals').innerHTML = `<h3>Finitions risquées</h3><p>Calculées pour ${done ? 'ton objet actuel' : 'ton objectif'}, estimé à ${money(v)}. L’objet n’est plus modifiable ensuite.</p>
  <h4>Vaal Orb</h4>${jewel ? '<p>Les chances ne sont pas connues pour les Jewels. Je ne donne donc pas de verdict.</p>' : `<div class="finder"><label class="num">Valeur si réussi (×)<input id="g-up" type="number" min="0" step="0.1" value="${gamble.up}"></label><label class="num">Valeur si raté (×)<input id="g-down" type="number" min="0" step="0.1" value="${gamble.down}"></label></div>
  <p class="verdict ${d > 0 ? 'good' : 'bad'}">${d > 0 ? `Tente : ${money(d)} de gain moyen` : `Vends plutôt : ${money(-d)} de perte moyenne`}</p><p>${pct(same)} sans effet, 25 % d’enchantement${noSocket ? '' : ', 25 % de socket en plus'}, 25 % d’affixes modifiés. Il faut qu’une réussite multiplie la valeur par ${nf(be, 2)} pour être à l’équilibre.${cor.length ? ` Enchantements possibles : ${esc(cor.join(' ; '))}.` : ''}</p><p class="dim">Chances relevées par la communauté avant la 1.0. Les deux multiplicateurs sont à ajuster selon ton objet.</p>`}
  <h4>Omen of Sanctification et Divine Orb</h4><p>Chaque affixe est multiplié au hasard entre 0,78 et 1,22. En moyenne, rien ne change. Avec ${n} affixe${n > 1 ? 's' : ''}, tu as ${pct(all)} de chances qu’aucun ne baisse, pour ${money(sc)}. ${n > 3 ? 'À réserver à un objet que tu gardes pour toi.' : 'Intéressant surtout quand un seul affixe fait le prix.'}</p>`;
}
$('finals').addEventListener('change', e => { const k = e.target.id === 'g-up' ? 'up' : e.target.id === 'g-down' ? 'down' : null; if (k) { gamble[k] = Math.max(0, parseFloat(e.target.value) || 0); drawFinals(); } });

/* ---------- crafts enregistrés, dépenses, partage ---------- */
function renderCrafts() {
  const s = st.item.spent, l = [...db.crafts].sort((a, b) => (b.seen ? b.sale - b.cost : -Infinity) - (a.seen ? a.sale - a.cost : -Infinity) || b.ts - a.ts);
  $('spent').innerHTML = `<h3>Dépenses de ce craft</h3><p class="big">${money(spent() || 0)}</p><p>${s ? `${s.n} action${s.n > 1 ? 's' : ''} notée${s.n > 1 ? 's' : ''}.${last ? ` Coût moyen prévu : ${money(last.total)}. ${pct(E.within(last.q, spent() - last.base))} des essais auraient déjà réussi à ce prix.` : ''}` : 'Clique sur ce que tu obtiens dans « Prochaine action » : chaque dépense s’ajoute ici.'}</p><form class="price" id="addspent"><label class="grow">Ajouter une dépense<input type="number" step="any" inputmode="decimal" required></label><label>Monnaie<select><option value="div">Divine</option><option value="ex">Exalted</option><option value="chaos">Chaos</option></select></label><button>Ajouter</button></form>`;
  $('crafts').innerHTML = `<div class="outs"><button type="button" class="main" data-c="save">${st.cid ? 'Enregistrer une copie' : 'Enregistrer ce craft'}</button><button type="button" data-c="share">Partager ce craft</button></div><p role="status">${shareNote}</p>${l.length ? `<ul class="saved">${l.map(c => `<li class="${c.id === st.cid ? 'on' : ''}"><div><b>${esc(c.name)}</b><small>${esc(c.info)}</small><small>${c.st.item?.spent ? `Dépensé ${money(c.st.item.spent.v)}. ` : ''}${c.cost ? `Coût moyen ${money(c.cost)}. ` : ''}${c.seen ? `${c.sale >= c.cost ? 'Gain' : 'Perte'} moyen${c.sale >= c.cost ? '' : 'ne'} ${money(Math.abs(c.sale - c.cost))}.` : 'Rentabilité inconnue sans prix relevé.'}</small></div><button type="button" data-open="${c.id}" ${c.id === st.cid ? 'disabled' : ''}>${c.id === st.cid ? 'Ouvert' : 'Ouvrir'}</button><button type="button" class="ghost" data-rm="${c.id}">Supprimer</button></li>`).join('')}</ul><p class="dim">Les plus rentables d’abord. Ces crafts restent dans ce navigateur : utilise le partage ou une sauvegarde pour passer du PC au téléphone.</p>` : '<p class="dim">Aucun craft enregistré. Un craft enregistré garde son objectif, ton objet et tes dépenses.</p>'}`;
}
document.addEventListener('submit', e => { if (e.target.id !== 'addspent') return; e.preventDefault(); const v = toDiv(e.target.querySelector('input').value, e.target.querySelector('select').value); if (!v) return; touch(() => st.item.spent = { v: Math.max(0, spent() + v), n: (st.item.spent?.n || 0) + 1 }); });
$('crafts').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.c === 'save') { const id = Date.now().toString(36); st.cid = id; db.crafts.push({ id, ts: Date.now(), name: craftName(), info: ideal().map(t => `${short(G(t.g))} T${t.tier + 1}`).join(', '), st: snapshot(), ...(last ? { cost: last.total } : {}) }); const ok = saveDb(); if (rid) { PoeMemory.forget('craft', rid); rid = null; } shareNote = ok ? 'Craft enregistré dans ce navigateur.' : 'Ce navigateur refuse l’enregistrement (navigation privée ou espace plein). Utilise le partage pour garder ce craft.'; render(); setTimeout(() => shareNote = '', 3000); }
  if (d.open) { const c = db.crafts.find(c => c.id === d.open); if (!c) return; save(); rid = null; await open(c.st, c.id); }
  if (d.rm) { if (b.dataset.sure) { db.crafts = db.crafts.filter(c => c.id !== d.rm); if (st.cid === d.rm) st.cid = null; saveDb(); renderCrafts(); save(); } else { b.dataset.sure = 1; b.textContent = 'Confirmer la suppression'; } }
  if (d.c === 'share') {
    const url = shareUrl();
    let ok = false; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: `Craft ${base.n}`, url }); return; } await navigator.clipboard.writeText(url); ok = true; } catch (x) { if (x?.name === 'AbortError') return; }
    shareNote = ok ? 'Lien copié. Il contient l’objectif et ton objet, sans tes dépenses.' : `<label>Copie ce lien<input readonly value="${esc(url)}"></label>`; renderCrafts(); shareNote = '';
  }
});
/* ---------- recherches récentes : chaque objectif calculé est gardé, sauf s'il fait déjà partie d'un craft enregistré ---------- */
let used = false, rid = null;   // used : l'utilisateur a agi, l'objet affiché à l'ouverture n'est pas une recherche
for (const t of ['change', 'click']) for (const id of ['objectif', 'suivi', 'results']) $(id).addEventListener(t, () => used = true, true);
const craftName = () => `${base.n} · ${souple() ? 'souple' : 'recherché'}${started() ? `, depuis un ${st.start.r === 1 ? 'Magic' : 'Rare'}` : ''}`;
function remember() {
  if (used && !st.cid) { const o = snapshot(); delete o.alt; rid = PoeMemory.remember('craft', rid, { key: signature(need()) + st.mode + (started() ? JSON.stringify([st.start.r, st.start.mods]) : ''), name: craftName(), info: ideal().map(t => `${short(G(t.g))} T${t.tier + 1}`).join(', '), cost: last.total, st: o }); }
  renderRecents();
}
function renderRecents() {
  const l = PoeMemory.list('craft');
  $('recents').innerHTML = `<h3>Recherches récentes</h3>${l.length ? `<ul class="saved">${l.map(x => `<li><div><b>${esc(x.name)}</b><small>${esc(x.info)}</small><small>Coût moyen ${money(+x.cost)}, ${PoeMemory.ago(x.ts)}${x.st?.item?.mods?.length ? ', objet en cours' : ''}</small></div><button type="button" data-ro="${esc(x.id)}">Ouvrir</button><button type="button" class="ghost" data-rf="${esc(x.id)}">Supprimer</button></li>`).join('')}</ul><button type="button" data-rc>Effacer les recherches</button><p class="dim" style="margin-top:10px">Tes 15 dernières recherches sont gardées toutes seules. Enregistre un craft pour ne pas le perdre.</p>` : '<p class="dim">Tes 15 dernières recherches apparaîtront ici toutes seules.</p>'}`;
}
$('recents').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.ro) { const x = PoeMemory.list('craft').find(x => x.id === d.ro); if (!x) return; save(); used = true; rid = x.id; await open(x.st, null); }
  if (d.rf) { PoeMemory.forget('craft', d.rf); if (rid === d.rf) rid = null; renderRecents(); }
  if ('rc' in d) { PoeMemory.clear('craft'); rid = null; renderRecents(); }
});
/* Remplace le craft affiché par un craft gardé. */
async function open(s, cid) { st = { ...st, alt: {}, ...clean(s), cid }; hist = []; $('ilvl').value = st.ilvl; $('budget').value = st.budget ?? ''; $('unit').value = st.unit; await loadCls(); $('objectif').scrollIntoView(); }

/* ---------- sauvegarde dans un fichier ---------- */
const APP = 'atelier-poe2';
$('backup').addEventListener('click', () => {
  save(); PoeMemory.download(`atelier-poe2-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: APP, version: PoeFeedback.VERSION, date: new Date().toISOString(), crafts: db.crafts, obs: db.obs, recents: PoeMemory.list('craft'), bases: PoeMemory.list('bases'), off: st.off, prices: st.prices, baseEx: st.baseEx }));
  $('backupmsg').textContent = 'Sauvegarde téléchargée. Garde ce fichier en lieu sûr.';
});
$('restore').addEventListener('click', () => $('restorefile').click());
/* Le fichier vient de l'extérieur : chaque champ est vérifié avant d'être ajouté. */
$('restorefile').addEventListener('change', async e => {
  const f = e.target.files[0], say = t => $('backupmsg').textContent = t; e.target.value = ''; if (!f) return; let o;
  try { if (f.size > 5e6) throw 0; o = JSON.parse(await f.text()); if (o?.app !== APP) throw 0; } catch { return say('Ce fichier n’est pas une sauvegarde de l’atelier.'); }
  const arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [], txt = (v, n = 300) => typeof v === 'string' ? v.slice(0, n) : '', num = v => Number.isFinite(+v) && +v > 0 ? +v : 0, id = v => /^\w{1,30}$/.test(v) ? v : Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const crafts = arr(o.crafts).slice(0, 300).filter(c => c.st?.cls).map(c => ({ id: id(c.id), ts: num(c.ts), name: txt(c.name), info: txt(c.info), st: clean(c.st), ...(num(c.cost) ? { cost: num(c.cost) } : {}), ...(num(c.sale) ? { sale: num(c.sale), seen: num(c.seen) } : {}) }));
  const obs = arr(o.obs).slice(-300).filter(x => num(x.p) && txt(x.k)).map(x => ({ c: txt(x.c), n: txt(x.n), p: num(x.p), raw: num(x.raw), ...(x.lv ? { lv: 1 } : {}), k: txt(x.k, 2000), d: txt(x.d, 10) }));
  const own = new Set(db.crafts.map(c => c.id)), more = crafts.filter(c => !own.has(c.id)), same = x => JSON.stringify([x.k, x.p, x.d]), had = new Set(db.obs.map(same)), seen = obs.filter(x => !had.has(same(x)));
  db.crafts.push(...more); db.obs = [...db.obs, ...seen].slice(-300);
  const rec = (kind, l, fix) => { const old = PoeMemory.list(kind), k = new Set(old.map(x => x.key)), add = arr(l).slice(0, 100).filter(x => x.st?.cls && txt(x.key, 4000) && !k.has(x.key)).map(x => ({ id: id(x.id), key: x.key, ts: num(x.ts), name: txt(x.name), info: txt(x.info), ...fix(x), ...(x.pin ? { pin: 1 } : {}) })); PoeMemory.write(kind, [...old, ...add]); return add.length; };
  const nr = rec('craft', o.recents, x => ({ cost: num(x.cost), st: clean(x.st) })), nb = rec('bases', o.bases, x => ({ verdict: txt(x.verdict), tone: txt(x.tone, 10), st: x.st }));   // la page Bases chères revérifie st à l'ouverture
  // réglages : ceux d'ici restent prioritaires
  for (const [k, v] of Object.entries(o.prices && typeof o.prices === 'object' ? o.prices : {})) if (!(k in st.prices) && typeof v === 'number' && v >= 0) st.prices[k.slice(0, 80)] = v;
  const ok = saveDb(), n = (v, a, b) => `${v} ${v > 1 ? b : a}`; if (!st.off.length) st.off = arr2(o.off); renderMethods(); renderPrices(); render(); renderRecents();
  say(ok ? `Sauvegarde restaurée : ${n(more.length, 'craft', 'crafts')}, ${n(nr, 'recherche', 'recherches')}, ${n(nb, 'base testée', 'bases testées')} et ${n(seen.length, 'prix vu', 'prix vus')} en plus.` : 'Ce navigateur refuse l’enregistrement (navigation privée ou espace plein).');
});
const arr2 = v => (Array.isArray(v) ? v : []).filter(k => METHODS.some(m => m[0] === k));

/* Contexte joint à un retour : l'objet visé, l'objet en main et un lien qui rouvre le tout. */
const shareUrl = () => { const o = snapshot(); delete o.alt; delete o.variant; delete o.budget; if (o.item) delete o.item.spent; return location.href.split('#')[0] + '#c=' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
PoeFeedback.context = () => {
  if (!base) return { text: 'Page : Craft' }; const line = t => t.g && G(t.g) ? `${G(t.g).tiers[t.tier].t} (T${t.tier + 1})` : 'non précisé';
  return { text: `Page : Craft\nBase : ${base.n}, item level ${st.ilvl}, craft ${souple() ? 'souple' : 'recherché'}\nVisé : ${need().map(line).join(' ; ') || 'rien'}${st.item.mods.length ? `\nObjet : ${st.item.mods.map(line).join(' ; ')}` : ''}${last ? `\nCoût moyen affiché : ${money(last.total)}` : ''}${started() ? `\nDépart : ${['', 'Magic', 'Rare'][st.start.r]} avec ${st.start.mods.map(line).join(' ; ')}` : ''}\nPrix du ${idx.date}`, link: shareUrl() };
};

/* Un lien partagé vient de l'extérieur : on ne garde que les champs attendus, avec le bon type. */
function clean(s) {
  const int = (v, a, b, d) => Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : d, str = v => typeof v === 'string' ? v.slice(0, 200) : '';
  const tg = l => (Array.isArray(l) ? l : []).slice(0, 10).filter(t => t && typeof t.g === 'string').map(t => ({ g: str(t.g), tier: int(t.tier, 0, 40, 0), role: ['req', 'any', 'opt'].includes(t.role) ? t.role : 'req' }));
  const sp = s.item?.spent, num = v => Number.isFinite(+v) && +v > 0 ? +v : 0;
  const thing = o => { const it = o || {}; return { r: int(it.r, 0, 2, 0), mods: (Array.isArray(it.mods) ? it.mods : []).slice(0, 6).map(m => ({ ...(typeof m?.g === 'string' ? { g: str(m.g), tier: int(m.tier, 0, 40, 0) } : { s: m?.s === 's' ? 's' : 'p' }), ...(m?.fr ? { fr: 1 } : {}), ...(m?.de ? { de: 1 } : {}), ...(m?.cr ? { cr: 1 } : {}) })) }; };
  return {
    base: str(s.base), cls: str(s.cls), ilvl: int(s.ilvl, 1, 100, 82), mode: s.mode === 'souple' ? 'souple' : 'strict', preset: Number.isInteger(s.preset) ? s.preset : null, targets: tg(s.targets),
    alt: Object.fromEntries(['strict', 'souple'].filter(k => s.alt?.[k]).map(k => [k, tg(s.alt[k])])), any: { p: int(s.any?.p, 1, 3, 1), s: int(s.any?.s, 1, 3, 2) }, budget: num(s.budget) || null, unit: MULT[s.unit] ? s.unit : 'div',
    variant: s.variant && METHOD[s.variant.id] ? { id: s.variant.id, off: s.variant.id === 'simple' ? ['omen', 'desecrate', 'forge', 'blood', 'fracture', 'catalyse'] : [], effort: s.variant.id === 'few' ? num(s.variant.effort) : 0 } : null,
    start: { ...thing(s.start), ...(s.start?.skip ? { skip: 1 } : {}) }, item: { ...thing(s.item), ...(sp ? { spent: { v: num(sp.v), n: int(sp.n, 0, 1e6, 0) } } : {}) }
  };
}
function readShare() {
  const m = location.hash.match(/^#c=([\w-]+)$/); if (!m) return;
  try { const o = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))))); st = { ...st, ...clean(o), cid: null }; used = true; rid = null; } catch { }
  history.replaceState(null, '', location.pathname + location.search);
}
window.addEventListener('hashchange', () => { if (/^#c=/.test(location.hash)) { readShare(); $('ilvl').value = st.ilvl; loadCls(); } });
$('budget').addEventListener('change', () => { st.budget = parseFloat($('budget').value) || null; render(); }); $('unit').addEventListener('change', () => { st.unit = $('unit').value; if (st.budget) render(); });

/* ---------- lecture d'un objet collé ---------- */
$('readpaste').addEventListener('click', async () => {
  const raw = $('paste').value, msg = $('pastemsg'); if (!raw.trim()) { msg.textContent = 'Colle d’abord le texte de l’objet.'; return; }
  const h = PoeItem.header(raw, idx.classes); if (!h) { msg.textContent = 'Base non reconnue. Le texte doit venir du jeu en anglais.'; return; }
  if (h.cls.id !== st.cls) { st.cls = h.cls.id; st.targets = []; st.alt = {}; st.preset = null; } st.cid = null; st.variant = null; st.base = h.base.n; if (h.ilvl) { st.ilvl = h.ilvl; $('ilvl').value = st.ilvl; } const first = atStart(); if (first) st.start = { r: h.r, mods: [] }; st.item = { r: h.r, mods: [] }; await loadCls();
  const { out, miss } = PoeItem.mods(raw, groups);
  for (const s of ['p', 's']) while (out.filter(m => side(m) === s).length > maxA()) out.splice(out.findLastIndex(m => side(m) === s), 1);
  st.item = { r: h.r, mods: out }; if (first) st.start = structuredClone({ r: h.r, mods: out }); hist = []; msg.textContent = out.length ? `${out.length - miss.length} affixe${out.length - miss.length > 1 ? 's' : ''} reconnu${out.length - miss.length > 1 ? 's' : ''}${miss.length ? `, non reconnus : ${miss.join(' ; ')}` : ''}.` : 'Aucun affixe lu. Utilise Ctrl+Alt+C, qui copie les préfixes et suffixes détaillés.'; render();
});

/* ---------- méthodes et prix ---------- */
const METHODS = [
  ['alchemy', 'Orb of Alchemy', 'Normal vers Rare, 4 affixes au hasard. Rapide, peu de contrôle.'], ['essence', 'Essences', 'Lesser, normale et Greater : Magic vers Rare avec un affixe garanti. Un seul affixe crafted par objet.'],
  ['pessence', 'Perfect Essence, Corrupted Essence, Alloy', 'Sur un Rare : retire un affixe et en ajoute un garanti. Omen of Sinistral ou Dextral Crystallisation choisit le côté retiré.'], ['exalt', 'Exalted Orb et omens', 'Ajoute un affixe. Greater impose un niveau 35 minimum, Perfect 50. Sinistral vise un préfixe, Dextral un suffixe.'],
  ['chaos', 'Chaos Orb et omens', 'Retire un affixe et en ajoute un. Omen of Whittling retire celui de plus bas niveau.'], ['annul', 'Orb of Annulment et omens', 'Retire un affixe. Omen of Light ne retire que l’affixe Desecrated.'],
  ['catalyse', 'Omen of Catalysing Exaltation', 'Rings, Amulets et Jewels : consomme 20 % de qualité de Catalyst pour orienter un Exalted Orb vers ce type d’affixe.'], ['fracture', 'Fracturing Orb', 'Verrouille un affixe au hasard. Il faut 4 affixes fracturables, l’affixe Desecrated ne compte pas.'], ['desecrate', 'Désécration', 'Collarbone (bijoux, ceintures), Rib (armures), Jawbone (armes, Quivers), Preserved Cranium (jewels). Trois options au choix au Well of Souls.'],
  ['forge', 'Forgemarks (nouveau, 1.0)', 'Crimson Iron (armes), Scarlet Hide (armures, ceintures) et Vermilion Gold (bijoux) : item level 64 maximum. Au-dessus, il faut les versions Greater (Sanguine Iron, Incurable Hide, Auric Gold) ou Perfect (Sovereign Iron, Undying Hide, Eternal Gold), bien plus chères. Raw Bloodstone pour les Jewels. Le Reforging Bench change chaque marque en affixe fracturé au hasard. Une seule fois par objet.'], ['blood', 'Bloodvials (nouveau, 1.0)', 'Remplacent un suffixe par un affixe Bloodforged exclusif, tiré au hasard dans la liste de l’objet. Item level 65 minimum.']];
const INFO = [['Sanguar Resin, Thread et Oil', 'Améliorent d’un tier un affixe existant : Resin sur les armes et Quivers, Thread sur les armures et ceintures, Oil sur les bijoux. Item level 35 maximum.'], ['Catalysts', 'Qualité qui renforce les valeurs d’un type d’affixe sur Rings, Amulets et Jewels. À appliquer en finition.'], ['Hinekora’s Lock', 'Montre le résultat de la prochaine currency avant de l’utiliser. Très cher, réservé aux objets miroir.']];
function renderMethods() { $('methods').innerHTML = METHODS.map(([k, n, t]) => `<div class="meth"><label class="check"><input type="checkbox" id="use-${k}" ${st.off.includes(k) ? '' : 'checked'}>${esc(n)}</label><p>${esc(t)}</p></div>`).join('') + INFO.map(([n, t]) => `<div class="meth"><h3>${esc(n)}</h3><p>${esc(t)} <span class="dim">Hors du calcul automatique.</span></p></div>`).join(''); }
$('methods').addEventListener('change', e => { const k = e.target.id.slice(4); st.off = st.off.filter(x => x !== k); if (!e.target.checked) st.off.push(k); render(); });
$('hyptext').innerHTML = `<ul><li>Les poids viennent de poe2db. Pour les affixes et types d’armes arrivés en 1.0, le poids n’est pas publié : il est estimé d’après des affixes proches et signalé comme tel. Pour les niveaux de skills des Wands, Staves, Sceptres et Traps, je reprends la baisse par tier mesurée sur d’autres objets : 750, 500, 250 puis 100.</li><li>Désécration : le jeu ne publie pas la règle. J’utilise un comptage de joueurs sur 563 Rings, d’avant la 1.0 : 1, 2 ou 3 affixes exclusifs dans 85, 14 et 1 % des cas. Quand aucun affixe exclusif n’existe de ce côté (préfixes d’armure, Sceptres, item level sous 65), je suppose 3 options normales.</li><li>Omen of Putrefaction n’est pas calculé.</li><li>Les affixes ratés sont comptés en nombre, pas un par un. En rejouant les recettes sur des objets simulés, l’écart de coût reste sous 20 %.</li><li>Omen of Catalysing Exaltation : je compte des poids multipliés par 5 à 20 % de qualité et 20 Catalysts consommés. C’est un chiffre de la communauté, le jeu ne le publie pas.</li><li>Une currency sans prix sur le marché n’est pas proposée. Tu peux lui en donner un dans la section Prix.</li><li>Les affixes « Recherché » suivent un barème éditorial inspiré de guides, pas une statistique de ventes.</li></ul>`;
function renderPrices() {
  const w = $('pq').value.toLowerCase(), re = /Orb|Essence|Omen of|Collarbone|Jawbone|Rib$|Cranium|Iron$|Hide$|Gold$|Bloodstone|Bloodvial|Alloy|Catalyst|Etcher|Scrap|Whetstone|Lock$/, extra = ['Omen of Sinistral Coronation', 'Omen of Dextral Coronation'], P = allPrices();
  const l = [...new Set([...Object.keys(idx.prices), ...extra])].filter(n => re.test(n) && n.toLowerCase().includes(w)).sort((a, b) => a.localeCompare(b)); const n = w ? 60 : 24;
  $('prices').innerHTML = l.slice(0, n).map((k, i) => `<label><span class="mat">${icon(k)}${esc(k)}</span><input type="number" min="0" step="any" id="price-${i}" data-n="${esc(k)}" value="${P[k] == null ? '' : +(P[k] * idx.rates.exalted).toPrecision(4)}" placeholder="aucun"></label>`).join('') + (l.length > n ? `<p class="dim">${l.length - n} autres : utilise la recherche.</p>` : '');
}
$('pq').addEventListener('input', renderPrices);
$('prices').addEventListener('change', e => { const n = e.target.dataset.n, v = parseFloat(e.target.value); if (v >= 0) st.prices[n] = v * ex(); else delete st.prices[n]; render(); });
$('basecost').addEventListener('change', e => { st.baseEx = Math.max(0, parseFloat(e.target.value) || 0); render(); });
$('ilvl').addEventListener('change', e => { st.ilvl = Math.min(100, Math.max(1, parseInt(e.target.value) || 82)); e.target.value = st.ilvl; refreshLevel(); });

function render() { renderCard(); renderStart(); renderMine(); renderWhere(); save(); clearTimeout(timer); $('recette').classList.add('busy'); seq++; timer = setTimeout(renderRecipe, 120); }
async function start(d) {
  try { const s = d?.st || stored(KEY); if (s?.cls) st = { ...st, ...clean(s), off: s.off || [], prices: s.prices || {}, baseEx: s.baseEx ?? 6, cid: s.cid || null }; const k = stored(KEYDB); if (k?.crafts) db = { crafts: k.crafts, obs: k.obs || [] }; } catch { }
  readShare();
  try { const load = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }); const [a, b, t] = await Promise.all([load('../data/index.json'), load('../data/prices.json'), load('data/trade-stats.json').catch(() => ({}))]); idx = PoeItem.tidyIndex({ ...a, ...b }); tradeIds = t; } catch { $('summary').innerHTML = '<p class="bad">Les données n’ont pas pu être chargées. Recharge la page.</p>'; return; }
  $('cls').innerHTML = '<option value="">Tous</option>' + [...new Set(idx.classes.map(clsName))].map(n => `<option>${esc(n)}</option>`).join('');
  $('ilvl').value = st.ilvl; $('basecost').value = st.baseEx; const dd = idx.date.split('-').reverse().join('/');
  $('pricelead').textContent = `Prix en Exalted Orbs, relevés le ${dd} sur la ligue ${idx.league} (1 Divine Orb = ${nf(idx.rates.exalted, 0)} Exalted Orbs = ${nf(idx.rates.chaos, 1)} Chaos Orbs). Ils sont actualisés une fois par jour : corrige ceux qui ont bougé depuis.`;
  $('budget').value = st.budget ?? ''; $('unit').value = st.unit; renderMethods(); renderPrices(); renderRecents(); loadCls();
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ st })); hot?.ready ? hot.ready(start) : start(hot?.data);
}
