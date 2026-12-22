// v179 — שעותק ישן של האפליקציה לא ימחק שוב. 1.12.2026, בעל העסק, אחרי שעשר החזרות נמחקו מהענן: "צריך גם לבדוק איך
// לעשות שזה לא יקרה בעתיד לעולם, זה מצב בעייתי מאוד."
// שלוש שכבות; כאן נבדק החלק של האפליקציה (המודול השלם, receipt-scan-harness), עם ענן שרק רושם מה נכתב:
// 1. אישור מחיקה — כל מחיקה של מסמך שיש מה לאבד בו (החזרה, קליטה, נייר, מוצר…) כותבת באותה כתיבה את config/deletePermit
//    עם שעת השרת, שכלל האבטחה בענן דורש (firestore.rules; הכלל עצמו נבדק מול אמולטור ב-firestore-rules.integration.mjs).
//    מחיקות של טיוטות, סל המחזור, היומן והיסטוריית ההזמנות — בלי אישור.
// 2. ניקוי אוטומטי (pruneOnLoad) רק בעותק שהשרת אישר שהוא הגרסה הגבוהה ביותר שנפתחה מול הענן (config/app.latestVersion);
//    עותק ישן יותר לא מנקה ומציג "יש גרסה חדשה"; בלי תשובה מהשרת — לא מנקים, ומנסים שוב.
// 3. מסך "בדיקת תקינות": האם הכלל בענן פעיל.
// (ה-service worker — הדף תמיד מהרשת, ודף ישן מוחלף — ב-stale-copy-browser.mjs, בדפדפן אמיתי.)
// הרצה: node --test tests/stale-copy-guard-v179.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, html } from './receipt-scan-harness.mjs';

const ROOT = 'artifacts/berman-app-classic/public/data/';
const PERMIT = ROOT + 'config/deletePermit';
const plain = (r, s) => JSON.parse(r.run('JSON.stringify(' + s + ')'));
const DAY = 86400000;
// הגרסה של הדף שנבדק: האישור, הרישום בענן וההודעה ביומן נושאים את המספר שלו, ולכן הבדיקה קוראת אותו ולא מניחה 179
// (עד v180 המספר היה כתוב כאן ביד, והבדיקה נשברה בכל העלאת גרסה). הסף של ה-service worker נשאר 179.
const V = Number((html.match(/const APP_VERSION = '(\d+)';/) || [])[1]);

// ענן שרק רושם: כל כתיבה אטומית (batch / טרנזקציה / מחיקה בודדת) היא רשימה אחת של פעולות
function app({ store = {}, realCloudTasks = true } = {}) {
  const r = runtime({ realCloudTasks });
  r.context.__store = structuredClone(store);
  r.run(`globalThis.__commits = []; globalThis.__fail = null; globalThis.__failOnce = null;
    const failing = () => { const once = __failOnce; __failOnce = null; return once || __fail; };
    const snap = path => ({ id: path.split('/').pop(), ref: { path }, exists: () => __store[path] !== undefined, data: () => __store[path] === undefined ? undefined : structuredClone(__store[path]) });
    globalThis.doc = (_db, ...p) => ({ path: p.join('/') });
    globalThis.collection = (_db, ...p) => ({ path: p.join('/') });
    globalThis.query = (ref) => ref; globalThis.orderBy = () => null;
    globalThis.getDocs = async ref => ({ docs: Object.keys(__store).filter(p => p.startsWith(ref.path + '/')).sort((a, b) => (__store[b].timestamp || 0) - (__store[a].timestamp || 0)).map(snap) });
    globalThis.writeBatch = () => { const ops = []; return { set: (ref, data) => { ops.push(['set', ref.path, data]); }, update: (ref, data) => { ops.push(['update', ref.path, data]); }, delete: ref => { ops.push(['delete', ref.path]); },
      commit: async () => { const e = failing(); if (e) throw e; __commits.push(ops); } }; };
    globalThis.deleteDoc = async ref => { const e = failing(); if (e) throw e; __commits.push([['delete', ref.path]]); };
    globalThis.runTransaction = async (_db, fn) => { const e = failing(); if (e) throw e; const ops = [];
      const out = await fn({ get: async ref => snap(ref.path), set: (ref, data) => { ops.push(['set', ref.path, data]); }, update: (ref, data) => { ops.push(['update', ref.path, data]); }, delete: ref => { ops.push(['delete', ref.path]); } });
      if (ops.length) __commits.push(ops); return out; };
    db = { fake: true }; showCloudBusy = () => {}; hideCloudBusy = () => {}; logAction = async () => {};`);
  r.commits = () => plain(r, '__commits').map(ops => ops.map(o => o[0] + ' ' + o[1].replace(ROOT, '')));
  r.permitOf = i => plain(r, '__commits')[i].find(o => o[1] === PERMIT);
  return r;
}
const path = p => (ROOT + p).split('/');

