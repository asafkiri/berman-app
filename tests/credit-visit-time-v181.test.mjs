// v181 — נייר זיכוי לא נזקף להחזרה שנשלחה אחרי שהנהג כבר היה, ונייר שסוגר בדיוק את מה שפתוח לא שואל "לאיזו החזרה?".
// 6.12.2026, בעל העסק, עם צילום של נייר הזיכוי 97880 (4.12, 04:55: פיתות כוסמין ×6, ברמן אסלי ×4, פיתות עננים ×1) וגיבוי:
// "אני באמת לא מבין מה הוא רוצה ממני מהחזרות. הוא אומר שהחזרות מתאימות לכמה חזרות, ובאמת הם מתאימות לכמה חזרות כי זה כל
// מה שהיה חסר שבוע שעבר … שלחתי לנהג כל מה שהוא לא זיכה … הוא זיכה היום. אז מה הבעיה".
// מה קרה: ההחזרות מ-30.11 (אסלי ×1) ומ-2.12 (אסלי ×1, עננים ×1) חיכו לנהג. ביום חמישי 3.12 הוא היה בבוקר, לקח אותן והדפיס
// את נייר 97836 (אסלי ×3, עננים ×1). המשלוח של אותו בוקר נקלט ב-07:47, וב-08:05 נשלחה ההחזרה של 3.12 (אסלי ×4, עננים ×1,
// כוסמין ×6) — אחרי שהנהג כבר היה. 97836 צולם רק ביום שישי, והשעה המודפסת לא נקראת ממנו, אז עד v180 הוא נזקף להחזרה של 3.12
// עצמו (שתי שורות "מתאימות" לה): "חסר זיכוי על ברמן אסלי ×1, פיתות כוסמין ×6 מההחזרה של 3.12 — לבקש זיכוי מהנהג", וגם "חסר
// זיכוי על ההחזרה מ-30.11" — שתי התראות שווא. וכשצולם ביום ראשון הנייר של 4.12 — בדיוק ההחזרה של 3.12 — כבר לא היה לו
// מקום: "נייר הזיכוי 97880 מ-4.12 מתאים לכמה החזרות — לא נספר עד שתבחר לאיזו".
// מ-v181, ארבעה דברים (index.html: ledgerReceivedAt, paperCutTs, paperAttach, paperLedger):
// 1. הביקור של הנהג — גם לפי הקליטה: החזרה שנשלחה אחרי שהמשלוח של אותו יום כבר נקלט אינה על נייר של אותו יום (בכל
//    החיפושים של השיוך, גם בהחזרה אחת — שם עד v180 לא נבדקה שעה בכלל). שעה מודפסת ידועה — היא לבדה קובעת.
// 2. נייר שלא נמצא לו שום מקום אחר, והוא בדיוק כל מה שנשלח בהחזרה אחת כזו — בכל זאת שלה (כמו עד v180).
// 3. עודף על מוצרים של ההחזרה הראשית שמכסה החזרות שעוד ממתינות, כולן — הנייר זיכה גם אותן (97836: גם את 30.11).
// 4. נייר שנעצר על "לאיזו החזרה?" והוא בדיוק מה שעוד פתוח בהחזרות מהשבועיים שלפניו — מתחלק ביניהן בלי שאלה; נבדק שוב
//    אחרי שכל שאר הניירות שויכו. כל מקרה שאינו חד-משמעי — שאלה, כמו קודם.
// כל הנתונים כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json), באותם מוצרים, כמויות, ימים ושעות כמו המקרה; מספרי
// הניירות מומצאים (99836 במקום 97836, 99880 במקום 97880). הגיבוי של המשתמש אינו במאגר.
// v182: האסלי המיותר שנשאר בסוף המקרה (ושאר העודפים שכאן) היה עד 181 "[problem] עודף זיכוי … — לבדוק שהנייר נקרא נכון",
// וההחזרה שלו "פתוחה". הניירות כאן נקראו נכון (בלוק הסיכום וה"ביקורת" תואמים), ולכן מ-182 עודף כזה, כשאין לידו חוסר, הוא
// "[info] … — לטובתך, אין מה לבקש" וההחזרה "זוכתה". השיוך של הניירות — שהוא מה שהקובץ הזה בודק — לא השתנה. הכלל עצמו,
// משני הצדדים שלו: tests/credit-surplus-v182.test.mjs.
// הרצה: TZ=Asia/Jerusalem node --test tests/credit-visit-time-v181.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const name = code => (L.products.find(p => p.id === 'code_' + code) || {}).name || code;
const day = d => '2026-12-' + String(d).padStart(2, '0');

// from (v184) — תחילת המאזן כולו (ledgerFrom); בלעדיו — ברירת המחדל של האפליקציה
function app(papersList, { returns = [], receipts = [], today = '2026-12-06', closedThrough = '', from = '' } = {}) {
  const r = runtime({ data: { ...fixture(), products: structuredClone(L.products) } });
  r.context.testL = { receipts, returns, papers: papersList };
  r.context.testWrites = [];
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '${today}'; ledgerClosedThrough = '${closedThrough}'; ${from ? `ledgerFrom = '${from}';` : ''}
    runCloudTask = async (label, task) => { testWrites.push(task); return true; }; runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  // מה שהמאזן אומר: "[מצב] המשפט"
  r.items = () => r.j(`currentLedger().items.map(i => '[' + i.state + '] ' + ledgerItemText(i, currentLedger(), ledgerAllPapers(currentLedger())).text)`).map(strip);
  // השיוך שהמאזן חישב לנייר: ההחזרה הראשונה והתפקיד בה, ההחזרות הנוספות, והשורות ("שורה>יעד*כמות"; '-' — בלי שיוך)
  r.at = number => r.j(`(() => { const lg = currentLedger(), id = 'paper_${number}', p = (lg.placed || []).find(x => x.id === id);
    return p ? { id: p.attach.id, role: p.attach.role, also: (p.attach.also || []).map(x => x.id + ':' + x.role), by: p.attach.by, fill: !!p.attach.fill,
      rows: (p.attach.rowTargets || []).map(t => t.line + '>' + (t.id || '-') + (t.qty != null ? '*' + t.qty : '')) } : { state: lg.states[id] }; })()`);
  r.shown = number => r.run(`paperAttachShown(papers.find(x => x.id === 'paper_${number}'))`);
  r.states = () => r.j(`Object.fromEntries(returns.map(x => [x.id, returnStateNow(x)]))`);
  r.card = id => strip(r.run(`returnCardInReceipts(returns.find(x => x.id === '${id}'))`));
  // הכרטיס של הצילום במסך "ניירות מהנהג", כמו מיד אחרי קריאה שהצליחה
  r.intake = number => { r.run(`paperIntake = { items: [{ captureId: 'cap1', status: 'saved', paperId: 'paper_${number}' }], allIn: true, busy: false };`); return strip(r.run('paperIntakeItemHtml(paperIntake.items[0])')); };
  r.writes = () => r.j('testWrites.length');
  return r;
}
// תעודת חזרות: timestamp — מתי נשלחה
const ret = (id, date, time, rows, extra = {}) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T' + time + ':00'), sentTo: 'קבוצה בוואטסאפ', ...extra,
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty })) });
// קליטה: docDate — היום של המשלוח; date ו-timestamp — מתי נשמרה (ברירת מחדל: באותו יום)
const rec = (date, time, extra = {}) => ({ id: 'rc_' + date + '_' + time, date, docDate: date, timestamp: Date.parse(date + 'T' + time + ':00'), ...extra,
  items: [{ productId: 'code_101', code: '101', name: name('101'), barcode: '', qty: 10, noteQty: 10 }] });
