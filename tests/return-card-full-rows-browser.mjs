// v180 — מוצר שזוכה במלואו נראה בשמו בכרטיס ההחזרה, בדפדפן אמיתי ברוחב טלפון (390). המקרה מ-4.12.2026: נייר זיכוי 97836
// (ברמן אסלי ×3, פיתות עננים ×1) נספר מול ההחזרה מ-3.12 (אסלי ×4, עננים ×1, פיתות כוסמין ×6). בכרטיס הופיעו שתי שורות
// (אסלי — חסר 1, כוסמין — חסר 6), והפיתות עננים היו מאחורי "עוד מוצר אחד — זוכה במלואו · הצג" — נראה כאילו האפליקציה
// התעלמה מהן. הבדיקה שומרת על:
// - אחרי פתיחת הכרטיס, בלי שום לחיצה נוספת: שלוש שורות על המסך, והשלישית "פיתות עננים 8 · 1 · 1 · זוכה במלואו";
//   אין בכרטיס שום דבר מקופל, ומה שרואים בעמודת "זוכו" מסתכם למספר שבשורת הסיכום (4);
// - החזרה ארוכה (ארבעה מוצרים שזוכו במלואם ואחד שחסר) נשארת כמו קודם: "עוד 4 מוצרים — זוכו במלואם", השורות מוסתרות
//   עד "הצג", ו"הסתר" מחזיר;
// - בכרטיס של הצילום (מיד אחרי "צלם נייר מהנהג"), שעד v180 אמר רק מה חסר: "הנייר זיכה: ברמן אסלי 5 פיתות ×3, פיתות
//   עננים 8 ×1" על המסך, מעל המשפט על הפער;
// - בלי גלילה לצדדים, שום דבר לא נכתב לענן, ואין שגיאות דף.
// כאן נבדק מה שבאמת על המסך (שורה בתוך details סגור אינה נראית) — מה שבדיקת היחידה (return-card-full-rows-v180.test.mjs)
// בודקת רק ב-HTML. כל הנתונים מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json), באותם מוצרים, כמויות, ימים ושעות כמו המקרה;
// מספרי הניירות מומצאים גם הם (99836 במקום 97836).
// Run: TZ=Asia/Jerusalem node tests/return-card-full-rows-browser.mjs (Playwright + Chromium; BERMAN_CHROMIUM optional)
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { html, moduleSource, fixture } from './receipt-scan-harness.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const data = { ...fixture(), products: L.products };
const name = code => (L.products.find(p => p.id === 'code_' + code) || {}).name || code;
const ret = (id, date, time, rows) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T' + time + ':00'), sentTo: 'קבוצה בוואטסאפ',
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty })) });
const credit = (number, rows, docDay, shot, check) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5),
  docDay, printedTime: null, headerText: 'ח.משלוח החזרה יבש', timestamp: Date.parse(shot),
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: name(code), qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed', check }, proof: { unitsOk: true, linesOk: true, checkOk: true, scanStatus: 'verified' } });
// ההחזרות של השבוע (30.11, 2.12, 3.12) והנייר שצולם ב-4.12 בבוקר; ולפניהן החזרה ארוכה מ-10.11 עם הנייר שלה
const RETS = [ret('ret_1011', '2026-11-10', '07:10', [['450', 1], ['451', 2], ['458', 7], ['344', 3], ['233', 2]]),
  ret('ret_3011', '2026-11-30', '07:59', [['238', 1]]),
  ret('ret_0212', '2026-12-02', '07:28', [['238', 1], ['2387', 1]]),
  ret('ret_0312', '2026-12-03', '08:05', [['238', 4], ['2387', 1], ['401', 6]])];
const PAPERS = [credit('290099700', [['450', 1], ['451', 2], ['344', 3], ['233', 2]], '2026-11-11', '2026-11-11T06:50:00', 190),
  credit('290099836', [['238', 3], ['2387', 1]], '2026-12-03', '2026-12-04T06:57:32', 61)];
