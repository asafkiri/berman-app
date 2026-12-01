// v178 — החזרות שנמחקו מהענן בלי עקבות: שחזור ממוקד מקובץ גיבוי, ומשפט אחד במקום "עודף זיכוי" על כל שורה.
// 1.12.2026, בעל העסק: "למה הוא השתגע לי פתאום, מראה 14 דברים שצריך לטפל??? אתמול זה לא היה." עשר החזרות (19.9–10.10)
// נמחקו מהענן — נשארו בדיוק 20 האחרונות ועוד אחת, כמו שמשאיר הניקוי של הגרסאות עד 86. ניירות הזיכוי 95142, 95436 ו-95470
// נשארו בלי החזרה, וכל שורה בהם נספרה כ"ברמן זיכתה … שלא החזרת".
// מה שנבדק:
// - המאזן: נייר זיכוי שההחזרה שלו נמחקה — משפט אחד ("… שייך להחזרה שנמחקה מהענן — לשחזר אותה מגיבוי…", למסך הגיבוי),
//   במקום "עודף זיכוי" על כל שורה; גם כשהשורות נצמדו להחזרה אחרת. לא כשההחזרה הוסרה בכוונה (סל המחזור, או שמנגנון
//   ההחזרות רשם אותה — כמו החזרה שהועברה לרשימה ונשלחה שוב במזהה חדש).
// - backupMissingReturns: רק מה שבקובץ ואינו בענן; לא מה שבסל, לא מה שהועבר לרשימה, לא החזרה בת 400 יום.
// - הבדיקה מול הענן: גיבוי ישן מ-90 יום — לא; תשובה מהמטמון — לא; קובץ שהוחלף באמצע — התוצאה נזרקת.
// - השחזור: נכתבות רק ההחזרות החסרות, כפי שהן בקובץ (כולל returnEventSend), ושום מסמך אחר; החזרה שחזרה בינתיים או
//   שהועברה לרשימה — לא נדרסת; כשל באמצע — אומרים כמה שוחזרו.
// הרצה: node --test tests/returns-restore-v178.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture } from './receipt-scan-harness.mjs';
import { createCloud } from './shared-return-fake.mjs';

const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const ROOT = 'artifacts/berman-app-classic/public/data/';
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&#039;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const plain = (r, s) => JSON.parse(r.run('JSON.stringify(' + s + ')'));
const tick = async () => { for (let i = 0; i < 40; i++) await new Promise(res => setImmediate(res)); };
const R1 = 'returns_43eb7cdd-5e32-4524-aa86-b87ca8e88650'; // ההחזרה מ-4.10 (בקובץ הבדיקה): 17 מוצרים, אומתה עם פער
const REC = L.receipts.find(x => (x.docDate || x.date) === '2026-10-04').id;
// נייר הזיכוי 95142 כפי שהוא שמור בענן: השיוך שחושב כשצולם — שלוש שורות להחזרה מ-4.10, ואחת לחוסר בקליטה
const p142 = (ret = R1) => ({ ...structuredClone(L.papers.p142), timestamp: 1791261592469, printedTime: null,
  attach: { type: 'return', id: ret, by: 'auto', role: 'side', rowTargets: [
    { type: 'return', id: ret, line: 0 }, { type: 'receipt', id: REC, line: 1 }, { type: 'return', id: ret, line: 2 }, { type: 'return', id: ret, line: 3 }] } });

function app({ returns = L.returns, papers = [L.papers.p141, p142()], trash = [], storage = new Map(), today = '2026-10-05' } = {}) {
  const r = runtime({ storage, data: { ...fixture(), products: L.products } });
  r.context.testL = structuredClone({ receipts: L.receipts.slice().reverse(), returns: returns.slice().reverse(), papers, trash });
  r.run(`receipts = testL.receipts; returns = testL.returns; papers = testL.papers; trash = testL.trash; todayStr = () => ${JSON.stringify(today)}; ledgerInvalidate();`);
  return r;
}
const issues = r => plain(r, 'openIssuesList().map(x => ({ role: x.role, text: x.text }))');
const without = id => L.returns.filter(x => x.id !== id);