// נייר זיכוי: docDay — היום המודפס; shot — מתי צולם (ברירת מחדל: באותו יום ב-08:00); השעה המודפסת לא נקראת (printedTime ריק)
const credit = (number, rows, docDay, shot, extra = {}) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: null,
  headerText: 'ח.משלוח החזרה יבש', timestamp: Date.parse(shot || docDay + 'T08:00:00'), ...extra,
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: name(code), qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { unitsOk: true, linesOk: true, checkOk: true, scanStatus: 'agreed' } });

const ASLI = name('238'), ANANIM = name('2387'), KUSMIN = name('401'), BRIOCHE = name('349'), AHID = name('101');
const ASK = n => '[pending] נייר הזיכוי ' + n + ' מ-3.12 מתאים לכמה החזרות — לא נספר עד שתבחר לאיזו';
const ASK_SHOWN = 'מתאים לכמה החזרות — לא נספר עד שבוחרים לאיזו (במאזן או ב"שנה")';

// ===== המקרה =====
const R3011 = () => ret('ret_3011', '2026-11-30', '07:59', [['238', 1]]);
const R212 = () => ret('ret_212', day(2), '07:28', [['238', 1], ['2387', 1]]);
const R312 = (time = '08:05') => ret('ret_312', day(3), time, [['238', 4], ['2387', 1], ['401', 6]]);
// הקליטות: כל משלוח נקלט בבוקר שלו — ב-3.12 ב-07:47, לפני שההחזרה של אותו יום נשלחה (08:05)
const RECS = (upTo = day(6)) => [rec(day(4), '07:07'), rec(day(3), '07:47'), rec(day(2), '07:19'), rec('2026-11-30', '07:58')].filter(x => x.date <= upTo);
const P836 = extra => credit('290099836', [['238', 3], ['2387', 1]], day(3), '2026-12-04T06:57:00', extra);
const P880 = extra => credit('290099880', [['401', 6], ['238', 4], ['2387', 1]], day(4), '2026-12-06T06:53:00', extra);
// v182: "לידיעה" (עד 181: '[problem] … — לבדוק שהנייר נקרא נכון')
const SURPLUS = '[info] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לטובתך, אין מה לבקש';

