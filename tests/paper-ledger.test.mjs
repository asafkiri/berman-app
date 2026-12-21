// v125 — מאזן הניירות: כל נייר של הנהג נספר לפי מוצר מול מה שנקלט והוחזר.
// הנתונים: tests/ledger-2026-10.json — הקליטות וההחזרות מ-19.8 עד 5.10.2026 מהגיבוי
// (כמויות, תאריכים ומספרי נייר בלבד), ושלושת הניירות של 4.10: 290095141 (חיוב) ו-
// 290095142 (זיכוי) הועתקו מהצילומים; 290095123 ונייר הצד סינתטיים, כי לא צולמו.
// מה שנבדק: בלי ניירות המאזן זהה למרכזת; עם הניירות נשאר בדיוק מה שנכון — 1231 ×2.
// הרצה: node --test tests/paper-ledger.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { extractSource } from './extract.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const F = JSON.parse(fs.readFileSync(path.join(HERE, 'ledger-2026-10.json'), 'utf8'));
const FNS = ['r2', 'todayStr', 'storedReceiptDate', 'productCode', 'productListPrice', 'promoFixedPrice', 'promoActive', 'monthEndPromoForProduct',
  'monthEndUnitRebate', 'mtxQty', 'mtxPromoUnit', 'vatRateForDoc', 'priceAt', 'invoiceUnitAt', 'receiptCreditedShortUnits', 'lineOwnCode', 'rangeProductMatrixData',
  'receiptPaperNumber', 'storedReceiptPaperNumbers', 'priceAuditDate', 'ledgerAddDays', 'ledgerReturnDay', 'ledgerLineKey', 'ledgerDocBase', 'paperRowKey',
  'paperUnits', 'paperRowSplit', 'paperQtyOn', 'paperReturnsOf', 'paperReturnRole', 'paperPrintTs', 'paperReturnCover', 'paperFingerprint', 'bermanScanDateDoubt', 'bermanScanReadDay', 'bermanScanDocDay', 'receiptScanFingerprints', 'paperNumbers', 'paperNumerator', 'paperSameSheet', 'ledgerOffsetIdMatches', 'ledgerPaperStates', 'ledgerDeliveriesSince', 'paperAttach',
  'productInvoicePriceUnverified', 'ledgerSwapPrice', 'swapBasePrices', 'fmt3', 'paperLedger', 'ledgerClassify', 'ledgerCorrectionCandidates', 'ledgerDayShort', 'ledgerRowsText', 'paperLabel', 'ledgerItemText', 'paperDayDefaulted', 'paperSameContent', 'receiptPaperIds', 'ledgerPartDay', 'ledgerReturnLineDays', 'ledgerPartCuts', 'ledgerMatrixAdjust',
  // v173: שורות במחיר אפסי (p.nominal) — בטביעה של הנייר, במצב שלו ובמשפט "חסר זיכוי"
  'paperNominalRows', 'paperNominalUnits', 'paperNominalRowText', 'paperNominalText', 'paperNominalNote',
  // v181: שעת הנייר גם לפי הקליטה של אותו יום
  'ledgerReceivedAt', 'paperCutTs',
  // v182: נייר שנקרא נכון (בלוק הסיכום וה"ביקורת", או אישור של עובד) — עודף זיכוי בו הוא "לידיעה"
  'paperReadSure'];
const CONSTS = ["const LEDGER_PHOTO_HINT = ' כשיש נייר — צלם אותו בכפתור \"צלם נייר מהנהג\" למעלה.';",
  // v187: "ברמן זיכתה — אין נייר" — התווית והרמז שבמשפט "חסר זיכוי"
  "const LEDGER_CREDITED_LABEL = 'ברמן זיכתה — אין נייר';", "const LEDGER_CREDITED_HINT = 'ברמן כבר זיכתה ואין נייר לצלם? לחץ \"' + LEDGER_CREDITED_LABEL + '\".';", "const LEDGER_FAVOR_WHY = 'הכמויות בנייר תואמות לסיכום המודפס בתחתיתו, ולכן אין מה לבדוק. אם יחסר זיכוי על אותו מוצר בהחזרה אחרת — זה יתקזז לבד.';", "const LEDGER_FROM_DEFAULT = '2026-09-01';", 'const LEDGER_RETURN_WINDOW_DAYS = 14;', 'const LEDGER_PENDING_DELIVERIES = 3;', 'const LEDGER_RETURN_CREDIT_DELIVERIES = 4;', "const LEDGER_PAPER_KINDS = ['delivery', 'charge', 'credit', 'declared'];", 'const BERMAN_ISO_DAY = /^\\d{4}-\\d{2}-\\d{2}$/;'];
// eslint-disable-next-line no-eval
const api = eval('let VAT = 0.18; let products = F.products; let promos = [];\n' + extractSource(FNS, CONSTS) + '\n({ ' + FNS.join(', ') + ' })');
const { paperLedger, ledgerItemText, rangeProductMatrixData, storedReceiptDate, ledgerReturnDay } = api;

const P = F.papers;
const R1004 = 'returns_43eb7cdd-5e32-4524-aa86-b87ca8e88650', RC1004 = 'receipt_b8c54f15-9ab4-4ad6-9195-d4a9d927d797', RC1005 = 'receipt_92580828-0558-42fc-8e7e-2a4fa1560417';
const R1001 = 'returns_d7ca5e1b-a8b9-45dd-a7de-34fc4fad4378';
const ledger = (papers, extra = {}) => paperLedger({ recs: F.receipts, rets: F.returns, papers, from: '2026-09-01', asOf: '2026-10-05', ...extra });
const brief = lg => lg.items.filter(i => i.state === 'problem' || i.state === 'question').map(i => [i.kind, i.key || (i.paper && i.paper.id), i.units, i.state]);
const text = (lg, papers, i) => ledgerItemText(lg.items[i], lg, papers).text;
const row = (line, code, qty) => ({ line, itemCode: code, barcode: null, description: '', qty, productId: 'code_' + code });
const paper = o => ({ schema: 1, state: 'accepted', timestamp: 1, ...o });
const declared = o => ({ schema: 1, kind: 'declared', state: 'accepted', docDay: '2026-10-05', timestamp: 2, ...o });

test('בלי ניירות: המאזן זהה למרכזת בכל מוצר, וכל יום מ-1.9 עד 3.10 נסגר ל-0', () => {
  const recs = F.receipts.filter(r => storedReceiptDate(r) >= '2026-09-01'), rets = F.returns.filter(r => ledgerReturnDay(r) >= '2026-09-01');
  const m = rangeProductMatrixData({ recs, rets }), lg = ledger([]);
  m.list.forEach(r => assert.equal(lg.products[r.key] ? lg.products[r.key].net : 0, r.openUnits, r.key));
  for (let d = '2026-09-01'; d <= '2026-10-03'; d = api.ledgerAddDays(d, 1)) {
    const day = paperLedger({ recs: F.receipts, rets: F.returns, papers: [], from: '2026-09-01', asOf: d });
    assert.deepEqual(Object.values(day.products).filter(p => p.net).map(p => p.key), [], d);
  }
});

// v130: בלי שאלות — עודף בקליטה אחת וחוסר באחרת של אותו מוצר מתקזזים, גם כשפעם בוטל ביניהם קיזוז
test('היום (בלי הניירות החדשים): 233, 238, 344 לטיפול; 1231 (עודף 4.10, חוסר 5.10) מתקזז לבד — בלי שאלה', () => {
  const lg = ledger([]);
  assert.deepEqual(brief(lg), [['chargedNotReceived', 'code_233', 1, 'problem'], ['returnedNotCredited', 'code_344', 2, 'problem']]);
  assert.deepEqual(lg.items[1].keys, [{ key: 'code_344', units: 2 }, { key: 'code_238', units: 1 }], 'החזרה אחת — פריט אחד עם שני המוצרים');
  assert.equal(lg.count, 2);
  assert.equal(text(lg, [], 0), "חוסר בקליטה של 4.10: זוג לחמניות אצבע בש' ×1 — חויבת ולא קיבלת. לבקש זיכוי מהנהג");
  // v141: חוסר מתחיל ב"חסר זיכוי", והפירוט אומר כמה הוחזר וכמה זוכה בכל מוצר
  assert.match(text(lg, [], 1), /^חסר זיכוי על .*×2, .*×1 מההחזרה של 4\.10 — לבקש זיכוי מהנהג$/);
  assert.match(ledgerItemText(lg.items[1], lg, []).detail, /: הוחזרו \d+, זוכו \d+ · .*: הוחזרו \d+, זוכו \d+\./);
  const net = lg.items.find(i => i.key === 'code_1231');
  assert.equal(net.kind, 'netted'); assert.equal(net.state, 'info'); assert.ok(net.offsetId, 'הקיזוז שבוטל — רק לידיעה');
  assert.equal(ledgerItemText(net, lg, []).text, 'לחמניות 10 בשקית: עודף ב-4.10 וחוסר ב-5.10 התקזזו');
  assert.ok(!lg.items.some(i => i.state === 'question'));
});

test('אחרי 141 ו-142: רק חיוב כפול על 1231 ×2; התיקון של לחם אחיד מזוהה לבד ומתקזז — בלי שאלה', () => {
  const papers = [P.p141, P.p142], lg = ledger(papers);
  assert.deepEqual(brief(lg), [['chargedTwice', 'code_1231', 2, 'problem']]);
  assert.equal(text(lg, papers, 0), 'חויבת פעמיים על לחמניות 10 בשקית ×2 — לבקש זיכוי מהנהג');
  assert.match(ledgerItemText(lg.items[0], lg, papers).detail, /כבר חויב בנייר החיוב 95141 מ-4\.10/);
  const auto = lg.items.find(i => i.kind === 'autoCorrection');
  assert.deepEqual([auto.key, auto.units, auto.state], ['code_100', 13, 'info']);
  assert.equal(ledgerItemText(auto, lg, papers).text, 'תיקון של ברמן בנייר החיוב 95141 מ-4.10 09:03: לחם אחיד ברמן ×13 — מבטל זיכוי שניתן על לחם אחיד ברמן במקום אחיד פרוס ברמן. התקזז, אין מה לבקש');
  assert.equal(lg.products.code_100.net, 0);
  assert.deepEqual(lg.autoDeclared.map(d => [d.declare, d.standsFor.chargePaperId, d.standsFor.creditPaperId, d.standsFor.other]), [['correction', P.p141.id, P.p142.id, 'code_101']]);
  const a142 = lg.placed.find(p => p.id === P.p142.id).attach;
  assert.equal(a142.type, 'return'); assert.equal(a142.id, R1004); assert.equal(a142.role, 'side', '3 מתוך 17 שורות — משלים');
  assert.deepEqual(a142.rowTargets.map(t => t.type + ':' + t.id), ['return:' + R1004, 'receipt:' + RC1004, 'return:' + R1004, 'return:' + R1004], '233 לחוסר בקליטה של 4.10');
  assert.deepEqual(lg.placed.find(p => p.id === P.p141.id).attach.rowTargets.map(t => t.type + ':' + t.id), ['null:null', 'receipt:' + RC1004], '1231 ×2 לעודף ב-4.10');
});

// v146: ספטמבר נסגר — 142 שייך להחזרה של 4.10 כי היא מכסה יותר משורותיו (ציון גבוה ב-1 מהחזרה של ספטמבר),
// לא "רק בגלל התקופה". עד v145 הפרש של 1 בציון נחשב כאילו הוא הפרש התקופה — התיקון לא זוהה, ונהיה חוסר אדום
test('ספטמבר סגור: התיקון של לחם אחיד עדיין מזוהה ומתקזז — בלי "חוסר בקליטה של 4.10 ×13"', () => {
  const papers = [P.p141, P.p142], open = ledger(papers), lg = ledger(papers, { closedThrough: '2026-09-30' });
  assert.ok(!lg.placed.find(p => p.id === P.p142.id).attach.tiePick, 'לא "בחירה בשוויון"');
  assert.deepEqual(brief(lg), [['chargedTwice', 'code_1231', 2, 'problem']]);
  assert.deepEqual(lg.items.filter(i => i.key === 'code_100').map(i => [i.kind, i.units, i.state]), [['autoCorrection', 13, 'info']]);
  assert.deepEqual(lg.autoDeclared.map(d => d.id), open.autoDeclared.map(d => d.id));
  assert.equal(lg.products.code_100.net, 0);
});

