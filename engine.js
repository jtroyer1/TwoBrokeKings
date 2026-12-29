// The rules. No drawing and no computer player in here, and no randomness except the seeded dice in S.seed,
// so a saved game replays exactly.
var TBK = (() => {
  const { cards: C, core, oddities, windows, regaliaNames } = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./cards.js') : TBK_CARDS;
  const HAND = 5, NAMES = ['White', 'Red', 'Blue', 'Black'];
  const KINGSTEP = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  // ---- the tables you can play at ----
  // seats: which edge each king sits at (0 near, 1 left, 2 far, 3 right), in turn order, clockwise. teams: who is on whose side.
  // king, pawns: where they start, counted from that king's own left. home: the columns his two home rows cover.
  // back: other pieces he starts with, on his edge row. regalia: how many win. prices: what they cost, in order.
  // hands: how many cards each king opens with; the first to move get fewer. gift: a better coin in place of a Penny, for a poor seat.
  // moves: how many a turn. checked: how many if he starts it in check, so that a fork on the king wins something. oneKing: taking any enemy king wins at once.
  // counter: regalia are sold over the counter, so you need a piece of your own on a gold square to redeem one.
  // dash: pawns may take two steps from their starting row. stock: how full the shop is.
  const TABLES = {
    small: { name: 'Two kings', note: 'Small board, the quick one', N: 6, seats: [0, 2], teams: [0, 1], king: 3, pawns: [2, 3, 4], home: [0, 5], regalia: 3, prices: [8, 10, 12, 14, 16], hands: [5, 5], stock: 1 },
    full:  { name: 'Two kings, full board', note: 'All 64 squares, bigger armies', N: 8, seats: [0, 2], teams: [0, 1], king: 4, pawns: [0, 2, 3, 4, 5, 7], back: [['rook', 0], ['knight', 1], ['bishop', 2]], home: [0, 7], regalia: 3, prices: [8, 10, 12, 14, 16], hands: [4, 5], gift: { 1: 'shilling' }, moves: 2, checked: 1, counter: true, dash: true, stock: 1 },
    four:  { name: 'Four kings', note: 'Full board, every king for himself', N: 8, seats: [0, 1, 2, 3], teams: [0, 1, 2, 3], king: 4, pawns: [4, 5, 6], home: [2, 5], regalia: 3, prices: [8, 10, 12, 14, 16], hands: [4, 4, 6, 5], gift: { 1: 'shilling', 2: 'shilling' }, moves: 2, checked: 1, counter: true, dash: true, stock: 1.5 },
    pairs: { name: 'Two against two', note: 'White and Blue v Red and Black', N: 8, seats: [0, 1, 2, 3], teams: [0, 1, 0, 1], king: 4, pawns: [4, 5, 6], home: [2, 5], regalia: 3, prices: [8, 10, 12, 14, 16], hands: [4, 5, 5, 5], dash: true, stock: 1.5, oneKing: true },
  };
  // Everything about a table's geometry, worked out once. (u, v) is a square as its king sees it: u from his left, v forward from his edge.
  const TURNED = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0]], cache = {};
  function table(id) {
    if (cache[id]) return cache[id]; const t = TABLES[id], N = t.N, SQ = N * N, m = N / 2;
    const x = s => s % N, y = s => (s / N) | 0, at = (cx, cy) => cy * N + cx, on = (cx, cy) => cx >= 0 && cy >= 0 && cx < N && cy < N;
    const u = (side, s) => [x(s), N - 1 - y(s), N - 1 - x(s), y(s)][t.seats[side]], v = (side, s) => [y(s), x(s), N - 1 - y(s), N - 1 - x(s)][t.seats[side]];
    const from = (side, a, b) => [at(a, b), at(b, N - 1 - a), at(N - 1 - a, N - 1 - b), at(N - 1 - b, a)][t.seats[side]];
    const home = (side, s) => v(side, s) < 2 && u(side, s) >= t.home[0] && u(side, s) <= t.home[1];
    return cache[id] = { ...t, id, SQ, x, y, at, on, u, v, from, home, turned: t.seats.map(p => TURNED[p]), gold: [at(m - 1, m - 1), at(m, m - 1), at(m - 1, m), at(m, m)],
      foes: (a, b) => t.teams[a] !== t.teams[b], name: s => 'abcdefgh'[x(s)] + (y(s) + 1) };
  }
  const geo = S => table(S.table);

  // ---- dice ----
  function rnd(S) { S.seed = (S.seed + 0x6D2B79F5) | 0; let t = S.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function shuffle(S, a) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd(S) * (i + 1)) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---- how pieces move ----
  // G is the table, b the squares.
  function stuck(G, b, s) {
    const me = b[s]; if (me.t === 'king') return false; const X = G.x(s), Y = G.y(s);
    for (const [dx, dy] of KINGSTEP) { const cx = X + dx, cy = Y + dy; if (G.on(cx, cy)) { const p = b[G.at(cx, cy)]; if (p && p.t === 'landlady' && G.foes(p.s, me.s)) return true; } }
    return false;
  }
  // Calls emit(to, [squares taken]) for each move of the piece on s. `last` is the kind of piece an enemy moved most recently.
  function reach(G, b, s, last, emit) {
    const me = b[s]; if (stuck(G, b, s)) return;
    let t = me.t; if (t === 'jester') { if (!last) return; t = last; }
    const m = C[t].move, [A, B, D, E] = G.turned[me.s], X = G.x(s), Y = G.y(s), on = G.on, at = G.at, foe = p => p && G.teams[p.s] !== G.teams[me.s];
    if (m.leap) for (const [dx, dy] of m.leap) { const cx = X + A * dx + B * dy, cy = Y + D * dx + E * dy; if (!on(cx, cy)) continue; const q = at(cx, cy), p = b[q]; if (!p) emit(q, []); else if (foe(p)) emit(q, [q]); }
    if (m.ride) for (const [dx, dy, n] of m.ride) for (let i = 1, sx = A * dx + B * dy, sy = D * dx + E * dy; i <= n; i++) {
      const cx = X + sx * i, cy = Y + sy * i; if (!on(cx, cy)) break; const q = at(cx, cy), p = b[q];
      if (!p) { emit(q, []); continue; } if (foe(p) && !m.peaceful) emit(q, [q]); break;
    }
    if (m.rule === 'pawn') {
      const cx = X + B, cy = Y + E;
      if (on(cx, cy) && !b[at(cx, cy)]) { emit(at(cx, cy), []); if (G.dash && G.v(me.s, s) === 1 && !b[at(cx + B, cy + E)]) emit(at(cx + B, cy + E), []); }
      for (const d of [-1, 1]) { const px = cx + A * d, py = cy + D * d; if (on(px, py) && foe(b[at(px, py)])) emit(at(px, py), [at(px, py)]); }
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
  const kingOf = (b, side) => { for (let s = 0; s < b.length; s++) if (b[s] && b[s].t === 'king' && b[s].s === side) return s; return -1; };
  // What a Jester on `side` would copy: the last thing any enemy moved.
  const lastSeen = (G, last, recent, side) => { for (const k of recent) if (G.teams[k] !== G.teams[side]) return last[k]; return null; };
  // Squares of the enemy pieces that attack this side's king.
  function attackers(G, b, side, last, recent) {
    const k = kingOf(b, side), out = []; if (k < 0) return out;
    for (let s = 0; s < b.length; s++) if (b[s] && G.teams[b[s].s] !== G.teams[side]) { let hit = false; reach(G, b, s, b[s].t === 'jester' ? lastSeen(G, last, recent, b[s].s) : null, (to, caps) => { if (caps.includes(k)) hit = true; }); if (hit) out.push(s); }
    return out;
  }
  const kingInDanger = (S, side = S.turn) => attackers(geo(S), S.board, side, S.last, S.recent);

  // ---- the game ----
  function newGame({ seed = (Math.random() * 2 ** 31) | 0, window: win = 'first', table: tb = 'small' } = {}) {
    const G = table(tb), kings = G.seats.length;
    const S = { v: 2, table: tb, seed, board: Array(G.SQ).fill(null), P: [], shop: {}, scrap: [], turn: 0, n: 1, phase: 'act', plays: 1, moves: G.moves || 1, buys: 1, coins: 0,
      todo: [], ask: null, last: Array(kings).fill(null), recent: [], threats: G.seats.map(() => []), inCheck: false, winner: null, how: null, out: [], log: [], nextId: 1, window: [] };
    const w = windows.find(v => v.id === win), stock = n => n === 1 ? 1 : Math.ceil(n * G.stock);
    S.window = Array.isArray(win) ? win.slice() : w ? w.set.slice() : shuffle(S, oddities.slice()).slice(0, 5);
    S.window.sort((a, b) => C[a].price - C[b].price || (a < b ? -1 : 1));
    for (const id of [...core, ...S.window]) S.shop[id] = stock(C[id].copies);
    Object.assign(S.shop, { shilling: stock(12), sovereign: stock(8), regalia: 5, fake: stock(8) });
    G.seats.forEach((_, side) => {
      const P = { deck: [...Array(7).fill('penny'), 'pawn', 'pawn', 'pawn'], hand: [], pile: [], used: [], jewels: [], bailiff: false };
      if (G.gift && G.gift[side]) P.deck[0] = G.gift[side];
      shuffle(S, P.deck); S.P.push(P);
      const put = (u, v, t) => { S.board[G.from(side, u, v)] = { t, s: side, id: S.nextId++, moved: false, fresh: false }; };
      put(G.king, 0, 'king'); G.pawns.forEach(u => put(u, 1, 'pawn')); (G.back || []).forEach(([t, u]) => put(u, 0, t));
    });
    G.seats.forEach((_, side) => draw(S, side, G.hands[side]));
    return S;
  }
  // Brings a game saved by an earlier version up to date.
  function upgrade(S) {
    if (!S || S.v === 2) return S; if (S.v !== 1) return null;
    const { names, ...rest } = S, T = { ...rest, v: 2, table: 'small', recent: [1 - S.turn, S.turn].filter(k => S.last[k]), out: [], P: S.P.map(({ crowned, ...p }) => p) };
    T.threats = S.turn ? [S.threats, []] : [[], S.threats]; if (S.lastMove && S.lastMove.side === S.turn) T.recent.reverse(); return T;
  }
  const say = (S, side, text) => { S.log.push({ n: S.n, side, text }); if (S.log.length > 200) S.log.shift(); };
  function draw(S, side, n) {
    const P = S.P[side]; let got = 0;
    while (n-- > 0) { if (!P.deck.length) { if (!P.pile.length) break; P.deck = shuffle(S, P.pile); P.pile = []; } P.hand.push(P.deck.pop()); got++; }
    S.drew = (S.drew || 0) + got; return got;
  }
  const me = S => S.P[S.turn], alive = (S, side) => !S.out.includes(side);
  // The other kings still in the game, in turn order from whoever is next.
  const others = (S, side = S.turn) => S.P.map((_, i) => (side + 1 + i) % S.P.length).filter(k => k !== side && alive(S, k));
  const enemies = (S, side = S.turn) => others(S, side).filter(k => geo(S).foes(k, side));
  const crowned = (S, side) => S.P.reduce((a, P, k) => a + (geo(S).foes(k, side) ? 0 : P.jewels.length), 0);        // regalia held by a side, partner included
  const won = (S, side) => S.winner !== null && !geo(S).foes(S.winner, side);
  const goldHeld = (S, side = S.turn) => geo(S).gold.filter(s => S.board[s] && S.board[s].s === side).length;
  const handCoins = (S, side = S.turn) => S.P[side].hand.reduce((a, c) => a + (C[c].worth || 0), 0);
  // What you could spend if you went shopping now.
  const purse = S => S.phase === 'shop' ? S.coins : S.coins + handCoins(S) + goldHeld(S);
  const owned = (S, side) => { const P = S.P[side]; return [...P.deck, ...P.hand, ...P.pile, ...P.used]; };

  // Moves of one piece this turn. A king can only be taken by a piece that had him in check when he ended his own last turn,
  // so whatever anyone else does in between, he always gets a turn to save himself.
  function movesFrom(S, s) {
    const p = S.board[s]; if (S.winner !== null || S.ask || S.phase !== 'act' || !p || p.s !== S.turn || p.moved || p.fresh || S.moves < 1) return [];
    const G = geo(S), best = new Map(), kings = caps => caps.filter(q => S.board[q].t === 'king').length;
    reach(G, S.board, s, lastSeen(G, S.last, S.recent, S.turn), (to, caps) => {
      if (caps.some(q => S.board[q].t === 'king' && !S.threats[S.board[q].s].includes(p.id))) return;
      const prev = best.get(to); if (prev && (kings(prev.caps) - kings(caps) || prev.caps.length - caps.length) >= 0) return;   // several jumping routes to one square: the richest
      best.set(to, { from: s, to, caps });
    });
    return [...best.values()];
  }
  const allMoves = S => { const out = []; S.board.forEach((p, s) => { if (p && p.s === S.turn) out.push(...movesFrom(S, s)); }); return out; };

  function move(S, from, to) {
    const m = movesFrom(S, from).find(v => v.to === to); if (!m) return false;
    const G = geo(S), b = S.board, p = b[from], P = me(S);
    S.moves--; p.moved = true; S.last[S.turn] = p.t === 'jester' ? lastSeen(G, S.last, S.recent, S.turn) : p.t; S.recent = [S.turn, ...S.recent.filter(k => k !== S.turn)];
    const took = m.caps.map(q => { const t = b[q]; b[q] = null; return t; });
    b[from] = null; b[to] = p; S.lastMove = { from, to, side: S.turn };
    say(S, S.turn, `${C[p.t].name} to ${G.name(to)}` + (took.length ? `, takes ${took.map(t => t.t === 'king' ? `the ${NAMES[t.s]} king` : C[t.t].name).join(' and ')}` : ''));
    P.pile.push(...took.filter(t => t.t !== 'king').map(t => t.t));   // prisoners join the deck of whoever took them
    for (const k of took) if (k.t === 'king') bankrupt(S, k.s);
    if (S.winner !== null) return m;
    if (p.t === 'pawn' && G.v(S.turn, to) === G.N - 1 && shopPieces(S).length) S.ask = { k: 'trade', sq: to };
    return m;
  }
  // A king is taken. If that settles it the game is over. If not, the shop takes back everything he owned, and his regalia go to his captor.
  function bankrupt(S, side) {
    const G = geo(S), P = S.P[side]; S.out.push(side);
    if (G.oneKing || !enemies(S).length) { S.winner = S.turn; S.how = 'king'; S.fallen = side; return; }
    S.board.forEach((p, s) => { if (p && p.s === side) { back(S, p.t); S.board[s] = null; } });
    owned(S, side).filter(c => c !== 'regalia').forEach(c => back(S, c)); const jewels = P.jewels;
    Object.assign(P, { deck: [], hand: [], pile: [], used: [], jewels: [], bailiff: false }); S.threats[side] = [];
    say(S, side, 'is bankrupt. The shop takes everything back');
    if (jewels.length) { me(S).jewels.push(...jewels); me(S).pile.push(...jewels.map(() => 'regalia')); say(S, S.turn, `Seized the ${jewels.join(' and the ')}`); crown(S); }
  }
  const back = (S, c) => { if (c in S.shop) S.shop[c]++; else S.scrap.push(c); };
  const crown = S => { if (crowned(S, S.turn) >= geo(S).regalia) { S.winner = S.turn; S.how = 'crown'; } };
  const shopPieces = (S, max = 99) => Object.keys(S.shop).filter(id => S.shop[id] > 0 && C[id].kind === 'piece' && C[id].price <= max);
  const homeSquares = S => { const G = geo(S), out = []; S.board.forEach((p, s) => { if (!p && G.home(S.turn, s)) out.push(s); }); return out; };
  const canPlay = (S, i) => S.winner === null && !S.ask && S.phase === 'act' && S.plays > 0 && me(S).hand[i] && C[me(S).hand[i]].kind === 'piece';

  function place(S, i, s) {
    if (!canPlay(S, i) || S.board[s] || !geo(S).home(S.turn, s)) return false;
    const [t] = me(S).hand.splice(i, 1); S.plays--;
    S.board[s] = { t, s: S.turn, id: S.nextId++, moved: false, fresh: true };
    say(S, S.turn, `${C[t].name} placed on ${geo(S).name(s)}`); return true;
  }
  function favour(S, i) {
    if (!canPlay(S, i)) return false; const t = me(S).hand[i]; if (!C[t].does) return false;
    me(S).hand.splice(i, 1); me(S).used.push(t); S.plays--;
    say(S, S.turn, `${C[t].name}: ${C[t].favour}`);
    S.todo = [...C[t].does]; run(S); return true;
  }
  // Works through a favour until it is done or needs a decision. Unkind ones land on every enemy, never on a partner.
  function run(S) {
    const P = me(S), foes = enemies(S).map(k => S.P[k]);
    while (S.todo.length && !S.ask) {
      const d = S.todo.shift();
      if (d.cards) draw(S, S.turn, d.cards);
      if (d.plays) S.plays += d.plays;
      if (d.moves) S.moves += d.moves;
      if (d.buys) S.buys += d.buys;
      if (d.coins && !d.ask) S.coins += d.coins;
      if (d.rent) S.coins += rent(S);
      if (d.bailiff) foes.forEach(O => { O.bailiff = true; });
      if (d.fake) foes.forEach(O => { if (S.shop.fake > 0) { S.shop.fake--; O.pile.push('fake'); } });
      if (d.redeal) { P.pile.push(...P.hand); P.hand = []; draw(S, S.turn, 5); for (const k of others(S)) { const O = S.P[k]; O.pile.push(...O.hand); O.hand = []; draw(S, k, 4); } }
      if (d.rob) { const marks = robbable(S); if (marks.length > 1) S.ask = { k: 'victim' }; else rob(S, marks[0]); }
      if (d.ask) {
        const h = P.hand, some = f => h.some(f);
        const ok = d.ask === 'scrap' || d.ask === 'sell' ? some(scrappable) : d.ask === 'swap' || d.ask === 'drop' ? h.length : d.ask === 'hock' ? some(c => c === 'pawn' || c === 'penny')
          : d.ask === 'gain' ? gainable(S, d.max).length : d.ask === 'copy' ? copyable(S, d.max).length : d.ask === 'double' ? some(c => c !== 'centaur' && C[c].does) : true;
        if (ok) S.ask = { k: d.ask, max: d.max, coins: d.coins };
      }
    }
  }
  const robbable = S => enemies(S).filter(k => S.P[k].hand.length);
  function rob(S, side) {
    const O = S.P[side], best = O && O.hand.filter(c => C[c].worth).sort((a, b) => C[b].worth - C[a].worth)[0];
    if (!best) return say(S, S.turn, 'Nothing to rob');
    O.hand.splice(O.hand.indexOf(best), 1); me(S).hand.push(best); say(S, S.turn, `Robbed ${NAMES[side]} of a ${C[best].name}`);
  }
  const rent = S => { const G = geo(S); return Math.min(5, S.board.filter((p, s) => p && p.s === S.turn && G.v(S.turn, s) >= G.N / 2).length); };
  const scrappable = c => C[c].kind !== 'regalia';
  const gainable = (S, max) => Object.keys(S.shop).filter(id => S.shop[id] > 0 && id !== 'fake' && C[id].price <= max);
  const copyable = (S, max) => shopPieces(S, max).filter(id => C[id].does && id !== 'jester');

  // Answers whatever S.ask wants. `a` is a list of hand positions, a card id, or for a robbery whom to rob.
  function answer(S, a) {
    const q = S.ask; if (!q || S.winner !== null) return false; const P = me(S);
    const list = Array.isArray(a) ? [...new Set(a)].sort((m, n) => n - m) : [], valid = list.every(i => i >= 0 && i < P.hand.length);
    const take = () => list.map(i => P.hand.splice(i, 1)[0]);
    if (q.k === 'bailiff') { if (!valid || P.hand.length - list.length !== Math.min(3, P.hand.length)) return false; P.pile.push(...take()); }
    else if (q.k === 'victim') { if (!robbable(S).includes(a)) return false; rob(S, a); }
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
  const price = (S, id) => id === 'regalia' ? geo(S).prices[5 - S.shop.regalia] ?? 99 : C[id].price;
  // The shop does not serve a king who started his turn in check. That is what makes attacking worth it: see tests/arena.js.
  const atCounter = S => !geo(S).counter || geo(S).gold.some(s => S.board[s] && !geo(S).foes(S.board[s].s, S.turn));
  const canBuy = (S, id) => S.winner === null && (id !== 'regalia' || atCounter(S)) && !S.ask && S.buys > 0 && S.shop[id] > 0 && id !== 'fake' && price(S, id) <= purse(S) && !S.inCheck;
  function buy(S, id) {
    if (!canBuy(S, id)) return false; if (S.phase === 'act') goShopping(S);
    S.coins -= price(S, id); S.buys--; S.shop[id]--; me(S).pile.push(id);
    if (id === 'regalia') { const j = regaliaNames[4 - S.shop.regalia]; me(S).jewels.push(j); say(S, S.turn, `Redeemed the ${j}`); crown(S); }
    else say(S, S.turn, `Bought a ${C[id].name}`);
    return true;
  }
  function endTurn(S) {
    if (S.ask || S.winner !== null) return false; const P = me(S);
    P.pile.push(...P.hand, ...P.used); P.hand = []; P.used = []; draw(S, S.turn, HAND);
    for (const p of S.board) if (p && p.s === S.turn) p.moved = p.fresh = false;
    S.threats[S.turn] = kingInDanger(S).map(s => S.board[s].id);          // the pieces that may now take this king, since he left himself open to them
    const next = others(S)[0]; if (next < S.turn) S.n++;
    Object.assign(S, { turn: next, phase: 'act', plays: 1, moves: geo(S).moves || 1, buys: 1, coins: 0, todo: [], ask: null, drew: 0 });
    S.inCheck = kingInDanger(S).length > 0; if (S.inCheck) S.moves = geo(S).checked || S.moves;
    const Q = me(S); if (Q.bailiff) { Q.bailiff = false; if (Q.hand.length > 3) S.ask = { k: 'bailiff' }; }
    return true;
  }
  const clone = S => ({ ...S, board: S.board.map(p => p && { ...p }), P: S.P.map(p => ({ ...p, deck: [...p.deck], jewels: [...p.jewels], hand: [...p.hand], pile: [...p.pile], used: [...p.used] })), shop: { ...S.shop }, scrap: [...S.scrap], todo: [...S.todo],
    ask: S.ask && { ...S.ask }, last: [...S.last], recent: [...S.recent], threats: S.threats.map(t => [...t]), out: [...S.out], log: [...S.log] });

  return { C, TABLES, NAMES, table, geo, reach, stuck, attackers, lastSeen, kingOf, newGame, upgrade, movesFrom, allMoves, move, place, favour, answer, goShopping, price, atCounter, canBuy, buy, endTurn, canPlay,
    alive, others, enemies, crowned, won, purse, goldHeld, handCoins, homeSquares, shopPieces, gainable, copyable, scrappable, robbable, rent, owned, kingInDanger, clone, rnd };
})();
if (typeof module !== 'undefined') module.exports = TBK;
