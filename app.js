{
const $ = i => document.getElementById(i), E = PoeEngine, D = PoeDemand;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d) => v.toLocaleString('fr-FR', { maximumFractionDigits: d });
let idx, groups = [], mods = [], cls, base, profils = [], timer, seq = 0, pickCb = null, hist = [];
let st = { base: 'Sapphire Ring', cls: 'Rings', ilvl: 82, baseEx: 6, preset: null, targets: [], off: [], prices: {}, item: { r: 0, mods: [] } };
const KEY = 'atelier-poe2-v1';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { } };

/* ---------- calculs en arrière-plan ---------- */
const wait = new Map(); let worker = null, jid = 0;
function newWorker() { try { worker?.terminate(); worker = new Worker('worker.js'); worker.onmessage = e => { wait.get(e.data.id)?.res(e.data.r); wait.delete(e.data.id); }; worker.onerror = () => { worker = null; for (const w of wait.values()) w.res(PoeJob(w.m)); wait.clear(); }; } catch { worker = null; } }
newWorker();
const job = m => new Promise(res => { m.id = ++jid; if (worker) { wait.set(m.id, { res, m }); worker.postMessage(m); } else setTimeout(() => { let r; try { r = PoeJob(m); } catch (x) { r = { ok: false, error: String(x) }; } res(r); }, 20); });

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
const short = g => g.tiers[0].t.replace(/\(?-?\d[\d.]*(–-?\d[\d.]*)?\)?/g, '').replace(/[+%]/g, '').replace(/\s+/g, ' ').replace(/^ (increased|to|more) /, '').replace(/^ ?(increased|to|more) /, '').replace(/Adds to /, 'Adds ').replace(/ \/ (to|increased) /g, ' / ').trim();
const engineTarget = t => { const g = G(t.g), a = g.tiers[Math.min(t.tier, g.tiers.length - 1)]; return { k: g.k, s: g.s, f: g.f, g: g.g, lord: g.lord, t: a.t, minLevel: a.l, low: E.nums(a.t)[0] ?? 0 }; };
const need = () => st.targets.filter(t => t.need && G(t.g));
const cfg = (targets, withOff = true) => ({ mods, cls: cls.id, group: cls.group, ilvl: st.ilvl, prices: allPrices(), priceKey: JSON.stringify(st.prices), baseCost: st.baseEx * ex(), disabled: withOff ? st.off : [], targets });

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
function choose(c, b) { closeR(); $('q').blur(); st.cls = c.id; st.base = b.n; st.preset = null; st.targets = []; st.item = { r: 0, mods: [] }; hist = []; loadCls(); }

const files = {};
async function loadCls() {
  cls = idx.classes.find(c => c.id === st.cls) || idx.classes[0]; base = cls.bases.find(b => b.n === st.base) || cls.bases[0]; $('q').value = base.n; const want = cls.id;
  $('card').classList.add('busy');
  try { files[want] = files[want] || await fetch('data/' + want + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }); } catch { $('summary').innerHTML = '<p class="bad">Les affixes de cette base n’ont pas pu être chargés. Recharge la page.</p>'; return; }
  if (cls.id !== want) return; mods = files[want]; groups = E.groupMods(mods); refreshLevel();
}
function refreshLevel() {
  profils = D.presets(cls.label, cls.group, groups, st.ilvl, maxA());
  st.targets = st.targets.filter(t => G(t.g) && reach(G(t.g)).length); st.targets.forEach(t => { const g = G(t.g); t.tier = Math.max(t.tier, g.tiers.indexOf(reach(g)[0])); });
  st.item.mods = st.item.mods.filter(m => !m.g || G(m.g));
  if (!st.targets.length && profils.length) usePreset(0); else render();
}
function usePreset(i) {
  const p = profils[i]; st.preset = i; const mk = (g, k) => { const a = g.tiers.indexOf(reach(g)[0]); return { g: g.id, tier: Math.min(a + (reach(g).length > 2 ? 1 : 0), g.tiers.length - 1), need: k < (cls.group === 'jewel' ? 1 : 2) }; };
  st.targets = [...p.p.map(mk), ...p.s.map(mk)]; st.item = { r: 0, mods: [] }; hist = []; render();
}

