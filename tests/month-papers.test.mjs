// v128 — הניירות מהנהג במרכזת החודשית, סגירת חודש מול החשבונית, ובלי "אישור" עיוור בכרטיס ההחזרה.
// על הנתונים של 19.8–5.10.2026 (tests/ledger-2026-10.json) ועל החזרות קטנות סינתטיות.
// מה שנבדק:
// - ספטמבר זהה בדיוק, עם ניירות ובלעדיהם (₪14,210.88); חודש לפני תחילת המאזן — בלי ניירות.
// - אוקטובר: בלי ניירות 4 יח׳ פתוחות (233, 344, 238); עם 141 ו-142 — רק 1231 ×2 (חיוב כפול, ₪17): השלוש נסגרות,
//   ו-100 ×13 מתקזז כתיקון של ברמן שזוהה לבד (v130; כמו "כן, זה תיקון"). גם כש-141 נקלט כנייר משלוח קטן.
//   השורה העליונה מראה את הניירות (עד 189 גם הפירוט היומי — שירד ב-190).
// - סגירת חודש: כפתור רק לחודש מלא שעבר ובתוך המאזן; הכתיבה ל-config/app; המאזן מתחיל ביום שאחרי,
//   והמרכזת של החודש הסגור לא משתנה; "פתח מחדש" מחזיר את הסגירה הקודמת. מ-192: חוסר פתוח (כאן 1231 ×2) — לפני
//   הסגירה שאלה עליו (openMonthCloseAsk); הבדיקות כאן עונות "עובר לחודש הבא", שאינו משנה את המרכזת של החודש הסגור.
// - כרטיס החזרה: בלי "אישור"; נייר שסגר — "זוכתה, אין מה לעשות"; "הכל זוכה במלואו" רק בבדיקה הידנית
//   ורק לתעודה שעוד לא אומתה.
// הרצה: node --test tests/month-papers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const RET410 = L.returns.find(x => (x.docDate || x.date) === '2026-10-04').id;
const corr = { schema: 1, kind: 'declared', state: 'accepted', docDay: '2026-10-04', timestamp: 2, id: 'decl_corr_1', declare: 'correction',
  rows: [{ line: 1, itemCode: '100', productId: 'code_100', qty: 13 }], standsFor: { returnId: RET410, chargePaperId: L.papers.p141.id } };

function app(papersList, opts = {}) {
  const r = runtime({ data: { ...fixture(), products: L.products } });
  r.context.testL = { receipts: opts.receipts || L.receipts.slice().reverse(), returns: opts.returns || L.returns.slice().reverse(), papers: papersList };
  r.context.testWrites = [];
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '${opts.today || '2026-10-05'}';
    runCloudTask = async (label, task) => { testWrites.push(structuredClone(task)); return true; }; runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
  r.month = (from, to) => JSON.parse(r.run(`JSON.stringify((() => { const d = receiptRangeData('${from}', '${to}');
    const row = c => { const x = d.matrix.list.find(q => q.code === c); return x ? { billed: x.billed, credited: x.credited, open: x.openUnits } : null; };
    return { net: d.netEx, fair: d.fairEx, open: d.openClaimUnits, papers: d.paperCount, days: d.paperDays, r1231: row('1231'), r100: row('100'), r233: row('233'), r344: row('344'), r238: row('238') }; })())`));
  return r;
}

test('ספטמבר זהה בדיוק עם ניירות ובלעדיהם; אוגוסט (לפני תחילת המאזן) — בלי ניירות', () => {
  const plain = app([]).month('2026-09-01', '2026-09-30');
  const withPapers = app([L.papers.p141, L.papers.p142, corr]).month('2026-09-01', '2026-09-30');
  assert.equal(plain.net, 14210.88);
  assert.deepEqual(withPapers, plain);
  assert.equal(withPapers.papers, 0);
  const aug = app([L.papers.p141, L.papers.p142]).month('2026-08-01', '2026-08-31');
  assert.deepEqual(aug, app([]).month('2026-08-01', '2026-08-31'));
});

