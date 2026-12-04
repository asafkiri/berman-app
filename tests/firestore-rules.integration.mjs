// v179 — כללי האבטחה (firestore.rules) מול אמולטור מקומי בלבד, עם ה-SDK האמיתי של Firebase. כל הנתונים מומצאים.
// מה שנבדק:
// - הכלל עצמו: מחיקה "סתם" של החזרה נדחית; עם אישור מחיקה שנכתב באותה כתיבה (שעת השרת) — מתקבלת; אישור ישן או אישור
//   עם שעון הטלפון — לא; החזרה בת 400 יום — כן; "החזר לרשימה" כמו בגרסאות 138–178 — כן; שאר האוספים — כמו תמיד.
// - הקוד הישן עצמו (pruneCollection של גרסה 86, מילה במילה) לא מצליח למחוק אף החזרה.
// - האפליקציה של היום (המודול השלם, receipt-scan-harness) ממשיכה לעבוד מול הכללים: מחיקה לסל המחזור, מיזוג, החזר
//   לרשימה, ייבוא גיבוי, "מחק הכל", הניקוי הרגיל, שחזור החזרות שנמחקו (v178), והבדיקה שבמסך "בדיקת תקינות".
// הרצה (לא ב-CI — צריך אמולטור ו-Java):
//   java -jar cloud-firestore-emulator-v1.19.8.jar --host=127.0.0.1 --port=8787 &
//   RETURN_FIREBASE_TEST_DEPS=/path/with/node_modules FIRESTORE_EMULATOR_HOST=127.0.0.1:8787 node --test tests/firestore-rules.integration.mjs
//   (ב-node_modules: firebase ו-@firebase/rules-unit-testing)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(process.env.RETURN_FIREBASE_TEST_DEPS || process.cwd(), 'package.json'));
const emulator = process.env.FIRESTORE_EMULATOR_HOST;
if (!emulator || !/^127\.0\.0\.1:\d+$/.test(emulator)) throw Error('Only a local Firestore emulator is allowed');
const { initializeTestEnvironment } = require('@firebase/rules-unit-testing');
const sdk = require('firebase/firestore');
const { doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, writeBatch, runTransaction, serverTimestamp, collection, query, orderBy } = sdk;
const { runtime, html } = await import('./receipt-scan-harness.mjs');
// הגרסה של הדף שנבדק — האישור והרישום בענן נושאים את המספר שלו (עד v180 היה כתוב כאן 179 ביד)
const V = Number((html.match(/const APP_VERSION = '(\d+)';/) || [])[1]);

const RULES = fs.readFileSync(path.join(here, '..', 'firestore.rules'), 'utf8');
const OPEN_RULES = "rules_version = '2';\nservice cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if request.auth != null; } } }\n";
const [host, port] = emulator.split(':');
const appId = 'berman-app-classic', ROOT = 'artifacts/' + appId + '/public/data/';
const DAY = 86400000, now = Date.now();
const makeEnv = (rules, name) => initializeTestEnvironment({ projectId: 'demo-berman-' + name, firestore: { host, port: Number(port), rules } });
// "פורסם משהו אחר": כללים שלא מכירים את אישור המחיקה — החזרה לא נמחקת אצלם בשום דרך
const NO_PERMIT_RULES = "rules_version = '2';\nservice cloud.firestore { match /databases/{database}/documents { match /artifacts/{appId}/public/data/{collection}/{docId} { allow read, create, update: if request.auth != null; allow delete: if request.auth != null && collection != 'returns'; } } }\n";
const env = await makeEnv(RULES, 'rules'), openEnv = await makeEnv(OPEN_RULES, 'open'), noPermitEnv = await makeEnv(NO_PERMIT_RULES, 'nopermit');
test.after(async () => { await env.cleanup(); await openEnv.cleanup(); await noPermitEnv.cleanup(); });

