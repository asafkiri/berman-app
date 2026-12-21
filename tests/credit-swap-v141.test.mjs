// v141 — חוסר ועודף בזיכוי של החזרה, בתצוגה ברורה; החלפה גם כשהמוצר שזוכה במקום כן הוחזר.
// כל ההחזרות, הניירות והקליטות כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json); הגיבוי של המשתמש אינו במאגר.
// מה שנבדק, על האפליקציה כולה (המאזן, ההתראות, כרטיס ההחזרה בהיסטוריה והמרכזת):
// - ברמן זיכתה חלה מרובעת ×3 כשהוחזרו חלה מרובעת ×1 וחלה קלועה ×2: זו החלפה (לא "עודף" ו"חסר" נפרדים);
//   באותו מחיר — נסגרת לבד ("לידיעה"); במחיר שונה — לטיפול, עם "מקבל את ההחלפה" שסוגר.
// - חוסר חלקי בתעודת הזיכוי — חוסר מיד, בהתראה העליונה, "חסר זיכוי על …" עם כמה הוחזר וכמה זוכה.
// - עודף אמיתי — "עודף זיכוי על … (החזרת 1, זוכו 3)". כשהכמויות לא מתאימות בדיוק — לא מנחשים החלפה, ושני הצדדים גלויים.
// - החזרה בלי תעודת זיכוי — "ממתינה" (בכתום) עד 4 ביקורים של הנהג, ואז חוסר.
// - כרטיס ההחזרה: לכל מוצר "זוכה N · חסר / עודף / במקומו זוכה …"; המרכזת: "הוחלף" ולא "חסר שטרם זוכה".
//   v144: הכרטיס — טבלת "הוחזרו / זוכו" ומה קרה בכל מוצר ("חסר 2 — לא בנייר הזיכוי", "זוכו כ״…״ ×2 — אותו מחיר, אין
//   מה לבקש"), "מה לעשות" בראשו, וכותרת שאומרת מה בדיוק ("חסר זיכוי על 2 יח׳").
// - שום תעודה שמורה לא נכתבת.
// הרצה: TZ=Asia/Jerusalem node --test tests/credit-swap-v141.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
// v198: בבדיקות האישור הידני נדרש פער גדול מ־20 אגורות. בקטלוג המקורי 100 ו־101 נבדלים ב־9.1 אגורות.
L.products.find(p => p.id === 'code_100').price = 5.40;
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const name = code => (L.products.find(p => p.id === 'code_' + code) || {}).name || code;

function app(papersList, { receipts = [], returns = [], today = '2026-10-05' } = {}) {
  const r = runtime({ data: { ...fixture(), products: structuredClone(L.products) } });
  r.context.testL = { receipts, returns, papers: papersList };
  r.context.testWrites = [];
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '${today}';
    runCloudTask = async (label, task) => { testWrites.push(task); return true; }; runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  r.items = () => r.j(`currentLedger().items.map(i => ({ id: i.id, kind: i.kind, state: i.state, key: i.key || null, units: i.units, swap: i.swap ? { a: i.swap.a, b: i.swap.b, q: i.swap.q, over: !!i.swap.over, price: i.swap.price } : null, ret: i.swap ? i.swap.returnId : null,
    text: ledgerItemText(i, currentLedger(), ledgerAllPapers(currentLedger())).text, detail: ledgerItemText(i, currentLedger(), ledgerAllPapers(currentLedger())).detail || '' }))`);
  r.open = () => r.items().filter(i => i.state === 'problem' || i.state === 'question');
  r.card = () => { r.run(`currentView = 'receiptsHistory'; receiptHistoryFilter = 'all'; renderReceiptsHistory();`);
    // v144: בכרטיס ההחזרה יש details מקופל ("עוד N מוצרים — זוכו במלואם") — הוא חלק מהכרטיס
    return (r.node('app').innerHTML.split(/<details(?! class="ret-fold")/).slice(1).map(c => '<details' + c).find(c => /תעודת חזרות/.test(strip(c))) || ''); };
  r.state = () => r.run('returnStateNow(returns[0])');
  return r;
}
const ret = (id, rows, date = '2026-10-03') => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T08:00:00'), sentTo: 'הנהג',
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty })) });
const paper = (kind, number, rows, docDay = '2026-10-04') => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: '10:00',
  timestamp: Date.parse(docDay + 'T10:00:00') + Number(number.slice(-2)),
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: code, qty, productId: 'code_' + code, matchedBy: 'code' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { unitsOk: true, linesOk: true } });
const credit = (number, rows, docDay) => paper('credit', number, rows, docDay);
const declared = o => ({ schema: 1, kind: 'declared', state: 'accepted', docDay: '2026-10-05', timestamp: 3, ...o });
const delivery = (id, date) => ({ id, date, docDate: date, timestamp: Date.parse(date + 'T06:00:00'), items: [{ productId: 'code_2381', code: '2381', name: name('2381'), qty: 1, noteQty: 1 }] });

