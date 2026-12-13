'use strict';

const STORAGE_KEYS = {
  users: 'kn-users',
  session: 'kn-session',
  theme: 'kn-theme',
  recipes: 'kn-recipes'
};

const ADMIN_LOGIN = 'admin';
const ADMIN_PASSWORD = '12345678';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const CATEGORY_NAMES = {
  pasta: 'Паста',
  soups: 'Супи',
  salads: 'Салати',
  desserts: 'Десерти'
};

const HEART_ICON = '<svg class="icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M12 20.3 4.6 13a4.7 4.7 0 0 1 6.6-6.7l.8.8.8-.8A4.7 4.7 0 0 1 19.4 13Z" fill="none" stroke="currentColor" ' +
  'stroke-width="1.8" stroke-linejoin="round"/></svg>';

function readJSON(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn('Не вдалося зберегти дані:', error);
    return false;
  }
}

function readSetting(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function writeSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn('Не вдалося зберегти налаштування:', error);
  }
}

function getUsers() {
  return readJSON(STORAGE_KEYS.users, []);
}

function saveUsers(users) {
  return writeJSON(STORAGE_KEYS.users, users);
}

function updateUser(changedUser) {
  const users = getUsers().map(function (user) {
    return user.email === changedUser.email ? changedUser : user;
  });
  saveUsers(users);
}

function getRecipes() {
  return readJSON(STORAGE_KEYS.recipes, []);
}

function saveRecipes(recipes) {
  return writeJSON(STORAGE_KEYS.recipes, recipes);
}

function getVisibleRecipes() {
  return getRecipes().filter(function (recipe) { return !recipe.hidden; });
}

function startSession(email, remember) {
  try {
    localStorage.removeItem(STORAGE_KEYS.session);
    sessionStorage.removeItem(STORAGE_KEYS.session);
    (remember ? localStorage : sessionStorage).setItem(STORAGE_KEYS.session, email);
  } catch (error) {
    console.warn('Не вдалося зберегти сесію:', error);
  }
}

function endSession() {
  try {
    localStorage.removeItem(STORAGE_KEYS.session);
    sessionStorage.removeItem(STORAGE_KEYS.session);
  } catch (error) {
    console.warn(error);
  }
}

function getCurrentUser() {
  let email = null;
  try {
    email = localStorage.getItem(STORAGE_KEYS.session) || sessionStorage.getItem(STORAGE_KEYS.session);
  } catch (error) {
    return null;
  }
  if (!email) {
    return null;
  }
  return getUsers().find(function (user) { return user.email === email; }) || null;
}

function isAdmin(user) {
  return Boolean(user && user.role === 'admin');
}

async function hashPassword(password) {
  if (window.crypto && window.crypto.subtle && window.TextEncoder) {
    const bytes = new TextEncoder().encode(password);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map(function (byte) { return byte.toString(16).padStart(2, '0'); })
      .join('');
  }
  let hash = 0;
  for (const char of password) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  return 'simple-' + hash;
}

async function createAdmin() {
  const users = getUsers();
  if (users.some(isAdmin)) {
    return;
  }
  users.push({
    name: 'Адміністратор',
    email: ADMIN_LOGIN,
    role: 'admin',
    passwordHash: await hashPassword(ADMIN_PASSWORD),
    pro: true,
    likes: [],
    createdAt: new Date().toISOString()
  });
  saveUsers(users);
}

function firstName(fullName) {
  return fullName.trim().split(/\s+/)[0];
}

function plural(number, one, few, many) {
  const last = number % 10;
  const lastTwo = number % 100;
  if (last === 1 && lastTwo !== 11) {
    return one;
  }
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) {
    return few;
  }
  return many;
}

function formatTime(minutes) {
  if (minutes < 60) {
    return minutes + ' хв';
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours + ' год' + (rest ? ' ' + rest + ' хв' : '');
}

function formatDate(isoDate) {
  return new Date(isoDate).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
}

function recipeLink(id) {
  return id.indexOf('u') === 0 ? 'recipe-item.html?id=' + id : 'recipe-item.html';
}

const popup = document.createElement('div');
popup.className = 'popup';
popup.setAttribute('role', 'status');
document.body.append(popup);
let popupTimer = null;

function showMessage(text, link) {
  popup.textContent = text;
  if (link) {
    const a = document.createElement('a');
    a.href = link.href;
    a.textContent = link.text;
    popup.append(' ', a);
  }
  popup.classList.add('show');
  clearTimeout(popupTimer);
  popupTimer = setTimeout(function () {
    popup.classList.remove('show');
  }, link ? 5000 : 2500);
}

const themeButton = document.getElementById('theme-toggle');

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.body.classList.toggle('dark-theme', isDark);
  if (themeButton) {
    themeButton.setAttribute('aria-pressed', String(isDark));
  }
}

