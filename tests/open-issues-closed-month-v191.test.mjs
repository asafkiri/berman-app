// v191 — "דברים לטיפול מול ברמן" אחרי סגירת חודש: קליטה מחודש שנסגר מול החשבונית לא חוזרת לתיבה האדומה.
// 7.12.2026, אחרי "סגור את נובמבר" (המאזן החי עבר מ-1.10 ל-1.12): בניהול הופיע "5 דברים לטיפול מול ברמן" — "בקליטה של
// 13.11: חסר חלומית ×2" ועוד ארבע — כשמסך המאזן אמר "הכל מאוזן" וחלון הסגירה לא מנה אף פריט פתוח. כל החמש נסגרו בניירות
// (נייר זיכוי, תיקון של ברמן, עודף בקליטה של אותו יום), אבל התיבה שפטה קליטה מלפני המאזן החי רק לפי הרישום שלה (חויב מול
// נספר), שלא יודע על הניירות. מה שנבדק:
// - אוקטובר של הבדיקות (ledger-2026-10.json) עם הניירות שלו ונייר זיכוי על החוסר של 5.10: לפני הסגירה ואחריה — אין תיבה;
//   הכרטיסים בהיסטוריה ירוקים, והמרכזת לא מונה תעודה פתוחה (עד 190: אחרי הסגירה — שתי קליטות "חסר").
// - חוסר שלא זוכה: חלון הסגירה מונה אותו (עד 191 "פריט אחד פתוח במאזן ייצא ממנו"; מ-192 — שאלה עליו לפני הסגירה), ואחרי
//   סגירה שלא העבירה אותו לחודש הבא הוא יוצא גם מהתיבה — המרכזת והטבלה עוד מסמנות אותו; "פתח מחדש" מחזיר אותו למאזן ולתיבה.
//   (מה שקורה כשעונים "עובר לחודש הבא" — tests/month-close-carry-v192.test.mjs)
// - מה שנשאר בתיבה: קליטה מלפני תחילת המאזן כולו (גם כשספטמבר סגור), ופער יחידות בחודש הפתוח (בחודש הסגור — לא).
// הרצה: node --test tests/open-issues-closed-month-v191.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/\s+/g, ' ');
// נייר זיכוי מ-6.10 על 2 לחמניות 10 בשקית — החוסר בקליטה של 5.10 (חויבו 20, נספרו 18)
const credit = { schema: 1, rev: 1, state: 'accepted', id: 'paper_290095232', kind: 'credit', kindKnown: true, number: '290095232', terminalNumber: '290095232',
  headerText: 'ת.זיכוי', docDay: '2026-10-06', printedTime: '10:00', timestamp: Date.parse('2026-10-06T10:00:00'), writtenBy: '191', captureId: 'cap232',
  rows: [{ line: 1, itemCode: '1231', barcode: '', description: '1231', qty: 2, productId: 'code_1231', matchedBy: 'code' }],
  anchors: { units: 2, lines: 1, source: 'printed' }, proof: { unitsOk: true, linesOk: true } };
const rcOf = day => L.receipts.find(x => (x.docDate || x.date) === day);
function app({ receipts, returns = [], papers = [], closed = '', hist = [], today = '2026-11-05' }) {
  const r = runtime({ data: { ...fixture(), products: L.products } });
  r.context.t = structuredClone({ receipts, returns, papers, closed, hist });
  r.run(`receipts = t.receipts; returns = t.returns; papers = t.papers; ledgerClosedThrough = t.closed; ledgerClosedHistory = t.hist;
    todayStr = () => '${today}'; ledgerInvalidate();`);
  r.j = e => JSON.parse(r.run('JSON.stringify(' + e + ')'));
  r.issues = () => r.j(`openIssuesList().map(x => x.state + ' ' + x.text)`);
  r.close = (day, back = '') => r.run(`ledgerClosedThrough = '${day}'; ledgerClosedHistory = ${JSON.stringify(back ? [back] : [])}; ledgerInvalidate();`);
  r.reopen = () => r.run(`ledgerClosedThrough = ''; ledgerClosedHistory = []; ledgerInvalidate();`);
  r.screen = view => { r.run(`setView('${view}')`); return strip(r.node('app').innerHTML); };
  r.historyCard = id => { r.run(`setView('receiptsHistory'); receiptHistoryFilter = 'all'; renderReceiptsHistory();`);
    const h = r.node('app').innerHTML, i = h.indexOf('data-rc-card="' + id + '"');
    assert.ok(i >= 0, 'הכרטיס של ' + id + ' בהיסטוריה');
    return strip(h.slice(i, h.indexOf('</summary>', i))); };
  return r;
}
const october = papers => app({ receipts: L.receipts.slice().reverse(), returns: L.returns.slice().reverse(), papers });

