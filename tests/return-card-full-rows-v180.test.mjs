// v180 — מוצר שזוכה במלואו מוצג בשמו בכרטיס ההחזרה. 4.12.2026, בעל העסק, עם צילום של נייר הזיכוי 97836 (ברמן אסלי ×3,
// פיתות עננים ×1): "מה שמפריע לי שהוא התעלם מהפיתות עננים ולא מציג לי אותם שהם זיכו". הנייר נקרא נכון ושתי שורותיו
// נספרו ("הוחזרו · זוכו 11 · 4"), אבל בטבלה שבכרטיס הופיעו רק שני המוצרים שחסר בהם, והשלישי היה מאחורי "עוד מוצר אחד —
// זוכה במלואו · הצג". מ-v180: פחות מארבעה מוצרים שזוכו במלואם — שורות רגילות בטבלה, כל אחת עם "זוכה במלואו"; ארבעה
// ומעלה — מקופלים כמו קודם.
// כל הנתונים כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json), באותם מוצרים, כמויות וימים כמו המקרה; הגיבוי של
// המשתמש אינו במאגר. מה שנבדק, על האפליקציה כולה — לפי המבנה של הטבלה ולא לפי הטקסט של הכרטיס (גם שורה מקופלת היא
// חלק מה-HTML; מה שנראה על המסך בלי לחיצה נבדק בדפדפן, ב-tests/return-card-full-rows-browser.mjs):
// - המקרה: שלוש שורות בטבלה, בלי קיפול; העמודה "זוכו" שעל המסך מסתכמת למספר שבראש הכרטיס.
// - עד שלושה מוצרים שזוכו במלואם — בטבלה, אחרי מה שקרה בו משהו; ארבעה — מקופלים, ובתוך הקיפול בלי ההערה.
// - החזרה קטנה שזוכתה כולה — המוצרים עצמם, לא "המוצר זוכה במלואו · הצג".
// - שורה שזוכתה רק בחלקה, שממתינה, או שהוחלפה — לא מקבלת "זוכה במלואו".
// - תצוגה בלבד: שום דבר לא נכתב, והמאזן לא משתנה.
// ואותו דבר בכרטיס של הצילום (מיד אחרי "צלם נייר מהנהג"): כשיש פער מול ההחזרה הכרטיס אמר רק מה חסר ("חסר זיכוי על
// ברמן אסלי ×1, פיתות כוסמין ×6"), והפיתות עננים לא הוזכרו בו בכלל. מ-v180, לפני המשפט על הפער: "הנייר זיכה: ברמן
// אסלי 5 פיתות ×3, פיתות עננים 8 ×1" — השורות שנספרו, בסדר שבנייר (עד שש, והשאר "ועוד N שורות"); רק כשיש פער, רק
// בנייר זיכוי, ובלי שורות במחיר אפסי (להן הערה משלהן).
// הרצה: TZ=Asia/Jerusalem node --test tests/return-card-full-rows-v180.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const name = code => (L.products.find(p => p.id === 'code_' + code) || {}).name || code;

