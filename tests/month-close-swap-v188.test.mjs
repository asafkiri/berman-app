// v188 — סגירת חודש מול החשבונית לא הופכת החלפה שנסגרה לבד לשני פריטים אדומים.
// 7.12.2026, על הגיבוי של בעל העסק (נמצא בזמן העבודה על 187, ונרשם שם ב"מה עוד פתוח"): ברמן מזכה כל שבוע את החלה הקלועה
// בתור חלה מרובעת, באותו מחיר — בהחזרות מ-21.11 (נייר 97318), מ-28.11 (97623) ומ-5.12 (97970). המאזן סוגר כל החלפה כזו
// לבד ("לידיעה … אותו מחיר, התקזז. אין מה לבקש"). אבל "סגור את נובמבר מול החשבונית" הוסיף למאזן החי שני פריטים אדומים על
// ההחזרה מ-5.12 — "עודף זיכוי על חלה מרובעת ברמן ×1 … (החזרת 3, זוכו 4)" ו"חסר זיכוי על חלה קלועה ברמן ×1 … לבקש זיכוי
// מהנהג" — בזמן שכרטיס ההחזרה (מהמאזן המלא) אמר "זוכתה … אין מה לעשות". כך גם ב-186.
// הסיבה (index.html: paperLedger, ledgerPre, ledgerDocGaps): לפני שהמאזן סוגר החלפה כזו הוא בודק אם העודף אולי שייך להחזרה
// קודמת של אותו מוצר (עד שבועיים לפני) או לחוסר בקליטה סמוכה, שעוד לא זוכו (v141) — גם בחודש שנסגר. שם הבדיקה ראתה רק מה
// שנרשם בתעודה, בלי הניירות שזיכו אותה, ולכן ההחזרות מ-21.11 ומ-28.11 נראו "עוד לא זוכו". מ-188 על תעודה שלפני תחילת
// המאזן החי עונה המאזן המלא — אחרי הניירות (גם של החודש החדש), ההחלפות והתשובות (ledgerPre → opts.preGaps). אותה בדיקה
// בדיוק הייתה גם בזיהוי תיקון של ברמן (v130: "עודף בקליטה סמוכה — חלק ממה שחויב הגיע"), והיא תוקנה איתה.
// מה שלא השתנה: בלי חודש סגור — כלום; המאזן המלא, הכרטיסים והמרכזת — כלום; תעודה שהמאזן המלא אינו מכיר (לפני תחילת
// המאזן כולו) — לפי מה שנרשם בה, כמו עד 187; ותעודה שבאמת לא זוכתה עדיין חוסמת את ההחלפה, כמו במאזן המלא.
// כל הנתונים כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json, והנתונים של אוקטובר שבו לתיקון של ברמן), באותם
// מוצרים, כמויות, ימים ושעות כמו המקרה, בלי שאר השורות של כל החזרה; מספרי הניירות מומצאים (99318 במקום 97318, 99623
// במקום 97623, 99970 במקום 97970). הגיבוי של בעל העסק אינו במאגר.
// הרצה: TZ=Asia/Jerusalem node --test tests/month-close-swap-v188.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const name = code => (L.products.find(p => p.id === 'code_' + code) || {}).name || code;
const day = d => '2026-12-' + String(d).padStart(2, '0');
const NOV = '2026-11-30';

