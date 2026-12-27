// The rules. No drawing and no computer player in here, and no randomness except the seeded dice in S.seed,
// so a saved game replays exactly.
var TBK = (() => {
  const { cards: C, core, oddities, windows, regaliaNames } = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./cards.js') : TBK_CARDS;
  const N = 6, SQ = N * N;
  const x = s => s % N, y = s => (s / N) | 0, at = (cx, cy) => cy * N + cx, on = (cx, cy) => cx >= 0 && cy >= 0 && cx < N && cy < N;
  const GOLD = [at(2, 2), at(3, 2), at(2, 3), at(3, 3)];   // the four squares in the middle: a coin each when you go shopping
  const HAND = 5, REGALIA_TO_WIN = 3, REGALIA_PRICES = [8, 10, 12, 14, 16];
  const name = s => 'abcdef'[x(s)] + (y(s) + 1);
  const home = (side, s) => side === 0 ? y(s) < 2 : y(s) >= N - 2;
  const KINGSTEP = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  // ---- dice ----
  function rnd(S) { S.seed = (S.seed + 0x6D2B79F5) | 0; let t = S.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd(S) * (i + 1)) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---- how pieces move ----
  function stuck(b, s) {
    const me = b[s]; if (me.t === 'king') return false;
    for (const [dx, dy] of KINGSTEP) { const cx = x(s) + dx, cy = y(s) + dy; if (on(cx, cy)) { const p = b[at(cx, cy)]; if (p && p.s !== me.s && p.t === 'landlady') return true; } }
    return false;
  }
  // Calls emit(to, [squares taken]) for each move of the piece on s. `last` is the kind of piece the other side moved last.
  function reach(b, s, last, emit) {
    const me = b[s]; if (stuck(b, s)) return;
    let t = me.t; if (t === 'jester') { if (!last) return; t = last; }
    const m = C[t].move, f = me.s === 0 ? 1 : -1, X = x(s), Y = y(s), foe = p => p && p.s !== me.s;
    if (m.leap) for (const [dx, dy] of m.leap) { const cx = X + dx, cy = Y + dy * f; if (!on(cx, cy)) continue; const q = at(cx, cy), p = b[q]; if (!p) emit(q, []); else if (foe(p)) emit(q, [q]); }
    if (m.ride) for (const [dx, dy, n] of m.ride) for (let i = 1; i <= n; i++) {
      const cx = X + dx * i, cy = Y + dy * f * i; if (!on(cx, cy)) break; const q = at(cx, cy), p = b[q];
      if (!p) { emit(q, []); continue; } if (foe(p) && !m.peaceful) emit(q, [q]); break;
    }
    if (m.rule === 'pawn') {
      if (on(X, Y + f) && !b[at(X, Y + f)]) emit(at(X, Y + f), []);
      for (const dx of [-1, 1]) if (on(X + dx, Y + f) && foe(b[at(X + dx, Y + f)])) emit(at(X + dx, Y + f), [at(X + dx, Y + f)]);
    } else if (m.rule === 'cannon') {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 1, over = 0; ; i++) {
        const cx = X + dx * i, cy = Y + dy * i; if (!on(cx, cy)) break; const q = at(cx, cy), p = b[q];
        if (!over) { if (!p) emit(q, []); else over = 1; } else if (p) { if (foe(p)) emit(q, [q]); break; }
      }
    } else if (m.rule === 'hopper') {
      for (const [dx, dy] of KINGSTEP) for (let i = 1; ; i++) {
        const cx = X + dx * i, cy = Y + dy * i; if (!on(cx, cy)) break; if (!b[at(cx, cy)]) continue;
        const lx = cx + dx, ly = cy + dy; if (on(lx, ly)) { const q = at(lx, ly), p = b[q]; if (!p) emit(q, []); else if (foe(p)) emit(q, [q]); } break;
      }
    } else if (m.rule === 'draughts') {
      for (const [dx, dy] of KINGSTEP.slice(4)) { const cx = X + dx, cy = Y + dy; if (on(cx, cy) && !b[at(cx, cy)]) emit(at(cx, cy), []); }
      const jump = (cx, cy, got) => {
        for (const [dx, dy] of KINGSTEP.slice(4)) {
          const lx = cx + 2 * dx, ly = cy + 2 * dy; if (!on(lx, ly)) continue; const over = at(cx + dx, cy + dy), q = at(lx, ly);
          if (!foe(b[over]) || got.includes(over) || (b[q] && q !== s)) continue;
          const g = [...got, over]; emit(q, g); if (g.length < 4) jump(lx, ly, g);
        }
      }; jump(X, Y, []);
    }
  }
  const kingOf = (b, side) => { for (let s = 0; s < SQ; s++) if (b[s] && b[s].t === 'king' && b[s].s === side) return s; return -1; };
  // Pieces of `side` that could take the other king right now.
  function checkers(b, side, last) {
    const k = kingOf(b, 1 - side), out = [];
    for (let s = 0; s < SQ; s++) if (b[s] && b[s].s === side) { let hit = false; reach(b, s, last, (to, caps) => { if (caps.includes(k)) hit = true; }); if (hit) out.push(s); }
    return out;
  }

  // ---- the game ----
  function newGame({ seed = (Math.random() * 2 ** 31) | 0, window: win = 'first', names = ['White', 'Red'] } = {}) {
    const S = { v: 1, seed, board: Array(SQ).fill(null), P: [], shop: {}, scrap: [], turn: 0, n: 1, phase: 'act', plays: 1, moves: 1, buys: 1, coins: 0,
      todo: [], ask: null, last: [null, null], threats: [], inCheck: false, winner: null, how: null, names, log: [], nextId: 1, window: [] };
    const w = windows.find(v => v.id === win);
    S.window = Array.isArray(win) ? win.slice() : w ? w.set.slice() : shuffle(S, oddities.slice()).slice(0, 5);
    S.window.sort((a, b) => C[a].price - C[b].price || (a < b ? -1 : 1));
    for (const id of [...core, ...S.window]) S.shop[id] = C[id].copies;
    Object.assign(S.shop, { shilling: 12, sovereign: 8, regalia: 5, fake: 8 });
    for (const side of [0, 1]) {
      const P = { deck: [...Array(7).fill('penny'), 'pawn', 'pawn', 'pawn'], hand: [], pile: [], used: [], crowned: 0, jewels: [], bailiff: false };
      shuffle(S, P.deck); S.P.push(P);
      const put = (cx, cy, t) => { const s = side ? SQ - 1 - at(cx, cy) : at(cx, cy); S.board[s] = { t, s: side, id: S.nextId++, moved: false, fresh: false }; };
      put(3, 0, 'king'); put(2, 1, 'pawn'); put(3, 1, 'pawn'); put(4, 1, 'pawn');
    }
    draw(S, 0, HAND); draw(S, 1, HAND);
    return S;
  }
  const say = (S, side, text) => { S.log.push({ n: S.n, side, text }); if (S.log.length > 200) S.log.shift(); };
  function draw(S, side, n) {
    const P = S.P[side]; let got = 0;
    while (n-- > 0) { if (!P.deck.length) { if (!P.pile.length) break; P.deck = shuffle(S, P.pile); P.pile = []; } P.hand.push(P.deck.pop()); got++; }
    S.drew = (S.drew || 0) + got; return got;
  }
  const me = S => S.P[S.turn];
  const goldHeld = (S, side = S.turn) => GOLD.filter(s => S.board[s] && S.board[s].s === side).length;
  const handCoins = (S, side = S.turn) => S.P[side].hand.reduce((a, c) => a + (C[c].worth || 0), 0);
  // What you could spend if you went shopping now.
  const purse = S => S.phase === 'shop' ? S.coins : S.coins + handCoins(S) + goldHeld(S);
  const owned = (S, side) => { const P = S.P[side]; return [...P.deck, ...P.hand, ...P.pile, ...P.used]; };

  // Moves of one piece this turn. A king can only be taken by a piece that had him in check when the turn began.
  function movesFrom(S, s) {
    const p = S.board[s]; if (S.winner !== null || S.ask || S.phase !== 'act' || !p || p.s !== S.turn || p.moved || p.fresh || S.moves < 1) return [];
    const out = [], best = new Map(), k = kingOf(S.board, 1 - S.turn);
    reach(S.board, s, S.last[1 - S.turn], (to, caps) => {
      if (caps.includes(k) && !S.threats.includes(p.id)) return;
      const prev = best.get(to); if (prev && (prev.caps.includes(k) || prev.caps.length >= caps.length)) return;   // several jumping routes to one square: the richest
      best.set(to, { from: s, to, caps });
    });
    best.forEach(m => out.push(m)); return out;
  }
  const allMoves = S => { const out = []; for (let s = 0; s < SQ; s++) if (S.board[s] && S.board[s].s === S.turn) out.push(...movesFrom(S, s)); return out; };

  function move(S, from, to) {
    const m = movesFrom(S, from).find(v => v.to === to); if (!m) return false;
    const b = S.board, p = b[from], P = me(S);
    S.moves--; p.moved = true; S.last[S.turn] = p.t === 'jester' ? S.last[1 - S.turn] : p.t;
    const took = m.caps.map(q => { const t = b[q].t; b[q] = null; return t; });
    b[from] = null; b[to] = p; S.lastMove = { from, to, side: S.turn };
    say(S, S.turn, `${C[p.t].name} to ${name(to)}` + (took.length ? `, takes ${took.map(t => C[t].name).join(' and ')}` : ''));
    if (took.includes('king')) { P.pile.push(...took.filter(t => t !== 'king')); S.winner = S.turn; S.how = 'king'; return m; }
    P.pile.push(...took);   // prisoners join the deck of whoever took them
    if (p.t === 'pawn' && y(to) === (S.turn === 0 ? N - 1 : 0) && shopPieces(S).length) S.ask = { k: 'trade', sq: to };
    return m;
  }
  const shopPieces = (S, max = 99) => Object.keys(S.shop).filter(id => S.shop[id] > 0 && C[id].kind === 'piece' && C[id].price <= max);
  const homeSquares = S => { const out = []; for (let s = 0; s < SQ; s++) if (home(S.turn, s) && !S.board[s]) out.push(s); return out; };
  const canPlay = (S, i) => S.winner === null && !S.ask && S.phase === 'act' && S.plays > 0 && me(S).hand[i] && C[me(S).hand[i]].kind === 'piece';

  function place(S, i, s) {
    if (!canPlay(S, i) || S.board[s] || !home(S.turn, s)) return false;
    const [t] = me(S).hand.splice(i, 1); S.plays--;
    S.board[s] = { t, s: S.turn, id: S.nextId++, moved: false, fresh: true };
    say(S, S.turn, `${C[t].name} placed on ${name(s)}`); return true;
  }
  function favour(S, i) {
    if (!canPlay(S, i)) return false; const t = me(S).hand[i]; if (!C[t].does) return false;
    me(S).hand.splice(i, 1); me(S).used.push(t); S.plays--;
    say(S, S.turn, `${C[t].name}: ${C[t].favour}`);
    S.todo = [...C[t].does]; run(S); return true;
  }
  // Works through a favour until it is done or needs a decision.
  function run(S) {
    const P = me(S), O = S.P[1 - S.turn];
    while (S.todo.length && !S.ask) {
      const d = S.todo.shift();
      if (d.cards) draw(S, S.turn, d.cards);
      if (d.plays) S.plays += d.plays;
      if (d.moves) S.moves += d.moves;
      if (d.buys) S.buys += d.buys;
      if (d.coins && !d.ask) S.coins += d.coins;
      if (d.rent) S.coins += rent(S);
      if (d.bailiff) O.bailiff = true;
      if (d.fake && S.shop.fake > 0) { S.shop.fake--; O.pile.push('fake'); }
      if (d.redeal) { P.pile.push(...P.hand); P.hand = []; O.pile.push(...O.hand); O.hand = []; draw(S, S.turn, 5); draw(S, 1 - S.turn, 4); }
      if (d.rob) { const best = O.hand.filter(c => C[c].worth).sort((a, b) => C[b].worth - C[a].worth)[0]; if (best) { O.hand.splice(O.hand.indexOf(best), 1); P.hand.push(best); say(S, S.turn, `Robbed a ${C[best].name}`); } else say(S, S.turn, 'Nothing to rob'); }
      if (d.say) say(S, S.turn, d.say);
      if (d.ask) {
        const h = P.hand, some = f => h.some(f);
        const ok = d.ask === 'scrap' || d.ask === 'sell' ? some(scrappable) : d.ask === 'swap' || d.ask === 'drop' ? h.length : d.ask === 'hock' ? some(c => c === 'pawn' || c === 'penny')
          : d.ask === 'gain' ? gainable(S, d.max).length : d.ask === 'copy' ? copyable(S, d.max).length : d.ask === 'double' ? some(c => c !== 'centaur' && C[c].does) : true;
        if (ok) S.ask = { k: d.ask, max: d.max, coins: d.coins };
      }
    }
  }
  const rent = S => Math.min(5, S.board.filter((p, s) => p && p.s === S.turn && (S.turn === 0 ? y(s) >= N / 2 : y(s) < N / 2)).length);
  const scrappable = c => C[c].kind !== 'regalia';
  const gainable = (S, max) => Object.keys(S.shop).filter(id => S.shop[id] > 0 && id !== 'fake' && C[id].price <= max);
  const copyable = (S, max) => shopPieces(S, max).filter(id => C[id].does && id !== 'jester');

  // Answers whatever S.ask wants. `a` is a list of hand positions, or a card id.
  function answer(S, a) {
    const q = S.ask; if (!q || S.winner !== null) return false; const P = me(S);
    const list = Array.isArray(a) ? [...new Set(a)].sort((m, n) => n - m) : [], valid = list.every(i => i >= 0 && i < P.hand.length);
    const take = () => list.map(i => P.hand.splice(i, 1)[0]);
    if (q.k === 'bailiff') { if (!valid || P.hand.length - list.length !== Math.min(3, P.hand.length)) return false; P.pile.push(...take()); }
    else if (q.k === 'scrap') { if (!valid || list.length > q.max || !list.every(i => scrappable(P.hand[i]))) return false; const g = take(); g.forEach(c => bin(S, c)); if (g.length) say(S, S.turn, `Scrapped ${g.map(c => C[c].name).join(' and ')}`); }
    else if (q.k === 'sell') { if (!valid || list.length > 1 || !list.every(i => scrappable(P.hand[i]))) return false; const g = take(); g.forEach(c => { bin(S, c); S.coins += C[c].price; say(S, S.turn, `Sold ${C[c].name} for ${C[c].price}`); }); }
    else if (q.k === 'hock') { if (!valid || list.length > 1 || !list.every(i => ['pawn', 'penny'].includes(P.hand[i]))) return false; const g = take(); g.forEach(c => { bin(S, c); S.coins += q.coins; say(S, S.turn, `Pawned a ${C[c].name} for ${q.coins}`); }); }
    else if (q.k === 'drop') { if (!valid || list.length !== 1) return false; P.pile.push(...take()); }
    else if (q.k === 'swap') { if (!valid) return false; const g = take(); P.pile.push(...g); draw(S, S.turn, g.length); }
    else if (q.k === 'gain') { if (a !== null && !gainable(S, q.max).includes(a)) return false; if (a) { S.shop[a]--; P.hand.push(a); say(S, S.turn, `Drew up a ${C[a].name}`); } }
    else if (q.k === 'copy') { if (a !== null && !copyable(S, q.max).includes(a)) return false; if (a) { say(S, S.turn, `Did an impression of the ${C[a].name}`); S.todo = [...C[a].does, ...S.todo]; } }
    else if (q.k === 'double') { const c = P.hand[list[0]]; if (list.length > 1 || !valid || (list.length && (c === 'centaur' || !C[c].does))) return false; if (list.length) { take(); P.used.push(c); say(S, S.turn, `${C[c].name}, twice`); S.todo = [...C[c].does, ...C[c].does, ...S.todo]; } }
    else if (q.k === 'trade') { if (!shopPieces(S).includes(a)) return false; S.shop[a]--; S.shop.pawn++; Object.assign(S.board[q.sq], { t: a }); say(S, S.turn, `Pawn traded in for a ${C[a].name}`); }
    S.ask = null; run(S); return true;
  }
  const bin = (S, c) => { if (c === 'fake') S.shop.fake++; else S.scrap.push(c); };

  function goShopping(S) {
    if (S.phase !== 'act' || S.ask || S.winner !== null) return false; const P = me(S);
    S.coins = purse(S); S.phase = 'shop';
    const coins = P.hand.filter(c => C[c].worth); P.hand = P.hand.filter(c => !C[c].worth); P.used.push(...coins); return true;
  }
  const price = (S, id) => id === 'regalia' ? REGALIA_PRICES[5 - S.shop.regalia] ?? 99 : C[id].price;
  // The shop does not serve a king who started his turn in check. That is what makes attacking worth it: see tests/arena.js.
  const canBuy = (S, id) => S.winner === null && !S.ask && S.buys > 0 && S.shop[id] > 0 && id !== 'fake' && price(S, id) <= purse(S) && !S.inCheck;
  function buy(S, id) {
    if (!canBuy(S, id)) return false; if (S.phase === 'act') goShopping(S);
    S.coins -= price(S, id); S.buys--; S.shop[id]--; me(S).pile.push(id);
    if (id === 'regalia') { const nth = 5 - S.shop.regalia; me(S).crowned++; me(S).jewels.push(regaliaNames[nth - 1]); say(S, S.turn, `Redeemed the ${regaliaNames[nth - 1]}`); if (me(S).crowned >= REGALIA_TO_WIN) { S.winner = S.turn; S.how = 'crown'; } }
    else say(S, S.turn, `Bought a ${C[id].name}`);
    return true;
  }
  function endTurn(S) {
    if (S.ask || S.winner !== null) return false; const P = me(S);
    P.pile.push(...P.hand, ...P.used); P.hand = []; P.used = []; draw(S, S.turn, HAND);
    for (const p of S.board) if (p) p.moved = p.fresh = false;
    if (S.turn === 1) S.n++; S.turn = 1 - S.turn;
    Object.assign(S, { phase: 'act', plays: 1, moves: 1, buys: 1, coins: 0, todo: [], ask: null, drew: 0 });
    startTurn(S); return true;
  }
  function startTurn(S) {
    S.threats = checkers(S.board, S.turn, S.last[1 - S.turn]).map(s => S.board[s].id);          // who may take the king this turn
    S.inCheck = checkers(S.board, 1 - S.turn, S.last[S.turn]).length > 0;                       // and is mine in trouble
    const P = me(S); if (P.bailiff) { P.bailiff = false; if (P.hand.length > 3) S.ask = { k: 'bailiff' }; }
  }
  const kingInDanger = (S, side = S.turn) => checkers(S.board, 1 - side, S.last[side]);
  const clone = S => { const T = { ...S, board: S.board.map(p => p && { ...p }), P: S.P.map(p => ({ ...p, deck: [...p.deck], jewels: [...p.jewels], hand: [...p.hand], pile: [...p.pile], used: [...p.used] })), shop: { ...S.shop }, scrap: [...S.scrap], todo: [...S.todo], ask: S.ask && { ...S.ask }, last: [...S.last], threats: [...S.threats], log: [...S.log] }; return T; };

  return { price, C, N, SQ, GOLD, REGALIA_TO_WIN, x, y, at, name, home, reach, stuck, checkers, kingOf, newGame, movesFrom, allMoves, move, place, favour, answer, goShopping, canBuy, buy, endTurn, canPlay,
    purse, goldHeld, handCoins, homeSquares, shopPieces, gainable, copyable, scrappable, rent, owned, kingInDanger, clone, rnd };
})();
if (typeof module !== 'undefined') module.exports = TBK;