test('אוקטובר: הניירות במרכזת — כמו המאזן', () => {
  const none = app([]).month('2026-10-01', '2026-10-31');
  assert.equal(none.open, 4, '233 ×1, 344 ×2, 238 ×1');
  assert.deepEqual([none.r233.open, none.r344.open, none.r238.open], [1, 2, 1]);
  const both = app([L.papers.p141, L.papers.p142]).month('2026-10-01', '2026-10-31');
  assert.equal(both.papers, 2);
  assert.deepEqual(both.days, { '2026-10-04': ['95141', '95142'] });
  assert.deepEqual(both.r1231, { billed: 42, credited: 1, open: 2 }, '141 חייב את העודף של 4.10 — ו-5.10 חויבה שוב: חיוב כפול');
  // v130: התיקון של ברמן מזוהה לבד (בלי "כן, זה תיקון") — הזיכוי הראשון זיכה 100, ונייר החיוב מבטל אותו
  assert.deepEqual(both.r100, { billed: 13, credited: 13, open: 0 }, '100 ×13 מ-141 — תיקון שזוהה לבד');
  assert.deepEqual([both.r233.open, both.r344.open, both.r238.open], [0, 0, 0], '142 זיכה אותם');
  assert.equal(both.open, 2, 'נשאר רק 1231 ×2');
  assert.equal(both.fair, none.fair, 'מה שבאמת מגיע לא משתנה — נייר אינו סחורה');
  assert.equal(Math.round((both.net - both.fair) * 100) / 100, 17, '2 × ₪8.50');
  // תשובה ישנה "כן, זה תיקון" — במקום הזיהוי, לא בנוסף
  const fixed = app([L.papers.p141, L.papers.p142, corr]).month('2026-10-01', '2026-10-31');
  assert.deepEqual(fixed, both);
});

// v130: נייר "ת.משלוח" קטן נקלט בקליטה ("לא הגיע כלום") — המרכזת זהה למה שהמאזן אומר: רק 1231 ×2
test('נייר קטן שנקלט בקליטה: במרכזת 100 מתקזז (תיקון שזוהה לבד), ונשאר 1231 ×2 — כמו עם נייר החיוב', () => {
  const small = { ...L.papers.p141, kind: 'delivery', small: true };
  const rcSmall = { id: 'rc_small_t', date: '2026-10-04', docDate: '2026-10-04', timestamp: 9, paperDocs: [{ kind: 'charge', number: '290095141', date: '04/10/2026', units: 15, lines: 2 }],
    items: [{ productId: 'code_100', code: '100', name: 'לחם אחיד ברמן', barcode: '498355', qty: 0, noteQty: 13 }, { productId: 'code_1231', code: '1231', name: 'לחמניות 10 בשקית', barcode: '498256', qty: 0, noteQty: 2 }] };
  const r = app([small, L.papers.p142], { receipts: [rcSmall].concat(L.receipts.slice().reverse()) });
  const m = r.month('2026-10-01', '2026-10-31');
  assert.deepEqual(m.r100, { billed: 13, credited: 13, open: 0 });
  assert.equal(m.r1231.open, 2);
  assert.equal(m.open, 2);
  assert.equal(r.run('currentLedger().count'), 1);
});

// v190: "פירוט יומי" (שם היו מספרי הניירות לכל יום) נמחק לבקשת בעל העסק — השורה העליונה נשארה
test('השורה העליונה מראה את הניירות (הפירוט היומי ירד ב-190)', () => {
  const r = app([L.papers.p141, L.papers.p142]);
  r.run(`document.getElementById('rcFrom').value = '2026-10-01'; document.getElementById('rcTo').value = '2026-10-31'; renderRangeResult('2026-10-01', '2026-10-31');`);
  const html = r.node('rcRangeResult').innerHTML;
  assert.match(html, /2 ניירות מהנהג/);
  assert.match(html, /תעודות משלוח וניירות חיוב/);
  assert.doesNotMatch(html, /הניירות מהנהג לא חושבו/);
  assert.doesNotMatch(html, /פירוט יומי/);
  // הניירות של כל יום עדיין בנתונים (paperDays) — רק התצוגה ירדה
  assert.deepEqual(JSON.parse(r.run('JSON.stringify(Object.values(lastRangeData.paperDays).flat().sort())')), ['95141', '95142']);
});

