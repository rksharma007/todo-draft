(() => {
  'use strict';

  const form = document.querySelector('#todo-form');
  const titleInput = document.querySelector('#todo-title');
  const list = document.querySelector('#todo-list');
  const emptyState = document.querySelector('#empty-state');
  const errorMessage = document.querySelector('#error-message');
  let todos = [];

  function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
  }

  function clearError() {
    errorMessage.textContent = '';
    errorMessage.hidden = true;
  }

  async function request(url, options) {
    let response;
    try {
      response = await fetch(url, options);
    } catch (_) {
      throw new Error('Request failed. Please try again.');
    }

    const contentType = response.headers.get('content-type') || '';
    let body = null;
    if (contentType.includes('application/json')) {
      try {
        body = await response.json();
      } catch (_) {
        // A malformed error response still gets the generic user-facing message below.
      }
    }
    if (!response.ok) {
      throw new Error(body && body.error && body.error.message
        ? body.error.message
        : 'Request failed. Please try again.');
    }
    return body;
  }

  function replaceTodo(updated) {
    todos = todos.map((todo) => todo.id === updated.id ? updated : todo);
  }

  function render() {
    list.replaceChildren();
    emptyState.hidden = todos.length > 0;
    todos.forEach((todo) => list.append(createTodoElement(todo)));
  }

  function createTodoElement(todo) {
    const item = document.createElement('li');
    item.className = `todo${todo.completed ? ' completed' : ''}`;
    item.dataset.id = todo.id;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = todo.completed;
    checkbox.setAttribute('aria-label', `Mark ${todo.title} complete`);
    checkbox.addEventListener('change', () => toggleTodo(todo.id, checkbox.checked));

    const title = document.createElement('span');
    title.className = 'todo-title';
    title.textContent = todo.title;

    const actions = document.createElement('div');
    actions.className = 'todo-actions';
    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.textContent = 'Edit';
    editButton.addEventListener('click', () => startEditing(todo, item));
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.textContent = 'Delete';
    deleteButton.addEventListener('click', () => deleteTodo(todo.id));

    actions.append(editButton, deleteButton);
    item.append(checkbox, title, actions);
    return item;
  }

  async function loadTodos() {
    try {
      const body = await request('/api/todos');
      todos = body.data;
      render();
      clearError();
    } catch (error) {
      showError(error.message);
    }
  }

  async function createTodo(event) {
    event.preventDefault();
    const title = titleInput.value.trim();
    if (!title) {
      showError('A todo title cannot be blank.');
      return;
    }
    try {
      const body = await request('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      todos.unshift(body.data);
      titleInput.value = '';
      render();
      clearError();
    } catch (error) {
      showError(error.message);
    }
  }

  async function toggleTodo(id, completed) {
    try {
      const body = await request(`/api/todos/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed }),
      });
      replaceTodo(body.data);
      render();
      clearError();
    } catch (error) {
      showError(error.message);
      render();
    }
  }

  function startEditing(todo, item) {
    const input = document.createElement('input');
    input.className = 'edit-input';
    input.type = 'text';
    input.maxLength = 500;
    input.value = todo.title;
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Save';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    const saveEdit = () => editTodo(todo.id, input.value, item);
    save.addEventListener('click', saveEdit);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') saveEdit();
      if (event.key === 'Escape') render();
    });
    cancel.addEventListener('click', render);
    item.replaceChildren(input, save, cancel);
    input.focus();
  }

  async function editTodo(id, value, item) {
    const title = value.trim();
    if (!title) {
      showError('A todo title cannot be blank.');
      return;
    }
    try {
      const body = await request(`/api/todos/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      replaceTodo(body.data);
      render();
      clearError();
    } catch (error) {
      showError(error.message);
      // Keep the edit control and its entered value available after a failed request.
      item.querySelector('.edit-input').focus();
    }
  }

  async function deleteTodo(id) {
    try {
      await request(`/api/todos/${encodeURIComponent(id)}`, { method: 'DELETE' });
      todos = todos.filter((todo) => todo.id !== id);
      render();
      clearError();
    } catch (error) {
      showError(error.message);
    }
  }

  form.addEventListener('submit', createTodo);
  loadTodos();
})();