applyTheme(readSetting(STORAGE_KEYS.theme) || 'light');

if (themeButton) {
  themeButton.addEventListener('click', function () {
    const newTheme = document.body.classList.contains('dark-theme') ? 'light' : 'dark';
    applyTheme(newTheme);
    writeSetting(STORAGE_KEYS.theme, newTheme);
  });
}

document.querySelectorAll('.nav a').forEach(function (link) {
  link.addEventListener('mouseenter', function () {
    link.classList.add('hover');
  });
  link.addEventListener('mouseleave', function () {
    link.classList.remove('hover');
  });
});

const footerDate = document.getElementById('footer-date');
if (footerDate) {
  const today = new Date().toLocaleDateString('uk-UA', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
  footerDate.textContent = 'Сьогодні: ' + today;
}

const moreButton = document.getElementById('show-more');
const moreText = document.getElementById('tech-details');

if (moreButton && moreText) {
  moreButton.addEventListener('click', function () {
    const isOpen = !moreText.hidden;
    moreText.hidden = isOpen;
    moreButton.setAttribute('aria-expanded', String(!isOpen));
    moreButton.textContent = isOpen ? 'Показати більше' : 'Сховати';
  });
}

function styleProLabels(user) {
  const labels = document.querySelectorAll('.pro-label');
  labels.forEach(function (label) {
    if (user && user.pro) {
      label.style.backgroundColor = 'var(--orange)';
      label.style.color = 'var(--btn-text)';
      label.title = 'Доступно у вашій підписці';
    } else {
      label.style.backgroundColor = '';
      label.style.color = '';
      label.title = 'Рецепт для підписників PRO';
    }
  });
}

const main = document.querySelector('main');
const noteBox = document.createElement('div');
noteBox.className = 'container';
const note = document.createElement('p');
note.className = 'note';
noteBox.append(note);
if (main) {
  main.append(noteBox);
}

function renderNote(user) {
  note.textContent = '';
  const link = document.createElement('a');
  link.href = 'login.html';
  if (user) {
    note.append('Ви увійшли як ' + user.name + '. Вподобано рецептів: ' + user.likes.length + '. ');
    link.textContent = 'Ваш акаунт';
  } else {
    note.append('Увійдіть або зареєструйтеся, щоб вподобувати рецепти та публікувати власні. ');
    link.textContent = 'Увійти';
  }
  note.append(link);
}

function createRecipeImage(recipe, className) {
  if (recipe.photo) {
    const img = document.createElement('img');
    img.className = className + ' plate user-photo';
    img.src = recipe.photo;
    img.alt = recipe.title + ' - фото автора рецепта';
    img.width = 400;
    img.height = 400;
    return img;
  }
  const empty = document.createElement('div');
  empty.className = className + ' plate empty-plate';
  empty.setAttribute('aria-hidden', 'true');
  empty.textContent = recipe.title.trim().charAt(0).toUpperCase();
  return empty;
}

function recipeInfo(recipe) {
  return formatTime(recipe.time) + ' · ' + recipe.portions + ' ' +
    plural(recipe.portions, 'порція', 'порції', 'порцій') + ' · ' + recipe.kcal + ' ккал';
}

function createRecipeCard(recipe) {
  const card = document.createElement('article');
  card.className = 'card';
  card.dataset.id = recipe.id;
  card.dataset.title = recipe.title;
  card.dataset.category = recipe.category;
  card.append(createRecipeImage(recipe, 'card-img'));

  const content = document.createElement('div');
  content.className = 'card-content';

  const title = document.createElement('h3');
  title.className = 'card-title';
  const link = document.createElement('a');
  link.href = recipeLink(recipe.id);
  link.textContent = recipe.title;
  title.append(link);

  const info = document.createElement('p');
  info.className = 'card-info';
  info.textContent = recipeInfo(recipe);

  const text = document.createElement('p');
  text.className = 'card-text';
  text.textContent = recipe.description;

  const bottom = document.createElement('div');
  bottom.className = 'card-bottom';
  const author = document.createElement('p');
  author.className = 'card-author';
  author.textContent = 'Автор: ' + recipe.author;
  const like = document.createElement('button');
  like.className = 'like-btn';
  like.type = 'button';
  like.dataset.recipe = recipe.id;
  like.dataset.title = recipe.title;
  like.dataset.likes = '0';
  like.innerHTML = HEART_ICON + '<span>0</span>';
  bottom.append(author, like);

  content.append(title, info, text, bottom);
  card.append(content);
  return card;
}

function showUserRecipesInCatalog() {
  const catalog = document.querySelector('.catalog');
  if (!catalog) {
    return;
  }
  getVisibleRecipes().forEach(function (recipe) {
    const category = document.getElementById(recipe.category);
    if (category) {
      category.querySelector('.cards').append(createRecipeCard(recipe));
    }
  });
  catalog.querySelectorAll('.category').forEach(function (category) {
    category.classList.toggle('category-wide', category.querySelectorAll('.card').length > 1);
  });
}

function updateCategoryCounts() {
  const recipes = getVisibleRecipes();
  document.querySelectorAll('[data-category][data-count]').forEach(function (element) {
    const added = recipes.filter(function (recipe) { return recipe.category === element.dataset.category; }).length;
    const total = Number(element.dataset.count) + added;
    element.textContent = element.classList.contains('category-count')
      ? total + ' ' + plural(total, 'рецепт', 'рецепти', 'рецептів')
      : total;
  });
}

showUserRecipesInCatalog();
updateCategoryCounts();

const recipePage = document.querySelector('article.recipe');
const recipeId = new URLSearchParams(window.location.search).get('id');

function showRecipeNotFound() {
  recipePage.textContent = '';
  const back = document.createElement('a');
  back.className = 'back-link';
  back.href = 'catalog.html';
  back.textContent = '← До каталогу';
  const title = document.createElement('h1');
  title.textContent = 'Рецепт не знайдено';
  const text = document.createElement('p');
  text.className = 'recipe-desc';
  text.textContent = 'Можливо, автор видалив рецепт або його приховав адміністратор.';
  recipePage.append(back, title, text);
}

function showUserRecipe(recipe) {
  document.title = recipe.title + ' - KitchenNotes';
  const current = document.querySelector('.nav [aria-current]');
  if (current) {
    current.removeAttribute('aria-current');
  }
  recipePage.querySelector('h1').textContent = recipe.title;
  recipePage.querySelector('.recipe-desc').textContent = recipe.description;

  const facts = recipePage.querySelectorAll('.recipe-facts div');
  facts[0].querySelector('dd').textContent = formatTime(recipe.time);
  facts[1].querySelector('dd').textContent = recipe.portions;
  facts[2].querySelector('dd').textContent = recipe.kcal + ' ккал';
  facts[3].querySelector('dt').textContent = 'Категорія';
  facts[3].querySelector('dd').textContent = CATEGORY_NAMES[recipe.category];

  recipePage.querySelector('.recipe-info .card-author').textContent = 'Автор: ' + recipe.author;
  const like = recipePage.querySelector('.recipe-info .like-btn');
  like.dataset.recipe = recipe.id;
  like.dataset.title = recipe.title;
  like.dataset.likes = '0';

  const oldImage = recipePage.querySelector('.recipe-img');
  oldImage.replaceWith(createRecipeImage(recipe, 'recipe-img'));

  recipePage.querySelector('.ingredients-note').textContent =
    'На ' + recipe.portions + ' ' + plural(recipe.portions, 'порцію', 'порції', 'порцій');
  const ingredients = recipePage.querySelector('.ingredients ul');
  ingredients.textContent = '';
  recipe.ingredients.forEach(function (line) {
    const parts = line.split(/\s[\u2014\u2013-]\s/);
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = parts[0];
    li.append(name);
    if (parts[1]) {
      const amount = document.createElement('span');
      amount.textContent = parts.slice(1).join(' - ');
      li.append(' ', amount);
    }
    ingredients.append(li);
  });

  const steps = recipePage.querySelector('.steps ol');
  steps.textContent = '';
  recipe.steps.forEach(function (step) {
    const li = document.createElement('li');
    li.textContent = step;
    steps.append(li);
  });

  const nutrition = recipePage.querySelector('.nutrition');
  if (nutrition) {
    nutrition.hidden = true;
  }
  const timerMinutes = document.getElementById('timer-minutes');
  if (timerMinutes) {
    timerMinutes.value = Math.min(120, recipe.time);
    recipePage.querySelector('.timer-hint').textContent = 'Час приготування за рецептом: ' + formatTime(recipe.time) + '.';
  }
}

if (recipePage && recipeId) {
  const recipe = getRecipes().find(function (item) { return item.id === recipeId; });
  if (!recipe || (recipe.hidden && !isAdmin(getCurrentUser()))) {
    showRecipeNotFound();
  } else {
    showUserRecipe(recipe);
  }
}

function renderLikes(user) {
  const users = getUsers();
  document.querySelectorAll('.like-btn[data-recipe]').forEach(function (button) {
    const id = button.dataset.recipe;
    const likedBy = users.filter(function (item) {
      return item.likes.some(function (like) { return like.id === id; });
    }).length;
    const liked = Boolean(user && user.likes.some(function (like) { return like.id === id; }));
    const count = Number(button.dataset.likes) + likedBy;
    button.setAttribute('aria-pressed', String(liked));
    button.setAttribute('aria-label', 'Подобається, ' + count);
    button.querySelector('span').textContent = count;
  });
}

document.addEventListener('click', function (event) {
  const button = event.target.closest('.like-btn[data-recipe]');
  if (!button) {
    return;
  }
  const user = getCurrentUser();
  if (!user) {
    showMessage('Щоб вподобати рецепт, увійдіть в акаунт.', { href: 'login.html', text: 'Увійти' });
    return;
  }
  const id = button.dataset.recipe;
  const alreadyLiked = user.likes.some(function (like) { return like.id === id; });
  if (alreadyLiked) {
    user.likes = user.likes.filter(function (like) { return like.id !== id; });
  } else {
    user.likes.push({ id: id, title: button.dataset.title });
  }
  updateUser(user);
  renderAuthState();
});

const searchForm = document.getElementById('catalog-search');
const searchInput = document.getElementById('search-input');
const categorySelect = document.getElementById('filter-category');
const noResults = document.getElementById('catalog-empty');

function filterRecipes() {
  const query = searchInput.value.trim().toLowerCase();
  const category = categorySelect.value;
  let visibleCount = 0;

  document.querySelectorAll('.catalog .card').forEach(function (card) {
    const matchesText = card.dataset.title.toLowerCase().includes(query);
    const matchesCategory = category === 'all' || card.dataset.category === category;
    card.hidden = !(matchesText && matchesCategory);
    if (!card.hidden) {
      visibleCount++;
    }
  });

  document.querySelectorAll('.category').forEach(function (group) {
    group.hidden = group.querySelectorAll('.card:not([hidden])').length === 0;
  });

  noResults.textContent = visibleCount === 0
    ? 'За вашим запитом рецептів не знайдено. Спробуйте іншу назву або категорію.'
    : '';
}

if (searchForm) {
  searchInput.addEventListener('input', filterRecipes);
  categorySelect.addEventListener('change', filterRecipes);
  searchForm.addEventListener('submit', function (event) {
    event.preventDefault();
    filterRecipes();
  });
}

const timer = document.getElementById('timer');

if (timer) {
  const minutesInput = document.getElementById('timer-minutes');
  const display = document.getElementById('timer-display');
  const startButton = document.getElementById('timer-start');
  const resetButton = document.getElementById('timer-reset');
  let secondsLeft = 0;
  let intervalId = null;

  function getMinutes() {
    const minutes = Math.round(Number(minutesInput.value));
    return Math.min(120, Math.max(1, minutes || 1));
  }

  function showTime() {
    const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const seconds = String(secondsLeft % 60).padStart(2, '0');
    display.textContent = minutes + ':' + seconds;
  }

  function stopTimer() {
    clearInterval(intervalId);
    intervalId = null;
    timer.classList.remove('running');
    startButton.textContent = 'Старт';
  }

  function resetTimer() {
    stopTimer();
    timer.classList.remove('done');
    secondsLeft = getMinutes() * 60;
    showTime();
  }

  startButton.addEventListener('click', function () {
    if (intervalId) {
      stopTimer();
      startButton.textContent = 'Продовжити';
      return;
    }
    if (secondsLeft === 0) {
      resetTimer();
    }
    timer.classList.add('running');
    timer.classList.remove('done');
    startButton.textContent = 'Пауза';
    intervalId = setInterval(function () {
      secondsLeft--;
      showTime();
      if (secondsLeft <= 0) {
        stopTimer();
        timer.classList.add('done');
        showMessage('Час вийшов! Перевірте страву.');
      }
    }, 1000);
  });

  resetButton.addEventListener('click', resetTimer);
  minutesInput.addEventListener('change', resetTimer);
  resetTimer();
}

function countLines(text) {
  return text.split('\n').filter(function (line) { return line.trim() !== ''; }).length;
}

function inRange(value, min, max) {
  const number = Number(value);
  return value.trim() !== '' && Number.isInteger(number) && number >= min && number <= max;
}

const RULES = {
  name: function (value) {
    return value.trim().length >= 3 ? '' : "Вкажіть ім'я: щонайменше 3 символи.";
  },
  email: function (value) {
    return EMAIL_PATTERN.test(value.trim()) ? '' : 'Вкажіть адресу у форматі name@example.com.';
  },
  login: function (value) {
    const login = value.trim();
    return login.toLowerCase() === ADMIN_LOGIN || EMAIL_PATTERN.test(login)
      ? ''
      : 'Вкажіть пошту у форматі name@example.com або логін.';
  },
  message: function (value) {
    return value.trim().length >= 10 ? '' : 'Напишіть повідомлення: щонайменше 10 символів.';
  },
  password: function (value) {
    return value.length >= 8 ? '' : 'Пароль має містити щонайменше 8 символів.';
  },
  title: function (value) {
    return value.trim().length >= 3 ? '' : 'Вкажіть назву: щонайменше 3 символи.';
  },
  category: function (value) {
    return value ? '' : 'Оберіть категорію.';
  },
  time: function (value) {
    return inRange(value, 1, 600) ? '' : 'Від 1 до 600 хвилин.';
  },
  portions: function (value) {
    return inRange(value, 1, 20) ? '' : 'Від 1 до 20 порцій.';
  },
  kcal: function (value) {
    return inRange(value, 0, 3000) ? '' : 'Від 0 до 3000 ккал.';
  },
  description: function (value) {
    return value.trim().length >= 10 ? '' : 'Опишіть страву: щонайменше 10 символів.';
  },
  ingredients: function (value) {
    return countLines(value) >= 2 ? '' : 'Додайте щонайменше 2 інгредієнти, кожен з нового рядка.';
  },
  steps: function (value) {
    return countLines(value) >= 2 ? '' : 'Додайте щонайменше 2 кроки, кожен з нового рядка.';
  },
  photo: function (value, input) {
    const file = input.files[0];
    if (!file) {
      return '';
    }
    return file.type.indexOf('image/') === 0 && file.size <= 10 * 1024 * 1024 ? '' : 'Оберіть файл зображення до 10 МБ.';
  }
};

function setFieldError(input, message) {
  const group = input.closest('.form-group');
  const errorText = document.getElementById(input.id + '-error');
  if (message) {
    group.classList.add('error');
    input.setAttribute('aria-invalid', 'true');
    if (errorText) {
      errorText.textContent = message;
    }
  } else {
    group.classList.remove('error');
    input.removeAttribute('aria-invalid');
  }
}

function validateForm(form, fields) {
  let firstInvalid = null;
  Object.keys(fields).forEach(function (id) {
    const input = form.querySelector('#' + id);
    const message = RULES[fields[id]](input.value, input);
    setFieldError(input, message);
    if (message && !firstInvalid) {
      firstInvalid = input;
    }
  });
  if (firstInvalid) {
    firstInvalid.focus();
  }
  return firstInvalid === null;
}

function watchFields(form, fields) {
  form.addEventListener('input', function (event) {
    const id = event.target.id;
    if (fields[id] && event.target.closest('.form-group').classList.contains('error')) {
      setFieldError(event.target, RULES[fields[id]](event.target.value, event.target));
    }
  });
}

const contactForm = document.getElementById('contact-form');

if (contactForm) {
  const contactFields = { name: 'name', email: 'email', message: 'message' };
  const successBox = document.getElementById('form-success');
  const successText = document.getElementById('form-success-text');
  watchFields(contactForm, contactFields);

  contactForm.addEventListener('submit', function (event) {
    event.preventDefault();

    const data = Object.fromEntries(new FormData(contactForm));
    console.log("Дані форми зворотного зв'язку:");
    console.table(data);

    if (!validateForm(contactForm, contactFields)) {
      successBox.hidden = true;
      return;
    }

    successText.textContent = 'Дякуємо, ' + data.name.trim() + '! Відповідь надійде на ' + data.email.trim() + '.';
    successBox.hidden = false;
    successBox.focus();
    contactForm.reset();
  });

  contactForm.addEventListener('input', function () {
    successBox.hidden = true;
  });
}

const registerForm = document.getElementById('register-form');

if (registerForm) {
  const registerFields = { 'reg-name': 'name', 'reg-email': 'email', 'reg-password': 'password' };
  const registerError = document.getElementById('register-error');
  watchFields(registerForm, registerFields);

  registerForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    registerError.hidden = true;
    if (!validateForm(registerForm, registerFields)) {
      return;
    }

    const name = registerForm.querySelector('#reg-name').value.trim();
    const emailInput = registerForm.querySelector('#reg-email');
    const email = emailInput.value.trim().toLowerCase();
    const password = registerForm.querySelector('#reg-password').value;

    const users = getUsers();
    if (users.some(function (user) { return user.email === email; })) {
      setFieldError(emailInput, 'Акаунт із такою поштою вже існує. Увійдіть у формі ліворуч.');
      emailInput.focus();
      return;
    }

    users.push({
      name: name,
      email: email,
      role: 'user',
      passwordHash: await hashPassword(password),
      pro: false,
      likes: [],
      createdAt: new Date().toISOString()
    });
    saveUsers(users);
    startSession(email, true);
    registerForm.reset();
    renderAuthState();
    showMessage('Акаунт створено. Вітаємо, ' + firstName(name) + '!');
  });
}