// config/app בענן מדומה: הטרנזקציה האמיתית (executeLedgerCloseTask) רצה מולו
function withConfig(r, cfg = {}) {
  r.context.testCfg = cfg;
  r.context.doc = (_db, ...path) => path.join('/');
  r.context.runTransaction = async (_db, fn) => fn({
    get: async () => ({ exists: () => true, data: () => JSON.parse(JSON.stringify(r.context.testCfg)) }),
    set: (_ref, data) => { r.context.testCfg = { ...r.context.testCfg, ...JSON.parse(JSON.stringify(data)) }; } });
  r.run(`runCloudTask = async (label, task) => { testWrites.push(JSON.parse(JSON.stringify(task)));
    try { if (task.op === 'ledger-close') await executeLedgerCloseTask(task); return true; } catch (e) { testWrites.push({ stale: e.code }); return false; } };`);
  return r;
}
const cfg = r => JSON.parse(JSON.stringify(r.context.testCfg));
const flush = async () => { for (let i = 0; i < 20; i++) await new Promise(res => setImmediate(res)); };
const ok = async r => { await r.events.get('confirmOk:click')(); await flush(); };
// v192: חלון השאלה על החוסרים (document.createElement('div') — בבדיקה תמיד אותו צומת); mc — לחיצה על כפתור בו (data-mc)
const mc = async (r, v, i) => { await r.events.get('new-div:click')({ target: { closest: s => s === '[data-mc]' ? { dataset: { mc: v, ...(i == null ? {} : { i: String(i) }) } } : null } }); await flush(); };
// סגירה בכפתור: עם חוסרים — "עובר לחודש הבא" על כל אחד ו"סגור"; בלי — "סגור חודש" בחלון האישור, כמו עד 191
const closeCarry = async (r, day) => { const n = r.run(`ledgerCloseLeaving('${day}').owed.length`); r.run(`closeLedgerMonth('${day}')`);
  if (!n) return ok(r);
  for (let i = 0; i < n; i++) await mc(r, 'carry', i);
  await mc(r, 'save'); };

test('סגירת חודש: רק חודש מלא שעבר; טרנזקציה על config; המאזן ממשיך ביום שאחרי; המרכזת של החודש לא משתנה; פתיחה מחדש', async () => {
  const r = withConfig(app([L.papers.p141, L.papers.p142], { today: '2026-11-03' }));
  const octBefore = r.month('2026-10-01', '2026-10-31');
  const box = from => r.run(`monthCloseHtml(receiptRangeData('${from}', monthLastDay('${from.slice(0, 7)}')))`);
  assert.match(box('2026-10-01'), /data-role="rc-month-close" data-day="2026-10-31"/);
  // v192: הפריט הפתוח (1231 ×2) הוא חוסר — לפני הסגירה תופיע עליו שאלה (עד 191: "פריט אחד פתוח במאזן ייצא ממנו בסגירה")
  assert.match(box('2026-10-01'), /יש חוסר פתוח — לפני הסגירה תופיע עליו שאלה: זוכה, או עובר לנובמבר\./);
  assert.doesNotMatch(box('2026-10-01'), /ייצא/);
  assert.equal(r.run(`monthCloseHtml(receiptRangeData('2026-11-01', '2026-11-30'))`), '', 'החודש הנוכחי — לא');
  assert.equal(r.run(`monthCloseHtml(receiptRangeData('2026-10-01', '2026-10-20'))`), '', 'חלק מחודש — לא');
  assert.equal(r.run(`monthCloseHtml(receiptRangeData('2026-08-01', '2026-08-31'))`), '', 'לפני תחילת המאזן — לא');
  r.run(`closeLedgerMonth('2026-10-31')`);
  assert.equal(r.node('new-div').id, 'monthCloseOverlay', 'v192: השאלה על החוסר — במקום חלון האישור');
  assert.match(r.node('new-div').innerHTML, /המאזן ימשיך מ-1\.11\.2026\. יש חוסר פתוח/);
  assert.equal(r.context.testWrites.length, 0, 'כלום לפני האישור');
  await mc(r, 'carry', 0);
  assert.equal(r.context.testWrites.length, 0, 'תשובה — עוד לא סגירה');
  await mc(r, 'save');
  const w = JSON.parse(JSON.stringify(r.context.testWrites.at(-1))); // (נוצר בתוך ה-vm — עותק רגיל, כדי להשוות כאן)
  assert.deepEqual([w.op, w.mode, w.day, w.expect, w.carry], ['ledger-close', 'close', '2026-10-31', '', [{ key: 'code_1231', from: '2026-09-01' }]]);
  assert.deepEqual([cfg(r).ledgerClosedThrough, cfg(r).ledgerClosedHistory, cfg(r).ledgerCarried], ['2026-10-31', [], [{ key: 'code_1231', from: '2026-09-01', through: '2026-10-31' }]]);
  assert.equal(r.run('ledgerClosedThrough'), '2026-10-31');
  assert.equal(r.run('currentLedger().start'), '2026-11-01');
  assert.deepEqual(JSON.parse(r.run(`JSON.stringify(currentLedger().items.map(i => [i.kind, i.state, i.units]))`)), [['carriedShort', 'problem', 2]],
    'הפריטים של אוקטובר יצאו מהמאזן — חוץ מהחוסר, שעבר לנובמבר');
  assert.deepEqual(r.month('2026-10-01', '2026-10-31'), octBefore, 'המרכזת של אוקטובר — עם הניירות שלו, כמו שהושוותה');
  assert.match(box('2026-10-01'), /נסגר מול החשבונית ✓[\s\S]*data-role="rc-month-reopen" data-day="2026-10-31"/);
  // הקליטה של 4.10 שהניירות סגרו — נשארת סגורה אחרי סגירת החודש (הסטטוס מהמאזן המלא)
  assert.equal(r.run(`receiptOpenNow(receipts.find(x => (x.docDate || x.date) === '2026-10-04'))`), false);
  r.run(`setView('ledger')`);
  assert.match(r.node('app').innerHTML, /עד 31\.10 נסגר מול החשבונית/);
  // פתיחה מחדש
  r.run(`reopenLedgerMonth('2026-10-31')`);
  await ok(r);
  assert.equal(cfg(r).ledgerClosedThrough, '');
  assert.deepEqual(cfg(r).ledgerCarried, [], 'מה שעבר בסגירה שנפתחה — נמחק');
  assert.equal(r.run('ledgerClosedThrough'), '');
  assert.equal(r.run('currentLedger().count'), 1, 'הפריט חזר (1231 ×2)');
  assert.deepEqual(JSON.parse(r.run(`JSON.stringify(currentLedger().items.filter(i => i.state === 'problem').map(i => i.kind))`)), ['chargedTwice'], 'כמו שהיה לפני הסגירה');
});

