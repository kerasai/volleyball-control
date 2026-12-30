// The control app: serves the pages, keeps the one true copy of the match, and pushes every change to every screen.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { apply, expire, newGame } from '../shared/rules.js';
import { load, save } from './store.js';
import { connectObs } from './obs.js';
import { MAX_ART, artStore, readBody } from './art.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PAGES = { '/': 'public/phone.html', '/phone': 'public/phone.html', '/setup': 'public/setup.html', '/overlay': 'public/overlay.html' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' };

const defaultRig = () => ({
  // One entry per camera, in controller order. `scene` is the exact OBS scene name.
  cams: [{ label: 'End line', scene: '' }, { label: 'Handheld', scene: '' }, { label: '', scene: '' }, { label: '', scene: '' }, { label: '', scene: '' }],
  // Which keyboard key does what. A keypad paired to the phone just types these keys.
  keys: { cam1: '1', cam2: '2', cam3: '3', cam4: '4', cam5: '5', pointA: 'q', pointB: 'w', timeoutA: 'a', timeoutB: 's' },
  messages: ['Administrative timeout', 'Injury timeout', 'Officials conferring', 'Warmups', 'Match starts soon', 'Thanks for watching'],
});

function updateRig(rig, patch) {
  if (!patch || typeof patch !== 'object') return false;
  const text = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : null);
  if (Array.isArray(patch.cams)) rig.cams = rig.cams.map((c, i) => ({ label: text(patch.cams[i]?.label, 16) ?? c.label, scene: text(patch.cams[i]?.scene, 200) ?? c.scene }));
  for (const k of Object.keys(rig.keys)) if (typeof patch.keys?.[k] === 'string') {
    const key = patch.keys[k].toLowerCase().slice(0, 20);
    if (key) for (const other of Object.keys(rig.keys)) if (rig.keys[other] === key) rig.keys[other] = ''; // one key, one job
    rig.keys[k] = key;
  }
  if (Array.isArray(patch.messages)) rig.messages = patch.messages.map(m => text(m, 60)).filter(Boolean).slice(0, 12);
  return true;
}

export async function startApp({ config, stateFile, artDir = join(dirname(stateFile), 'art'), log = console.log }) {
  const store = artStore(artDir);
  let art = store.list();
  const saved = load(stateFile);
  const fresh = newGame(), rig = { ...defaultRig(), ...saved?.rig };
  const game = saved?.game ? { ...fresh, ...saved.game, setup: { ...fresh.setup, ...saved.game.setup }, match: { ...fresh.match, ...saved.game.match } } : fresh;

  // ---- pages ----
  const http = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x'), path = decodeURIComponentSafe(url.pathname);
    if (path === '/upload' && req.method === 'POST') return upload(req, res, url.searchParams.get('name') || '');
    if (path.startsWith('/art/')) {
      try {
        const file = path.slice(5), body = await store.read(file);
        // The policy stops a script hidden in an SVG from running if someone opens the file directly.
        res.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" }).end(body);
      } catch { res.writeHead(404).end('Not found'); }
      return;
    }
    const file = PAGES[path] || normalize(path).replace(/^[/\\]+/, '');
    const allowed = file.startsWith('public/') || file.startsWith(`shared${sep}`);
    try {
      if (!allowed || !TYPES[extname(file)]) throw 0;
      const body = await readFile(join(ROOT, file));
      res.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }).end(body);
    } catch { res.writeHead(404).end('Not found'); }
  });

  async function upload(req, res, name) {
    const reply = (status, o) => res.writeHead(status, { 'content-type': 'application/json', ...(status === 200 ? {} : { connection: 'close' }) }).end(JSON.stringify(o));
    try {
      if (!pinOk(req.socket.remoteAddress, req.headers['x-pin'])) return reply(401, { error: 'Enter the PIN again, then retry the upload' });
      const id = await store.add(name, await readBody(req, MAX_ART));
      art = store.list(); broadcast();
      reply(200, { id });
    } catch (e) {
      if (!e.status) log(`Could not save the graphic (${e.message})`);
      if (!res.headersSent && !res.destroyed) reply(e.status || 500, { error: e.status ? e.message : 'The Mac could not save that graphic' });
    }
  }

  // ---- live connection to every screen ----
  const wss = new WebSocketServer({ server: http, maxPayload: 64 * 1024 });
  const view = () => { const { past, ...g } = game; return { ...g, undo: past.at(-1)?.label || '' }; };
  const message = () => JSON.stringify({ type: 'state', now: Date.now(), game: view(), rig, art, obs: obs.status });
  const broadcast = () => { const m = message(); for (const c of wss.clients) if (c.role && c.readyState === 1) c.send(m); };
  const changed = () => { save(stateFile, { game, rig }); broadcast(); };
  const obs = connectObs({ url: config.obsUrl, password: config.obsPassword, onChange: () => queueMicrotask(broadcast) });

  const wrong = new Map(); // address -> { count, until }: five wrong PINs means a one minute wait
  const pinOk = (ip, pin) => {
    if (!pin) return false; // a page that has not asked for the PIN yet, not a wrong guess
    const w = wrong.get(ip);
    if (w?.count >= 5 && Date.now() < w.until) return false;
    const a = Buffer.from(String(pin ?? '')), b = Buffer.from(config.pin);
    if (a.length === b.length && timingSafeEqual(a, b)) { wrong.delete(ip); return true; }
    wrong.set(ip, { count: (w && Date.now() < w.until ? w.count : 0) + 1, until: Date.now() + 60_000 });
    return false;
  };

  wss.on('connection', (ws, req) => {
    const say = o => ws.send(JSON.stringify(o));
    ws.on('error', () => {});
    ws.on('message', async raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.do === 'hello') { // the overlay only watches, so it needs no PIN; anything that controls the match does
        if (m.role !== 'overlay' && !pinOk(req.socket.remoteAddress, m.pin)) return say({ type: 'denied' });
        ws.role = m.role === 'overlay' ? 'overlay' : 'control';
        return ws.send(message());
      }
      if (ws.role !== 'control') return;
      if (m.do === 'cam') {
        const cam = rig.cams[m.n - 1];
        try {
          if (!cam?.scene) throw new Error(`Camera ${Number(m.n) || ''} has no OBS scene yet. Choose one on the setup page.`);
          await obs.switchTo(cam.scene);
        } catch (e) { if (ws.readyState === 1) say({ type: 'notice', text: e.message }); }
        return;
      }
      if (m.do === 'rig' ? updateRig(rig, m.patch) : apply(game, m)) changed();
    });
  });

  const ticker = setInterval(() => { if (expire(game)) changed(); }, 100);
  const heartbeat = setInterval(() => { const m = JSON.stringify({ type: 'tick', now: Date.now() }); for (const c of wss.clients) if (c.role && c.readyState === 1) c.send(m); }, 2000);

  await new Promise((ok, fail) => { http.once('error', fail); wss.once('error', fail); http.listen(config.port, ok); });
  log(`Control app is running on port ${http.address().port}`);
  return {
    port: http.address().port, game, obs,
    async stop() { clearInterval(ticker); clearInterval(heartbeat); for (const c of wss.clients) c.terminate(); wss.close(); await obs.stop(); http.closeAllConnections(); await new Promise(r => http.close(r)); },
  };
}
function decodeURIComponentSafe(s) { try { return decodeURIComponent(s); } catch { return '/not-found'; } }
