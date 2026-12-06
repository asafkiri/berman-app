// v183 — "יתרה לטובתך": מה שברמן זיכתה מעבר למה שהוחזר כתוב במפורש בראש היסטוריית התעודות ובראש מסך המאזן.
// 6.12.2026, בעל העסק, אחרי 182 (צילום מסך של היסטוריית התעודות): "במאזן למעלה אמור להיות רשום לי שאני במאזן חיובי של 1
// פיתה חמשייה … זה כן אמור להיות רשום … אפילו אולי זה יתאזן בעתיד וברמן יזכו אותי על פיתה חמשייה 1 פחות". ועל השאלה אם
// היתרה עוברת הלאה אחרי שהחודש נסגר מול החשבונית: "לא לא שלא תמשיך לחודש הבא".
// ב-182 העודף שהוא "לידיעה" (favor) ירד מהשורות העליונות: בראש ההיסטוריה נשאר "כל מה שהחזרת זוכה ✓ · אין יחידות פתוחות
// בזיכוי", ובמסך המאזן "הכל מאוזן · אין מה לבקש מברמן. יש עודף זיכוי לטובתך — הפירוט ב'לידיעה' למטה" — בלי המוצר ובלי הכמות.
// מ-183 (index.html: ledgerFavorBalance, ledgerFavorBalanceText, returnsBalanceBannerHtml, renderLedger):
// - בראש ההיסטוריה (באנר מאזן הזיכויים) ובראש מסך המאזן כתוב "יתרה לטובתך: ברמן אסלי 5 פיתות ×1";
// - רק עודף שהוא "לידיעה" נקרא יתרה — עודף שעוד צריך לבדוק נשאר במשפט שלו;
// - מהמאזן החי, אחרי הקיזוז שלו: מה שהתקזז מול חוסר באותו מוצר כבר איננו ביתרה;
// - כשיש מה לטפל בו — השורה מתחתיו (בבאנר האדום והכחול, ובמסך המאזן ברצועה מתחת לכרטיסים);
// - חודש שנסגר מול החשבונית: היתרה יורדת — לא עוברת לחודש הבא — ובמקום, בלי לצייר את המסך מחדש;
// - עד שכל המקורות נטענו — בלי יתרה (v139).
// תצוגה בלבד: המאזן, השיוך של הניירות והמרכזת לא השתנו, ושום דבר לא נכתב לענן.
// כל הנתונים כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json), באותם מוצרים, כמויות, ימים ושעות כמו המקרה; מספרי
// הניירות מומצאים (99836 במקום 97836, 99880 במקום 97880). הגיבוי של המשתמש אינו במאגר.
// הרצה: TZ=Asia/Jerusalem node --test tests/favor-balance-v183.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const esc = v => String(v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[ch]));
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
  // היתרה: [[מוצר, כמות], …], והשורה
  r.favor = () => r.j('ledgerFavorBalance().map(x => [x.key, x.name, x.units])');
  r.line = () => r.run('ledgerFavorBalanceText()');
  // באנר מאזן הזיכויים שבראש ההיסטוריה, ומה שכתוב כרגע במקום שלו במסך
  r.bannerHtml = () => r.run('returnsBalanceBannerHtml()');
  r.banner = () => strip(r.bannerHtml());
  r.onScreen = () => strip(r.node('returnsBalanceBanner').innerHTML);
  r.ledgerScreen = () => { r.run(`currentView = 'ledger'; renderLedger();`); return r.node('app').innerHTML; };
  // ראש מסך המאזן: מה שבין הכותרת ל"ניירות אחרונים"
  r.ledgerTop = () => { const t = strip(r.ledgerScreen()); return t.slice(0, t.indexOf('ניירות אחרונים') === -1 ? t.length : t.indexOf('ניירות אחרונים')).trim(); };
  r.history = (filter = 'all') => { r.run(`setView('receiptsHistory'); receiptHistoryFilter = '${filter}'; renderReceiptsHistory();`); return r.node('app').innerHTML; };
  r.card = id => strip(r.run(`returnCardInReceipts(returns.find(x => x.id === '${id}'))`));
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
const UNSURE = { proof: { unitsOk: true, linesOk: true, checkOk: null, scanStatus: 'agreed' } };
const credit = (number, rows, docDay, shot, extra = {}) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: null,
  headerText: 'ח.משלוח החזרה יבש', timestamp: Date.parse(shot || docDay + 'T08:00:00'),
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: name(code), qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { ...SURE }, ...extra });
// נייר חיוב ("ת.משלוח" קטן מהמסופון) שנקרא נכון
const charge = (number, rows, docDay) => ({ ...credit(number, rows, docDay, docDay + 'T08:10:00'), kind: 'charge', headerText: 'ת.משלוח' });
// החזרה שאומתה ידנית (בלי נייר). note — כמה זוכה בכל שורה; עם creditStatus 'open' — הפער בה פתוח
const verified = (id, date, rows, note, extra = {}) => { const x = { ...ret(id, date, '07:30', rows), credited: true, ...extra }; if (note) x.items.forEach((l, i) => { if (note[i] != null) l.noteQty = note[i]; }); return x; };

