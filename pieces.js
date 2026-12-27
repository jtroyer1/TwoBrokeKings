// The piece drawings. Each is a turned pedestal with its own head, on a 64 x 72 grid, lit from the upper left.
// b: body colour, d: shadow side, l: lit edge, k: outline and features, m: brass. The colours come from CSS, per side.
var TBK_ART = (() => {
  // Shared parts
  const foot = '<path class="b" d="M12 67c0-5 3-8 8-9h24c5 1 8 4 8 9z"/><path class="d" d="M38 58h6c5 1 8 4 8 9H36c3-3 3-6 2-9z"/><path class="k0" d="M12 67c0-5 3-8 8-9h24c5 1 8 4 8 9z"/>';
  const skirt = (w = 9, top = 34) => `<path class="b" d="M${32 - w} ${top}c1 11-2 18-7 24h${2 * w + 14}c-5-6-8-13-7-24z"/><path class="d" d="M${33 + w * .3} ${top}c2 10 2 18-1 24h${w * .7 + 7}c-5-6-8-13-7-24z"/><path class="k0" d="M${32 - w} ${top}c1 11-2 18-7 24h${2 * w + 14}c-5-6-8-13-7-24z"/>`;
  const collar = (yy = 34, w = 13) => `<rect class="m" x="${32 - w}" y="${yy - 3}" width="${2 * w}" height="6" rx="3"/><rect class="k0" x="${32 - w}" y="${yy - 3}" width="${2 * w}" height="6" rx="3"/>`;
  const p = (c, d) => `<path class="${c}" d="${d}"/>`, o = (c, x, y, r) => `<circle class="${c}" cx="${x}" cy="${y}" r="${r}"/>`;
  const solid = (d, shade = '') => p('b', d) + (shade ? p('d', shade) : '') + p('k0', d);          // a filled shape, its shadow, its outline
  const ball = (x, y, r) => o('b', x, y, r) + p('d', `M${x + r * .35} ${y - r * .94}a${r} ${r} 0 0 1 ${-r * .35} ${r * 1.94}a${r * 1.3} ${r * 1.3} 0 0 0 ${r * .35} ${-r * 1.94}z`) + o('k0', x, y, r);
  const brass = d => p('m', d) + p('k0', d);
  const eye = (x, y, r = 1.7) => o('k', x, y, r), line = d => p('k1', d), lit = d => p('l', d);
  const HORSE = 'M20 40c-1-7 3-12 8-16-3 1-7 4-10 4-3 0-5-3-4-6 2-6 8-8 11-13l1-6 5 4c10 1 16 9 15 20 0 5-2 9-1 13z';
  const horseShade = 'M34 8c9 2 13 10 12 19 0 5-2 9-1 13h-8c3-8 5-22-3-32z';
  const MITRE = 'M32 3c7 6 12 13 12 20 0 6-4 9-12 9s-12-3-12-9C20 16 25 9 32 3z', mitreShade = 'M35 6c5 5 9 11 9 17 0 6-4 9-11 9 5-7 6-17 2-26z';
  const TOWER = 'M19 33V11h7v5h4v-5h5v5h4v-5h7v22z', towerShade = 'M39 33V16h1v-5h6v22z';
  const QCROWN = 'M18 31 14 11l8 8 4-12 6 11 6-11 4 12 8-8-4 20z', qShade = 'M38 31c2-6 1-15 0-24l4 12 8-8-4 20z';

  const pieces = {
    king: foot + skirt(10, 36) + collar(36, 14) + solid('M18 33c-3-6-4-11-1-14 4-3 9-1 15 5 6-6 11-8 15-5 3 3 2 8-1 14z', 'M37 33c4-5 5-10 4-15 3-1 5 0 6 1 3 3 2 8-1 14z') + brass('M29 20v-6h-6V8h6V2h6v6h6v6h-6v6z') + lit('M20 22c2-1 5 0 7 2'),
    pawn: foot + skirt(7, 36) + collar(36, 10) + ball(32, 23, 10) + lit('M25 21c1-3 3-5 5-5'),
    knight: foot + skirt(11, 42) + solid(HORSE, horseShade) + collar(42, 14) + eye(26, 18) + line('M17 24l3 1M37 14c4 3 5 9 4 15') + lit('M20 21c2-3 5-4 7-7'),
    bishop: foot + skirt(8, 35) + solid(MITRE, mitreShade) + collar(35, 12) + line('M36 11 29 20') + ball(32, 4, 2.6) + lit('M24 22c0-4 2-7 4-10'),
    rook: foot + skirt(11, 34) + solid(TOWER, towerShade) + collar(35, 15) + p('k', 'M29.5 32v-6c0-4 5-4 5 0v6z') + lit('M22 14v15'),
    queen: foot + skirt(9, 34) + solid(QCROWN, qShade) + collar(34, 14) + [[14, 10], [26, 6], [38, 6], [50, 10]].map(([a, b]) => o('m', a, b, 3) + o('k0', a, b, 3)).join('') + lit('M19 18l3 10'),

    grasshopper: foot + p('k2', 'M22 56 14 34l9 10M42 55l9-26-10 15') + solid('M14 44c2-8 9-13 18-15 6-1 9-7 14-8 5 0 7 5 5 9-4 9-13 17-25 19-7 1-12-1-12-5z', 'M20 48c14-1 24-8 29-24 3 1 3 4 2 6-4 9-13 17-25 19-3 0-5 0-6-1z') + line('M46 21c-2-8-8-13-15-14M49 22c2-7 1-12-3-17M24 45c6-2 10-5 13-10') + eye(46, 26, 2),
    vizier: foot + skirt(9, 38) + solid('M22 24h20v8c0 6-4 10-10 10s-10-4-10-10z', 'M36 24h6v8c0 6-4 10-9 10 3-5 4-11 3-18z') + solid('M17 22C16 12 23 6 32 6s16 6 15 16c-3 4-27 4-30 0z', 'M38 7c6 3 9 8 9 15-1 2-6 3-11 3 4-6 4-12 2-18z') + line('M18 19c8 1 18-3 24-10M23 24c8 0 15-3 21-8') + brass('M32 1l4 6-4 6-4-6z') + eye(27, 30, 1.5) + eye(37, 30, 1.5) + p('k', 'M27 36c2-2 8-2 10 0l-5 9z'),
    rookie: foot + skirt(9, 40) + solid('M22 40V23h5v4h3v-4h4v4h3v-4h5v17z', 'M37 40V27h1v-4h4v17z') + collar(41, 12) + eye(28, 33, 1.5) + eye(36, 33, 1.5) + line('M30 37h4') + brass('M20 21c1-7 5-10 11-10 7 0 10 4 11 9l9 1c1 2 0 3-2 3-10-1-20-1-29-3z'),
    drummer: foot + solid('M19 35h26l-2 22H21z', 'M38 35h7l-2 22h-7z') + line('M20 40l6 12 6-12 6 12 6-12') + brass('M17 33h30v5H17zM19 54h26v4H19z') + ball(32, 21, 9) + solid('M22 17V5h20v12z', 'M36 5h6v12h-6z') + brass('M20 15h24v4H20z') + p('k2', 'M10 24 26 34M54 24 38 34') + o('m', 10, 24, 2.5) + o('m', 54, 24, 2.5) + eye(29, 23, 1.4) + eye(36, 23, 1.4),
    draughtsman: foot + [50, 39, 28].map(v => solid(`M12 ${v}v6c0 4 9 7 20 7s20-3 20-7v-6z`, `M38 ${v + 6}v6c8-1 14-3 14-6v-6z`) + `<ellipse class="b" cx="32" cy="${v}" rx="20" ry="7"/><ellipse class="k0" cx="32" cy="${v}" rx="20" ry="7"/>`).join('') + '<ellipse class="k1" cx="32" cy="28" rx="13" ry="4"/>' + brass('M45 3l5 4-18 21-6 2 1-6z'),
    pawnbroker: foot + skirt(8, 42) + collar(42, 12) + p('k2', 'M32 41V8M18 14h28M18 14v5M46 14v5') + [[18, 25], [46, 25], [32, 34]].map(([a, b]) => o('m', a, b, 7.5) + p('md', `M${a + 3} ${b - 6.8}a7.5 7.5 0 0 1-3 14.3a10 10 0 0 0 3-14.3z`) + o('k0', a, b, 7.5) + lit(`M${a - 4} ${b - 1}c0-2 1-3 3-4`)).join('') + o('b', 32, 8, 3.5) + o('k0', 32, 8, 3.5),
    bailiff: foot + skirt(12, 38) + ball(32, 27, 10) + solid('M20 20V4h24v16z', 'M37 4h7v16h-8z') + brass('M20 13h24v5H20z') + p('b', 'M14 19h36v4H14z') + p('k0', 'M14 19h36v4H14z') + eye(28, 28, 1.5) + eye(36, 28, 1.5) + p('k', 'M25 34c3-3 11-3 14 0-3 2-11 2-14 0z') + solid('M36 42h16v12H36z') + line('M39 46h10M39 50h7'),
    cannon: foot + solid('M8 30 40 14c6-2 11 1 12 6 1 6-2 10-8 11L14 42z', 'M12 37 51 17c2 7-1 12-7 14L14 42z') + brass('M5 29l6-3 7 15-6 3z') + o('b', 34, 48, 13) + o('k0', 34, 48, 13) + line('M34 35v26M21 48h26M25 39l18 18M43 39 25 57') + o('m', 34, 48, 4) + o('k0', 34, 48, 4) + p('k2', 'M50 14c1-5 5-3 6-8') + p('m', 'M56 1l2 4 4-1-3 4 3 3-4 0-2 4-2-4-4-1 4-2z'),
    jester: foot + skirt(9, 40) + solid('M23 28h18v5c0 5-4 9-9 9s-9-4-9-9z', 'M36 28h5v5c0 5-4 9-8 9 3-4 4-9 3-14z') + solid('M22 29C20 20 14 18 9 24 7 12 17 6 25 13c2-6 12-6 14 0 8-7 18-1 16 11-5-6-11-4-13 5z', 'M34 29c5-6 6-11 5-16 8-7 18-1 16 11-5-6-11-4-13 5z') + o('m', 9, 25, 3.5) + o('k0', 9, 25, 3.5) + o('m', 55, 25, 3.5) + o('k0', 55, 25, 3.5) + o('m', 32, 7, 3.5) + o('k0', 32, 7, 3.5) + eye(28.5, 33, 1.5) + eye(35.5, 33, 1.5) + line('M28 37c2 2 6 2 8 0'),
    camel: foot + solid('M14 58c2-8 1-14 3-20 2-7 8-8 11-2 2-7 10-7 12 0 3 1 5-2 5-8l0-9c-1-5 2-9 7-9 4 0 8 3 8 6 0 2-4 3-8 3 0 12 0 22-8 26l1 13h-7l-3-10H24l-3 10z', 'M44 45c4-6 6-14 5-26l3 0c0 12 0 22-8 26l1 13h-7l-3-10h-6c7 0 12-1 15-3z') + eye(52, 14, 1.4) + line('M57 17l3 0M20 40c3-2 5-2 8 0') + brass('M25 37h8v9h-8z'),
    elephant: foot + solid('M13 58V34c0-13 8-21 19-21 13 0 20 8 20 19v26H41V47H27v11z', 'M42 16c7 3 10 9 10 16v26H41V47h-5c6-8 9-19 6-31z') + solid('M20 26c-8-6-14 1-12 9 1 7 7 10 13 7 5-3 5-12-1-16z') + solid('M34 32c-3 8 0 16 4 23 2 4-3 7-5 3-6-8-9-17-6-27z') + p('l2', 'M38 36c1 6 6 9 11 7-4 4-11 3-14-3z') + p('k0', 'M38 36c1 6 6 9 11 7-4 4-11 3-14-3z') + eye(36, 26, 1.7) + brass('M26 13c2-6 14-6 16 1l-4 4H29z'),
    highwayman: foot + skirt(11, 40) + solid('M18 42c2-5 7-8 14-8s12 3 14 8l3 10H15z', 'M36 34c5 1 8 4 10 8l3 10h-9c0-7-1-13-4-18z') + ball(32, 26, 9) + p('k', 'M23 24h18v5c-3 2-6 1-9-1-3 2-6 3-9 1z') + o('l2', 28, 26, 1.4) + o('l2', 36, 26, 1.4) + solid('M9 19c6 1 9-1 13-6 5-5 15-5 20 0 4 5 7 7 13 6-3 5-12 7-23 7S12 24 9 19z', 'M36 10c3 0 5 1 6 3 4 5 7 7 13 6-3 5-10 6-17 7 2-5 1-11-2-16z') + brass('M38 11l7-9 2 9-5 5z'),
    landlady: foot + skirt(11, 38) + ball(32, 25, 10) + solid('M21 25c-3-8 2-16 11-16s14 8 11 16c-3-5-6-7-11-7s-8 2-11 7z', 'M36 10c7 2 9 9 7 15-2-4-5-6-8-7 2-2 2-5 1-8z') + ball(32, 7, 5) + eye(28, 26, 1.5) + eye(36, 26, 1.5) + line('M29 31h6M25 23l5 1M39 23l-5 1') + p('k0', 'M45 41a5 5 0 1 0 .1 0z') + brass('M44 49h3v13h-3zM47 55h4v3h-4zM47 59h4v3h-4z'),
    centaur: foot + solid('M10 58c1-9 3-17 11-18h10l1-12h12l1 14c2 5 1 10 0 16h-7l-2-9H24l-6 9z', 'M38 28h6l1 14c2 5 1 10 0 16h-7l-2-9h-4c6-5 7-13 6-21z') + ball(38, 18, 7) + p('k', 'M31 17c0-7 11-9 14-3-4 0-8 0-9 4z') + p('k2', 'M44 32l10-4M54 14c6 8 6 18 0 26M54 14 54 40') + line('M12 46c-5 2-6 7-4 11') + eye(41, 19, 1.3),
    archbishop: foot + skirt(11, 42) + solid(HORSE, horseShade) + solid('M34 1c6 4 10 9 9 15-5 3-12 1-15-4 0-4 2-8 6-11z', 'M36 3c5 4 8 8 7 13-2 1-4 1-6 1 2-5 2-9-1-14z') + collar(42, 14) + eye(25, 20) + brass('M34 5h3v3h3v3h-3v4h-3v-4h-3V8h3z') + lit('M19 23c1-2 3-3 5-5'),
    chancellor: foot + skirt(11, 42) + solid(HORSE, horseShade) + solid('M27 14V1h5v4h3V1h4v4h3V1h4v14z', 'M40 15V5h2V1h4v14z') + collar(42, 14) + eye(25, 21) + lit('M19 24c1-2 3-3 5-5') + line('M43 21c2 4 2 9 1 13'),
    amazon: foot + skirt(11, 42) + p('k2', 'M52 4v56') + brass('M52-2l5 9-5 7-5-7z') + ball(30, 25, 9) + solid('M19 26C16 12 24 5 32 6c9 1 12 9 10 19l-4 8c1-7-1-11-5-12-6 0-10 1-14 5z', 'M36 7c6 3 8 10 6 18l-4 8c1-7-1-10-3-11 3-4 3-10 1-15z') + solid('M23 9c4-8 14-10 22-4-3 1-5 3-7 6z') + collar(40, 13) + eye(27, 27, 1.5) + line('M25 32c2 1 3 1 5 0') + '<g transform="translate(2 0)">' + solid('M10 41c4 0 7-1 9-3 3 2 5 3 9 3 0 9-3 14-9 17-6-3-9-8-9-17z', 'M20 38c3 2 5 3 8 3 0 9-3 14-9 17 3-6 3-13 1-20z') + brass('M19 44l2 4 4 0-3 3 1 4-4-2-4 2 1-4-3-3 4 0z') + '</g>',
  };
  const piece = (t, side, size = 48, cls = '') => `<svg class="pc ${side === 'gh' ? side : 's' + side} ${cls}" viewBox="0 0 64 72" width="${size}" height="${Math.round(size * 1.125)}" aria-hidden="true">${pieces[t]}</svg>`;

  // Regalia, for the shelf and the cards
  const regalia = {
    Ring: '<circle class="r1" cx="32" cy="42" r="17"/><path class="r2" d="M32 6 44 16 38 27H26L20 16z"/><path class="r3" d="M20 16h24M32 6l-5 10 5 11 5-11z"/>',
    Orb: '<circle class="r2" cx="32" cy="42" r="19"/><path class="r1" d="M13 42c12 5 26 5 38 0M32 23c-2 12-2 26 0 38"/><path class="r4" d="M29 23v-6h-6v-5h6V5h6v7h6v5h-6v6z"/>',
    Sceptre: '<path class="r1" d="M14 62 40 24"/><path class="r2" d="M44 4 56 14 50 28 36 26 34 12z"/><path class="r3" d="M34 12l22 2M44 4l-1 12-7 10M43 16l7 12"/><circle class="r4" cx="14" cy="62" r="5"/>',
    Sword: '<path class="r5" d="M50 4 54 8 28 46l-8-6z"/><path class="r1" d="M14 36l18 16M21 45 11 60"/><circle class="r2" cx="10" cy="61" r="5"/>',
    Crown: '<path class="r4" d="M8 54 5 20l13 14L32 10l14 24 13-14-3 34z"/><path class="r1" d="M9 55h46"/><circle class="r2" cx="32" cy="44" r="5"/><circle class="r2" cx="18" cy="46" r="3.5"/><circle class="r2" cx="46" cy="46" r="3.5"/>',
  };
  const jewel = (n, size = 40, cls = '') => `<svg class="jw ${cls}" viewBox="0 0 64 68" width="${size}" height="${size}" aria-hidden="true">${regalia[n]}</svg>`;
  return { pieces, piece, jewel, regalia };
})();
if (typeof module !== 'undefined') module.exports = TBK_ART;
