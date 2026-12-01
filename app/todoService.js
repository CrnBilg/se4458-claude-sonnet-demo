class ValidationError extends Error {}
class NotFoundError extends Error {
  constructor(message = 'Todo not found') {
    super(message);
  }
}

const PRIORITIES = ['low', 'normal', 'high'];
const DEFAULT_PRIORITY = 'normal';
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const PRIORITY_ERROR = 'priority must be "low", "normal" or "high"';

// Records saved before priority existed read as "normal"; the stored object is not modified.
const toView = (todo) => ({ ...todo, priority: todo.priority ?? DEFAULT_PRIORITY });

function parsePositiveInt(value, fallback, max, message) {
  if (value === undefined) return fallback;
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(number) || number < 1 || number > max) {
    throw new ValidationError(message);
  }
  return number;
}

function validate(body, { partial }) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object';
  }
  const { title, completed, priority } = body;
  if (!partial || title !== undefined) {
    if (typeof title !== 'string' || title.trim() === '') {
      return 'title is required and must be a non-empty string';
    }
  }
  if (completed !== undefined && typeof completed !== 'boolean') {
    return 'completed must be a boolean';
  }
  if (priority !== undefined && !PRIORITIES.includes(priority)) {
    return PRIORITY_ERROR;
  }
  return null;
}

function createTodoService(repository) {
  const matchesId = (id) => (t) => String(t.id) === id;

  function list({ completed, priority, page, limit } = {}) {
    const pageNumber = parsePositiveInt(page, 1, Number.MAX_SAFE_INTEGER, 'page must be a positive integer');
    const pageSize = parsePositiveInt(limit, DEFAULT_LIMIT, MAX_LIMIT, `limit must be an integer from 1 to ${MAX_LIMIT}`);
    let todos = repository.load();
    if (completed !== undefined) {
      if (completed !== 'true' && completed !== 'false') {
        throw new ValidationError('completed must be "true" or "false"');
      }
      todos = todos.filter((t) => t.completed === (completed === 'true'));
    }
    if (priority !== undefined) {
      if (!PRIORITIES.includes(priority)) throw new ValidationError(PRIORITY_ERROR);
      todos = todos.filter((t) => toView(t).priority === priority);
    }
    const start = (pageNumber - 1) * pageSize;
    return { items: todos.slice(start, start + pageSize).map(toView), total: todos.length };
  }

  function get(id) {
    const todo = repository.load().find(matchesId(id));
    if (!todo) throw new NotFoundError();
    return toView(todo);
  }

  function create(body) {
    const error = validate(body, { partial: false });
    if (error) throw new ValidationError(error);
    const todos = repository.load();
    const todo = {
      id: todos.reduce((max, t) => Math.max(max, t.id), 0) + 1,
      title: body.title.trim(),
      completed: body.completed ?? false,
      priority: body.priority ?? DEFAULT_PRIORITY,
      createdAt: new Date().toISOString(),
    };
    todos.push(todo);
    repository.save(todos);
    return todo;
  }

  function update(id, body) {
    const todos = repository.load();
    const todo = todos.find(matchesId(id));
    if (!todo) throw new NotFoundError();
    const error = validate(body, { partial: true });
    if (error) throw new ValidationError(error);
    if (body.title !== undefined) todo.title = body.title.trim();
    if (body.completed !== undefined) todo.completed = body.completed;
    if (body.priority !== undefined) todo.priority = body.priority;
    repository.save(todos);
    return toView(todo);
  }

  function remove(id) {
    const todos = repository.load();
    const index = todos.findIndex(matchesId(id));
    if (index === -1) throw new NotFoundError();
    todos.splice(index, 1);
    repository.save(todos);
  }

  return { list, get, create, update, remove };
}

module.exports = { createTodoService, ValidationError, NotFoundError };