const ret = (ageDays, extra = {}) => ({ timestamp: now - ageDays * DAY, date: '2026-10-01', docDate: '2026-10-01', credited: false, items: [{ productId: 'code_101', name: 'אחיד פרוס ברמן', barcode: '497112', qty: 2 }], ...extra });
async function seed(e, docs) {
  await e.clearFirestore();
  await e.withSecurityRulesDisabled(async ctx => { const db = ctx.firestore(); for (const [p, d] of Object.entries(docs)) await setDoc(doc(db, ROOT + p), d); });
}
const all = async (e, name) => { let out = []; await e.withSecurityRulesDisabled(async ctx => { out = (await getDocs(collection(ctx.firestore(), ROOT + name))).docs.map(d => ({ id: d.id, ...d.data() })); }); return out; };
const ids = async (e, name) => (await all(e, name)).map(x => x.id).sort();
const denied = promise => assert.rejects(promise, e => e && e.code === 'permission-denied');
const permit = () => ({ at: serverTimestamp(), v: 179, by: 'phone' });
const thirty = () => Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['returns/r' + String(i).padStart(2, '0'), ret(60 - i)]));

// ===== הכלל עצמו =====
test('מחיקה "סתם" של החזרה נדחית — אחת, קבוצה, וגם החזרה שלא קיימת', async () => {
  await seed(env, thirty());
  const db = env.authenticatedContext('old-copy').firestore();
  await denied(deleteDoc(doc(db, ROOT + 'returns/r05')));
  const b = writeBatch(db); for (let i = 0; i < 10; i++) b.delete(doc(db, ROOT + 'returns/r0' + i));
  await denied(b.commit());
  await denied(deleteDoc(doc(db, ROOT + 'returns/delete-guard-probe')));
  assert.equal((await ids(env, 'returns')).length, 30);
});

test('עם אישור מחיקה באותה כתיבה — מתקבלת; אישור שנשאר מקודם, או עם שעון הטלפון — לא', async () => {
  await seed(env, { 'returns/a': ret(10), 'returns/b': ret(20), 'returns/c': ret(30), 'returns/d': ret(40) });
  const db = env.authenticatedContext('phone').firestore();
  const b1 = writeBatch(db); b1.delete(doc(db, ROOT + 'returns/a')); b1.set(doc(db, ROOT + 'config/deletePermit'), permit());
  await b1.commit();
  await denied(deleteDoc(doc(db, ROOT + 'returns/b'))); // האישור של a עוד במקומו
  const b2 = writeBatch(db); b2.delete(doc(db, ROOT + 'returns/b')); b2.set(doc(db, ROOT + 'config/deletePermit'), { at: new Date(), v: 179 });
  await denied(b2.commit());
  const b3 = writeBatch(db); b3.delete(doc(db, ROOT + 'returns/b')); b3.set(doc(db, ROOT + 'config/deletePermit'), { at: Date.now(), v: 179 });
  await denied(b3.commit());
  await runTransaction(db, async tx => { const s = await tx.get(doc(db, ROOT + 'returns/c')); tx.set(doc(db, ROOT + 'trash/returns_c_1'), { collectionName: 'returns', originalId: 'c', data: s.data() }); tx.delete(doc(db, ROOT + 'returns/c')); tx.set(doc(db, ROOT + 'config/deletePermit'), permit()); });
  // מחיקה חוזרת של החזרה שכבר נמחקה, עם אישור (ניסיון שני אחרי תשובה שאבדה) — לא נכשלת
  const b4 = writeBatch(db); b4.delete(doc(db, ROOT + 'returns/a')); b4.set(doc(db, ROOT + 'config/deletePermit'), permit());
  await b4.commit();
  assert.deepEqual(await ids(env, 'returns'), ['b', 'd']);
});

test('אישור אחד לכתיבה של מאות מחיקות', async () => {
  await seed(env, Object.fromEntries(Array.from({ length: 300 }, (_, i) => ['returns/m' + i, ret(5)])));
  const db = env.authenticatedContext('phone').firestore();
  const b = writeBatch(db); for (let i = 0; i < 300; i++) b.delete(doc(db, ROOT + 'returns/m' + i)); b.set(doc(db, ROOT + 'config/deletePermit'), permit());
  await b.commit();
  assert.deepEqual(await ids(env, 'returns'), []);
});