const ROW = /<div class="py-2 border-b border-slate-100 last:border-0">(<div class="flex items-center justify-between gap-2">[\s\S]*?<\/span><\/span><\/div>)((?:<div class="text-\[11px\][^>]*>[\s\S]*?<\/div>)*)<\/div>/g;
const rowsOf = h => [...h.matchAll(ROW)].map(m => ({ text: strip(m[1] + ' ' + m[2]), html: m[0], credit: Number(strip((/<span class="w-12 text-center (?!text-slate-700)[^"]*">([^<]*)<\/span><\/span>/.exec(m[1]) || [])[1])) }));

function app(papersList, { returns = [], receipts = [], today = '2026-12-04' } = {}) {
  const r = runtime({ data: { ...fixture(), products: structuredClone(L.products) } });
  r.context.testL = { receipts, returns, papers: papersList };
  r.context.testWrites = [];
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '${today}';
    runCloudTask = async (label, task) => { testWrites.push(task); return true; }; runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  r.card = id => r.run(`returnCardInReceipts(returns.find(x => x.id === '${id}'))`);
  // הטבלה של הכרטיס: shown — השורות שעל המסך בלי לחיצה; folded — השורות שמאחורי "הצג"; title — כותרת הקיפול ('' כשאין)
  r.table = id => {
    const card = r.card(id);
    const from = card.indexOf('<div class="bg-slate-50 rounded-xl px-3 py-2 border border-slate-100">');
    assert.ok(from !== -1, id + ': יש טבלת הוחזרו / זוכו');
    const html = card.slice(from, card.indexOf('נייר הזיכוי מהנהג של ההחזרה הזו', from) === -1 ? undefined : card.indexOf('נייר הזיכוי מהנהג של ההחזרה הזו', from));
    const fold = /<details class="ret-fold"><summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/.exec(html);
    return { html, shown: rowsOf(fold ? html.replace(fold[0], '') : html), folded: fold ? rowsOf(fold[2]) : [], title: fold ? strip(fold[1]) : '', folds: (html.match(/<details class="ret-fold">/g) || []).length };
  };
  // הכרטיס של הצילום במסך "ניירות מהנהג", כמו מיד אחרי קריאה שהצליחה
  r.intake = id => { r.run(`paperIntake = { items: [{ captureId: 'cap1', status: 'saved', paperId: '${id}' }], allIn: true, busy: false };`); return r.run('paperIntakeItemHtml(paperIntake.items[0])'); };
  return r;
}
const ret = (id, date, time, rows, extra = {}) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T' + time + ':00'), sentTo: 'קבוצה בוואטסאפ', ...extra,
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty })) });
const credit = (number, rows, docDay, shot, extra = {}) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: null,
  headerText: 'ח.משלוח החזרה יבש', timestamp: Date.parse(shot || docDay + 'T08:00:00'), ...extra,
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: name(code), qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { unitsOk: true, linesOk: true, checkOk: true, scanStatus: 'agreed' } });
const FULL = 'זוכה במלואו';
const texts = list => list.map(x => x.text);

// המקרה: ההחזרה מ-3.12 (08:05) — ברמן אסלי ×4, פיתות עננים ×1, פיתות כוסמין ×6; נייר הזיכוי 97836 מ-3.12, שצולם ב-4.12
// בבוקר — ברמן אסלי ×3, פיתות עננים ×1. (מספרי הניירות כאן מומצאים, כמו בשאר הבדיקות: 99836 במקום 97836.)
const R312 = () => ret('ret_312', '2026-12-03', '08:05', [['238', 4], ['2387', 1], ['401', 6]]);
const P836 = () => credit('290099836', [['238', 3], ['2387', 1]], '2026-12-03', '2026-12-04T06:57:00');

test('המקרה מ-4.12: מוצר אחד שזוכה במלואו — שורה בטבלה, בשמו, עם "זוכה במלואו"; בלי "עוד מוצר אחד … הצג"', () => {
  const r = app([P836()], { returns: [R312()] });
  const card = r.card('ret_312'), s = strip(card), t = r.table('ret_312');
  assert.match(s, /חסר זיכוי על 7 יח׳ 3\.12\.2026 · 08:05 זוכתה בנייר 99836 מ-3\.12/);
  assert.match(s, /הוחזרו · זוכו 11 · 4 חסר 7/);
  assert.deepEqual(texts(t.shown), ['ברמן אסלי 5 פיתות 4 3 חסר 1', 'פיתות כוסמין 10 בשקית 6 0 חסר 6 — לא בנייר הזיכוי', 'פיתות עננים 8 1 1 ' + FULL],
    'שלושת המוצרים על המסך: מה שחסר בו — למעלה, ומה שזוכה במלואו — אחריו, בשמו');
  assert.deepEqual(t.folded, []);
  assert.equal(t.folds, 0, 'בלי קיפול');
  assert.doesNotMatch(card, /ret-fold|עוד מוצר אחד|ret-fold-show/);
  // ההערה והמספר בירוק, כמו כותרת הקיפול עד v179
  const cloud = t.shown[2].html;
  assert.match(cloud, /<span class="w-12 text-center text-slate-700">1<\/span><span class="w-12 text-center text-emerald-700">1<\/span>/);
  assert.match(cloud, /<div class="text-\[11px\] font-black mt-0\.5 leading-snug text-emerald-700"><i class="fa-solid fa-check" aria-hidden="true"><\/i> זוכה במלואו<\/div>/);
  // מה שעל המסך מסתכם למספר שבראש הכרטיס: 3 + 0 + 1 = 4 (עד v179 נראו 3 + 0, והכותרת אמרה 4)
  assert.equal(t.shown.reduce((a, x) => a + x.credit, 0), 4);
  // שאר הכרטיס — כמו קודם
  assert.match(s, /מה לעשות לבקש מהנהג זיכוי על ברמן אסלי 5 פיתות ×1, פיתות כוסמין 10 בשקית ×6 מההחזרה של 3\.12\./);
  assert.match(s, /נייר הזיכוי מהנהג של ההחזרה הזו נייר הזיכוי 99836 מ-3\.12 2 שורות · 4 יח׳ · תעודת הזיכוי של ההחזרה פתח/);
  assert.equal(r.j('testWrites.length'), 0, 'תצוגה בלבד');
});

