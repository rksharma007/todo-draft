(() => {
  'use strict';

  const form = document.querySelector('#new-todo-form');
  const titleInput = document.querySelector('#new-title');
  const list = document.querySelector('#todo-list');
  const message = document.querySelector('#message');
  let todos = [];

  function showMessage(text, type = '') {
    message.textContent = text;
    message.className = type;
  }

  function showState(text) {
    const item = document.createElement('li');
    item.className = 'state';
    item.textContent = text;
    list.replaceChildren(item);
  }

  async function api(url, options) {
    let response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      throw new Error('Network error. Please try again.');
    }
    if (!response.ok) {
      let detail = '';
      try { detail = (await response.json()).error.message; } catch (error) { /* no error payload */ }
      throw new Error(detail || `Request failed (${response.status}).`);
    }
    return response.status === 204 ? null : response.json();
  }

  function requestOptions(method, body) {
    return body === undefined ? { method } : {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    };
  }

  function render() {
    list.replaceChildren();
    if (todos.length === 0) {
      showState('No todos yet. Add one above.');
      return;
    }
    todos.forEach((todo) => list.append(renderTodo(todo)));
  }

  function renderTodo(todo) {
    const item = document.createElement('li');
    item.className = `todo${todo.completed ? ' completed' : ''}`;

    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = todo.completed;
    toggle.setAttribute('aria-label', `Mark ${todo.title} complete`);
    toggle.addEventListener('change', async () => {
      toggle.checked = todo.completed; // do not optimistically alter the displayed todo
      try {
        const result = await api(`/api/todos/${encodeURIComponent(todo.id)}`, requestOptions('PATCH', { completed: !todo.completed }));
        replaceTodo(result.data);
        showMessage('');
      } catch (error) { showMessage(error.message, 'error'); }
    });

    const title = document.createElement('span');
    title.className = 'todo-title';
    title.textContent = todo.title;

    const actions = document.createElement('div');
    actions.className = 'todo-actions';
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = 'Edit';
    edit.addEventListener('click', () => beginEdit(todo, item));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete';
    remove.textContent = 'Delete';
    remove.addEventListener('click', async () => {
      remove.disabled = true;
      try {
        await api(`/api/todos/${encodeURIComponent(todo.id)}`, requestOptions('DELETE'));
        todos = todos.filter((current) => current.id !== todo.id);
        render();
        showMessage('');
      } catch (error) {
        remove.disabled = false;
        showMessage(error.message, 'error');
      }
    });
    actions.append(edit, remove);
    item.append(toggle, title, actions);
    return item;
  }

  function beginEdit(todo, item) {
    const input = document.createElement('input');
    input.className = 'edit-input';
    input.value = todo.title;
    input.maxLength = 500;
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Save';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', render);
    save.addEventListener('click', async () => {
      const title = input.value.trim();
      if (!title) { showMessage('A todo title cannot be empty.', 'validation'); return; }
      save.disabled = true;
      try {
        const result = await api(`/api/todos/${encodeURIComponent(todo.id)}`, requestOptions('PUT', { title }));
        replaceTodo(result.data);
        showMessage('');
      } catch (error) {
        save.disabled = false;
        showMessage(error.message, 'error');
      }
    });
    item.replaceChildren(input, save, cancel);
    input.focus();
  }

  function replaceTodo(updated) {
    todos = todos.map((todo) => todo.id === updated.id ? updated : todo);
    render();
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const title = titleInput.value.trim();
    if (!title) { showMessage('A todo title cannot be empty.', 'validation'); return; }
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      const result = await api('/api/todos', requestOptions('POST', { title }));
      todos.unshift(result.data);
      titleInput.value = '';
      render();
      showMessage('');
    } catch (error) {
      showMessage(error.message, 'error');
    } finally { submit.disabled = false; }
  });

  async function loadTodos() {
    showState('Loading todos…');
    try {
      const result = await api('/api/todos');
      todos = result.data;
      render();
      showMessage('');
    } catch (error) {
      showState('Unable to load todos.');
      showMessage(error.message, 'error');
    }
  }

  loadTodos();
})();
