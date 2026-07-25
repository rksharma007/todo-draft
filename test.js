'use strict';

const request = require('supertest');
const { createApp, store, TodoStore } = require('./api');

const app = createApp();

async function createTodo(title = 'Write tests', completed) {
  const body = completed === undefined ? { title } : { title, completed };
  const res = await request(app).post('/api/todos').send(body);
  return res.body.data;
}

beforeEach(() => store.clear());

describe('GET /', () => {
  it('serves the frontend document', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.type).toMatch(/html/);
    expect(res.text).toContain('<title>Todo List</title>');
  });
});

describe('GET /health', () => {
  it('reports service health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('GET /api/todos', () => {
  it('returns an empty list', async () => {
    const res = await request(app).get('/api/todos');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [] });
  });

  it('returns todos newest first', async () => {
    const first = await createTodo('First');
    const second = await createTodo('Second');
    const res = await request(app).get('/api/todos');
    expect(res.body.data.map((t) => t.id)).toEqual([second.id, first.id]);
  });
});

describe('POST /api/todos', () => {
  it('creates a todo with defaults', async () => {
    const res = await request(app).post('/api/todos').send({ title: 'Buy milk' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ title: 'Buy milk', completed: false });
    expect(res.body.data.id).toEqual(expect.any(String));
  });

  it('trims title whitespace', async () => {
    const res = await request(app).post('/api/todos').send({ title: '  padded  ' });
    expect(res.body.data.title).toBe('padded');
  });

  it('honors completed flag', async () => {
    const res = await request(app)
      .post('/api/todos')
      .send({ title: 'Done', completed: true });
    expect(res.body.data.completed).toBe(true);
  });

  it('rejects missing title', async () => {
    const res = await request(app).post('/api/todos').send({});
    expect(res.status).toBe(400);
  });

  it('rejects empty title', async () => {
    const res = await request(app).post('/api/todos').send({ title: '   ' });
    expect(res.status).toBe(400);
  });

  it('rejects non-boolean completed', async () => {
    const res = await request(app)
      .post('/api/todos')
      .send({ title: 'x', completed: 'yes' });
    expect(res.status).toBe(400);
  });

  it('rejects malformed JSON', async () => {
    const res = await request(app)
      .post('/api/todos')
      .set('Content-Type', 'application/json')
      .send('{"title": ');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/todos/:id', () => {
  it('returns a single todo', async () => {
    const created = await createTodo('Find me');
    const res = await request(app).get(`/api/todos/${created.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(created.id);
  });

  it('returns 404 for unknown id', async () => {
    const res = await request(app).get('/api/todos/missing');
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/todos/:id', () => {
  it('deletes a todo with no response body and removes it from reads', async () => {
    const created = await createTodo('Delete me');
    const deleted = await request(app).delete(`/api/todos/${created.id}`);
    expect(deleted.status).toBe(204);
    expect(deleted.text).toBe('');

    const list = await request(app).get('/api/todos');
    expect(list.body.data.map((todo) => todo.id)).not.toContain(created.id);

    const fetched = await request(app).get(`/api/todos/${created.id}`);
    expect(fetched.status).toBe(404);
  });

  it('returns the established error for an unknown id', async () => {
    const res = await request(app).delete('/api/todos/missing');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { message: 'Todo "missing" not found', status: 404 },
    });
  });
});

describe('PUT/PATCH /api/todos/:id', () => {
  it('updates the title', async () => {
    const created = await createTodo('Old');
    const res = await request(app)
      .put(`/api/todos/${created.id}`)
      .send({ title: 'New' });
    expect(res.body.data.title).toBe('New');
  });

  it('toggles completed via PATCH', async () => {
    const created = await createTodo('Toggle');
    const res = await request(app)
      .patch(`/api/todos/${created.id}`)
      .send({ completed: true });
    expect(res.body.data.completed).toBe(true);
  });

  it('rejects empty update body', async () => {
    const created = await createTodo('No changes');
    const res = await request(app).patch(`/api/todos/${created.id}`).send({});
    expect(res.status).toBe(400);
  });

  it('returns 404 for unknown id', async () => {
    const res = await request(app).put('/api/todos/nope').send({ title: 'x' });
    expect(res.status).toBe(404);
  });
});

describe('unknown routes', () => {
  it('returns 404', async () => {
    const res = await request(app).get('/api/unknown');
    expect(res.status).toBe(404);
  });
});

describe('TodoStore', () => {
  let s;

  beforeEach(() => {
    s = new TodoStore();
  });

  it('creates with metadata', () => {
    const todo = s.create({ title: 'Test' });
    expect(todo.id).toEqual(expect.any(String));
    expect(todo.completed).toBe(false);
  });

  it('lists newest first', () => {
    const a = s.create({ title: 'A' });
    const b = s.create({ title: 'B' });
    expect(s.list().map((t) => t.id)).toEqual([b.id, a.id]);
  });

  it('gets and updates', () => {
    const todo = s.create({ title: 'Original' });
    expect(s.get(todo.id)).toEqual(todo);
    expect(s.get('missing')).toBeNull();
    const updated = s.update(todo.id, { completed: true });
    expect(updated.completed).toBe(true);
    expect(updated.title).toBe('Original');
    expect(s.update('missing', { title: 'x' })).toBeNull();
  });

  it('deletes existing todos and returns null for missing IDs', () => {
    const todo = s.create({ title: 'Delete me' });
    expect(s.delete(todo.id)).toEqual(todo);
    expect(s.get(todo.id)).toBeNull();
    expect(s.list()).toEqual([]);
    expect(s.delete('missing')).toBeNull();
  });

  it('clears all todos', () => {
    s.create({ title: 'One' });
    s.clear();
    expect(s.list()).toEqual([]);
  });
});
