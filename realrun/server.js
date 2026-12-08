'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const runner = require('./lib/runner');
const { SCENARIOS } = require('./lib/scenarios');

const PORT = Number(process.env.PORT || 4455);
const clients = new Set();
let history = [];
const emit = (ev) => {
  history.push(ev);
  const line = 'data: ' + JSON.stringify(ev) + '\n\n';
  clients.forEach((res) => res.write(line));
};
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
const readBody = (req) => new Promise((r) => { let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => r(b)); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/' ) return send(res, 200, fs.readFileSync(path.join(__dirname, 'ui', 'index.html'), 'utf8'), 'text/html');
    if (url.pathname === '/api/info') return send(res, 200, { live: true, mock: runner.MOCK, baseRef: runner.BASE_REF, effort: runner.EFFORT, models: runner.MODEL_IDS, running: runner.isRunning(),
      scenarios: SCENARIOS.map((s) => ({ id: s.id, title: s.title, desc: s.desc, prompt: s.prompt, checks: s.checks.map((c) => c.label) })) });
    if (url.pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      history.forEach((ev) => res.write('data: ' + JSON.stringify(ev) + '\n\n'));
      clients.add(res); req.on('close', () => clients.delete(res)); return;
    }
    if (url.pathname === '/api/run' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req)) || '{}');
      if (runner.isRunning()) return send(res, 409, { error: 'Zaten bir çalıştırma sürüyor.' });
      history = [];
      runner.runScenario(body, emit).catch((e) => emit({ type: 'error', msg: String(e && e.message || e) }));
      return send(res, 200, { ok: true });
    }
    if (url.pathname === '/api/stop' && req.method === 'POST') { runner.stop(); return send(res, 200, { ok: true }); }
    if (url.pathname === '/api/recordings') {
      const files = fs.existsSync(runner.REC_DIR) ? fs.readdirSync(runner.REC_DIR).filter((f) => f.endsWith('.json')).sort().reverse() : [];
      return send(res, 200, files);
    }
    if (url.pathname.startsWith('/api/recordings/')) {
      const f = path.basename(decodeURIComponent(url.pathname.slice(16)));
      const p = path.join(runner.REC_DIR, f);
      if (!fs.existsSync(p)) return send(res, 404, { error: 'yok' });
      return send(res, 200, fs.readFileSync(p, 'utf8'));
    }
    send(res, 404, { error: 'yok' });
  } catch (e) { send(res, 500, { error: String(e && e.message || e) }); }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`\nÇalıştırıcı hazır: http://localhost:${PORT}${runner.MOCK ? '   (MOCK: sahte Claude, gerçek değil)' : ''}`);
  console.log(`Başlangıç dalı: ${runner.BASE_REF}   Proje: ${runner.REPO}\n`);
});