test('אישור המחיקה: שעת השרת, הגרסה, ומי — והאוספים שהוא נדרש בהם', () => {
  const r = app();
  assert.deepEqual(plain(r, 'deletePermitData()'), { at: { __serverTimestamp: true }, v: V, by: '' });
  assert.equal(r.run('deletePermitRef().path'), PERMIT);
  for (const c of ['returns', 'receipts', 'papers', 'paperScans', 'products', 'promos', 'contacts', 'invoices', 'notes', 'settings', 'config'])
    assert.equal(r.run(`deleteNeedsPermit(dataPath('${c}', 'x'))`), true, c);
  for (const c of ['drafts', 'trash', 'actionLog', 'history']) assert.equal(r.run(`deleteNeedsPermit(dataPath('${c}', 'x'))`), false, c);
  assert.equal(r.run(`deleteNeedsPermit('${ROOT}returns/abc')`), true, 'גם כנתיב כתוב');
  assert.equal(r.run('deleteNeedsPermit(undefined)'), false);
  assert.match(html, /getDocs, where, runTransaction, deleteField, serverTimestamp\n/, 'serverTimestamp מיובא מה-SDK');
});

test('תור המשימות: מחיקה בודדת ומחיקה בתוך קבוצה נושאות אישור; סל המחזור וטיוטות — לא', async () => {
  const r = app();
  r.context.t = { single: { op: 'delete', path: path('papers/decl_1') }, trash: { op: 'delete', path: path('trash/t1') },
    batch: { op: 'batch', writes: [{ op: 'set', path: path('papers/paper_1'), data: { deleted: true } }, { op: 'delete', path: path('paperScans/paper_1') }] },
    quiet: { op: 'batch', writes: [{ op: 'set', path: path('returns/r1'), data: { items: [] } }, { op: 'delete', path: path('trash/t2') }, { op: 'delete', path: path('drafts/d1') }] } };
  for (const k of ['single', 'trash', 'batch']) await r.run('executeCloudTask(t.' + k + ')');
  assert.deepEqual(r.commits(), [['delete papers/decl_1', 'set config/deletePermit'], ['delete trash/t1'], ['set papers/paper_1', 'delete paperScans/paper_1', 'set config/deletePermit']]);
  assert.deepEqual(r.permitOf(0)[2], { at: { __serverTimestamp: true }, v: V, by: '' });
  // קבוצה שכותבת החזרה (עוברת בטרנזקציה של ההחזרות) ומוחקת רק מהסל ומהטיוטות — בלי אישור
  r.run('__commits.length = 0'); await r.run('executeCloudTask(t.quiet)');
  assert.deepEqual(r.commits(), [['set returns/r1', 'delete trash/t2', 'delete drafts/d1']]);
});

test('מחיקה לסל המחזור ו"מחק הכל": גיבוי, מחיקה ואישור באותה כתיבה; היסטוריית הזמנות — בלי אישור', async () => {
  const r = app({ store: { [ROOT + 'returns/a']: { timestamp: 5, items: [] }, [ROOT + 'returns/b']: { timestamp: 4, items: [] } } });
  r.run(`trashDocId = (name, id) => name + '_' + id + '_t';`);
  assert.equal(await r.run(`hardDeleteDocWithBackup('returns', 'a', { items: [] }, 'delete-return')`), true);
  assert.equal(await r.run(`hardDeleteDocWithBackup('history', 'h1', { items: [] }, 'delete')`), true);
  assert.deepEqual(r.commits(), [['set trash/returns_a_t', 'delete returns/a', 'set config/deletePermit'], ['set trash/history_h1_t', 'delete history/h1']]);
  r.run('__commits.length = 0; showToast = () => {};');
  await r.run(`clearAllDocs('returns')`);
  assert.deepEqual(r.commits(), [['set trash/returns_a_t', 'delete returns/a', 'set trash/returns_b_t', 'delete returns/b', 'set config/deletePermit']]);
});

