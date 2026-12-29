/* Transformer 3D — guarda no aparelho o modelo que já treinou (IndexedDB), para a próxima visita abrir sem esperar.
   Tudo aqui pode faltar (janela anônima, espaço cheio, navegador antigo): nesse caso o site treina de novo, como sempre fez.
   Cada modelo salvo leva uma `digital`: o resultado do primeiro passo do treino. Se a rede, os dados ou as contas mudarem numa
   versão nova do site, a digital muda, e o que estava salvo é ignorado. Ninguém precisa lembrar de trocar um número de versão. */
(function () {
  'use strict';
  const ESPERA = 1500; let banco = null;
  const limite = p => new Promise(ok => { const t = setTimeout(() => ok(null), ESPERA); p.then(v => { clearTimeout(t); ok(v); }, () => { clearTimeout(t); ok(null); }); });
  const abre = () => banco || (banco = new Promise((ok, no) => { const q = indexedDB.open('transformer-3d', 1); q.onupgradeneeded = () => q.result.createObjectStore('modelos'); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error); }));
  const pede = (modo, f) => limite(Promise.resolve().then(abre).then(b => new Promise((ok, no) => { const t = b.transaction('modelos', modo), q = f(t.objectStore('modelos')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); })));
  // FNV-1a sobre os bits dos números: qualquer casa decimal diferente muda a digital
  function digital(...partes) { let h = 2166136261; partes.forEach(p => { const b = typeof p === 'string' ? new TextEncoder().encode(p) : new Uint8Array(Float64Array.from([].concat(p.length == null ? [p] : Array.from(p))).buffer); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); }); return (h >>> 0).toString(36); }
  W.guarda = {
    digital,
    le: (id, dig) => pede('readonly', s => s.get(id)).then(v => (v && v.digital === dig ? v.dado : null)),
    poe: (id, dig, dado) => pede('readwrite', s => s.put({ digital: dig, dado }, id)),
    tira: id => pede('readwrite', s => s.delete(id)),
  };
  // passa a vez ao navegador (desenho, toques) e volta em seguida. O setTimeout espera pelo menos 4 ms a cada volta, tempo jogado fora no treino.
  const canal = new MessageChannel(), fila = []; canal.port1.onmessage = () => { const f = fila.shift(); if (f) f(); };
  W.jaVolto = f => { fila.push(f); canal.port2.postMessage(0); };
})();