test('המקרה מ-6.12, יום אחרי יום: הנייר של 3.12 להחזרות שחיכו לנהג, ההחזרה של 3.12 ממתינה לנייר שלה — בלי "חסר", ובלי "לאיזו החזרה?"', () => {
  // יום חמישי בערב, לפני שצולם נייר: שלוש ההחזרות ממתינות
  const thu = app([], { returns: [R312(), R212(), R3011()], receipts: RECS(day(3)), today: day(3) });
  assert.deepEqual(thu.items(), ['[pending] ההחזרה מ-3.12 (3 מוצרים, 11 יח׳) — ממתינה לתעודת זיכוי', '[pending] ההחזרה מ-2.12 (2 מוצרים, 2 יח׳) — ממתינה לתעודת זיכוי',
    '[pending] ההחזרה מ-30.11 (' + ASLI + ' ×1) — ממתינה לתעודת זיכוי']);

  // יום שישי, אחרי שצולם 99836 (מודפס 3.12): ההחזרה של 3.12 נשלחה אחרי שהמשלוח של 3.12 נקלט — היא לא על הנייר הזה.
  // הנייר זיכה את ההחזרה מ-2.12, ואת זו מ-30.11 מתוך העודף (אסלי ×3 על 1 + 1), ונשאר בו אסלי אחד מיותר
  const fri = app([P836()], { returns: [R312(), R212(), R3011()], receipts: RECS(day(4)), today: day(4) });
  assert.deepEqual(fri.at('290099836'), { id: 'ret_212', role: 'main', also: ['ret_3011:main'], by: 'auto', fill: false, rows: ['0>ret_212*2', '0>ret_3011*1', '1>ret_212'] });
  assert.equal(fri.shown('290099836'), 'תעודת הזיכוי של ההחזרות מ-30.11 (1 יח׳) ומ-2.12 (3 יח׳)');
  // עד v180: "חסר זיכוי על ברמן אסלי ×1, פיתות כוסמין ×6 מההחזרה של 3.12 — לבקש זיכוי מהנהג", וגם "חסר זיכוי על ההחזרה מ-30.11".
  // עכשיו רק ההחזרה של 3.12, ממתינה (10 ולא 11: האסלי המיותר שבנייר מתקזז מולה עד שיגיע הנייר שלה)
  assert.deepEqual(fri.items(), ['[pending] ההחזרה מ-3.12 (3 מוצרים, 10 יח׳) — ממתינה לתעודת זיכוי']);
  assert.ok(!fri.items().some(x => /חסר זיכוי|לבקש זיכוי מהנהג/.test(x)), 'אין התראת חוסר');
  assert.deepEqual(fri.states(), { ret_312: 'credit', ret_212: 'done', ret_3011: 'done' });
  assert.match(fri.card('ret_312'), /^תעודת חזרות \/ זיכוי ממתינה לאימות זיכוי 3\.12\.2026 · 08:05 /);
  assert.doesNotMatch(fri.card('ret_312'), /חסר זיכוי|99836/);
  assert.match(fri.card('ret_3011'), /זוכתה — נייר 99836 30\.11\.2026 · 07:59 .*הוחזרו · זוכו 1 · 1 ✓ נייר הזיכוי 99836 מ-3\.12 צולם ומתאים — ההחזרה זוכתה \(בנייר אחד יחד עם ההחזרה מ-2\.12\)\. אין מה לעשות\./);
  assert.match(fri.card('ret_212'), /זוכתה בנייר 99836 מ-3\.12 הוחזרו · זוכו 2 · 3 ✓ נייר הזיכוי 99836 מ-3\.12 צולם ומתאים — ההחזרה זוכתה \(בנייר אחד יחד עם ההחזרה מ-30\.11\)\. אין מה לעשות\./);

  // יום ראשון, אחרי שצולם 99880 (מודפס 4.12): הוא בדיוק ההחזרה של 3.12 — בלי שאלה. נשאר רק האסלי המיותר של 99836
  const sun = app([P836(), P880()], { returns: [R312(), R212(), R3011()], receipts: RECS(), today: day(6) });
  assert.deepEqual(sun.at('290099880'), { id: 'ret_312', role: 'main', also: [], by: 'auto', fill: false, rows: ['0>ret_312', '1>ret_312', '2>ret_312'] });
  assert.equal(sun.shown('290099880'), 'תעודת הזיכוי של ההחזרה מ-3.12');
  assert.equal(sun.intake('290099880'), '✓ נייר הזיכוי 99880 מ-4.12 · 3 שורות · 11 יח׳ — תואם לנייר תעודת הזיכוי של ההחזרה מ-3.12 פרטים / שנה');
  assert.deepEqual(sun.at('290099836'), fri.at('290099836'), 'השיוך של הנייר הראשון לא זז');
  assert.deepEqual(sun.items(), [SURPLUS]);
  assert.equal(sun.j(`Object.values(currentLedger().states).filter(s => s === 'needs-attach').length`), 0, 'אף נייר לא מחכה לבחירה');
  assert.deepEqual(sun.states(), { ret_312: 'done', ret_212: 'done', ret_3011: 'done' }, 'v182: גם ההחזרה מ-2.12 "זוכתה" (עד 181 — "פתוחה", בגלל האסלי המיותר)');
  assert.match(sun.card('ret_312'), /זוכתה — נייר 99880 3\.12\.2026 · 08:05 .*הוחזרו · זוכו 11 · 11 ✓ נייר הזיכוי 99880 מ-4\.12 צולם ומתאים — ההחזרה זוכתה\. אין מה לעשות\./);
  assert.match(sun.card('ret_212'), /^תעודת חזרות \/ זיכוי זוכתה · עודף זיכוי 1 יח׳ 2\.12\.2026 · 07:28 זוכתה בנייר 99836 מ-3\.12 /);
  assert.equal(thu.writes() + fri.writes() + sun.writes(), 0, 'תצוגה בלבד');
});

test('המקרה, כמו שהוא שמור בטלפון: השיוך ש-v180 שמר על הניירות (שיוך אוטומטי, והשאלה) לא נשאר — הכול מחושב מחדש, בכל סדר', () => {
  // 99836 נשמר עם השיוך להחזרה של 3.12, ו-99880 נשמר כשהוא עצור על השאלה
  const old836 = { type: 'return', id: 'ret_312', role: 'main', rowTargets: [{ line: 0, type: 'return', id: 'ret_312' }, { line: 1, type: 'return', id: 'ret_312' }], by: 'auto' };
  const old880 = { type: null, id: null, role: null, rowTargets: [0, 1, 2].map(line => ({ line, type: null, id: null })), by: 'auto', ask: ['ret_312', 'ret_212'], fit: false };
  for (const papers of [[P836({ attach: old836 }), P880({ attach: old880 })], [P880({ attach: old880 }), P836({ attach: old836 })]]) {
    const r = app(papers, { returns: [R3011(), R312(), R212()], receipts: RECS().reverse(), today: day(6) });
    assert.equal(r.at('290099836').id, 'ret_212');
    assert.deepEqual(r.at('290099880'), { id: 'ret_312', role: 'main', also: [], by: 'auto', fill: false, rows: ['0>ret_312', '1>ret_312', '2>ret_312'] });
    assert.deepEqual(r.items(), [SURPLUS]);
    // וגם השיוך שנשמר על נייר כשהוא מצולם עכשיו (paperAttachNow)
    assert.equal(r.j(`paperAttachNow(papers.find(p => p.id === 'paper_290099880'))`).id, 'ret_312');
    assert.equal(r.j(`paperAttachNow(papers.find(p => p.id === 'paper_290099836'))`).id, 'ret_212');
    assert.equal(r.writes(), 0);
  }
});

