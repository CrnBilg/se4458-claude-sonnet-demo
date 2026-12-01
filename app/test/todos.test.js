const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server');

let server, base, tmpDir;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'todo-test-'));
  const app = createApp(path.join(tmpDir, 'todos.json'));
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://localhost:${server.address().port}`;
});

after(() => {
  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const json = (method, url, body) =>
  fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test('GET /todos returns an empty list initially', async () => {
  const res = await fetch(base + '/todos');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});

test('POST /todos creates a todo (201)', async () => {
  const res = await json('POST', '/todos', { title: 'Write tests' });
  assert.equal(res.status, 201);
  const todo = await res.json();
  assert.equal(todo.id, 1);
  assert.equal(todo.title, 'Write tests');
  assert.equal(todo.completed, false);
  assert.ok(!Number.isNaN(Date.parse(todo.createdAt)));
});

test('POST /todos without title returns 400', async () => {
  const res = await json('POST', '/todos', {});
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /title/);
});

test('POST /todos with invalid completed returns 400', async () => {
  const res = await json('POST', '/todos', { title: 'x', completed: 'yes' });
  assert.equal(res.status, 400);
});

test('POST /todos with malformed JSON returns 400', async () => {
  const res = await fetch(base + '/todos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad',
  });
  assert.equal(res.status, 400);
});

test('GET /todos/:id returns the todo, 404 if missing', async () => {
  const ok = await fetch(base + '/todos/1');
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).title, 'Write tests');
  const missing = await fetch(base + '/todos/999');
  assert.equal(missing.status, 404);
  assert.ok((await missing.json()).error);
});

test('GET /todos?completed filters and validates', async () => {
  await json('POST', '/todos', { title: 'Done one', completed: true });
  const done = await (await fetch(base + '/todos?completed=true')).json();
  assert.deepEqual(done.map((t) => t.title), ['Done one']);
  const open = await (await fetch(base + '/todos?completed=false')).json();
  assert.deepEqual(open.map((t) => t.title), ['Write tests']);
  const bad = await fetch(base + '/todos?completed=maybe');
  assert.equal(bad.status, 400);
});

test('PUT /todos/:id updates, validates, and 404s', async () => {
  const res = await json('PUT', '/todos/1', { completed: true });
  assert.equal(res.status, 200);
  const todo = await res.json();
  assert.equal(todo.completed, true);
  assert.equal(todo.title, 'Write tests');
  assert.equal((await json('PUT', '/todos/1', { title: '' })).status, 400);
  assert.equal((await json('PUT', '/todos/999', { title: 'x' })).status, 404);
});

test('DELETE /todos/:id removes the todo, 404 if missing', async () => {
  const res = await fetch(base + '/todos/1', { method: 'DELETE' });
  assert.equal(res.status, 204);
  assert.equal((await fetch(base + '/todos/1')).status, 404);
  assert.equal((await fetch(base + '/todos/1', { method: 'DELETE' })).status, 404);
});

// Starts a separate app on its own data file, so these tests do not depend on the ones above.
async function withApp(records, run) {
  const dataFile = path.join(fs.mkdtempSync(path.join(tmpDir, 'case-')), 'todos.json');
  fs.writeFileSync(dataFile, JSON.stringify(records));
  const local = createApp(dataFile).listen(0);
  await new Promise((resolve) => local.once('listening', resolve));
  const url = `http://localhost:${local.address().port}`;
  const send = (method, route, body) =>
    fetch(url + route, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const stored = () => JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  try {
    await run({ send, stored, dataFile });
  } finally {
    local.close();
  }
}

const record = (id, extra = {}) => ({
  id,
  title: `Todo ${id}`,
  completed: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...extra,
});
const records = (count) => Array.from({ length: count }, (_, i) => record(i + 1));
const ids = async (res) => (await res.json()).map((t) => t.id);

test('GET /todos paginates and sets X-Total-Count', async () => {
  await withApp(records(60), async ({ send }) => {
    const first = await send('GET', '/todos');
    assert.equal(first.headers.get('x-total-count'), '60');
    assert.deepEqual(await ids(first), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.deepEqual(await ids(await send('GET', '/todos?page=3&limit=4')), [9, 10, 11, 12]);
    assert.equal((await ids(await send('GET', '/todos?limit=50'))).length, 50);
    const beyond = await send('GET', '/todos?page=99');
    assert.equal(beyond.status, 200);
    assert.equal(beyond.headers.get('x-total-count'), '60');
    assert.deepEqual(await beyond.json(), []);
  });
});

test('GET /todos rejects invalid page and limit with 400', async () => {
  await withApp([], async ({ send }) => {
    for (const name of ['page', 'limit']) {
      for (const query of ['=0', '=-1', '=1.5', '=abc', '=', '=1e1', `=1&${name}=2`]) {
        const res = await send('GET', `/todos?${name}${query}`);
        assert.equal(res.status, 400, name + query);
        assert.ok((await res.json()).error.startsWith(name), name + query);
      }
    }
    assert.equal((await send('GET', '/todos?limit=51')).status, 400);
  });
});

test('priority is set on create and update, and validated', async () => {
  await withApp([], async ({ send }) => {
    assert.equal((await (await send('POST', '/todos', { title: 'a' })).json()).priority, 'normal');
    const high = await (await send('POST', '/todos', { title: 'b', priority: 'high' })).json();
    assert.equal(high.priority, 'high');
    const updated = await send('PUT', `/todos/${high.id}`, { priority: 'low' });
    assert.equal((await updated.json()).priority, 'low');
    assert.equal((await (await send('GET', `/todos/${high.id}`)).json()).priority, 'low');
    for (const priority of ['urgent', 'HIGH', '', null, 1]) {
      assert.equal((await send('POST', '/todos', { title: 'x', priority })).status, 400);
      assert.equal((await send('PUT', '/todos/1', { priority })).status, 400);
    }
  });
});

test('GET /todos?priority works with completed and pagination', async () => {
  const data = [
    record(1, { priority: 'high' }),
    record(2, { priority: 'high', completed: true }),
    record(3, { priority: 'low' }),
    record(4, { priority: 'high' }),
    record(5, { priority: 'high' }),
  ];
  await withApp(data, async ({ send }) => {
    const res = await send('GET', '/todos?priority=high&completed=false&page=2&limit=2');
    assert.equal(res.headers.get('x-total-count'), '3');
    assert.deepEqual(await ids(res), [5]);
    assert.equal((await send('GET', '/todos?priority=urgent')).status, 400);
  });
});

test('records without priority read as normal and are not rewritten', async () => {
  const old = record(1);
  await withApp([old, record(2, { priority: 'high' })], async ({ send, stored, dataFile }) => {
    const original = fs.readFileSync(dataFile, 'utf8');
    assert.equal((await (await send('GET', '/todos/1')).json()).priority, 'normal');
    assert.equal((await (await send('GET', '/todos')).json())[0].priority, 'normal');
    assert.deepEqual(await ids(await send('GET', '/todos?priority=normal')), [1]);
    assert.equal(fs.readFileSync(dataFile, 'utf8'), original);

    // Writes keep the old record in its original shape unless priority is sent.
    await send('POST', '/todos', { title: 'new' });
    assert.deepEqual(stored()[0], old);
    const updated = await send('PUT', '/todos/1', { completed: true });
    assert.equal((await updated.json()).priority, 'normal');
    assert.deepEqual(stored()[0], { ...old, completed: true });
  });
});

test('/api-docs serves Swagger UI', async () => {
  const res = await fetch(base + '/api-docs/');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /swagger/i);
});
