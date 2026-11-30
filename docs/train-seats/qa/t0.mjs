import { launch, phone, open, QA, state, footerText } from './lib.mjs';
const b = await launch(); const { page } = await phone(b);
await open(page);
await page.screenshot({ path: QA + '/shots/00-standard.png' });
console.log(await state(page)); console.log(await footerText(page)); console.log(page.logs);
await b.close();