test('עד שלושה מוצרים שזוכו במלואם — שורות בטבלה, אחרי מה שקרה בו משהו; ארבעה — מקופלים כמו קודם, ובתוך הקיפול בלי ההערה', () => {
  // שלושה שזוכו במלואם, אחד שזוכה בחלקו ואחד שלא בנייר
  const three = app([credit('290099901', [['238', 3], ['2387', 1], ['101', 2], ['349', 5]], '2026-12-04')],
    { returns: [ret('ret_3', '2026-12-03', '08:05', [['238', 4], ['2387', 1], ['401', 6], ['101', 2], ['349', 5]])] });
  const t3 = three.table('ret_3');
  assert.deepEqual(texts(t3.shown), ['ברמן אסלי 5 פיתות 4 3 חסר 1', 'פיתות כוסמין 10 בשקית 6 0 חסר 6 — לא בנייר הזיכוי',
    'פיתות עננים 8 1 1 ' + FULL, 'אחיד פרוס ברמן 2 2 ' + FULL, name('349') + ' 5 5 ' + FULL], 'לפי הסדר שבהחזרה, אחרי מה שחסר');
  assert.equal(t3.folds, 0);
  // ארבעה שזוכו במלואם — "עוד 4 מוצרים — זוכו במלואם", כמו עד v179
  const four = app([credit('290099902', [['238', 3], ['2387', 1], ['101', 2], ['349', 5], ['344', 1]], '2026-12-04')],
    { returns: [ret('ret_4', '2026-12-03', '08:05', [['238', 4], ['2387', 1], ['401', 6], ['101', 2], ['349', 5], ['344', 1]])] });
  const t4 = four.table('ret_4');
  assert.deepEqual(texts(t4.shown), ['ברמן אסלי 5 פיתות 4 3 חסר 1', 'פיתות כוסמין 10 בשקית 6 0 חסר 6 — לא בנייר הזיכוי']);
  assert.equal(t4.title, 'עוד 4 מוצרים — זוכו במלואם הצג הסתר');
  assert.deepEqual(texts(t4.folded), ['פיתות עננים 8 1 1', 'אחיד פרוס ברמן 2 2', name('349') + ' 5 5', name('344') + ' 1 1'], 'בתוך הקיפול — בלי ההערה (הכותרת שלו אומרת אותה)');
  assert.equal(t4.folds, 1);
  assert.doesNotMatch(four.card('ret_4'), new RegExp('</i> ' + FULL + '</div>'));
  assert.equal(three.j('testWrites.length') + four.j('testWrites.length'), 0);
});

