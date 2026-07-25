# Todo List

A small Express todo API with a dependency-free browser UI. Todos are stored in memory, so restarting the server clears them.

## Run

```sh
npm install
npm start
```

Open the UI at [http://localhost:3000/](http://localhost:3000/). It loads existing todos and lets you create, rename, complete, and delete them. Run the automated tests with `npm test`.

## API

All todo responses (except a successful delete) wrap the todo or list in `{ "data": ... }`.

- `GET /health` returns service status.
- `GET /api/todos` lists todos, newest first.
- `GET /api/todos/:id` gets one todo.
- `POST /api/todos` creates a todo. Send JSON such as `{ "title": "Buy milk", "completed": false }`; `completed` is optional.
- `PUT /api/todos/:id` or `PATCH /api/todos/:id` updates a title and/or completion state. Send, for example, `{ "title": "Buy oat milk" }` or `{ "completed": true }`.
- `DELETE /api/todos/:id` permanently removes a todo. A successful request returns `204 No Content` with no response body.

Titles must be non-empty strings of at most 500 characters, and `completed` must be boolean. Missing todos, including an unknown delete ID, use the JSON error envelope. For example, deleting `missing` returns HTTP 404:

```json
{
  "error": {
    "message": "Todo \"missing\" not found",
    "status": 404
  }
}
```
