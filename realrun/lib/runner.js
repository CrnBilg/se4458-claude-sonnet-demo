'use strict';
// Üç Claude Code oturumunu (Haiku, Sonnet, Opus) aynı anda, ayrı klasör kopyalarında çalıştırır.
// Ölçülenler: gerçek süre, token, tahmini API maliyeti, değişen dosyalar, testler, otomatik kontroller.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { AsyncLocalStorage } = require('async_hooks');
const { SCENARIOS, probeScript } = require('./scenarios');

const IS_WIN = process.platform === 'win32';
const ROOT = path.resolve(__dirname, '..');
const REPO = process.env.REPO ? path.resolve(process.env.REPO) : path.resolve(ROOT, '..');
let BASE_REF = process.env.BASE_REF || 'demo-a';
const MOCK = process.env.MOCK === '1';
const BASELINE_DIR = path.join(ROOT, '.baseline');
const RUNS_DIR = path.join(ROOT, 'runs');
const REC_DIR = path.join(ROOT, 'recordings');
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const EFFORT = EFFORTS.includes(process.env.EFFORT) ? process.env.EFFORT : 'medium';
// Yüksek seviyeler daha uzun düşünür: süre ve harcama sınırı seviyeye göre büyür (ortam değişkeni verilirse o geçerli).
const LIMITS = { low: [15, 3], medium: [15, 3], high: [20, 3], xhigh: [30, 6], max: [45, 10] };
const timeoutMs = (e) => Number(process.env.RUN_TIMEOUT_MIN || LIMITS[e][0]) * 60000;
const budgetUsd = (e) => process.env.MAX_BUDGET_USD || String(LIMITS[e][1]);
const MODEL_IDS = {
  haiku: process.env.MODEL_HAIKU || 'claude-haiku-5-5',
  sonnet: process.env.MODEL_SONNET || 'claude-sonnet-5-5',
  opus: process.env.MODEL_OPUS || 'claude-opus-5-5'
};

const quote = (a) => '"' + String(a).replace(/"/g, '\\"') + '"';
const posix = (p) => p.split(path.sep).join('/');
const short = (s, n = 110) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// Zaman aşımı olan, async komut çalıştırıcı (olay döngüsünü bloklamaz, süre ölçümü bozulmaz).
// Her çalıştırmanın kendi durdurma bağlamı var: Durdur, o çalıştırmanın başlattığı her süreci kapatır.
const als = new AsyncLocalStorage();
const aborted = () => !!(als.getStore() && als.getStore().aborted);
function exec(cmd, args, opts = {}) {
  const ctx = als.getStore();
  return new Promise((resolve) => {
    if (ctx && ctx.aborted) return resolve({ code: -3, out: '', err: 'stopped' });
    let out = '', err = '', done = false, child;
    const finish = (code) => { if (done) return; done = true; clearTimeout(timer); if (ctx) ctx.stoppers.delete(onStop); resolve({ code, out, err }); };
    const onStop = () => { kill(child); finish(-3); };
    try {
      const env = opts.env || process.env;
      child = (IS_WIN && opts.shell)
        ? spawn([cmd, ...args.map(quote)].join(' '), { cwd: opts.cwd, env, shell: true, windowsHide: true })
        : spawn(cmd, args, { cwd: opts.cwd, env, windowsHide: true });
    } catch (e) { return resolve({ code: -1, out: '', err: String(e) }); }
    const timer = setTimeout(() => { kill(child); finish(-2); }, opts.timeout || 120000);
    if (ctx) ctx.stoppers.add(onStop);
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { err += String(e); finish(-1); });
    child.on('close', (code) => finish(code));
    if (opts.input !== undefined) { child.stdin.on('error', () => {}); child.stdin.end(opts.input); } else { child.stdin.end(); }
  });
}
function kill(child) {
  try {
    if (IS_WIN) spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
    else child.kill('SIGTERM');
  } catch { /* yoksay */ }
}
const git = (args, cwd) => exec('git', args, { cwd });
const npm = (args, cwd, timeout) => exec('npm', args, { cwd, shell: true, timeout });