test('מחיקה מרוכזת של החזרות: לכל היותר 8 בכתיבה אחת, ואישור לכל כתיבה; שאר האוספים — כמו תמיד', async () => {
  // הכלל בענן בודק את האישור לכל החזרה שנמחקת, ולכתיבה אחת מותר מספר מוגבל של בדיקות כאלה
  const store = {};
  for (let i = 0; i < 19; i++) store[ROOT + 'returns/r' + String(i).padStart(2, '0')] = { timestamp: 100 - i, items: [] };
  for (let i = 0; i < 19; i++) store[ROOT + 'receipts/c' + String(i).padStart(2, '0')] = { timestamp: 100 - i };
  const r = app({ store });
  assert.deepEqual(plain(r, `[deletesPerWrite('returns', 400), deletesPerWrite('returns', 200), deletesPerWrite('returns', 5), deletesPerWrite('receipts', 200), deletesPerWrite('history', 400)]`), [8, 8, 5, 200, 400]);
  r.run(`trashDocId = (name, id) => name + '_' + id + '_t'; showToast = () => {};`);
  await r.run(`clearAllDocs('returns')`);
  const writes = r.commits();
  assert.deepEqual(writes.map(w => w.filter(x => x.startsWith('delete returns/')).length), [8, 8, 3]);
  for (const w of writes) {
    assert.equal(w.filter(x => x === 'set config/deletePermit').length, 1, 'אישור בכל כתיבה');
    assert.equal(w.filter(x => x.startsWith('set trash/returns_')).length, w.filter(x => x.startsWith('delete returns/')).length, 'גיבוי בסל לכל החזרה, באותה כתיבה');
  }
  assert.equal(new Set(writes.flat().filter(x => x.startsWith('delete returns/'))).size, 19, 'כל ה-19, כל אחת פעם אחת');
  r.run('__commits.length = 0;');
  await r.run(`clearAllDocs('receipts')`);
  assert.deepEqual(r.commits().map(w => w.filter(x => x.startsWith('delete receipts/')).length), [19], 'קליטות — הכלל לא בודק אותן, כתיבה אחת');
});

test('הניקוי הרגיל: החזרות סגורות בנות 400 יום, מעבר ל-20 — עם אישור; היסטוריה ויומן — בלי', async () => {
  const now = Date.parse('2026-12-01T06:00:00Z'), store = {};
  for (let i = 0; i < 23; i++) store[ROOT + 'returns/old' + String(i).padStart(2, '0')] = { timestamp: now - (401 + i) * DAY, credited: true, creditStatus: 'ok', items: [] };
  store[ROOT + 'returns/young'] = { timestamp: now - 30 * DAY, credited: true, creditStatus: 'ok', items: [] };
  for (let i = 0; i < 22; i++) store[ROOT + 'history/h' + String(i).padStart(2, '0')] = { timestamp: now - i };
  const r = app({ store });
  r.context.__now = now; r.run('Date.now = () => __now;');
  await r.run(`pruneCollection('returns', 20, 400)`);
  await r.run(`pruneCollection('history', 20)`);
  assert.deepEqual(r.commits(), [['delete returns/old20', 'delete returns/old21', 'delete returns/old22', 'set config/deletePermit'], ['delete history/h20', 'delete history/h21']]);
  // הרבה החזרות ישנות: לכל היותר 8 בכתיבה, ואישור לכל כתיבה; היסטוריה — כתיבה אחת
  const many = {};
  for (let i = 0; i < 39; i++) many[ROOT + 'returns/old' + String(i).padStart(2, '0')] = { timestamp: now - (401 + i) * DAY, credited: true, creditStatus: 'ok', items: [] };
  for (let i = 0; i < 39; i++) many[ROOT + 'history/h' + String(i).padStart(2, '0')] = { timestamp: now - i };
  const big = app({ store: many });
  big.context.__now = now; big.run('Date.now = () => __now;');
  await big.run(`pruneCollection('returns', 20, 400)`);
  await big.run(`pruneCollection('history', 20)`);
  const writes = big.commits();
  assert.deepEqual(writes.map(w => w.length), [9, 9, 4, 19], '8 + 8 + 3 החזרות (ועוד אישור בכל כתיבה), ו-19 הזמנות בכתיבה אחת');
  assert.deepEqual(writes.slice(0, 3).map(w => w[w.length - 1]), ['set config/deletePermit', 'set config/deletePermit', 'set config/deletePermit']);
  assert.deepEqual(writes[0].slice(0, 2).concat(writes[2].slice(0, 3)), ['delete returns/old20', 'delete returns/old21', 'delete returns/old36', 'delete returns/old37', 'delete returns/old38']);
});

