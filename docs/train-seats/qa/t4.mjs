import { launch, phone, open, QA, state, tapSeat, seatBox, sleep, cdp, touch, pan } from './lib.mjs';
const b = await launch(); const { page } = await phone(b); const c = await cdp(page);
await open(page, '&car=standard');
const sel = async () => (await state(page)).selected;
let bx = await seatBox(page, 7); const cx = bx.x+bx.width/2, cy = bx.y+bx.height/2;
// reset scroll
await page.evaluate(()=>document.querySelector('[data-scroller]').scrollTop=0); await sleep(200);
bx = await seatBox(page, 7);
let x = bx.x+bx.width/2, y = bx.y+bx.height/2;
const s0 = (await state(page)).scrollTop;
await pan(c, x, y, -200, 14); await sleep(600);
console.log('vertical pan from seat 7: sel', await sel(), 'scroll', s0, '->', (await state(page)).scrollTop);
await page.evaluate(()=>document.querySelector('[data-scroller]').scrollTop=0); await sleep(300);
bx = await seatBox(page, 7); x = bx.x+bx.width/2; y = bx.y+bx.height/2;
// slow pan 30px
await pan(c, x, y, 30, 6); await sleep(400);
console.log('30px pan: sel', await sel());
await page.evaluate(()=>document.querySelector('[data-scroller]').scrollTop=0); await sleep(300);
bx = await seatBox(page, 7); x = bx.x+bx.width/2; y = bx.y+bx.height/2;
// 5px wiggle tap
await touch(c,'touchStart',x,y); await touch(c,'touchMove',x+3,y+3); await touch(c,'touchMove',x+4,y+4); await sleep(60); await touch(c,'touchEnd'); await sleep(300);
console.log('tap with 5px move: sel', await sel());
await touch(c,'touchStart',x,y); await touch(c,'touchMove',x+7,y+0); await sleep(60); await touch(c,'touchEnd'); await sleep(300);
console.log('tap with 7px move (should toggle back off): sel', await sel());
// 12px move
await touch(c,'touchStart',x,y); await touch(c,'touchMove',x+12,y); await sleep(60); await touch(c,'touchEnd'); await sleep(300);
console.log('12px move (no toggle): sel', await sel());
// long press 800ms
await touch(c,'touchStart',x,y); await sleep(800); await touch(c,'touchEnd'); await sleep(300);
console.log('long press 800ms: sel', await sel(), '(selection/callout?)');
console.log('text selected:', await page.evaluate(()=>String(getSelection())));
// horizontal drag from seat
await touch(c,'touchStart',x,y); for(let i=1;i<=8;i++){await touch(c,'touchMove',x-i*10,y);await sleep(16);} await touch(c,'touchEnd'); await sleep(300);
console.log('horizontal drag: sel', await sel(), 'scrollLeft', await page.evaluate(()=>document.querySelector('[data-scroller]').scrollLeft));
// tap on tables / gaps between seats
await page.evaluate(()=>document.querySelector('[data-scroller]').scrollTop=0); await sleep(300);
// finger lifted outside the seat after tiny movement -> pointerleave?
// rapid double tap on same seat
bx = await seatBox(page, 8); x = bx.x+bx.width/2; y = bx.y+bx.height/2;
await page.touchscreen.tap(x,y); await page.touchscreen.tap(x,y); await sleep(300);
console.log('double tap seat 8 (select+deselect expected): sel', await sel());
// mouse click on desktop-like
await page.mouse.click(x,y); await sleep(300); console.log('mouse click 8: ', await sel());
// keyboard
await page.locator('[data-seat="3"]').focus(); await page.keyboard.press('Enter'); await sleep(200); console.log('Enter on 3', await sel());
await page.keyboard.press('Space'); await sleep(200); console.log('Space on 3', await sel());
console.log(page.logs); await b.close();
