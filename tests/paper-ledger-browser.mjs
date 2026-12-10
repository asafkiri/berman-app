// v125 — מסך "מאזן מול ברמן" ומסך הצילום בדפדפן אמיתי, על הנתונים של 4–5.10.2026.
// הבדיקה שומרת על:
// - המאזן נטען בלי שגיאות דף, עם 141 ו-142: רק "חויבת פעמיים" על לחמניות 10 בשקית. v130: התיקון על לחם אחיד
//   מזוהה לבד ומוצג "לידיעה" — בלי כפתור "כן, זה תיקון", ושום דבר לא נכתב לענן.
// - הפס של הניירות מופיע בקליטה ונעלם במסך המאזן; מסך הצילום נפתח עם שני שדות הקובץ (מצלמה וגלריה).
// - צילום שמתנגש עם נייר שמור באותו מספר: שאלה במאזן; "מחק את הצילום החדש" לא נוגע בשמור.
// - בדיקת נייר שבענן: המספר לא נערך; בלי גלילה לצדדים ברוחב טלפון.
// - כרטיסי התעודות של 4.10 ו-5.10 מראים "במאזן".
// Run: node tests/paper-ledger-browser.mjs (Playwright + Chromium; BERMAN_CHROMIUM optional)
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { html, moduleSource, fixture } from './receipt-scan-harness.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const L = JSON.parse(fs.readFileSync(new URL('./ledger-2026-10.json', import.meta.url), 'utf8'));
const data = { ...fixture(), products: L.products };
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
const serverTimestamp=()=>({__serverTimestamp:true}); // v179: אישור המחיקה נושא את שעת השרת
const writeBatch=()=>{const writes=[];return{set:(path,value)=>writes.push([path,value]),update:(path,value)=>writes.push([path,value]),delete:path=>writes.push([path,null,'delete']),commit:()=>window.__sharedRpc('batch',{writes})};};
const setDoc=(path,value)=>window.__sharedRpc('batch',{writes:[[path,value]]});
const deleteDoc=path=>window.__sharedRpc('batch',{writes:[[path,null,'delete']]});
`;
const replay = `
const testData = ${JSON.stringify(data)};
const L = ${JSON.stringify({ receipts: L.receipts, returns: L.returns, papers: [L.papers.p141, L.papers.p142] })};
products=testData.products;promos=testData.promos;receipts=L.receipts;returns=L.returns;papers=L.papers;
todayStr=()=> '2026-10-05';ledgerInvalidate();
window.fetch=async(url)=>{throw new Error('External network is forbidden in local replay: '+url)};
window.t={ view:()=>currentView, go:v=>setView(v), count:()=>currentLedger().count, ledger:()=>{ ledgerInvalidate(); setView('ledger'); }, review:id=>openPaperReview(id), history:()=>{ receiptHistoryFilter='all'; setView('receiptsHistory'); }, kinds:()=>currentLedger().items.filter(i=>i.state==='problem'||i.state==='question').map(i=>i.kind+':'+i.key),
  addPaper:p=>{ papers=papers.concat([p]); ledgerInvalidate(); }, intake:items=>{ openPaperIntake({}); paperIntake.items=items; setView('paperIntake'); } };
