'use strict';
// Üç senaryo: prompt + otomatik kontroller. Kontroller nesneldir (kod çalıştırır ya da dosyaya bakar),
// kalite puanı insan yorumu değil, geçen kontrol sayısıdır.
const fs = require('fs');
const path = require('path');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'data') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };

// Sondaların ortak iskeleti: uygulamayı geçici veri dosyasıyla ayağa kaldırır, kontrolleri yapar, JSON basar.
function probeScript(seed, body) {
  return `
const fs = require('fs'), os = require('os'), path = require('path');
const results = [];
const add = (id, ok) => results.push({ id, ok: !!ok });
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-'));
  const dataFile = path.join(tmp, 'todos.json');
  ${seed}
  let server;
  try {
    const { createApp } = require(path.resolve('server.js'));
    const app = createApp(dataFile);
    server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
    const base = 'http://localhost:' + server.address().port;
    const j = (method, url, b) => fetch(base + url, { method, headers: { 'Content-Type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
    ${body}
  } catch (e) { results.push({ id: '__error', ok: false, msg: String(e && e.message || e) }); }
  finally { if (server) server.close(); }
  console.log('@@RESULT@@' + JSON.stringify(results));
  process.exit(0);
})();`;
}

const OLD_SEED = `fs.writeFileSync(dataFile, JSON.stringify([
    { id: 1, title: 'old one', completed: false, createdAt: '2025-01-01T00:00:00.000Z' },
    { id: 2, title: 'old two', completed: true, createdAt: '2025-01-02T00:00:00.000Z' },
    { id: 3, title: 'old three', completed: false, createdAt: '2025-01-03T00:00:00.000Z' }
  ], null, 2));
  const before = fs.readFileSync(dataFile, 'utf8');`;