test('אותו מחיר: ברמן זיכתה חלה מרובעת ×3 במקום ×1 + חלה קלועה ×2 — החלפה שנסגרת לבד, בלי "לטיפול"', () => {
  const R = ret('ret_swap_same', [['450', 1], ['451', 2], ['238', 5], ['344', 4]]);
  const r = app([credit('290099101', [['450', 3], ['238', 5], ['344', 4]])], { returns: [R] });
  assert.deepEqual(r.open(), [], 'אין עודף ואין חוסר לטיפול');
  const sw = r.items().find(i => i.kind === 'autoSwap');
  assert.deepEqual([sw.state, sw.key, sw.units, sw.swap], ['info', 'code_451', 2, { a: 'code_451', b: 'code_450', q: 2, over: true, price: 'same' }]);
  assert.equal(sw.text, 'ברמן זיכתה חלה מרובעת ברמן ×2 במקום חלה קלועה ברמן שהחזרת ב-3.10 — אותו מחיר, התקזז. אין מה לבקש');
  assert.ok(!r.items().some(i => i.kind === 'creditedNotReturned' || i.kind === 'returnedNotCredited' || i.kind === 'swap'));
  assert.deepEqual(r.j(`['code_450', 'code_451'].map(k => currentLedger().products[k].net)`), [0, 0]);
  assert.equal(r.state(), 'done');
  assert.equal(r.run('pendingReturnsBannerHtml()'), '', 'בלי "חזרה אחת מחכה לזיכוי"');
  assert.deepEqual(r.j('openIssuesList()'), []);
  const card = strip(r.card());
  assert.match(card, /זוכתה — נייר 99101/);
  // v144: טבלת הוחזרו/זוכו — לכל מוצר שקרה בו משהו: הוחזרו, זוכו, ומה קרה; מה שזוכה במלואו — אחריהם (v180: בשמו, עם "זוכה במלואו")
  assert.match(card, /הוחזרו · זוכו 12 · 12/);
  assert.match(card, /חלה מרובעת ברמן 1 3 2 מהן במקום חלה קלועה ברמן/);
  assert.match(card, /חלה קלועה ברמן 2 0 זוכו כ״חלה מרובעת ברמן״ ×2 — אותו מחיר, אין מה לבקש/);
  assert.match(card, /אותו מחיר, אין מה לבקש ברמן אסלי 5 פיתות 5 5 זוכה במלואו לחם מקמח כוסמין E-FREE 4 4 זוכה במלואו/);
  assert.doesNotMatch(card, /עוד 2 מוצרים|זוכו במלואם/);
  assert.match(card, /ההחזרה זוכתה\. אין מה לעשות/);
  assert.doesNotMatch(card, /חסר זיכוי|עודף זיכוי/);
  assert.doesNotMatch(r.card(), /<\/i> מה לעשות<\/div>/, 'בלי "מה לעשות" — אין מה לעשות');
  // המרכזת נשארת לפי הנייר (בחשבונית זוכה חלה מרובעת ×3), ובשורות המוצר — "הוחלף", לא "חסר שטרם זוכה"
  const adj = r.j(`ledgerMatrixAdjust(paperLedger({ recs: receipts, rets: returns, papers, from: ledgerFrom, asOf: todayStr() }), '2026-10-01', '2026-10-31', papers).map(x => [x.key, x.credit])`);
  assert.deepEqual(adj.filter(x => x[0] === 'code_450' || x[0] === 'code_451'), [['code_450', 3]]);
  const flags = strip(r.run(`(function(){ const d = receiptRangeData('2026-10-01', '2026-10-31'); return ['code_450', 'code_451'].map(k => mtxRowFlags(d.matrix.list.find(x => x.key === k))).join(' | ') + ' | ' + supplierPaymentModeCardsHtml(d); })()`));
  assert.match(flags, /2 יח׳ זוכו במקום חלה קלועה ברמן \(אותו מחיר\) \| הוחלף: במקום 2 יח׳ זוכה חלה מרובעת ברמן \(אותו מחיר\)/);
  assert.doesNotMatch(flags, /שטרם זוכה|מעבר לחיוב|לא נוסף לתשלום/);
  assert.deepEqual(r.j('testWrites.length'), 0, 'תצוגה בלבד');
});

test('מחיר שונה: אותה החלפה — לטיפול, אומרת למה לא נסגרה; "מקבל את ההחלפה" סוגר רק את ההחזרה שעליה נאמר', () => {
  const R = ret('ret_swap_diff', [['100', 1], ['101', 2], ['238', 5], ['344', 4]]);
  const P = credit('290099102', [['100', 3], ['238', 5], ['344', 4]]);
  const r = app([P], { returns: [R] });
  const open = r.open();
  assert.deepEqual(open.map(i => [i.kind, i.key, i.units]), [['swap', 'code_101', 2]], 'פריט אחד — לא "עודף" ו"חסר" נפרדים');
  assert.deepEqual(open[0].swap, { a: 'code_101', b: 'code_100', q: 2, over: true, price: 'diff' });
  assert.equal(open[0].text, 'ברמן זיכתה לחם אחיד ברמן ×2 במקום אחיד פרוס ברמן שהחזרת ב-3.10');
  assert.match(open[0].detail, /נדרש אישור לפי מחירי החשבונית אחרי הנחות והפיקדון\. אם הכמות בנייר נקראה לא נכון — פתח ותקן\.$/);
  assert.equal(r.state(), 'open');
  assert.match(r.run('pendingReturnsBannerHtml()'), /bg-rose-600[\s\S]*חזרה אחת עם פער בזיכוי[\s\S]*לפרטים ←/);
  const card = strip(r.card());
  assert.match(card, /זוכה מוצר אחר — לבדוק/, 'v144: בכותרת — מה בדיוק');
  assert.match(card, /אחיד פרוס ברמן 2 0 במקומן זוכו לחם אחיד ברמן ×2 — לא נסגר לבד \(מחיר שונה\)/);
  assert.match(card, /לחם אחיד ברמן 1 3 2 מהן במקום אחיד פרוס ברמן — לא נסגר לבד \(מחיר שונה\)/);
  assert.match(card, /הוחזרו · זוכו 12 · 12 הוחלף 2/, 'v145: בשורת הסיכום — "הוחלף", לא "חסר" ו"עודף" (כמו בכותרת ובטבלה)');
  // v144: "מה לעשות" — עם הכפתור של המאזן עצמו
  assert.match(card, /מה לעשות ברמן זיכתה לחם אחיד ברמן ×2 במקום אחיד פרוס ברמן שהחזרת ב-3\.10 .*מקבל את ההחלפה פרטים/);
  assert.match(r.card(), /data-role="ledger-accept-swap" data-item="swap\|ret_swap_diff\|code_101\|code_100"/);
  // ההסכמה נשמרת עם ההחזרה; הסכמה שנאמרה על החזרה אחרת — לא חלה
  const pair = { a: 'code_101', b: 'code_100', q: 2 };
  const other = app([P, declared({ id: 'decl_swap_other', declare: 'accept-swap', pair, standsFor: { returnId: 'ret_other' } })], { returns: [R] });
  assert.equal(other.j(`currentLedger().states['decl_swap_other']`), 'superseded');
  assert.equal(other.open().length, 1);
  const ok = app([P, declared({ id: 'decl_swap_ok', declare: 'accept-swap', pair, standsFor: { returnId: R.id } })], { returns: [R] });
  assert.deepEqual(ok.open(), []);
  assert.equal(ok.state(), 'done');
  assert.deepEqual(ok.j(`fullLedger().docViews['${R.id}'].gap`), 0, 'ההסכמה מתקזזת גם מול העודף שעל שורת ההחזרה');
  assert.match(strip(ok.card()), /אחיד פרוס ברמן 2 0 זוכו כ״לחם אחיד ברמן״ ×2 — קיבלת את ההחלפה/);
  // הכפתור במסך המאזן כותב את ההסכמה עם הכמות של ההחלפה (העודף בלבד), ופריט "לידיעה" אינו מקבל אותו
  assert.deepEqual(r.j(`ledgerItemText(currentLedger().items.find(i => i.kind === 'swap'), currentLedger(), papers).actions.map(a => a.role)`), ['ledger-accept-swap', 'ledger-paper-open']);
});