/* ---------- objet visé ---------- */
function share(t) { const g = G(t.g); if (g.k !== 'n') return null; const min = g.tiers[t.tier].l; let h = 0, w = 0; for (const m of mods) if (m.k === 'n' && m.s === g.s && m.l <= st.ilvl) { w += m.w; if (m.f === g.f && m.g === g.g && m.l >= min) h += m.w; } return h / w; }
const head = r => `<header>${esc(base.n)}<small>${['Normal', 'Magic', 'Rare'][r]} · ${esc(clsName(cls))}</small></header>`;
const props = () => (base.pr || base.im) ? `<div class="props">${esc((base.pr || []).join(' · '))}${(base.im || []).map(x => `<b>${esc(x)}</b>`).join('')}</div>` : '';
function tierSel(id, t) { const g = G(t.g), r = reach(g); return g.tiers.length > 1 ? `<select id="${id}" aria-label="Tier">${r.map(x => { const i = g.tiers.indexOf(x); return `<option value="${i}"${i === t.tier ? ' selected' : ''}>T${i + 1} · ${esc(x.t)}</option>`; }).join('')}</select>` : ''; }
function renderCard() {
  const row = (t, i) => { const g = G(t.g), sh = share(t), T = g.tiers[t.tier]; return `<div class="mod ${t.need ? '' : 'bonus'}"><div class="t">${esc(T.t)}<small>${g.k === 'n' ? `${t.tier ? `T${t.tier + 1} ou mieux` : 'T1'} · poids ${pct(sh)} des ${g.s === 'p' ? 'préfixes' : 'suffixes'}${T.e ? ' (estimé)' : ''}` : `<span class="tag">${esc(srcOf(g))}</span>`}</small></div><button type="button" class="x ghost" data-del="${i}" aria-label="Retirer ${esc(short(g))}">✕</button><div class="row">${tierSel('tt' + i, t)}<label class="check"><input type="checkbox" id="tn${i}" ${t.need ? 'checked' : ''}>Obligatoire</label></div></div>`; };
  const sec = (s, n) => { const l = st.targets.map((t, i) => [t, i]).filter(([t]) => G(t.g).s === s); return `<div class="side">${n} <span>${l.length} / ${maxA()}</span></div>${l.map(a => row(...a)).join('')}${l.length < maxA() ? `<button type="button" class="add" data-add="${s}">Ajouter un ${s === 'p' ? 'préfixe' : 'suffixe'}</button>` : ''}`; };
  $('card').classList.remove('busy'); $('card').innerHTML = head(2) + props() + sec('p', 'Préfixes') + sec('s', 'Suffixes');
  $('presets').innerHTML = profils.map((p, i) => `<button type="button" aria-pressed="${st.preset === i}" data-p="${i}">${esc(p.name)}<small>${esc(p.desc)}</small></button>`).join('') + '<button type="button" data-p="x">Affixe précis<small>Partir d’un objet vide</small></button>';
}
$('presets').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.p === 'x') { st.targets = []; st.preset = null; st.item = { r: 0, mods: [] }; hist = []; render(); } else usePreset(+b.dataset.p); });
$('card').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.del) { st.targets.splice(+b.dataset.del, 1); st.preset = null; render(); } if (b.dataset.add) pick(b.dataset.add, st.targets, g => { st.targets.push({ g: g.id, tier: g.tiers.indexOf(reach(g)[0]), need: true }); st.preset = null; render(); }); });
$('card').addEventListener('change', e => { const m = e.target.id.match(/^(tt|tn)(\d+)$/); if (!m) return; const t = st.targets[+m[2]]; if (m[1] === 'tt') t.tier = +e.target.value; else t.need = e.target.checked; render(); });

/* ---------- sélecteur d'affixes ---------- */
let pickSide = 'p', pickUsed = [];
function pick(side, used, cb) { pickSide = side; pickUsed = used.filter(t => t.g).map(t => G(t.g).f); pickCb = cb; $('ptitle').textContent = side === 'p' ? 'Choisir un préfixe' : 'Choisir un suffixe'; $('mq').value = ''; drawPick(); $('picker').showModal(); $('mq').focus(); }
function drawPick() {
  const w = $('mq').value.toLowerCase().split(/\s+/).filter(Boolean), l = groups.filter(g => g.s === pickSide && reach(g).length && !pickUsed.includes(g.f) && w.every(x => (g.tiers[0].t + ' ' + (srcOf(g) || '')).toLowerCase().includes(x)));
  const sec = (n, a) => a.length ? `<h3>${n}</h3>` + a.map(g => `<button type="button" data-g="${esc(g.id)}"><span class="t">${esc(reach(g)[0].t)}</span><small>${D.demand(g) >= .75 ? '<span class="tag">Recherché</span>' : ''}</small><small>${g.k === 'n' ? `${reach(g).length} tier${reach(g).length > 1 ? 's' : ''} accessible${reach(g).length > 1 ? 's' : ''}` : esc(srcOf(g))}</small></button>`).join('') : '';
  const by = (a, b) => D.demand(b) - D.demand(a);
  $('plist').innerHTML = sec('Affixes normaux', l.filter(g => g.k === 'n').sort(by)) + sec('Désécration', l.filter(g => g.k === 'd' || g.k === 'o').sort(by)) + sec('Bloodforged', l.filter(g => g.k === 'b')) + sec('Essences et Alloys', l.filter(g => g.k === 'e')) || '<p style="padding-top:12px">Aucun affixe disponible avec ce filtre.</p>';
}
$('mq').addEventListener('input', drawPick);
$('plist').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('picker').close(); pickCb(G(b.dataset.g)); } });