// closedThrough — עד איזה יום נסגר מול החשבונית; from — תחילת המאזן כולו (ledgerFrom; בלעדיו — 1.9.2026)
function app(papersList, { returns = [], receipts = [], today = day(7), closedThrough = '', from = '' } = {}) {
  const r = runtime({ data: { ...fixture(), products: structuredClone(L.products) } });
  r.context.testL = structuredClone({ receipts, returns, papers: papersList });
  r.context.testWrites = [];
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '${today}'; ledgerClosedThrough = '${closedThrough}'; ledgerClosedHistory = []; ${from ? `ledgerFrom = '${from}';` : ''}
    runCloudTask = async (label, task) => { testWrites.push(task); return true; }; runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
  return helpers(r);
}
function helpers(r) {
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  r.close = d => r.run(`ledgerClosedThrough = '${d}'; ledgerInvalidate();`);
  // מה שהמאזן אומר: "[מצב] המשפט" (lg: המאזן החי, או 'fullLedger()' — המאזן המלא, שממנו הכרטיסים)
  r.items = (lg = 'currentLedger()') => r.j(`${lg}.items.map(i => '[' + i.state + '] ' + ledgerItemText(i, ${lg}, ledgerAllPapers(${lg})).text)`).map(strip);
  // ההחלפות: "מה שחסר>מה שזוכה במקומו*כמות@החזרה" (+ settled — נסגרה לבד)
  r.swaps = (lg = 'currentLedger()') => r.j(`${lg}.swaps.map(s => s.a.slice(5) + '>' + s.b.slice(5) + '*' + s.q + '@' + s.returnId + (s.settled ? ' settled' : ''))`);
  r.auto = (lg = 'currentLedger()') => r.j(`${lg}.autoDeclared.map(d => d.id)`);
  // מה שהמאזן החי יודע על התעודות שלפניו (v188): { 'סוג:מזהה|מוצר': gap }
  r.preGaps = () => r.j('ledgerPre(ledgerLiveStart()).preGaps || null');
  r.states = () => r.j(`Object.fromEntries(returns.map(x => [x.id, returnStateNow(x)]))`);
  r.card = id => strip(r.run(`returnCardInReceipts(returns.find(x => x.id === '${id}'))`));
  r.ledgerTop = () => { r.run(`currentView = 'ledger'; renderLedger();`); const t = strip(r.node('app').innerHTML); return t.slice(0, t.indexOf('ניירות אחרונים') === -1 ? t.length : t.indexOf('ניירות אחרונים')).trim(); };
  r.removedBy = d => r.run(`ledgerOpenRemovedBy('${d}')`);
  // הסיכום החודשי (המרכזת)
  r.month = m => r.j(`(() => { const d = receiptRangeData('${m}-01', monthLastDay('${m}'));
    return { net: d.netEx, fair: d.fairEx, credited: d.creditedEx, claimUnits: d.openClaimUnits, overUnits: d.overUnits, swapShort: d.swapShort, swapOver: d.swapOver }; })()`);
  r.writes = () => r.j('testWrites.length');
  return r;
}
// תעודת חזרות: timestamp — מתי נשלחה
const ret = (id, date, time, rows, extra = {}) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T' + time + ':00'), sentTo: 'קבוצה בוואטסאפ', ...extra,
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty })) });
// קליטה: docDate — היום של המשלוח; timestamp — מתי נשמרה. rows: [קוד, התקבל, חויב]
const rec = (date, time, rows = [['101', 10, 10]]) => ({ id: 'rc_' + date + '_' + time, date, docDate: date, timestamp: Date.parse(date + 'T' + time + ':00'),
  items: rows.map(([code, qty, noteQty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty, noteQty })) });
// נייר שנקרא נכון: בלוק הסיכום (unitsOk, linesOk) וה"ביקורת" (checkOk) תואמים. shot — מתי צולם
const SURE = { unitsOk: true, linesOk: true, checkOk: true, scanStatus: 'agreed' };
const paper = (kind, number, rows, docDay, shot, extra = {}) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind, kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: null,
  headerText: kind === 'credit' ? 'ח.משלוח החזרה יבש' : 'ח.משלוח', timestamp: Date.parse(shot || docDay + 'T08:00:00'),
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: name(code), qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { ...SURE }, ...extra });
const credit = (number, rows, docDay, shot, extra) => paper('credit', number, rows, docDay, shot, extra);

