// v192 — סגירת חודש עם חוסר פתוח: שאלה על כל חוסר — "זוכה" או "עובר לחודש הבא".
// 7.12.2026, אחרי 191 (קליטה מחודש שנסגר לא חוזרת לתיבה האדומה) בעל העסק שאל: "אם יהיה חוסר אמתי? הלא נראה את זה?" —
// ואז הציע: "סגרנו? מזה אומר שזיכו אותנו על החוסר לא? … יש חוסר פתוח / האם זיכו? / או להעביר את הזיכוי שמגיע לחודש הבא?".
// עד 191 "סגור את <חודש> מול החשבונית" הוציא חוסר פתוח מהמאזן בלי שאלה (בכרטיס: "פריט אחד פתוח במאזן ייצא ממנו בסגירה").
// מ-192: לפני הסגירה — שאלה על כל חוסר (מוצר בתעודה): "זוכה" — נרשם שברמן זיכתה בחשבונית של החודש (תשובה "ברמן זיכתה — אין
// נייר" מהיום האחרון שלו, שנספרת במרכזת שלו); "עובר ל<החודש הבא>" — החודש נסגר, והחוסר נשאר במאזן ובתיבה האדומה, עם "עבר
// מ<החודש>", עד שיגיע נייר זיכוי או "ברמן זיכתה — אין נייר". מה שנבדק:
// - המקרה (הקליטה של 5.10 מ-ledger-2026-10.json: חויבו 20 לחמניות 10 בשקית, נספרו 18): הכרטיס, החלון, ומה שלא כותב כלום.
// - "עובר": מה נכתב (config/app.ledgerCarried), המאזן, התיבה, ההיסטוריה, הכרטיס "נסגר ✓" — והמרכזת של אוקטובר לא משתנה.
// - חוסר שעבר נסגר כמו כל חוסר: נייר זיכוי מנובמבר, או "ברמן זיכתה — אין נייר" — מיום שאחרי החודש שנסגר בלבד.
// - "זוכה": התשובה מ-31.10, המרכזת של אוקטובר סופרת את הזיכוי, "בטל" חסום כל עוד החודש סגור, ו"פתח מחדש" אומר שהיא נשארת.
// - כמה חוסרים ותשובות שונות; החזרה שממתינה לתעודת זיכוי ("ממתינה", ואחרי 4 משלוחים — גם מסוף החודש שנסגר — אדומה).
// - הסגירה הבאה שואלת שוב; "פתח מחדש" חוזר לסגירה הקודמת עם מה שעבר בה.
// - נשמר רק מה שנשאל: מאזן שהשתנה בזמן שהחלון פתוח, טלפון אחר שסגר בינתיים, ותשובה שלא נשמרה — לא נסגר כלום.
// - בלי חוסר — כמו עד 191; פריט פתוח שאינו חוסר — "ייצא", גם בחלון; config ישן או פגום — לא עובר כלום.
// הרצה: node --test tests/month-close-carry-v192.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const strip = h => String(h).replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const flush = async () => { for (let i = 0; i < 20; i++) await new Promise(res => setImmediate(res)); };
const nm = c => (L.products.find(p => p.id === 'code_' + c) || {}).name || c;
const rcOf = day => L.receipts.find(x => (x.docDate || x.date) === day);
const RC = rcOf('2026-10-05').id; // חויבו 20 לחמניות 10 בשקית (1231), נספרו 18
const OCT = '2026-10-31', NOV = '2026-11-30';