const ASLI = name('238'), ANANIM = name('2387'), KUSMIN = name('401'), BRIOCHE = name('349'), AHID_PARUS = name('101'), EFREE = name('344');
const LINE = 'יתרה לטובתך: ' + ASLI + ' ×1';
const NOTE = 'ברמן זיכתה יותר ממה שהחזרת. אם יחסר זיכוי על אותו מוצר, זה יתקזז לבד.';
const CALM = '[info] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לטובתך, אין מה לבקש';
const WAIT512 = '[pending] ההחזרה מ-5.12 (3 מוצרים, 28 יח׳) — ממתינה לתעודת זיכוי';
// הבאנר הירוק של מאזן הזיכויים: עם יתרה — השורה ומה שהיא אומרת; בלעדיה — כמו עד 182
const BOX = 'bg-emerald-500 text-white rounded-2xl p-4 mb-3 shadow-md';
const GREEN = line => '<div class="' + BOX + '"><div class="font-black text-lg flex items-center gap-2"><i class="fa-solid fa-scale-balanced"></i> כל מה שהחזרת זוכה ✓</div>' +
  (line ? '<div data-favor-balance class="text-sm font-black mt-1.5">' + esc(line) + '</div><div class="text-xs text-white/90 mt-1">' + NOTE + '</div>' : '<div class="text-xs text-white/90 mt-1">אין יחידות פתוחות בזיכוי</div>') + '</div>';
// כשאין באנר (שום החזרה לא אומתה ואין בה דבר פתוח) — היתרה בבאנר משלה
const OWN = line => '<div class="' + BOX + '"><div data-favor-balance class="font-black text-lg flex items-center gap-2"><i class="fa-solid fa-scale-balanced"></i> ' + esc(line) + '</div><div class="text-xs text-white/90 mt-1">' + NOTE + '</div></div>';
const NO_FAVOR = 'כל מה שהחזרת זוכה ✓ אין יחידות פתוחות בזיכוי';

// ===== המקרה, כמו בגיבוי של 6.12 =====
// ההחזרות מ-30.11 (אסלי ×1) ומ-2.12 (אסלי ×1, עננים ×1) זוכו בנייר 99836 מ-3.12 (אסלי ×3, עננים ×1) — אסלי אחד מיותר.
// ההחזרה מ-3.12 זוכתה בנייר 99880 מ-4.12, וההחזרה מ-5.12 עוד ממתינה לנייר שלה. OLD — החזרה מ-24.11 שאומתה ידנית:
// איתה באנר מאזן הזיכויים מופיע בראש ההיסטוריה ("כל מה שהחזרת זוכה ✓"), כמו אצל בעל העסק.
const R3011 = () => ret('ret_3011', '2026-11-30', '07:59', [['238', 1]]);
const R212 = (rows = [['238', 1], ['2387', 1]]) => ret('ret_212', day(2), '07:28', rows);
const R312 = () => ret('ret_312', day(3), '08:05', [['238', 4], ['2387', 1], ['401', 6]]);
const R512 = (rows = [['101', 8], ['339', 3], ['242', 17]]) => ret('ret_512', day(5), '18:31', rows);
const OLD = () => verified('ret_2411', '2026-11-24', [['101', 2]]);
const RECS = () => [rec(day(6), '07:20'), rec(day(4), '07:07'), rec(day(3), '07:47'), rec(day(2), '07:19'), rec('2026-11-30', '07:58')];
const P836 = (extra = {}, rows = [['238', 3], ['2387', 1]]) => credit('290099836', rows, day(3), '2026-12-04T06:57:00', extra);
const P880 = () => credit('290099880', [['401', 6], ['238', 4], ['2387', 1]], day(4), '2026-12-06T06:53:00');
// more: { p836, rows836, returns, papers, receipts, today, closedThrough } — מה שמוסיפים למקרה או משנים בו
const CASE = (more = {}) => app([P836(more.p836, more.rows836), P880()].concat(more.papers || []),
  { returns: (more.returns || []).concat([R312(), R212(), R3011()]), receipts: (more.receipts || []).concat(RECS()), today: more.today || day(6), closedThrough: more.closedThrough || '' });