// ===== המאזן: נייר זיכוי שההחזרה שלו נמחקה =====
test('ההחזרה במקומה — אין משפט על החזרה שנמחקה, והרשימה כמו עד 177', () => {
  const r = app();
  assert.deepEqual(plain(r, 'ledgerVanishedReturns(currentLedger())'), []);
  assert.deepEqual(issues(r), [{ role: 'ledger-open', text: 'חויבת פעמיים על לחמניות 10 בשקית ×2 — לבקש זיכוי מהנהג' }]);
});

test('ההחזרה נמחקה מהענן — משפט אחד על הנייר שלה, במקום "עודף זיכוי" על כל שורה; לחיצה למסך הגיבוי', () => {
  const r = app({ returns: without(R1) });
  // עד 177: כל שורה של הנייר שהייתה משויכת להחזרה — "ברמן זיכתה … שלא החזרת"
  const loose = plain(r, `currentLedger().items.filter(it => it.kind === 'creditedNotReturned' && it.part.type === 'paper' && it.part.id === 'paper_290095142').map(it => it.key)`);
  assert.ok(loose.length >= 2, 'המאזן עצמו לא השתנה: השורות עדיין נספרות כזיכוי בלי החזרה');
  assert.deepEqual(plain(r, 'ledgerVanishedReturns(currentLedger()).map(v => ({ returnId: v.returnId, papers: v.papers.map(p => p.id) }))'), [{ returnId: R1, papers: ['paper_290095142'] }]);
  const list = issues(r);
  assert.deepEqual(list[0], { role: 'go-backup', text: 'נייר הזיכוי 95142 מ-4.10 שייך להחזרה שנמחקה מהענן — לשחזר אותה מגיבוי. עד אז הרשימה כאן לא מדויקת' });
  assert.equal(list.filter(x => /שלא החזרת/.test(x.text)).length, 0, 'בלי "ברמן זיכתה … שלא החזרת" על השורות של הנייר הזה');
  assert.equal(list.filter(x => x.role === 'go-backup').length, 1);
  // במסך הקליטה: המשפט ראשון, ולחיצה עליו — למסך הגיבוי
  r.run(`setView('receiving')`);
  const html = r.node('app').innerHTML;
  assert.match(strip(html), /דברים לטיפול מול ברמן נייר הזיכוי 95142 מ-4\.10 שייך להחזרה שנמחקה מהענן — לשחזר אותה מגיבוי\. עד אז הרשימה כאן לא מדויקת ←/);
  assert.match(html, /<button data-role="go-backup"/);
  // בזמן ספירה (שורה אחת, כמה דברים) — למאזן, שבו כולם
  const compact = r.run(`openIssuesBannerHtml({ compact: true })`);
  assert.equal(list.length > 1, true);
  assert.match(compact, /data-role="ledger-open"/); assert.doesNotMatch(compact, /go-backup/);
  r.click('go-backup');
  assert.equal(r.run('currentView'), 'backup');
});

test('מסך המאזן: כרטיס אחד על ההחזרה שנמחקה, עם כפתור למסך הגיבוי, ובלי כרטיסי "עודף זיכוי" של הנייר', () => {
  const r = app({ returns: without(R1) });
  r.run(`setView('ledger')`);
  const html = r.node('app').innerHTML;
  assert.equal((html.match(/data-ledger-vanished/g) || []).length, 1);
  assert.match(strip(html), /נייר הזיכוי 95142 מ-4\.10 שייך להחזרה שנמחקה מהענן — לשחזר אותה מגיבוי\. עד אז הרשימה כאן לא מדויקת בלי ההחזרה, השורות של הנייר נספרות כזיכוי על מוצר שלא הוחזר או נצמדות להחזרה אחרת/);
  assert.match(html, /data-ledger-vanished[\s\S]*?<button data-role="go-backup"[^>]*>לגיבוי ושחזור<\/button>/);
  assert.doesNotMatch(strip(html.split('ממתין (')[0].split('לידיעה (')[0]), /שלא החזרת/);
  assert.doesNotMatch(html, /הכל מאוזן/);
});

test('החזרה שהוסרה בכוונה (בסל המחזור) אינה "נמחקה מהענן" — העודף מוצג כמו עד 177', () => {
  const gone = L.returns.find(x => x.id === R1);
  const r = app({ returns: without(R1), trash: [{ trashId: 'returns_' + R1 + '_1', collectionName: 'returns', originalId: R1, reason: 'delete-return', deletedAt: 1791300000000, data: gone }] });
  assert.deepEqual(plain(r, 'ledgerVanishedReturns(currentLedger())'), []);
  const list = issues(r);
  assert.equal(list.some(x => x.role === 'go-backup'), false);
  assert.ok(list.some(x => /עודף זיכוי: ברמן זיכתה .* שלא החזרת/.test(x.text)));
});

