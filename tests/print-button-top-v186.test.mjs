// v186 — "תמונה להדפסה" בראש המרכזת.
// 7.12.2026, בעל העסק, עם צילום של המרכזת החודשית: "הכי שימושי לי זה ההדפסה הזאת אני רוצה שזה יופיע הכי למעלה הכי
// בולט". עד 185 הכפתור ישב בתוך "טבלה מלאה — כל החודש בפריסה אחת": כרטיס סגור בסוף "פירוט לפי מוצר", כ-3,500 פיקסלים
// (יותר מארבעה מסכי טלפון) מתחת ל"חשב סכום", ועוד לחיצה כדי לפתוח אותו. מ-186 הוא הדבר הראשון בתוצאה
// (index.html: renderRangeResult → rangePrintButtonHtml), ובכרטיס הטבלה הוא כבר לא מופיע.
// מה שנבדק כאן, על הקוד עצמו ועל נתוני ספטמבר 2026 (tests/month-2026-09.json — אותם נתונים של table-print-v185):
// - המקום: אחרי "חשב סכום" ה-HTML של התוצאה מתחיל בכפתור — לפני שורת הספירה, לפני "צפוי בחשבונית ברמן", ולפני כל כרטיס
//   נפתח; תיבת התוצאה צמודה ל"חשב סכום"; כפתור אחד בלבד, גם אחרי ציור חוזר.
// - ההבלטה: כפתור מלא ברוחב התוצאה, גבוה מ"חשב סכום", בכחול מלא, עם כותרת גדולה ואייקון מדפסת — היחיד כזה במרכזת.
// - מתי אין כפתור: טווח בלי תנועה, ולפני שחושב משהו.
// - הלחיצה: אותה תצוגה מקדימה של 185, של הטווח שחושב עכשיו.
// - מה שלא השתנה: הטבלה שבמסך, הסכומים, ושום כתיבה לענן.
// המסך עצמו (הכפתור מעל הכול, נראה בלי לפתוח שום כרטיס, לחיצה אמיתית) — tests/table-print-browser.mjs.
// מה שהכפתור עושה (החלוקה לדפים, הציור, השיתוף, ההורדה וההדפסה) — tests/table-print-v185.test.mjs.
// הרצה: TZ=Asia/Jerusalem node --test tests/print-button-top-v186.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const MONTH = JSON.parse(fs.readFileSync(new URL('./month-2026-09.json', import.meta.url), 'utf8')).collections;
const withId = o => Object.entries(o).map(([id, v]) => ({ id, ...v }));
const count = (text, part) => text.split(part).length - 1;
const FULL = 'טבלה מלאה — כל החודש בפריסה אחת';

// קנבס שמספיק לציור הדף: מודד טקסט (0.56 מגובה הכתב לכל תו) ומחזיר "תמונה"
function fakeCanvas() {
  const sizeOf = font => Number((/(\d+(?:\.\d+)?)px/.exec(font) || [])[1]) || 10;
  const ctx = { font: '', measureText(str) { return { width: [...String(str)].length * sizeOf(this.font) * 0.56 }; }, fillText() {}, fillRect() {}, strokeRect() {} };
  const cv = { width: 0, height: 0, getContext: () => ctx, toBlob(done, type) { done(new Blob(['png ' + cv.width + 'x' + cv.height], { type })); } };
  return cv;
}

// האפליקציה עם החודש. calc — התאריכים בשדות ולחיצה על "חשב סכום", כמו במסך; מחזיר את ה-HTML של תיבת התוצאה.
// settle — מה שהלחיצה מפעילה ברקע (תעודות של חודש ישן; עד 189 גם שורת החשבונית) והציור החוזר שאחריו. db = null — בלי
// ענן (כמו בעבודה מקומית): הרקע לא פונה לרשת.
function app() {
  const r = runtime({ data: { ...fixture(), products: withId(MONTH.products), promos: withId(MONTH.promos) }, globals: { Blob, File } });
  r.context.testMonth = structuredClone({ receipts: withId(MONTH.receipts), returns: withId(MONTH.returns) });
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  r.run(`receipts = testMonth.receipts; returns = testMonth.returns; todayStr = () => '2026-10-05'; db = null; ledgerInvalidate();`);
  const win = r.context.window, doc = r.context.document, nav = r.context.navigator;
  win.addEventListener = () => {}; win.removeEventListener = () => {}; win.print = () => {};
  const create = doc.createElement;
  doc.createElement = tag => tag === 'canvas' ? fakeCanvas() : create(tag);
  nav.userAgent = 'Mozilla/5.0 (Linux; Android 14) Chrome/130'; nav.platform = '';
  r.settle = async () => { for (let i = 0; i < 8; i++) await new Promise(done => setImmediate(done)); };
  r.result = () => r.node('rcRangeResult').innerHTML;
  r.calc = (from, to) => { r.node('rcFrom').value = from; r.node('rcTo').value = to; r.click('rc-calc'); return r.result(); };
  r.open = async () => { r.click('mtx-print'); await r.settle(); };
  r.visible = id => !r.node(id).classList.contains('hidden');
  return r;
}
// הכפתור שבתוצאה: התגית הפותחת, המחלקות שלה, והטקסט שבתוכו
function printButton(h) {
  const m = /<button data-role="mtx-print" class="([^"]*)">(.*?)<\/button>/.exec(h);
  return m ? { at: m.index, end: m.index + m[0].length, classes: m[1].split(' '), inner: m[2], text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() } : null;
}