/* ---------- recette ---------- */
const tname = i => short(G(need()[i].g)), names = mask => need().map((_, i) => mask >> i & 1 ? tname(i) : null).filter(Boolean);
const VERB = { transmute: 'Passe la base en Magic', augment: 'Ajoute un second affixe', alchemy: 'Passe la base en Rare avec 4 affixes', regal: 'Passe l’objet en Rare', exalt: 'Ajoute un affixe', annul: 'Retire un affixe', chaos: 'Remplace un affixe', essence: 'Passe en Rare avec un affixe garanti', pessence: 'Remplace un affixe par un affixe garanti', fracture: 'Verrouille un affixe au hasard', desecrate: 'Désacralise, puis choisis parmi 3 options au Well of Souls', forge: 'Marque les affixes ratés, puis passe au Reforging Bench', blood: 'Marque un suffixe raté, puis passe au Reforging Bench' };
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
function stepHtml(d, next) {
  if (d.restart) return '<li><div>Repars d’une nouvelle base.</div></li>';
  const good = d.pick?.gain || d.type === 'fracture', p = good ? d.type === 'fracture' ? d.outs.filter(o => o.fract).reduce((s, o) => s + o.p, 0) : d.outs.filter(o => o.gain && (E.pop(d.pick.gain) < 2 || (o.gain & d.pick.gain) === d.pick.gain)).reduce((s, o) => s + o.p, 0) : 1, sure = p > .9995;
  return `<li><div>${matsHtml(d.mats)}<div>${esc(aim(d, next))}.</div>${good && !sure ? `<div class="bar"><i style="width:${Math.max(p * 100, .5)}%"></i></div>` : ''}<div class="odds">${good ? `<span><b>${pct(p)}</b> de réussite</span>` : ''}${good && !sure ? `<span>1 chance sur ${nf(1 / p, p > .3 ? 1 : 0)}</span>` : ''}<span class="dim">${money(d.cost)} par essai</span></div>${good && !sure && d.fail.length ? `<div class="fail"><b>Si c’est raté :</b> ${esc([...new Set(d.fail.map(failTxt))].slice(0, 2).join(', ou '))}.</div>` : ''}</div></li>`;
}
const LINE = (n, q) => `<li><b>${nf(q, q < 10 ? 1 : 0)}</b> ${icon(n)} ${esc(n)}</li>`;
function finishing() {
  const g = cls.group, out = [], bonus = st.targets.filter(t => !t.need), caster = /Wands|Staves|Sceptres/.test(cls.label);
  if (bonus.length || need().length < 2 * maxA()) out.push(`Remplis les emplacements libres avec des Perfect Exalted Orb, un Omen of Greater Exaltation en pose deux d’un coup.${bonus.length ? ' Bonus à espérer : ' + bonus.map(t => short(G(t.g))).join(', ') + '.' : ''}`);
  if (g === 'weapon') out.push(cls.label === 'Quivers' ? 'Un Quiver ne prend pas de qualité avec les currencies d’arme.' : `Monte la qualité à 20 % avec ${caster ? 'Arcanist’s Etcher' : 'Blacksmith’s Whetstone'}, puis ajoute des sockets avec Artificer’s Orb.`);
  if (g === 'armour') out.push('Monte la qualité à 20 % avec Armourer’s Scrap, puis ajoute des sockets avec Artificer’s Orb.');
  if (g === 'jewellery' && cls.label !== 'Belts' || g === 'jewel') { const c = {}; for (const t of need()) for (const x of G(t.g).tags) if (D.CATALYST[x]) c[x] = (c[x] || 0) + 1; const k = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; if (k) out.push(`Applique ${g === 'jewel' ? 'Refined ' : ''}${D.CATALYST[k]} : la qualité renforce ${c[k] > 1 ? 'tes affixes' : 'ton affixe'} de ce type.`); }
  out.push(`Utilise des Divine Orb (${money(1)}) si les valeurs sont basses dans leur tier. Les affixes fracturés ne changent pas.`);
  const cor = [...new Set(mods.filter(m => m.k === 'c').map(m => m.t))];
  out.push(`En tout dernier, si tu acceptes de perdre l’objet : Vaal Orb. Elle peut ajouter un enchantement${cor.length ? ', par exemple ' + cor.slice(0, 2).join(' ou ') : ''}, et l’objet ne se modifie plus ensuite.`);
  return out;
}
async function renderRecipe() {
  const my = ++seq, T = need(); if (wait.size && worker) { wait.clear(); newWorker(); }
  const lead = $('summary'); $('recette').classList.add('busy');
  if (!T.length) { $('recette').classList.remove('busy'); lead.innerHTML = '<p>Ajoute un affixe, ou coche-en un comme obligatoire, pour obtenir une recette.</p>'; $('steps').innerHTML = $('after').innerHTML = $('advice').innerHTML = ''; renderValue(my); return; }
  const c = cfg(T.map(engineTarget)), r = await job({ type: 'solve', cfg: c }); if (my !== seq) return; $('recette').classList.remove('busy');
  if (!r.ok) { lead.innerHTML = '<p class="bad verdict">Aucune recette ne permet cet objet.</p><p>Vérifie l’item level, retire un affixe obligatoire ou réactive une méthode plus bas.</p>'; $('steps').innerHTML = $('after').innerHTML = $('advice').innerHTML = ''; renderValue(my); return; }
  const total = r.x + c.baseCost, minL = Math.max(...T.map(t => G(t.g).k === 'n' ? G(t.g).tiers[t.tier].l : G(t.g).k === 'e' ? 1 : 65)), est = T.some(t => G(t.g).tiers[t.tier].e);
  lead.innerHTML = `<div class="facts"><div><b>${money(total)}</b><span>coût moyen</span></div><div><b>${nf(Math.max(1, r.use.bases + 1 > 1 && r.perTry < 1 ? 1 / r.perTry : 1), 0)}</b><span>bases utilisées en moyenne</span></div><div><b>${minL}</b><span>item level minimum</span></div></div>${total > 500 ? '<p class="mid">Objet hors de portée pour la plupart des joueurs. Accepte un tier plus bas ou rends un affixe facultatif : le coût chute vite.</p>' : ''}${est ? '<p class="dim">Le poids d’au moins un affixe visé est estimé, le coût l’est donc aussi.</p>' : ''}`;
  $('steps').innerHTML = r.steps.map((d, i) => stepHtml(d, r.steps[i + 1])).join('');
  const mult = r.perTry < 1 ? 1 / r.perTry : 1, shop = Object.entries(r.use.mats).map(([n, q]) => [n, q * mult]).filter(a => a[1] >= .05).sort((a, b) => b[1] * (c.prices[b[0]] || 0) - a[1] * (c.prices[a[0]] || 0)).slice(0, 14);
  $('after').innerHTML = `<h3 style="margin-top:20px">Finitions</h3><ul>${finishing().map(x => `<li>${esc(x)}</li>`).join('')}</ul><details id="shop"><summary>Quantités moyennes à prévoir</summary><ul class="shop">${shop.map(a => LINE(...a)).join('')}</ul><p class="dim">C’est une moyenne, reprises comprises. Un craft sur deux coûte moins cher, quelques-uns coûtent plusieurs fois plus.</p></details>`;
  renderAdvice(my, c); renderValue(my);
}

