/* Lecture d'un objet copié depuis le jeu et filtres de trade, partagés par les deux pages. */
(function (root) {
  'use strict';
  const nums = t => root.PoeEngine.nums(t);
  const short = g => g.tiers[0].t.replace(/\(?-?\d[\d.]*(–-?\d[\d.]*)?\)?/g, '').replace(/[+%]/g, '').replace(/\s+/g, ' ').replace(/^ (increased|to|more) /, '').replace(/^ ?(increased|to|more) /, '').replace(/Adds to /, 'Adds ').replace(/ \/ (to|increased) /g, ' / ').trim();
  const linesOf = raw => raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  /* En-tête : base la plus longue reconnue, item level et rareté. */
  function header(raw, classes) {
    const top = linesOf(raw).slice(0, 6); let best = null;
    for (const c of classes) for (const b of c.bases) if (top.some(l => l === b.n || l.endsWith(' ' + b.n) || l.includes(b.n + ' ')) && (!best || b.n.length > best[1].n.length)) best = [c, b];
    const il = raw.match(/Item Level: (\d+)/);
    return best && { cls: best[0], base: best[1], ilvl: il ? +il[1] : null, r: /Rarity: Rare/.test(raw) ? 2 : /Rarity: Magic/.test(raw) ? 1 : 0 };
  }
  const tidy = l => l.replace(/\((?:-?[\d.]+)[-–](?:-?[\d.]+)\)/g, '').replace(/\s*\((fractured|crafted|desecrated)\)/gi, '').replace(/ — .*$/, '').trim();
  function match(text, groups, side) {
    const v = nums(text.replace(/(\d)-(\d)/g, '$1 $2')), key = text.replace(/\+?-?\d+(?:\.\d+)?/g, '#').toLowerCase(), g = groups.find(g => g.g.toLowerCase() === key && (!side || g.s === side)); if (!g) return null;
    let k = g.tiers.findIndex(x => { const n = nums(x.t); return n.length >= v.length * 2 ? v.every((y, i) => y >= n[2 * i] && y <= n[2 * i + 1]) : n.length === v.length ? v.every((y, i) => y === n[i]) : false; });
    if (k < 0) { k = g.tiers.findIndex(x => (nums(x.t)[0] ?? 0) <= v[0]); if (k < 0) k = g.tiers.length - 1; }
    return { g: g.id, tier: k };
  }
  /* Copie détaillée (Ctrl+Alt+C) : chaque affixe suit une ligne « { Prefix Modifier … } ». */
  function mods(raw, groups) {
    const out = [], miss = [], txt = []; let hint = {}, buf = [], mode = null;
    const flush = () => { if (mode && buf.length) { const t = buf.map(tidy).join(' / '), m = match(t, groups, mode); if (!m) miss.push(t); txt.push(t); out.push({ ...(m || { s: mode }), ...hint }); } buf = []; };
    for (const l of linesOf(raw)) { const h = l.match(/^\{\s*(.*?)(Prefix|Suffix) Modifier/); if (h) { flush(); mode = h[2] === 'Prefix' ? 'p' : 's'; hint = { ...(/Fractured/i.test(h[1]) && { fr: 1 }), ...(/Desecrated/i.test(h[1]) && { de: 1 }), ...(/Crafted/i.test(h[1]) && { cr: 1 }) }; } else if (/^(\{|-{4,})/.test(l)) { flush(); mode = null; } else if (mode && !/^\(/.test(l)) buf.push(l); }
    flush(); return { out, miss, txt };
  }
  /* Filtres du site de trade pour un affixe, ou null si l'un d'eux n'est pas connu. */
  function statFilters(ids, cls, g, tier, kind = 'explicit') {
    const a = g.g.split(' / '), b = g.tiers[tier].t.split(' / '); if (a.length !== b.length) return null; const out = [];
    for (let i = 0; i < a.length; i++) {
      const r = ids[a[i].trim()]; if (!r) return null; const sc = r[2], loc = r[1] && (sc === 'weapon' ? cls.group === 'weapon' && cls.label !== 'Quivers' : sc === 'armour' || sc === 'shield' ? cls.group === 'armour' : sc === 'sceptre' ? cls.label === 'Sceptres' : false);
      const n = nums(b[i]), min = /^Adds # to #/.test(a[i]) && n.length >= 3 ? (n[0] + n[n.length > 3 ? 2 : 1]) / 2 : n[0];
      out.push({ id: `${kind}.stat_${loc ? r[1] : r[0]}`, ...(n.length && min > 0 ? { value: { min } } : {}) });
    }
    return out;
  }
  const tradeHref = (league, type, stats, rarity) => `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(league)}?q=${encodeURIComponent(JSON.stringify({ query: { status: { option: 'online' }, type, stats, ...(rarity ? { filters: { type_filters: { filters: { rarity: { option: rarity } } } } } : {}) }, sort: { price: 'asc' } }))}`;
  /* poe2db affiche aussi des lignes internes du jeu dans les implicites : on les retire. */
  const tidyIndex = idx => { for (const c of idx.classes) for (const b of c.bases) if (b.im) { b.im = b.im.map(x => x.split(' / ').filter(l => !/implicit hidden/.test(l)).join(' / ')).filter(Boolean); if (!b.im.length) delete b.im; } return idx; };
  /* Famille de couleur d'un affixe : le mot est toujours affiché avec la couleur. */
  const KINDS = [['lvl', 'Skills', /Level of/], ['multi', 'Resistances', /all Elemental Resist|Maximum Elemental|and Chaos Resist/], ['fire', 'Fire', /Fire|Ignite|Flammab/], ['cold', 'Cold', /Cold|Chill|Freeze/], ['light', 'Lightning', /Lightning|Shock/], ['chaos', 'Chaos', /Chaos|Poison/], ['crit', 'Critical', /Critical/], ['speed', 'Speed', /Speed/],
    ['phys', 'Physical', /Physical|Bleed/], ['life', 'Life', /Life/], ['mana', 'Mana', /Mana/], ['spirit', 'Spirit', /Spirit/], ['def', 'Defence', /Armour|Evasion|Energy Shield|Deflection|Block/], ['attr', 'Attribute', /Strength|Dexterity|Intelligence|Attributes/], ['rar', 'Rarity', /Rarity/], ['dmg', 'Damage', /Damage|Projectile/i]];
  const kind = g => { const t = g.g, h = t.split(' / ')[0]; return KINDS.find(k => k[2].test(h)) || KINDS.find(k => k[2].test(t)) || ['other', 'Autre']; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pill = g => { const k = kind(g); return `<span class="pill k-${k[0]}">${k[1]}</span>`; };
  const badge = (tier, more = '') => `<span class="tier t${Math.min(tier + 1, 5)}">T${tier + 1}${more}</span>`;
  /* Options d'un menu d'affixes : les plus recherchés d'abord, puis le reste par source. */
  function options({ groups, side, ilvl, used = [], current, all = true, src }) {
    const D = root.PoeDemand.demand, by = (a, b) => D(b) - D(a) || a.g.localeCompare(b.g), abc = (a, b) => short(a).localeCompare(short(b));
    const l = groups.filter(g => g.s === side && g.tiers.some(t => t.l <= ilvl) && (g.id === current || !used.includes(g.f)) && (all || g.k === 'n')), n = l.filter(g => g.k === 'n');
    const sec = (name, a) => a.length ? `<optgroup label="${name}">${a.map(g => `<option class="k-${kind(g)[0]}" value="${esc(g.id)}"${g.id === current ? ' selected' : ''}>${esc(g.g)}${g.k === 'e' && src ? ` (${esc(src(g))})` : ''}</option>`).join('')}</optgroup>` : '';
    return sec('Recherchés', n.filter(g => D(g) >= .55).sort(by)) + sec('Autres affixes', n.filter(g => D(g) < .55).sort(abc)) + sec('Desecrated', l.filter(g => g.k === 'd' || g.k === 'o').sort(by)) + sec('Bloodforged', l.filter(g => g.k === 'b').sort(abc)) + sec('Essences et Alloys', l.filter(g => g.k === 'e').sort(by));
  }
  /* Valeurs seules d'un tier, pour rester lisible dans un menu étroit sur téléphone. */
  const values = t => t.split(' / ').map(x => (x.match(/[+-]?(?:\(-?[\d.]+–-?[\d.]+\)|\d[\d.]*)%?/g) || []).join(' to ')).filter(Boolean).join(' / ').replace(/[()]/g, '') || t;
  root.PoeItem = { values, kind, pill, badge, options, tidyIndex, short, header, mods, match, tidy, linesOf, statFilters, tradeHref };
})(typeof self !== 'undefined' ? self : globalThis);