test('אחרי "חשב סכום" הכפתור "תמונה להדפסה" הוא הדבר הראשון בתוצאה', async () => {
  const r = app();
  const card = r.run('receiptsRangeHtml()');
  // תיבת התוצאה צמודה ל"חשב סכום": מה שבראשה הוא מה שרואים מיד מתחת לכפתור החישוב
  assert.match(card, /<button data-role="rc-calc"[^>]*>.*?חשב סכום<\/button><div id="rcRangeResult" class="hidden /);
  assert.equal(r.visible('rcRangeResult'), false, 'לפני חישוב התוצאה מוסתרת');
  const h = r.calc('2026-09-01', '2026-09-30');
  assert.equal(r.visible('rcRangeResult'), true);
  const b = printButton(h);
  assert.ok(b, 'יש כפתור');
  assert.equal(b.at, 0, 'התוצאה מתחילה בכפתור');
  assert.equal(count(h, 'data-role="mtx-print"'), 1, 'כפתור אחד');
  assert.equal(b.text, 'תמונה להדפסה כל הטבלה על דף A4');
  // אחריו — מ-190 קודם "סגור את ספטמבר 2026 מול החשבונית" (עלה לכאן מתחתית התוצאה, לבקשת בעל העסק), ואז שאר התוצאה
  // באותו סדר: שורת הספירה, הסכום, ההסבר והטבלה המלאה ("פירוט לפי מוצר" ירד ב-190 — tests/summary-layout-v190.test.mjs)
  const order = ['השווית את ספטמבר 2026 לחשבונית?', 'data-role="rc-month-close"', '24 קליטות · 11 חזרות · 25 מוצרים', '<i class="fa-solid fa-hand-holding-dollar"></i> לתשלום', 'איך הגענו לסכום?', FULL, '<table'].map(x => h.indexOf(x));
  assert.ok(order.every(i => i >= b.end), 'הכול אחרי הכפתור: ' + order);
  assert.deepEqual(order, [...order].sort((x, y) => x - y), 'הסדר של שאר התוצאה לא השתנה: ' + order);
  assert.ok(h.slice(b.end).startsWith('<div class="mb-3 bg-white border-2 border-slate-200 rounded-xl p-3"><div class="font-black text-slate-800 text-sm"><i class="fa-solid fa-lock text-slate-500"></i> השווית את ספטמבר 2026 לחשבונית?'), 'מיד אחרי הכפתור — סגירת החודש (v190)');
  // הציור החוזר שבא מהרקע משאיר כפתור אחד, באותו מקום
  await r.settle();
  const again = r.result();
  assert.equal(printButton(again).at, 0); assert.equal(count(again, 'data-role="mtx-print"'), 1);
  // וגם ציור חוזר של אותו טווח (עדכון מהענן בזמן שהמרכזת פתוחה)
  r.run('renderRangeResult(lastRangeData.from, lastRangeData.to)');
  assert.equal(printButton(r.result()).at, 0); assert.equal(count(r.result(), 'data-role="mtx-print"'), 1);
});

test('בכרטיס "טבלה מלאה" אין עוד כפתור — כפתור אחד, במקום אחד; והטבלה שבמסך לא השתנתה', () => {
  const r = app();
  const h = r.calc('2026-09-01', '2026-09-30');
  const grid = r.run('rangeProductGridHtml(lastRangeData.matrix)');
  assert.ok(h.includes(grid), 'הכרטיס הוא חלק מהתוצאה');
  assert.ok(!grid.includes('mtx-print') && !grid.includes('<button') && !grid.includes('תמונה להדפסה'), 'בלי כפתור בכרטיס');
  // הכרטיס נפתח ישר על הטבלה
  assert.match(grid, new RegExp('^<details class="[^"]*"><summary class="[^"]*"><i class="fa-solid fa-table-cells text-slate-400"></i> ' + FULL + ' \\(גוללת לצדדים\\)</summary><div class="px-2 pb-2"><div class="overflow-auto max-h-\\[70vh\\] [^"]*"><table '));
  ['>פריט<', '>מחירון<', '>כמות<', '>מחיר<', '>לתשלום<', 'סה״כ כמות', 'סה״כ ₪'].forEach(x => assert.ok(grid.includes(x), x));
  assert.equal(count(grid, '<tr'), 1 + 25 + 2, 'שורת כותרת, 25 פריטים ושתי שורות סיכום');
  // בקוד כולו הכפתור נכתב במקום אחד, והלחיצה עליו מגיעה לאותה פונקציה של 185
  assert.equal(count(html, 'data-role="mtx-print"'), 1);
  assert.match(html, /role === 'mtx-print'\) openMtxPrint\(\)/);
  assert.match(html, /out\.innerHTML =\s*rangePrintButtonHtml\(d\) \+/, 'renderRangeResult פותח בכפתור');
});

