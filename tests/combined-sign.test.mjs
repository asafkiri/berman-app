import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime } from './receipt-scan-harness.mjs';

function selection() {
  const r = runtime();
  const products = Array.from({length: 5}, (_, i) => ({
    id: 'p'+i, name: 'מוצר '+i, barcode: '471110'+i, price: 10
  }));
  const promos = [
    {id:'a', name:'קבוצה א', productIds:['p0','p1','p2','p3'], start:'2027-01-01', end:'2027-01-31', pct:10, minQty:6},
    {id:'b', name:'קבוצה ב', productIds:['p0','p4'], start:'2027-01-01', end:'2027-01-21', pct:40, minQty:12}
  ];
  products[4].price = 12;
  r.context.catalog = {products, promos};
  r.run("products = catalog.products; promos = catalog.promos; todayStr = () => '2027-01-01'; drawSignCanvas = () => {}; startSignMaker();");
  r.click('sign-pick', 'a');
  assert.doesNotMatch(r.node('app').innerHTML, /sign-combine/);
  r.click('sign-pick', 'b');
  assert.match(r.node('app').innerHTML, /sign-combine/);
  return r;
}

test('איחוד בעורך בלבד, תמחור אחרי ההנחות, שמות גלויים וחזרה לשלטים נפרדים', () => {
  const r = selection();
  const before = JSON.stringify(r.context.catalog);
  r.click('sign-combine');
  assert.equal(r.run('signMaker.signs.length'), 1);
  r.run('const sign = signMaker.signs[0]');
  assert.equal(r.run('signProductsFor(sign).length'), 5);
  assert.equal(r.run('sign.validUntil'), '21.1.2027');
  assert.equal(r.run('sign.kind'), 'unit');
  for (const p of r.context.catalog.products) {
    assert.ok(r.node('app').innerHTML.includes(p.name));
    assert.ok(r.node('app').innerHTML.includes(p.barcode));
  }
  assert.doesNotMatch(r.node('app').innerHTML, /<details|data-kind="pct"/);
  assert.equal(r.run('signRecommend(sign).cost'), 9); // 10 × 90% > 12 × 60%
  r.click('sign-apply-rec', '0');
  assert.equal(r.run('sign.price'), '13.9');
  const target = {dataset:{role:'sign-kind', id:'0', kind:'bundle'}, closest: selector => selector === '[data-role]' ? target : null};
  r.events.get('app:click')({target});
  assert.equal(r.run('sign.price'), '');
  r.run("sign.qty='2'");
  r.click('sign-apply-rec','0');
  assert.equal(r.run('sign.price'), '26.9');
  assert.match(r.node('app').innerHTML, /data-sign-products/);
  r.run("signMaker.perPage = 1; sign.title = 'כותרת שנערכה'");
  r.click('sign-back');
  r.click('sign-next');
  assert.equal(r.run('signMaker.perPage'), 4);
  assert.equal(r.run('signMaker.signs.length'), 2);
  assert.ok(r.run('signMaker.signs.every(s => !s.combined && !s.price && !s.title.includes("שנערכה"))'));
  assert.equal(JSON.stringify(r.context.catalog), before);
  assert.equal(r.writes.length, 0);
});

test('תאריכים נפרדים, יום משותף אחד, עלות חסרה ומוצר חסר', () => {
  const r = selection();
  r.run("promos[0].end='2027-01-15'; promos[1].start='2027-01-16'");
  r.click('sign-combine');
  assert.equal(r.run('signMaker.step'), 'pick');
  assert.match(r.toasts.at(-1), /אין תאריך משותף/);
  r.run("promos[1].start='2027-01-15'; products[0].price=null");
  r.click('sign-combine');
  assert.equal(r.run('signMaker.signs[0].validUntil'), '15.1.2027');
  assert.ok(r.run('signMaker.signs[0].note.includes("15.1.2027")'));
  assert.equal(r.run('signRecommend(signMaker.signs[0])'), null);
  r.click('sign-back');
  r.run('products.pop()');
  r.click('sign-combine');
  assert.equal(r.run('signMaker.step'), 'pick');
  assert.match(r.toasts.at(-1), /חסר מוצר/);
});

test('ברקוד משותף, היסטוריית מחיר, מחיר קנייה קבוע והמלצות שונות לצרכן', () => {
  const r = selection();
  r.run("products[1].barcode=products[0].barcode; products[1].priceHistory=[{from:'2026-12-10',price:12},{from:'2027-02-01',price:99}]; promos[1].fixedPrice=9.65;promos[1].consumerPrice=16");
  r.click('sign-combine');
  r.run('const s=signMaker.signs[0]');
  assert.equal(r.run('signProductsFor(s).length'),5);
  assert.equal(r.run('combinedPrintedProducts(s.combined.items).length'),4);
  assert.equal(r.run('s.combined.groups[1].cost'),9.65);
  assert.equal(r.run('signRecommend(s).cost'),10.8);
  assert.equal(r.run('signRecommend(s).consumer'),0);
  r.click('sign-back');
  r.run("promos[0].consumerPrice=16; promos[0].fixedPrice=7; products[4].price=null; promos[0].name='מבצע ₪7'");
  r.click('sign-combine');
  assert.equal(r.run('signRecommend(signMaker.signs[0]).value'),16);
  assert.equal(r.run('signRecommend(signMaker.signs[0]).cost'),9.65);
  assert.doesNotMatch(r.run('signMaker.signs[0].title'),/₪/);
});