test('אוקטובר שנסגר בניירות: "הכל מאוזן" לפני הסגירה — ואחריה התיבה האדומה ריקה, כמו הכרטיסים בהיסטוריה (עד 190: שתי קליטות "חסר")', () => {
  const r = october(['p141', 'p142', 'p123', 'pSide'].map(k => L.papers[k]).concat([credit]));
  assert.deepEqual(r.issues(), [], 'לפני הסגירה — המאזן החי רואה את הניירות');
  assert.equal(r.j(`ledgerOpenRemovedBy('2026-10-31')`), 0, 'חלון הסגירה: אף פריט פתוח לא ייצא');
  assert.doesNotMatch(strip(r.run(`monthCloseHtml({ from: '2026-10-01', to: '2026-10-31' })`)), /ייצא|ייצאו/);
  r.close('2026-10-31');
  assert.equal(r.j('currentLedger().start'), '2026-11-01');
  assert.deepEqual(r.issues(), [], 'אחרי הסגירה — לא "בקליטה של 5.10: חסר לחמניות 10 בשקית ×2" ולא "בקליטה של 4.10: חסר זוג לחמניות אצבע…"');
  assert.doesNotMatch(r.screen('manage'), /לטיפול מול ברמן/);
  assert.doesNotMatch(r.screen('receiving'), /לטיפול מול ברמן/);
  // הכרטיסים בהיסטוריה — ירוקים, עם הניירות שסגרו אותם; והמרכזת של אוקטובר לא מונה תעודה פתוחה
  const c410 = r.historyCard(rcOf('2026-10-04').id), c510 = r.historyCard(rcOf('2026-10-05').id);
  assert.match(c410, /אומתה — ניירות 95141, 95142/);
  assert.match(c510, /אומתה — נייר 95232/);
  assert.doesNotMatch(c410 + c510, /הפרש פתוח/);
  assert.equal(r.j(`receiptRangeData('2026-10-01', '2026-10-31').openCnt`), 0);
  // ובסגירה ישר מספטמבר לנובמבר (כמו ב-7.12) — אותו דבר
  r.close('2026-11-30', '2026-09-30');
  assert.deepEqual(r.issues(), []);
});

test('חוסר שלא זוכה: חלון הסגירה מונה אותו, ואחרי הסגירה הוא יוצא גם מהתיבה — המרכזת והטבלה עוד מסמנות אותו; "פתח מחדש" מחזיר אותו', () => {
  const rc = rcOf('2026-10-05');
  const r = app({ receipts: [rc] });
  const lack = 'problem חוסר בקליטה של 5.10: לחמניות 10 בשקית ×2 — חויבת ולא קיבלת. לבקש זיכוי מהנהג';
  assert.deepEqual(r.issues(), [lack], 'עד הסגירה — במאזן, ולכן בתיבה');
  assert.equal(r.j(`ledgerOpenRemovedBy('2026-10-31')`), 1);
  // v192: חוסר — לפני הסגירה תופיע עליו שאלה (עד 191: "פריט אחד פתוח במאזן ייצא ממנו בסגירה")
  assert.match(strip(r.run(`monthCloseHtml({ from: '2026-10-01', to: '2026-10-31' })`)), /יש חוסר פתוח — לפני הסגירה תופיע עליו שאלה: זוכה, או עובר לנובמבר\./);
  // סגירה שלא העבירה אותו לחודש הבא — כמו סגירה שנשמרה לפני 192 (בלי ledgerCarried)
  r.close('2026-10-31');
  assert.deepEqual(r.issues(), [], 'הסגירה קיבלה אותו (v128) — עד 190: "בקליטה של 5.10: חסר לחמניות 10 בשקית ×2"');
  assert.doesNotMatch(r.screen('manage'), /לטיפול מול ברמן/);
  // הרישום לא השתנה: המרכזת של אוקטובר עוד מונה את התעודה, והטבלה — את 2 היחידות שטרם זוכו
  const d = r.j(`(() => { const d = receiptRangeData('2026-10-01', '2026-10-31'); const row = d.matrix.list.find(x => x.code === '1231'); return { openCnt: d.openCnt, open: mtxOpenAfterSwaps(row), flags: mtxRowFlagsText(row) }; })()`);
  assert.equal(d.openCnt, 1);
  assert.equal(d.open, 2);
  assert.ok(d.flags.includes('חסר 2 יח׳ שטרם זוכה'), JSON.stringify(d.flags));
  r.reopen();
  assert.deepEqual(r.issues(), [lack], 'פתח מחדש — שוב במאזן ובתיבה');
});

test('מה שנשאר בתיבה: קליטה מלפני תחילת המאזן — גם כשספטמבר סגור; פער יחידות בחודש הפתוח — כן, ובחודש הסגור — לא', () => {
  // לפני ledgerFrom (1.9) אין חודש לסגור — הקליטה נשארת כמו ב-v129
  const old = { id: 'rc_old', date: '2026-08-20', timestamp: 1, items: [
    { productId: 'code_344', name: 'לחם כוסמין', qty: 3, noteQty: 5 }, { productId: 'code_101', name: 'אחיד פרוס', qty: 4, noteQty: 3 }] };
  const a = app({ receipts: [old], closed: '2026-09-30', today: '2026-10-05' });
  assert.deepEqual(a.issues(), ['problem בקליטה של 20.8: חסר לחם כוסמין ×2 · עודף אחיד פרוס ×1']);
  // פער יחידות (סך בנייר ששורות הקליטה לא מגיעות אליו): בנובמבר הפתוח — בתיבה; באוקטובר הסגור — לא, גם ביום האחרון שלו
  const gap = (id, date) => ({ id, date, timestamp: Date.parse(date + 'T08:00:00'), unresolvedUnitsGap: 3, items: [{ productId: 'code_101', name: 'אחיד פרוס', qty: 4, noteQty: 4 }] });
  const b = app({ receipts: [gap('rc_nov', '2026-11-01'), gap('rc_oct', '2026-10-31')], closed: '2026-10-31' });
  assert.deepEqual(b.issues(), ['problem בקליטה של 1.11: 3 יח׳ בנייר שלא שויכו לשורות']);
  b.reopen();
  assert.deepEqual(b.issues().sort(), ['problem בקליטה של 1.11: 3 יח׳ בנייר שלא שויכו לשורות', 'problem בקליטה של 31.10: 3 יח׳ בנייר שלא שויכו לשורות'].sort());
});

test('הגרסה: 191 לפחות, ו-sw.js באותה גרסה', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 191, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