/* ---------- objet réel ---------- */
const side = m => m.g ? G(m.g).s : m.s;
function toState() {
  const T = need().map(engineTarget), o = { r: st.item.r, m: 0, p: 0, s: 0, f: 0, d: 0, c: 0 };
  for (const m of st.item.mods) { const g = m.g && G(m.g); let i = -1; if (g) i = T.findIndex((t, j) => t.k === g.k && t.s === g.s && t.f === g.f && t.g === g.g && !(o.m >> j & 1) && (g.k !== 'n' || g.tiers[m.tier].l >= t.minLevel)); if (i >= 0) o.m |= 1 << i; else o[side(m)]++; const code = i >= 0 ? i + 1 : side(m) === 'p' ? 7 : 8; if (m.fr) o.f = code; if (m.de) o.d = code; if (m.cr) o.c = code; }
  return o;
}
function applyState(n) {
  hist.push(JSON.stringify(st.item)); const T = need(), o = toState(), et = T.map(engineTarget), it = st.item;
  const matchI = m => { const g = m.g && G(m.g); return g ? et.findIndex(t => t.k === g.k && t.s === g.s && t.f === g.f && t.g === g.g && (g.k !== 'n' || g.tiers[m.tier].l >= t.minLevel)) : -1; };
  let ms = it.mods.filter(m => { const i = matchI(m); return i < 0 || n.m >> i & 1; });
  T.forEach((t, i) => { if (n.m >> i & 1 && !(o.m >> i & 1)) ms.push({ g: t.g, tier: t.tier }); });
  for (const s of ['p', 's']) { let j = ms.filter(m => matchI(m) < 0 && side(m) === s); while (j.length > n[s]) { const x = j.find(m => !m.g && !m.fr) || j.find(m => !m.fr) || j[0]; ms.splice(ms.indexOf(x), 1); j = j.filter(m => m !== x); } for (let k = j.length; k < n[s]; k++) ms.push({ s }); }
  const flag = (k, code) => { ms.forEach(m => delete m[k]); if (!code) return; const c = ms.filter(m => code >= 7 ? matchI(m) < 0 && side(m) === (code === 7 ? 'p' : 's') : matchI(m) === code - 1); if (c.length) c[c.length - 1][k] = 1; };
  flag('fr', n.f); flag('de', n.d); flag('cr', n.c); st.item = { r: n.r, mods: ms }; render();
}
function renderMine() {
  const it = st.item, cap = it.r === 0 ? 0 : it.r === 1 ? 1 : maxA();
  const row = (m, i) => { const g = m.g && G(m.g); return `<div class="mod"><div class="t">${g ? esc(g.tiers[m.tier].t) : `Autre ${m.s === 'p' ? 'préfixe' : 'suffixe'}`}${g && srcOf(g) ? `<small>${esc(srcOf(g))}</small>` : ''}</div><button type="button" class="x ghost" data-del="${i}" aria-label="Retirer cet affixe">✕</button><div class="row">${g ? tierSel('mt' + i, m) : `<button type="button" data-set="${i}">Préciser l’affixe</button>`}${[['fr', 'Fractured'], ['de', 'Desecrated'], ['cr', 'Crafted']].map(([k, n]) => `<label class="check"><input type="checkbox" id="m${k}${i}" ${m[k] ? 'checked' : ''}>${n}</label>`).join('')}</div></div>`; };
  const sec = (s, n) => { const l = it.mods.map((m, i) => [m, i]).filter(([m]) => side(m) === s); return cap ? `<div class="side">${n} <span>${l.length} / ${cap}</span></div>${l.map(a => row(...a)).join('')}${l.length < cap ? `<button type="button" class="add" data-add="${s}">Ajouter le ${s === 'p' ? 'préfixe' : 'suffixe'} obtenu</button>` : ''}` : ''; };
  $('mine').className = 'item r' + it.r;
  $('mine').innerHTML = head(it.r) + props() + `<div class="side"><label class="check" for="rar">Rareté</label><select id="rar" style="width:auto">${['Normal', 'Magic', 'Rare'].map((n, i) => `<option value="${i}"${i === it.r ? ' selected' : ''}>${n}</option>`).join('')}</select><button type="button" data-undo ${hist.length ? '' : 'disabled'}>Annuler</button><button type="button" data-reset>Nouvelle base</button></div>` + sec('p', 'Préfixes') + sec('s', 'Suffixes');
}
const touch = f => { hist.push(JSON.stringify(st.item)); f(); render(); };
$('mine').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('undo' in d && hist.length) { st.item = JSON.parse(hist.pop()); render(); }
  if ('reset' in d) touch(() => st.item = { r: 0, mods: [] });
  if (d.del) touch(() => st.item.mods.splice(+d.del, 1));
  const kind = g => ({ g: g.id, tier: g.tiers.indexOf(reach(g)[0]), ...(g.k === 'd' || g.k === 'o' ? { de: 1 } : g.k === 'b' ? { fr: 1 } : g.k === 'e' ? { cr: 1 } : {}) });
  if (d.add) pick(d.add, st.item.mods, g => touch(() => st.item.mods.push(kind(g))));
  if (d.set) { const m = st.item.mods[+d.set]; pick(m.s, st.item.mods, g => touch(() => st.item.mods[+d.set] = { ...m, ...kind(g) })); }
});
$('mine').addEventListener('change', e => {
  const id = e.target.id; if (id === 'rar') return touch(() => { const r = +e.target.value, c = r === 0 ? 0 : r === 1 ? 1 : 3; st.item.r = r; for (const s of ['p', 's']) while (st.item.mods.filter(m => side(m) === s).length > c) st.item.mods.splice(st.item.mods.findLastIndex(m => side(m) === s), 1); });
  let m = id.match(/^mt(\d+)$/); if (m) return touch(() => st.item.mods[+m[1]].tier = +e.target.value);
  m = id.match(/^m(fr|de|cr)(\d+)$/); if (m) touch(() => { st.item.mods.forEach((x, i) => { if (i !== +m[2]) delete x[m[1]]; }); if (e.target.checked) st.item.mods[+m[2]][m[1]] = 1; else delete st.item.mods[+m[2]][m[1]]; });
});
let outs = [];
function outLabel(o, from) {
  if (o.restart && !o.state) return 'Raté, l’objet est perdu pour ce craft'; const n = o.state, a = [];
  if (n.f && !from.f) return n.f < 7 ? `${tname(n.f - 1)} est verrouillé` : 'Mauvais affixe verrouillé';
  if (o.gain) a.push('Obtenu : ' + names(o.gain).join(' et ')); if (o.lost) a.push('Perdu : ' + names(o.lost).join(' et '));
  for (const [k, w] of [['p', 'préfixe'], ['s', 'suffixe']]) { const v = n[k] - from[k]; if (v > 0) a.push(v > 1 ? `${v} autres ${w}s` : `Autre ${w}`); if (v < 0) a.push(`Un ${w} raté retiré`); }
  return a.join(', ') || 'Un raté remplacé par un autre';
}
async function renderAdvice(my, c) {
  const o = toState(), r = await job({ type: 'advise', cfg: c, state: o }); if (my !== seq) return; const box = $('advice');
  if (!r.ok) { box.innerHTML = '<div class="panel"><p class="bad">Impossible de calculer une suite pour cet objet.</p></div>'; return; }
  const d = r.d, miss = need().map((_, i) => i).filter(i => !(o.m >> i & 1)).map(tname);
  if (d.done) { outs = []; box.innerHTML = `<div class="panel"><p class="verdict good">Objectif atteint</p><p>Tous les affixes obligatoires sont là. Passe aux finitions :</p><ul>${finishing().map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`; return; }
  const low = st.item.mods.filter(m => m.g && need().some(t => t.g === m.g && m.tier > t.tier)).map(m => short(G(m.g)));
  const warn = low.length ? `<p class="mid">${esc(low.join(', '))} : le tier est trop bas et bloque la version visée. Il faut d’abord retirer cet affixe.</p>` : '';
  const act = d.restart ? d.forced : d; outs = act ? act.outs.filter(x => x.p > .0005).sort((a, b) => !!b.gain - !!a.gain || b.p - a.p) : [];
  { const by = new Map(); for (const x of outs) { const l = outLabel(x, o); if (by.has(l)) by.get(l).p += x.p; else by.set(l, { ...x }); } outs = [...by.values()].slice(0, 9); }
  const s = d.save, early = o.r < 2, lvl = early ? d.restart ? ['mid', 'Repars d’une nouvelle base'] : ['good', 'Continue, l’essai est bon marché'] : d.restart || s < .02 ? ['bad', 'Quasi impossible à sauver'] : s < .1 ? ['bad', 'Très difficile'] : s < .4 ? ['mid', 'Risqué, mais jouable'] : ['good', 'Bien parti'];
  const started = o.r > 0, gain = act ? act.outs.filter(x => x.gain).reduce((a, x) => a + x.p, 0) : 0, lost = act ? act.pLost : 0;
  box.innerHTML = `<div class="panel">${started ? `<p class="verdict ${lvl[0]}">${lvl[1]}</p>` : '<p class="verdict">Base prête à crafter</p>'}${warn}
  ${started ? `<p>Il manque ${esc(miss.join(', '))}. ${d.restart ? early ? `À ce stade, une nouvelle base coûte moins cher que de rattraper celle-ci.` : `Continuer sur cet objet coûterait en moyenne plus cher que repartir d’une base (${money(r.x + c.baseCost)}). Vends-le ou garde-le en l’état.` : `Tu as ${pct(s)} de chances de finir sans changer de base, pour ${money(d.value)} en moyenne au total.`}</p>` : ''}
  ${act ? `<h3>${d.restart ? 'Si tu veux tenter quand même' : 'Prochaine action'}</h3>${matsHtml(act.mats)}<p style="margin-top:6px">${esc(VERB[act.type])}. ${gain ? `Chance d’obtenir un affixe visé : <b class="good">${pct(gain)}</b>.` : 'Cette étape prépare la suivante.'}${lost > .0005 ? ` Risque de perdre un bon affixe : <b class="bad">${pct(lost)}</b>.` : ''} <span class="dim">${money(act.cost)}</span></p>
  <h3>Qu’as-tu obtenu ?</h3><div class="outs">${outs.map((x, i) => `<button type="button" data-o="${i}">${esc(outLabel(x, o))} <span class="dim">${pct(x.p)}</span></button>`).join('')}</div>` : ''}${d.restart ? '<div class="outs"><button type="button" class="main" data-new>Repartir d’une nouvelle base</button></div>' : ''}</div>`;
}
$('advice').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('new' in b.dataset) return touch(() => st.item = { r: 0, mods: [] }); const x = outs[+b.dataset.o]; if (x.state) applyState(x.state); else touch(() => st.item = { r: 0, mods: [] }); });

