// The reserved area's encrypted files. The password comes from the environment, never from a file here:
//   AREA_PW=... node tools/riservata.mjs init | list | put project.json | remove TITLE | passwd (new one in AREA_NEW)
// project.json (keep it OUT of this repository): {title, it:{badge,text}, en:{badge,text}, editor:PATH, editorEn?:PATH, files:[{path,name,it,en,lang?}]}
// `put` replaces the project of the same title. File names in riservata/ are random and say nothing.
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import crypto from 'crypto';
const DIR = path.join(import.meta.dirname, '../riservata'), V = path.join(DIR, 'vault.json'), ITER = 2000000;
const enc = (k, d) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k, iv); return Buffer.concat([iv, c.update(d), c.final(), c.getAuthTag()]); };
const dec = (k, b) => { const c = crypto.createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); c.setAuthTag(b.subarray(-16)); return Buffer.concat([c.update(b.subarray(12, -16)), c.final()]); };
const kdf = (pw, salt, iter) => crypto.pbkdf2Sync(pw, salt, iter, 32, 'sha256');
const need = n => process.env[n] || (console.error(`${n} is not set`), process.exit(1));
const pw = need('AREA_PW'), [, , cmd, arg] = process.argv;
let key, items;
function save(p, rekey) {
  const old = rekey ? null : JSON.parse(fs.readFileSync(V)), salt = rekey ? crypto.randomBytes(16) : Buffer.from(old.salt, 'base64');
  const wrap = rekey ? enc(kdf(p, salt, ITER), key).toString('base64') : old.wrap;
  fs.writeFileSync(V, JSON.stringify({ v: 1, salt: salt.toString('base64'), iter: rekey ? ITER : old.iter, wrap, list: enc(key, JSON.stringify(items)).toString('base64') }) + '\n');
}
const bin = id => path.join(DIR, id + '.bin');
const add = data => { const id = crypto.randomBytes(8).toString('hex'); fs.writeFileSync(bin(id), enc(key, zlib.gzipSync(data, { level: 9 }))); return id; };
const ids = p => [p.editor, p.editorEn, ...p.files.map(f => f.id)].filter(Boolean);
if (cmd === 'init') {
  if (fs.existsSync(V)) { console.error('already there'); process.exit(1); }
  key = crypto.randomBytes(32); items = []; save(pw, true); process.exit(0);
}
const v = JSON.parse(fs.readFileSync(V));
try { key = dec(kdf(pw, Buffer.from(v.salt, 'base64'), v.iter), Buffer.from(v.wrap, 'base64')); } catch { console.error('wrong password'); process.exit(1); }
items = JSON.parse(dec(key, Buffer.from(v.list, 'base64')));
if (cmd === 'put') {
  const p = JSON.parse(fs.readFileSync(arg)), at = items.findIndex(x => x.title === p.title);
  const n = { title: p.title, it: p.it, en: p.en, editor: p.editor && add(fs.readFileSync(p.editor)), editorEn: p.editorEn && add(fs.readFileSync(p.editorEn)), files: p.files.map(({ path: f, ...r }) => ({ ...r, id: add(fs.readFileSync(f)) })) };
  if (at >= 0) { ids(items[at]).forEach(i => fs.rmSync(bin(i), { force: true })); items[at] = n; } else items.push(n);
  save();
} else if (cmd === 'remove') {
  items.filter(x => x.title === arg).forEach(p => ids(p).forEach(i => fs.rmSync(bin(i), { force: true })));
  items = items.filter(x => x.title !== arg); save();
} else if (cmd === 'passwd') {                  // a new key too: every file is encrypted again
  const np = need('AREA_NEW'), all = items.flatMap(ids).map(i => [i, dec(key, fs.readFileSync(bin(i)))]);
  key = crypto.randomBytes(32); all.forEach(([i, d]) => fs.writeFileSync(bin(i), enc(key, d))); save(np, true);
}
for (const p of items) console.log(p.title, '|', p.it.badge, '|', p.files.map(f => f.name).join(', '));
