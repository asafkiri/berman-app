// v187 — "ברמן זיכתה — אין נייר": תשובה על "חסר זיכוי על … — לבקש זיכוי מהנהג" כשברמן כבר זיכתה ואין נייר לצלם.
// המקרה (7.12.2026, בעל העסק): "הספק זיכה אותנו עכשיו על הלחמניות חלומית אישית, אבל אין כפתור באפליקציה שאפשר ללחוץ
// להגיד הספק הביא זיכוי הכל טוב". ההחזרה מ-12.11 (חלומית אישית ×3) זוכתה בנייר רק על 2 — "חסר זיכוי על חלומית אישית 3 יח׳
// ×1 מההחזרה של 12.11 — לבקש זיכוי מהנהג" — ועד 186 הכרטיס האדום נסגר רק בצילום של נייר זיכוי נוסף.
// כל ההחזרות והניירות כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json; הגיבוי של המשתמש אינו במאגר), והבדיקות רצות
// על האפליקציה כולה (receipt-scan-harness: רק הרשת, הענן והדפדפן מזויפים).
// מה שנבדק:
// - הכפתור: בכרטיס האדום במאזן ובתוך "מה לעשות" בכרטיס ההחזרה, עם ההסבר; תצוגה בלבד — שום דבר לא נכתב.
// - שאלת האישור: המוצר, הכמות וההחזרה; "מתי ברמן זיכתה?" (ברירת המחדל — היום; לא לפני ההחזרה ולא אחרי היום); ומי שיש לו
//   נייר נשלח לצלם. "ביטול", לחיצה מחוץ לחלון ולחיצה בתוך החלון — לא נרשם דבר.
// - "כן, ברמן זיכתה": תשובה אחת נכתבת (declare: 'credited' — המוצר, הכמות, ההחזרה והיום), החוסר נסגר, ההחזרה "זוכתה —
//   נייר ואישור שלך", והכרטיס אומר מה אושר בלי נייר ומה זיכה הנייר. "בטל" (במאזן) ו"בטל את האישור" (בכרטיס) מחזירים הכל.
// - המרכזת: הזיכוי נספר ביום שנאמר, והיחידות שזוכו נספרות איתו (ההחזרה הולכת אחרי הזיכוי שלה, כמו ב-v153) — בחודש של
//   ההחזרה לא נשאר "חסרו ועדיין לא זוכו", ובחודש של הזיכוי אין "מעבר למה שחויב"; שאר השורה נשאר במקומו.
// - כמה מוצרים חסרים: בוחרים על מה ברמן זיכתה; השאר נשאר "חסר זיכוי". החוסר גדל אחרי התשובה — תשובה נוספת, לצד הראשונה.
// - התשובה נסוגה מפני נייר אמיתי שצולם אחר כך (נייר משלים, נייר בלי שיוך, עודף בהחזרה אחרת) — היחידה לא נספרת פעמיים;
//   הנייר נמחק — התשובה חוזרת. גם מפני החלפה פתוחה, ומפני החזרה שנמחקה. היא לעולם אינה יוצרת עודף.
// - חודש שנסגר מול החשבונית: המרכזות לא זזות, והכרטיס והתשובה נשארים.
// - לא מוצע: החזרה בלי נייר, החזרה שאומתה ידנית, חוסר שממתין לנייר שעוד לא נספר.
// הרצה: TZ=Asia/Jerusalem node --test tests/credited-no-paper-v187.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const name = code => (L.products.find(p => p.id === 'code_' + code) || {}).name || code;
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const LABEL = 'ברמן זיכתה — אין נייר';
const HINT = 'ברמן כבר זיכתה ואין נייר לצלם? לחץ "ברמן זיכתה — אין נייר".';
const RID = 'ret_a', PID = 'paper_290099318';
const MISSING = 'חסר זיכוי על חלומית אישית 3 יח׳ ×1 מההחזרה של 3.10 — לבקש זיכוי מהנהג';