test('החזרה שמנגנון ההחזרות רשם (הועברה לרשימה) אינה "נמחקה מהענן"', () => {
  const storage = new Map([['bm_return_events_v1', JSON.stringify({ pending: {}, seq: 3, intents: {}, mutations: {}, cache: { schemaVersion: 1, app: 'berman', events: {}, sent: {}, protectedRecords: { [R1]: 'op_unsend' } } })]]);
  const r = app({ returns: without(R1), storage });
  assert.deepEqual(plain(r, 'ledgerVanishedReturns(currentLedger())'), []);
  assert.equal(issues(r).some(x => x.role === 'go-backup'), false);
});

test('החזרה שהועברה לרשימה ונשלחה שוב (מזהה חדש; הישן רשום במנגנון) — הנייר זוכר את הישן, ואין משפט', () => {
  const again = L.returns.map(x => x.id === R1 ? { ...x, id: 'return_resent_0410' } : x);
  const storage = new Map([['bm_return_events_v1', JSON.stringify({ pending: {}, seq: 3, intents: {}, mutations: {}, cache: { schemaVersion: 1, app: 'berman', events: {}, sent: {}, protectedRecords: { [R1]: 'op_unsend' } } })]]);
  const r = app({ returns: again, storage }); // הנייר עדיין זוכר את R1, שכבר לא קיים
  assert.deepEqual(plain(r, 'ledgerVanishedReturns(currentLedger())'), []);
  assert.deepEqual(issues(r), [{ role: 'ledger-open', text: 'חויבת פעמיים על לחמניות 10 בשקית ×2 — לבקש זיכוי מהנהג' }]);
});

test('שני ניירות זיכוי של אותה החזרה שנמחקה — משפט אחד על שניהם', () => {
  const second = { ...structuredClone(L.papers.pSide), id: 'paper_290095143', number: '290095143', numerator: '95143', terminalNumber: '290095143', timestamp: 1791261600000, printedTime: null,
    attach: { type: 'return', id: R1, by: 'auto', role: 'side', rowTargets: [{ type: 'return', id: R1, line: 0 }, { type: 'return', id: R1, line: 1 }] } };
  const r = app({ returns: without(R1), papers: [L.papers.p141, p142(), second] });
  // השורות של הנייר השני נצמדו כולן להחזרה אחרת (אותם מוצרים, בטווח) — אין בו "זיכוי על מוצר שלא הוחזר", ועדיין הוא מזוהה
  assert.equal(r.run(`currentLedger().placed.find(p => p.id === 'paper_290095143').attach.rowTargets.every(t => t && t.type === 'return')`), true);
  const v = plain(r, 'ledgerVanishedReturns(currentLedger()).map(v => v.papers.map(p => p.id))');
  assert.deepEqual(v, [['paper_290095142', 'paper_290095143']]);
  const text = r.run('ledgerVanishedText(ledgerVanishedReturns(currentLedger())[0])');
  assert.match(text, /^נייר הזיכוי 95142 מ-4\.10 ונייר הזיכוי 95143 מ-4\.10 שייכים להחזרה שנמחקה מהענן — לשחזר אותה מגיבוי\. עד אז הרשימה כאן לא מדויקת$/);
  assert.equal(issues(r).filter(x => x.role === 'go-backup').length, 1);
});

// ===== backupMissingReturns =====
const DAY = 86400000, NOW = Date.parse('2026-12-01T06:36:00+02:00');
const ret = (day, extra = {}) => ({ date: day, docDate: day, timestamp: Date.parse(day + 'T19:00:00+02:00'), credited: false,
  items: [{ productId: 'code_101', name: 'אחיד פרוס ברמן', qty: 5 }, { productId: 'code_238', name: 'ברמן אסלי 5 פיתות', qty: 2 }], ...extra });
const backup = (returns, at = NOW - 2 * DAY) => ({ backupType: 'berman-firestore-full', backupVersion: 2, appId: 'berman-app-classic', appVersion: 'v176', exportedAt: at, exportedAtIso: new Date(at).toISOString(), collections: { returns } });