test('חוסר חלקי בתעודת הזיכוי — חוסר מיד: בהתראה העליונה, בכרטיס ובבאנר; תעודה נוספת סוגרת', () => {
  const R = ret('ret_short', [['450', 1], ['451', 2], ['238', 5]]);
  const r = app([credit('290099103', [['450', 1], ['238', 5]])], { returns: [R] });
  const open = r.open();
  assert.deepEqual(open.map(i => [i.kind, i.key, i.units, i.state]), [['returnedNotCredited', 'code_451', 2, 'problem']]);
  assert.equal(open[0].text, 'חסר זיכוי על חלה קלועה ברמן ×2 מההחזרה של 3.10 — לבקש זיכוי מהנהג');
  assert.match(open[0].detail, /^חלה קלועה ברמן: הוחזרו 2, זוכו 0\. אם הנהג הביא עוד תעודת זיכוי — צלם אותה בכפתור "צלם נייר מהנהג" למעלה, וזה ייסגר לבד\. ברמן כבר זיכתה ואין נייר לצלם\? לחץ "ברמן זיכתה — אין נייר"\.$/); // v187
  assert.deepEqual(r.j('openIssuesList().map(x => [x.state, x.text])'), [['problem', open[0].text]], 'החוסר בהתראה העליונה');
  assert.match(strip(r.run('openIssuesBannerContentHtml({})')), /דבר אחד לטיפול מול ברמן.*חסר זיכוי על חלה קלועה ברמן ×2/);
  assert.match(r.run('pendingReturnsBannerHtml()'), /bg-rose-600[\s\S]*חזרה אחת עם פער בזיכוי/);
  assert.match(strip(r.run('returnsBalanceBannerHtml()')), /חסר זיכוי על 2 יח׳ בתעודה אחת .*לבקש זיכוי מהנהג; הפירוט בכרטיס ההחזרה/, 'לא "כל מה שהחזרת זוכה"');
  const card = strip(r.card());
  assert.match(card, /תעודת חזרות \/ זיכוי חסר זיכוי על 2 יח׳/, 'v144: בכותרת — כמה חסר (לא "לטיפול במאזן")');
  assert.match(card, /הוחזרו · זוכו 8 · 6 חסר 2/);
  assert.match(card, /מה לעשות לבקש מהנהג זיכוי על חלה קלועה ברמן ×2 מההחזרה של 3\.10\./);
  assert.match(card, /חלה קלועה ברמן 2 0 חסר 2 — לא בנייר הזיכוי/);
  const done = app([credit('290099103', [['450', 1], ['238', 5]]), credit('290099104', [['451', 2]], '2026-10-05')], { returns: [R] });
  assert.deepEqual(done.open(), []);
  assert.equal(done.state(), 'done');
});

test('עודף אמיתי — "עודף זיכוי … (החזרת 1, זוכו 3)"; כמויות שלא מתאימות בדיוק — לא מנחשים החלפה, ושני הצדדים גלויים', () => {
  const R = ret('ret_over', [['450', 1], ['238', 5], ['344', 4]]);
  const r = app([credit('290099105', [['450', 3], ['238', 5], ['344', 4]])], { returns: [R] });
  const open = r.open();
  assert.deepEqual(open.map(i => [i.kind, i.key, i.units]), [['creditedNotReturned', 'code_450', 2]]);
  assert.equal(open[0].text, 'עודף זיכוי על חלה מרובעת ברמן ×2 בהחזרה מ-3.10 (החזרת 1, זוכו 3) — לבדוק שהנייר נקרא נכון');
  assert.match(strip(r.card()), /עודף זיכוי 2 יח׳[\s\S]*חלה מרובעת ברמן 1 3 עודף 2 — לבדוק שהנייר נקרא נכון/);
  // עודף 3 מול חוסר 2 — לא החלפה: החוסר והעודף, כל אחד בשמו, שניהם לטיפול ובהתראה
  const R2 = ret('ret_mismatch', [['450', 1], ['451', 2], ['238', 5]]);
  const m = app([credit('290099106', [['450', 4], ['238', 5]])], { returns: [R2] });
  assert.deepEqual(m.open().map(i => [i.kind, i.key, i.units]).sort(), [['creditedNotReturned', 'code_450', 3], ['returnedNotCredited', 'code_451', 2]]);
  assert.equal(m.j('openIssuesList().length'), 2, 'החוסר גלוי לצד העודף');
  // שני מוצרים חסרים באותה כמות — לא בוחרים אחד באקראי. v144: רק אחד מהם באותו מחיר כמו מה שזוכה (חלה קלועה,
  // לא חלומית ארוזה) — הוא שהוחלף (הנהג מקיש מוצר דומה), והחוסר בחלומית גלוי; שניים באותו מחיר — לא מנחשים
  const R3 = ret('ret_two', [['450', 1], ['451', 2], ['458', 2], ['238', 5]]);
  const t = app([credit('290099107', [['450', 3], ['238', 5]])], { returns: [R3] });
  assert.deepEqual(t.items().filter(i => i.kind === 'autoSwap').map(i => i.swap), [{ a: 'code_451', b: 'code_450', q: 2, over: true, price: 'same' }]);
  assert.deepEqual(t.open().map(i => [i.kind, i.key, i.units]), [['returnedNotCredited', 'code_458', 2]]);
  const R4 = ret('ret_two_same', [['3701', 1], ['3712', 2], ['3713', 2], ['238', 5]]);
  const u = app([credit('290099108', [['3701', 3], ['238', 5]])], { returns: [R4] });
  assert.deepEqual(u.j(`['code_3712', 'code_3713'].map(k => ledgerSwapPrice(k, 'code_3701', ['2026-10-03', '2026-10-04']))`), ['same', 'same']);
  assert.ok(!u.items().some(i => i.kind === 'swap' || i.kind === 'autoSwap'));
  assert.deepEqual(u.open().map(i => i.kind).sort(), ['creditedNotReturned', 'returnedNotCredited']);
});

test('מחיר שלא אומת מול חשבונית — לא "אותו מחיר": ההחלפה לטיפול ואומרת למה', () => {
  const R = ret('ret_unknown', [['450', 1], ['451', 2], ['238', 5], ['344', 4]]);
  const r = app([credit('290099108', [['450', 3], ['238', 5], ['344', 4]])], { returns: [R] });
  r.run(`products.find(p => p.id === 'code_451').discountSet = false; ledgerInvalidate();`);
  const open = r.open();
  assert.deepEqual(open.map(i => [i.kind, i.swap && i.swap.price]), [['swap', 'unknown']]);
  assert.match(open[0].detail, /אין מחיר מאומת לאחד המוצרים, ולכן זה לא נסגר לבד/);
});