test('החזרה בת 400 יום ומעלה נמחקת גם בלי אישור (הניקוי הרגיל); בת 399 — לא', async () => {
  await seed(env, { 'returns/old1': ret(401), 'returns/old2': ret(700), 'returns/young': ret(399), 'returns/untimed': { items: [] } });
  const db = env.authenticatedContext('phone-178').firestore();
  const b = writeBatch(db); b.delete(doc(db, ROOT + 'returns/old1')); b.delete(doc(db, ROOT + 'returns/old2'));
  await b.commit();
  await denied(deleteDoc(doc(db, ROOT + 'returns/young')));
  await denied(deleteDoc(doc(db, ROOT + 'returns/untimed'))); // בלי תאריך — לא "ישנה"
  assert.deepEqual(await ids(env, 'returns'), ['untimed', 'young']);
});

test('"החזר לרשימה" כמו בגרסאות 138–178 (המזהה נרשם במנגנון באותה טרנזקציה) מתקבל; מזהה שנרשם בעבר — לא', async () => {
  const events = { schemaVersion: 1, app: 'berman', events: {}, sent: {}, operations: {}, protectedRecords: { u2: 'op_old' }, seq: 5 };
  await seed(env, { 'returns/u1': ret(3), 'returns/u2': ret(4), 'returns/u3': ret(5), 'drafts/returns_events_berman_v1': events });
  const db = env.authenticatedContext('phone-178').firestore(), ev = doc(db, ROOT + 'drafts/returns_events_berman_v1');
  await runTransaction(db, async tx => {
    const led = (await tx.get(ev)).data(), s = await tx.get(doc(db, ROOT + 'returns/u1'));
    tx.set(doc(db, ROOT + 'trash/returns_u1_1'), { collectionName: 'returns', originalId: 'u1', reason: 'unsend-return', data: s.data() });
    tx.delete(doc(db, ROOT + 'returns/u1'));
    tx.update(ev, { 'operations.op_x': { result: null }, seq: 6, protectedRecords: { ...led.protectedRecords, u1: 'op_x' } });
  });
  await denied(deleteDoc(doc(db, ROOT + 'returns/u2')));
  // רישום של מזהה אחר לא מתיר למחוק את u3
  await denied(runTransaction(db, async tx => { await tx.get(ev); tx.delete(doc(db, ROOT + 'returns/u3')); tx.update(ev, { 'protectedRecords.someone_else': 'op_y' }); }));
  assert.deepEqual(await ids(env, 'returns'), ['u2', 'u3']);
});

test('כל השאר כמו תמיד: קריאה, יצירה ועדכון של החזרה, ומחיקה באוספים אחרים; בלי התחברות — כלום', async () => {
  await seed(env, { 'returns/x': ret(5), 'receipts/rc1': { timestamp: now, items: [] }, 'history/h1': { timestamp: now }, 'trash/t1': { deletedAt: now }, 'drafts/d1': { a: 1 }, 'papers/p1': { kind: 'credit' } });
  const db = env.authenticatedContext('phone').firestore(), anon = env.unauthenticatedContext().firestore();
  assert.equal((await getDoc(doc(db, ROOT + 'returns/x'))).exists(), true);
  assert.equal((await getDocs(query(collection(db, ROOT + 'returns'), orderBy('timestamp', 'desc')))).size, 1);
  await setDoc(doc(db, ROOT + 'returns/new1'), ret(0));
  await updateDoc(doc(db, ROOT + 'returns/x'), { docDate: '2026-12-01' });
  await setDoc(doc(db, ROOT + 'returns/x'), ret(5, { items: [] })); // דריסה אינה מחיקה (ואינה מה שהקוד הישן עושה)
  for (const p of ['receipts/rc1', 'history/h1', 'trash/t1', 'drafts/d1', 'papers/p1']) await deleteDoc(doc(db, ROOT + p));
  await denied(getDoc(doc(anon, ROOT + 'returns/x')));
  await denied(setDoc(doc(anon, ROOT + 'returns/y'), ret(0)));
  const b = writeBatch(anon); b.delete(doc(anon, ROOT + 'returns/x')); b.set(doc(anon, ROOT + 'config/deletePermit'), permit());
  await denied(b.commit());
  await denied(getDoc(doc(db, 'somewhere/else'))); // מחוץ לנתוני האפליקציה — סגור
});