test('החזרה קטנה שזוכתה כולה — המוצרים עצמם בטבלה (לא "המוצר זוכה במלואו · הצג"); ארבעה מוצרים — "כל 4 המוצרים זוכו במלואם"', () => {
  const sets = { 1: [['349', 2]], 2: [['238', 4], ['2381', 1]], 3: [['238', 1], ['349', 1], ['401', 2]], 4: [['1220', 8], ['238', 1], ['339', 1], ['349', 2]] };
  for (const n of [1, 2, 3, 4]) {
    const r = app([credit('29009991' + n, sets[n], '2026-12-04')], { returns: [ret('ret_all', '2026-12-03', '08:05', sets[n])] });
    const s = strip(r.card('ret_all')), t = r.table('ret_all');
    const units = sets[n].reduce((a, x) => a + x[1], 0);
    assert.match(s, new RegExp('זוכתה — נייר 9991' + n + ' .*הוחזרו · זוכו ' + units + ' · ' + units + ' ✓ נייר הזיכוי 9991' + n + ' מ-4\\.12 צולם ומתאים — ההחזרה זוכתה\\. אין מה לעשות\\.'), n + ': הכרטיס עצמו — כמו קודם');
    if (n < 4) {
      assert.deepEqual(texts(t.shown), sets[n].map(([c, q]) => name(c) + ' ' + q + ' ' + q + ' ' + FULL), n + ' מוצרים: כולם בטבלה');
      assert.equal(t.folds, 0, n + ': בלי קיפול');
      assert.doesNotMatch(s, /המוצר זוכה במלואו|המוצרים זוכו במלואם|הצג הסתר/);
    } else {
      assert.deepEqual(t.shown, []);
      assert.equal(t.title, 'כל 4 המוצרים זוכו במלואם הצג הסתר');
      assert.deepEqual(texts(t.folded), sets[n].map(([c, q]) => name(c) + ' ' + q + ' ' + q));
    }
    assert.equal(r.j('testWrites.length'), 0);
  }
});

test('"זוכה במלואו" רק למה שזוכה במלואו: לא לשורה שזוכתה בחלקה, שממתינה לנייר, או שזוכתה כמוצר אחר', () => {
  // נייר משלים שזיכה רק מוצר אחד: השאר "טרם זוכה — ממתינה לתעודת זיכוי", והמוצר שזוכה — בשמו
  const side = app([credit('290099920', [['101', 2]], '2026-12-04')], { returns: [ret('ret_s', '2026-12-03', '08:05', [['101', 2], ['238', 6], ['344', 3], ['349', 1]])] });
  const ts = side.table('ret_s');
  assert.deepEqual(texts(ts.shown), ['ברמן אסלי 5 פיתות 6 0 טרם זוכה 6 — ממתינה לתעודת זיכוי', name('344') + ' 3 0 טרם זוכה 3 — ממתינה לתעודת זיכוי',
    name('349') + ' 1 0 טרם זוכה 1 — ממתינה לתעודת זיכוי', 'אחיד פרוס ברמן 2 2 ' + FULL]);
  // החלפה באותו מחיר (חלה מרובעת במקום קלועה): שתי השורות עם ההסבר שלהן, בלי "זוכה במלואו"; המוצר השלישי — כן
  const swap = app([credit('290099921', [['450', 3], ['238', 2]], '2026-12-04')], { returns: [ret('ret_w', '2026-12-03', '08:05', [['450', 1], ['451', 2], ['238', 2]])] });
  const tw = swap.table('ret_w');
  assert.deepEqual(texts(tw.shown), ['חלה מרובעת ברמן 1 3 2 מהן במקום חלה קלועה ברמן', 'חלה קלועה ברמן 2 0 זוכו כ״חלה מרובעת ברמן״ ×2 — אותו מחיר, אין מה לבקש', 'ברמן אסלי 5 פיתות 2 2 ' + FULL]);
  assert.equal(tw.shown.filter(x => x.text.endsWith(FULL)).length, 1);
  assert.equal(side.j('testWrites.length') + swap.j('testWrites.length'), 0);
});

