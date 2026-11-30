import { launch, phone, open, sleep } from './lib.mjs';
const b = await launch(); const { page } = await phone(b);
for (const car of ['standard','vipcoupe']) {
await open(page, '&scenario=loading&car='+car);
console.log(car, await page.evaluate(() => { const g = document.querySelector('[aria-label="Загружаем схему вагона"]'); const gr = g.getBoundingClientRect(); const kids = [...g.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().width>=39 && e.getBoundingClientRect().width<=300 && e.children.length===0).slice(0,8).map(e=>{const r=e.getBoundingClientRect(); return [Math.round(r.x*10)/10, Math.round(r.y), Math.round(r.width), Math.round(r.height)]}); return { card: [gr.x, gr.y, gr.width, gr.height], kids, gridCss: getComputedStyle(g.firstElementChild).gridTemplateColumns + ' ' + getComputedStyle(g.firstElementChild).columnGap + ' ' + getComputedStyle(g.firstElementChild).width }; }));
}
await b.close();
