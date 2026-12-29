// Plays thousands of random legal turns at every table and checks that the rules hold. node tests/rules.js [games]
const T = require('../engine.js'), K = require('../cards.js'), { C } = T, assert = require('assert');
const rnd = (() => { let s = 7; return n => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s % n; }; })(), pick = a => a[rnd(a.length)];

// Every card is always in exactly one place: a deck, the board, the shop or the scrap heap.
function census(S) { const c = {}; const add = t => c[t] = (c[t] || 0) + 1; S.P.forEach((_, s) => T.owned(S, s).forEach(add)); S.board.forEach(p => p && p.t !== 'king' && add(p.t)); S.scrap.forEach(add); for (const t in S.shop) c[t] = (c[t] || 0) + S.shop[t]; return Object.entries(c).filter(e => e[1]).sort().join(); }
function answers(S) {
  const h = S.P[S.turn].hand, q = S.ask, one = f => h.map((c, i) => i).filter(i => f(h[i])).map(i => [i]);
  switch (q.k) {
    case 'bailiff': return [h.map((c, i) => i).slice(3)]; case 'scrap': case 'sell': return [[], ...one(T.scrappable)]; case 'hock': return [[], ...one(c => c === 'pawn' || c === 'penny')];
    case 'swap': return [[], h.map((c, i) => i), [0]]; case 'drop': return one(() => true); case 'gain': return [null, ...T.gainable(S, q.max)]; case 'copy': return [null, ...T.copyable(S, q.max)];
    case 'double': return [[], ...one(c => c !== 'centaur' && C[c].does)]; case 'trade': return T.shopPieces(S); case 'victim': return T.robbable(S);
  }
}
const used = {}, asked = {}, moved = {}, ends = {}, tables = Object.keys(T.TABLES); let turns = 0, bankrupts = 0;
const games = +process.argv[2] || 600;
for (let g = 0; g < games; g++) {
  const tb = tables[g % 4], S = T.newGame({ seed: g, window: 'random', table: tb }), G = T.geo(S), start = census(S), held = [], open = S.P.map(() => []); let calm = 0;
  while (S.winner === null && S.n < (S.P.length > 2 ? 60 : 120)) {
    const was = S.turn, h = S.P[was].hand;
    if (S.ask) { asked[S.ask.k] = (asked[S.ask.k] || 0) + 1; const a = pick(answers(S)); assert(T.answer(S, a), `answer ${JSON.stringify(a)} to ${S.ask && S.ask.k}`); }
    else if (S.phase === 'act') {
      const o = []; h.forEach((c, i) => { if (!T.canPlay(S, i)) return; const hs = T.homeSquares(S); if (hs.length) o.push(['place', i, pick(hs)]); if (C[c].does) o.push(['favour', i]); });
      const ms = T.allMoves(S); if (ms.length) { o.push(['move', pick(ms)]); o.push(['move', pick(ms)]); } o.push(['shop']);
      const a = pick(o);
      if (a[0] === 'place') { assert(T.place(S, a[1], a[2])); assert(G.home(was, a[2])); assert.equal(T.movesFrom(S, a[2]).length, 0, 'new arrivals wait a turn'); }
      if (a[0] === 'favour') { used[h[a[1]]] = (used[h[a[1]]] || 0) + 1; const plays = S.plays; assert(T.favour(S, a[1])); assert(S.plays >= plays - 1); }
      if (a[0] === 'move') { const p = S.board[a[1].from]; moved[p.t] = (moved[p.t] || 0) + 1; const caps = a[1].caps.map(q => S.board[q]); caps.forEach(k => { assert(G.foes(k.s, was), 'took a friend'); if (k.t === 'king') assert(open[k.s].includes(p.id), 'king taken without a turn to save himself'); });
        assert(T.move(S, a[1].from, a[1].to)); for (const k of caps) if (k.t === 'king') { assert(S.out.includes(k.s)); if (S.winner === null) { bankrupts++; assert.equal(tb, 'four'); assert(!T.owned(S, k.s).length && !S.P[k.s].jewels.length && !S.board.some(q => q && q.s === k.s), 'the shop takes everything'); } } }
      if (a[0] === 'shop') T.goShopping(S);
    } else {
      const can = Object.keys(S.shop).filter(id => T.canBuy(S, id)); if (S.inCheck) assert.equal(can.length, 0, 'no shopping in check');
      if (can.length && rnd(5)) { const id = pick(can), coins = S.coins, cost = T.price(S, id); assert(T.buy(S, id)); assert.equal(S.coins, coins - cost); } else {
        assert(T.endTurn(S)); turns++; assert(S.P[was].hand.length <= 5); assert(!S.out.includes(S.turn) && S.turn !== was, 'only kings still in the game take turns');
        open[was] = T.kingInDanger(S, was).map(s => S.board[s].id);      // worked out here independently of S.threats
      }
    }
    assert(S.coins >= 0 && S.plays >= 0 && S.moves >= 0 && S.buys >= 0); assert.equal(census(S), start, 'a card went missing'); assert.equal(S.P.reduce((a, P) => a + P.jewels.length, 0) + S.shop.regalia, 5); assert(++calm < 20000, 'stuck');
  }
  const e = `${tb} ${S.how || 'cut off'}`; ends[e] = (ends[e] || 0) + 1; if (S.winner !== null) assert(S.how === 'crown' ? T.crowned(S, S.winner) >= 3 : tb === 'four' ? S.out.length === 3 : S.out.length === 1);
}
const all = [...K.core, ...K.oddities];
assert.deepEqual(all.filter(t => C[t].does && !used[t]), [], 'every favour gets used'); assert.deepEqual(all.filter(t => !moved[t]), [], 'every piece gets moved');
assert.deepEqual(['bailiff', 'scrap', 'sell', 'hock', 'swap', 'drop', 'gain', 'copy', 'double', 'trade', 'victim'].filter(k => !asked[k]), [], 'every question gets asked');