function app(papersList, { returns = [], receipts = [], today = '2026-10-20' } = {}) {
  const r = runtime({ data: { ...fixture(), products: structuredClone(L.products) } });
  r.context.testL = { receipts, returns, papers: papersList };
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; todayStr = () => '${today}';
    runCloudTask = async (label, task) => { testWrites.push(structuredClone(task)); return true; }; runCloudTaskSilent = runCloudTask; ledgerInvalidate();`);
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  r.items = () => r.j(`currentLedger().items.map(i => { const t = ledgerItemText(i, currentLedger(), ledgerAllPapers(currentLedger())); return { id: i.id, kind: i.kind, state: i.state, wait: !!i.waitPaper,
    keys: (i.keys || [{ key: i.key, units: i.units }]).map(z => [z.key, z.units]), text: t.text, detail: t.detail || '', actions: (t.actions || []).map(a => [a.role, a.label]) }; })`);
  r.open = () => r.items().filter(i => i.state === 'problem' || i.state === 'question');
  r.card = id => r.run(`returnCardInReceipts(returns.find(x => x.id === '${id}'), true)`);
  r.retState = (id = RID) => r.run(`returnStateNow(returns.find(x => x.id === '${id}'))`);
  r.states = () => r.j(`Object.fromEntries(Object.entries(currentLedger().states).filter(([k]) => /^decl_cred/.test(k)))`);
  r.decl = () => r.j('currentLedger().declCredits');
  // (התוצאה נוצרת בתוך ה-vm — עותק רגיל, כדי להשוות אותה כאן)
  r.save = async (item, day, only) => JSON.parse(JSON.stringify(await r.run(`saveLedgerCredited(${JSON.stringify(item)}, ${JSON.stringify(day)}${only ? ', ' + JSON.stringify(only) : ''})`)));
  r.ledger = () => { r.run(`setView('ledger')`); return r.node('app').innerHTML; };
  r.history = (filter = 'all') => { r.run(`setView('receiptsHistory'); receiptHistoryFilter = '${filter}'; renderReceiptsHistory();`); return r.node('app').innerHTML; };
  // לחיצה אמיתית: דרך מאזין הלחיצות של האפליקציה (data-role), כמו בדף
  r.tap = dataset => { const target = { dataset }; target.closest = s => s === '[data-role]' ? target : null; return r.events.get('app:click')({ target }); };
  // החלון של שאלת האישור (document.createElement('div') — בבדיקה תמיד אותו צומת)
  r.overlay = () => r.node('new-div');
  r.inOverlay = lc => r.events.get('new-div:click')({ target: { closest: sel => sel === '[data-lc]' && lc ? { dataset: { lc } } : null } });
  r.outside = () => { const ov = r.overlay(); ov.closest = () => null; return r.events.get('new-div:click')({ target: ov }); };
  // מה שהמרכזת של הטווח אומרת על מוצר: כמה הוחזר, כמה זוכה, באילו ימים, והסכום
  // open — "חסר שטרם זוכה" (חיובי) / "מעבר" (שלילי) בשורת המוצר; claims — "חסרו ועדיין לא זוכו" של כל הטווח, בשקלים;
  // moved / note — מה עבר לחודש של הזיכוי ומה הגיע ממנו ([יום ההחזרה, יום הזיכוי, יחידות]), והשורה שכתובה על זה במסך
  r.range = (from, to, key = 'code_3701') => r.j(`(() => { const d = receiptRangeData('${from}', '${to}'); const row = d.matrix.list.find(x => x.key === '${key}') || {};
    const mv = l => l.map(x => [x.day, x.creditDay, x.units]);
    return { netEx: d.netEx, claims: d.openClaimsEx, sent: row.sent || 0, credited: row.credited || 0, open: row.openUnits || 0, amount: row.amount || 0,
      days: Object.fromEntries(Object.entries(row.days || {}).filter(([, c]) => c.r).map(([day, c]) => [day, c.r])),
      moved: { out: mv(d.retMoved.out), in: mv(d.retMoved.in) }, note: String(rangeReturnMovedHtml(d)).replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim() }; })()`);
  r.adjust = (from = '2026-10-01', to = '2026-11-30', key = 'code_3701') => r.j(`ledgerMatrixAdjust(fullLedger(), '${from}', '${to}', papers).filter(x => x.key === '${key}').map(x => [x.day, x.credit, x.papers])`);
  return r;
}
const ret = (id, date, rows, extra = {}) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T08:00:00'), sentTo: 'הנהג', ...extra,
  items: rows.map(([code, qty, more]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty, ...(more || {}) })) });
const credit = (number, rows, docDay, extra = {}) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: null,
  timestamp: Date.parse(docDay + 'T10:00:00') + Number(number.slice(-2)), ...extra,
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: code, qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { unitsOk: true, linesOk: true } });
// ההחזרה מ-3.10 (מומצאת): שלושה מוצרים, 8 יח׳ — ונייר הזיכוי מ-4.10 זיכה רק 2 מתוך 3 "חלומית אישית"
const RET = () => ret(RID, '2026-10-03', [['238', 2], ['450', 3], ['3701', 3]]);
const PAPER = () => credit('290099318', [['238', 2], ['450', 3], ['3701', 2]], '2026-10-04');
const base = (opts = {}) => app([PAPER()], { returns: [RET()], ...opts });
const ITEM = 'returnedNotCredited|problem||' + RID;
// התשובה כפי שהיא נשמרת (לבדיקות של המנוע שמתחילות ממנה)
const answer = (id, rows, docDay, extra = {}) => ({ schema: 1, kind: 'declared', state: 'accepted', declare: 'credited', docDay, timestamp: Date.parse(docDay + 'T12:00:00'), deviceName: '', writtenBy: '187', id,
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, productId: 'code_' + code, qty })), standsFor: { returnId: RID }, ...extra });

test('הכפתור: בכרטיס האדום במאזן ובתוך "מה לעשות" בכרטיס ההחזרה, עם ההסבר — ותצוגה בלבד', () => {
  const r = base();
  const open = r.open();
  assert.deepEqual(open.map(i => [i.id, i.kind, i.keys, i.text]), [[ITEM, 'returnedNotCredited', [['code_3701', 1]], MISSING]]);
  assert.deepEqual(open[0].actions, [['ledger-credited', LABEL]]);
  assert.equal(open[0].detail, 'חלומית אישית 3 יח׳: הוחזרו 3, זוכו 2. אם הנהג הביא עוד תעודת זיכוי — צלם אותה בכפתור "צלם נייר מהנהג" למעלה, וזה ייסגר לבד. ' + HINT);
  // מסך המאזן: הכפתור בתוך הכרטיס האדום, בגובה של לחיצה
  const lh = r.ledger();
  assert.equal((lh.match(/data-role="ledger-credited"/g) || []).length, 1);
  assert.match(lh, new RegExp('<button data-role="ledger-credited" data-item="' + ITEM.replace(/\|/g, '\\|') + '" class="[^"]*min-h-\\[44px\\][^"]*">' + LABEL + '</button>'));
  assert.match(strip(lh), new RegExp(MISSING + ' למה\\? .*' + HINT.replace(/[?.]/g, '\\$&') + ' ' + LABEL + ' ניירות אחרונים'));
  // כרטיס ההחזרה: מתחת ל"לבקש מהנהג זיכוי על …" — אותו כפתור, ואחריו מה עושים כשיש נייר וכשאין
  const card = r.card(RID), s = strip(card);
  assert.match(card, new RegExp('<button data-role="ledger-credited" data-item="' + ITEM.replace(/\|/g, '\\|') + '"'));
  assert.match(s, /מה לעשות לבקש מהנהג זיכוי על חלומית אישית 3 יח׳ ×1 מההחזרה של 3\.10\. ברמן זיכתה — אין נייר הנהג הביא עוד נייר זיכוי\? צלם אותו בכפתור "צלם נייר מהנהג" למעלה — וזה ייסגר לבד\. ברמן כבר זיכתה ואין נייר לצלם\? לחץ "ברמן זיכתה — אין נייר"\./);
  assert.match(s, /חסר זיכוי על 1 יח׳ .*הוחזרו · זוכו 8 · 7 חסר 1/);
  // גם בהיסטוריה, במסנן "פתוחות"
  assert.match(r.history('open'), /data-role="ledger-credited"/);
  assert.equal(r.retState(), 'open');
  assert.deepEqual(r.writes, [], 'תצוגה בלבד');
  assert.deepEqual(r.decl(), []);
});

test('שאלת האישור: מה יירשם, ומתי ברמן זיכתה; "ביטול", לחיצה בחוץ ולחיצה בתוך החלון — לא נרשם דבר', async () => {
  const r = base();
  r.ledger();
  let removed = 0; r.overlay().remove = () => { removed++; };
  r.tap({ role: 'ledger-credited', item: ITEM });
  const h = r.overlay().innerHTML, s = strip(h);
  assert.equal(r.overlay().id, 'ledgerCreditedOverlay');
  assert.match(s, /^ברמן זיכתה — אין נייר לרשום שברמן זיכתה על חלומית אישית 3 יח׳ ×1 מההחזרה של 3\.10, בלי נייר זיכוי\? מתי ברמן זיכתה\? הזיכוי ייספר במרכזת בחודש של התאריך הזה, כמו נייר זיכוי מאותו יום\./);
  assert.match(s, /יש נייר זיכוי מהנהג\? אל תאשר כאן — צלם אותו בכפתור "צלם נייר מהנהג", וזה ייסגר לבד\. את האישור אפשר לבטל אחר כך: במאזן, ב"התשובות שלך"\. כן, ברמן זיכתה ביטול$/);
  // היום שבו ברמן זיכתה: ברירת המחדל — היום; לא לפני ההחזרה ולא אחרי היום
  assert.match(h, /<input id="ledgerCreditedDay" type="date" value="2026-10-20" min="2026-10-03" max="2026-10-20"/);
  assert.match(h, /<label for="ledgerCreditedDay"[^>]*>מתי ברמן זיכתה\?<\/label>/);
  assert.doesNotMatch(h, /type="checkbox"/, 'מוצר אחד — בלי תיבות סימון');
  assert.match(h, /<button data-lc="save" class="[^"]*min-h-\[44px\][^"]*">כן, ברמן זיכתה<\/button><button data-lc="close" class="[^"]*min-h-\[44px\][^"]*">ביטול<\/button>/);
  assert.deepEqual(r.writes, [], 'פתיחת החלון אינה כותבת');
  // לחיצה בתוך החלון (לא על כפתור) — כלום; "ביטול" ולחיצה מחוץ לחלון — נסגר בלי לרשום
  await r.inOverlay(null);
  assert.equal(removed, 0);
  await r.inOverlay('close');
  assert.equal(removed, 1);
  r.tap({ role: 'ledger-credited', item: ITEM });
  await r.outside();
  assert.equal(removed, 2);
  assert.deepEqual(r.writes, []);
  assert.deepEqual(r.toasts, []);
  assert.deepEqual(r.open().map(i => i.text), [MISSING], 'החוסר נשאר');
});

test('"כן, ברמן זיכתה": תשובה אחת נכתבת, החוסר נסגר, והמאזן מאוזן', async () => {
  const r = base();
  r.ledger();
  let removed = 0; r.overlay().remove = () => { removed++; };
  r.tap({ role: 'ledger-credited', item: ITEM });
  r.node('ledgerCreditedDay').value = '2026-10-12';
  await r.inOverlay('save');
  const id = r.run(`'decl_cred_' + ledgerShortHash('${RID}|code_3701')`);
  assert.equal(r.writes.length, 1);
  const w = r.writes[0];
  assert.deepEqual([w.op, w.path.slice(-2)], ['set', ['papers', id]]);
  const { timestamp, ...data } = w.data;
  assert.ok(timestamp > 0);
  assert.deepEqual(data, { schema: 1, kind: 'declared', state: 'accepted', docDay: '2026-10-12', deviceName: '', writtenBy: r.run('APP_VERSION'), declare: 'credited',
    rows: [{ line: 1, itemCode: '3701', productId: 'code_3701', qty: 1 }], standsFor: { returnId: RID }, id });
  assert.deepEqual(r.toasts, ['נרשם: ברמן זיכתה על חלומית אישית 3 יח׳ ×1 ✓']);
  assert.equal(removed, 1, 'החלון נסגר');
  // המאזן: אין חוסר, אין עודף; התשובה נספרת
  assert.deepEqual(r.items().filter(i => i.state !== 'info'), []);
  assert.equal(r.run('currentLedger().count'), 0);
  assert.deepEqual(r.states(), { [id]: 'counted' });
  assert.deepEqual(r.decl(), [{ id, key: 'code_3701', units: 1, day: '2026-10-12', returnId: RID }]);
  assert.equal(r.run(`currentLedger().products['code_3701'].net`), 0);
  assert.equal(r.retState(), 'done');
  assert.deepEqual(r.j('openIssuesList()'), [], 'ההתראה העליונה ירדה');
  // המסך צויר מחדש: "הכל מאוזן", והתשובה ב"התשובות שלך" עם "בטל"
  const lh = r.node('app').innerHTML, s = strip(lh);
  assert.match(s, /הכל מאוזן כל מה שחויב וזוכה תואם למה שנקלט והוחזר\./);
  assert.doesNotMatch(lh, /data-role="ledger-credited"/);
  assert.match(s, /התשובות שלך \(1\) אישרת: ברמן זיכתה על חלומית אישית 3 יח׳ ×1 בלי נייר \(ההחזרה מ-3\.10\) — נספר ב-12\.10 בטל$/);
  assert.match(lh, new RegExp('<button data-role="ledger-undo" data-id="' + id + '"'));
  // לחיצה שנייה על אותו פריט (מסך ישן): אין כבר חוסר — לא נכתב שוב
  assert.deepEqual(await r.save(ITEM, '2026-10-12'), { ok: false, why: 'gone' });
  r.tap({ role: 'ledger-credited', item: ITEM });
  assert.equal(r.toasts.at(-1), 'המאזן השתנה — אין כאן כבר זיכוי חסר');
  assert.equal(r.writes.length, 1);
});

test('כרטיס ההחזרה אחרי האישור: "זוכתה — נייר ואישור שלך", מה אושר בלי נייר ומה זיכה הנייר, ו"בטל את האישור"', async () => {
  const r = base();
  const res = await r.save(ITEM, '2026-10-12');
  assert.deepEqual(res, { ok: true, id: res.id, list: 'חלומית אישית 3 יח׳ ×1' });
  const card = r.card(RID), s = strip(card);
  assert.match(s, /^תעודת חזרות \/ זיכוי זוכתה — נייר ואישור שלך 3\.10\.2026 · 08:00 זוכתה בנייר 99318 מ-4\.10 הוחזרו · זוכו 8 · 8 ✓ על חלומית אישית 3 יח׳ ×1 אישרת שברמן זיכתה בלי נייר \(12\.10\); את השאר זיכה נייר הזיכוי 99318 מ-4\.10 — ההחזרה זוכתה\. אין מה לעשות\. בטל את האישור מוצר הוחזרו זוכו/);
  assert.match(s, /חלומית אישית 3 יח׳ 3 3 1 מהן בלי נייר — אישרת שברמן זיכתה ברמן אסלי 5 פיתות 2 2 זוכה במלואו חלה מרובעת ברמן 3 3 זוכה במלואו/);
  assert.doesNotMatch(s, /חסר|צולם ומתאים|לבקש מהנהג/);
  assert.doesNotMatch(card, /<\/i> מה לעשות<\/div>/, 'בלי תיבת "מה לעשות"');
  assert.equal((card.match(/data-ret-declared/g) || []).length, 1);
  assert.match(card, new RegExp('<button data-role="ledger-undo" data-id="' + res.id + '" class="[^"]*min-h-\\[44px\\][^"]*">בטל את האישור</button>'));
  assert.doesNotMatch(card, /data-role="ledger-credited"/);
  // בהיסטוריה: במסנן "זוכו", לא ב"פתוחות"
  assert.match(r.history('done'), /data-ret-declared/);
  assert.doesNotMatch(r.history('open'), /data-rc-card="ret:ret_a"/);
});

test('"בטל" במאזן ו"בטל את האישור" בכרטיס: התשובה נמחקת, והחוסר חוזר', async () => {
  const r = base();
  const { id } = await r.save(ITEM, '2026-10-12');
  r.ledger();
  r.tap({ role: 'ledger-undo', id });
  await new Promise(res => setImmediate(res));
  assert.deepEqual(r.writes.map(w => [w.op, w.path.at(-1)]), [['set', id], ['delete', id]]);
  assert.equal(r.writes[1].data.text, 'אישרת: ברמן זיכתה על חלומית אישית 3 יח׳ ×1 בלי נייר (ההחזרה מ-3.10) — נספר ב-12.10', 'מה שבוטל — ביומן');
  assert.deepEqual(r.j(`papers.filter(p => p.kind === 'declared')`), []);
  assert.deepEqual(r.open().map(i => i.text), [MISSING]);
  assert.equal(r.retState(), 'open');
  assert.match(r.node('app').innerHTML, /data-role="ledger-credited"/, 'המאזן צויר מחדש, עם הכפתור');
  // ומכרטיס ההחזרה, בהיסטוריה: ההיסטוריה מצוירת מחדש
  const again = await r.save(ITEM, '2026-10-12');
  assert.equal(again.id, id, 'אותה תשובה — אותו מזהה');
  assert.match(r.history('done'), /data-ret-declared/);
  r.tap({ role: 'ledger-undo', id });
  await new Promise(res => setImmediate(res));
  assert.equal(r.writes.at(-1).op, 'delete');
  assert.equal(r.run('currentView'), 'receiptsHistory');
  const page = r.node('app').innerHTML;
  assert.doesNotMatch(page, /data-ret-declared/);
  assert.equal(r.retState(), 'open');
  assert.match(r.history('open'), /data-role="ledger-credited"/);
});

test('המרכזת: הזיכוי נספר ביום שנאמר, והיחידה שזוכתה נספרת איתו — בחודש של ההחזרה לא נשאר "חסר", ובחודש של הזיכוי אין "מעבר"', async () => {
  const OCT = ['2026-10-01', '2026-10-31'], NOV = ['2026-11-01', '2026-11-30'];
  const row = x => [x.sent, x.credited, x.open, x.amount, x.claims, x.days];
  // באותו חודש: היחידה נספרת ביום שנאמר (גם ה"הוחזר" שלה), והחודש מאוזן — בלי שורת מידע
  let r = base();
  const before = r.range(...OCT);
  assert.deepEqual(row(before), [3, 2, 1, -23, 11.5, { '2026-10-03': 2 }], 'לפני: הוחזרו 3, זוכו 2 — אחת "חסרה ועדיין לא זוכתה", 11.50 ₪');
  const { id } = await r.save(ITEM, '2026-10-12');
  const after = r.range(...OCT);
  assert.deepEqual(row(after), [3, 3, 0, -34.5, 0, { '2026-10-03': 2, '2026-10-12': 1 }]);
  assert.equal(Math.round((after.netEx - before.netEx) * 100) / 100, -11.5, 'יחידה אחת, במחיר החשבונית');
  assert.deepEqual([after.moved, after.note], [{ out: [], in: [] }, '']);
  assert.deepEqual(r.adjust(), [['2026-10-03', 2, [PID, id]], ['2026-10-12', 1, [id]]]);
  // טווח קצר מהחודש: מה שזוכה ב-12.10 נספר רק בטווח שכולל את ה-12.10 — ושם גם ה"הוחזר" שלו
  const early = r.range('2026-10-01', '2026-10-05'), late = r.range('2026-10-10', '2026-10-15');
  assert.deepEqual([row(early), early.moved], [[2, 2, 0, -23, 0, { '2026-10-03': 2 }], { out: [['2026-10-03', '2026-10-12', 1]], in: [] }]);
  assert.deepEqual([row(late), late.moved], [[1, 1, 0, -11.5, 0, { '2026-10-12': 1 }], { out: [], in: [['2026-10-03', '2026-10-12', 1]] }]);
  // ברמן זיכתה בחודש שאחרי — כמו נייר זיכוי מאותו יום: הסכום של אוקטובר לא זז, והיחידה (הוחזר וזוכה) נספרת בנובמבר
  r = base({ today: '2026-11-05' });
  const oct = r.range(...OCT), nov = r.range(...NOV);
  assert.deepEqual(row(oct), [3, 2, 1, -23, 11.5, { '2026-10-03': 2 }]);
  assert.deepEqual([row(nov), nov.netEx, nov.note], [[0, 0, 0, 0, 0, {}], 0, '']);
  await r.save(ITEM, '2026-11-02');
  const oct2 = r.range(...OCT), nov2 = r.range(...NOV);
  assert.deepEqual(row(oct2), [2, 2, 0, -23, 0, { '2026-10-03': 2 }], 'אוקטובר: אין יותר "חסרו ועדיין לא זוכו" — היחידה נספרת בחודש של הזיכוי');
  assert.equal(oct2.netEx, oct.netEx, 'הצפוי בחשבונית של אוקטובר — בדיוק כמו קודם');
  assert.deepEqual([oct2.moved, oct2.note], [{ out: [['2026-10-03', '2026-11-02', 1]], in: [] }, '1 יח׳ מההחזרה מ-3.10 זוכו ב-2.11 — נספרות בחודש של הזיכוי']);
  assert.deepEqual([row(nov2), nov2.netEx], [[1, 1, 0, -11.5, 0, { '2026-11-02': 1 }], -11.5], 'נובמבר: הוחזרה 1, זוכתה 1 — לא "מעבר למה שחויב"');
  assert.deepEqual([nov2.moved, nov2.note], [{ out: [], in: [['2026-10-03', '2026-11-02', 1]] }, 'כולל 1 יח׳ מההחזרה מ-3.10 שזוכו ב-2.11']);
  // שאר המוצרים של ההחזרה — במקומם
  assert.deepEqual([r.range(...OCT, 'code_450'), r.range(...NOV, 'code_450')].map(x => [x.sent, x.credited, x.open]), [[3, 3, 0], [0, 0, 0]]);
  assert.equal(r.retState(), 'done');
  // "בטל": המרכזות חוזרות בדיוק למה שהיו
  await r.run(`undoLedgerDeclaration(papers.find(p => p.declare === 'credited').id)`);
  assert.deepEqual([r.range(...OCT), r.range(...NOV)], [oct, nov]);
});

test('התאריך: לא לפני ההחזרה, לא אחרי היום, ולא ריק — לא נרשם דבר, והחלון נשאר פתוח', async () => {
  const r = base();
  for (const day of ['2026-10-02', '2026-10-21', '2027-01-01', '', '12/10/2026', '2026-10-1', null])
    assert.deepEqual(await r.save(ITEM, day), { ok: false, why: 'day' }, String(day));
  assert.deepEqual(r.writes, []);
  // בחלון: הודעה, והחלון לא נסגר
  r.ledger();
  let removed = 0; r.overlay().remove = () => { removed++; };
  r.tap({ role: 'ledger-credited', item: ITEM });
  r.node('ledgerCreditedDay').value = '2026-10-01';
  await r.inOverlay('save');
  assert.deepEqual(r.toasts, ['בחר תאריך בין 3.10 להיום']);
  assert.equal(removed, 0);
  assert.deepEqual(r.writes, []);
  // הקצוות עצמם — כן: יום ההחזרה, והיום
  assert.equal((await r.save(ITEM, '2026-10-03')).ok, true);
  assert.equal(r.writes[0].data.docDay, '2026-10-03');
  const r2 = base();
  assert.equal((await r2.save(ITEM, '2026-10-20')).ok, true);
});

test('כמה מוצרים חסרים: תיבת סימון לכל אחד; מה שלא סומן נשאר "חסר זיכוי", ואפשר לענות עליו אחר כך', async () => {
  const r = app([credit('290099318', [['238', 2], ['450', 2], ['3701', 2]], '2026-10-04')], { returns: [RET()] });
  const open = r.open();
  assert.deepEqual(open.map(i => [i.id, i.keys, i.text]), [[ITEM, [['code_450', 1], ['code_3701', 1]], 'חסר זיכוי על חלה מרובעת ברמן ×1, חלומית אישית 3 יח׳ ×1 מההחזרה של 3.10 — לבקש זיכוי מהנהג']]);
  r.tap({ role: 'ledger-credited', item: ITEM });
  const h = r.overlay().innerHTML;
  assert.match(strip(h), /^ברמן זיכתה — אין נייר על מה ברמן זיכתה, מההחזרה של 3\.10, בלי נייר זיכוי\? חלה מרובעת ברמן ×1 חלומית אישית 3 יח׳ ×1 מתי ברמן זיכתה\?/);
  assert.deepEqual(h.match(/<input type="checkbox"[^>]*>/g), ['<input type="checkbox" data-lc-key="code_450" checked class="w-5 h-5 shrink-0 accent-emerald-600">', '<input type="checkbox" data-lc-key="code_3701" checked class="w-5 h-5 shrink-0 accent-emerald-600">']);
  assert.equal((h.match(/<label class="[^"]*min-h-\[44px\]/g) || []).length, 2, 'שורה של לחיצה לכל מוצר');
  // שום מוצר לא סומן / מוצר שאינו חסר — לא נרשם
  assert.deepEqual(await r.save(ITEM, '2026-10-10', []), { ok: false, why: 'none' });
  assert.deepEqual(await r.save(ITEM, '2026-10-10', ['code_238']), { ok: false, why: 'none' });
  assert.deepEqual(r.writes, []);
  // רק "חלומית אישית": היא נסגרת, "חלה מרובעת" נשארת חסרה — עם הכפתור
  const a = await r.save(ITEM, '2026-10-10', ['code_3701']);
  assert.deepEqual([a.ok, a.list], [true, 'חלומית אישית 3 יח׳ ×1']);
  assert.deepEqual(r.writes[0].data.rows, [{ line: 1, itemCode: '3701', productId: 'code_3701', qty: 1 }]);
  assert.deepEqual(r.open().map(i => [i.keys, i.text, i.actions]), [[[['code_450', 1]], 'חסר זיכוי על חלה מרובעת ברמן ×1 מההחזרה של 3.10 — לבקש זיכוי מהנהג', [['ledger-credited', LABEL]]]]);
  assert.equal(r.retState(), 'open');
  const mid = strip(r.card(RID));
  assert.match(mid, /חסר זיכוי על 1 יח׳ .*הוחזרו · זוכו 8 · 7 חסר 1 מה לעשות לבקש מהנהג זיכוי על חלה מרובעת ברמן ×1 מההחזרה של 3\.10\. ברמן זיכתה — אין נייר/);
  assert.match(mid, /חלה מרובעת ברמן 3 2 חסר 1 חלומית אישית 3 יח׳ 3 3 1 מהן בלי נייר — אישרת שברמן זיכתה/);
  assert.doesNotMatch(r.card(RID), /data-ret-declared/, 'עוד לא "זוכתה"');
  // ואחר כך גם על השנייה: תשובה נפרדת, במזהה משלה
  const b = await r.save(ITEM, '2026-10-15');
  assert.deepEqual([b.ok, b.list], [true, 'חלה מרובעת ברמן ×1']);
  assert.notEqual(b.id, a.id);
  assert.deepEqual(r.writes.map(w => [w.data.id, w.data.docDay, w.data.rows.map(x => [x.productId, x.qty])]), [[a.id, '2026-10-10', [['code_3701', 1]]], [b.id, '2026-10-15', [['code_450', 1]]]]);
  assert.deepEqual(r.open(), []);
  assert.equal(r.retState(), 'done');
  assert.deepEqual(r.states(), { [a.id]: 'counted', [b.id]: 'counted' });
  // הכרטיס: שתי התשובות במשפט אחד, וכל כפתור אומר מה הוא מבטל
  const card = r.card(RID), s = strip(card);
  assert.match(s, /זוכתה — נייר ואישור שלך .*הוחזרו · זוכו 8 · 8 ✓ על חלומית אישית 3 יח׳ ×1, חלה מרובעת ברמן ×1 אישרת שברמן זיכתה בלי נייר \(10\.10, 15\.10\); את השאר זיכה נייר הזיכוי 99318 מ-4\.10 — ההחזרה זוכתה\. אין מה לעשות\. בטל את האישור על חלומית אישית 3 יח׳ ×1 בטל את האישור על חלה מרובעת ברמן ×1 מוצר הוחזרו זוכו/);
  assert.deepEqual([...card.matchAll(/data-role="ledger-undo" data-id="([^"]+)"/g)].map(m => m[1]), [a.id, b.id]);
  // שני המוצרים יחד, בתשובה אחת (ברירת המחדל של החלון — הכל מסומן)
  const r2 = app([credit('290099318', [['238', 2], ['450', 2], ['3701', 2]], '2026-10-04')], { returns: [RET()] });
  const both = await r2.save(ITEM, '2026-10-10', ['code_3701', 'code_450']);
  assert.deepEqual([both.ok, both.list], [true, 'חלה מרובעת ברמן ×1, חלומית אישית 3 יח׳ ×1']);
  assert.deepEqual(r2.writes[0].data.rows, [{ line: 1, itemCode: '450', productId: 'code_450', qty: 1 }, { line: 2, itemCode: '3701', productId: 'code_3701', qty: 1 }]);
  assert.deepEqual(r2.open(), []);
  assert.match(strip(r2.ledger()), /התשובות שלך \(1\) אישרת: ברמן זיכתה על חלה מרובעת ברמן ×1, חלומית אישית 3 יח׳ ×1 בלי נייר \(ההחזרה מ-3\.10\) — נספר ב-10\.10 בטל$/);
  assert.match(strip(r2.card(RID)), /אין מה לעשות\. בטל את האישור מוצר הוחזרו זוכו/, 'תשובה אחת — כפתור אחד, בלי פירוט');
});

test('החוסר גדל אחרי התשובה: מה שכבר אושר כתוב, ותשובה נוספת נשמרת לצד הראשונה; חוסר שקטן — התשובה המיותרת לא נספרת', async () => {
  const r = base();
  const a = await r.save(ITEM, '2026-10-10');
  // ההחזרה נערכה: הוחזרו 5 ולא 3
  r.run(`returns[0].items.find(l => l.productId === 'code_3701').qty = 5; ledgerInvalidate();`);
  const open = r.open();
  assert.deepEqual(open.map(i => [i.keys, i.text]), [[[['code_3701', 2]], 'חסר זיכוי על חלומית אישית 3 יח׳ ×2 מההחזרה של 3.10 — לבקש זיכוי מהנהג']]);
  assert.equal(open[0].detail, 'חלומית אישית 3 יח׳: הוחזרו 5, זוכו 2, ועוד 1 בלי נייר (אישרת שברמן זיכתה). אם הנהג הביא עוד תעודת זיכוי — צלם אותה בכפתור "צלם נייר מהנהג" למעלה, וזה ייסגר לבד. ' + HINT);
  assert.match(strip(r.card(RID)), /חלומית אישית 3 יח׳ 5 3 1 מהן בלי נייר — אישרת שברמן זיכתה חסר 2/);
  const b = await r.save(ITEM, '2026-10-18');
  assert.equal(b.id, a.id + '_2', 'לא דורסת את הראשונה');
  assert.deepEqual(r.writes.map(w => [w.data.id, w.data.docDay, w.data.rows[0].qty]), [[a.id, '2026-10-10', 1], [b.id, '2026-10-18', 2]]);
  assert.deepEqual(r.open(), []);
  assert.deepEqual(r.decl(), [{ id: a.id, key: 'code_3701', units: 1, day: '2026-10-10', returnId: RID }, { id: b.id, key: 'code_3701', units: 2, day: '2026-10-18', returnId: RID }]);
  // אותו מוצר בשתי תשובות — בכרטיס פעם אחת, בסך הכל; ושני כפתורי ביטול, כל אחד אומר על מה
  assert.match(strip(r.card(RID)), /הוחזרו · זוכו 10 · 10 ✓ על חלומית אישית 3 יח׳ ×3 אישרת שברמן זיכתה בלי נייר \(10\.10, 18\.10\); .*בטל את האישור על חלומית אישית 3 יח׳ ×1 בטל את האישור על חלומית אישית 3 יח׳ ×2 מוצר הוחזרו זוכו חלומית אישית 3 יח׳ 5 5 3 מהן בלי נייר — אישרת שברמן זיכתה/);
  assert.deepEqual(r.adjust(), [['2026-10-03', 2, [PID, a.id, b.id]], ['2026-10-10', 1, [a.id]], ['2026-10-18', 2, [b.id]]]);
  // במרכזת: כל תשובה ביום שלה — גם ה"הוחזר" של היחידות שלה; ובחודש כולו הוחזרו 5 וזוכו 5
  assert.deepEqual([['2026-10-03', '2026-10-03'], ['2026-10-10', '2026-10-10'], ['2026-10-18', '2026-10-18'], ['2026-10-01', '2026-10-31']].map(d => { const x = r.range(...d); return [x.sent, x.credited, x.open]; }),
    [[2, 2, 0], [1, 1, 0], [2, 2, 0], [5, 5, 0]]);
  // ההחזרה חזרה ל-3: נשאר חוסר של אחת — הראשונה סוגרת אותו, השנייה "הוחלפה" (לא נספרת, לא מוצגת). אין עודף
  r.run(`returns[0].items.find(l => l.productId === 'code_3701').qty = 3; ledgerInvalidate();`);
  assert.deepEqual(r.states(), { [a.id]: 'counted', [b.id]: 'superseded' });
  assert.deepEqual(r.decl().map(c => [c.id, c.units]), [[a.id, 1]]);
  assert.deepEqual(r.items().filter(i => i.state !== 'info'), []);
  assert.match(strip(r.ledger()), /התשובות שלך \(1\) אישרת: ברמן זיכתה על חלומית אישית 3 יח׳ ×1 בלי נייר \(ההחזרה מ-3\.10\) — נספר ב-10\.10 בטל$/);
  // תשובה אחת על 2, וההחזרה קטנה כך שחסרה רק 1: נספרת רק 1, והתשובה אומרת זאת
  r.run(`papers = papers.filter(p => p.id !== '${a.id}'); returns[0].items.find(l => l.productId === 'code_3701').qty = 3; ledgerInvalidate();`);
  assert.deepEqual(r.states(), { [b.id]: 'counted' });
  assert.deepEqual(r.decl().map(c => [c.id, c.units]), [[b.id, 1]]);
  assert.equal(r.run(`currentLedger().products['code_3701'].net`), 0, 'לעולם לא עודף');
  assert.match(strip(r.ledger()), /אישרת: ברמן זיכתה על חלומית אישית 3 יח׳ ×2 בלי נייר \(ההחזרה מ-3\.10\) — נספר ב-18\.10 · רק 1 יח׳ לפי התשובה, השאר כבר בנייר שצולם בטל$/);
  // אין חוסר בכלל (הוחזרו 2, זוכו 2): התשובה לא נספרת, וההחזרה "זוכתה" בנייר שלה
  r.run(`returns[0].items.find(l => l.productId === 'code_3701').qty = 2; ledgerInvalidate();`);
  assert.deepEqual(r.states(), { [b.id]: 'superseded' });
  assert.deepEqual(r.decl(), []);
  assert.equal(r.retState(), 'done');
  assert.match(strip(r.card(RID)), /זוכתה — נייר 99318 .*✓ נייר הזיכוי 99318 מ-4\.10 צולם ומתאים — ההחזרה זוכתה\. אין מה לעשות\./);
  assert.doesNotMatch(r.ledger(), /התשובות שלך/);
});

test('נייר אמיתי שצולם אחר כך: התשובה נסוגה מפניו — היחידה נספרת פעם אחת, בנייר; הנייר נמחק — התשובה חוזרת', async () => {
  // (א) נייר משלים בתוך השבועיים — משויך להחזרה וסוגר אותה
  let r = base();
  const { id } = await r.save(ITEM, '2026-10-10');
  assert.deepEqual(r.adjust(), [['2026-10-03', 2, [PID, id]], ['2026-10-10', 1, [id]]]);
  r.context.fix = credit('290099401', [['3701', 1]], '2026-10-11');
  r.run('papers = papers.concat([fix]); ledgerInvalidate();');
  assert.deepEqual(r.states(), { [id]: 'superseded' });
  assert.deepEqual(r.decl(), []);
  assert.deepEqual(r.items().filter(i => i.state !== 'info'), [], 'לא חוסר, ולא עודף');
  assert.equal(r.run(`currentLedger().products['code_3701'].net`), 0);
  assert.deepEqual(r.adjust(), [['2026-10-03', 3, [PID, 'paper_290099401']]], 'שלוש יחידות זוכו — לא ארבע');
  const whole = r.range('2026-10-01', '2026-10-31');
  assert.deepEqual([whole.sent, whole.credited, whole.open, whole.days, whole.moved], [3, 3, 0, { '2026-10-03': 3 }, { out: [], in: [] }], 'תשובה שנסוגה אינה מזיזה דבר במרכזת');
  const s = strip(r.card(RID));
  assert.match(s, /זוכתה — 2 ניירות .*✓ ניירות 99318, 99401 מהנהג זיכו את כל מה שהוחזר — ההחזרה זוכתה\. אין מה לעשות\./);
  assert.doesNotMatch(r.card(RID), /data-ret-declared|בלי נייר/);
  assert.doesNotMatch(r.ledger(), /התשובות שלך/, 'תשובה שהוחלפה בנייר אינה מוצגת');
  // הנייר נמחק: התשובה חוזרת לספור
  r.run(`papers = papers.filter(p => p.id !== 'paper_290099401'); ledgerInvalidate();`);
  assert.deepEqual(r.states(), { [id]: 'counted' });
  assert.equal(r.retState(), 'done');
  assert.deepEqual(r.open(), []);
  // (ב) נייר שצולם יותר משבועיים אחרי ההחזרה — לא משויך אליה, אבל מקזז את החוסר במוצר
  r = base();
  const b = await r.save(ITEM, '2026-10-10');
  r.context.fix = credit('290099402', [['3701', 1]], '2026-10-19');
  r.run('papers = papers.concat([fix]); ledgerInvalidate();');
  assert.deepEqual(r.j(`currentLedger().products['code_3701'].parts.map(x => [x.type, x.id, x.gap])`), [['return', RID, 1], ['paper', 'paper_290099402', -1]]);
  assert.deepEqual(r.states(), { [b.id]: 'superseded' });
  assert.deepEqual(r.decl(), []);
  assert.deepEqual(r.open(), []);
  assert.equal(r.retState(), 'done');
  assert.deepEqual(r.adjust(), [['2026-10-03', 2, [PID]], ['2026-10-19', 1, ['paper_290099402']]], 'פעם אחת — ביום של הנייר');
  assert.equal(r.range('2026-10-01', '2026-10-31').credited, 3);
  // (ג) הנהג הוסיף את היחידה לנייר של ההחזרה הבאה: עודף שם מקזז את החוסר כאן
  r = base();
  const c = await r.save(ITEM, '2026-10-10');
  r.context.rb = ret('ret_b', '2026-10-12', [['3701', 1], ['450', 1]]); r.context.pb = credit('290099403', [['3701', 2], ['450', 1]], '2026-10-13');
  r.run('returns = [rb].concat(returns); papers = papers.concat([pb]); ledgerInvalidate();');
  assert.deepEqual(r.j(`currentLedger().products['code_3701'].parts.map(x => [x.type, x.id, x.gap])`), [['return', 'ret_b', -1], ['return', RID, 1]]);
  assert.deepEqual(r.states(), { [c.id]: 'superseded' });
  assert.deepEqual(r.decl(), []);
  assert.deepEqual(r.open(), []);
  assert.equal(r.run(`currentLedger().products['code_3701'].net`), 0);
  assert.equal(r.range('2026-10-01', '2026-10-31').credited, 4, 'הוחזרו 4 (3 + 1), זוכו 4 (2 + 2) — בלי התשובה');
});

test('החלפה פתוחה קודמת לתשובה; החזרה שנמחקה ותשובה פגומה — לא נספרות ולא שוברות את המאזן', () => {
  // נייר שזיכה "6 לחמניות כוסמין" במקום "חלומית אישית": זו שאלה משלה ("מקבל את ההחלפה") — התשובה לא סוגרת אותה
  const r = app([credit('290099318', [['450', 2], ['3701', 1], ['649', 1]], '2026-10-04'), answer('decl_cred_x', [['3701', 1]], '2026-10-10')], { returns: [ret(RID, '2026-10-03', [['450', 2], ['3701', 2]])] });
  assert.deepEqual(r.items().map(i => [i.kind, i.state, i.text]), [['swap', 'problem', 'ברמן זיכתה 6 לחמניות כוסמין ×1 במקום חלומית אישית 3 יח׳ שהחזרת ב-3.10']]);
  assert.deepEqual(r.states(), { decl_cred_x: 'superseded' });
  assert.deepEqual(r.decl(), []);
  // ההחזרה נמחקה: התשובה "הוחלפה" — לא נספרת, לא מוצגת
  const gone = app([answer('decl_cred_x', [['3701', 1]], '2026-10-10')], { returns: [] });
  assert.deepEqual(gone.states(), { decl_cred_x: 'superseded' });
  assert.deepEqual(gone.items(), []);
  assert.deepEqual(gone.adjust(), []);
  assert.doesNotMatch(gone.ledger(), /התשובות שלך/);
  // תשובות פגומות (בלי החזרה, בלי שורות, כמות אפס, מוצר שאינו בהחזרה) — כלום; התשובה התקינה שלצידן נספרת
  const bad = base();
  bad.context.extra = [answer('decl_cred_b1', [['3701', 1]], '2026-10-10', { standsFor: null }), answer('decl_cred_b2', [], '2026-10-10'), { ...answer('decl_cred_b3', [['3701', 0]], '2026-10-10') },
    answer('decl_cred_b4', [['649', 1]], '2026-10-10'), { ...answer('decl_cred_b5', [['3701', 1]], '2026-10-10'), rows: null }, answer('decl_cred_b6', [['3701', 1]], '2026-10-10', { standsFor: { returnId: 'ret_nope' } })];
  bad.run('papers = papers.concat(extra); ledgerInvalidate();');
  assert.deepEqual(bad.states(), { decl_cred_b1: 'superseded', decl_cred_b2: 'superseded', decl_cred_b3: 'superseded', decl_cred_b4: 'superseded', decl_cred_b5: 'superseded', decl_cred_b6: 'superseded' });
  assert.deepEqual(bad.open().map(i => i.text), [MISSING], 'החוסר נשאר — אף אחת מהן לא סגרה אותו');
  bad.context.good = answer('decl_cred_ok', [['3701', 4]], '2026-10-11'); // יותר ממה שחסר — נספרת רק היחידה שחסרה
  bad.run('papers = papers.concat([good]); ledgerInvalidate();');
  assert.deepEqual(bad.decl(), [{ id: 'decl_cred_ok', key: 'code_3701', units: 1, day: '2026-10-11', returnId: RID }]);
  assert.deepEqual(bad.open(), []);
  assert.equal(bad.run(`currentLedger().products['code_3701'].net`), 0);
});

test('חודש שנסגר מול החשבונית: המרכזות לא זזות, הכרטיס נשאר "זוכתה", והתשובה נשארת ברשימה — עם שם המוצר ויום ההחזרה', async () => {
  const r = base({ today: '2026-11-05' });
  const { id } = await r.save(ITEM, '2026-11-02');
  const oct = r.range('2026-10-01', '2026-10-31'), nov = r.range('2026-11-01', '2026-11-30');
  r.run(`ledgerClosedThrough = '2026-10-31'; ledgerInvalidate();`);
  // המאזן החי מתחיל ב-1.11: ההחזרה מלפניו, והתשובה "מחוץ לתקופה"; המאזן המלא (הכרטיסים, המרכזת) ממשיך לספור אותה
  assert.equal(r.run('currentLedger().start'), '2026-11-01');
  assert.deepEqual(r.states(), { [id]: 'outside' });
  assert.equal(r.run(`fullLedger().states['${id}']`), 'counted');
  assert.deepEqual(r.items(), []);
  assert.deepEqual(r.range('2026-10-01', '2026-10-31'), oct);
  assert.deepEqual(r.range('2026-11-01', '2026-11-30'), nov);
  assert.equal(nov.credited, 1);
  assert.equal(r.retState(), 'done');
  assert.match(strip(r.card(RID)), /זוכתה — נייר ואישור שלך .*✓ על חלומית אישית 3 יח׳ ×1 אישרת שברמן זיכתה בלי נייר \(2\.11\); את השאר זיכה נייר הזיכוי 99318 מ-4\.10 — ההחזרה זוכתה\. אין מה לעשות\. בטל את האישור/);
  assert.match(strip(r.ledger()), /התשובות שלך \(1\) אישרת: ברמן זיכתה על חלומית אישית 3 יח׳ ×1 בלי נייר \(ההחזרה מ-3\.10\) — נספר ב-2\.11 בטל$/);
});

test('לא מוצע: החזרה בלי נייר, החזרה שאומתה ידנית, וחוסר שממתין לנייר שעוד לא נספר — ושמירה ישירה נדחית', async () => {
  // בלי נייר בכלל — "ממתינה לתעודת זיכוי" (שם יש "בדיקה ידנית")
  let r = app([], { returns: [ret(RID, '2026-10-03', [['3701', 3]])] });
  assert.deepEqual(r.items().map(i => [i.kind, i.state, i.actions]), [['returnNotCreditedYet', 'pending', []]]);
  assert.deepEqual(await r.save(r.items()[0].id, '2026-10-10'), { ok: false, why: 'gone' });
  r.tap({ role: 'ledger-credited', item: r.items()[0].id });
  assert.deepEqual(r.toasts, ['המאזן השתנה — אין כאן כבר זיכוי חסר']);
  assert.equal(r.overlay().innerHTML, '', 'בלי חלון');
  assert.doesNotMatch(r.card(RID) + r.ledger(), /ledger-credited/);
  // אומתה ידנית, עם חוסר: שם אומרים מה זוכה בכל שורה ("תקן פער") — בלי הכפתור, ובלי ההפניה אליו
  const M = ret(RID, '2026-10-03', [['3701', 3], ['450', 2]], { credited: true, creditStatus: 'open' });
  M.items[0].noteQty = 2; M.items[1].noteQty = 2;
  r = app([], { returns: [M] });
  const man = r.items();
  assert.deepEqual(man.map(i => [i.kind, i.state, i.text, i.actions]), [['returnedNotCredited', 'problem', MISSING, []]]);
  assert.equal(man[0].detail, 'חלומית אישית 3 יח׳: הוחזרו 3, זוכו 2. כשיש נייר — צלם אותו בכפתור "צלם נייר מהנהג" למעלה.');
  assert.deepEqual(await r.save(man[0].id, '2026-10-10'), { ok: false, why: 'gone' });
  assert.doesNotMatch(r.card(RID) + r.ledger(), /ledger-credited|ברמן כבר זיכתה ואין נייר לצלם/);
  // נייר זיכוי נוסף צולם ועוד לא נספר: קודם עונים עליו — בלי הכפתור
  r = app([credit('290099318', [['3701', 2]], '2026-10-04'), credit('290099319', [['3701', 1]], '2026-10-05', { state: 'review' })], { returns: [ret(RID, '2026-10-03', [['3701', 3]])] });
  const wait = r.items().find(i => i.kind === 'returnedNotCredited');
  assert.deepEqual([wait.state, wait.wait, wait.actions, wait.text], ['pending', true, [], 'חסר זיכוי על חלומית אישית 3 יח׳ ×1 מההחזרה של 3.10 — ממתין לנייר זיכוי שצילמת ועוד לא נספר']);
  assert.deepEqual(await r.save(wait.id, '2026-10-10'), { ok: false, why: 'gone' });
  assert.doesNotMatch(r.card(RID) + r.ledger(), /ledger-credited/);
  assert.deepEqual(r.writes, []);
});

test('הענן לא שמר: לא נרשם, החלון נסגר עם הודעה, והחוסר נשאר', async () => {
  const r = base();
  r.run('runCloudTask = async () => false;');
  r.ledger();
  let removed = 0; r.overlay().remove = () => { removed++; };
  r.tap({ role: 'ledger-credited', item: ITEM });
  r.node('ledgerCreditedDay').value = '2026-10-12';
  await r.inOverlay('save');
  assert.deepEqual(r.toasts, ['לא נשמר — נסה שוב']);
  assert.equal(removed, 1);
  assert.deepEqual(r.j(`papers.filter(p => p.kind === 'declared')`), []);
  assert.deepEqual(r.open().map(i => i.text), [MISSING]);
});

test('המרכזת, מקרי הקצה: החזרה שסומנה "זוכתה" ביד, אותו מוצר בכמה שורות (ושורה שהועברה), ונייר מחודש אחר — רק היחידות של התשובה זזות', async () => {
  const OCT = ['2026-10-01', '2026-10-31'], NOV = ['2026-11-01', '2026-11-30'], DEC = ['2026-12-01', '2026-12-31'];
  const row = x => [x.sent, x.credited, x.open, x.amount, x.claims];
  // (א) ההחזרה סומנה "זוכתה" ביד (על כל 3, על 3 במפורש, או רק על 2), ואז צולם הנייר שלה — שזיכה רק 2. מה שאושר ביד נשאר
  // כולו באוקטובר עם התיקון של הנייר (2 זוכו); היחידה של התשובה — בנובמבר, פעם אחת
  for (const noteQty of [null, 3, 2]) {
    const r = app([PAPER()], { returns: [ret(RID, '2026-10-03', [['238', 2], ['450', 3], ['3701', 3, noteQty == null ? {} : { noteQty }]], { credited: true })], today: '2026-11-05' });
    assert.deepEqual(r.open().map(i => [i.id, i.actions]), [[ITEM, [['ledger-credited', LABEL]]]], 'noteQty ' + noteQty);
    const oct = r.range(...OCT);
    assert.deepEqual(row(oct), [3, 2, 1, -23, 11.5]);
    await r.save(ITEM, '2026-11-02');
    assert.deepEqual([row(r.range(...OCT)), row(r.range(...NOV))], [[2, 2, 0, -23, 0], [1, 1, 0, -11.5, 0]], 'noteQty ' + noteQty);
    assert.equal(r.range(...OCT).netEx, oct.netEx);
    assert.deepEqual([r.range(...OCT, 'code_450'), r.range(...NOV, 'code_450')].map(x => [x.sent, x.credited]), [[3, 3], [0, 0]]);
  }
  // (ב) אותו מוצר בשתי שורות, ועוד שורה שלו שהועברה מתעודה קודמת (לא נספרת כ"הוחזר"): הנייר לא זיכה אותו בכלל — חסרות 3.
  // התשובה לוקחת את היחידות מהשורות שנספרות, משתיהן; השורה שהועברה לא זזה ולא נספרת
  let r = app([credit('290099318', [['238', 2]], '2026-10-04')], { returns: [ret(RID, '2026-10-03', [['238', 2], ['3701', 1, { carried: true }], ['3701', 2], ['3701', 1]])], today: '2026-11-05' });
  assert.deepEqual(r.open().map(i => i.text), ['חסר זיכוי על חלומית אישית 3 יח׳ ×3 מההחזרה של 3.10 — לבקש זיכוי מהנהג']);
  assert.deepEqual(row(r.range(...OCT)), [3, 0, 3, 0, 34.5]);
  await r.save(ITEM, '2026-11-02');
  assert.deepEqual([row(r.range(...OCT)), row(r.range(...NOV))], [[0, 0, 0, 0, 0], [3, 3, 0, -34.5, 0]]);
  assert.deepEqual([r.range(...OCT).moved, r.range(...NOV).moved], [{ out: [['2026-10-03', '2026-11-02', 3]], in: [] }, { out: [], in: [['2026-10-03', '2026-11-02', 3]] }]);
  // רק חלק: תשובה על 2 מתוך ה-3 (כפי שהיא נשמרת) — 2 בנובמבר, 1 נשארת "חסרה" באוקטובר
  r.run(`papers.find(p => p.declare === 'credited').rows[0].qty = 2; ledgerInvalidate();`);
  assert.deepEqual([row(r.range(...OCT)), row(r.range(...NOV))], [[1, 0, 1, 0, 11.5], [2, 2, 0, -23, 0]]);
  // (ג) הנייר של ההחזרה מהחודש שאחריה (v153: כל השורה נספרת בחודש של הנייר), והתשובה מהחודש שאחריו: 2 בנובמבר, 1 בדצמבר
  r = app([credit('290099318', [['238', 2], ['3701', 2]], '2026-11-02')], { returns: [ret(RID, '2026-10-25', [['238', 2], ['3701', 3]])], today: '2026-12-05' });
  assert.deepEqual([row(r.range(...OCT)), row(r.range(...NOV)), row(r.range(...DEC))], [[0, 0, 0, 0, 0], [3, 2, 1, -23, 11.5], [0, 0, 0, 0, 0]]);
  assert.deepEqual(r.range(...OCT).moved, { out: [['2026-10-25', '2026-11-02', 5]], in: [] });
  await r.save(ITEM, '2026-12-03');
  assert.deepEqual([row(r.range(...OCT)), row(r.range(...NOV)), row(r.range(...DEC))], [[0, 0, 0, 0, 0], [2, 2, 0, -23, 0], [1, 1, 0, -11.5, 0]]);
  assert.deepEqual([r.range(...OCT).moved, r.range(...NOV).moved, r.range(...DEC).moved],
    [{ out: [['2026-10-25', '2026-11-02', 4], ['2026-10-25', '2026-12-03', 1]], in: [] }, { out: [], in: [['2026-10-25', '2026-11-02', 4]] }, { out: [], in: [['2026-10-25', '2026-12-03', 1]] }]);
  assert.equal(r.range(...OCT).note, '4 יח׳ מההחזרה מ-25.10 זוכו ב-2.11 — נספרות בחודש של הזיכוי 1 יח׳ מההחזרה מ-25.10 זוכו ב-3.12 — נספרות בחודש של הזיכוי');
  // (ד) תשובה שהיום שלה לא נשמר כתאריך: סוגרת את החוסר במאזן, אבל לא נספרת בשום חודש ולא מזיזה דבר
  for (const day of ['', 'לא ידוע']) {
    r = base({ today: '2026-11-05' });
    const oct = r.range(...OCT);
    r.context.bad = answer('decl_cred_bad', [['3701', 1]], day);
    r.run('papers = papers.concat([bad]); ledgerInvalidate();');
    assert.deepEqual(r.open(), [], JSON.stringify(day));
    assert.deepEqual([r.range(...OCT), row(r.range(...NOV))], [oct, [0, 0, 0, 0, 0]], JSON.stringify(day));
  }
});

test('גרסה 187 בדף וב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 187, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