// ===== הקוד הישן עצמו =====
// pruneCollection כפי שהיה ב-index.html עד גרסה 86 (לפני 07469db, 14.9.2026), מילה במילה; pruneOnLoad קרא לו עם
// ('returns', 20) בכל פתיחה של האפליקציה.
function oldCopy(db) {
  const { getDocs, query, collection, orderBy, writeBatch } = sdk;
  const errors = [], console = { error: e => errors.push(e) };
  async function pruneCollection(name, keep) {
    if (!db) return;
    try {
      const snap = await getDocs(query(collection(db, 'artifacts', appId, 'public', 'data', name), orderBy('timestamp', 'desc')));
      const docs = snap.docs;
      if (docs.length <= keep) return;
      for (let i = keep; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach(dd => batch.delete(dd.ref));
        await batch.commit();
      }
    } catch (e) { console.error(e); }
  }
  return { pruneCollection, errors };
}

test('הקוד של גרסה 86: בלי הכללים הוא מוחק כל החזרה מעבר ל-20 האחרונות — ועם הכללים לא נמחק דבר', async () => {
  // כמו ב-30.11.2026: 30 החזרות, עשר הישנות נמחקות
  await seed(openEnv, thirty());
  const before = oldCopy(openEnv.authenticatedContext('old-copy').firestore());
  await before.pruneCollection('returns', 20);
  assert.deepEqual(await ids(openEnv, 'returns'), Array.from({ length: 20 }, (_, i) => 'r' + (i + 10)), 'בלי הכללים: נשארו רק 20 האחרונות');
  // אותו קוד, אותם נתונים — מול הכללים
  await seed(env, thirty());
  const after = oldCopy(env.authenticatedContext('old-copy').firestore());
  await after.pruneCollection('returns', 20);
  assert.equal((await ids(env, 'returns')).length, 30, 'עם הכללים: כל 30 ההחזרות במקומן');
  assert.equal(after.errors.length, 1); assert.equal(after.errors[0].code, 'permission-denied');
  // שאר הניקוי של אותו קוד (היסטוריית הזמנות, יומן פעולות) — כמו תמיד
  await seed(env, Object.fromEntries(Array.from({ length: 25 }, (_, i) => ['history/h' + i, { timestamp: now - i }])));
  await after.pruneCollection('history', 20);
  assert.equal((await ids(env, 'history')).length, 20);
});

// ===== האפליקציה של היום מול הכללים =====
// המודול של האפליקציה רץ ב-vm (עולם אחר של אובייקטים), וה-SDK מקבל רק אובייקטים "רגילים" מהעולם שלו: כל מה שנכתב
// מועתק בגבול — חוץ מהסימונים של ה-SDK עצמו (שעת השרת, מחיקת שדה), שנשארים כמו שהם.
const local = v => {
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof sdk.FieldValue || v instanceof sdk.Timestamp || v instanceof Date) return v;
  if (Array.isArray(v)) return Array.from(v, local);
  const proto = Object.getPrototypeOf(v);
  if (proto !== null && Object.getPrototypeOf(proto) !== null) return v; // לא אובייקט רגיל (של אף עולם)
  const out = {}; for (const k of Object.keys(v)) out[k] = local(v[k]); return out;
};
const boundary = {
  setDoc: (ref, data, opts) => opts ? setDoc(ref, local(data), local(opts)) : setDoc(ref, local(data)),
  updateDoc: (ref, data) => updateDoc(ref, local(data)),
  addDoc: (ref, data) => sdk.addDoc(ref, local(data)),
  writeBatch: db => { const b = writeBatch(db); const w = { set: (ref, data, opts) => { opts ? b.set(ref, local(data), local(opts)) : b.set(ref, local(data)); return w; }, update: (ref, data) => { b.update(ref, local(data)); return w; }, delete: ref => { b.delete(ref); return w; }, commit: () => b.commit() }; return w; },
  runTransaction: (db, fn, opts) => runTransaction(db, tx => { const w = { get: ref => tx.get(ref), set: (ref, data, o) => { o ? tx.set(ref, local(data), local(o)) : tx.set(ref, local(data)); return w; }, update: (ref, data) => { tx.update(ref, local(data)); return w; }, delete: ref => { tx.delete(ref); return w; } }; return fn(w); }, opts ? local(opts) : undefined)
};
function appPhone(e, { uid = 'phone-1', returns = [] } = {}) {
  const db = e.authenticatedContext(uid).firestore();
  const p = runtime({ realCloudTasks: true });
  Object.assign(p.context, { doc, collection, getDocs, getDoc, getDocFromServer: sdk.getDocFromServer, deleteDoc, ...boundary,
    query, orderBy, limit: sdk.limit, where: sdk.where, onSnapshot: (ref, a, b, c) => typeof a === 'function' ? sdk.onSnapshot(ref, a, b) : sdk.onSnapshot(ref, local(a), b, c),
    deleteField: sdk.deleteField, serverTimestamp, testDb: db, testReturns: structuredClone(returns) });
  p.context.setTimeout = (fn, ms) => setTimeout(fn, ms); p.context.clearTimeout = clearTimeout;
  p.run(`db = testDb; returns = testReturns; currentView = 'manage'; navigator.onLine = true;
    showCloudBusy = () => {}; hideCloudBusy = () => {}; logAction = async () => {}; setView = () => {}; refreshAfterReturnCarry = () => {}; buzz = () => {};
    if (typeof returnsEvents !== 'undefined' && returnsEvents) { returnsEvents.stop(); returnsEvents = null; }`);
  p.db = db;
  return p;
}
const withId = docs => Object.entries(docs).filter(([k]) => k.startsWith('returns/')).map(([k, d]) => ({ id: k.slice(8), ...d }));

