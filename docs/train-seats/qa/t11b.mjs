import { launch, phone, open, QA, sleep } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); await open(page, '&car=standard');
const geo = () => page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return [e.getAttribute('aria-label'), Math.round(r.top), Math.round(r.bottom)]; });
let hiddenFwd = [], hiddenBack = [];
for (let i = 0; i < 70; i++) { await page.keyboard.press('Tab'); await sleep(40); const g = await geo(); if (g[2] > 776 || g[1] < 108) hiddenFwd.push(g.join(':')); }
console.log('forward tab: seats under footer (bottom>776) or under legend (top<108):', hiddenFwd.slice(0, 8));
await page.screenshot({ path: `${QA}/shots/82-focus-fwd.png` });
for (let i = 0; i < 40; i++) { await page.keyboard.press('Shift+Tab'); await sleep(40); const g = await geo(); if (g[2] > 776 || g[1] < 108) hiddenBack.push(g.join(':')); }
console.log('backward tab hidden:', hiddenBack.slice(0, 8));
await page.screenshot({ path: `${QA}/shots/83-focus-back.png` });
await b.close();
