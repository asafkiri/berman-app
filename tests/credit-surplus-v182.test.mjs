// v182 — עודף זיכוי שאין מה לבדוק בו ואין מה לבקש עליו הוא "לידיעה", לא "לטיפול".
// 6.12.2026, בעל העסק, אחרי העדכון ל-181: צילום מסך של היסטוריית התעודות (בלי מילים) וגיבוי. הכול נראה כמו ש-181 הבטיחה —
// חוץ מכרטיס אדום אחד: "⚠ עודף זיכוי 1 יח׳ · עודף זיכוי על ברמן אסלי 5 פיתות ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לבדוק
// שהנייר נקרא נכון". הנייר (97836: אסלי ×3, עננים ×1) נקרא נכון, והאפליקציה ידעה את זה — בלוק הסיכום וה"ביקורת" המודפסים
// בתחתיתו תואמים לשורות שנקראו. ברמן פשוט זיכתה אסלי אחד יותר ממה שהוחזר: אין מה לבדוק, אין מה לבקש, ואין כפתור שסוגר
// את זה. הכרטיס האדום, והשורה "דבר אחד לטיפול מול ברמן" במסך הקליטה, היו נשארים עד סגירת החודש.
// מ-182 (index.html: paperReadSure, paperLedger, ledgerItemText, והכרטיסים): עודף כזה הוא "[info] … — לטובתך, אין מה לבקש",
// וההחזרה "זוכתה · עודף זיכוי 1 יח׳", בירוק. ארבעה תנאים, וכל מה שלא עומד בהם נשאר בדיוק כמו עד 181:
// 1. העודף בנייר ששויך להחזרה (על מוצר שהוחזר בה, או שורה של מוצר שלא הוחזר בה). נייר שלא שויך לשום החזרה — לא.
// 2. כל נייר שזיכה את השורה נקרא נכון: בלוק הסיכום תואם, וגם ה"ביקורת" או אישור של עובד; והיום שלו נקרא מהנייר.
//    זיכוי מאימות ידני של ההחזרה — לא.
// 3. אין חוסר שהעודף יכול להיות במקומו: החזרה שהנייר יכול היה לזכות (השבועיים שלפניו; מאותו יום — רק מה שנשלח לפני ביקור
//    הנהג) שמחכה לזיכוי, שחסרה בה שורה או שיש בה החלפה פתוחה; או משלוח סמוך (שבוע לפני הנייר עד יום אחריו) שחויב בו
//    מוצר שלא הגיע.
// 4. הנייר לא נשמר עם החזרה שכבר אינה ברשימה (נמחקה מהענן, v178).
// החשבון עצמו לא השתנה: אותו מאזן לפי מוצר, והעודף ממשיך להתקזז לבד מול חוסר באותו מוצר. שום דבר לא נכתב לענן.
// כל הנתונים כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json), באותם מוצרים, כמויות, ימים ושעות כמו המקרה; מספרי
// הניירות מומצאים (99836 במקום 97836, 99880 במקום 97880). הגיבוי של המשתמש אינו במאגר.
// הרצה: TZ=Asia/Jerusalem node --test tests/credit-surplus-v182.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const name = code => (L.products.find(p => p.id === 'code_' + code) || {}).name || code;
const day = d => '2026-12-' + String(d).padStart(2, '0');

function app(papersList, { returns = [], receipts = [], today = day(6), closedThrough = '' } = {}) {
  const r = runtime({ data: { ...fixture(), products: structuredClone(L.products) } });
  r.context.testL = structuredClone({ receipts, returns, papers: papersList });
  r.context.testWrites = [];
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '${today}'; ledgerClosedThrough = '${closedThrough}';
    runCloudTask = async (label, task) => { testWrites.push(task); return true; }; runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  // מה שהמאזן אומר: "[מצב] המשפט"
  r.items = () => r.j(`currentLedger().items.map(i => '[' + i.state + '] ' + ledgerItemText(i, currentLedger(), ledgerAllPapers(currentLedger())).text)`).map(strip);
  // העודפים בלבד: [מוצר, כמות, מצב, favor]
  r.surplus = () => r.j(`currentLedger().items.filter(i => i.kind === 'creditedNotReturned').map(i => [i.key, i.units, i.state, !!i.favor])`);
  r.full = kind => r.j(`(() => { const lg = currentLedger(), all = ledgerAllPapers(lg); return lg.items.filter(i => i.kind === '${kind}').map(i => { const t = ledgerItemText(i, lg, all);
    return { state: i.state, text: t.text, detail: t.detail || '', actions: (t.actions || []).map(a => a.role + ':' + a.label) }; }); })()`);
  // ההתראה העליונה ("דבר אחד לטיפול מול ברמן")
  r.issues = () => r.j(`openIssuesList().map(x => x.state + ' ' + x.text)`).map(strip);
  r.states = () => r.j(`Object.fromEntries(returns.map(x => [x.id, returnStateNow(x)]))`);
  r.cardHtml = (id, open) => r.run(`returnCardInReceipts(returns.find(x => x.id === '${id}')${open ? ', true' : ''})`);
  r.card = (id, open) => strip(r.cardHtml(id, open));
  r.intake = number => { r.run(`paperIntake = { items: [{ captureId: 'cap1', status: 'saved', paperId: 'paper_${number}' }], allIn: true, busy: false };`); return strip(r.run('paperIntakeItemHtml(paperIntake.items[0])')); };
  r.ledgerScreen = () => { r.run(`currentView = 'ledger'; renderLedger();`); return r.node('app').innerHTML; };
  r.history = filter => { r.run(`setView('receiptsHistory'); receiptHistoryFilter = '${filter}'; renderReceiptsHistory();`); return r.node('app').innerHTML; };
  r.net = code => r.j(`(currentLedger().products['code_${code}'] || {}).net ?? null`);
  r.writes = () => r.j('testWrites.length');
  return r;
}
// תעודת חזרות: timestamp — מתי נשלחה
const ret = (id, date, time, rows, extra = {}) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T' + time + ':00'), sentTo: 'קבוצה בוואטסאפ', ...extra,
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty })) });
// קליטה: docDate — היום של המשלוח; timestamp — מתי נשמרה. rows: [קוד, התקבל, חויב]
const rec = (date, time, rows = [['101', 10, 10]]) => ({ id: 'rc_' + date + '_' + time, date, docDate: date, timestamp: Date.parse(date + 'T' + time + ':00'),
  items: rows.map(([code, qty, noteQty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty, noteQty })) });
// נייר זיכוי שנקרא נכון: בלוק הסיכום (unitsOk, linesOk) וה"ביקורת" (checkOk) תואמים. shot — מתי צולם
const SURE = { unitsOk: true, linesOk: true, checkOk: true, scanStatus: 'agreed' };
const credit = (number, rows, docDay, shot, extra = {}) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: null,
  headerText: 'ח.משלוח החזרה יבש', timestamp: Date.parse(shot || docDay + 'T08:00:00'),
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: name(code), qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { ...SURE }, ...extra });

// נייר חיוב ("ת.משלוח" קטן מהמסופון) שנקרא נכון
const charge = (number, rows, docDay) => ({ ...credit(number, rows, docDay, docDay + 'T08:10:00'), kind: 'charge', headerText: 'ת.משלוח' });