/* ---------- valeur ---------- */
async function renderValue(my) {
  const it = st.item, box = $('value'), known = it.mods.filter(m => m.g);
  if (!known.length) { box.innerHTML = '<div class="panel"><h3>Valeur estimée</h3><p class="dim">Renseigne les affixes obtenus pour voir une estimation.</p></div>'; return; }
  const items = known.map(m => { const g = G(m.g); return { group: g, rank: Math.max(0, g.tiers.slice(m.tier, m.tier + 1).length ? reach(g).indexOf(g.tiers[m.tier]) : 9) }; });
  const a = D.appraise(items, profils), strong = known.filter((m, i) => D.demand(G(m.g)) >= .55 && items[i].rank <= 2).slice(0, 6);
  let v = a.div, craft = null;
  if (strong.length) { const r = await job({ type: 'cost', cfg: cfg(strong.map(engineTarget), false) }); if (my !== seq) return; if (r.ok) { craft = r.x + st.baseEx * ex(); v = craft > v ? Math.pow(v, .6) * Math.pow(craft, .4) : craft * 1.15; } }
  if (it.r < 2) v = Math.min(v, .5); v = Math.max(v, .5 * ex());
  const q = encodeURIComponent(JSON.stringify({ query: { status: { option: 'online' }, type: base.n, stats: [{ type: 'and', filters: [] }] }, sort: { price: 'asc' } }));
  box.innerHTML = `<div class="panel"><h3>Valeur estimée</h3><p class="big">${money(v / 2)} à ${money(v * 2)}</p><p>${strong.length ? `Ce qui fait le prix : ${esc(strong.map(m => short(G(m.g))).join(', '))}.` : 'Aucun affixe vraiment recherché à un bon tier.'}${craft ? ` Refaire ces affixes coûterait environ ${money(craft)}.` : ''}</p><p class="dim">C’est un ordre de grandeur : il part des affixes recherchés, de leur tier et du coût pour les refaire, pas de ventes réelles. Compare avant de vendre.</p><p><a href="https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(idx.league)}?q=${q}">Voir les ${esc(base.n)} sur le site de trade</a></p></div>`;
}