test('ייבוא גיבוי: מחיקות נושאות אישור (אחד לכל כתיבה), והאישור עצמו לא נמחק ולא משוחזר מהקובץ', async () => {
  const r = app({ store: { [ROOT + 'returns/legacy_gone']: { timestamp: 1, items: [] }, [ROOT + 'drafts/returns_events_berman_v1']: { protectedRecords: {} } } });
  // restoreReturnsBackupDocs: החזרה ישנה שאינה בקובץ
  r.context.existing = { docs: [{ id: 'legacy_gone', data: () => ({ timestamp: 1, items: [] }) }] };
  assert.equal(await r.run('restoreReturnsBackupDocs({}, existing)'), 1);
  assert.deepEqual(r.commits(), [['delete returns/legacy_gone', 'set config/deletePermit']]);
  // commitBackupOpQueue: אישור רק לכתיבה שיש בה מחיקה של מסמך שיש מה לאבד בו
  r.run('__commits.length = 0');
  r.context.ops = [{ type: 'delete', ref: { path: ROOT + 'receipts/rc_old' } }, { type: 'set', ref: { path: ROOT + 'receipts/rc_new' }, data: { a: 1 } }, { type: 'delete', ref: ROOT + 'products/code_9' }];
  r.context.quietOps = [{ type: 'delete', ref: { path: ROOT + 'trash/t1' } }, { type: 'set', ref: { path: ROOT + 'drafts/d1' }, data: {} }];
  assert.equal(await r.run('commitBackupOpQueue(ops)'), 3); assert.equal(await r.run('commitBackupOpQueue(quietOps)'), 2);
  assert.deepEqual(plain(r, '__commits').map(ops => ops.map(o => o[0] + ' ' + (o[1] || '').replace(ROOT, ''))),
    [['delete receipts/rc_old', 'set receipts/rc_new', 'delete ', 'set config/deletePermit'], ['delete trash/t1', 'set drafts/d1']]); // (הענן המדומה לא יודע להציג הפניה שהיא מחרוזת)
  // applyBackupToCloud: config/deletePermit שבענן לא נמחק, ושבקובץ לא נכתב
  const ops = [];
  r.context.__ops = ops; r.context.__cfg = { app: { ledgerFrom: '2026-09-01' }, deletePermit: { v: 179 } };
  r.run(`setView = () => {}; globalThis.getDocs = async ref => ({ docs: ref.path.endsWith('/config') ? Object.keys(__cfg).map(id => ({ id, ref: { path: ref.path + '/' + id }, data: () => __cfg[id] })) : [] });
    commitBackupOpQueue = async x => { __ops.push(...x.map(o => [o.type, o.ref.path])); return x.length; };`);
  r.context.backup = { backupType: 'berman-firestore-full', appId: 'berman-app-classic', collections: { config: { app: { ledgerFrom: '2026-10-01' }, deletePermit: { v: 100 } } } };
  await r.run('applyBackupToCloud(backup)');
  assert.deepEqual(ops.filter(o => o[1].includes('/config/')).map(o => o[0] + ' ' + o[1].replace(ROOT, '')), ['delete config/app', 'set config/app']);
});