const ASLI = name('238'), ANANIM = name('2387'), KUSMIN = name('401'), BRIOCHE = name('349'), AHID_PARUS = name('101'), EFREE = name('344'), LECHEM_AHID = name('100');
const WHY = 'הכמויות בנייר תואמות לסיכום המודפס בתחתיתו, ולכן אין מה לבדוק. אם יחסר זיכוי על אותו מוצר בהחזרה אחרת — זה יתקזז לבד.';
// המשפט החדש, והמשפט כמו עד 181
const CALM = '[info] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לטובתך, אין מה לבקש';
const RED = '[problem] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לבדוק שהנייר נקרא נכון';

// ===== המקרה, כמו בגיבוי של 6.12 אחרי העדכון ל-181 =====
// ההחזרות מ-30.11 (אסלי ×1) ומ-2.12 (אסלי ×1, עננים ×1) זוכו בנייר 99836 מ-3.12 (אסלי ×3, עננים ×1) — אסלי אחד מיותר.
// ההחזרה מ-3.12 (נשלחה ב-08:05, אחרי שהמשלוח נקלט) זוכתה בנייר 99880 מ-4.12, וההחזרה מ-5.12 עוד ממתינה לנייר שלה.
const R3011 = () => ret('ret_3011', '2026-11-30', '07:59', [['238', 1]]);
const R212 = (rows = [['238', 1], ['2387', 1]]) => ret('ret_212', day(2), '07:28', rows);
const R312 = () => ret('ret_312', day(3), '08:05', [['238', 4], ['2387', 1], ['401', 6]]);
const R512 = () => ret('ret_512', day(5), '18:31', [['101', 8], ['339', 3], ['242', 17]]);
const RECS = () => [rec(day(6), '07:20'), rec(day(4), '07:07'), rec(day(3), '07:47'), rec(day(2), '07:19'), rec('2026-11-30', '07:58')];
const P836 = (extra = {}, rows = [['238', 3], ['2387', 1]]) => credit('290099836', rows, day(3), '2026-12-04T06:57:00', extra);
const P880 = () => credit('290099880', [['401', 6], ['238', 4], ['2387', 1]], day(4), '2026-12-06T06:53:00');
// more: { p836, rows836, rows212, returns, papers, receipts, today, closedThrough } — מה שמוסיפים למקרה או משנים בו
const CASE = (more = {}) => app([P836(more.p836, more.rows836), P880()].concat(more.papers || []),
  { returns: (more.returns || []).concat([R312(), R212(more.rows212), R3011()]), receipts: (more.receipts || []).concat(RECS()), today: more.today || day(6), closedThrough: more.closedThrough || '' });
const WAIT512 = '[pending] ההחזרה מ-5.12 (3 מוצרים, 28 יח׳) — ממתינה לתעודת זיכוי';

test('המקרה מ-6.12 אחרי 181: האסלי המיותר הוא "לידיעה" — לא לטיפול, לא בהתראה העליונה, וההחזרה מ-2.12 "זוכתה"', () => {
  const r = CASE({ returns: [R512()] });
  assert.deepEqual(r.items(), [WAIT512, CALM]);
  assert.deepEqual(r.surplus(), [['code_238', 1, 'info', true]]);
  // הפירוט: איפה, ולמה אין מה לבדוק; הפעולה היחידה — לפתוח את הנייר
  assert.deepEqual(r.full('creditedNotReturned'), [{ state: 'info', text: 'עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לטובתך, אין מה לבקש',
    detail: 'בהחזרה מ-2.12, בנייר הזיכוי 99836 מ-3.12. ' + WHY, actions: ['ledger-paper-open:פרטים'] }]);
  // עד 181: count 1, והשורה "דבר אחד לטיפול מול ברמן: עודף זיכוי … — לבדוק שהנייר נקרא נכון" במסך הקליטה ובמסך הניהול
  assert.equal(r.j('currentLedger().count'), 0);
  assert.deepEqual(r.issues(), []);
  assert.equal(r.run('openIssuesBannerContentHtml({})'), '');
  assert.equal(r.run('openIssuesBannerContentHtml({ compact: true })'), '');
  assert.equal(r.run('receivingBalanceLine()'), 'אין מה לבקש מהנהג כרגע · דבר אחד ממתין לנייר (במאזן)', 'רק ההחזרה מ-5.12, שממתינה');
  // ההחזרה מ-2.12: עד 181 "פתוחה" (אדומה, ובמסנן "פתוחות"); עכשיו "זוכתה", כמו האחרות
  assert.deepEqual(r.states(), { ret_512: 'credit', ret_312: 'done', ret_212: 'done', ret_3011: 'done' });
  assert.equal(r.run(`returnStillOpen(returns.find(x => x.id === 'ret_212'))`), false);
  assert.doesNotMatch(r.history('open'), /data-rc-card="ret:ret_212"/, 'לא ב"פתוחות"');
  assert.match(r.history('all'), /data-rc-card="ret:ret_212"/);
  assert.deepEqual(r.j('returnsBalance()'), { shortUnits: 0, overUnits: 0, openDocs: 0, n: 0 }, 'לא נספר במאזן הזיכויים כדבר פתוח');
  // הבאנר של מאזן הזיכויים בראש ההיסטוריה (מופיע כשיש החזרה שאומתה — כאן אחת מ-24.11): עד 181 הכחול, "זוכו 1 יח׳ יותר ממה
  // שהחזרת · הספק זיכה על יחידות שלא הוחזרו בתעודה אחת — בדוק את התעודה"
  const v = CASE({ returns: [R512(), { ...ret('ret_old', '2026-11-24', '07:30', [['101', 2]]), credited: true }] });
  assert.deepEqual(v.items(), [WAIT512, CALM]);
  assert.deepEqual(v.j('returnsBalance()'), { shortUnits: 0, overUnits: 0, openDocs: 0, n: 1 });
  // מ-183 העודף כתוב שם במפורש — "יתרה לטובתך" (ב-182: "אין יחידות פתוחות בזיכוי"); הפירוט ב-favor-balance-v183.test.mjs
  const FAVOR = 'יתרה לטובתך: ' + ASLI + ' ×1 ברמן זיכתה יותר ממה שהחזרת. אם יחסר זיכוי על אותו מוצר, זה יתקזז לבד.';
  assert.equal(strip(v.run('returnsBalanceBannerHtml()')), 'כל מה שהחזרת זוכה ✓ ' + FAVOR);
  assert.equal(strip(r.run('returnsBalanceBannerHtml()')), FAVOR, 'בלי החזרה שאומתה — רק היתרה (ב-182: בלי באנר)');
  // החשבון עצמו לא השתנה: אסלי — הוחזרו 6, זוכו 7
  assert.equal(r.net('238'), -1);
  assert.equal(r.writes() + v.writes(), 0, 'תצוגה בלבד — שום דבר לא נכתב לענן');
});

