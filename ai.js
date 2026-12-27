// The computer player. TBK_AI.step(state, level) returns one action at a time, so the screen can show each one.
// It sees only what a person in that seat could see: its own hand, the board, the shop, and what is in each deck but not the order.
// The board half is a small alpha-beta search. The deck half scores each card by what it would add, in rough "pawns".
var TBK_AI = (() => {
  const T = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./engine.js') : TBK;
  const { C } = T, WIN = 10000;

  const LEVELS = {
    easy:   { depth: 1, quiet: 1, noise: 1.6, buyNoise: 2.5 },
    medium: { depth: 2, quiet: 2, noise: 0.7, buyNoise: 1.6 },
    hard:   { depth: 3, quiet: 4, noise: 0, buyNoise: 0 },
  };
  // Tuned by playing the computer against itself (tests/arena.js).
  const W = {
    prisoner: 0.3, gold: 0.63, advance: 0.13, kingHome: 0.28, near: 0.11, deckLoss: 0.58, deploy: 0.74, card: 1.43, coin: 0.71, shilling: 2.1, sovereign: 4.6, regalia: 6.94, army: 0.12, glut: 0.66,
    buy: { pawn: 0.49, knight: 3.4, bishop: 4.31, rook: 5.78, queen: 7.1, grasshopper: 0.62, vizier: 2.37, rookie: 2.06, drummer: 3.41, draughtsman: 2.46, pawnbroker: 2.99,
      bailiff: 3.16, cannon: 2.77, jester: 2.53, camel: 3.57, elephant: 6.13, highwayman: 3.94, landlady: 3.39, centaur: 5.51, archbishop: 5.76, chancellor: 6.97, amazon: 8.66 },
  };

  const values = Object.fromEntries(Object.keys(C).map(k => [k, C[k].val || 0]));
  const BUDGET = 40000;      // positions per decision; past this it stops looking deeper, so a phone never sits there thinking
  let nodes = 0;
  // One look at the board from the seat of whoever is to play. With more than two kings it expects the worst: every enemy is out to get you,
  // and only a partner plays for you. X.camp is 0 for my side and 1 for the rest.
  function view(S, w, L) {
    const G = T.geo(S), me = S.turn, k = S.P.length;
    return { G, w, L, b: S.board, me, last: [...S.last], recent: [...S.recent], threats: S.threats, camp: S.P.map((_, i) => G.foes(i, me) ? 1 : 0), live: S.P.map((_, i) => !S.out.includes(i)), snap: Array(k).fill(null), k,
      foes: S.P.filter((_, i) => G.foes(i, me) && !S.out.includes(i)).length, gold: new Set(G.gold),
      counter: !G.counter || !S.shop.regalia ? 0 : S.P[me].hand.length && T.purse(S) + 1 >= T.price(S, 'regalia') ? w.regalia : 0.8 };      // what it is worth to have somebody at the counter
  }
  const nextUp = (X, side) => { do side = (side + 1) % X.k; while (!X.live[side]); return side; };
  function evaluate(X, side) {
    const { b, G, w, camp, me } = X, N = G.N, kings = []; let v = 0, mine = false, theirs = false; const other = X.foes > 1 && !G.oneKing ? 0.5 : 1;       // in a free-for-all, hurting one enemy only does half the good
    for (let s = 0; s < b.length; s++) if (b[s] && b[s].t === 'king') kings.push(s, camp[b[s].s]);
    for (let s = 0; s < b.length; s++) {
      const p = b[s]; if (!p) continue; const c = camp[p.s], rank = G.v(p.s, s), val = values[p.t]; let u = val;
      if (X.gold.has(s)) { u += w.gold; if (c) theirs = true; else mine = true; }
      if (p.t === 'king') u -= w.kingHome * rank;
      else {
        if (p.t === 'pawn') { const r = rank * 5 / (N - 1); u += w.advance * r * r; }
        let near = 0; for (let i = 0; i < kings.length; i += 2) if (kings[i + 1] !== c) near = Math.max(near, N - 1 - Math.max(Math.abs(G.x(s) - G.x(kings[i])), Math.abs(G.y(s) - G.y(kings[i]))));
        u += w.near * near * Math.min(4, val);
      }
      v += c ? -u * other : p.s === me ? u : u * 0.8;
    }
    if (X.counter) v += (mine ? X.counter : 0) - (theirs ? 0.8 * other : 0);
    return camp[side] ? -v : v;
  }
  // The rule that a king always gets a turn to save himself: was this piece already attacking him when his last turn ended?
  function warned(X, from, q) {
    const p = X.b[from], o = X.b[q].s, snap = X.snap[o]; if (!snap) return X.threats[o].includes(p.id);
    if (snap === true) return true; const f = snap.indexOf(p); if (f < 0) return false; let hit = false;
    T.reach(X.G, snap, f, p.t === 'jester' ? T.lastSeen(X.G, X.last, X.recent, p.s) : null, (to, caps) => { if (caps.some(c => snap[c].t === 'king' && snap[c].s === o)) hit = true; }); return hit;
  }
  function gen(X, side, capsOnly) {
    const out = [], { b, G } = X, last = T.lastSeen(G, X.last, X.recent, side);
    for (let s = 0; s < b.length; s++) if (b[s] && b[s].s === side) T.reach(G, b, s, last, (to, caps) => {
      if (capsOnly && !caps.length) return; let g = 0;
      for (const q of caps) if (b[q].t === 'king') { if ((side !== X.me && X.camp[b[q].s] === X.camp[side]) || !warned(X, s, q)) return; g += 1000; } else g += values[b[q].t];
      out.push({ from: s, to, caps, g: g * 10 - (g ? values[b[s].t] * 0.1 : 0) });
    });
    return out.sort((a, c) => c.g - a.g);
  }
  function make(X, m, side) {
    const { b, G } = X, p = b[m.from], had = m.caps.map(q => [q, b[q]]), u = { p, had, last: X.last[side], recent: X.recent, snap: X.snap[side] };
    X.last[side] = p.t === 'jester' ? T.lastSeen(G, X.last, X.recent, side) : p.t; X.recent = [side, ...X.recent.filter(k => k !== side)];
    for (const q of m.caps) b[q] = null; b[m.from] = null; b[m.to] = p.t === 'pawn' && G.v(side, m.to) === G.N - 1 ? { ...p, t: 'queen' } : p;
    X.snap[side] = X.k > 2 ? b.slice() : true; return u;
  }
  function unmake(X, m, side, u) { const b = X.b; b[m.to] = null; b[m.from] = u.p; for (const [q, p] of u.had) b[q] = p; X.last[side] = u.last; X.recent = u.recent; X.snap[side] = u.snap; }
  // Score for whoever is to move, a single move each.
  function search(X, side, depth, quiet, alpha, beta) {
    if (++nodes > BUDGET) { depth = 0; quiet = Math.min(quiet, 1); } const calm = depth <= 0; let best = -Infinity;
    if (calm) { best = evaluate(X, side); if (best >= beta || quiet <= 0) { if (quiet <= 0) for (const m of gen(X, side, true)) if (m.g > 5000) return WIN; return best; } if (best > alpha) alpha = best; }
    const list = gen(X, side, calm); if (list.length && list[0].g > 5000) return WIN + depth;
    if (!calm) best = evaluate(X, side) - 0.2;
    const next = nextUp(X, side), same = X.camp[next] === X.camp[side];
    for (const m of list) {
      const u = make(X, m, side); let bonus = 0; for (const [, p] of u.had) bonus += values[p.t] * X.w.prisoner;
      const q = calm ? quiet - 1 : quiet, v = bonus + (same ? search(X, next, depth - 1, q, alpha - bonus, beta - bonus) : -search(X, next, depth - 1, q, -beta + bonus, -alpha + bonus));
      unmake(X, m, side, u); if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
    }
    return best;
  }
  // How things stand for me once I have stopped moving: the others reply. With several enemies, being in check at all is as good as lost.
  function settle(X, depth, floor = -Infinity) {
    const next = nextUp(X, X.me), was = X.snap[X.me]; X.snap[X.me] = X.k > 2 ? X.b.slice() : true;
    const v = X.k > 2 && T.attackers(X.G, X.b, X.me, X.last, X.recent).length ? -WIN : X.camp[next] ? -search(X, next, depth - 1, X.L.quiet, -Infinity, -floor) : search(X, next, depth - 1, X.L.quiet, floor, Infinity);
    X.snap[X.me] = was; return v;
  }
  const wait = (S, L, w, d = L.depth) => settle(view(S, w, L), d);

  function bestMove(S, L, w) {
    let best = null; const X = view(S, w, L);
    const list = T.allMoves(S).map(m => ({ ...m, g: m.caps.reduce((a, q) => a + (S.board[q].t === 'king' ? 1000 : values[S.board[q].t]), 0) })).sort((a, b) => b.g - a.g);
    for (const m of list) {
      if (m.g >= 1000) return { m, v: WIN * 2 };
      const bonus = m.g * w.prisoner, u = make(X, m, X.me); let v = 0;
      v = bonus + settle(X, L.depth, best ? best.v - bonus - 1 - L.noise : -Infinity);
      unmake(X, m, X.me, u);
      if (L.noise && Math.abs(v) < WIN / 2) v += (Math.random() - 0.5) * 2 * L.noise;
      if (!best || v > best.v) best = { m, v };
    }
    return best;
  }
  function bestPlace(S, L, w, now) {
    let best = null; const hand = S.P[S.turn].hand, seen = new Set(), d = Math.min(2, L.depth);
    hand.forEach((t, i) => {
      if (C[t].kind !== 'piece' || seen.has(t)) return; seen.add(t);
      for (const s of T.homeSquares(S)) {
        S.board[s] = { t, s: S.turn, id: -1 }; const v = wait(S, L, w, d); S.board[s] = null;
        const g = (v - now) * w.deploy - (C[t].does ? w.deckLoss * (w.buy[t] || 0) * 0.5 : 0);
        if (!best || g > best.g) best = { i, s, g, v };
      }
    });
    return best;
  }

  const junk = c => c === 'fake' ? 5 : c === 'penny' ? 2 : c === 'pawn' ? 1.6 : 0;                    // how glad I am to see the back of it
  const spare = (S, plays) => { const h = S.P[S.turn].hand; let k = 0; return h.filter(c => C[c].kind === 'regalia' || C[c].kind === 'fake' || (C[c].kind === 'piece' && ++k > plays)).length; };
  const hurt = n => n && 0.6 + 0.4 * n;                                                             // doing it to three enemies is not three times as good for me
  function favourValue(S, t, w) {
    const P = S.P[S.turn], foes = T.enemies(S).map(k => S.P[k]), hand = P.hand, others = [...hand]; others.splice(others.indexOf(t), 1);
    const left = P.deck.length + P.pile.length; let v = 0, plays = S.plays - 1;
    const more = others.filter(c => C[c].does).length;
    for (const d of C[t].does || []) {
      if (d.plays) { plays += d.plays; v += Math.min(d.plays, more + 0.5) * 0.35; }
      if (d.cards) v += Math.min(d.cards, left) * w.card;
      if (d.coins && !d.ask) v += d.coins * w.coin;
      if (d.moves) v += d.moves * 0.75;
      if (d.buys) v += 0.3;
      if (d.rent) v += T.rent(S) * w.coin;
      if (d.bailiff) v += 1.4 * hurt(foes.filter(O => O.hand.length > 3).length);
      if (d.fake) v += 1.5 * hurt(Math.min(foes.length, S.shop.fake));
      if (d.redeal) v += Math.max(0, 5 - others.length) * 0.8 - (T.handCoins(S) > 5 ? 3 : 0) + 0.3;
      if (d.rob) v += foes.some(O => O.hand.length) ? 1.9 : 0;
      if (d.ask === 'scrap') v += Math.min(3, others.map(junk).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0) * 0.55);
      if (d.ask === 'drop') v -= 0.6;
      if (d.ask === 'swap') v += others.filter(c => C[c].kind === 'regalia' || C[c].kind === 'fake').length * w.card + 0.15;
      if (d.ask === 'gain') v += 2.6;
      if (d.ask === 'hock') v += others.some(c => c === 'pawn' || c === 'penny') ? 2.6 : 0;
      if (d.ask === 'sell') v += others.length ? Math.max(0, ...others.map(c => T.scrappable(c) ? junk(c) * 0.6 + C[c].price * w.coin - (w.buy[c] || C[c].price) * 0.75 : 0)) : 0;
      if (d.ask === 'copy') v += Math.max(0, ...T.copyable(S, d.max).map(c => favourValueOf(S, c, w)));
      if (d.ask === 'double') v += Math.max(0, ...others.filter(c => c !== 'centaur' && C[c].does).map(c => 1.9 * favourValueOf(S, c, w)));
    }
    return v;
  }
  const favourValueOf = (S, t, w) => { const P = S.P[S.turn]; P.hand.push(t); const v = favourValue(S, t, w); P.hand.pop(); return v; };
  const chains = t => (C[t].does || []).some(d => d.plays);

  function buyValue(S, id, w, L) {
    const side = S.turn, deck = T.owned(S, side), c = C[id], P = S.P[side], foes = T.enemies(S);
    let v; const pieces = deck.filter(k => C[k].kind === 'piece' && k !== 'pawn'), dead = pieces.filter(k => !chains(k)).length, spareCoin = deck.reduce((a, k) => a + (C[k].worth || 0), 0) / deck.length;
    const mine = T.crowned(S, side);
    if (id === 'regalia') { v = w.regalia + (mine + 1 >= T.geo(S).regalia ? 100 : 0) + Math.max(...foes.map(k => T.crowned(S, k))) * 3 + mine * 3; }
    else if (id === 'penny') return -1;
    else if (c.kind === 'coin') v = w[id] * (S.n > 14 ? 0.7 : 1) + (spareCoin < 1 ? 0.4 : 0);
    else {
      let army = 0; for (const p of S.board) if (p && p.t !== 'king') army += p.s === side ? -values[p.t] : foes.includes(p.s) ? values[p.t] / foes.length : 0;
      v = w.buy[id] + Math.max(-1.5, Math.min(3, army * w.army)) * (c.val / 4);
      if (!chains(id)) v -= Math.max(0, dead - 1) * w.glut;
      v -= deck.filter(k => k === id).length * 0.35;
    }
    return v + (L.buyNoise ? (Math.random() - 0.5) * 2 * L.buyNoise : 0);
  }

  function decide(S, w) {
    const P = S.P[S.turn], h = P.hand, q = S.ask, idx = h.map((c, i) => i);
    const keep = c => C[c].kind === 'regalia' ? -2 : c === 'fake' ? -3 : C[c].worth ? C[c].worth * 1.1 : (w.buy[c] || 0) * 0.6 + 0.6;
    if (q.k === 'bailiff') return idx.sort((a, b) => keep(h[a]) - keep(h[b])).slice(0, h.length - 3);
    if (q.k === 'drop') return idx.sort((a, b) => keep(h[a]) - keep(h[b])).slice(0, 1);
    if (q.k === 'scrap') { const coins = T.owned(S, S.turn).reduce((a, k) => a + (C[k].worth || 0), 0); return idx.filter(i => junk(h[i]) > (coins < 7 ? 1.7 : 1.5) - (h[i] === 'penny' && coins < 6 ? -9 : 0)).sort((a, b) => junk(h[b]) - junk(h[a])).slice(0, q.max); }
    if (q.k === 'sell') { const g = i => junk(h[i]) * 0.6 + C[h[i]].price * w.coin - (w.buy[h[i]] || C[h[i]].price) * 0.75; const best = idx.filter(i => T.scrappable(h[i])).sort((a, b) => g(b) - g(a))[0]; return best !== undefined && g(best) > 0 ? [best] : []; }
    if (q.k === 'hock') { const i = h.indexOf('penny') >= 0 ? h.indexOf('penny') : h.indexOf('pawn'); return i >= 0 ? [i] : []; }
    if (q.k === 'swap') return idx.filter(i => C[h[i]].kind === 'regalia' || h[i] === 'fake' || (h[i] === 'pawn' && S.plays < 1));
    if (q.k === 'gain') return T.gainable(S, q.max).sort((a, b) => (w.buy[b] || w[b] || -1) - (w.buy[a] || w[a] || -1))[0] || null;
    if (q.k === 'copy') return T.copyable(S, q.max).sort((a, b) => favourValueOf(S, b, w) - favourValueOf(S, a, w))[0] || null;
    if (q.k === 'double') { const i = idx.filter(i => h[i] !== 'centaur' && C[h[i]].does).sort((a, b) => favourValue(S, h[b], w) - favourValue(S, h[a], w))[0]; return i === undefined ? [] : [i]; }
    if (q.k === 'trade') return tradeFor(S, w);
    if (q.k === 'victim') { const rich = k => { const d = T.owned(S, k); return d.reduce((a, c) => a + (C[c].worth || 0), 0) / d.length + T.crowned(S, k) * 0.2; }; return T.robbable(S).sort((a, b) => rich(b) - rich(a))[0]; }
    return [];
  }
  function tradeFor(S, w) { const q = S.ask.sq; let best = null; for (const t of T.shopPieces(S)) { const p = S.board[q]; S.board[q] = { ...p, t }; const v = wait(S, LEVELS.medium, w, 2); S.board[q] = p; if (!best || v > best.v) best = { t, v }; } return best.t; }

  function step(S0, level = 'medium', w = W) {
    const L = typeof level === 'object' ? level : LEVELS[level], S = T.clone(S0), P = S.P[S.turn]; nodes = 0;
    if (S.ask) return { do: 'answer', with: decide(S, w) };
    if (S.phase === 'act') {
      if (S.moves > 0) { const k = T.allMoves(S).find(m => m.caps.some(q => S.board[q].t === 'king')); if (k) return { do: 'move', from: k.from, to: k.to }; }
      if (T.crowned(S, S.turn) + 1 >= T.geo(S).regalia && T.canBuy(S, 'regalia')) return { do: 'buy', id: 'regalia' };
      const danger = T.kingInDanger(S).length > 0;
      if (S.plays > 0) {
        const chain = P.hand.map((t, i) => ({ t, i })).filter(o => C[o.t].does && chains(o.t)).map(o => ({ ...o, v: favourValue(S, o.t, w) })).filter(o => o.v > 0.2).sort((a, b) => b.v - a.v);
        // Big pieces are often better on the board than chained: compare before spending one.
        for (const o of chain) if (C[o.t].val < 3) return { do: 'favour', i: o.i };
        const now = wait(S, L, w, Math.min(2, L.depth)), put = bestPlace(S, L, w, now);
        if (danger && S.moves > 0) {
          const m = bestMove(S, L, w);
          if (!m || m.v < -WIN / 2) { const r = rescue(S, L, w); if (r) return r; }
        }
        const fav = P.hand.map((t, i) => ({ t, i, v: C[t].does ? favourValue(S, t, w) : -9 })).sort((a, b) => b.v - a.v)[0];
        if (fav && fav.v > 0.3 && (!put || fav.v >= put.g || (S.plays > 1 && chains(fav.t)))) return { do: 'favour', i: fav.i };
        if (S.moves > 0) { const m = bestMove(S, L, w); if (m && m.v >= wait(S, L, w) - 0.05) return { do: 'move', from: m.m.from, to: m.m.to }; }
        if (put && put.g > 0) return { do: 'place', i: put.i, sq: put.s };
      }
      if (S.moves > 0) { const m = bestMove(S, L, w); if (m && m.v >= wait(S, L, w) - 0.05) return { do: 'move', from: m.m.from, to: m.m.to }; }
      return { do: 'shop' };
    }
    if (S.buys > 0) {
      const best = Object.keys(S.shop).filter(id => T.canBuy(S, id)).map(id => ({ id, v: buyValue(S, id, w, L) })).sort((a, b) => b.v - a.v)[0];
      if (best && best.v > 0.4) return { do: 'buy', id: best.id };
    }
    return { do: 'end' };
  }
  // In check and no single move saves the king: try blocking with a new arrival, alone or with a move after it.
  function rescue(S, L, w) {
    let best = null; const hand = S.P[S.turn].hand;
    hand.forEach((t, i) => { if (C[t].kind !== 'piece' || hand.indexOf(t) !== i) return; for (const s of T.homeSquares(S)) { S.board[s] = { t, s: S.turn, id: -1, fresh: true }; const v = Math.max(wait(S, L, w, 2), (bestMove(S, L, w) || { v: -1e9 }).v); S.board[s] = null; if (v > -WIN / 2 && (!best || v > best.v)) best = { v, i, s }; } });
    return best && { do: 'place', i: best.i, sq: best.s };
  }
  function act(S, a) {
    if (a.do === 'move') return T.move(S, a.from, a.to); if (a.do === 'place') return T.place(S, a.i, a.sq); if (a.do === 'favour') return T.favour(S, a.i);
    if (a.do === 'answer') return T.answer(S, a.with); if (a.do === 'shop') return T.goShopping(S); if (a.do === 'buy') return T.buy(S, a.id); if (a.do === 'end') return T.endTurn(S);
    return false;
  }
  return { step, act, LEVELS, W, nodes: () => nodes, bestMove };
})();
if (typeof module !== 'undefined') module.exports = TBK_AI;