test('סגירות אחת אחרי השנייה, ופתיחה מחדש חוזרת לאחרונה שלפניה — גם כמה פעמים', async () => {
  const r = withConfig(app([], { today: '2026-12-02' }), { ledgerClosedThrough: '2026-09-30' });
  r.run(`ledgerClosedThrough = '2026-09-30';`);
  const step = async code => { r.run(code); await ok(r); };
  // v192: באוקטובר שלושה חוסרים (344 ×2 ו-238 ×1 מההחזרה של 4.10, 233 ×1 בקליטה של 4.10) — עוברים לנובמבר, ובסגירת
  // נובמבר נשאלים שוב ועוברים לדצמבר; כל סגירה זוכרת את שלה, ו"פתח מחדש" חוזר גם אליהן
  const carried = () => cfg(r).ledgerCarried.map(e => e.key + '>' + e.through).sort();
  const three = ['code_233', 'code_238', 'code_344'];
  await closeCarry(r, '2026-10-31');
  assert.deepEqual(carried(), three.map(k => k + '>2026-10-31'));
  await closeCarry(r, '2026-11-30');
  assert.deepEqual([cfg(r).ledgerClosedThrough, cfg(r).ledgerClosedHistory], ['2026-11-30', ['2026-09-30', '2026-10-31']]);
  assert.deepEqual(carried(), three.map(k => k + '>2026-10-31').concat(three.map(k => k + '>2026-11-30')).sort());
  assert.ok(cfg(r).ledgerCarried.every(e => e.from === '2026-10-01'), 'פתוחים מאז תחילת המאזן החי בסגירה הראשונה');
  await step(`reopenLedgerMonth('2026-11-30')`);
  assert.equal(r.run('ledgerClosedThrough'), '2026-10-31');
  assert.deepEqual(carried(), three.map(k => k + '>2026-10-31'));
  assert.match(r.run(`monthCloseHtml(receiptRangeData('2026-10-01', '2026-10-31'))`), /data-role="rc-month-reopen"/);
  await step(`reopenLedgerMonth('2026-10-31')`);
  assert.deepEqual([cfg(r).ledgerClosedThrough, cfg(r).ledgerClosedHistory, cfg(r).ledgerCarried], ['2026-09-30', [], []], 'ספטמבר נשאר סגור');
});