test('"כן, זה תיקון" — נשאר רק 1231 ×2; ההצהרה מתבטלת לבד כשהזיכוי הראשון מצולם', () => {
  const corr = declared({ id: 'decl_corr_1', declare: 'correction', rows: [row(1, '100', 13)], standsFor: { returnId: R1004, chargePaperId: P.p141.id } });
  let lg = ledger([P.p141, P.p142, corr]);
  assert.deepEqual(brief(lg), [['chargedTwice', 'code_1231', 2, 'problem']]);
  lg = ledger([P.p141, P.p142, corr, P.p123, P.pSide]);
  assert.equal(lg.states[corr.id], 'superseded');
  assert.deepEqual(brief(lg), [['chargedTwice', 'code_1231', 2, 'problem']]);
});

test('כל הניירות (כולל הזיכוי הראשון ונייר הצד): בדיוק 1231 ×2', () => {
  const lg = ledger([P.p141, P.p142, P.p123, P.pSide]);
  assert.deepEqual(brief(lg), [['chargedTwice', 'code_1231', 2, 'problem']]);
  assert.deepEqual(Object.values(lg.products).filter(p => p.net).map(p => p.key + ':' + p.net), ['code_1231:2']);
  assert.equal(lg.placed.find(p => p.id === P.p123.id).attach.role, 'main');
  assert.equal(lg.placed.find(p => p.id === P.pSide.id).attach.id, R1004, 'נייר הצד הולך להחזרה שבה 119 ו-339 עוד פתוחים');
});

// v141: חוסר חלקי בתעודת הזיכוי — תמיד חוסר, מיד (לא "ממתין לתעודת זיכוי נוספת"); נייר הצד שמגיע אחר כך סוגר
test('בלי נייר הצד: 119 ו-339 חסרים בתעודת הזיכוי — חוסר מיד, בלי שאלה ובלי "אין עוד"; נייר הצד סוגר', () => {
  const papers = [P.p141, P.p142, P.p123], lg = ledger(papers);
  assert.deepEqual(brief(lg), [['returnedNotCredited', 'code_339', 3, 'problem'], ['chargedTwice', 'code_1231', 2, 'problem']]);
  const more = lg.items.find(i => i.kind === 'returnedNotCredited');
  assert.ok(!more.askMore);
  assert.deepEqual(more.keys, [{ key: 'code_339', units: 3 }, { key: 'code_119', units: 1 }], 'פריט אחד להחזרה, עם שני המוצרים');
  const t = ledgerItemText(more, lg, papers);
  assert.equal(t.text, 'חסר זיכוי על ברמן אקטיב ×3, לחם מלא בטוב ×1 מההחזרה של 4.10 — לבקש זיכוי מהנהג');
  assert.match(t.detail, /^ברמן אקטיב: הוחזרו \d+, זוכו \d+ · לחם מלא בטוב: הוחזרו 1, זוכו 0\. אם הנהג הביא עוד תעודת זיכוי — צלם אותה/);
  // v187: התשובה היחידה — "ברמן זיכתה — אין נייר" (זיכוי שניתן בלי נייר); "אין עוד — חסר באמת" לא חזר: זה כבר חוסר
  assert.deepEqual(t.actions, [{ role: 'ledger-credited', label: 'ברמן זיכתה — אין נייר' }], 'בלי "אין עוד — חסר באמת": זה כבר חוסר');
  const done = declared({ id: 'decl_done', declare: 'complete', returnId: R1004 });
  assert.deepEqual(brief(ledger([...papers, done])), brief(lg), 'תשובת "זה הכל" מגרסה קודמת — לא משנה דבר');
  const late = ledger(papers, { asOf: '2026-10-31' });
  assert.equal(late.items.filter(i => i.state === 'question').length, 0);
  assert.equal(late.items.find(i => i.kind === 'returnedNotCredited').state, 'problem', 'שורות שאושרו ברישום וחסרות בניירות — חוסר, לא נעלמות');
  assert.deepEqual(brief(ledger([...papers, P.pSide])), [['chargedTwice', 'code_1231', 2, 'problem']], 'נייר הצד צולם — החוסר נסגר לבד');
});

test('v198: 100 במקום 101 (9.1 אגורות ליחידה) נסגר לבד גם בכמות 13, ונייר תיקון מחליף אישור ישן', () => {
  let lg = ledger([P.p123]);
  const sw = lg.items.find(i => i.kind === 'autoSwap');
  assert.ok(sw); assert.equal(sw.state, 'info');
  assert.equal(sw.swap.price, 'near');
  assert.equal(ledgerItemText(sw, lg, [P.p123]).text, 'ברמן זיכתה לחם אחיד ברמן ×13 במקום אחיד פרוס ברמן שהחזרת ב-4.10 — ההחלפה אושרה אוטומטית');
  const accept = declared({ id: 'decl_swap', declare: 'accept-swap', pair: { a: 'code_101', b: 'code_100', q: 13 } });
  lg = ledger([P.p123, accept]);
  assert.ok(!lg.items.some(i => i.kind === 'swap'));
  assert.equal(lg.products.code_101.net + lg.products.code_100.net, 0);
  lg = ledger([P.p123, accept, P.p141, P.p142, P.pSide]);
  assert.equal(lg.states[accept.id], 'superseded', 'הנייר האמיתי הגיע — ההסכמה כבר לא נדרשת');
  assert.deepEqual(brief(lg), [['chargedTwice', 'code_1231', 2, 'problem']]);
});

test('B1: נייר הזיכוי של ההחזרה מ-1.10, שצולם כשכבר יש החזרה מ-4.10 עם אותם מוצרים — הולך ל-1.10 ולא משנה דבר', () => {
  const p = paper({ id: 'paper_t1', kind: 'credit', number: '290094990', docDay: '2026-10-02', rows: [row(1, '333', 2), row(2, '2387', 5), row(3, '401', 1), row(4, '238', 2), row(5, '2381', 5)] });
  const lg = ledger([p]);
  const a = lg.placed[0].attach;
  assert.equal(a.id, R1001); assert.equal(a.role, 'main');
  assert.deepEqual(brief(lg), brief(ledger([])));
  const short = paper({ ...p, id: 'paper_t2', rows: p.rows.filter(r => r.itemCode !== '401') });
  const lg2 = ledger([short]);
  assert.ok(lg2.items.some(i => i.kind === 'returnedNotCredited' && i.key === 'code_401' && i.state === 'problem'), 'v141: נייר ראשי בלי 401 — חוסר מיד (בלי שאלה)');
});

test('נייר משלים על שורה שכבר אושרה אינו מזכה פעמיים ואינו יוצר "לבקש זיכוי"', () => {
  const side = paper({ id: 'paper_side_t', kind: 'credit', number: '290094991', docDay: '2026-10-02', forReturnId: R1001, rows: [row(1, '2387', 2)] });
  const lg = ledger([side]);
  assert.equal(lg.placed[0].attach.role, 'side');
  assert.deepEqual(brief(lg), brief(ledger([])));
});

test('B2: שורה שהועברה וזיכוי ביתר — בלי ניירות זהה למרכזת', () => {
  const rets = F.returns.concat([{ id: 'ret_carry', date: '2026-10-02', docDate: '2026-10-02', timestamp: 3, credited: true, creditStatus: 'ok',
    items: [{ productId: 'code_238', code: '238', name: 'ברמן אסלי 5 פיתות', qty: 3 }, { productId: 'carry_x', code: '238', name: 'ברמן אסלי 5 פיתות', qty: 1, carried: true },
      { productId: 'code_2381', code: '2381', name: 'פיתות פרימיום 10', qty: 2, noteQty: 3 }] }]);
  const recs = F.receipts.filter(r => storedReceiptDate(r) >= '2026-09-01'), inRange = rets.filter(r => ledgerReturnDay(r) >= '2026-09-01');
  const m = rangeProductMatrixData({ recs, rets: inRange });
  const lg = paperLedger({ recs: F.receipts, rets, papers: [], from: '2026-09-01', asOf: '2026-10-05' });
  m.list.forEach(r => assert.equal(lg.products[r.key] ? lg.products[r.key].net : 0, r.openUnits, r.key));
});

test('נייר שכבר נכלל בקליטה, תעודת משלוח שלא נקלטה, נייר כפול, ונייר שלא הוכח — אף אחד מהם לא נספר', () => {
  const inBundle = paper({ id: 'paper_290094585', kind: 'charge', number: '290094585', docDay: '2026-09-20', rows: [row(1, '238', 8)] });
  const delivered = paper({ id: 'paper_244734757', kind: 'delivery', number: '244734757', docDay: '2026-10-05', rows: [row(1, '101', 20)] });
  const pendingNote = paper({ id: 'paper_244799999', kind: 'delivery', number: '244799999', docDay: '2026-10-04', rows: [row(1, '101', 5)] });
  const copy141 = { ...P.p141, id: 'paper_290095171', number: '290095171', terminalNumber: '290095171', timestamp: P.p141.timestamp + 60000 };
  const unread = paper({ id: 'paper_x', kind: 'credit', number: '290095150', docDay: '2026-10-05', state: 'needs-review', rows: [row(1, '101', 1)] });
  const lg = ledger([inBundle, delivered, pendingNote, P.p141, P.p142, copy141, unread]);
  assert.equal(lg.states[inBundle.id], 'in-receipt');
  assert.equal(lg.states[delivered.id], 'in-receipt');
  assert.equal(lg.states[pendingNote.id], 'awaiting-receipt');
  assert.equal(lg.states[copy141.id], 'duplicate', 'אותו נייר עם ספרה אחרת במספר');
  assert.equal(lg.states[unread.id], 'unproven');
  assert.deepEqual(brief(lg), [['chargedTwice', 'code_1231', 2, 'problem'], ['deliveryNotReceived', pendingNote.id, undefined, 'problem'],
    ['unproven', unread.id, undefined, 'question']]);
});

// v130: בלי "לאיזו החזרה?" — המאזן לפי מוצר לא תלוי בבחירה; [שנה] נשאר בבדיקת הנייר
test('נייר זיכוי שמתאים לכמה החזרות — לא נספר עד שבוחרים (בלי שאלה בקליטה: "ממתין" במאזן); בחירה של המשתמש נשמרת', () => {
  const p = paper({ id: 'paper_amb', kind: 'credit', number: '290094992', docDay: '2026-10-02', rows: [row(1, '2381', 1)] });
  const lg = ledger([p]);
  assert.equal(lg.states[p.id], 'needs-attach');
  assert.ok(!lg.items.some(i => i.state === 'question'), 'לא שאלה');
  const it = lg.items.find(i => i.kind === 'needsAttach');
  assert.equal(it.state, 'pending');
  const t = ledgerItemText(it, lg, [p]);
  assert.equal(t.text, 'נייר הזיכוי 94992 מ-2.10 מתאים לכמה החזרות — לא נספר עד שתבחר לאיזו');
  assert.ok(t.actions.slice(0, -1).every(a => /^ההחזרה מ-\d+\.\d+ · (שורה אחת|\d+ שורות) · /.test(a.label)), 'כל כפתור אומר גם כמה שורות ומה הגדול שבהן');
  assert.deepEqual(nets(lg), nets(ledger([])), 'לא נספר — לא משנה כלום');
  const chosen = { ...p, attach: { type: 'return', id: R1001, role: 'side', rowTargets: [{ line: 0, type: 'return', id: R1001 }], by: 'user' } };
  const lc = ledger([chosen]);
  assert.equal(lc.states[p.id], 'counted');
  assert.equal(lc.placed.find(x => x.id === p.id).attach.id, R1001);
});
test('חודש שנסגר מול החשבונית יוצא מהמאזן', () => {
  const lg = ledger([P.p141, P.p142], { closedThrough: '2026-10-04' });
  assert.equal(lg.start, '2026-10-05');
  assert.equal(lg.states[P.p141.id], 'outside');
  assert.ok(!Object.values(lg.products).some(p => p.parts.some(x => x.day < '2026-10-05')));
});

// ===== ממצאי הסקירה של v125 — כל אחד מוצמד =====
const nets = lg => Object.fromEntries(Object.values(lg.products).filter(p => p.net).map(p => [p.key, p.net]));
const BASE_NETS = { code_233: 1, code_344: 2, code_238: 1 };

test('B1: נייר זיכוי לחוסר בקליטה שכבר זוכה ברישום (כסף ישן) — לא נספר פעמיים ולא מסתיר בעיה אחרת', () => {
  const p = paper({ id: 'paper_t_b1', kind: 'credit', number: '290094400', docDay: '2026-09-02', rows: [row(1, '233', 1), row(2, '3604', 1)] });
  const lg = ledger([p]);
  assert.deepEqual(nets(lg), BASE_NETS);
  assert.ok(!lg.items.some(i => i.kind === 'creditedNotReturned'));
  const p29 = paper({ id: 'paper_t_b1b', kind: 'credit', number: '290094990', docDay: '2026-09-30', rows: [row(1, '3604', 1)] });
  assert.deepEqual(nets(ledger([p29])), BASE_NETS);
});