test('המאזן לא משתנה: אותם פריטים ואותם משפטים כמו לפני השינוי — רק הטבלה שבכרטיס', () => {
  const r = app([P836()], { returns: [R312(), ret('ret_212', '2026-12-02', '07:28', [['238', 1], ['2387', 1]]), ret('ret_3011', '2026-11-30', '07:59', [['238', 1]])] });
  const items = r.j(`currentLedger().items.filter(i => i.state !== 'info').map(i => ({ kind: i.kind, state: i.state, part: i.part && i.part.id, text: ledgerItemText(i, currentLedger(), ledgerAllPapers(currentLedger())).text }))`);
  assert.deepEqual(items, [
    { kind: 'returnedNotCredited', state: 'problem', part: 'ret_312', text: 'חסר זיכוי על ברמן אסלי 5 פיתות ×1, פיתות כוסמין 10 בשקית ×6 מההחזרה של 3.12 — לבקש זיכוי מהנהג' },
    { kind: 'returnNotCreditedYet', state: 'pending', part: 'ret_212', text: 'ההחזרה מ-2.12 (2 מוצרים, 2 יח׳) — ממתינה לתעודת זיכוי' },
    { kind: 'returnNotCreditedYet', state: 'pending', part: 'ret_3011', text: 'ההחזרה מ-30.11 (ברמן אסלי 5 פיתות ×1) — ממתינה לתעודת זיכוי' }]);
  assert.deepEqual(texts(r.table('ret_312').shown).slice(-1), ['פיתות עננים 8 1 1 ' + FULL]);
  assert.equal(r.j('testWrites.length'), 0);
});

// ===== הכרטיס של הצילום =====
const CREDITED = /<div data-paper-credited class="text-\[11px\] text-emerald-700 font-black mt-0\.5"><i class="fa-solid fa-check" aria-hidden="true"><\/i> ([^<]*)<\/div>/g;
const creditedOf = h => [...h.matchAll(CREDITED)].map(m => strip(m[1]));

test('המקרה מ-4.12, בכרטיס של הצילום: "הנייר זיכה: ברמן אסלי ×3, פיתות עננים ×1" — לפני המשפט על מה שחסר', () => {
  const r = app([P836()], { returns: [R312(), ret('ret_212', '2026-12-02', '07:28', [['238', 1], ['2387', 1]]), ret('ret_3011', '2026-11-30', '07:59', [['238', 1]])] });
  const html = r.intake('paper_290099836'), s = strip(html);
  assert.deepEqual(creditedOf(html), ['הנייר זיכה: ברמן אסלי 5 פיתות ×3, פיתות עננים 8 ×1']);
  assert.match(s, /נייר הזיכוי 99836 מ-3\.12 · 2 שורות · 4 יח׳ — נקרא, ויש פער מול ההחזרה תעודת הזיכוי של ההחזרה מ-3\.12 הנייר זיכה: ברמן אסלי 5 פיתות ×3, פיתות עננים 8 ×1 חסר זיכוי על ברמן אסלי 5 פיתות ×1, פיתות כוסמין 10 בשקית ×6 מההחזרה של 3\.12 — לבקש זיכוי מהנהג/);
  // כל שורה שנספרה בנייר — בשמה ובכמות שלה, וסך הכמויות הוא ה"4 יח׳" שבכותרת
  const listed = creditedOf(html)[0].replace('הנייר זיכה: ', '').split(', ');
  assert.deepEqual(listed, r.j(`papers[0].rows.map(paperRowName)`));
  assert.equal(listed.reduce((a, x) => a + Number(x.split(' ×')[1]), 0), 4);
  assert.equal(r.j('testWrites.length'), 0, 'תצוגה בלבד');
});

test('כרטיס הצילום: בלי פער — בלי השורה; נייר שעוד לא נספר — בלי השורה', () => {
  // הנייר זיכה את כל ההחזרה: "✓ … — תואם לנייר", כמו קודם
  const full = app([credit('290099930', [['238', 4], ['2387', 1]], '2026-12-04')], { returns: [ret('ret_f', '2026-12-03', '08:05', [['238', 4], ['2387', 1]])] });
  const hf = full.intake('paper_290099930');
  assert.deepEqual(creditedOf(hf), []);
  assert.match(strip(hf), /✓ נייר הזיכוי 99930 מ-4\.12 · 2 שורות · 5 יח׳ — תואם לנייר תעודת הזיכוי של ההחזרה מ-3\.12/);
  assert.doesNotMatch(hf, /הנייר זיכה|data-paper-credited/);
  // נייר משלים: מה שעוד לא זוכה ממתין (לא פער) — בלי השורה
  const side = app([credit('290099931', [['101', 2]], '2026-12-04')], { returns: [ret('ret_s', '2026-12-03', '08:05', [['101', 2], ['238', 6], ['344', 3], ['349', 1]])] });
  assert.deepEqual(creditedOf(side.intake('paper_290099931')), []);
  // נייר שלא נקרא עד הסוף — לא נספר, ואין מה לומר על מה שזיכה
  const review = app([credit('290099932', [['238', 3], ['2387', 1]], '2026-12-04', null, { state: 'needs-review' })], { returns: [ret('ret_r', '2026-12-03', '08:05', [['238', 4], ['2387', 1], ['401', 6]])] });
  const hr = review.intake('paper_290099932');
  assert.deepEqual(creditedOf(hr), []);
  assert.match(strip(hr), /לא נקרא עד הסוף — לא נספר עד שתבדוק ותאשר אותו/);
});