test('סגירה ישנה (טלפון אחר כבר סגר חודש מאוחר יותר) לא כותבת אחורה; ניסיון חוזר של סגירה שנשמרה — בלי כתיבה', async () => {
  const r = withConfig(app([], { today: '2026-12-02' }));
  r.run(`closeLedgerMonth('2026-09-30')`); // הכפתור של ספטמבר על המסך, כשעוד לא נסגר כלום
  r.context.testCfg = { ledgerClosedThrough: '2026-10-31', ledgerClosedHistory: [] }; // בינתיים טלפון אחר סגר את אוקטובר
  await ok(r);
  assert.equal(r.context.testWrites.at(-1).stale, 'stale-ledger-close');
  assert.equal(cfg(r).ledgerClosedThrough, '2026-10-31', 'אוקטובר נשאר סגור');
  // אותה פעולה שוב מהתור אחרי שנשמרה (התשובה אבדה) — הצלחה, בלי שינוי
  r.context.testCfg = { ledgerClosedThrough: '2026-11-30', ledgerClosedHistory: ['2026-10-31'] };
  await r.run(`executeLedgerCloseTask({ op: 'ledger-close', mode: 'close', day: '2026-11-30', expect: '2026-10-31', at: 1 })`);
  assert.deepEqual(cfg(r).ledgerClosedHistory, ['2026-10-31']);
  // פתיחה מחדש של חודש שכבר לא הסגירה הנוכחית — נדחית
  r.run(`ledgerClosedThrough = '2026-10-31'; reopenLedgerMonth('2026-10-31')`);
  await ok(r);
  assert.equal(r.context.testWrites.at(-1).stale, 'stale-ledger-close');
  assert.equal(cfg(r).ledgerClosedThrough, '2026-11-30');
});

const ret = (id, rows, extra = {}) => ({ id, date: '2026-10-03', credited: false, timestamp: Date.parse('2026-10-03T08:00:00'), sentTo: 'הנהג', ...extra,
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: (L.products.find(p => p.id === 'code_' + code) || {}).name || code, barcode: '', qty })) });
const creditPaper = (number, rows) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', number, terminalNumber: number, docDay: '2026-10-04', printedTime: '10:00', timestamp: Date.parse('2026-10-04T10:00:00'),
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: code, qty, productId: 'code_' + code, matchedBy: 'code' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { unitsOk: true, linesOk: true } });

test('כרטיס החזרה: בלי "אישור"; נייר שסגר — "אין מה לעשות"; "הכל זוכה במלואו" רק בבדיקה הידנית של תעודה שלא אומתה', async () => {
  const R = ret('ret_t1', [['101', 2], ['344', 1]]);
  const closed = app([creditPaper('290099001', [['101', 2], ['344', 1]])], { receipts: [], returns: [R] });
  const row = closed.run('retVerifyRowHtml(returns[0])');
  assert.match(row, /צולם ומתאים — ההחזרה זוכתה\. אין מה לעשות/);
  assert.doesNotMatch(row, /data-role="rv-approve"|data-role="rv-verify-inline"/);
  // והמרכזת סופרת את הזיכוי מהנייר — בלי "אישור"
  const m = closed.month('2026-10-01', '2026-10-31');
  assert.equal(m.r344 && m.r344.credited, 1);
  assert.equal(m.open, 0);
  // בלי נייר: בדיקה ידנית (עם שדה הסכום), בלי אישור
  const bare = app([], { receipts: [], returns: [ret('ret_t2', [['101', 2]])] });
  const html = bare.run('retVerifyRowHtml(returns[0])');
  assert.match(html, /data-role="rv-verify-inline" data-id="ret_t2"/);
  assert.match(html, /id="rvNote_ret_t2"/);
  assert.doesNotMatch(html, /data-role="rv-approve"/);
  await bare.click('rv-verify-inline', 'ret_t2');
  assert.equal(bare.run('currentView'), 'returnReconcile');
  assert.match(bare.node('app').innerHTML, /data-role="rv-all-credited"[^>]*>.*הכל זוכה במלואו/);
  await bare.click('rv-all-credited');
  assert.match(bare.node('confirmMsg').textContent, /כל 2 היחידות/);
  // תעודה שכבר אומתה — בבדיקה החוזרת אין "הכל זוכה" (האישור הוא רק לתעודה שעוד לא אומתה)
  const done = app([], { receipts: [], returns: [ret('ret_t3', [['101', 2]], { credited: true, creditStatus: 'ok' })] });
  await done.click('rv-open', 'ret_t3');
  assert.equal(done.run('currentView'), 'returnReconcile');
  assert.doesNotMatch(done.node('app').innerHTML, /data-role="rv-all-credited"/);
});