test('M1: חלק מזיכוי של ההחזרה מ-1.10 שהודפס ב-4.10 — הולך ל-1.10 לפי הכמויות, לא ל-4.10', () => {
  const a = paper({ id: 'paper_t_m1', kind: 'credit', number: '290095130', docDay: '2026-10-04', rows: [row(1, '238', 2), row(2, '2387', 5), row(3, '2381', 5)] });
  const lg = ledger([a]);
  assert.equal(lg.placed[0].attach.id, R1001);
  assert.ok(!lg.items.some(i => i.kind === 'creditedNotReturned'));
  // רק חלק א' צולם: הדבר היחיד החדש הוא החלק השני של אותה החזרה (333, 401) — v141: חוסר, עד שהחלק השני מצולם
  const extra = lg.items.filter(i => i.kind === 'returnedNotCredited' && i.state === 'problem' && i.part.id === R1001);
  assert.equal(extra.length, 1); assert.equal(extra[0].part.id, R1001);
  assert.deepEqual(extra[0].keys.map(k => k.key).sort(), ['code_333', 'code_401']);
  const b = paper({ id: 'paper_t_m1b', kind: 'credit', number: '290095131', docDay: '2026-10-04', rows: [row(1, '333', 2), row(2, '401', 1)] });
  assert.deepEqual(nets(ledger([a, b])), BASE_NETS, 'שני החלקים — חזרה בדיוק למצב שלפני');
});

test('M2: שני ניירות אמיתיים עם אותו תוכן באותו יום (מספרים שונים שתואמים לנומרטור) — שניהם נספרים', () => {
  const p1 = paper({ id: 'paper_290095150', kind: 'credit', number: '290095150', numerator: '95150', docDay: '2026-10-05', forReturnId: R1004, rows: [row(1, '344', 1)] });
  const p2 = paper({ ...p1, id: 'paper_290095163', number: '290095163', numerator: '95163', timestamp: 2 });
  const lg = ledger([p1, p2]);
  assert.equal(lg.states[p2.id], 'counted');
  assert.equal(lg.products.code_344.net, 0);
  const misread = { ...p1, id: 'paper_290095170', number: '290095170', numerator: '95150', timestamp: 3 }; // ספרה שגויה במספר, הנומרטור מסגיר
  const lg2 = ledger([p1, misread]);
  assert.equal(lg2.states[misread.id], 'duplicate');
  assert.ok(lg2.items.some(i => i.kind === 'duplicatePaper' && i.state === 'info'), 'הכפילות מוצגת, לא נעלמת בשקט');
});

test('M3/M7: שיוך אוטומטי ששמור על הנייר אינו נאמן — מחושב מחדש; רק בחירה של המשתמש נשמרת', () => {
  const stale = { ...P.pSide, attach: { type: null, id: null, ask: [R1004, 'returns_2c14e178-xx'], by: 'auto' } };
  assert.deepEqual(brief(ledger([P.p141, P.p142, P.p123, stale])), [['chargedTwice', 'code_1231', 2, 'problem']]);
  const wrongMain = { ...P.p142, attach: { type: 'return', id: R1004, role: 'main', rowTargets: [0, 1, 2, 3].map(i => ({ line: i, type: 'return', id: R1004 })), by: 'auto' } };
  const lw = ledger([P.p141, wrongMain]);
  assert.equal(lw.placed.find(p => p.id === P.p142.id).attach.role, 'side', 'השיוך השמור (ראשי) לא נאמן — מחושב מחדש');
  assert.deepEqual(brief(lw), [['chargedTwice', 'code_1231', 2, 'problem']]);
  assert.ok(lw.items.some(i => i.kind === 'autoCorrection' && i.key === 'code_100'));
});

