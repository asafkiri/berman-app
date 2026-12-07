// v189 — החזרה (או קליטה) שזוכתה בניירות מכמה חודשים: במרכזת כל נייר נספר בחודש שלו.
// 7.12.2026, אחרי 188 ("סידרנו את כל הבעיות?"): מקרה שעוד נשאר בסיכום החודשי (בגיבוי של בעל העסק אין אף תעודה כזו).
// החזרה מ-25.10 של חלומית אישית ×3: ברמן זיכתה 2 בנייר מ-26.10 ואת השלישית בנייר מ-2.11. עד 188 כל השורה (וגם ה"הוחזר"
// שלה — v153) נספרה במרכזת ביום של הנייר המאוחר, 2.11. באוקטובר לא נשאר לה זכר, אף שבחשבונית של ברמן לאוקטובר שתי
// היחידות כבר זוכו: הצפוי בחשבונית של אוקטובר היה גבוה ב-2 × 11.50, ושל נובמבר נמוך באותו סכום. כך גם בהחלפה (ברמן זיכתה
// מוצר אחר במקום), ובקליטה שהחוסר בה זוכה (או העודף בה חויב) בניירות משני חודשים.
// הסיבה (index.html: ledgerPartDay, ledgerReturnLineDays, ledgerMatrixAdjust): החלק של תעודה במוצר נספר כולו ביום אחד.
// מ-189 (ledgerPartCuts): מה שזוכה (או חויב) בנייר מחודש אחר מזה של הנייר המאוחר יוצא לחודש של הנייר — נייר מהחודש של
// התעודה ביום התעודה, נייר מחודש אחר ביום של הנייר המאוחר באותו חודש — יחד עם ה"הוחזר" שלו (rangePaperAdjust → retCuts →
// receiptRangeData) ועם סימון ההחלפה. השאר — הנייר המאוחר, מה שעוד לא זוכה ומה שאושר ביד — במקומו, כמו עד 188.
// מה שלא השתנה: כשכל הניירות מחודש אחד — כלום; החזרה בלי נייר זיכוי ראשי, וקליטה שהזיכוי בה נרשם ביד — כמו עד 188;
// המאזן עצמו (הפריטים, הכרטיסים) — כלום; נייר שלא שויך להחזרה (מעבר לשבועיים) — ביום שלו, כמו תמיד.
// כל הנתונים כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json); גם מספרי הניירות. הגיבוי של בעל העסק אינו במאגר.
// הרצה: TZ=Asia/Jerusalem node --test tests/month-split-papers-v189.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const name = code => (L.products.find(p => p.id === 'code_' + code) || {}).name || code;
const MONTH = { 10: ['2026-10-01', '2026-10-31'], 11: ['2026-11-01', '2026-11-30'], 12: ['2026-12-01', '2026-12-31'] };
const r2 = n => Math.round(n * 100) / 100;

// תעודת משלוח: [קוד, התקבל, חויב]
const rec = (date, rows, time = '07:30') => ({ id: 'rc_' + date, date, docDate: date, timestamp: Date.parse(date + 'T' + time + ':00'),
  items: rows.map(([code, qty, noteQty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty, noteQty })) });
// תעודות שאין להן קשר לניירות — כדי שבכל חודש תהיה חשבונית (אחיד פרוס ×10 בכל אחת)
const RECS = () => ['2026-10-20', '2026-10-27', '2026-11-01', '2026-11-03'].map(d => rec(d, [['101', 10, 10]]));
// תעודת חזרות: [קוד, כמות, שדות נוספים לשורה]
const ret = (id, date, rows, extra = {}) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T19:00:00'), sentTo: 'הנהג', ...extra,
  items: rows.map(([code, qty, more]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty, ...(more || {}) })) });
// נייר זיכוי מהנהג (טעינה מלאה, אושר)
const credit = (number, rows, docDay) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: null,
  timestamp: Date.parse(docDay + 'T10:00:00') + Number(number.slice(-2)),
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: code, qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { unitsOk: true, linesOk: true } });
const charge = (number, rows, docDay) => ({ ...credit(number, rows, docDay), kind: 'charge' });
// "ברמן זיכתה — אין נייר" (v187)
const answer = (id, rid, rows, docDay) => ({ schema: 1, kind: 'declared', state: 'accepted', declare: 'credited', docDay, timestamp: Date.parse(docDay + 'T12:00:00'), deviceName: '', writtenBy: '189', id,
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, productId: 'code_' + code, qty })), standsFor: { returnId: rid } });