// ===== מה שהסקירה מצאה — כל מקרה עם נייר שתואם בדיוק למה שנרשם: המרכזת לא משתנה =====
const nm = c => (L.products.find(p => p.id === 'code_' + c) || {}).name || c;
const line = (c, qty, extra = {}) => ({ productId: 'code_' + c, code: c, name: nm(c), barcode: '', qty, ...extra });
const credit344 = r => r.month('2026-10-01', '2026-10-31').r344;

test('קישור זיכוי להחזרה קודמת (v87) + נייר ראשי שתואם — לא נספר פעמיים', () => {
  const R1 = { id: 'ret_a', date: '2026-10-01', credited: true, creditStatus: 'open', timestamp: 1, items: [line('344', 3, { noteQty: 2 })] };
  const R2 = { id: 'ret_b', date: '2026-10-03', credited: true, creditStatus: 'ok', timestamp: 2, items: [line('344', 2), line('101', 4)],
    creditAllocations: [{ id: 'l1', targetType: 'return', returnId: 'ret_a', items: [{ productId: 'code_344', code: '344', name: nm('344'), qty: 1 }] }] };
  const before = app([], { receipts: [], returns: [R1, R2] });
  const paper = { ...creditPaper('290099010', [['344', 3], ['101', 4]]), docDay: '2026-10-03', forReturnId: 'ret_b' };
  const after = app([paper], { receipts: [], returns: [R1, R2] });
  assert.equal(credit344(before).credited, 5);
  assert.deepEqual(credit344(after), credit344(before));
  assert.equal(after.run('fullLedger().docViews.ret_b.main'), true, 'הנייר — הראשי של ההחזרה');
});

test('זיכוי ששויך מההחזרה לחוסר בקליטה (v66/v123) + הנייר של ההחזרה — לא נספר פעמיים', () => {
  const split = (rcId, day) => [{ id: 'sp1', at: 1, receiptId: rcId, receiptDate: day, items: [{ productId: 'code_344', name: nm('344'), qty: 2 }], source: 'shortage-credit' }];
  const RC = (day) => ({ id: 'rc_s', date: day, timestamp: 1, items: [line('344', 3, { noteQty: 5 })],
    shortCreditUnits: [{ id: 'sp1', productId: 'code_344', name: nm('344'), qty: 2, fromReturnsId: 'ret_s', at: 1 }] });
  // א: 344 גם בהחזרה — הנייר מראה 4 (2 שהוחזרו + 2 לחוסר)
  const Ra = { id: 'ret_s', date: '2026-10-10', credited: true, creditStatus: 'ok', timestamp: 2, items: [line('344', 2), line('101', 4)], creditAllocations: split('rc_s', '2026-10-08') };
  const pa = { ...creditPaper('290099011', [['344', 4], ['101', 4]]), docDay: '2026-10-10', forReturnId: 'ret_s' };
  const a0 = app([], { receipts: [RC('2026-10-08')], returns: [Ra] }), a1 = app([pa], { receipts: [RC('2026-10-08')], returns: [Ra] });
  assert.equal(credit344(a0).credited, 4);
  assert.deepEqual(credit344(a1), credit344(a0));
  assert.equal(a1.run(`fullLedger().items.filter(i => i.state === 'problem' || i.state === 'question').length`), 0, 'ובמאזן — בלי "זוכה ולא הוחזר"');
  // ב: 344 לא בהחזרה, והקליטה רחוקה מהנייר (1.10 מול 10.10) — השורה הולכת לקליטה ששויכה, לא "בלי שיוך"
  const Rb = { ...Ra, items: [line('101', 4)], creditAllocations: split('rc_s', '2026-10-01') };
  const pb = { ...creditPaper('290099012', [['344', 2], ['101', 4]]), docDay: '2026-10-10', forReturnId: 'ret_s' };
  const b0 = app([], { receipts: [RC('2026-10-01')], returns: [Rb] }), b1 = app([pb], { receipts: [RC('2026-10-01')], returns: [Rb] });
  assert.equal(credit344(b0).credited, 2);
  assert.deepEqual(credit344(b1), credit344(b0));
});

