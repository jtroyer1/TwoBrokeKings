// Plays the computer against itself and reports how games go. node tests/arena.js [games] [level] [window]
const T = require('../engine.js'), AI = require('../ai.js');
function play(opts, seats, cap = 80) {
  const S = T.newGame(opts), st = { bought: [{}, {}], favours: {}, placed: {}, steps: 0, gold: 0, prisoners: 0, check: 0 };
  while (S.winner === null && S.n <= cap) {
    const seat = seats[S.turn], a = AI.step(S, seat.level, seat.w), was = S.turn;
    if (a.do === 'favour') { const t = S.P[was].hand[a.i]; st.favours[t] = (st.favours[t] || 0) + 1; }
    if (a.do === 'place') { const t = S.P[was].hand[a.i]; st.placed[t] = (st.placed[t] || 0) + 1; }
    if (a.do === 'buy') st.bought[was][a.id] = (st.bought[was][a.id] || 0) + 1;
    if (a.do === 'end' && T.kingInDanger(S).length) st.check++;
    if (!AI.act(S, a)) throw new Error('refused ' + JSON.stringify(a) + ' ask=' + JSON.stringify(S.ask) + ' hand=' + S.P[was].hand);
    if (++st.steps > 6000) throw new Error('stuck');
  }
  return { S, st };
}
module.exports = { play };
if (require.main === module) {
  const n = +process.argv[2] || 40, level = process.argv[3] || 'medium', win = process.argv[4] || 'random', t0 = Date.now();
  const r = { w: [0, 0], king: 0, crown: 0, none: 0, len: [] }, by = {}, fav = {}, pl = {};
  for (let i = 0; i < n; i++) {
    const { S, st } = play({ seed: 1000 + i, window: win }, [{ level }, { level }]);
    r.len.push(S.n); if (S.winner === null) r.none++; else { r.w[S.winner]++; r[S.how]++; }
    for (const s of [0, 1]) for (const k in st.bought[s]) { by[k] = by[k] || { n: 0, g: 0, w: 0 }; by[k].n += st.bought[s][k]; by[k].g++; if (S.winner === s) by[k].w++; }
    for (const k in st.favours) fav[k] = (fav[k] || 0) + st.favours[k]; for (const k in st.placed) pl[k] = (pl[k] || 0) + st.placed[k];
  }
  r.len.sort((a, b) => a - b);
  console.log(`${n} games, ${level}, ${win}: first king wins ${r.w[0]}, second ${r.w[1]}; by taking the king ${r.king}, by regalia ${r.crown}, unfinished ${r.none}`);
  console.log(`rounds: shortest ${r.len[0]}, median ${r.len[n >> 1]}, longest ${r.len[n - 1]}; ${((Date.now() - t0) / n / 1000).toFixed(2)}s a game`);
  for (const k of Object.keys({ ...by, ...fav, ...pl }).sort((a, b) => (by[b]?.n || 0) - (by[a]?.n || 0))) console.log(k.padEnd(13), 'bought', String(by[k]?.n || 0).padStart(4), ' win% when bought', by[k] ? String(Math.round(100 * by[k].w / by[k].g)).padStart(3) : '  -', ' favours', String(fav[k] || 0).padStart(4), ' placed', String(pl[k] || 0).padStart(4));
}
