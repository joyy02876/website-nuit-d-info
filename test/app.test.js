import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createApp } from '../src/server.js';
import { visibleWidth } from '../src/text.js';

const ANSI = /\u001b\[[0-9;]*m/g;
const strip = (s) => s.replace(ANSI, '');

let server, base;
test.before(async () => {
  server = createApp(openDb(':memory:'), { CHALLENGE_REEF_URL: 'https://example.org/reef' });
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const curl = (p, o = {}) => fetch(base + p, { ...o, headers: { 'User-Agent': 'curl/8.5.0', Accept: '*/*', ...(o.headers || {}) } });
const browser = (p) => fetch(base + p, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'text/html,application/xhtml+xml' } });

test('root: curl gets colored plain text with name, description and commands', async () => {
  const r = await curl('/');
  assert.equal(r.headers.get('content-type'), 'text/plain; charset=utf-8');
  const raw = await r.text();
  assert.ok(raw.includes('\u001b['), 'terminal output is colored by default');
  const t = strip(raw);
  assert.match(t, /SURFRIDER 2046/); assert.match(t, /\/help/); assert.match(t, /POST \/sessions/);
  assert.ok(!t.includes('<html'));
  assert.ok(!(await (await curl('/?color=0')).text()).includes('\u001b['));
});
test('root: browser gets HTML', async () => {
  const r = await browser('/');
  assert.match(r.headers.get('content-type'), /text\/html/);
  assert.match(await r.text(), /<html/);
});
test('all terminal routes (?color=0): 200, UTF-8, <=80 columns, aligned boxes, no ANSI', async () => {
  for (const p of ['/', '/help', '/surf', '/spots', '/sessions', '/report', '/impact', '/challenges']) {
    const r = await curl(p + '?color=0'); assert.equal(r.status, 200, p);
    const t = await r.text();
    assert.ok(!t.includes('\u001b'), p + ' has ANSI');
    const lines = t.trimEnd().split('\n');
    for (const l of lines) assert.ok(visibleWidth(l) <= 80, `${p} line too long: ${l}`);
    const boxed = lines.filter((l) => /^[╔║╠╚]/.test(l)).map((l) => visibleWidth(l));
    assert.equal(new Set(boxed).size, 1, `${p} misaligned box`);
  }
});
test('colored screens keep the same layout once ANSI is stripped', async () => {
  for (const p of ['/', '/help', '/surf', '/impact']) {
    const raw = await (await curl(p)).text();
    assert.ok(raw.includes('\u001b['), p + ' not colored');
    const lines = strip(raw).trimEnd().split('\n');
    for (const l of lines) assert.ok(visibleWidth(l) <= 80, `${p} line too long: ${l}`);
  }
});
test('POST via curl changes state visible to browser API', async () => {
  const r = await curl('/sessions', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'spot=hossegor&minutes=90&rating=4&nickname=Sam' });
  assert.equal(r.status, 201); assert.match(strip(await r.text()), /SESSION SAVED/);
  const list = await (await fetch(base + '/api/sessions')).json();
  assert.equal(list[0].nickname, 'Sam'); assert.equal(list[0].via, 'terminal');
  assert.match(strip(await (await curl('/sessions')).text()), /Sam/);
});
test('POST via browser API is visible to curl', async () => {
  const r = await fetch(base + '/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spot: 'biarritz', kind: 'plastic', severity: 3, items: 12, note: 'bottles' }) });
  assert.equal(r.status, 201);
  assert.match(strip(await (await curl('/report')).text()), /plastic, severity 3\/5, items 12 \[web\]/);
  assert.match(strip(await (await curl('/impact')).text()), /Items counted     : 12/);
});
test('validation rejects bad input with useful errors', async () => {
  const r = await curl('/sessions', { method: 'POST', body: 'spot=nowhere&minutes=-5&rating=9' });
  assert.equal(r.status, 400);
  const t = strip(await r.text()); assert.match(t, /spot must be one of/); assert.match(t, /minutes/); assert.match(t, /rating/);
});
test('SQL injection and XSS text is stored inert and sanitised', async () => {
  const r = await curl('/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spot: "hossegor'; DROP TABLE sessions;--", minutes: 30, rating: 3 }) });
  assert.equal(r.status, 400);
  const ok = await curl('/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spot: 'lacanau', minutes: 30, rating: 3, note: '<script>alert(1)</script>\u001b[31mred' }) });
  assert.equal(ok.status, 201);
  const t = await (await curl('/sessions?color=0')).text(); assert.ok(!t.includes('\u001b'));
  assert.ok((await (await fetch(base + '/api/sessions')).json()).length >= 2);
});
test('oversized body gets 413', async () => {
  const r = await curl('/sessions', { method: 'POST', body: 'note=' + 'a'.repeat(6000) }).catch((e) => ({ status: 413, err: e }));
  assert.ok(r.status === 413 || r.err);
});
test('challenges: configured URL is live, missing is coming soon', async () => {
  const c = await (await fetch(base + '/api/challenges')).json();
  assert.equal(c.find((x) => x.id === 'reef').status, 'live');
  assert.equal(c.find((x) => x.id === 'vault').status, 'coming-soon');
});
test('unknown route: useful 404 in text', async () => {
  const r = await curl('/nope'); assert.equal(r.status, 404); assert.match(strip(await r.text()), /Not found/);
});

test('Monastir + duration alias works like the jury example', async () => {
  const r = await curl('/sessions', { method: 'POST', body: 'spot=Monastir&duration=60' });
  assert.equal(r.status, 201);
  assert.match(strip(await (await curl('/sessions')).text()), /Monastir/);
});
test('image route serves nothing outside allowlist', async () => {
  assert.equal((await curl('/img/nope.jpg')).status, 404);
  assert.equal((await curl('/img/..%2Fsrc%2Fdb.js')).status, 404);
});
test('favicon assets are served and linked from the page head', async () => {
  const svg = await fetch(base + '/img/favicon.svg');
  assert.equal(svg.status, 200);
  assert.match(svg.headers.get('content-type'), /image\/svg\+xml/);
  const png = await fetch(base + '/img/favicon-64.png');
  assert.equal(png.status, 200);
  assert.equal(png.headers.get('content-type'), 'image/png');
  const html = await (await fetch(base + '/', { headers: { 'user-agent': 'Mozilla/5.0', accept: 'text/html' } })).text();
  assert.match(html, /rel="icon"[^>]*favicon\.svg/);
  assert.match(html, /apple-touch-icon/);
});
test('saved file page (Origin: null) may use the API; other origins may not', async () => {
  const pre = await fetch(base + '/api/sessions', { method: 'OPTIONS', headers: { Origin: 'null', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), 'null');
  const own = await fetch(base + '/api/spots', { headers: { Origin: 'null' } });
  assert.equal(own.headers.get('access-control-allow-origin'), 'null');
  const other = await fetch(base + '/api/spots', { headers: { Origin: 'https://evil.example' } });
  assert.equal(other.headers.get('access-control-allow-origin'), null);
});