test('האפליקציה: מחיקת החזרה לסל המחזור, ו"מחק הכל" — עוברות, עם גיבוי בסל', async () => {
  const docs = { 'returns/a': ret(10), 'returns/b': ret(20), 'returns/c': ret(30) };
  await seed(env, docs);
  const p = appPhone(env, { returns: withId(docs) });
  await p.run(`delReturn('a')`);
  assert.deepEqual(await ids(env, 'returns'), ['b', 'c']);
  assert.deepEqual((await all(env, 'trash')).map(t => [t.collectionName, t.originalId, t.reason]), [['returns', 'a', 'delete-return']]);
  const pd = (await all(env, 'config')).find(x => x.id === 'deletePermit');
  assert.equal(pd.v, V); assert.ok(pd.at && typeof pd.at.toMillis === 'function', 'שעת השרת');
  await p.run(`clearAllDocs('returns')`);
  assert.deepEqual(await ids(env, 'returns'), []);
  assert.equal((await all(env, 'trash')).length, 3);
});

test('האפליקציה: מיזוג שתי החזרות פתוחות — המקור נמחק, היעד מקבל את השורות', async () => {
  const docs = { 'returns/target': ret(2, { date: '2026-11-30', docDate: '2026-11-30' }), 'returns/source': ret(3, { date: '2026-11-29', docDate: '2026-11-29', items: [{ productId: 'code_238', name: 'ברמן אסלי 5 פיתות', barcode: '497204', qty: 3 }] }) };
  await seed(env, docs);
  const p = appPhone(env, { returns: withId(docs) });
  await p.run(`mergeReturnDocs('target', 'source')`);
  assert.deepEqual(await ids(env, 'returns'), ['target']);
  const t = (await all(env, 'returns'))[0];
  assert.deepEqual(t.items.map(i => [i.productId, i.qty]).sort(), [['code_101', 2], ['code_238', 3]]);
  assert.deepEqual((await all(env, 'trash')).map(x => x.reason), ['merge-return']);
});

test('האפליקציה: "החזר לרשימה" — ההחזרה נמחקת, הפריטים חוזרים לרשימה, והמזהה נרשם במנגנון', async () => {
  const docs = { 'returns/sent1': ret(1, { date: '2026-11-30', docDate: '2026-11-30' }) };
  await seed(env, docs);
  const p = appPhone(env, { returns: withId(docs) });
  p.run('startReturnsEvents()');
  await p.run('returnsEvents.start()');
  await p.run(`saveReturnUnsend('sent1')`);
  assert.deepEqual(await ids(env, 'returns'), []);
  assert.equal(p.run(`returnsList.find(x => x.productId === 'code_101')?.qty || 0`), 2);
  const ev = (await all(env, 'drafts')).find(x => x.id === 'returns_events_berman_v1');
  assert.ok(ev.protectedRecords.sent1);
  assert.deepEqual((await all(env, 'trash')).map(x => [x.originalId, x.reason]), [['sent1', 'unsend-return']]);
  p.run('returnsEvents.stop()');
});