test('נייר תיקון של ברמן אחרי החלפה שנסגרה לבד — הכל מתקזז, וההחלפה יורדת', () => {
  const R = ret('ret_fixed', [['450', 1], ['451', 2], ['238', 5], ['344', 4]]);
  const fix = [credit('290099109', [['450', 3], ['238', 5], ['344', 4]]), paper('charge', '290099110', [['450', 2]], '2026-10-05'), credit('290099111', [['451', 2]], '2026-10-05')];
  const r = app(fix, { returns: [R] });
  assert.deepEqual(r.open(), []);
  assert.ok(!r.items().some(i => i.kind === 'autoSwap' || i.kind === 'swap'));
  assert.deepEqual(r.j(`['code_450', 'code_451'].map(k => currentLedger().products[k].net)`), [0, 0]);
});

test('החזרה בלי תעודת זיכוי — "ממתינה" בכתום עד 4 ביקורים של הנהג, ואז "חסר זיכוי על ההחזרה"', () => {
  const R = ret('ret_wait', [['450', 1], ['451', 2]]);
  const three = ['2026-10-04', '2026-10-05', '2026-10-06'].map((d, i) => delivery('rc_w' + i, d));
  const w = app([], { returns: [R], receipts: three, today: '2026-10-07' });
  assert.deepEqual(w.open(), []);
  assert.deepEqual(w.items().filter(i => i.kind === 'returnNotCreditedYet').map(i => [i.state, i.text]), [['pending', 'ההחזרה מ-3.10 (2 מוצרים, 3 יח׳) — מחכה לתעודת זיכוי']]);
  assert.match(w.run('pendingReturnsBannerHtml()'), /bg-amber-400[\s\S]*חזרה אחת מחכה לזיכוי/, 'ממתינה — בכתום, לא באדום');
  const four = three.concat([delivery('rc_w3', '2026-10-07')]);
  const l = app([], { returns: [R], receipts: four, today: '2026-10-07' });
  const open = l.open();
  assert.deepEqual(open.map(i => [i.kind, i.state]), [['returnNotCreditedYet', 'problem']]);
  assert.equal(open[0].text, 'חסר זיכוי על ההחזרה מ-3.10 (2 מוצרים, 3 יח׳) — לא הגיעה תעודת זיכוי. לבקש זיכוי מהנהג');
});

// ===== מהסקירה של v141 =====
// v153: ההחזרה הולכת אחרי תעודת הזיכוי שלה — גם המוצר שהוחזר והוחלף נספר ביום שבו זוכה במקומו, כך ששני צדי ההחלפה
// באותו חודש (חודש הנייר). עד v152 מה שחסר במוצר שהוחזר נשאר ביום ההחזרה, והזיכוי שניתן במקומו — בחודש הנייר.
test('סקירה (v153): נייר מחודש אחר — ההחלפה כולה בחודש של הנייר: מה שחסר במוצר שהוחזר נספר עם הזיכוי שניתן במקומו', () => {
  const R = { ...ret('ret_month', [['450', 1], ['451', 2], ['238', 5], ['344', 4]], '2026-09-29'), credited: true, creditStatus: 'closed' };
  const r = app([credit('290099120', [['450', 3], ['238', 5], ['344', 4]], '2026-10-01')], { returns: [R] });
  assert.ok(r.items().some(i => i.kind === 'autoSwap'));
  const adj = r.j(`ledgerMatrixAdjust(paperLedger({ recs: receipts, rets: returns, papers, from: ledgerFrom, asOf: todayStr() }), '2026-09-01', '2026-10-31', papers).filter(x => x.key === 'code_451').map(x => x.day)`);
  assert.ok(adj.every(d => d === '2026-10-01'), 'v153: מה שחסר בחלה קלועה נספר עם הזיכוי שניתן במקומה — ביום הנייר: ' + adj.join(','));
  const flags = m => strip(r.run(`(function(){ const d = receiptRangeData('${m}-01', '${m}-30'); return ['code_450', 'code_451'].map(k => { const x = d.matrix.list.find(z => z.key === k); return k + ':' + (x ? mtxRowFlags(x) : '-'); }).join(' | '); })()`));
  assert.match(flags('2026-09'), /^code_450:- \| code_451:-$/, 'בספטמבר — כלום: ההחזרה נספרת בחודש של הנייר');
  assert.match(flags('2026-10'), /code_450: 2 יח׳ זוכו במקום חלה קלועה ברמן \(אותו מחיר\) \| code_451: הוחלף: במקום 2 יח׳ זוכה חלה מרובעת ברמן \(אותו מחיר\)/, 'שני הצדדים באוקטובר');
});

test('סקירה: עודף 2 מול חוסר 5 — לא החלפה (רק כמות זהה בדיוק); שני הצדדים לטיפול, והפירוט מסכם לכותרת', () => {
  const R = ret('ret_inexact', [['450', 1], ['451', 5], ['238', 5], ['344', 4]]);
  const r = app([credit('290099121', [['450', 3], ['238', 5], ['344', 4]])], { returns: [R] });
  assert.ok(!r.items().some(i => i.kind === 'swap' || i.kind === 'autoSwap'));
  assert.deepEqual(r.open().map(i => [i.kind, i.key, i.units]).sort(), [['creditedNotReturned', 'code_450', 2], ['returnedNotCredited', 'code_451', 5]]);
  // חוסר שחלקו התקזז מול עודף בקליטה — הפירוט אומר את זה (ולא "הוחזרו 2, זוכו 0" מול ×1)
  const R2 = ret('ret_net', [['450', 1], ['451', 2], ['238', 5]]);
  const rc = { id: 'rc_sur', date: '2026-10-02', docDate: '2026-10-02', timestamp: Date.parse('2026-10-02T06:00:00'), items: [{ productId: 'code_451', code: '451', name: name('451'), qty: 4, noteQty: 3 }] };
  const n = app([credit('290099122', [['450', 1], ['238', 5]])], { returns: [R2], receipts: [rc] });
  const it = n.open().find(i => i.kind === 'returnedNotCredited');
  assert.equal(it.units, 1);
  assert.match(it.detail, /^חלה קלועה ברמן: הוחזרו 2, זוכו 0, 1 התקזזו מול תעודה אחרת\./);
});

test('סקירה: חודש שנסגר — המאזן החי והמלא מסכימים: חוסר בקליטה שלפני הסגירה חוסם החלפה, החוסר האמיתי גלוי', () => {
  const rc = { id: 'rc_closed', date: '2026-09-29', docDate: '2026-09-29', timestamp: Date.parse('2026-09-29T06:00:00'), items: [{ productId: 'code_450', code: '450', name: name('450'), qty: 1, noteQty: 3 }] };
  const R = ret('ret_after_close', [['450', 1], ['451', 2], ['238', 5], ['344', 4]], '2026-10-01');
  const r = app([credit('290099123', [['450', 3], ['238', 5], ['344', 4]], '2026-10-02')], { returns: [R], receipts: [rc] });
  r.run(`ledgerClosedThrough = '2026-09-30'; ledgerInvalidate();`);
  assert.deepEqual(r.j('currentLedger().swaps.length'), 0);
  assert.deepEqual(r.j('fullLedger().swaps.length'), 0);
  assert.ok(r.j(`openIssuesList().map(x => x.text)`).some(t => /^חסר זיכוי על חלה קלועה ברמן ×2/.test(t)), 'החוסר בחלה קלועה לא "התקזז"');
});

