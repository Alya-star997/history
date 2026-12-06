// Демонстрационная авторизация для статического сайта (без сервера).
// Один скрипт работает и для login.html, и для account.html.

const ADMIN_LOGIN    = "DestaAdmin";
const ADMIN_PASSWORD = "Chan_y_UwU45";

let isAdmin  = false;
let authMode = 'login';

/* ---------- Утилиты ---------- */
function readUsers() {
  try { return JSON.parse(localStorage.getItem('site_users') || '{}'); }
  catch { return {}; }
}
function saveUsers(users) {
  localStorage.setItem('site_users', JSON.stringify(users));
  localStorage.setItem('site_registered_users', String(Object.keys(users).length));
}
function isLoggedIn() {
  return !!(localStorage.getItem('user_role') && localStorage.getItem('user_phone'));
}

/* ============================================================
   ЧАСТЬ 1. СТРАНИЦА ВХОДА (login.html)
   ============================================================ */
function setAuthMode(mode) {
  authMode = mode;
  document.getElementById('loginTab').classList.toggle('active',    mode === 'login');
  document.getElementById('registerTab').classList.toggle('active', mode === 'register');
  document.getElementById('authSubmit').textContent =
    mode === 'login' ? 'Войти' : 'Зарегистрироваться';
  document.getElementById('authError').textContent = '';
}

function handleAuth() {
  const login = document.getElementById('authPhone').value.trim();
  const pass  = document.getElementById('authPass').value;
  const error = document.getElementById('authError');

  if (!login || pass.length < 6) {
    error.textContent = 'Введите логин и пароль (не менее 6 символов).';
    return;
  }

  if (login === ADMIN_LOGIN) {
    if (pass !== ADMIN_PASSWORD) {
      error.textContent = 'Неверный пароль администратора.';
      return;
    }
    isAdmin = true;
  } else {
    isAdmin = false;
    const users = readUsers();

    if (authMode === 'register') {
      if (users[login]) {
        error.textContent = 'Такой логин уже зарегистрирован.';
        return;
      }
      users[login] = { password: pass, createdAt: Date.now() };
      saveUsers(users);
    } else {
      if (!users[login] || users[login].password !== pass) {
        error.textContent = 'Аккаунт не найден или пароль неверный.';
        return;
      }
    }
  }

  // Запоминаем сессию
  localStorage.setItem('user_role',  isAdmin ? 'admin' : 'user');
  localStorage.setItem('user_phone', login);

  // Переходим в профиль (это уже другая страница)
  window.location.href = 'account.html';
}

/* ============================================================
   ЧАСТЬ 2. СТРАНИЦА ПРОФИЛЯ (account.html)
   ============================================================ */
function updateAvatar(login) {
  const container = document.getElementById('avatarContainer');
  if (!container) return;

  const preview = document.getElementById('avatar-preview');
  const letter  = document.getElementById('avatarLetter');
  const saved   = localStorage.getItem('avatar_' + login);

  if (saved) {
    preview.src = saved;
    container.classList.add('has-photo');
  } else {
    preview.removeAttribute('src');
    container.classList.remove('has-photo');
    letter.textContent = isAdmin ? 'A' : (login.charAt(0).toUpperCase() || '?');
  }
}

function loadReadStories(login) {
  const stories = [
    ['story_last_shot_read_' + login, 'Последний выстрел'],
    ['story_struni_read_'    + login, 'Струны судьбы']
  ];
  const read = stories.filter(([key]) => localStorage.getItem(key) === 'true');

  const counter = document.getElementById('statsReadCount');
  if (counter) counter.textContent = read.length;

  const list = document.getElementById('storiesList');
  if (!list) return;

  if (!read.length) {
    list.innerHTML = '<div class="empty-state">Вы пока не прочитали ни одной истории.<br>Когда дочитаете рассказ, он появится здесь.</div>';
    return;
  }
  list.innerHTML = read.map(([, title]) =>
    `<div class="story-row"><span class="story-title">📖 ${title}</span><span class="story-status">✓ Прочитано</span></div>`
  ).join('');
}

function loadProfile(login) {
  document.getElementById('displayName').textContent  = isAdmin ? '👑 Администратор' : 'Читатель';
  document.getElementById('displayLogin').textContent = login;

  document.getElementById('btnGoToAdmin').hidden = !isAdmin;
  document.getElementById('adminPanel').hidden   = true;

  updateAvatar(login);
  loadReadStories(login);
}

function switchTab(tab) {
  const stories = tab === 'stories';
  document.getElementById('tabStories').hidden = !stories;
  document.getElementById('tabGames').hidden   = stories;
  document.getElementById('storiesTab').classList.toggle('active',  stories);
  document.getElementById('gamesTab').classList.toggle('active',  !stories);
}

