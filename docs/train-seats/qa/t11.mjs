import { launch, phone, open, QA, state, sleep } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); await open(page, '&car=standard');
const labels = await page.evaluate(() => [...document.querySelectorAll('[data-seat]')].slice(0,6).map(e=>[e.getAttribute('aria-label'),e.getAttribute('aria-pressed'),e.getAttribute('aria-disabled'),e.tabIndex].join('|')));
console.log('first seats', labels);
console.log('occupied 9', await page.evaluate(()=>{const e=document.querySelector('[data-seat="9"]');return [e.getAttribute('aria-label'),e.getAttribute('aria-pressed'),e.getAttribute('aria-disabled')].join('|')}));
// tab order
const order = [];
for (let i=0;i<14;i++){ await page.keyboard.press('Tab'); order.push(await page.evaluate(()=>{const e=document.activeElement;return (e.getAttribute('aria-label')||e.textContent||e.tagName).slice(0,26)})); }
console.log('tab order', order.join(' → '));
// focus style on seat
for (let i=0;i<5;i++) await page.keyboard.press('Tab');
const f = await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); const a = getComputedStyle(e.querySelector('span')); return { label: e.getAttribute('aria-label'), outline: cs.outline, outlineOffset: cs.outlineOffset, boxShadow: cs.boxShadow, matchesFV: e.matches(':focus-visible') }; });
console.log('focused seat style', f);
await page.screenshot({ path: `${QA}/shots/80-focus-seat.png`, clip: { x: 0, y: 250, width: 393, height: 400 } });
// scrolling into view of focused seat under footer / appbar
for (let i=0;i<30;i++) await page.keyboard.press('Tab');
const geo = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { label: e.getAttribute('aria-label'), top: Math.round(r.top), bottom: Math.round(r.bottom), scroll: document.querySelector('[data-scroller]').scrollTop, footTop: 776, legendBottom: Math.round(document.querySelector('[role=list]').getBoundingClientRect().bottom) }; });
console.log('after 35 tabs', geo);
await page.screenshot({ path: `${QA}/shots/81-focus-deep.png` });
// Space/Enter on occupied
await page.locator('[data-seat="9"]').focus(); await page.keyboard.press('Enter'); await sleep(150);
console.log('Enter on occupied -> sel', (await state(page)).selected);
// live regions
console.log('aria-live regions', await page.evaluate(() => [...document.querySelectorAll('[aria-live],[role=status],[role=alert]')].map(e=>e.getAttribute('aria-live')||e.getAttribute('role')).join(',')));
// icon-only buttons labels
console.log('buttons without name', await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => !(b.getAttribute('aria-label')||b.textContent.trim())).length));
// body scroll lock/ meta viewport / user-scalable
console.log('viewport meta', await page.evaluate(() => document.querySelector('meta[name=viewport]')?.content));
console.log('user-select/touch-action on seat', await page.evaluate(() => { const cs = getComputedStyle(document.querySelector('[data-seat="7"]')); return [cs.userSelect, cs.touchAction, cs.webkitTapHighlightColor, cs.cursor].join(' | '); }));
// contrast of occupied number & hint & legend
console.log('contrast probes', await page.evaluate(() => { const g = (s) => { const e = document.querySelector(s); const cs = getComputedStyle(e); return cs.color; }; return { occupiedNum: getComputedStyle(document.querySelector('[data-seat="9"] span span')).color, occupiedChair: getComputedStyle(document.querySelector('[data-seat="9"] svg')).color, hint: getComputedStyle(document.querySelector('[class*=hintText]')).color }; }));
console.log(page.logs); await b.close();