test('נייר שהמספר שלו תוקן: העותק במספר הקודם נמחק עם אישור', async () => {
  const r = app({ store: { [ROOT + 'papers/paper_1']: { captureId: 'cap1' } } });
  assert.equal(await r.run(`executePaperDropTask('paper_1', 'cap1')`), 'dropped');
  assert.deepEqual(r.commits(), [['delete papers/paper_1', 'delete paperScans/paper_1', 'set config/deletePermit']]);
});

// ===== ניקוי אוטומטי רק בעותק עדכני =====
test('עותק עדכני: רושם את הגרסה שלו בענן, ורק אז מנקה', async () => {
  const r = app({ store: { [ROOT + 'config/app']: { ledgerClosedThrough: '2026-09-30' } } });
  r.run('globalThis.pruned = 0; pruneOnLoad = () => { pruned++; };');
  assert.equal(r.run('copyCurrent'), null);
  assert.equal(await r.run('startMaintenance()'), true);
  assert.deepEqual(plain(r, '__commits'), [[['update', ROOT + 'config/app', { latestVersion: V }]]]);
  assert.deepEqual(plain(r, '[copyCurrent, latestVersion, pruned]'), [true, V, 1]);
  // אותה גרסה כבר רשומה — אין כתיבה
  const again = app({ store: { [ROOT + 'config/app']: { latestVersion: V } } });
  again.run('globalThis.pruned = 0; pruneOnLoad = () => { pruned++; };');
  assert.equal(await again.run('startMaintenance()'), true);
  assert.deepEqual(plain(again, '[__commits.length, pruned]'), [0, 1]);
  // ענן בלי config/app (התקנה חדשה)
  const first = app();
  assert.equal(await first.run('confirmCurrentCopy()'), true);
  assert.deepEqual(plain(first, '__commits'), [[['set', ROOT + 'config/app', { latestVersion: V }]]]);
});

test('עותק ישן יותר מהגרסה שכבר נפתחה מול הענן: לא מנקה, לא מוריד את המספר, ומציג "יש גרסה חדשה"', async () => {
  // גרסה אחת מעל העותק הזה. (עד v185 היה כתוב כאן 185 — מספר שהיה "עתידי" כשהבדיקה נכתבה ב-179, והפסיק להיות כזה
  // כשהאפליקציה הגיעה אליו; מעכשיו המספר נגזר מהגרסה של הדף)
  const NEWER = V + 1;
  const r = app({ store: { [ROOT + 'config/app']: { latestVersion: NEWER } } });
  r.run('globalThis.pruned = 0; pruneOnLoad = () => { pruned++; };');
  assert.equal(await r.run('startMaintenance()'), false);
  assert.deepEqual(plain(r, '[copyCurrent, latestVersion, pruned, __commits.length]'), [false, NEWER, 0, 0]);
  assert.match(r.node('minVersionBanner').innerHTML, /יש גרסה חדשה של האפליקציה — <button[^>]*>רענן עכשיו<\/button>/);
  // minAppVersion שהוגדר ביד ממשיך לעבוד כמו קודם
  const manual = app();
  manual.run(`minAppVersion = ${NEWER}; refreshMinVersionBanner();`);
  assert.match(manual.node('minVersionBanner').innerHTML, /יש גרסה חדשה/);
});

test('בלי תשובה מהשרת: לא מנקים; כשהרשת חוזרת בודקים שוב, ומנקים פעם אחת', async () => {
  const r = app({ store: { [ROOT + 'config/app']: {} } });
  r.run(`globalThis.__fail = Object.assign(new Error('offline'), { code: 'unavailable' }); console.warn = () => {};
    globalThis.deleted = 0; const realPrune = pruneCollection; pruneCollection = async name => { if (name === 'returns') deleted++; };`);
  assert.equal(await r.run('startMaintenance()'), false);
  assert.deepEqual(plain(r, '[copyCurrent, deleted]'), [null, 0]);
  r.run('__fail = null');
  assert.equal(await r.run('startMaintenance()'), true);
  assert.equal(await r.run('startMaintenance()'), true);
  assert.deepEqual(plain(r, '[copyCurrent, deleted]'), [true, 1], 'pruneOnLoad רץ פעם אחת');
  // בקוד: הניקוי כבר לא נקרא ישירות עם ההתחברות, והבדיקה חוזרת באירוע online
  assert.match(html, /onAuthStateChanged\(auth, \(u\) => \{ if \(u\) \{ startListeners\(\); startMaintenance\(\); staleCopyLog\(\); setTimeout\(paperFlushPending, 1500\); \} \}\);/);
  assert.match(html, /window\.addEventListener\('online', \(\) => \{ if \(copyCurrent === null && auth && auth\.currentUser\) startMaintenance\(\); \}\);/);
  assert.equal((html.match(/pruneOnLoad\(\)/g) || []).length, 2, 'pruneOnLoad נקרא רק מ-startMaintenance (ועוד ההגדרה שלו)');
});