setView('receiving');window.t.loaded=true;
`;
const css = `.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.flex-1{flex:1}.flex-wrap{flex-wrap:wrap}.min-w-0{min-width:0}.gap-2{gap:.5rem}.fixed{position:fixed}.bottom-0{bottom:0}.inset-x-0{left:0;right:0}.w-full{width:100%}body{margin:0;font:16px Arial}button,input{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}`;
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
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 860 }, serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
  await context.exposeBinding('__sharedRpc', (_source, operation, args) => rpc(operation, args));
  await context.route('**/*', route => { const u = route.request().url(); if (u.startsWith(url) || u.startsWith('data:')) return route.continue(); return route.abort(); });
  const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForFunction(() => window.t && window.t.loaded);
  // הפס — v126: המקום האחד לכל נייר, באותו מקום בכל מסך (גם בקליטה)
  // v129: בפס רק המצלמה; מה שפתוח — משפט לכל דבר במסך הקליטה
  assert.match(await page.locator('#ledgerBar').innerText(), /צלם נייר מהנהג/);
  assert.doesNotMatch(await page.locator('#ledgerBar').innerText(), /מאזן/);
  const home = await page.locator('#app').innerText();
  assert.match(home, /דבר אחד לטיפול מול ברמן[\s\S]*חויבת פעמיים על לחמניות 10 בשקית ×2/);
  assert.doesNotMatch(home, /תעודות עם הפרש פתוח/);
  assert.equal(await page.locator('#app input[type="file"]').count(), 0, 'במסך עצמו אין מצלמה');
  await page.evaluate(() => window.t.go('returns'));
  assert.doesNotMatch(await page.locator('#ledgerBar').innerText(), /מאזן/);
  await page.evaluate(() => window.t.go('receiving'));
  await page.locator('#app [data-role="ledger-open"]', { hasText: 'חויבת פעמיים' }).click();
  assert.equal(await page.evaluate(() => window.t.view()), 'ledger');
  assert.match(await page.locator('#ledgerBar').innerText(), /צלם נייר מהנהג/, 'גם במסך המאזן — אותו כפתור');
  assert.doesNotMatch(await page.locator('#ledgerBar').innerText(), /מאזן:/, 'בלי כפתור המאזן במסך המאזן עצמו');
  const text = await page.locator('#app').innerText();
  assert.match(text, /חויבת פעמיים על לחמניות 10 בשקית ×2 — לבקש זיכוי מהנהג/);
  assert.match(await page.locator('#app').evaluate(el => el.textContent), /תיקון של ברמן בנייר החיוב 95141 מ-4\.10 09:03: לחם אחיד ברמן ×13 — מבטל זיכוי שניתן על לחם אחיד ברמן במקום אחיד פרוס ברמן\. התקזז, אין מה לבקש/);
  assert.deepEqual(await page.evaluate(() => window.t.kinds()), ['chargedTwice:code_1231']);
  assert.equal(await page.evaluate(() => window.t.count()), 1);
  assert.equal(await page.locator('#app [data-role="ledger-declare-correction"]').count(), 0, 'בלי "כן, זה תיקון"');
  assert.ok([...documents.keys()].every(k => !/\/papers\//.test(k)), 'שום תשובה לא נכתבה לענן');
  // מסך הצילום: הכפתור בפס פותח את המצלמה של האפליקציה, והצילום נכנס למסך הניירות
  assert.equal(await page.locator('#paperCamGlobal').getAttribute('capture'), 'environment');
  assert.equal(await page.locator('#paperGalGlobal').getAttribute('multiple'), '');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#ledgerBar [data-role="paper-photo"]').click()]);
  await chooser.setFiles({ name: 'paper.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="500"><rect width="300" height="500" fill="white"/><path d="M20 60h260M20 120h200" stroke="black" stroke-width="6"/></svg>') });
  await page.waitForFunction(() => window.t.view() === 'paperIntake' && document.querySelector('#paperIntakeList > div'));
  assert.equal(await page.locator('#app input[type="file"]').count(), 0);
  // צילום חדש שמתנגש עם נייר שמור באותו מספר — שאלה במאזן, ו"מחק את הצילום החדש" משאיר את השמור
  await page.evaluate(p142 => { localStorage.setItem('bm_paper_results_v1', JSON.stringify({ capC: { captureId: 'capC', hash: 'hC', at: 1,
    paper: { ...p142, captureId: 'capC', rows: [p142.rows[0]] }, conflict: { id: p142.id, at: 1 } } })); window.t.ledger(); }, L.papers.p142);
  assert.match(await page.locator('#app').innerText(), /נקרא אחרת מהנייר עם אותו מספר שכבר שמור/);
  await page.locator('#app [data-role="paper-conflict-drop"]').click();
  await page.waitForFunction(() => !document.querySelector('#app [data-role="paper-conflict-drop"]'));
  assert.ok([...documents.keys()].every(k => !k.includes('/trash/')), 'השמור לא נמחק ולא עבר לסל');
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('bm_paper_results_v1'))).capC.discarded, true);
  // בדיקת נייר שבענן: בלי שדה מספר לעריכה, עם סוג מסומן
  await page.evaluate(() => window.t.review('paper_290095142'));
  assert.equal(await page.evaluate(() => window.t.view()), 'paperReview');
  assert.equal(await page.locator('#reviewNumber').count(), 0, 'מספר של נייר שבענן לא נערך');
  assert.match(await page.locator('#app').innerText(), /בדיקת נייר[\s\S]*290095142/);
  // אין גלילה לצדדים ברוחב טלפון
  for (const view of ['paperReview', 'ledger']) {
    if (view === 'ledger') await page.evaluate(() => window.t.ledger());
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 1, view + ': גלילה לצדדים ' + over);
  }
  // כרטיסי התעודות
  await page.evaluate(() => window.t.history());
  const hist = await page.locator('#app').evaluate(el => el.textContent); // הכרטיסים מקופלים (details)
  assert.ok((hist.match(/במאזן: \d+ לטיפול|מוסבר במאזן/g) || []).length >= 2, 'שורת המאזן בכרטיסי 4.10 ו-5.10');
  // v127: הניירות עצמם — כרטיסים בהיסטוריה, והסטטוס מהמאזן. v144: נייר הזיכוי 142 — בתוך כרטיס ההחזרה של 4.10
  assert.doesNotMatch(hist, /נייר זיכוי מהנהג/); assert.match(hist, /נייר חיוב מהנהג/);
  assert.match(hist, /תקינה — ניירות 95141, 95142/);
  const retCard = page.locator('#app details[data-rc-card^="ret:"]', { hasText: 'נייר הזיכוי 95142' });
  assert.equal(await retCard.count(), 1, 'הנייר בתוך כרטיס ההחזרה');
  await retCard.locator('summary').first().click();
  assert.ok(await retCard.locator('[data-role="paper-open"][data-id="paper_290095142"]').isVisible(), '"פתח" על הנייר, בתוך הכרטיס');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(over <= 1, 'היסטוריה: גלילה לצדדים ' + over);
  // v131: "לאיזו החזרה?" על כרטיס הנייר אחרי הצילום — בלי גלילה לצדדים ברוחב טלפון
  await page.evaluate(() => {
    window.t.addPaper({ schema: 1, rev: 1, state: 'accepted', timestamp: 1, id: 'paper_amb', kind: 'credit', number: '290094992', docDay: '2026-10-02',
      rows: [{ line: 1, itemCode: '2381', barcode: null, description: '', qty: 1, productId: 'code_2381' }] });
    window.t.intake([{ captureId: 'capA', status: 'saved', paperId: 'paper_amb' }]);
  });
  assert.ok(await page.locator('#app [data-role="ledger-attach"]').count() >= 3, 'כפתורי הבחירה על הכרטיס');
  assert.match(await page.locator('#app').innerText(), /לאיזו החזרה הוא שייך\? בחר כאן/);
  const overCard = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overCard <= 1, 'כרטיס הנייר: גלילה לצדדים ' + overCard);
  await page.screenshot({ path: '/tmp/berman-v131-attach-card.png', fullPage: false });
  // v142: נייר שהתאריך שלו לא נקרא היטב — נספר על יום הצילום, וההערה גלויה בכרטיס ובבדיקת הנייר, בלי גלילה לצדדים
  const dateNote = 'תאריך התעודה לא נקרא בוודאות — נקבע תאריך הקליטה; אפשר לשנות';
  await page.evaluate(() => {
    window.t.addPaper({ schema: 1, rev: 1, state: 'accepted', timestamp: 2, id: 'paper_day', kind: 'charge', number: '290094993', docDay: '2026-10-05',
      docDayDefault: { reason: 'disputed', printed: '15/11/2026', day: '2026-10-05', from: 'capture' }, anchors: { units: 1, lines: 1, check: null, source: 'printed' },
      rows: [{ line: 1, itemCode: '2381', barcode: null, description: '', qty: 1, productId: 'code_2381' }] });
    window.t.intake([{ captureId: 'capD', status: 'saved', paperId: 'paper_day' }]);
  });
  assert.match(await page.locator('#app').innerText(), new RegExp(dateNote + ' \\(נקרא: 15/11/2026\\)'));
  const overDay = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overDay <= 1, 'הערת התאריך בכרטיס: גלילה לצדדים ' + overDay);
  await page.evaluate(() => window.t.review('paper_day'));
  assert.match(await page.locator('#app').innerText(), new RegExp(dateNote));
  assert.equal(await page.locator('#reviewDay').inputValue(), '2026-10-05');
  const overReview = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overReview <= 1, 'הערת התאריך בבדיקת הנייר: גלילה לצדדים ' + overReview);
  // v142 (סבב 3): "התאריך נכון" ליד ההערה — נראה, נלחץ, והאישור מחליף את ההערה; בלי גלילה לצדדים
  const confirmDay = page.locator('[data-role="review-day-confirm"]');
  assert.ok(await confirmDay.isVisible(), 'כפתור "התאריך נכון"');
  await confirmDay.click();
  assert.match(await page.locator('#app').innerText(), /אישרת את התאריך/);
  assert.equal(await page.locator('[data-role="review-day-confirm"]').count(), 0);
  const overConfirm = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overConfirm <= 1, 'אחרי "התאריך נכון": גלילה לצדדים ' + overConfirm);
  assert.deepEqual(errors, []);
  console.log('✓ מאזן מול ברמן בדפדפן: דבר אחד לטיפול, התיקון זוהה לבד; מסך הצילום וכרטיסי התעודות');
} finally {
  await browser.close();
  server.close();
}
