// Everything you see and touch. The rules are in engine.js; this file only asks it questions and passes on your choices.
{
  const T = TBK, C = T.C, A = TBK_ART, AI = TBK_AI, K = TBK_CARDS, $ = id => document.getElementById(id);
  const SAVE = 'two-broke-kings', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let S = null, opts = { foe: 'medium', side: 0, window: 'first' }, sel = null, picks = [], undo = [], gameNo = 0, hush = false, skip = null, seen = [], warned = false;

  // ---- words and small pictures ----
  const ICON = {
    cards: '<rect x="3" y="1.5" width="10" height="13" rx="1.5" fill="currentColor"/>',
    plays: '<path d="M1 4h14v2.5a1.5 1.5 0 0 0 0 3V12H1V9.5a1.5 1.5 0 0 0 0-3z" fill="currentColor"/>',
    moves: '<path d="M1 6h7V2l7 6-7 6v-4H1z" fill="currentColor"/>',
    buys: '<path d="M2 6h12l-1 9H3zM5 6c0-6 6-6 6 0" fill="none" stroke="currentColor" stroke-width="2"/>',
    coins: '<circle cx="8" cy="8" r="6.5" fill="#e0a92e" stroke="#2a1a16" stroke-width="2"/>',
  };
  const icon = k => `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true">${ICON[k].replace(/(\d\.\d)00/g, '$1')}</svg>`;
  const { n, NUM, special, favourText, diagram } = TBK_FACES;
  const SHORT = { scrap: 'scrap 1', swap: 'swap cards', drop: 'drop 1', gain: d => `take a ${d.max}`, hock: 'pawn one', copy: 'copy one', double: 'one twice', sell: 'sell one', bailiff: 'seize cards', redeal: 'new hands', fake: 'give a Fake', rob: 'rob a coin', rent: 'collect rent' };
  const fx = t => !C[t].does ? '<span>no favours</span>' : C[t].does.map(d => { const s = special(d); if (s) return `<span>${typeof SHORT[s] === 'function' ? SHORT[s](d) : SHORT[s]}</span>`; return Object.keys(NUM).filter(k => d[k]).map(k => `<span aria-label="plus ${n(d[k], NUM[k])}">+${d[k]}${icon(k)}</span>`).join(''); }).join('');

  const art = (t, side = 2) => C[t].kind === 'coin' ? `<span class="worth ${t}">${C[t].worth}</span>` : t === 'fake' ? '<span class="worth fk">0</span>' : t === 'regalia' ? A.jewel(K.regaliaNames[Math.min(4, 5 - (S ? S.shop.regalia : 5))], 48) : A.piece(t, side, 46);
  const stock = t => C[t].kind === 'piece' ? (C[t].core ? '' : 'odd') : C[t].kind;
  const jewelNow = () => K.regaliaNames[Math.min(4, 5 - S.shop.regalia)];
  const title = t => t === 'regalia' && S && S.shop.regalia ? `The ${jewelNow()}` : C[t].name;
  const foot = t => C[t].kind === 'piece' ? fx(t) : C[t].kind === 'coin' ? `<span>worth ${C[t].worth}</span>` : t === 'regalia' ? '<span>three to win</span>' : '<span>worthless</span>';
  // The whole ticket, both halves.
  function full(t, side = 2) {
    const c = C[t], head = `<h2>${title(t)}<span class="price">${T.price(S || { shop: { regalia: 5 } }, t)}</span></h2>`;
    if (c.kind !== 'piece') return `<div class="full ${stock(t)}">${head}<div class="half"><div style="display:grid;place-items:center">${art(t)}</div><p>${c.text || `Worth ${n(c.worth, 'coin')} each time it turns up in your hand. Playing it takes nothing.`}${t === 'regalia' ? ' The next one always costs 2 more.' : ''}</p></div></div>`;
    return `<div class="full ${stock(t)}">${head}<div class="half">${diagram(t)}<div><h3>On the board</h3><p>${c.moveText}</p></div></div><div class="cut"></div><div class="half"><div>${A.piece(t, side, 80)}</div><div><h3>${c.favour ? 'As a favour: ' + c.favour : 'As a favour'}</h3><p>${favourText(t)}</p></div></div></div>`;
  }

  // ---- sound: a few thumps and clinks made on the spot ----
  let ac = null;
  function blip(kind) {
    if (hush) return; try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); const t0 = ac.currentTime;
      const tone = (f, at, len, type = 'triangle', vol = .12, to = f) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(to, t0 + at + len); g.gain.setValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(.0001, t0 + at + len); o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + len); };
      const hiss = (len, freq, vol) => { const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(ac.destination); s.start(t0); };
      ({ move: () => { tone(190, 0, .09, 'sine', .3, 90); hiss(.04, 1400, .25); }, take: () => { tone(150, 0, .16, 'sine', .4, 55); hiss(.1, 700, .5); tone(95, .09, .12, 'sine', .3, 60); }, card: () => hiss(.11, 3200, .35),
        coin: () => { tone(1850, 0, .16, 'triangle', .1); tone(2480, .06, .22, 'triangle', .09); }, check: () => { tone(660, 0, .28, 'square', .05); tone(620, .16, .4, 'square', .05); }, win: () => [392, 494, 587, 784].forEach((f, i) => tone(f, i * .13, .5, 'triangle', .13)), lose: () => [330, 294, 247, 165].forEach((f, i) => tone(f, i * .19, .5, 'triangle', .12)) })[kind]();
    } catch (e) { /* no sound here: play on in silence */ }
  }

  // ---- whose seat is this ----
  const two = () => opts.foe === 'human', mine = (side = S.turn) => two() || side === opts.side, seat = () => two() ? S.turn : opts.side, myTurn = () => S && S.winner === null && mine();
  const who = side => two() ? ['White', 'Red'][side] : side === opts.side ? 'You' : ['White', 'Red'][side];

  // ---- drawing ----
  function render() {
    const v = seat(), P = S.P[v], live = myTurn();
    // Squares, from the seat that is looking
    const flip = v === 1, legal = sel && sel.k === 'man' ? T.movesFrom(S, sel.sq) : [], looks = [];
    if (sel && sel.k === 'look' && S.board[sel.sq]) T.reach(S.board, sel.sq, S.last[1 - S.board[sel.sq].s], to => looks.push(to));
    const put = live && sel && sel.k === 'hand' && T.canPlay(S, sel.i) ? T.homeSquares(S) : [], danger = T.kingInDanger(S, v).length ? T.kingOf(S.board, v) : -1, theirs = T.kingInDanger(S, 1 - v).length ? T.kingOf(S.board, 1 - v) : -1;
    let g = '';
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
      const s = flip ? T.at(5 - c, r) : T.at(c, 5 - r), p = S.board[s], m = legal.find(q => q.to === s), k = ['sq'];
      if ((T.x(s) + T.y(s)) % 2 === 0) k.push('dk'); if (T.GOLD.includes(s)) k.push('au'); if (S.lastMove && (S.lastMove.from === s || S.lastMove.to === s)) k.push('was');
      if (sel && sel.sq === s && sel.k !== 'hand') k.push('sel'); if (put.includes(s)) k.push('put'); if (m) k.push(m.caps.length ? 'hit' : 'can'); if (legal.some(q => q.caps.includes(s) && q.to !== s)) k.push('hit'); if (looks.includes(s)) k.push('eye'); if (s === danger || s === theirs) k.push('check');
      g += `<button class="${k.join(' ')}" data-s="${s}" aria-label="${T.name(s)}${p ? ', ' + ['White', 'Red'][p.s] + ' ' + C[p.t].name : ''}${T.GOLD.includes(s) ? ', gold' : ''}"></button>`;
    }
    const f = document.activeElement?.dataset?.s; $('squares').innerHTML = g; if (f !== undefined) $('squares').querySelector(`[data-s="${f}"]`)?.focus({ preventScroll: true });
    // Pieces keep their own elements so they slide
    const men = $('men'), here = new Set();
    S.board.forEach((p, s) => {
      if (!p) return; const id = 'm' + p.id; here.add(id); let e = $(id); const c = flip ? 5 - T.x(s) : T.x(s), r = flip ? T.y(s) : 5 - T.y(s);
      if (!e || e.dataset.t !== p.t) { const fresh = !e; e?.remove(); e = document.createElement('div'); e.id = id; e.dataset.t = p.t; e.innerHTML = A.piece(p.t, p.s, 60); e.className = 'man' + (fresh && men.childElementCount ? ' new' : ' new'); men.append(e); }
      else e.classList.remove('new', 'gone');
      e.classList.toggle('done', p.s === S.turn && (p.moved || p.fresh) && S.winner === null); e.style.transform = `translate(${c * 100}%,${r * 100}%)`;
    });
    [...men.children].forEach(e => { if (!here.has(e.id)) { e.id = ''; e.classList.add('gone'); setTimeout(() => e.remove(), 260); } });
    strip($('foeStrip'), 1 - v); strip($('myStrip'), v);
    // Shop
    const q = S.ask, wants = live && q && ['gain', 'copy', 'trade'].includes(q.k) ? (q.k === 'gain' ? T.gainable(S, q.max) : q.k === 'copy' ? T.copyable(S, q.max) : T.shopPieces(S)) : null;
    $('shop').innerHTML = [...K.core, ...S.window, 'shilling', 'sovereign', 'regalia'].map(t => {
      const left = S.shop[t], ok = wants ? wants.includes(t) : live && T.canBuy(S, t);
      return `<button class="tk ${stock(t)} ${wants ? (ok ? 'pick' : 'no') : ok || !live ? '' : 'no'} ${left ? '' : 'sold'}" data-shop="${t}" aria-label="${title(t)}, ${T.price(S, t)} coins, ${left} left"><span class="top"><span class="price">${left ? T.price(S, t) : '–'}</span><span>${left ? '×' + left : 'sold'}</span></span><span class="art">${art(t)}</span><span class="nm">${title(t)}</span><span class="fx">${foot(t)}</span></button>`;
    }).join('') + `<div id="ledger" tabindex="0" aria-label="Ledger">${ledger()}</div>` + (live && S.inCheck && !q ? '<div id="closed"><div><b>Closed</b>We don’t serve kings in check. Come back next turn.</div></div>' : '');
    $('ledger').scrollTop = 1e6;
    hand(v, live); purse(v, live); talk(live);
  }
  const ledger = () => S.log.slice(-60).map(l => `<p class="${l.side ? 'r' : ''}"><b>${['White', 'Red'][l.side]}</b> ${l.text}</p>`).join('') || '<p>The ledger is empty. So are both treasuries.</p>';
  function strip(e, side) {
    const P = S.P[side]; e.className = 'strip' + (S.turn === side && S.winner === null ? ' on' : '');
    e.innerHTML = `<span class="who">${A.piece('king', side, 26)}${who(side)}</span>${side !== seat() ? `<span>${n(P.hand.length, 'card')} in hand</span>` : ''}<button data-deck="${side}">Deck ${P.deck.length + P.pile.length + P.used.length + P.hand.length}</button><span class="slots" role="img" aria-label="${P.crowned} of 3 regalia">${[0, 1, 2].map(i => `<i>${P.jewels[i] ? A.jewel(P.jewels[i], 22) : ''}</i>`).join('')}</span>`;
  }
  const HANDASK = ['bailiff', 'scrap', 'sell', 'hock', 'swap', 'drop', 'double'];
  const eligible = i => { const h = S.P[S.turn].hand, k = S.ask.k; return k === 'hock' ? ['pawn', 'penny'].includes(h[i]) : k === 'double' ? h[i] !== 'centaur' && !!C[h[i]].does : k === 'scrap' || k === 'sell' ? T.scrappable(h[i]) : true; };
  function hand(v, live) {
    const P = S.P[v], asks = live && S.ask && HANDASK.includes(S.ask.k), old = [...seen];
    const cards = P.hand.map((t, i) => {
      const at = old.indexOf(t), fresh = at < 0; if (!fresh) old.splice(at, 1);
      const up = asks ? picks.includes(i) : sel && sel.k === 'hand' && sel.i === i, off = asks ? !eligible(i) : live && C[t].kind === 'piece' && !T.canPlay(S, i);
      return `<button class="tk ${stock(t)} ${up ? 'up' : ''} ${off ? 'off' : ''} ${fresh ? 'in' : ''}" style="animation-delay:${i * 45}ms" data-hand="${i}" aria-pressed="${!!up}"><span class="art">${t === 'regalia' ? A.jewel('Crown', 48) : art(t, v)}</span><span class="nm">${C[t].name}</span><span class="fx">${t === 'regalia' ? '<span>just heavy</span>' : foot(t)}</span></button>`;
    });
    seen = [...P.hand]; $('hand').innerHTML = cards.join('') || (S.phase === 'shop' && live ? '<p>Your coins are on the counter.</p>' : '<p>Nothing in hand.</p>');
  }
  function purse(v, live) {
    const own = S.turn === v, val = own ? { plays: S.phase === 'act' ? S.plays : 0, moves: S.phase === 'act' ? S.moves : 0, buys: S.inCheck ? 0 : S.buys, coins: T.purse(S) } : { plays: 0, moves: 0, buys: 0, coins: 0 };
    $('purse').innerHTML = Object.entries(val).map(([k, x]) => `<div class="tok ${x ? '' : 'nil'}" aria-label="${n(x, NUM[k])}">${icon(k)}<b>${x}</b><span>${NUM[k]}${x === 1 ? '' : 's'}</span></div>`).join('');
  }
  const btn = (label, act, main) => `<button data-act="${act}" class="${main ? 'main' : ''}">${label}</button>`;
  // What the game says to you, and the buttons beside it.
  function talk(live) {
    const say = (t, b) => { $('prompt').innerHTML = t; $('acts').innerHTML = b.join(''); }, back = undo.length ? [btn('Undo', 'undo')] : [];
    if (S.winner !== null) return say(S.winner === seat() || two() ? 'The war is over.' : 'You lost the war.', [btn('What happened', 'over', 1)]);
    if (!live) return say(`${who(S.turn)} is thinking.`, [btn('Hurry up', 'skip')]);
    const q = S.ask, P = S.P[S.turn], h = P.hand, one = picks.length === 1 ? C[h[picks[0]]] : null;
    if (q) {
      const need = h.length - 3, m = {
        bailiff: [`<b>The bailiff is at the door.</b> Hand over ${n(need, 'card')}.`, `Hand over ${picks.length}/${need}`, picks.length === need],
        scrap: ['Scrap a card for good, or keep them all.', one ? `Scrap the ${one.name}` : 'Keep them all', true], sell: ['Sell a card for its price, or don’t.', one ? `Sell for ${one.price}` : 'Sell nothing', true],
        hock: [`Pawn a Pawn or a Penny for ${n(q.coins, 'coin')}, or don’t.`, one ? `Pawn the ${one.name}` : 'Keep them all', true], swap: ['Pick any cards to throw back. You draw as many again.', picks.length ? `Swap ${picks.length}` : 'Swap nothing', true],
        drop: ['Discard one card.', one ? `Discard the ${one.name}` : 'Discard', !!one], double: ['Pick a favour to do twice.', one ? `${one.name}, twice` : 'Never mind', true],
        gain: [`Take a card costing up to ${q.max} from the shop. It goes straight to your hand.`, 'Take nothing', true], copy: ['Who should the Jester impersonate? Pick a piece in the shop.', 'Nobody', true], trade: ['<b>Your pawn made it.</b> Trade it for any piece in the shop.', '', false],
      }[q.k]; return say(m[0], m[1] ? [`<button class="main" data-act="answer" ${m[2] ? '' : 'disabled'}>${m[1]}</button>`] : []);
    }
    const danger = T.kingInDanger(S).length > 0, left = S.phase === 'act' && T.allMoves(S).length, next = S.phase === 'act' && !S.inCheck ? btn(`Go shopping`, 'shop', !(sel && sel.k === 'hand')) : btn(warned ? 'Lose the king' : 'End turn', 'end', !(sel && sel.k === 'hand' && S.phase === 'act'));
    if (sel && sel.k === 'hand' && h[sel.i]) {
      const t = h[sel.i], c = C[t]; if (c.kind !== 'piece') return say(c.kind === 'coin' ? `A ${c.name} is worth ${n(c.worth, 'coin')}. It counts by itself when you go shopping.` : c.text, [next, ...back]);
      if (!T.canPlay(S, sel.i)) return say(S.phase === 'shop' ? 'You are shopping now. No more plays this turn.' : `No plays left for the ${c.name}.`, [btn('Ticket', 'read'), next, ...back]);
      return say(`<b>${c.name}.</b> Tap a lit square to place it${c.does ? `, or call in the favour: ${favourText(t)}` : '. ' + favourText(t)}`, [c.does ? btn(c.favour, 'favour', 1) : '', btn('Ticket', 'read')]);
    }
    if (warned && danger) return say('<b>Your king can be taken next turn.</b> Save him, or end the turn anyway.', [next, ...back]);
    if (sel && (sel.k === 'man' || sel.k === 'look') && S.board[sel.sq]) {
      const p = S.board[sel.sq], c = C[p.t]; let t = `<b>${who(p.s) === 'You' ? 'Your' : ['White', 'Red'][p.s]} ${c.name}.</b> ${c.moveText}`;
      if (p.t === 'jester') { const l = S.last[1 - p.s]; t += l ? ` Right now that means ${/^[aeiou]/i.test(C[l].name) ? 'an' : 'a'} ${C[l].name}.` : ' Nothing has moved yet, so neither can he.'; }
      if (p.s === S.turn && S.phase === 'act') t += p.fresh ? ' It only just arrived and moves from your next turn.' : p.moved ? ' It has already moved this turn.' : T.stuck(S.board, sel.sq) ? ' The Landlady is standing next to it, so it can’t move.' : !S.moves ? ' You have no moves left.' : '';
      return say(t, [p.t !== 'king' ? btn('Ticket', 'read') : '', next, ...back]);
    }
    let t;
    if (S.phase === 'shop') t = S.buys && [...K.core, ...S.window, 'shilling', 'sovereign', 'regalia'].some(id => T.canBuy(S, id)) ? `You have <b>${n(S.coins, 'coin')}</b> and ${n(S.buys, 'buy')}. Tap a ticket in the shop. It goes to your discard pile.` : 'Nothing more to buy. End your turn to discard the lot and draw five.';
    else if (danger) t = '<b>Check!</b> Save your king: move him, block, or take the attacker. You can also place a piece in the way.';
    else if (S.inCheck) t = 'Your king is safe again. The shop still won’t serve you this turn.';
    else if (S.plays && h.some(c => C[c].kind === 'piece') && left && S.moves) t = S.n < 3 ? 'Tap a piece to move it: the <b>gold squares</b> pay a coin each. Tap a card to place it or call in its favour.' : 'Move a piece, play a card, or go shopping.';
    else if (S.plays && h.some(c => C[c].kind === 'piece')) t = 'You can still play a card: place it on the board or call in its favour.';
    else if (left && S.moves) t = S.n < 3 ? 'Tap a piece to move it. Your pieces on the <b>gold squares</b> pay a coin each when you shop.' : `You still have ${n(S.moves, 'move')}.`;
    else t = `Time to go shopping with <b>${n(T.purse(S), 'coin')}</b>.`;
    say(t, [next, ...back]);
  }

  // ---- doing things ----
  const wait = ms => new Promise(r => { const t = setTimeout(done, calm ? ms * .7 : ms); function done() { clearTimeout(t); skip = null; r(); } skip = done; });
  function save() { try { localStorage.setItem(SAVE, JSON.stringify({ S, opts, hush })); } catch (e) { /* private window: the game just won't be remembered */ } }
  function you(fn, sound) {      // one of your own actions, with undo unless it showed you something new
    const before = T.clone(S), drew = S.drew, foeHand = S.P[1 - S.turn].hand.length, r = fn(); if (!r) return false;
    if (S.drew !== drew || S.P[1 - S.turn].hand.length !== foeHand) undo = []; else undo.push(before);
    sel = null; picks = []; warned = false; blip(sound); render(); save(); if (S.winner !== null) finish(); return true;
  }
  function endTurn() {
    if (!warned && T.kingInDanger(S).length) { warned = true; sel = null; return render(); }
    T.endTurn(S); undo = []; sel = null; picks = []; warned = false; seen = []; blip('card'); if (innerWidth < 640) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); begin();
  }
  function begin() {             // the start of anybody's turn
    save(); if (S.winner !== null) { render(); return finish(); }
    if (two()) return curtain(); render(); if (S.inCheck) blip('check'); if (!mine()) computer();
  }
  function curtain() {
    const d = $('curtain'); document.body.dataset.hide = 1; $('table').style.visibility = 'hidden';
    d.innerHTML = `${A.piece('king', S.turn, 90)}<h2>${who(S.turn)}’s turn</h2><p>Pass the screen over. No peeking.</p><div class="row"><button class="main" data-act="ready">I’m ${who(S.turn)}, show me</button></div>`; d.showModal();
  }
  async function computer() {
    const g = gameNo; await wait(500);
    while (g === gameNo && S.winner === null && !mine()) {
      const side = S.turn, a = AI.step(S, opts.foe), h = S.P[side].hand, t = a.do === 'buy' ? a.id : a.i !== undefined ? h[a.i] : null; let pause = 350;
      const name = t && (t === 'regalia' ? `The ${jewelNow()}` : C[t].name), took = a.do === 'move' ? T.movesFrom(S, a.from).find(m => m.to === a.to).caps.length : 0;
      if (a.do === 'end') { T.endTurn(S); hideCall(); blip('card'); return begin(); }
      if (!AI.act(S, a)) { T.goShopping(S); T.endTurn(S); return begin(); }       // never expected, but never hang either
      if (a.do === 'favour') { call(t, side, `${name}: ${C[t].favour}`, favourText(t)); blip('card'); pause = 1500; }
      else if (a.do === 'buy') { call(t, side, `${who(side)} buys ${t === 'regalia' ? name.toLowerCase().replace(/ \w/, c => c.toUpperCase()) : 'a ' + name}`, ''); blip('coin'); pause = 1050; }
      else { hideCall(); if (a.do === 'move') { blip(took ? 'take' : 'move'); pause = 750; } if (a.do === 'place') { blip('move'); pause = 750; } }
      render(); save(); if (S.winner !== null) { hideCall(); await wait(600); return finish(); }
      await wait(pause);
    }
  }
  function call(t, side, head, text) { const e = $('callout'); e.hidden = true; void e.offsetWidth; e.innerHTML = `<span>${C[t].kind === 'piece' ? A.piece(t, side, 44) : t === 'regalia' ? A.jewel(S.P[side].jewels.at(-1), 44) : art(t)}</span><span><b>${head}</b>${text}</span>`; e.hidden = false; }
  const hideCall = () => { $('callout').hidden = true; };

  function finish() {
    const w = S.winner, l = 1 - w, won = two() || w === opts.side, d = $('over'); blip(won ? 'win' : 'lose');
    const by = S.how === 'king', name = ['White', 'Red'];
    d.innerHTML = `<div class="shelf">${by ? A.piece('king', l, 120) + '<div class="tag">King, one<br>careless owner</div>' : `<div class="jewels">${S.P[w].jewels.map(j => A.jewel(j, 38)).join('')}</div>` + A.piece('king', w, 110)}</div>
      <h2>${two() ? `${name[w]} wins` : won ? 'You won the war' : 'You lost the war'}</h2><p>${by ? `The ${name[l]} king was taken in round ${S.n} and is now for sale in the shop window.` : `${two() || !won ? name[w] : 'You'} redeemed the ${S.P[w].jewels.join(', the ').replace(/, the (\w+)$/, ' and the $1')} in round ${S.n}. ${name[l]} is still broke.`}</p>
      <div class="row"><button class="main" data-act="rematch">Play again</button><button data-act="front">Change the setup</button><button data-act="shut">Look at the board</button></div>`;
    if (!d.open) d.showModal(); render();
  }
  function start(o) {
    gameNo++; skip?.(); opts = { ...o, side: +o.side }; S = T.newGame({ window: opts.window }); undo = []; sel = null; picks = []; seen = []; warned = false; $('men').innerHTML = ''; show(true); begin();
  }
  function show(table) { $('front').hidden = table; $('table').hidden = !table; $('table').style.visibility = ''; $('resume').hidden = !S || S.winner !== null; scrollTo(0, 0); }

  // ---- taps ----
  $('squares').addEventListener('click', e => {
    const b = e.target.closest('[data-s]'); if (!b) return; const s = +b.dataset.s, p = S.board[s], live = myTurn() && !S.ask;
    if (live && sel) {
      if (sel.k === 'hand' && T.canPlay(S, sel.i) && T.homeSquares(S).includes(s)) { const i = sel.i; return you(() => T.place(S, i, s), 'move'); }
      if (sel.k === 'man') { const m = T.movesFrom(S, sel.sq).find(m => m.to === s || (m.caps.length === 1 && m.caps[0] === s && !T.movesFrom(S, sel.sq).some(q => q.to === s))), from = sel.sq; if (m) return you(() => T.move(S, from, m.to), m.caps.length ? 'take' : 'move'); }
    }
    sel = !p || (sel && sel.sq === s) ? null : { k: live && p.s === S.turn && T.movesFrom(S, s).length ? 'man' : 'look', sq: s }; warned = false; render();
  });
  $('hand').addEventListener('click', e => {
    const b = e.target.closest('[data-hand]'); if (!b || !myTurn()) return; const i = +b.dataset.hand;
    if (S.ask) {
      if (!HANDASK.includes(S.ask.k) || !eligible(i)) return; const many = S.ask.k === 'swap' || S.ask.k === 'bailiff', room = S.ask.k === 'bailiff' ? S.P[S.turn].hand.length - 3 : 99;
      picks = picks.includes(i) ? picks.filter(j => j !== i) : many ? [...picks, i].slice(-room) : [i];
    } else { sel = sel && sel.k === 'hand' && sel.i === i ? null : { k: 'hand', i }; warned = false; }
    render();
  });
  function openSlip(t, buttons = '') { const d = $('slip'); d.className = stock(t); d.innerHTML = full(t, seat()) + `<div class="row">${buttons}<button data-act="shut">Close</button></div>`; d.showModal(); }
  $('shop').addEventListener('click', e => {
    const b = e.target.closest('[data-shop]'); if (!b) return; const t = b.dataset.shop, live = myTurn(), q = S.ask;
    if (live && q && ['gain', 'copy', 'trade'].includes(q.k)) { const ok = (q.k === 'gain' ? T.gainable(S, q.max) : q.k === 'copy' ? T.copyable(S, q.max) : T.shopPieces(S)).includes(t); return openSlip(t, ok ? `<button class="main" data-act="choose" data-t="${t}">${{ gain: 'Take this', copy: 'Impersonate', trade: 'Trade the pawn' }[q.k]}</button>` : ''); }
    openSlip(t, live && T.canBuy(S, t) ? `<button class="main" data-act="buy" data-t="${t}">Buy for ${T.price(S, t)}</button>` : live && !q ? `<button disabled>${!S.shop[t] ? 'Sold out' : S.inCheck ? 'Closed to kings in check' : !S.buys ? 'No buys left' : `You have ${n(T.purse(S), 'coin')}`}</button>` : '');
  });
  const catalogue = () => { $('catalogue').innerHTML = `<form method="dialog"><button class="x">Close</button></form><h2>The catalogue</h2><p>A dot is a square the piece can move to or take on. A ring is move only, a cross is take only, and a brown block is a piece to jump over.</p><div class="cat">${[...K.core, ...K.oddities].map(t => full(t, K.cards[t].core ? 0 : 1)).join('')}</div>`; };
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (o) { if (o.dataset.open === 'catalogue') catalogue(); return $(o.dataset.open).showModal(); }
    const dk = e.target.closest('[data-deck]'); if (dk) return deckList(+dk.dataset.deck);
    if (e.target.tagName === 'DIALOG' && !['curtain', 'over'].includes(e.target.id)) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); return; }
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const t = b.dataset.t, d = b.closest('dialog');
    ({
      shut: () => d.close(), skip: () => skip?.(), over: finish, end: endTurn, undo: () => { if (!undo.length) return; S = undo.pop(); sel = null; picks = []; warned = false; seen = [...S.P[S.turn].hand]; render(); save(); },
      shop: () => { you(() => T.goShopping(S), 'coin'); if (innerWidth < 640) $('shop').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); },
      favour: () => { const i = sel.i; you(() => T.favour(S, i), 'card'); if (S.ask && innerWidth < 640 && ['gain', 'copy'].includes(S.ask.k)) $('shop').scrollIntoView({ block: 'start' }); },
      read: () => { const c = sel.k === 'hand' ? S.P[seat()].hand[sel.i] : S.board[sel.sq].t; openSlip(c); },
      answer: () => { const k = S.ask.k, a = HANDASK.includes(k) ? picks : null; you(() => T.answer(S, a), 'card'); },
      choose: () => { d.close(); you(() => T.answer(S, t), 'card'); }, buy: () => { d.close(); you(() => T.buy(S, t), 'coin'); },
      ready: () => { d.close(); $('table').style.visibility = ''; render(); if (S.inCheck) blip('check'); }, rematch: () => { d.close(); start(opts); }, front: () => { d.close(); show(false); },
    })[b.dataset.act]?.();
  });
  function deckList(side) {
    const own = side === seat(), P = S.P[side], all = T.owned(S, side), count = {}; all.forEach(c => count[c] = (count[c] || 0) + 1); const d = $('deck');
    d.innerHTML = `<h2>${who(side) === 'You' ? 'Your deck' : who(side) + '’s deck'}</h2><p>${n(all.length, 'card')}: ${P.hand.length + P.used.length} in ${own ? 'your' : 'their'} hand or in use, ${P.deck.length} to draw, ${P.pile.length} discarded.</p><div class="pile">${Object.keys(C).filter(c => count[c]).map(c => `<span>${C[c].name}</span><b>${count[c]}</b>`).join('')}</div><p>Pieces on the board are not in here until they are taken.</p><div class="row"><button data-act="shut">Close</button></div>`; d.showModal();
  }
  $('curtain').addEventListener('cancel', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.key === 'Escape' && sel) { sel = null; render(); } });
  const muteLabel = () => { $('mute').innerHTML = `<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 8h4l5-5v16l-5-5H2z" fill="currentColor" stroke-linejoin="round"/>${hush ? '<path d="M15 8l5 6m0-6-5 6"/>' : '<path d="M14.5 7.5c1.5 2 1.5 5 0 7M17.5 5c3 3.5 3 8.5 0 12"/>'}</svg>`; $('mute').setAttribute('aria-pressed', hush); };
  $('mute').onclick = () => { hush = !hush; muteLabel(); if (S) save(); };
  $('home').onclick = $('again').onclick = () => { gameNo++; skip?.(); hideCall(); show(false); };
  $('resume').onclick = () => { show(true); gameNo++; if (two()) { render(); } else begin(); };

  // ---- the front of the shop ----
  const radio = (name, list, val) => list.map(([v, l, s]) => `<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(val) ? 'checked' : ''}><span>${l}${s ? `<small>${s}</small>` : ''}</span></label>`).join('');
  function front() {
    $('foe').innerHTML = radio('foe', [['easy', 'A beginner'], ['medium', 'A schemer'], ['hard', 'A tyrant'], ['human', 'A friend, same screen']], opts.foe);
    $('side').innerHTML = radio('side', [[0, 'White, first move'], [1, 'Red']], opts.side); $('win').innerHTML = radio('window', [...K.windows.map(w => [w.id, w.name, w.note]), ['random', 'Surprise me', 'Any five of the seventeen']], opts.window);
    $('sidebox').hidden = opts.foe === 'human';
    const pc = (t, s, x, y, z) => `<g class="pc s${s}" transform="translate(${x} ${y}) scale(${z})">${A.pieces[t]}</g>`, tag = (x, y, v, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0l8-8h30v18H8z" fill="#f4cd53" stroke="#2a1a16" stroke-width="1.5"/><circle cx="9" cy="1" r="2" fill="#2a1a16"/><text x="25" y="6" text-anchor="middle" font-family="Bevan,serif" font-size="13" fill="#2a1a16">${v}</text></g>`;
    let aw = ''; for (let i = 0; i < 15; i++) aw += `<path d="M${150 + i * 60} 26h60l${(i - 7) * 3 + 3} 66a30 17 0 0 1-60 0z" transform="translate(${0} 0)" fill="${i % 2 ? '#f5ecd6' : '#c5352f'}"/><path d="M${150 + i * 60 + (i - 7) * 3} 92a30 17 0 0 0 60 0z" fill="#0003"/>`;
    const shelf = (y, list, z) => `<rect x="250" y="${y}" width="700" height="11" fill="#7a4630"/><rect x="250" y="${y + 11}" width="700" height="7" fill="#0004"/>` + list.map(([t, s, v], i) => { const x = 266 + i * (680 / list.length); return pc(t, s, x, y - 67.5 * z, z) + tag(x + 58 * z - 4, y - 22, v, i % 2 ? 7 : -5); }).join('');
    $('scene').innerHTML = `<svg viewBox="0 0 1200 430" preserveAspectRatio="xMidYMax ${innerWidth < 640 ? 'slice' : 'meet'}"><defs><linearGradient id="gl" x2="0" y2="1"><stop stop-color="#ffdf8f"/><stop offset="1" stop-color="#f0a94b"/></linearGradient></defs>
      <rect x="-1500" width="4200" height="430" fill="#1d5257"/><path d="M-1500 380h4200v50h-4200z" fill="#0d2b30"/><g fill="#143d42"><rect x="24" y="0" width="130" height="380"/><rect x="1046" y="0" width="130" height="380"/></g><g fill="none" stroke="#2c6a70" stroke-width="5"><rect x="40" y="16" width="98" height="215"/><rect x="40" y="250" width="98" height="112"/><rect x="1062" y="16" width="98" height="215"/><rect x="1062" y="250" width="98" height="112"/></g>
      <rect x="230" y="84" width="740" height="284" fill="#5a3020"/><rect x="246" y="96" width="708" height="260" fill="url(#gl)"/><path d="M246 96h210L330 356h-84zM520 96h70L464 356h-70z" fill="#fff3"/>
      ${shelf(228, [['camel', 1, 5], ['rook', 0, 5], ['jester', 1, 4], ['queen', 0, 7], ['elephant', 0, 5], ['cannon', 1, 4], ['knight', 0, 4], ['vizier', 1, 4]], 1.02)}${shelf(344, [['pawn', 0, 2], ['landlady', 1, 5], ['bishop', 0, 4], ['drummer', 1, 3], ['centaur', 0, 6], ['grasshopper', 1, 2], ['bailiff', 0, 4], ['highwayman', 1, 5]], 1.02)}
      <rect x="230" y="356" width="740" height="26" fill="#7a4630"/><path d="M236 92h728v22H236z" fill="#0004"/>${aw}<rect x="138" y="8" width="924" height="22" fill="#7a4630"/>
      <path d="M95 0v28M60 28h70M60 28v22M130 28v22M95 28v62" stroke="#e0a92e" stroke-width="6" fill="none"/>${[[60, 72], [130, 72], [95, 118]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="26" fill="#e0a92e"/><path d="M${x + 11} ${y - 23.5}a26 26 0 0 1-11 49.5a34 34 0 0 0 11-49.5z" fill="#a8741a"/><path d="M${x - 14} ${y - 4}c1-6 5-10 10-12" stroke="#ffe7a6" stroke-width="5" stroke-linecap="round" fill="none"/>`).join('')}
      <g class="slim"><ellipse cx="435" cy="414" rx="74" ry="9" fill="#0006"/><ellipse cx="765" cy="414" rx="74" ry="9" fill="#0006"/>${pc('king', 0, 355, 232, 2.5)}${pc('king', 1, 685, 232, 2.5)}</g><g class="big"><ellipse cx="172" cy="414" rx="82" ry="10" fill="#0006"/><ellipse cx="1030" cy="414" rx="82" ry="10" fill="#0006"/>${pc('king', 0, 82, 212, 2.9)}${pc('king', 1, 938, 212, 2.9)}</g></svg>`.replace(/(\d\.\d)00/g, '$1');
  }
  $('setup').addEventListener('change', () => { $('sidebox').hidden = new FormData($('setup')).get('foe') === 'human'; });
  $('setup').addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target); start({ foe: f.get('foe'), side: f.get('side') ?? 0, window: f.get('window') }); });
  $('turnpic').innerHTML = [['One play', 'Use a piece card from your hand: put it on the board, or call in its favour.'], ['One move', 'Move one of your pieces on the board. Plays and moves can come in any order.'], ['One buy', 'Then go shopping. After that, discard everything and draw five.']].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');

  matchMedia('(max-width: 639px)').addEventListener('change', () => $('scene').firstElementChild?.setAttribute('preserveAspectRatio', 'xMidYMax ' + (innerWidth < 640 ? 'slice' : 'meet')));
  function boot(d) {
    if (!d || !d.S) try { d = JSON.parse(localStorage.getItem(SAVE) || 'null'); } catch (e) { d = null; }
    if (d && d.S && d.S.v === 1) { S = d.S; opts = d.opts; hush = !!d.hush; } muteLabel(); front();
    if (S && S.winner === null) { show(true); if (two()) curtain(); else begin(); } else show(false);
  }
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ S, opts, hush })); if (hot?.ready) hot.ready(boot); else boot(hot?.data);
  window.TBK_UI = { get S() { return S; }, set S(v) { S = v; sel = null; picks = []; undo = []; render(); }, start, render };
}