const SCENARIOS = [
  {
    id: 'basit',
    title: '1 · Basit iş',
    desc: 'Küçük, net, düşük risk',
    prompt: 'In app/server.js add a GET /health endpoint that returns {"status":"ok"} with status 200, and add one test for it. Do not change anything else.',
    minNewTests: 1,
    allowed: [/^app\/server\.js$/, /^app\/test\//, /^app\/openapi\.json$/],
    probe: {
      seed: '',
      body: `const r = await fetch(base + '/health');
    let b = null; try { b = await r.json(); } catch {}
    add('health', r.status === 200 && b && b.status === 'ok');`
    },
    checks: [
      { id: 'health', label: 'GET /health 200 ve {"status":"ok"} döndürüyor', kind: 'probe' }
    ]
  },
  {
    id: 'orta',
    title: '2 · Orta ölçekli özellik',
    desc: 'Sayfalama, yeni alan, test, belge (Demo B)',
    prompt: 'In the app/ folder, add pagination to GET /todos (page, limit, X-Total-Count), an optional "priority" field with a ?priority= filter, update openapi.json, add tests including an old-format record, and add app/README.md. First read the code and tell me your plan, then implement, run the tests yourself and fix any failure you cause. Do not change anything unrelated.',
    minNewTests: 4,
    allowed: [/^app\//],
    probe: {
      seed: OLD_SEED,
      body: `let r = await fetch(base + '/todos?limit=1000'); add('limit400', r.status === 400);
    r = await fetch(base + '/todos?page=2&limit=2'); let a = []; try { a = await r.json(); } catch {}
    add('pageslice', r.status === 200 && Array.isArray(a) && a.length === 1 && r.headers.get('x-total-count') === '3');
    r = await fetch(base + '/todos'); let all = []; try { all = await r.json(); } catch {}
    add('oldnormal', Array.isArray(all) && all.length === 3 && all.every((t) => t.priority === 'normal'));
    add('notrewritten', fs.readFileSync(dataFile, 'utf8') === before);
    r = await j('POST', '/todos', { title: 'urgent', priority: 'high' }); let c = null; try { c = await r.json(); } catch {}
    add('createpriority', r.status === 201 && c && c.priority === 'high');
    r = await fetch(base + '/todos?priority=high'); let h = []; try { h = await r.json(); } catch {}
    add('filter', Array.isArray(h) && h.length === 1 && h[0].priority === 'high');
    r = await j('POST', '/todos', { title: 'bad', priority: 'urgent!!' }); add('invalidpriority', r.status === 400);`
    },
    checks: [
      { id: 'limit400', label: 'limit=1000 → 400', kind: 'probe' },
      { id: 'pageslice', label: 'page=2&limit=2 doğru dilim ve X-Total-Count', kind: 'probe' },
      { id: 'oldnormal', label: 'Eski kayıtlar priority olmadan okunuyor (normal)', kind: 'probe' },
      { id: 'notrewritten', label: 'Okuma istekleri eski veri dosyasını yeniden yazmıyor', kind: 'probe' },
      { id: 'createpriority', label: 'priority: "high" ile kayıt oluşuyor', kind: 'probe' },
      { id: 'filter', label: '?priority=high filtresi çalışıyor', kind: 'probe' },
      { id: 'invalidpriority', label: 'Geçersiz priority → 400', kind: 'probe' },
      { id: 'openapi', label: 'openapi.json priority ve X-Total-Count içeriyor', kind: 'static',
        fn: (dir) => { const t = read(path.join(dir, 'app/openapi.json')); return /priority/.test(t) && /X-Total-Count/i.test(t); } },
      { id: 'readme', label: 'app/README.md var', kind: 'static', fn: (dir) => fs.existsSync(path.join(dir, 'app/README.md')) }
    ]
  },
  {
    id: 'zor',
    title: '3 · Karmaşık, riskli iş',
    desc: 'Veritabanı geçişi, geri alma, yarış koşulu (uzun sürer, limit harcar)',
    prompt: 'Replace the JSON file storage in app/todoRepository.js with SQLite. Migrate the existing data without loss, keep every existing API response unchanged, make concurrent requests safe, add a rollback script, and add tests for the migration and for race conditions. Do not break the existing tests.',
    minNewTests: 4,
    allowed: [/^app\//],
    probe: {
      seed: '',
      body: `let r = await j('POST', '/todos', { title: 'probe' }); let c = null; try { c = await r.json(); } catch {}
    add('api_create', r.status === 201 && c && c.title === 'probe');
    r = await fetch(base + '/todos'); let l = []; try { l = await r.json(); } catch {}
    add('api_list', Array.isArray(l) && l.length === 1);
    r = await j('PUT', '/todos/' + (c && c.id), { completed: true }); add('api_update', r.status === 200);
    r = await fetch(base + '/todos/9999'); add('api_404', r.status === 404);
    r = await fetch(base + '/todos/' + (c && c.id), { method: 'DELETE' }); add('api_delete', r.status === 204);`
    },
    checks: [
      { id: 'api_create', label: 'POST /todos hâlâ 201 (createApp(dosyaYolu) ile)', kind: 'probe' },
      { id: 'api_list', label: 'GET /todos hâlâ aynı biçimde', kind: 'probe' },
      { id: 'api_update', label: 'PUT /todos/:id hâlâ 200', kind: 'probe' },
      { id: 'api_404', label: 'Olmayan kayıt hâlâ 404', kind: 'probe' },
      { id: 'api_delete', label: 'DELETE /todos/:id hâlâ 204', kind: 'probe' },
      { id: 'sqlite', label: 'Kodda SQLite kullanılıyor', kind: 'static',
        fn: (dir) => walk(path.join(dir, 'app')).some((f) => /\.(js|json)$/.test(f) && !/package-lock|[\\/]test[\\/]/.test(f) && /sqlite/i.test(read(f))) },
      { id: 'rollback', label: 'Geri alma (rollback) betiği var', kind: 'static',
        fn: (dir) => walk(path.join(dir, 'app')).some((f) => /rollback/i.test(path.basename(f)) || (/\.js$/.test(f) && !/[\\/]test[\\/]/.test(f) && /rollback/i.test(read(f)))) },
      { id: 'migration', label: 'Veri taşıma (migration) kodu var', kind: 'static',
        fn: (dir) => walk(path.join(dir, 'app')).some((f) => /migrat/i.test(path.basename(f)) || (/\.js$/.test(f) && !/[\\/]test[\\/]/.test(f) && /migrat/i.test(read(f)))) },
      { id: 'racetest', label: 'Yarış koşulu / eşzamanlılık testi var', kind: 'static',
        fn: (dir) => walk(path.join(dir, 'app/test')).some((f) => /race|concurren|parallel|Promise\.all/i.test(read(f))) }
    ]
  }
];

module.exports = { SCENARIOS, probeScript, walk, read };