function showAdmin() {
  if (!isAdmin) return;
  document.getElementById('adminPanel').hidden = false;
  document.getElementById('statVisits').textContent = localStorage.getItem('site_visits') || '0';
  document.getElementById('statUsers').textContent  =
    localStorage.getItem('site_registered_users') || Object.keys(readUsers()).length;
  document.getElementById('statBot').textContent    = localStorage.getItem('site_bot_clicks') || '0';
  document.getElementById('adminPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function logout() {
  localStorage.removeItem('user_role');
  localStorage.removeItem('user_phone');
  isAdmin = false;
  window.location.href = 'login.html';   // возвращаем на форму входа
}

/* ============================================================
   ЧАСТЬ 3. ИНИЦИАЛИЗАЦИЯ — что делать в зависимости от страницы
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {

  const onLoginPage   = !!document.getElementById('authScreen')    === false
                        && !!document.getElementById('authPhone');
  const onAccountPage = !!document.getElementById('profileScreen');

  /* --- Страница входа (login.html) --- */
  if (onLoginPage) {
    // Если уже вошёл — уводим в профиль (страховка, если head-скрипт не сработал)
    if (isLoggedIn()) {
      window.location.replace('account.html');
      return;
    }
    // Ничего больше не нужно — форма готова
    return;
  }

  /* --- Страница профиля (account.html) --- */
  if (onAccountPage) {
    // Если не вошёл — уводим на форму входа
    if (!isLoggedIn()) {
      window.location.replace('login.html');
      return;
    }

    const role  = localStorage.getItem('user_role');
    const login = localStorage.getItem('user_phone');
    isAdmin = role === 'admin';
    loadProfile(login);

    // Загрузка / смена аватара
    const fileInput = document.getElementById('file-input');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 2 * 1024 * 1024) {
          alert('Фото слишком большое. Максимум 2 МБ.');
          fileInput.value = '';
          return;
        }

        const reader = new FileReader();
        reader.onload = (ev) => {
          const loginNow = localStorage.getItem('user_phone');
          if (!loginNow) return;

          try {
            localStorage.setItem('avatar_' + loginNow, ev.target.result);
          } catch (err) {
            alert('Не удалось сохранить фото (память браузера переполнена).');
            return;
          }
          updateAvatar(loginNow);
          fileInput.value = '';
        };
        reader.readAsDataURL(file);
      });
    }
    return;
  }
});
// ==========================================
// ВЫВОД ПРОЧИТАННЫХ РАССКАЗОВ НА АККАУНТ
// ==========================================
document.addEventListener('DOMContentLoaded', function() {
    const userPhone = localStorage.getItem('user_phone');
    if (!userPhone) return; // Если не вошел, ничего не делаем

    // Ищем контейнеры на странице account.html
    const storiesList = document.getElementById('storiesList');
    const statsReadCount = document.getElementById('statsReadCount');
    
    // Если мы не на странице аккаунта, прекращаем
    if (!storiesList) return;

    // Список ВСЕХ твоих рассказов (их ID должны совпадать с тем, что в history.html)
    const allStories = [
        { id: 'story_sujetka', title: '✨Сюжетка✨' },
        { id: 'story_last_shot', title: 'Последний выстрел' },
        { id: 'story_struni', title: 'Струны судьбы' }
    ];

    let readCount = 0;
    let html = '';

    // Проверяем каждый рассказ: есть ли у него галочка в памяти?
    allStories.forEach(story => {
        // Ищем ключ формата: story_last_shot_read_79991234567
        if (localStorage.getItem(story.id + '_read_' + userPhone) === 'true') {
            readCount++;
            html += `
                <div class="story-row">
                    <div class="story-title">${story.title}</div>
                    <div class="story-status">✓ Прочитано</div>
                </div>
            `;
        }
    });

    // Выводим на экран
    if (readCount === 0) {
        storiesList.innerHTML = '<div class="empty-state">Вы пока не прочитали ни одного рассказа.</div>';
    } else {
        storiesList.innerHTML = html;
    }

    // Обновляем циферку "Прочитано рассказов: X"
    if (statsReadCount) {
        statsReadCount.innerText = readCount;
    }
});