const loginForm = document.getElementById('login-form');

if (loginForm) {
  const loginFields = { 'login-email': 'login', 'login-password': 'password' };
  const loginError = document.getElementById('login-error');
  watchFields(loginForm, loginFields);

  loginForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    loginError.hidden = true;
    if (!validateForm(loginForm, loginFields)) {
      return;
    }

    await createAdmin();
    const email = loginForm.querySelector('#login-email').value.trim().toLowerCase();
    const password = loginForm.querySelector('#login-password').value;
    const remember = loginForm.querySelector('#remember').checked;
    const user = getUsers().find(function (item) { return item.email === email; });

    if (!user || user.passwordHash !== await hashPassword(password)) {
      loginError.textContent = 'Неправильна пошта, логін або пароль.';
      loginError.hidden = false;
      return;
    }

    startSession(email, remember);
    loginForm.reset();
    renderAuthState();
    showMessage('Вітаємо, ' + firstName(user.name) + '!');
  });
}

function resizePhoto(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () {
      const image = new Image();
      image.onload = function () {
        const size = 480;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        context.fillStyle = '#FDFBF7';
        context.fillRect(0, 0, size, size);
        const side = Math.min(image.width, image.height);
        const x = (image.width - side) / 2;
        const y = (image.height - side) / 2;
        context.drawImage(image, x, y, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      image.onerror = reject;
      image.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function textLines(text) {
  return text.split('\n').map(function (line) { return line.trim(); }).filter(function (line) { return line !== ''; });
}

const publishForm = document.getElementById('publish-form');

if (publishForm) {
  const publishFields = {
    'pub-title': 'title',
    'pub-category': 'category',
    'pub-time': 'time',
    'pub-portions': 'portions',
    'pub-kcal': 'kcal',
    'pub-desc': 'description',
    'pub-ingredients': 'ingredients',
    'pub-steps': 'steps',
    'pub-photo': 'photo'
  };
  watchFields(publishForm, publishFields);
  publishForm.addEventListener('change', function (event) {
    if (event.target.id === 'pub-photo' || event.target.id === 'pub-category') {
      setFieldError(event.target, RULES[publishFields[event.target.id]](event.target.value, event.target));
    }
  });

  publishForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    const user = getCurrentUser();
    if (!user || !user.pro) {
      return;
    }
    if (!validateForm(publishForm, publishFields)) {
      return;
    }

    const value = function (id) { return publishForm.querySelector('#' + id).value; };
    const file = publishForm.querySelector('#pub-photo').files[0];
    let photo = '';
    if (file) {
      try {
        photo = await resizePhoto(file);
      } catch (error) {
        setFieldError(publishForm.querySelector('#pub-photo'), 'Не вдалося прочитати фото. Оберіть інший файл.');
        return;
      }
    }

    const recipe = {
      id: 'u' + Date.now(),
      title: value('pub-title').trim(),
      category: value('pub-category'),
      time: Number(value('pub-time')),
      portions: Number(value('pub-portions')),
      kcal: Number(value('pub-kcal')),
      description: value('pub-desc').trim(),
      ingredients: textLines(value('pub-ingredients')),
      steps: textLines(value('pub-steps')),
      photo: photo,
      author: user.name,
      authorEmail: user.email,
      createdAt: new Date().toISOString(),
      hidden: false
    };

    const recipes = getRecipes();
    recipes.push(recipe);
    if (!saveRecipes(recipes)) {
      setFieldError(publishForm.querySelector('#pub-photo'), 'Браузеру не вистачає місця. Спробуйте опублікувати рецепт без фото.');
      return;
    }
    publishForm.reset();
    renderAuthState();
    showMessage('Рецепт «' + recipe.title + '» опубліковано.', { href: recipeLink(recipe.id), text: 'Переглянути' });
  });
}

function deleteRecipe(id) {
  saveRecipes(getRecipes().filter(function (recipe) { return recipe.id !== id; }));
  const users = getUsers().map(function (user) {
    user.likes = user.likes.filter(function (like) { return like.id !== id; });
    return user;
  });
  saveUsers(users);
}

const accountSection = document.getElementById('account');

if (accountSection) {
  document.getElementById('pro-toggle').addEventListener('click', function () {
    const user = getCurrentUser();
    if (!user) {
      return;
    }
    user.pro = !user.pro;
    updateUser(user);
    renderAuthState();
    showMessage(user.pro ? 'Підписку PRO підключено. Тепер ви можете публікувати рецепти.' : 'Підписку PRO вимкнено.');
  });

  document.getElementById('logout').addEventListener('click', function () {
    endSession();
    renderAuthState();
    showMessage('Ви вийшли з акаунта.');
  });

  document.getElementById('my-recipes').addEventListener('click', function (event) {
    const button = event.target.closest('[data-delete]');
    if (button && confirm('Видалити рецепт «' + button.dataset.title + '»?')) {
      deleteRecipe(button.dataset.delete);
      renderAuthState();
      showMessage('Рецепт видалено.');
    }
  });
}

function renderList(list, items, emptyText, emptyLink) {
  list.textContent = '';
  if (items.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-text';
    empty.append(emptyText + ' ');
    if (emptyLink) {
      const link = document.createElement('a');
      link.href = emptyLink.href;
      link.textContent = emptyLink.text;
      empty.append(link);
    }
    list.append(empty);
    return;
  }
  items.forEach(function (item) {
    list.append(item);
  });
}

function renderAccount(user) {
  if (!accountSection) {
    return;
  }
  document.getElementById('login').hidden = Boolean(user);
  document.getElementById('register').hidden = Boolean(user);
  const wasHidden = accountSection.hidden;
  accountSection.hidden = !user;
  if (!user) {
    return;
  }

  document.getElementById('account-name').textContent = user.name;
  document.getElementById('account-email').textContent = isAdmin(user) ? 'Admin (логін адміністратора)' : user.email;
  document.getElementById('account-date').textContent = formatDate(user.createdAt);
  document.getElementById('account-plan').textContent = user.pro ? 'PRO' : 'Безкоштовна';
  document.getElementById('pro-toggle').textContent = user.pro ? 'Вимкнути PRO' : 'Підключити PRO';
  document.getElementById('pro-toggle').hidden = isAdmin(user);
  document.getElementById('pro-note').hidden = isAdmin(user);
  document.getElementById('admin-link').hidden = !isAdmin(user);

  const likes = user.likes.map(function (like) {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = recipeLink(like.id);
    link.textContent = like.title;
    li.append(link);
    return li;
  });
  renderList(document.getElementById('account-likes'), likes,
    'Ви ще не вподобали жодного рецепта.', { href: 'catalog.html', text: 'Відкрити каталог' });

  document.getElementById('publish-form').hidden = !user.pro;
  document.getElementById('publish-locked').hidden = user.pro;

  const mine = getRecipes().filter(function (recipe) { return recipe.authorEmail === user.email; }).map(function (recipe) {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = recipeLink(recipe.id);
    link.textContent = recipe.title;
    li.append(link);
    if (recipe.hidden) {
      const status = document.createElement('span');
      status.className = 'status';
      status.textContent = ' приховано адміністратором';
      li.append(status);
    }
    const button = document.createElement('button');
    button.className = 'btn btn-small btn-red';
    button.type = 'button';
    button.textContent = 'Видалити';
    button.dataset.delete = recipe.id;
    button.dataset.title = recipe.title;
    li.append(button);
    return li;
  });
  renderList(document.getElementById('my-recipes'), mine, user.pro
    ? 'Ви ще не опублікували жодного рецепта.'
    : "Тут з'являться ваші рецепти після підключення PRO.");

  if (wasHidden && !isFirstRender) {
    document.getElementById('account-title').focus({ preventScroll: true });
  }
}

const adminPanel = document.getElementById('admin-panel');

function makeButton(text, action, value, extraClass) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-small ' + (extraClass || 'btn-outline');
  button.textContent = text;
  button.dataset.action = action;
  button.dataset.value = value;
  return button;
}

function makeRow(cells) {
  const row = document.createElement('tr');
  cells.forEach(function (cell) {
    const td = document.createElement('td');
    if (cell instanceof Node) {
      td.append(cell);
    } else if (Array.isArray(cell)) {
      const box = document.createElement('div');
      box.className = 'table-buttons';
      cell.forEach(function (item) { box.append(item); });
      td.append(box);
    } else {
      td.textContent = cell;
    }
    row.append(td);
  });
  return row;
}

function emptyRow(text) {
  const row = document.createElement('tr');
  const td = document.createElement('td');
  td.colSpan = 6;
  td.className = 'empty-text';
  td.textContent = text;
  row.append(td);
  return row;
}

function renderAdmin(user) {
  if (!adminPanel) {
    return;
  }
  document.getElementById('admin-denied').hidden = isAdmin(user);
  adminPanel.hidden = !isAdmin(user);
  if (!isAdmin(user)) {
    return;
  }

  const users = getUsers();
  const recipes = getRecipes();
  document.getElementById('stat-users').textContent = users.length;
  document.getElementById('stat-pro').textContent = users.filter(function (item) { return item.pro; }).length;
  document.getElementById('stat-recipes').textContent = recipes.length;
  document.getElementById('stat-likes').textContent = users.reduce(function (sum, item) { return sum + item.likes.length; }, 0);

  const usersTable = document.getElementById('users-table');
  usersTable.textContent = '';
  users.forEach(function (item) {
    const count = recipes.filter(function (recipe) { return recipe.authorEmail === item.email; }).length;
    const actions = isAdmin(item) ? '-' : [
      makeButton(item.pro ? 'Вимкнути PRO' : 'Увімкнути PRO', 'toggle-pro', item.email),
      makeButton('Видалити', 'delete-user', item.email, 'btn-red')
    ];
    usersTable.append(makeRow([
      isAdmin(item) ? item.name + ' (адмін)' : item.name,
      isAdmin(item) ? 'Admin' : item.email,
      formatDate(item.createdAt),
      item.pro ? 'PRO' : 'Безкоштовна',
      String(count),
      actions
    ]));
  });

  const recipesTable = document.getElementById('recipes-table');
  recipesTable.textContent = '';
  if (recipes.length === 0) {
    recipesTable.append(emptyRow('Користувачі ще не опублікували жодного рецепта.'));
  }
  recipes.forEach(function (recipe) {
    const link = document.createElement('a');
    link.href = recipeLink(recipe.id);
    link.textContent = recipe.title;
    recipesTable.append(makeRow([
      link,
      CATEGORY_NAMES[recipe.category],
      recipe.author,
      formatDate(recipe.createdAt),
      recipe.hidden ? 'Приховано' : 'Опубліковано',
      [
        makeButton(recipe.hidden ? 'Показати' : 'Приховати', 'toggle-recipe', recipe.id),
        makeButton('Видалити', 'delete-recipe', recipe.id, 'btn-red')
      ]
    ]));
  });
}

if (adminPanel) {
  adminPanel.addEventListener('click', function (event) {
    const button = event.target.closest('[data-action]');
    if (!button || !isAdmin(getCurrentUser())) {
      return;
    }
    const value = button.dataset.value;
    const action = button.dataset.action;

    if (action === 'toggle-pro') {
      const user = getUsers().find(function (item) { return item.email === value; });
      user.pro = !user.pro;
      updateUser(user);
      showMessage(user.name + ': підписку PRO ' + (user.pro ? 'увімкнено.' : 'вимкнено.'));
    }

    if (action === 'delete-user') {
      const user = getUsers().find(function (item) { return item.email === value; });
      if (!confirm('Видалити користувача ' + user.name + '? Його рецепти також буде видалено.')) {
        return;
      }
      getRecipes().filter(function (recipe) { return recipe.authorEmail === value; })
        .forEach(function (recipe) { deleteRecipe(recipe.id); });
      saveUsers(getUsers().filter(function (item) { return item.email !== value; }));
      showMessage('Користувача видалено.');
    }

    if (action === 'toggle-recipe') {
      const recipes = getRecipes();
      const recipe = recipes.find(function (item) { return item.id === value; });
      recipe.hidden = !recipe.hidden;
      saveRecipes(recipes);
      showMessage(recipe.hidden ? 'Рецепт приховано з каталогу.' : 'Рецепт знову показується в каталозі.');
    }

    if (action === 'delete-recipe') {
      const recipe = getRecipes().find(function (item) { return item.id === value; });
      if (!confirm('Видалити рецепт «' + recipe.title + '»?')) {
        return;
      }
      deleteRecipe(value);
      showMessage('Рецепт видалено.');
    }

    renderAuthState();
  });
}

let isFirstRender = true;
const accountLink = document.getElementById('account-link');
const proButton = document.getElementById('pro-cta');

function renderAuthState() {
  const user = getCurrentUser();

  if (accountLink) {
    accountLink.textContent = user ? (isAdmin(user) ? 'Адмін' : firstName(user.name)) : 'Увійти';
    accountLink.title = user ? 'Ваш акаунт' : '';
  }

  if (proButton) {
    proButton.textContent = user && user.pro ? 'PRO підключено' : 'Спробувати PRO';
    proButton.href = user ? 'login.html' : 'login.html#register';
  }

  if (contactForm && user && !isAdmin(user)) {
    const nameInput = contactForm.querySelector('#name');
    const emailInput = contactForm.querySelector('#email');
    if (!nameInput.value) {
      nameInput.value = user.name;
    }
    if (!emailInput.value) {
      emailInput.value = user.email;
    }
  }

  styleProLabels(user);
  renderLikes(user);
  renderNote(user);
  renderAccount(user);
  renderAdmin(user);
}

const accountTitle = document.getElementById('account-title');
if (accountTitle) {
  accountTitle.tabIndex = -1;
}

renderAuthState();
isFirstRender = false;
createAdmin().then(renderAuthState);
