import { launch, phone, open, QA, sleep } from './lib.mjs';
const b = await launch(); const { page } = await phone(b);
await open(page, '&car=standard');
const isOpen = () => page.evaluate(() => { const d = document.querySelector('[role=dialog]:not([aria-label=Debug])'); return d ? Math.round(d.getBoundingClientRect().top) : null; });
const note = page.getByRole('button', { name: /Невозвратный/ }); const nb = await note.boundingBox();
const tap = () => page.touchscreen.tap(nb.x+nb.width/2, nb.y+nb.height/2);
for (const d of [0, 150, 300, 450, 600, 900]) {
  await tap(); await sleep(900);
  const op = await isOpen();
  await page.keyboard.press('Escape'); await sleep(d);
  const mid = await isOpen();
  await tap(); await sleep(1000);
  console.log(`esc, wait ${d}ms (dialog top mid=${mid}), tap note -> open after 1s: top=${await isOpen()} (first open top=${op})`);
  if (await isOpen() != null) { await page.keyboard.press('Escape'); await sleep(1000); }
}
await b.close();
