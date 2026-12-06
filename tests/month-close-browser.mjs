// v184 — סגירת חודש מול החשבונית אינה משנה לאיזו תעודה נייר שייך, בדפדפן אמיתי ברוחב טלפון (390), בלחיצות.
// 6.12.2026, נמצא על הגיבוי של בעל העסק בזמן העבודה על 183: "סגור את נובמבר מול החשבונית" שלח את נייר הזיכוי 97836 מ-3.12
// להחזרה מ-28.11 — שכבר זוכתה — והוציא אותו מהמאזן: ההחזרה מ-2.12 נכתבה "ממתינה לתעודת זיכוי", "יתרה לטובתך" ירדה, ההחזרה
// מ-30.11 חזרה ל"ממתינה", והמרכזת של נובמבר ושל דצמבר השתנתה. הבדיקה שומרת על מה שבאמת על המסך, לפני הסגירה ואחריה:
// - היסטוריית התעודות: הבאנר שבראש המסך עם "יתרה לטובתך: ברמן אסלי 5 פיתות ×1", והכותרת של כל כרטיס החזרה;
// - המרכזת החודשית של נובמבר ושל דצמבר (מה שהיא כותבת, חוץ מהתיבה של הסגירה עצמה);
// - הסגירה בלחיצות: המרכזת של נובמבר, "סגור את נובמבר 2026 מול החשבונית" — בלי "פריטים פתוחים ייצאו" — ואישור; הסגירה
//   נכתבת ל-config/app, והבאנר שעל המסך נשאר כמו שהיה;
// - אחרי הסגירה, במסך שמצויר מחדש: אותו באנר, אותן כותרות בכרטיסים של דצמבר, והכרטיסים של נובמבר עדיין "זוכתה";
//   מסך המאזן מתחיל ב-1.12 — "אין מה לבקש מברמן" ואותה שורה של היתרה; המרכזות זהות;
// - "פתח מחדש" בלחיצות — הכול כמו לפני הסגירה;
// - בלי גלילה לצדדים, שום דבר לא נכתב לניירות, להחזרות ולקליטות, ואין שגיאות דף.
// מה שבדיקת היחידה (month-close-attach-v184.test.mjs) בודקת בחישוב — כאן בלחיצות אמיתיות ובמה שהדפדפן מצייר.
// כל הנתונים מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json), באותם מוצרים, כמויות, ימים ושעות כמו המקרה; מספרי
// הניירות מומצאים (99623 במקום 97623, 99696 במקום 97696, 99836 במקום 97836, 99880 במקום 97880). הגיבוי של המשתמש אינו במאגר.
// Run: TZ=Asia/Jerusalem node tests/month-close-browser.mjs (Playwright + Chromium; BERMAN_CHROMIUM optional)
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
// המקרה. נובמבר: ההחזרה מ-28.11 (נשלחה בערב) זוכתה בנייר 99623 מ-29.11 — חוץ משורה אחת (לחמניות מזונות ×1), שזוכתה בנייר
// 99696 מ-1.12; ההחזרה מ-30.11 (אסלי ×1) לא זוכתה עד סוף החודש. דצמבר: ההחזרה מ-2.12 (אסלי ×1, עננים ×1); הנייר 99836
// מ-3.12 (אסלי ×3, עננים ×1) זיכה אותה, את ההחזרה מ-30.11, ועוד אסלי אחד מיותר; ההחזרה מ-3.12 זוכתה בנייר 99880 מ-4.12;
// זו מ-5.12 עוד ממתינה לנייר שלה. ולפניהן החזרה מ-24.11 שאומתה ידנית — איתה באנר מאזן הזיכויים ("כל מה שהחזרת זוכה ✓")
// מופיע בראש ההיסטוריה, כמו אצל בעל העסק.
const FULL2811 = [['238', 4], ['2387', 3], ['401', 2]];
const RETS = [ret('ret_512', '2026-12-05', '18:31', [['101', 8], ['339', 3], ['242', 17]]),
  ret('ret_312', '2026-12-03', '08:05', [['238', 4], ['2387', 1], ['401', 6]]),
  ret('ret_212', '2026-12-02', '07:28', [['238', 1], ['2387', 1]]),
  ret('ret_3011', '2026-11-30', '07:59', [['238', 1]]),
  ret('ret_2811', '2026-11-28', '20:14', FULL2811.concat([['1244', 1]])),
  ret('ret_2411', '2026-11-24', '07:30', [['100', 2]], { credited: true })];