test('backupMissingReturns: רק מה שבקובץ ואינו בענן — ולא מה שהוסר בכוונה או בן 400 יום', () => {
  const r = app();
  r.context.b = backup({
    return_b: ret('2026-10-10', { returnEventSend: { app: 'berman', slot: 'weekly', epoch: 4 } }),
    return_a: ret('2026-10-04', { items: [{ productId: 'code_101', qty: 13 }, { productId: 'deposit-crate', isDeposit: true, qty: 4 }, { productId: 'code_344', qty: 0.5 }] }),
    return_here: ret('2026-10-13'), return_trash: ret('2026-10-16'), return_moved: ret('2026-10-22'),
    return_ancient: ret('2025-10-01'), return_no_time: { ...ret('2026-10-02'), timestamp: 0 }, return_bad: null });
  r.context.cloud = { ids: new Set(['return_here']), trashed: new Set(['return_trash']), protectedIds: new Set(['return_moved']) };
  r.context.now = NOW;
  const out = plain(r, '(() => { const x = backupMissingReturns(b, cloud, now); return { skipped: x.skipped, list: x.list.map(y => [y.id, y.day, y.kinds, y.units]) }; })()');
  assert.deepEqual(out.list, [['return_a', '2026-10-04', 2, 13.5], ['return_b', '2026-10-10', 2, 7]], 'לפי תאריך; פיקדון לא נספר בסוגים וביחידות');
  assert.deepEqual(out.skipped, { trashed: 1, moved: 1, old: 2 });
  assert.equal(r.run('backupMissingReturns(b, cloud, now).list[1].data === b.collections.returns.return_b'), true, 'הרשומה מהקובץ כפי שהיא');
  assert.deepEqual(plain(r, 'backupMissingReturns({ collections: {} }, cloud, now)'), { list: [], skipped: { trashed: 0, moved: 0, old: 0 } });
});

// ===== הבדיקה מול הענן והשחזור =====
function cloudApp(seed = {}, opts = {}) {
  const cloud = createCloud(), client = cloud.client();
  Object.entries(seed).forEach(([path, data]) => cloud.put(ROOT + path, data));
  const r = app(opts);
  Object.assign(r.context, { __fs: client.fs, __cloud: cloud, __now: opts.now || NOW, __fromCache: false });
  r.run(`for (const k of ['doc', 'runTransaction', 'getDocFromServer']) globalThis[k] = __fs[k];
    globalThis.collection = (_db, ...p) => ({ path: p.join('/') });
    globalThis.getDocs = async ref => { globalThis.__reads = (globalThis.__reads || 0) + 1; return { metadata: { fromCache: __fromCache },
      docs: __cloud.paths(ref.path + '/').filter(p => p.split('/').length === ref.path.split('/').length + 1).map(p => ({ id: p.split('/').at(-1), data: () => __cloud.get(p) })) }; };
    db = { fake: true }; Date.now = () => __now; globalThis.__logs = []; logAction = async (...a) => { __logs.push(a); };
    showCloudBusy = () => {}; hideCloudBusy = () => {}; currentView = 'backup';`);
  r.cloud = cloud; r.client = client;
  r.pick = async (b, name = 'berman-backup-2026-11-29_06-34.json') => { r.context.__b = b; r.run(`pendingBackupImport = __b; pendingBackupFileName = ${JSON.stringify(name)}; backupReturnsCheck = null;`); await r.run('backupReturnsCheckRun()'); };
  r.check = () => plain(r, 'backupReturnsCheck && { state: backupReturnsCheck.state, skipped: backupReturnsCheck.skipped || null, ids: (backupReturnsCheck.list || []).map(x => x.id) }');
  return r;
}
const LEDGER = 'drafts/returns_events_berman_v1';
const ledgerDoc = (protectedRecords = {}) => ({ schemaVersion: 1, app: 'berman', events: {}, sent: {}, epochs: { weekly: 3, daily: 0 }, last: {}, operations: {}, protectedRecords });

