/* Editor Lab, reserved area. Everything listed here is encrypted (AES-256-GCM); the password is the key and is never sent anywhere.
 * vault.json: {salt, iter, wrap, list}. wrap = the area's random key under PBKDF2(password); list and the .bin files are under that key. */
(() => {
  'use strict';
  const EN = document.documentElement.lang === 'en', BASE = document.currentScript.src.replace(/[^/]*$/, '');
  const T = EN ? { wrong: 'Wrong password.', wait: 'Opening…', open: 'Open editor online', load: 'Decrypting…', empty: 'Nothing here yet.', fail: 'Could not load the file. Check the connection and try again.', old: 'This browser cannot open the reserved area. Use an up-to-date Chrome or Edge.' }
    : { wrong: 'Password errata.', wait: 'Apro…', open: 'Apri editor online', load: 'Decifro…', empty: 'Ancora niente qui.', fail: 'Non riesco a caricare il file. Controlla la connessione e riprova.', old: 'Questo browser non può aprire l’area riservata. Usa Chrome o Edge aggiornato.' };
  const $ = id => document.getElementById(id), LOCAL = window.AREA_LOCAL;
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const b64 = u => btoa(String.fromCharCode(...u));
  const store = { get() { try { return sessionStorage.getItem('area.key'); } catch (_) { return null; } },
    set(v) { try { v ? sessionStorage.setItem('area.key', v) : sessionStorage.removeItem('area.key'); return true; } catch (_) { return false; } } };
  const say = t => { $('msg').textContent = t || ''; };
  let vault, key;

  const dec = (k, u) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, k, u.subarray(12));
  async function raw(name) {
    if (LOCAL) return un64(LOCAL[name]);
    const r = await fetch(BASE + name, { cache: name === 'vault.json' ? 'no-cache' : 'default' });
    if (!r.ok) throw new Error('net');
    return new Uint8Array(await r.arrayBuffer());
  }
  async function file(id) {
    const z = await dec(key, await raw(id + '.bin'));
    return new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const useKey = async u => { key = await crypto.subtle.importKey('raw', u, 'AES-GCM', false, ['decrypt']); };
  const list = async () => JSON.parse(new TextDecoder().decode(await dec(key, un64(vault.list))));

  async function unlock(pw) {
    const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(vault.salt), iterations: vault.iter }, m, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const u = new Uint8Array(await dec(k, un64(vault.wrap)));
    await useKey(u);
    store.set(b64(u));
  }
  async function run(id) {                       /* the page becomes the editor, at this same address */
    const html = new TextDecoder().decode(await file(id));
    document.open(); document.write(html); document.close();
  }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function show(items) {
    const g = $('items'); g.textContent = '';
    $('lock').hidden = true; $('open').hidden = false; say('');
    if (!items.length) g.append(el('p', '', T.empty));
    for (const p of items) {
      const t = EN ? p.en : p.it, a = el('article', 'featured'), l = el('div', 'links');
      a.append(el('p', 'badge', t.badge), el('h2', '', p.title), el('p', '', t.text), l);
      const ed = EN && p.editorEn || p.editor;
      if (ed) {
        const o = el('a', 'primary', T.open); o.href = '?p=' + ed;
        o.onclick = ev => { if (store.get()) return; ev.preventDefault(); say(T.load); run(ed).catch(() => say(T.fail)); };
        l.append(o);
      }
      for (const f of p.files) {
        if (f.lang && f.lang !== document.documentElement.lang) continue;
        const b = el('a', '', EN ? f.en : f.it); b.href = '#'; b.setAttribute('role', 'button');
        b.onclick = async ev => {
          ev.preventDefault(); say(T.load);
          try {
            const u = URL.createObjectURL(new Blob([await file(f.id)], { type: 'application/octet-stream' })), d = el('a');
            d.href = u; d.download = f.name; document.body.append(d); d.click(); d.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); say('');
          } catch (_) { say(T.fail); }
        };
        l.append(b);
      }
      g.append(a);
    }
  }
  async function start() {
    if (!window.crypto || !crypto.subtle || !window.DecompressionStream) { say(T.old); return; }
    try { vault = JSON.parse(new TextDecoder().decode(await raw('vault.json'))); } catch (_) { say(T.fail); return; }
    const saved = store.get(), id = new URLSearchParams(location.search).get('p');
    if (saved) {
      try {
        await useKey(un64(saved)); const items = await list();
        if (id && items.some(p => p.editor === id || p.editorEn === id)) { say(T.load); try { await run(id); return; } catch (_) { show(items); say(T.fail); return; } }
        show(items); return;
      } catch (_) { store.set(null); }
    }
    $('lock').hidden = false; $('pw').focus();
    $('lock').onsubmit = async ev => {
      ev.preventDefault(); $('go').disabled = true; say(T.wait);
      try { await unlock($('pw').value.trim()); $('pw').value = ''; show(await list()); }
      catch (_) { say(T.wrong); $('pw').select(); }
      $('go').disabled = false;
    };
    $('see').onchange = () => { $('pw').type = $('see').checked ? 'text' : 'password'; };
  }
  $('exit').onclick = ev => { ev.preventDefault(); store.set(null); location.replace(LOCAL ? location.pathname : '../'); };   /* locked, and back to Editor Lab */
  start();
})();
