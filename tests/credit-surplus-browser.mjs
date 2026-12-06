// v182 — עודף זיכוי שאין מה לבדוק בו ואין מה לבקש עליו, בדפדפן אמיתי ברוחב טלפון (390). המקרה מ-6.12.2026, אחרי 181:
// הנייר 97836 (אסלי ×3, עננים ×1) זיכה את ההחזרות מ-30.11 (אסלי ×1) ומ-2.12 (אסלי ×1, עננים ×1) — אסלי אחד יותר ממה
// שהוחזר. הנייר נקרא נכון (הסיכום וה"ביקורת" שבתחתיתו תואמים), ועד 181 הכרטיס של 2.12 נשאר אדום: "⚠ עודף זיכוי 1 יח׳ …
// לבדוק שהנייר נקרא נכון", עם "דבר אחד לטיפול מול ברמן" במסך הניהול ובמסך הקליטה. הבדיקה שומרת על מה שבאמת על המסך:
// - מסך הניהול ומסך הקליטה: בלי "לטיפול מול ברמן" ובלי "לבדוק שהנייר נקרא נכון";
// - היסטוריית התעודות: בראש המסך "כל מה שהחזרת זוכה ✓" (עד 181, בכחול: "זוכו 1 יח׳ יותר ממה שהחזרת … בדוק את התעודה"),
//   ומ-183 מתחתיו "יתרה לטובתך: ברמן אסלי 5 פיתות ×1" (הפירוט ב-favor-balance-browser.mjs);
//   הכרטיס של 2.12 "זוכתה · עודף זיכוי 1 יח׳", בירוק, עם המשפט "… לטובתך, אין מה לבקש" כשהוא סגור;
//   כשפותחים אותו — המשפט מוסתר, והתיבה הירוקה אומרת מה קרה ("… ועוד 1 יח׳ … העודף לטובתך, אין מה לעשות."); בטבלה
//   "עודף 1 — לטובתך, אין מה לבקש"; אין תיבת "מה לעשות" ואין כפתורים של החזרה פתוחה;
// - במסנן "פתוחות" הכרטיס איננו (ההחזרה מ-5.12, שעוד ממתינה לנייר, ב"ממתינות");
// - מסך המאזן: התיבה הירוקה אומרת שיש עודף לטובתך (ב-182: "הכל מאוזן — אין מה לבקש מברמן. יש עודף זיכוי לטובתך"; מ-183:
//   "אין מה לבקש מברמן" ו"יתרה לטובתך: ברמן אסלי 5 פיתות ×1"), והפריט ב"לידיעה (1)", עם "למה?" ו"פרטים";
//   "פרטים" פותח את הנייר;
// - כרטיס הצילום במסך "ניירות מהנהג": "✓ … — תואם לנייר", והעודף כתוב מתחת;
// - בלי גלילה לצדדים, שום דבר לא נכתב לענן, ואין שגיאות דף.
// מה שבדיקת היחידה (credit-surplus-v182.test.mjs) בודקת ב-HTML — כאן בלחיצות אמיתיות ובמה שהדפדפן מצייר.
// כל הנתונים מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json), באותם מוצרים, כמויות, ימים ושעות כמו המקרה; מספרי
// הניירות מומצאים (99836 במקום 97836, 99880 במקום 97880). הגיבוי של המשתמש אינו במאגר.
// Run: TZ=Asia/Jerusalem node tests/credit-surplus-browser.mjs (Playwright + Chromium; BERMAN_CHROMIUM optional)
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
const ret = (id, date, time, rows, extra = {}) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T' + time + ':00'), sentTo: 'קבוצה בוואטסאפ', ...extra,
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty })) });
const rec = (date, time) => ({ id: 'rc_' + date, date, docDate: date, timestamp: Date.parse(date + 'T' + time + ':00'),
  items: [{ productId: 'code_101', code: '101', name: name('101'), barcode: '', qty: 10, noteQty: 10 }] });
