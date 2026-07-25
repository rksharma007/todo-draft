(() => {
  'use strict';

  const form = document.querySelector('#create-form');
  const titleInput = document.querySelector('#new-title');
  const reminderInput = document.querySelector('#new-reminder-at');
  const list = document.querySelector('#todo-list');
  const error = document.querySelector('#error');
  const status = document.querySelector('#status');

  function showError(message) {
    error.textContent = message;
    error.hidden = false;
  }

  function clearError() {
    error.textContent = '';
    error.hidden = true;
  }

  async function api(url, options = {}) {
    let response;
    try {
      response = await fetch(url, options);
    } catch (err) {
      throw new Error('Unable to reach the todo service. Please try again.');
    }

    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      try {
        const body = await response.json();
        message = body.error?.message || message;
      } catch (err) {
        // A non-JSON error response still has a useful status above.
      }
      throw new Error(message);
    }
    return response.status === 204 ? null : response.json();
  }

  function localDateTimeToUtc(value) {
    return new Date(value).toISOString();
  }

  function utcToLocalDateTime(value) {
    if (!value) return '';
    const date = new Date(value);
    const pad = (number) => String(number).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
      + `T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function render(todos) {
    list.replaceChildren();
    if (todos.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'No todos yet.';
      list.append(empty);
      return;
    }

    todos.forEach((todo) => {
      const item = document.createElement('li');
      item.className = `todo${todo.completed ? ' completed' : ''}`;

      const toggle = document.createElement('input');
      toggle.type = 'checkbox';
      toggle.checked = todo.completed;
      toggle.setAttribute('aria-label', `Mark ${todo.title} complete`);
      toggle.addEventListener('change', () => updateTodo(todo.id, { completed: toggle.checked }));

      const title = document.createElement('input');
      title.type = 'text';
      title.value = todo.title;
      title.maxLength = 500;
      title.setAttribute('aria-label', 'Todo title');
      title.addEventListener('change', () => {
        if (title.value !== todo.title) updateTodo(todo.id, { title: title.value });
      });

      const reminder = document.createElement('input');
      reminder.type = 'datetime-local';
      reminder.value = utcToLocalDateTime(todo.reminderAt);
      reminder.setAttribute('aria-label', `Reminder for ${todo.title}`);
      reminder.addEventListener('change', () => {
        const reminderAt = reminder.value ? localDateTimeToUtc(reminder.value) : null;
        updateTodo(todo.id, { reminderAt });
      });

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Delete';
      remove.addEventListener('click', () => deleteTodo(todo.id));

      item.append(toggle, title, reminder, remove);
      list.append(item);
    });
  }

  async function loadTodos() {
    const result = await api('/api/todos');
    render(result.data);
  }

  async function perform(operation) {
    clearError();
    status.textContent = 'Saving…';
    try {
      await operation();
      await loadTodos();
      status.textContent = '';
    } catch (err) {
      status.textContent = '';
      showError(err.message);
    }
  }

  function updateTodo(id, changes) {
    return perform(() => api(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes),
    }));
  }

  function deleteTodo(id) {
    return perform(() => api(`/api/todos/${encodeURIComponent(id)}`, { method: 'DELETE' }));
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = titleInput.value;
    const reminderAt = reminderInput.value ? localDateTimeToUtc(reminderInput.value) : undefined;
    perform(async () => {
      const body = { title };
      if (reminderAt) body.reminderAt = reminderAt;
      await api('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      titleInput.value = '';
      reminderInput.value = '';
    });
  });

  loadTodos().catch((err) => showError(err.message));
})();