test('נייר חיוב מ-1.10 על עודף בקליטה של 30.9 — נספר באוקטובר (כמו בחשבונית), ספטמבר לא משתנה', () => {
  const RC = { id: 'rc_e', date: '2026-09-30', timestamp: 1, items: [line('344', 7, { noteQty: 5 })] };
  const charge = { ...creditPaper('290099013', [['344', 2]]), kind: 'charge', docDay: '2026-10-01' };
  const r0 = app([], { receipts: [RC], returns: [] }), r1 = app([charge], { receipts: [RC], returns: [] });
  assert.deepEqual(r1.month('2026-09-01', '2026-09-30'), r0.month('2026-09-01', '2026-09-30'));
  assert.equal(r1.month('2026-10-01', '2026-10-31').r344.billed, 2);
  assert.equal(r1.run(`fullLedger().placed[0].attach.rowTargets[0].id`), 'rc_e', 'במאזן — על העודף של 30.9');
});

test('החזרה שנייר סגר נשארת סגורה אחרי סגירת החודש; בלי "החזר לרשימה", "מזג" ו"שלח שוב"', async () => {
  const R = ret('ret_t1', [['101', 2], ['344', 1]]);
  const r = withConfig(app([creditPaper('290099001', [['101', 2], ['344', 1]])], { receipts: [], returns: [R, ret('ret_t2', [['238', 1]]), ret('ret_t3', [['233', 1]])], today: '2026-11-03' }));
  const card = () => r.run(`returnCardInReceipts(returns[0])`);
  assert.doesNotMatch(card(), /data-role="ret-unsend"|data-role="ret-merge"|data-role="ret-resend"/);
  assert.match(r.run(`returnCardInReceipts(returns[1])`), /data-role="ret-unsend"[\s\S]*data-role="ret-merge"/, 'החזרה פתוחה — כמו קודם');
  r.run(`openReturnUnsendConfirm('ret_t1')`);
  assert.ok(r.toasts.some(t => /כבר זיכה את התעודה הזאת בנייר/.test(t)));
  assert.match(r.run('pendingReturnsBannerHtml()'), /יש 2 תעודות חזרות/, 'רק שתי הפתוחות');
  // v192: שתי ההחזרות שעוד ממתינות לתעודת זיכוי — נשאלות, ועוברות לנובמבר
  await closeCarry(r, '2026-10-31');
  assert.equal(r.run('ledgerClosedThrough'), '2026-10-31');
  assert.deepEqual(cfg(r).ledgerCarried.map(e => e.key).sort(), ['code_233', 'code_238']);
  assert.equal(r.run(`returnStateNow(returns[0])`), 'done');
  assert.match(r.run('retVerifyRowHtml(returns[0])'), /ההחזרה זוכתה\. אין מה לעשות/);
  assert.match(r.run('pendingReturnsBannerHtml()'), /יש 2 תעודות חזרות/, 'לא חוזרת לבאנר');
});

test('"הכל זוכה במלואו" כשהוזנו גם מוצרים שזוכו בלי שהוחזרו — מסמן את השורות, לא מאשר בלי לשמור אותם', async () => {
  const r = app([], { receipts: [], returns: [ret('ret_x', [['101', 2], ['344', 1]])] });
  await r.click('rv-verify-inline', 'ret_x');
  r.run(`rvExtraAdd('code_238')`);
  await r.click('rv-all-credited');
  assert.equal(r.run('currentView'), 'returnReconcile', 'נשארים במסך');
  assert.equal(r.run('returnVerify.items.every(l => l.checked && l.noteQty === l.qty)'), true);
  assert.equal(r.run('returnVerify.extra.length'), 1, 'המוצר הנוסף נשאר לשמירה');
  assert.ok(r.toasts.some(t => /שמור אימות/.test(t)));
  assert.equal(r.context.testWrites.length, 0);
});