// נייר זיכוי שנקרא נכון: בלוק הסיכום (unitsOk, linesOk) וה"ביקורת" (checkOk) תואמים לשורות. shot — מתי צולם
const credit = (number, rows, docDay, shot) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5),
  docDay, printedTime: null, headerText: 'ח.משלוח החזרה יבש', timestamp: Date.parse(shot),
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: name(code), qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { unitsOk: true, linesOk: true, checkOk: true, scanStatus: 'agreed' } });
// ההחזרות של השבוע, המשלוחים שנקלטו (ב-3.12 בשעה 07:47 — לפני שההחזרה של אותו יום נשלחה), ושני הניירות; ולפניהן
// החזרה מ-24.11 שאומתה ידנית — איתה הבאנר של מאזן הזיכויים מופיע בראש ההיסטוריה, כמו אצל בעל העסק
const RETS = [ret('ret_512', '2026-12-05', '18:31', [['101', 8], ['339', 3], ['242', 17]]),
  ret('ret_312', '2026-12-03', '08:05', [['238', 4], ['2387', 1], ['401', 6]]),
  ret('ret_212', '2026-12-02', '07:28', [['238', 1], ['2387', 1]]),
  ret('ret_3011', '2026-11-30', '07:59', [['238', 1]]),
  ret('ret_2411', '2026-11-24', '07:30', [['101', 2]], { credited: true })];
const RECS = [rec('2026-12-06', '07:20'), rec('2026-12-04', '07:07'), rec('2026-12-03', '07:47'), rec('2026-12-02', '07:19'), rec('2026-11-30', '07:58')];
const PAPERS = [credit('290099836', [['238', 3], ['2387', 1]], '2026-12-03', '2026-12-04T06:57:00'),
  credit('290099880', [['401', 6], ['238', 4], ['2387', 1]], '2026-12-04', '2026-12-06T06:53:00')];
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
products=testData.products;promos=testData.promos;receipts=${JSON.stringify(RECS)};returns=${JSON.stringify(RETS)};papers=${JSON.stringify(PAPERS)};
todayStr=()=> '2026-12-06';ledgerInvalidate();
window.fetch=async(url)=>{throw new Error('External network is forbidden in local replay: '+url)};
window.t={ view:v=>setView(v), now:()=>currentView,
  history:()=>{ receiptHistoryFilter='all'; setView('receiptsHistory'); },
  // מסך "ניירות מהנהג" עם הצילום של הנייר, כמו מיד אחרי קריאה שהצליחה
  intake:id=>{ paperIntake={ items:[{ captureId:'cap1', status:'saved', paperId:id }], allIn:true, busy:false }; setView('paperIntake'); },
  states:()=>returns.map(r=>r.id+':'+returnStateNow(r)),
  // מה שעל המסך בטבלת "הוחזרו / זוכו" של הכרטיס: רק שורות שהדפדפן באמת מצייר
  rows:id=>[...document.querySelectorAll('#app details[data-rc-card="ret:'+id+'"] div.py-2.border-b')].filter(e=>e.getClientRects().length&&e.checkVisibility())
    .map(e=>e.innerText.replace(/\\s+/g,' ').trim()),
  cards:()=>[...document.querySelectorAll('#app details[data-rc-card]')].map(e=>e.dataset.rcCard) };
