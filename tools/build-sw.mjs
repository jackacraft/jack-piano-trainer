// Writes sw.js: the list of files kept for offline use, and a version made from their contents. Run `npm run build` after any change.
import fs from 'node:fs'; import path from 'node:path'; import {createHash} from 'node:crypto'; import {fileURLToPath} from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), hash = createHash('sha256'), files = ['index.html', 'manifest.webmanifest'];
const walk = d => { for (const f of fs.readdirSync(path.join(root, d)).sort()) { const p = d + '/' + f; if (fs.statSync(path.join(root, p)).isDirectory()) walk(p); else if (/\.(js|css|json|woff2|mp3|svg|png)$/.test(f)) files.push(p); } };
['css', 'js', 'fonts', 'icons', 'pieces', 'sounds', 'vendor'].forEach(walk); for (const f of files) hash.update(f).update(fs.readFileSync(path.join(root, f)));
const out = `// Made by tools/build-sw.mjs. Do not edit by hand.
const VERSION = 'piano-trainer-${hash.digest('hex').slice(0, 12)}';
const FILES = ${JSON.stringify(['./', ...files])};
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('piano-trainer-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request))); });
`;
if (process.argv.includes('--check')) { if (fs.readFileSync(path.join(root, 'sw.js'), 'utf8') !== out) { console.error('sw.js is out of date: run npm run build'); process.exit(1); } } else fs.writeFileSync(path.join(root, 'sw.js'), out), console.log(files.length + ' files');
