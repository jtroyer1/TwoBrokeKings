// Clicks through whole games on the real page, as a person would. Needs Playwright. node tests/screen.js [turns] [width] [window] [level] [table] [people]
// people is one figure a seat, 1 for a person and 0 for the computer: 1000 is White alone, 1111 is four round one screen.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const [turns = 25, width = 1280, win = 'random', level = 'medium', table = 'small', people = '1000'] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({ viewport: { width: +width, height: 820 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(5000);
  await p.addInitScript(() => { const t = window.setTimeout; window.setTimeout = (f, ms, ...a) => t(f, Math.min(ms || 0, 4), ...a); });
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  for (const [k, v] of Object.entries({ table, ...Object.fromEntries([...people].map((c, i) => ['seat' + i, c])) })) await p.evaluate(([k, v]) => document.querySelector(`input[name=${k}][value="${v}"]`).click(), [k, v]);
  if (await p.isVisible('#levels')) await p.check(`input[name=level][value=${level}]`, { force: true }); await p.check(`input[name=window][value=${win}]`, { force: true }); await p.click('#start');
  const r = await p.evaluate(async turns => {
    const sleep = ms => new Promise(r => setTimeout(r, ms)), $$ = s => [...document.querySelectorAll(s)], pick = a => a[Math.floor(Math.random() * a.length)], T = TBK, seen = {}; let done = 0, games = 0, idle = 0, clicks = 0, undos = 0, watched = 0;
    const act = a => { const e = document.querySelector(`dialog[open] [data-act="${a}"]:not(:disabled), #acts [data-act="${a}"]:not(:disabled)`); if (e) { e.click(); clicks++; } return !!e; };
    const stop = Date.now() + 40000;      // turns, or 40 seconds, whichever comes first
    while (done < turns && Date.now() < stop) {
      const S = TBK_UI.S, key = JSON.stringify([S.n, S.turn, S.log.length, S.phase, S.ask, S.hand]); idle = key === window.k0 ? idle + 1 : 0; window.k0 = key; if (idle > 700) return { stuck: document.getElementById('prompt').textContent, S: key };
      if (document.querySelector('#curtain[open]')) { act('ready'); continue; }
      if (document.querySelector('#over[open]') && S.winner === null) { seen['went bankrupt'] = (seen['went bankrupt'] || 0) + 1; act('shut'); continue; }
      if (document.querySelector('#over[open]')) { games++; seen['won by ' + S.how] = (seen['won by ' + S.how] || 0) + 1; act('rematch'); continue; }
      if (/thinking/.test(document.getElementById('prompt').textContent)) { if (Math.random() < .02) act('skip'); if (S.out.length && ![...S.P.keys()].some(k => !S.out.includes(k) && TBK_UI.people[k])) watched++; await sleep(1); continue; }
      if (S.winner !== null) { act('over'); await sleep(1); continue; }
      if (S.ask) {
        seen[S.ask.k] = 1; const h = $$('#hand .tk:not(.off)'), shop = $$('#shop .tk.pick');
        if (S.ask.k === 'victim') act('rob');
        else if (shop.length) { pick(shop).click(); if (!act('choose')) act('shut'); }
        else { if (S.ask.k === 'bailiff') { for (let i = 0; i < 20 && !act('answer'); i++) pick($$('#hand .tk')).click(); } else { if (h.length) pick(h).click(); act('answer'); } }
      } else if (S.phase === 'act' && Math.random() < .86) {
        const roll = Math.random();
        if (roll < .45 && $$('#hand .tk').length) { pick($$('#hand .tk')).click(); const put = $$('.sq.put'); if (put.length && Math.random() < .5) { pick(put).click(); clicks++; } else act('favour'); }
        else if (roll < .52) { if (act('undo')) undos++; }
        else { pick($$('.sq')).click(); const to = $$('.sq.hit, .sq.can'); if (to.length) { pick(to).click(); clicks++; } }
      } else if (S.phase === 'act' && act('shop')) { /* gone shopping */ }
      else {
        const can = $$('#shop .tk:not(.no)').filter(e => T.canBuy(TBK_UI.S, e.dataset.shop)); if (can.length) { pick(can).click(); act('buy'); }
        const n0 = TBK_UI.S.turn + '/' + TBK_UI.S.n; act('end'); if (TBK_UI.S.turn + '/' + TBK_UI.S.n === n0) act('end'); done++;
      }
      if (clicks % 40 === 0) await sleep(1);
    }
    return { turns: done, games, clicks, undos, watched, seen, wide: document.documentElement.scrollWidth - innerWidth };
  }, +turns).catch(e => ({ crash: e.message }));
  const saved = await p.evaluate(() => !!localStorage.getItem('two-broke-kings')); await p.reload(); const back = await p.evaluate(() => !document.getElementById('table').hidden || TBK_UI.S.winner !== null);
  console.log(`${width}px ${win} ${level} ${table} ${people}`, JSON.stringify(r), 'saved', saved, 'resumes', back, errs.length ? 'ERRORS ' + errs.slice(0, 3) : 'no errors'); await b.close(); if (errs.length || r.stuck || r.crash || r.wide > 0) process.exit(1);
})();