const RECS = [rec('2026-12-06', '07:20'), rec('2026-12-04', '07:07'), rec('2026-12-03', '07:47'), rec('2026-12-02', '07:19'), rec('2026-12-01', '07:10'), rec('2026-11-30', '07:58'), rec('2026-11-29', '07:28')];
const PAPERS = [credit('290099623', FULL2811, '2026-11-29', '2026-11-30T07:11:00'),
  credit('290099696', [['1244', 1]], '2026-12-01', '2026-12-02T06:49:00'),
  credit('290099836', [['238', 3], ['2387', 1]], '2026-12-03', '2026-12-04T06:57:00'),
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
todayStr=()=>'2026-12-06';ledgerInvalidate();
window.fetch=async(url)=>{throw new Error('External network is forbidden in local replay: '+url)};
window.t={ view:v=>setView(v),
  history:()=>{ receiptHistoryFilter='all'; setView('receiptsHistory'); },
  closed:()=>ledgerClosedThrough, liveStart:()=>currentLedger().start,
  // לאיזו תעודה המאזן החי שייך את הנייר (ומה מצבו בו)
  at:number=>{ const lg=currentLedger(), id='paper_'+number, p=(lg.placed||[]).find(x=>x.id===id); return p ? [p.attach.id].concat((p.attach.also||[]).map(a=>a.id)).join('+') : lg.states[id]; } };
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
const ASLI = name('238');
const LINE = 'יתרה לטובתך: ' + ASLI + ' ×1';
const NOTE = 'ברמן זיכתה יותר ממה שהחזרת. אם יחסר זיכוי על אותו מוצר, זה יתקזז לבד.';
const BANNER = 'כל מה שהחזרת זוכה ✓ ' + LINE + ' ' + NOTE;
const RET_IDS = ['ret_512', 'ret_312', 'ret_212', 'ret_3011', 'ret_2811'];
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
  const banner = page.locator('#returnsBalanceBanner');
  const okBtn = page.locator('#confirmOk');
  // הכותרת של כל כרטיס החזרה שעל המסך (מה שכתוב בלי לפתוח אותו)
  const heads = async () => { const out = {}; for (const id of RET_IDS) out[id] = await text(page.locator('#app details[data-rc-card="ret:' + id + '"] > summary')); return out; };
  // המרכזת החודשית, בלחיצות: מה שהיא כותבת על החודש — בלי התיבה של הסגירה (שהיא עצמה משתנה כשסוגרים)
  const monthBtn = role => page.locator('#rcRangeResult button[data-role="' + role + '"]');
  const openMonth = async (from, to) => {
    await page.fill('#rcFrom', from);
    await page.fill('#rcTo', to);
    await page.locator('#app button[data-role="rc-calc"]').click();
    await page.locator('#rcRangeResult').waitFor();
  };
  const monthText = () => page.evaluate(() => { const box = document.querySelector('#rcRangeResult').cloneNode(true);
    box.querySelectorAll('button[data-role="rc-month-close"], button[data-role="rc-month-reopen"]').forEach(b => b.parentElement.remove());
    return box.textContent.replace(/\s+/g, ' ').trim(); });
  const month = async (from, to) => { await openMonth(from, to); return monthText(); };
  const NOVEMBER = ['2026-11-01', '2026-11-30'], DECEMBER = ['2026-12-01', '2026-12-31'];

  // ===== 1. לפני הסגירה: הבאנר עם היתרה, הכרטיסים, והמרכזות של נובמבר ושל דצמבר =====
  await page.evaluate(() => window.t.history());
  assert.equal(await text(banner), BANNER);
  const before = await heads();
  assert.match(before.ret_212, /^תעודת חזרות \/ זיכוי זוכתה · עודף זיכוי 1 יח׳ 2\.12\.2026 · 07:28 /);
  assert.match(before.ret_312, /^תעודת חזרות \/ זיכוי זוכתה — נייר 99880 3\.12\.2026 · 08:05 /);
  assert.match(before.ret_3011, /^תעודת חזרות \/ זיכוי זוכתה — נייר 99836 30\.11\.2026 · 07:59 /);
  assert.match(before.ret_2811, /^תעודת חזרות \/ זיכוי זוכתה — 2 ניירות 28\.11\.2026 · 20:14 /);
  assert.match(before.ret_512, /^תעודת חזרות \/ זיכוי ממתינה לאימות זיכוי 5\.12\.2026 · 18:31 /);
  assert.equal(await page.evaluate(() => window.t.at('290099836')), 'ret_212+ret_3011');
  const decBefore = await month(...DECEMBER), novBefore = await month(...NOVEMBER);
  assert.match(novBefore, /1 יח׳ מההחזרה מ-30\.11 זוכו ב-3\.12 — נספרות בחודש של הזיכוי/, 'הזיכוי נספר בחודש של הנייר');
  assert.match(decBefore, /כולל 1 יח׳ מההחזרה מ-30\.11 שזוכו ב-3\.12/);
  await noScroll('היסטוריה, לפני הסגירה');

  // ===== 2. הסגירה, בלחיצות: המרכזת של נובמבר → "סגור את נובמבר 2026 מול החשבונית" → אישור =====
  const close = monthBtn('rc-month-close');
  await close.waitFor();
  assert.equal(await text(close), 'סגור את נובמבר 2026 מול החשבונית');
  assert.doesNotMatch(await text(page.locator('#rcRangeResult')), /פריטים פתוחים|פריט פתוח/, 'שום פריט פתוח לא יוצא בסגירה הזו');
  await close.click();
  await okBtn.waitFor();
  assert.equal(await text(page.locator('#confirmMsg')), 'המאזן ימשיך מ-1.12.2026. ניירות ופריטים עד 30.11.2026 ייצאו ממנו (המרכזת של החודש לא משתנה). אפשר לפתוח מחדש.');
  await okBtn.click();
  await page.waitForFunction(() => window.t.closed() === '2026-11-30');
  await monthBtn('rc-month-reopen').waitFor();
  const cfgKey = [...documents.keys()].find(k => /\/config\/app$/.test(k));
  assert.ok(cfgKey, 'הסגירה נכתבה ל-config/app: ' + [...documents.keys()].join(', '));
  assert.equal(documents.get(cfgKey).ledgerClosedThrough, '2026-11-30');
  assert.equal(await page.evaluate(() => window.t.liveStart()), '2026-12-01', 'המאזן החי מתחיל ב-1.12');
  // הבאנר שעל המסך (מתעדכן במקום) — כמו שהיה, עם היתרה
  assert.equal(await text(banner), BANNER, 'אחרי הסגירה: הבאנר שעל המסך לא השתנה');
  assert.equal(await page.evaluate(() => window.t.at('290099836')), 'ret_212+ret_3011', 'הנייר 99836 נשאר על שתי ההחזרות שזיכה');
  assert.equal(await page.evaluate(() => window.t.at('290099623')), 'outside', 'הנייר של נובמבר יצא מהמאזן החי עם החודש שלו');
  assert.equal(await monthText(), novBefore, 'המרכזת של נובמבר, שהסגירה ציירה מחדש, לא השתנתה');

  // ===== 3. אחרי הסגירה, במסך שמצויר מחדש: אותו באנר, אותם כרטיסים, אותן מרכזות =====
  await page.evaluate(() => { window.t.view('manage'); window.t.history(); });
  assert.equal(await text(banner), BANNER, 'אחרי הסגירה, מסך חדש: הבאנר עם היתרה');
  const after = await heads();
  for (const id of ['ret_512', 'ret_312', 'ret_212']) assert.equal(after[id], before[id], 'הכרטיס של ' + id + ' כמו לפני הסגירה');
  // הכרטיסים של החודש שנסגר: עדיין "זוכתה", באותו נייר — לא "ממתינה"
  assert.match(after.ret_3011, /^תעודת חזרות \/ זיכוי זוכתה — נייר 99836 30\.11\.2026 · 07:59 /);
  assert.match(after.ret_2811, /^תעודת חזרות \/ זיכוי זוכתה — 2 ניירות 28\.11\.2026 · 20:14 /);
  assert.doesNotMatch(Object.values(after).filter((_, i) => i > 0).join(' | '), /ממתינה/, 'רק ההחזרה מ-5.12 ממתינה');
  assert.equal(await month(...DECEMBER), decBefore, 'המרכזת של דצמבר לא השתנתה');
  assert.equal(await month(...NOVEMBER), novBefore, 'המרכזת של נובמבר לא השתנתה');
  await noScroll('היסטוריה, אחרי הסגירה');
  await page.screenshot({ path: shots + '/berman-v184-history-after-close.png' });
  // מסך המאזן: מתחיל ב-1.12, אין מה לבקש, והיתרה כתובה
  await page.evaluate(() => window.t.view('ledger'));
  const ledger = await text(page.locator('#app'));
  assert.match(ledger, /מ-1\.12 · עד 30\.11 נסגר מול החשבונית/);
  assert.equal(await text(page.locator('#app [data-ledger-top]')), 'אין מה לבקש מברמן ' + LINE + ' ' + NOTE + ' הפירוט ב"לידיעה" למטה.');
  // ממתינה רק ההחזרה מ-5.12 (עד 183: גם זו מ-2.12, והיתרה ירדה); הנייר 99836 נספר, על שתי ההחזרות שזיכה
  assert.match(ledger, /ממתין \(1\) לידיעה \(1\) ניירות אחרונים/);
  assert.match(ledger, /נייר הזיכוי 99836 מ-3\.12 2 שורות · 4 יח׳ · נספר · תעודת הזיכוי של ההחזרות מ-30\.11 \(1 יח׳\) ומ-2\.12 \(3 יח׳\)/);
  assert.match(ledger, /נייר הזיכוי 99880 מ-4\.12 3 שורות · 11 יח׳ · נספר · תעודת הזיכוי של ההחזרה מ-3\.12/);
  // הנייר של נובמבר, והנייר מ-1.12 שכולו על ההחזרה מ-28.11, יצאו מהמאזן עם החודש שנסגר
  assert.match(ledger, /נייר הזיכוי 99696 מ-1\.12 שורה אחת · 1 יח׳ · מחוץ לתקופה/);
  assert.match(ledger, /נייר הזיכוי 99623 מ-29\.11 3 שורות · 9 יח׳ · מחוץ לתקופה/);
  await noScroll('מסך המאזן, אחרי הסגירה');

  // ===== 4. "פתח מחדש", בלחיצות — הכול כמו לפני הסגירה =====
  await page.evaluate(() => window.t.history());
  await openMonth(...NOVEMBER);
  const reopen = monthBtn('rc-month-reopen');
  await reopen.waitFor();
  assert.match(await text(page.locator('#rcRangeResult')), /נובמבר 2026 נסגר מול החשבונית ✓ המאזן מתחיל מ-1\.12\.2026\. ניירות ופריטים עד 30\.11\.2026 כבר לא בו\./);
  await reopen.click();
  await okBtn.waitFor();
  await okBtn.click();
  await page.waitForFunction(() => window.t.closed() === '');
  await close.waitFor();
  assert.equal(await text(banner), BANNER);
  await page.evaluate(() => { window.t.view('manage'); window.t.history(); });
  assert.deepEqual(await heads(), before, 'אחרי "פתח מחדש": הכרטיסים כמו לפני הסגירה');
  assert.equal(await month(...DECEMBER), decBefore);
  assert.equal(await month(...NOVEMBER), novBefore);

  assert.ok([...documents.keys()].every(k => !/\/(papers|returns|receipts)\//.test(k)), 'שום דבר לא נכתב לניירות, להחזרות ולקליטות: ' + [...documents.keys()].join(', '));
  assert.deepEqual(errors, []);
  console.log('✓ v184 בדפדפן: "סגור את נובמבר 2026 מול החשבונית" בלחיצות — הבאנר עם "יתרה לטובתך: ברמן אסלי 5 פיתות ×1", הכרטיסים (2.12 ו-30.11 זוכו בנייר 99836), מסך המאזן מ-1.12 והמרכזות של נובמבר ושל דצמבר נשארים כמו לפני הסגירה; "פתח מחדש" גם');

} finally {
  await browser.close();
  server.close();
}