// ===== המקרה, כמו בגיבוי של 7.12 =====
// שלוש החזרות של חלה מרובעת (450) וחלה קלועה (451), וכל אחת זוכתה בנייר שלה בחלה מרובעת בלבד: מה שהוחזר ממנה, ועוד הקלועה
const R2111 = () => ret('ret_2111', '2026-11-21', '19:31', [['450', 3], ['451', 2], ['238', 9], ['242', 10]]);
const P318 = () => credit('290099318', [['238', 9], ['242', 10], ['450', 5]], '2026-11-22', '2026-11-23T06:55:00');
const R2811 = () => ret('ret_2811', '2026-11-28', '20:14', [['450', 3], ['451', 3], ['238', 4], ['242', 20]]);
const P623 = () => credit('290099623', [['238', 4], ['242', 20], ['450', 6]], '2026-11-29', '2026-11-30T07:11:00');
const R512 = () => ret('ret_512', day(5), '18:31', [['101', 8], ['242', 17], ['450', 3], ['451', 1]]);
const P970 = () => credit('290099970', [['101', 8], ['242', 17], ['450', 4]], day(7), '2026-12-07T07:24:00');
const RECS = (more = []) => [rec(day(7), '07:20'), rec(day(4), '07:07', [['450', 10, 10], ['451', 10, 10]]), rec(day(3), '07:47', [['450', 10, 10]]), rec(day(2), '07:19'), rec(day(1), '07:10'),
  rec(NOV, '07:58'), rec('2026-11-29', '07:28'), rec('2026-11-27', '07:30', [['450', 10, 10], ['451', 10, 10]]), rec('2026-11-26', '07:30', [['450', 12, 12]])].concat(more);
const CASE = (more = {}) => app([P318(), P623(), P970()], { returns: [R512(), R2811(), R2111()], receipts: RECS(), ...more });

const SWAP = (q, d) => '[info] ברמן זיכתה ' + name('450') + ' ×' + q + ' במקום ' + name('451') + ' שהחזרת ב-' + d + ' — אותו מחיר, התקזז. אין מה לבקש';
const OVER512 = '[problem] עודף זיכוי על ' + name('450') + ' ×1 בהחזרה מ-5.12 (החזרת 3, זוכו 4) — לבדוק שהנייר נקרא נכון';
const SHORT512 = '[problem] חסר זיכוי על ' + name('451') + ' ×1 מההחזרה של 5.12 — לבקש זיכוי מהנהג';

test('המקרה: סגירת נובמבר — ההחלפה מ-5.12 נסגרת לבד, כמו בלי הסגירה וכמו במאזן המלא; הסגירה רק מוציאה מהמאזן', () => {
  const open = CASE(), closed = CASE({ closedThrough: NOV });
  // בלי הסגירה: שלוש ההחלפות נסגרות לבד — במאזן החי ובמאזן המלא
  assert.deepEqual(open.items(), [SWAP(2, '21.11'), SWAP(3, '28.11'), SWAP(1, '5.12')]);
  assert.deepEqual(open.items('fullLedger()'), open.items());
  assert.deepEqual(open.swaps(), ['451>450*2@ret_2111 settled', '451>450*3@ret_2811 settled', '451>450*1@ret_512 settled']);
  // "סגור את נובמבר" לא מוציא אף פריט פתוח (ההחלפות "לידיעה")
  assert.equal(open.removedBy(NOV), 0);
  // אחרי הסגירה: נשארת ההחלפה של דצמבר בלבד, סגורה לבד. עד 187 — OVER512 ו-SHORT512
  assert.deepEqual(closed.items(), [SWAP(1, '5.12')]);
  assert.deepEqual(closed.swaps(), ['451>450*1@ret_512 settled']);
  assert.ok(closed.items().every(t => open.items().includes(t)), 'הסגירה רק מוציאה מהמאזן — לא מוסיפה לו');
  // מה שהמאזן החי יודע על ההחזרות שלפניו: כל השורות שלהן סגורות (בניירות ובהחלפות שלהן) — ולכן העודף מ-5.12 אינו שלהן
  const pre = closed.preGaps();
  assert.deepEqual(['ret_2111', 'ret_2811'].flatMap(id => ['450', '451', '238', '242'].map(c => pre['return:' + id + '|code_' + c])), [0, 0, 0, 0, 0, 0, 0, 0]);
  // מה שבעל העסק רואה: בראש המאזן "הכל מאוזן", והכרטיס של ההחזרה — כמו קודם, מהמאזן המלא
  assert.match(closed.ledgerTop(), /^מאזן מול ברמן .* — מ-1\.12 · עד 30\.11 נסגר מול החשבונית הכל מאוזן .* לידיעה \(1\) ברמן זיכתה חלה מרובעת ברמן ×1 במקום חלה קלועה ברמן שהחזרת ב-5\.12/);
  assert.doesNotMatch(closed.ledgerTop(), /עודף זיכוי|חסר זיכוי/);
  for (const r of [open, closed]) {
    assert.deepEqual(r.states(), { ret_512: 'done', ret_2811: 'done', ret_2111: 'done' });
    assert.match(r.card('ret_512'), /^תעודת חזרות \/ זיכוי זוכתה — נייר 99970 5\.12\.2026 · 18:31 .*ההחזרה זוכתה\. אין מה לעשות\./);
  }
  // המאזן המלא והמרכזת — לא השתנו בסגירה
  assert.deepEqual(closed.items('fullLedger()'), open.items('fullLedger()'));
  assert.deepEqual(closed.swaps('fullLedger()'), open.swaps('fullLedger()'));
  for (const m of ['2026-11', '2026-12']) assert.deepEqual(closed.month(m), open.month(m), m);
  // "פתח מחדש" — הכל כמו לפני הסגירה
  closed.close('');
  assert.deepEqual(closed.items(), open.items());
  assert.equal(open.writes() + closed.writes(), 0, 'חישוב בלבד — שום דבר לא נכתב לענן');
});