// ===== מסך "בדיקת תקינות" =====
// __fail מפיל כל כתיבה עד שמאפסים אותו; __failOnce — רק את הכתיבה הבאה.
test('"הגנת מחיקה בענן": בלי אישור המחיקה נדחית ועם אישור היא עוברת — כך יודעים שהכלל פעיל ושהאפליקציה עוברת אותו', async () => {
  const r = app();
  const DENIED = `Object.assign(new Error('denied'), { code: 'permission-denied' })`;
  r.run(`navigator.onLine = true; currentView = 'manage';`);
  assert.equal(plain(r, 'deleteGuardHealthItem()').status, 'warn');
  // הכלל פעיל: מחיקה "סתם" נדחית, ואותה מחיקה עם אישור עוברת
  r.run(`__failOnce = ${DENIED};`);
  assert.equal(await r.run('checkDeleteGuard()'), 'on');
  assert.deepEqual(r.commits(), [['delete returns/delete-guard-probe', 'set config/deletePermit']], 'הכתיבה השנייה: המחיקה והאישור יחד');
  assert.deepEqual(r.permitOf(0)[2], { at: { __serverTimestamp: true }, v: V, by: '' });
  assert.deepEqual(plain(r, 'deleteGuardHealthItem()'), { status: 'ok', title: 'הגנת מחיקה בענן', text: 'הענן דוחה מחיקה של החזרה בלי אישור מחיקה, ומקבל מחיקה עם אישור. עותק ישן של האפליקציה לא יכול למחוק החזרות.' });
  // הכלל לא פעיל: המחיקה עוברת (ואין מה למחוק), ולא נשלח שום דבר נוסף
  r.run('__commits.length = 0;');
  assert.equal(await r.run('checkDeleteGuard()'), 'off');
  assert.deepEqual(r.commits(), [['delete returns/delete-guard-probe']], 'מחיקה בודדת, בלי אישור, של מזהה שאינו שמור ל-Firestore');
  const off = plain(r, 'deleteGuardHealthItem()');
  assert.equal(off.status, 'bad'); assert.match(off.text, /כלל האבטחה בענן לא פעיל/); assert.match(off.detail, /firestore\.rules.*docs\/firestore-rules\.md/);
  // פורסם משהו אחר: גם מחיקה עם אישור נדחית — האפליקציה לא תוכל למחוק החזרה
  r.run(`__commits.length = 0; __fail = ${DENIED};`);
  assert.equal(await r.run('checkDeleteGuard()'), 'blocked');
  assert.deepEqual(r.commits(), []);
  const blocked = plain(r, 'deleteGuardHealthItem()');
  assert.equal(blocked.status, 'bad'); assert.match(blocked.text, /הענן דוחה גם מחיקה של החזרה עם אישור מחיקה.*"החזר לרשימה", מיזוג ומחיקת החזרה לא יעבדו/);
  assert.match(blocked.detail, /אינו הקובץ firestore\.rules.*לחזור לכללים הקודמים.*docs\/firestore-rules\.md/);
  // אין תשובה (רשת) — לא יודעים, גם כשרק הבדיקה השנייה נשארה בלי תשובה; בלי רשת בכלל — לא שואלים
  r.run(`__fail = Object.assign(new Error('x'), { code: 'unavailable' });`);
  assert.equal(await r.run('checkDeleteGuard()'), 'unknown');
  r.run(`__failOnce = ${DENIED};`);
  assert.equal(await r.run('checkDeleteGuard()'), 'unknown', 'נדחתה בלי אישור, אבל עם אישור לא חזרה תשובה');
  r.run('navigator.onLine = false; __fail = null; __commits.length = 0;');
  assert.equal(await r.run('checkDeleteGuard()'), 'unknown'); assert.deepEqual(r.commits(), []);
  // במסך עצמו: השורה מופיעה, והבדיקה נשלחת לכל היותר פעם בדקה
  r.run(`auth.currentUser.uid = 'uid-1234567890'; navigator.onLine = true; __failOnce = ${DENIED}; deleteGuardState = 'unknown'; deleteGuardCheckedAt = 0; setView('health');`);
  assert.match(r.node('app').innerHTML, /הגנת מחיקה בענן/);
  for (let i = 0; i < 20; i++) await new Promise(res => setImmediate(res));
  assert.equal(r.run('deleteGuardState'), 'on');
  assert.match(r.node('app').innerHTML, /הענן דוחה מחיקה של החזרה בלי אישור מחיקה, ומקבל מחיקה עם אישור/);
  r.run(`globalThis.asked = 0; const realCheck = checkDeleteGuard; checkDeleteGuard = () => { asked++; return realCheck(); }; renderHealth(); renderHealth();`);
  assert.equal(r.run('asked'), 0, 'לא נשאל שוב בתוך דקה');
});

