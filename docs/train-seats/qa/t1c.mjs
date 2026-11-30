import { launch, phone, open, QA, state, footerText, tapSeat, sleep } from './lib.mjs';
const b = await launch(); const { page } = await phone(b);
await open(page, '&car=vipcoupe');
for (const n of [5,4,1,1,5,4,5,4]) { await tapSeat(page, n); await sleep(450); const f=await footerText(page); console.log('tap',n,(await state(page)).selected, f.text.split(' | ').slice(-2).join(' | ')); }
await page.screenshot({ path: `${QA}/shots/13-coupe.png` });
await b.close();
