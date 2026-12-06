// v183 — "יתרה לטובתך", בדפדפן אמיתי ברוחב טלפון (390). 6.12.2026, בעל העסק, אחרי 182: "במאזן למעלה אמור להיות רשום לי שאני
// במאזן חיובי של 1 פיתה חמשייה … זה כן אמור להיות רשום"; ושהיתרה לא תעבור לחודש הבא אחרי שהחודש נסגר מול החשבונית.
// המקרה: הנייר 97836 (אסלי ×3, עננים ×1) זיכה את ההחזרות מ-30.11 (אסלי ×1) ומ-2.12 (אסלי ×1, עננים ×1) — אסלי אחד יותר ממה
// שהוחזר, והנייר נקרא נכון (v182: "לידיעה"). הבדיקה שומרת על מה שבאמת על המסך:
// - היסטוריית התעודות: בבאנר הירוק שבראש המסך, מתחת ל"כל מה שהחזרת זוכה ✓" — "יתרה לטובתך: ברמן אסלי 5 פיתות ×1", ומה
//   שהיא אומרת; השורה על המסך, בתוכו, ומעל המרכזת החודשית;
// - מסך המאזן: "אין מה לבקש מברמן" ומתחתיו אותה שורה; במצב כהה הכותרת והשורה בהירות על הרקע הכהה;
// - כמה מוצרים (חמישה): שלושה בשמם ו"ועוד 2 מוצרים (2 יח׳)" — השורה נשברת, בלי גלילה לצדדים;
// - כשיש מה לטפל בו (החזרה מ-18.11 שלא זוכתה): הבאנר האדום, והשורה מתחתיו; במסך המאזן — רצועה מתחת לכרטיס, לפני "לידיעה";
// - סגירת חודש, בלחיצות (2.1.2027: המרכזת של דצמבר, "סגור את דצמבר מול החשבונית", אישור): השורה יורדת מהבאנר במקום —
//   הכרטיסים שעל המסך אינם מצוירים מחדש — והסגירה נכתבת ל-config/app; "פתח מחדש" מחזיר אותה;
// - בלי גלילה לצדדים, שום דבר לא נכתב לניירות, להחזרות ולקליטות, ואין שגיאות דף.
// מה שבדיקת היחידה (favor-balance-v183.test.mjs) בודקת ב-HTML — כאן בלחיצות אמיתיות ובמה שהדפדפן מצייר.
// כל הנתונים מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json), באותם מוצרים, כמויות, ימים ושעות כמו המקרה; מספרי
// הניירות מומצאים (99836 במקום 97836, 99880 במקום 97880). הגיבוי של המשתמש אינו במאגר.
// Run: TZ=Asia/Jerusalem node tests/favor-balance-browser.mjs (Playwright + Chromium; BERMAN_CHROMIUM optional)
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
// המקרה: ההחזרות של השבוע, המשלוחים שנקלטו, ושני הניירות; ולפניהן החזרה מ-24.11 שאומתה ידנית — איתה באנר מאזן
// הזיכויים ("כל מה שהחזרת זוכה ✓") מופיע בראש ההיסטוריה, כמו אצל בעל העסק
const OLD = ret('ret_2411', '2026-11-24', '07:30', [['101', 2]], { credited: true });
const RETS = [ret('ret_312', '2026-12-03', '08:05', [['238', 4], ['2387', 1], ['401', 6]]),
  ret('ret_212', '2026-12-02', '07:28', [['238', 1], ['2387', 1]]),
  ret('ret_3011', '2026-11-30', '07:59', [['238', 1]]), OLD];
const RECS = [rec('2026-12-06', '07:20'), rec('2026-12-04', '07:07'), rec('2026-12-03', '07:47'), rec('2026-12-02', '07:19'), rec('2026-11-30', '07:58')];
const PAPERS = [credit('290099836', [['238', 3], ['2387', 1]], '2026-12-03', '2026-12-04T06:57:00'),
  credit('290099880', [['401', 6], ['238', 4], ['2387', 1]], '2026-12-04', '2026-12-06T06:53:00')];