test('כרטיס ההחזרה: כותרת ירוקה "זוכתה · עודף זיכוי 1 יח׳", המשפט ו"עודף 1" באפור, תיבה ירוקה שאומרת מה קרה — בלי "לבדוק שהנייר נקרא נכון" ובלי "מה לעשות"', () => {
  const r = CASE({ returns: [R512()] });
  const h = r.cardHtml('ret_212'), card = strip(h);
  // הכותרת: ירוקה (עד 181: אדומה, "⚠ עודף זיכוי 1 יח׳")
  assert.match(h, /^<details class="bg-white rounded-2xl border-2 border-emerald-300 [^"]*" data-rc-card="ret:ret_212"><summary class="cursor-pointer"><div class="bg-emerald-500 text-white /);
  assert.match(h, /<i class="fa-solid fa-circle-check"><\/i> זוכתה · עודף זיכוי 1 יח׳<\/span>/);
  assert.doesNotMatch(h, /bg-rose-|border-rose-|text-rose-|bg-amber-|border-amber-|text-amber-|fa-triangle-exclamation|fa-circle-exclamation/, 'שום דבר אדום או כתום בכרטיס');
  // המשפט מתחת לתאריך: באפור, עם סימן מידע — ורק כשהכרטיס סגור (כשהוא פתוח, התיבה הירוקה אומרת אותו)
  assert.match(h, /<div class="ret-when-closed"><div class="text-xs font-black leading-snug mt-1 text-slate-500"><i class="fa-solid fa-circle-info" aria-hidden="true"><\/i> עודף זיכוי על ברמן אסלי 5 פיתות ×1 בהחזרה מ-2\.12 \(החזרת 1, זוכו 2\) — לטובתך, אין מה לבקש<\/div><\/div>/);
  // שורת הסיכום: "2 · 3", ומתחתיה "עודף 1" באפור (עד 181: באדום)
  assert.match(h, /<div class="font-black text-slate-800">2 · <span class="text-emerald-700">3<\/span><\/div><div class="text-\[11px\] font-black text-slate-500">עודף 1<\/div>/);
  // התיבה שבראש הכרטיס הפתוח: מה קרה, ושאין מה לעשות (עד 181: "מה לעשות — עודף זיכוי … לבדוק שהנייר נקרא נכון … פרטים")
  assert.match(h, /<div class="w-full rounded-xl px-3 py-2\.5 mb-3 text-sm font-black bg-emerald-50 border border-emerald-200 text-emerald-800">✓ נייר הזיכוי 99836 מ-3\.12 זיכה את כל מה שהוחזר, ועוד 1 יח׳ — ההחזרה זוכתה \(בנייר אחד יחד עם ההחזרה מ-30\.11\)\. העודף לטובתך, אין מה לעשות\.<\/div>/);
  assert.doesNotMatch(card, /(?<!אין )מה לעשות|לבדוק שהנייר נקרא נכון|צולם ומתאים/, 'אין תיבת "מה לעשות" (רק "אין מה לעשות")');
  // הטבלה: המספר שזוכה נשאר ירוק, וההערה באפור
  assert.match(h, /<span class="w-12 text-center text-slate-700">1<\/span><span class="w-12 text-center text-emerald-700">2<\/span>/);
  assert.match(card, /מוצר הוחזרו זוכו ברמן אסלי 5 פיתות 1 2 עודף 1 — לטובתך, אין מה לבקש פיתות עננים 8 1 1 זוכה במלואו/);
  assert.match(h, /<div class="text-\[11px\] font-black mt-0\.5 leading-snug text-slate-500"><i class="fa-solid fa-circle-info" aria-hidden="true"><\/i> עודף 1 — לטובתך, אין מה לבקש<\/div>/);
  // בלי כפתורים של החזרה פתוחה ("שלח שוב", "החזר לרשימה")
  assert.doesNotMatch(h, /data-role="ret-unsend"|data-role="ret-resend"/);
  assert.equal(card, r.card('ret_212', true), 'אותו כרטיס גם כשהוא נפתח מההתראה');
  // ההחזרות האחרות, שזוכו בדיוק — כמו עד 181
  assert.match(r.card('ret_3011'), /זוכתה — נייר 99836 30\.11\.2026 · 07:59 .*✓ נייר הזיכוי 99836 מ-3\.12 צולם ומתאים — ההחזרה זוכתה \(בנייר אחד יחד עם ההחזרה מ-2\.12\)\. אין מה לעשות\./);
  assert.match(r.card('ret_312'), /זוכתה — נייר 99880 3\.12\.2026 · 08:05 .*✓ נייר הזיכוי 99880 מ-4\.12 צולם ומתאים — ההחזרה זוכתה\. אין מה לעשות\./);
  assert.match(r.card('ret_512'), /^תעודת חזרות \/ זיכוי ממתינה לאימות זיכוי 5\.12\.2026 · 18:31 /);
  // האפור בשורת הסיכום — רק לעודף "לידיעה": החזרה שנייר משלים זיכה בה מוצר אחד והשאר ממתין נשארת בכתום, כמו עד 181
  const w = app([credit('290099700', [['101', 2]], day(3))], { returns: [ret('ret_w', day(2), '07:28', [['238', 6], ['344', 3], ['349', 1], ['101', 2]])], receipts: RECS() });
  assert.match(w.cardHtml('ret_w'), /<div class="text-\[11px\] font-black text-amber-700">טרם זוכה 10<\/div>/);
  assert.equal(r.writes() + w.writes(), 0);
});

