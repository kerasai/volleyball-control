import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import { startApp } from '../server/app.js';

const config = { port: 0, pin: '123456', obsUrl: 'ws://127.0.0.1:9', obsPassword: '' };
const run = stateFile => startApp({ config, stateFile, log() {} });
const file = () => join(mkdtempSync(join(tmpdir(), 'vc-')), 'state.json');
// A tiny client: `until(test)` resolves with the first message that passes.
const client = async (port, hello) => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`), seen = [], waiting = [];
  ws.on('message', d => { const m = JSON.parse(d), w = waiting.find(w => w.f(m)); if (w) { waiting.splice(waiting.indexOf(w), 1); w.ok(m); } else seen.push(m); });
  await new Promise(r => ws.once('open', r));
  const c = { ws, send: o => ws.send(JSON.stringify(o)), until: f => { const hit = seen.find(f); seen.length = 0; return hit ? Promise.resolve(hit) : new Promise(ok => waiting.push({ f, ok })); } };
  c.send({ do: 'hello', ...hello }); return c;
};

test('a press on the phone reaches the overlay, and the overlay cannot control anything', async () => {
  const app = await run(file());
  const phone = await client(app.port, { pin: '123456' }), overlay = await client(app.port, { role: 'overlay' });
  await phone.until(m => m.type === 'state'); await overlay.until(m => m.type === 'state');
  overlay.send({ do: 'point', k: 'b' }); phone.send({ do: 'point', k: 'a' });
  const m = await overlay.until(m => m.game?.match.a.pts === 1);
  assert.equal(m.game.match.b.pts, 0); assert.equal(JSON.stringify(m).includes('123456'), false, 'the PIN is never sent out');
  await app.stop();
});
test('a wrong PIN is refused, and five wrong ones block guessing', async () => {
  const app = await run(file());
  const c = await client(app.port, { pin: '000000' });
  await c.until(m => m.type === 'denied');
  c.send({ do: 'point', k: 'a' });
  for (let i = 0; i < 4; i++) { c.send({ do: 'hello', pin: '1' }); await c.until(m => m.type === 'denied'); }
  c.send({ do: 'hello', pin: '123456' }); await c.until(m => m.type === 'denied');
  assert.equal(app.game.match.a.pts, 0);
  await app.stop();
});
test('the score, setup and undo history survive a restart', async () => {
  const f = file(), one = await run(f), c = await client(one.port, { pin: '123456' });
  c.send({ do: 'point', k: 'b' }); c.send({ do: 'setup', patch: { teams: { b: { full: 'Summit' } } } });
  await c.until(m => m.game?.setup.teams.b.full === 'Summit'); await one.stop();
  const two = await run(f), d = await client(two.port, { pin: '123456' });
  const m = await d.until(m => m.type === 'state');
  assert.equal(m.game.match.b.pts, 1); assert.equal(m.game.undo, 'point, VIS');
  await two.stop();
});
test('a damaged save file does not stop the app', async () => {
  const f = file(); writeFileSync(f, '{"game":'); const app = await run(f);
  assert.equal(app.game.match.a.pts, 0); await app.stop();
});
test('private files are not served', async () => {
  const app = await run(file());
  const get = p => fetch(`http://127.0.0.1:${app.port}${p}`).then(r => r.status);
  assert.equal(await get('/phone'), 200); assert.equal(await get('/shared/rules.js'), 200);
  for (const p of ['/config.json', '/data/state.json', '/server/app.js', '/public/..%2fconfig.json', '/public/%2e%2e/config.json', '/%']) assert.notEqual(await get(p), 200, p);
  await app.stop();
});
test('graphics can be uploaded with the PIN, and earlier ones stay available', async () => {
  const f = file(), app = await run(f), base = `http://127.0.0.1:${app.port}`;
  const up = (name, body, pin = '123456') => fetch(`${base}/upload?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { 'x-pin': pin }, body }).then(async r => [r.status, (await r.json()).id]);
  const svg = n => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}"/>`;
  assert.equal((await up('Club.svg', svg(1), ''))[0], 401);
  assert.deepEqual(await up('My Club!.svg', svg(1)), [200, 'file:my-club.svg']);
  assert.deepEqual(await up('My Club!.svg', svg(2)), [200, 'file:my-club-2.svg'], 'same name, new picture: both are kept');
  assert.deepEqual(await up('Copy.svg', svg(1)), [200, 'file:my-club.svg'], 'same picture: no duplicate');
  assert.equal((await up('page.svg', '<html></html>'))[0], 415);
  assert.equal((await up('big.svg', svg(1) + ' '.repeat(5 * 1024 * 1024)).catch(() => [413]))[0], 413);
  const r = await fetch(`${base}/art/my-club.svg`);
  assert.equal(r.headers.get('content-type'), 'image/svg+xml'); assert.match(r.headers.get('content-security-policy'), /sandbox/); assert.equal(await r.text(), svg(1));
  assert.equal((await fetch(`${base}/art/..%2fstate.json`)).status, 404);
  await app.stop();
  const again = await run(f), c = await client(again.port, { pin: '123456' }), m = await c.until(m => m.type === 'state');
  assert.deepEqual(m.art.map(a => a.name), ['My club 2', 'My club']);
  await again.stop();
});