// ===== דף ישן שהוחלף במכשיר =====
test('דף ישן שהוחלף במכשיר: שורה אחת ביומן הפעולות עם סוג המכשיר — גם כשההודעה מגיעה לפני ההתחברות לענן', async () => {
  const r = app();
  r.run(`globalThis.logged = []; logAction = async (...a) => { logged.push(a); }; navigator.userAgent = 'Mozilla/5.0 (Linux; Android 10; SM-T510) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';`);
  // טעינה רגילה, בלי הודעה מה-worker: כלום
  r.run('staleCopyLog();');
  assert.equal(r.run('logged.length'), 0);
  // ההודעה הגיעה לפני ההתחברות: נרשם רק כשיש משתמש
  r.run(`globalThis.__user = auth.currentUser; auth.currentUser = null; staleCopyReplaced();`);
  assert.equal(r.run('logged.length'), 0);
  r.run('auth.currentUser = __user; staleCopyLog();');
  const logged = plain(r, 'logged');
  assert.equal(logged.length, 1);
  assert.deepEqual(logged[0].slice(0, 2), ['system', 'דף ישן של האפליקציה הוחלף במכשיר הזה']);
  assert.equal(logged[0][2], 'במכשיר הזה (טאבלט אנדרואיד) היה פתוח דף ישן של האפליקציה: עותק שהדפדפן שמר, או לשונית שנשארה פתוחה מגרסה קודמת. הוא הוחלף לבד בגרסה ' + V + '.');
  assert.match(logged[0][3].userAgent, /Android 10; SM-T510/); assert.equal(typeof logged[0][3].replacedAt, 'number');
  // פעם אחת בלבד, גם אם ההודעה או ההתחברות חוזרות
  r.run('staleCopyReplaced(); staleCopyLog(); staleCopyReplaced();');
  assert.equal(r.run('logged.length'), 1);
  // ההודעה אחרי ההתחברות: נרשם מיד
  const late = app();
  late.run(`globalThis.logged = []; logAction = async (...a) => { logged.push(a); }; navigator.userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'; staleCopyReplaced();`);
  assert.match(plain(late, 'logged')[0][2], /^במכשיר הזה \(אייפון\) /);
  // סוג המכשיר לפי הדפדפן
  const kinds = { 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)': 'אייפד', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126 Mobile Safari/537.36': 'טלפון אנדרואיד',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126': 'מחשב Windows', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15': 'מק או אייפד', '': 'מכשיר אחר' };
  for (const [ua, kind] of Object.entries(kinds)) { late.context.__ua = ua; assert.equal(late.run('navigator.userAgent = __ua; deviceKindLabel()'), kind, ua); }
  // ההתחברות קוראת לרישום, והדף שומע את ההודעה מה-worker
  assert.match(html, /if \(u\) \{ startListeners\(\); startMaintenance\(\); staleCopyLog\(\); /);
  assert.match(html, /if \(e\.data && e\.data\.type === 'stale-copy-replaced'\) staleCopyReplaced\(\);/);
  const worker = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(worker, /const fresh = await page\.navigate\(withoutHash\(page\.url\)\);[\s\S]{0,160}if \(fresh\) fresh\.postMessage\(\{ type: 'stale-copy-replaced' \}\);/);
});

