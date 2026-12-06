/* ============================================================
   Статистика и достижения шахмат с Миком.
   Подключается и на chess.html, и на account.html.
   Данные хранятся в localStorage отдельно для каждого аккаунта:
   ключ  chess_stats_<логин>   (для гостя — chess_stats_guest)
   ============================================================ */
(function (root) {
  'use strict';

  var LEVEL_NAMES = { 1: 'Новичок', 2: 'Любитель', 3: 'Мастер' };

  var ACHIEVEMENTS = [
    { id: 'first_game', icon: '♟️', title: 'Первая партия',     desc: 'Сыграйте партию с Миком до конца' },
    { id: 'first_win',  icon: '🏆', title: 'Победитель Мика',   desc: 'Победите Мика в первый раз' },
    { id: 'win_hard',   icon: '👑', title: 'Покорил сисадмина', desc: 'Победите Мика на уровне «Мастер»' },
    { id: 'fast_win',   icon: '⚡', title: 'Блиц',              desc: 'Победите, сделав не больше 25 ходов' },
    { id: 'black_win',  icon: '🌑', title: 'Тёмная сторона',    desc: 'Победите Мика, играя чёрными' },
    { id: 'first_draw', icon: '🤝', title: 'Дипломат',          desc: 'Сыграйте с Миком вничью' },
    { id: 'ten_games',  icon: '🔥', title: 'Завсегдатай',       desc: 'Сыграйте 10 партий' }
  ];

  function login() { return localStorage.getItem('user_phone') || 'guest'; }
  function key(l) { return 'chess_stats_' + (l || login()); }

  function empty() {
    return { games: 0, wins: 0, losses: 0, draws: 0,
             levels: { 1: { w: 0, l: 0, d: 0 }, 2: { w: 0, l: 0, d: 0 }, 3: { w: 0, l: 0, d: 0 } },
             fastest: null, ach: {} };
  }
  function load(l) {
    try {
      var s = JSON.parse(localStorage.getItem(key(l)));
      if (s && typeof s === 'object') {
        var e = empty();
        for (var k in e) if (s[k] === undefined) s[k] = e[k];
        for (var lv = 1; lv <= 3; lv++) if (!s.levels[lv]) s.levels[lv] = { w: 0, l: 0, d: 0 };
        return s;
      }
    } catch (err) { /* повреждённые данные — начинаем заново */ }
    return empty();
  }
  function save(s, l) {
    try { localStorage.setItem(key(l), JSON.stringify(s)); } catch (err) { /* память переполнена */ }
  }

  /* res: 'win' | 'loss' | 'draw';  moves — сколько ходов сделал игрок;
     clean — партия без отмены ходов (только такие дают достижения) */
  function record(res, level, color, moves, clean) {
    var s = load(), unlocked = [];
    s.games++;
    var lv = s.levels[level] || (s.levels[level] = { w: 0, l: 0, d: 0 });
    if (res === 'win')  { s.wins++;   lv.w++; }
    if (res === 'loss') { s.losses++; lv.l++; }
    if (res === 'draw') { s.draws++;  lv.d++; }
    if (res === 'win' && clean && (s.fastest === null || moves < s.fastest)) s.fastest = moves;

    function give(id) {
      if (!s.ach[id]) { s.ach[id] = Date.now(); unlocked.push(id); }
    }
    give('first_game');
    if (s.games >= 10) give('ten_games');
    if (clean) {
      if (res === 'win')  { give('first_win'); if (level === 3) give('win_hard'); if (moves <= 25) give('fast_win'); if (color === 'b') give('black_win'); }
      if (res === 'draw') give('first_draw');
    }
    save(s);
    return { stats: s, unlocked: unlocked };
  }

  function byId(id) {
    for (var i = 0; i < ACHIEVEMENTS.length; i++) if (ACHIEVEMENTS[i].id === id) return ACHIEVEMENTS[i];
    return null;
  }

  root.ChessStats = { ACHIEVEMENTS: ACHIEVEMENTS, LEVEL_NAMES: LEVEL_NAMES, load: load, save: save,
                      record: record, byId: byId, login: login };
})(window);