const documents = new Map();
const rpc = async (operation, args = {}) => {
  if (operation === 'read') return documents.get(args.path) ?? null;
  if (operation === 'commit' || operation === 'batch') for (const [p, value, op] of args.writes) { if (op === 'delete') documents.delete(p); else documents.set(p, structuredClone(value)); }
  return true;
};
const setup = `
const initializeApp = () => ({}), getAuth = () => ({currentUser:{getIdToken:async()=> 'test'}});
const initializeFirestore = () => ({}), getFirestore = () => ({});
const persistentLocalCache = () => ({}), persistentMultipleTabManager = () => ({});
const signInAnonymously = async () => ({}), onAuthStateChanged = () => {};
const doc = (_db, ...path) => path.join('/');
const snapshot = value => ({exists:()=>value!==null,data:()=>structuredClone(value),metadata:{fromCache:false,hasPendingWrites:false}});
const getDoc = async path => snapshot(await window.__sharedRpc('read',{path}));
const onSnapshot = () => () => {};
const runTransaction = async(_db,body)=>{const writes=[];const value=await body({get:getDoc,set:(path,value)=>writes.push([path,value]),delete:path=>writes.push([path,null,'delete'])});await window.__sharedRpc('commit',{writes});return value;};
const serverTimestamp=()=>({__serverTimestamp:true});
const writeBatch=()=>{const writes=[];return{set:(path,value)=>writes.push([path,value]),update:(path,value)=>writes.push([path,value]),delete:path=>writes.push([path,null,'delete']),commit:()=>window.__sharedRpc('batch',{writes})};};
const setDoc=(path,value)=>window.__sharedRpc('batch',{writes:[[path,value]]});
const deleteDoc=path=>window.__sharedRpc('batch',{writes:[[path,null,'delete']]});
`;
const replay = `
const testData = ${JSON.stringify(data)};
products=testData.products;promos=testData.promos;receipts=[];returns=${JSON.stringify(RETS)};papers=${JSON.stringify(PAPERS)};
returns.sort((a,b)=>String(b.docDate||b.date).localeCompare(String(a.docDate||a.date))||(b.timestamp||0)-(a.timestamp||0));
todayStr=()=> '2026-12-04';ledgerInvalidate();
window.fetch=async(url)=>{throw new Error('External network is forbidden in local replay: '+url)};
window.t={ history:()=>{ receiptHistoryFilter='all'; setView('receiptsHistory'); },
  // מסך "ניירות מהנהג" עם הצילום של הנייר, כמו מיד אחרי קריאה שהצליחה
  intake:id=>{ paperIntake={ items:[{ captureId:'cap1', status:'saved', paperId:id }], allIn:true, busy:false }; setView('paperIntake'); },
  states:()=>returns.map(r=>r.id+':'+returnStateNow(r)),
  // מה שעל המסך בטבלת "הוחזרו / זוכו" של הכרטיס: רק שורות שהדפדפן באמת מצייר (שורה בתוך details סגור — לא)
  rows:id=>[...document.querySelectorAll('#app details[data-rc-card="ret:'+id+'"] div.py-2.border-b')].filter(e=>e.getClientRects().length&&e.checkVisibility())
    .map(e=>e.innerText.replace(/\\s+/g,' ').trim()),
  hiddenRows:id=>[...document.querySelectorAll('#app details[data-rc-card="ret:'+id+'"] div.py-2.border-b')].filter(e=>!(e.getClientRects().length&&e.checkVisibility())).length };
setView('manage');window.t.loaded=true;
`;
const css = `.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.flex-1{flex:1}.flex-wrap{flex-wrap:wrap}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.justify-between{justify-content:space-between}.items-center{align-items:center}.gap-2{gap:.5rem}.fixed{position:fixed}.bottom-0{bottom:0}.inset-x-0{left:0;right:0}.w-full{width:100%}.w-12{width:3rem}.text-center{text-align:center}.text-left{text-align:left}body{margin:0;font:16px Arial}button,input{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}.p-4{padding:1rem}.px-4{padding-left:1rem;padding-right:1rem}.pb-4{padding-bottom:1rem}.py-1{padding-top:.25rem;padding-bottom:.25rem}.py-2{padding-top:.5rem;padding-bottom:.5rem}.text-\\[11px\\]{font-size:11px}.font-black{font-weight:900}`;
const pageHtml = html.replace(/<script\s+src="https:[^"]+"><\/script>/g, '').replace(/<link[^>]+(?:href="https:[^"]+"|rel="manifest")[^>]*>/g, '')
  .replace(/<script type="module">[\s\S]*?<\/script>/, () => '<script type="module">' + setup + moduleSource + replay + '</script>')
  .replace('</head>', '<style>' + css + '</style></head>');
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; worker-src 'none'");
  if (req.url.startsWith('/shared-receiving.js')) { res.setHeader('Content-Type', 'text/javascript'); res.end(fs.readFileSync(new URL('../shared-receiving.js', import.meta.url))); }
  else if (req.url === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(pageHtml); }
  else { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true, executablePath: process.env.BERMAN_CHROMIUM, args: ['--no-sandbox'] });
