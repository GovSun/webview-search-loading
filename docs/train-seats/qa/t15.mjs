import { launch, pw, open, QA, sleep, BASE } from './lib.mjs';
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
const logs = []; page.on('console', m => ['error','warning'].includes(m.type()) && logs.push(m.text())); page.on('pageerror', e => logs.push('pageerror '+e.message));
await page.goto(BASE + '&car=standard', { waitUntil: 'networkidle' }); await sleep(900);
await page.screenshot({ path: QA + '/shots/95-desktop.png' });
const fr = await page.evaluate(() => { const s = document.querySelector('[data-scroller]'); const r = s.getBoundingClientRect(); const f = [...document.querySelectorAll('button')].find(b => /Продолжить/.test(b.textContent)); let fo=f; while(getComputedStyle(fo).position!=='absolute') fo=fo.parentElement; return { scroller: [r.x, r.y, r.width, r.height], footer: fo.getBoundingClientRect().toJSON() , statusBar: document.body.innerText.slice(0,40)}; });
console.log(fr);
// hover state on seat & wheel scroll
const s7 = await page.locator('[data-seat="7"]').boundingBox();
await page.mouse.move(s7.x+20, s7.y+20); await sleep(300);
console.log('hover seat bg', await page.evaluate(() => getComputedStyle(document.querySelector('[data-seat="7"] svg')).color), 'cursor', await page.evaluate(() => getComputedStyle(document.querySelector('[data-seat="9"]')).cursor));
await page.mouse.wheel(0, 500); await sleep(600);
console.log('wheel scrollTop', await page.evaluate(() => document.querySelector('[data-scroller]').scrollTop));
// mouse drag over seat (mouse pan) should not toggle? mouse down on seat, move 30, up
const s8 = await page.locator('[data-seat="8"]').boundingBox();
const before = await page.evaluate(() => [...document.querySelectorAll('[data-state=selected]')].length);
await page.mouse.move(s8.x+20, s8.y+20); await page.mouse.down(); await page.mouse.move(s8.x+20, s8.y+60, {steps:5}); await page.mouse.up(); await sleep(300);
console.log('mouse drag seat toggles?', before, '->', await page.evaluate(() => [...document.querySelectorAll('[data-state=selected]')].length));
console.log(logs);
await b.close();