test('סקירה: חלק שני של זיכוי מפוצל צולם ועוד לא נספר (ממתין לבחירה / לבדיקה) — לא "לבקש זיכוי מהנהג"', () => {
  const R1 = ret('ret_a', [['450', 2], ['238', 3], ['344', 1]], '2026-10-01');
  const R2 = ret('ret_b', [['450', 2], ['100', 5]], '2026-10-02');
  const r = app([credit('290099131', [['238', 3], ['344', 1]]), credit('290099132', [['450', 2]])], { returns: [R1, R2] });
  const w = r.items().find(i => i.kind === 'returnedNotCredited');
  assert.deepEqual([w.state, w.text], ['pending', 'חסר זיכוי על חלה מרובעת ברמן ×2 מההחזרה של 1.10 — ממתין לנייר זיכוי שצילמת ועוד לא נספר']);
  assert.ok(!r.j('openIssuesList()').some(x => /לבקש זיכוי מהנהג/.test(x.text)));
  const R = ret('ret_s', [['450', 1], ['451', 2], ['238', 5]]);
  const u = app([credit('290099133', [['450', 1], ['238', 5]]), { ...credit('290099134', [['451', 2]]), state: 'review' }], { returns: [R] });
  assert.deepEqual(u.items().filter(i => i.kind === 'returnedNotCredited').map(i => i.state), ['pending'], 'נייר שלא נקרא עד הסוף — ממתין לו');
});

test('סקירה: כרטיס הנייר הראשי שחסרה בו שורה — לא "תואם לנייר"; בהיסטוריה — בתוך כרטיס ההחזרה, שאומר מה חסר', () => {
  const R = ret('ret_card', [['450', 1], ['451', 2], ['238', 5]]);
  const P = credit('290099141', [['450', 1], ['238', 5]]);
  const r = app([P], { returns: [R] });
  r.run(`paperIntake = { items: [{ captureId: 'cap1', status: 'saved', paperId: '${P.id}' }], allIn: true, busy: false }; currentView = 'paperIntake'; renderPaperIntake();`);
  const intake = strip(r.node('app').innerHTML.split('paperIntakeList')[1] || '');
  assert.match(intake, /נקרא, ויש פער מול ההחזרה.*חסר זיכוי על חלה קלועה ברמן ×2/);
  assert.doesNotMatch(intake, /תואם לנייר/);
  // v144: הנייר — בתוך כרטיס ההחזרה (לא כרטיס נפרד עם אותו משפט), והכרטיס אומר מה חסר
  const card = strip(r.card());
  assert.doesNotMatch(strip(r.node('app').innerHTML), /נייר זיכוי מהנהג/);
  assert.match(card, /חסר זיכוי על 2 יח׳[\s\S]*נייר הזיכוי מהנהג של ההחזרה הזו נייר הזיכוי 99141 מ-4\.10 10:00 2 שורות · 6 יח׳ · תעודת הזיכוי של ההחזרה פתח/);
  assert.match(r.card(), /data-role="paper-open" data-id="paper_290099141"/);
});

test('סקירה: החזרה בלי נייר אחרי 4 ביקורים — פתוחה בכל המסכים; ממתינה (נייר משלים בלבד) — לא "כל מה שהחזרת זוכה"', () => {
  const R = ret('ret_late', [['450', 1], ['451', 2]]);
  const OK = { ...ret('ret_ok', [['238', 2]], '2026-10-02'), credited: true, creditStatus: 'closed' };
  const four = ['2026-10-04', '2026-10-05', '2026-10-06', '2026-10-07'].map((d, i) => delivery('rc_l' + i, d));
  const r = app([], { returns: [R, OK], receipts: four, today: '2026-10-07' });
  assert.equal(r.run(`returnStateNow(returns[0])`), 'open');
  assert.match(r.run('pendingReturnsBannerHtml()'), /bg-rose-600/);
  assert.match(strip(r.run('returnsBalanceBannerHtml()')), /חסר זיכוי על 3 יח׳ בתעודה אחת/);
  assert.match(strip(r.card()), /חסר זיכוי על 3 יח׳[\s\S]*מה לעשות לבקש מהנהג זיכוי על חלה מרובעת ברמן ×1, חלה קלועה ברמן ×2 מההחזרה של 3\.10\./);
  // חלק מההחזרה זוכה בנייר משלים והשאר ממתין — אין "כל מה שהחזרת זוכה ✓", ובכרטיס "טרם זוכה" (לא "חסר")
  const S = ret('ret_side', [['450', 1], ['451', 2], ['238', 5], ['344', 4], ['100', 2]]);
  const s = app([credit('290099151', [['450', 1], ['451', 2]])], { returns: [S], receipts: [delivery('rc_s', '2026-10-04')] });
  assert.equal(s.run('returnsBalanceBannerHtml()'), '');
  const card = strip(s.card());
  assert.match(card, /טרם זוכה 11/);
  assert.doesNotMatch(card, /חסר זיכוי/);
});

test('סקירה: זיכוי על מוצר שלא הוחזר, בנייר של ההחזרה — מוצג בכרטיס ונספר כעודף, אבל לא פותח מחדש החזרה שזוכתה (בלי "החזר לרשימה" / "מזג"); "אין עוד" ישן יורד מהתשובות', () => {
  const R = ret('ret_loose', [['450', 1], ['238', 5], ['344', 4]]);
  const r = app([credit('290099161', [['450', 1], ['238', 5], ['344', 4], ['100', 2]])], { returns: [R] });
  assert.equal(r.run(`returnStateNow(returns[0])`), 'done', 'כל השורות שהוחזרו זוכו');
  assert.equal(r.run(`returnStillOpen(returns[0])`), false, 'לא מציעים להחזיר לרשימה או למזג — זה היה תובע שוב זיכוי שניתן');
  assert.deepEqual(r.j('returnsBalance()'), { shortUnits: 0, overUnits: 2, openDocs: 1, n: 1 });
  assert.ok(r.j('openIssuesList()').some(x => /^עודף זיכוי: ברמן זיכתה לחם אחיד ברמן ×2 שלא החזרת/.test(x.text)), 'העודף בהתראה העליונה');
  const card = strip(r.card());
  assert.match(card, /עודף זיכוי: ברמן זיכתה לחם אחיד ברמן ×2 שלא החזרת/);
  // v144: בטבלה — שורה למוצר שזוכה ולא הוחזר
  assert.match(card, /לחם אחיד ברמן לא הוחזר 0 2 עודף 2 — לבדוק שהנייר נקרא נכון/);
  assert.doesNotMatch(r.card(), /data-role="ret-unsend"|data-role="ret-resend"/);
  const D = { schema: 1, id: 'decl_done_old', kind: 'declared', declare: 'complete', returnId: 'ret_c', state: 'accepted', docDay: '2026-10-05', timestamp: 3 };
  const c = app([credit('290099162', [['450', 1], ['238', 5]]), D], { returns: [ret('ret_c', [['450', 1], ['451', 2], ['238', 5]])] });
  assert.equal(c.j(`currentLedger().states['decl_done_old']`), 'superseded');
  c.run(`currentView = 'ledger'; renderLedger();`);
  assert.doesNotMatch(strip(c.node('app').innerHTML), /אישרת שאין עוד תעודת זיכוי/);
});