test('האפליקציה: ייבוא גיבוי מוחק החזרה ישנה שאינה בקובץ; הניקוי הרגיל מוחק רק החזרות סגורות בנות 400 יום', async () => {
  const legacy = ret(50), kept = ret(40);
  await seed(env, { 'returns/legacy_gone': legacy, 'returns/legacy_kept': kept, 'drafts/returns_events_berman_v1': { schemaVersion: 1, app: 'berman', events: {}, sent: {}, protectedRecords: {} } });
  const p = appPhone(env);
  p.context.backupRows = { legacy_kept: kept };
  p.context.existing = { docs: [{ id: 'legacy_gone', data: () => legacy }, { id: 'legacy_kept', data: () => kept }] };
  assert.equal(await p.run('restoreReturnsBackupDocs(backupRows, existing)'), 2);
  assert.deepEqual(await ids(env, 'returns'), ['legacy_kept']);
  // הניקוי: 25 החזרות סגורות בנות 400+ יום, ועוד צעירות — נמחקות רק 5 הישנות ביותר
  const many = Object.fromEntries(Array.from({ length: 25 }, (_, i) => ['returns/closed' + String(i).padStart(2, '0'), ret(401 + i, { credited: true, creditStatus: 'ok' })]));
  await seed(env, { ...many, 'returns/young_closed': ret(100, { credited: true, creditStatus: 'ok' }), 'returns/young_open': ret(50) });
  await p.run(`pruneCollection('returns', 20, 400)`);
  const left = await ids(env, 'returns');
  assert.equal(left.length, 22); assert.equal(left.includes('closed24'), false); assert.equal(left.includes('closed19'), true); assert.equal(left.includes('young_open'), true);
});

test('האפליקציה: מחיקות דרך תור המשימות — תשובה במאזן (papers) וסריקה (paperScans) — עוברות ונושאות אישור', async () => {
  await seed(env, { 'papers/decl_1': { kind: 'declared', declare: 'accept-swap' }, 'paperScans/paper_1': { scan: {} }, 'papers/paper_1': { kind: 'credit' }, 'trash/t1': { deletedAt: now } });
  const p = appPhone(env);
  p.context.t1 = { op: 'delete', path: (ROOT + 'papers/decl_1').split('/'), operationId: 'op1' };
  p.context.t2 = { op: 'batch', writes: [{ op: 'set', path: (ROOT + 'papers/paper_1').split('/'), data: { kind: 'credit', deleted: true } }, { op: 'delete', path: (ROOT + 'paperScans/paper_1').split('/') }], operationId: 'op2' };
  p.context.t3 = { op: 'delete', path: (ROOT + 'trash/t1').split('/'), operationId: 'op3' };
  await p.run('executeCloudTask(t1)'); await p.run('executeCloudTask(t2)'); await p.run('executeCloudTask(t3)');
  assert.deepEqual(await ids(env, 'papers'), ['paper_1']); assert.deepEqual(await ids(env, 'paperScans'), []); assert.deepEqual(await ids(env, 'trash'), []);
  assert.equal((await all(env, 'config')).some(x => x.id === 'deletePermit'), true);
});

