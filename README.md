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
- `POST /api/todos` creates a todo. Send JSON such as `{ "title": "Buy milk", "completed": false, "reminderAt": "2026-07-25T12:30:00.000Z" }`; `completed` and `reminderAt` are optional.
- `PUT /api/todos/:id` or `PATCH /api/todos/:id` updates a title, completion state, and/or reminder. Send, for example, `{ "title": "Buy oat milk" }`, `{ "completed": true }`, or `{ "reminderAt": "2026-07-25T12:30:00.000Z" }`.
- `DELETE /api/todos/:id` permanently removes a todo. A successful request returns `204 No Content` with no response body.

Each todo includes `reminderAt`, which defaults to `null`. A reminder must be `null` or a valid UTC ISO-8601 timestamp ending in `Z`. On update, omitting `reminderAt` preserves its current value, a timestamp sets or replaces it, and `{ "reminderAt": null }` clears it. Invalid values return HTTP 400 with the message `"reminderAt" must be a valid ISO 8601 UTC timestamp or null` in the standard error envelope.

For example, a created todo response includes the reminder:

```json
{
  "data": {
    "id": "...",
    "title": "Buy milk",
    "completed": false,
    "reminderAt": "2026-07-25T12:30:00.000Z"
  }
}
```

Reminders are in-memory only: they do not schedule or send notifications.

Titles must be non-empty strings of at most 500 characters, and `completed` must be boolean. Missing todos, including an unknown delete ID, use the JSON error envelope. For example, deleting `missing` returns HTTP 404:

```json
{
  "error": {
    "message": "Todo \"missing\" not found",
    "status": 404
  }
}
```