// ===== ה-service worker והדף =====
test('הדף עונה ל-service worker באיזו גרסה הוא; ה-worker שואל את השרת בכל טעינה, שומר רק עותק שהביא בעצמו, ושואל את הדפים הפתוחים', () => {
  const worker = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(worker, new RegExp('גרסת אפליקציה ' + V + '\\n'), 'השורה הראשונה של sw.js נושאת את הגרסה של הדף');
  assert.match(worker, /const MIN_PAGE_VERSION = 179;/);
  assert.match(worker, /if \(event\.request\.mode !== 'navigate'\) return;/, 'רק ניווט; שום בקשה אחרת');
  // תקלה לא צפויה ב-worker לא משאירה את האפליקציה סגורה: הדפדפן טוען את הדף כאילו אין worker
  assert.match(worker, /event\.respondWith\(freshPage\(event\)\.catch\(\(\) => fetch\(event\.request\)\)\);/);
  // הדף: תמיד שואלים את השרת ('no-cache' — תשובה קצרה כשלא השתנה), ואף פעם לא ממטמון הדפדפן בלי לשאול
  assert.match(worker, /new Request\(request, \{ cache: 'no-cache' \}\)/);
  assert.doesNotMatch(worker, /cache: '(reload|no-store|force-cache|only-if-cached|default)'/);
  // העותק השמור: מטמון אחד ששמו כולל את הסף, רק הדף של האפליקציה, רק תשובה תקינה מהרשת, ורק עד שבוע
  assert.match(worker, /const PAGE_CACHE = 'berman-page-from-' \+ MIN_PAGE_VERSION;/);
  assert.match(worker, /const KEPT_MAX_AGE_MS = 7 \* 24 \* 60 \* 60 \* 1000;/);
  assert.match(worker, /const NETWORK_WAIT_MS = 4000;/);
  assert.match(worker, /if \(!response\.ok \|\| response\.type !== 'basic' \|\| response\.redirected\) return;/);
  assert.match(worker, /if \(!\(age >= -300000 && age <= KEPT_MAX_AGE_MS\)\) return null;/);
  assert.match(worker, /const kept = isAppPage\(request\) \? await keptPage\(\) : null;/);
  assert.equal((worker.match(/cache\.put\(/g) || []).length, 2, 'נכתבים רק הדף והרישום שלו');
  assert.equal((worker.match(/caches\.open\(PAGE_CACHE\)/g) || []).length, 2, 'מטמון אחד: בשמירה ובקריאה');
  // הדפים נשאלים אחרי ההפעלה ולא בתוכה (בזמן ההפעלה הבקשות של הדפים ממתינות), ודף שלא ענה נטען מחדש בלי ה-# שבכתובת
  assert.match(worker, /event\.waitUntil\(self\.clients\.claim\(\)\.then\(\(\) => \{\s*afterActivation = Promise\.all\(\[askPages\(\), keepNow\(\), dropOtherCaches\(\)\]\)\.then\(\(\) => \{ afterActivation = null; \}\);\s*\}\)\);/);
  assert.match(worker, /const ASK_TIMEOUT_MS = 10000;/);
  assert.match(worker, /if \(await pageVersion\(page\) >= MIN_PAGE_VERSION\) return;\s*try \{\s*const fresh = await page\.navigate\(withoutHash\(page\.url\)\);/);
  assert.match(html, /navigator\.serviceWorker\.addEventListener\('message', e => \{\s*if \(e\.data && e\.data\.type === 'app-version\?' && e\.ports && e\.ports\[0\]\) e\.ports\[0\]\.postMessage\(\{ appVersion: Number\(APP_VERSION\) \|\| 0 \}\);/);
  assert.ok(V >= 179, 'הדף שנבדק הוא לפחות בגרסה שבה ההגנה נכנסה (' + V + ')');
});