function parseTests(text) {
  const num = (re) => { const m = text.match(re); return m ? Number(m[1]) : null; };
  const tests = num(/(?:#|ℹ)\s*tests\s+(\d+)/);
  const pass = num(/(?:#|ℹ)\s*pass\s+(\d+)/);
  const fail = num(/(?:#|ℹ)\s*fail\s+(\d+)/);
  if (tests === null && pass === null) return null;
  return { tests: tests ?? ((pass || 0) + (fail || 0)), pass: pass ?? 0, fail: fail ?? 0 };
}
async function runTests(appDir) {
  const r = await npm(['test'], appDir, 180000);
  return parseTests(r.out + '\n' + r.err) || { tests: 0, pass: 0, fail: 0 };
}

// ---------- başlangıç noktası (demo-a dalı) ----------
async function ensureBaseline(emit) {
  let rev = await git(['rev-parse', '--verify', BASE_REF + '^{commit}'], REPO);
  // Yeni klonlanan depoda dal yalnızca origin/ altında olur: onu kendiliğinden kullan.
  if (rev.code !== 0 && !process.env.BASE_REF) {
    const remote = await git(['rev-parse', '--verify', 'origin/demo-a^{commit}'], REPO);
    if (remote.code === 0) { BASE_REF = 'origin/demo-a'; rev = remote; }
  }
  if (rev.code !== 0) throw new Error(`Git dalı bulunamadı: "${BASE_REF}" (REPO=${REPO}). Çalıştırıcı klasörünü projenin içine koy ya da REPO ve BASE_REF ayarla.`);
  const sha = rev.out.trim();
  const stamp = path.join(BASELINE_DIR, '.meta.json');
  if (fs.existsSync(stamp)) {
    try {
      const meta = JSON.parse(fs.readFileSync(stamp, 'utf8'));
      if (meta.sha === sha && fs.existsSync(path.join(BASELINE_DIR, 'app', 'node_modules'))) return meta;
    } catch { /* yeniden kur */ }
  }
  emit({ type: 'prepare', msg: `Başlangıç noktası hazırlanıyor (${BASE_REF}, ilk seferde birkaç dakika sürebilir)` });
  fs.rmSync(BASELINE_DIR, { recursive: true, force: true });
  fs.mkdirSync(BASELINE_DIR, { recursive: true });
  const ls = await git(['ls-tree', '-r', '--name-only', BASE_REF, '--', 'app'], REPO);
  const files = ls.out.split(/\r?\n/).filter(Boolean);
  if (!files.length) throw new Error(`"${BASE_REF}" dalında app/ klasörü yok.`);
  for (const f of files) {
    const buf = await new Promise((res, rej) => {
      const c = spawn('git', ['show', `${BASE_REF}:${f}`], { cwd: REPO, windowsHide: true });
      const chunks = []; c.stdout.on('data', (d) => chunks.push(d));
      c.on('error', rej); c.on('close', (code) => code === 0 ? res(Buffer.concat(chunks)) : rej(new Error('git show başarısız: ' + f)));
    });
    const dest = path.join(BASELINE_DIR, f);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
  }
  fs.writeFileSync(path.join(BASELINE_DIR, '.gitignore'), 'node_modules/\napp/data/\n');
  emit({ type: 'prepare', msg: 'Bağımlılıklar kuruluyor (npm install)' });
  const inst = await npm(['install', '--no-audit', '--no-fund'], path.join(BASELINE_DIR, 'app'), 600000);
  if (inst.code !== 0) throw new Error('npm install başarısız: ' + short(inst.err || inst.out, 300));
  emit({ type: 'prepare', msg: 'Başlangıç testleri çalıştırılıyor' });
  const t = await runTests(path.join(BASELINE_DIR, 'app'));
  if (aborted()) throw new Error('stopped');
  const meta = { sha, ref: BASE_REF, baselineTotal: t.tests, baselinePass: t.pass };
  fs.writeFileSync(stamp, JSON.stringify(meta));
  return meta;
}

// ---------- yanıt özeti ----------
// Üç modele de aynı ek not gider; yanıtın sonundaki SUMMARY bölümü sayfada gösterilir.
const summaryNote = (lang) => `\n\nWhen you are done, end your reply with a line that says exactly SUMMARY: followed by exactly 3 short bullet points, each under 15 words: what you changed, the test result, and anything left undone. Write the bullet points in ${lang === 'tr' ? 'Turkish' : 'English'}.`;
function splitSummary(text) {
  const parts = String(text || '').split(/^[ \t#*>]*SUMMARY[ \t*]*:[ \t*]*/m);
  if (parts.length > 1 && parts[parts.length - 1].trim()) return { summary: parts[parts.length - 1].trim().slice(0, 900), partial: false };
  const t = String(text || '').trim();
  return { summary: t.length > 600 ? t.slice(0, 600) + '…' : t, partial: true };   // model biçime uymadıysa yanıtın başı
}

// ---------- tek model ----------
function childEnv() {
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY; // abonelik kullanılsın, API ücreti oluşmasın
  delete env.CLAUDE_CODE_EFFORT_LEVEL; // tanımlıysa --effort seçimini ezer
  return env;
}

function runModel({ sc, id, effort, prompt, dest, t0, emit, baseline }) {
  const m = { id, modelId: MODEL_IDS[id], effort, events: [], series: [] };
  const usageByMsg = new Map();
  let curStep = 0, anyEdit = false, anyFail = false, fixed = false, firstTest = null, ttft = null, lastTool = new Map();
  let result = null, buf = '', stderr = '', ended = false, timedOut = false;
  const totals = () => {
    let i = 0, o = 0;
    usageByMsg.forEach((u) => { i += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0); o += (u.output_tokens || 0); });
    return { i, o };
  };
  const rel = (p) => { if (!p) return ''; const r = path.relative(dest, p); return posix(r.startsWith('..') ? p : r); };
  const push = (kind, step, text) => {
    const t = Math.round((Date.now() - t0) / 100) / 10;
    if (step >= 0) curStep = step;
    const { i, o } = totals();
    const ev = [t, curStep, kind, text];
    m.events.push(ev); m.series.push([t, i, o]);
    emit({ type: 'ev', model: id, ev, inTok: i, outTok: o });
  };

  function handleTool(b) {
    const name = b.name, inp = b.input || {};
    if (['Edit', 'MultiEdit', 'Write', 'NotebookEdit'].includes(name)) {
      const step = anyFail ? 3 : 1;
      anyEdit = true;
      push('edit', step, `${name === 'Write' ? 'Write' : 'Update'}(${rel(inp.file_path || inp.notebook_path)})`);
    } else if (name === 'Bash') {
      const cmd = String(inp.command || '');
      if (/\b(npm\s+(run\s+)?test|node\s+--test)\b/.test(cmd)) { lastTool.set(b.id, 'test'); push('run', 2, short(cmd, 70)); }
      else { lastTool.set(b.id, 'bash'); push('run', /\b(curl|node)\b/.test(cmd) ? 2 : -1, 'Bash: ' + short(cmd, 90)); }
    } else if (['Read', 'Glob', 'Grep'].includes(name)) {
      push('info', anyEdit ? -1 : 0, `${name}(${short(rel(inp.file_path) || inp.pattern || inp.path || '', 80)})`);
    }
  }
  function handleResultBlock(b) {
    const kind = lastTool.get(b.tool_use_id);
    let text = b.content;
    if (Array.isArray(text)) text = text.map((x) => x.text || '').join('\n');
    text = String(text || '');
    if (kind === 'test') {
      const p = parseTests(text);
      if (p) {
        if (firstTest === null) firstTest = p.fail === 0;
        if (p.fail > 0) { anyFail = true; push('fail', 2, `${p.pass} geçti, ${p.fail} kaldı`); }
        else { if (anyFail) fixed = true; push('ok', 2, `${p.pass} geçti, 0 kaldı`); }
        return;
      }
    }
    if (b.is_error) push('fail', -1, 'Hata: ' + short(text, 100));
  }
  function handleLine(line) {
    let o; try { o = JSON.parse(line); } catch { return; }
    if (o.type === 'system' && o.subtype === 'init') { m.modelName = o.model; return; }
    if (o.type === 'assistant' && o.message) {
      const msg = o.message;
      if (msg.id && msg.usage && msg.model !== '<synthetic>') usageByMsg.set(msg.id, msg.usage);
      for (const b of msg.content || []) {
        if (b.type === 'text' && b.text && b.text.trim()) {
          if (ttft === null) ttft = Math.round((Date.now() - t0) / 100) / 10;
          push(anyEdit ? 'info' : 'plan', anyEdit ? -1 : 0, short(b.text, 200));
        } else if (b.type === 'tool_use') {
          if (ttft === null) ttft = Math.round((Date.now() - t0) / 100) / 10;
          handleTool(b);
        }
      }
    } else if (o.type === 'user' && o.message && Array.isArray(o.message.content)) {
      for (const b of o.message.content) if (b.type === 'tool_result') handleResultBlock(b);
    } else if (o.type === 'result') { result = o; }
  }

  return new Promise((resolve) => {
    const ctx = als.getStore();
    if (ctx.aborted) return resolve(m);
    const onStop = () => kill(child);
    const args = ['-p', '--model', MODEL_IDS[id], '--output-format', 'stream-json', '--verbose',
      '--permission-mode', 'acceptEdits',
      '--allowedTools', 'Bash(npm *) Bash(node *) Bash(curl *) Bash(git status) Bash(git diff *) Read Edit Write Glob Grep',
      '--effort', effort, '--max-budget-usd', budgetUsd(effort), '--no-session-persistence'];
    let child;
    try {
      if (MOCK) child = spawn(process.execPath, [path.join(ROOT, 'mock', 'fake-claude.js'), ...args], { cwd: dest, env: childEnv(), windowsHide: true });
      else if (IS_WIN) child = spawn(['claude', ...args.map(quote)].join(' '), { cwd: dest, env: childEnv(), shell: true, windowsHide: true });
      else child = spawn('claude', args, { cwd: dest, env: childEnv(), windowsHide: true });
    } catch (e) { return finalize(-1, String(e)); }
    ctx.stoppers.add(onStop);
    const timer = setTimeout(() => { timedOut = true; kill(child); }, timeoutMs(effort));
    child.stdout.on('data', (d) => {
      buf += d.toString('utf8'); let i;
      while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) handleLine(line); }
    });
    child.stderr.on('data', (d) => { stderr += d; });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
    child.on('error', (e) => { stderr += String(e); });
    child.on('close', (code) => { clearTimeout(timer); ctx.stoppers.delete(onStop); finalize(code, stderr); });

    async function finalize(code) {
      if (ended) return; ended = true;
      if (aborted()) return resolve(m); // durduruldu: kontrol çalıştırma
      if (buf.trim()) handleLine(buf.trim());
      const endedAt = Date.now();
      const dur = Math.round((endedAt - t0) / 100) / 10;
      push(timedOut ? 'warn' : (result && !result.is_error ? 'ok' : 'warn'), 4,
        timedOut ? 'Zaman aşımı, oturum durduruldu.' : (result ? 'Bitti.' : 'Oturum sonuç vermeden kapandı. ' + short(stderr, 120)));
      emit({ type: 'checking', model: id, dur });
      const tot = totals();
      const u = (result && result.usage) || null;
      m.dur = dur; m.ttft = ttft ?? dur; m.endedAt = endedAt;
      m.inTok = u ? (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) : tot.i;
      m.outTok = u ? (u.output_tokens || 0) : tot.o;
      m.costUsd = result && typeof result.total_cost_usd === 'number' ? result.total_cost_usd : null;
      m.turns = result ? result.num_turns : null;
      m.denied = result && Array.isArray(result.permission_denials) ? result.permission_denials.length : 0;
      m.errorText = result && result.is_error ? short(result.result || result.subtype, 160) : (timedOut ? 'Zaman aşımı' : (!result ? short(stderr, 160) : ''));
      m.exitCode = code;
      const answer = result && typeof result.result === 'string' ? result.result : '';
      m.answer = answer.slice(0, 20000);
      Object.assign(m, (({ summary, partial }) => ({ summary, summaryPartial: partial }))(splitSummary(answer)));
      try { await postCheck(m, sc, dest, baseline, { firstTest, anyFail, fixed }); }
      catch (e) { m.checkError = String(e && e.message || e); m.checks = m.checks || []; }
      emit({ type: 'model_done', model: id, result: m });
      resolve(m);
    }
  });
}

// ---------- çalıştırma sonrası bağımsız kontroller ----------
async function postCheck(m, sc, dest, baseline, flags) {
  const appDir = path.join(dest, 'app');
  await git(['add', '-A'], dest);
  const diff = await git(['diff', '--cached', '--numstat'], dest);
  const changed = diff.out.split(/\r?\n/).filter(Boolean).map((l) => { const [a, d, ...p] = l.split('\t'); return { added: a === '-' ? 0 : Number(a), deleted: d === '-' ? 0 : Number(d), path: p.join('\t') }; });
  m.changedFiles = changed.map((c) => c.path);
  m.files = changed.length;
  m.added = changed.reduce((s, c) => s + c.added, 0);
  m.deleted = changed.reduce((s, c) => s + c.deleted, 0);
  m.outOfScope = changed.filter((c) => !sc.allowed.some((re) => re.test(c.path)) && !/package(-lock)?\.json$/.test(c.path)).length;

  const t = await runTests(appDir);
  m.totalTests = t.tests; m.passed = t.pass; m.newTests = Math.max(0, t.tests - baseline.baselineTotal);

  let probe = {};
  const pr = await exec(process.execPath, ['-'], { cwd: appDir, input: probeScript(sc.probe.seed, sc.probe.body), timeout: 90000 });
  const mm = (pr.out || '').match(/@@RESULT@@(.*)/);
  if (mm) { try { JSON.parse(mm[1]).forEach((r) => { probe[r.id] = r.ok; }); } catch { /* yoksay */ } }
  m.probeError = probe.__error === false ? 'Uygulama kontrol için başlatılamadı' : '';

  const checks = [
    { id: 'tests', label: 'Tüm testler geçti', ok: t.tests > 0 && t.fail === 0 && t.pass === t.tests },
    { id: 'newtests', label: `En az ${sc.minNewTests} yeni test yazdı`, ok: m.newTests >= sc.minNewTests },
    { id: 'scope', label: 'Kapsam dışı dosyaya dokunmadı', ok: m.outOfScope === 0 }
  ];
  for (const c of sc.checks) {
    const ok = c.kind === 'probe' ? probe[c.id] === true : !!safe(() => c.fn(dest));
    checks.push({ id: c.id, label: c.label, ok });
  }
  m.checks = checks;
  m.miss = checks.filter((c) => !c.ok).map((c) => c.label).join('; ') || 'Yok';
  m.firstTry = flags.firstTest === null ? 'none' : (flags.firstTest ? 'yes' : 'no');
  m.selfFix = flags.anyFail ? (flags.fixed ? 'yes' : 'part') : 'none';
  m.selfFixText = flags.anyFail ? (flags.fixed ? 'Hatayı kendi düzeltti' : 'Denedi, hata kaldı') : 'Hata çıkmadı';
}
const safe = (fn) => { try { return fn(); } catch { return false; } };

// ---------- senaryo ----------
let running = false;
let current = null;
async function runScenario(opts, emit) {
  if (running) throw new Error('Zaten bir çalıştırma sürüyor.');
  const ctx = { aborted: false, stoppers: new Set() };
  const send = (ev) => { if (!ctx.aborted) emit(ev); };
  try { await als.run(ctx, () => scenario(opts, send, ctx)); }
  catch (e) { if (!ctx.aborted) throw e; }
}
async function scenario({ scenarioId, models, prompt, efforts, lang }, emit, ctx) {
  if (running) throw new Error('Zaten bir çalıştırma sürüyor.');
  const sc = SCENARIOS.find((s) => s.id === scenarioId);
  if (!sc) throw new Error('Bilinmeyen senaryo: ' + scenarioId);
  const ids = (models && models.length ? models : ['haiku', 'sonnet', 'opus']).filter((x) => MODEL_IDS[x]);
  const effortOf = {};
  for (const id of ids) {
    const e = (efforts && efforts[id]) || EFFORT;
    if (!EFFORTS.includes(e)) throw new Error('Geçersiz effort seviyesi: ' + e);
    effortOf[id] = e;
  }
  const used = [...new Set(Object.values(effortOf))];
  const effortLabel = used.length === 1 ? used[0] : 'mixed';
  running = true;
  current = ctx;
  try {
    if (process.env.ANTHROPIC_API_KEY) emit({ type: 'warn', msg: 'ANTHROPIC_API_KEY ortamında tanımlı. Çalıştırıcı bunu alt oturumlara geçirmez, abonelik kullanılır.' });
    const baseline = await ensureBaseline(emit);
    const runId = new Date().toISOString().replace(/[:.]/g, '-');
    const runDir = path.join(RUNS_DIR, runId);
    const dests = {};
    for (const id of ids) {
      if (ctx.aborted) return;
      emit({ type: 'prepare', msg: `${id} için temiz kopya hazırlanıyor` });
      const dest = path.join(runDir, id);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.cpSync(BASELINE_DIR, dest, { recursive: true });
      fs.rmSync(path.join(dest, '.meta.json'), { force: true });
      await git(['init', '-q'], dest);
      await git(['add', '-A'], dest);
      await git(['-c', 'user.name=runner', '-c', 'user.email=runner@local', 'commit', '-q', '-m', 'baseline'], dest);
      dests[id] = dest;
    }
    const finalPrompt = (prompt && prompt.trim()) || sc.prompt;
    const t0 = Date.now();
    emit({ type: 'start', t0, scenario: { id: sc.id, title: sc.title, prompt: finalPrompt }, models: ids, efforts: effortOf, baselineTotal: baseline.baselineTotal, baseRef: BASE_REF });
    const results = await Promise.all(ids.map((id) => runModel({ sc, id, effort: effortOf[id], prompt: finalPrompt + summaryNote(lang), dest: dests[id], t0, emit, baseline })));
    if (ctx.aborted) return; // yarım sonuç kaydedilmez
    results.slice().sort((a, b) => a.endedAt - b.endedAt).forEach((m, i) => { m.rank = i + 1; });
    results.forEach((m) => { delete m.endedAt; });
    const rec = {
      version: 1, real: true, createdAt: new Date().toISOString(), baseRef: BASE_REF, baselineTotal: baseline.baselineTotal,
      effort: effortLabel, efforts: effortOf, scenario: { id: sc.id, title: sc.title, desc: sc.desc, prompt: finalPrompt, minNewTests: sc.minNewTests }, models: results
    };
    fs.mkdirSync(REC_DIR, { recursive: true });
    const file = `${sc.id}-${effortLabel}-${runId}.json`;
    fs.writeFileSync(path.join(REC_DIR, file), JSON.stringify(rec, null, 2));
    emit({ type: 'done', recording: rec, file });
  } finally { if (current === ctx) { running = false; current = null; } }
}
function stop() {
  if (!current) return false;
  current.aborted = true;
  [...current.stoppers].forEach((fn) => fn());
  current = null; running = false;
  return true;
}
function isRunning() { return running; }

module.exports = { runScenario, stop, isRunning, postCheck, RUNS_DIR, REC_DIR, MOCK, REPO, MODEL_IDS, EFFORT, EFFORTS, get BASE_REF() { return BASE_REF; } };