test('הבדיקה עצמה נשארת: החזרה מהחודש הסגור שבאמת לא זוכתה — העודף אולי שלה, וההחלפה לא נסגרת לבד, כמו במאזן המלא', () => {
  // ההחזרה מ-28.11 בלי שום נייר: לפי המאזן המלא חסרות בה 3 חלות מרובעות — אולי העודף מ-5.12 הוא שלה
  const mk = more => app([P970()], { returns: [R512(), R2811()], receipts: RECS(), ...more });
  const open = mk(), closed = mk({ closedThrough: NOV });
  assert.deepEqual(open.swaps('fullLedger()'), [], 'גם במאזן המלא — אין החלפה');
  assert.deepEqual(open.items('fullLedger()'), ['[problem] חסר זיכוי על ההחזרה מ-28.11 (4 מוצרים, 29 יח׳) — לא הגיעה תעודת זיכוי. לבקש זיכוי מהנהג', SHORT512]);
  assert.equal(closed.preGaps()['return:ret_2811|code_450'], 3);
  assert.deepEqual(closed.swaps(), []);
  // אחרי הסגירה ההחזרה מ-28.11 יצאה מהמאזן, והעודף מ-5.12 גלוי בשמו — כמו עד 187
  assert.deepEqual(closed.items(), [OVER512, SHORT512]);
});

test('חוסר בקליטה מהחודש הסגור: זוכה בנייר — כבר אינו מחכה לזיכוי; לא זוכה — חוסם את ההחלפה, כמו במאזן המלא', () => {
  // במשלוח של 30.11 חויבו 12 חלות מרובעות והגיעו 10 (בתוך השבוע שלפני הנייר 99970 מ-7.12)
  const SHORT = rec(NOV, '07:58', [['101', 10, 10], ['450', 10, 12]]);
  const mk = (list, more) => app(list.concat([P970()]), { returns: [R512()], receipts: RECS().filter(x => x.id !== SHORT.id).concat([SHORT]), ...more });
  // הנייר הקטן שזיכה את החוסר — מ-1.12 (מהחודש החדש, וכולו על הקליטה מהחודש הסגור), או מ-30.11
  for (const [label, small] of [['נייר מ-1.12', credit('290099640', [['450', 2]], day(1), '2026-12-02T06:49:00')], ['נייר מ-30.11', credit('290099640', [['450', 2]], NOV, '2026-12-01T06:49:00')]]) {
    const open = mk([small]), closed = mk([small], { closedThrough: NOV });
    assert.deepEqual(open.items(), [SWAP(1, '5.12')], label);
    assert.equal(closed.preGaps()['receipt:' + SHORT.id + '|code_450'], 0, label);
    assert.deepEqual(closed.items(), [SWAP(1, '5.12')], label + ' — עד 187: ' + [OVER512, SHORT512].join(' / '));
  }
  // בלי נייר — החוסר בקליטה פתוח: אין החלפה, לא במאזן המלא ולא במאזן החי אחרי הסגירה
  const open = mk([]), closed = mk([], { closedThrough: NOV });
  assert.deepEqual(open.swaps('fullLedger()'), []);
  assert.equal(closed.preGaps()['receipt:' + SHORT.id + '|code_450'], 2);
  assert.deepEqual(closed.swaps(), []);
  assert.deepEqual(closed.items(), [OVER512, SHORT512]);
});

