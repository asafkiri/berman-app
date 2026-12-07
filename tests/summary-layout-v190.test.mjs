// v190 — המרכזת החודשית לפי הצילום של בעל העסק.
// 7.12.2026, בעל העסק, עם שני צילומים של המרכזת וסימונים בכחול: "את הסגור חשבונית נובמבר תעלה למעלה שישב מתחת לתמונה
// להדפסה / את הסהכ החשבונית כדי להשוות תמחק לגמרי / וגם את הפירוט יומי / ואת הפירוט לפי מוצר תמחק לגמרי (מה שסימנתי לך
// בכחול)", ואחר כך: "אם לא יפגע תמשיך".
// מה השתנה (index.html: renderRangeResult, rangeProductMatrixHtml, rangeProductGridHtml, calcReceiptRange):
// - "סגור את <החודש> מול החשבונית" (monthCloseHtml) — מיד מתחת ל"תמונה להדפסה", לפני שורת הספירה (עד 189: בתחתית התוצאה).
// - נמחקו: "סה״כ החשבונית" (supplierStatementVerifyHtml / compareSupplierStatement — הסכום שהוקלד מול המערכת), "פירוט יומי"
//   (rangeDailyHtml), ו"פירוט לפי מוצר — כמו בחשבונית המפורטת" (rangeProductListHtml) עם "מחיר אחר בחשבונית? … אמץ" שבתוכו.
//   מה שהוקלד מהחשבונית עד 189 נשאר בענן (invoices) — רק לא נטען עוד. מחיר מתאריך — מכרטיס המוצר.
// - נשאר מה שלא סומן: שורת המקרא, הערת המבצע, והטבלה המלאה (סגורה) — ובטבלה הסימונים ("חסר N יח׳ שטרם זוכה" וכו')
//   עברו לשורת הקוד, כמו בתמונה להדפסה, כדי שלא ייחתכו יחד עם שם ארוך (עד 189 הם נקראו בשורה של הפירוט שנמחק).
//   שורה אחת: "חסר" לפני הערות ההחלפה (v141), והערות ארוכות נחתכות — במקום לנפח את השורה.
// - החישוב עצמו לא השתנה: אותם סכומים, אותה תמונה להדפסה, ושום כתיבה לענן.
// על נתוני ספטמבר 2026 (tests/month-2026-09.json) ואוקטובר 2026 עם שני ניירות (tests/ledger-2026-10.json — חוסר אחד פתוח).
// המסך עצמו בדפדפן — tests/table-print-browser.mjs ו-tests/month-close-browser.mjs.
// הרצה: TZ=Asia/Jerusalem node --test tests/summary-layout-v190.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const MONTH = JSON.parse(fs.readFileSync(new URL('./month-2026-09.json', import.meta.url), 'utf8')).collections;
const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const withId = o => Object.entries(o).map(([id, v]) => ({ id, ...v }));
const count = (text, part) => text.split(part).length - 1;
const FULL = 'טבלה מלאה — כל החודש בפריסה אחת';
const CLOSE_CARD = '<div class="mb-3 bg-white border-2 border-slate-200 rounded-xl p-3"><div class="font-black text-slate-800 text-sm"><i class="fa-solid fa-lock text-slate-500"></i> השווית את ';