// ==========================================
// ИГРОВЫЕ ДОСТИЖЕНИЯ (ШАХМАТЫ + РИТМ)
// ==========================================
document.addEventListener('DOMContentLoaded', function() {
    const gamesList = document.getElementById('gamesList');
    const userPhone = localStorage.getItem('user_phone');
    if (!gamesList || !userPhone) return;

    let hasAnyGames = false;
    let finalHTML = '';

    // --- 1. БЛОК ШАХМАТ С МИКОМ ---
    if (typeof ChessStats !== 'undefined') {
        const s = ChessStats.load(userPhone);
        if (s && s.games > 0) {
            hasAnyGames = true;
            const levels = ChessStats.LEVEL_NAMES;
            const rows = [1, 2, 3].map(function(l) {
                const v = s.levels[l] || { w: 0, l: 0, d: 0 };
                return '<div class="story-row"><span class="story-title">♟ ' + levels[l] +
                       '</span><span class="story-status" style="color:var(--profile-muted)">побед: ' + v.w +
                       ' · ничьих: ' + v.d + ' · поражений: ' + v.l + '</span></div>';
            }).join('');
            const ach = ChessStats.ACHIEVEMENTS.map(function(a) {
                const got = !!s.ach[a.id];
                return '<div class="ach-card' + (got ? ' got' : '') + '">' +
                       '<div class="ach-icon">' + (got ? a.icon : '🔒') + '</div>' +
                       '<div><div class="ach-title">' + a.title + '</div>' +
                       '<div class="ach-desc">' + a.desc + '</div></div></div>';
            }).join('');
            const got = Object.keys(s.ach).length;
            
            finalHTML += '<h3 class="ach-head">♟ Шахматы с Миком</h3>' +
                '<div class="account-count" style="margin-top:0">Партий: <strong>' + s.games +
                '</strong> · Побед: <strong>' + s.wins + '</strong> · Ничьих: <strong>' + s.draws +
                '</strong> · Поражений: <strong>' + s.losses + '</strong>' +
                (s.fastest !== null ? '<br>Самая быстрая победа: <strong>' + s.fastest + '</strong> ходов' : '') + '</div>' +
                '<div style="margin:12px 0 18px">' + rows + '</div>' +
                '<h3 class="ach-head">🏅 Достижения: ' + got + ' из ' + ChessStats.ACHIEVEMENTS.length + '</h3>' +
                '<div class="ach-grid">' + ach + '</div>';
        }
    }

    // --- 2. БЛОК РИТМ С АЛЕЙ ---
    // Читаем рекорды напрямую из памяти браузера (без лишних файлов)
    let alyaBest = {};
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith("alya_best_")) {
            let parts = key.replace("alya_best_", "").split("_");
            let diff, song;
            
            // Поддержка нового формата (с логином) и старого
            if (parts.length === 3 && parts[0] === userPhone) {
                diff = parts[1]; song = parts[2];
            } else if (parts.length === 2 && userPhone === 'guest') {
                diff = parts[0]; song = parts[1];
            } else {
                continue;
            }

            const score = parseInt(localStorage.getItem(key), 10);
            // Оставляем только лучший рекорд для каждой песни
            if (score > 0 && (!alyaBest[song] || score > alyaBest[song].score)) {
                alyaBest[song] = { diff: diff, score: score };
            }
        }
    }

    const songs = Object.keys(alyaBest);
    if (songs.length > 0) {
        hasAnyGames = true;
        const songNames = { auto: "Авто-бит", ode: "Ода к радости", jingle: "Jingle Bells", elise: "Для Элизы", bday: "С днём рождения", twinkle: "Twinkle Twinkle", jacques: "Братец Яков", custom: "Свой трек" };
        const diffNames = { novice: "Новичок", amateur: "Любитель", master: "Мастер" };

        let alyaRows = songs.map(song => {
            const data = alyaBest[song];
            return '<div class="ach-card got">' +
                   '<div class="ach-icon">🎵</div>' +
                   '<div style="text-align: left;">' +
                   '<div class="ach-title">' + (songNames[song] || song) + '</div>' +
                   '<div class="ach-desc">Рекорд: <b>' + data.score + '</b> очков<br>Сложность: ' + (diffNames[data.diff] || data.diff) + '</div>' +
                   '</div></div>';
        }).join('');

        // Если Мик уже вывелся, добавляем отступ
        finalHTML += (finalHTML ? '<div style="height:30px"></div>' : '') + 
            '<h3 class="ach-head">🎵 Ритм с Алей</h3>' +
            '<div class="ach-grid">' + alyaRows + '</div>';
    }

    // --- 3. ВЫВОД НА ЭКРАН ---
    if (!hasAnyGames) {
        gamesList.innerHTML = '<div class="empty-state">Вы ещё не играли в игры.<br>' +
            'Сыграйте партию в <a href="chess.html" style="font-size:inherit">шахматы с Миком</a> или в ' +
            '<a href="rhythm.html" style="font-size:inherit">ритм с Алей</a> — результаты и достижения появятся здесь.</div>';
    } else {
        gamesList.innerHTML = finalHTML;
    }
});