test('מי שכבר ענה על השאלה ב-v180 — הבחירה שלו נשארת, והשורה התחתונה אותה שורה: אסלי אחד מיותר', () => {
  // התשובה "ההחזרה מ-3.12", כמו ש-v180 שמר אותה (אז 99836 עוד היה זקוף ל-3.12, והנייר התחלק בינה ובין 2.12)
  const picked = { type: 'return', id: 'ret_312', role: 'side', also: [{ id: 'ret_212', role: 'main' }], by: 'user',
    rowTargets: [{ line: 0, type: 'return', id: 'ret_312' }, { line: 1, type: 'return', id: 'ret_312', qty: 3 }, { line: 1, type: 'return', id: 'ret_212', qty: 1 }, { line: 2, type: 'return', id: 'ret_212' }] };
  const r = app([P836(), P880({ attach: picked })], { returns: [R312(), R212(), R3011()], receipts: RECS(), today: day(6) });
  const at = r.at('290099880');
  assert.equal(at.by, 'user');
  assert.deepEqual(at.rows, ['0>ret_312', '1>ret_312*3', '1>ret_212*1', '2>ret_212'], 'השורות כמו שנבחרו');
  assert.deepEqual(r.items(), ['[info] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 3) — לטובתך, אין מה לבקש']);
  // התשובה "ההחזרה מ-2.12", כמו ש-v180 שמר אותה: האסלי והעננים אליה, והכוסמין בלי שיוך. עכשיו הנייר משלים בה (הראשי שלה הוא 99836)
  const picked2 = { type: 'return', id: 'ret_212', role: 'main', by: 'user',
    rowTargets: [{ line: 0, type: null, id: null }, { line: 1, type: 'return', id: 'ret_212' }, { line: 2, type: 'return', id: 'ret_212' }] };
  const r2 = app([P836(), P880({ attach: picked2 })], { returns: [R312(), R212(), R3011()], receipts: RECS(), today: day(6) });
  assert.deepEqual(r2.at('290099880'), { id: 'ret_212', role: 'side', also: [], by: 'user', fill: false, rows: ['0>-', '1>ret_212', '2>ret_212'] });
  assert.equal(r2.shown('290099880'), 'זיכוי משלים להחזרה מ-2.12');
  assert.deepEqual(r2.items(), ['[info] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 6) — לטובתך, אין מה לבקש']);
  // "לא שייך לאף החזרה" — הנייר נספר בלי שיוך, ואותה שורה תחתונה. v182: עודף בנייר שלא שויך לשום החזרה נשאר לטיפול, כמו עד 181
  const none = { type: null, id: null, role: null, rowTargets: [0, 1, 2].map(line => ({ line, type: null, id: null })), by: 'user' };
  const n = app([P836(), P880({ attach: none })], { returns: [R312(), R212(), R3011()], receipts: RECS(), today: day(6) });
  assert.equal(n.at('290099880').by, 'user');
  assert.deepEqual(n.items(), ['[problem] עודף זיכוי: ברמן זיכתה ' + ASLI + ' ×1 שלא החזרת — לבדוק שהנייר נקרא נכון']);
  assert.equal(r.writes() + r2.writes() + n.writes(), 0);
});

// ===== 1. מתי הנהג כבר היה =====
test('הביקור של הנהג: החזרה מאותו יום נחשבת "אחרי הנייר" לפי הקליטה של אותו יום, השעה המודפסת, או הצילום — ורק כשיש ראיה', () => {
  // ההחזרה מ-2.12 חיכתה לנהג; ההחזרה של 3.12 היא מהיום של הנייר. למי נזקף 99836 (אסלי ×3, עננים ×1)?
  const run = ({ sent = '08:05', receipts = [], paper = {}, shot = '2026-12-04T06:57:00' }) => {
    const r = app([credit('290099836', [['238', 3], ['2387', 1]], day(3), shot, paper)], { returns: [R312(sent), R212()], receipts, today: day(4) });
    const at = r.at('290099836');
    assert.equal(r.writes(), 0);
    return at.id;
  };
  const same = rec(day(3), '07:47');
  // יש קליטה של אותו יום:
  assert.equal(run({ receipts: [same] }), 'ret_212', 'נשלחה ב-08:05, אחרי שהמשלוח נקלט (07:47) — לא על הנייר');
  assert.equal(run({ receipts: [same], sent: '07:30' }), 'ret_312', 'נשלחה ב-07:30, לפני שהמשלוח נקלט — יכולה להיות על הנייר (כמו עד v180)');
  assert.equal(run({ receipts: [rec(day(3), '12:10'), same] }), 'ret_212', 'שתי קליטות לאותו יום — הראשונה קובעת');
  // אין ראיה מהקליטה — כמו עד v180:
  assert.equal(run({}), 'ret_312', 'אין קליטה בכלל');
  assert.equal(run({ receipts: [rec(day(2), '07:19'), rec(day(4), '07:07')] }), 'ret_312', 'אין קליטה של אותו יום');
  assert.equal(run({ receipts: [rec(day(4), '07:30', { docDate: day(3) })] }), 'ret_312', 'המשלוח של 3.12 נקלט רק למחרת — אין ראיה מתי הנהג היה');
  assert.equal(run({ receipts: [rec(day(2), '20:00', { docDate: day(3) })] }), 'ret_312', 'קליטה שנשמרה לפני היום שלה אינה ראיה');
  // שעה מודפסת ידועה — היא לבדה קובעת, גם מול הקליטה:
  assert.equal(run({ receipts: [same], paper: { printedTime: '09:10' } }), 'ret_312', 'הודפס ב-09:10, ההחזרה נשלחה ב-08:05 — לפני ההדפסה');
  assert.equal(run({ paper: { printedTime: '04:55' } }), 'ret_212', 'הודפס ב-04:55 — ההחזרה נשלחה אחרי (עד v180 השעה לא נבדקה כאן)');
  // הצילום: נייר שצולם לפני שההחזרה נשלחה כבר היה ביד; צילום "מלפני" היום המודפס אינו ראיה לכלום
  assert.equal(run({ shot: '2026-12-03T07:40:00' }), 'ret_212', 'צולם ב-3.12 ב-07:40, ההחזרה נשלחה ב-08:05');
  assert.equal(run({ shot: '2026-12-01T07:40:00' }), 'ret_312', 'שעת צילום שלפני היום המודפס — מתעלמים ממנה');
});