// ===== מהסקירה של v141 (2): כל שומר של סגירה לבד ושל זיהוי ההחלפה — נבדק =====
const SAME = () => ret('ret_g', [['450', 1], ['451', 2], ['238', 5], ['344', 4]]);
const SAME_PAPER = () => credit('290099170', [['450', 3], ['238', 5], ['344', 4]]);
const kinds = r => r.items().filter(i => i.kind === 'swap' || i.kind === 'autoSwap').map(i => i.kind + ':' + (i.swap && i.swap.price));

test('שומרים של "נסגר לבד": נייר זיכוי באותו יום שלא נקרא עד הסוף; פיקדון שונה; מבצע על אחד המוצרים — ההחלפה לטיפול', () => {
  assert.deepEqual(kinds(app([SAME_PAPER()], { returns: [SAME()] })), ['autoSwap:same'], 'בלי ספק — נסגרת לבד');
  const unsure = app([SAME_PAPER(), { ...credit('290099171', [['2381', 1]]), state: 'review' }], { returns: [SAME()] });
  assert.deepEqual(kinds(unsure), ['swap:same'], 'נייר מאותו יום שעוד לא נקרא — לא סוגרים לבד');
  const dep = app([SAME_PAPER()], { returns: [SAME()] });
  dep.run(`products.find(p => p.id === 'code_451').deposit = 0.3; ledgerInvalidate();`);
  assert.deepEqual(kinds(dep), ['swap:diff']);
  const promo = app([SAME_PAPER()], { returns: [SAME()] });
  promo.run(`promos = [{ id: 'pr_t', type: 'receipt', productIds: ['code_450'], pct: 0, fixedPrice: 4, start: '2026-10-04', end: '2026-10-31' }]; ledgerInvalidate();`);
  assert.deepEqual(kinds(promo), ['swap:diff'], 'מבצע מחיר קבוע על חלה מרובעת ביום הנייר — המחיר בחשבונית שונה');
});

test('שומרים של זיהוי ההחלפה: שורה "מפער קודם" של המוצר, חוסר שלו בקליטה סמוכה, החזרה בלי נייר ראשי — אין החלפה, שני הצדדים גלויים', () => {
  const carried = SAME(); carried.items.push({ productId: 'carry_450', code: '450', name: name('450'), barcode: '', qty: 2, carried: true });
  const c = app([SAME_PAPER()], { returns: [carried] });
  assert.deepEqual(kinds(c), []);
  const rc = { id: 'rc_short450', date: '2026-10-04', docDate: '2026-10-04', timestamp: Date.parse('2026-10-04T06:00:00'), items: [{ productId: 'code_450', code: '450', name: name('450'), qty: 1, noteQty: 2 }] };
  // חוסר 1 בקליטה סמוכה: בלי השומר, המאזן של המוצר עדיין בעודף (1−2) והיה מניח החלפה ומסתיר את החוסר בחלה קלועה
  const s = app([SAME_PAPER()], { returns: [SAME()], receipts: [rc] });
  assert.deepEqual(kinds(s), []);
  assert.ok(s.open().some(i => i.kind === 'returnedNotCredited' && i.key === 'code_451'), 'חלה קלועה — עדיין חסרה');
  const big = ret('ret_side_only', [['450', 1], ['451', 2], ['238', 5], ['344', 4], ['2381', 3]]);
  const side = app([credit('290099172', [['450', 3], ['238', 5]])], { returns: [big] });
  assert.equal(side.j(`currentLedger().placed[0].attach.role`), 'side');
  assert.deepEqual(kinds(side), [], 'בלי נייר ראשי — לא מניחים החלפה');
});

test('אותה החלפה בשתי החזרות — כל אחת החלפה משלה (לא מבטלות זו את זו); הסכמה על אחת לא חלה על השנייה', () => {
  const R1 = ret('ret_two_a', [['450', 1], ['451', 2], ['238', 5], ['344', 4]], '2026-10-01');
  const R2 = ret('ret_two_b', [['450', 1], ['451', 2], ['1231', 5], ['220', 4]], '2026-10-03');
  const P1 = credit('290099181', [['450', 3], ['238', 5], ['344', 4]], '2026-10-02'), P2 = credit('290099182', [['450', 3], ['1231', 5], ['220', 4]], '2026-10-04');
  const same = app([P1, P2], { returns: [R1, R2] });
  assert.deepEqual(same.open(), []);
  assert.deepEqual(same.items().filter(i => i.kind === 'autoSwap').map(i => i.swap && i.units), [2, 2]);
  const D1 = ret('ret_two_c', [['100', 1], ['101', 2], ['238', 5], ['344', 4]], '2026-10-01');
  const D2 = ret('ret_two_d', [['100', 1], ['101', 2], ['1231', 5], ['220', 4]], '2026-10-03');
  const Q1 = credit('290099183', [['100', 3], ['238', 5], ['344', 4]], '2026-10-02'), Q2 = credit('290099184', [['100', 3], ['1231', 5], ['220', 4]], '2026-10-04');
  const two = app([Q1, Q2], { returns: [D1, D2] });
  assert.deepEqual(two.open().map(i => [i.kind, i.units]), [['swap', 2], ['swap', 2]], 'שתי החלפות פתוחות, כל אחת בפריט משלה');
  const acc = app([Q1, Q2, declared({ id: 'decl_swap_c', declare: 'accept-swap', swapPair: { a: 'code_101', b: 'code_100', q: 2 }, standsFor: { returnId: D1.id } })], { returns: [D1, D2] });
  assert.equal(acc.j(`currentLedger().states['decl_swap_c']`), 'counted');
  assert.deepEqual(acc.open().map(i => [i.kind, i.ret]), [['swap', D2.id]], 'רק ההחזרה שעליה הסכמת נסגרה');
});

