import { launch, phone, open, QA, state, tapSeat, sleep, cdp, pan, touch } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); const c = await cdp(page);
await open(page, '&car=standard');
const dlg = () => page.evaluate(() => { const d = document.querySelector('[role=dialog]:not([aria-label=Debug])'); if(!d) return null; const r = d.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), modal: d.getAttribute('aria-modal'), label: d.getAttribute('aria-label')||d.getAttribute('aria-labelledby'), active: document.activeElement?.tagName+':'+document.activeElement?.textContent?.slice(0,20), text: d.innerText.replace(/\n+/g,' | ') }; });
const note = page.getByRole('button', { name: /Невозвратный/ });
const nb = await note.boundingBox();
await page.touchscreen.tap(nb.x+nb.width/2, nb.y+nb.height/2); await sleep(700);
console.log('open', await dlg());
await page.screenshot({ path: QA + '/shots/40-sheet.png' });
// scroll lock: pan on backdrop/ on sheet
const s0 = (await state(page)).scrollTop;
await pan(c, 200, 150, -200, 10); await sleep(300);
console.log('scroll under sheet after pan on backdrop:', s0, '->', (await state(page)).scrollTop, 'open?', !!(await dlg()));
// tab trap
const act = [];
for (let i=0;i<8;i++){ await page.keyboard.press('Tab'); act.push(await page.evaluate(()=>{const e=document.activeElement;return e.tagName+':'+(e.getAttribute('aria-label')||e.textContent||'').slice(0,18)+(e.closest('[role=dialog]')?'[in dlg]':'[OUT]');})); }
console.log('tab sequence', act);
// Escape
await page.keyboard.press('Escape'); await sleep(500);
console.log('after Esc', await dlg(), 'focus', await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')));
// reopen, close via Понятно
await page.touchscreen.tap(nb.x+nb.width/2, nb.y+nb.height/2); await sleep(700);
const ok = page.getByRole('button', { name: 'Понятно' }); const ob = await ok.boundingBox();
await page.touchscreen.tap(ob.x+ob.width/2, ob.y+ob.height/2); await sleep(600);
console.log('after Понятно', await dlg());
// reopen, backdrop tap
await page.touchscreen.tap(nb.x+nb.width/2, nb.y+nb.height/2); await sleep(700);
await page.touchscreen.tap(200, 120); await sleep(600);
console.log('after backdrop tap', await dlg());
// reopen, swipe down
await page.touchscreen.tap(nb.x+nb.width/2, nb.y+nb.height/2); await sleep(700);
const d = await dlg(); console.log('reopened', d && d.top);
await pan(c, 200, d.top + 30, 300, 14); await sleep(700);
console.log('after swipe down on header', await dlg());
await page.touchscreen.tap(nb.x+nb.width/2, nb.y+nb.height/2); await sleep(700);
const d2 = await dlg(); await pan(c, 200, d2.top + 250, 300, 14); await sleep(700);
console.log('after swipe down on content', await dlg());
await page.touchscreen.tap(nb.x+nb.width/2, nb.y+nb.height/2); await sleep(700);
await page.screenshot({ path: QA + '/shots/41-sheet-reopen.png' });
// seat tap through sheet backdrop must not select
await page.touchscreen.tap(250, 300); await sleep(600);
console.log('state after backdrop tap sel', (await state(page)).selected);
// backdrop tap while seat under it? try tap at coordinates of a seat
const note2 = await dlg(); console.log('sheet still?', !!note2);
console.log(page.logs); await b.close();