test('M4: שורה שהועברה (carry) ונייר משלים עליה — לא מסתיר את החסר האמיתי של 4.10', () => {
  const rets = F.returns.concat([{ id: 'ret_carry_t', date: '2026-10-02', docDate: '2026-10-02', timestamp: 5, credited: true, creditStatus: 'ok',
    items: [{ productId: 'carry_x', code: '238', name: 'ברמן אסלי 5 פיתות', qty: 1, carried: true }, { productId: 'code_2381', code: '2381', name: 'פיתות פרימיום 10', qty: 2 }] }]);
  const side = paper({ id: 'paper_t_m4', kind: 'credit', number: '290094995', docDay: '2026-10-02', forReturnId: 'ret_carry_t', rows: [row(1, '238', 1)] });
  const before = paperLedger({ recs: F.receipts, rets, papers: [], from: '2026-09-01', asOf: '2026-10-05' }).products.code_238.net;
  const lg = paperLedger({ recs: F.receipts, rets, papers: [side], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.products.code_238.net, before, 'הנייר הוא אותו זיכוי שכבר אושר על השורה שהועברה — לא נספר פעמיים');
});

test('M5: "כן, זה תיקון" מתבטל כשנייר החיוב שבגללו נשאל נמחק או בוטל', () => {
  const corr = declared({ id: 'decl_corr_t', declare: 'correction', docDay: '2026-10-04', rows: [row(1, '100', 13)], standsFor: { returnId: R1004, chargePaperId: P.p141.id } });
  const lg = ledger([{ ...P.p141, state: 'void' }, P.p142, corr]);
  assert.equal(lg.states[corr.id], 'superseded');
  assert.ok(!lg.items.some(i => i.key === 'code_100'));
});

test('M6: "מקבל את ההחלפה" לא מתבטל בגלל החזרה חדשה ולא קשורה של אותו מוצר', () => {
  const accept = declared({ id: 'decl_swap_t', declare: 'accept-swap', pair: { a: 'code_101', b: 'code_100', q: 13 } });
  const rets = F.returns.concat([{ id: 'ret_101_t', date: '2026-10-05', docDate: '2026-10-05', timestamp: 6, credited: false, items: [{ productId: 'code_101', code: '101', name: 'אחיד פרוס ברמן', qty: 2 }] }]);
  const lg = paperLedger({ recs: F.receipts, rets, papers: [P.p123, accept], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.states[accept.id], 'counted');
  assert.ok(!lg.items.some(i => i.kind === 'creditedNotReturned' || i.kind === 'swap'));
});

// v130 (סקירה): בלי שאלות לא מניחים תיקון כשהנייר שצולם נראה כמו הנייר הראשי של ההחזרה — חוסר אמיתי לא נבלע.
// הצד הבטוח: לחם אחיד ×13 "לבקש זיכוי", ו-450 שחסר בנייר — חוסר (v141: מיד); צילום תעודת הזיכוי הראשונה סוגר.
test('M7: בהחזרה קטנה (4 שורות) נייר הזיכוי שליד נייר החיוב הוא הראשי — אין תיקון אוטומטי, החיוב "לבקש זיכוי"', () => {
  const small = { id: R1004, date: '2026-10-04', docDate: '2026-10-04', timestamp: 7, credited: true, creditStatus: 'open',
    items: [{ productId: 'code_101', code: '101', name: 'אחיד פרוס ברמן', qty: 13 }, { productId: 'code_344', code: '344', name: 'לחם מקמח כוסמין E-FREE', qty: 2, noteQty: 0 },
      { productId: 'code_238', code: '238', name: 'ברמן אסלי 5 פיתות', qty: 1, noteQty: 0 }, { productId: 'code_450', code: '450', name: 'חלה מרובעת ברמן', qty: 7 }] };
  const rets = F.returns.filter(r => r.id !== R1004).concat([small]);
  const lg = paperLedger({ recs: F.receipts, rets, papers: [P.p142, P.p141], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.placed.find(p => p.id === P.p142.id).attach.role, 'main', '3 מתוך 4 שורות — ראשי, גם ליד נייר חיוב');
  assert.deepEqual(brief(lg), [['chargedTwice', 'code_1231', 2, 'problem'], ['returnedNotCredited', 'code_450', 7, 'problem'], ['paperChargeNotReceived', 'code_100', 13, 'problem']]);
  assert.deepEqual(lg.autoDeclared, []);
  assert.ok(lg.items.some(i => i.kind === 'returnedNotCredited' && i.state === 'problem' && (i.keys || []).some(k => k.key === 'code_450')), 'v141: 450 חסר בנייר הראשי — חוסר מיד');
});

test('M8: נייר של החזרה מחודש שנסגר — יוצא מהמאזן, לא נספר כזיכוי בלי שיוך', () => {
  const p = paper({ id: 'paper_t_m8', kind: 'credit', number: '290094996', docDay: '2026-10-02', rows: [row(1, '333', 2), row(2, '2387', 5), row(3, '401', 1), row(4, '238', 2), row(5, '2381', 5)] });
  const lg = ledger([p], { closedThrough: '2026-10-01' });
  assert.equal(lg.states[p.id], 'outside');
  assert.ok(!lg.items.some(i => i.kind === 'creditedNotReturned'));
});

test('שורת חיוב לא נצמדת לעודף קטן ממנה; מזהה קיזוז מושווה במדויק; סוג נייר לא מוכר לא נספר; תעודת משלוח של יום עם קליטה בלי מספר', () => {
  const recs = F.receipts.concat([{ id: 'rc_over_t', date: '2026-10-02', docDate: '2026-10-02', timestamp: 8, items: [{ productId: 'code_100', code: '100', name: 'לחם אחיד ברמן', qty: 1, noteQty: 0 }] }]);
  const lg = paperLedger({ recs, rets: F.returns, papers: [P.p141, P.p142], from: '2026-09-01', asOf: '2026-10-05' });
  // v130 (סבב 3): עודף סמוך של אותו מוצר — חלק ממה שחויב אולי הגיע: לא "תיקון"; וגם לא נבלע — 12 "לבקש זיכוי"
  assert.deepEqual(lg.autoDeclared, []);
  assert.ok(lg.items.some(i => i.kind === 'paperChargeNotReceived' && i.key === 'code_100' && i.units === 12 && i.state === 'problem'), 'עודף של 1 לא בולע חיוב של 13');
  assert.equal(api.ledgerOffsetIdMatches('xo2|A|B|code_2381', 'A', 'B', 'code_238'), false);
  assert.equal(api.ledgerOffsetIdMatches('xo2|A|B|code_238~code_239', 'A', 'B', 'code_238'), true);
  const future = paper({ id: 'paper_future', kind: 'invoice-month', number: '1539902', docDay: '2026-10-01', rows: [row(1, '101', 5)] });
  assert.equal(ledger([future]).states[future.id], 'unsupported');
  const bare = F.receipts.find(r => !api.storedReceiptPaperNumbers(r).length && api.storedReceiptDate(r) >= '2026-09-01');
  const note = paper({ id: 'paper_t_del', kind: 'delivery', number: '244600000', docDay: api.storedReceiptDate(bare), rows: [row(1, '101', 5)] });
  assert.equal(ledger([note]).states[note.id], 'in-receipt', 'יש באותו יום קליטה שנשמרה בלי מספר — כנראה זו');
});

test('סוג שלא נקרא — "לבדיקה", לא נספר כחיוב; תעודת משלוח שלא נקראה עד הסוף עדיין מזכירה שלא נקלטה; קליטה מאותו יום במספר אחר — שאלה עם פרטים', () => {
  const unknown = paper({ id: 'paper_cap_x', kind: null, kindKnown: false, state: 'needs-review', docDay: '2026-10-05', rows: [row(1, '344', 2)] });
  let lg = ledger([unknown]);
  assert.equal(lg.states.paper_cap_x, 'unproven');
  assert.deepEqual(brief(lg).filter(b => b[1] === 'paper_cap_x'), [['unproven', 'paper_cap_x', undefined, 'question']]);
  assert.equal(lg.products.code_344.net, 2, 'לא נספר כחיוב או כזיכוי');
  const dn = paper({ id: 'paper_244799999', kind: 'delivery', state: 'needs-review', number: '244799999', docDay: '2026-10-05', rows: [row(1, '100', 3)], anchors: { units: 3, lines: 1 } });
  lg = ledger([dn]);
  assert.equal(lg.states.paper_244799999, 'awaiting-receipt');
  const it = lg.items.find(i => i.kind === 'deliveryNotReceived');
  assert.equal(it.sameDay, true, 'יש קליטה מ-5.10 עם מספר אחר');
  const t = ledgerItemText(it, lg, [dn]);
  assert.match(t.text, /לא נמצאה בקליטה של 5\.10/);
  assert.deepEqual(t.actions.map(a => a.role), ['ledger-paper-open', 'ledger-start-receiving', 'ledger-paper-delete'], 'v132: גם "מחק את הצילום"');
  assert.match(t.detail, /3 יח׳ ו-שורה אחת/);
  // v126: התעודה כבר נקראה — "לקליטה" מכניס אותה כפי שנקראה; לא שולחים להקליד
  assert.doesNotMatch(t.detail, /הקלד את המספרים/);
  assert.equal(t.actions.find(a => a.role === 'ledger-start-receiving').paperId, 'paper_244799999');
  const far = ledgerItemText({ ...it, sameDay: false }, lg, [dn]);
  assert.match(far.text, /צולמה ועוד לא נקלטה/);
  assert.match(far.detail, /כבר נקראה \(3 יח׳ ו-שורה אחת מהתחתית\)/);
  assert.doesNotMatch(far.detail, /הקלד את המספרים/);
});

// ===== סבב סקירה שני =====
test('נייר חיוב רגיל באותו ביקור (עודף שהגיע) ליד נייר הזיכוי הראשי — לא הופך אותו ל"משלים"', () => {
  const charge = n => paper({ id: 'paper_2900' + n, kind: 'charge', number: '2900' + n, terminalNumber: '2900' + n, numerator: n, docDay: '2026-10-04', rows: [row(1, '1231', 2)] });
  for (const n of ['95124', '95141']) {
    const set = [P.p123, charge(n)], lg = ledger(set);
    assert.equal(lg.placed.find(x => x.id === P.p123.id).attach.role, 'main', n);
    assert.equal(lg.products.code_119.net, 1, n + ': 119 שלא זוכה נשאר שאלה');
    assert.equal(lg.products.code_339.net, 3, n);
  }
  // נייר החיוב 141 (100 ×13 בלי עודף בקליטה) הוא סבב תיקונים — 142 שלידו נשאר משלים (M7)
  const lg = ledger([P.p141, P.p142]);
  assert.equal(lg.placed.find(x => x.id === P.p142.id).attach.role, 'side');
});

test('נייר מוקדם לחודש: כל ההחזרות המתאימות לפני תחילת המאזן — "מחוץ לתקופה", לא זיכוי שמסתיר חוסר אמיתי', () => {
  const p = paper({ id: 'paper_290090300', kind: 'credit', number: '290090300', numerator: '90300', docDay: '2026-09-09', rows: [row(1, '233', 1)] });
  const lg = ledger([p]);
  assert.equal(lg.states[p.id], 'outside');
  assert.equal(lg.products.code_233.net, 1, 'החוסר של 4.10 על 233 נשאר');
  // בחודש סגור, כשגם החזרה מהתקופה מועמדת — לא מנחשים: לא נספר עד שבוחרים (הבחירה כוללת את ההחזרות שלפני)
  const q = paper({ id: 'paper_290094800', kind: 'credit', number: '290094800', numerator: '94800', docDay: '2026-10-01', rows: [row(1, '2381', 2)] });
  const lc = ledger([q], { closedThrough: '2026-09-30' });
  assert.equal(lc.states[q.id], 'needs-attach');
  assert.deepEqual(nets(lc), nets(ledger([], { closedThrough: '2026-09-30' })));
  const labels = ledgerItemText(lc.items.find(i => i.kind === 'needsAttach'), lc, [q]).actions.map(a => a.label);
  assert.ok(labels.some(l => /לפני תחילת המאזן/.test(l)), labels.join(' / '));
});

test('החלפה (100 במקום 101) לא בולעת חוסר אחר של 101 בקליטה; אחרי "מקבל" החוסר נשאר על הקליטה שלו', () => {
  const rc = F.receipts.find(r => r.id.startsWith('receipt_83b2692c'));
  const recs = F.receipts.map(r => r === rc ? { ...rc, items: rc.items.concat([{ productId: 'code_101', code: '101', name: 'x', qty: 3, noteQty: 5 }]) } : r);
  const run = ps => paperLedger({ recs, rets: F.returns, papers: ps, from: '2026-09-01', asOf: '2026-10-05' });
  let lg = run([P.p123, P.pSide]);
  assert.ok(lg.items.some(i => i.kind === 'autoSwap' && i.key === 'code_101' && i.units === 13));
  assert.deepEqual(brief(lg).filter(b => b[1] === 'code_101'), [['chargedNotReceived', 'code_101', 2, 'problem']]);
  const accept = declared({ id: 'decl_swap', declare: 'accept-swap', pair: { a: 'code_101', b: 'code_100', q: 13 }, standsFor: { returnId: R1004 } });
  lg = run([P.p123, P.pSide, accept]);
  const it = lg.items.find(i => i.key === 'code_101');
  assert.equal(it.kind, 'chargedNotReceived'); assert.equal(it.part.type, 'receipt');
  assert.equal(lg.products.code_100.net, 0);
});

test('החלפה לא ודאית (כמה מוצרים חסרים באותה כמות) — לא מנחשים איזה; כל צד מוצג בשמו', () => {
  const p = paper({ id: 'paper_290095150', kind: 'credit', number: '290095150', numerator: '95150', docDay: '2026-10-04', forReturnId: R1004,
    rows: [row(1, '101', 13), row(2, '459', 1)] });
  const lg = ledger([P.p123, p]);
  assert.ok(!lg.items.some(i => i.kind === 'swap' && i.swap.b === 'code_459'), 'אין "זיכתה חלומית במקום X" שנבחר באקראי');
  assert.ok(lg.items.some(i => i.kind === 'creditedNotReturned' && i.key === 'code_459'));
});

test('צילום חוזר של אותו נייר עם ספרה שגויה בתחילת המספר — אותו נומרטור, נספר פעם אחת', () => {
  const a = { ...P.p142, numerator: '95142' };
  const b = { ...P.p142, id: 'paper_280095142', number: '280095142', terminalNumber: null, numerator: '95142', timestamp: 9 };
  const lg = ledger([P.p123, P.pSide, P.p141, a, b]);
  assert.deepEqual([lg.states[a.id], lg.states[b.id]].sort(), ['counted', 'duplicate']);
  assert.deepEqual(Object.values(lg.products).filter(x => x.net).map(x => [x.key, x.net]), [['code_1231', 2]]);
  // "אלה שני ניירות שונים" — שניהם נספרים
  const lg2 = ledger([P.p123, P.pSide, P.p141, a, { ...b, distinctFrom: [a.id] }]);
  assert.equal(lg2.states[b.id], 'counted');
});

test('חודש סגור: שורה לחוסר בקליטה מלפני הסגירה לא מוציאה את כל נייר הזיכוי מהמאזן', () => {
  const rets = F.returns.map(r => r.id === R1001 ? { ...r, credited: false, creditStatus: null } : r);
  const lines = [row(1, '333', 2), row(2, '2387', 5), row(3, '401', 1), row(4, '238', 2), row(5, '2381', 5), row(6, '3604', 1)];
  const p = paper({ id: 'paper_290090900', kind: 'credit', number: '290090900', numerator: '90900', docDay: '2026-10-02', forReturnId: R1001, rows: lines });
  const lg = paperLedger({ recs: F.receipts, rets, papers: [p], from: '2026-09-01', closedThrough: '2026-09-30', asOf: '2026-10-05' });
  assert.equal(lg.states[p.id], 'counted');
  assert.ok(!lg.items.some(i => i.kind === 'returnNotCreditedYet' && i.part.id === R1001), 'ההחזרה מ-1.10 זוכתה בנייר');
});

// v130 (סבב 3): עם עודף סמוך של אותו מוצר — לא מנחשים תיקון (אולי חלק הגיע); החיוב נשאר "לבקש זיכוי"
test('עודף קטן סמוך של אותו מוצר — אין תיקון אוטומטי, החיוב נשאר; תשובה ישנה "כן, זה תיקון" עדיין קובעת', () => {
  const rc = F.receipts.find(r => r.id.startsWith('receipt_83b2692c'));
  const recs = F.receipts.map(r => r === rc ? { ...rc, items: rc.items.concat([{ productId: 'code_100', code: '100', name: 'לחם אחיד', qty: 1, noteQty: 0 }]) } : r);
  const run = ps => paperLedger({ recs, rets: F.returns, papers: ps, from: '2026-09-01', asOf: '2026-10-05' });
  const set = [P.p141, P.p142];
  let lg = run(set);
  assert.deepEqual(lg.items.filter(i => i.key === 'code_100').map(i => [i.kind, i.units, i.state]), [['paperChargeNotReceived', 12, 'problem']]);
  assert.deepEqual(lg.autoDeclared, []);
  // תשובה ישנה "כן, זה תיקון" (מלפני v130) — במקום הזיהוי האוטומטי, לא בנוסף
  const decl = declared({ id: 'decl_corr_x', declare: 'correction', docDay: P.p141.docDay, rows: [{ line: 1, itemCode: '100', productId: 'code_100', qty: 13 }], standsFor: { returnId: R1004, chargePaperId: P.p141.id } });
  lg = run(set.concat([decl]));
  assert.deepEqual(lg.items.filter(i => i.key === 'code_100').map(i => [i.kind, i.units]), [['receivedNotCharged', 1]]);
  assert.deepEqual(lg.autoDeclared, []);
});

test('נתונים פגומים (שיוך משתמש שאינו רשימה, שורה ריקה, פריטים שאינם רשימה) — המאזן לא נופל', () => {
  const bad = [
    paper({ id: 'p1', kind: 'credit', docDay: '2026-10-04', rows: [row(1, '101', 1)], attach: { by: 'user', type: null, rowTargets: 'x' } }),
    paper({ id: 'p2', kind: 'credit', docDay: '2026-10-04', rows: [row(1, '101', 1)], attach: { by: 'user', type: null, rowTargets: [null] } }),
    declared({ id: 'd1', declare: 'correction', rows: [null], standsFor: {} })
  ];
  const recs = F.receipts.concat([{ id: 'rc_bad', docDate: '2026-10-03', items: { a: 1 } }]);
  const rets = F.returns.concat([{ id: 'rt_bad', docDate: '2026-10-03', items: 'x' }]);
  assert.doesNotThrow(() => paperLedger({ recs, rets, papers: bad, from: '2026-09-01', asOf: '2026-10-05' }));
});


// ===== סבב סקירה שלישי =====
test('נייר זיכוי לחוסרים בקליטה, כשרק החזרות מלפני תחילת המאזן חולקות איתו מוצר — נספר על הקליטה (לא "מחוץ לתקופה")', () => {
  const p = paper({ id: 'paper_290090056', kind: 'credit', number: '290090056', numerator: '90056', docDay: '2026-09-01', rows: [row(1, '233', 1), row(2, '3604', 1)] });
  const lg = ledger([p]);
  assert.equal(lg.states[p.id], 'counted');
  assert.deepEqual(lg.placed.find(x => x.id === p.id).attach.rowTargets.map(t => t.type), ['receipt', 'receipt']);
  const base = ledger([]);
  assert.deepEqual(Object.values(lg.products).filter(x => x.net).map(x => [x.key, x.net]), Object.values(base.products).filter(x => x.net).map(x => [x.key, x.net]));
});

test('תיקון שמזוהה לבד סוגר את ההחזרה; החלפה עד 20 אגורות נסגרת והחוסר הנפרד נשאר פתוח בכרטיס ההחזרה', () => {
  const lg = ledger([P.p141, P.p142]);
  assert.deepEqual([lg.docViews[R1004].open, lg.docViews[R1004].gap], [[], 0], 'התיקון התקזז — אין מה לבקש על ההחזרה');
  const rets = F.returns.map(r => r.id === R1004 ? { ...r, credited: false } : r);
  const lg2 = paperLedger({ recs: F.receipts, rets, papers: [P.p123, P.pSide], from: '2026-09-01', asOf: '2026-10-05' });
  const sw = lg2.items.find(i => i.kind === 'autoSwap');
  assert.ok(sw && sw.swap.returnId === R1004);
  assert.deepEqual(lg2.docViews[R1004].open.map(id => lg2.items.find(i => i.id === id).kind), ['returnedNotCredited']);
  assert.deepEqual(lg2.docViews[R1004].mainIds, [P.p123.id], 'הנייר הראשי לפי התפקיד, לא לפי הסדר');
});

// v130 (סקירה 2): נייר שרוב שורותיו לא מתאימות לאף החזרה — בלי שאלה ובלי לנחש החזרה: כל שורה לפי היעד שלה.
// 458 שלא נמצא לו מקום — "ברמן זיכתה שלא החזרת — לבדוק" (התראה, לא בליעה); בחירה של המשתמש נשמרת וסוגרת
test('נייר מעורב (רוב השורות חוסרים בקליטה) — לא נספר עד שבוחרים, והחוסרים נשארים גלויים; בחירה של המשתמש נשמרת', () => {
  const rows = [row(1, '233', 1), row(2, '1231', 2), row(3, '458', 2)];
  const p = paper({ id: 'paper_290090238', kind: 'credit', number: '290090238', numerator: '90238', docDay: '2026-10-05', rows });
  const lg = ledger([p]);
  assert.equal(lg.states[p.id], 'needs-attach');
  assert.deepEqual(nets(lg), nets(ledger([])));
  assert.ok(brief(lg).some(b => b[0] === 'chargedNotReceived' && b[1] === 'code_233'), '233 — עדיין לבקש');
  const base = api.ledgerDocBase(F.receipts.filter(r => storedReceiptDate(r) >= '2026-09-21'), F.returns.filter(r => ledgerReturnDay(r) >= '2026-09-21' && ledgerReturnDay(r) <= '2026-10-05'));
  const at = api.paperAttach({ ...p, forReturnId: R1004, userPick: true }, base, [], [p], '2026-09-01');
  assert.equal(at.type, 'return'); assert.equal(at.id, R1004);
  const lg2 = ledger([{ ...p, forReturnId: R1004, attach: { ...at, by: 'user' } }]);
  assert.equal(lg2.states[p.id], 'counted');
  assert.ok(!lg2.items.some(i => i.kind === 'creditedNotReturned' && i.key === 'code_458'), '458 נשלח בהחזרה של 4.10 — לא "זיכתה שלא החזרת"');
});

// ===== v130: הכל בקליטה, בלי שאלות =====
// נייר "ת.משלוח" קטן (141) נקלט כמו תעודת משלוח: "לא הגיע כלום" — כל שורותיו חוסר בקליטה. המאזן משייך:
// 1231 ×2 מול העודף של 4.10, ו-100 ×13 מזוהה לבד כתיקון של ברמן (נייר הזיכוי 142 שלידו זיכה 101 במקום).
const SMALL = { ...P.p141, kind: 'delivery', small: true };
const RC_SMALL = { id: 'rc_small_t', date: '2026-10-04', docDate: '2026-10-04', timestamp: 9, paperDocs: [{ kind: 'charge', number: '290095141', date: '04/10/2026', units: 15, lines: 2 }],
  items: [{ productId: 'code_100', code: '100', name: 'לחם אחיד ברמן', qty: 0, noteQty: 13 }, { productId: 'code_1231', code: '1231', name: 'לחמניות 10 בשקית', qty: 0, noteQty: 2 }] };

test('נייר קטן שנקלט ("לא הגיע כלום") עם 142: נשאר רק חוסר 1231 ×2; לחם אחיד מתקזז לבד כתיקון', () => {
  const papers = [SMALL, P.p142];
  const lg = paperLedger({ recs: F.receipts.concat([RC_SMALL]), rets: F.returns, papers, from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.states[SMALL.id], 'in-receipt', 'הנייר הקטן נספר בקליטה, לא כנייר חיוב');
  assert.deepEqual(brief(lg), [['chargedNotReceived', 'code_1231', 2, 'problem']]);
  assert.equal(text(lg, papers, 0), 'חוסר בקליטה של 5.10: לחמניות 10 בשקית ×2 — חויבת ולא קיבלת. לבקש זיכוי מהנהג');
  const auto = lg.items.find(i => i.kind === 'autoCorrection');
  assert.deepEqual([auto.key, auto.units, auto.decl.standsFor.receiptId], ['code_100', 13, RC_SMALL.id]);
  assert.equal(ledgerItemText(auto, lg, papers).text, 'תיקון של ברמן בנייר המשלוח הקטן 95141 מ-4.10: לחם אחיד ברמן ×13 — מבטל זיכוי שניתן על לחם אחיד ברמן במקום אחיד פרוס ברמן. התקזז, אין מה לבקש');
  assert.deepEqual(nets(lg), { code_1231: 2 });
  assert.equal(lg.placed.find(p => p.id === P.p142.id).attach.role, 'side', 'הנייר הקטן שלא הגיע לידו — 142 משלים, כמו ליד נייר חיוב');
});

// v133 — התשובה "כן, זה תיקון" מ-v128 על נייר החיוב 95141 (היום: נייר משלוח קטן שנקלט, בלי receiptId בתשובה). היא כבר
// לא חלה ("הוחלפה"), ועד v132 עוד חסמה את הזיהוי של התיקון — כך שאף אחד לא קיזז, ולחם אחיד ×13 נראה "חויבת ולא
// קיבלת" (6.10.2026, מהגיבוי של אסף). עכשיו — כמו בלי התשובה: רק 1231 ×2, והתיקון מזוהה לבד.
test('תשובה ישנה "כן, זה תיקון" על 95141, שהיום נקלט כנייר קטן — לא חוסמת את הזיהוי: רק 1231 ×2; תשובה על הקליטה עצמה — חלה, בלי כפל', () => {
  const ret = F.returns.find(x => (x.docDate || x.date) === '2026-10-04').id;
  const old = { schema: 1, id: 'decl_corr_v128', kind: 'declared', declare: 'correction', state: 'accepted', docDay: '2026-10-04', timestamp: 3, writtenBy: '128',
    standsFor: { chargePaperId: P.p141.id, returnId: ret }, rows: [{ line: 1, productId: 'code_100', itemCode: '100', qty: 13 }] };
  const papers = [SMALL, P.p142, old];
  const lg = paperLedger({ recs: F.receipts.concat([RC_SMALL]), rets: F.returns, papers, from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.states[old.id], 'superseded', 'התשובה הישנה כבר לא חלה');
  assert.deepEqual(brief(lg), [['chargedNotReceived', 'code_1231', 2, 'problem']], 'בלי "לחם אחיד ×13 חויבת ולא קיבלת"');
  assert.deepEqual(nets(lg), { code_1231: 2 });
  const auto = lg.items.find(i => i.kind === 'autoCorrection');
  assert.ok(auto, 'התיקון מזוהה לבד'); assert.deepEqual([auto.key, auto.units], ['code_100', 13]);
  // תשובה שנאמרה על הקליטה הזאת (receiptId) — חלה, והזיהוי לא מוסיף עוד אחד (בלי קיזוז כפול)
  const own = { ...old, id: 'decl_corr_own', standsFor: { ...old.standsFor, receiptId: RC_SMALL.id } };
  const lg2 = paperLedger({ recs: F.receipts.concat([RC_SMALL]), rets: F.returns, papers: [SMALL, P.p142, own], from: '2026-09-01', asOf: '2026-10-05' });
  assert.notEqual(lg2.states[own.id], 'superseded');
  assert.deepEqual(lg2.autoDeclared, [], 'התשובה מכסה — בלי זיהוי נוסף');
  assert.deepEqual(nets(lg2), { code_1231: 2 });
});

test('נייר קטן שצורף לקליטה של 5.10 — אותה תוצאה; בלי 142 — לחם אחיד ×13 "חויבת ולא קיבלת"; כשהסחורה שלו הגיעה — אין תיקון', () => {
  const RC1005 = 'receipt_92580828-0558-42fc-8e7e-2a4fa1560417';
  const recs = F.receipts.map(r => r.id !== RC1005 ? r : { ...r, paperDocs: r.paperDocs.concat([{ kind: 'charge', number: '290095141' }]),
    items: r.items.map(i => i.productId === 'code_1231' ? { ...i, noteQty: 22 } : i).concat([{ productId: 'code_100', code: '100', name: 'לחם אחיד ברמן', qty: 0, noteQty: 13 }]) });
  const lg = paperLedger({ recs, rets: F.returns, papers: [SMALL, P.p142], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual(brief(lg), [['chargedNotReceived', 'code_1231', 2, 'problem']]);
  assert.deepEqual(nets(lg), { code_1231: 2 });
  const alone = paperLedger({ recs: F.receipts.concat([RC_SMALL]), rets: F.returns, papers: [SMALL], from: '2026-09-01', asOf: '2026-10-05' });
  assert.ok(alone.items.some(i => i.kind === 'chargedNotReceived' && i.key === 'code_100' && i.units === 13 && i.state === 'problem'), 'אין נייר זיכוי סמוך — חוסר אמיתי');
  assert.deepEqual(alone.autoDeclared, []);
  const got = { ...RC_SMALL, items: RC_SMALL.items.map(i => ({ ...i, qty: i.noteQty })) };
  const lgot = paperLedger({ recs: F.receipts.concat([got]), rets: F.returns, papers: [SMALL, P.p142], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual(lgot.autoDeclared, [], 'הסחורה הגיעה — אין מה לתקן');
  assert.equal(lgot.products.code_100.net, 0);
});

// ===== v130 — ממצאי הסקירה: בלי שאלות, אבל חוסר אמיתי לא נבלע =====
const R1001_LINES = [row(1, '333', 2), row(2, '2387', 5), row(3, '401', 1), row(4, '238', 2), row(5, '2381', 5)];
const smallRc = (id, day, num, items) => ({ id, date: day, docDate: day, timestamp: 9, paperDocs: [{ kind: 'charge', number: num }], items });

test('סקירה 1: נייר קטן שלא הגיע, ליד הנייר הראשי של החזרה — לא "תיקון"; החוסר נשאר "חויבת ולא קיבלת"', () => {
  const sm = paper({ id: 'paper_290094991', kind: 'delivery', small: true, number: '290094991', terminalNumber: '290094991', docDay: '2026-10-02', rows: [row(1, '101', 2)] });
  const rc = smallRc('rc_small_r1', '2026-10-02', '290094991', [{ productId: 'code_101', code: '101', name: 'אחיד פרוס', qty: 0, noteQty: 2 }]);
  const cred = paper({ id: 'paper_290094990', kind: 'credit', number: '290094990', terminalNumber: '290094990', docDay: '2026-10-02', rows: R1001_LINES });
  const lg = paperLedger({ recs: F.receipts.concat([rc]), rets: F.returns, papers: [sm, cred], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.placed.find(p => p.id === cred.id).attach.role, 'main', 'נייר חיוב סמוך לא הופך את הנייר הראשי ל"משלים"');
  assert.deepEqual(lg.autoDeclared, []);
  assert.ok(brief(lg).some(b => b[0] === 'chargedNotReceived' && b[1] === 'code_101' && b[2] === 2));
});

test('סקירה 1ב: שורה של נייר קטן שיש לה עודף בקליטה סמוכה — אינה מועמדת לתיקון (גם כש-344 ×2 אושר ברישום)', () => {
  const rets = F.returns.map(r => r.id !== R1004 ? r : { ...r, items: r.items.map(i => i.productId === 'code_344' ? (({ noteQty, ...rest }) => rest)(i) : i) });
  const lg = paperLedger({ recs: F.receipts.concat([RC_SMALL]), rets, papers: [SMALL, P.p142], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual(nets(lg), { code_1231: 2 }, 'החוסר האמיתי של 1231 ×2 נשאר');
  assert.deepEqual(lg.autoDeclared.map(d => [d.rows[0].productId, d.rows[0].qty, d.standsFor.other]), [['code_100', 13, 'code_101']]);
});

test('סקירה 2: שורת זיכוי אחת לא מסבירה שני חיובים — זוג לא חד-משמעי לא מתקזז, שני החיובים "לבקש זיכוי"', () => {
  // 1220 נשלח בהחזרה של 4.10 עצמה — חיוב עליו אינו "תיקון" (סבב 5); אז 101 ×13 מסביר רק את 100 ×13
  const ch = { ...P.p141, rows: [row(1, '100', 13), row(2, '1220', 13)] };
  const lg = ledger([ch, P.p142]);
  assert.deepEqual(lg.autoDeclared.map(d => d.rows[0].productId), ['code_100'], 'שורת זיכוי אחת — חיוב אחד');
  assert.deepEqual(nets(lg), { code_1220: 13 }, '1220 ×13 נשאר "לבקש זיכוי"');
  assert.ok(!lg.items.some(i => i.state === 'question'));
  // שני חיובים על מוצרים שלא בהחזרה — זוג לא חד-משמעי: אף אחד לא מתקזז
  const ch2 = { ...P.p141, rows: [row(1, '100', 13), row(2, '9301', 13)] };
  const lg2 = ledger([ch2, P.p142]);
  assert.deepEqual(lg2.autoDeclared, []);
  assert.deepEqual(nets(lg2), { code_100: 13, code_9301: 13 });
});

test('סקירה 3: נייר קטן מיום שיש בו קליטה בלי נייר — לא נחשב כנקלט; "צולמה ועוד לא נקלטה"', () => {
  const bare = { id: 'rc_bare_1003', date: '2026-10-03', docDate: '2026-10-03', timestamp: 20, noDoc: true, items: [{ productId: 'code_101', code: '101', name: 'x', qty: 10 }] };
  const sm = paper({ id: 'paper_290094950', kind: 'delivery', small: true, number: '290094950', terminalNumber: '290094950', docDay: '2026-10-03', rows: [row(1, '458', 3)] });
  const big = { ...sm, id: 'paper_244700000', small: undefined, number: '244700000', terminalNumber: null };
  const lg = paperLedger({ recs: F.receipts.concat([bare]), rets: F.returns, papers: [sm, big], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.states[sm.id], 'awaiting-receipt');
  assert.ok(lg.items.some(i => i.kind === 'deliveryNotReceived' && i.paper.id === sm.id && i.state === 'problem'));
  assert.equal(lg.states[big.id], 'in-receipt', 'תעודה גדולה — כמו קודם: הקליטה בלי נייר מאותו יום היא כנראה היא');
});

test('סקירה 4+5: נייר ראשי שחסרה בו שורה (שאושרה ברישום) — v141: חוסר מיד; נייר קטן סמוך לא מסתיר', () => {
  const cred = paper({ id: 'paper_290094990', kind: 'credit', number: '290094990', terminalNumber: '290094990', docDay: '2026-10-02', rows: R1001_LINES.filter(r => r.itemCode !== '401') });
  const sm = paper({ id: 'paper_290094991', kind: 'delivery', small: true, number: '290094991', terminalNumber: '290094991', docDay: '2026-10-02', rows: [row(1, '101', 7)] });
  const rc = smallRc('rc_small_r4', '2026-10-02', '290094991', [{ productId: 'code_101', code: '101', name: 'x', qty: 0, noteQty: 7 }]);
  const run = (recs, asOf) => paperLedger({ recs, rets: F.returns, papers: [sm, cred], from: '2026-09-01', asOf });
  const lg = run(F.receipts.concat([rc]), '2026-10-05');
  assert.equal(lg.placed.find(p => p.id === cred.id).attach.role, 'main');
  const it = lg.items.find(i => i.kind === 'returnedNotCredited' && (i.keys || []).some(k => k.key === 'code_401'));
  // v141: חוסר חלקי בתעודת הזיכוי — חוסר מיד, גם כשהאישור הרשום כלל את 401 (לא מחכים 3 משלוחים)
  assert.equal(it.state, 'problem');
  assert.match(ledgerItemText(it, lg, [sm, cred]).text, /^חסר זיכוי על .* — לבקש זיכוי מהנהג$/);
});

// סבב 2: התפקיד לפי הכיסוי גם בבחירה לבד — בחירה לא נכונה נותנת לכל היותר התראת שווא (220), ולא מעלימה כלום
test('סקירה 6: נייר שמתאים בשוויון לכמה החזרות — לא נספר (לא מנחשים), ושום מוצר לא משתנה', () => {
  const R1 = { id: 'ret_r1', date: '2026-10-02', docDate: '2026-10-02', timestamp: 11, credited: true, items: [{ productId: 'code_450', code: '450', name: 'חלה', qty: 2 }, { productId: 'code_349', code: '349', name: 'z', qty: 4 }] };
  const R2 = { id: 'ret_r2', date: '2026-10-03', docDate: '2026-10-03', timestamp: 12, credited: true, items: [{ productId: 'code_450', code: '450', name: 'חלה', qty: 2 }, { productId: 'code_220', code: '220', name: 'y', qty: 1 }] };
  const rets = F.returns.concat([R1, R2]);
  const p = paper({ id: 'paper_290095000', kind: 'credit', number: '290095000', terminalNumber: '290095000', docDay: '2026-10-03', rows: [row(1, '450', 2)] });
  const base = paperLedger({ recs: F.receipts, rets, papers: [], from: '2026-09-01', asOf: '2026-10-05' });
  const lg = paperLedger({ recs: F.receipts, rets, papers: [p], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.states[p.id], 'needs-attach');
  assert.deepEqual(nets(lg), nets(base));
});
// ===== v130 — סבב סקירה 2 =====
const RC1002 = 'receipt_83b2692c-09e3-467f-91c0-05eddd06bc38';
// 2.10: החזרה של 2387 ×q, נייר הזיכוי שלה (95201), ובמספר הבא נייר "ת.משלוח" קטן (95202) על 458 ×q שלא הגיעו
function tieScene(q, smallKind = 'delivery') {
  const RX = { id: 'returns_rx_1002', date: '2026-10-02', docDate: '2026-10-02', timestamp: 5, credited: true, items: [{ productId: 'code_2387', code: '2387', name: 'x', qty: q }] };
  const C = paper({ id: 'paper_290095201', kind: 'credit', number: '290095201', terminalNumber: '290095201', docDay: '2026-10-02', rows: [row(1, '2387', q)] });
  const S = paper({ id: 'paper_290095202', kind: smallKind, ...(smallKind === 'delivery' ? { small: true } : {}), number: '290095202', terminalNumber: '290095202', docDay: '2026-10-02', rows: [row(1, '458', q)] });
  const recs = smallKind !== 'delivery' ? F.receipts : F.receipts.map(r => r.id !== RC1002 ? r : { ...r, paperDocs: [{ kind: 'delivery', number: '244700111' }, { kind: 'delivery', number: '290095202' }],
    items: r.items.map(i => i.productId === 'code_458' ? { ...i, noteQty: (Number(i.noteQty ?? i.qty) || 0) + q } : i) });
  return paperLedger({ recs, rets: F.returns.concat([RX]), papers: [C, S], from: '2026-09-01', asOf: '2026-10-05' });
}

test('סבב 2 א: נייר זיכוי שמכסה את כל ההחזרה (גם כשיש לה "שוות" ישנות) אינו "זיכוי משלים" — החוסר ב-458 לא מתקזז', () => {
  for (const kind of ['delivery', 'charge']) {
    const lg = tieScene(2, kind);
    assert.deepEqual(lg.autoDeclared, [], kind);
    assert.ok(brief(lg).some(b => b[1] === 'code_458' && b[2] === 2), kind + ': 458 ×2 — לבקש זיכוי');
  }
  assert.deepEqual(tieScene(7).autoDeclared, [], 'בלי שוויון — אותו דבר');
});

test('סבב 2 ב: שורת זיכוי ש"כן, זה תיקון" (מגרסה קודמת) כבר הסבירה — לא מסבירה חיוב נוסף', () => {
  const R = { id: 'ret_4l', date: '2026-10-02', docDate: '2026-10-02', timestamp: 6, credited: true, items: ['450', '349', '220', '119'].map(c => ({ productId: 'code_' + c, code: c, name: c, qty: 2 })) };
  const side = paper({ id: 'paper_290095201', kind: 'credit', number: '290095201', terminalNumber: '290095201', docDay: '2026-10-02', forReturnId: 'ret_4l', rows: [row(1, '450', 2)] });
  const a = paper({ id: 'paper_290095202', kind: 'charge', number: '290095202', terminalNumber: '290095202', docDay: '2026-10-02', rows: [row(1, '101', 2)] });
  const b = paper({ id: 'paper_290095203', kind: 'charge', number: '290095203', terminalNumber: '290095203', docDay: '2026-10-02', rows: [row(1, '458', 2)] });
  const yes = declared({ id: 'decl_corr_a', declare: 'correction', docDay: '2026-10-02', rows: [row(1, '101', 2)], standsFor: { returnId: 'ret_4l', chargePaperId: a.id } });
  const run = ps => paperLedger({ recs: F.receipts, rets: F.returns.concat([R]), papers: ps, from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(run([side, b]).autoDeclared.length, 1, 'לבד — זוג חד-משמעי');
  const lg = run([side, a, b, yes]);
  assert.deepEqual(lg.autoDeclared, [], 'השורה כבר הסבירה את 101');
  assert.ok(brief(lg).some(x => x[1] === 'code_458' && x[2] === 2), '458 ×2 — לבקש זיכוי');
});

test('סבב 2 ג: שיוך משתמש שנשמר בגרסה קודמת עם "משלים" (בגלל נייר חיוב סמוך) — התפקיד מחושב מחדש לפי הכיסוי', () => {
  const small = { id: R1004, date: '2026-10-04', docDate: '2026-10-04', timestamp: 7, credited: true, creditStatus: 'open',
    items: [{ productId: 'code_101', code: '101', name: 'אחיד פרוס ברמן', qty: 13 }, { productId: 'code_344', code: '344', name: 'x', qty: 2, noteQty: 0 },
      { productId: 'code_238', code: '238', name: 'y', qty: 1, noteQty: 0 }, { productId: 'code_450', code: '450', name: 'חלה', qty: 7 }] };
  const rets = F.returns.filter(r => r.id !== R1004).concat([small]);
  const stored = { ...P.p142, attach: { type: 'return', id: R1004, role: 'side', rowTargets: [{ line: 0, type: 'return', id: R1004 }, { line: 1, type: null, id: null }, { line: 2, type: 'return', id: R1004 }, { line: 3, type: 'return', id: R1004 }], by: 'user' } };
  const lg = paperLedger({ recs: F.receipts, rets, papers: [stored, P.p141], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.placed.find(p => p.id === P.p142.id).attach.role, 'main');
  assert.deepEqual(lg.autoDeclared, []);
  assert.ok(brief(lg).some(b => b[1] === 'code_100' && b[2] === 13));
});

test('סבב 2 ד: תיקון מול חוסר בקליטה נרשם במרכזת ביום של הקליטה; ומוצג לפי הנייר הקטן, לא כ"תשובה שלך"', () => {
  const rc = { ...RC_SMALL, date: '2026-10-05', docDate: '2026-10-05' };
  const lg = paperLedger({ recs: F.receipts.concat([rc]), rets: F.returns, papers: [SMALL, P.p142], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.autoDeclared.length, 1);
  const adj = api.ledgerMatrixAdjust(lg, '2026-10-05', '2026-10-05', [SMALL, P.p142]).filter(x => x.key === 'code_100');
  assert.deepEqual(adj.map(x => [x.day, x.credit]), [['2026-10-05', 13]], 'באותו יום כמו החיוב של הקליטה');
  assert.deepEqual(api.ledgerMatrixAdjust(lg, '2026-10-04', '2026-10-04', [SMALL, P.p142]).filter(x => x.key === 'code_100'), []);
  assert.deepEqual(lg.docViews[rc.id].papers.filter(id => /^auto_corr/.test(id)), [], 'לא מזהה פנימי של תיקון');
  assert.ok(lg.docViews[rc.id].papers.includes(SMALL.id));
});

test('סבב 2 ה: שני ניירות קטנים שונים עם אותו תוכן — השני לא "נקלט" בגלל התוכן של הראשון; חיוב כפול נשאר', () => {
  const mk = n => paper({ id: 'paper_2900' + n, kind: 'delivery', small: true, number: '2900' + n, terminalNumber: '2900' + n, docDay: '2026-10-04', rows: [row(1, '1231', 2)] });
  const A = mk('95150'), B = mk('95153');
  const doc = { docNumber: A.number, docDate: '04/10/2026', rows: [{ itemCode: '1231', quantity: 2 }] };
  const rc = { id: 'rc_a', date: '2026-10-04', docDate: '2026-10-04', timestamp: 9, paperDocs: [{ number: A.number }], paperScan: { response: { scan: { documents: [doc] } } },
    items: [{ productId: 'code_1231', code: '1231', name: 'x', qty: 2, noteQty: 2 }] };
  const lg = paperLedger({ recs: F.receipts.concat([rc]), rets: F.returns, papers: [A, B], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(api.paperFingerprint(B), api.receiptScanFingerprints(rc)[0], 'אותו תוכן בדיוק');
  assert.equal(lg.states[A.id], 'in-receipt');
  assert.equal(lg.states[B.id], 'awaiting-receipt');
  assert.ok(lg.items.some(i => i.kind === 'deliveryNotReceived' && i.paper.id === B.id && i.state === 'problem'));
  assert.equal(ledgerItemText(lg.items.find(i => i.kind === 'deliveryNotReceived'), lg, [A, B]).text, 'נייר המשלוח הקטן 95153 מ-4.10 צולם ועוד לא נקלט');
});

test('סבב 2 ו: בחודש סגור לא מצמידים נייר לבד להחזרה מדורגת נמוך שבתקופה — החוסר של אוקטובר לא נבלע', () => {
  const two = (id, d) => ({ id, date: d, docDate: d, timestamp: 40, credited: true, items: [{ productId: 'code_450', code: '450', name: 'חלה', qty: 2 }, { productId: 'code_349', code: '349', name: 'z', qty: 1 }] });
  const rets = F.returns.concat([two('ret_sepA', '2026-09-28'), two('ret_sepB', '2026-09-29'),
    { id: 'ret_oct', date: '2026-10-01', docDate: '2026-10-01', timestamp: 41, credited: true, items: [{ productId: 'code_450', code: '450', name: 'חלה', qty: 2 }] }]);
  const recs = F.receipts.concat([{ id: 'rc_oct_short349', date: '2026-10-02', docDate: '2026-10-02', timestamp: 42, items: [{ productId: 'code_349', code: '349', name: 'z', qty: 0, noteQty: 1 }] }]);
  const p = paper({ id: 'paper_290095400', kind: 'credit', number: '290095400', terminalNumber: '290095400', docDay: '2026-10-01', rows: [row(1, '450', 2), row(2, '349', 1)] });
  const live = paperLedger({ recs, rets, papers: [p], from: '2026-09-01', closedThrough: '2026-09-30', asOf: '2026-10-05' });
  assert.ok(['outside', 'needs-attach'].includes(live.states[p.id]), 'לא נספר בתקופה');
  assert.ok(brief(live).some(b => b[1] === 'code_349' && b[2] === 1), 'החוסר של 349 ב-2.10 נשאר');
});

test('סבב 2 ז: כרטיס הנייר — רק השורה שזוהתה כתיקון מסומנת "(התקזז)"', () => {
  const ch = { ...P.p141, rows: [row(1, '100', 13), row(2, '1231', 2), row(3, '100', 2)] };
  const lg = ledger([ch, P.p142]);
  assert.deepEqual(lg.autoDeclared.map(d => [d.standsFor.line, d.rows[0].qty]), [[0, 13]]);
  assert.ok(brief(lg).some(b => b[0] === 'paperChargeNotReceived' && b[1] === 'code_100' && b[2] === 2), 'השורה השנייה של 100 — לבקש זיכוי');
});

// ===== v130 — סבב סקירה 3 =====
test('סבב 3 א: נייר זיכוי שמתאים בשוויון לכמה החזרות — לא ראיה לתיקון; החיוב הסמוך נשאר "לבקש זיכוי"', () => {
  const C = paper({ id: 'paper_290095210', kind: 'credit', number: '290095210', terminalNumber: '290095210', docDay: '2026-10-02', rows: [row(1, '2387', 2)] });
  const ch = paper({ id: 'paper_290095211', kind: 'charge', number: '290095211', terminalNumber: '290095211', docDay: '2026-10-02', rows: [row(1, '1244', 2)] });
  const lg = ledger([C, ch]);
  assert.equal(lg.states[C.id], 'needs-attach', 'מתאים בשוויון (2387 ×2 הוחזר ב-24.9, 28.9, 29.9 ו-1.10) — לא נספר');
  assert.deepEqual(lg.autoDeclared, []);
  assert.ok(brief(lg).some(b => b[1] === 'code_1244' && b[2] === 2), '1244 ×2 — לבקש זיכוי');
  // אותו דבר בנייר "ת.משלוח" קטן שנקלט (0 מתוך 2)
  const sm = { ...ch, kind: 'delivery', small: true };
  const rc = { id: 'rc_s3a', date: '2026-10-02', docDate: '2026-10-02', timestamp: 9, paperDocs: [{ number: ch.number }], items: [{ productId: 'code_1244', code: '1244', name: 'x', qty: 0, noteQty: 2 }] };
  const ls = paperLedger({ recs: F.receipts.concat([rc]), rets: F.returns, papers: [C, sm], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual(ls.autoDeclared, []);
  assert.ok(brief(ls).some(b => b[1] === 'code_1244' && b[2] === 2));
});

test('סבב 3 ב: נייר זיכוי בלי החזרה אחת — לא נספר עד שבוחרים, ולכן לא נספר פעמיים; החוסר בקליטה נשאר', () => {
  const R = { id: 'ret_510', date: '2026-10-05', docDate: '2026-10-05', timestamp: 50, credited: true, items: [{ productId: 'code_220', code: '220', name: 'y', qty: 3 }] };
  const rc = { id: 'rc_510b', date: '2026-10-05', docDate: '2026-10-05', timestamp: 51, paperDocs: [{ number: '244799993' }], items: [
    { productId: 'code_220', code: '220', name: 'y', qty: 1, noteQty: 4 }, { productId: 'code_649', code: '649', name: 'a', qty: 0, noteQty: 2 }, { productId: 'code_3604', code: '3604', name: 'b', qty: 0, noteQty: 1 }] };
  const p = paper({ id: 'paper_290095300', kind: 'credit', number: '290095300', terminalNumber: '290095300', docDay: '2026-10-05', rows: [row(1, '649', 2), row(2, '3604', 1), row(3, '220', 3)] });
  const lg = paperLedger({ recs: F.receipts.concat([rc]), rets: F.returns.concat([R]), papers: [p], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.states[p.id], 'needs-attach', 'סבב 4: לא נספר עד שבוחרים — לא מנחשים לאן שורת ההחזרה');
  assert.ok(brief(lg).some(b => b[1] === 'code_220' && b[2] === 3), 'החוסר של 220 ×3 בקליטה נשאר');
});

test('סבב 3 ג: "כן, זה תיקון" ישן על נייר חיוב בלי נומרטור — שורת הזיכוי שהסבירה אותו חסומה גם כאן', () => {
  const R = { id: 'ret_4l', date: '2026-10-02', docDate: '2026-10-02', timestamp: 6, credited: true, items: ['450', '349', '220', '119'].map(c => ({ productId: 'code_' + c, code: c, name: c, qty: 2 })) };
  const side = paper({ id: 'paper_290095201', kind: 'credit', number: '290095201', terminalNumber: '290095201', docDay: '2026-10-02', forReturnId: 'ret_4l', rows: [row(1, '450', 2)] });
  const a = paper({ id: 'paper_cap_a', kind: 'charge', number: null, terminalNumber: null, docDay: '2026-10-02', rows: [row(1, '101', 2)] });
  const b = paper({ id: 'paper_290095203', kind: 'charge', number: '290095203', terminalNumber: '290095203', docDay: '2026-10-02', rows: [row(1, '458', 2)] });
  const yes = declared({ id: 'decl_corr_a', declare: 'correction', docDay: '2026-10-02', rows: [row(1, '101', 2)], standsFor: { returnId: 'ret_4l', chargePaperId: a.id } });
  const lg = paperLedger({ recs: F.receipts, rets: F.returns.concat([R]), papers: [side, a, b, yes], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual(lg.autoDeclared, []);
  assert.ok(brief(lg).some(x => x[1] === 'code_458' && x[2] === 2));
});

test('סבב 3 ד: נייר חיוב ישן ששורה בו הגיעה בחלקה (עודף קטן מהשורה) — לא "תיקון"; מה שלא הגיע — לבקש', () => {
  const R = { id: 'ret_9l', date: '2026-10-01', docDate: '2026-10-01', timestamp: 6, credited: true, items: ['220', '349', '119', '233'].map(c => ({ productId: 'code_' + c, code: c, name: c, qty: 4 })) };
  const C = paper({ id: 'paper_290095221', kind: 'credit', number: '290095221', terminalNumber: '290095221', docDay: '2026-10-02', forReturnId: 'ret_9l', rows: [row(1, '220', 4)] });
  const ch = paper({ id: 'paper_290095220', kind: 'charge', number: '290095220', terminalNumber: '290095220', docDay: '2026-10-02', rows: [row(1, '450', 4)] });
  const rc = { id: 'rc_s3d', date: '2026-10-02', docDate: '2026-10-02', timestamp: 9, paperDocs: [{ number: '244799994' }], items: [{ productId: 'code_450', code: '450', name: 'חלה', qty: 12, noteQty: 10 }] };
  const lg = paperLedger({ recs: F.receipts.concat([rc]), rets: F.returns.concat([R]), papers: [C, ch], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual(lg.autoDeclared, []);
  assert.equal(lg.products.code_450.net, 2, 'הגיעו 2 מתוך 4 — 2 לבקש');
});

// ===== v130 — סבב סקירה 4: לא מנחשים לאיזו החזרה; נייר שלא ברור — לא נספר =====
test('סבב 4 א: אחרי סגירת חודש, נייר שניצח רק כי ההחזרה בתקופה — לא ראיה לתיקון; החיוב נשאר', () => {
  const C = paper({ id: 'paper_290095210', kind: 'credit', number: '290095210', terminalNumber: '290095210', docDay: '2026-10-02', rows: [row(1, '2387', 2)] });
  const ch = paper({ id: 'paper_290095211', kind: 'charge', number: '290095211', terminalNumber: '290095211', docDay: '2026-10-02', rows: [row(1, '1244', 2)] });
  for (const extra of [{ closedThrough: '2026-09-30' }, {}]) {
    const lg = ledger([C, ch], extra);
    assert.deepEqual(lg.autoDeclared, [], JSON.stringify(extra));
    assert.ok(brief(lg).some(b => b[1] === 'code_1244' && b[2] === 2), JSON.stringify(extra) + ': 1244 ×2 — לבקש זיכוי');
  }
});

test('סבב 4 ב: שני ניירות זיכוי זהים ושתי החזרות שוות — אף אחד לא "נדחף" להחזרה השנייה והופך לראיה לתיקון', () => {
  const A = { id: 'ret_a', date: '2026-10-03', docDate: '2026-10-03', timestamp: 21, credited: true, items: [{ productId: 'code_3604', code: '3604', name: 'x', qty: 2 }] };
  const B = { id: 'ret_b', date: '2026-10-02', docDate: '2026-10-02', timestamp: 22, credited: true, items: ['3604', '349', '220', '119'].map(c => ({ productId: 'code_' + c, code: c, name: c, qty: 2 })) };
  // שני ניירות אמיתיים (כל מספר תואם לנומרטור שלו) — לא צילום כפול
  const mk = n => paper({ id: 'paper_2900' + n, kind: 'credit', number: '2900' + n, terminalNumber: '2900' + n, numerator: n, docDay: '2026-10-03', rows: [row(1, '3604', 2)] });
  const ch = paper({ id: 'paper_290095233', kind: 'charge', number: '290095233', terminalNumber: '290095233', numerator: '95233', docDay: '2026-10-03', rows: [row(1, '1244', 2)] });
  const lg = paperLedger({ recs: F.receipts, rets: F.returns.concat([A, B]), papers: [mk('95231'), mk('95232'), ch], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual([lg.states.paper_290095231, lg.states.paper_290095232], ['needs-attach', 'needs-attach']);
  assert.deepEqual(lg.autoDeclared, []);
  assert.ok(brief(lg).some(b => b[1] === 'code_1244' && b[2] === 2));
});

test('סבב 4 ג: זיכוי שכבר רשום על חוסר בקליטה + החזרה שעוד לא זוכתה + הנייר עצמו — לא נספר פעמיים; החסר בהחזרה נשאר', () => {
  // מוצרים שלא מופיעים בהחזרות של התקופה (רק בהחזרה הזו) — כמו בממצא
  const rc = { id: 'rc_s1', date: '2026-10-02', docDate: '2026-10-02', timestamp: 31, paperDocs: [{ number: '244799995' }],
    items: [{ productId: 'code_9101', code: '9101', name: 'a', qty: 2, noteQty: 5 }, { productId: 'code_9102', code: '9102', name: 'b', qty: 0, noteQty: 1 }, { productId: 'code_9103', code: '9103', name: 'c', qty: 0, noteQty: 1 }],
    shortCreditUnits: [{ productId: 'code_9101', qty: 3, noteNumber: '290095400' }, { productId: 'code_9102', qty: 1, noteNumber: '290095400' }, { productId: 'code_9103', qty: 1, noteNumber: '290095400' }] };
  const R = { id: 'ret_s1', date: '2026-09-27', docDate: '2026-09-27', timestamp: 32, credited: false, items: [{ productId: 'code_9101', code: '9101', name: 'a', qty: 3 }] };
  const p = paper({ id: 'paper_290095400', kind: 'credit', number: '290095400', terminalNumber: '290095400', docDay: '2026-10-02', rows: [row(1, '9101', 3), row(2, '9102', 1), row(3, '9103', 1)] });
  const run = ps => paperLedger({ recs: F.receipts.concat([rc]), rets: F.returns.concat([R]), papers: ps, from: '2026-09-01', asOf: '2026-10-05' });
  const before = run([]).products.code_9101.net, after = run([p]);
  assert.equal(before, 3, 'לפני הצילום: 9101 ×3 בהחזרה שלא זוכתה');
  assert.equal(after.products.code_9101.net, 3, 'אחרי הצילום — עדיין 3');
  assert.ok(after.items.some(i => (i.keys || [{ key: i.key }]).some(k => k.key === 'code_9101') && i.state !== 'info'), 'ומוצג');
});

test('סבב 4 ד: זיכוי רשום על חוסר + נייר של שורה אחת + שתי החזרות שוות שלא זוכו — לא נספר; החסר בהחזרות נשאר', () => {
  const rc = { id: 'rc_S', date: '2026-10-03', docDate: '2026-10-03', timestamp: 33, paperDocs: [{ number: '244799996' }],
    items: [{ productId: 'code_450', code: '450', name: 'חלה', qty: 0, noteQty: 2 }], shortCreditUnits: [{ productId: 'code_450', qty: 2, noteNumber: '290095500' }] };
  const two = (id, d) => ({ id, date: d, docDate: d, timestamp: 34, credited: false, items: [{ productId: 'code_450', code: '450', name: 'חלה', qty: 2 }] });
  const rets = F.returns.concat([two('ret_A', '2026-10-01'), two('ret_B', '2026-10-02')]);
  const p = paper({ id: 'paper_290095500', kind: 'credit', number: '290095500', terminalNumber: '290095500', docDay: '2026-10-03', rows: [row(1, '450', 2)] });
  const run = ps => paperLedger({ recs: F.receipts.concat([rc]), rets, papers: ps, from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(run([p]).products.code_450.net, run([]).products.code_450.net, 'הצילום לא סוגר את מה שחסר בהחזרות');
});

test('סבב 4 ה: עודף בקליטה מחודש שנסגר (בתוך החלון) — גם הוא חוסם "תיקון" במאזן החי', () => {
  const R = { id: 'ret_9l', date: '2026-10-01', docDate: '2026-10-01', timestamp: 6, credited: true, items: ['220', '349', '119', '233'].map(c => ({ productId: 'code_' + c, code: c, name: c, qty: 4 })) };
  const C = paper({ id: 'paper_290095221', kind: 'credit', number: '290095221', terminalNumber: '290095221', docDay: '2026-10-02', forReturnId: 'ret_9l', rows: [row(1, '220', 4)] });
  const ch = paper({ id: 'paper_290095220', kind: 'charge', number: '290095220', terminalNumber: '290095220', docDay: '2026-10-02', rows: [row(1, '450', 4)] });
  const rc = { id: 'rc_s4e', date: '2026-09-30', docDate: '2026-09-30', timestamp: 9, paperDocs: [{ number: '244799997' }], items: [{ productId: 'code_450', code: '450', name: 'חלה', qty: 12, noteQty: 10 }] };
  const lg = paperLedger({ recs: F.receipts.concat([rc]), rets: F.returns.concat([R]), papers: [C, ch], from: '2026-09-01', closedThrough: '2026-09-30', asOf: '2026-10-05' });
  assert.deepEqual(lg.autoDeclared, []);
  assert.ok(brief(lg).some(b => b[1] === 'code_450'), '450 — לבקש');
});

// ===== v130 — סבב סקירה 5 =====
const it5 = (c, qty, noteQty) => ({ productId: 'code_' + c, code: c, name: c, qty, ...(noteQty != null ? { noteQty } : {}) });
// 1.10: נייר "ת.משלוח" קטן 95101 — 233 ×2 שלא הגיעו (נקלט עם התעודה הגדולה: 6 מתוך 8)
const S5 = paper({ id: 'paper_290095101', kind: 'delivery', small: true, number: '290095101', terminalNumber: '290095101', docDay: '2026-10-01', rows: [row(1, '233', 2)] });
const A5 = { id: 'rc_1001', date: '2026-10-01', docDate: '2026-10-01', timestamp: 20, paperDocs: [{ number: '244700001' }, { number: '290095101' }], items: [it5('233', 6, 8)] };
const C5 = paper({ id: 'paper_290095200', kind: 'credit', number: '290095200', terminalNumber: '290095200', docDay: '2026-10-03', rows: [row(1, '233', 2)] });
const later5 = ['2026-10-04', '2026-10-05'].map((d, i) => ({ id: 'rc_l' + i, date: d, docDate: d, timestamp: 40 + i, paperDocs: [{ number: '24470001' + i }], items: [it5('101', 5, 5)] }));

test('סבב 5 א: זיכוי שסומן "התקבל בזיכוי" (עם מספר הנייר) וגם צולם — נצמד לקליטה שלו, לא לחוסר של הנייר הקטן', () => {
  const B = { id: 'rc_1003', date: '2026-10-03', docDate: '2026-10-03', timestamp: 30, paperDocs: [{ number: '244700002' }], items: [it5('233', 3, 5)],
    shortCreditUnits: [{ id: 'scu1', productId: 'code_233', name: '233', qty: 2, source: 'credit-note', noteNumber: '290095200', at: 1 }] };
  const lg = paperLedger({ recs: [A5, B, ...later5], rets: [], papers: [S5, C5], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual(lg.placed.find(p => p.id === C5.id).attach.rowTargets.map(t => t.type + ':' + t.id), ['receipt:rc_1003']);
  assert.equal(lg.products.code_233.net, 2, 'החוסר של הנייר הקטן (233 ×2) נשאר');
  assert.ok(brief(lg).some(b => b[1] === 'code_233' && b[2] === 2 && b[3] === 'problem'));
});

test('סבב 5 א2: נייר זיכוי של החזרה שזוכתה (שורה אחת) שתואם גם לחוסר של נייר קטן — לא נספר עד שבוחרים; החוסר נשאר', () => {
  const R = { id: 'ret_1003', date: '2026-10-03', docDate: '2026-10-03', timestamp: 25, credited: true, items: [it5('233', 2)] };
  const B = { id: 'rc_1003', date: '2026-10-03', docDate: '2026-10-03', timestamp: 30, paperDocs: [{ number: '244700002' }], items: [it5('101', 5, 5)] };
  const lg = paperLedger({ recs: [A5, B, ...later5], rets: [R], papers: [S5, C5], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.states[C5.id], 'needs-attach');
  const it = lg.items.find(i => i.kind === 'needsAttach');
  assert.equal(it.why, 'registered'); assert.deepEqual(it.ask, ['ret_1003']);
  assert.match(ledgerItemText(it, lg, [S5, C5]).text, /לא ברור על מה הזיכוי .* לא נספר עד שתבחר$/);
  assert.equal(ledgerItemText(it, lg, [S5, C5]).actions.at(-1).label, 'זיכוי לחוסר בקליטה של 1.10 (הנייר הקטן)', 'v131: הבחירה האחרונה — החוסר בקליטה המסוימת, לא "לא שייך להחזרה"');
  assert.equal(ledgerItemText(it, lg, [S5, C5]).actions.at(-1).receiptId, 'rc_1001');
  assert.equal(lg.products.code_233.net, 2);
});

test('סבב 5 ב: נייר זיכוי שרשום כזיכוי לחוסר — לא "זיכוי משלים" של החזרה, ולא ראיה לתיקון', () => {
  const R = { id: 'ret_1001', date: '2026-10-01', docDate: '2026-10-01', timestamp: 6, credited: true, items: ['450', '349', '220', '119'].map(c => it5(c, 2)) };
  const big = { id: 'rc_1003', date: '2026-10-03', docDate: '2026-10-03', timestamp: 30, paperDocs: [{ number: '244700003' }, { number: '290095301' }], items: [it5('450', 3, 5), it5('458', 0, 2)],
    shortCreditUnits: [{ productId: 'code_450', qty: 2, noteNumber: '290095300' }] };
  const note = paper({ id: 'paper_290095300', kind: 'credit', number: '290095300', terminalNumber: '290095300', docDay: '2026-10-03', rows: [row(1, '450', 2)] });
  const sm = paper({ id: 'paper_290095301', kind: 'delivery', small: true, number: '290095301', terminalNumber: '290095301', docDay: '2026-10-03', rows: [row(1, '458', 2)] });
  const lg = paperLedger({ recs: [big, ...later5], rets: [R], papers: [note, sm], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual(lg.autoDeclared, []);
  assert.ok(brief(lg).some(b => b[1] === 'code_458' && b[2] === 2), '458 ×2 שלא הגיע — לבקש');
});

test('סבב 5 ג: הנייר הראשי של ההחזרה צולם אבל ממתין לבחירה — אין "תיקון" על חיוב אמיתי באותו יום', () => {
  const recs = [{ id: 'rc_1001', date: '2026-10-01', docDate: '2026-10-01', items: [it5('900', 5)] },
    { id: 'rc_1004', date: '2026-10-04', docDate: '2026-10-04', items: [it5('900', 5), it5('301', 0, 1), it5('302', 0, 1), it5('303', 0, 1)] },
    { id: 'rc_1005', date: '2026-10-05', docDate: '2026-10-05', items: [it5('900', 5)] }];
  const rets = [{ id: 'ret_R', date: '2026-10-03', docDate: '2026-10-03', credited: true, creditStatus: 'ok', items: [it5('201', 2), it5('202', 3), it5('203', 13)] }];
  const M = paper({ id: 'paper_M', kind: 'credit', number: '290000500', docDay: '2026-10-04', rows: [row(1, '201', 2), row(2, '202', 3), row(3, '301', 1), row(4, '302', 1), row(5, '303', 1)] });
  const S = paper({ id: 'paper_S', kind: 'credit', number: '290000502', docDay: '2026-10-04', rows: [row(1, '203', 13)] });
  const C = paper({ id: 'paper_C', kind: 'charge', number: '290000503', docDay: '2026-10-04', rows: [row(1, '400', 13)] });
  const lg = paperLedger({ recs, rets, papers: [M, S, C], from: '2026-09-01', asOf: '2026-10-05' });
  assert.equal(lg.states[M.id], 'needs-attach');
  assert.deepEqual(lg.autoDeclared, []);
  assert.equal(lg.products.code_400.net, 13);
});

test('סבב 5 ד: הזיכוי השגוי עצמו כבר צולם ונספר בהחזרה — לא מקזזים את החיוב שוב (חוסר אמיתי אחר של המוצר נשאר)', () => {
  // החזרה של 5 שורות שזוכתה; הזיכוי הראשון בשני ניירות (כל אחד "משלים"): אחד זיכה 101 ×15 (2 שהוחזרו + 13 שהיו צריכים להיות 119)
  const R = { id: 'ret_5l', date: '2026-10-02', docDate: '2026-10-02', timestamp: 6, credited: true, items: [it5('101', 2), it5('119', 13), it5('220', 2), it5('349', 2), it5('233', 2)] };
  const n1 = paper({ id: 'paper_290095501', kind: 'credit', number: '290095501', terminalNumber: '290095501', docDay: '2026-10-02', forReturnId: 'ret_5l', rows: [row(1, '101', 15), row(2, '220', 2)] });
  const n2 = paper({ id: 'paper_290095504', kind: 'credit', number: '290095504', terminalNumber: '290095504', docDay: '2026-10-02', forReturnId: 'ret_5l', rows: [row(1, '349', 2), row(2, '233', 2)] });
  const ch = paper({ id: 'paper_290095502', kind: 'charge', number: '290095502', terminalNumber: '290095502', docDay: '2026-10-02', rows: [row(1, '101', 13)] });
  const fix = paper({ id: 'paper_290095503', kind: 'credit', number: '290095503', terminalNumber: '290095503', docDay: '2026-10-02', forReturnId: 'ret_5l', rows: [row(1, '119', 13)] });
  // חוסר אמיתי אחר של 101 (13) בקליטה מאוחרת
  const short = { id: 'rc_s5d', date: '2026-10-04', docDate: '2026-10-04', timestamp: 50, paperDocs: [{ number: '244700099' }], items: [it5('101', 0, 13)] };
  const lg = paperLedger({ recs: [...later5, short], rets: [R], papers: [n1, n2, ch, fix], from: '2026-09-01', asOf: '2026-10-05' });
  assert.deepEqual(lg.autoDeclared, []);
  assert.equal(lg.products.code_101.net, 13, 'החוסר האמיתי של 101 ×13 נשאר');
});