// A few positions worked out by hand
const empty = () => { const S = T.newGame({ seed: 1 }); S.last = [null, null]; S.board.fill(null); S.board[0] = { t: 'king', s: 0, id: 1 }; S.board[35] = { t: 'king', s: 1, id: 2 }; return S; };
const sq = n => 'abcdef'.indexOf(n[0]) + (n[1] - 1) * 6, put = (S, n, t, s) => S.board[sq(n)] = { t, s, id: 50 + sq(n) }, goes = (S, n) => T.movesFrom(S, sq(n)).map(m => T.geo(S).name(m.to)).sort().join(' ');
let S = empty(); put(S, 'c3', 'knight', 0); assert.equal(goes(S, 'c3'), 'a2 a4 b1 b5 d1 d5 e2 e4');
S = empty(); put(S, 'c1', 'cannon', 0); put(S, 'c3', 'pawn', 1); put(S, 'c5', 'rook', 1); assert.equal(goes(S, 'c1'), 'b1 c2 c5 d1 e1 f1', 'cannon takes over one piece only');
S = empty(); put(S, 'c1', 'grasshopper', 0); put(S, 'c3', 'pawn', 1); assert.equal(goes(S, 'c1'), 'c4');
S = empty(); put(S, 'b2', 'draughtsman', 0); put(S, 'c3', 'pawn', 1); put(S, 'e5', 'bishop', 1); S.board[35] = null; put(S, 'f1', 'king', 1); assert.equal(goes(S, 'b2'), 'a3 c1 d4 f6'); T.move(S, sq('b2'), sq('f6')); assert.deepEqual(S.P[0].pile.sort(), ['bishop', 'pawn'], 'double jump takes both');
S = empty(); put(S, 'c3', 'rook', 0); put(S, 'd4', 'landlady', 1); assert.equal(goes(S, 'c3'), '', 'the landlady pins her neighbours');
S = empty(); put(S, 'c3', 'jester', 0); assert.equal(goes(S, 'c3'), ''); S.last[1] = 'vizier'; S.recent = [1]; assert.equal(goes(S, 'c3'), 'b2 b4 d2 d4');
S = empty(); put(S, 'f1', 'rook', 0); assert(!T.movesFrom(S, sq('f1')).some(m => m.caps.includes(35)), 'no taking a king who was not in check when the turn began');
T.endTurn(S); assert(S.inCheck && !T.canBuy(S, 'pawn')); T.endTurn(S); assert(T.movesFrom(S, sq('f1')).some(m => m.caps.includes(35))); T.move(S, sq('f1'), 35); assert(S.winner === 0 && S.how === 'king');