test('נייר שהוא בדיוק החזרה מאותו יום שנשלחה אחרי הקליטה: שלה רק כשאין לו שום מקום אחר; התאמה חלקית — לא', () => {
  const late = () => ret('ret_l', day(3), '08:05', [['238', 2], ['401', 1]]);
  const receipts = [rec(day(3), '07:47')];
  const exact = () => credit('290099700', [['238', 2], ['401', 1]], day(3), '2026-12-04T07:00:00');
  // בדיוק היא, ואין אף החזרה אחרת — שלה (כמו עד v180)
  let r = app([exact()], { returns: [late()], receipts, today: day(4) });
  assert.deepEqual(r.at('290099700'), { id: 'ret_l', role: 'main', also: [], by: 'auto', fill: false, rows: ['0>ret_l', '1>ret_l'] });
  assert.deepEqual(r.items(), []);
  // … גם כשיש החזרה ישנה שאין לה שום קשר לנייר
  r = app([exact()], { returns: [late(), ret('ret_o', day(2), '19:30', [['349', 1]])], receipts, today: day(4) });
  assert.equal(r.at('290099700').id, 'ret_l');
  // החזרה ישנה שחיכתה לנהג ומתאימה לחצי מהנייר — היא קודמת (השעה מכריעה), והשורה השנייה נשארת בלי שיוך
  r = app([exact()], { returns: [late(), ret('ret_o', day(2), '19:30', [['238', 2]])], receipts, today: day(4) });
  assert.deepEqual(r.at('290099700'), { id: 'ret_o', role: 'main', also: [], by: 'auto', fill: false, rows: ['0>ret_o', '1>-'] });
  assert.deepEqual(r.items(), ['[pending] ההחזרה מ-3.12 (' + ASLI + ' ×2) — ממתינה לתעודת זיכוי']);
  // רק חלק ממנה (כמו במקרה) — לא שלה: הנייר נספר בלי שיוך, וההחזרה ממתינה לנייר שלה
  r = app([credit('290099701', [['238', 1]], day(3), '2026-12-04T07:00:00')], { returns: [late()], receipts, today: day(4) });
  assert.deepEqual(r.at('290099701'), { id: null, role: null, also: [], by: 'auto', fill: false, rows: ['0>-'] });
  assert.deepEqual(r.states(), { ret_l: 'credit' });
  // שתי החזרות זהות כאלה — לא מנחשים
  r = app([exact()], { returns: [late(), ret('ret_l2', day(3), '08:30', [['238', 2], ['401', 1]])], receipts, today: day(4) });
  assert.equal(r.at('290099700').id, null);
  assert.equal(r.writes(), 0);
});

// ===== 3. עודף על מוצרים של ההחזרה הראשית =====
// ההחזרה מ-2.12 (אסלי ×1, עננים ×1) והנייר שלה מ-3.12; בנייר יותר אסלי ממה שנשלח בה
const MAIN = () => ret('ret_r', day(2), '19:30', [['238', 1], ['2387', 1]]);
const OVER = (asli = 3) => credit('290099836', [['238', asli], ['2387', 1]], day(3));
// v182: "לידיעה" (עד 181: '[problem] … — לבדוק שהנייר נקרא נכון')
const over = n => '[info] עודף זיכוי על ' + ASLI + ' ×' + n + ' בהחזרה מ-2.12 (החזרת 1, זוכו ' + (1 + n) + ') — לטובתך, אין מה לבקש';

test('עודף בנייר על מוצר של ההחזרה שלו: החזרות שממתינות ונכנסות כולן בעודף זוכו בו; מה שנשאר — עודף על הראשית, כמו קודם', () => {
  // החזרה אחת שממתינה (אסלי ×1) מתוך עודף של 2: גם היא זוכתה, ונשאר אסלי אחד מיותר
  let r = app([OVER()], { returns: [MAIN(), ret('ret_o', '2026-11-30', '19:30', [['238', 1]])], today: day(4) });
  assert.deepEqual(r.at('290099836'), { id: 'ret_r', role: 'main', also: ['ret_o:main'], by: 'auto', fill: false, rows: ['0>ret_r*2', '0>ret_o*1', '1>ret_r'] });
  assert.equal(r.shown('290099836'), 'תעודת הזיכוי של ההחזרות מ-30.11 (1 יח׳) ומ-2.12 (3 יח׳)');
  assert.deepEqual(r.items(), [over(1)]);
  assert.deepEqual(r.states(), { ret_r: 'done', ret_o: 'done' });
  assert.match(r.card('ret_o'), /זוכתה — נייר 99836 .*ההחזרה זוכתה \(בנייר אחד יחד עם ההחזרה מ-2\.12\)/);
  // שתי החזרות שממתינות, שתיהן בתוך העודף (3): מהישנה לחדשה, ונשאר אחד
  r = app([OVER(4)], { returns: [MAIN(), ret('ret_o2', day(1), '19:30', [['238', 1]]), ret('ret_o1', '2026-11-30', '19:30', [['238', 1]])], today: day(4) });
  assert.deepEqual(r.at('290099836'), { id: 'ret_r', role: 'main', also: ['ret_o1:main', 'ret_o2:main'], by: 'auto', fill: false, rows: ['0>ret_r*2', '0>ret_o1*1', '0>ret_o2*1', '1>ret_r'] });
  assert.equal(r.shown('290099836'), 'תעודת הזיכוי של ההחזרות מ-30.11 (1 יח׳) ומ-1.12 (1 יח׳) ומ-2.12 (3 יח׳)');
  assert.deepEqual(r.items(), [over(1)]);
  // העודף הוא בדיוק ההחזרה שממתינה (אסלי ×2) — כמו עד v180 (v150): הנייר של שתיהן, בלי עודף
  r = app([OVER()], { returns: [MAIN(), ret('ret_o', '2026-11-30', '19:30', [['238', 2]])], today: day(4) });
  assert.deepEqual(r.at('290099836'), { id: 'ret_r', role: 'main', also: ['ret_o:main'], by: 'auto', fill: false, rows: ['0>ret_r*1', '0>ret_o*2', '1>ret_r'] });
  assert.deepEqual(r.items(), []);
  // הנייר של ההחזרה שממתינה כבר צולם (מודפס לפני) — הוא קודם, והעודף נשאר שלם על הראשית
  r = app([OVER(), credit('290099600', [['238', 1]], day(1))], { returns: [MAIN(), ret('ret_o', '2026-11-30', '19:30', [['238', 1]])], today: day(4) });
  assert.deepEqual(r.at('290099836'), { id: 'ret_r', role: 'main', also: [], by: 'auto', fill: false, rows: ['0>ret_r', '1>ret_r'] });
  assert.equal(r.at('290099600').id, 'ret_o');
  assert.deepEqual(r.items(), [over(2)]);
  assert.equal(r.writes(), 0);
});