test('המקרה מ-6.12: בראש ההיסטוריה ובראש מסך המאזן כתוב "יתרה לטובתך: ברמן אסלי 5 פיתות ×1"', () => {
  const r = CASE({ returns: [R512(), OLD()] });
  assert.equal(LINE, 'יתרה לטובתך: ברמן אסלי 5 פיתות ×1');
  assert.deepEqual(r.favor(), [['code_238', ASLI, 1]]);
  assert.equal(r.line(), LINE);
  // ראש ההיסטוריה — באנר מאזן הזיכויים. עד 182: "כל מה שהחזרת זוכה ✓" ומתחתיו "אין יחידות פתוחות בזיכוי"
  assert.equal(r.bannerHtml(), GREEN(LINE));
  assert.equal(r.banner(), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  assert.doesNotMatch(r.banner(), /אין יחידות פתוחות בזיכוי/, 'יש יתרה — "אין יחידות פתוחות" כבר לא כל הסיפור');
  // הבאנר במקום שלו במסך: עטוף (כדי להתעדכן במקום), לפני המרכזת החודשית ולפני הכרטיסים
  const page = r.history();
  assert.ok(page.includes('<div id="returnsBalanceBanner">' + GREEN(LINE) + '</div>'), 'הבאנר, עם היתרה, בתוך המקום שלו');
  assert.equal((page.match(/data-favor-balance/g) || []).length, 1, 'פעם אחת במסך');
  assert.ok(page.indexOf('id="returnsBalanceBanner"') < page.indexOf('מרכזת חודשית') && page.indexOf('מרכזת חודשית') < page.indexOf('<div class="space-y-2.5'));
  // ראש מסך המאזן. עד 182: "הכל מאוזן" ו"אין מה לבקש מברמן. יש עודף זיכוי לטובתך — הפירוט ב'לידיעה' למטה."
  const screen = r.ledgerScreen();
  assert.ok(screen.includes('<div data-ledger-top class="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center mb-4"><div class="text-emerald-800 font-black"><i class="fa-solid fa-circle-check"></i> אין מה לבקש מברמן</div>' +
    '<div data-favor-balance class="text-emerald-800 font-black mt-1">' + LINE + '</div><div class="text-xs text-emerald-700 font-bold mt-1">' + NOTE + ' הפירוט ב"לידיעה" למטה.</div></div>'), screen.slice(0, 1500));
  assert.equal(r.ledgerTop(), 'מאזן מול ברמן מה שחויב וזוכה בניירות, מול מה שנקלט והוחזר — מ-1.9 אין מה לבקש מברמן ' + LINE + ' ' + NOTE + ' הפירוט ב"לידיעה" למטה. ממתין (1) ההחזרה מ-5.12 (3 מוצרים, 28 יח׳) — ממתינה לתעודת זיכוי למה? ' +
    AHID_PARUS + ' ×8, ' + name('339') + ' ×3, ' + name('242') + ' ×17. כשיש נייר — צלם אותו בכפתור "צלם נייר מהנהג" למעלה. לידיעה (1) עודף זיכוי על ' + ASLI +
    ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לטובתך, אין מה לבקש למה? בהחזרה מ-2.12, בנייר הזיכוי 99836 מ-3.12. הכמויות בנייר תואמות לסיכום המודפס בתחתיתו, ולכן אין מה לבדוק. אם יחסר זיכוי על אותו מוצר בהחזרה אחרת — זה יתקזז לבד. פרטים');
  assert.doesNotMatch(strip(screen), /הכל מאוזן|תואם למה שנקלט והוחזר|יש עודף זיכוי לטובתך/, 'המאזן לטובת החנות — לא "מאוזן"');
  assert.equal((screen.match(/data-favor-balance/g) || []).length, 1);
  // בלי החזרה שאומתה (אין באנר של מאזן הזיכויים): היתרה בבאנר משלה. עד 182 — שום באנר
  const own = CASE({ returns: [R512()] });
  assert.deepEqual(own.j('returnsBalance()'), { shortUnits: 0, overUnits: 0, openDocs: 0, n: 0 });
  assert.equal(own.bannerHtml(), OWN(LINE));
  assert.equal(own.banner(), LINE + ' ' + NOTE);
  assert.ok(own.history().includes('<div id="returnsBalanceBanner">' + OWN(LINE) + '</div>'));
  // שום חישוב לא השתנה: אותו מאזן, אותו פריט ב"לידיעה", אותה הודעה אחרי קליטה — ושום דבר לא נכתב
  for (const x of [r, own]) {
    assert.deepEqual(x.items(), [WAIT512, CALM]);
    assert.equal(x.j('currentLedger().count'), 0);
    assert.deepEqual(x.j('openIssuesList()'), []);
    assert.equal(x.j(`currentLedger().products.code_238.net`), -1, 'אסלי: הוחזרו 6, זוכו 7');
    assert.equal(x.run('receivingBalanceLine()'), 'אין מה לבקש מהנהג כרגע · דבר אחד ממתין לנייר (במאזן)');
    assert.equal(x.writes(), 0);
  }
});

test('בלי עודף "לידיעה" — בלי שורה: הבאנר ומסך המאזן כמו עד 182', () => {
  // הנייר זיכה בדיוק מה שהוחזר (אסלי ×2)
  const even = (returns = []) => app([credit('290099836', [['238', 2], ['2387', 1]], day(3)), P880()], { returns: returns.concat([R312(), R212(), R3011()]), receipts: RECS() });
  const r = even([OLD()]);
  assert.deepEqual(r.items(), []);
  assert.deepEqual(r.favor(), []);
  assert.equal(r.line(), '');
  assert.equal(r.bannerHtml(), GREEN(''));
  assert.equal(r.banner(), NO_FAVOR);
  assert.match(r.history(), /<div id="returnsBalanceBanner"><div class="bg-emerald-500 /);
  assert.equal(r.ledgerTop(), 'מאזן מול ברמן מה שחויב וזוכה בניירות, מול מה שנקלט והוחזר — מ-1.9 הכל מאוזן כל מה שחויב וזוכה תואם למה שנקלט והוחזר.');
  assert.match(r.ledgerScreen(), /<div data-ledger-top class="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center mb-4"><div class="text-emerald-800 font-black"><i class="fa-solid fa-circle-check"><\/i> הכל מאוזן<\/div><div class="text-xs text-emerald-700 font-bold mt-1">כל מה שחויב וזוכה תואם למה שנקלט והוחזר\.<\/div><\/div>/);
  assert.doesNotMatch(r.history() + r.ledgerScreen(), /data-favor-balance|יתרה לטובתך|אין מה לבקש מברמן/);
  // בלי החזרה שאומתה ובלי יתרה — אין באנר בכלל, והמקום שלו במסך ריק
  const none = even();
  assert.equal(none.bannerHtml(), '');
  assert.ok(none.history().includes('<div id="returnsBalanceBanner"></div>'));
  // ב"לידיעה" יש דבר אחר, שאינו עודף זיכוי (משלוח שהתקבל בו יותר ממה שחויב) — אינו יתרה
  const other = app([], { returns: [OLD()], receipts: RECS().concat([{ ...rec(day(2), '07:25', [['344', 12, 10]]), id: 'rc_over' }]) });
  assert.deepEqual(other.items(), ['[info] עודף בקליטה של 2.12: ' + EFREE + ' ×2 — לא חויב']);
  assert.deepEqual(other.favor(), []);
  assert.equal(other.banner(), NO_FAVOR);
  assert.match(other.ledgerTop(), /הכל מאוזן כל מה שחויב וזוכה תואם למה שנקלט והוחזר\. לידיעה \(1\) עודף בקליטה של 2\.12: /);
  assert.equal(r.writes() + none.writes() + other.writes(), 0);
});

test('היתרה היא מה שנשאר אחרי הקיזוז של המאזן: מה שהתקזז מול חוסר באותו מוצר כבר איננו בה', () => {
  // הנייר זיכה אסלי ×4 — שניים מיותרים
  const two = CASE({ rows836: [['238', 4], ['2387', 1]], returns: [OLD()] });
  assert.deepEqual(two.favor(), [['code_238', ASLI, 2]]);
  assert.equal(two.banner(), 'כל מה שהחזרת זוכה ✓ יתרה לטובתך: ' + ASLI + ' ×2 ' + NOTE);
  // … ואז החזרה חדשה עם אסלי ×1 שעוד לא זוכה: אחד מתקזז מולה, ונשאר אחד (וההחזרה ממתינה רק על השאר)
  const one = CASE({ rows836: [['238', 4], ['2387', 1]], returns: [R512([['238', 1], ['101', 8]]), OLD()] });
  assert.deepEqual(one.items(), ['[pending] ההחזרה מ-5.12 (' + AHID_PARUS + ' ×8) — ממתינה לתעודת זיכוי', '[info] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 3) — לטובתך, אין מה לבקש']);
  assert.deepEqual(one.favor(), [['code_238', ASLI, 1]]);
  assert.equal(one.banner(), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  // "אפילו אולי זה יתאזן בעתיד": האסלי המיותר של המקרה, והחזרה חדשה עם אסלי ×1 — התקזז כולו. אין יתרה, והכול כמו עד 182
  const none = CASE({ returns: [R512([['238', 1], ['101', 8]]), OLD()] });
  assert.deepEqual(none.items(), ['[pending] ההחזרה מ-5.12 (' + AHID_PARUS + ' ×8) — ממתינה לתעודת זיכוי']);
  assert.equal(none.j(`currentLedger().products.code_238.net`), 0);
  assert.deepEqual(none.favor(), []);
  assert.equal(none.banner(), NO_FAVOR);
  assert.match(none.ledgerTop(), /הכל מאוזן כל מה שחויב וזוכה תואם למה שנקלט והוחזר\. ממתין \(1\) /);
  // ברמן מחייבת בחזרה את האסלי המיותר (נייר חיוב) — התקזז, אין יתרה
  const back = CASE({ papers: [charge('290099841', [['238', 1]], day(4))], returns: [OLD()] });
  assert.deepEqual(back.items(), []);
  assert.deepEqual(back.favor(), []);
  assert.equal(back.banner(), NO_FAVOR);
  // אותו מוצר בשתי החזרות, בשני ניירות (שני פריטים ב"לידיעה"): שורה אחת, והסכום
  const twice = app([credit('290099836', [['238', 2], ['2387', 1]], day(3)), credit('290099900', [['238', 3], ['401', 2]], day(5))],
    { returns: [ret('ret_412', day(4), '19:28', [['238', 1], ['401', 2]]), R212()], receipts: RECS() });
  assert.deepEqual(twice.items(), ['[info] עודף זיכוי על ' + ASLI + ' ×2 בהחזרה מ-4.12 (החזרת 1, זוכו 3) — לטובתך, אין מה לבקש', CALM]);
  assert.deepEqual(twice.favor(), [['code_238', ASLI, 3]]);
  assert.equal(twice.bannerHtml(), OWN('יתרה לטובתך: ' + ASLI + ' ×3'));
  assert.match(twice.ledgerTop(), new RegExp('אין מה לבקש מברמן יתרה לטובתך: ' + ASLI + ' ×3 ' + NOTE.replace(/\./g, '\\.') + ' הפירוט ב"לידיעה" למטה\\. לידיעה \\(2\\) '));
  assert.equal(two.writes() + one.writes() + none.writes() + back.writes() + twice.writes(), 0);
});

test('כמה מוצרים: עד ארבעה בשמם, בסדר של המאזן; יותר — שלושה, ו"ועוד N מוצרים (M יח׳)"', () => {
  // החזרה מ-2.12 של n מוצרים שזוכו באחד יותר (לחם עננים — בשניים יותר), ועוד שלוש שורות שזוכו בדיוק. more — החזרות נוספות
  const many = (n, more = []) => { const codes = ['238', '2387', '349', '344', '401'].slice(0, n), exact = [['100', 2], ['339', 3], ['242', 4]];
    return app([credit('290099836', codes.map(c => [c, c === '349' ? 3 : 2]).concat(exact), day(3))], { returns: [ret('ret_212', day(2), '07:28', codes.map(c => [c, 1]).concat(exact))].concat(more), receipts: RECS() }); };
  const three = many(3), four = many(4), five = many(5);
  assert.deepEqual(three.favor(), [['code_238', ASLI, 1], ['code_2387', ANANIM, 1], ['code_349', BRIOCHE, 2]]);
  assert.equal(three.line(), 'יתרה לטובתך: ' + ASLI + ' ×1, ' + ANANIM + ' ×1, ' + BRIOCHE + ' ×2');
  assert.equal(four.line(), 'יתרה לטובתך: ' + ASLI + ' ×1, ' + ANANIM + ' ×1, ' + BRIOCHE + ' ×2, ' + EFREE + ' ×1');
  assert.deepEqual(five.favor(), [['code_238', ASLI, 1], ['code_2387', ANANIM, 1], ['code_349', BRIOCHE, 2], ['code_344', EFREE, 1], ['code_401', KUSMIN, 1]]);
  assert.equal(five.line(), 'יתרה לטובתך: ' + ASLI + ' ×1, ' + ANANIM + ' ×1, ' + BRIOCHE + ' ×2 ועוד 2 מוצרים (2 יח׳)');
  for (const r of [three, four, five]) {
    assert.equal(r.j('currentLedger().items.length'), r.favor().length, 'פריט ב"לידיעה" לכל מוצר');
    assert.equal(r.bannerHtml(), OWN(r.line()));
    assert.ok(strip(r.ledgerScreen()).includes('אין מה לבקש מברמן ' + r.line() + ' ' + NOTE + ' הפירוט ב"לידיעה" למטה. לידיעה (' + r.favor().length + ') '));
    assert.equal(r.writes(), 0);
  }
  // שם מוצר נכתב כטקסט, לא כ-HTML (ב"לחם עננים בסגנון בריוש עם פ' עבות" יש גרש)
  assert.ok(BRIOCHE.includes("'"), BRIOCHE);
  assert.ok(three.bannerHtml().includes(esc(BRIOCHE)) && !three.bannerHtml().includes(BRIOCHE));
  assert.ok(three.ledgerScreen().includes('<div data-favor-balance class="text-emerald-800 font-black mt-1">' + esc(three.line()) + '</div>'));
  // … גם מתחת ל"כל מה שהחזרת זוכה ✓" (יש החזרה שאומתה), וגם מתחת למה שלטיפול — בבאנר האדום וברצועה שבמסך המאזן
  assert.equal(many(3, [OLD()]).bannerHtml(), GREEN(three.line()));
  const gap = many(3, [verified('ret_1011', '2026-11-10', [['101', 4]], [2], { creditStatus: 'open' })]);
  assert.equal(gap.line(), three.line());
  assert.ok(gap.bannerHtml().startsWith('<div class="bg-rose-600 ') && gap.bannerHtml().endsWith('<div data-favor-balance class="text-sm font-black mt-1.5">' + esc(three.line()) + '</div></div>'), gap.bannerHtml());
  assert.ok(gap.ledgerScreen().includes('<div data-favor-balance class="text-emerald-800 font-black text-sm">' + esc(three.line()) + '</div>'));
  // ledgerFavorBalance על מאזן נתון: רק פריטי favor עם כמות; מוצר שאינו במאזן — לפי הקוד שלו; כמות לא שלמה — כמו במרכזת
  const r = app([]);
  const lg = items => JSON.stringify({ items, products: { code_238: { name: 'אסלי' }, code_101: { name: 'אחיד' }, code_7: { name: '<b>"מוצר"</b>' } } });
  const F = (key, units, favor = true) => ({ favor, key, units });
  assert.deepEqual(r.j(`ledgerFavorBalance(${lg([F('code_238', 1.5), F('code_9', 0), F('code_101', 3, false), F('code_zzz', 2), F('code_238', 0.25), F('code_101', -1), F('code_101', 'x')])})`),
    [{ key: 'code_238', name: 'אסלי', units: 1.75 }, { key: 'code_zzz', name: 'zzz', units: 2 }]);
  assert.equal(r.run(`ledgerFavorBalanceText(${lg([F('code_238', 1.5), F('code_zzz', 2), F('code_238', 0.25)])})`), 'יתרה לטובתך: אסלי ×1.75, zzz ×2');
  assert.equal(r.run(`ledgerFavorBalanceText(${lg([F('code_238', 0.1), F('code_238', 0.2)])})`), 'יתרה לטובתך: אסלי ×0.3', 'בלי 0.30000000000000004');
  assert.deepEqual(r.j(`ledgerFavorBalance(${lg([F('code_238', 0.1), F('code_238', 0.2)])})`), [{ key: 'code_238', name: 'אסלי', units: 0.3 }], 'הסכום עצמו נקי, לא רק הכתיב שלו');
  assert.equal(r.run(`ledgerFavorBalanceText(${lg([F('a', 1), F('b', 2), F('c', 3), F('d', 4), F('e', 5), F('f', 6)])})`), 'יתרה לטובתך: a ×1, b ×2, c ×3 ועוד 3 מוצרים (15 יח׳)');
  assert.equal(r.run(`ledgerFavorBalanceText(${lg([F('a', 1500), F('b', 1), F('c', 1), F('d', 1), F('e', 1200.5), F('f', 800)])})`), 'יתרה לטובתך: a ×1,500, b ×1, c ×1 ועוד 3 מוצרים (2,001.5 יח׳)', 'כמויות כתובות כמו במרכזת');
  assert.equal(r.run(`ledgerFavorBalanceText(${lg([])})`), '');
  assert.equal(r.run(`ledgerFavorBalanceText({})`), '');
  assert.equal(r.run(`ledgerFavorBalanceText(${lg([F('code_101', 3, false)])})`), '');
  // … ושם עם תווים של HTML נשאר טקסט בשני המסכים
  r.context.testLg = JSON.parse(lg([F('code_7', 1)]));
  assert.equal(r.run('ledgerFavorBalanceText(testLg)'), 'יתרה לטובתך: <b>"מוצר"</b> ×1');
  r.run('const realLedger = currentLedger; currentLedger = () => ({ ...realLedger(), items: testLg.items, products: testLg.products });');
  assert.equal(r.bannerHtml(), OWN('יתרה לטובתך: <b>"מוצר"</b> ×1'));
  assert.ok(r.bannerHtml().includes('&lt;b&gt;&quot;מוצר&quot;&lt;/b&gt; ×1') && !r.bannerHtml().includes('<b>'));
  // מאזן שלא מצליח להתחשב — בלי יתרה, והבאנר לא נופל איתו
  r.run(`currentLedger = () => { throw new Error('boom'); };`);
  assert.deepEqual(r.favor(), []);
  assert.equal(r.bannerHtml(), '');
});

test('רק עודף שהוא "לידיעה" נקרא יתרה: עודף שעוד צריך לבדוק נשאר במשפט שלו, בלי שורה', () => {
  const none = (label, r, banner) => {
    assert.deepEqual(r.favor(), [], label);
    assert.equal(r.line(), '', label);
    assert.equal(r.banner(), banner, label);
    assert.doesNotMatch(r.history() + r.ledgerScreen(), /data-favor-balance|יתרה לטובתך|אין מה לבקש מברמן|הכל מאוזן/, label);
    assert.equal(r.writes(), 0);
  };
  const BLUE = 'זוכו 1 יח׳ יותר ממה שהחזרת הספק זיכה על יחידות שלא הוחזרו בתעודה אחת — בדוק את התעודה';
  // ה"ביקורת" של הנייר לא נקראה: "לבדוק שהנייר נקרא נכון", באדום — והבאנר הכחול, כמו עד 181
  const red = CASE({ p836: UNSURE, returns: [OLD()] });
  assert.deepEqual(red.items(), ['[problem] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לבדוק שהנייר נקרא נכון']);
  none('הביקורת לא נקראה', red, BLUE);
  // נייר זיכוי שלא שויך לשום החזרה — השאלה שם היא לאיזו החזרה הוא שייך
  const loose = app([credit('290099700', [['349', 1]], day(3))], { returns: [OLD()], receipts: RECS() });
  assert.deepEqual(loose.items(), ['[problem] עודף זיכוי: ברמן זיכתה ' + BRIOCHE + ' ×1 שלא החזרת — לבדוק שהנייר נקרא נכון']);
  none('נייר בלי החזרה', loose, NO_FAVOR);
  // החזרה שאומתה ידנית ונרשם בה זיכוי של 2 על 1 — אין נייר שנקרא נכון
  const manual = app([], { returns: [verified('ret_v', day(2), [['238', 1]], [2], { creditStatus: 'open' })], receipts: RECS() });
  assert.deepEqual(manual.items(), ['[problem] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לבדוק שהנייר נקרא נכון']);
  none('אימות ידני', manual, BLUE);
  // חוסר ליד העודף (v182, תנאי 3): החזרה אחרת מהשבועיים שלפני הנייר שלא זוכתה — העודף נשאר לטיפול, ואינו יתרה
  const near = CASE({ returns: [ret('ret_112', day(1), '19:30', [['349', 2]])] });
  assert.ok(near.items().includes('[problem] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לבדוק שהנייר נקרא נכון'), JSON.stringify(near.items()));
  assert.deepEqual(near.favor(), []);
  assert.doesNotMatch(near.banner() + strip(near.ledgerScreen()), /יתרה לטובתך/);
});

test('כשיש מה לטפל בו — השורה מתחתיו: בבאנר האדום והכחול, ובמסך המאזן ברצועה מתחת לכרטיסים', () => {
  const FAV = '<div data-favor-balance class="text-sm font-black mt-1.5">' + LINE + '</div>';
  const STRIP = '<div data-ledger-top class="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 mb-4"><div data-favor-balance class="text-emerald-800 font-black text-sm">' + LINE +
    '</div><div class="text-[11px] text-emerald-700 font-bold mt-0.5">הפירוט ב"לידיעה" למטה.</div></div>';
  const check = (label, r, items, bannerHtml) => {
    assert.deepEqual(r.items(), items.concat([CALM]), label);
    assert.deepEqual(r.favor(), [['code_238', ASLI, 1]], label);
    // הבאנר: מה שלטיפול — כמו עד 182, מילה במילה — ואחריו השורה (בלי "ברמן זיכתה יותר…": קודם מה שלטיפול)
    assert.equal(r.bannerHtml(), bannerHtml, label);
    assert.ok(bannerHtml.endsWith(FAV + '</div>'), label);
    assert.ok(!r.bannerHtml().includes(NOTE), label);
    assert.ok(r.history().includes('<div id="returnsBalanceBanner">' + bannerHtml + '</div>'), label);
    // מסך המאזן: הכרטיסים של מה שלטיפול, מתחתם הרצועה, ואחריה "לידיעה" — בלי התיבה של "אין מה לבקש מברמן"
    const screen = r.ledgerScreen(), text = strip(screen);
    assert.equal((screen.match(/data-favor-balance/g) || []).length, 1, label);
    assert.ok(screen.includes('</div>' + STRIP + '<details class="mb-3"><summary class="font-black text-sm text-slate-600 cursor-pointer px-1 py-3">לידיעה (1)</summary>'), label + ': ' + screen.slice(0, 2500));
    const at = s => { const i = text.indexOf(s); assert.ok(i > -1, label + ': ' + s); return i; };
    assert.ok(at(items[0].replace(/^\[\w+\] /, '')) < at(LINE + ' הפירוט ב"לידיעה" למטה.') && at(LINE + ' הפירוט ב"לידיעה" למטה.') < at('לידיעה (1)'), label);
    assert.doesNotMatch(text, /אין מה לבקש מברמן|הכל מאוזן|ברמן זיכתה יותר ממה שהחזרת/, label);
    assert.equal(r.writes(), 0);
  };
  const ROSE = (units, tail, extra = '') => '<div class="bg-rose-600 text-white rounded-2xl p-4 mb-3 shadow-md"><div class="font-black text-lg flex items-center gap-2"><i class="fa-solid fa-scale-unbalanced"></i> חסר זיכוי על ' + units +
    ' יח׳ בתעודה אחת</div><div class="text-xs text-white/90 mt-1">יחידות שהחזרת והספק טרם זיכה' + extra + tail + '</div>' + FAV + '</div>';
  // אדום, חוסר שהניירות מראים: החזרה ישנה מ-18.11 (מחוץ לטווח של הנייר) שלא הגיעה לה תעודת זיכוי
  check('החזרה שלא זוכתה', CASE({ returns: [ret('ret_1811', '2026-11-18', '19:30', [['349', 2]])] }),
    ['[problem] חסר זיכוי על ההחזרה מ-18.11 (' + BRIOCHE + ' ×2) — לא הגיעה תעודת זיכוי. לבקש זיכוי מהנהג'], ROSE(2, ' — לבקש זיכוי מהנהג; הפירוט בכרטיס ההחזרה'));
  // אדום, החזרה שאומתה ידנית עם פער פתוח (הוחזרו 4, זוכו 2) — "להעביר להחזרה הבאה"
  check('אימות ידני עם חוסר', CASE({ returns: [verified('ret_1011', '2026-11-10', [['101', 4]], [2], { creditStatus: 'open' })] }),
    ['[problem] חסר זיכוי על ' + AHID_PARUS + ' ×2 מההחזרה של 10.11 — לבקש זיכוי מהנהג'], ROSE(2, ' — פתח את התעודה כדי להעביר אותן להחזרה הבאה'));
  // … ועם עודף באותה תעודה ("ועוד 1 יח׳ שזוכו בעודף" — זה העודף שלטיפול, לא היתרה)
  check('אימות ידני עם חוסר ועודף', CASE({ returns: [verified('ret_1011', '2026-11-10', [['101', 4], ['344', 1]], [2, 2], { creditStatus: 'open' })] }),
    ['[problem] חסר זיכוי על ' + AHID_PARUS + ' ×2 מההחזרה של 10.11 — לבקש זיכוי מהנהג', '[problem] עודף זיכוי על ' + EFREE + ' ×1 בהחזרה מ-10.11 (החזרת 1, זוכו 2) — לבדוק שהנייר נקרא נכון'],
    ROSE(2, ' — פתח את התעודה כדי להעביר אותן להחזרה הבאה', ' · ועוד 1 יח׳ שזוכו בעודף'));
  // כחול: עודף שעוד צריך לבדוק בהחזרה אחרת (נייר מ-13.11 שה"ביקורת" שלו לא נקראה) — הוא במשפט שלו, והיתרה מתחתיו
  check('עודף לבדיקה בהחזרה אחרת', CASE({ returns: [ret('ret_1211', '2026-11-12', '19:30', [['101', 2], ['344', 1]])], papers: [credit('290099700', [['101', 3], ['344', 1]], '2026-11-13', null, UNSURE)] }),
    ['[problem] עודף זיכוי על ' + AHID_PARUS + ' ×1 בהחזרה מ-12.11 (החזרת 2, זוכו 3) — לבדוק שהנייר נקרא נכון'],
    '<div class="bg-blue-600 text-white rounded-2xl p-4 mb-3 shadow-md"><div class="font-black text-lg flex items-center gap-2"><i class="fa-solid fa-scale-unbalanced-flip"></i> זוכו 1 יח׳ יותר ממה שהחזרת</div>' +
    '<div class="text-xs text-white/90 mt-1">הספק זיכה על יחידות שלא הוחזרו בתעודה אחת — בדוק את התעודה</div>' + FAV + '</div>');
});

// config/app בענן מדומה: הטרנזקציה האמיתית של סגירת החודש (executeLedgerCloseTask) רצה מולו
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
const flush = async () => { for (let i = 0; i < 20; i++) await new Promise(res => setImmediate(res)); };
const confirm = async r => { await r.events.get('confirmOk:click')(); await flush(); };

test('חודש שנסגר מול החשבונית: היתרה לא עוברת לחודש הבא — יורדת משני המסכים, במקום; פתיחה מחדש מחזירה אותה', async () => {
  // 2.1.2027: דצמבר הושווה לחשבונית. המסך — היסטוריית התעודות, והיתרה כתובה בראשו
  const r = withConfig(CASE({ returns: [OLD()], today: '2027-01-02' }));
  r.history();
  assert.equal(r.onScreen(), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  assert.match(r.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה · עודף זיכוי 1 יח׳ 2\.12\.2026 · 07:28 /);
  // "סגור את דצמבר מול החשבונית" — הכפתור שבמרכזת, באותו מסך. המסך אינו מצויר מחדש: הבאנר מתעדכן במקום
  r.run(`let historyDraws = 0; const drawHistory = renderReceiptsHistory; renderReceiptsHistory = () => { historyDraws++; return drawHistory(); };`);
  r.run(`closeLedgerMonth('2026-12-31')`);
  assert.equal(r.onScreen(), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE, 'עד האישור — כלום');
  await confirm(r);
  assert.deepEqual(r.context.testWrites.map(w => [w.op, w.mode, w.day]), [['ledger-close', 'close', '2026-12-31']]);
  assert.equal(r.run('ledgerClosedThrough'), '2026-12-31');
  assert.equal(r.onScreen(), NO_FAVOR, 'היתרה ירדה מהבאנר שעל המסך');
  assert.equal(r.run('historyDraws'), 0, 'בלי לצייר את ההיסטוריה מחדש');
  assert.deepEqual(r.favor(), []);
  assert.equal(r.bannerHtml(), GREEN(''));
  assert.equal(r.ledgerTop(), 'מאזן מול ברמן מה שחויב וזוכה בניירות, מול מה שנקלט והוחזר — מ-1.1 · עד 31.12 נסגר מול החשבונית הכל מאוזן כל מה שחויב וזוכה תואם למה שנקלט והוחזר.');
  assert.doesNotMatch(r.ledgerScreen(), /data-favor-balance|יתרה לטובתך/);
  // הכרטיס של ההחזרה נשאר סגור, ואומר שהחודש נסגר
  assert.match(r.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה · החודש נסגר מול החשבונית 2\.12\.2026 · 07:28 /);
  // "פתח מחדש" — דצמבר שוב במאזן, והיתרה חוזרת (גם זה במקום)
  r.run(`currentView = 'receiptsHistory'; reopenLedgerMonth('2026-12-31')`);
  await confirm(r);
  assert.equal(r.run('ledgerClosedThrough'), '');
  assert.equal(r.onScreen(), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  assert.deepEqual(r.favor(), [['code_238', ASLI, 1]]);
  // החודש נסגר בטלפון אחר: המאזין של config מעדכן את הסגירה וקורא ל-ledgerSourceLoaded — אותו עדכון במקום
  r.run(`ledgerClosedThrough = '2026-12-31'; ledgerSourceLoaded('config'); refreshMinVersionBanner(); refreshLedgerBar();`);
  assert.equal(r.onScreen(), NO_FAVOR);
  assert.equal(r.run('historyDraws'), 0);
  // חודש שנסגר לפני ההחזרות שבמקרה (אוקטובר) — היתרה של החודש הפתוח נשארת
  const oct = CASE({ returns: [OLD()], closedThrough: '2026-10-31' });
  assert.equal(oct.banner(), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  assert.match(oct.ledgerTop(), /^מאזן מול ברמן מה שחויב וזוכה בניירות, מול מה שנקלט והוחזר — מ-1\.11 · עד 31\.10 נסגר מול החשבונית אין מה לבקש מברמן יתרה לטובתך: ברמן אסלי 5 פיתות ×1 /);
  assert.equal(oct.writes(), 0);
});

test('עד שכל המקורות נטענו — בלי יתרה (v139); כשמקור נטען או נכשל, הבאנר שעל המסך מתעדכן במקום', () => {
  const r = CASE({ returns: [OLD()] });
  // הניירות עוד לא הגיעו מהענן: בלי מסקנה על חצי מהנתונים — גם כשהמאזן (על מה שכבר נטען) היה מראה עודף
  r.run(`ledgerLoadingSources = new Set(['papers']);`);
  assert.equal(r.run('ledgerSourcesReady()'), false);
  assert.deepEqual(r.favor(), []);
  assert.equal(r.line(), '');
  assert.equal(r.j('ledgerFavorBalance(currentLedger()).length'), 1, 'מאזן שכבר חושב (מסך המאזן מחשב רק כשהכול נטען) — כמו שהוא');
  assert.ok(r.history().includes('<div id="returnsBalanceBanner">' + GREEN('') + '</div>'));
  assert.equal(r.onScreen(), NO_FAVOR);
  assert.match(strip(r.ledgerScreen()), /בודק את המאזן…/);
  assert.doesNotMatch(r.ledgerScreen(), /יתרה לטובתך/);
  // הניירות הגיעו: הבאנר מתעדכן במקום
  r.run(`currentView = 'receiptsHistory'; ledgerSourceLoaded('papers');`);
  assert.equal(r.run('ledgerSourcesReady()'), true);
  assert.equal(r.onScreen(), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  // מקור נכשל: שוב אין מסקנה, והשורה יורדת מהמסך
  const real = console.error; const errors = [];
  console.error = (...a) => errors.push(a);
  try { r.run(`ledgerSourceFailed('returns', new Error('אין רשת'));`); } finally { console.error = real; }
  assert.equal(errors.length, 1, 'רק השגיאה של המקור עצמו');
  assert.equal(r.run('ledgerSourcesReady()'), false);
  assert.equal(r.onScreen(), NO_FAVOR);
  r.run(`ledgerSourceLoaded('returns');`);
  assert.equal(r.onScreen(), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  assert.equal(r.writes(), 0);
});

test('refreshReturnsBalanceBanner: רק כשהמקום שלו במסך; שגיאה בחישוב לא מפילה את מי שקרא לו; refreshLedgerBar קורא לו', () => {
  const r = CASE({ returns: [OLD()] });
  r.history();
  r.run(`let bannerCalls = 0; const realBanner = returnsBalanceBannerHtml; returnsBalanceBannerHtml = () => { bannerCalls++; return realBanner(); };`);
  // המקום במסך קיים — מחושב ונכתב לתוכו
  r.node('returnsBalanceBanner').innerHTML = 'ישן';
  r.run('refreshReturnsBalanceBanner()');
  assert.equal(r.run('bannerCalls'), 1);
  assert.equal(r.node('returnsBalanceBanner').innerHTML, GREEN(LINE));
  // refreshLedgerBar (אחרי כל שינוי במאזן: נייר שנשמר, שיוך, סגירת חודש) — מעדכן גם אותו
  r.node('returnsBalanceBanner').innerHTML = 'ישן';
  r.run('refreshLedgerBar()');
  assert.equal(r.run('bannerCalls'), 2);
  assert.equal(r.node('returnsBalanceBanner').innerHTML, GREEN(LINE));
  // שגיאה בחישוב: המסך נשאר כמו שהיה, ומי שקרא ממשיך
  const real = console.error; const errors = [];
  console.error = (...a) => errors.push(a);
  try {
    r.run(`returnsBalance = () => { throw new Error('boom'); };`);
    r.node('returnsBalanceBanner').innerHTML = 'ישן';
    assert.doesNotThrow(() => r.run('refreshReturnsBalanceBanner()'));
    assert.doesNotThrow(() => r.run('refreshLedgerBar()'));
  } finally { console.error = real; }
  assert.equal(r.node('returnsBalanceBanner').innerHTML, 'ישן');
  assert.equal(errors.length, 2);
  assert.match(String(errors[0][0]), /returns balance banner failed/);
  // במסך אחר, בלי המקום שלו — לא מחושב בכלל
  r.run(`const realGet = document.getElementById; document.getElementById = id => id === 'returnsBalanceBanner' ? null : realGet.call(document, id); bannerCalls = 0;`);
  assert.doesNotThrow(() => r.run('refreshReturnsBalanceBanner(); refreshLedgerBar();'));
  assert.equal(r.run('bannerCalls'), 0);
  assert.equal(r.writes(), 0);
});

test('המצב הכהה: הכותרת והשורה שבתיבה הירוקה של מסך המאזן קריאות (text-emerald-800 מקבל צבע בהיר)', () => {
  assert.match(html, /html\.dark \[data-ledger-top\] \.text-emerald-800 \{ color:#6ee7b7 !important; \}/);
});

test('הגרסה 183 ומעלה, כולל ההערה ב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 183, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