test('מעבר גרסה: הסכמה של החלפה על מוצר שהוחזר נשמרת ב-swapPair (גרסה 140 לא תחיל אותה על החלפה אחרת); הסכמה מגרסה 140 (pair) — חלה פעם אחת', async () => {
  const R = ret('ret_ver', [['100', 1], ['101', 2], ['238', 5], ['344', 4]]);
  const r = app([credit('290099191', [['100', 3], ['238', 5], ['344', 4]])], { returns: [R] });
  r.context.testDecl = [];
  r.run(`saveLedgerDeclaration = async (id, body) => { testDecl.push([id, body]); };`);
  const id = r.j(`currentLedger().items.find(i => i.kind === 'swap').id`);
  await r.run(`ledgerAnswer('ledger-accept-swap', ${JSON.stringify(id)})`);
  const [[, body]] = r.j('testDecl');
  assert.deepEqual([body.declare, body.swapPair, body.pair, body.standsFor], ['accept-swap', { a: 'code_101', b: 'code_100', q: 2 }, undefined, { returnId: R.id }]);
  // גרסה 140 שמרה pair גם על החלפה רגילה (מוצר שלא הוחזר) באותו מחיר — v141 מחיל אותה פעם אחת ולא סוגר לבד בנוסף
  const L1 = ret('ret_v140', [['450', 2], ['238', 5], ['344', 4]]);
  const lp = credit('290099192', [['451', 2], ['238', 5], ['344', 4]]);
  const old = declared({ id: 'decl_swap_v140', declare: 'accept-swap', pair: { a: 'code_450', b: 'code_451', q: 2 }, standsFor: { returnId: L1.id }, writtenBy: '140' });
  const v = app([lp, old], { returns: [L1] });
  assert.equal(v.j(`currentLedger().states['decl_swap_v140']`), 'counted');
  assert.deepEqual(v.open(), []);
  assert.ok(!v.items().some(i => i.kind === 'autoSwap'), 'ההסכמה חלה — בלי סגירה לבד כפולה');
  assert.deepEqual(v.j(`['code_450', 'code_451'].map(k => currentLedger().products[k].net)`), [0, 0]);
});

// ===== מהסקירה של v141 (סבב 2) =====
// סכום הפריטים שמוצגים לכל מוצר שווה למאזן שלו: החלפה פתוחה מסבירה בדיוק את החלק שלה, וכל השאר מוצג
const accounting = r => r.j(`(function(){ const lg = currentLedger(), out = {};
  lg.items.forEach(i => {
    const add = (k, u) => { out[k] = Math.round(((out[k] || 0) + u) * 1000) / 1000; };
    if (i.kind === 'swap') { add(i.swap.a, i.units); add(i.swap.b, -i.units); return; }
    if (!i.part || ['netted', 'autoSwap', 'autoCorrection'].indexOf(i.kind) !== -1) return;
    const sign = ['chargedNotReceived', 'chargedTwice', 'returnedNotCredited', 'returnNotCreditedYet', 'paperChargeNotReceived'].indexOf(i.kind) !== -1 ? 1 : -1;
    (i.keys || [{ key: i.key, units: i.units }]).forEach(z => add(z.key, sign * z.units));
  });
  return Object.keys(lg.products).filter(k => lg.products[k].net || out[k]).map(k => [k, lg.products[k].net, out[k] || 0]); })()`);

test('סבב 2: שתי החלפות שבהן אותו מוצר זוכה במקום (בהחזרות שונות) לא מסתירות חוסר אמיתי שלו בהחזרה שלישית', () => {
  const R1 = ret('ret_m1', [['450', 1], ['101', 2], ['238', 5], ['344', 4]], '2026-10-01');
  const R2 = ret('ret_m2', [['450', 1], ['451', 2], ['1231', 5], ['220', 4]], '2026-10-02');
  const R3 = ret('ret_m3', [['450', 5], ['2381', 3], ['458', 2]], '2026-10-04');
  const r = app([credit('290099311', [['450', 3], ['238', 5], ['344', 4]], '2026-10-02'), credit('290099312', [['450', 3], ['1231', 5], ['220', 4]], '2026-10-03'),
    credit('290099313', [['450', 2], ['2381', 3], ['458', 2]], '2026-10-05')], { returns: [R1, R2, R3], today: '2026-10-06' });
  accounting(r).forEach(([k, net, shown]) => assert.equal(shown, net, 'מוצג מול המאזן: ' + k));
  assert.ok(r.open().some(i => i.kind === 'returnedNotCredited' && i.key === 'code_450' && i.units === 3), 'החוסר של 3 חלה מרובעת בהחזרה השלישית גלוי');
  assert.equal(r.run(`returnStateNow(returns[2])`), 'open');
});

test('סבב 2: החלפה שנייה על אותו מוצר — יש לה פריט משלה, והעודף שלה לא נבלע (גם כשהמאזן של המוצר שהוחזר מתאפס)', () => {
  const R1 = ret('ret_n1', [['100', 1], ['101', 2], ['238', 5], ['344', 4]], '2026-10-01');
  const R2 = ret('ret_n2', [['100', 1], ['101', 2], ['1231', 5], ['220', 4]], '2026-10-03');
  const R3 = ret('ret_n3', [['101', 1], ['458', 2]], '2026-10-04');
  const r = app([credit('290099301', [['100', 3], ['238', 5], ['344', 4]], '2026-10-02'), credit('290099302', [['100', 3], ['1231', 5], ['220', 4]], '2026-10-04'),
    credit('290099303', [['101', 3], ['458', 2]], '2026-10-05')], { returns: [R1, R2, R3], today: '2026-10-06' });
  accounting(r).forEach(([k, net, shown]) => assert.equal(shown, net, 'מוצג מול המאזן: ' + k));
  // v145: הזיכוי העודף על אחיד פרוס בנייר מ-5.10 (3 על 1 שהוחזר) מכסה את החוסר של אחיד פרוס בהחזרה השנייה — במאזן של
  // המוצר יש מקום להחלפה אחת בלבד (עד v145 שתיהן "החזיקו" רק בגלל מכסת הסבבים שהתחלפה ביניהן). ההחלפה הראשונה פתוחה,
  // ובשנייה — העודף על לחם אחיד גלוי בשמו
  assert.deepEqual(r.open().filter(i => i.kind === 'swap').map(i => i.ret).sort(), [R1.id]);
  assert.ok(r.open().some(i => i.kind === 'creditedNotReturned' && i.key === 'code_100' && i.units === 2), 'העודף של ההחזרה השנייה לא נבלע');
  assert.equal(r.run(`returnStateNow(returns[1])`), 'open', 'ההחזרה השנייה לא "צולם ומתאים"');
});