test('כרטיס הצילום, נייר ארוך: עד שש שורות — כולן; יותר — שש הראשונות ו"ועוד N שורות"', () => {
  const codes = ['450', '451', '238', '344', '233', '220', '232', '349', '101'];
  const names = codes.map(c => name(c) + ' ×1');
  const make = n => {
    const r = app([credit('2900999' + (40 + n), codes.slice(0, n).map(c => [c, 1]), '2026-12-04')], { returns: [ret('ret_n', '2026-12-03', '08:05', codes.slice(0, n).map(c => [c, 1]).concat([['458', 7]]))] });
    const html = r.intake('paper_2900999' + (40 + n));
    assert.match(strip(html), /נקרא, ויש פער מול ההחזרה .*חסר זיכוי על חלומית ארוזה ברמן ×7 מההחזרה של 3\.12 — לבקש זיכוי מהנהג/, String(n));
    return creditedOf(html);
  };
  assert.deepEqual(make(6), ['הנייר זיכה: ' + names.slice(0, 6).join(', ')]);
  assert.deepEqual(make(7), ['הנייר זיכה: ' + names.slice(0, 6).join(', ') + ' ועוד שורה אחת']);
  assert.deepEqual(make(9), ['הנייר זיכה: ' + names.slice(0, 6).join(', ') + ' ועוד 3 שורות']);
});

test('כרטיס הצילום: שורה במחיר אפסי אינה ב"הנייר זיכה" (היא לא נספרה, ויש לה הערה משלה); שורה בלי מוצר — כמו שנקראה', () => {
  // כמו ב-v173: ההחזרה כוללת "6 לחמניות כוסמין" ×3, ובנייר במקומן שורה במחיר ₪0.01 שלא נספרת
  const P = credit('290099950', [['238', 4], ['450', 3]], '2026-12-04', null, { nominal: [{ line: 3, itemCode: '1649', barcode: '4033064', description: 'לחמניות כוסמין', qty: 3, productId: null, matchedBy: null, price: 0.01 }] });
  const r = app([P], { returns: [ret('ret_z', '2026-12-03', '08:05', [['238', 4], ['450', 3], ['649', 3]])] });
  const html = r.intake('paper_290099950'), s = strip(html);
  assert.deepEqual(creditedOf(html), ['הנייר זיכה: ברמן אסלי 5 פיתות ×4, חלה מרובעת ברמן ×3']);
  assert.match(s, /הנייר זיכה: ברמן אסלי 5 פיתות ×4, חלה מרובעת ברמן ×3 שורה במחיר אפסי לא נספרה: לחמניות כוסמין ×3 \(₪0\.01\) חסר זיכוי על 6 לחמניות כוסמין ×3 מההחזרה של 3\.12 — לבקש זיכוי מהנהג/);
  // הפונקציה עצמה: שורה בלי כמות לא נכנסת; שורה שלא זוהתה — בתיאור שנקרא; נייר בלי שורות — כלום
  r.context.testP = { rows: [{ productId: 'code_238', qty: 2 }, { productId: null, description: 'לחם לא מוכר', itemCode: '9999', qty: 1 }, { productId: 'code_450', qty: 0 }, null] };
  assert.equal(r.run('paperCreditedText(testP)'), 'הנייר זיכה: ברמן אסלי 5 פיתות ×2, לחם לא מוכר ×1');
  assert.equal(r.run('paperCreditedText({ rows: [] })'), ''); assert.equal(r.run('paperCreditedText(null)'), '');
  assert.equal(r.j('testWrites.length'), 0);
});

test('הגרסה 180 ומעלה, כולל ההערה ב-service worker', () => {
  const v = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 180, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
