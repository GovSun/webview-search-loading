import { launch, phone, open, QA, tapSeat, sleep } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); await open(page, '&car=lux');
await tapSeat(page, 5); await tapSeat(page,6); await sleep(500);
console.log(await page.evaluate(() => { const f = [...document.querySelectorAll('button')].find(b => /Продолжить/.test(b.textContent)); let fo = f; while (getComputedStyle(fo).position !== 'absolute') fo = fo.parentElement; return fo.innerHTML.replace(/class="[^"]*"/g,'').slice(0, 1800); }));
// a11y tree of footer
console.log(JSON.stringify(await page.accessibility.snapshot({ root: await page.evaluateHandle(() => { const f = [...document.querySelectorAll('button')].find(b => /Продолжить/.test(b.textContent)); let fo = f; while (getComputedStyle(fo).position !== 'absolute') fo = fo.parentElement; return fo; }) })).slice(0, 800));
await b.close();