test('העודף לא נזקף להחזרה אחרת כשזה לא חד-משמעי — כמו עד v180, רק הקיזוז של המאזן', () => {
  const waiting = (extra = {}) => ret('ret_o', '2026-11-30', '19:30', [['238', 1]], extra);
  const alone = { id: 'ret_r', role: 'main', also: [], by: 'auto', fill: false, rows: ['0>ret_r', '1>ret_r'] };
  // בהחזרה הראשית חסר מוצר בדיוק בכמות העודף — זו החלפה בה (אסלי ×2 במקום כוסמין ×2), וההחזרה האחרת ממתינה
  let r = app([OVER()], { returns: [ret('ret_r', day(2), '19:30', [['238', 1], ['2387', 1], ['401', 2]]), waiting()], today: day(4) });
  assert.deepEqual(r.at('290099836'), alone);
  assert.deepEqual(r.items(), ['[problem] ברמן זיכתה ' + ASLI + ' ×2 במקום ' + KUSMIN + ' שהחזרת ב-2.12', '[pending] ההחזרה מ-30.11 (' + ASLI + ' ×1) — ממתינה לתעודת זיכוי']);
  // החזרה שממתינה ויש בה גם מוצר שאינו בעודף, ליד אחת שנכנסת כולה — אף אחת (לא ברור למי העודף)
  r = app([OVER()], { returns: [MAIN(), ret('ret_o2', day(1), '19:30', [['238', 1], ['349', 2]]), waiting()], today: day(4) });
  assert.deepEqual(r.at('290099836'), alone);
  assert.deepEqual(r.items(), ['[pending] ההחזרה מ-1.12 (' + BRIOCHE + ' ×2) — ממתינה לתעודת זיכוי']);
  assert.deepEqual(r.states(), { ret_r: 'done', ret_o2: 'credit', ret_o: 'credit' });
  // בנייר יש גם שורה של מוצר שלא הוחזר בהחזרה הראשית (לחם עננים) — הוא אינו רק "ההחזרה, ועוד עודף עליה"
  r = app([credit('290099836', [['238', 3], ['2387', 1], ['401', 2], ['349', 1]], day(3))], { returns: [ret('ret_r', day(2), '19:30', [['238', 1], ['2387', 1], ['401', 2]]), waiting()], today: day(4) });
  assert.deepEqual(r.at('290099836'), { ...alone, rows: ['0>ret_r', '1>ret_r', '2>ret_r', '3>-'] });
  assert.deepEqual(r.items(), ['[info] עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 3) — לטובתך, אין מה לבקש',
    '[info] עודף זיכוי: ברמן זיכתה ' + BRIOCHE + ' ×1 שלא החזרת — לטובתך, אין מה לבקש']);
  // החזרה שהזיכוי שלה כבר נרשם ידנית — לא נספרת פעמיים
  r = app([OVER()], { returns: [MAIN(), waiting({ credited: true })], today: day(4) });
  assert.deepEqual(r.at('290099836'), alone);
  assert.deepEqual(r.items(), [over(2)]);
  // החזרה מלפני תחילת המאזן כולו — הניירות שלה אינם ידועים, ולכן היא לא "ממתינה": מחוץ למאזן
  r = app([OVER()], { returns: [MAIN(), waiting()], today: day(4), from: day(1) });
  assert.deepEqual(r.at('290099836'), alone);
  assert.deepEqual(r.items(), [over(2)]);
  // v184: חודש שנסגר מול החשבונית אינו "לפני המאזן" — הסגירה לא משנה למי הנייר שייך. ההחזרה מ-30.11 זוכתה בו כמו לפני
  // הסגירה (עד 183 היא יצאה, והעודף חזר ל-2); במאזן החי נספר רק החלק של ההחזרה שבתקופה
  r = app([OVER()], { returns: [MAIN(), waiting()], today: day(4), closedThrough: '2026-11-30' });
  assert.deepEqual(r.at('290099836'), { id: 'ret_r', role: 'main', also: ['ret_o:main'], by: 'auto', fill: false, rows: ['0>ret_r*2', '0>ret_o*1', '1>ret_r'] });
  assert.equal(r.shown('290099836'), 'תעודת הזיכוי של ההחזרות מ-30.11 (1 יח׳) ומ-2.12 (3 יח׳)');
  assert.deepEqual(r.items(), [over(1)]);
  assert.deepEqual(r.states(), { ret_r: 'done', ret_o: 'done' });
  assert.equal(r.writes(), 0);
});

