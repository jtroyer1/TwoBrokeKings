// Every card in the shop. The rules engine, the computer player, the card faces and the printed set all read from here.
//
// Pieces have two lives. `move` is what they do on the board; `does` is the favour they do you from your hand.
//   ride: [dx, dy, how far]   slides until something is in the way
//   leap: [dx, dy]            goes straight there, over anything
//   rule: a movement that needs its own code (see engine.js)
// dy is "forward": it points at the other king, whichever side you are on.
var TBK_CARDS = (() => {
  const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const L = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const ride = (dirs, n = 9) => dirs.map(([x, y]) => [x, y, n]);

  const cards = {
    // Coins and burdens
    penny:     { kind: 'coin', name: 'Penny', price: 0, worth: 1 },
    shilling:  { kind: 'coin', name: 'Shilling', price: 3, worth: 2 },
    sovereign: { kind: 'coin', name: 'Sovereign', price: 6, worth: 3 },
    regalia:   { kind: 'regalia', name: 'Regalia', price: 8, text: 'No use in your hand. Redeem three and you are crowned.' },
    fake:      { kind: 'fake', name: 'Fake', price: 0, text: 'Worth nothing. Takes up room.' },

    king:      { kind: 'king', name: 'King', move: { ride: ride([...ORTH, ...DIAG], 1) }, moveText: 'One step, any direction.', val: 0 },

    // Always in the shop
    pawn:    { kind: 'piece', core: true, name: 'Pawn', price: 2, val: 1, copies: 8,
               move: { rule: 'pawn' }, moveText: 'One step forward, or two from its second row on the full board. Takes diagonally forward.',
               favour: 'Errand', does: [{ coins: 1 }] },
    knight:  { kind: 'piece', core: true, name: 'Knight', price: 4, val: 3, copies: 4,
               move: { leap: L }, moveText: 'Leaps in an L.',
               favour: 'Charge', does: [{ plays: 1 }, { moves: 1 }] },
    bishop:  { kind: 'piece', core: true, name: 'Bishop', price: 4, val: 3, copies: 4,
               move: { ride: ride(DIAG) }, moveText: 'Any distance diagonally.',
               favour: 'Confession', does: [{ cards: 1 }, { plays: 1 }, { ask: 'scrap', max: 1 }] },
    rook:    { kind: 'piece', core: true, name: 'Rook', price: 5, val: 4.5, copies: 4,
               move: { ride: ride(ORTH) }, moveText: 'Any distance in a straight line.',
               favour: 'Open the stores', does: [{ cards: 2 }, { plays: 1 }] },
    queen:   { kind: 'piece', core: true, name: 'Queen', price: 7, val: 8, copies: 2,
               move: { ride: ride([...ORTH, ...DIAG]) }, moveText: 'Any distance, any direction.',
               favour: 'Hold court', does: [{ cards: 2 }, { plays: 2 }] },

    // The window: five of these each game
    grasshopper: { kind: 'piece', name: 'Grasshopper', price: 2, val: 1.8, copies: 4,
               move: { rule: 'hopper' }, moveText: 'Looks along queen lines, hops the first piece it meets and lands just past it.',
               favour: 'Spring clean', does: [{ plays: 1 }, { ask: 'swap' }] },
    vizier:  { kind: 'piece', name: 'Vizier', price: 4, val: 1.5, copies: 4,
               move: { ride: ride(DIAG, 1) }, moveText: 'One step diagonally.',
               favour: 'Whisper', does: [{ cards: 1 }, { plays: 2 }] },
    rookie:  { kind: 'piece', name: 'Rookie', price: 3, val: 2.6, copies: 4,
               move: { ride: ride(ORTH, 2) }, moveText: 'A rook, but only two squares at a time.',
               favour: 'Beginner’s luck', does: [{ cards: 2 }, { plays: 1 }, { ask: 'drop' }] },
    drummer: { kind: 'piece', name: 'Drummer', price: 3, val: 2, copies: 4,
               move: { ride: [[0, 1, 1], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]] }, moveText: 'One step forward or diagonally.',
               favour: 'Quick march', does: [{ cards: 1 }, { moves: 2 }] },
    draughtsman: { kind: 'piece', name: 'Draughtsman', price: 4, val: 2, copies: 4,
               move: { rule: 'draughts' }, moveText: 'One step diagonally. Takes by jumping over, and can keep jumping.',
               favour: 'Draw up plans', does: [{ plays: 1 }, { ask: 'gain', max: 3 }] },
    pawnbroker: { kind: 'piece', name: 'Pawnbroker', price: 4, val: 1.6, copies: 4,
               move: { ride: ride(ORTH, 1) }, moveText: 'One step in a straight line.',
               favour: 'Pawn a pawn', does: [{ plays: 1 }, { ask: 'hock', coins: 2 }] },
    bailiff: { kind: 'piece', name: 'Bailiff', price: 4, val: 2.8, copies: 4,
               move: { ride: ride([...ORTH, ...DIAG], 1) }, moveText: 'One step, any direction.',
               favour: 'Repossess', does: [{ plays: 1 }, { coins: 2 }, { bailiff: 1 }] },
    cannon:  { kind: 'piece', name: 'Loose Cannon', price: 4, val: 3.2, copies: 4,
               move: { rule: 'cannon' }, moveText: 'Moves like a rook. Can only take by firing over exactly one piece.',
               favour: 'Misfire', does: [{ plays: 1 }, { redeal: 1 }] },
    jester:  { kind: 'piece', name: 'Jester', price: 4, val: 2.8, copies: 4,
               move: { rule: 'jester' }, moveText: 'Moves like the last piece an enemy king moved.',
               favour: 'Impression', does: [{ ask: 'copy', max: 5 }] },
    camel:   { kind: 'piece', name: 'Camel', price: 5, val: 2.4, copies: 4,
               move: { leap: [[1, 3], [3, 1], [-1, 3], [-3, 1], [1, -3], [3, -1], [-1, -3], [-3, -1]] }, moveText: 'Leaps in a long L: three and one.',
               favour: 'Caravan', does: [{ cards: 1 }, { plays: 1 }, { buys: 1 }, { coins: 1 }] },
    elephant: { kind: 'piece', name: 'White Elephant', price: 5, val: 2.8, copies: 4,
               move: { leap: [...DIAG, ...DIAG.map(([x, y]) => [2 * x, 2 * y])] }, moveText: 'One or two squares diagonally, over anything.',
               favour: 'Unwanted gift', does: [{ cards: 1 }, { plays: 1 }, { fake: 1 }] },
    highwayman: { kind: 'piece', name: 'Highwayman', price: 5, val: 4, copies: 4,
               move: { ride: ride(L) }, moveText: 'A knight who can keep going in the same direction.',
               favour: 'Stand and deliver', does: [{ rob: 1 }] },
    landlady: { kind: 'piece', name: 'Landlady', price: 5, val: 3, copies: 3,
               move: { ride: ride([...ORTH, ...DIAG], 1), peaceful: true }, moveText: 'One step, never takes. Enemies next to her cannot move, except the king.',
               favour: 'Rent day', does: [{ rent: 1 }] },
    centaur: { kind: 'piece', name: 'Centaur', price: 6, val: 5.5, copies: 3,
               move: { ride: ride([...ORTH, ...DIAG], 1), leap: L }, moveText: 'One step any direction, or a knight’s leap.',
               favour: 'Two minds', does: [{ ask: 'double' }] },
    archbishop: { kind: 'piece', name: 'Archbishop', price: 6, val: 6.5, copies: 3,
               move: { ride: ride(DIAG), leap: L }, moveText: 'Bishop and knight in one hat.',
               favour: 'Sell indulgences', does: [{ buys: 1 }, { ask: 'sell' }] },
    chancellor: { kind: 'piece', name: 'Chancellor', price: 7, val: 7.5, copies: 2,
               move: { ride: ride(ORTH), leap: L }, moveText: 'Rook and knight in one coat.',
               favour: 'Raise taxes', does: [{ coins: 3 }, { buys: 1 }] },
    amazon:  { kind: 'piece', name: 'Amazon', price: 10, val: 11, copies: 1,
               move: { ride: ride([...ORTH, ...DIAG]), leap: L }, moveText: 'Queen and knight at once. There is only one.',
               favour: null, does: null },
  };
  for (const id in cards) cards[id].id = id;

  const core = Object.keys(cards).filter(id => cards[id].core);
  const oddities = Object.keys(cards).filter(id => cards[id].kind === 'piece' && !cards[id].core);

  // Named windows. The first is the one to learn on.
  const windows = [
    { id: 'first', name: 'First visit', note: 'Easy pieces, plain favours', set: ['vizier', 'rookie', 'drummer', 'camel', 'centaur'] },
    { id: 'debt', name: 'Final demand', note: 'Bailiffs, rent and robbery', set: ['pawnbroker', 'bailiff', 'landlady', 'highwayman', 'archbishop'] },
    { id: 'zoo', name: 'Livestock', note: 'Everything leaps', set: ['grasshopper', 'vizier', 'camel', 'elephant', 'centaur'] },
    { id: 'junk', name: 'Bargain bin', note: 'Cheap, odd and dangerous', set: ['grasshopper', 'draughtsman', 'cannon', 'jester', 'drummer'] },
    { id: 'big', name: 'Top shelf', note: 'Big spenders only', set: ['rookie', 'pawnbroker', 'archbishop', 'chancellor', 'amazon'] },
  ];
  return { cards, core, oddities, windows, regaliaNames: ['Ring', 'Orb', 'Sceptre', 'Sword', 'Crown'] };
})();
if (typeof module !== 'undefined') module.exports = TBK_CARDS;
