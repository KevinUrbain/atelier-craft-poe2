/* Affixes recherchés : barème éditorial (0 à 1) et profils par type d'objet.
   Sources : guides 1.0 cités dans README.md ; ce n'est pas une statistique de ventes. */
(function (root) {
  'use strict';
  const RULES = [
    [/Level of all (Spell|Minion|Melee|Projectile|Attack) Skills/, 1], [/Level of all .* Skills?/, .9], [/^#% increased Movement Speed$/, 1],
    [/^#% increased Physical Damage$/, 1], [/^Adds # to # Physical Damage$/, .95], [/Physical Damage \/ # to Accuracy/, .8], [/^Adds # to # (Lightning|Cold|Fire) Damage$/, .8],
    [/Elemental Damage with Attacks/, .75], [/^#% more Spell Damage$/, .95], [/Damage as Extra/, .85], [/more Spell Damage \//, .65], [/^#% increased Spell Damage$/, .8],
    [/Damage with Bow Skills/, .85], [/additional (Projectile|bolt|Arrow)/, .95], [/^#% increased (Attack|Cast) Speed$/, .9], [/Allies in your Presence have .*(Speed|Critical)/, .7], [/Allies in your Presence deal/, .7],
    [/Critical (Damage Bonus|Spell Damage Bonus)/, .85], [/Critical Hit Chance/, .8], [/to Spirit$|increased Spirit/, .95], [/^#% increased maximum (Life|Energy Shield)$/, .8],
    [/^# to maximum Life$/, .85], [/^# to maximum Energy Shield$/, .8], [/^#% increased (Armour|Evasion|Energy Shield)[^/]*$/, .8], [/^#% increased (Armour|Evasion|Energy Shield).*Life$/, .7], [/^#% increased (Armour|Evasion|Energy Shield).* \//, .45],
    [/to all Maximum Elemental Resistances/, .95], [/to Maximum .* Resistance/, .6], [/to all Elemental Resistances/, .85], [/to Chaos Resistance/, .7], [/to (Fire|Cold|Lightning) Resistance/, .6], [/and Chaos Resistances/, .8],
    [/Rarity of Items found/, .75], [/Deflection Rating/, .7], [/Energy Shield Recharge/, .5], [/(Physical|Lightning|Cold|Fire) damage to Attacks/i, .7], [/increased (Fire|Cold|Lightning|Chaos) Damage/, .6],
    [/to all Attributes/, .55], [/to (Strength|Dexterity|Intelligence)$/, .4], [/Flasks gain/, .5], [/Block chance/, .55], [/maximum Mana/, .4], [/Mana Regeneration/, .35], [/^# to (Armour|Evasion)/, .45],
    [/Minions (deal|have)/, .5], [/Cooldown Recovery/, .5], [/Area of Effect/, .55], [/Penetrates/, .6], [/Magnitude/, .5], [/Reservation Efficiency/, .85], [/Life Regeneration/, .25], [/Leech/, .3],
    [/Accuracy/, .2], [/Attribute Requirements|Light Radius|per enemy killed|Thorns|Stun Threshold|Duration on|duration on you|Stun Buildup/, .05]
  ];
  const demand = g => { const t = g.g; let v = .25; for (const [r, s] of RULES) if (r.test(t)) { v = s; break; } if (g.k !== 'n') v = Math.max(v, .45); return v; };

  const DEF = /^#% increased (Armour|Evasion|Energy Shield)[^/]*$/, FLAT = /^# to (Armour|Evasion Rating|maximum Energy Shield)( \/ # to (Evasion Rating|maximum Energy Shield))?$/, LIFE = /^# to maximum Life$/;
  const FR = /to Fire Resistance$/, CR = /to Cold Resistance$/, LR = /to Lightning Resistance$/, XR = /to Chaos Resistance$/, RAR = /Rarity of Items found/;
  const AS = /increased Attack Speed$/, CS = /increased Cast Speed$/, CC = /Critical Hit Chance/, CD = /Critical (Spell )?Damage Bonus/, SPI = /^# to Spirit$/;
  const HYB = /^#% increased (Armour|Evasion|Energy Shield).*Life$/;
  const spellLv = e => new RegExp(`Level of all ${e}Spell Skills`);
  const P = (n, d, p, s) => ({ name: n, desc: d, p, s });
  const caster = [P('Sorts, tous éléments', 'Niveaux de sorts et critique', [spellLv(''), /^#% more Spell Damage$/, /Extra Lightning/], [CS, CC, CD]),
    ...['Fire', 'Cold', 'Lightning', 'Chaos', 'Physical'].map(e => P(`Sorts ${e}`, `Niveaux de ${e} Spell Skills`, [spellLv(e + ' '), /^#% more Spell Damage$/, new RegExp(['Fire', 'Cold', 'Lightning'].includes(e) ? 'Extra ' + e : 'Extra')], [CS, CC, CD]))];
  const martial = [P('Attaque physique', 'Le plus gros DPS physique', [/^#% increased Physical Damage$/, /^Adds # to # Physical Damage$/, /Physical Damage \/ # to Acc/], [AS, CD, CC]),
    P('Attaque élémentaire', 'Dégâts plats élémentaires', [/^Adds # to # Lightning Damage$/, /^Adds # to # Cold Damage$/, /Elemental Damage with Attacks/], [AS, CC, CD]),
    P('Niveaux de skills', 'Skills d’attaque et vitesse', [/^#% increased Physical Damage$/, /^Adds # to # Physical Damage$/, /Physical Damage \/ # to Acc/], [/Level of all (Projectile|Melee|Trap|Attack) Skills/, AS, CD])];
  const MAP = {
    Wands: caster, Staves: caster,
    Foci: [P('Sorts et Energy Shield', 'Off-hand de caster', [spellLv(''), /^#% more Spell Damage$/, DEF], [CC, CS, CD]), P('Défense', 'Energy Shield et résistances', [DEF, FLAT, LIFE], [FR, LR, XR])],
    Sceptres: [P('Minions', 'Niveaux de minions et Spirit', [/Level of all Minion Skills/, /^#% increased Spirit$/, /Allies in your Presence deal #% increased/], [/Allies.*Attack Speed/, /Allies.*Critical Hit/, /Minions have #% increased maximum Life/]), P('Aura d’alliés', 'Bonus de Presence', [/^#% increased Spirit$/, /Allies.*Attack Lightning/, /Allies.*Attack Physical/], [/Allies.*Attack Speed/, /Allies.*Critical Damage/, /Allies.*Cast Speed/])],
    'Body Armours': [P('Vie et défenses', 'Armure polyvalente', [LIFE, DEF, HYB], [FR, LR, XR]), P('Spirit', 'Auras et minions', [SPI, LIFE, DEF], [FR, CR, XR]), P('Défense maximale', 'La plus haute défense locale', [DEF, FLAT, HYB], [/Deflection|Recharge|Armour also/, FR, XR])],
    Helmets: [P('Vie et résistances', 'Casque polyvalent', [LIFE, DEF, FLAT], [FR, LR, XR]), P('Minions', 'Niveaux de minions', [DEF, LIFE, FLAT], [/Minion Skills/, FR, XR]), P('Critique', 'Chance de critique', [LIFE, DEF, FLAT], [CC, FR, LR]), P('Rareté', 'Magic find', [RAR, LIFE, DEF], [RAR, FR, LR])],
    Gloves: [P('Attaque', 'Vitesse et critique', [/Physical Damage to Attacks/, /Lightning damage to Attacks/, LIFE], [AS, CD, CC]), P('Mêlée ou projectile', 'Niveaux de skills', [LIFE, /Physical Damage to Attacks/, DEF], [/Level of all (Projectile|Melee) Skills/, AS, FR]), P('Vie et résistances', 'Défensif', [LIFE, DEF, FLAT], [FR, LR, XR])],
    Boots: [P('Vitesse et vie', 'Le standard recherché', [/^#% increased Movement Speed$/, LIFE, DEF], [FR, LR, XR]), P('Vitesse et rareté', 'Magic find', [/^#% increased Movement Speed$/, LIFE, DEF], [RAR, FR, CR])],
    shield: [P('Bouclier défensif', 'Vie, blocage, résistances', [LIFE, DEF, /Block chance/], [/all Maximum Elemental/, FR, XR]), P('Défense locale', 'Défenses maximales', [DEF, FLAT, HYB], [FR, LR, XR])],
    Rings: [P('Attaque', 'Trois dégâts plats', [/Physical Damage to Attacks/, /Lightning damage to Attacks/, /Cold damage to Attacks/], [RAR, FR, XR]), P('Vie et résistances', 'Bague défensive', [LIFE, /^# to maximum Mana$/, /^# to Evasion|^# to maximum Energy/], [FR, LR, XR]), P('Sorts', 'Dégâts et Cast Speed', [/increased Lightning Damage/, /^# to maximum Mana$/, LIFE], [CS, LR, XR]), P('Rareté', 'Magic find', [RAR, LIFE, /^# to maximum Mana$/], [RAR, FR, LR])],
    Amulets: [P('Sorts', 'Niveaux de sorts', [/^#% increased Spell Damage$/, /^#% increased maximum Energy Shield$/, /^# to maximum Mana$/], [spellLv(''), CD, CC]), P('Projectiles', 'Niveaux de projectiles', [LIFE, /^#% increased maximum Life$/, /^#% increased Evasion/], [/Projectile Skills/, CD, CC]), P('Mêlée', 'Niveaux de mêlée', [LIFE, /^#% increased maximum Life$/, /^#% increased Armour/], [/Melee Skills/, CD, CC]), P('Minions et Spirit', 'Niveaux de minions', [SPI, LIFE, /^#% increased maximum Energy Shield$/], [/Minion Skills/, /all Elemental Resistances/, /to all Attributes/])],
    Belts: [P('Vie et résistances', 'Ceinture défensive', [LIFE, /Flasks gain/, /^# to Armour/], [FR, LR, XR]), P('Rareté', 'Magic find', [LIFE, /Flasks gain/, /^# to maximum Mana$/], [RAR, FR, LR])],
    Quivers: [P('Arc', 'Dégâts et projectiles', [/Damage with Bow Skills/, /Physical Damage to Attacks/, /Projectile Speed/], [/Projectile Skills/, AS, CD])],
    Jewels: [P('Critique', 'Attaque ou sort', [/increased (Attack|Elemental|Spell) Damage$/, /Penetrates|Magnitude of Ail/], [CD, CC]), P('Vitesse', 'Vitesse et dégâts', [/increased (Projectile|Melee|Spell) Damage$/, /Area of Effect$/], [AS, CS, CD]), P('Energy Shield', 'Défensif', [/maximum Energy Shield$/, /faster start/], [/Recharge Rate/, /Recouped|Stun Threshold/]), P('Minions', 'Dégâts et vitesse', [/Minions deal/, /Minions have #% increased maximum Life/], [/Minions have .*Attack and Cast/, /Minions have .*Critical/])]
  };
  /* Transforme les profils en affixes concrets de la base choisie. */
  function presets(label, group, groups, ilvl, max) {
    const list = MAP[label] || (group === 'weapon' ? martial : MAP.shield), usable = groups.filter(g => g.k === 'n' && g.tiers.some(t => t.l <= ilvl)), out = [], seen = new Set();
    for (const pr of list) {
      const fam = new Set(), take = side => {
        const res = []; const add = g => { if (g && !fam.has(g.f) && res.length < max) { fam.add(g.f); res.push(g); } };
        const first = res.length;
        for (const re of pr[side]) add(usable.find(g => g.s === side && re.test(g.g) && !fam.has(g.f)));
        const found = res.length;
        for (const g of usable.filter(g => g.s === side).sort((a, b) => demand(b) - demand(a))) add(g);
        return [res, found - first];
      };
      const [p, np] = take('p'), [s, ns] = take('s'); if (!np || !ns) continue;
      if (pr.p[0] && !usable.some(g => g.s === 'p' && pr.p[0].test(g.g)) && list.length > 1 && out.length) continue;
      if (/^(Minions|Critique|Rareté|Mêlée ou|Niveaux)/.test(pr.name) && !usable.some(g => g.s === 's' && pr.s[0].test(g.g))) continue;
      const key = [...p, ...s].map(g => g.id).sort().join(); if (seen.has(key)) continue; seen.add(key);
      out.push({ name: pr.name, desc: pr.desc, p, s });
    }
    return out;
  }
  /* Valeur de marché estimée, en Divine Orbs. items : [{group, rank}] (rank 0 = meilleur tier accessible) */
  function appraise(items, profils) {
    const q = r => [1, .85, .65, .45, .25][r] ?? .1;
    let best = 0, bp = null;
    for (const pr of profils.length ? profils : [null]) {
      const ids = pr ? new Set([...pr.p, ...pr.s].map(g => g.id)) : null;
      let v = 0; for (const it of items) { if (!it.group) continue; const d = demand(it.group); v += Math.pow(d, 1.3) * q(it.rank) * (!ids || ids.has(it.group.id) ? 1.12 : .8); }
      if (v >= best) { best = v; bp = pr; }
    }
    return { score: best, profile: bp, div: .006 * Math.pow(10, .76 * best) };
  }
  /* Correction du barème par type d'objet, d'après des prix relevés à la main sur le trade (25/12/2026). */
  const LEVEL = { Boots: .45 };
  const CATALYST = { life: 'Flesh Catalyst', mana: 'Neural Catalyst', defences: 'Carapace Catalyst', physical: "Uul-Netol's Catalyst", fire: "Xoph's Catalyst", cold: "Tul's Catalyst", lightning: "Esh's Catalyst", chaos: "Chayula's Catalyst", attack: 'Reaver Catalyst', caster: 'Sibilant Catalyst', speed: 'Skittering Catalyst', attribute: 'Adaptive Catalyst', minion: 'Necrotic Catalyst' };
  root.PoeDemand = { demand, presets, appraise, LEVEL, CATALYST };
})(typeof self !== 'undefined' ? self : globalThis);