// ===== 4. נייר שסוגר בדיוק את מה שעוד פתוח =====
test('נייר אחד על כל מה שלא זוכה, גם בהחזרה שכבר יש לה תעודת זיכוי: מתחלק בין ההחזרות בלי "לאיזו החזרה?"', () => {
  // בלי קליטות (אין ראיה מתי הנהג היה): 99836 נזקף להחזרה של 3.12 וחסרים בה אסלי ×1 וכוסמין ×6, כמו עד v180. ואז נייר אחד
  // על כל מה שעוד פתוח: כוסמין ×6 ואסלי ×1 (3.12), אסלי ×1 (30.11), אסלי ×1 ועננים ×1 (2.12)
  const rets = () => [R312(), R212(), R3011()];
  const before = app([P836()], { returns: rets(), today: day(5) });
  assert.equal(before.at('290099836').id, 'ret_312');
  assert.deepEqual(before.items(), ['[problem] חסר זיכוי על ' + ASLI + ' ×1, ' + KUSMIN + ' ×6 מההחזרה של 3.12 — לבקש זיכוי מהנהג',
    '[pending] ההחזרה מ-2.12 (2 מוצרים, 2 יח׳) — ממתינה לתעודת זיכוי', '[pending] ההחזרה מ-30.11 (' + ASLI + ' ×1) — ממתינה לתעודת זיכוי']);
  const catchUp = credit('290099880', [['401', 6], ['238', 3], ['2387', 1]], day(6));
  const r = app([P836(), catchUp], { returns: rets(), today: day(6) });
  // בהחזרה שכבר יש לה תעודת זיכוי — נייר משלים; בשתי האחרות — תעודת הזיכוי שלהן
  assert.deepEqual(r.at('290099880'), { id: 'ret_312', role: 'side', also: ['ret_3011:main', 'ret_212:main'], by: 'auto', fill: true,
    rows: ['0>ret_312', '1>ret_312*1', '1>ret_3011*1', '1>ret_212*1', '2>ret_212'] });
  assert.equal(r.shown('290099880'), 'תעודת הזיכוי של ההחזרות מ-30.11 (1 יח׳) ומ-2.12 (2 יח׳) · זיכוי משלים להחזרה מ-3.12 (7 יח׳)');
  assert.equal(r.intake('290099880'), '✓ נייר הזיכוי 99880 מ-6.12 · 3 שורות · 10 יח׳ — תואם לנייר תעודת הזיכוי של ההחזרות מ-30.11 (1 יח׳) ומ-2.12 (2 יח׳) · זיכוי משלים להחזרה מ-3.12 (7 יח׳) פרטים / שנה');
  assert.deepEqual(r.items(), [], 'הכול נסגר');
  assert.deepEqual(r.states(), { ret_312: 'done', ret_212: 'done', ret_3011: 'done' });
  assert.match(r.card('ret_312'), /זוכתה — 2 ניירות 3\.12\.2026 · 08:05 זוכתה בניירות 99836 מ-3\.12, 99880 מ-6\.12 הוחזרו · זוכו 11 · 11 ✓/);
  // אותו נייר עם אסלי אחד יותר ממה שפתוח (×4), כמו 99880 שבמקרה: שום דבר לא נשאר פתוח, אז זה עודף — בלי שיוך
  const s = app([P836(), P880()], { returns: rets(), today: day(6) });
  assert.deepEqual(s.at('290099880'), { id: 'ret_312', role: 'side', also: ['ret_3011:main', 'ret_212:main'], by: 'auto', fill: true,
    rows: ['0>ret_312', '1>ret_312*1', '1>ret_3011*1', '1>ret_212*1', '1>-*1', '2>ret_212'] });
  assert.deepEqual(s.items(), ['[info] עודף זיכוי: ברמן זיכתה ' + ASLI + ' ×1 שלא החזרת — לטובתך, אין מה לבקש']);
  assert.equal(before.writes() + r.writes() + s.writes(), 0);
});

// שלוש החזרות, שבנייר של כל אחת נשכחה שורה אחת: לחם עננים ×1 (29.11), אחיד ×1 (30.11), פיתות עננים ×1 (1.12)
const A1 = (rows = [['238', 2], ['349', 1]]) => ret('ret_a1', '2026-11-29', '19:30', rows);
const A2 = (extra = {}) => ret('ret_a2', '2026-11-30', '19:30', [['2381', 2], ['101', 1]], extra);
const A3 = (rows = [['233', 2], ['2387', 1]]) => ret('ret_a3', day(1), '19:30', rows);
const PA1 = (rows = [['238', 2]]) => credit('290099911', rows, '2026-11-30');
const PA2 = () => credit('290099912', [['2381', 2]], day(1));
const PA3 = () => credit('290099913', [['233', 2]], day(2));
// הנייר המשלים מ-3.12: בדיוק שלוש השורות שנשכחו
const FIX = (rows = [['349', 1], ['101', 1], ['2387', 1]]) => credit('290099951', rows, day(3));
const FILLED = { id: 'ret_a3', role: 'side', also: ['ret_a1:side', 'ret_a2:side'], by: 'auto', fill: true, rows: ['0>ret_a1', '1>ret_a2', '2>ret_a3'] };

test('נייר משלים שנעצר על השאלה נבדק שוב אחרי שכל שאר הניירות שויכו — גם כשהנייר של החזרה שעוד ממתינה בא אחריו באותו יום', () => {
  // ההחזרה מ-2.12 עוד ממתינה, ויש בה לחם עננים ×2. כל עוד הנייר שלה לא צולם, לא ברור אם הלחם עננים שבנייר המשלים שלה —
  // שאלה, כמו קודם
  const B = () => ret('ret_b', day(2), '19:30', [['349', 2], ['401', 3]]);
  const rets = () => [B(), A3(), A2(), A1()];
  const open = app([PA1(), PA2(), PA3(), FIX()], { returns: rets(), today: day(3) });
  assert.deepEqual(open.at('290099951'), { state: 'needs-attach' });
  assert.equal(open.shown('290099951'), ASK_SHOWN);
  assert.equal(open.items()[0], ASK('99951'));
  // הנייר שלה צולם: מודפס באותו יום, במספר גבוה יותר — במאזן הוא בא אחרי הנייר המשלים. עכשיו הנייר המשלים הוא בדיוק מה שפתוח
  const r = app([PA1(), PA2(), PA3(), FIX(), credit('290099952', [['349', 2], ['401', 3]], day(3))], { returns: rets(), today: day(3) });
  assert.deepEqual(r.at('290099951'), FILLED);
  assert.equal(r.shown('290099951'), 'זיכוי משלים להחזרות מ-29.11 (1 יח׳) ומ-30.11 (1 יח׳) ומ-1.12 (1 יח׳)');
  assert.deepEqual(r.at('290099952'), { id: 'ret_b', role: 'main', also: [], by: 'auto', fill: false, rows: ['0>ret_b', '1>ret_b'] });
  // הנייר ששויך במעבר השני חוזר למקומו בסדר של המאזן (יום, מספר) — לא נשאר אחרון
  assert.deepEqual(r.j(`currentLedger().placed.map(p => p.numerator)`), ['99911', '99912', '99913', '99951', '99952']);
  assert.deepEqual(r.items(), []);
  assert.deepEqual(r.states(), { ret_b: 'done', ret_a3: 'done', ret_a2: 'done', ret_a1: 'done' });
  assert.match(r.card('ret_a1'), /זוכתה — 2 ניירות 29\.11\.2026 · 19:30 זוכתה בניירות 99911 מ-30\.11, 99951 מ-3\.12 הוחזרו · זוכו 3 · 3 ✓/);
  assert.equal(open.writes() + r.writes(), 0);
});