test('קובץ נבחר — הבדיקה רצה מול הענן, והכרטיס מציג רק את ההחזרות שחסרות', async () => {
  const a = ret('2026-10-04'), b = ret('2026-10-10', { returnEventSend: { app: 'berman', slot: 'weekly', epoch: 4 } }), here = ret('2026-10-13');
  const r = cloudApp({ 'returns/return_here': here, [LEDGER]: ledgerDoc(), 'trash/returns_return_t_1': { collectionName: 'returns', originalId: 'return_t', reason: 'unsend-return', deletedAt: NOW - DAY, data: ret('2026-10-16') },
    'trash/receipts_x_1': { collectionName: 'receipts', originalId: 'return_a', reason: 'delete-receipt', deletedAt: NOW - DAY, data: {} } });
  r.run('renderBackup()');
  let html = r.node('app').innerHTML;
  assert.equal((html.match(/id="backupImportFile"/g) || []).length, 1, 'שדה קובץ אחד לשני הכרטיסים');
  assert.equal((html.match(/data-role="backup-pick"/g) || []).length, 2);
  assert.match(strip(html), /שחזור החזרות שנמחקו מחזיר לענן רק תעודות חזרה שנמצאות בקובץ גיבוי ונעלמו מהענן, כפי שהן בקובץ\. שום דבר אחר לא משתנה\. בחר קובץ גיבוי/);
  assert.doesNotMatch(html, /backup-returns-restore|data-returns-vanished/);
  await r.pick(backup({ return_a: a, return_b: b, return_here: here, return_t: ret('2026-10-16') }));
  assert.deepEqual(r.check(), { state: 'ready', skipped: { trashed: 1, moved: 0, old: 0 }, ids: ['return_a', 'return_b'] }, 'סל המחזור של קליטות לא נוגע להחזרות');
  html = r.node('app').innerHTML;
  assert.equal((html.match(/data-returns-missing/g) || []).length, 2);
  assert.match(strip(html), /קובץ נבחר: berman-backup-2026-11-29_06-34\.json 2 החזרות שבקובץ לא נמצאות בענן: ההחזרה מ-4\.10 2 סוגים · 7 יח׳ ההחזרה מ-10\.10 2 סוגים · 7 יח׳ החזרה אחת שבקובץ הוסרה בכוונה מאז \(הועברה לרשימה, מוזגה או נמחקה\) — לא תשוחזר\. שחזר את 2 ההחזרות/);
  // הייבוא המלא נשאר במקומו, עם אותו קובץ
  assert.match(html, /data-role="backup-import-confirm"/);
  // "בטל בחירה" מנקה גם את הבדיקה
  r.click('backup-cancel-import');
  assert.equal(r.run('backupReturnsCheck'), null); assert.doesNotMatch(r.node('app').innerHTML, /data-returns-missing/);
});

test('הכול בענן — "אין מה לשחזר"; קובץ ישן מ-90 יום או בלי תאריך — לא בודקים מולו', async () => {
  const here = ret('2026-10-13');
  const r = cloudApp({ 'returns/return_here': here, [LEDGER]: ledgerDoc() });
  await r.pick(backup({ return_here: here }));
  assert.deepEqual(r.check(), { state: 'ready', skipped: { trashed: 0, moved: 0, old: 0 }, ids: [] });
  assert.match(strip(r.node('app').innerHTML), /כל ההחזרות שבקובץ נמצאות בענן — אין מה לשחזר\./);
  assert.doesNotMatch(r.node('app').innerHTML, /backup-returns-restore/);
  r.run('globalThis.__reads = 0');
  await r.pick(backup({ return_a: ret('2026-08-20') }, NOW - 91 * DAY));
  assert.equal(r.check().state, 'old'); assert.equal(r.run('__reads'), 0, 'בלי קריאה מהענן');
  assert.match(strip(r.node('app').innerHTML), /הקובץ שנבחר ישן מ-90 יום \(או שאין בו תאריך\), ואי אפשר לדעת אילו החזרות הוסרו בכוונה מאז\. בחר גיבוי חדש יותר\./);
  const undated = backup({ return_a: ret('2026-10-04') }); delete undated.exportedAt; delete undated.exportedAtIso;
  await r.pick(undated);
  assert.equal(r.check().state, 'old');
  // בדיוק 90 יום — עוד בתוך הסל; וגיבוי ישן בלי exportedAt, רק עם exportedAtIso
  const iso = backup({ return_a: ret('2026-10-04') }, NOW - 90 * DAY); delete iso.exportedAt;
  await r.pick(iso);
  assert.deepEqual(r.check().ids, ['return_a']);
});