/* ---------- lecture d'un objet collé ---------- */
$('readpaste').addEventListener('click', async () => {
  const raw = $('paste').value, msg = $('pastemsg'); if (!raw.trim()) { msg.textContent = 'Colle d’abord le texte de l’objet.'; return; }
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean); let best = null;
  for (const c of idx.classes) for (const b of c.bases) if (lines.slice(0, 6).some(l => l === b.n || l.endsWith(' ' + b.n) || l.includes(b.n + ' ')) && (!best || b.n.length > best[1].n.length)) best = [c, b];
  if (!best) { msg.textContent = 'Base non reconnue. Le texte doit venir du jeu en anglais.'; return; }
  const il = raw.match(/Item Level: (\d+)/); if (best[0].id !== st.cls) { st.cls = best[0].id; st.targets = []; st.preset = null; } st.base = best[1].n; if (il) { st.ilvl = +il[1]; $('ilvl').value = st.ilvl; } st.item = { r: /Rarity: Rare/.test(raw) ? 2 : /Rarity: Magic/.test(raw) ? 1 : 0, mods: [] }; await loadCls();
  const out = [], miss = []; let hint = {}, buf = [], mode = null;
  const flush = () => { if (mode && buf.length) { const t = buf.map(l => l.replace(/\((?:-?[\d.]+)[-–](?:-?[\d.]+)\)/g, '').replace(/\s*\((fractured|crafted|desecrated)\)/gi, '').replace(/ — .*$/, '').trim()).join(' / '); const v = E.nums(t.replace(/(\d)-(\d)/g, '$1 $2')), key = t.replace(/\+?-?\d+(?:\.\d+)?/g, '#').toLowerCase(); const g = groups.find(g => g.g.toLowerCase() === key && g.s === mode); if (g) { let k = g.tiers.findIndex(x => { const n = E.nums(x.t); return n.length >= v.length * 2 ? v.every((y, i) => y >= n[2 * i] && y <= n[2 * i + 1]) : n.length === v.length ? v.every((y, i) => y === n[i]) : false; }); if (k < 0) { k = g.tiers.findIndex(x => (E.nums(x.t)[0] ?? 0) <= v[0]); if (k < 0) k = g.tiers.length - 1; } out.push({ g: g.id, tier: k, ...hint }); } else { miss.push(t); out.push({ s: mode, ...hint }); } } buf = []; };
  for (const l of lines) { const h = l.match(/^\{\s*(.*?)(Prefix|Suffix) Modifier/); if (h) { flush(); mode = h[2] === 'Prefix' ? 'p' : 's'; hint = { ...(/Fractured/i.test(h[1]) && { fr: 1 }), ...(/Desecrated/i.test(h[1]) && { de: 1 }), ...(/Crafted/i.test(h[1]) && { cr: 1 }) }; } else if (/^(\{|-{4,})/.test(l)) { flush(); mode = null; } else if (mode && !/^\(/.test(l)) buf.push(l); }
  flush();
  for (const s of ['p', 's']) while (out.filter(m => side(m) === s).length > maxA()) out.splice(out.findLastIndex(m => side(m) === s), 1);
  st.item.mods = out; hist = []; msg.textContent = out.length ? `${out.length - miss.length} affixe${out.length - miss.length > 1 ? 's' : ''} reconnu${out.length - miss.length > 1 ? 's' : ''}${miss.length ? `, non reconnus : ${miss.join(' ; ')}` : ''}.` : 'Aucun affixe lu. Utilise Ctrl+Alt+C, qui copie les préfixes et suffixes détaillés.'; render();
});

/* ---------- méthodes et prix ---------- */
const METHODS = [
  ['alchemy', 'Orb of Alchemy', 'Normal vers Rare, 4 affixes au hasard. Rapide, peu de contrôle.'], ['essence', 'Essences', 'Lesser, normale et Greater : Magic vers Rare avec un affixe garanti. Un seul affixe crafted par objet.'],
  ['pessence', 'Perfect Essence, Corrupted Essence, Alloy', 'Sur un Rare : retire un affixe et en ajoute un garanti. Omen of Sinistral ou Dextral Crystallisation choisit le côté retiré.'], ['exalt', 'Exalted Orb et omens', 'Ajoute un affixe. Greater impose un niveau 35 minimum, Perfect 50. Sinistral vise un préfixe, Dextral un suffixe.'],
  ['chaos', 'Chaos Orb et omens', 'Retire un affixe et en ajoute un. Omen of Whittling retire celui de plus bas niveau.'], ['annul', 'Orb of Annulment et omens', 'Retire un affixe. Omen of Light ne retire que l’affixe Desecrated.'],
  ['fracture', 'Fracturing Orb', 'Verrouille un affixe au hasard. Il faut 4 affixes fracturables, l’affixe Desecrated ne compte pas.'], ['desecrate', 'Désécration', 'Collarbone (bijoux, ceintures), Rib (armures), Jawbone (armes, Quivers), Preserved Cranium (jewels). Trois options au choix au Well of Souls.'],
  ['forge', 'Forgemarks (nouveau, 1.0)', 'Crimson Iron (armes), Scarlet Hide (armures, ceintures), Vermilion Gold (bijoux) et leurs versions supérieures. Le Reforging Bench change chaque marque en affixe fracturé au hasard. Une seule fois par objet.'], ['blood', 'Bloodvials (nouveau, 1.0)', 'Remplacent un suffixe par un affixe Bloodforged exclusif, tiré au hasard dans la liste de l’objet.']];
const INFO = [['Catalysts', 'Qualité qui renforce un type d’affixe sur Rings, Amulets et Jewels. Omen of Catalysing Exaltation la consomme pour orienter un Exalted Orb.'], ['Corruption', 'Vaal Orb : résultat imprévisible, objet figé ensuite. À garder pour la fin.'], ['Omen of Sanctification', 'Le prochain Divine Orb sanctifie un Rare. Finition risquée pour objets terminés.'], ['Hinekora’s Lock', 'Montre le résultat de la prochaine currency avant de l’utiliser. Très cher, réservé aux objets miroir.']];
function renderMethods() { $('methods').innerHTML = METHODS.map(([k, n, t]) => `<div class="meth"><label class="check"><input type="checkbox" id="use-${k}" ${st.off.includes(k) ? '' : 'checked'}>${esc(n)}</label><p>${esc(t)}</p></div>`).join('') + INFO.map(([n, t]) => `<div class="meth"><h3>${esc(n)}</h3><p>${esc(t)} <span class="dim">Hors du calcul automatique.</span></p></div>`).join(''); }
$('methods').addEventListener('change', e => { const k = e.target.id.slice(4); st.off = st.off.filter(x => x !== k); if (!e.target.checked) st.off.push(k); render(); });
$('hyptext').innerHTML = `<ul><li>Les poids viennent de poe2db. Pour les affixes et types d’armes arrivés en 1.0, le poids n’est pas publié : il est estimé d’après des affixes proches et signalé comme tel.</li><li>Désécration : je suppose que les trois options contiennent un affixe exclusif et deux affixes normaux. Le jeu ne publie pas cette règle.</li><li>Les affixes ratés sont comptés en nombre, pas un par un. En rejouant les recettes sur des objets simulés, l’écart de coût reste sous 20 %.</li><li>Une currency sans prix sur le marché n’est pas proposée. Tu peux lui en donner un dans la section Prix.</li><li>Les affixes « Recherché » suivent un barème éditorial inspiré de guides, pas une statistique de ventes.</li></ul>`;
function renderPrices() {
  const w = $('pq').value.toLowerCase(), re = /Orb|Essence|Omen of|Collarbone|Jawbone|Rib$|Cranium|Iron$|Hide$|Gold$|Bloodstone|Bloodvial|Alloy|Catalyst|Etcher|Scrap|Whetstone|Lock$/, extra = ['Omen of Sinistral Coronation', 'Omen of Dextral Coronation'], P = allPrices();
  const l = [...new Set([...Object.keys(idx.prices), ...extra])].filter(n => re.test(n) && n.toLowerCase().includes(w)).sort((a, b) => a.localeCompare(b)); const n = w ? 60 : 24;
  $('prices').innerHTML = l.slice(0, n).map((k, i) => `<label><span class="mat">${icon(k)}${esc(k)}</span><input type="number" min="0" step="any" id="price-${i}" data-n="${esc(k)}" value="${P[k] == null ? '' : +(P[k] * idx.rates.exalted).toPrecision(4)}" placeholder="aucun"></label>`).join('') + (l.length > n ? `<p class="dim">${l.length - n} autres : utilise la recherche.</p>` : '');
}
$('pq').addEventListener('input', renderPrices);
$('prices').addEventListener('change', e => { const n = e.target.dataset.n, v = parseFloat(e.target.value); if (v >= 0) st.prices[n] = v * ex(); else delete st.prices[n]; render(); });
$('basecost').addEventListener('change', e => { st.baseEx = Math.max(0, parseFloat(e.target.value) || 0); render(); });
$('ilvl').addEventListener('change', e => { st.ilvl = Math.min(100, Math.max(1, parseInt(e.target.value) || 82)); e.target.value = st.ilvl; refreshLevel(); });

function render() { renderCard(); renderMine(); save(); clearTimeout(timer); $('recette').classList.add('busy'); seq++; timer = setTimeout(renderRecipe, 120); }
async function start(d) {
  try { const s = d?.st || JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.cls) st = { ...st, ...s }; } catch { }
  try { const load = f => fetch('data/' + f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json(); }); const [a, b] = await Promise.all([load('index.json'), load('prices.json')]); idx = { ...a, ...b }; } catch { $('summary').innerHTML = '<p class="bad">Les données n’ont pas pu être chargées. Recharge la page.</p>'; return; }
  $('cls').innerHTML = '<option value="">Tous</option>' + [...new Set(idx.classes.map(clsName))].map(n => `<option>${esc(n)}</option>`).join('');
  $('ilvl').value = st.ilvl; $('basecost').value = st.baseEx; const dd = idx.date.split('-').reverse().join('/');
  $('pricelead').textContent = `Prix en Exalted Orbs, relevés le ${dd} sur la ligue ${idx.league} (1 Divine Orb = ${nf(idx.rates.exalted, 0)} Exalted Orbs = ${nf(idx.rates.chaos, 1)} Chaos Orbs). Ils sont actualisés une fois par jour : corrige ceux qui ont bougé depuis.`;
  renderMethods(); renderPrices(); loadCls();
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ st })); hot?.ready ? hot.ready(start) : start(hot?.data);
}