// config/app בענן מדומה: הטרנזקציה האמיתית (executeLedgerCloseTask) רצה מולו. כתיבה של תשובה (op 'set') — מצליחה, אלא אם
// failSet; testWrites — כל מה שנשלח לענן, בסדר
function app({ receipts = [rcOf('2026-10-05')], returns = [], papers = [], today = '2026-11-05', cfg = {}, closed = '' } = {}) {
  const r = runtime({ data: { ...fixture(), products: L.products } });
  r.context.t = structuredClone({ receipts, returns, papers });
  r.context.testWrites = [];
  r.context.testCfg = { ledgerClosedThrough: closed, ledgerClosedHistory: [], ...cfg };
  r.context.failSet = false;
  r.context.doc = (_db, ...path) => path.join('/');
  r.context.runTransaction = async (_db, fn) => fn({
    get: async () => ({ exists: () => true, data: () => JSON.parse(JSON.stringify(r.context.testCfg)) }),
    set: (_ref, data) => { r.context.testCfg = { ...r.context.testCfg, ...JSON.parse(JSON.stringify(data)) }; } });
  r.run(`receipts = t.receipts; returns = t.returns; papers = t.papers; todayStr = () => '${today}';
    ledgerClosedThrough = '${closed}'; ledgerClosedHistory = []; ledgerCarried = ledgerCarriedClean(${JSON.stringify(cfg.ledgerCarried || [])});
    runCloudTask = async (label, task) => { if (task.op === 'set' && failSet) return false; testWrites.push(JSON.parse(JSON.stringify(task)));
      try { if (task.op === 'ledger-close') await executeLedgerCloseTask(task); return true; } catch (e) { testWrites.push({ stale: e.code }); return false; } };
    runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
  r.j = e => JSON.parse(r.run('JSON.stringify(' + e + ')'));
  r.cfg = () => JSON.parse(JSON.stringify(r.context.testCfg));
  r.writes = () => JSON.parse(JSON.stringify(r.context.testWrites));
  r.today = d => r.run(`todayStr = () => '${d}'; ledgerInvalidate();`);
  r.addPaper = p => r.run(`papers = papers.concat([${JSON.stringify(p)}]); ledgerInvalidate();`);
  // המאזן החי: [סוג, מצב, משפט]; התיבה האדומה ("דברים לטיפול מול ברמן")
  r.items = () => r.j(`currentLedger().items.map(i => { const t = ledgerItemText(i, currentLedger(), ledgerAllPapers(currentLedger())); return [i.kind, i.state, t.text]; })`);
  r.item = () => r.j(`(() => { const i = currentLedger().items[0], t = ledgerItemText(i, currentLedger(), ledgerAllPapers(currentLedger())); return { id: i.id, text: t.text, detail: t.detail || '', actions: (t.actions || []).map(a => [a.role, a.label]) }; })()`);
  r.issues = () => r.j(`openIssuesList().map(x => x.state + ' ' + x.text)`);
  // המרכזת של חודש: הסכום, כמה תעודות פתוחות, ושורת המוצר
  r.month = (from, to, code = '1231') => r.j(`(() => { const d = receiptRangeData('${from}', '${to}'); const x = d.matrix.list.find(q => q.code === '${code}');
    return { net: d.netEx, openCnt: d.openCnt, row: x ? { billed: x.billed, credited: x.credited, received: x.received, sent: x.sent, open: x.openUnits, flags: mtxRowFlagsText(x) } : null }; })()`);
  r.box = month => strip(r.run(`monthCloseHtml(receiptRangeData('${month}-01', monthLastDay('${month}')))`));
  r.screen = view => { r.run(`setView('${view}')`); return strip(r.node('app').innerHTML); };
  r.historyCard = id => { r.run(`setView('receiptsHistory'); receiptHistoryFilter = 'all'; renderReceiptsHistory();`);
    const h = r.node('app').innerHTML, i = h.indexOf('data-rc-card="' + id + '"');
    assert.ok(i >= 0, 'הכרטיס של ' + id + ' בהיסטוריה');
    return strip(h.slice(i, h.indexOf('</summary>', i))); };
  // החלון (document.createElement('div') — בבדיקה תמיד אותו צומת). mc — לחיצה על כפתור data-mc (i — השורה)
  r.overlay = () => r.node('new-div');
  r.mc = async (v, i) => { await r.events.get('new-div:click')({ target: { closest: s => s === '[data-mc]' ? { dataset: { mc: v, ...(i == null ? {} : { i: String(i) }) } } : null } }); await flush(); };
  r.inside = async () => { await r.events.get('new-div:click')({ target: { closest: () => null } }); await flush(); };
  r.outside = async () => { const ov = r.overlay(); ov.closest = () => null; await r.events.get('new-div:click')({ target: ov }); await flush(); };
  // הכפתורים במסך (data-role) — דרך מאזין הלחיצות של האפליקציה, כמו בדף
  r.tap = async dataset => { const target = { dataset }; target.closest = s => s === '[data-role]' ? target : null; await r.events.get('app:click')({ target }); await flush(); };
  r.lc = async v => { await r.events.get('new-div:click')({ target: { closest: s => s === '[data-lc]' ? { dataset: { lc: v } } : null } }); await flush(); };
  r.confirm = async () => { await r.events.get('confirmOk:click')(); await flush(); };
  // סגירה מלאה בכפתור: תשובה לכל שאלה לפי הסדר, ו"סגור"
  r.closeWith = async (day, answers) => { r.run(`closeLedgerMonth('${day}')`); for (let i = 0; i < answers.length; i++) await r.mc(answers[i], i); await r.mc('save'); };
  return r;
}
const credit = (number, rows, docDay, extra = {}) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: '10:00',
  timestamp: Date.parse(docDay + 'T10:00:00') + Number(number.slice(-2)), ...extra,
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: code, qty, productId: 'code_' + code, matchedBy: 'code' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { unitsOk: true, linesOk: true } });
const ret = (id, date, rows) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T19:00:00'), sentTo: 'הנהג',
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: nm(code), barcode: '', qty })) });
// משלוח בלי פער (לספירת המשלוחים שאחרי החזרה)
const delivery = (id, date) => ({ id, date, docDate: date, timestamp: Date.parse(date + 'T06:00:00'), items: [{ productId: 'code_101', code: '101', name: nm('101'), barcode: '', qty: 4, noteQty: 4 }] });
const SHORT = 'חוסר בקליטה של 5.10: לחמניות 10 בשקית ×2';
const CARRIED = 'עבר מאוקטובר: ' + SHORT + ' — לבקש זיכוי מהנהג';

test('המקרה: חוסר פתוח באוקטובר — הכרטיס אומר שתופיע עליו שאלה, והחלון שואל "זוכה" או "עובר לנובמבר"; עד התשובה לא נכתב כלום', async () => {
  const r = app();
  assert.deepEqual(r.items(), [['chargedNotReceived', 'problem', SHORT + ' — חויבת ולא קיבלת. לבקש זיכוי מהנהג']]);
  // הכרטיס במרכזת — עד 191: "פריט אחד פתוח במאזן ייצא ממנו בסגירה"
  assert.equal(r.box('2026-10'), 'השווית את אוקטובר 2026 לחשבונית? סגור את החודש — המאזן ימשיך מ-1.11.2026, והחודש הזה כבר לא יופיע בו. ' +
    'יש חוסר פתוח — לפני הסגירה תופיע עליו שאלה: זוכה, או עובר לנובמבר. סגור את אוקטובר 2026 מול החשבונית');
  let removed = 0; r.overlay().remove = () => { removed++; };
  r.run(`closeLedgerMonth('${OCT}')`);
  const h = r.overlay().innerHTML;
  assert.equal(r.overlay().id, 'monthCloseOverlay');
  assert.equal(strip(h), 'לסגור את אוקטובר 2026? המאזן ימשיך מ-1.11.2026. יש חוסר פתוח — ברמן זיכתה עליו בחשבונית של אוקטובר? ' +
    SHORT + ' זוכה עובר לנובמבר ' +
    '"זוכה" — נרשם שברמן זיכתה, ונספר במרכזת של אוקטובר כמו נייר זיכוי מ-31.10. "עובר לנובמבר" — החוסר נשאר במאזן ובתיבה האדומה, עד שיגיע נייר זיכוי או שיסומן "ברמן זיכתה — אין נייר". ' +
    'סגור את אוקטובר ביטול');
  assert.match(h, /<div id="monthCloseTitle"[^>]*>/);
  // שני כפתורי תשובה לכל חוסר, בגובה של לחיצה; אף אחד לא לחוץ
  assert.match(h, /<div data-mc-row="0"[^>]*>.*<button data-mc="credited" data-i="0" aria-pressed="false" class="[^"]*min-h-\[44px\][^"]*">זוכה<\/button><button data-mc="carry" data-i="0" aria-pressed="false" class="[^"]*min-h-\[44px\][^"]*">עובר לנובמבר<\/button>/);
  assert.match(h, /<button data-mc="save" class="[^"]*min-h-\[44px\][^"]*">סגור את אוקטובר<\/button><button data-mc="close" class="[^"]*min-h-\[44px\][^"]*">ביטול<\/button>/);
  assert.doesNotMatch(r.node('confirmMsg').textContent, /ייצא/, 'לא חלון האישור של עד 191');
  // לחיצה בתוך החלון (לא על כפתור) — כלום; "סגור" בלי תשובה — הודעה, ולא נכתב כלום
  await r.inside();
  assert.equal(removed, 0);
  await r.mc('save');
  assert.deepEqual(r.toasts, ['נשאר חוסר אחד בלי תשובה — זוכה, או עובר לנובמבר']);
  assert.equal(removed, 0, 'החלון נשאר פתוח');
  // תשובה, ואז "ביטול" / לחיצה מחוץ לחלון — נסגר בלי לכתוב
  await r.mc('carry', 0);
  await r.mc('close');
  assert.equal(removed, 1);
  r.run(`closeLedgerMonth('${OCT}')`);
  await r.mc('credited', 0);
  await r.outside();
  assert.equal(removed, 2);
  assert.deepEqual(r.writes(), []);
  assert.equal(r.run('ledgerClosedThrough'), '');
  assert.equal(r.items().length, 1, 'החוסר במקומו');
});

test('"עובר לנובמבר": אוקטובר נסגר, והחוסר נשאר — במאזן, בתיבה האדומה ובכרטיס בהיסטוריה, עם "עבר מאוקטובר"; המרכזת של אוקטובר לא משתנה', async () => {
  const r = app();
  const oct = r.month('2026-10-01', OCT);
  assert.deepEqual(oct.row, { billed: 20, credited: 0, received: 18, sent: 0, open: 2, flags: ['מבצע', 'חסר 2 יח׳ שטרם זוכה'] });
  await r.closeWith(OCT, ['carry']);
  // נכתב: הסגירה, עם המוצר שעובר ומאיזה יום הוא פתוח (תחילת המאזן החי לפני הסגירה)
  const w = r.writes();
  assert.equal(w.length, 1);
  assert.deepEqual([w[0].op, w[0].mode, w[0].day, w[0].expect, w[0].carry], ['ledger-close', 'close', OCT, '', [{ key: 'code_1231', from: '2026-09-01' }]]);
  assert.deepEqual(r.cfg().ledgerCarried, [{ key: 'code_1231', from: '2026-09-01', through: OCT }]);
  assert.deepEqual([r.run('ledgerClosedThrough'), r.j('ledgerCarried')], [OCT, [{ key: 'code_1231', from: '2026-09-01', through: OCT }]]);
  assert.deepEqual(r.toasts, ['אוקטובר 2026 נסגר מול החשבונית ✓ · חוסר אחד עבר לנובמבר']);
  // המאזן החי (מ-1.11): החוסר, עם מאיפה הוא בא ומה עושים
  assert.equal(r.run('currentLedger().start'), '2026-11-01');
  assert.deepEqual(r.items(), [['carriedShort', 'problem', CARRIED]]);
  const it = r.item();
  assert.equal(it.detail, 'בסגירת החודש מול החשבונית נרשם שהזיכוי עוד לא הגיע, ושהוא עובר לחודש הבא. כשיגיע נייר זיכוי — צלם אותו בכפתור "צלם נייר מהנהג" למעלה, וזה ייסגר לבד. ' +
    'ברמן כבר זיכתה ואין נייר לצלם? לחץ "ברמן זיכתה — אין נייר".');
  assert.deepEqual(it.actions, [['ledger-credited', 'ברמן זיכתה — אין נייר']]);
  // התיבה האדומה (עד 191: ריקה אחרי הסגירה), מסך המאזן, ומסך הניהול
  assert.deepEqual(r.issues(), ['problem ' + CARRIED]);
  assert.match(r.screen('manage'), new RegExp('דבר אחד לטיפול מול ברמן ' + CARRIED));
  assert.match(r.screen('ledger'), new RegExp('מ-1\\.11 · עד 31\\.10 נסגר מול החשבונית ' + CARRIED + ' למה\\?'));
  // הכרטיס בהיסטוריה: "הפרש פתוח", כמו לפני הסגירה (עד 191 — כחודש סגור)
  assert.match(r.historyCard(RC), /הפרש פתוח .*חוסר בקליטה של 5\.10: לחמניות 10 בשקית ×2 — חויבת ולא קיבלת/);
  // הכרטיס במרכזת של אוקטובר: נסגר, ומה שעבר
  assert.equal(r.box('2026-10'), 'אוקטובר 2026 נסגר מול החשבונית ✓ המאזן מתחיל מ-1.11.2026. ניירות ופריטים עד 31.10.2026 כבר לא בו. חוסר אחד עבר לנובמבר — במאזן ובתיבה האדומה עד שיזוכו. פתח מחדש');
  // המרכזת של אוקטובר — כמו שהושוותה לחשבונית
  assert.deepEqual(r.month('2026-10-01', OCT), oct);
  assert.deepEqual(r.j(`papers`), [], 'לא נרשמה תשובה');
});

test('חוסר שעבר נסגר כמו כל חוסר: נייר זיכוי מנובמבר — או "ברמן זיכתה — אין נייר", מיום שאחרי החודש שנסגר בלבד', async () => {
  // נייר זיכוי מ-4.11 על 2 לחמניות (בלי החזרה): מתקזז בחוסר שעבר — בלי "עודף זיכוי"
  const a = app();
  await a.closeWith(OCT, ['carry']);
  const oct = a.month('2026-10-01', OCT);
  a.addPaper(credit('290096001', [['1231', 2]], '2026-11-04'));
  assert.deepEqual(a.items(), []);
  assert.deepEqual(a.issues(), []);
  assert.doesNotMatch(a.box('2026-10'), /עבר לנובמבר/, 'אין יותר מה שעבר ועוד פתוח');
  // הכרטיס בהיסטוריה — כמו בלי הסגירה (נייר מחודש אחר אינו משויך לקליטה; כך גם עד 191)
  const n = app();
  n.addPaper(credit('290096001', [['1231', 2]], '2026-11-04'));
  assert.equal(a.historyCard(RC), n.historyCard(RC));
  assert.deepEqual(a.month('2026-10-01', OCT), oct, 'אוקטובר לא זז');
  assert.deepEqual(a.month('2026-11-01', NOV).row, { billed: 0, credited: 2, received: 0, sent: 0, open: -2, flags: ['+2 יח׳ מעבר לחיוב'] }, 'הזיכוי — בחודש של הנייר');

  // "ברמן זיכתה — אין נייר" מהכרטיס האדום במאזן
  const b = app({ today: '2026-11-12' });
  await b.closeWith(OCT, ['carry']);
  const id = b.item().id;
  b.screen('ledger');
  let removed = 0; b.overlay().remove = () => { removed++; };
  await b.tap({ role: 'ledger-credited', item: id });
  const h = b.overlay().innerHTML;
  assert.equal(b.overlay().id, 'ledgerCreditedOverlay');
  assert.match(strip(h), /^ברמן זיכתה — אין נייר לרשום שברמן זיכתה על לחמניות 10 בשקית ×2 מהחוסר בקליטה של 5\.10, בלי נייר זיכוי\? מתי ברמן זיכתה\?/);
  // לא לפני 1.11: בסגירה נאמר שעד סוף אוקטובר לא זוכה (תאריך באוקטובר היה משנה את המרכזת שלו)
  assert.match(h, /<input id="ledgerCreditedDay" type="date" value="2026-11-12" min="2026-11-01" max="2026-11-12"/);
  const before = b.writes().length;
  b.node('ledgerCreditedDay').value = '2026-10-20';
  await b.lc('save');
  assert.equal(b.toasts.at(-1), 'בחר תאריך בין 1.11 להיום');
  assert.equal(b.writes().length, before, 'לא נרשם');
  assert.equal(removed, 0);
  b.node('ledgerCreditedDay').value = '2026-11-10';
  await b.lc('save');
  assert.equal(b.toasts.at(-1), 'נרשם: ברמן זיכתה על לחמניות 10 בשקית ×2 ✓');
  const d = b.writes().at(-1);
  assert.deepEqual([d.op, d.data.declare, d.data.docDay, d.data.rows, d.data.standsFor, d.data.atClose],
    ['set', 'credited', '2026-11-10', [{ line: 1, itemCode: '1231', productId: 'code_1231', qty: 2 }], { receiptId: RC }, undefined]);
  assert.deepEqual(b.items(), []);
  assert.deepEqual(b.issues(), []);
  assert.match(b.screen('ledger'), /התשובות שלך \(1\) אישרת: ברמן זיכתה על לחמניות 10 בשקית ×2 בלי נייר \(החוסר בקליטה של 5\.10\) — נספר ב-10\.11 בטל/);
  assert.deepEqual(b.month('2026-10-01', OCT).row.open, 2, 'אוקטובר לא זז');
  assert.deepEqual(b.month('2026-11-01', NOV).row.credited, 2, 'הזיכוי — ב-10.11');
  // שמירה ישירה על יום מהחודש הסגור — נדחית גם בלי החלון
  const c = app({ today: '2026-11-12' });
  await c.closeWith(OCT, ['carry']);
  const res =JSON.parse(JSON.stringify(await c.run(`saveLedgerCredited(${JSON.stringify(c.item().id)}, '2026-10-31')`)));
  assert.deepEqual(res, { ok: false, why: 'day' });
});

test('"זוכה": תשובה "ברמן זיכתה" מ-31.10 נשמרת, והחודש נסגר בלי חוסר — הזיכוי נספר במרכזת של אוקטובר; "בטל" חסום כל עוד הוא סגור', async () => {
  const r = app();
  const oct = r.month('2026-10-01', OCT);
  await r.closeWith(OCT, ['credited']);
  const w = r.writes();
  assert.deepEqual(w.map(x => x.op), ['set', 'ledger-close'], 'קודם התשובה, ואז הסגירה');
  assert.equal(w[0].path.at(-2), 'papers');
  assert.match(w[0].path.at(-1), /^decl_cred_/);
  const { timestamp, ...data } = w[0].data;
  assert.ok(timestamp > 0);
  assert.deepEqual(data, { schema: 1, kind: 'declared', state: 'accepted', docDay: OCT, deviceName: '', writtenBy: r.run('APP_VERSION'), declare: 'credited',
    rows: [{ line: 1, itemCode: '1231', productId: 'code_1231', qty: 2 }], standsFor: { receiptId: RC }, atClose: OCT, id: w[0].path.at(-1) });
  assert.deepEqual(w[1].carry, [], 'שום חוסר לא עובר');
  assert.deepEqual(r.cfg().ledgerCarried, []);
  assert.deepEqual(r.toasts, ['אוקטובר 2026 נסגר מול החשבונית ✓ — המאזן ממשיך מ-1.11.2026']);
  assert.deepEqual(r.items(), []);
  assert.deepEqual(r.issues(), []);
  // המרכזת של אוקטובר: הזיכוי נספר ב-31.10 — אין "חסר שטרם זוכה", והסכום ירד ב-2 × ₪8.50
  const after = r.month('2026-10-01', OCT);
  assert.deepEqual(after.row, { billed: 20, credited: 2, received: 18, sent: 0, open: 0, flags: ['מבצע'] });
  assert.equal(after.openCnt, 0);
  assert.equal(Math.round((oct.net - after.net) * 100) / 100, 17);
  assert.match(r.historyCard(RC), /אומתה/);
  // ברשימת התשובות במאזן — "בסגירת אוקטובר אישרת"; "בטל" — רק אחרי פתיחה מחדש
  assert.match(r.screen('ledger'), /התשובות שלך \(1\) בסגירת אוקטובר אישרת: ברמן זיכתה על לחמניות 10 בשקית ×2 בלי נייר \(החוסר בקליטה של 5\.10\) — נספר ב-31\.10 בטל/);
  const decl = w[0].data.id;
  await r.tap({ role: 'ledger-undo', id: decl });
  assert.equal(r.toasts.at(-1), 'התשובה נשמרה בסגירת אוקטובר 2026 — כדי לשנות אותה, לפתוח את החודש מחדש (במרכזת של החודש)');
  assert.equal(r.writes().length, 2, 'לא נמחקה');
  // "פתח מחדש": אומר שהתשובה נשארת; החוסר לא חוזר — עד שמבטלים אותה
  r.run(`reopenLedgerMonth('${OCT}')`);
  assert.equal(r.node('confirmMsg').textContent, 'הניירות והפריטים של אוקטובר 2026 יחזרו למאזן. מה שסימנת "זוכה" בסגירה נשאר רשום — אפשר לבטל אותו במאזן, ב"התשובות שלך".');
  await r.confirm();
  assert.equal(r.run('ledgerClosedThrough'), '');
  assert.deepEqual(r.items(), []);
  r.screen('ledger');
  await r.tap({ role: 'ledger-undo', id: decl });
  assert.deepEqual(r.writes().at(-1).op, 'delete');
  assert.deepEqual(r.items(), [['chargedNotReceived', 'problem', SHORT + ' — חויבת ולא קיבלת. לבקש זיכוי מהנהג']]);
  assert.deepEqual(r.month('2026-10-01', OCT), oct);
});

test('כמה חוסרים: שאלה על כל מוצר בכל תעודה, ותשובות שונות; החזרה שממתינה לתעודת זיכוי — "ממתינה", ואחרי 4 משלוחים (גם מסוף אוקטובר) אדומה', async () => {
  // החזרה מ-29.10 בלי תעודת זיכוי: 344 ×1 ו-238 ×2. משלוחים אחריה: 30.10, 31.10, 2.11, 3.11
  const R = ret('ret_2910', '2026-10-29', [['238', 2], ['344', 1]]);
  const recs = [rcOf('2026-10-05'), delivery('rc_3010', '2026-10-30'), delivery('rc_3110', '2026-10-31'), delivery('rc_0211', '2026-11-02'), delivery('rc_0311', '2026-11-03')];
  const r = app({ receipts: recs, returns: [R], today: '2026-11-01' });
  assert.deepEqual(r.items().map(i => i.slice(0, 2)), [['chargedNotReceived', 'problem'], ['returnNotCreditedYet', 'pending']]);
  assert.match(r.box('2026-10'), /יש 3 חוסרים פתוחים — לפני הסגירה תופיע שאלה על כל אחד: זוכה, או עובר לנובמבר\./);
  r.run(`closeLedgerMonth('${OCT}')`);
  const h = r.overlay().innerHTML;
  assert.match(strip(h), new RegExp('^לסגור את אוקטובר 2026\\? המאזן ימשיך מ-1\\.11\\.2026\\. יש 3 חוסרים פתוחים — על מה ברמן זיכתה בחשבונית של אוקטובר\\? ' +
    SHORT + ' זוכה עובר לנובמבר ' +
    'ההחזרה מ-29\\.10 \\(לחם מקמח כוסמין E-FREE ×1\\) — ממתינה לתעודת זיכוי זוכה עובר לנובמבר ' +
    'ההחזרה מ-29\\.10 \\(ברמן אסלי 5 פיתות ×2\\) — ממתינה לתעודת זיכוי זוכה עובר לנובמבר '));
  assert.equal((h.match(/data-mc="credited"/g) || []).length, 3);
  // שתי תשובות, ו"סגור" — עוד אחת חסרה
  await r.mc('carry', 0); await r.mc('credited', 2);
  await r.mc('save');
  assert.equal(r.toasts.at(-1), 'נשאר חוסר אחד בלי תשובה — זוכה, או עובר לנובמבר');
  assert.deepEqual(r.writes(), []);
  // תשובה שהשתנתה: האחרונה קובעת
  await r.mc('credited', 1); await r.mc('carry', 1);
  await r.mc('save');
  const w = r.writes();
  assert.deepEqual(w.map(x => x.op), ['set', 'ledger-close']);
  assert.deepEqual([w[0].data.rows, w[0].data.standsFor, w[0].data.docDay, w[0].data.atClose], [[{ line: 1, itemCode: '238', productId: 'code_238', qty: 2 }], { returnId: 'ret_2910' }, OCT, OCT]);
  assert.deepEqual(w[1].carry, [{ key: 'code_1231', from: '2026-09-01' }, { key: 'code_344', from: '2026-09-01' }]);
  assert.equal(r.toasts.at(-1), 'אוקטובר 2026 נסגר מול החשבונית ✓ · 2 חוסרים עברו לנובמבר');
  // ההחזרה שעברה — "ממתינה" (לא בתיבה האדומה) עד 4 משלוחים מאז 29.10
  const RET = 'עבר מאוקטובר: ההחזרה מ-29.10 (לחם מקמח כוסמין E-FREE ×1) — ממתינה לתעודת זיכוי';
  assert.deepEqual(r.items(), [['carriedShort', 'problem', CARRIED], ['carriedShort', 'pending', RET]]);
  assert.deepEqual(r.issues(), ['problem ' + CARRIED]);
  assert.match(r.box('2026-10'), /2 חוסרים עברו לנובמבר — במאזן ובתיבה האדומה עד שיזוכו\./);
  r.today('2026-11-02');
  assert.equal(r.items()[1][1], 'pending', '3 משלוחים');
  r.today('2026-11-03');
  const LATE = 'problem עבר מאוקטובר: חסר זיכוי על לחם מקמח כוסמין E-FREE ×1 מההחזרה של 29.10 — לבקש זיכוי מהנהג';
  assert.deepEqual(r.issues(), ['problem ' + CARRIED, LATE], 'ארבעה — שניים מהם מסוף אוקטובר, לפני תחילת המאזן החי');
  // כרטיס ההחזרה: 238 — "בלי נייר — אישרת שברמן זיכתה"; 344 — חסר
  assert.match(strip(r.run(`returnCardInReceipts(returns.find(x => x.id === 'ret_2910'), true)`)), /ברמן אסלי 5 פיתות 2 2 בלי נייר — אישרת שברמן זיכתה לחם מקמח כוסמין E-FREE 1 0 חסר 1/);
  // תעודת הזיכוי של ההחזרה מגיעה ב-4.11 — מה שעבר נסגר, וההחזרה זוכתה
  r.addPaper(credit('290097001', [['238', 2], ['344', 1]], '2026-11-04'));
  r.today('2026-11-04');
  assert.deepEqual(r.issues(), ['problem ' + CARRIED]);
  assert.equal(r.run(`returnStateNow(returns.find(x => x.id === 'ret_2910'))`), 'done');
});

test('מה שעובר הוא רק החוסר: עודף מאותו חודש מקזז אותו — אבל עודף שנשאר לבדו אינו נהיה פריט במאזן החי', async () => {
  // 1231: בקליטה של 5.10 חסרו 2; בקליטה מומצאת מ-20.10 הגיעה אחת מעבר לחיוב — החוסר נטו: 1
  const over = { id: 'rc_2010', date: '2026-10-20', docDate: '2026-10-20', timestamp: Date.parse('2026-10-20T06:00:00'),
    items: [{ productId: 'code_1231', code: '1231', name: nm('1231'), barcode: '', qty: 6, noteQty: 5 }] };
  const r = app({ receipts: [over, rcOf('2026-10-05')] });
  r.run(`closeLedgerMonth('${OCT}')`);
  assert.match(strip(r.overlay().innerHTML), /חוסר בקליטה של 5\.10: לחמניות 10 בשקית ×1 זוכה/);
  await r.mc('carry', 0); await r.mc('save');
  assert.deepEqual(r.items(), [['carriedShort', 'problem', 'עבר מאוקטובר: חוסר בקליטה של 5.10: לחמניות 10 בשקית ×1 — לבקש זיכוי מהנהג']], 'נטו — אחת');
  // נייר הזיכוי מ-6.10 על 2 (צולם אחרי הסגירה) סוגר את החוסר של 5.10 — ומה שנשאר מאוקטובר הוא העודף של 20.10: לא פריט
  r.addPaper(credit('290096002', [['1231', 2]], '2026-10-06'));
  assert.deepEqual(r.j(`currentLedger().products.code_1231.parts.map(x => [x.type, x.of, x.gap])`), [['carried', 'receipt', -1]]);
  assert.deepEqual(r.items(), []);
  assert.deepEqual(r.issues(), []);
});

test('הסגירה הבאה שואלת שוב על מה שעבר; "פתח מחדש" חוזר לסגירה הקודמת — עם מה שעבר בה', async () => {
  const r = app({ today: '2026-12-03' });
  await r.closeWith(OCT, ['carry']);
  // סגירת נובמבר: החוסר מאוקטובר — שוב בכרטיס ובחלון, עם "עבר מאוקטובר"
  assert.match(r.box('2026-11'), /יש חוסר פתוח — לפני הסגירה תופיע עליו שאלה: זוכה, או עובר לדצמבר\./);
  r.run(`closeLedgerMonth('${NOV}')`);
  assert.match(strip(r.overlay().innerHTML), new RegExp('יש חוסר פתוח — ברמן זיכתה עליו בחשבונית של נובמבר\\? עבר מאוקטובר: ' + SHORT + ' זוכה עובר לדצמבר '));
  await r.mc('carry', 0); await r.mc('save');
  assert.deepEqual(r.cfg().ledgerCarried, [{ key: 'code_1231', from: '2026-09-01', through: OCT }, { key: 'code_1231', from: '2026-09-01', through: NOV }],
    'כל סגירה — מה שעבר בה; מאיזה יום הוא פתוח — מהסגירה הראשונה');
  assert.deepEqual(r.cfg().ledgerClosedHistory, [OCT]);
  assert.deepEqual(r.issues(), ['problem ' + CARRIED]);
  assert.match(r.box('2026-11'), /נובמבר 2026 נסגר מול החשבונית ✓ .*חוסר אחד עבר לדצמבר/);
  assert.doesNotMatch(r.box('2026-10'), /עבר/, 'בכרטיס של אוקטובר — רק כשהוא הסגירה הנוכחית');
  // פתח מחדש את נובמבר — חוזרים לסגירה של אוקטובר, עם מה שעבר בה; ואז גם את אוקטובר — כמו לפני הכל
  r.run(`reopenLedgerMonth('${NOV}')`); await r.confirm();
  assert.deepEqual([r.cfg().ledgerClosedThrough, r.cfg().ledgerCarried], [OCT, [{ key: 'code_1231', from: '2026-09-01', through: OCT }]]);
  assert.deepEqual(r.issues(), ['problem ' + CARRIED]);
  r.run(`reopenLedgerMonth('${OCT}')`); await r.confirm();
  assert.deepEqual([r.cfg().ledgerClosedThrough, r.cfg().ledgerCarried], ['', []]);
  assert.deepEqual(r.items(), [['chargedNotReceived', 'problem', SHORT + ' — חויבת ולא קיבלת. לבקש זיכוי מהנהג']]);
  // "זוכה" בסגירת נובמבר — בחשבונית של נובמבר: התשובה מ-30.11, נספרת בנובמבר; אוקטובר לא זז
  const s = app({ today: '2026-12-03' });
  await s.closeWith(OCT, ['carry']);
  const oct = s.month('2026-10-01', OCT);
  await s.closeWith(NOV, ['credited']);
  const d = s.writes().find(x => x.op === 'set');
  assert.deepEqual([d.data.docDay, d.data.atClose, d.data.standsFor], [NOV, NOV, { receiptId: RC }]);
  assert.deepEqual(s.cfg().ledgerCarried, [{ key: 'code_1231', from: '2026-09-01', through: OCT }], 'בנובמבר לא עבר כלום');
  assert.deepEqual(s.items(), []);
  // אוקטובר: השורה והסכום כמו שהושוו; התעודה עצמה כבר לא פתוחה (התשובה סגרה אותה — כמו נייר זיכוי מאוחר)
  assert.deepEqual(s.month('2026-10-01', OCT), { ...oct, openCnt: 0 });
  assert.equal(s.month('2026-11-01', NOV).row.credited, 2);
  assert.match(s.screen('ledger'), /בסגירת נובמבר אישרת: ברמן זיכתה על לחמניות 10 בשקית ×2/);
});

test('נשמר רק מה שנשאל: מאזן שהשתנה בזמן שהחלון פתוח, טלפון אחר שסגר בינתיים, ו"זוכה" שלא נשמר — לא נסגר כלום', async () => {
  // נייר זיכוי צולם בזמן שהחלון פתוח — החוסר כבר לא פתוח: "המאזן השתנה", בלי כתיבה
  const a = app();
  a.run(`closeLedgerMonth('${OCT}')`);
  await a.mc('carry', 0);
  a.addPaper(credit('290096001', [['1231', 2]], '2026-10-20'));
  await a.mc('save');
  assert.equal(a.toasts.at(-1), 'המאזן השתנה בינתיים — לחץ שוב על "סגור"');
  assert.deepEqual(a.writes(), []);
  assert.equal(a.run('ledgerClosedThrough'), '');
  // ועכשיו — בלי חוסר: הסגירה הרגילה (כמו עד 191)
  a.run(`closeLedgerMonth('${OCT}')`);
  assert.equal(a.node('confirmMsg').textContent, 'המאזן ימשיך מ-1.11.2026. ניירות ופריטים עד 31.10.2026 ייצאו ממנו (המרכזת של החודש לא משתנה). אפשר לפתוח מחדש.');
  await a.confirm();
  assert.deepEqual(a.writes().map(x => [x.op, x.carry]), [['ledger-close', undefined]]);
  assert.equal(a.run('ledgerClosedThrough'), OCT);
  // טלפון אחר סגר את אוקטובר בזמן שהחלון פתוח
  const b = app();
  b.run(`closeLedgerMonth('${OCT}')`);
  await b.mc('carry', 0);
  b.run(`ledgerClosedThrough = '${OCT}'; ledgerInvalidate();`);
  await b.mc('save');
  assert.equal(b.toasts.at(-1), 'סגירת החודשים השתנתה בינתיים — בדוק שוב');
  assert.deepEqual(b.writes(), []);
  // …או שהענן כבר יודע (המכשיר הזה עוד לא) — טלפון אחר סגר גם את נובמבר: הטרנזקציה דוחה, לא נכתב כלום
  const c = app({ today: '2026-12-03' });
  c.run(`closeLedgerMonth('${OCT}')`);
  await c.mc('carry', 0);
  c.context.testCfg = { ledgerClosedThrough: NOV, ledgerClosedHistory: [OCT] };
  await c.mc('save');
  assert.deepEqual(c.writes().map(x => x.stale || x.op), ['ledger-close', 'stale-ledger-close']);
  assert.deepEqual(c.cfg(), { ledgerClosedThrough: NOV, ledgerClosedHistory: [OCT] });
  // טלפון אחר סגר את אותו חודש בדיוק באותו זמן (בלי להעביר): הסגירה כבר שם, ו"עובר" מכאן נוסף אליה — החוסר לא נעלם
  const c2 = app();
  c2.run(`closeLedgerMonth('${OCT}')`);
  await c2.mc('carry', 0);
  c2.context.testCfg = { ledgerClosedThrough: OCT, ledgerClosedHistory: [], ledgerCarried: [] };
  await c2.mc('save');
  assert.deepEqual(c2.cfg(), { ledgerClosedThrough: OCT, ledgerClosedHistory: [], ledgerCarried: [{ key: 'code_1231', from: '2026-09-01', through: OCT }] });
  assert.deepEqual(c2.items(), [['carriedShort', 'problem', CARRIED]]);
  assert.equal(c2.toasts.at(-1), 'אוקטובר 2026 נסגר מול החשבונית ✓ · חוסר אחד עבר לנובמבר');
  // "זוכה" שלא נשמר בענן — החודש לא נסגר, והחוסר במקומו
  const d = app();
  d.context.failSet = true;
  await d.closeWith(OCT, ['credited']);
  assert.deepEqual(d.writes(), []);
  assert.equal(d.run('ledgerClosedThrough'), '');
  assert.deepEqual(d.j('papers'), []);
  assert.equal(d.items().length, 1);
});

test('פריט פתוח שאינו חוסר (עודף זיכוי לבדיקה) — "ייצא", כמו עד 191: בכרטיס, ובחלון ליד השאלה על החוסר', async () => {
  // נייר זיכוי מ-20.10 על 238 ×1 שלא הוחזר — "עודף זיכוי", לבדיקה; אין מה לבקש עליו מברמן
  const extra = credit('290098001', [['238', 1]], '2026-10-20');
  const r = app({ papers: [extra] });
  assert.deepEqual(r.items().map(i => i[0]), ['chargedNotReceived', 'creditedNotReturned']);
  assert.match(r.box('2026-10'), /יש חוסר פתוח — לפני הסגירה תופיע עליו שאלה: זוכה, או עובר לנובמבר\. פריט אחד פתוח במאזן ייצא ממנו בסגירה\./);
  r.run(`closeLedgerMonth('${OCT}')`);
  assert.match(strip(r.overlay().innerHTML), /עוד פריט אחד פתוח במאזן ייצא ממנו בלי טיפול\. סגור את אוקטובר ביטול$/);
  assert.equal((r.overlay().innerHTML.match(/data-mc-row=/g) || []).length, 1, 'שאלה — רק על החוסר');
  await r.mc('carry', 0); await r.mc('save');
  assert.deepEqual(r.items(), [['carriedShort', 'problem', CARRIED]], 'העודף יצא; החוסר עבר');
  // בלי חוסר — חלון האישור של עד 191, עם האזהרה
  const s = app({ receipts: [], papers: [extra] });
  assert.match(s.box('2026-10'), /והחודש הזה כבר לא יופיע בו\. פריט אחד פתוח במאזן ייצא ממנו בסגירה\./);
  s.run(`closeLedgerMonth('${OCT}')`);
  assert.equal(s.node('confirmMsg').textContent, 'המאזן ימשיך מ-1.11.2026. ניירות ופריטים עד 31.10.2026 ייצאו ממנו (המרכזת של החודש לא משתנה). שים לב: פריט אחד פתוח ייצא מהמאזן בלי טיפול. אפשר לפתוח מחדש.');
  assert.notEqual(s.overlay().id, 'monthCloseOverlay');
});

test('config ישן או פגום: בלי ledgerCarried, זבל, או רשומה של סגירה אחרת — לא עובר כלום; סגירה חדשה מנקה רשומות ישנות', async () => {
  // סגירה שנשמרה לפני 192 (בלי ledgerCarried) — כמו ב-191: החוסר יצא
  const a = app({ closed: OCT });
  assert.deepEqual(a.items(), []);
  assert.deepEqual(a.issues(), []);
  // רשומות פגומות נזרקות
  a.run(`ledgerCarried = ledgerCarriedClean([null, 5, 'x', { key: '', from: '2026-10-01', through: '${OCT}' }, { key: 'code_1231', from: '5.10', through: '${OCT}' },
    { key: 'code_1231', from: '2026-09-01', through: '${OCT}', extra: 1 }]); ledgerInvalidate();`);
  assert.deepEqual(a.j('ledgerCarried'), [{ key: 'code_1231', from: '2026-09-01', through: OCT }]);
  assert.deepEqual(a.items(), [['carriedShort', 'problem', CARRIED]], 'הרשומה התקינה — פעילה');
  assert.deepEqual(a.j('ledgerCarriedClean({ key: "code_1231" })'), []);
  // רשומה של סגירה אחרת (גרסה ישנה סגרה את נובמבר אחרי ש-192 העביר מאוקטובר) — לא פעילה
  const b = app({ closed: NOV, today: '2026-12-03', cfg: { ledgerCarried: [{ key: 'code_1231', from: '2026-09-01', through: OCT }] } });
  assert.deepEqual(b.items(), []);
  assert.deepEqual(b.j('ledgerCarriedActive()'), []);
  // שתי רשומות לאותו מוצר באותה סגירה — אחת, מהיום המוקדם
  const c = app({ closed: OCT, cfg: { ledgerCarried: [{ key: 'code_1231', from: '2026-10-01', through: OCT }, { key: 'code_1231', from: '2026-09-01', through: OCT }] } });
  assert.deepEqual(c.j('ledgerCarriedActive()'), [{ key: 'code_1231', from: '2026-09-01' }]);
  // סגירה חדשה: רשומה ישנה שהסגירה שלה כבר לא קיימת (נפתחה בגרסה ישנה) — נמחקת
  const d = app({ today: '2026-12-03', cfg: { ledgerCarried: [{ key: 'code_999', from: '2026-09-01', through: NOV }, { key: 'code_1231', from: '2026-09-01', through: '2026-09-30' }] } });
  await d.closeWith(OCT, ['carry']);
  assert.deepEqual(d.cfg().ledgerCarried, [{ key: 'code_1231', from: '2026-09-01', through: OCT }]);
  // ניסיון חוזר של סגירה שכבר נשמרה (התשובה מהענן אבדה) — בלי כתיבה, ומה שעבר נשאר כמו שהוא
  let sets = 0; const realTx = d.context.runTransaction;
  d.context.runTransaction = (db, fn) => realTx(db, tx => fn({ ...tx, set: (ref, data) => { sets++; return tx.set(ref, data); } }));
  const task = d.writes().find(x => x.op === 'ledger-close');
  await d.run(`executeLedgerCloseTask(${JSON.stringify(task)})`);
  assert.equal(sets, 0);
  assert.deepEqual(d.cfg().ledgerCarried, [{ key: 'code_1231', from: '2026-09-01', through: OCT }]);
  assert.deepEqual(d.j('ledgerCarried'), [{ key: 'code_1231', from: '2026-09-01', through: OCT }]);
});

test('החלפה פתוחה (ברמן זיכתה מוצר אחר במקום, במחיר אחר) נשארת בחודש שנסגר: עובר רק החוסר עצמו — בלי החלק של ההחלפה, בשני המוצרים', async () => {
  // החזרה מ-20.10: לחמניות 10 בשקית ×1 ו-101 ×2. נייר הזיכוי מ-21.10 זיכה 101 ×2 ו-344 ×1 — 344 במקום הלחמניות, במחיר אחר.
  // ובקליטה מ-25.10 חויבו 3 של 344 והגיעו 2
  const R = ret('ret_2010', '2026-10-20', [['1231', 1], ['101', 2]]);
  const P = credit('290096101', [['101', 2], ['344', 1]], '2026-10-21');
  const X = { id: 'rc_2510', date: '2026-10-25', docDate: '2026-10-25', timestamp: Date.parse('2026-10-25T06:00:00'),
    items: [{ productId: 'code_344', code: '344', name: nm('344'), barcode: '', qty: 2, noteQty: 3 }] };
  const r = app({ receipts: [rcOf('2026-10-05'), X], returns: [R], papers: [P] });
  const SWAP = 'ברמן זיכתה ' + nm('344') + ' ×1 במקום ' + nm('1231') + ' שהחזרת ב-20.10';
  const S344 = 'חוסר בקליטה של 25.10: ' + nm('344') + ' ×1';
  assert.deepEqual(r.items(), [['chargedNotReceived', 'problem', S344 + ' — חויבת ולא קיבלת. לבקש זיכוי מהנהג'], ['swap', 'problem', SWAP],
    ['chargedNotReceived', 'problem', SHORT + ' — חויבת ולא קיבלת. לבקש זיכוי מהנהג']]);
  // השאלה — על שני החוסרים בלבד; ההחלפה (ברמן כן זיכתה — במוצר אחר) יוצאת, כמו עד 191
  r.run(`closeLedgerMonth('${OCT}')`);
  assert.match(strip(r.overlay().innerHTML), new RegExp('יש 2 חוסרים פתוחים — על מה ברמן זיכתה בחשבונית של אוקטובר\\? ' + S344 + ' זוכה עובר לנובמבר ' + SHORT + ' זוכה עובר לנובמבר .*' +
    'עוד פריט אחד פתוח במאזן ייצא ממנו בלי טיפול\\. סגור את אוקטובר ביטול$'));
  await r.mc('carry', 0); await r.mc('carry', 1); await r.mc('save');
  assert.deepEqual(r.cfg().ledgerCarried, [{ key: 'code_344', from: '2026-09-01', through: OCT }, { key: 'code_1231', from: '2026-09-01', through: OCT }]);
  // הלחמניות: 2 — בלי היחידה מההחזרה, שההחלפה מסבירה; 344: 1 — העודף שלו בהחלפה לא מקזז את החוסר
  assert.deepEqual(r.items(), [['carriedShort', 'problem', 'עבר מאוקטובר: ' + S344 + ' — לבקש זיכוי מהנהג'], ['carriedShort', 'problem', CARRIED]]);
  assert.deepEqual(r.j('currentLedger().swaps'), [], 'ההחלפה — לא במאזן החי');
  assert.deepEqual(r.j('fullLedger().swaps.map(s => [s.a, s.b, s.q, !!s.settled, !!s.accepted])'), [['code_1231', 'code_344', 1, false, false]], 'במאזן המלא — עדיין פתוחה');
});

test('עובר רק מה שהיה פתוח במאזן לפני הסגירה: חוסר מחודש שנסגר קודם (בגרסה ישנה, בלי שאלה) לא חוזר איתו', async () => {
  // ספטמבר נסגר לפני 192: בקליטה מ-15.9 חויבו 5 לחמניות 10 בשקית והגיעו 4, והחוסר יצא מהמאזן בלי שאלה
  const S = { id: 'rc_1509', date: '2026-09-15', docDate: '2026-09-15', timestamp: Date.parse('2026-09-15T06:00:00'),
    items: [{ productId: 'code_1231', code: '1231', name: nm('1231'), barcode: '', qty: 4, noteQty: 5 }] };
  const r = app({ receipts: [S, rcOf('2026-10-05')], closed: '2026-09-30' });
  assert.deepEqual(r.items(), [['chargedNotReceived', 'problem', SHORT + ' — חויבת ולא קיבלת. לבקש זיכוי מהנהג']]);
  assert.equal(r.j('fullLedger().items').length, 2, 'במאזן המלא (הכרטיסים) — גם החוסר מ-15.9');
  await r.closeWith(OCT, ['carry']);
  // פתוח מ-1.10 — היום שבו המאזן החי התחיל לפני הסגירה
  assert.deepEqual(r.writes()[0].carry, [{ key: 'code_1231', from: '2026-10-01' }]);
  assert.deepEqual([r.cfg().ledgerCarried, r.cfg().ledgerClosedHistory], [[{ key: 'code_1231', from: '2026-10-01', through: OCT }], ['2026-09-30']]);
  assert.deepEqual(r.items(), [['carriedShort', 'problem', CARRIED]], 'רק החוסר מ-5.10');
  assert.deepEqual(r.issues(), ['problem ' + CARRIED]);
});

// המאזינים האמיתיים (startListeners) מול Firestore מדומה — כמו ב-ledger-startup.test.mjs
function startup() {
  const listeners = new Map();
  const r = runtime({ data: { ...fixture(), products: L.products }, globals: {
    collection: (_db, ...parts) => parts.join('/'), doc: (_db, ...parts) => parts.join('/'),
    query: ref => ref, orderBy: () => null, limit: () => null, where: () => null,
    onSnapshot(ref, opts, next) { listeners.set(ref, typeof opts === 'function' ? opts : next); return () => listeners.delete(ref); } } });
  r.run(`startSharedReceiving = () => {}; startReturnsEvents = () => {}; todayStr = () => '2026-11-05'; startListeners(); setView('receiving');`);
  r.emit = (source, value) => {
    const suffix = source === 'config' ? '/config/app' : '/' + source;
    const next = [...listeners].find(([ref]) => ref.endsWith(suffix))?.[1];
    assert.equal(typeof next, 'function', 'המאזין של ' + source);
    const docs = source === 'config' ? [] : structuredClone(value).map(({ id, ...body }) => ({ id, data: () => body }));
    next({ docs, empty: !docs.length, metadata: { fromCache: false }, data: () => structuredClone(value) });
  };
  r.j = e => JSON.parse(r.run('JSON.stringify(' + e + ')'));
  r.items = () => r.j(`currentLedger().items.map(i => { const t = ledgerItemText(i, currentLedger(), ledgerAllPapers(currentLedger())); return [i.kind, i.state, t.text]; })`);
  r.node('openIssuesBanner').dataset.compact = '0';
  r.banner = () => strip(r.node('openIssuesBanner').innerHTML);
  return r;
}

test('ההגדרה מהענן (config/app): טלפון אחר סגר עם "עובר" — המאזן והתיבה האדומה כאן מתעדכנים; סגירה בלי ledgerCarried — כמו עד 191', () => {
  const r = startup();
  r.emit('products', L.products); r.emit('receipts', [rcOf('2026-10-05')]); r.emit('returns', []); r.emit('papers', []);
  const cfg = { ledgerFrom: '2026-09-01', ledgerClosedThrough: '', ledgerClosedHistory: [] };
  r.emit('config', cfg);
  assert.deepEqual(r.items(), [['chargedNotReceived', 'problem', SHORT + ' — חויבת ולא קיבלת. לבקש זיכוי מהנהג']]);
  assert.match(r.banner(), new RegExp(SHORT));
  r.emit('config', { ...cfg, ledgerClosedThrough: OCT, ledgerCarried: [{ key: 'code_1231', from: '2026-09-01', through: OCT }] });
  assert.deepEqual(r.j('ledgerCarried'), [{ key: 'code_1231', from: '2026-09-01', through: OCT }]);
  assert.deepEqual(r.items(), [['carriedShort', 'problem', CARRIED]]);
  assert.match(r.banner(), new RegExp('עבר מאוקטובר: ' + SHORT), 'התיבה האדומה שעל המסך');
  // סגירה שנשמרה בגרסה ישנה, או ledgerCarried פגום — החוסר יצא, כמו עד 191
  for (const v of [undefined, 'x', [{ key: 'code_1231', from: '1.9', through: OCT }]]) {
    r.emit('config', { ...cfg, ledgerClosedThrough: OCT, ...(v === undefined ? {} : { ledgerCarried: v }) });
    assert.deepEqual([r.j('ledgerCarried'), r.items()], [[], []], JSON.stringify(v));
    assert.doesNotMatch(r.banner(), /לחמניות 10 בשקית/);
  }
});

test('גרסה 192 בדף וב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 192, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
