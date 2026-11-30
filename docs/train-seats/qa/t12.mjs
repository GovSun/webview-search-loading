import { launch, phone, open, QA, state, footerText, tapSeat, sleep } from './lib.mjs';
let b; try { b = await launch('webkit'); } catch (e) { console.log('WEBKIT LAUNCH FAIL', e.message.slice(0, 300)); process.exit(0); }
const { page } = await phone(b);
await open(page, '&car=lux');
console.log('webkit ua', await page.evaluate(() => navigator.userAgent.slice(0, 90)));
console.log(JSON.stringify((await state(page))).slice(0, 120));
await page.screenshot({ path: QA + '/shots/90-webkit-lux.png' });
for (const n of [6, 5, 1]) { await tapSeat(page, n); await sleep(500); }
console.log('webkit sel', (await state(page)).selected, (await footerText(page)).text);
// limit
for (const n of [2,3,4]) { await tapSeat(page, n); await sleep(300); }
console.log('after 6 taps', (await state(page)).selected);
await page.screenshot({ path: QA + '/shots/91-webkit-limit.png' });
// scroll measurements via mouse wheel not available on touch; use scrollTop
await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = 200; }); await sleep(500);
console.log('webkit scrolled: hint', await page.evaluate(() => getComputedStyle(document.querySelector('[class*=hint]')).opacity), 'stuck', await page.evaluate(() => getComputedStyle(document.querySelector('[role=list]'), '::after').opacity));
await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); s.scrollTop = s.scrollHeight; }); await sleep(500);
await page.screenshot({ path: QA + '/shots/92-webkit-end.png' });
console.log(await page.evaluate(() => { const items = [...document.querySelectorAll('[data-seat]')]; const f = [...document.querySelectorAll('button')].find(b=>/Продолжить/.test(b.textContent)); let fo=f; while(getComputedStyle(fo).position!=='absolute') fo=fo.parentElement; return { lastSeatBottom: Math.max(...items.map(e=>e.getBoundingClientRect().bottom)), footerTop: fo.getBoundingClientRect().top, schemeBottom: document.querySelector('[data-car]').getBoundingClientRect().bottom }; }));
// booking taken
const p2 = (await phone(b)).page; await open(p2, '&car=standard&booking=taken&ms=500');
for (const n of [5, 6]) await tapSeat(p2, n);
const bb = await p2.getByRole('button', { name: /Продолжить/ }).boundingBox(); await p2.touchscreen.tap(bb.x+bb.width/2, bb.y+bb.height/2); await sleep(1300);
console.log('webkit taken ->', (await state(p2)).selected, (await footerText(p2)).text, await p2.evaluate(() => [...document.querySelectorAll('[class*=_snackbar_]')].map(e => e.textContent)));
await p2.screenshot({ path: QA + '/shots/93-webkit-taken.png' });
// sheet
const note = (await phone(b)).page; await open(note, '&car=standard');
const nb = await note.getByRole('button', { name: /Невозвратный/ }).boundingBox(); await note.touchscreen.tap(nb.x+nb.width/2, nb.y+nb.height/2); await sleep(900);
await note.screenshot({ path: QA + '/shots/94-webkit-sheet.png' });
console.log('webkit sheet open', await note.getByRole('button', { name: 'Понятно' }).count());
console.log('LOGS', page.logs, p2.logs, note.logs);
await b.close();