test('הכי בולט: כפתור מלא ברוחב התוצאה, גבוה מ"חשב סכום", בכחול מלא, עם כותרת גדולה ואייקון מדפסת', () => {
  const r = app();
  const card = r.run('receiptsRangeHtml()'), h = r.calc('2026-09-01', '2026-09-30');
  const b = printButton(h);
  ['btn-tap', 'w-full', 'bg-blue-600', 'text-white', 'py-4', 'rounded-2xl', 'shadow-md', 'flex', 'items-center', 'justify-center'].forEach(c => assert.ok(b.classes.includes(c), c));
  // הכותרת — הטקסט הגדול בכפתורי המרכזת; מתחתיה שורת ההסבר; ולצדן אייקון המדפסת (לא נקרא בקול)
  assert.match(b.inner, /^<i class="fa-solid fa-print text-3xl" aria-hidden="true"><\/i><span class="text-right leading-tight"><span class="block font-black text-xl">תמונה להדפסה<\/span><span class="block font-bold text-\[13px\] text-blue-50 mt-0\.5">כל הטבלה על דף A4<\/span><\/span>$/);
  // "חשב סכום" שמעליו: אותו רוחב, אבל נמוך יותר (py-2.5 מול py-4), בכתב רגיל ובענבר
  const calc = /<button data-role="rc-calc" class="([^"]*)">/.exec(card)[1].split(' ');
  assert.ok(calc.includes('w-full') && calc.includes('py-2.5') && calc.includes('bg-amber-500'), 'חשב סכום: ' + calc);
  assert.ok(!calc.some(c => /^text-(lg|xl|2xl|3xl)$/.test(c)), 'ל"חשב סכום" אין כתב מוגדל');
  // אין במרכזת עוד כפתור כזה: לא כפתור נוסף עם כתב כזה גדול, ולא כפתור כחול נוסף ברוחב מלא
  const buttons = [...(card + h).matchAll(/<button [^>]*class="([^"]*)"[^>]*>(.*?)<\/button>/g)].map(m => ({ classes: m[1].split(' '), inner: m[2] }));
  // (מ-190: חודש שעבר, החודש הנוכחי, חשב סכום, תמונה להדפסה וסגירת החודש — "השווה" ו"אמץ" ירדו עם מה שנמחק)
  assert.ok(buttons.length >= 5, 'כל כפתורי המרכזת: ' + buttons.length);
  assert.equal(buttons.filter(x => x.classes.includes('py-4')).length, 1, 'הכפתור הגבוה היחיד');
  assert.equal(buttons.filter(x => /text-(xl|2xl|3xl)/.test(x.classes.join(' ') + ' ' + x.inner)).length, 1, 'הכפתור היחיד עם כתב מוגדל');
  assert.equal(buttons.filter(x => x.classes.includes('w-full') && x.classes.includes('bg-blue-600')).length, 1, 'הכפתור הכחול המלא היחיד');
});

