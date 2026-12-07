import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime, fixture } from './receipt-scan-harness.mjs';

// v118: מחיר לקוח עם היסטוריה. מחיר מתאריך כותב רק priceHistory על המוצר;
// product.price (המחיר שהקליטה משווה אליו את התעודה) אינו משתנה.
// v190: עד 189 הבדיקות כאן עברו דרך "אמץ" במרכזת (adoptInvoicePrice, בתוך "פירוט לפי מוצר"), שירד לבקשת בעל
// העסק עם הפירוט. אותו מחיר מתאריך נשמר מכרטיס המוצר ("מחיר בחשבונית" + "בתוקף מ" → saveProd), באותה רשומה
// מתוארכת (price-entry) — והבדיקות עוברות עכשיו דרכו. (הכרטיס עצמו — tests/product-price-editor.test.mjs.)
const { products } = fixture();
const product = code => products.find(p => p.code === String(code));

function card(rt, p, price, from) {
  for (const id of ['prod_barcode', 'prod_code', 'prod_name', 'prod_price', 'prod_invoicePrice']) rt.node(id).setCustomValidity = () => {};
  rt.run(`priceEditId = null; openProdModal(products.find(x => x.id === '${p.id}'), false, '')`);
  rt.node('prod_invoicePrice').value = String(price); rt.node('prod_priceFrom').value = from;
  return rt.run('saveProd(false)');
}
const priceWrites = rt => rt.writes.filter(w => w.op === 'price-entry' || (w.priceEntry && /products/.test(String(w.path))));

test('v118 — מחיר מתאריך (מכרטיס המוצר): רשומת היסטוריה בלבד, product.price נשאר', async () => {
  const rt = runtime();
  const p = product('1220');
  rt.run(`receipts = []; returns = [];`);
  await card(rt, p, 12, '2026-09-01');
  const ws = priceWrites(rt);
  assert.equal(ws.length, 1);
  const w = ws[0];
  // v124: רשומה מתוארכת אחת שממוזגת בטרנזקציה לתוך המוצר בענן — לא מערך מוכן מראש
  assert.equal(w.path[w.path.length - 1], p.id);
  assert.ok(!w.data || !('priceHistory' in w.data || 'price' in w.data), 'בלי מערך היסטוריה ובלי product.price בשדות');
  assert.equal(w.priceEntry.from, '2026-09-01');
  assert.equal(w.priceEntry.price, 12);
  assert.equal(w.priceEntry.source.method, 'editor');
  assert.equal(rt.run(`products.find(x => x.id === '${p.id}').priceHistory.length`), 1);
  assert.equal(rt.run(`products.find(x => x.id === '${p.id}').price`), p.price, 'product.price untouched');
  assert.equal(rt.run(`priceAt(products.find(x => x.id === '${p.id}'), '2026-08-31')`), p.price, 'August keeps the old price');
  assert.equal(rt.run(`priceAt(products.find(x => x.id === '${p.id}'), '2026-09-15')`), 12);
});

// v155: מחיר מתאריך מוקדם יותר ממשיך עד היום — רשומה מאוחרת (ספטמבר) נדרסת, והמחיר שנשמר הוא גם המחיר הנוכחי
test('v118/v155 — שמירה חוזרת לאותו תאריך דורסת; תאריך מוקדם יותר ממשיך עד היום ודורס את המאוחר', async () => {
  const rt = runtime();
  const p = product('3604');
  rt.run(`receipts = []; returns = [];`);
  await card(rt, p, 9.5, '2026-09-01');
  await card(rt, p, 9.55, '2026-09-01');
  assert.equal(rt.run(`products.find(x => x.id === '${p.id}').priceHistory.length`), 1);
  assert.equal(rt.run(`priceAt(products.find(x => x.id === '${p.id}'), '2026-09-10')`), 9.55);
  await card(rt, p, 9.4, '2026-08-01');
  assert.equal(rt.run(`products.find(x => x.id === '${p.id}').priceHistory.map(h => h.from + ':' + h.price).join(',')`), '2026-08-01:9.4');
  assert.equal(rt.run(`priceAt(products.find(x => x.id === '${p.id}'), '2026-08-20')`), 9.4);
  assert.equal(rt.run(`priceAt(products.find(x => x.id === '${p.id}'), '2026-09-10')`), 9.4, 'ספטמבר הולך אחרי המחיר מאוגוסט');
  assert.equal(rt.run(`productPriceNow(products.find(x => x.id === '${p.id}'))`), 9.4, 'המחיר הנוכחי הוא המחיר שנשמר');
  assert.equal(rt.run(`priceAt(products.find(x => x.id === '${p.id}'), '2026-07-20')`), p.price);
});

test('v119/v190 — rangeMonthKey: חודש שלם מתחילתו; טווח חלקי אינו חודש. "סה״כ החשבונית" ו"אמץ" כבר אינם', () => {
  const rt = runtime();
  rt.run(`receipts = []; returns = [];`);
  assert.equal(rt.run(`rangeMonthKey('2026-09-01', '2026-09-30')`), '2026-09');
  assert.equal(rt.run(`rangeMonthKey('2026-09-02', '2026-09-30')`), '', 'a partial month has no invoice');
  assert.equal(rt.run(`rangeMonthKey('2026-09-01', '2026-10-31')`), '', 'two months are not one month');
  for (const fn of ['compareSupplierStatement', 'supplierStatementVerifyHtml', 'loadMonthInvoice', 'saveMonthInvoice', 'adoptInvoicePrice', 'invoiceAdoptMonths'])
    assert.equal(rt.run(`typeof ${fn}`), 'undefined', fn);
  assert.equal(rt.run(`typeof monthInvoice`), 'undefined', 'monthInvoice');
});
