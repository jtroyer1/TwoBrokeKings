// Plays thousands of random legal turns and checks that the rules hold. node tests/rules.js [games]
const T = require('../engine.js'), K = require('../cards.js'), { C } = T, assert = require('assert');
const rnd = (() => { let s = 7; return n => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s % n; }; })(), pick = a => a[rnd(a.length)];

// Every card is always in exactly one place: a deck, the board, the shop or the scrap heap.
function census(S) { const c = {}; const add = t => c[t] = (c[t] || 0) + 1; for (const s of [0, 1]) T.owned(S, s).forEach(add); S.board.forEach(p => p && p.t !== 'king' && add(p.t)); S.scrap.forEach(add); for (const t in S.shop) c[t] = (c[t] || 0) + S.shop[t]; return Object.entries(c).filter(e => e[1]).sort().join(); }
function answers(S) {
  const h = S.P[S.turn].hand, q = S.ask, one = f => h.map((c, i) => i).filter(i => f(h[i])).map(i => [i]);
  switch (q.k) {
    case 'bailiff': return [h.map((c, i) => i).slice(3)]; case 'scrap': case 'sell': return [[], ...one(T.scrappable)]; case 'hock': return [[], ...one(c => c === 'pawn' || c === 'penny')];
    case 'swap': return [[], h.map((c, i) => i), [0]]; case 'drop': return one(() => true); case 'gain': return [null, ...T.gainable(S, q.max)]; case 'copy': return [null, ...T.copyable(S, q.max)];
    case 'double': return [[], ...one(c => c !== 'centaur' && C[c].does)]; case 'trade': return T.shopPieces(S);
  }
}
const used = {}, asked = {}, moved = {}, ends = { king: 0, crown: 0, none: 0 }; let turns = 0;
const games = +process.argv[2] || 600;
for (let g = 0; g < games; g++) {
  const S = T.newGame({ seed: g, window: 'random' }), start = census(S); let calm = 0;
  while (S.winner === null && S.n < 120) {
    const was = S.turn, h = S.P[was].hand;
    if (S.ask) { asked[S.ask.k] = (asked[S.ask.k] || 0) + 1; const a = pick(answers(S)); assert(T.answer(S, a), `answer ${JSON.stringify(a)} to ${S.ask && S.ask.k}`); }
    else if (S.phase === 'act') {
      const o = []; h.forEach((c, i) => { if (!T.canPlay(S, i)) return; const hs = T.homeSquares(S); if (hs.length) o.push(['place', i, pick(hs)]); if (C[c].does) o.push(['favour', i]); });
      const ms = T.allMoves(S); if (ms.length) { o.push(['move', pick(ms)]); o.push(['move', pick(ms)]); } o.push(['shop']);
      const a = pick(o);
      if (a[0] === 'place') { assert(T.place(S, a[1], a[2])); assert(T.home(was, a[2])); assert.equal(T.movesFrom(S, a[2]).length, 0, 'new arrivals wait a turn'); }
      if (a[0] === 'favour') { used[h[a[1]]] = (used[h[a[1]]] || 0) + 1; const plays = S.plays; assert(T.favour(S, a[1])); assert(S.plays >= plays - 1); }
      if (a[0] === 'move') { const p = S.board[a[1].from]; moved[p.t] = (moved[p.t] || 0) + 1; const king = a[1].caps.some(q => S.board[q].t === 'king'); if (king) assert(S.threats.includes(p.id), 'king taken without warning'); assert(T.move(S, a[1].from, a[1].to)); }
      if (a[0] === 'shop') T.goShopping(S);
    } else {
      const can = Object.keys(S.shop).filter(id => T.canBuy(S, id)); if (S.inCheck) assert.equal(can.length, 0, 'no shopping in check');
      if (can.length && rnd(5)) { const id = pick(can), coins = S.coins, cost = T.price(S, id); assert(T.buy(S, id)); assert.equal(S.coins, coins - cost); } else { assert(T.endTurn(S)); turns++; assert(S.P[was].hand.length <= 5); }
    }
    assert(S.coins >= 0 && S.plays >= 0 && S.moves >= 0 && S.buys >= 0); assert.equal(census(S), start, 'a card went missing'); assert(++calm < 20000, 'stuck');
  }
  ends[S.how || 'none']++;
}
const all = [...K.core, ...K.oddities];
assert.deepEqual(all.filter(t => C[t].does && !used[t]), [], 'every favour gets used'); assert.deepEqual(all.filter(t => !moved[t]), [], 'every piece gets moved');
assert.deepEqual(['bailiff', 'scrap', 'sell', 'hock', 'swap', 'drop', 'gain', 'copy', 'double', 'trade'].filter(k => !asked[k]), [], 'every question gets asked');

// A few positions worked out by hand
const empty = () => { const S = T.newGame({ seed: 1 }); S.board.fill(null); S.board[0] = { t: 'king', s: 0, id: 1 }; S.board[35] = { t: 'king', s: 1, id: 2 }; return S; };
const sq = n => 'abcdef'.indexOf(n[0]) + (n[1] - 1) * 6, put = (S, n, t, s) => S.board[sq(n)] = { t, s, id: 50 + sq(n) }, goes = (S, n) => T.movesFrom(S, sq(n)).map(m => T.name(m.to)).sort().join(' ');
let S = empty(); put(S, 'c3', 'knight', 0); assert.equal(goes(S, 'c3'), 'a2 a4 b1 b5 d1 d5 e2 e4');
S = empty(); put(S, 'c1', 'cannon', 0); put(S, 'c3', 'pawn', 1); put(S, 'c5', 'rook', 1); assert.equal(goes(S, 'c1'), 'b1 c2 c5 d1 e1 f1', 'cannon takes over one piece only');
S = empty(); put(S, 'c1', 'grasshopper', 0); put(S, 'c3', 'pawn', 1); assert.equal(goes(S, 'c1'), 'c4');
S = empty(); put(S, 'b2', 'draughtsman', 0); put(S, 'c3', 'pawn', 1); put(S, 'e5', 'bishop', 1); S.board[35] = null; put(S, 'f1', 'king', 1); assert.equal(goes(S, 'b2'), 'a3 c1 d4 f6'); T.move(S, sq('b2'), sq('f6')); assert.deepEqual(S.P[0].pile.sort(), ['bishop', 'pawn'], 'double jump takes both');
S = empty(); put(S, 'c3', 'rook', 0); put(S, 'd4', 'landlady', 1); assert.equal(goes(S, 'c3'), '', 'the landlady pins her neighbours');
S = empty(); put(S, 'c3', 'jester', 0); assert.equal(goes(S, 'c3'), ''); S.last[1] = 'vizier'; assert.equal(goes(S, 'c3'), 'b2 b4 d2 d4');
S = empty(); put(S, 'f1', 'rook', 0); assert(!T.movesFrom(S, sq('f1')).some(m => m.caps.includes(35)), 'no taking a king who was not in check when the turn began');
T.endTurn(S); assert(S.inCheck && !T.canBuy(S, 'pawn')); T.endTurn(S); assert(T.movesFrom(S, sq('f1')).some(m => m.caps.includes(35))); T.move(S, sq('f1'), 35); assert(S.winner === 0 && S.how === 'king');
console.log(`ok: ${games} random games, ${turns} turns; ended by king ${ends.king}, regalia ${ends.crown}, cut off ${ends.none}`);
