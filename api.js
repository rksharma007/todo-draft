'use strict';

const express = require('express');
const path = require('path');
const { randomUUID } = require('crypto');

// --- Store ---
class TodoStore {
  constructor() {
    this._todos = new Map();
  }

  list() {
    return Array.from(this._todos.values()).reverse();
  }

  get(id) {
    return this._todos.get(id) || null;
  }

  create({ title, completed = false, reminderAt = null }) {
    const now = new Date().toISOString();
    const todo = {
      id: randomUUID(),
      title,
      completed: Boolean(completed),
      reminderAt,
      createdAt: now,
      updatedAt: now,
    };
    this._todos.set(todo.id, todo);
    return todo;
  }

  update(id, changes) {
    const existing = this._todos.get(id);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...('title' in changes ? { title: changes.title } : {}),
      ...('completed' in changes ? { completed: Boolean(changes.completed) } : {}),
      ...('reminderAt' in changes ? { reminderAt: changes.reminderAt } : {}),
      updatedAt: new Date().toISOString(),
    };
    this._todos.set(id, updated);
    return updated;
  }

  delete(id) {
    const todo = this._todos.get(id);
    if (!todo) return null;
    this._todos.delete(id);
    return todo;
  }

  clear() {
    this._todos.clear();
  }
}

const store = new TodoStore();

// --- Errors & validation ---
class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
  }
}

function validateTitle(title) {
  if (typeof title !== 'string' || title.trim().length === 0) {
    throw new ApiError(400, '"title" is required and must be a non-empty string');
  }
  if (title.trim().length > 500) {
    throw new ApiError(400, '"title" must be at most 500 characters');
  }
}

function validateReminderAt(reminderAt) {
  if (reminderAt === null) return;
  if (typeof reminderAt !== 'string') {
    throw new ApiError(400, '"reminderAt" must be a valid ISO 8601 UTC timestamp or null');
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z$/.exec(reminderAt);
  if (!match) {
    throw new ApiError(400, '"reminderAt" must be a valid ISO 8601 UTC timestamp or null');
  }

  const [, year, month, day, hour, minute, second] = match.map(Number);
  const date = new Date(reminderAt);
  if (Number.isNaN(date.getTime())
    || date.getUTCFullYear() !== year
    || date.getUTCMonth() + 1 !== month
    || date.getUTCDate() !== day
    || date.getUTCHours() !== hour
    || date.getUTCMinutes() !== minute
    || date.getUTCSeconds() !== second) {
    throw new ApiError(400, '"reminderAt" must be a valid ISO 8601 UTC timestamp or null');
  }
}

function validateCreate(body = {}) {
  validateTitle(body.title);
  if (body.completed !== undefined && typeof body.completed !== 'boolean') {
    throw new ApiError(400, '"completed" must be a boolean');
  }
  const reminderAt = body.reminderAt === undefined ? null : body.reminderAt;
  validateReminderAt(reminderAt);
  return {
    title: body.title.trim(),
    completed: body.completed === undefined ? false : body.completed,
    reminderAt,
  };
}

function validateUpdate(body = {}) {
  const hasTitle = body.title !== undefined;
  const hasCompleted = body.completed !== undefined;
  const hasReminderAt = Object.prototype.hasOwnProperty.call(body, 'reminderAt');
  if (!hasTitle && !hasCompleted && !hasReminderAt) {
    throw new ApiError(400, 'Provide at least one of "title" or "completed" to update');
  }
  const changes = {};
  if (hasTitle) {
    validateTitle(body.title);
    changes.title = body.title.trim();
  }
  if (hasCompleted) {
    if (typeof body.completed !== 'boolean') {
      throw new ApiError(400, '"completed" must be a boolean');
    }
    changes.completed = body.completed;
  }
  if (hasReminderAt) {
    validateReminderAt(body.reminderAt);
    changes.reminderAt = body.reminderAt;
  }
  return changes;
}

// --- App ---
function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/assets', express.static(path.join(__dirname, 'public')));

  app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  app.get('/api/todos', (req, res) => {
    res.json({ data: store.list() });
  });

  app.post('/api/todos', (req, res, next) => {
    try {
      const todo = store.create(validateCreate(req.body));
      res.status(201).json({ data: todo });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/todos/:id', (req, res, next) => {
    const todo = store.get(req.params.id);
    if (!todo) return next(new ApiError(404, `Todo "${req.params.id}" not found`));
    res.json({ data: todo });
  });

  app.put('/api/todos/:id', updateTodo);
  app.patch('/api/todos/:id', updateTodo);

  app.delete('/api/todos/:id', (req, res, next) => {
    const deleted = store.delete(req.params.id);
    if (!deleted) return next(new ApiError(404, `Todo "${req.params.id}" not found`));
    return res.status(204).send();
  });

  function updateTodo(req, res, next) {
    try {
      const updated = store.update(req.params.id, validateUpdate(req.body));
      if (!updated) return next(new ApiError(404, `Todo "${req.params.id}" not found`));
      res.json({ data: updated });
    } catch (err) {
      next(err);
    }
  }

  app.use((req, res, next) => {
    next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ApiError) {
      return res.status(err.statusCode).json({
        error: { message: err.message, status: err.statusCode },
      });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({
        error: { message: 'Malformed JSON in request body', status: 400 },
      });
    }
    console.error('Unexpected error:', err);
    return res.status(500).json({ error: { message: 'Internal server error', status: 500 } });
  });

  return app;
}

module.exports = { createApp, store, TodoStore };

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  createApp().listen(PORT, () => {
    console.log(`Todo API listening on http://localhost:${PORT}`);
  });
}
