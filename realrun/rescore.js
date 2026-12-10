'use strict';
// Daha önce yapılmış bir çalıştırmanın kodunu başka bir senaryonun kontrolleriyle yeniden puanlar.
// Model çağırmaz, limit harcamaz.  Kullanım: node realrun\rescore.js zor <kayıt-dosyası.json>
const fs = require('fs');
const path = require('path');
const { postCheck, RUNS_DIR, REC_DIR } = require('./lib/runner');
const { SCENARIOS } = require('./lib/scenarios');

(async () => {
  const [scenarioId, file] = process.argv.slice(2);
  const sc = SCENARIOS.find((s) => s.id === scenarioId);
  if (!sc || !file) throw new Error('Kullanım: node realrun\\rescore.js <basit|orta|zor> <kayıt-dosyası.json>');
  const name = path.basename(file);
  const rec = JSON.parse(fs.readFileSync(path.join(REC_DIR, name), 'utf8'));
  const runId = (name.match(/\d{4}-\d\d-\d\dT[\d-]+Z/) || [])[0];
  const runDir = path.join(RUNS_DIR, runId || '');
  if (!runId || !fs.existsSync(runDir)) throw new Error('Bu kaydın kod klasörü bulunamadı: ' + runDir);
  for (const m of rec.models) {
    const keep = { firstTry: m.firstTry, selfFix: m.selfFix, selfFixText: m.selfFixText };
    console.log(m.id + ' yeniden kontrol ediliyor...');
    await postCheck(m, sc, path.join(runDir, m.id), { baselineTotal: rec.baselineTotal }, {});
    Object.assign(m, keep);
    console.log(`  ${m.checks.filter((c) => c.ok).length}/${m.checks.length} kontrol geçti, testler ${m.passed}/${m.totalTests}. Kalan: ${m.miss}`);
  }
  rec.scenario = { id: sc.id, title: sc.title, desc: sc.desc, prompt: rec.scenario.prompt, minNewTests: sc.minNewTests };
  rec.rescoredFrom = name;
  const out = `${sc.id}-${rec.effort}-${runId}-yeniden.json`;
  fs.writeFileSync(path.join(REC_DIR, out), JSON.stringify(rec, null, 2));
  console.log('Kaydedildi: recordings/' + out);
})().catch((e) => { console.error(e.message); process.exit(1); });
