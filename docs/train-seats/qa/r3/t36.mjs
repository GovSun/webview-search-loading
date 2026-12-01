import { launch, phone, open, QA, sleep } from '../lib.mjs';
const b = await launch();
for (const W of [360, 320]) { const { page } = await phone(b, { viewport: { width: W, height: 852 } }); await open(page, '&car=standard&debug=0'); await page.screenshot({ path: `${QA}/shots/r3/hint-${W}.png`, clip: { x: W - 110, y: 250, width: 110, height: 420 } }); await page.screenshot({ path: `${QA}/shots/r3/standard-${W}.png` }); await page.close(); }
await b.close();