test('החזרה מהיום של הנייר המשלים שנשלחה אחרי הקליטה אינה "פתוחה" בשבילו — בלי שאלה; בלי ראיה לביקור של הנהג — שאלה, כמו קודם', () => {
  // ב-3.12 נשלחה (09:00, אחרי שהמשלוח נקלט ב-07:00) החזרה שיש בה לחם עננים ×2 — אותו מוצר שבנייר המשלים של אותו יום
  const late = () => ret('ret_l', day(3), '09:00', [['349', 2], ['401', 1]]);
  const papers = () => [PA1(), PA2(), PA3(), credit('290099951', [['349', 1], ['101', 1], ['2387', 1]], day(3), '2026-12-04T07:00:00')];
  const r = app(papers(), { returns: [late(), A3(), A2(), A1()], receipts: [rec(day(3), '07:00')], today: day(4) });
  assert.deepEqual(r.at('290099951'), FILLED);
  assert.deepEqual(r.items(), ['[pending] ההחזרה מ-3.12 (2 מוצרים, 3 יח׳) — ממתינה לתעודת זיכוי']);
  // בלי קליטה של אותו יום אין ראיה שהנהג כבר היה: הלחם עננים שבנייר יכול להיות גם שלה — שאלה
  const q = app(papers(), { returns: [late(), A3(), A2(), A1()], today: day(4) });
  assert.deepEqual(q.at('290099951'), { state: 'needs-attach' });
  assert.equal(q.items()[0], ASK('99951'));
  assert.equal(r.writes() + q.writes(), 0);
});

test('עדיין שאלה כשזה לא חד-משמעי: פתוח יותר ממה שבנייר, עודף כשעוד משהו פתוח, זיכוי שנרשם ידנית, אולי החלפה, החזרה מלפני תחילת המאזן', () => {
  const asks = (label, papers, opts) => {
    const r = app(papers, { today: day(3), ...opts });
    assert.deepEqual(r.at('290099951'), { state: 'needs-attach' }, label);
    assert.equal(r.shown('290099951'), ASK_SHOWN, label);
    assert.ok(r.items().includes(ASK('99951')), label);
    assert.equal(r.writes(), 0);
    return r;
  };
  // הבסיס: שלוש השורות שנשכחו, נייר משלים אחד בדיוק עליהן — בלי שאלה
  const base = app([PA1(), PA2(), PA3(), FIX()], { returns: [A3(), A2(), A1()], today: day(3) });
  assert.deepEqual(base.at('290099951'), FILLED);
  assert.deepEqual(base.items(), []);
  // אותו מוצר חסר בשתי החזרות, ובנייר רק אחד — של מי?
  asks('פתוח יותר ממה שבנייר', [PA1(), credit('290099912', [['2381', 2]], day(2)), FIX([['349', 1]])],
    { returns: [ret('ret_a2', day(1), '19:30', [['2381', 2], ['349', 1]]), A1()] });
  // בנייר לחם עננים אחד מיותר, ובהחזרה מ-1.12 עוד פתוח כוסמין ×2 — אולי המיותר זוכה במקומו
  asks('עודף כשעוד משהו פתוח', [PA1(), PA2(), PA3(), FIX([['349', 2], ['101', 1], ['2387', 1]])], { returns: [A3([['233', 2], ['2387', 1], ['401', 2]]), A2(), A1()] });
  // … וכשלא נשאר שום דבר פתוח — זה עודף, בלי שיוך ובלי שאלה
  const extra = app([PA1(), PA2(), PA3(), FIX([['349', 2], ['101', 1], ['2387', 1]])], { returns: [A3(), A2(), A1()], today: day(3) });
  assert.deepEqual(extra.at('290099951'), { ...FILLED, rows: ['0>ret_a1*1', '0>-*1', '1>ret_a2', '2>ret_a3'] });
  assert.deepEqual(extra.items(), ['[info] עודף זיכוי: ברמן זיכתה ' + BRIOCHE + ' ×1 שלא החזרת — לטובתך, אין מה לבקש']);
  // ההחזרה מ-30.11 אומתה ידנית (הזיכוי שלה כבר רשום) — הנייר עלול לספור אותו פעמיים
  asks('זיכוי שנרשם ידנית', [PA1(), PA3(), FIX()], { returns: [A3(), A2({ credited: true }), A1()] });
  // בנייר של ההחזרה מ-29.11 זוכה מוצר שלא הוחזר בה (לחם כוסמין במקום לחם עננים?) — מה ש"פתוח" בה הוא אולי החלפה
  asks('שורה של מוצר שלא הוחזר בנייר של ההחזרה', [PA1([['238', 2], ['344', 1]]), PA2(), PA3(), FIX()], { returns: [A3(), A2(), A1()] });
  // … או שזוכה בו יותר ממה שנשלח (אסלי ×3 על 2)
  asks('זוכה יותר ממה שנשלח בנייר של ההחזרה', [PA1([['238', 3], ['2381', 1]]), PA2(), PA3(), FIX()], { returns: [A3(), A2(), A1([['238', 2], ['349', 1], ['2381', 1]])] });
  // ההחזרה מ-29.11 מלפני תחילת המאזן כולו — הניירות שלה אינם ידועים, ושם הבחירה מוציאה את הנייר מהמאזן
  const NOV = () => [[PA1(), credit('290099912', [['2381', 2]], day(2)), PA3(), FIX()], { returns: [A3(), ret('ret_a2', day(1), '07:00', [['2381', 2], ['101', 1]]), A1()] }];
  asks('החזרה מלפני תחילת המאזן', NOV()[0], { ...NOV()[1], from: '2026-11-30' });
  // v184: חודש שנסגר מול החשבונית אינו "לפני המאזן" — מה שזוכה בו ידוע, והסגירה לא משנה למי הנייר שייך: בלי שאלה, כמו
  // לפני הסגירה (עד 183: שאלה). במאזן החי נספר רק מה שבתקופה
  const closed = app(NOV()[0], { ...NOV()[1], today: day(3), closedThrough: '2026-11-30' });
  assert.deepEqual(closed.at('290099951'), FILLED);
  assert.equal(closed.shown('290099951'), 'זיכוי משלים להחזרות מ-29.11 (1 יח׳) ומ-1.12 (1 יח׳) ומ-1.12 (1 יח׳)');
  assert.deepEqual(closed.items(), []);
  assert.deepEqual(closed.states(), { ret_a3: 'done', ret_a2: 'done', ret_a1: 'done' });
  assert.equal(base.writes() + extra.writes() + closed.writes(), 0);
});