// חמישה מוצרים ביתרה: החזרה מ-2.12 של חמישה מוצרים שזוכו באחד יותר (לחם עננים — בשניים), ועוד שלוש שורות שזוכו בדיוק
// (בלי אחיד פרוס, שהוחזר גם ב-24.11 — כדי שהנייר יתאים להחזרה אחת)
const OVER = ['238', '2387', '349', '344', '401'], EXACT = [['100', 2], ['339', 3], ['242', 4]];
const MANY = { returns: [ret('ret_212', '2026-12-02', '07:28', OVER.map(c => [c, 1]).concat(EXACT)), OLD],
  papers: [credit('290099836', OVER.map(c => [c, c === '349' ? 3 : 2]).concat(EXACT), '2026-12-03', '2026-12-04T06:57:00')] };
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
const collection = (_db, ...path) => ({ collection: path.join('/') }), where = (field, op, value) => ({ field, op, value }), query = c => c;
const snapshot = value => ({exists:()=>value!==null,data:()=>structuredClone(value),metadata:{fromCache:false,hasPendingWrites:false}});
const getDoc = async path => snapshot(await window.__sharedRpc('read',{path}));
const getDocs = async () => ({ docs: [], metadata: { fromCache: false } });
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
let testToday='2026-12-06';todayStr=()=>testToday;ledgerInvalidate();
window.fetch=async(url)=>{throw new Error('External network is forbidden in local replay: '+url)};
window.t={ view:v=>setView(v), now:()=>currentView,
  history:()=>{ receiptHistoryFilter='all'; setView('receiptsHistory'); },
  // נתונים אחרים (החזרות, ניירות) או יום אחר — והמסך מצויר מחדש
  load:d=>{ if(d.returns) returns=d.returns; if(d.papers) papers=d.papers; if(d.today) testToday=d.today; ledgerInvalidate(); },
  closed:()=>ledgerClosedThrough,
  items:()=>currentLedger().items.map(i=>'['+i.state+'] '+ledgerItemText(i,currentLedger(),ledgerAllPapers(currentLedger())).text) };
