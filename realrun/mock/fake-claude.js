// Yalnızca boru hattını denemek için sahte "claude". Gerçek model değildir.
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2);
const model = args[args.indexOf('--model') + 1] || 'x';
let prompt = ''; process.stdin.on('data', (d) => { prompt += d; });
const out = (o) => console.log(JSON.stringify(o));
const effort = args[args.indexOf('--effort') + 1] || 'medium';
const K = { low: 0.6, medium: 1, high: 1.6, xhigh: 2.4, max: 3.4 }[effort] || 1; // temsili
const sleep = (ms) => new Promise((r) => setTimeout(r, ms * K));
process.stdin.on('end', async () => {
  out({ type: 'system', subtype: 'init', model });
  const id = 'm' + Math.random();
  out({ type: 'assistant', message: { id: id + 'a', model, content: [{ type: 'text', text: 'Plan: önce kodu okuyacağım.' }], usage: { input_tokens: 1200, output_tokens: 80 } } });
  await sleep(model.includes('haiku') ? 300 : 900);
  out({ type: 'assistant', message: { id: id + 'b', model, content: [{ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: path.resolve('app/server.js') } }], usage: { input_tokens: 1500, output_tokens: 120 } } });
  const f = path.resolve('app/server.js');
  let s = fs.readFileSync(f, 'utf8');
  if (!s.includes('/health')) s = s.replace(/(const app = express\(\);?)/, "$1\n  app.get('/health', (req, res) => res.json({ status: 'ok' }));");
  fs.writeFileSync(f, s);
  out({ type: 'assistant', message: { id: id + 'c', model, content: [{ type: 'tool_use', id: 't2', name: 'Edit', input: { file_path: f } }], usage: { input_tokens: 1800, output_tokens: 300 } } });
  await sleep(300);
  out({ type: 'assistant', message: { id: id + 'd', model, content: [{ type: 'tool_use', id: 't3', name: 'Bash', input: { command: 'npm test' } }], usage: { input_tokens: 2000, output_tokens: 340 } } });
  out({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't3', content: 'ℹ tests 10\nℹ pass 10\nℹ fail 0' }] } });
  out({ type: 'result', result: 'I added the endpoint in app/server.js and ran the tests.\n\nSUMMARY:\n- (fake) Added GET /health to app/server.js\n- (fake) 10 tests passed\n- (fake) Did not write a new test', subtype: 'success', is_error: false, num_turns: 4, total_cost_usd: 0.0123 * K, usage: { input_tokens: 2000, output_tokens: Math.round(340 * K), cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }, permission_denials: [] });
});