const errors = [];
const shots = process.env.BERMAN_SHOTS || '/tmp';
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 860 }, serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
  await context.exposeBinding('__sharedRpc', (_source, operation, args) => rpc(operation, args));
  await context.route('**/*', route => { const u = route.request().url(); if (u.startsWith(url) || u.startsWith('data:')) return route.continue(); return route.abort(); });
  const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForFunction(() => window.t && window.t.loaded);
  const noScroll = async label => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 1, label + ': גלילה לצדדים ' + over);
  };
  const rows = id => page.evaluate(id => window.t.rows(id), id);
  const hiddenRows = id => page.evaluate(id => window.t.hiddenRows(id), id);
  const card = id => page.locator('#app details[data-rc-card="ret:' + id + '"]');
  // כמו במקרה: הנייר נספר מול ההחזרה מ-3.12 (open — חסר בה זיכוי), ושתי הקודמות עוד ממתינות לתעודת זיכוי (credit)
  assert.deepEqual(await page.evaluate(() => window.t.states()), ['ret_0312:open', 'ret_0212:credit', 'ret_3011:credit', 'ret_1011:open']);

  // ===== 0. מיד אחרי הצילום: הכרטיס של הנייר אומר מה הנייר זיכה, ורק אחר כך מה חסר =====
  await page.evaluate(() => window.t.intake('paper_290099836'));
  const shot = page.locator('#paperIntakeList > div');
  assert.equal(await shot.count(), 1);
  assert.match((await shot.innerText()).replace(/\s+/g, ' '), /נייר הזיכוי 99836 מ-3\.12 · 2 שורות · 4 יח׳ — נקרא, ויש פער מול ההחזרה תעודת הזיכוי של ההחזרה מ-3\.12 הנייר זיכה: ברמן אסלי 5 פיתות ×3, פיתות עננים 8 ×1 חסר זיכוי על ברמן אסלי 5 פיתות ×1, פיתות כוסמין 10 בשקית ×6 מההחזרה של 3\.12 — לבקש זיכוי מהנהג/);
  const creditedLine = shot.locator('[data-paper-credited]');
  assert.equal(await creditedLine.count(), 1);
  assert.equal(await creditedLine.isVisible(), true);
  assert.equal((await creditedLine.innerText()).trim(), 'הנייר זיכה: ברמן אסלי 5 פיתות ×3, פיתות עננים 8 ×1');
  const lineBox = await creditedLine.boundingBox(), gapBox = await shot.getByText('חסר זיכוי על').boundingBox();
  assert.ok(lineBox && lineBox.height > 8 && lineBox.x >= 0 && lineBox.x + lineBox.width <= 390, 'השורה בתוך המסך: ' + JSON.stringify(lineBox));
  assert.ok(gapBox && lineBox.y + lineBox.height <= gapBox.y + 1, 'מה שזוכה — מעל מה שחסר');
  await noScroll('כרטיס הצילום');
  await shot.screenshot({ path: shots + '/berman-v180-intake.png' });

  await page.evaluate(() => window.t.history());

  // ===== 1. ההחזרה מ-3.12: פותחים את הכרטיס — ושלוש השורות על המסך, בלי שום לחיצה נוספת =====
  const c = card('ret_0312');
  assert.deepEqual(await rows('ret_0312'), [], 'כרטיס סגור — שום שורה');
  await c.locator('summary').first().click();
  const text = (await c.innerText()).replace(/\s+/g, ' ');
  assert.match(text, /חסר זיכוי על 7 יח׳/);
  assert.match(text, /הוחזרו · זוכו 11 · 4/);
  assert.deepEqual(await rows('ret_0312'), ['ברמן אסלי 5 פיתות 4 3 חסר 1', 'פיתות כוסמין 10 בשקית 6 0 חסר 6 — לא בנייר הזיכוי', 'פיתות עננים 8 1 1 זוכה במלואו']);
  assert.equal(await hiddenRows('ret_0312'), 0, 'אין שורה שמחכה ללחיצה');
  assert.equal(await c.locator('details.ret-fold').count(), 0, 'שום דבר מקופל בכרטיס');
  assert.doesNotMatch(text, /עוד מוצר אחד|הצג|הסתר/);
  // השורה של הפיתות עננים: נראית, בתוך רוחב המסך, עם "1" בעמודת "זוכו" ו"זוכה במלואו" מתחת לשם
  const clouds = c.locator('div.py-2.border-b', { hasText: 'פיתות עננים 8' });
  assert.equal(await clouds.count(), 1);
  await clouds.scrollIntoViewIfNeeded();
  assert.equal(await clouds.isVisible(), true);
  const box = await clouds.boundingBox();
  assert.ok(box && box.height > 20 && box.x >= 0 && box.x + box.width <= 390, 'השורה בתוך המסך: ' + JSON.stringify(box));
  assert.deepEqual(await clouds.locator('span.w-12').allInnerTexts(), ['1', '1'], 'הוחזרו 1 · זוכו 1');
  assert.equal(await clouds.getByText('זוכה במלואו').isVisible(), true);
  // מה שרואים בעמודת "זוכו" מסתכם למספר שבשורת הסיכום
  const credited = await c.locator('div.py-2.border-b span.w-12:last-child').allInnerTexts();
  assert.deepEqual(credited, ['3', '0', '1']);
  assert.equal(credited.reduce((a, x) => a + Number(x), 0), 4, 'זוכו 4 = 3 + 0 + 1');
  await noScroll('ההחזרה מ-3.12 פתוחה');
  await c.screenshot({ path: shots + '/berman-v180-return-0312.png' });

  // ===== 2. החזרה ארוכה: ארבעה מוצרים שזוכו במלואם — מקופלים כמו קודם, ונפתחים ב"הצג" =====
  const long = card('ret_1011');
  await long.locator('summary').first().click();
  assert.deepEqual(await rows('ret_1011'), ['חלומית ארוזה ברמן 7 0 חסר 7 — לא בנייר הזיכוי'], 'מה שחסר — מול העיניים');
  assert.equal(await hiddenRows('ret_1011'), 4);
  const fold = long.locator('details.ret-fold');
  assert.equal(await fold.count(), 1);
  assert.equal((await fold.locator('summary').innerText()).replace(/\s+/g, ' ').trim(), 'עוד 4 מוצרים — זוכו במלואם הצג');
  assert.deepEqual([await fold.locator('.ret-fold-show').isVisible(), await fold.locator('.ret-fold-hide').isVisible()], [true, false]);
  await fold.locator('summary').click();
  assert.deepEqual(await rows('ret_1011'), ['חלומית ארוזה ברמן 7 0 חסר 7 — לא בנייר הזיכוי', 'חלה מרובעת ברמן 1 1', 'חלה קלועה ברמן 2 2', 'לחם מקמח כוסמין E-FREE 3 3', "זוג לחמניות אצבע בש' 2 2"]);
  assert.deepEqual([await fold.locator('.ret-fold-show').isVisible(), await fold.locator('.ret-fold-hide').isVisible()], [false, true]);
  await noScroll('ההחזרה מ-10.11, הקיפול פתוח');
  await fold.locator('summary').click();
  assert.equal(await hiddenRows('ret_1011'), 4, '"הסתר" מחזיר');
  // הכרטיס של 3.12 נשאר כמו שהיה
  assert.equal((await rows('ret_0312')).length, 3);
  await page.screenshot({ path: shots + '/berman-v180-history.png', fullPage: true });

  assert.ok([...documents.keys()].every(k => !/\/(papers|returns|receipts)\//.test(k)), 'שום דבר לא נכתב לענן');
  assert.deepEqual(errors, []);
  console.log('✓ v180 בדפדפן: בכרטיס הצילום "הנייר זיכה: ברמן אסלי ×3, פיתות עננים ×1"; בכרטיס ההחזרה "פיתות עננים · 1 · 1 · זוכה במלואו" על המסך בלי לחיצה; ארבעה מוצרים שזוכו במלואם — מקופלים עד "הצג"; בלי גלילה לצדדים ובלי כתיבה לענן');
} finally {
  await browser.close();
  server.close();
}
