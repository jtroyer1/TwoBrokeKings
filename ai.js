// The computer player. TBK_AI.step(state, level) returns one action at a time, so the screen can show each one.
// It sees only what a person in that seat could see: its own hand, the board, the shop, and what is in each deck but not the order.
// The board half is a small alpha-beta search. The deck half scores each card by what it would add, in rough "pawns".
var TBK_AI = (() => {
  const T = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./engine.js') : TBK;
  const { C, SQ, GOLD, x, y, N } = T, WIN = 10000;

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

  const gold = new Set(GOLD), values = Object.fromEntries(Object.keys(C).map(k => [k, C[k].val || 0]));
  let nodes = 0;
  function evaluate(b, side, w) {
    let v = 0, k0 = -1, k1 = -1; for (let s = 0; s < SQ; s++) if (b[s] && b[s].t === 'king') { if (b[s].s === side) k0 = s; else k1 = s; }
    for (let s = 0; s < SQ; s++) {
      const p = b[s]; if (!p) continue; const mine = p.s === side, rank = p.s === 0 ? y(s) : N - 1 - y(s);
      let u = values[p.t];
      if (gold.has(s)) u += w.gold;
      if (p.t === 'king') u -= w.kingHome * rank;
      else { if (p.t === 'pawn') u += w.advance * rank * rank; const k = mine ? k1 : k0; if (k >= 0) u += w.near * (5 - Math.max(Math.abs(x(s) - x(k)), Math.abs(y(s) - y(k)))) * Math.min(4, values[p.t]); }
      v += mine ? u : -u;
    }
    return v;
  }
  function gen(b, side, last, capsOnly) {
    const out = [];
    for (let s = 0; s < SQ; s++) if (b[s] && b[s].s === side) T.reach(b, s, last, (to, caps) => {
      if (capsOnly && !caps.length) return; let g = 0; for (const q of caps) g += b[q].t === 'king' ? 1000 : values[b[q].t]; out.push({ from: s, to, caps, g: g * 10 - (g ? values[b[s].t] * 0.1 : 0) });
    });
    return out.sort((a, c) => c.g - a.g);
  }
  function make(b, m) { const p = b[m.from], had = m.caps.map(q => [q, b[q]]); for (const q of m.caps) b[q] = null; b[m.from] = null; const last = y(m.to) === (p.s === 0 ? N - 1 : 0); b[m.to] = p.t === 'pawn' && last ? { ...p, t: 'queen' } : p; return { p, had }; }
  function unmake(b, m, u) { b[m.to] = null; b[m.from] = u.p; for (const [q, p] of u.had) b[q] = p; }
  // Score for the side to move, a single move each.
  function search(b, side, depth, quiet, alpha, beta, last, w) {
    nodes++; const calm = depth <= 0; let best = -Infinity;
    if (calm) { best = evaluate(b, side, w); if (best >= beta || quiet <= 0) { if (quiet <= 0) for (const m of gen(b, side, last[1 - side], true)) if (m.g > 5000) return WIN; return best; } if (best > alpha) alpha = best; }
    const list = gen(b, side, last[1 - side], calm); if (list.length && list[0].g > 5000) return WIN + depth;
    if (!calm) { best = evaluate(b, side, w) - 0.2; if (best > alpha && depth < 1) alpha = best; }
    for (const m of list) {
      const t = b[m.from].t, was = last[side], u = make(b, m); last[side] = t === 'jester' ? last[1 - side] : t;
      let bonus = 0; for (const [, p] of u.had) bonus += values[p.t] * w.prisoner;
      const v = bonus - search(b, 1 - side, depth - 1, calm ? quiet - 1 : quiet, -beta + bonus, -alpha + bonus, last, w);
      last[side] = was; unmake(b, m, u);
      if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
    }
    return best;
  }
  const wait = (S, L, w, d = L.depth) => -search(S.board, 1 - S.turn, d - 1, L.quiet, -Infinity, Infinity, [...S.last], w);   // how things stand if I stop here

  function bestMove(S, L, w) {
    let best = null; const last = [...S.last], side = S.turn;
    const list = T.allMoves(S).map(m => ({ ...m, g: m.caps.reduce((a, q) => a + (S.board[q].t === 'king' ? 1000 : values[S.board[q].t]), 0) })).sort((a, b) => b.g - a.g);
    for (const m of list) {
      if (m.g >= 1000) return { m, v: WIN * 2 };
      const t = S.board[m.from].t, was = last[side], u = make(S.board, m); last[side] = t === 'jester' ? last[1 - side] : t;
      let v = m.g * w.prisoner - search(S.board, 1 - side, L.depth - 1, L.quiet, -Infinity, best ? -(best.v - m.g * w.prisoner) + 1 : Infinity, last, w);
      last[side] = was; unmake(S.board, m, u);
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
  function favourValue(S, t, w) {
    const P = S.P[S.turn], O = S.P[1 - S.turn], hand = P.hand, others = [...hand]; others.splice(others.indexOf(t), 1);
    const left = P.deck.length + P.pile.length; let v = 0, plays = S.plays - 1;
    const more = others.filter(c => C[c].does).length;
    for (const d of C[t].does || []) {
      if (d.plays) { plays += d.plays; v += Math.min(d.plays, more + 0.5) * 0.35; }
      if (d.cards) v += Math.min(d.cards, left) * w.card;
      if (d.coins && !d.ask) v += d.coins * w.coin;
      if (d.moves) v += d.moves * 0.75;
      if (d.buys) v += 0.3;
      if (d.rent) v += T.rent(S) * w.coin;
      if (d.bailiff) v += O.hand.length > 3 ? 1.4 : 0;
      if (d.fake) v += S.shop.fake ? 1.5 : 0;
      if (d.redeal) v += Math.max(0, 5 - others.length) * 0.8 - (T.handCoins(S) > 5 ? 3 : 0) + 0.3;
      if (d.rob) v += O.hand.length ? 1.9 : 0;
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
    const side = S.turn, deck = T.owned(S, side), c = C[id], P = S.P[side], O = S.P[1 - side];
    let v; const pieces = deck.filter(k => C[k].kind === 'piece' && k !== 'pawn'), dead = pieces.filter(k => !chains(k)).length, spareCoin = deck.reduce((a, k) => a + (C[k].worth || 0), 0) / deck.length;
    if (id === 'regalia') { v = w.regalia + (P.crowned + 1 >= T.REGALIA_TO_WIN ? 100 : 0) + O.crowned * 3 + P.crowned * 3; }
    else if (id === 'penny') return -1;
    else if (c.kind === 'coin') v = w[id] * (S.n > 14 ? 0.7 : 1) + (spareCoin < 1 ? 0.4 : 0);
    else {
      let army = 0; for (const p of S.board) if (p && p.t !== 'king') army += (p.s === side ? -1 : 1) * values[p.t];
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
    return [];
  }
  function tradeFor(S, w) { const q = S.ask.sq; let best = null; for (const t of T.shopPieces(S)) { const p = S.board[q]; S.board[q] = { ...p, t }; const v = wait(S, LEVELS.medium, w, 2); S.board[q] = p; if (!best || v > best.v) best = { t, v }; } return best.t; }

  function step(S0, level = 'medium', w = W) {
    const L = typeof level === 'object' ? level : LEVELS[level], S = T.clone(S0), P = S.P[S.turn]; nodes = 0;
    if (S.ask) return { do: 'answer', with: decide(S, w) };
    if (S.phase === 'act') {
      if (S.moves > 0) { const k = T.allMoves(S).find(m => m.caps.some(q => S.board[q].t === 'king')); if (k) return { do: 'move', from: k.from, to: k.to }; }
      if (P.crowned + 1 >= T.REGALIA_TO_WIN && T.canBuy(S, 'regalia')) return { do: 'buy', id: 'regalia' };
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