setView('manage');window.t.loaded=true;
`;
const css = `.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.flex-1{flex:1}.flex-wrap{flex-wrap:wrap}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.justify-between{justify-content:space-between}.justify-center{justify-content:center}.items-center{align-items:center}.gap-2{gap:.5rem}.fixed{position:fixed}.bottom-0{bottom:0}.inset-x-0{left:0;right:0}.inset-0{top:0;right:0;bottom:0;left:0}.z-50{z-index:50}.bg-white{background:#fff}.w-full{width:100%}.w-12{width:3rem}.text-center{text-align:center}.text-left{text-align:left}body{margin:0;font:16px Arial}button,input{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}.p-4{padding:1rem}.px-4{padding-left:1rem;padding-right:1rem}.pb-4{padding-bottom:1rem}.py-1{padding-top:.25rem;padding-bottom:.25rem}.py-2{padding-top:.5rem;padding-bottom:.5rem}.text-\\[11px\\]{font-size:11px}.font-black{font-weight:900}`;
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
const ASLI = name('238'), ANANIM = name('2387'), BRIOCHE = name('349');
const LINE = 'יתרה לטובתך: ' + ASLI + ' ×1';
const NOTE = 'ברמן זיכתה יותר ממה שהחזרת. אם יחסר זיכוי על אותו מוצר, זה יתקזז לבד.';
const NO_FAVOR = 'כל מה שהחזרת זוכה ✓ אין יחידות פתוחות בזיכוי';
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
  // על המסך, כולו בתוך הרוחב שלו
  const inside = async (loc, label) => {
    assert.equal(await loc.count(), 1, label);
    assert.equal(await loc.isVisible(), true, label + ': על המסך');
    const b = await loc.boundingBox();
    assert.ok(b && b.height > 8 && b.x >= 0 && b.x + b.width <= 390, label + ': בתוך המסך ' + JSON.stringify(b));
    return b;
  };
  const banner = page.locator('#returnsBalanceBanner');
  const favor = scope => scope.locator('[data-favor-balance]');

  // ===== 1. היסטוריית התעודות: הבאנר הירוק, והיתרה מתחת ל"כל מה שהחזרת זוכה ✓" =====
  await page.evaluate(() => window.t.history());
  assert.equal(await banner.count(), 1, 'המקום של הבאנר במסך');
  assert.equal(await text(banner), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  assert.equal(await page.locator('#app [data-favor-balance]').count(), 1, 'השורה כתובה פעם אחת במסך');
  assert.equal(await text(favor(banner)), LINE);
  const lineBox = await inside(favor(banner), 'השורה בבאנר');
  const titleBox = await inside(banner.getByText('כל מה שהחזרת זוכה ✓'), 'כותרת הבאנר');
  const noteBox = await inside(banner.getByText(NOTE), 'מה שהיתרה אומרת');
  assert.ok(titleBox.y + titleBox.height <= lineBox.y + 1 && lineBox.y + lineBox.height <= noteBox.y + 1, 'כותרת, שורה, הסבר — בסדר הזה');
  const rangeBox = await page.getByText('מרכזת חודשית — מול חשבונית ברמן').boundingBox();
  assert.ok(noteBox.y + noteBox.height <= rangeBox.y, 'הבאנר מעל המרכזת החודשית');
  assert.doesNotMatch(await text(page.locator('#app')), /אין יחידות פתוחות בזיכוי|בדוק את התעודה|טרם זיכה/);
  await noScroll('היסטוריה');
  await banner.screenshot({ path: shots + '/berman-v183-history-banner.png' });

  // ===== 2. מסך המאזן: "אין מה לבקש מברמן" ואותה שורה; במצב כהה — בהירה על הרקע הכהה =====
  await page.evaluate(() => window.t.view('ledger'));
  const top = page.locator('#app [data-ledger-top]');
  assert.equal(await text(top), 'אין מה לבקש מברמן ' + LINE + ' ' + NOTE + ' הפירוט ב"לידיעה" למטה.');
  assert.equal(await text(favor(top)), LINE);
  await inside(favor(top), 'השורה במסך המאזן');
  const ledger = await text(page.locator('#app'));
  assert.doesNotMatch(ledger, /הכל מאוזן|תואם למה שנקלט והוחזר|יש עודף זיכוי לטובתך/, 'המאזן לטובת החנות — לא "מאוזן"');
  assert.match(ledger, /לידיעה \(1\)/);
  const colors = () => page.evaluate(() => { const box = document.querySelector('#app [data-ledger-top]'), css = e => getComputedStyle(e);
    return { box: css(box).backgroundColor, title: css(box.firstElementChild).color, line: css(box.querySelector('[data-favor-balance]')).color }; });
  await page.evaluate(() => document.documentElement.classList.add('dark'));
  assert.deepEqual(await colors(), { box: 'rgb(18, 59, 50)', title: 'rgb(110, 231, 183)', line: 'rgb(110, 231, 183)' }, 'מצב כהה: כותרת ושורה בהירות על הרקע הכהה');
  await page.evaluate(() => document.documentElement.classList.remove('dark'));
  await noScroll('מסך המאזן');
  await top.screenshot({ path: shots + '/berman-v183-ledger-top.png' });

  // ===== 3. חמישה מוצרים ביתרה: שלושה בשמם ו"ועוד 2 מוצרים" — השורה נשברת בתוך המסך =====
  await page.evaluate(d => { window.t.load(d); window.t.history(); }, MANY);
  const MANY_LINE = 'יתרה לטובתך: ' + ASLI + ' ×1, ' + ANANIM + ' ×1, ' + BRIOCHE + ' ×2 ועוד 2 מוצרים (2 יח׳)';
  assert.equal(await text(favor(banner)), MANY_LINE);
  const manyBox = await inside(favor(banner), 'שורה ארוכה בבאנר');
  assert.ok(manyBox.height > lineBox.height * 1.5, 'השורה הארוכה נשברת לכמה שורות: ' + manyBox.height + ' מול ' + lineBox.height);
  await noScroll('היסטוריה, חמישה מוצרים');
  await page.evaluate(() => window.t.view('ledger'));
  assert.equal(await text(favor(top)), MANY_LINE);
  await inside(favor(top), 'שורה ארוכה במסך המאזן');
  assert.match(await text(page.locator('#app')), /לידיעה \(5\)/);
  await noScroll('מסך המאזן, חמישה מוצרים');

  // ===== 4. כשיש מה לטפל בו: הבאנר האדום והשורה מתחתיו; במסך המאזן — רצועה מתחת לכרטיס =====
  const LATE = ret('ret_1811', '2026-11-18', '19:30', [['349', 2]]); // החזרה ישנה שלא הגיעה לה תעודת זיכוי
  await page.evaluate(d => { window.t.load(d); window.t.history(); }, { returns: RETS.concat([LATE]), papers: PAPERS });
  assert.equal(await text(banner), 'חסר זיכוי על 2 יח׳ בתעודה אחת יחידות שהחזרת והספק טרם זיכה — לבקש זיכוי מהנהג; הפירוט בכרטיס ההחזרה ' + LINE);
  const shortBox = await inside(banner.getByText('חסר זיכוי על 2 יח׳ בתעודה אחת'), 'מה שלטיפול');
  const underBox = await inside(favor(banner), 'השורה מתחת למה שלטיפול');
  assert.ok(shortBox.y + shortBox.height <= underBox.y + 1, 'קודם מה שלטיפול, ואחריו היתרה');
  await noScroll('היסטוריה, עם חוסר');
  await page.evaluate(() => window.t.view('ledger'));
  assert.equal(await text(top), LINE + ' הפירוט ב"לידיעה" למטה.');
  const problem = page.locator('#app').getByText('חסר זיכוי על ההחזרה מ-18.11', { exact: false }).first();
  const pBox = await problem.boundingBox(), sBox = await inside(top, 'הרצועה'), iBox = await page.locator('#app summary', { hasText: 'לידיעה (1)' }).boundingBox();
  assert.ok(pBox.y < sBox.y && sBox.y + sBox.height <= iBox.y + 1, 'הכרטיס שלטיפול, הרצועה, ואז "לידיעה"');
  assert.doesNotMatch(await text(page.locator('#app')), /אין מה לבקש מברמן|הכל מאוזן/);
  await noScroll('מסך המאזן, עם חוסר');

  // ===== 5. סגירת חודש, בלחיצות: 2.1.2027, המרכזת של דצמבר — "סגור את דצמבר מול החשבונית" =====
  await page.evaluate(d => { window.t.load(d); window.t.history(); }, { returns: RETS, papers: PAPERS, today: '2027-01-02' });
  assert.equal(await text(banner), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  // סימן על הכרטיס של 2.12: אם המסך יצויר מחדש, הוא ייעלם
  await page.evaluate(() => { document.querySelector('#app details[data-rc-card="ret:ret_212"]').dataset.keep = 'yes'; });
  await page.fill('#rcFrom', '2026-12-01');
  await page.fill('#rcTo', '2026-12-31');
  await page.locator('#app button[data-role="rc-calc"]').click();
  const close = page.locator('#rcRangeResult button[data-role="rc-month-close"]');
  await close.waitFor();
  assert.match(await text(close), /^סגור את דצמבר 2026 מול החשבונית$/);
  await close.click();
  const okBtn = page.locator('#confirmOk');
  await okBtn.waitFor();
  assert.match(await text(page.locator('#confirmMsg')), /^המאזן ימשיך מ-1\.1\.2027\. ניירות ופריטים עד 31\.12\.2026 ייצאו ממנו/);
  assert.equal(await text(banner), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE, 'עד האישור — כלום');
  await okBtn.click();
  await page.waitForFunction(() => window.t.closed() === '2026-12-31');
  await page.locator('#rcRangeResult button[data-role="rc-month-reopen"]').waitFor();
  assert.equal(await text(banner), NO_FAVOR, 'היתרה ירדה מהבאנר, במקום');
  assert.equal(await page.locator('#app [data-favor-balance]').count(), 0);
  assert.equal(await page.evaluate(() => document.querySelector('#app details[data-rc-card="ret:ret_212"]').dataset.keep), 'yes', 'הכרטיסים שעל המסך לא צוירו מחדש');
  const cfgKey = [...documents.keys()].find(k => /\/config\/app$/.test(k));
  assert.ok(cfgKey, 'הסגירה נכתבה ל-config/app: ' + [...documents.keys()].join(', '));
  assert.equal(documents.get(cfgKey).ledgerClosedThrough, '2026-12-31');
  await noScroll('היסטוריה, אחרי סגירת דצמבר');
  // מסך המאזן אחרי הסגירה: מתחיל ב-1.1, מאוזן, בלי יתרה
  await page.evaluate(() => window.t.view('ledger'));
  assert.match(await text(page.locator('#app')), /מ-1\.1 · עד 31\.12 נסגר מול החשבונית הכל מאוזן כל מה שחויב וזוכה תואם למה שנקלט והוחזר\./);
  assert.equal(await page.locator('#app [data-favor-balance]').count(), 0);
  // "פתח מחדש" — דצמבר שוב במאזן, והיתרה חוזרת לבאנר (גם זה במקום)
  await page.evaluate(() => window.t.history());
  assert.equal(await text(banner), NO_FAVOR);
  await page.fill('#rcFrom', '2026-12-01');
  await page.fill('#rcTo', '2026-12-31');
  await page.locator('#app button[data-role="rc-calc"]').click();
  const reopen = page.locator('#rcRangeResult button[data-role="rc-month-reopen"]');
  await reopen.waitFor();
  await reopen.click();
  await okBtn.waitFor();
  await okBtn.click();
  await page.waitForFunction(() => window.t.closed() === '');
  await close.waitFor();
  assert.equal(await text(banner), 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE);
  await inside(favor(banner), 'השורה חזרה');

  assert.ok([...documents.keys()].every(k => !/\/(papers|returns|receipts)\//.test(k)), 'שום דבר לא נכתב לניירות, להחזרות ולקליטות: ' + [...documents.keys()].join(', '));
  assert.deepEqual(errors, []);
  console.log('✓ v183 בדפדפן: "יתרה לטובתך: ברמן אסלי 5 פיתות ×1" בבאנר שבראש ההיסטוריה ובראש מסך המאזן ("אין מה לבקש מברמן"), קריאה גם במצב כהה; חמישה מוצרים — שלושה בשמם ו"ועוד 2 מוצרים", בלי גלילה לצדדים; עם חוסר — מתחת לבאנר האדום, ובמאזן ברצועה מתחת לכרטיס; סגירת דצמבר בלחיצות מורידה אותה במקום, ו"פתח מחדש" מחזיר אותה');
} finally {
  await browser.close();
  server.close();
}
