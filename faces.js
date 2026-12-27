// What the cards say, in words and as a diagram. Shared by the screen game (ui.js) and the printed one (print.html).
var TBK_FACES = (() => {
  const C = TBK_CARDS.cards;
  const n = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
  const LONG = {
    scrap: 'You may scrap a card from your hand for good.', swap: 'Discard any number of cards, then draw that many.', drop: 'Then discard a card.',
    gain: d => `Take a card costing up to ${d.max} from the shop into your hand.`, hock: d => `You may scrap a Pawn or a Penny from your hand for +${n(d.coins, 'coin')}.`,
    copy: d => `Do the favour of any piece in the shop costing up to ${d.max}.`, double: 'Do another favour from your hand twice. It costs no play.', sell: 'You may scrap a card from your hand for coins equal to its price.',
    bailiff: 'Every enemy king starts his next turn by discarding down to three cards.', redeal: 'All kings discard their hands. You draw five, everyone else draws four.', fake: 'Every enemy king gains a Fake.',
    rob: 'Take the best coin from an enemy king’s hand into yours.', rent: '+1 coin for each of your pieces in the far half of the board, up to 5.',
  };
  const NUM = { cards: 'card', plays: 'play', moves: 'move', buys: 'buy', coins: 'coin' };
  const special = d => d.ask || ['bailiff', 'redeal', 'fake', 'rob', 'rent'].find(k => d[k]);
  function favourText(t) {
    if (!C[t].does) return 'Does no favours for anyone.'; const plus = [], rest = [];
    for (const d of C[t].does) { const s = special(d); if (s) rest.push(typeof LONG[s] === 'function' ? LONG[s](d) : LONG[s]); else for (const k in NUM) if (d[k]) plus.push(`+${n(d[k], NUM[k])}`); }
    return (plus.length ? plus.join(', ') + '. ' : '') + rest.join(' ');
  }
  // How a piece moves, on a 7 by 7 grid with the piece in the middle. Read from the same data the rules use.
  function diagram(t) {
    const m = C[t].move, cell = {}, put = (x, y, k) => { if (Math.abs(x) <= 3 && Math.abs(y) <= 3) cell[[x, y]] = k; };
    if (m.leap) m.leap.forEach(([x, y]) => put(x, y, 'both'));
    if (m.ride) m.ride.forEach(([x, y, far]) => { for (let i = 1; i <= Math.min(3, far); i++) put(x * i, y * i, m.peaceful ? 'move' : 'both'); });
    const O = [[1, 0], [-1, 0], [0, 1], [0, -1]], D = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (m.rule === 'pawn') { put(0, 1, 'move'); put(1, 1, 'take'); put(-1, 1, 'take'); }
    if (m.rule === 'cannon') O.forEach(([x, y]) => { put(x, y, 'move'); put(2 * x, 2 * y, 'over'); put(3 * x, 3 * y, 'take'); });
    if (m.rule === 'hopper') [...O, ...D].forEach(([x, y]) => { put(2 * x, 2 * y, 'over'); put(3 * x, 3 * y, 'both'); });
    if (m.rule === 'draughts') { D.forEach(([x, y]) => put(x, y, 'move')); put(1, 1, 'over'); put(2, 2, 'both'); put(-1, 1, 'over'); put(-2, 2, 'both'); }
    let g = '';
    for (let y = 3; y >= -3; y--) for (let x = -3; x <= 3; x++) {
      const X = (x + 3) * 16, Y = (3 - y) * 16, k = cell[[x, y]]; g += `<rect x="${X}" y="${Y}" width="16" height="16" fill="${(x + y) & 1 ? '#c08a5c' : '#ecd5a6'}"/>`;
      if (k === 'both') g += `<circle cx="${X + 8}" cy="${Y + 8}" r="5" fill="#12454b"/>`; if (k === 'move') g += `<circle cx="${X + 8}" cy="${Y + 8}" r="4" fill="none" stroke="#12454b" stroke-width="2.5"/>`;
      if (k === 'take') g += `<path d="M${X + 4} ${Y + 4}l8 8m0-8-8 8" stroke="#b3221f" stroke-width="3.2" stroke-linecap="round"/>`; if (k === 'over') g += `<rect x="${X + 4}" y="${Y + 4}" width="8" height="8" rx="2" fill="#7c5a45"/>`;
      if (!x && !y) g += `<path d="M${X + 8} ${Y + 2}l5 10H${X + 3}z" fill="#2a1a16"/>`;
    }
    if (m.rule === 'jester') g += '<text x="56" y="38" font-size="34" text-anchor="middle" font-family="Bevan,serif" fill="#b3221f">?</text>';
    return `<svg class="dg" viewBox="0 0 112 112" role="img" aria-label="${C[t].moveText}">${g}</svg>`;
  }
  return { n, NUM, special, favourText, diagram };
})();