// ספטמבר 2026, היום 5.10.2026 — אותה הכנה כמו ב-print-button-top-v186. calc — התאריכים בשדות ו"חשב סכום", כמו במסך.
function september() {
  const r = runtime({ data: { ...fixture(), products: withId(MONTH.products), promos: withId(MONTH.promos) } });
  r.context.testMonth = structuredClone({ receipts: withId(MONTH.receipts), returns: withId(MONTH.returns) });
  r.run(`receipts = testMonth.receipts; returns = testMonth.returns; todayStr = () => '2026-10-05'; db = null; ledgerInvalidate();`);
  return wire(r);
}
// אוקטובר 2026 עם ניירות 141 ו-142 (היום 5.11.2026): לחמניות 10 בשקית (1231) — 2 יח׳ שחויבו פעמיים ושטרם זוכו
function october() {
  const r = runtime({ data: { ...fixture(), products: L.products } });
  r.context.testL = { receipts: L.receipts.slice().reverse(), returns: L.returns.slice().reverse(), papers: [L.papers.p141, L.papers.p142] };
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '2026-11-05'; db = null; ledgerInvalidate();`);
  return wire(r);
}
function wire(r) {
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  r.settle = async () => { for (let i = 0; i < 8; i++) await new Promise(done => setImmediate(done)); };
  r.result = () => r.node('rcRangeResult').innerHTML;
  r.calc = (from, to) => { r.node('rcFrom').value = from; r.node('rcTo').value = to; r.click('rc-calc'); return r.result(); };
  return r;
}
// הכפתור "תמונה להדפסה" שבראש התוצאה: איפה הוא נגמר
function printButtonEnd(h) {
  const m = /^<button data-role="mtx-print" class="[^"]*">.*?<\/button>/.exec(h);
  return m ? m[0].length : -1;
}
// הכרטיס שמתחיל במקום at: עד ה-</div> שסוגר אותו (ספירת div פותחים וסוגרים)
function cardAt(h, at) {
  const re = /<\/?div\b[^>]*>/g; re.lastIndex = at; let depth = 0, m;
  while ((m = re.exec(h))) { depth += m[0][1] === '/' ? -1 : 1; if (!depth) return h.slice(at, re.lastIndex); }
  return '';
}

test('מתחת ל"תמונה להדפסה" — "סגור את ספטמבר 2026 מול החשבונית"; ואחריו שורת הספירה וכל השאר', () => {
  const r = september();
  const h = r.calc('2026-09-01', '2026-09-30');
  const end = printButtonEnd(h);
  assert.ok(end > 0, 'התוצאה עדיין מתחילה ב"תמונה להדפסה"');
  // מיד אחרי הכפתור: כרטיס הסגירה, כולו
  assert.ok(h.slice(end).startsWith(CLOSE_CARD + 'ספטמבר 2026 לחשבונית?</div>'), h.slice(end, end + 200));
  const card = cardAt(h, end);
  assert.match(card, /סגור את החודש — המאזן ימשיך מ-1\.10\.2026, והחודש הזה כבר לא יופיע בו\./);
  assert.match(card, /<button data-role="rc-month-close" data-day="2026-09-30" class="[^"]*"><i class="fa-solid fa-lock"><\/i> סגור את ספטמבר 2026 מול החשבונית<\/button><\/div>$/);
  // ומיד אחרי הכרטיס — שורת הספירה (עד 189 היא באה מיד אחרי הכפתור)
  assert.ok(h.slice(end + card.length).startsWith('<div class="text-[11px] font-bold text-slate-500 mb-2">24 תעודות קליטה · 11 תעודות החזרה · 25 מוצרים</div>'));
  // פעם אחת בלבד — כבר לא גם בתחתית
  assert.equal(count(h, 'data-role="rc-month-close"'), 1);
  assert.equal(count(h, 'השווית את ספטמבר 2026 לחשבונית?'), 1);
  const order = ['data-role="mtx-print"', 'data-role="rc-month-close"', '24 תעודות קליטה', 'צפוי בחשבונית ברמן', 'איך הגענו לסכום?', FULL, '<table'].map(x => h.indexOf(x));
  assert.ok(order.every(i => i >= 0) && order.every((x, i) => !i || order[i - 1] < x), 'הסדר: ' + order);
  // התוצאה נגמרת בטבלה המלאה, לא בכרטיס הסגירה
  assert.ok(h.endsWith('</table></div></div></details></div>'), h.slice(-80));
  // הרווח: הכרטיס יושב בין הכפתור (mb-3) לשורת הספירה — רווח מתחתיו, לא מעליו
  assert.ok(!/^<div class="mt-3 /.test(card));
  // לחיצה על הכפתור שבמקומו החדש — אותה שאלה של סגירת החודש
  r.run(`globalThis.__asked = []; showConfirm = (title, text) => __asked.push(title + ' | ' + text);`);
  const day = /data-role="rc-month-close" data-day="([^"]+)"/.exec(h)[1];
  const target = { dataset: { role: 'rc-month-close', day }, closest: sel => sel === '[data-role]' ? target : null };
  r.events.get('app:click')({ target });
  assert.deepEqual(r.j('__asked').map(x => x.split(' | ')[0]), ['לסגור את ספטמבר 2026?']);
  assert.deepEqual(r.writes, [], 'רק השאלה — הסגירה עצמה אחרי אישור, כמו קודם');
});

test('חודש שנסגר: הכרטיס הירוק "נסגר מול החשבונית ✓" באותו מקום, עם "פתח מחדש"', () => {
  const r = september();
  r.run(`ledgerClosedThrough = '2026-09-30'; ledgerInvalidate();`);
  const h = r.calc('2026-09-01', '2026-09-30');
  const end = printButtonEnd(h);
  assert.ok(h.slice(end).startsWith('<div class="mb-3 bg-emerald-50 border-2 border-emerald-200 rounded-xl p-3 text-emerald-900"><div class="font-black text-sm"><i class="fa-solid fa-lock"></i> ספטמבר 2026 נסגר מול החשבונית ✓</div>'), h.slice(end, end + 160));
  const card = cardAt(h, end);
  assert.match(card, /data-role="rc-month-reopen" data-day="2026-09-30"/);
  assert.ok(h.slice(end + card.length).startsWith('<div class="text-[11px] font-bold text-slate-500 mb-2">24 תעודות קליטה'));
  assert.equal(count(h, 'נסגר מול החשבונית ✓'), 1);
});

test('בלי כרטיס סגירה (טווח חלקי, החודש הנוכחי) — שורת הספירה מיד אחרי "תמונה להדפסה", כמו קודם', () => {
  const r = september();
  for (const [from, to] of [['2026-09-06', '2026-09-11'], ['2026-09-02', '2026-09-30']]) {
    const h = r.calc(from, to);
    const end = printButtonEnd(h);
    assert.ok(end > 0);
    assert.ok(h.slice(end).startsWith('<div class="text-[11px] font-bold text-slate-500 mb-2">'), from + '–' + to + ': ' + h.slice(end, end + 80));
    assert.ok(!h.includes('rc-month-close') && !h.includes('השווית את'), from + '–' + to);
  }
  // החודש הנוכחי (אוקטובר, היום 5.10) — עוד לא נגמר, אין מה לסגור
  const oct = r.calc('2026-10-01', '2026-10-31');
  assert.ok(!oct.includes('rc-month-close'));
  // חודש בלי תנועה: אין כפתור הדפסה — ואם יש מה לסגור, הכרטיס הוא הראשון
  const jan = r.calc('2026-01-01', '2026-01-31');
  assert.ok(!jan.includes('mtx-print'));
  assert.ok(jan.startsWith('<div class="text-[11px] font-bold text-slate-500 mb-2">0 תעודות קליטה') || jan.startsWith(CLOSE_CARD), jan.slice(0, 120));
});

test('נמחקו: "סה״כ החשבונית", "פירוט יומי" ו"פירוט לפי מוצר" (עם "אמץ")', () => {
  const r = september();
  const h = r.calc('2026-09-01', '2026-09-30');
  for (const gone of [
    // סה"כ החשבונית — ההשוואה לסכום שהוקלד, ושורת "כוללת הנחות בסך"
    'סה״כ החשבונית', 'rcSupplierInc', 'rcSupplierDisc', 'rcSupplierCompareResult', 'rc-supplier-compare', 'כוללת הנחות בסך',
    // פירוט יומי
    'פירוט יומי', 'עמוד הסיכום של החשבונית', 'fa-calendar-days',
    // פירוט לפי מוצר, ו"אמץ" שבתוכו
    'פירוט לפי מוצר', 'כמו בחשבונית המפורטת', 'fa-list-ul', 'לחיצה על פריט פותחת את הימים שלו', 'הימים של הפריט הזה בתקופה',
    'inv-adopt', 'inv-price-input', 'inv-from', 'מחיר אחר בחשבונית', '>אמץ<'
  ]) assert.ok(!h.includes(gone), gone);
  // הכרטיס הנפתח היחיד שנשאר — "טבלה מלאה"
  assert.equal(count(h, '<details'), 1);
  assert.ok(!h.includes('<details open'));
  for (const fn of ['rangeProductListHtml', 'rangeDailyHtml', 'rangeDiscountsTotal', 'supplierStatementVerifyHtml', 'compareSupplierStatement',
    'loadMonthInvoice', 'saveMonthInvoice', 'adoptInvoicePrice', 'invoiceAdoptMonths']) assert.equal(r.run('typeof ' + fn), 'undefined', fn);
  assert.equal(r.run('typeof monthInvoice'), 'undefined');
  // גם הלחיצות שלהם ירדו: לחיצה ישנה (דף שנשאר פתוח מ-189) לא עושה כלום
  assert.doesNotMatch(html, /role === 'rc-supplier-compare'|role === 'inv-adopt'/);
  r.click('rc-supplier-compare'); r.click('inv-adopt');
  assert.deepEqual([r.writes, r.toasts], [[], []]);
  // הנוסח שהפנה אליהם
  assert.ok(!h.includes('בטבלה לפי מוצר') && !h.includes('לפי מוצר'));
  const card = r.run('receiptsRangeHtml()');
  assert.match(card, /\(אספקות פחות החזרות, לפי המחיר שבתוקף בכל יום\) — להשוואה מול החשבונית</);
  assert.ok(!card.includes('ומשווה לחשבונית'));
});

test('נשאר מה שלא סומן: שורת המקרא, הערת המבצע, והטבלה המלאה — סגורה, ובלי כפתור', () => {
  const r = september();
  const h = r.calc('2026-09-01', '2026-09-30');
  const legend = '<div class="text-[11px] text-slate-400 font-bold">25 פריטים · 29 ימי תנועה · <i class="fa-solid fa-tag text-rose-500"></i> מבצע (במחיר המבצע) · <i class="fa-solid fa-arrow-right-arrow-left text-amber-600"></i> המחיר השתנה בתקופה</div>';
  const grid = r.run('rangeProductGridHtml(lastRangeData.matrix)');
  const part = r.run('rangeProductMatrixHtml(lastRangeData)');
  // החלק כולו: עטיפה פשוטה (בלי כרטיס, כותרת או הסבר), המקרא, הערת המבצע והטבלה המלאה
  assert.ok(part.startsWith('<div class="mt-3">' + legend + '<div class="text-[11px] text-rose-700/80 font-bold mt-2 bg-rose-50 rounded-lg px-2 py-1.5"><i class="fa-solid fa-tag"></i> שורות מוצרי המבצע מוצגות במחיר המבצע, כמו בחשבונית — סה״כ ₪635.52 פחות ממחיר הלקוח'), part.slice(0, 300));
  assert.ok(part.endsWith(grid + '</div>'));
  assert.equal(count(part, '<div class="pr-3">· '), 2, 'שתי שורות המבצע (1231, ברמן אקטיב)');
  assert.ok(h.includes(part), 'בתוצאה');
  // הטבלה המלאה: סגורה, בלי כפתור, 25 מוצרים ושתי שורות סיכום — כמו ב-189
  assert.match(grid, new RegExp('^<details class="mt-2 [^"]*"><summary class="[^"]*"><i class="fa-solid fa-table-cells text-slate-400"></i> ' + FULL + ' \\(גוללת לצדדים\\)</summary>'));
  assert.ok(!grid.includes('<button'));
  assert.equal(count(grid, '<tr'), 1 + 25 + 2);
  // בלי תנועה — בלי כלום (גם בלי המקרא)
  assert.equal(r.run('rangeProductMatrixHtml({ matrix: { days: [], list: [] } })'), '');
});

test('הטבלה המלאה: "חסר 2 יח׳ שטרם זוכה" בשורת הקוד — לא בסוף השם, שנחתך ברוחב העמודה', () => {
  const r = october();
  const h = r.calc('2026-10-01', '2026-10-31');
  assert.deepEqual(r.j('lastRangeData.matrix.list.filter(x => mtxOpenAfterSwaps(x)).map(x => [x.code, mtxOpenAfterSwaps(x)])'), [['1231', 2]]);
  const grid = r.run('rangeProductGridHtml(lastRangeData.matrix)');
  assert.ok(h.includes(grid));
  assert.ok(grid.includes('<div class="truncate max-w-[10rem]">לחמניות 10 בשקית</div><div class="text-[10px] text-slate-400 font-black truncate max-w-[10rem]">1231 <i class="fa-solid fa-tag text-rose-500" title="מוצר במבצע מרכזת — המחיר בשורה הוא מחיר המבצע, כמו בחשבונית"></i> <span class="text-[10px] font-black text-rose-600">חסר 2 יח׳ שטרם זוכה</span></div>'));
  // בשורת השם — רק השם, בכל השורות (שורת הקוד שמתחתיה — שורה אחת שנחתכת, כמו בתמונה: "חסר" לפני הערות ההחלפה)
  const names = [...grid.matchAll(/<th scope="row" [^>]*><div class="truncate max-w-\[10rem\]">(.*?)<\/div>/g)].map(m => m[1]);
  assert.equal(names.length, r.j('lastRangeData.matrix.list.length'));
  assert.ok(names.every(n => !/[<>]/.test(n)), 'בלי סימונים בתוך השם הנחתך');
  // ובתמונה להדפסה — אותו סימון, בשורה שמתחת לשם (כמו ב-189)
  assert.deepEqual(r.j(`mtxRowFlagsText(lastRangeData.matrix.list.find(x => x.code === '1231'))`), ['מבצע', 'חסר 2 יח׳ שטרם זוכה']);
  // שורה עם חוסר וגם כמה החלפות (כמו חלה מרובעת/קלועה בנובמבר): "חסר" ראשון — מה שנחתך הוא סוף הערות ההחלפה
  const swapRow = `({ code: '450', name: 'חלה', promo: false, prices: [5.03], unpriced: false, openUnits: 4,
    swaps: [{ role: 'b', q: 3, other: 'code_99451', same: true }, { role: 'b', q: 2, other: 'code_99451', same: true }] })`;
  const line = r.run(`rangeProductGridHtml({ days: [], list: [Object.assign(${swapRow}, { days: {}, list: 0, expectedQty: 0, credited: 0, unit: 5.03, amount: 0 })], dayAgg: {}, total: 0 })`);
  const code = /<div class="text-\[10px\] text-slate-400 font-black truncate max-w-\[10rem\]">(.*?)<\/div><\/th>/.exec(line)[1].replace(/<[^>]+>/g, '');
  assert.equal(code, '450 חסר 9 יח׳ שטרם זוכה 3 יח׳ זוכו במקום 99451 (אותו מחיר) 2 יח׳ זוכו במקום 99451 (אותו מחיר)');
  // וההערות שהפנו ל"טבלה לפי מוצר" — מפנות לתמונה ולטבלה המלאה
  assert.match(h, /1 תעודות פתוחות בטווח — חוסרים שטרם זוכו מסומנים בתמונה להדפסה ובטבלה המלאה<\/div>$/);
  assert.match(h, /ההפרש \(₪17\.00\) הוא חוסרים שטרם זוכו, מסומנים בתמונה להדפסה ובטבלה המלאה/);
  // ואוקטובר נסגר מכאן (היום 5.11) — הכרטיס מתחת ל"תמונה להדפסה"
  assert.ok(h.slice(printButtonEnd(h)).startsWith(CLOSE_CARD + 'אוקטובר 2026 לחשבונית?'));
});

test('החישוב לא השתנה, ושום דבר לא נכתב לענן', () => {
  const r = september();
  const h = r.calc('2026-09-01', '2026-09-30');
  assert.deepEqual(r.j('({ rows: lastRangeData.matrix.list.length, days: lastRangeData.matrix.days.length, total: lastRangeData.matrix.total, inc: lastRangeData.matrix.totalInc, net: lastRangeData.netEx, fair: lastRangeData.fairEx })'),
    { rows: 25, days: 29, total: 14316.09, inc: 16892.99, net: 14316.09, fair: 14316.09 });
  assert.ok(h.includes('₪14,316.09') && h.includes('₪16,892.99'));
  const o = october();
  o.calc('2026-10-01', '2026-10-31');
  assert.deepEqual(o.j('({ open: lastRangeData.openClaimUnits, openEx: lastRangeData.openClaimsEx, cnt: lastRangeData.openCnt, papers: lastRangeData.paperCount })'), { open: 2, openEx: 17, cnt: 1, papers: 2 });
  assert.deepEqual([r.writes, o.writes], [[], []]);
});

test('ברקע נטענות רק התעודות של הטווח — "סה״כ החשבונית" (invoices) כבר לא נקרא', async () => {
  const r = september();
  const reads = [];
  r.context.doc = (_db, ...path) => path.join('/');
  r.context.collection = (_db, ...path) => ({ collection: path.join('/') });
  r.context.where = (...a) => a; r.context.query = c => c;
  r.context.getDoc = async ref => { reads.push('doc ' + ref); return { exists: () => false, data: () => ({}) }; };
  r.context.getDocs = async q => { reads.push('docs ' + q.collection); return { docs: [], metadata: { fromCache: false } }; };
  r.run('db = {}; globalThis.__renders = 0; const __render = renderRangeResult; renderRangeResult = (...a) => { __renders++; return __render(...a); };');
  r.calc('2026-09-01', '2026-09-30');
  await r.settle();
  assert.deepEqual(reads.map(x => x.split('/').pop()), ['receipts', 'returns']);
  assert.ok(!reads.some(x => x.includes('invoices')), reads.join(', '));
  assert.equal(r.run('__renders'), 2, 'ציור, ואחרי הטעינה ברקע — ציור חוזר');
  assert.ok(printButtonEnd(r.result()) > 0 && r.result().includes('rc-month-close'));
});

test('גרסה 190 בדף וב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 190, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