setView('manage');window.t.loaded=true;
`;
const css = `.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.flex-1{flex:1}.flex-wrap{flex-wrap:wrap}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.justify-between{justify-content:space-between}.items-center{align-items:center}.gap-2{gap:.5rem}.fixed{position:fixed}.bottom-0{bottom:0}.inset-x-0{left:0;right:0}.w-full{width:100%}.w-12{width:3rem}.text-center{text-align:center}.text-left{text-align:left}body{margin:0;font:16px Arial}button,input{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}.p-4{padding:1rem}.px-4{padding-left:1rem;padding-right:1rem}.pb-4{padding-bottom:1rem}.py-1{padding-top:.25rem;padding-bottom:.25rem}.py-2{padding-top:.5rem;padding-bottom:.5rem}.text-\\[11px\\]{font-size:11px}.font-black{font-weight:900}`;
const pageHtml = html.replace(/<script\s+src="https:[^"]+"><\/script>/g, '').replace(/<link[^>]+(?:href="https:[^"]+"|rel="manifest")[^>]*>/g, '')
  .replace(/<script type="module">[\s\S]*?<\/script>/, () => '<script type="module">' + setup + moduleSource + replay + '</script>')
  .replace('</head>', '<style>' + css + '</style></head>');
const LOCAL = ['/shared-receiving.js', '/local-receiving.js', '/shared-return-events.js'];
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; worker-src 'none'");
  const u = req.url.split('?')[0];
  if (LOCAL.includes(u)) { res.setHeader('Content-Type', 'text/javascript'); res.end(fs.readFileSync(new URL('..' + u, import.meta.url))); }
  else if (u === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(pageHtml); }
  else { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true, executablePath: process.env.BERMAN_CHROMIUM, args: ['--no-sandbox'] });
const errors = [];
const shots = process.env.BERMAN_SHOTS || '/tmp';
const ASLI = name('238');
const SENTENCE = 'עודף זיכוי על ' + ASLI + ' ×1 בהחזרה מ-2.12 (החזרת 1, זוכו 2) — לטובתך, אין מה לבקש';
const OLD = /לבדוק שהנייר נקרא נכון|לטיפול מול ברמן/;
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
  const text = async loc => (await loc.innerText()).replace(/\s+/g, ' ').trim();
  const rows = id => page.evaluate(id => window.t.rows(id), id);
  const card = id => page.locator('#app details[data-rc-card="ret:' + id + '"]');
  // עד 181: ret_212:open (אדום). עכשיו רק ההחזרה מ-5.12 ממתינה לנייר שלה (credit); כל השאר זוכו
  assert.deepEqual(await page.evaluate(() => window.t.states()), ['ret_512:credit', 'ret_312:done', 'ret_212:done', 'ret_3011:done', 'ret_2411:done']);

  // ===== 1. מסך הניהול ומסך הקליטה: אין "דבר אחד לטיפול מול ברמן" =====
  for (const view of ['manage', 'receiving']) {
    await page.evaluate(v => window.t.view(v), view);
    assert.equal(await page.evaluate(() => window.t.now()), view);
    const banner = page.locator('#openIssuesBanner');
    assert.equal(await banner.count(), 1, view + ': המקום של ההתראה במסך');
    assert.equal((await banner.innerText()).trim(), '', view + ': ההתראה ריקה');
    assert.equal(await banner.locator('button').count(), 0);
    assert.doesNotMatch(await text(page.locator('body')), OLD, view);
    await noScroll(view);
  }

  // ===== 2. היסטוריית התעודות: הכרטיס של 2.12 סגור — "זוכתה · עודף זיכוי 1 יח׳", והמשפט מתחת לתאריך =====
  await page.evaluate(() => window.t.history());
  assert.deepEqual((await page.evaluate(() => window.t.cards())).filter(x => x.startsWith('ret:')), ['ret:ret_512', 'ret:ret_312', 'ret:ret_212', 'ret:ret_3011', 'ret:ret_2411']);
  // הבאנר של מאזן הזיכויים בראש המסך: עד 181 הכחול — "זוכו 1 יח׳ יותר ממה שהחזרת … בדוק את התעודה"
  const balance = page.getByText('כל מה שהחזרת זוכה ✓');
  assert.equal(await balance.count(), 1);
  assert.equal(await balance.isVisible(), true);
  // מ-183: העודף כתוב שם במפורש, מתחת לכותרת ("ברמן זיכתה יותר ממה שהחזרת" הוא ההסבר של היתרה, לא הבאנר הכחול)
  assert.equal(await text(page.locator('#returnsBalanceBanner')), 'כל מה שהחזרת זוכה ✓ יתרה לטובתך: ' + ASLI + ' ×1 ברמן זיכתה יותר ממה שהחזרת. אם יחסר זיכוי על אותו מוצר, זה יתקזז לבד.');
  assert.doesNotMatch(await text(page.locator('#app')), /זוכו \d+ יח׳ יותר ממה שהחזרת|בדוק את התעודה|טרם זיכה/);
  const c = card('ret_212');
  const head = c.locator('summary').first();
  assert.match(await text(head), /^תעודת חזרות \/ זיכוי זוכתה · עודף זיכוי 1 יח׳ 2\.12\.2026 · 07:28 /);
  assert.equal(await c.evaluate(e => e.open), false);
  const sentence = c.locator('.ret-when-closed');
  assert.equal(await sentence.count(), 1);
  assert.equal(await sentence.isVisible(), true, 'כרטיס סגור — המשפט על המסך');
  assert.equal(await text(sentence), SENTENCE);
  const sBox = await sentence.boundingBox();
  assert.ok(sBox && sBox.height > 8 && sBox.x >= 0 && sBox.x + sBox.width <= 390, 'המשפט בתוך המסך: ' + JSON.stringify(sBox));
  // הצבעים: כותרת ירוקה כמו של כל החזרה שזוכתה, והמשפט באפור עם סימן מידע — שום דבר אדום או כתום
  assert.match(await c.getAttribute('class'), /border-emerald-300/);
  assert.equal(await c.locator('summary .bg-emerald-500').count(), 1);
  assert.equal(await sentence.locator('.text-slate-500 i.fa-circle-info').count(), 1);
  assert.equal(await c.locator('[class*="rose-"], [class*="amber-"], .fa-triangle-exclamation, .fa-circle-exclamation').count(), 0, 'שום דבר אדום או כתום בכרטיס');
  assert.deepEqual(await rows('ret_212'), [], 'כרטיס סגור — שום שורה');
  assert.doesNotMatch(await text(page.locator('#app')), OLD);
  await noScroll('היסטוריה, הכרטיס סגור');
  await c.screenshot({ path: shots + '/berman-v182-return-0212-closed.png' });

  // ===== 3. פותחים את הכרטיס: המשפט מוסתר, והתיבה הירוקה אומרת מה קרה ושאין מה לעשות =====
  await head.click();
  assert.equal(await c.evaluate(e => e.open), true);
  assert.equal(await sentence.isVisible(), false, 'כרטיס פתוח — התיבה הירוקה אומרת את זה');
  const box = c.locator('.bg-emerald-50.border-emerald-200');
  assert.equal(await box.count(), 1);
  assert.equal(await box.isVisible(), true);
  assert.equal(await text(box), '✓ נייר הזיכוי 99836 מ-3.12 זיכה את כל מה שהוחזר, ועוד 1 יח׳ — ההחזרה זוכתה (בנייר אחד יחד עם ההחזרה מ-30.11). העודף לטובתך, אין מה לעשות.');
  const bBox = await box.boundingBox();
  assert.ok(bBox && bBox.x >= 0 && bBox.x + bBox.width <= 390, 'התיבה בתוך המסך: ' + JSON.stringify(bBox));
  const open = await text(c);
  assert.match(open, /הוחזרו · זוכו 2 · 3 עודף 1 /);
  assert.deepEqual(await rows('ret_212'), [ASLI + ' 1 2 עודף 1 — לטובתך, אין מה לבקש', 'פיתות עננים 8 1 1 זוכה במלואו']);
  assert.doesNotMatch(open, /(?<!אין )מה לעשות|לבדוק שהנייר נקרא נכון|צולם ומתאים/, 'אין תיבת "מה לעשות" (רק "אין מה לעשות")');
  assert.equal(await c.locator('[data-role="ret-unsend"], [data-role="ret-resend"]').count(), 0, 'בלי כפתורים של החזרה פתוחה');
  assert.equal(await c.locator('[class*="rose-"], [class*="amber-"]').count(), 0);
  await noScroll('הכרטיס של 2.12 פתוח');
  await c.screenshot({ path: shots + '/berman-v182-return-0212-open.png' });
  // ההחזרה מ-30.11, שזוכתה באותו נייר בדיוק במה שהוחזר — כמו עד 181
  const c30 = card('ret_3011');
  assert.match(await text(c30.locator('summary').first()), /^תעודת חזרות \/ זיכוי זוכתה — נייר 99836 30\.11\.2026 · 07:59 /);
  assert.equal(await c30.locator('.ret-when-closed').count(), 0);

  // ===== 4. המסננים, בלחיצה: לא ב"פתוחות"; ב"זוכו" — כן =====
  const filter = key => page.locator('#app button[data-role="rc-history-filter"][data-filter="' + key + '"]');
  const shown = async () => (await page.evaluate(() => window.t.cards())).filter(x => x.startsWith('ret:'));
  await filter('open').click();
  assert.deepEqual(await shown(), [], 'אין החזרה פתוחה');
  await filter('credit').click();
  assert.deepEqual(await shown(), ['ret:ret_512'], 'רק ההחזרה מ-5.12 ממתינה לנייר');
  await filter('done').click();
  assert.deepEqual(await shown(), ['ret:ret_312', 'ret:ret_212', 'ret:ret_3011', 'ret:ret_2411']);
  await filter('all').click();

  // ===== 5. מסך המאזן: התיבה הירוקה אומרת שיש עודף לטובתך, והפריט ב"לידיעה" =====
  await page.evaluate(() => window.t.view('ledger'));
  const ledger = await text(page.locator('#app'));
  // ב-182: "הכל מאוזן · אין מה לבקש מברמן. יש עודף זיכוי לטובתך — הפירוט ב'לידיעה' למטה." מ-183 — המוצר והכמות, ובלי "מאוזן"
  assert.match(ledger, /אין מה לבקש מברמן יתרה לטובתך: ברמן אסלי 5 פיתות ×1 ברמן זיכתה יותר ממה שהחזרת\. אם יחסר זיכוי על אותו מוצר, זה יתקזז לבד\. הפירוט ב"לידיעה" למטה\./);
  assert.doesNotMatch(ledger, /הכל מאוזן/);
  assert.doesNotMatch(ledger, /כל מה שחויב וזוכה תואם למה שנקלט והוחזר/);
  assert.doesNotMatch(ledger, OLD);
  const info = page.locator('#app details', { has: page.locator('summary', { hasText: 'לידיעה (1)' }) });
  assert.equal(await info.count(), 1);
  const item = info.getByText(SENTENCE);
  assert.equal(await item.isVisible(), false, '"לידיעה" מקופל עד שלוחצים');
  await info.locator('summary').first().click();
  assert.equal(await item.isVisible(), true);
  const iBox = await item.boundingBox();
  assert.ok(iBox && iBox.x >= 0 && iBox.x + iBox.width <= 390, 'הפריט בתוך המסך: ' + JSON.stringify(iBox));
  await noScroll('מסך המאזן, "לידיעה" פתוח');
  await page.screenshot({ path: shots + '/berman-v182-ledger.png', fullPage: true });
  // "פרטים" — הפעולה היחידה על הפריט — פותח את הנייר
  const details = info.locator('button[data-role="ledger-paper-open"]');
  assert.equal(await details.count(), 1);
  assert.equal((await details.innerText()).trim(), 'פרטים');
  await details.click();
  await page.waitForFunction(() => window.t.now() === 'paperReview');
  const review = await text(page.locator('#app'));
  assert.match(review, /בדיקת נייר/);
  assert.match(review, /290099836/);
  assert.deepEqual(await page.locator('#app input[data-role="review-qty"]').evaluateAll(els => els.map(e => e.value)), ['3', '1'], 'הנייר כמו שנקרא: אסלי ×3, עננים ×1');

  // ===== 6. כרטיס הצילום במסך "ניירות מהנהג": הנייר "תואם", והעודף כתוב מתחת =====
  await page.evaluate(() => window.t.intake('paper_290099836'));
  const shot = page.locator('#paperIntakeList > div');
  assert.equal(await shot.count(), 1);
  assert.equal(await text(shot), '✓ נייר הזיכוי 99836 מ-3.12 · 2 שורות · 4 יח׳ — תואם לנייר תעודת הזיכוי של ההחזרות מ-30.11 (1 יח׳) ומ-2.12 (3 יח׳) ' + SENTENCE + ' פרטים / שנה');
  assert.equal(await shot.getByText(SENTENCE).isVisible(), true);
  assert.equal(await shot.locator('[class*="rose-"]').count(), 0);
  await noScroll('כרטיס הצילום');
  await shot.screenshot({ path: shots + '/berman-v182-intake.png' });

  assert.ok([...documents.keys()].every(k => !/\/(papers|returns|receipts)\//.test(k)), 'שום דבר לא נכתב לענן');
  assert.deepEqual(errors, []);
  console.log('✓ v182 בדפדפן: עודף זיכוי בנייר שנקרא נכון — בלי "לטיפול מול ברמן" בניהול ובקליטה; הכרטיס של 2.12 "זוכתה · עודף זיכוי 1 יח׳" בירוק, והתיבה "העודף לטובתך, אין מה לעשות"; לא ב"פתוחות"; במאזן "אין מה לבקש מברמן · יתרה לטובתך" והפריט ב"לידיעה"; כרטיס הצילום "תואם לנייר"; בלי גלילה לצדדים ובלי כתיבה לענן');
} finally {
  await browser.close();
  server.close();
}
