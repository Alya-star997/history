/* ============================================================
   Шахматы с Миком — интерфейс и логика партии.
   Зависит от chess-engine.js (правила и бот) и chess-stats.js (счёт).
   ============================================================ */
(function () {
  'use strict';

  var E = window.ChessEngine;
  var S = window.ChessStats;
  var $ = function (id) { return document.getElementById(id); };

  if (!E || !S) {
    var st = $('statusLine');
    if (st) st.textContent = 'Не удалось загрузить игру. Обновите страницу.';
    return;
  }

  var GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  var VS = '︎';                                   // запрещает превращение символа в эмодзи
  var RU = { K: 'Кр', Q: 'Ф', R: 'Л', B: 'С', N: 'К' };   // русские названия фигур в записи ходов
  var POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  var LEVEL_NAMES = S.LEVEL_NAMES;
  var SAVE_KEY = 'chess_game_v1';
  var PREF_KEY = 'chess_prefs_v1';

  /* ---------- Реплики Мика ---------- */
  var LINES = {
    startWhite: [
      'Привет, я Мик. Белые ходят первыми — начинай. Постараюсь не зависнуть.',
      'Добро пожаловать за доску. Твой ход. Кофе я уже выпил — готов играть.',
      'Шахматы — это как администрирование: один неверный шаг, и всё падает. Начинай!'
    ],
    startBlack: [
      'Хорошо, сегодня я за белых. Посмотрим, как ты защищаешься.',
      'Белые мои. Не обижайся, это просто конфигурация по умолчанию.'
    ],
    resume: [
      'С возвращением! Партия на месте — я ничего не трогал. Продолжаем.',
      'О, ты вернулся. Доска сохранена, ходы на месте. Твой ход.'
    ],
    thinking: [
      'Хм… дай подумать.',
      'Просчитываю варианты…',
      'Так, секунду. Загружаю варианты…',
      'Любопытная позиция. Думаю.'
    ],
    botMove: [
      'Мой ход.',
      'Ну что ж, посмотрим.',
      'Ход сделан. Давай дальше.',
      'Тихо, но уверенно.'
    ],
    botCapture: [
      'Это я заберу.',
      'Спасибо за фигуру.',
      'Извини, она была не защищена.',
      'Забрал. Внимательнее с защитой.'
    ],
    botCheck: [
      'Шах. Береги короля.',
      'Шах! Король, тревога.',
      'Шах — тут нужна быстрая реакция.'
    ],
    playerCapture: [
      'Ай. Неплохо.',
      'Хм, это было больно.',
      'Ты меня подловил. Запомню.',
      'Фигуру жалко… но ход хороший.'
    ],
    playerCheck: [
      'Шах? Хорошо, отвечаю.',
      'Ого, шах. Ладно, выкручусь.'
    ],
    undo: [
      'Откат изменений? Ладно, бывает.',
      'Ctrl+Z — классика. Ходи заново.'
    ],
    win: [
      'Мат… Ты выиграл. Признаю. Реванш?',
      'Система скомпрометирована — ты победил. Поздравляю!',
      'Хм. Видимо, баг в моей логике. Отличная игра!'
    ],
    loss: [
      'Мат. Хорошая партия. Реванш?',
      'Партия завершена. Ты почти справился. Ещё раз?',
      'Шах и мат. Не расстраивайся — я тренируюсь по ночам.'
    ],
    draw: [
      'Ничья. Достойный результат.',
      'Ровно. Уважаю.',
      'Никто не победил — значит, продолжим в следующий раз.'
    ],
    stalemate: [
      'Пат. Ходов нет, а шаха тоже — ничья. Бывает и такое.'
    ],
    resign: [
      'Сдаёшься? Бывает. Хорошая была партия. Реванш?'
    ],
    flash: [
      'Хорошо, учту.'
    ]
  };
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  /* ---------- Состояние ---------- */
  var state, history, seen;
  var playerColor = 'w', level = 2, prefLevel = 2, prefColor = 'w';
  var selected = -1, targets = [], lastMove = null;
  var over = false, thinking = false, recorded = false, undoUsed = false, flipManual = false;
  var botTimer = null, flashTimer = null;

  var boardEl = $('board');
  var bubble = $('mikBubble');
  var ava = $('mikAva');

  /* ---------- Настройки (уровень, цвет) ---------- */
  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      if (p.level >= 1 && p.level <= 3) { prefLevel = p.level; level = p.level; }
      if (p.color === 'w' || p.color === 'b' || p.color === 'r') prefColor = p.color;
    } catch (e) { /* игнорируем */ }
  }
  function savePrefs() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify({ level: prefLevel, color: prefColor })); } catch (e) { /* игнорируем */ }
  }
  function syncSegs() {
    Array.prototype.forEach.call($('levelSeg').children, function (b) { b.classList.toggle('on', +b.dataset.v === prefLevel); });
    Array.prototype.forEach.call($('colorSeg').children, function (b) { b.classList.toggle('on', b.dataset.v === prefColor); });
  }

  /* ---------- Реплики и аватар ---------- */
  function say(text) {
    bubble.textContent = text;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;                // перезапуск анимации
    bubble.classList.add('pop');
  }
  function mood(cls) { ava.className = 'mik-ava' + (cls ? ' ' + cls : ''); }

  /* ---------- Запись ходов по-русски ---------- */
  function ru(san) {
    var s = san;
    var f = s.charAt(0);
    if (RU[f]) s = RU[f] + s.slice(1);
    return s.replace(/=([QRBN])/, function (m, x) { return '=' + RU[x]; });
  }

  /* ---------- Ход ---------- */
  function playMove(m) {
    var legal = E.legalMoves(state);
    var mm = legal.filter(function (x) { return x.from === m.from && x.to === m.to && x.promo === m.promo; })[0];
    if (!mm) return -1;
    var san = E.san(state, mm, legal);
    var mover = state.turn;
    var cap = mm.ep ? (mover === 'w' ? 'p' : 'P') : state.b[mm.to];
    var u = E.make(state, mm);
    var key = E.posKey(state);
    var cnt = (seen.get(key) || 0) + 1;
    seen.set(key, cnt);
    history.push({ m: mm, u: u, san: san, key: key, mover: mover, cap: cap, check: E.inCheck(state) });
    lastMove = { from: mm.from, to: mm.to };
    selected = -1; targets = [];
    return cnt;
  }

  function afterMove(cnt, byBot) {
    var res = E.gameStatus(state, cnt);
    var h = history[history.length - 1];
    render();
    if (res.over) { finish(res); persist(); return; }
    var said = commentary(h, byBot);
    persist();
    if (state.turn !== playerColor) botTurn(said); else setStatus();
  }

  function commentary(h, byBot) {
    if (byBot) {
      mood('');
      if (h.check) { say(pick(LINES.botCheck)); return true; }
      if (h.cap !== '.') { say(pick(LINES.botCapture)); return true; }
      if (Math.random() < 0.35) { say(pick(LINES.botMove)); return true; }
      return false;
    }
    if (h.check) { say(pick(LINES.playerCheck)); return true; }
    if (h.cap !== '.') { say(pick(LINES.playerCapture)); return true; }
    return false;
  }

  function botTurn(skipThinkLine) {
    if (over) return;
    thinking = true;
    mood('thinking');
    if (!skipThinkLine && Math.random() < 0.4) say(pick(LINES.thinking));
    setStatus();
    render();
    clearTimeout(botTimer);
    botTimer = setTimeout(function () {
      var m = E.chooseMove(state, level, seen);
      thinking = false;
      if (!m) { render(); setStatus(); return; }
      var cnt = playMove(m);
      afterMove(cnt, true);
    }, 550 + Math.random() * 250);
  }

  function doPlayer(m) {
    var cnt = playMove(m);
    if (cnt < 0) { render(); return; }
    afterMove(cnt, false);
  }

  /* ---------- Конец партии ---------- */
  var END_TEXT = {
    stalemate: 'Пат — у вас нет ходов, но шаха тоже нет.',
    insufficient: 'Ничья: на доске не хватает фигур для мата.',
    fifty: 'Ничья по правилу 50 ходов.',
    repetition: 'Ничья: позиция повторилась три раза.'
  };

  function finish(res) {
    over = true; thinking = false;
    clearTimeout(botTimer);
    var outcome;
    if (res.result === 'checkmate') outcome = res.winner === playerColor ? 'win' : 'loss';
    else outcome = 'draw';
    showResult(outcome, res);
  }

  function showResult(outcome, res) {
    var title, text, line;
    if (outcome === 'win') {
      title = 'Победа! 🏆'; line = pick(LINES.win); mood('sad');
      text = 'Вы поставили мат Мику.';
    } else if (outcome === 'loss') {
      title = res && res.resign ? 'Вы сдались' : 'Мик выиграл';
      line = pick(res && res.resign ? LINES.resign : LINES.loss); mood('happy');
      text = res && res.resign ? 'Партия засчитана как поражение.' : 'Мик поставил вам мат.';
    } else {
      title = 'Ничья 🤝';
      line = pick(res && res.result === 'stalemate' ? LINES.stalemate : LINES.draw); mood('');
      text = END_TEXT[res.result] || 'Ничья.';
    }
    say(line);
    render();
    setStatus(title);

    var ach = [];
    if (!recorded) {
      recorded = true;
      var moves = history.filter(function (h) { return h.mover === playerColor; }).length;
      var out = S.record(outcome, level, playerColor, moves, !undoUsed);
      ach = out.unlocked;
      updateStats();
      if (undoUsed) text += ' Партия с отменой ходов — достижения не начисляются.';
    }
    $('resultTitle').textContent = title;
    $('resultText').textContent = text + ' «' + line + '»';
    var box = $('resultAch');
    box.innerHTML = '';
    ach.forEach(function (id) {
      var a = S.byId(id);
      if (!a) return;
      var d = document.createElement('div');
      d.className = 'ach-toast';
      d.innerHTML = '<b>' + a.icon + ' Достижение: ' + a.title + '</b><br>' + a.desc;
      box.appendChild(d);
    });
    $('resultOverlay').classList.add('show');
  }

  /* ---------- Подсказки в строке состояния ---------- */
  function setStatus(custom) {
    var el = $('statusLine');
    el.classList.remove('warn');
    if (custom) { el.textContent = custom; return; }
    if (over) { el.textContent = 'Партия окончена'; return; }
    if (thinking) { el.textContent = 'Мик думает…'; return; }
    if (E.inCheck(state)) { el.textContent = 'Шах! Ваш ход'; el.classList.add('warn'); return; }
    el.textContent = 'Ваш ход';
  }
  function flash(msg) {
    var el = $('statusLine');
    el.textContent = msg;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(setStatus, 2800);
  }

  /* ---------- Отрисовка ---------- */
  function render() {
    var flipped = (playerColor === 'b') !== flipManual;
    var checkSq = E.inCheck(state) ? state.kp[state.turn] : -1;
    var frag = document.createDocumentFragment();
    var tset = {};
    targets.forEach(function (m) { tset[m.to] = m; });

    for (var i = 0; i < 64; i++) {
      var dr = i >> 3, dc = i & 7;
      var r = flipped ? 7 - dr : dr;
      var c = flipped ? 7 - dc : dc;
      var sq = r * 8 + c;
      var p = state.b[sq];
      var d = document.createElement('div');
      var cls = 'sq ' + (((r + c) & 1) ? 'd' : 'l');
      if (lastMove && (sq === lastMove.from || sq === lastMove.to)) cls += ' last';
      if (sq === selected) cls += ' sel';
      if (sq === checkSq) cls += ' chk';
      if (tset[sq]) cls += ' tgt' + ((p !== '.' || tset[sq].ep) ? ' cap' : '');
      if (lastMove && sq === lastMove.to) cls += ' moved';
      d.className = cls;
      d.dataset.sq = sq;
      if (dr === 7) { var f = document.createElement('span'); f.className = 'coord file'; f.textContent = 'abcdefgh'[c]; d.appendChild(f); }
      if (dc === 0) { var n = document.createElement('span'); n.className = 'coord rank'; n.textContent = 8 - r; d.appendChild(n); }
      if (p !== '.') {
        var pc = document.createElement('span');
        pc.className = 'piece ' + (p < 'a' ? 'w' : 'b');
        pc.textContent = GLYPH[p.toLowerCase()] + VS;
        d.appendChild(pc);
      }
      frag.appendChild(d);
    }
    boardEl.innerHTML = '';
    boardEl.appendChild(frag);
    boardEl.classList.toggle('disabled', over || thinking);

    renderCaptured();
    renderMoves();
    var hasMine = history.some(function (h) { return h.mover === playerColor; });
    $('btnUndo').disabled = thinking || over || !hasMine;
    $('btnResign').disabled = over || !history.length;
  }

  function renderCaptured() {
    var capBy = { w: [], b: [] };
    history.forEach(function (h) { if (h.cap !== '.') capBy[h.mover].push(h.cap); });
    var sum = function (arr) { return arr.reduce(function (a, p) { return a + POINTS[p.toLowerCase()]; }, 0); };
    var mik = playerColor === 'w' ? 'b' : 'w';
    function html(arr) {
      return arr.slice().sort(function (a, b) { return POINTS[b.toLowerCase()] - POINTS[a.toLowerCase()]; })
        .map(function (p) { return '<span class="' + (p < 'a' ? 'cw' : 'cb') + '">' + GLYPH[p.toLowerCase()] + VS + '</span>'; }).join('');
    }
    $('capTop').innerHTML = html(capBy[mik]);
    $('capBottom').innerHTML = html(capBy[playerColor]);
    var diff = sum(capBy[playerColor]) - sum(capBy[mik]);
    $('advBottom').textContent = diff > 0 ? '+' + diff : '';
    $('advTop').textContent = diff < 0 ? '+' + (-diff) : '';
  }

  function renderMoves() {
    var box = $('movesBox');
    if (!history.length) { box.innerHTML = '<div class="moves-empty">Партия ещё не началась.</div>'; return; }
    var html = '';
    for (var i = 0; i < history.length; i += 2) {
      var w = history[i], b = history[i + 1];
      html += '<div class="mrow"><span class="mnum">' + (i / 2 + 1) + '.</span><span>' + ru(w.san) + '</span><span>' + (b ? ru(b.san) : '') + '</span></div>';
    }
    box.innerHTML = html;
    box.scrollTop = box.scrollHeight;
  }

  function updateInfo() {
    $('infoLevel').textContent = LEVEL_NAMES[level];
    $('infoColor').textContent = playerColor === 'w' ? 'белыми' : 'чёрными';
    var mikSide = playerColor === 'w' ? 'чёрные' : 'белые';
    $('nameTop').textContent = 'Мик · ' + mikSide;
    $('nameBottom').textContent = 'Вы · ' + (playerColor === 'w' ? 'белые' : 'чёрные');
  }

  function updateStats() {
    var s = S.load();
    $('stW').textContent = s.wins;
    $('stD').textContent = s.draws;
    $('stL').textContent = s.losses;
    var note = $('statsNote');
    if (S.login() === 'guest') {
      note.innerHTML = 'Вы не вошли в аккаунт — счёт хранится только в этом браузере. Войдите в <a href="login.html">личный кабинет</a>, чтобы видеть достижения там.';
    } else {
      var got = Object.keys(s.ach).length;
      note.innerHTML = 'Достижения: ' + got + ' из ' + S.ACHIEVEMENTS.length + '. Все они отображаются в <a href="account.html">личном кабинете</a>.';
    }
  }

  /* ---------- Сохранение незаконченной партии ---------- */
  function persist() {
    try {
      if (over) { localStorage.removeItem(SAVE_KEY); return; }
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: 1, color: playerColor, level: level, undoUsed: undoUsed,
        moves: history.map(function (h) { return [h.m.from, h.m.to, h.m.promo || '']; })
      }));
    } catch (e) { /* память браузера недоступна — игра просто не сохранится */ }
  }

  function resetBoardState() {
    state = E.newState();
    history = [];
    seen = new Map();
    seen.set(E.posKey(state), 1);
    selected = -1; targets = []; lastMove = null;
    over = false; thinking = false; recorded = false; undoUsed = false; flipManual = false;
  }

  function tryResume() {
    var data;
    try { data = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { data = null; }
    if (!data || data.v !== 1 || !Array.isArray(data.moves) || !data.moves.length) return false;
    if (data.color !== 'w' && data.color !== 'b') return false;
    resetBoardState();
    playerColor = data.color;
    level = data.level >= 1 && data.level <= 3 ? data.level : level;
    var lastCnt = 1;
    for (var i = 0; i < data.moves.length; i++) {
      var mv = data.moves[i];
      lastCnt = playMove({ from: mv[0], to: mv[1], promo: mv[2] || undefined });
      if (lastCnt < 0) { resetBoardState(); return false; }
    }
    if (E.gameStatus(state, lastCnt).over) { resetBoardState(); return false; }
    undoUsed = !!data.undoUsed;
    return true;
  }

  /* ---------- Новая партия ---------- */
  function newGame() {
    clearTimeout(botTimer);
    closeOverlays();
    resetBoardState();
    level = prefLevel;
    playerColor = prefColor === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : prefColor;
    mood('');
    updateInfo();
    syncSegs();
    render();
    say(pick(playerColor === 'w' ? LINES.startWhite : LINES.startBlack));
    persist();
    if (state.turn !== playerColor) botTurn(true); else setStatus();
  }

  function closeOverlays() {
    $('promoOverlay').classList.remove('show');
    $('resultOverlay').classList.remove('show');
  }

  /* ---------- Действия игрока ---------- */
  function onSquare(sq) {
    if (over || thinking || state.turn !== playerColor) return;
    var p = state.b[sq];
    var mine = p !== '.' && ((p < 'a') === (playerColor === 'w'));
    if (selected >= 0) {
      var cand = targets.filter(function (m) { return m.to === sq; });
      if (cand.length) {
        if (cand.length > 1) { askPromotion(cand); return; }
        doPlayer(cand[0]);
        return;
      }
    }
    if (mine && sq !== selected) {
      selected = sq;
      targets = E.legalMoves(state).filter(function (m) { return m.from === sq; });
    } else {
      selected = -1; targets = [];
    }
    render();
  }

  function askPromotion(cands) {
    var row = $('promoRow');
    row.innerHTML = '';
    ['q', 'r', 'b', 'n'].forEach(function (t) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'promo-btn ' + playerColor;
      btn.textContent = GLYPH[t] + VS;
      btn.title = { q: 'Ферзь', r: 'Ладья', b: 'Слон', n: 'Конь' }[t];
      btn.addEventListener('click', function () {
        $('promoOverlay').classList.remove('show');
        var m = cands.filter(function (x) { return x.promo === t; })[0];
        if (m) doPlayer(m);
      });
      row.appendChild(btn);
    });
    $('promoOverlay').classList.add('show');
  }

  function undo() {
    if (thinking || over) return;
    if (!history.some(function (h) { return h.mover === playerColor; })) return;
    while (history.length) {
      var h = history.pop();
      var n = (seen.get(h.key) || 1) - 1;
      if (n <= 0) seen.delete(h.key); else seen.set(h.key, n);
      E.unmake(state, h.u);
      if (h.mover === playerColor) break;
    }
    var last = history[history.length - 1];
    lastMove = last ? { from: last.m.from, to: last.m.to } : null;
    selected = -1; targets = [];
    undoUsed = true;
    mood('');
    say(pick(LINES.undo));
    render(); setStatus(); persist();
  }

  function resign() {
    if (over || !history.length) return;
    var moved = history.some(function (h) { return h.mover === playerColor; });
    if (!moved) { newGame(); return; }
    if (!window.confirm('Сдаться? Партия будет засчитана как поражение.')) return;
    clearTimeout(botTimer);
    over = true; thinking = false;
    showResult('loss', { resign: true });
    persist();
  }

  /* ---------- События ---------- */
  boardEl.addEventListener('click', function (e) {
    var el = e.target.closest('.sq');
    if (el) onSquare(+el.dataset.sq);
  });
  $('btnNew').addEventListener('click', newGame);
  $('btnUndo').addEventListener('click', undo);
  $('btnResign').addEventListener('click', resign);
  $('btnFlip').addEventListener('click', function () { flipManual = !flipManual; render(); });
  $('btnRematch').addEventListener('click', newGame);
  $('btnCloseResult').addEventListener('click', function () { $('resultOverlay').classList.remove('show'); });
  $('promoOverlay').addEventListener('click', function (e) {
    if (e.target === this) { this.classList.remove('show'); selected = -1; targets = []; render(); }
  });

  function settingChanged() {
    savePrefs();
    syncSegs();
    // если ходов ещё не было — применяем сразу, иначе — со следующей партии
    var started = history.some(function (h) { return h.mover === playerColor; });
    if (!started || over) newGame();
    else { say(pick(LINES.flash)); flash('Настройки применятся в новой партии'); }
  }
  $('levelSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    prefLevel = +b.dataset.v;
    settingChanged();
  });
  $('colorSeg').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    prefColor = b.dataset.v;
    settingChanged();
  });

  /* ---------- Запуск ---------- */
  loadPrefs();
  updateStats();
  if (tryResume()) {
    updateInfo();
    syncSegs();
    render();
    say(pick(LINES.resume));
    if (state.turn !== playerColor) botTurn(true); else setStatus();
  } else {
    newGame();
  }
})();