test('מסך המאזן: התיבה הירוקה אומרת שיש עודף לטובתך, והפריט ב"לידיעה" עם "למה?" ו"פרטים"; בכרטיס הצילום הנייר "תואם" והעודף כתוב', () => {
  const r = CASE({ returns: [R512()] });
  const screen = r.ledgerScreen(), text = strip(screen);
  // ב-182: "הכל מאוזן · אין מה לבקש מברמן. יש עודף זיכוי לטובתך — הפירוט ב'לידיעה' למטה." מ-183 — המוצר והכמות, ובלי "מאוזן"
  assert.match(text, /אין מה לבקש מברמן יתרה לטובתך: ברמן אסלי 5 פיתות ×1 ברמן זיכתה יותר ממה שהחזרת\. אם יחסר זיכוי על אותו מוצר, זה יתקזז לבד\. הפירוט ב"לידיעה" למטה\. ממתין \(1\) ההחזרה מ-5\.12 /);
  assert.doesNotMatch(text, /הכל מאוזן/);
  assert.doesNotMatch(text, /כל מה שחויב וזוכה תואם למה שנקלט והוחזר/, '"תואם" לא היה נכון — זוכה יותר');
  assert.ok(text.includes('לידיעה (1) עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לטובתך, אין מה לבקש למה? בהחזרה מ-2.12, בנייר הזיכוי 99836 מ-3.12. ' + WHY + ' פרטים'), text);
  // הפריט בכרטיס אפור של "לידיעה", לא באדום של "לטיפול"
  assert.match(screen, /<div class="rounded-2xl border border-slate-200 bg-slate-50 p-3"><div class="flex gap-2"><i class="fa-solid fa-circle-info text-slate-400 mt-1" aria-hidden="true"><\/i><div class="flex-1 min-w-0"><div class="font-black text-slate-800 text-sm leading-snug">עודף זיכוי על ברמן אסלי 5 פיתות ×1 /);
  assert.doesNotMatch(screen, /border-rose-300 bg-rose-50/);
  // בלי עודף — המשפט הירוק כמו קודם
  const even = app([credit('290099836', [['238', 2], ['2387', 1]], day(3)), P880()], { returns: [R312(), R212(), R3011()], receipts: RECS() });
  assert.deepEqual(even.items(), []);
  assert.match(strip(even.ledgerScreen()), /הכל מאוזן כל מה שחויב וזוכה תואם למה שנקלט והוחזר\./);
  // … וגם כשב"לידיעה" יש דבר אחר, שאינו עודף זיכוי (משלוח שהתקבל בו יותר ממה שחויב)
  const other = app([], { receipts: RECS().concat([{ ...rec(day(2), '07:25', [['344', 12, 10]]), id: 'rc_over' }]) });
  assert.match(strip(other.ledgerScreen()), /הכל מאוזן כל מה שחויב וזוכה תואם למה שנקלט והוחזר\. לידיעה \(1\) עודף בקליטה של 2\.12: /);
  // כשיש גם משהו לטיפול — הוא למעלה, והעודף נשאר ב"לידיעה" (החזרה ישנה מ-18.11, מחוץ לטווח של הנייר, שלא זוכתה)
  const both = CASE({ returns: [ret('ret_1811', '2026-11-18', '19:30', [['349', 2]])] });
  const bothText = strip(both.ledgerScreen());
  assert.match(bothText, /חסר זיכוי על ההחזרה מ-18\.11 .* לידיעה \(1\) עודף זיכוי על ברמן אסלי 5 פיתות ×1 /);
  assert.doesNotMatch(bothText, /הכל מאוזן/);
  // כרטיס הצילום במסך "ניירות מהנהג": הנייר "✓ תואם לנייר", והעודף כתוב מתחת (עד 181: "נקרא, ויש פער מול ההחזרה", באדום)
  assert.equal(r.intake('290099836'), '✓ נייר הזיכוי 99836 מ-3.12 · 2 שורות · 4 יח׳ — תואם לנייר תעודת הזיכוי של ההחזרות מ-30.11 (1 יח׳) ומ-2.12 (3 יח׳) עודף זיכוי על ' + ASLI +
    ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לטובתך, אין מה לבקש פרטים / שנה');
  assert.match(r.run('paperIntakeItemHtml(paperIntake.items[0])'), /<div class="font-black text-sm text-emerald-800">✓ נייר הזיכוי 99836 /);
  assert.equal(r.intake('290099880'), '✓ נייר הזיכוי 99880 מ-4.12 · 3 שורות · 11 יח׳ — תואם לנייר תעודת הזיכוי של ההחזרה מ-3.12 פרטים / שנה', 'נייר בלי עודף — כמו קודם');
  // צילום נוסף של נייר שכבר נשמר: הכרטיס אומר רק את זה (בלי המשפט על העודף, כמו שהוא בלי מה שפתוח בנייר)
  r.run(`paperMemoryStore = { cap1: { captureId: 'cap1', outcome: 'duplicate' } };`);
  assert.equal(r.intake('290099836'), 'נייר הזיכוי 99836 מ-3.12 · 2 שורות · 4 יח׳ הנייר הזה כבר נשמר מצילום קודם — נספר פעם אחת.');
  assert.equal(r.writes() + even.writes() + both.writes() + other.writes(), 0);
});

// ===== 2. הנייר נקרא נכון =====
test('paperReadSure: בלוק הסיכום תואם, וגם ה"ביקורת" או אישור של עובד', () => {
  const r = app([]);
  const sure = proof => r.j('paperReadSure(' + JSON.stringify({ proof }) + ')');
  assert.equal(sure({ unitsOk: true, linesOk: true, checkOk: true, scanStatus: 'agreed' }), true, 'נקרא לבד: סה״כ, מספר שורות וביקורת');
  assert.equal(sure({ unitsOk: true, linesOk: true, checkOk: null, confirmedBy: 'דנה', confirmedAt: 5 }), true, 'עובד השווה לנייר ואישר במסך הבדיקה');
  assert.equal(sure({ unitsOk: true, linesOk: true, checkOk: false, confirmedBy: 'דנה', confirmedAt: 5 }), true, 'הביקורת לא התאימה, ועובד תיקן ואישר');
  assert.equal(sure({ unitsOk: true, linesOk: true, checkOk: null }), false, 'הביקורת לא נקראה ואף אחד לא אישר');
  assert.equal(sure({ unitsOk: true, linesOk: true }), false);
  assert.equal(sure({ unitsOk: true, linesOk: true, checkOk: false }), false);
  assert.equal(sure({ unitsOk: null, linesOk: true, checkOk: true }), false);
  assert.equal(sure({ unitsOk: true, linesOk: null, checkOk: true }), false);
  assert.equal(sure({ unitsOk: true, linesOk: true, checkOk: 'true' }), false, 'רק true ממש');
  assert.equal(r.j('paperReadSure({})'), false);
  assert.equal(r.j('paperReadSure(null)'), false);
});

test('נייר שלא נקרא בוודאות, או שהיום שלו לא נקרא מהנייר — כמו עד 181: "לבדוק שהנייר נקרא נכון", באדום ובהתראה', () => {
  const red = (label, p836) => {
    const r = CASE({ p836 });
    assert.equal(r.j(`currentLedger().states['paper_290099836']`), 'counted', label);
    assert.deepEqual(r.items(), [RED], label);
    assert.deepEqual(r.surplus(), [['code_238', 1, 'problem', false]], label);
    assert.deepEqual(r.issues(), ['problem ' + RED.slice('[problem] '.length)], label);
    assert.equal(r.j('currentLedger().count'), 1, label);
    assert.deepEqual(r.states(), { ret_312: 'done', ret_212: 'open', ret_3011: 'done' }, label);
    const card = r.card('ret_212');
    assert.match(card, /^תעודת חזרות \/ זיכוי עודף זיכוי 1 יח׳ 2\.12\.2026 · 07:28 /, label);
    assert.match(card, /מה לעשות עודף זיכוי על ברמן אסלי 5 פיתות ×1 בהחזרה מ-2\.12 \(החזרת 1, זוכו 2\) — לבדוק שהנייר נקרא נכון/, label);
    assert.match(card, /ברמן אסלי 5 פיתות 1 2 עודף 1 — לבדוק שהנייר נקרא נכון/, label);
    assert.doesNotMatch(card, /לטובתך/, label);
    assert.match(r.cardHtml('ret_212'), /border-rose-300/, label);
    assert.equal(r.writes(), 0);
  };
  red('הביקורת לא נקראה', { proof: { unitsOk: true, linesOk: true, checkOk: null, scanStatus: 'agreed' } });
  red('בלי ביקורת בכלל (נייר מגרסה ישנה)', { proof: { unitsOk: true, linesOk: true } });
  red('מספר השורות לא אומת', { proof: { unitsOk: true, linesOk: null, checkOk: true, scanStatus: 'agreed' } });
  red('סה״כ היחידות לא אומת', { proof: { unitsOk: null, linesOk: true, checkOk: true, scanStatus: 'agreed' } });
  // v142: היום לא נקרא מהנייר ונקבע כברירת מחדל — לא ידוע אילו החזרות הנייר יכול היה לזכות
  red('היום של הנייר נקבע כברירת מחדל', { docDayDefault: { day: day(3), proofAt: 0 } });
  // … ונייר שעובד אישר, או שהעובד קבע את היום שלו — נקרא נכון
  for (const [label, p836] of [['עובד אישר במסך הבדיקה (בלי ביקורת)', { proof: { unitsOk: true, linesOk: true, checkOk: null, confirmedBy: 'דנה', confirmedAt: 5 }, anchors: { units: 4, lines: 2, source: 'typed' } }],
    ['היום נקבע כברירת מחדל, והעובד אישר אותו', { docDayDefault: { day: day(3), proofAt: 0 }, docDayBy: 'user' }]]) {
    const r = CASE({ p836 });
    assert.deepEqual(r.items(), [CALM], label);
    assert.equal(r.states().ret_212, 'done', label);
  }
  // שני ניירות זיכו את אותה שורה (תעודת הזיכוי של ההחזרה, ועוד נייר ששויך אליה ביד): מספיק שאחד מהם לא נקרא בוודאות
  const UNSURE = { proof: { unitsOk: true, linesOk: true, checkOk: null, scanStatus: 'agreed' } };
  const two = (a, b) => app([credit('290099836', [['238', 1], ['2387', 1]], day(3), null, a),
    credit('290099837', [['238', 1]], day(3), null, { attach: { type: 'return', id: 'ret_212', role: 'side', by: 'user', rowTargets: [{ line: 0, type: 'return', id: 'ret_212' }] }, ...b })], { returns: [R212()], receipts: RECS() });
  const both = two({}, {});
  assert.deepEqual(both.j(`currentLedger().products.code_238.parts.map(x => x.papers)`), [['paper_290099836', 'paper_290099837']]);
  assert.deepEqual(both.items(), [CALM]);
  assert.deepEqual(two({}, UNSURE).items(), [RED]);
  assert.deepEqual(two(UNSURE, {}).items(), [RED]);
});

// ===== 3. חוסר שהעודף יכול להיות במקומו =====
test('חוסר בהחזרה שהנייר יכול היה לזכות — העודף נשאר לידו באדום, כמו עד 181; כשהחוסר נסגר — העודף נרגע לבד', () => {
  const blocked = (label, more, also) => {
    const r = CASE(more);
    assert.ok(r.items().includes(RED.replace('זוכו 2', 'זוכו ' + (more.credited || 2))), label + ': ' + JSON.stringify(r.items()));
    assert.ok(r.items().some(x => also.test(x)), label + ': ' + JSON.stringify(r.items()));
    assert.equal(r.surplus()[0][2], 'problem', label);
    assert.equal(r.states().ret_212, 'open', label);
    assert.equal(r.writes(), 0);
    return r;
  };
  const calm = (label, more, items) => { const r = CASE(more); assert.deepEqual(r.items(), items, label); assert.equal(r.states().ret_212, 'done', label); assert.equal(r.writes(), 0); return r; };
  // באותה החזרה חסר מוצר אחר, בכמות אחרת (לא החלפה): שני הצדדים גלויים. ההחזרה מ-30.11 מחכה כאן לנייר שלה (העודף אינו "רק" שלה)
  let r = blocked('חוסר באותה החזרה', { rows212: [['238', 1], ['2387', 1], ['401', 3]], credited: 3 }, /^\[problem\] חסר זיכוי על פיתות כוסמין 10 בשקית ×3 מההחזרה של 2\.12 — לבקש זיכוי מהנהג$/);
  assert.equal(r.issues().length, 2, 'שניהם בהתראה העליונה');
  assert.match(r.intake('290099836'), /^נייר הזיכוי 99836 מ-3\.12 · 2 שורות · 4 יח׳ — נקרא, ויש פער מול ההחזרה /, 'וכרטיס הצילום של הנייר אומר שיש בו פער, כמו עד 181');
  // החזרה אחרת מהשבועיים שלפני הנייר שלא זוכתה (1.12, לחם עננים ×2)
  const R112 = () => ret('ret_112', day(1), '19:30', [['349', 2]]);
  blocked('החזרה אחרת שלא זוכתה', { returns: [R112()] }, /^\[problem\] חסר זיכוי על ההחזרה מ-1\.12 \(.*×2\) — לא הגיעה תעודת זיכוי\. לבקש זיכוי מהנהג$/);
  // … וכשהנייר שלה מגיע, העודף כבר לא ליד שום חוסר — "לידיעה", בלי שאף אחד נגע בו
  calm('הנייר של ההחזרה האחרת הגיע', { returns: [R112()], papers: [credit('290099850', [['349', 2]], day(4))] }, [CALM]);
  // גבול הטווח: 14 יום לפני הנייר (19.11) — בפנים; 15 (18.11) — בחוץ, והעודף "לידיעה" ליד חוסר שאינו קשור אליו
  blocked('החזרה מ-19.11 (14 יום לפני הנייר)', { returns: [ret('ret_1911', '2026-11-19', '19:30', [['349', 2]])] }, /^\[problem\] חסר זיכוי על ההחזרה מ-19\.11 /);
  calm('החזרה מ-18.11 (15 יום לפני הנייר)', { returns: [ret('ret_1811', '2026-11-18', '19:30', [['349', 2]])] },
    ['[problem] חסר זיכוי על ההחזרה מ-18.11 (' + BRIOCHE + ' ×2) — לא הגיעה תעודת זיכוי. לבקש זיכוי מהנהג', CALM]);
  // החזרה שנשלחה אחרי הנייר (5.12) — הוא לא יכול היה לזכות אותה
  calm('החזרה מאוחרת מהנייר, ממתינה', { returns: [R512()] }, [WAIT512, CALM]);
  // החזרה מהיום של הנייר: נשלחה אחרי שהמשלוח של אותו יום נקלט (07:47) — הנהג כבר היה (v181), לא חוסמת; לפני — חוסמת
  const sameDay = time => ret('ret_312b', day(3), time, [['349', 2]]);
  calm('מאותו יום, נשלחה ב-09:10 — אחרי הקליטה', { returns: [sameDay('09:10')] }, ['[pending] ההחזרה מ-3.12 (' + BRIOCHE + ' ×2) — ממתינה לתעודת זיכוי', CALM]);
  blocked('מאותו יום, נשלחה ב-07:00 — לפני הקליטה', { returns: [sameDay('07:00')] }, /^\[pending\] ההחזרה מ-3\.12 \(.*×2\) — ממתינה לתעודת זיכוי$/);
});

test('החלפה פתוחה בהחזרה של הנייר — העודף על מוצר אחר נשאר לטיפול; אחרי "מקבל את ההחלפה" — לידיעה', () => {
  // הוחזרו חלומית אישית ×5 ו-6 לחמניות כוסמין ×3; הנייר זיכה חלומית אישית ×8 (במקום הכוסמין, במחיר אחר), ועוד אסלי ×1 שלא הוחזר
  const R = () => ret('ret_sw', day(2), '07:28', [['3701', 5], ['233', 2], ['649', 3], ['451', 2], ['221', 2]]);
  const P = () => credit('290099604', [['3701', 8], ['233', 2], ['451', 2], ['221', 2], ['238', 1]], day(3));
  const r = app([P()], { returns: [R()], today: day(4) });
  assert.deepEqual(r.items(), ['[problem] ברמן זיכתה ' + name('3701') + ' ×3 במקום ' + name('649') + ' שהחזרת ב-2.12', '[problem] עודף זיכוי: ברמן זיכתה ' + ASLI + ' ×1 שלא החזרת — לבדוק שהנייר נקרא נכון']);
  assert.deepEqual(r.surplus(), [['code_238', 1, 'problem', false]]);
  // בעל העסק מקבל את ההחלפה (התשובה שנשמרת) — אין יותר חוסר ליד העודף
  const accept = { schema: 1, id: 'decl_swap_x', kind: 'declared', declare: 'accept-swap', swapPair: { a: 'code_649', b: 'code_3701', q: 3 }, standsFor: { returnId: 'ret_sw' }, state: 'accepted', docDay: day(4), timestamp: Date.parse(day(4) + 'T09:00:00') };
  const a = app([P(), accept], { returns: [R()], today: day(4) });
  assert.ok(!a.items().some(x => /^\[problem\]|^\[question\]/.test(x)), JSON.stringify(a.items()));
  assert.deepEqual(a.surplus(), [['code_238', 1, 'info', true]]);
  assert.equal(r.writes() + a.writes(), 0);
});

test('משלוח סמוך שחויב בו מוצר שלא הגיע — אולי הזיכוי ניתן במקומו: העודף נשאר לטיפול; משלוח רחוק — לא קשור', () => {
  // בקליטה חויבו 10 לחם כוסמין והגיעו 8
  const short = d => ({ ...rec(d, '07:25', [['344', 8, 10]]), id: 'rc_short_' + d });
  const run = d => { const r = CASE({ receipts: [short(d)] }); assert.equal(r.writes(), 0); return r; };
  const lack = d => '[problem] חוסר בקליטה של ' + d + ': ' + EFREE + ' ×2 — חויבת ולא קיבלת. לבקש זיכוי מהנהג';
  for (const [d, label] of [['2026-11-26', '26.11'], [day(2), '2.12'], [day(3), '3.12'], [day(4), '4.12']]) { // שבוע לפני הנייר (3.12) עד יום אחריו
    const r = run(d);
    assert.deepEqual(r.items(), [lack(label), RED], label);
    assert.equal(r.states().ret_212, 'open', label);
  }
  for (const [d, label] of [['2026-11-25', '25.11'], [day(5), '5.12']]) {
    const r = run(d);
    assert.deepEqual(r.items(), [lack(label), CALM], label);
    assert.equal(r.states().ret_212, 'done', label);
  }
  // משלוח סמוך שהתקבל בו יותר ממה שחויב (12 על 10) אינו חוסר — לא קשור לעודף
  const more = CASE({ receipts: [{ ...rec(day(2), '07:25', [['344', 12, 10]]), id: 'rc_over' }] });
  assert.deepEqual(more.items(), ['[info] עודף בקליטה של 2.12: ' + EFREE + ' ×2 — לא חויב', CALM]);
  // נייר חיוב סמוך על מוצר שלא התקבל (ברמן חייבת עליו זיכוי) — העודף נשאר לידו; נייר חיוב רחוק — לא קשור
  const billed = d => '[problem] נייר החיוב 99840 מ-' + d + ' מחייב ' + EFREE + ' ×2 שלא קיבלת — לבקש זיכוי מהנהג';
  const near = CASE({ papers: [charge('290099840', [['344', 2]], day(3))] });
  assert.deepEqual(near.items(), [RED, billed('3.12')]);
  const far = CASE({ papers: [charge('290099840', [['344', 2]], '2026-11-24')] });
  assert.deepEqual(far.items(), [billed('24.11'), CALM]);
  // וכשברמן מחייבת בחזרה את האסלי המיותר עצמו — זה מתקזז לבד, כמו עד 181, ואין שורת עודף בכלל
  const back = CASE({ papers: [charge('290099841', [['238', 1]], day(4))] });
  assert.deepEqual(back.items(), []);
  assert.equal(back.net('238'), 0);
  assert.equal(more.writes() + near.writes() + far.writes() + back.writes(), 0);
});

test('נייר ששויך ביד להחזרה שמחוץ לטווח שלו (מאותו יום אחרי ביקור הנהג, או ישנה משבועיים) — חוסר בה עדיין משאיר את העודף לטיפול', () => {
  const pick = id => ({ attach: { type: 'return', id, role: 'main', by: 'user', rowTargets: [{ line: 0, type: 'return', id }] } });
  // הנייר מ-3.12: אסלי ×2. ההחזרה: אסלי ×1 וכוסמין ×3 — אסלי אחד מיותר, והכוסמין חסר
  for (const [label, R, d] of [['נשלחה ב-3.12 ב-09:10, אחרי שהמשלוח נקלט', ret('ret_p', day(3), '09:10', [['238', 1], ['401', 3]]), '3.12'],
    ['מ-13.11, 20 יום לפני הנייר', ret('ret_p', '2026-11-13', '19:30', [['238', 1], ['401', 3]]), '13.11']]) {
    const r = app([credit('290099836', [['238', 2]], day(3), '2026-12-04T06:57:00', pick('ret_p'))], { returns: [R], receipts: RECS(), today: day(6) });
    assert.equal(r.j(`currentLedger().placed[0].attach.by`), 'user', label);
    assert.deepEqual(r.items(), ['[problem] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-' + d + ' (החזרת 1, זוכו 2) — לבדוק שהנייר נקרא נכון',
      '[problem] חסר זיכוי על ' + KUSMIN + ' ×3 מההחזרה של ' + d + ' — לבקש זיכוי מהנהג'], label);
    assert.deepEqual(r.states(), { ret_p: 'open' }, label);
    assert.equal(r.writes(), 0);
  }
  // אותו שיוך ביד כשבהחזרה אין חוסר — העודף "לידיעה"
  const r = app([credit('290099836', [['238', 2]], day(3), '2026-12-04T06:57:00', pick('ret_p'))], { returns: [ret('ret_p', day(3), '09:10', [['238', 1]])], receipts: RECS(), today: day(6) });
  assert.deepEqual(r.items(), ['[info] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-3.12 (החזרת 1, זוכו 2) — לטובתך, אין מה לבקש']);
  assert.deepEqual(r.states(), { ret_p: 'done' });
});

// ===== 1. איפה העודף =====
test('שורה של מוצר שלא הוחזר, בנייר של החזרה — "לידיעה", והכרטיס אומר אותה; נייר שלא שויך לשום החזרה, וזיכוי מאימות ידני — כמו עד 181', () => {
  // בנייר של ההחזרות מ-30.11 ומ-2.12 גם לחם עננים ×1 שלא הוחזר (והאסלי בדיוק)
  const r = CASE({ rows836: [['238', 2], ['2387', 1], ['349', 1]] });
  assert.deepEqual(r.items(), ['[info] עודף זיכוי: ברמן זיכתה ' + BRIOCHE + ' ×1 שלא החזרת — לטובתך, אין מה לבקש']);
  assert.deepEqual(r.full('creditedNotReturned'), [{ state: 'info', text: 'עודף זיכוי: ברמן זיכתה ' + BRIOCHE + ' ×1 שלא החזרת — לטובתך, אין מה לבקש',
    detail: 'בנייר הזיכוי 99836 מ-3.12. ' + WHY, actions: ['ledger-paper-open:פרטים'] }]);
  assert.deepEqual(r.issues(), []);
  assert.equal(r.states().ret_212, 'done');
  const card = r.card('ret_212');
  assert.match(card, /^תעודת חזרות \/ זיכוי זוכתה · עודף זיכוי 1 יח׳ 2\.12\.2026 · 07:28 /);
  assert.ok(card.includes('✓ נייר הזיכוי 99836 מ-3.12 זיכה את כל מה שהוחזר, ועוד 1 יח׳ — ההחזרה זוכתה (בנייר אחד יחד עם ההחזרה מ-30.11). העודף לטובתך, אין מה לעשות.'), card);
  assert.ok(card.includes(BRIOCHE + ' לא הוחזר 0 1 עודף 1 — לטובתך, אין מה לבקש'), card);
  assert.doesNotMatch(card, /(?<!אין )מה לעשות|לבדוק שהנייר נקרא נכון/);
  assert.doesNotMatch(r.cardHtml('ret_212'), /bg-rose-|border-rose-|text-rose-|bg-amber-500|border-amber-300/);
  // אותה שורה כשה"ביקורת" של הנייר לא נקראה — כמו עד 181 (v141): "זוכתה · עודף זיכוי", בכתום, עם "מה לעשות"
  const u = CASE({ rows836: [['238', 2], ['2387', 1], ['349', 1]], p836: { proof: { unitsOk: true, linesOk: true, checkOk: null } } });
  assert.deepEqual(u.items(), ['[problem] עודף זיכוי: ברמן זיכתה ' + BRIOCHE + ' ×1 שלא החזרת — לבדוק שהנייר נקרא נכון']);
  assert.match(u.card('ret_212'), /זוכתה · עודף זיכוי 1 יח׳ .*מה לעשות עודף זיכוי: ברמן זיכתה .* ×1 שלא החזרת — לבדוק שהנייר נקרא נכון/);
  assert.match(u.cardHtml('ret_212'), /bg-amber-500/);
  // נייר זיכוי שלא שויך לשום החזרה (אין החזרה שמתאימה לו): השאלה שם היא לאיזו החזרה הוא שייך — נשאר לטיפול
  const loose = app([credit('290099700', [['349', 1]], day(3))], { returns: [], today: day(6) });
  assert.deepEqual(loose.items(), ['[problem] עודף זיכוי: ברמן זיכתה ' + BRIOCHE + ' ×1 שלא החזרת — לבדוק שהנייר נקרא נכון']);
  assert.equal(loose.issues().length, 1);
  // … גם כשיש לידו החזרה אחרת שזוכתה בנייר משלה
  const loose2 = app([credit('290099700', [['349', 1]], day(3)), credit('290099701', [['238', 1]], day(3))], { returns: [ret('ret_x', day(2), '19:30', [['238', 1]])], today: day(6) });
  assert.deepEqual(loose2.items(), ['[problem] עודף זיכוי: ברמן זיכתה ' + BRIOCHE + ' ×1 שלא החזרת — לבדוק שהנייר נקרא נכון']);
  assert.equal(loose2.j(`(currentLedger().placed.find(p => p.id === 'paper_290099700') || {}).attach.type`), null);
  // החזרה שאומתה ידנית (בלי נייר) ונרשם בה זיכוי של 2 על 1 — אין נייר שנקרא נכון; כמו עד 181
  const V = { ...ret('ret_v', day(2), '07:28', [['238', 1]]), credited: true };
  V.items[0].noteQty = 2;
  const v = app([], { returns: [V], today: day(6) });
  assert.deepEqual(v.items(), [RED]);
  assert.deepEqual(v.surplus(), [['code_238', 1, 'problem', false]]);
  // … גם כשנייר משלים שנקרא נכון נגע בהחזרה כזו (הוא מכסה מיעוט מהשורות, ולכן אינו תעודת הזיכוי שלה): העודף מהאימות הידני
  const V3 = { ...ret('ret_v', day(2), '07:28', [['238', 1], ['2387', 1], ['401', 3]]), credited: true };
  V3.items.forEach(l => { l.noteQty = l.qty; });
  V3.items[0].noteQty = 2;
  const side = app([credit('290099700', [['238', 1]], day(3))], { returns: [V3], receipts: RECS(), today: day(6) });
  assert.deepEqual(side.j(`currentLedger().placed.map(p => [p.attach.id, p.attach.role])`), [['ret_v', 'side']]);
  assert.deepEqual(side.items(), [RED]);
  assert.equal(r.writes() + u.writes() + loose.writes() + loose2.writes() + v.writes() + side.writes(), 0);
});

// ===== 4. נייר שנשמר עם החזרה שכבר אינה ברשימה =====
test('נייר שהשיוך השמור שלו מצביע על החזרה שכבר אינה ברשימה (נמחקה מהענן) — העודף נשאר לטיפול, כמו עד 181', () => {
  const at = (id, rowTargets, extra = {}) => ({ attach: { type: 'return', id, role: 'main', rowTargets, by: 'auto', ...extra } });
  const rows = (a, b) => [{ line: 0, type: 'return', id: a }, { line: 1, type: 'return', id: b }];
  for (const [label, p836] of [
    ['ההחזרה הראשית', at('ret_gone', rows('ret_gone', 'ret_gone'))],
    ['ההחזרה הראשית, בלי שורות שנשמרו אליה', { attach: { type: 'return', id: 'ret_gone', role: 'main', by: 'auto' } }],
    ['החזרה נוספת (also)', at('ret_212', [{ line: 0, type: 'return', id: 'ret_212', qty: 2 }, { line: 0, type: 'return', id: 'ret_gone', qty: 1 }, { line: 1, type: 'return', id: 'ret_212' }], { also: [{ id: 'ret_gone', role: 'main' }] })],
    ['שורה אחת', at('ret_212', [null, { line: 1, type: 'return', id: 'ret_gone' }])]]) {
    const r = CASE({ p836 });
    assert.deepEqual(r.items(), [RED], label);
    assert.equal(r.states().ret_212, 'open', label);
    assert.ok(r.issues().some(x => x.includes('לבדוק שהנייר נקרא נכון')), label);
    assert.equal(r.writes(), 0);
  }
  // שיוך שמור להחזרה שקיימת (כמו ש-v180 שמר: 99836 להחזרה מ-3.12) אינו "אבד" — הכול מחושב מחדש, והעודף "לידיעה".
  // וגם לא שיוך שמור שאינו להחזרה: שורה שנשמרה לחוסר בקליטה, או נייר שנשמר בלי החזרה
  for (const [label, p836] of [['להחזרה מ-3.12', at('ret_312', rows('ret_312', 'ret_312'))],
    ['שורה לחוסר בקליטה שנמחקה', at('ret_212', [{ line: 0, type: 'return', id: 'ret_212' }, { line: 1, type: 'receipt', id: 'rc_gone' }])],
    ['בלי החזרה', { attach: { type: null, id: 'rc_gone', role: null, rowTargets: [{ line: 0, type: null, id: null }, { line: 1, type: null, id: null }], by: 'auto' } }]]) {
    assert.deepEqual(CASE({ p836 }).items(), [CALM], label);
  }
});

// ===== חודש שנסגר: המאזן החי והמאזן המלא (הכרטיסים) מחליטים אותו דבר =====
test('חודש שנסגר מול החשבונית: מה שנשאר פתוח בו כבר לא לטיפול ואינו משאיר עודף של החודש החדש באדום — בכרטיס כמו במאזן', () => {
  const NOV = { closedThrough: '2026-11-30' };
  const P = (rows, extra) => credit('290099836', rows, day(3), '2026-12-04T06:57:00', extra);
  const fav = (r, lg) => r.j(`${lg}.items.filter(i => i.kind === 'creditedNotReturned').map(i => [i.key, i.units, i.state, !!i.favor])`);
  // המאזן החי (מסך המאזן, ההתראות) והמאזן המלא (הכרטיסים, מאזן הזיכויים) — שניהם "לידיעה"
  const calm = (label, r, units = 1) => {
    assert.deepEqual(fav(r, 'currentLedger()'), [['code_238', units, 'info', true]], label);
    assert.deepEqual(fav(r, 'fullLedger()'), [['code_238', 1, 'info', true]], label + ' — המאזן המלא');
    assert.equal(r.j('currentLedger().count'), 0, label);
    assert.equal(r.states().ret_212, 'done', label);
    assert.match(r.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה · עודף זיכוי 1 יח׳ 2\.12\.2026 · 07:28 /, label);
    assert.deepEqual(r.j('returnsBalance()'), { shortUnits: 0, overUnits: 0, openDocs: 0, n: 0 }, label);
    assert.equal(r.writes(), 0);
  };
  // בנובמבר (נסגר) נשארה החזרה שלא זוכתה, בטווח של הנייר; או משלוח שחויב בו מוצר שלא הגיע, סמוך לנייר
  const OLD = () => ret('ret_2911', '2026-11-29', '07:59', [['401', 3]]);
  calm('החזרה שלא זוכתה בחודש שנסגר', app([P([['238', 2], ['2387', 1]])], { returns: [R212(), OLD()], receipts: RECS(), ...NOV }));
  calm('חוסר בקליטה בחודש שנסגר', app([P([['238', 2], ['2387', 1]])], { returns: [R212()], receipts: RECS().concat([{ ...rec('2026-11-29', '07:25', [['344', 8, 10]]), id: 'rc_short' }]), ...NOV }));
  // … ובלי סגירת החודש אותה החזרה היא חוסר ליד העודף (תנאי 3): לטיפול, בשני המאזנים
  const open = app([P([['238', 2], ['2387', 1]])], { returns: [R212(), OLD()], receipts: RECS() });
  assert.deepEqual([fav(open, 'currentLedger()'), fav(open, 'fullLedger()')], [[['code_238', 1, 'problem', false]], [['code_238', 1, 'problem', false]]]);
  assert.equal(open.states().ret_212, 'open');
  // נייר שנשמר עם החזרה מהחודש הסגור — היא ברשימה, רק מחוץ למאזן החי (גם כשהיא ישנה מאוד): אינו "אבד"
  const stored = id => ({ attach: { type: 'return', id: 'ret_212', role: 'main', by: 'auto', also: [{ id, role: 'main' }],
    rowTargets: [{ line: 0, type: 'return', id: 'ret_212', qty: 1 }, { line: 0, type: 'return', id, qty: 1 }, { line: 1, type: 'return', id: 'ret_212' }] } });
  calm('נשמר עם החזרה מהחודש הסגור', app([P([['238', 2], ['2387', 1]], stored('ret_2911'))], { returns: [R212(), OLD()], receipts: RECS(), ...NOV }));
  calm('נשמר עם החזרה ישנה מהחודש הסגור', app([P([['238', 2], ['2387', 1]], stored('ret_511'))], { returns: [R212(), ret('ret_511', '2026-11-05', '07:59', [['401', 3]])], receipts: RECS(), ...NOV }));
  // אותו מוצר לא זוכה בהחזרה מהחודש הסגור — v184: הסגירה לא משנה למי הנייר שייך. אחד מהעודף הוא של ההחזרה ההיא, כמו לפני
  // הסגירה, ובשני המאזנים נשאר עודף 1 (עד 183: במאזן החי 2, ובמלא 1 — השורה העליונה והכרטיס לא אמרו אותו דבר)
  const same = app([P([['238', 3], ['2387', 1]])], { returns: [R212(), R3011()], receipts: RECS(), ...NOV });
  calm('אותו מוצר בחודש הסגור', same);
  assert.deepEqual(same.j(`currentLedger().placed.map(p => [p.attach.id, (p.attach.also || []).map(a => a.id)])`), [['ret_212', ['ret_3011']]]);
  assert.equal(same.states().ret_3011, 'done');
  // נייר שההחזרה הראשית שלו בחודש הסגור, ויש בו שורה של מוצר שלא הוחזר: "לידיעה" — בכרטיס הצילום; להחזרה שבתקופה אין מה לכתוב
  const main = app([P([['238', 2], ['2387', 1], ['401', 3], ['344', 2], ['349', 1]])],
    { returns: [R212([['238', 1]]), ret('ret_3011', '2026-11-30', '07:59', [['238', 1], ['2387', 1], ['401', 3], ['344', 2]])], receipts: RECS(), ...NOV });
  assert.deepEqual(main.j(`currentLedger().placed.map(p => [p.attach.id, (p.attach.also || []).map(a => a.id)])`), [['ret_3011', ['ret_212']]]);
  assert.deepEqual(main.items(), ['[info] עודף זיכוי: ברמן זיכתה ' + BRIOCHE + ' ×1 שלא החזרת — לטובתך, אין מה לבקש']);
  assert.match(main.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה — נייר 99836 2\.12\.2026 · 07:28 /);
  assert.match(main.intake('290099836'), /— תואם לנייר .* עודף זיכוי: ברמן זיכתה .* ×1 שלא החזרת — לטובתך, אין מה לבקש פרטים \/ שנה$/);
  // רק עודף יכול להיות "לידיעה": שורה שזוכתה בחסר (3 הוחזרו, 2 זוכו) בתעודת זיכוי שנקראה נכון, בהחזרה מהחודש הסגור, נשארת
  // חוסר במאזן המלא (הכרטיס אומר שהחודש נסגר)
  const lack = app([credit('290099500', [['401', 2]], '2026-11-30')], { returns: [ret('ret_2911', '2026-11-29', '07:59', [['401', 3]])], receipts: RECS(), ...NOV });
  assert.deepEqual(lack.j(`fullLedger().items.map(i => [i.kind, i.state, !!i.favor])`), [['returnedNotCredited', 'problem', false]]);
  assert.match(lack.card('ret_2911'), /^תעודת חזרות \/ זיכוי זוכתה · החודש נסגר מול החשבונית /);
  assert.equal(open.writes() + main.writes() + lack.writes(), 0);
});

// ===== החשבון לא השתנה =====
test('אותו חשבון: העודף ממשיך להתקזז לבד מול חוסר באותו מוצר, והמאזן לפי מוצר זהה — רק המצב והנוסח של השורה השתנו', () => {
  // החזרה חדשה עם אסלי ×1 שעוד לא זוכה: העודף מתקזז מולה, כמו עד 181 — אין שורת עודף בכלל
  const one = CASE({ returns: [ret('ret_512', day(5), '18:31', [['238', 1], ['101', 8]])] });
  assert.deepEqual(one.items(), ['[pending] ההחזרה מ-5.12 (' + AHID_PARUS + ' ×8) — ממתינה לתעודת זיכוי']);
  assert.deepEqual(one.surplus(), []);
  assert.equal(one.net('238'), 0);
  assert.match(one.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה · מאוזנת במאזן 2\.12\.2026 · 07:28 .*ברמן אסלי 5 פיתות 1 2 1 התקזזו מול תעודה אחרת/);
  assert.doesNotMatch(one.card('ret_212'), /לטובתך|עודף/);
  // אסלי ×3 בהחזרה החדשה: העודף בולע אחד, ושניים ממתינים
  const three = CASE({ returns: [ret('ret_512', day(5), '18:31', [['238', 3]])] });
  assert.deepEqual(three.items(), ['[pending] ההחזרה מ-5.12 (' + ASLI + ' ×2) — ממתינה לתעודת זיכוי']);
  assert.equal(three.net('238'), 2);
  // "לידיעה" או "לטיפול" — אותו מאזן לפי מוצר, אותו שיוך, אותם ניירות שנספרו
  const calm = CASE(), red = CASE({ p836: { proof: { unitsOk: true, linesOk: true, checkOk: null } } });
  const snap = r => r.j(`(() => { const lg = currentLedger(); return { products: Object.values(lg.products).map(p => [p.key, p.net]).sort(), states: lg.states,
    attach: lg.placed.map(p => [p.id, p.attach.id, p.attach.role, (p.attach.also || []).map(a => a.id)]), items: lg.items.map(i => [i.id, i.kind, i.key, i.units]) }; })()`);
  assert.deepEqual(snap(calm), snap(red));
  assert.deepEqual([calm.surplus()[0][2], red.surplus()[0][2]], ['info', 'problem']);
  // חודש שנסגר מול החשבונית: ההחזרה מחוץ למאזן, כמו קודם — בלי עודף ובלי "לטובתך"
  const closed = CASE({ closedThrough: day(2) });
  assert.deepEqual(closed.surplus(), []);
  assert.match(closed.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה · החודש נסגר מול החשבונית 2\.12\.2026 · 07:28 /);
  assert.doesNotMatch(closed.card('ret_212'), /לטובתך|לבדוק שהנייר נקרא נכון/);
  assert.equal(one.writes() + three.writes() + calm.writes() + red.writes() + closed.writes(), 0);
});

test('הגרסה 182 ומעלה, כולל ההערה ב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 182, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