function app(papersList, { returns = [], receipts = [] } = {}) {
  const r = runtime({ data: { ...fixture(), products: structuredClone(L.products) } });
  r.context.testL = structuredClone({ receipts: RECS().concat(receipts), returns, papers: papersList });
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '2026-12-20'; ledgerClosedThrough = ''; ledgerClosedHistory = []; ledgerInvalidate();`);
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  // המרכזת של חודש: הצפוי בחשבונית (net), "חסרו ועדיין לא זוכו" (claims, ₪), היחידות שהמסך מראה כחסרות (short) וכמעבר
  // למה שחויב (over) — אחרי ההחלפות, כמה ניירות נספרו, שורת המידע על החזרות שעברו חודש, ולכל מוצר: הוחזר (sent), זוכה,
  // חויב, התקבל, פתוח, הימים ([חויב, זוכה]) וסימוני ההחלפה ('a:<מוצר שזוכה במקום>*כמות', 'b:<מוצר שהוחלף>*כמות')
  r.month = (m, ...codes) => {
    const o = r.j(`(() => { const d = receiptRangeData('${MONTH[m][0]}', '${MONTH[m][1]}'); const rows = {};
      ${JSON.stringify(codes)}.forEach(c => { const x = d.matrix.list.find(z => z.key === 'code_' + c) || {};
        rows[c] = { sent: x.sent || 0, credited: x.credited || 0, billed: x.billed || 0, received: x.received || 0, open: x.openUnits || 0,
          days: Object.fromEntries(Object.entries(x.days || {}).filter(([, v]) => v.q || v.r).map(([day, v]) => [day, [v.q, v.r]])),
          swaps: (x.swaps || []).map(s => s.role + ':' + String(s.other).slice(5) + '*' + s.q) }; });
      return { net: d.netEx, claims: d.openClaimsEx, short: Math.round((d.openClaimUnits - (d.swapShort || 0)) * 1000) / 1000,
        over: Math.round((d.overUnits - (d.swapOver || 0)) * 1000) / 1000, papers: d.paperCount, note: rangeReturnMovedHtml(d), rows }; })()`);
    return { ...o, note: strip(o.note) };
  };
  // מה שהמאזן אומר: "[מצב] המשפט"
  r.items = () => r.j(`fullLedger().items.map(i => '[' + i.state + '] ' + ledgerItemText(i, fullLedger(), ledgerAllPapers(fullLedger())).text)`).map(strip);
  r.cuts = () => r.j('ledgerPartCuts(fullLedger(), papers)');
  return r;
}
// שורה במרכזת, רק השדות שנבדקים
const only = (row, ...f) => Object.fromEntries(f.map(k => [k, row[k]]));

// המקרה: החזרה מ-25.10 (פיתות ×2, חלומית ×q); נייר 99318 מ-26.10 זיכה פיתות ×2 וחלומית ×2, נייר 99401 מ-2.11 — חלומית ×1
const P318 = (rows = [['238', 2], ['3701', 2]]) => credit('290099318', rows, '2026-10-26');
const P401 = (rows = [['3701', 1]]) => credit('290099401', rows, '2026-11-02');
const R2510 = (q = 3, rows) => ret('ret_2510', '2026-10-25', rows || [['238', 2], ['3701', q]]);
const SWAP_INFO = '[info] ברמן זיכתה חלה קלועה ברמן ×1 במקום חלה מרובעת ברמן שהחזרת ב-25.10 — אותו מחיר, התקזז. אין מה לבקש';

test('המקרה: 2 זוכו בנייר מ-26.10 ו-1 בנייר מ-2.11 — כל נייר נספר בחודש שלו, יחד עם ה"הוחזר" שלו', () => {
  const r = app([P318(), P401()], { returns: [R2510()] });
  const oct = r.month(10, '3701', '238'), nov = r.month(11, '3701', '238');
  // אוקטובר: שתי החלומיות שזוכו בנייר של אוקטובר — ביום ההחזרה; הפיתות (כולן בנייר של אוקטובר) — שם, כמו תמיד
  assert.deepEqual(oct.rows['3701'], { sent: 2, credited: 2, billed: 0, received: 0, open: 0, days: { '2026-10-25': [0, 2] }, swaps: [] });
  assert.deepEqual(oct.rows['238'], { sent: 2, credited: 2, billed: 0, received: 0, open: 0, days: { '2026-10-25': [0, 2] }, swaps: [] });
  // נובמבר: רק החלומית שזוכתה בנייר מ-2.11 (עד 188: כל ה-3, ובאוקטובר 0)
  assert.deepEqual(nov.rows['3701'], { sent: 1, credited: 1, billed: 0, received: 0, open: 0, days: { '2026-11-02': [0, 1] }, swaps: [] });
  assert.deepEqual(only(nov.rows['238'], 'sent', 'credited'), { sent: 0, credited: 0 });
  assert.deepEqual([oct.net, nov.net], [81.99, 103.32]); // עד 188: 104.99 ו-80.32
  assert.deepEqual([oct.claims, nov.claims, oct.short, nov.short], [0, 0, 0, 0]);
  // כל נייר בחודש שלו (עד 188: 0 ניירות שנספרו באוקטובר, 2 בנובמבר)
  assert.deepEqual([oct.papers, nov.papers], [1, 1]);
  assert.equal(oct.note, '1 יח׳ מההחזרה מ-25.10 זוכו ב-2.11 — נספרות בחודש של הזיכוי');
  assert.equal(nov.note, 'כולל 1 יח׳ מההחזרה מ-25.10 שזוכו ב-2.11');
  // המאזן עצמו לא השתנה: ההחזרה זוכתה, אין מה לעשות
  assert.deepEqual(r.items(), []);
});

test('נייר מנובמבר לא משנה את הצפוי בחשבונית של אוקטובר — ומוריד מנובמבר בדיוק את מה שזיכה', () => {
  const both = app([P318(), P401()], { returns: [R2510()] }), first = app([P318()], { returns: [R2510()] });
  assert.equal(both.month(10).net, first.month(10).net);
  assert.equal(both.month(11).net, r2(first.month(11).net - 11.5)); // חלומית אחת: 11.50
  // הסכום של שני החודשים — כמו עד 188 (רק החלוקה ביניהם השתנתה)
  assert.equal(r2(both.month(10).net + both.month(11).net), 185.31);
  // וכך גם בקליטה: חוסר של 3 חלות מרובעות ב-30.10 שזוכה ב-2 ניירות
  const RC = () => [rec('2026-10-30', [['450', 9, 12]])];
  const recBoth = app([credit('290099318', [['450', 2]], '2026-10-31'), credit('290099401', [['450', 1]], '2026-11-02')], { receipts: RC() });
  const recFirst = app([credit('290099318', [['450', 2]], '2026-10-31')], { receipts: RC() });
  assert.equal(recBoth.month(10).net, recFirst.month(10).net);
  assert.equal(recBoth.month(11).net, r2(recFirst.month(11).net - 4.63)); // חלה מרובעת אחת: 4.6276
});

test('מה שעוד לא זוכה הולך עם הנייר המאוחר, כמו עד 188: "חסרו ועדיין לא זוכו" בנובמבר', () => {
  const r = app([P318(), P401()], { returns: [R2510(4)] });
  const oct = r.month(10, '3701'), nov = r.month(11, '3701');
  assert.deepEqual(only(oct.rows['3701'], 'sent', 'credited', 'open'), { sent: 2, credited: 2, open: 0 });
  assert.deepEqual(only(nov.rows['3701'], 'sent', 'credited', 'open'), { sent: 2, credited: 1, open: 1 }); // עד 188: 4 / 3 / 1
  assert.deepEqual([oct.claims, nov.claims, oct.short, nov.short], [0, 11.5, 0, 1]);
  assert.deepEqual(r.items(), ['[problem] חסר זיכוי על חלומית אישית 3 יח׳ ×1 מההחזרה של 25.10 — לבקש זיכוי מהנהג']);
});

test('עם "ברמן זיכתה — אין נייר" (187) על הרביעית: כל יחידה ביום שבו זוכתה', () => {
  const r = app([P318(), P401(), answer('decl_2510', 'ret_2510', [['3701', 1]], '2026-11-05')], { returns: [R2510(4)] });
  const oct = r.month(10, '3701'), nov = r.month(11, '3701');
  assert.deepEqual(oct.rows['3701'], { sent: 2, credited: 2, billed: 0, received: 0, open: 0, days: { '2026-10-25': [0, 2] }, swaps: [] });
  assert.deepEqual(nov.rows['3701'], { sent: 2, credited: 2, billed: 0, received: 0, open: 0, days: { '2026-11-02': [0, 1], '2026-11-05': [0, 1] }, swaps: [] });
  assert.deepEqual([oct.net, nov.net, oct.claims, nov.claims], [81.99, 91.82, 0, 0]);
  assert.deepEqual(r.items(), []);
});

test('החלפה בנייר מנובמבר (חלה קלועה במקום חלה מרובעת, אותו מחיר): רק היחידה שהוחלפה עוברת, עם הסימון שלה', () => {
  const r = app([credit('290099318', [['238', 2], ['450', 2]], '2026-10-26'), credit('290099401', [['451', 1]], '2026-11-02')],
    { returns: [R2510(0, [['238', 2], ['450', 3]])] });
  const oct = r.month(10, '450', '451'), nov = r.month(11, '450', '451');
  assert.deepEqual(only(oct.rows['450'], 'sent', 'credited', 'open', 'swaps'), { sent: 2, credited: 2, open: 0, swaps: [] });
  assert.deepEqual(only(oct.rows['451'], 'credited', 'open', 'swaps'), { credited: 0, open: 0, swaps: [] });
  // עד 188: חלה מרובעת 3 / 2 בנובמבר
  assert.deepEqual(only(nov.rows['450'], 'sent', 'credited', 'open', 'swaps'), { sent: 1, credited: 0, open: 1, swaps: ['a:451*1'] });
  assert.deepEqual(only(nov.rows['451'], 'credited', 'open', 'swaps'), { credited: 1, open: -1, swaps: ['b:450*1'] });
  assert.deepEqual([oct.claims, nov.claims, oct.short, nov.short, oct.over, nov.over], [0, 0, 0, 0, 0, 0]);
  assert.deepEqual([oct.net, nov.net], [95.74, 110.19]);
  assert.deepEqual(r.items(), [SWAP_INFO]);
});

test('החלפה בנייר של אוקטובר ושאר הזיכוי בנובמבר: ההחלפה נשארת באוקטובר — בלי "חסרו" ובלי "מעבר" באף חודש', () => {
  const r = app([credit('290099318', [['238', 2], ['450', 2], ['451', 1]], '2026-10-26'), credit('290099401', [['450', 1]], '2026-11-02')],
    { returns: [R2510(0, [['238', 2], ['450', 4]])] });
  const oct = r.month(10, '450', '451'), nov = r.month(11, '450', '451');
  // עד 188 שני הצדדים של ההחלפה נפרדו: באוקטובר רק הזיכוי על החלה הקלועה, ובנובמבר רק מה שחסר בחלה המרובעת
  assert.deepEqual(only(oct.rows['450'], 'sent', 'credited', 'open', 'swaps'), { sent: 3, credited: 2, open: 1, swaps: ['a:451*1'] });
  assert.deepEqual(only(oct.rows['451'], 'credited', 'open', 'swaps', 'days'), { credited: 1, open: -1, swaps: ['b:450*1'], days: { '2026-10-26': [0, 1] } });
  assert.deepEqual(only(nov.rows['450'], 'sent', 'credited', 'open', 'swaps'), { sent: 1, credited: 1, open: 0, swaps: [] });
  assert.deepEqual(only(nov.rows['451'], 'credited', 'swaps'), { credited: 0, swaps: [] });
  assert.deepEqual([oct.claims, nov.claims, oct.short, nov.short, oct.over, nov.over], [0, 0, 0, 0, 0, 0]); // עד 188: ‎-4.62 ו-4.63
  assert.deepEqual([oct.net, nov.net], [91.11, 110.19]);
  assert.deepEqual(r.cuts().swaps, { 'ret_2510|code_450|paper_290099318': '2026-10-25' });
  assert.deepEqual(r.items(), [SWAP_INFO]);
});

test('החזרה שסומנה "זוכתה" ביד (הדרך הישנה) וזוכתה בניירות משני חודשים: מה שאושר ביד לא נספר פעמיים', () => {
  const marked = ret('ret_2510', '2026-10-25', [['238', 2, { noteQty: 2 }], ['3701', 3, { noteQty: 3 }]], { credited: true, creditStatus: 'closed' });
  const r = app([P318(), P401()], { returns: [marked] });
  const oct = r.month(10, '3701'), nov = r.month(11, '3701');
  assert.deepEqual(only(oct.rows['3701'], 'sent', 'credited', 'open', 'days'), { sent: 2, credited: 2, open: 0, days: { '2026-10-25': [0, 2] } });
  assert.deepEqual(only(nov.rows['3701'], 'sent', 'credited', 'open', 'days'), { sent: 1, credited: 1, open: 0, days: { '2026-11-02': [0, 1] } });
  assert.deepEqual([oct.net, nov.net, oct.claims, nov.claims], [81.99, 103.32, 0, 0]);
  assert.deepEqual([oct.papers, nov.papers], [1, 1]);
});

test('קליטה עם חוסר: 3 חלות מרובעות חסרו ב-30.10, זוכו 2 בנייר מ-31.10 ו-1 בנייר מ-2.11 — כל נייר בחודש שלו', () => {
  const r = app([credit('290099318', [['450', 2]], '2026-10-31'), credit('290099401', [['450', 1]], '2026-11-02')], { receipts: [rec('2026-10-30', [['450', 9, 12]])] });
  const oct = r.month(10, '450'), nov = r.month(11, '450');
  // עד 188: באוקטובר 0 זוכו ו-3 חסרו, בנובמבר 3 זוכו
  assert.deepEqual(oct.rows['450'], { sent: 0, credited: 2, billed: 12, received: 9, open: 1, days: { '2026-10-30': [12, 2] }, swaps: [] });
  assert.deepEqual(nov.rows['450'], { sent: 0, credited: 1, billed: 0, received: 0, open: -1, days: { '2026-11-02': [0, 1] }, swaps: [] });
  assert.deepEqual([oct.net, nov.net, oct.claims, nov.claims], [161.1, 110.19, 4.63, -4.63]);
  assert.deepEqual([oct.papers, nov.papers], [1, 1]);
  assert.deepEqual(r.items(), []);
});

test('קליטה עם עודף: 15 התקבלו מול 12 שחויבו, ברמן חייבה 2 בנייר מ-31.10 ו-1 בנייר מ-2.11 — כל חיוב בחודש שלו', () => {
  const r = app([charge('290099318', [['450', 2]], '2026-10-31'), charge('290099401', [['450', 1]], '2026-11-02')], { receipts: [rec('2026-10-30', [['450', 15, 12]])] });
  const oct = r.month(10, '450'), nov = r.month(11, '450');
  // עד 188: באוקטובר חויבו 12, בנובמבר 3
  assert.deepEqual(oct.rows['450'], { sent: 0, credited: 0, billed: 14, received: 15, open: -1, days: { '2026-10-30': [14, 0] }, swaps: [] });
  assert.deepEqual(nov.rows['450'], { sent: 0, credited: 0, billed: 1, received: 0, open: 1, days: { '2026-11-02': [1, 0] }, swaps: [] });
  assert.deepEqual([oct.net, nov.net], [179.61, 119.45]);
  assert.equal(r2(oct.net + nov.net), 299.06); // כמו עד 188
});

test('כל הניירות מחודש אחד — שום דבר לא זז, כמו עד 188', () => {
  // שני הניירות בנובמבר (2.11, 5.11): כל השורה בנובמבר, ביום של הנייר המאוחר
  const r = app([credit('290099318', [['238', 2], ['3701', 2]], '2026-11-02'), credit('290099401', [['3701', 1]], '2026-11-05')],
    { returns: [ret('ret_3010', '2026-10-30', [['238', 2], ['3701', 3]])] });
  assert.deepEqual(r.cuts(), { parts: {}, swaps: {} });
  const oct = r.month(10, '3701'), nov = r.month(11, '3701');
  assert.deepEqual(only(oct.rows['3701'], 'sent', 'credited'), { sent: 0, credited: 0 });
  assert.deepEqual(only(nov.rows['3701'], 'sent', 'credited', 'open', 'days'), { sent: 3, credited: 3, open: 0, days: { '2026-11-05': [0, 3] } });
  assert.deepEqual([oct.net, nov.net, oct.papers, nov.papers], [114.82, 70.49, 0, 2]);
  // שני הניירות באוקטובר: כל השורה באוקטובר, ביום ההחזרה
  const o = app([P318(), credit('290099401', [['3701', 1]], '2026-10-29')], { returns: [R2510()] });
  assert.deepEqual(o.cuts(), { parts: {}, swaps: {} });
  assert.deepEqual(only(o.month(10, '3701').rows['3701'], 'sent', 'credited', 'days'), { sent: 3, credited: 3, days: { '2026-10-25': [0, 3] } });
  assert.deepEqual(only(o.month(11, '3701').rows['3701'], 'sent', 'credited'), { sent: 0, credited: 0 });
});

test('קליטה שהזיכוי בה נרשם ביד — כמו עד 188: הכול ביום הקליטה, והניירות לא נספרים', () => {
  const rc = rec('2026-10-30', [['450', 9, 12]]);
  rc.shortCreditUnits = [{ productId: 'code_450', qty: 3, noteNumber: '' }];
  const r = app([credit('290099318', [['450', 2]], '2026-10-31'), credit('290099401', [['450', 1]], '2026-11-02')], { receipts: [rc] });
  assert.deepEqual(r.cuts(), { parts: {}, swaps: {} });
  const oct = r.month(10, '450'), nov = r.month(11, '450');
  assert.deepEqual(oct.rows['450'], { sent: 0, credited: 3, billed: 12, received: 9, open: 0, days: { '2026-10-30': [12, 3] }, swaps: [] });
  assert.deepEqual(only(nov.rows['450'], 'credited', 'open'), { credited: 0, open: 0 });
  assert.deepEqual([oct.net, nov.net, oct.papers, nov.papers], [156.47, 114.82, 0, 0]);
});

test('שלושה חודשים: נייר מאוקטובר — באוקטובר; מה שעוד חסר — עם הנייר המאוחר של ההחזרה; נייר שלא שויך אליה (1.12) — ביום שלו, כמו תמיד', () => {
  // החזרה מ-28.10 של חלומית ×4: נייר מ-29.10 זיכה 1, נייר מ-3.11 — 2, ונייר מ-1.12 — 1 (לא שויך להחזרה)
  const r = app([credit('290099318', [['238', 2], ['3701', 1]], '2026-10-29'), credit('290099401', [['3701', 2]], '2026-11-03'), credit('290099502', [['3701', 1]], '2026-12-01')],
    { returns: [ret('ret_2810', '2026-10-28', [['238', 2], ['3701', 4]])] });
  assert.equal(r.j(`fullLedger().placed.find(p => p.id === 'paper_290099502').attach.type`), null);
  const oct = r.month(10, '3701'), nov = r.month(11, '3701'), dec = r.month(12, '3701');
  assert.deepEqual(only(oct.rows['3701'], 'sent', 'credited', 'open', 'days'), { sent: 1, credited: 1, open: 0, days: { '2026-10-28': [0, 1] } });
  assert.deepEqual(only(nov.rows['3701'], 'sent', 'credited', 'open', 'days'), { sent: 3, credited: 2, open: 1, days: { '2026-11-03': [0, 2] } });
  assert.deepEqual(only(dec.rows['3701'], 'sent', 'credited', 'open', 'days'), { sent: 0, credited: 1, open: -1, days: { '2026-12-01': [0, 1] } });
  assert.deepEqual([oct.claims, nov.claims, dec.claims], [0, 11.5, -11.5]); // עד 188: 0, 11.5, ‎-11.5 (אוקטובר 0 / 0, נובמבר 4 / 3)
  assert.equal(r2(oct.net + nov.net + dec.net), 173.81); // כמו עד 188
});

test('ledgerPartCuts: מה יוצא מכל חלק, ומתי לא מחלקים', () => {
  const r = app([]);
  // נייר על ההחזרה ret_x (25.10): שורה אחת על המוצר, כולה להחזרה (או לקליטה rc_x)
  r.run(`testP = (id, day, code, qty, kind, type) => ({ id, kind: kind || 'credit', docDay: day, rows: [{ itemCode: code, productId: 'code_' + code, qty }],
      attach: { type: type || 'return', id: type === 'receipt' ? 'rc_x' : 'ret_x', rowTargets: [{ line: 0, type: type || 'return', id: type === 'receipt' ? 'rc_x' : 'ret_x' }] } });
    testCut = (part, ps, swaps) => ledgerPartCuts({ products: { code_3701: { parts: [part] } }, placed: ps, swaps: swaps || [], docDays: { ret_x: '2026-10-25' } }, ps);`);
  const cut = (part, ps, swaps = []) => r.j(`testCut(${JSON.stringify(part)}, [${ps.join(',')}], ${JSON.stringify(swaps)})`);
  const RET = (o = {}) => ({ type: 'return', id: 'ret_x', day: '2026-10-25', sent: 4, credit: 4, paperMode: true, approved: 0, papers: ['p1', 'p2', 'p3', 'p4'], ...o });
  const P = (id, day, qty, kind, type, code = '3701') => `testP('${id}', '${day}', '${code}', ${qty}, ${kind ? `'${kind}'` : 'null'}, ${type ? `'${type}'` : 'null'})`;
  // שלושה חודשים: אוקטובר — ביום ההחזרה; נובמבר (שני ניירות) — ביום של המאוחר מהם; דצמבר (הנייר המאוחר) — נשאר
  const three = [P('p1', '2026-10-26', 1), P('p2', '2026-11-02', 1), P('p3', '2026-11-04', 1), P('p4', '2026-12-01', 1)];
  assert.deepEqual(cut(RET(), three), { parts: { 'return:ret_x|code_3701': [
    { day: '2026-10-25', credit: 1, charge: 0, units: 1, papers: ['p1'] },
    { day: '2026-11-04', credit: 2, charge: 0, units: 2, papers: ['p2', 'p3'] }] }, swaps: {} });
  // בלי נייר זיכוי ראשי (paperMode), או כשהניירות לא מסבירים בדיוק את מה שזוכה — לא מחלקים
  assert.deepEqual(cut(RET({ paperMode: false }), three), { parts: {}, swaps: {} });
  assert.deepEqual(cut(RET({ credit: 5 }), three), { parts: {}, swaps: {} });
  // תשובה "ברמן זיכתה — אין נייר" אינה נייר כאן (v187 מטפל בה): לא נספרת ולא מזיזה
  const withAnswer = three.slice(0, 3).concat([`({ ...${P('p4', '2026-12-01', 1)}, kind: 'declared' })`]);
  assert.deepEqual(cut(RET({ credit: 3 }), withAnswer), { parts: { 'return:ret_x|code_3701': [{ day: '2026-10-25', credit: 1, charge: 0, units: 1, papers: ['p1'] }] }, swaps: {} });
  // החלפה מנייר של אוקטובר: היחידה שהוחלפה יוצאת יחד איתו (units), והסימון שלה — באותו יום
  const sw = [{ returnId: 'ret_x', a: 'code_3701', b: 'code_3702', q: 1, paperId: 'p1' }];
  assert.deepEqual(cut(RET({ sent: 5 }), three, sw), { parts: { 'return:ret_x|code_3701': [
    { day: '2026-10-25', credit: 1, charge: 0, units: 2, papers: ['p1'] },
    { day: '2026-11-04', credit: 2, charge: 0, units: 2, papers: ['p2', 'p3'] }] }, swaps: { 'ret_x|code_3701|p1': '2026-10-25' } });
  // קליטה: זיכוי וחיוב יוצאים, בלי "הוחזר"; זיכוי שנרשם ביד (baseCredit) — לא מחלקים
  const REC = (o = {}) => ({ type: 'receipt', id: 'rc_x', day: '2026-10-30', billed: 12, received: 9, charge: 0, credit: 3, baseCredit: 0, papers: ['p1', 'p2'], ...o });
  const recPs = [P('p1', '2026-10-31', 2, null, 'receipt'), P('p2', '2026-11-02', 1, null, 'receipt')];
  assert.deepEqual(cut(REC(), recPs), { parts: { 'receipt:rc_x|code_3701': [{ day: '2026-10-30', credit: 2, charge: 0, units: 0, papers: ['p1'] }] }, swaps: {} });
  assert.deepEqual(cut(REC({ baseCredit: 3 }), recPs), { parts: {}, swaps: {} });
  const chPs = [P('p1', '2026-10-31', 2, 'charge', 'receipt'), P('p2', '2026-11-02', 1, 'charge', 'receipt')];
  assert.deepEqual(cut(REC({ received: 15, charge: 3, credit: 0 }), chPs), { parts: { 'receipt:rc_x|code_3701': [{ day: '2026-10-30', credit: 0, charge: 2, units: 0, papers: ['p1'] }] }, swaps: {} });
  // כל הניירות מחודש אחד — אין מה להוציא
  assert.deepEqual(cut(RET({ credit: 2, papers: ['p2', 'p3'] }), three.slice(1, 3)), { parts: {}, swaps: {} });
});

test('גרסה 189 בדף וב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 189, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
