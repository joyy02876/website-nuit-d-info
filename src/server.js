// HTTP HANDLING: routing, content negotiation, limits. Calls domain + db + presenters.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDb, conditionsFor } from './db.js';
import * as D from './domain.js';
import * as T from './text.js';

const MAX_BODY = 4096;
const PAGES = new Set(['/', '/help', '/surf', '/spots', '/sessions', '/report', '/impact', '/challenges']);
const INDEX = readFileSync(fileURLToPath(new URL('../public/index.html', import.meta.url)));

export function createApp(db = openDb(), env = process.env) {
  const hits = new Map();
  const limited = (ip, write) => {
    const key = ip + (write ? 'w' : 'r'), now = Date.now(), max = write ? 15 : 120;
    const h = (hits.get(key) || []).filter((t) => now - t < 60000);
    h.push(now); hits.set(key, h);
    if (hits.size > 5000) hits.clear();
    return h.length > max;
  };

  const send = (res, status, type, body, extra = {}) => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Accept, User-Agent, Origin', ...extra });
    res.end(body);
  };
  const text = (res, status, body) => send(res, status, 'text/plain; charset=utf-8', body);
  const json = (res, status, obj) => send(res, status, 'application/json; charset=utf-8', JSON.stringify(obj));

  // Content negotiation: browsers get HTML, everything else gets text.
  const wantsText = (req, url) => {
    const f = url.searchParams.get('format');
    if (f === 'text') return true;
    if (f === 'html') return false;
    const ua = req.headers['user-agent'] || '', acc = req.headers.accept || '';
    return !(/Mozilla/i.test(ua) && acc.includes('text/html'));
  };

  const readBody = (req) => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject({ status: 413, msg: `Body too large (max ${MAX_BODY} bytes)` }); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const ct = req.headers['content-type'] || '';
      try {
        if (ct.includes('application/json')) { const o = JSON.parse(raw || '{}'); return resolve(o && typeof o === 'object' && !Array.isArray(o) ? o : {}); }
        resolve(Object.fromEntries(new URLSearchParams(raw)));
      } catch { reject({ status: 400, msg: 'Malformed body' }); }
    });
    req.on('error', () => reject({ status: 400, msg: 'Request error' }));
  });

  const baseUrl = (req) => {
    const host = /^[A-Za-z0-9.\-:]{1,100}$/.test(req.headers.host || '') ? req.headers.host : 'YOUR-DOMAIN';
    const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    return `${proto}://${host}`;
  };

  const allConds = () => Object.fromEntries(db.spots().map((s) => [s.id, conditionsFor(s.id)]));

  async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    // ANSI truecolor by default for terminal clients; ?color=0 or NO_COLOR gives plain text.
    const useColor = url.searchParams.get('color') !== '0' && !('NO_COLOR' in env);
    const colored = (fn) => { T.setColor(useColor); return fn(); };
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : '/';
    const ip = req.headers['fly-client-ip'] || req.socket.remoteAddress || 'unknown';
    const isWrite = req.method === 'POST';
    const base = baseUrl(req);
    // A saved copy of the page opened as a file has Origin: null; let it use the station.
    if (req.method === 'OPTIONS') {
      const h = { Vary: 'Origin' };
      if (req.headers.origin === 'null') Object.assign(h, {
        'Access-Control-Allow-Origin': 'null', 'Access-Control-Allow-Methods': 'GET, POST, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept', 'Access-Control-Max-Age': '600',
      });
      res.writeHead(204, h); res.end(); return;
    }
    if (req.headers.origin === 'null') res.setHeader('Access-Control-Allow-Origin', 'null');
    if (limited(ip, isWrite)) return wantsText(req, url) ? text(res, 429, colored(() => T.renderError(429, ['Too many requests. Slow down and retry in a minute.'], base))) : json(res, 429, { error: 'Too many requests' });

    const isApi = path.startsWith('/api/');
    const route = isApi ? path.slice(4) : path;
    const asText = !isApi && wantsText(req, url);
    const fail = (status, errors) => (isApi || !asText ? json(res, status, { errors }) : text(res, status, colored(() => T.renderError(status, errors, base))));

    if ((req.method === 'GET' || req.method === 'HEAD') && /^\/img\/[\w.-]+\.(jpe?g|png|webp|svg)$/.test(path)) {
      const f = fileURLToPath(new URL('../public' + path, import.meta.url));
      if (!existsSync(f)) return text(res, 404, 'Not found\n');
      const ext = path.split('.').pop();
      const type = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml' }[ext];
      return send(res, 200, type, readFileSync(f), { 'Cache-Control': 'public, max-age=3600' });
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      if (path === '/healthz') return text(res, 200, 'ok\n');
      if (isApi) {
        if (route === '/spots') return json(res, 200, db.spots());
        if (route === '/conditions') return json(res, 200, allConds());
        if (route === '/sessions') return json(res, 200, db.listSessions());
        if (route === '/reports' || route === '/report') return json(res, 200, db.listReports());
        if (route === '/impact') return json(res, 200, D.impact(db.stats()));
        if (route === '/challenges') return json(res, 200, D.challenges(env));
        return fail(404, ['Unknown API route']);
      }
      if (!PAGES.has(path)) return fail(404, [`Not found: ${path}`]);
      if (!asText) return send(res, 200, 'text/html; charset=utf-8', INDEX);
      const spots = db.spots();
      const render = {
        '/': () => T.renderRoot(base, db.stats()), '/help': () => T.renderHelp(base), '/spots': () => T.renderSpots(spots),
        '/surf': () => T.renderSurf(spots, allConds(), base), '/sessions': () => T.renderSessions(db.listSessions(10), spots, base),
        '/report': () => T.renderReports(db.listReports(10), spots, base), '/impact': () => T.renderImpact(D.impact(db.stats()), spots, base),
        '/challenges': () => T.renderChallenges(D.challenges(env), base),
      }[path];
      return text(res, 200, colored(render));
    }

    if (req.method === 'POST') {
      const target = route === '/sessions' ? 'session' : route === '/report' || route === '/reports' ? 'report' : null;
      if (!target) return fail(404, [`POST not supported on ${path}`]);
      let body;
      try { body = await readBody(req); } catch (e) { return fail(e.status || 400, [e.msg || 'Bad request']); }
      const via = isApi ? 'web' : 'terminal';
      const v = target === 'session' ? D.validateSession(body, via) : D.validateReport(body, via);
      if (!v.ok) return fail(400, v.errors);
      const row = target === 'session' ? db.addSession(v.value) : db.addReport(v.value);
      return isApi || !asText ? json(res, 201, row) : text(res, 201, colored(() => T.renderSaved(target.toUpperCase(), row, base, db.spots())));
    }
    return fail(405, ['Method not allowed']);
  }

  return createServer((req, res) => { handle(req, res).catch(() => { if (!res.headersSent) text(res, 500, 'Internal error\n'); }); });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  createApp().listen(port, '0.0.0.0', () => console.log(`SURFRIDER 2046 listening on :${port}`));
}