test('תיקון של ברמן (v130) אחרי סגירת ספטמבר: עודף בקליטה מהחודש הסגור שנייר חיוב כבר חייב — אינו "חלק ממה שחויב הגיע"', () => {
  // הנתונים של אוקטובר: נייר החיוב 95141 מ-4.10 מחייב לחם אחיד ×13 שלא הגיע — תיקון שזוהה לבד (מבטל זיכוי שניתן על לחם
  // אחיד במקום אחיד פרוס). ב-30.9 הגיעו 15 לחם אחיד מול 13 שחויבו, ונייר חיוב מ-30.9 חייב את השניים
  const p100 = L.products.find(p => p.id === 'code_100');
  const EXC = { id: 'rc_exc_3009', date: '2026-09-30', docDate: '2026-09-30', timestamp: Date.parse('2026-09-30T07:30:00'), items: [{ productId: 'code_100', code: '100', name: p100.name, barcode: p100.barcode || '', qty: 15, noteQty: 13 }] };
  const CH = { ...L.papers.p141, id: 'paper_290095100', number: '290095100', terminalNumber: '290095100', numerator: '95100', docDay: '2026-09-30', kind: 'charge', timestamp: Date.parse('2026-10-01T06:30:00'),
    rows: [{ line: 1, itemCode: '100', productId: 'code_100', description: p100.name, barcode: p100.barcode || '', qty: 2, matchedBy: 'tnuva_code_exact' }], anchors: { units: 2, lines: 1, source: 'printed' } };
  const oct = (list, { exc = false, closedThrough = '' } = {}) => {
    const r = runtime({ data: { ...fixture(), products: structuredClone(L.products) } });
    r.context.testL = structuredClone({ receipts: (exc ? [EXC] : []).concat(L.receipts.slice().reverse()), returns: L.returns.slice().reverse(), papers: list });
    r.context.testWrites = [];
    r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '2026-10-05'; ledgerClosedThrough = '${closedThrough}'; ledgerClosedHistory = [];
      runCloudTask = async (label, task) => { testWrites.push(task); return true; }; runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
    return helpers(r);
  };
  const AUTO = 'auto_corr_paper_290095141_code_100_0';
  const FIXED = /^\[info\] תיקון של ברמן בנייר החיוב 95141 מ-4\.10 09:03: לחם אחיד ברמן ×13 — מבטל זיכוי שניתן על לחם אחיד ברמן במקום אחיד פרוס ברמן\. התקזז, אין מה לבקש$/;
  const NOT = '[problem] נייר החיוב 95141 מ-4.10 09:03 מחייב לחם אחיד ברמן ×13 שלא קיבלת — לבקש זיכוי מהנהג';
  const papersOf = ch => (ch ? [CH] : []).concat([L.papers.p141, L.papers.p142]);
  // העודף מ-30.9 חויב: במאזן המלא — תיקון; אחרי סגירת ספטמבר — גם במאזן החי (עד 187: NOT)
  const full = oct(papersOf(true), { exc: true }), closed = oct(papersOf(true), { exc: true, closedThrough: '2026-09-30' });
  assert.deepEqual(full.auto('fullLedger()'), [AUTO]);
  assert.equal(closed.preGaps()['receipt:rc_exc_3009|code_100'], 0);
  assert.deepEqual(closed.auto(), [AUTO]);
  assert.ok(closed.items().some(t => FIXED.test(t)), closed.items().join(' / '));
  assert.ok(!closed.items().includes(NOT));
  // העודף מ-30.9 לא חויב — חלק ממה שחויב הגיע: לא תיקון, לא במאזן המלא ולא במאזן החי, כמו עד 187
  const fullOpen = oct(papersOf(false), { exc: true }), closedOpen = oct(papersOf(false), { exc: true, closedThrough: '2026-09-30' });
  assert.deepEqual(fullOpen.auto('fullLedger()'), []);
  assert.equal(closedOpen.preGaps()['receipt:rc_exc_3009|code_100'], -2);
  assert.deepEqual(closedOpen.auto(), []);
  assert.ok(closedOpen.items().includes(NOT));
  // ובלי שום עודף ב-30.9 — תיקון, כמו תמיד
  assert.deepEqual(oct(papersOf(false), { closedThrough: '2026-09-30' }).auto(), [AUTO]);
});

