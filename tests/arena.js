// Plays the computer against itself and reports how games go. node tests/arena.js [games] [level] [window] [table] [first seed]
const T = require('../engine.js'), AI = require('../ai.js');
// seats: one { level, w } per king, or fewer to share round the table.
function play(opts, seats, cap = 80) {
  const S = T.newGame(opts), k = S.P.length, tally = () => S.P.map(() => ({})), st = { bought: tally(), favours: {}, placed: {}, steps: 0, turns: 0, siege: 0, fell: [] };
  while (S.winner === null && S.n <= cap) {
    const was = S.turn, seat = seats[was % seats.length], a = AI.step(S, seat.level, seat.w), out = S.out.length;
    if (a.do === 'favour') { const t = S.P[was].hand[a.i]; st.favours[t] = (st.favours[t] || 0) + 1; }
    if (a.do === 'place') { const t = S.P[was].hand[a.i]; st.placed[t] = (st.placed[t] || 0) + 1; }
    if (a.do === 'buy') st.bought[was][a.id] = (st.bought[was][a.id] || 0) + 1;
    if (a.do === 'end') { st.turns++; if (S.inCheck) st.siege++; }
    if (!AI.act(S, a)) throw new Error('refused ' + JSON.stringify(a) + ' ask=' + JSON.stringify(S.ask) + ' hand=' + S.P[was].hand);
    if (S.out.length > out) st.fell.push(S.n);
    if (++st.steps > 4000 * k) throw new Error('stuck');
  }
  return { S, st };
}
module.exports = { play };
if (require.main === module) {
  const [n = 40, level = 'medium', win = 'random', table = 'small', first = 1000] = process.argv.slice(2), t0 = Date.now(), k = T.table(table).seats.length;
  const r = { seat: Array(k).fill(0), king: 0, crown: 0, none: 0, len: [], fell: [], turns: 0, siege: 0 }, by = {};
  for (let i = 0; i < +n; i++) {
    const { S, st } = play({ seed: +first + i, window: win, table }, [{ level }]);
    r.len.push(S.n); r.turns += st.turns; r.siege += st.siege; r.fell.push(...st.fell); if (S.winner === null) r.none++; else { r[S.how]++; r.seat.forEach((_, s) => { if (T.won(S, s)) r.seat[s]++; }); }
    st.bought.forEach((b, s) => { for (const c in b) { by[c] = by[c] || { n: 0, g: 0, w: 0 }; by[c].n += b[c]; by[c].g++; if (T.won(S, s)) by[c].w++; } });
  }
  r.len.sort((a, b) => a - b); r.fell.sort((a, b) => a - b);
  console.log(`${n} games, ${level}, ${win}, ${table}: wins by seat ${r.seat.join(' ')}; by taking kings ${r.king}, by regalia ${r.crown}, unfinished ${r.none}`);
  console.log(`rounds: shortest ${r.len[0]}, median ${r.len[n >> 1]}, longest ${r.len[n - 1]}; kings fell ${r.fell.length}, first half by round ${r.fell[r.fell.length >> 1]}; turns begun in check ${Math.round(100 * r.siege / r.turns)}%; ${((Date.now() - t0) / n / 1000).toFixed(2)}s a game`);
  if (process.env.CARDS) for (const c of Object.keys(by).sort((a, b) => by[b].n - by[a].n)) console.log(c.padEnd(13), 'bought', String(by[c].n).padStart(4), ' win% when bought', String(Math.round(100 * by[c].w / by[c].g)).padStart(3));
}
