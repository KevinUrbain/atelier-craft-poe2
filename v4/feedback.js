/* Retours des utilisateurs, par GitHub (issue préremplie) ou par Google Form (sans compte, réglé dans data/feedback.json).
   .github/workflows/retours.yml recopie ensuite les deux dans retours/retours.txt. Aucune clé ni donnée n'est stockée ici. */
(function (root) {
  'use strict';
  const VERSION = '4.0', REPO = 'https://github.com/KevinUrbain/atelier-craft-poe2', MAXURL = 7500;
  const F = root.PoeFeedback = { VERSION, context: () => ({ text: '', link: '' }) };   // chaque page fournit son contexte
  const box = document.getElementById('retour'); if (!box) return;
  document.querySelectorAll('[data-version]').forEach(e => e.textContent = VERSION);
  box.innerHTML = `<div class="wrap"><h2>Signaler un problème ou proposer une idée</h2>
  <p class="lead">Décris un bug, un calcul incohérent ou une idée. Ton retour sera lu pour améliorer l’outil.</p>
  <form id="fb" class="fb"><label>Type<select id="fb-type"><option>Bug</option><option>Incohérence</option><option>Idée</option><option>Autre</option></select></label>
  <label>Description<textarea id="fb-text" rows="6" required minlength="10" maxlength="2000" placeholder="Ce que tu as fait, ce que l’app affiche, et ce que tu attendais"></textarea></label>
  <label class="check"><input type="checkbox" id="fb-ctx" checked>Joindre l’objet affiché, pour pouvoir refaire le calcul</label>
  <p class="dim" id="fb-how">L’envoi se termine sur GitHub avec un compte gratuit. Ton message et ton pseudo GitHub y seront publics : n’écris rien de personnel. Sans compte, copie le texte et envoie-le à la personne qui t’a partagé l’outil.</p>
  <div class="outs"><button class="main" id="fb-google" value="google" hidden>Envoyer sans compte</button><button class="main" id="fb-github" value="github">Envoyer avec GitHub</button><button type="button" id="fb-copy">Copier le texte</button></div><p id="fb-msg" role="status"></p></form></div>`;
  const $ = i => document.getElementById(i), form = $('fb');
  function body(withLink) {
    const c = $('fb-ctx').checked ? F.context() : null;
    return `Type : ${$('fb-type').value}\nVersion : ${VERSION}\n\nDescription :\n${$('fb-text').value.trim()}${c?.text ? `\n\nContexte :\n${c.text}${withLink && c.link ? `\nLien : ${c.link}` : ''}` : ''}`;
  }
  const title = () => { const t = $('fb-text').value.trim().replace(/\s+/g, ' '); return `[Retour] ${$('fb-type').value} : ${t.length > 60 ? t.slice(0, 57) + '…' : t}`; };
  form.addEventListener('submit', e => {
    e.preventDefault(); const google = G && e.submitter?.value === 'google', url = b => google ? `${G.form}?usp=pp_url&${G.entry}=${encodeURIComponent(b)}` : `${REPO}/issues/new?title=${encodeURIComponent(title())}&body=${encodeURIComponent(b)}`;
    let u = url(body(true)); if (u.length > MAXURL) u = url(body(false));   // le lien de l'objet est retiré s'il rend l'adresse trop longue
    if (u.length > MAXURL) { $('fb-msg').textContent = 'Ton texte est trop long pour être transmis d’un coup. Raccourcis-le un peu.'; return; }
    window.open(u, '_blank', 'noopener'); $('fb-msg').textContent = google ? 'Un formulaire Google s’ouvre dans un nouvel onglet, déjà rempli. Appuie sur « Envoyer » pour terminer.' : 'GitHub s’ouvre dans un nouvel onglet. Appuie sur « Create » ou « Submit new issue » pour envoyer ton retour.';
  });
  let G = null;
  fetch('../v3/data/feedback.json', { cache: 'no-cache' }).then(r => r.json()).then(c => {
    if (!/^https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/viewform$/.test(c.form) || !/^entry\.\d+$/.test(c.entry)) return;
    G = c; $('fb-google').hidden = false; $('fb-github').classList.remove('main');
    $('fb-how').textContent = 'Les deux envois ouvrent une page déjà remplie, où il reste à confirmer. Le formulaire Google ne demande pas de compte. GitHub en demande un, et ton pseudo y sera visible. Dans les deux cas, ton message sera public : n’écris rien de personnel.';
  }).catch(() => { });   // sans ce réglage, seul GitHub est proposé
  $('fb-copy').addEventListener('click', async () => {
    if (!form.reportValidity()) return; const t = body(true);
    try { await navigator.clipboard.writeText(t); $('fb-msg').textContent = 'Texte copié.'; } catch { $('fb-msg').innerHTML = '<label>Copie ce texte<textarea rows="6" readonly></textarea></label>'; $('fb-msg').querySelector('textarea').value = t; }
  });
})(typeof self !== 'undefined' ? self : globalThis);
