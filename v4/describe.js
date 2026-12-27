/* Descriptions des currencies de craft : ce que l'objet fait, ce qu'il retire, quand il s'utilise et ce que son texte en jeu ne dit pas.
   PoeDescribe.of(nom, { mods, cls }) renvoie les textes ; name() rend un nom qui porte sa description.
   Bulle : survol ou clavier sur un ordinateur, appui sur le nom ou sur le « i » au doigt. */
(function (root) {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const FLOOR = { transmute: [0, 44, 70], augment: [0, 44, 70], regal: [0, 35, 50], exalt: [0, 35, 50], chaos: [0, 35, 50] };
  const ORB = { 'Orb of Transmutation': 'transmute', 'Orb of Augmentation': 'augment', 'Regal Orb': 'regal', 'Exalted Orb': 'exalt', 'Chaos Orb': 'chaos', 'Orb of Alchemy': 'alchemy', 'Orb of Annulment': 'annul', 'Fracturing Orb': 'fracture', 'Divine Orb': 'divine' };
  const SELF = {
    transmute: { does: 'Rend l’objet Magic et ajoute un affixe au hasard.', lose: 'Rien.', need: 'Objet Normal.', game: 'Upgrades a Normal item to a Magic item with 1 modifier' },
    augment: { does: 'Ajoute un affixe au hasard.', lose: 'Rien.', need: 'Objet Magic avec une place libre.', more: ['Un objet Magic a un préfixe et un suffixe au maximum.'], game: 'Augments a Magic item with a new random modifier' },
    regal: { does: 'Rend l’objet Rare et ajoute un affixe au hasard.', lose: 'Rien : les affixes présents restent.', need: 'Objet Magic.', game: 'Upgrades a Magic item to a Rare item, adding 1 modifier' },
    alchemy: { does: 'Rend l’objet Rare avec 4 affixes au hasard.', lose: 'Tous les affixes déjà présents si l’objet est Magic.', need: 'Objet Normal ou Magic.', game: 'Upgrades a Normal or Magic item to a Rare item with 4 random modifiers' },
    exalt: { does: 'Ajoute un affixe au hasard.', lose: 'Rien.', need: 'Objet Rare avec une place libre.', more: ['Sans omen, le jeu choisit seul entre préfixe et suffixe quand les deux ont une place.'], game: 'Augments a Rare item with a new random modifier' },
    chaos: { does: 'Remplace un affixe au hasard par un autre, lui aussi au hasard.', lose: 'Un affixe au hasard, même un bon.', need: 'Objet Rare.', more: ['Un préfixe peut être remplacé par un suffixe, et l’inverse, s’il y a de la place.', 'Un affixe Fractured ne peut pas partir.'], game: 'Removes a random modifier and augments a Rare item with a new random modifier' },
    annul: { does: 'Retire un affixe, sans rien ajouter.', lose: 'Un affixe au hasard, même un bon.', need: 'Objet Magic ou Rare.', more: ['Un affixe Fractured ne peut pas partir.'], game: 'Removes a random modifier from an item' },
    fracture: { does: 'Fixe un affixe au hasard : plus rien ne peut le retirer ni le changer.', lose: 'Rien, mais tu ne choisis pas l’affixe fixé.', need: 'Objet Rare avec au moins 4 affixes, sans compter le Desecrated.', more: ['Un seul affixe Fractured par objet.', 'Sa valeur ne change plus, même avec un Divine Orb.'], game: 'Fracture a random modifier on a rare item with at least 4 Fracturable modifiers, locking it in place.' },
    divine: { does: 'Relance les valeurs de tous les affixes, dans la fourchette de leur tier.', lose: 'Aucun affixe, mais une bonne valeur peut baisser.', need: 'Objet avec au moins un affixe.', more: ['Le tier ne change jamais.'], game: 'Randomises the numeric values of modifiers on an item' }
  };
  const BONE = { Collarbone: ['Amulet, Ring ou Belt', 'Amulet, Ring or Belt'], Jawbone: ['Weapon ou Quiver', 'Weapon or Quiver'], Rib: ['Armour', 'Armour'], Cranium: ['Jewel', 'Jewel'] };
  function bone(n) {
    const [kind, b] = n.split(' '), W = BONE[b]; if (!W || !['Gnawed', 'Preserved', 'Ancient', 'Altered'].includes(kind)) return null;
    const more = ['Le texte du jeu ne parle pas du retrait : il a lieu seulement si toutes les places sont prises.', 'Un affixe Desecrated ne peut pas être Fractured.'];
    if (kind === 'Ancient') more.unshift('Les affixes normaux proposés sont de niveau 40 ou plus.'); if (kind === 'Altered') more.unshift('Peut proposer des affixes Otherworldly, introuvables autrement.');
    return { does: 'Ajoute un affixe caché. Au Well of Souls, tu vois 3 affixes et tu en gardes un.', lose: 'Rien s’il reste une place. Si l’objet est plein, un affixe au hasard part d’abord, même un bon.', need: `${W[0]} Rare, sans affixe Desecrated${kind === 'Gnawed' ? ', item level 64 au maximum' : ''}.`, more,
      game: `${kind === 'Ancient' ? 'Minimum Modifier Level: 40. ' : kind === 'Gnawed' ? 'Maximum Item Level: 64. ' : ''}Desecrates a Rare ${W[1]}${kind === 'Altered' ? ' with a chance for otherworldly modifiers' : ''}` };
  }
  const NEXT = 'While this item is active in your inventory your next ', COTE = { Sinistral: ['préfixe', 'prefix'], Dextral: ['suffixe', 'suffix'] };
  const PAIR = {
    Annulment: (f, e) => ({ use: 'Orb of Annulment', does: `L’orbe retire seulement un ${f}.`, lose: `Un ${f} au hasard, même un bon.`, game: `Orb of Annulment will remove only ${e} modifiers` }),
    Coronation: (f, e) => ({ use: 'Regal Orb', does: `L’orbe ajoute seulement un ${f}.`, game: `Regal Orb will add only ${e} modifiers` }),
    Exaltation: (f, e) => ({ use: 'Exalted Orb', does: `L’orbe ajoute seulement un ${f}.`, need: `Une place de ${f} libre.`, game: `Exalted Orb will add only ${e} modifiers` }),
    Erasure: (f, e) => ({ use: 'Chaos Orb', does: `L’orbe retire seulement un ${f}.`, lose: `Un ${f} au hasard, même un bon.`, more: ['L’affixe ajouté reste au hasard : préfixe ou suffixe, selon la place.'], game: `Chaos Orb will remove only ${e} modifiers` }),
    Crystallisation: (f, e, E) => ({ use: 'Alloy, Perfect Essence ou Corrupted Essence', does: `L’Essence ou l’Alloy retire seulement un ${f}.`, lose: `Un ${f} au hasard, même un bon.`, game: `Alloy, Perfect or Corrupted Essence will remove only ${E} modifiers` }),
    Necromancy: (f, e) => ({ use: 'un os de Desecration', does: `L’affixe Desecrated sera un ${f}.`, lose: `Rien s’il reste une place de ${f}. Sinon, un ${f} au hasard doit partir.`, more: [`Le jeu n’écrit pas quel affixe part. L’app compte un ${f}, car il faut libérer cette place.`], game: `Desecration attempt will add only ${e} modifiers` })
  };
  const LORD = { 'Omen of the Liege': 'Amanamu', 'Omen of the Sovereign': 'Ulaman', 'Omen of the Blackblooded': 'Kurgal' };
  const OMEN = {
    'Omen of Greater Exaltation': { use: 'Exalted Orb', does: 'L’orbe ajoute 2 affixes au hasard au lieu d’un.', need: '2 places libres.', game: NEXT + 'Exalted Orb will add two random modifiers' },
    'Omen of Catalysing Exaltation': { use: 'Exalted Orb', does: 'Le type de stat du Catalyst posé sur l’objet a plus de chances de tomber.', lose: 'Toute la qualité de Catalyst de l’objet.', need: 'Ring, Amulet ou Jewel avec de la qualité de Catalyst.', more: ['L’affixe reste au hasard : ce type devient plus fréquent, il n’est pas garanti.'], game: NEXT + 'Exalted Orb will consume all Catalyst Quality to increase the chance of the corresponding type of Modifier' },
    'Omen of Whittling': { use: 'Chaos Orb', does: 'L’orbe retire l’affixe qui a le plus petit niveau, au lieu d’un affixe au hasard.', lose: 'L’affixe de plus petit niveau.', more: ['C’est le niveau de l’affixe qui compte, pas son tier. Un T1 de petit niveau peut partir avant un T3.'], game: NEXT + 'Chaos Orb will remove the lowest level modifier' },
    'Omen of Light': { use: 'Orb of Annulment', does: 'L’orbe retire seulement l’affixe Desecrated.', lose: 'L’affixe Desecrated, rien d’autre.', need: 'Objet avec un affixe Desecrated.', more: ['L’objet peut ensuite recevoir une nouvelle Desecration.'], game: NEXT + 'Orb of Annulment will remove only Desecrated modifiers' },
    'Omen of Abyssal Echoes': { use: 'un os de Desecration', does: 'Au Well of Souls, tu peux relancer une fois les 3 affixes proposés.', more: ['Les 3 premiers choix sont perdus si tu relances.'], game: 'While this item is active in your inventory the next time you reveal Desecrated modifiers you can reroll the options once' }
  };
  function omen(n) {
    if (OMEN[n]) return OMEN[n];
    if (LORD[n]) return { use: 'un os de Desecration', does: `Un affixe de ${LORD[n]} est garanti parmi les 3 choix.`, need: 'Weapon, Quiver, Amulet, Ring ou Belt.', more: ['Tu ne sais pas lequel de ses affixes sera proposé.'], game: `${NEXT}Weapon or Jewellery Desecration attempt will guarantee a random ${LORD[n]} modifier` };
    const m = n.match(/^Omen of (Sinistral|Dextral) (\w+)$/), f = m && PAIR[m[2]]; if (!f) return null; const [fr, en] = COTE[m[1]], x = f(fr, en, en[0].toUpperCase() + en.slice(1)); return { ...x, game: NEXT + x.game };
  }
  const CATA = { Adaptive: 'Attribute', Carapace: 'Armour, Evasion and Energy Shield', "Chayula's": 'Chaos', "Esh's": 'Lightning', Flesh: 'Life', Necrotic: 'Minion', Neural: 'Mana', Reaver: 'Attack', Sibilant: 'Caster', Skittering: 'Speed', "Tul's": 'Cold', "Uul-Netol's": 'Physical', "Xoph's": 'Fire' };
  function cata(n) {
    const m = n.match(/^(Refined )?(.+) Catalyst$/), t = m && CATA[m[2]]; if (!t) return null; const w = m[1] ? ['Jewel', 'jewel'] : ['Ring ou Amulet', 'ring or amulet'];
    return { does: `Ajoute de la qualité qui augmente la valeur des affixes ${t.replace(' and ', ' et ')}.`, lose: 'Aucun affixe. Une qualité d’un autre type est remplacée.', need: `${w[0]}.`, more: ['Avec Omen of Catalysing Exaltation, cette qualité sert à favoriser ce type d’affixe. L’app compte 20 Catalysts.'], game: `Adds quality that enhances ${t} modifiers on a ${w[1]}. Replaces other quality types` };
  }
  const FORGE = [['Crimson Iron', 'Scarlet Hide', 'Vermilion Gold'], ['Sanguine Iron', 'Incurable Hide', 'Auric Gold'], ['Sovereign Iron', 'Undying Hide', 'Eternal Gold']];
  function forge(n) {
    const i = n === 'Raw Bloodstone' ? 0 : FORGE.findIndex(l => l.includes(n)); if (i < 0) return /^Bloodvial of /.test(n) ? { does: 'Pose un Bloodmark à la place d’un suffixe de ton choix. Au Reforging Bench, il devient un affixe Bloodvial de niveau 65 ou plus.', lose: 'Le suffixe que tu choisis de remplacer.', need: 'Objet sans affixe Fractured.', more: ['Une seule reforge par objet.'] } : null; const F = [0, 35, 50][i];
    return { does: 'Pose un Forgemark à la place d’un affixe de ton choix. Au Reforging Bench, chaque Forgemark devient un nouvel affixe au hasard.', lose: 'L’affixe que tu choisis de remplacer.', need: `Objet sans affixe Fractured${!i && n !== 'Raw Bloodstone' ? ', item level 64 au maximum' : ''}.`, more: [...(F ? [`Les nouveaux affixes sont de niveau ${F} ou plus.`] : []), 'Une seule reforge par objet.'] };
  }
  const list = l => [...new Set(l)];
  /* Essences et Alloys : l'affixe vient des données de la classe d'objet. */
  function essence(n, o) {
    if (!/Essence|Alloy$/.test(n)) return null; const l = (o?.mods || []).filter(m => m.k === 'e' && m.n === n), rm = l.length ? !!l[0].rm : /^Perfect |Alloy$|^Bloodbound|^Essence of (the Breach|the Sanguar|Delirium|Horror|Hysteria|Insanity)$/.test(n), t = list(l.map(m => m.t)), br = n === 'Essence of the Breach', side = l.length && l.every(m => m.s === l[0].s) ? { p: 'préfixe', s: 'suffixe' }[l[0].s] : '';
    const what = t.length ? `${t.length > 1 ? 'un de ces affixes, au hasard' : `ce ${side || 'affixe'}`} : ${t.join(' ; ')}` : 'un affixe garanti, qui dépend du type d’objet';
    const only = { 'Essence of the Sanguar': ' Caster Weapon', 'Bloodbound Essence': ' Martial Weapon' }[n];
    return rm ? { does: `Retire un affixe au hasard, puis ajoute ${what}.`, lose: `Un affixe au hasard, même un bon.${side ? ` Si les ${side}s sont pleins, c’est un ${side} qui part.` : ''}`, need: 'Objet Rare sans affixe Crafted.', more: [`L’affixe ajouté est Crafted${br ? ' et Fractured' : ''} : un seul affixe Crafted par objet.`], game: `Removes a random modifier and augments a Rare${only || ' item'} with a new guaranteed ${br ? 'Fractured Crafted ' : ''}modifier` }
      : { does: `Rend l’objet Rare et ajoute ${what}.`, lose: 'Rien : les affixes présents restent.', need: 'Objet Magic qui n’a pas déjà cet affixe.', more: ['L’affixe ajouté est Crafted : un seul par objet.'], game: 'Upgrades a Magic item to a Rare item, adding a guaranteed modifier' };
  }
  function of(n, o) {
    const m = String(n).match(/^(Greater |Perfect )?(.+)$/), T = m && ORB[m[2]], i = m ? { 'Greater ': 1, 'Perfect ': 2 }[m[1]] || 0 : 0;
    if (T && (!i || FLOOR[T])) { const x = SELF[T], F = i && FLOOR[T][i]; return F ? { ...x, more: [`L’affixe ajouté est de niveau ${F} ou plus : les tiers les plus faibles ne tombent plus.`, ...(x.more || [])], game: `Minimum Modifier Level: ${F}. ${x.game}` } : x; }
    if (/^Omen /.test(n)) { const x = omen(n); return x && { ...x, more: [...(x.more || []), 'Active l’Omen dans ton inventaire avant d’utiliser l’orbe. Il est consommé.'] }; }
    return bone(n) || cata(n) || forge(n) || essence(n, o);
  }
  function html(n, o) {
    const d = of(n, o); if (!d) return ''; const row = (t, v) => v ? `<dt>${t}</dt><dd>${v}</dd>` : '';
    return `<b class="tip-t">${esc(n)}</b><dl>${row('Effet', esc(d.does))}${row('Avec', esc(d.use))}${row('Ce que tu perds', esc(d.lose))}${row('Condition', esc(d.need))}${row('À savoir', (d.more || []).map(esc).join('<br>'))}${row('Texte du jeu', d.game && `<i lang="en">${esc(d.game)}</i>`)}</dl>`;
  }
  /* Nom qui porte sa description : on peut le survoler, l'atteindre au clavier ou le toucher. */
  const name = (n, txt) => of(n) ? `<span class="tipn" data-tip="${esc(n)}" data-tap role="button" tabindex="0">${txt ?? esc(n)}</span>` : txt ?? esc(n);
  /* Petit « i » à côté d'un bouton : le toucher n'active pas le bouton. */
  const info = n => of(n) ? `<button type="button" class="tipi" data-tip="${esc(n)}" data-tap aria-label="Ce que fait ${esc(n)}">i</button>` : '';
  const D = root.PoeDescribe = { of, html, name, info, context: () => null };   // chaque page donne la classe d'objet en cours

  if (typeof document === 'undefined') return;
  const box = document.createElement('div'); box.id = 'tip'; box.setAttribute('role', 'tooltip'); box.hidden = true; document.body.append(box);
  let cur = null, aim = null, pinned = false, wait = 0, touch = false;
  const hide = () => { clearTimeout(wait); aim = null; if (!cur) return; cur.removeAttribute('aria-describedby'); cur = null; pinned = false; box.hidden = true; };
  function show(el, pin) {
    clearTimeout(wait); aim = null; const h = html(el.dataset.tip, D.context()); if (!h) return; if (cur && cur !== el) cur.removeAttribute('aria-describedby');
    cur = el; pinned = pin; box.innerHTML = h; box.hidden = false; box.scrollTop = 0; box.style.pointerEvents = pin ? '' : 'none'; el.setAttribute('aria-describedby', 'tip');
    const r = el.getBoundingClientRect(), W = document.documentElement.clientWidth, H = innerHeight, G = 8, L = r.right + 12, R = r.left - 12 - box.offsetWidth, beside = !touch && (L + box.offsetWidth <= W - G || R >= G), up = r.top - G, down = H - r.bottom - G, over = box.offsetHeight > down && up > down;
    box.style.maxHeight = Math.max(120, beside ? H - 2 * G : (over ? up : down) - G) + 'px'; const h2 = box.offsetHeight;
    if (beside) { box.style.left = (L + box.offsetWidth <= W - G ? L : R) + 'px'; box.style.top = Math.max(G, Math.min(r.top - G, H - h2 - G)) + 'px'; return; }   // à côté du nom : les noms du dessous restent visibles
    box.style.left = Math.max(G, Math.min(r.left, W - box.offsetWidth - G)) + 'px'; box.style.top = (over ? Math.max(G, r.top - G - h2) : r.bottom + G) + 'px';
  }
  const at = e => e.target.closest?.('[data-tip]') || null;
  document.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; }, true);
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || pinned) return; touch = false; const el = at(e); if (el === cur) { if (el) { clearTimeout(wait); aim = null; } else if (aim) { clearTimeout(wait); aim = null; } return; }
    if (el === aim && el) return; clearTimeout(wait); aim = el; if (el) wait = setTimeout(() => el.isConnected && show(el, false), cur ? 60 : 200); else wait = setTimeout(hide, 120);
  });
  document.documentElement.addEventListener('pointerleave', () => { if (!pinned) hide(); });
  document.addEventListener('focusin', e => { const el = at(e); if (el && !touch && el.matches(':focus-visible')) show(el, false); else if (!el && !pinned) hide(); });
  document.addEventListener('click', e => {
    if (e.target.closest?.('#tip')) return; const el = at(e); if (!el || !('tap' in el.dataset)) return hide();
    e.preventDefault(); if (cur === el && pinned) hide(); else show(el, true);
  });
  document.addEventListener('keydown', e => { touch = false; if (e.key === 'Escape') hide(); if ((e.key === 'Enter' || e.key === ' ') && at(e)?.matches('span')) { e.preventDefault(); at(e).click(); } });
  addEventListener('scroll', e => { if (e.target !== box) hide(); }, true); addEventListener('resize', hide);
  new MutationObserver(() => { if (cur && !cur.isConnected) hide(); }).observe(document.body, { childList: true, subtree: true });
})(typeof self !== 'undefined' ? self : globalThis);
