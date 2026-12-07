// v184 — סגירת חודש מול החשבונית אינה משנה לאיזו תעודה נייר שייך.
// 6.12.2026: נמצא בדרך, בזמן העבודה על 183 (ונרשם שם ב"מה עוד פתוח"), על הגיבוי של בעל העסק: סגירת נובמבר שלחה את נייר
// הזיכוי 97836 מ-3.12 להחזרה מ-28.11 — שכבר זוכתה, בנייר 97623 מ-29.11 — והוציאה אותו מהמאזן. ההחזרה מ-2.12 נכתבה
// "ממתינה לתעודת זיכוי", "יתרה לטובתך" ירדה משני המסכים, ההחזרה מ-30.11 חזרה ל"ממתינה לאימות זיכוי" בכרטיס שלה, והסיכום
// החודשי של נובמבר ושל דצמבר השתנה. ושאלת בעל העסק באותו יום: "יש חזרות ששלחתי ואז רק אחרי שהתחלף חודש זיכו אותי עליהם —
// הזיכוי יהיה על החודש אחרי נכון? בדיוק כמו שזיכו".
// ארבעה דברים גרמו לזה (index.html: paperLedger, paperAttach, currentLedger, fullLedger, ledgerPre, ledgerTieStarts,
// ledgerOpenRemovedBy):
// 1. המאזן החי מתחיל אחרי החודש שנסגר, והניירות שמלפניו אינם נספרים בו. אבל לשיוך הוא רואה גם את ההחזרות של שלושת
//    השבועות שלפני — ובלי הניירות שלהן כל אחת מהן נראתה "עוד לא זוכתה", ונייר של החודש החדש נמשך אליה. מ-184 הוא מקבל
//    מהמאזן המלא את הניירות שמלפניו כפי ששובצו (opts.pre): הם לא נספרים בו, רק תופסים את המקום שלהם.
// 2. גם נייר של החודש החדש שכולו שייך לתעודה מהחודש הסגור (השורה האחרונה של ההחזרה מ-28.11 זוכתה ב-1.12) יצא מהמאזן בלי
//    להשאיר סימן. מ-184 המקום שתפס תפוס (beyond).
// 3. שני הכללים של 181 — עודף שמכסה החזרה שממתינה, ונייר שסוגר בדיוק את מה שפתוח — הכירו רק החזרות מתקופת המאזן החי,
//    ולכן הסגירה שינתה גם את המאזן המלא (הכרטיסים, הסיכום החודשי). מ-184: כל החזרה שהניירות שלה ידועים — מתחילת המאזן
//    כולו (known), גם בחודש שנסגר. רק מה שלפני תחילת המאזן כולו נשאר "לא ידוע", כמו קודם.
// 4. "בשוויון, החזרה מתוך תקופת המאזן קודמת" (128) נמדד במאזן המלא מול התחילה של עכשיו, לכל הניירות — ולכן סגירה של חודש
//    נוסף ביטלה הכרעה כזו בנייר ישן, והוא חזר ל"מתאים לכמה החזרות". מ-184 כל נייר מוכרע לפי התחילה שהייתה בתוקף בתקופה
//    שלו (tieStarts — מהסגירות שנרשמו). הכלל עצמו לא השתנה.
// מה שסגירה כן עושה, כמו תמיד: המאזן החי מתחיל ביום שאחריה, ומה שלפניו — ניירות, פריטים פתוחים, וגם יתרה לטובתך של החודש
// שנסגר (183) — יוצא ממנו; נייר שכל ההחזרות שלו בחודש הסגור יוצא איתן. הזיכוי נספר בחודש של הנייר (153), כמו קודם.
// כל הנתונים כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json), באותם מוצרים, כמויות, ימים ושעות כמו המקרה; מספרי
// הניירות מומצאים (99623 במקום 97623, 99696 במקום 97696, 99836 במקום 97836, 99880 במקום 97880). הגיבוי של המשתמש אינו במאגר.
// הרצה: TZ=Asia/Jerusalem node --test tests/month-close-attach-v184.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const name = code => (L.products.find(p => p.id === 'code_' + code) || {}).name || code;
const day = d => '2026-12-' + String(d).padStart(2, '0');
const NOV = '2026-11-30';

