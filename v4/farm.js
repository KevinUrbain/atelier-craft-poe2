/* Onglet Farming : affiche farm-data.js. Aucun calcul de craft ici. */
(function () {
  const F = PoeFarm, $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const M = new Map(F.MECA.map(m => [m.id, m])), nf = (n, d) => n.toLocaleString('fr-FR', { maximumFractionDigits: d });
  const pill = (id, link) => { const m = M.get(id), a = `class="pill k-${m.col}"`; return link ? `<a ${a} href="#m-${id}">${esc(m.n)}</a>` : `<span ${a}>${esc(m.n)}</span>`; };
  const list = (l, tag = 'ul') => `<${tag}>${l.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>`, src = l => `<p class="dim from">Source : ${l.map(k => `<a href="${F.SRC[k][1]}" target="_blank" rel="noopener">${esc(F.SRC[k][0])}</a>`).join(', ')}.</p>`;
  const NODE = new Map([...F.ATLAS.flatMap(g => g.l.map(n => [n[0], n])), ...F.BIOMES.map(b => [b[1], [b[1], 'd', b[2] + ' en zone ' + b[0] + '.']]), ...F.BIOMES.map(b => [b[0] + ' Mastery', [0, 'm', `Choix : ${b[3].split(' : ')[1]}.`]])]);
  const nodes = l => `<ul class="nodes">${l.map(n => { const x = NODE.get(n); return `<li><b>${esc(n)}</b>${x ? ` <span class="dim">${esc(x[2])}</span>` : ''}</li>`; }).join('')}</ul>`;
  const chips = l => `<p class="chips">${l.map(n => `<span class="chip">${PoeDescribe.name(n)}</span>`).join('')}</p>`;
  const EFFECT = new Map(Object.values(F.MAITRES).flatMap(m => m.rang.flat())), passives = l => `<ol class="pass">${l.map(p => `<li><b>${esc(p)}</b> <span class="dim">${esc(EFFECT.get(p))}</span></li>`).join('')}</ol>`;
  let price = null;
  const money = d => d >= 1 ? `${nf(d, d < 10 ? 1 : 0)} div` : d * price.rates.chaos >= 1 ? `${nf(d * price.rates.chaos, 0)} chaos` : `${nf(d * price.rates.exalted, 1)} ex`;
  const drops = l => l && l.length ? `<h4>À surveiller dans le loot</h4><p class="chips">${l.map(n => `<span class="chip">${PoeDescribe.name(n)}${price && price.prices[n] && n !== 'Divine Orb' ? ` <b>${money(price.prices[n])}</b>` : ''}</span>`).join('')}</p>` : '';

  function mechanics() {
    $('meca').innerHTML = F.MECA.map(m => {
      const duo = F.DUOS.filter(d => d[0] === m.id || d[1] === m.id).map(d => d[0] === m.id ? d[1] : d[0]);
      return `<details class="fold k-${m.col}" id="m-${m.id}"><summary><b>${esc(m.n)}</b><small>${esc(m.type)}</small></summary><div class="in"><p>${esc(m.quoi)}</p><h4>Comment la jouer</h4>${list(m.faire, 'ol')}<h4>Ce que ça rapporte</h4><p>${esc(m.gain)}</p>${drops(m.drops)}${m.tab ? `<h4>Mods de tablette à chercher</h4><ul class="nodes">${m.tab.map(t => `<li><b>${esc(t[0])}</b> <span class="dim">${esc(t[1])}</span></li>`).join('')}</ul>` : ''}${m.noeuds ? `<h4>Nœuds à prendre</h4>${chips(m.noeuds)}` : ''}${duo.length ? `<h4>Va bien avec</h4><p class="chips">${[...new Set(duo)].map(i => pill(i, 1)).join('')}</p>` : ''}${src(m.src)}</div></details>`;
    }).join('');
  }
  function plans() {
    const l = [...F.PLANS].sort((a, b) => (b.gain || 0) - (a.gain || 0));
    $('planlist').innerHTML = l.map(p => {
      const m = F.MAITRES[p.master[0]];
      return `<details class="fold plan" id="p-${p.id}"><summary><b>${esc(p.n)}</b><span class="chance ${p.gain ? 'good' : 'none'}">${p.gain ? `${nf(p.gain, 1)} div<small>par heure</small>` : 'Non mesuré<small>en 1.0</small>'}</span><small>${esc(p.pour)}</small></summary><div class="in">
      <p class="chips">${p.avec.map(i => pill(i, 1)).join('')}</p><p>${esc(p.why)}</p>
      <dl class="meta"><div><dt>Niveau</dt><dd>${esc(p.diff)}</dd></div><div><dt>Coût</dt><dd>${esc(p.cout)}</dd></div><div><dt>Essai</dt><dd>${p.gain ? p.runs ? `${p.runs} maps` : 'Nombre de maps non donné' : 'Aucun en 1.0'}</dd></div></dl>
      <div class="cols"><div><h4>Tablettes</h4>${list(p.tabs)}<h4>Mods à avoir dessus</h4>${list(p.mods)}<h4>Waystone</h4>${list(p.way)}<h4>Où jouer</h4><p>${esc(p.lieu)}</p>${p.ordre ? `<h4>Dans quel ordre</h4>${list(p.ordre, 'ol')}` : ''}${p.budget ? `<h4>Autre version</h4><p>${esc(p.budget)}</p>` : ''}</div>
      <div><h4>Maître : ${esc(m.n)}</h4>${passives(p.master[1])}${p.master[2] ? `<p class="dim">${esc(p.master[2])}</p>` : ''}<h4>Arbre d’atlas principal</h4>${nodes(p.core)}${p.ligue.length ? `<h4>Arbre de la mécanique</h4>${chips(p.ligue)}` : ''}</div></div>
      ${drops(p.drops)}${src(p.src)}</div></details>`;
    }).join('');
  }
  function duos() {
    const id = $('duo').value, l = F.DUOS.filter(d => !id || d[0] === id || d[1] === id);
    $('duolist').innerHTML = l.map(d => { const [a, b] = d[1] === id ? [d[1], d[0]] : d; return `<li><p class="chips">${pill(a, 1)}<span aria-hidden="true">+</span>${pill(b, 1)}</p><b>${esc(d[2])}</b><p>${esc(d[3])}</p></li>`; }).join('') || '<li>Aucune association directe connue. Mise sur les stats de map.</li>';
  }
  function stats() {
    $('slots').innerHTML = '<div class="facts"><div><b>1</b><span>tablette avec 0 à 2 modificateurs</span></div><div><b>2</b><span>tablettes avec 3 à 5 modificateurs</span></div><div><b>3</b><span>tablettes avec 6 modificateurs ou plus</span></div><div><b>+1</b><span>en ville, avec History of the Precursors</span></div></div><p>Plus une Waystone a de modificateurs, moins elle laisse de vies. À 6, une mort termine la map, sauf avec Stitch the Flesh de Doryani.</p>';
    const row = l => `<ul class="nodes">${l.map(x => `<li><b>${x[1]} %</b> ${esc(x[0])}${x[2] !== x[1] ? ` <span class="dim">et ${x[2]} % de Waystones</span>` : ''}</li>`).join('')}</ul>`;
    $('statlist').innerHTML = F.STATS.map(s => `<details class="fold"><summary><b>${s.n}</b><small>${esc(s.cible)}</small></summary><div class="in"><p>${esc(s.role)}</p><p><b>Repère :</b> ${esc(s.cible)}. Maximum avec 6 mods : environ ${s.max} %. ${s.src ? `Le seuil bas vient d’un <a href="${F.SRC[s.src][1]}" target="_blank" rel="noopener">guide</a>.` : 'Ce repère est mon estimation, d’après les mods possibles.'}</p><div class="cols"><div><h4>Préfixes</h4>${row(s.p)}</div><div><h4>Suffixes</h4>${row(s.s)}</div></div></div></details>`).join('');
    const N = Object.fromEntries(F.STATS.map(s => [s.id, s.n])); $('prio').innerHTML = F.PRIO.map(p => `<li><b>${esc(p[0])}</b><span>${p[1].map(k => N[k]).join(', puis ')}</span></li>`).join('');
    $('pretab').innerHTML = [['Challenger’s', '10 à 15 % d’Effectiveness'], ['Collector’s', '8 à 12 % de rareté'], ['Brimming', '25 à 35 % de Rare Monsters'], ['Abounding', '15 à 20 % de Monster Rarity'], ['Breeding', '5 à 7 % de Pack Size'], ['of the Cartographer (suffixe)', '30 à 40 % de Waystones']].map(x => `<li><b>${x[0]}</b><p>${x[1]}</p></li>`).join('');
  }
  function advice() {
    const c = F.CAS[$('cas').value], m = F.MAITRES[c.m];
    $('casout').innerHTML = `<div class="panel"><p class="verdict good">Prends ${esc(m.n)}</p>${passives(c.p)}<p>${esc(c.w)}</p>${c.alt ? `<p><b>Autre option, ${esc(F.MAITRES[c.alt[0]].n)} :</b> ${esc(c.alt[1])}</p>` : ''}${c.t ? '' : '<p class="dim">Conseil déduit des effets des passifs. Il n’a pas été mesuré en jeu.</p>'}</div>`;
  }
  function boards() {
    $('boards').innerHTML = Object.values(F.MAITRES).map(m => `<details class="fold k-${m.col}"><summary><b>${esc(m.titre)}</b><small>${esc(m.fort)}</small></summary><div class="in"><p><b>Pour débloquer ses points :</b> ${esc(m.acces)}</p>${m.rang.map((r, i) => `<h4>Rangée ${i + 1}</h4><ul class="nodes">${r.map(p => `<li><b>${esc(p[0])}</b> <span class="dim">${esc(p[1])}</span></li>`).join('')}</ul>`).join('')}</div></details>`).join('');
  }
  function atlas() {
    $('tree').innerHTML = F.ATLAS.map((g, i) => `<details class="fold"${i ? '' : ' open'}><summary><b>${esc(g.n)}</b><small>${g.l.length} nœuds</small></summary><div class="in"><ul class="nodes gate">${g.l.map(n => `<li><b>${esc(n[0])}</b> <span>${esc(n[2])}</span><small>${esc(F.ACCES[n[1]])}</small></li>`).join('')}</ul></div></details>`).join('');
    $('biomes').innerHTML = F.BIOMES.map(b => `<li><b>${esc(b[0])}</b><p>${esc(b[1])} : ${esc(b[2])}.</p><p class="dim">${esc(b[3])}.</p></li>`).join('');
  }
  $('maj').textContent = `Ligue Conquerors of Wraeclast, version ${F.PATCH} du jeu. Informations relevées le ${F.MAJ}.`;
  $('duo').innerHTML = '<option value="">Toutes les associations</option>' + F.MECA.filter(m => F.DUOS.some(d => d[0] === m.id || d[1] === m.id)).map(m => `<option value="${m.id}">${esc(m.n)}</option>`).join('');
  $('duo').value = 'azmeri'; $('duo').addEventListener('change', duos);
  $('cas').innerHTML = F.CAS.map((c, i) => `<option value="${i}">${esc(c.n)}</option>`).join(''); $('cas').addEventListener('change', advice);
  $('srcs').innerHTML = Object.values(F.SRC).map(s => `<li><a href="${s[1]}" target="_blank" rel="noopener">${esc(s[0])}</a></li>`).join('');
  mechanics(); plans(); duos(); stats(); advice(); boards(); atlas();
  /* Un lien vers une mécanique ou un combo l'ouvre aussi. */
  const open = () => { const d = /^#[mp]-/.test(location.hash) && document.getElementById(location.hash.slice(1)); if (d) { d.open = true; d.scrollIntoView(); } };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#m-"]'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); open(); } });
  addEventListener('hashchange', open); open();
  // prix du jour : la page reste complète sans eux
  fetch('../data/prices.json').then(r => r.json()).then(p => { price = p; const on = [...document.querySelectorAll('#meca details[open],#planlist details[open]')].map(d => d.id); mechanics(); plans(); on.forEach(i => $(i).open = true); }).catch(() => { });
  PoeFeedback.context = () => ({ text: `Page : Farming\nOuvert : ${[...document.querySelectorAll('#meca details[open]>summary>b,#planlist details[open]>summary>b')].map(b => b.textContent).join(' ; ') || 'rien'}`, link: location.href.split('#')[0] });
})();