test('תשובה מהמטמון או כשל בקריאה — "לא הצלחתי לבדוק", ו"נסה שוב" בודק מחדש; קובץ שהוחלף באמצע — התוצאה נזרקת', async () => {
  const r = cloudApp({ [LEDGER]: ledgerDoc() });
  r.context.__fromCache = true;
  await r.pick(backup({ return_a: ret('2026-10-04') }));
  assert.equal(r.check().state, 'error');
  assert.match(strip(r.node('app').innerHTML), /לא הצלחתי לבדוק מול הענן\. בדוק שיש חיבור ונסה שוב\. נסה שוב/);
  assert.doesNotMatch(r.node('app').innerHTML, /backup-returns-restore/);
  r.context.__fromCache = false;
  r.click('backup-returns-check'); await tick();
  assert.deepEqual(r.check().ids, ['return_a']);
  // בלי רשת: מסמך המנגנון לא נקרא מהשרת
  r.client.setOnline(false);
  await r.pick(backup({ return_a: ret('2026-10-04') }));
  assert.equal(r.check().state, 'error');
  r.client.setOnline(true);
  // הקובץ הוחלף בזמן שהבדיקה רצה
  const first = backup({ return_a: ret('2026-10-04') }), second = backup({ return_b: ret('2026-10-10') });
  r.context.__b = first; r.context.__b2 = second;
  r.run(`pendingBackupImport = __b; backupReturnsCheck = null; globalThis.__p = backupReturnsCheckRun(); pendingBackupImport = __b2; backupReturnsCheck = null;`);
  await r.run('__p');
  assert.equal(r.run('backupReturnsCheck'), null, 'תוצאה של הקובץ הקודם לא מוצגת על החדש');
  assert.match(strip(r.run('backupReturnsRestoreHtml()')), /בודק מול הענן…/);
});

test('השחזור כותב רק את ההחזרות החסרות, כפי שהן בקובץ — ושום מסמך אחר', async () => {
  const a = ret('2026-10-04', { credited: true, creditStatus: 'open', items: [{ productId: 'code_101', qty: 13 }, { productId: 'code_344', qty: 2, noteQty: 0 }] });
  const b = ret('2026-10-10', { returnEventSend: { app: 'berman', slot: 'weekly', epoch: 4 }, operationId: 'return_b', returnKind: 'weekly', schemaVersion: 2 });
  const here = ret('2026-10-13'), seed = { 'returns/return_here': { ...here, sentTo: 'בענן' }, [LEDGER]: ledgerDoc({ return_other: 'op_1' }), 'receipts/rc_1': { date: '2026-10-04', items: [] }, 'papers/paper_1': { kind: 'credit' } };
  const r = cloudApp(seed);
  await r.pick(backup({ return_a: a, return_b: b, return_here: here }));
  assert.deepEqual(r.check().ids, ['return_a', 'return_b']);
  // הכפתור שואל לפני שהוא כותב
  r.click('backup-returns-restore');
  assert.equal(r.node('confirmTitle').textContent, 'שחזור החזרות שנמחקו');
  assert.equal(r.node('confirmMsg').textContent, '2 החזרות (4.10 עד 10.10) יחזרו לענן כפי שהן בקובץ הגיבוי. שום דבר אחר לא ישתנה. לשחזר?');
  assert.equal(r.node('confirmOk').textContent, 'שחזר');
  assert.equal(r.cloud.writes.length, 0, 'עד האישור — שום כתיבה');
  await r.run('backupReturnsRestoreRun()');
  assert.deepEqual(r.cloud.writes.map(w => [w.op, w.path.slice(ROOT.length), w.kind]), [['set', 'returns/return_a', 'transaction'], ['set', 'returns/return_b', 'transaction']]);
  assert.deepEqual(r.cloud.get(ROOT + 'returns/return_a'), a);
  assert.deepEqual(r.cloud.get(ROOT + 'returns/return_b'), b, 'גם החזרה שנשלחה מהמנגנון (returnEventSend) — ייבוא מלא מדלג עליה');
  assert.deepEqual(r.cloud.get(ROOT + 'returns/return_here'), seed['returns/return_here'], 'מה שבענן לא נדרס מהקובץ');
  assert.deepEqual(r.cloud.get(ROOT + LEDGER), seed[LEDGER]);
  assert.equal(r.toasts.at(-1), '2 ההחזרות שוחזרו ✓');
  assert.deepEqual(plain(r, '__logs'), [['restore', 'שחזור החזרות שנמחקו', 'שוחזרו 2 החזרות מקובץ הגיבוי berman-backup-2026-11-29_06-34.json: 4.10, 10.10', { returnIds: ['return_a', 'return_b'], fileName: 'berman-backup-2026-11-29_06-34.json' }]]);
  // אחרי השחזור הבדיקה רצה שוב: אין מה לשחזר, ולחיצה נוספת לא כותבת
  assert.deepEqual(r.check(), { state: 'ready', skipped: { trashed: 0, moved: 0, old: 0 }, ids: [] });
  assert.match(strip(r.node('app').innerHTML), /כל ההחזרות שבקובץ נמצאות בענן — אין מה לשחזר\./);
  r.click('backup-returns-restore'); await r.run('backupReturnsRestoreRun()');
  assert.equal(r.cloud.writes.length, 2);
});

