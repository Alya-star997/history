/* ============================================================
   Шахматный движок для сайта Desta.
   Правила: ходы всех фигур, рокировка, взятие на проходе,
   превращение пешки, шах / мат / пат, правило 50 ходов,
   недостаток материала. Бот: negamax + alpha-beta + quiescence.
   Доска: массив из 64 клеток, индекс 0 = a8, 63 = h1.
   Заглавные буквы — белые фигуры, строчные — чёрные.
   ============================================================ */
(function (root) {
  'use strict';

  var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  var INF = 1000000, MATE = 100000;
  var FILES = 'abcdefgh';

  var KN = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  var KG = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  var BD = [[-1,-1],[-1,1],[1,-1],[1,1]];
  var RD = [[-1,0],[1,0],[0,-1],[0,1]];
  var QD = BD.concat(RD);

  /* Таблицы ценности клеток (вид со стороны белых, индекс 0 = a8) */
  var PST = {
    p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
        0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
        -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
        -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
        -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
        0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
        -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
    ke:[-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30,
        -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50]
  };

  /* ---------- Состояние ---------- */
  function fromFEN(fen) {
    var parts = fen.split(' ');
    var b = [];
    parts[0].split('/').forEach(function (row) {
      for (var i = 0; i < row.length; i++) {
        var ch = row[i];
        if (ch >= '1' && ch <= '8') { for (var k = 0; k < +ch; k++) b.push('.'); }
        else b.push(ch);
      }
    });
    var cs = parts[2] || '-';
    var ep = -1;
    if (parts[3] && parts[3] !== '-') ep = (8 - +parts[3][1]) * 8 + FILES.indexOf(parts[3][0]);
    return {
      b: b, turn: parts[1] || 'w',
      castle: { K: cs.indexOf('K') >= 0, Q: cs.indexOf('Q') >= 0, k: cs.indexOf('k') >= 0, q: cs.indexOf('q') >= 0 },
      ep: ep, half: +(parts[4] || 0), full: +(parts[5] || 1),
      kp: { w: b.indexOf('K'), b: b.indexOf('k') }
    };
  }
  function newState() {
    return fromFEN('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  }
  function cloneState(s) {
    return { b: s.b.slice(), turn: s.turn, castle: { K: s.castle.K, Q: s.castle.Q, k: s.castle.k, q: s.castle.q },
             ep: s.ep, half: s.half, full: s.full, kp: { w: s.kp.w, b: s.kp.b } };
  }
  function posKey(s) {
    var c = (s.castle.K ? 'K' : '') + (s.castle.Q ? 'Q' : '') + (s.castle.k ? 'k' : '') + (s.castle.q ? 'q' : '');
    return s.b.join('') + s.turn + c + s.ep;
  }

  /* ---------- Атаки ---------- */
  function attacked(s, sq, by) {
    var b = s.b, r = sq >> 3, c = sq & 7, w = by === 'w', i, rr, cc, dr, dc, p, d;
    var pr = w ? r + 1 : r - 1;
    if (pr >= 0 && pr < 8) {
      var pc = w ? 'P' : 'p';
      if (c > 0 && b[pr * 8 + c - 1] === pc) return true;
      if (c < 7 && b[pr * 8 + c + 1] === pc) return true;
    }
    var N = w ? 'N' : 'n', K = w ? 'K' : 'k', B = w ? 'B' : 'b', R = w ? 'R' : 'r', Q = w ? 'Q' : 'q';
    for (i = 0; i < 8; i++) {
      rr = r + KN[i][0]; cc = c + KN[i][1];
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === N) return true;
      rr = r + KG[i][0]; cc = c + KG[i][1];
      if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === K) return true;
    }
    for (i = 0; i < 4; i++) {
      dr = BD[i][0]; dc = BD[i][1]; rr = r + dr; cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        p = b[rr * 8 + cc];
        if (p !== '.') { if (p === B || p === Q) return true; break; }
        rr += dr; cc += dc;
      }
      dr = RD[i][0]; dc = RD[i][1]; rr = r + dr; cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        p = b[rr * 8 + cc];
        if (p !== '.') { if (p === R || p === Q) return true; break; }
        rr += dr; cc += dc;
      }
    }
    return false;
  }
  function inCheck(s) {
    return attacked(s, s.kp[s.turn], s.turn === 'w' ? 'b' : 'w');
  }

  /* ---------- Генерация ходов (псевдолегальных) ---------- */
  function gen(s, caps) {
    var out = [], b = s.b, white = s.turn === 'w', opp = white ? 'b' : 'w';
    for (var sq = 0; sq < 64; sq++) {
      var p = b[sq];
      if (p === '.' || (p < 'a') !== white) continue;
      var t = p.toLowerCase(), r = sq >> 3, c = sq & 7, i, to, q, rr, cc;
      if (t === 'p') {
        var dir = white ? -1 : 1, nr = r + dir, last = white ? 0 : 7, start = white ? 6 : 1;
        if (nr < 0 || nr > 7) continue;
        var f = nr * 8 + c;
        if (b[f] === '.') {
          if (nr === last) { out.push({ from: sq, to: f, promo: 'q' }, { from: sq, to: f, promo: 'r' }, { from: sq, to: f, promo: 'b' }, { from: sq, to: f, promo: 'n' }); }
          else if (!caps) {
            out.push({ from: sq, to: f });
            if (r === start && b[f + dir * 8] === '.') out.push({ from: sq, to: f + dir * 8, dbl: true });
          }
        }
        for (var k = -1; k <= 1; k += 2) {
          cc = c + k; if (cc < 0 || cc > 7) continue;
          to = nr * 8 + cc; q = b[to];
          if (q !== '.' && (q < 'a') !== white) {
            if (nr === last) { out.push({ from: sq, to: to, promo: 'q' }, { from: sq, to: to, promo: 'r' }, { from: sq, to: to, promo: 'b' }, { from: sq, to: to, promo: 'n' }); }
            else out.push({ from: sq, to: to });
          } else if (q === '.' && to === s.ep) {
            out.push({ from: sq, to: to, ep: true });
          }
        }
      } else if (t === 'n' || t === 'k') {
        var D = t === 'n' ? KN : KG;
        for (i = 0; i < 8; i++) {
          rr = r + D[i][0]; cc = c + D[i][1];
          if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
          to = rr * 8 + cc; q = b[to];
          if (q === '.') { if (!caps) out.push({ from: sq, to: to }); }
          else if ((q < 'a') !== white) out.push({ from: sq, to: to });
        }
        if (t === 'k' && !caps) {
          if (white && sq === 60) {
            if (s.castle.K && b[61] === '.' && b[62] === '.' && b[63] === 'R' &&
                !attacked(s, 60, opp) && !attacked(s, 61, opp) && !attacked(s, 62, opp))
              out.push({ from: 60, to: 62, castle: true });
            if (s.castle.Q && b[59] === '.' && b[58] === '.' && b[57] === '.' && b[56] === 'R' &&
                !attacked(s, 60, opp) && !attacked(s, 59, opp) && !attacked(s, 58, opp))
              out.push({ from: 60, to: 58, castle: true });
          } else if (!white && sq === 4) {
            if (s.castle.k && b[5] === '.' && b[6] === '.' && b[7] === 'r' &&
                !attacked(s, 4, opp) && !attacked(s, 5, opp) && !attacked(s, 6, opp))
              out.push({ from: 4, to: 6, castle: true });
            if (s.castle.q && b[3] === '.' && b[2] === '.' && b[1] === '.' && b[0] === 'r' &&
                !attacked(s, 4, opp) && !attacked(s, 3, opp) && !attacked(s, 2, opp))
              out.push({ from: 4, to: 2, castle: true });
          }
        }
      } else {
        var dirs = t === 'b' ? BD : (t === 'r' ? RD : QD);
        for (i = 0; i < dirs.length; i++) {
          var dr = dirs[i][0], dc = dirs[i][1];
          rr = r + dr; cc = c + dc;
          while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
            to = rr * 8 + cc; q = b[to];
            if (q === '.') { if (!caps) out.push({ from: sq, to: to }); }
            else { if ((q < 'a') !== white) out.push({ from: sq, to: to }); break; }
            rr += dr; cc += dc;
          }
        }
      }
    }
    return out;
  }

  /* ---------- Сделать / отменить ход ---------- */
  function make(s, m) {
    var b = s.b, p = b[m.from], white = p < 'a';
    var u = { m: m, p: p, cap: b[m.to], capSq: m.to, castle: { K: s.castle.K, Q: s.castle.Q, k: s.castle.k, q: s.castle.q },
              ep: s.ep, half: s.half, full: s.full, kpw: s.kp.w, kpb: s.kp.b };
    b[m.to] = p; b[m.from] = '.';
    if (m.ep) { u.capSq = m.to + (white ? 8 : -8); u.cap = b[u.capSq]; b[u.capSq] = '.'; }
    if (m.promo) b[m.to] = white ? m.promo.toUpperCase() : m.promo;
    if (m.castle) {
      if (m.to > m.from) { b[m.from + 1] = b[m.from + 3]; b[m.from + 3] = '.'; }
      else { b[m.from - 1] = b[m.from - 4]; b[m.from - 4] = '.'; }
    }
    if (p === 'K') { s.kp.w = m.to; s.castle.K = s.castle.Q = false; }
    else if (p === 'k') { s.kp.b = m.to; s.castle.k = s.castle.q = false; }
    if (m.from === 63 || m.to === 63) s.castle.K = false;
    if (m.from === 56 || m.to === 56) s.castle.Q = false;
    if (m.from === 7 || m.to === 7) s.castle.k = false;
    if (m.from === 0 || m.to === 0) s.castle.q = false;
    s.ep = m.dbl ? (m.from + m.to) / 2 : -1;
    s.half = (p === 'P' || p === 'p' || u.cap !== '.') ? 0 : s.half + 1;
    if (!white) s.full++;
    s.turn = white ? 'b' : 'w';
    return u;
  }
  function unmake(s, u) {
    var m = u.m, b = s.b, white = u.p < 'a';
    b[m.from] = u.p;
    if (m.ep) { b[m.to] = '.'; b[u.capSq] = u.cap; } else b[m.to] = u.cap;
    if (m.castle) {
      if (m.to > m.from) { b[m.from + 3] = b[m.from + 1]; b[m.from + 1] = '.'; }
      else { b[m.from - 4] = b[m.from - 1]; b[m.from - 1] = '.'; }
    }
    s.castle = u.castle; s.ep = u.ep; s.half = u.half; s.full = u.full;
    s.kp.w = u.kpw; s.kp.b = u.kpb; s.turn = white ? 'w' : 'b';
  }

  function legalMoves(s) {
    var me = s.turn, opp = me === 'w' ? 'b' : 'w', res = [], pseudo = gen(s, false);
    for (var i = 0; i < pseudo.length; i++) {
      var u = make(s, pseudo[i]);
      if (!attacked(s, s.kp[me], opp)) res.push(pseudo[i]);
      unmake(s, u);
    }
    return res;
  }

  /* ---------- Состояние партии ---------- */
  function insufficient(s) {
    var minors = 0, others = 0;
    for (var i = 0; i < 64; i++) {
      var p = s.b[i]; if (p === '.') continue;
      var t = p.toLowerCase();
      if (t === 'k') continue;
      if (t === 'n' || t === 'b') minors++; else others++;
    }
    return others === 0 && minors <= 1;
  }
  /* seenCount — сколько раз текущая позиция уже встречалась в партии */
  function gameStatus(s, seenCount) {
    var moves = legalMoves(s);
    if (!moves.length) {
      if (inCheck(s)) return { over: true, result: 'checkmate', winner: s.turn === 'w' ? 'b' : 'w' };
      return { over: true, result: 'stalemate', winner: null };
    }
    if (insufficient(s)) return { over: true, result: 'insufficient', winner: null };
    if (s.half >= 100) return { over: true, result: 'fifty', winner: null };
    if (seenCount >= 3) return { over: true, result: 'repetition', winner: null };
    return { over: false };
  }

  /* ---------- Запись ходов (SAN) ---------- */
  function sqName(i) { return FILES[i & 7] + (8 - (i >> 3)); }
  function san(s, m, legal) {
    var p = s.b[m.from], t = p.toLowerCase(), str = '';
    if (m.castle) str = m.to > m.from ? 'O-O' : 'O-O-O';
    else {
      var capture = s.b[m.to] !== '.' || m.ep;
      if (t === 'p') {
        if (capture) str += FILES[m.from & 7] + 'x';
        str += sqName(m.to);
        if (m.promo) str += '=' + m.promo.toUpperCase();
      } else {
        str += t.toUpperCase();
        var others = legal.filter(function (o) { return o !== m && s.b[o.from] === p && o.to === m.to; });
        if (others.length) {
          var sameFile = others.some(function (o) { return (o.from & 7) === (m.from & 7); });
          var sameRank = others.some(function (o) { return (o.from >> 3) === (m.from >> 3); });
          if (!sameFile) str += FILES[m.from & 7];
          else if (!sameRank) str += (8 - (m.from >> 3));
          else str += sqName(m.from);
        }
        if (capture) str += 'x';
        str += sqName(m.to);
      }
    }
    var u = make(s, m), suf = '';
    if (inCheck(s)) suf = legalMoves(s).length ? '+' : '#';
    unmake(s, u);
    return str + suf;
  }

  /* ---------- Оценка и поиск ---------- */
  function evaluate(s) {
    var b = s.b, score = 0, mat = 0, i, p, t;
    for (i = 0; i < 64; i++) {
      p = b[i]; if (p === '.') continue;
      t = p.toLowerCase();
      if (t !== 'p' && t !== 'k') mat += VAL[t];
    }
    var endgame = mat <= 2600;
    for (i = 0; i < 64; i++) {
      p = b[i]; if (p === '.') continue;
      t = p.toLowerCase();
      var tab = t === 'k' ? (endgame ? PST.ke : PST.k) : PST[t];
      if (p < 'a') score += VAL[t] + tab[i];
      else score -= VAL[t] + tab[i ^ 56];
    }
    return s.turn === 'w' ? score : -score;
  }

  var ABORT = { abort: true };
  var nodes = 0, deadline = 0;

  function orderMoves(s, moves, first) {
    var b = s.b;
    var scored = moves.map(function (m) {
      var sc = 0, v = b[m.to];
      if (v !== '.') sc = 10000 + 10 * VAL[v.toLowerCase()] - VAL[b[m.from].toLowerCase()] / 10;
      else if (m.ep) sc = 10000 + 900;
      if (m.promo) sc += 8000 + VAL[m.promo];
      if (first && first.from === m.from && first.to === m.to && first.promo === m.promo) sc += 1e7;
      return { m: m, sc: sc };
    });
    scored.sort(function (a, c) { return c.sc - a.sc; });
    return scored.map(function (x) { return x.m; });
  }

  function quiesce(s, alpha, beta, ply) {
    if ((++nodes & 2047) === 0 && performance.now() > deadline) throw ABORT;
    var stand = evaluate(s);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (ply > 40) return alpha;
    var me = s.turn, opp = me === 'w' ? 'b' : 'w';
    var moves = orderMoves(s, gen(s, true), null);
    for (var i = 0; i < moves.length; i++) {
      var u = make(s, moves[i]);
      if (attacked(s, s.kp[me], opp)) { unmake(s, u); continue; }
      var sc = -quiesce(s, -beta, -alpha, ply + 1);
      unmake(s, u);
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function search(s, depth, alpha, beta, ply) {
    if ((++nodes & 2047) === 0 && performance.now() > deadline) throw ABORT;
    if (s.half >= 100) return 0;
    var me = s.turn, opp = me === 'w' ? 'b' : 'w';
    var chk = attacked(s, s.kp[me], opp);
    if (chk && ply < 30) depth++;
    if (depth <= 0) return quiesce(s, alpha, beta, ply);
    var moves = orderMoves(s, gen(s, false), null);
    var best = -INF, legal = 0;
    for (var i = 0; i < moves.length; i++) {
      var u = make(s, moves[i]);
      if (attacked(s, s.kp[me], opp)) { unmake(s, u); continue; }
      legal++;
      var sc = -search(s, depth - 1, -beta, -alpha, ply + 1);
      unmake(s, u);
      if (sc > best) best = sc;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    if (!legal) return chk ? -MATE + ply : 0;
    return best;
  }

  var LEVELS = {
    // blunder — шанс, что бот сыграет случайный ход (как живой новичок)
    1: { depth: 1, time: 250,  noise: 450, blunder: 0.35 },  // Новичок: легко обыграть
    2: { depth: 2, time: 500,  noise: 90,  blunder: 0.08 },  // Любитель: ошибается
    3: { depth: 4, time: 1200, noise: 8,   blunder: 0 }      // Мастер: играет всерьёз
  };

  /* Выбор хода ботом. seen — Map(позиция -> сколько раз была) */
  function chooseMove(state, level, seen) {
    var cfg = LEVELS[level] || LEVELS[2];
    var st = cloneState(state);
    var moves = legalMoves(st);
    if (moves.length <= 1) return moves[0] || null;
    if (cfg.blunder && Math.random() < cfg.blunder) return moves[Math.floor(Math.random() * moves.length)];
    var ordered = orderMoves(st, moves, null);
    var scores = null;
    nodes = 0; deadline = performance.now() + cfg.time;
    for (var d = 1; d <= cfg.depth; d++) {
      var res = [], alpha = -INF;
      try {
        for (var i = 0; i < ordered.length; i++) {
          var m = ordered[i], u = make(st, m), sc;
          if (seen && (seen.get(posKey(st)) || 0) >= 2) sc = 0;           // не идём на повторение, когда лучше
          else sc = -search(st, d - 1, -INF, cfg.noise ? INF : -alpha, 1);
          unmake(st, u);
          res.push({ m: m, sc: sc });
          if (!cfg.noise && sc > alpha) alpha = sc;
        }
      } catch (e) {
        if (e !== ABORT) throw e;
        break;
      }
      res.sort(function (a, c) { return c.sc - a.sc; });
      scores = res;
      ordered = res.map(function (x) { return x.m; });
      if (Math.abs(res[0].sc) > MATE - 100) break;                         // мат найден
    }
    if (!scores) return ordered[0];
    var pick = null, bestV = -INF;
    for (var j = 0; j < scores.length; j++) {
      var v = scores[j].sc + Math.random() * cfg.noise;
      if (v > bestV) { bestV = v; pick = scores[j].m; }
    }
    return pick;
  }

  /* Для тестов */
  function perft(s, depth) {
    if (depth === 0) return 1;
    var ms = legalMoves(s), n = 0;
    for (var i = 0; i < ms.length; i++) {
      var u = make(s, ms[i]); n += perft(s, depth - 1); unmake(s, u);
    }
    return n;
  }

  var API = {
    newState: newState, fromFEN: fromFEN, cloneState: cloneState, posKey: posKey,
    legalMoves: legalMoves, make: make, unmake: unmake, inCheck: inCheck, attacked: attacked,
    gameStatus: gameStatus, san: san, sqName: sqName, evaluate: evaluate,
    chooseMove: chooseMove, perft: perft, VAL: VAL
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.ChessEngine = API;
})(typeof window !== 'undefined' ? window : this);