test('בלי מה להדפיס — בלי כפתור: טווח בלי תנועה, ולפני שחושב משהו', () => {
  const r = app();
  assert.ok(!r.run('receiptsRangeHtml()').includes('mtx-print'), 'לפני חישוב אין כפתור בכרטיס');
  assert.equal(r.run('rangePrintButtonHtml(null)'), '');
  assert.equal(r.run('rangePrintButtonHtml({ matrix: { days: [], list: [] } })'), '');
  assert.equal(r.run('rangePrintButtonHtml({ matrix: { days: [{ day: "2026-09-01" }], list: [] } })'), '');
  // חודש בלי תעודות: התוצאה מוצגת (אפס תעודות), בלי כפתור — ולחיצה ישנה לא פותחת חלון ריק
  const empty = r.calc('2026-01-01', '2026-01-31');
  assert.equal(r.visible('rcRangeResult'), true);
  assert.ok(empty.startsWith('<div class="text-[11px] font-bold text-slate-500 mb-2">0 קליטות · 0 חזרות · 0 מוצרים</div>'), empty.slice(0, 120));
  assert.ok(!empty.includes('mtx-print') && !empty.includes('תמונה להדפסה'));
  assert.ok(!empty.includes(FULL), 'גם הטבלה המלאה אינה מוצגת — אותו תנאי');
  r.click('mtx-print');
  assert.equal(r.visible('mtxPrintModal'), false); assert.deepEqual(r.toasts, ['אין טבלה להדפסה — חשב קודם את החודש']);
  // חזרה לחודש עם תנועה — הכפתור חוזר לראש התוצאה
  assert.equal(printButton(r.calc('2026-09-01', '2026-09-30')).at, 0);
  // יום אחד עם תנועה מספיק
  assert.equal(printButton(r.calc('2026-09-01', '2026-09-01')).at, 0);
});

test('הלחיצה מראש התוצאה פותחת את התצוגה המקדימה של הטווח שחושב עכשיו', async () => {
  const r = app();
  r.calc('2026-09-01', '2026-09-30');
  await r.open();
  assert.equal(r.visible('mtxPrintModal'), true);
  assert.equal(r.node('mtxPrintSub').textContent, 'ספטמבר 2026 · דף A4 לרוחב');
  assert.deepEqual(r.j('mtxPrint.pages.map(p => p.name)'), ['berman-2026-09.png']);
  r.events.get('mtxPrintClose:click')(); // ה-X של התצוגה המקדימה
  assert.equal(r.visible('mtxPrintModal'), false);
  // טווח אחר — אותו כפתור, והתמונה של הטווח החדש
  r.calc('2026-09-06', '2026-09-11');
  await r.open();
  assert.equal(r.visible('mtxPrintModal'), true);
  assert.equal(r.node('mtxPrintSub').textContent, '6.9.2026 עד 11.9.2026 · דף A4 לאורך');
  assert.equal(r.j('mtxPrint.pages.length'), 1);
});

test('שום חישוב לא השתנה, ושום דבר לא נכתב לענן', async () => {
  const r = app();
  const h = r.calc('2026-09-01', '2026-09-30');
  const d = r.j('({ rows: lastRangeData.matrix.list.length, days: lastRangeData.matrix.days.length, total: lastRangeData.matrix.total, inc: lastRangeData.matrix.totalInc })');
  assert.deepEqual(d, { rows: 25, days: 29, total: 14316.09, inc: 16892.99 });
  assert.ok(h.includes('₪14,316.09') && h.includes('₪16,892.99'), 'הסכום שבמסך');
  // התוצאה בלי הכפתור — בדיוק מה שהחלקים שלה מחזירים, באותו סדר (מ-190: סגירת החודש ראשונה; בלי הפירוט היומי,
  // בלי "סה״כ החשבונית", ו"פירוט לפי מוצר" הוא רק המקרא, המבצע והטבלה המלאה)
  const rest = r.run(`(() => { const d = lastRangeData; return monthCloseHtml(d) + '<div class="text-[11px] font-bold text-slate-500 mb-2">' + (d.recs.length === 1 ? 'קליטה אחת' : d.recs.length + ' קליטות') + ' · ' + (d.rets.length === 1 ? 'חזרה אחת' : d.rets.length + ' חזרות') + ' · ' + d.matrix.list.length + ' מוצרים</div>' +
    rangeReturnMovedHtml(d) + supplierPaymentModeCardsHtml(d) + supplierCalculationStepsHtml(d) + rangeProductMatrixHtml(d) +
    (d.openCnt ? '<div class="text-[11px] text-rose-700/80 font-bold mt-2 bg-rose-50 rounded-lg p-2"><i class="fa-solid fa-clipboard-question"></i> ' + (d.openCnt === 1 ? 'תעודה אחת עם הפרש' : d.openCnt + ' תעודות עם הפרש') + ' — מסומן בתמונה להדפסה</div>' : ''); })()`);
  assert.ok(r.run('monthCloseHtml(lastRangeData)').includes('rc-month-close'), 'ספטמבר נסגר מכאן (היום 5.10.2026)');
  assert.equal(h, r.run('rangePrintButtonHtml(lastRangeData)') + rest);
  await r.open();
  assert.equal(r.visible('mtxPrintModal'), true);
  assert.deepEqual(r.writes, [], 'חישוב ופתיחת התמונה אינם כותבים לענן');
});

test('גרסה 186 בדף וב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 186, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