test('החזרה אחת — הניסוח ביחיד', async () => {
  const r = cloudApp({ [LEDGER]: ledgerDoc() });
  await r.pick(backup({ return_a: ret('2026-10-04', { items: [{ productId: 'code_101', qty: 1 }] }) }));
  assert.match(strip(r.node('app').innerHTML), /החזרה אחת שבקובץ לא נמצאת בענן: ההחזרה מ-4\.10 סוג אחד · 1 יח׳ שחזר אותה/);
  r.run('confirmBackupReturnsRestore()');
  assert.equal(r.node('confirmMsg').textContent, 'ההחזרה מ-4.10 תחזור לענן כפי שהיא בקובץ הגיבוי. שום דבר אחר לא ישתנה. לשחזר?');
  await r.run('backupReturnsRestoreRun()');
  assert.equal(r.toasts.at(-1), 'ההחזרה שוחזרה ✓');
  assert.equal(plain(r, '__logs')[0][2], 'שוחזרה החזרה אחת מקובץ הגיבוי berman-backup-2026-11-29_06-34.json: 4.10');
});

test('בין הבדיקה לשחזור: החזרה שחזרה בינתיים לא נדרסת, ושהועברה לרשימה לא חוזרת', async () => {
  const a = ret('2026-10-04'), b = ret('2026-10-10'), c = ret('2026-10-11');
  const r = cloudApp({ [LEDGER]: ledgerDoc() });
  await r.pick(backup({ return_a: a, return_b: b, return_c: c }));
  assert.deepEqual(r.check().ids, ['return_a', 'return_b', 'return_c']);
  // מכשיר אחר שחזר את a (ועם שינוי), והמנגנון רשם את b
  r.cloud.put(ROOT + 'returns/return_a', { ...a, sentTo: 'מכשיר אחר' });
  r.cloud.put(ROOT + LEDGER, ledgerDoc({ return_b: 'op_unsend' }));
  r.cloud.writes.length = 0;
  await r.run('backupReturnsRestoreRun()');
  assert.deepEqual(r.cloud.writes.map(w => w.path.slice(ROOT.length)), ['returns/return_c']);
  assert.equal(r.cloud.get(ROOT + 'returns/return_a').sentTo, 'מכשיר אחר');
  assert.equal(r.cloud.get(ROOT + 'returns/return_b'), null);
  assert.equal(r.toasts.at(-1), 'ההחזרה שוחזרה ✓');
  assert.deepEqual(plain(r, '__logs')[0][3].returnIds, ['return_c']);
  assert.deepEqual(r.check(), { state: 'ready', skipped: { trashed: 0, moved: 1, old: 0 }, ids: [] });
});

