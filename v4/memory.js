/* Mémoire du navigateur, partagée par les deux pages : recherches récentes et sauvegarde dans un fichier.
   Rien n'est envoyé : tout reste dans localStorage. */
(function (root) {
  'use strict';
  const KEY = 'atelier-poe2-v4-recents', OLD = 'atelier-poe2-v3-recents', MAX = 15, MAXPIN = 50;
  const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY)) || { bases: JSON.parse(localStorage.getItem(OLD))?.bases };   // première ouverture : bases testées en version 3
 return { craft: Array.isArray(o.craft) ? o.craft : [], bases: Array.isArray(o.bases) ? o.bases : [] }; } catch { return { craft: [], bases: [] }; } };
  let safe = false;
  /* Écrit une valeur ; renvoie false si le navigateur refuse (navigation privée, espace plein). */
  function put(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { return false; }
    if (!safe) { safe = true; try { navigator.storage?.persist?.().catch(() => { }); } catch { } }   // demande au navigateur de ne pas effacer ces données tout seul
    return true;
  }
  /* Les plus récentes d'abord ; celles que l'utilisateur garde ne sont jamais poussées dehors par les autres. */
  const trim = l => { const s = [...l].sort((a, b) => b.ts - a.ts), pin = s.filter(x => x.pin).slice(0, MAXPIN), free = s.filter(x => !x.pin).slice(0, MAX); return s.filter(x => pin.includes(x) || free.includes(x)); };
  const list = kind => trim(read()[kind]);
  const write = (kind, l) => put(KEY, { ...read(), [kind]: trim(l) });
  /* id : entrée en cours, mise à jour tant que la recherche porte sur la même base. key : deux recherches identiques n'en font qu'une. */
  function remember(kind, id, entry) {
    const l = read()[kind], old = l.find(x => x.key === entry.key) || l.find(x => x.id === id && !x.pin), e = { ...entry, id: old?.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ts: Date.now(), ...(old?.pin ? { pin: 1 } : {}) };
    write(kind, [...l.filter(x => x !== old && x.key !== e.key), e]); return e.id;
  }
  const forget = (kind, id) => write(kind, read()[kind].filter(x => x.id !== id));
  const clear = kind => write(kind, read()[kind].filter(x => x.pin));
  const pin = (kind, id) => write(kind, read()[kind].map(x => x.id === id ? { ...x, pin: x.pin ? 0 : 1 } : x));
  const ago = ts => { const m = Math.max(0, Math.round((Date.now() - ts) / 6e4)); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `le ${new Date(ts).toLocaleDateString('fr-FR')}`; };
  function download(name, text) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  }
  root.PoeMemory = { put, list, write, remember, forget, clear, pin, ago, download };
})(typeof self !== 'undefined' ? self : globalThis);