test('האפליקציה: "שחזור החזרות שנמחקו" (v178) כותב את ההחזרות חזרה מול הכללים', async () => {
  const here1 = ret(5);
  await seed(env, { 'returns/here': here1, 'drafts/returns_events_berman_v1': { schemaVersion: 1, app: 'berman', events: {}, sent: {}, protectedRecords: {} } });
  const p = appPhone(env);
  const gone1 = ret(52, { returnEventSend: { app: 'berman', slot: 'weekly', epoch: 0 } }), gone2 = ret(58, { credited: true, creditStatus: 'open' });
  p.context.b = { backupType: 'berman-firestore-full', appId, appVersion: 'v176', exportedAt: now - 2 * DAY, collections: { returns: { here: here1, gone1, gone2 } } };
  p.run(`currentView = 'backup'; pendingBackupImport = b; pendingBackupFileName = 'backup.json'; backupReturnsCheck = null;`);
  await p.run('backupReturnsCheckRun()');
  assert.deepEqual(JSON.parse(p.run('JSON.stringify(backupReturnsCheck.list.map(x => x.id))')), ['gone2', 'gone1']);
  await p.run('backupReturnsRestoreRun()');
  assert.deepEqual(await ids(env, 'returns'), ['gone1', 'gone2', 'here']);
  assert.deepEqual((await all(env, 'returns')).find(x => x.id === 'gone1').returnEventSend, { app: 'berman', slot: 'weekly', epoch: 0 });
});

test('האפליקציה: הבדיקה שבמסך "בדיקת תקינות" — "פעילה" מול הכללים, "לא פעילה" בלעדיהם, ו"חוסמת" כשפורסם משהו אחר', async () => {
  await seed(env, {}); await seed(openEnv, {}); await seed(noPermitEnv, {});
  const on = appPhone(env), off = appPhone(openEnv), blocked = appPhone(noPermitEnv);
  // מול הכללים: בלי אישור נדחית, ועם אישור עוברת — שני הצדדים נבדקים מול הענן
  assert.equal(await on.run('checkDeleteGuard()'), 'on');
  assert.equal(JSON.parse(on.run('JSON.stringify(deleteGuardHealthItem())')).status, 'ok');
  assert.equal((await all(env, 'config')).some(x => x.id === 'deletePermit'), true, 'הבדיקה השנייה כתבה אישור מחיקה, כמו מחיקה רגילה');
  assert.equal(await off.run('checkDeleteGuard()'), 'off');
  const item = JSON.parse(off.run('JSON.stringify(deleteGuardHealthItem())'));
  assert.equal(item.status, 'bad'); assert.match(item.text, /כלל האבטחה בענן לא פעיל/);
  assert.equal((await all(openEnv, 'config')).some(x => x.id === 'deletePermit'), false, 'כשהכלל לא פעיל לא נשלח שום דבר נוסף');
  assert.equal(await blocked.run('checkDeleteGuard()'), 'blocked');
  const bad = JSON.parse(blocked.run('JSON.stringify(deleteGuardHealthItem())'));
  assert.equal(bad.status, 'bad'); assert.match(bad.text, /הענן דוחה גם מחיקה של החזרה עם אישור מחיקה/);
  for (const e of [env, openEnv, noPermitEnv]) assert.deepEqual(await ids(e, 'returns'), [], 'הבדיקה לא משאירה החזרה');
});

test('האפליקציה: העותק רושם את הגרסה שלו (latestVersion), ועותק ישן יותר יודע שהוא לא העדכני ולא מנקה', async () => {
  await seed(env, { 'config/app': { ledgerClosedThrough: '2026-09-30' } });
  const p = appPhone(env);
  assert.equal(await p.run('confirmCurrentCopy()'), true);
  assert.deepEqual((await all(env, 'config')).find(x => x.id === 'app'), { id: 'app', ledgerClosedThrough: '2026-09-30', latestVersion: V });
  // גרסה חדשה יותר כבר נפתחה מול הענן
  await env.withSecurityRulesDisabled(async ctx => { await updateDoc(doc(ctx.firestore(), ROOT + 'config/app'), { latestVersion: 185 }); });
  const stale = appPhone(env, { uid: 'phone-2' });
  stale.run('globalThis.pruned = 0; pruneOnLoad = () => { pruned++; };');
  assert.equal(await stale.run('startMaintenance()'), false);
  assert.equal(stale.run('pruned'), 0); assert.equal(stale.run('copyCurrent'), false); assert.equal(stale.run('latestVersion'), 185);
  assert.equal((await all(env, 'config')).find(x => x.id === 'app').latestVersion, 185, 'עותק ישן לא מוריד את המספר');
});