// Full board and four kings
const q8 = n => 'abcdefgh'.indexOf(n[0]) + (n[1] - 1) * 8, big = (table, men, turn = 0) => { const S = T.newGame({ seed: 1, table }); S.board.fill(null); S.turn = turn; for (const [n, t, s] of men) S.board[q8(n)] = { t, s, id: 100 + q8(n) }; return S; }, go8 = (S, n) => T.movesFrom(S, q8(n)).map(m => T.geo(S).name(m.to)).sort().join(' ');
const kings = [['e1', 'king', 0], ['a4', 'king', 1], ['d8', 'king', 2], ['h5', 'king', 3]];
S = T.newGame({ seed: 1, table: 'full' }); assert.equal(go8(S, 'c2'), 'c3 c4', 'two steps from the starting row'); assert.equal(S.P[0].hand.length, 4); assert.equal(S.moves, 2); T.move(S, q8('c2'), q8('c4')); assert(go8(S, 'c4') === '' && go8(S, 'd2') === 'd3 d4', 'two moves, two different pieces'); T.move(S, q8('d2'), q8('d3')); assert.equal(T.allMoves(S).length, 0); assert.equal(T.price(S, 'regalia'), 8);
for (const [table, free, held] of [['full', 2, 1], ['four', 2, 1], ['pairs', 1, 1]]) for (const checked of [false, true]) {
  S = T.newGame({ seed: 1, table }); S.board = S.board.map(p => p && p.t === 'king' ? p : null); const G = T.geo(S), k = T.kingOf(S.board, 1), beside = S.board.findIndex((p, q) => !p && Math.max(Math.abs(G.x(q) - G.x(k)), Math.abs(G.y(q) - G.y(k))) === 1);
  S.board[beside] = { t: checked ? 'queen' : 'landlady', s: 0, id: 990 }; T.goShopping(S); T.endTurn(S); assert.equal(S.inCheck, checked); assert.equal(S.moves, checked ? held : free, `${table}: moves in check`);
}
for (const [table, want] of [['full', [0, 1]], ['four', [0, 1, 1, 0]], ['pairs', [0, 0, 0, 0]]]) assert.deepEqual(T.newGame({ seed: 1, table }).P.map(P => [...P.hand, ...P.deck].filter(c => c === 'shilling').length), want, `${table}: who starts with a Shilling`);
for (const [table, need] of [['full', true], ['four', true], ['pairs', false]]) { S = T.newGame({ seed: 1, table }); S.coins = 20; assert.equal(T.canBuy(S, 'regalia'), !need, 'no piece at the counter'); S.board[q8('d4')] = { t: 'pawn', s: 1, id: 900 }; assert.equal(T.canBuy(S, 'regalia'), !need, 'an enemy at the counter is no help'); S.board[q8('e4')] = { t: 'pawn', s: 0, id: 901 }; assert(T.canBuy(S, 'regalia'), 'served'); }
S = big('four', [...kings, ['b5', 'pawn', 1], ['c4', 'rook', 0], ['c6', 'rook', 2]], 1); assert.equal(go8(S, 'b5'), 'c4 c5 c6 d5', 'Red marches to the right and takes on both sides');
S = big('pairs', [...kings, ['d3', 'pawn', 0], ['c4', 'rook', 1], ['e4', 'rook', 2]]); assert.equal(go8(S, 'd3'), 'c4 d4', 'partners are not for taking');
S = big('four', [...kings, ['c5', 'pawn', 1], ['c7', 'pawn', 2], ['h6', 'rook', 3]], 1); assert.equal(T.homeSquares(S).map(T.geo(S).name).sort().join(' '), 'a3 a5 a6 b3 b4 b5 b6');
// A line opened by somebody else's move does not count until the king has had a turn
S = big('four', [...kings, ['e8', 'rook', 1], ['e4', 'pawn', 3], ['e1', 'king', 0], ['a4', 'king', 1]], 3); S.board[q8('e4')].t = 'knight'; T.move(S, q8('e4'), q8('g3')); T.goShopping(S); T.endTurn(S); assert(S.turn === 0 && S.inCheck, 'White starts in check');
T.goShopping(S); T.endTurn(S); assert(T.movesFrom(S, q8('e8')).some(m => m.to === q8('e1')), 'and may be taken once he has ignored it');
S = big('four', [...kings, ['e7', 'rook', 1], ['e4', 'knight', 0], ['b1', 'rook', 0]], 0); T.move(S, q8('e4'), q8('c3')); S.threats[0] = []; T.goShopping(S); S.threats[0] = []; S.turn = 1; S.phase = 'act'; S.moves = 1; assert(!T.movesFrom(S, q8('e7')).some(m => m.to === q8('e1')), 'no warning, no capture');
// Bankruptcy: regalia go to the captor, the rest to the shop
S = big('four', [...kings, ['h1', 'rook', 0], ['g5', 'pawn', 3]]); S.P[3].jewels = ['Ring', 'Orb']; S.shop.regalia = 3; S.P[3].pile.push('regalia', 'regalia', 'queen'); S.threats[3] = [100 + q8('h1')]; const queens = S.shop.queen; T.move(S, q8('h1'), q8('h5'));
assert.deepEqual(S.P[0].jewels, ['Ring', 'Orb']); assert.equal(S.shop.queen, queens + 1); assert(S.winner === null && !S.board[q8('g5')] && T.others(S).join() === '1,2');
S = big('pairs', [...kings, ['h1', 'rook', 0]]); S.threats[3] = [100 + q8('h1')]; T.move(S, q8('h1'), q8('h5')); assert(S.winner === 0 && T.won(S, 2) && !T.won(S, 1), 'partners win together');

// Games saved by the first version still open
const old = T.upgrade(JSON.parse(require('fs').readFileSync(__dirname + '/save-v1.json')).S), id0 = old.board.find(p => p && p.s === old.turn).id; assert(old.v === 2 && old.P.length === 2 && T.allMoves(old).length); const o2 = T.upgrade({ ...JSON.parse(require('fs').readFileSync(__dirname + '/save-v1.json')).S, threats: [id0] }); assert(o2.threats[1 - o2.turn].includes(id0));
console.log(`ok: ${games} random games, ${turns} turns, ${bankrupts} bankruptcies;`, Object.entries(ends).sort().map(e => e.join(' ')).join(', '));