test('תעודה שהמאזן המלא אינו מכיר (לפני תחילת המאזן כולו) — לפי מה שנרשם בה, כמו עד 187', () => {
  // המאזן כולו מתחיל ב-25.11, ונובמבר נסגר. ההחזרה מ-24.11 (בתוך השבועיים שלפני הנייר מ-7.12) — לפני תחילת המאזן כולו
  const R2411 = extra => ret('ret_2411', '2026-11-24', '19:31', [['450', 3], ['451', 2], ['238', 9]], extra);
  const mk = (r2411, list = []) => app(list.concat([P970()]), { returns: [R512(), r2411], receipts: RECS(), closedThrough: NOV, from: '2026-11-25' });
  // לא סומנה כמזוכה — "עוד לא זוכתה", גם כשנייר מתוך המאזן (25.11) זיכה אותה: הוא שלה ויצא מהמאזן, ולא נספר. גם המאזן
  // המלא עצמו אינו יודע — ושניהם מראים את שני הצדדים
  for (const r of [mk(R2411()), mk(R2411(), [credit('290099318', [['238', 9], ['450', 5]], '2026-11-25', '2026-11-26T06:55:00')])]) {
    assert.equal(r.preGaps()['return:ret_2411|code_450'], undefined, 'אינה ב-preGaps');
    assert.deepEqual(r.swaps(), []);
    assert.deepEqual(r.swaps('fullLedger()'), []);
    assert.deepEqual(r.items(), [OVER512, SHORT512]);
  }
  // סומנה כמזוכה (הדרך הישנה, בלי נייר) — אינה מחכה: ההחלפה נסגרת לבד, בשני המאזנים
  const done = mk(R2411({ credited: true, creditStatus: 'closed' }));
  assert.deepEqual(done.swaps(), ['451>450*1@ret_512 settled']);
  assert.deepEqual(done.swaps('fullLedger()'), ['451>450*1@ret_512 settled']);
  assert.deepEqual(done.items(), [SWAP(1, '5.12')]);
});

test('מה שהמאזן החי מקבל (preGaps): רק הקליטות וההחזרות שלפני תחילתו, בכל מוצר — אחרי הניירות וההחלפות', () => {
  // בנייר 99623 גם שורה של מוצר שלא הוחזר (לחם כוסמין ×1 — "עודף זיכוי … שלא החזרת"): היא אינה תעודה, ואין לה מקום כאן
  const P623x = () => credit('290099623', [['238', 4], ['242', 20], ['450', 6], ['344', 1]], '2026-11-29', '2026-11-30T07:11:00');
  const r = app([P623x(), P970()], { returns: [R512(), R2811()], receipts: [rec(day(7), '07:20'), rec(day(4), '07:07'), rec(NOV, '07:58')], closedThrough: NOV });
  assert.deepEqual(r.preGaps(), { 'receipt:rc_2026-11-30_07:58|code_101': 0, 'return:ret_2811|code_242': 0, 'return:ret_2811|code_450': 0, 'return:ret_2811|code_451': 0, 'return:ret_2811|code_238': 0 });
  assert.deepEqual(r.items(), [SWAP(1, '5.12')]);
});

test('בלי חודש סגור — המאזן החי לא מקבל כלום מהמאזן המלא, כמו עד 187', () => {
  const r = CASE();
  assert.deepEqual(r.j('ledgerPre(ledgerLiveStart())'), {});
  assert.equal(r.j('currentLedger().start'), '2026-09-01');
});

test('גרסה 188 בדף וב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 188, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