test('כשל באמצע — מה שנכתב נשאר, והודעה אומרת כמה שוחזרו; ניסיון נוסף משלים', async () => {
  const r = cloudApp({ [LEDGER]: ledgerDoc() });
  await r.pick(backup({ return_a: ret('2026-10-04'), return_b: ret('2026-10-10'), return_c: ret('2026-10-11') }));
  let n = 0;
  r.cloud.afterCommit = async () => { if (++n === 1) r.client.setOnline(false); };
  r.run('console.error = () => {}');
  await r.run('backupReturnsRestoreRun()');
  assert.deepEqual(r.cloud.paths(ROOT + 'returns/').map(p => p.slice(ROOT.length)), ['returns/return_a']);
  assert.equal(r.toasts.at(-1), 'השחזור נעצר באמצע — שוחזרו 1 מתוך 3. בדוק חיבור ונסה שוב');
  assert.deepEqual(plain(r, '__logs')[0][3].returnIds, ['return_a']);
  assert.equal(r.check().state, 'error', 'בלי רשת אין בדיקה מול הענן');
  r.cloud.afterCommit = null; r.client.setOnline(true);
  r.click('backup-returns-check'); await tick();
  assert.deepEqual(r.check().ids, ['return_b', 'return_c']);
  await r.run('backupReturnsRestoreRun()');
  assert.equal(r.cloud.paths(ROOT + 'returns/').length, 3);
  assert.equal(r.toasts.at(-1), '2 ההחזרות שוחזרו ✓');
});

test('מהמאזן עד השחזור: ההחזרה נמחקה, הכרטיס במסך הגיבוי אומר זאת, ואחרי השחזור הרשימה חוזרת למה שהייתה', async () => {
  const gone = L.returns.find(x => x.id === R1);
  const seed = { [LEDGER]: ledgerDoc() };
  without(R1).forEach(x => { const { id, ...d } = x; seed['returns/' + id] = d; });
  const r = cloudApp(seed, { returns: without(R1), now: Date.parse('2026-10-05T07:00:00+03:00') });
  r.run('renderBackup()');
  assert.match(strip(r.node('app').innerHTML), /החזרה אחת שנייר זיכוי שייך אליה נמחקה מהענן\. בחר קובץ גיבוי מלפני המחיקה, והיא תחזור\./);
  const { id, ...data } = gone;
  const all = {}; L.returns.forEach(x => { const { id: i, ...d } = x; all[i] = d; });
  await r.pick(backup(all, Date.parse('2026-10-04T20:00:00+03:00')), 'berman-backup-2026-10-04_20-00.json');
  assert.deepEqual(r.check().ids, [R1]);
  // כשקובץ כבר נבחר — בלי "בחר קובץ גיבוי" בהערה האדומה
  assert.match(strip(r.node('app').innerHTML), /החזרה אחת שנייר זיכוי שייך אליה נמחקה מהענן\. קובץ נבחר: berman-backup-2026-10-04_20-00\.json החזרה אחת שבקובץ לא נמצאת בענן: ההחזרה מ-4\.10 17 סוגים · 48 יח׳ שחזר אותה/);
  await r.run('backupReturnsRestoreRun()');
  assert.deepEqual(r.cloud.get(ROOT + 'returns/' + R1), data);
  // המאזין מביא את ההחזרה חזרה לרשימה: הכרטיס מתעדכן במקום, בלי לצייר את המסך מחדש (שדה הקובץ נשאר)
  r.context.back = r.cloud.paths(ROOT + 'returns/').map(p => ({ id: p.split('/').at(-1), ...r.cloud.get(p) }));
  r.node('app').innerHTML = 'המסך כפי שהיה'; r.node('backupReturnsRestore').outerHTML = '';
  r.run(`returns = back; ledgerSourceLoaded('returns');`);
  assert.equal(r.node('app').innerHTML, 'המסך כפי שהיה');
  assert.match(strip(r.node('backupReturnsRestore').outerHTML), /שחזור החזרות שנמחקו .* כל ההחזרות שבקובץ נמצאות בענן — אין מה לשחזר\./);
  assert.doesNotMatch(r.node('backupReturnsRestore').outerHTML, /data-returns-vanished|border-rose-300/);
  // במסך אחר — לא נוגעים בכרטיס
  r.node('backupReturnsRestore').outerHTML = 'לא נגעו'; r.run(`currentView = 'manage'; ledgerSourceLoaded('returns'); currentView = 'backup'; renderBackup();`);
  assert.equal(r.node('backupReturnsRestore').outerHTML, 'לא נגעו');
  assert.deepEqual(plain(r, 'ledgerVanishedReturns(currentLedger())'), []);
  assert.doesNotMatch(r.node('app').innerHTML, /data-returns-vanished/);
  assert.deepEqual(issues(r), [{ role: 'ledger-open', text: 'חויבת פעמיים על לחמניות 10 בשקית ×2 — לבקש זיכוי מהנהג' }]);
});