// closedThrough — עד איזה יום נסגר מול החשבונית; history — הסגירות שלפניה (ledgerClosedHistory); from — תחילת המאזן כולו
// (ledgerFrom; בלעדיו — ברירת המחדל, 1.9.2026)
function app(papersList, { returns = [], receipts = [], today = day(6), closedThrough = '', from = '', history = [] } = {}) {
  const r = runtime({ data: { ...fixture(), products: structuredClone(L.products) } });
  r.context.testL = structuredClone({ receipts, returns, papers: papersList });
  r.context.testWrites = [];
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '${today}'; ledgerClosedThrough = '${closedThrough}'; ledgerClosedHistory = ${JSON.stringify(history)}; ${from ? `ledgerFrom = '${from}';` : ''}
    runCloudTask = async (label, task) => { testWrites.push(task); return true; }; runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  r.close = d => r.run(`ledgerClosedThrough = '${d}'; ledgerInvalidate();`);
  // מה שהמאזן אומר: "[מצב] המשפט" (lg: המאזן החי, או 'fullLedger()' — המאזן המלא, שממנו הכרטיסים)
  r.items = (lg = 'currentLedger()') => r.j(`${lg}.items.map(i => '[' + i.state + '] ' + ledgerItemText(i, ${lg}, ledgerAllPapers(${lg})).text)`).map(strip);
  // השיוך שהמאזן חישב לנייר: "ההחזרה:תפקיד+החזרה נוספת:תפקיד [שורה>יעד*כמות …]" ('-' — שורה בלי שיוך; '!' — יעד שמחוץ
  // למאזן הזה, לא נספר בו; ' fill' — כלל "בדיוק מה שפתוח"). נייר שלא שובץ — המצב שלו ('outside', 'needs-attach')
  r.at = (number, lg = 'currentLedger()') => r.j(`(() => { const lg = ${lg}, id = 'paper_${number}', p = (lg.placed || []).find(x => x.id === id);
    return p ? (p.attach.id || '-') + ':' + p.attach.role + (p.attach.also || []).map(x => '+' + x.id + ':' + x.role).join('') + (p.attach.fill ? ' fill' : '') +
      ' [' + (p.attach.rowTargets || []).map(t => t.line + '>' + (t.id || '-') + (t.qty != null ? '*' + t.qty : '') + (t.outside ? '!' : '')).join(' ') + ']' : lg.states[id]; })()`);
  // כל הניירות: { מספר: שיוך }
  r.all = (lg = 'currentLedger()') => Object.fromEntries(r.j('papers.map(p => p.number)').map(n => [n.slice(-5), r.at(n, lg)]));
  r.states = () => r.j(`Object.fromEntries(returns.map(x => [x.id, returnStateNow(x)]))`);
  r.card = id => strip(r.run(`returnCardInReceipts(returns.find(x => x.id === '${id}'))`));
  r.line = () => r.run('ledgerFavorBalanceText()');
  r.onScreen = () => strip(r.node('returnsBalanceBanner').innerHTML);
  r.history = () => { r.run(`setView('receiptsHistory'); receiptHistoryFilter = 'all'; renderReceiptsHistory();`); return r.node('app').innerHTML; };
  r.ledgerTop = () => { r.run(`currentView = 'ledger'; renderLedger();`); const t = strip(r.node('app').innerHTML); return t.slice(0, t.indexOf('ניירות אחרונים') === -1 ? t.length : t.indexOf('ניירות אחרונים')).trim(); };
  // הסיכום החודשי (המרכזת): הסכומים, מה שפתוח, ההערה על החזרות שזוכו בחודש אחר, והשורה של כל מוצר
  r.month = m => r.j(`(() => { const d = receiptRangeData('${m}-01', monthLastDay('${m}'));
    const rows = {}; d.matrix.list.forEach(x => { if (x.code) rows[x.code] = [x.billed, x.sent, x.credited, x.openUnits || 0]; });
    return { net: d.netEx, fair: d.fairEx, credited: d.creditedEx, claimsEx: d.openClaimsEx, claimUnits: d.openClaimUnits, overUnits: d.overUnits,
      note: rangeReturnMovedHtml(d).replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim(), rows }; })()`);
  r.closeBox = m => strip(r.run(`monthCloseHtml(receiptRangeData('${m}-01', monthLastDay('${m}')))`));
  r.removedBy = d => r.run(`ledgerOpenRemovedBy('${d}')`);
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

const ASLI = name('238');
const LINE = n => 'יתרה לטובתך: ' + ASLI + ' ×' + n;
const CALM = n => '[info] עודף זיכוי על ' + ASLI + ' ×' + n + ' בהחזרה מ-2.12 (החזרת 1, זוכו ' + (1 + n) + ') — לטובתך, אין מה לבקש';
const WAIT512 = '[pending] ההחזרה מ-5.12 (3 מוצרים, 28 יח׳) — ממתינה לתעודת זיכוי';

// ===== המקרה, כמו בגיבוי של 6.12 =====
// נובמבר: ההחזרה מ-28.11 (נשלחה בערב) זוכתה בנייר 99623 מ-29.11 — חוץ משורה אחת (לחמניות מזונות ×1), שזוכתה בנייר 99696
// מ-1.12. ההחזרה מ-30.11 (אסלי ×1) לא זוכתה עד סוף החודש.
// דצמבר: ההחזרה מ-2.12 (אסלי ×1, עננים ×1); הנייר 99836 מ-3.12 (אסלי ×3, עננים ×1) זיכה אותה, את ההחזרה מ-30.11, ועוד
// אסלי אחד מיותר — "יתרה לטובתך: ברמן אסלי 5 פיתות ×1". ההחזרה מ-3.12 זוכתה בנייר 99880 מ-4.12; זו מ-5.12 עוד ממתינה.
const FULL2811 = [['238', 4], ['2387', 3], ['401', 2]];
const R2811 = (rows = FULL2811.concat([['1244', 1]])) => ret('ret_2811', '2026-11-28', '20:14', rows);
const P623 = () => credit('290099623', FULL2811, '2026-11-29', '2026-11-30T07:11:00');
const P696 = () => credit('290099696', [['1244', 1]], day(1), '2026-12-02T06:49:00');
const R3011 = () => ret('ret_3011', NOV, '07:59', [['238', 1]]);
const R212 = () => ret('ret_212', day(2), '07:28', [['238', 1], ['2387', 1]]);
const R312 = () => ret('ret_312', day(3), '08:05', [['238', 4], ['2387', 1], ['401', 6]]);
const R512 = () => ret('ret_512', day(5), '18:31', [['101', 8], ['339', 3], ['242', 17]]);
const P836 = (extra = {}) => credit('290099836', [['238', 3], ['2387', 1]], day(3), '2026-12-04T06:57:00', extra);
const P880 = () => credit('290099880', [['401', 6], ['238', 4], ['2387', 1]], day(4), '2026-12-06T06:53:00');
const RECS = () => [rec(day(6), '07:20'), rec(day(4), '07:07'), rec(day(3), '07:47'), rec(day(2), '07:19'), rec(day(1), '07:10'), rec(NOV, '07:58'), rec('2026-11-29', '07:28')];
const CASE = (more = {}) => app([P623(), P696(), P836(), P880()], { returns: [R512(), R312(), R212(), R3011(), R2811()], receipts: RECS(), ...more });
// השיוך של 99836, בכל מאזן: שתי ההחזרות, ואסלי אחד מיותר נשאר על הראשית
const AT836 = 'ret_212:main+ret_3011:main [0>ret_212*2 0>ret_3011*1 1>ret_212]';

test('המקרה: סגירת נובמבר אינה מזיזה את הנייר 99836 — ההחזרות מ-2.12 ומ-30.11 נשארות מזוכות, ו"יתרה לטובתך" נשארת כתובה', () => {
  const open = CASE(), closed = CASE({ closedThrough: NOV });
  // לפני הסגירה: המאזן החי והמאזן המלא אומרים אותו דבר
  assert.equal(open.at('290099836'), AT836);
  assert.equal(open.at('290099836', 'fullLedger()'), AT836);
  // אחרי הסגירה המאזן החי מתחיל ב-1.12: הניירות של נובמבר, והנייר מ-1.12 שכולו על ההחזרה מ-28.11, מחוץ לו; 99836 נשאר
  // במקומו — רק החלק של ההחזרה מ-30.11 אינו נספר במאזן הזה ('!')
  assert.equal(closed.run('currentLedger().start'), day(1));
  assert.deepEqual(closed.all(), { 99623: 'outside', 99696: 'outside', 99836: 'ret_212:main+ret_3011:main [0>ret_212*2 0>ret_3011*1! 1>ret_212]', 99880: 'ret_312:main [0>ret_312 1>ret_312 2>ret_312]' });
  // … והמאזן המלא (הכרטיסים, הסיכום החודשי) לא השתנה בכלל
  assert.deepEqual(closed.all('fullLedger()'), open.all('fullLedger()'));
  assert.deepEqual(closed.all('fullLedger()'), { 99623: 'ret_2811:main [0>ret_2811 1>ret_2811 2>ret_2811]', 99696: 'ret_2811:side [0>ret_2811]', 99836: AT836, 99880: 'ret_312:main [0>ret_312 1>ret_312 2>ret_312]' });
  for (const [label, r] of [['לפני הסגירה', open], ['אחרי הסגירה', closed]]) {
    assert.deepEqual(r.items(), [WAIT512, CALM(1)], label);
    assert.equal(r.line(), LINE(1), label);
    assert.deepEqual(r.states(), { ret_512: 'credit', ret_312: 'done', ret_212: 'done', ret_3011: 'done', ret_2811: 'done' }, label);
    assert.match(r.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה · עודף זיכוי 1 יח׳ 2\.12\.2026 · 07:28 זוכתה בנייר 99836 מ-3\.12 .*\(החזרת 1, זוכו 2\) — לטובתך, אין מה לבקש/, label);
    assert.match(r.card('ret_312'), /^תעודת חזרות \/ זיכוי זוכתה — נייר 99880 3\.12\.2026 · 08:05 /, label);
    assert.match(r.ledgerTop(), new RegExp('אין מה לבקש מברמן ' + LINE(1) + ' '), label);
  }
  // הכרטיסים של נובמבר: לפני הסגירה — מזוכות; אחריה — עדיין מזוכות (המצב מהמאזן המלא), והכותרת אומרת שהחודש נסגר
  assert.match(open.card('ret_3011'), /^תעודת חזרות \/ זיכוי זוכתה — נייר 99836 30\.11\.2026 · 07:59 .*נייר הזיכוי 99836 מ-3\.12 צולם ומתאים — ההחזרה זוכתה \(בנייר אחד יחד עם ההחזרה מ-2\.12\)/);
  assert.match(open.card('ret_2811'), /^תעודת חזרות \/ זיכוי זוכתה — 2 ניירות 28\.11\.2026 · 20:14 זוכתה בניירות 99623 מ-29\.11, 99696 מ-1\.12 הוחזרו · זוכו 10 · 10 ✓/);
  assert.match(closed.card('ret_3011'), /^תעודת חזרות \/ זיכוי זוכתה .*30\.11\.2026 · 07:59 .*נייר הזיכוי 99836 מ-3\.12 צולם ומתאים — ההחזרה זוכתה \(בנייר אחד יחד עם ההחזרה מ-2\.12\)/);
  assert.doesNotMatch(closed.card('ret_3011'), /ממתינה/);
  assert.match(closed.card('ret_2811'), /^תעודת חזרות \/ זיכוי זוכתה .*28\.11\.2026 · 20:14 זוכתה בניירות 99623 מ-29\.11, 99696 מ-1\.12 הוחזרו · זוכו 10 · 10 ✓/);
  // "פתח מחדש" — הכול כמו לפני הסגירה
  closed.close('');
  assert.deepEqual(closed.all(), open.all());
  assert.deepEqual(closed.items(), open.items());
  assert.equal(open.writes() + closed.writes(), 0, 'חישוב בלבד — שום דבר לא נכתב לענן');
});

test('הסיכום החודשי של נובמבר ושל דצמבר זהה לפני הסגירה ואחריה: הזיכוי נספר בחודש של הנייר, "בדיוק כמו שזיכו"', () => {
  const open = CASE(), closed = CASE({ closedThrough: NOV });
  const nov = open.month('2026-11'), dec = open.month('2026-12');
  assert.deepEqual(closed.month('2026-11'), nov);
  assert.deepEqual(closed.month('2026-12'), dec);
  // נובמבר: שתי היחידות שזוכו בדצמבר (מזונות ×1 ב-1.12, אסלי ×1 ב-3.12) אינן חוסר שלו — הן נספרות בחודש של הזיכוי
  assert.equal(nov.note, '1 יח׳ מההחזרה מ-30.11 זוכו ב-3.12 — נספרות בחודש של הזיכוי 1 יח׳ מההחזרה מ-28.11 זוכו ב-1.12 — נספרות בחודש של הזיכוי');
  assert.deepEqual([nov.claimUnits, nov.overUnits], [0, 0]);
  assert.deepEqual(nov.rows['238'].slice(1), [4, 4, 0], 'אסלי בנובמבר: הוחזרו (שנספרים בו) 4, זוכו 4');
  // דצמבר: הן כלולות בו, ונשאר בו האסלי המיותר — עודף 1
  assert.equal(dec.note, 'כולל 1 יח׳ מההחזרה מ-30.11 שזוכו ב-3.12 כולל 1 יח׳ מההחזרה מ-28.11 שזוכו ב-1.12');
  assert.deepEqual(dec.rows['238'].slice(1), [6, 7, -1], 'אסלי בדצמבר: 1 (30.11) + 1 (2.12) + 4 (3.12) הוחזרו, 3 + 4 זוכו');
  assert.equal(dec.overUnits, 1);
  assert.equal(open.writes() + closed.writes(), 0);
});

test('נייר של החודש החדש אינו נמשך להחזרה שכבר זוכתה בחודש הסגור — בין אם הנייר שזיכה אותה מודפס בחודש הסגור ובין אם בחדש', () => {
  // ההחזרה מ-28.11 זוכתה כולה; בדצמבר — ההחזרה מ-2.12 והנייר 99836, שנכנס כולו גם בהחזרה מ-28.11 (אסלי ×4, עננים ×3).
  // עד 183, אחרי סגירת נובמבר, ההחזרה מ-28.11 נראתה "עוד לא זוכתה", והנייר נזקף לה ויצא מהמאזן
  const AT = 'ret_212:main [0>ret_212 1>ret_212]';
  const check = (label, paper2811) => {
    const mk = more => app([paper2811, P836()], { returns: [R212(), R2811(FULL2811)], receipts: RECS(), ...more });
    const open = mk(), closed = mk({ closedThrough: NOV });
    for (const [when, r] of [['לפני הסגירה', open], ['אחרי הסגירה', closed]]) {
      assert.equal(r.at('290099836'), AT, label + ' — ' + when);
      assert.equal(r.at('290099836', 'fullLedger()'), AT, label + ' — ' + when);
      assert.deepEqual(r.items(), [CALM(2)], label + ' — ' + when);
      assert.equal(r.line(), LINE(2), label + ' — ' + when);
      assert.deepEqual(r.states(), { ret_212: 'done', ret_2811: 'done' }, label + ' — ' + when);
    }
    // הנייר של ההחזרה מ-28.11 אינו נספר במאזן החי שאחרי הסגירה — הוא רק תופס בו את המקום שלו
    assert.equal(closed.at(paper2811.number), 'outside', label);
    assert.equal(closed.at(paper2811.number, 'fullLedger()'), 'ret_2811:main [0>ret_2811 1>ret_2811 2>ret_2811]', label);
    assert.equal(open.writes() + closed.writes(), 0);
  };
  check('נייר מ-29.11 (מהחודש הסגור)', P623());
  check('נייר מ-1.12 (מהחודש החדש, כולו על ההחזרה מהחודש הסגור)', credit('290099700', FULL2811, day(1), '2026-12-02T06:49:00'));
});

test('החזרה מהחודש הסגור שזוכתה בנייר של החודש החדש אינה "ממתינה": העודף של הנייר הבא אינו מזכה אותה פעם שנייה', () => {
  // ההחזרה מ-30.11 (אסלי ×1) זוכתה בנייר משלה מ-1.12. הנייר 99836 (עודף אסלי ×2 על ההחזרה מ-2.12) אינו מזכה אותה שוב:
  // העודף נשאר 2 — במאזן החי כמו במלא, לפני הסגירה ואחריה
  const mk = more => app([credit('290099700', [['238', 1]], day(1), '2026-12-02T06:49:00'), P836()], { returns: [R212(), R3011()], receipts: RECS(), ...more });
  const open = mk(), closed = mk({ closedThrough: NOV });
  for (const [when, r] of [['לפני הסגירה', open], ['אחרי הסגירה', closed]]) {
    assert.equal(r.at('290099836'), 'ret_212:main [0>ret_212 1>ret_212]', when);
    assert.equal(r.at('290099836', 'fullLedger()'), 'ret_212:main [0>ret_212 1>ret_212]', when);
    assert.equal(r.at('290099700', 'fullLedger()'), 'ret_3011:main [0>ret_3011]', when);
    assert.deepEqual(r.items(), [CALM(2)], when);
    assert.equal(r.line(), LINE(2), when);
    assert.deepEqual(r.states(), { ret_212: 'done', ret_3011: 'done' }, when);
  }
  assert.equal(closed.at('290099700'), 'outside');
  // … וכשההחזרה מ-30.11 באמת עוד ממתינה (בלי הנייר מ-1.12) — אחד מהעודף הוא שלה, גם אחרי שנובמבר נסגר (עד 183: רק לפני)
  const wait = more => app([P836()], { returns: [R212(), R3011()], receipts: RECS(), ...more });
  for (const [when, r] of [['לפני הסגירה', wait()], ['אחרי הסגירה', wait({ closedThrough: NOV })]]) {
    assert.equal(r.at('290099836', 'fullLedger()'), AT836, when);
    assert.deepEqual(r.items(), [CALM(1)], when);
    assert.equal(r.line(), LINE(1), when);
    assert.deepEqual(r.states(), { ret_212: 'done', ret_3011: 'done' }, when);
  }
  assert.equal(open.writes() + closed.writes(), 0);
});

// שלוש החזרות שבנייר של כל אחת נשכחה שורה אחת, ונייר משלים אחד מ-3.12 בדיוק על שלוש השורות (181: בלי "לאיזו החזרה?")
const A1 = () => ret('ret_a1', '2026-11-29', '19:30', [['238', 2], ['349', 1]]);
const A2 = () => ret('ret_a2', NOV, '19:30', [['2381', 2], ['101', 1]]);
const A3 = () => ret('ret_a3', day(1), '19:30', [['233', 2], ['2387', 1]]);
const FILL = () => [credit('290099911', [['238', 2]], NOV), credit('290099912', [['2381', 2]], day(1)), credit('290099913', [['233', 2]], day(2)), credit('290099951', [['349', 1], ['101', 1], ['2387', 1]], day(3))];
const SERIES = (more = {}) => app(FILL(), { returns: [A3(), A2(), A1()], today: day(4), ...more });

test('בכל יום סגירה: המאזן המלא אינו משתנה, והמאזן החי משבץ את הניירות שאחריה בדיוק כמוהו', () => {
  const days = ['2026-11-27', '2026-11-28', '2026-11-29', NOV, day(1), day(2), day(3), day(4), day(5)];
  for (const [label, mk] of [['המקרה', CASE], ['הנייר המשלים', SERIES]]) {
    const ref = mk().all('fullLedger()');
    const docDay = mk().j(`Object.fromEntries(papers.map(p => [p.numerator, p.docDay]).concat(returns.map(x => [x.id, ledgerReturnDay(x)])))`);
    for (const c of days) {
      const r = mk({ closedThrough: c }), live = r.all(), tag = label + ', סגירה עד ' + c;
      assert.deepEqual(r.all('fullLedger()'), ref, tag + ' — המאזן המלא');
      for (const n of Object.keys(ref)) {
        const rets = [...new Set(ref[n].match(/ret_\w+/g))];
        // נייר שמלפני הסגירה, או שכל ההחזרות שלו מלפניה — מחוץ למאזן החי; כל נייר אחר — אותו שיוך, ורק היעדים שמלפניה מסומנים
        if (docDay[n] <= c || rets.every(id => docDay[id] <= c)) { assert.equal(live[n], 'outside', tag + ' — נייר ' + n); continue; }
        assert.equal(live[n].replace(/!/g, ''), ref[n], tag + ' — נייר ' + n);
        const marked = (live[n].match(/>ret_\w+(\*\d+)?!/g) || []).map(t => t.match(/ret_\w+/)[0]);
        assert.deepEqual([...new Set(marked)].sort(), rets.filter(id => docDay[id] <= c).sort(), tag + ' — היעדים שמחוץ למאזן, נייר ' + n);
      }
    }
  }
});

test('הנייר המשלים שסוגר בדיוק את מה שפתוח משני צדי הגבול נשאר בלי שאלה אחרי הסגירה (עד 183: "מתאים לכמה החזרות")', () => {
  const AT = 'ret_a3:side+ret_a1:side+ret_a2:side fill [0>ret_a1 1>ret_a2 2>ret_a3]';
  const open = SERIES(), closed = SERIES({ closedThrough: NOV });
  assert.equal(open.at('290099951'), AT);
  assert.equal(closed.at('290099951'), 'ret_a3:side+ret_a1:side+ret_a2:side fill [0>ret_a1! 1>ret_a2! 2>ret_a3]');
  assert.equal(closed.at('290099951', 'fullLedger()'), AT);
  for (const [when, r] of [['לפני הסגירה', open], ['אחרי הסגירה', closed]]) {
    assert.deepEqual(r.items(), [], when);
    assert.deepEqual(r.states(), { ret_a3: 'done', ret_a2: 'done', ret_a1: 'done' }, when);
    assert.equal(r.run(`paperAttachShown(papers.find(x => x.id === 'paper_290099951'))`), 'זיכוי משלים להחזרות מ-29.11 (1 יח׳) ומ-30.11 (1 יח׳) ומ-1.12 (1 יח׳)', when);
  }
  // … גם כשהוא נעצר בתורו על השאלה ונבדק שוב אחרי שכל שאר הניירות שויכו (181): ההחזרה מ-2.12 (לחם עננים ×2) עוד "פתוחה"
  // כשמגיע תורו, והנייר שלה (99952, מאותו יום) בא אחריו
  const second = more => app(FILL().concat([credit('290099952', [['349', 2], ['401', 3]], day(3))]), { returns: [ret('ret_b', day(2), '19:30', [['349', 2], ['401', 3]]), A3(), A2(), A1()], today: day(4), ...more });
  assert.equal(second().at('290099951'), AT);
  assert.equal(second({ closedThrough: NOV }).at('290099951'), 'ret_a3:side+ret_a1:side+ret_a2:side fill [0>ret_a1! 1>ret_a2! 2>ret_a3]');
  assert.deepEqual(second({ closedThrough: NOV }).items(), []);
  assert.equal(open.writes() + closed.writes(), 0);
});

test('רק מה שלפני תחילת המאזן כולו נשאר "לא ידוע": שם החזרה בלי נייר אינה "ממתינה", והנייר המשלים עדיין שואל — כמו עד 183', () => {
  // המאזן כולו מתחיל ב-1.12 (אין חודש סגור): מה שזוכה בהחזרה מ-30.11 אינו ידוע — העודף של 99836 נשאר שלם על ההחזרה מ-2.12
  const r = app([P836()], { returns: [R212(), R3011()], receipts: RECS(), from: day(1) });
  assert.equal(r.run('ledgerLiveStart()'), day(1));
  assert.deepEqual(r.j('ledgerPre(ledgerLiveStart())'), {}, 'המאזן החי מתחיל בתחילת המאזן — אין מה לדעת על מה שלפניו');
  assert.equal(r.at('290099836'), 'ret_212:main [0>ret_212 1>ret_212]');
  assert.deepEqual(r.items(), [CALM(2)]);
  // … ואותם נתונים כשהמאזן מתחיל ב-1.9 ונובמבר נסגר: ההחזרה מ-30.11 ידועה כממתינה, ואחד מהעודף שלה
  const known = app([P836()], { returns: [R212(), R3011()], receipts: RECS(), closedThrough: NOV });
  // (v188: ledgerPre מוסיף גם preGaps — מה שעוד פתוח בכל תעודה שלפני 1.12, לפי המאזן המלא: ההחזרה מ-30.11 סגורה, כי הנייר
  // 99836 מ-3.12 זיכה אותה)
  assert.deepEqual(known.j('ledgerPre(ledgerLiveStart())'), { pre: [], knownFrom: '2026-09-01',
    preGaps: { 'receipt:rc_2026-11-30_07:58|code_101': 0, 'receipt:rc_2026-11-29_07:28|code_101': 0, 'return:ret_3011|code_238': 0 } }, 'אין נייר מלפני 1.12 — אבל היום ידוע');
  assert.equal(known.at('290099836'), 'ret_212:main+ret_3011:main [0>ret_212*2 0>ret_3011*1! 1>ret_212]');
  assert.deepEqual(known.items(), [CALM(1)]);
  // היום הראשון של המאזן עצמו ידוע: המאזן מתחיל ב-30.11, והיום הזה נסגר — ההחזרה מ-30.11 ממתינה, ואחד מהעודף שלה
  const first = app([P836()], { returns: [R212(), R3011()], receipts: RECS(), from: NOV, closedThrough: NOV });
  assert.deepEqual(first.j('ledgerPre(ledgerLiveStart())'), { pre: [], knownFrom: NOV, preGaps: { 'receipt:rc_2026-11-30_07:58|code_101': 0, 'return:ret_3011|code_238': 0 } });
  assert.equal(first.at('290099836'), 'ret_212:main+ret_3011:main [0>ret_212*2 0>ret_3011*1! 1>ret_212]');
  // הנייר המשלים: ההחזרה מ-29.11 מלפני תחילת המאזן (30.11) — שאלה
  const ask = SERIES({ from: NOV });
  assert.equal(ask.at('290099951'), 'needs-attach');
  assert.equal(ask.items()[0], '[pending] נייר הזיכוי 99951 מ-3.12 מתאים לכמה החזרות — לא נספר עד שתבחר לאיזו');
  assert.equal(r.writes() + known.writes() + ask.writes(), 0);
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

test('"סגור את נובמבר מול החשבונית" בכפתור: שום פריט פתוח לא יוצא, והמסך — הבאנר, היתרה, הכרטיסים — נשאר כמו שהיה; "פתח מחדש" גם', async () => {
  const r = withConfig(CASE());
  r.history();
  const banner = r.onScreen(), items = r.items(), states = r.states(), dec = r.month('2026-12');
  assert.match(banner, new RegExp(LINE(1)));
  // התיבה שבסיכום החודשי של נובמבר מציעה לסגור — בלי "פריטים פתוחים ייצאו"
  assert.equal(r.closeBox('2026-11'), 'השווית את נובמבר 2026 לחשבונית? סגור את החודש — המאזן ימשיך מ-1.12.2026, והחודש הזה כבר לא יופיע בו. סגור את נובמבר 2026 מול החשבונית');
  r.run(`closeLedgerMonth('${NOV}')`);
  assert.equal(r.node('confirmMsg').textContent, 'המאזן ימשיך מ-1.12.2026. ניירות ופריטים עד 30.11.2026 ייצאו ממנו (המרכזת של החודש לא משתנה). אפשר לפתוח מחדש.');
  await confirm(r);
  assert.deepEqual(r.context.testWrites.map(w => [w.op, w.mode, w.day]), [['ledger-close', 'close', NOV]]);
  assert.equal(r.run('ledgerClosedThrough'), NOV);
  assert.equal(r.run('currentLedger().start'), day(1));
  assert.equal(r.onScreen(), banner, 'הבאנר שעל המסך — עם היתרה — לא השתנה');
  assert.deepEqual(r.items(), items);
  assert.deepEqual(r.states(), states);
  assert.deepEqual(r.month('2026-12'), dec);
  assert.match(r.ledgerTop(), new RegExp('מ-1\\.12 · עד 30\\.11 נסגר מול החשבונית .*' + LINE(1) + ' '));
  assert.equal(r.closeBox('2026-11'), 'נובמבר 2026 נסגר מול החשבונית ✓ המאזן מתחיל מ-1.12.2026. ניירות ופריטים עד 30.11.2026 כבר לא בו. פתח מחדש');
  // "פתח מחדש"
  r.run(`currentView = 'receiptsHistory'; reopenLedgerMonth('${NOV}')`);
  await confirm(r);
  assert.equal(r.run('ledgerClosedThrough'), '');
  assert.equal(r.onScreen(), banner);
  assert.deepEqual(r.items(), items);
  assert.deepEqual(r.states(), states);
});

test('"כמה פריטים פתוחים ייצאו בסגירה" נספר על המאזן שאחרי הסגירה כמו שהוא באמת יהיה', () => {
  // עודף שעוד צריך לבדוק (ה"ביקורת" של הנייר לא נקראה) על ההחזרה מ-2.12 — פריט פתוח של דצמבר. עד 183 הסגירה של נובמבר
  // "הוציאה" אותו (הנייר נזקף להחזרה מ-28.11), והתיבה הזהירה על פריט שייצא
  const r = app([P623(), P836(UNSURE)], { returns: [R212(), R2811(FULL2811)], receipts: RECS() });
  const RED = '[problem] עודף זיכוי על ' + ASLI + ' ×2 בהחזרה מ-2.12 (החזרת 1, זוכו 3) — לבדוק שהנייר נקרא נכון';
  assert.deepEqual(r.items(), [RED]);
  assert.equal(r.removedBy(NOV), 0);
  assert.doesNotMatch(r.closeBox('2026-11'), /ייצא/);
  r.close(NOV);
  assert.deepEqual(r.items(), [RED], 'ואחרי הסגירה הוא באמת עדיין שם');
  // פריט שבאמת יוצא: ההחזרה מ-12.11 שלא הגיעה לה תעודת זיכוי. עד 191: "פריט אחד פתוח במאזן ייצא ממנו בסגירה"; מ-192 זה
  // חוסר — לפני הסגירה תופיע עליו שאלה ("זוכה" / "עובר לדצמבר")
  const old = app([P623(), P836()], { returns: [R212(), R2811(FULL2811), ret('ret_1211', '2026-11-12', '19:30', [['349', 2]])], receipts: RECS() });
  assert.equal(old.removedBy(NOV), 1);
  assert.match(old.closeBox('2026-11'), /יש חוסר פתוח — לפני הסגירה תופיע עליו שאלה: זוכה, או עובר לדצמבר\./);
  assert.doesNotMatch(old.closeBox('2026-11'), /ייצא/);
  assert.equal(old.removedBy('2026-11-11'), 0, 'סגירה עד 11.11 — ההחזרה מ-12.11 נשארת');
  // ההערכה עולה חישוב אחד — המאזן החי של "אחרי הסגירה"; מה שלפניו בא מהמאזן המלא שכבר חושב (לכרטיסים)
  old.run(`let ledgerRuns = 0; const realLedger = paperLedger; paperLedger = o => { ledgerRuns++; return realLedger(o); };`);
  const runs = code => { const a = old.run('ledgerRuns'); old.run(code); return old.run('ledgerRuns') - a; };
  assert.equal(runs(`ledgerOpenRemovedBy('${NOV}')`), 1);
  assert.equal(runs(`ledgerOpenRemovedBy('2026-11-29')`), 1);
  assert.equal(r.writes() + old.writes(), 0);
});

test('המחיר: המאזן המלא מחושב פעם אחת ומשמש את שניהם — מ-188 גם כשאין אף נייר מלפני תחילת המאזן החי', () => {
  const count = r => { r.run(`let ledgerRuns = 0; const realLedger = paperLedger; paperLedger = o => { ledgerRuns++; return realLedger(o); }; ledgerInvalidate();`);
    return code => { const a = r.run('ledgerRuns'); r.run(code); return r.run('ledgerRuns') - a; }; };
  // נובמבר סגור ויש בו ניירות: המאזן החי צריך את המאזן המלא (2), והכרטיסים מקבלים אותו מוכן (0)
  let runs = count(CASE({ closedThrough: NOV }));
  assert.equal(runs('currentLedger()'), 2);
  assert.equal(runs('fullLedger(); currentLedger(); fullLedger();'), 0);
  // אין חודש סגור: המאזן החי לבדו (1)
  runs = count(CASE());
  assert.equal(runs('currentLedger()'), 1);
  assert.equal(runs('fullLedger()'), 1);
  // אוקטובר סגור, והנייר הראשון מ-29.11: עד 187 — המאזן החי לבדו (1). מ-188 גם כאן המאזן החי שואל את המאזן המלא מה עוד
  // פתוח בתעודות שלפניו (preGaps: נייר של החודש החדש, או תשובה, סוגרים גם תעודה של החודש הסגור) — 2, והכרטיסים מקבלים אותו
  // מוכן (0). בשימוש רגיל הכרטיסים מחשבים אותו בכל מקרה
  runs = count(CASE({ closedThrough: '2026-10-31' }));
  assert.equal(runs('currentLedger()'), 2);
  assert.equal(runs('fullLedger(); currentLedger(); fullLedger();'), 0);
});

test('זיכוי על חוסר בקליטה מהחודש הסגור שהודפס בחודש החדש תופס את החוסר: הנייר הבא על אותו מוצר אינו נמשך אליו', () => {
  // במשלוח של 30.11 חויבו 10 לחם עננים והגיעו 8. הנייר 99810 מ-1.12 (לחם עננים ×2) זיכה את החוסר. הנייר 99811 מ-3.12, שוב
  // לחם עננים ×2, אינו שייך לשום דבר — עודף. עד 183, אחרי סגירת נובמבר, החוסר נראה "עוד לא זוכה", והנייר השני נזקף לו ויצא
  const mk = more => app([credit('290099810', [['349', 2]], day(1), '2026-12-02T06:49:00'), credit('290099811', [['349', 2]], day(3), '2026-12-04T06:57:00')],
    { receipts: [rec(day(3), '07:47'), rec(day(2), '07:19'), rec(day(1), '07:10'), { ...rec(NOV, '07:58', [['101', 10, 10], ['349', 8, 10]]), id: 'rc_short' }], ...more });
  const SURPLUS = '[problem] עודף זיכוי: ברמן זיכתה ' + name('349') + ' ×2 שלא החזרת — לבדוק שהנייר נקרא נכון';
  const open = mk(), closed = mk({ closedThrough: NOV });
  assert.deepEqual(open.all(), { 99810: '-:null [0>rc_short]', 99811: '-:null [0>-]' });
  assert.deepEqual(closed.all('fullLedger()'), open.all());
  assert.deepEqual(closed.all(), { 99810: 'outside', 99811: '-:null [0>-]' });
  assert.deepEqual(open.items(), [SURPLUS]);
  assert.deepEqual(closed.items(), [SURPLUS]);
  assert.equal(open.writes() + closed.writes(), 0);
});

test('בשוויון בין שתי החזרות זהות משני צדי חודש שנסגר — ההכרעה (128) נשארת גם אחרי שנסגר החודש שאחריו', () => {
  // אסלי ×1 הוחזר ב-30.11 וגם ב-2.12; הנייר 99800 מ-3.12 (אסלי ×1) מתאים לשתיהן באותה מידה
  const mk = more => app([credit('290099800', [['238', 1]], day(3), '2026-12-04T06:57:00')], { returns: [ret('ret_212', day(2), '07:28', [['238', 1]]), R3011()], receipts: RECS(), ...more });
  // בלי חודש סגור — שאלה, כמו תמיד
  const open = mk();
  assert.equal(open.at('290099800'), 'needs-attach');
  assert.deepEqual(open.j('ledgerTieStarts()'), ['2026-09-01']);
  // נובמבר נסגר: ההחזרה שבחודש הפתוח קודמת (128) — הנייר שלה, בלי שאלה. זה לא השתנה
  const nov = mk({ closedThrough: NOV });
  assert.deepEqual(nov.j('ledgerTieStarts()'), [day(1), day(1)]);
  assert.equal(nov.at('290099800'), 'ret_212:main [0>ret_212]');
  assert.equal(nov.at('290099800', 'fullLedger()'), 'ret_212:main [0>ret_212]');
  assert.match(nov.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה — נייר 99800 2\.12\.2026 · 07:28 /);
  const dec = nov.month('2026-12');
  assert.deepEqual(dec.rows['238'], [0, 1, 1, 0], 'בסיכום של דצמבר: הוחזר 1 (2.12), זוכה 1 — הנייר נספר');
  // גם דצמבר נסגר (2.1.2027): עד 183 שתי ההחזרות כבר "מלפני" — הנייר חזר ל"מתאים לכמה החזרות", הכרטיס של 2.12 חזר
  // ל"ממתינה לאימות זיכוי", והסיכום של דצמבר — שכבר הושווה לחשבונית — השתנה. מ-184 הנייר מוכרע לפי התחילה של התקופה שלו
  const jan = mk({ closedThrough: '2026-12-31', history: [NOV], today: '2027-01-02' });
  assert.deepEqual(jan.j('ledgerTieStarts()'), [day(1), '2027-01-01', '2027-01-01']);
  assert.equal(jan.at('290099800'), 'outside');
  assert.equal(jan.at('290099800', 'fullLedger()'), 'ret_212:main [0>ret_212]');
  assert.match(jan.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה /);
  assert.doesNotMatch(jan.card('ret_212'), /ממתינה/);
  assert.deepEqual(jan.month('2026-12'), dec, 'הסיכום של דצמבר — כמו שהושווה לחשבונית');
  // נובמבר לא נסגר אף פעם בנפרד (אין סגירה רשומה בין שתי ההחזרות) — הנייר היה שאלה כל הזמן, ונשאר שאלה
  assert.equal(mk({ closedThrough: '2026-12-31', today: '2027-01-02' }).at('290099800', 'fullLedger()'), 'needs-attach');
  // כמה סגירות: לכל נייר — האחרונה שאינה אחרי היום שלו
  const many = mk({ closedThrough: '2026-12-31', history: ['2026-09-30', '2026-10-31', NOV], today: '2027-01-02' });
  assert.deepEqual(many.j('ledgerTieStarts()'), ['2026-10-01', '2026-11-01', day(1), '2027-01-01', '2027-01-01']);
  assert.equal(many.at('290099800', 'fullLedger()'), 'ret_212:main [0>ret_212]');
  // נייר מהיום הראשון של התקופה (1.12) שייך לה: ההחזרה מ-1.12 (נשלחה לפני שהנהג הגיע) קודמת לזו מ-30.11
  const first = more => app([credit('290099800', [['238', 1]], day(1), '2026-12-02T06:49:00')], { returns: [ret('ret_112', day(1), '06:30', [['238', 1]]), R3011()], receipts: RECS(), ...more });
  assert.equal(first().at('290099800'), 'needs-attach');
  assert.equal(first({ closedThrough: NOV }).at('290099800', 'fullLedger()'), 'ret_112:main [0>ret_112]');
  assert.equal(first({ closedThrough: NOV }).at('290099800'), 'ret_112:main [0>ret_112]');
  assert.equal(first({ closedThrough: '2026-12-31', history: [NOV], today: '2027-01-02' }).at('290099800', 'fullLedger()'), 'ret_112:main [0>ret_112]');
  assert.equal(open.writes() + nov.writes() + jan.writes() + many.writes(), 0);
});

test('הכרעה לפי תחילת המאזן כולו (החזרה מלפניו מול החזרה שבו) נשארת אחרי סגירת החודש', () => {
  // המאזן מתחיל ב-15.11. אסלי ×1 הוחזר ב-14.11 (לפניו) וב-16.11; הנייר 99801 מ-17.11 מתאים לשתיהן — זו שבמאזן קודמת
  const mk = more => app([credit('290099801', [['238', 1]], '2026-11-17', '2026-11-18T06:57:00')],
    { returns: [ret('ret_1611', '2026-11-16', '07:28', [['238', 1]]), ret('ret_1411', '2026-11-14', '07:59', [['238', 1]])], receipts: [rec('2026-11-17', '07:00'), rec('2026-11-16', '07:00')], from: '2026-11-15', ...more });
  const open = mk(), closed = mk({ closedThrough: NOV });
  assert.equal(open.at('290099801'), 'ret_1611:main [0>ret_1611]');
  // אחרי סגירת נובמבר (עד 183: "מתאים לכמה החזרות", וההחזרה מ-16.11 חזרה ל"ממתינה")
  assert.equal(closed.at('290099801'), 'outside');
  assert.equal(closed.at('290099801', 'fullLedger()'), 'ret_1611:main [0>ret_1611]');
  assert.deepEqual(closed.states(), open.states());
  assert.deepEqual(closed.states(), { ret_1611: 'done', ret_1411: 'credit' });
  assert.equal(open.writes() + closed.writes(), 0);
});

test('paperAttach: known — מאיזה יום הניירות של ההחזרות ידועים; בלעדיו — מתחילת המאזן החי (start), כמו עד 183', () => {
  // ההחזרה מ-30.11 (אסלי ×1) בלי נייר, לפני start (1.12); הנייר 99836 עם עודף אסלי ×2 על ההחזרה מ-2.12
  const r = app([P836()], { returns: [R212(), R3011()], receipts: RECS() });
  const rets = known => r.j(`(() => { const a = paperAttach(papers[0], ledgerDocBase(receipts, returns), [], null, '${day(1)}'${known ? ", '" + known + "'" : ''}); return [a.id].concat((a.also || []).map(x => x.id)); })()`);
  assert.deepEqual(rets(), ['ret_212'], 'בלי known: ההחזרה מלפני start אינה "ממתינה"');
  assert.deepEqual(rets(day(1)), ['ret_212']);
  assert.deepEqual(rets('2026-09-01'), ['ret_212', 'ret_3011'], 'ידועה — ממתינה, ואחד מהעודף שלה');
  assert.deepEqual(rets(NOV), ['ret_212', 'ret_3011'], 'היום עצמו ידוע');
});

test('הגרסה 184 ומעלה, כולל ההערה ב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 184, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