test('סבב 2: החזרה שזוכתה ויש לה זיכוי על מוצר שלא הוחזר — בלי "אין מה לעשות" ובלי "מוסבר במאזן"; נייר ששויך ידנית וכל שורותיו לא בה — העודף בכרטיס ובמאזן הזיכויים', () => {
  const R = ret('ret_ex', [['450', 1], ['238', 5], ['344', 4]]);
  const r = app([credit('290099401', [['450', 1], ['238', 5], ['344', 4], ['100', 2]])], { returns: [R] });
  const card = strip(r.card());
  // v144: בכותרת "זוכתה · עודף", וב"מה לעשות" — מה בדיוק לבדוק, עם "פרטים" (במקום "בדוק את הנייר במאזן")
  assert.match(card, /זוכתה · עודף זיכוי 2 יח׳/);
  assert.match(card, /מה לעשות עודף זיכוי: ברמן זיכתה לחם אחיד ברמן ×2 שלא החזרת — לבדוק שהנייר נקרא נכון בנייר הזיכוי 99401 מ-4\.10 10:00\. פרטים/);
  assert.doesNotMatch(card, /אין מה לעשות|מוסבר במאזן|ראה במאזן|בדוק את הנייר במאזן/);
  // והיא ב"פתוחות" (עד v143 — דרך כרטיס הנייר, שעכשיו בתוכה)
  r.run(`receiptHistoryFilter = 'open'; renderReceiptsHistory();`);
  assert.match(strip(r.node('app').innerHTML), /זוכתה · עודף זיכוי 2 יח׳/);
  const V = { ...ret('ret_ver_ex', [['450', 2], ['238', 5]]), credited: true, creditStatus: 'closed' };
  const P = credit('290099601', [['100', 2]]);
  const u = app([{ ...P, attach: { by: 'user', type: 'return', id: V.id, role: 'side', rowTargets: [{ line: 0, type: null, id: null }] } }], { returns: [V] });
  assert.ok(u.j(`ledgerDocStatus('${V.id}') !== null`));
  assert.match(strip(u.card()), /עודף זיכוי: ברמן זיכתה לחם אחיד ברמן ×2 שלא החזרת/);
  assert.match(strip(u.run('returnsBalanceBannerHtml()')), /זוכו 2 יח׳ יותר ממה שהחזרת/);
});

// v198: סגירה לפי מחיר החשבונית ליחידה. המחיר המוצג לצד כל מוצר הוא מחיר הבסיס מהקטלוג.
function pricedSwap(a, b, options = {}) {
  const r = app([SAME_PAPER(), ...(options.extra || [])], { returns: [SAME()] });
  r.context.pricedPair = [{ price: a, listPrice: 15.75, ...options.a }, { price: b, listPrice: 15.91, ...options.b }];
  r.run(`['code_451', 'code_450'].forEach((id, i) => Object.assign(products.find(p => p.id === id), pricedPair[i])); ledgerInvalidate();`);
  return r;
}

test('v198: עד 20 אגורות ליחידה כולל, בשני הכיוונים ובכמות 2. אלפית שקל מעל הסף דורשת אישור', () => {
  for (const b of [9.8, 9.801, 10.007, 10.2]) {
    const r = pricedSwap(10, b);
    assert.deepEqual(kinds(r), ['autoSwap:near'], String(b));
    assert.deepEqual(r.open(), []);
    assert.equal(r.state(), 'done');
    assert.equal(r.j('testWrites.length'), 0);
    assert.doesNotMatch(r.card(), /ledger-accept-swap/);
  }
  for (const b of [9.799, 10.201, 10.21]) {
    const r = pricedSwap(10, b);
    assert.deepEqual(kinds(r), ['swap:diff'], String(b));
    assert.match(r.card(), /ledger-accept-swap/);
  }
});

test('v198: מחירי הבסיס בכרטיס ובמאזן מוצגים גם אחרי סגירה, בלי סכום הפרש ובלי טענת מחיר זהה', () => {
  for (const b of [10.12, 10.33]) {
    const r = pricedSwap(10, b);
    const card = strip(r.card());
    const ledgerCard = strip(r.run('ledgerItemCardHtml(currentLedger().items.find(i => i.swap), currentLedger(), papers)'));
    assert.match(card, /חלה קלועה ברמן 2 0 [^]*?מחיר בסיס ליחידה 15\.75 ₪/);
    assert.match(card, /חלה מרובעת ברמן 1 3 [^]*?מחיר בסיס ליחידה 15\.91 ₪/);
    assert.match(ledgerCard, /מחיר בסיס ליחידה הוחזר 15\.75 ₪ זוכה 15\.91 ₪/);
    assert.doesNotMatch(card + ledgerCard, /אותו מחיר|הפרש|0\.12 ₪|0\.33 ₪|10\.12 ₪|10\.33 ₪/);
    if (b === 10.12) {
      assert.match(card, /ההחלפה אושרה אוטומטית/);
      const flags = r.run("receiptRangeData('2026-10-01','2026-10-31').matrix.list.map(mtxSwapFlags).join(' ')");
      assert.match(flags, /הוחלף/);
      assert.doesNotMatch(flags, /אותו מחיר/);
    } else {
      assert.match(card, /מה לעשות .*הוחזר 15\.75 ₪ זוכה 15\.91 ₪ .*מקבל את ההחלפה/);
    }
  }
  const same = app([SAME_PAPER()], { returns: [SAME()] });
  assert.doesNotMatch(strip(same.card()), /מחיר בסיס/);
});

test('v198: בשני התאריכים דרוש מחיר מאומת בתחום, פיקדון תואם ונייר ודאי', () => {
  const history = price => [{ from: '2026-10-04', price }];
  assert.deepEqual(kinds(pricedSwap(10, 10.1, { b: { priceHistory: history(10.201) } })), ['swap:diff']);
  assert.deepEqual(kinds(pricedSwap(10, 10.21, { b: { priceHistory: history(10.1) } })), ['swap:diff']);
  assert.deepEqual(kinds(pricedSwap(10, 10.1, { a: { discountSet: false } })), ['swap:unknown']);
  assert.deepEqual(kinds(pricedSwap(10, 0, { b: { priceHistory: history(10.1) } })), ['swap:unknown']);
  assert.deepEqual(kinds(pricedSwap(10, 10.1, { a: { deposit: 0.1 } })), ['swap:diff']);
  const extra = [{ ...credit('290099171', [['2381', 1]]), state: 'review' }];
  assert.deepEqual(kinds(pricedSwap(10, 10.1, { extra })), ['swap:near']);
  const missing = pricedSwap(10, 10.5, { b: { listPrice: null } });
  assert.match(strip(missing.card()), /זוכה לא ידוע/);
  assert.doesNotMatch(strip(missing.card()), /מחיר בסיס ליחידה 0\.00/);
});
