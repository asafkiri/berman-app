// v179 — עותק ישן של הדף לא נשאר על המסך: ה-service worker האמיתי (sw.js) ב-Chromium, מול שרת מקומי שמגיש את הדף עם
// max-age=600 ו-ETag כמו GitHub Pages. הדפים כאן קטנים ומומצאים; הקוד של ה-worker ושל הדף (המענה על 'app-version?',
// כפי שהוא ב-index.html) אמיתי.
// מה שנבדק:
// - דף ישן שהדפדפן שחזר מהמטמון שלו (ניווט אחורה — כמו לשונית משוחזרת): ה-worker החדש מותקן, שואל את הדף באיזו גרסה
//   הוא, לא מקבל תשובה, וטוען אותו מחדש מהרשת — בלי שום לחיצה. הדף החדש מקבל הודעה שהחליף דף ישן.
// - כשה-worker החדש כבר בתפקיד: ניווט אחורה מקבל את הדף מהרשת ולא מהמטמון (בלי ה-worker מתקבל הדף הישן — נבדק גם זה).
//   כשהדף לא השתנה השרת עונה 304 — הדפדפן שואל, ולא מוריד שוב.
// - דף עדכני לא נטען מחדש כשה-worker מתעדכן — גם כשהעדכון קורה תוך כדי טעינת הדף (המצב הרגיל כשעולה גרסה).
// - שתי לשוניות: לשונית ישנה שנשארה פתוחה מוחלפת כשלשונית אחרת מביאה את ה-worker החדש, והלשונית העדכנית לא נקטעת.
// - כתובת עם # בסופה: גם דף כזה נטען מחדש באמת (ניווט לאותה כתובת עם # הוא רק קפיצה בתוך הדף).
// - העותק השמור: בלי רשת, כשהשרת לא עונה בזמן, או כשהוא בתקלה — מוגש העותק האחרון שה-worker הביא מהרשת, לא העותק
//   הישן שבמטמון של הדפדפן; עותק בן יותר משבוע לא מוגש; בלי עותק — "אין חיבור לאינטרנט" עם "נסה שוב". מיד אחרי
//   העדכון ל-179 כבר יש עותק שמור. וכשה-worker כבר לא שם, במטמון של הדפדפן נמצא העותק האחרון שנטען מהרשת, לא הישן.
// - בקשות אחרות (לא ניווט) לא עוברות ב-worker.
// הפעלה: BERMAN_CHROMIUM=/path/to/chromium node tests/stale-copy-browser.mjs
// כאן ה-worker מחכה לתשובה של דף 2 שניות במקום 10, ולרשת 1.5 שניות במקום 4, כדי שהבדיקה לא תארך דקות.
// STALE_COPY_REAL_WAIT=1 מריץ עם ההמתנות האמיתיות (ה-worker כמו שהוא בקובץ) — בודק גם שהדפדפן לא מכבה את ה-worker
// לפני שההמתנה נגמרת.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const newWorker = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
// ה-worker של כל הגרסאות עד 178
const oldWorker = "self.addEventListener('install', e => self.skipWaiting());\nself.addEventListener('activate', e => e.waitUntil(clients.claim()));\nself.addEventListener('fetch', e => {});\n";
// החלק של הדף שמדבר עם ה-worker — מ-index.html כמו שהוא (הבלוק האחרון של המודול)
const at = html.lastIndexOf("if ('serviceWorker' in navigator) {");
const registration = html.slice(at, html.indexOf('</script>', at));
assert.match(registration, /'app-version\?'/, 'הדף עונה ל-worker');
assert.match(registration, /'stale-copy-replaced'\) staleCopyReplaced\(\);/, 'והדף החדש שומע שהחליף דף ישן');
assert.match(newWorker, /const MIN_PAGE_VERSION = 179;/);
assert.match(newWorker, /const ASK_TIMEOUT_MS = 10000;/);
assert.match(newWorker, /const NETWORK_WAIT_MS = 4000;/);
assert.match(newWorker, /const KEPT_MAX_AGE_MS = 7 \* 24 \* 60 \* 60 \* 1000;/);
const realWait = !!process.env.STALE_COPY_REAL_WAIT;
const askMs = realWait ? 10000 : 2000, networkMs = realWait ? 4000 : 1500;
const worker2 = realWait ? newWorker : newWorker.replace('const ASK_TIMEOUT_MS = 10000;', 'const ASK_TIMEOUT_MS = 2000;').replace('const NETWORK_WAIT_MS = 4000;', 'const NETWORK_WAIT_MS = 1500;');
const replacedWithin = askMs + 20000; // עד מתי דף ישן חייב להתחלף
const pastTheWait = askMs + 1500;     // אחרי זה ה-worker כבר ויתר על תשובה
// הדף עד 178: רושם את ה-worker, ולא מכיר את השאלה
const oldRegistration = "if ('serviceWorker' in navigator) { window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); }); }";
const pageOf = (version, script) => '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>v' + version + '</title></head><body><h1 id="v">' + version + '</h1>' +
  '<script>window.pageVersion = ' + version + '; window.loads = (Number(sessionStorage.getItem("loads")) || 0) + 1; sessionStorage.setItem("loads", window.loads);\n' +
  'const APP_VERSION = \'' + version + '\'; const showToast = () => {}; const staleCopyReplaced = () => { window.replacedNotes = (window.replacedNotes || 0) + 1; };\n' + script + '\n</script></body></html>';

// down — "אין רשת": החיבור נקטע בלי תשובה. pageDown — רק הדף לא מגיע (sw.js כן). hang — השרת מקבל את הבקשה לדף ולא
// עונה, עד release(). error — השרת עונה 503 על הדף.
const state = { page: '', worker: '', maxAge: 600, down: false, pageDown: false, hang: false, error: false, waiting: [], hits: { page: 0, notModified: 0, worker: 0, data: 0 } };
const etagOf = body => '"' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 16) + '"';
function sendPage(req, res) {
  const etag = etagOf(state.page), headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'max-age=' + state.maxAge, ETag: etag };
  state.hits.page++;
  if (req.headers['if-none-match'] === etag) { state.hits.notModified++; res.writeHead(304, headers); res.end(); return; }
  res.writeHead(200, headers); res.end(state.page);
}
const release = () => { state.hang = false; for (const [req, res] of state.waiting.splice(0)) sendPage(req, res); };
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0], isPage = url === '/app/' || url === '/app/index.html';
  if (state.down || (isPage && state.pageDown)) { req.socket.destroy(); return; }
  if (isPage && state.error) { res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end('<!doctype html><h1 id="v">server error</h1>'); }
  else if (isPage && state.hang) state.waiting.push([req, res]);
  else if (isPage) sendPage(req, res);
  else if (url === '/app/sw.js') { state.hits.worker++; res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'max-age=600' }); res.end(state.worker); }
  else if (url === '/app/data.json') { state.hits.data++; res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=600' }); res.end('{"n":' + state.hits.data + '}'); }
  else if (url === '/elsewhere.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end('<!doctype html><title>elsewhere</title><h1 id="v">elsewhere</h1>'); }
  else { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port, app = base + '/app/';
// בלי bfcache: ניווט אחורה טוען את המסמך מחדש מהמטמון של הדפדפן (כמו לשונית משוחזרת), ולא מחזיר דף קפוא מהזיכרון
const browser = await chromium.launch({ headless: true, executablePath: process.env.BERMAN_CHROMIUM, args: ['--no-sandbox', '--disable-features=BackForwardCache'] });
const shown = page => page.evaluate(() => window.pageVersion || document.getElementById('v')?.textContent || document.body.innerText.slice(0, 40));
const controlled = page => page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
const workerText = page => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); const w = r && (r.active || r.waiting || r.installing); return w ? (await (await fetch(w.scriptURL, { cache: 'no-store' })).text()).slice(0, 60) : ''; });
// העותק השמור של ה-worker: מטמון אחד בלבד, ובו הדף בגרסה הזאת
const keptIs = (page, version, name = 'berman-page-from-179') => page.waitForFunction(async ([name, version]) => {
  const names = await caches.keys(); if (names.length !== 1 || names[0] !== name) return false;
  const res = await (await caches.open(name)).match(new URL('./', location.href).href);
  return !!res && (await res.text()).includes('window.pageVersion = ' + version + ';');
}, [name, version], { timeout: 15000 });
// "העותק השמור אושר מול השרת לפני כך וכך ימים"
const setKeptAge = (page, days) => page.evaluate(async days => {
  const cache = await caches.open('berman-page-from-179'), key = new URL('./', location.href).href + '__kept-page-meta';
  const meta = await (await cache.match(key)).json(); meta.at = Date.now() - days * 86400000;
  await cache.put(key, new Response(JSON.stringify(meta)));
}, days);
const offlineShown = page => page.waitForFunction(() => /אין חיבור לאינטרנט[\s\S]*נסה שוב/.test(document.body.innerText), null, { timeout: 15000 });
// "הדפדפן שחזר את הלשונית": ניווט בהיסטוריה מגיש את הדף מהמטמון בלי לשאול את השרת
async function restoreFromCache(page) { await page.goto(base + '/elsewhere.html'); await page.goBack({ waitUntil: 'load' }); }
async function fresh() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
  const page = await context.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
  return { context, page, errors };
}

try {
  // ===== 1. בלי ה-worker החדש: הדפדפן מגיש דף ישן מהמטמון =====
  {
    const { context, page } = await fresh();
    state.page = pageOf(86, oldRegistration); state.worker = oldWorker; state.maxAge = 600;
    await page.goto(app); await controlled(page);
    state.page = pageOf(178, oldRegistration); // גרסה חדשה עלתה לשרת; ה-worker עוד הישן
    await restoreFromCache(page);
    assert.equal(await shown(page), 86, 'עד 178: לשונית משוחזרת מציגה ומריצה את העותק הישן');
    await context.close();
  }

  // ===== 2. דף ישן ששוחזר מהמטמון, וה-worker החדש כבר בשרת: נטען מחדש מהרשת, לבד =====
  {
    const { context, page, errors } = await fresh();
    state.page = pageOf(86, oldRegistration); state.worker = oldWorker; state.maxAge = 600;
    await page.goto(app); await controlled(page);
    assert.equal(await shown(page), 86);
    // עוברים חודשים: 179 בשרת
    state.page = pageOf(179, registration); state.worker = worker2;
    const started = Date.now();
    await restoreFromCache(page); // הדף הישן חוזר מהמטמון ורושם את sw.js; הדפדפן מוצא worker חדש
    await page.waitForFunction(() => window.pageVersion === 179, null, { timeout: replacedWithin });
    const took = Date.now() - started;
    assert.match(await workerText(page), /service worker v2/);
    await page.waitForFunction(() => window.replacedNotes === 1, null, { timeout: 5000 }); // הדף החדש קיבל הודעה שהחליף דף ישן — פעם אחת
    assert.deepEqual(errors, []);
    console.log('  הדף הישן הוחלף בגרסה 179 אחרי ' + took + 'ms מהשחזור');
    await keptIs(page, 179); // ה-worker שמר את הדף שהביא מהרשת
    // טעינה נוספת כשהדף לא השתנה: בקשה אחת לשרת, והתשובה 304 — הדפדפן שאל, ולא הוריד שוב
    await page.waitForTimeout(300);
    const asked = { ...state.hits };
    await page.goto(app);
    assert.equal(await shown(page), 179);
    assert.deepEqual([state.hits.page - asked.page, state.hits.notModified - asked.notModified], [1, 1], 'בקשה אחת, 304');
    // ומכאן: גם ניווט אחורה מקבל את הדף מהרשת — וזו טעינה רגילה, בלי הודעה
    state.page = pageOf(180, registration);
    await restoreFromCache(page);
    assert.equal(await shown(page), 180, 'כשה-worker החדש בתפקיד, הדף לא מוגש מהמטמון של הדפדפן');
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => window.replacedNotes), undefined, 'טעינה רגילה מהרשת אינה "דף ישן שהוחלף"');
    await context.close();
  }

  // ===== 3. דף עדכני לא נטען מחדש כשה-worker מתעדכן — גם כשהעדכון קורה תוך כדי טעינת הדף; בקשות אחרות לא עוברות בו =====
  {
    const { context, page, errors } = await fresh();
    // טלפון ב-178 (ה-worker הישן), ואז עולה 179: הטעינה הרגילה הבאה מביאה את הדף החדש, והדפדפן מעדכן את ה-worker בדרך
    state.page = pageOf(178, oldRegistration); state.worker = oldWorker; state.maxAge = 0;
    await page.goto(app); await controlled(page);
    state.page = pageOf(179, registration); state.worker = worker2; state.maxAge = 600;
    await page.goto(app);
    assert.equal(await shown(page), 179);
    await page.evaluate(() => { window.marker = 'אותו דף'; });
    await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); const w = r && r.active; return !!w && !r.installing && !r.waiting && (await (await fetch(w.scriptURL, { cache: 'no-store' })).text()).includes('service worker v2'); }, null, { timeout: replacedWithin });
    await page.waitForTimeout(pastTheWait); // יותר מזמן ההמתנה של ה-worker לתשובה
    assert.equal(await page.evaluate(() => window.marker), 'אותו דף', 'הדף החדש ענה ל-worker ולא נטען מחדש');
    assert.equal(await page.evaluate(() => window.replacedNotes), undefined, 'ולא קיבל הודעה על דף ישן');
    assert.equal(await page.evaluate(() => window.loads), 2, 'שתי טעינות בלבד: 178, ואחריה 179');
    // גרסה חדשה עולה בזמן שהדף פתוח: worker חדש (תוכן אחר — רק מספר הגרסה שבשורה הראשונה), אותו סף — הדף ממשיך.
    // (המספר נקרא מהקובץ: כשהיה כתוב כאן 179 ביד, מ-v180 ההחלפה לא שינתה כלום וה-worker ה"חדש" היה אותו worker)
    state.worker = worker2.replace(/(גרסת אפליקציה )(\d+)/, (_, text, n) => text + (Number(n) + 1)); state.page = pageOf(180, registration);
    assert.notEqual(state.worker, worker2, 'ה-worker של הגרסה הבאה שונה בתוכן');
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active && !r.installing && !r.waiting); }, null, { timeout: 15000 });
    await page.waitForTimeout(pastTheWait);
    assert.equal(await page.evaluate(() => window.marker), 'אותו דף', 'דף בגרסה 179 ענה ל-worker ולא נטען מחדש');
    assert.equal(await shown(page), 179);
    // בקשה רגילה מהדף: מהמטמון של הדפדפן כמו תמיד (ה-worker לא נוגע בה)
    const before = state.hits.data;
    const a = await page.evaluate(async () => (await (await fetch('data.json')).json()).n), b = await page.evaluate(async () => (await (await fetch('data.json')).json()).n);
    assert.equal(a, b); assert.equal(state.hits.data, before + 1, 'הבקשה השנייה מהמטמון — לא עברה ב-worker');
    // סף שעלה מוציא גם דף עדכני-לשעבר מהמסך (כך מחליפים בכוח גרסה מסוכנת)
    state.worker = worker2.replace('const MIN_PAGE_VERSION = 179;', 'const MIN_PAGE_VERSION = 180;');
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    await page.waitForFunction(() => window.pageVersion === 180, null, { timeout: replacedWithin });
    await keptIs(page, 180, 'berman-page-from-180'); // העותק השמור של הסף הקודם נזרק
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ===== 4. העותק השמור: בלי רשת, שרת שלא עונה, שרת בתקלה — העותק האחרון מהרשת, אף פעם לא העותק הישן =====
  {
    const { context, page, errors } = await fresh();
    state.page = pageOf(86, oldRegistration); state.worker = oldWorker; state.maxAge = 600;
    await page.goto(app); await controlled(page); // העותק הישן במטמון של הדפדפן
    state.page = pageOf(179, registration); state.worker = worker2;
    await restoreFromCache(page);
    await page.waitForFunction(() => window.pageVersion === 179, null, { timeout: replacedWithin });
    await keptIs(page, 179);
    // אין רשת (בשרת כבר 180): נפתח העותק השמור, 179 — טעינה אמיתית של הדף, ולא 86 שבמטמון של הדפדפן
    state.page = pageOf(180, registration); state.down = true;
    let loads = await page.evaluate(() => window.loads);
    await page.goto(app).catch(() => {});
    await page.waitForFunction(n => window.pageVersion === 179 && window.loads === n + 1, loads, { timeout: 15000 });
    // הרשת חזרה: 180 מהרשת, והעותק השמור מתעדכן
    state.down = false;
    await page.goto(app);
    assert.equal(await shown(page), 180);
    await keptIs(page, 180);
    // השרת מקבל את הבקשה ולא עונה (בשרת 181): אחרי ההמתנה נפתח העותק השמור; כשהתשובה מגיעה היא מעדכנת אותו ברקע
    state.page = pageOf(181, registration); state.hang = true;
    const started = Date.now();
    await page.goto(app);
    assert.equal(await shown(page), 180, 'העותק השמור, כי הרשת לא ענתה בזמן');
    assert.ok(Date.now() - started >= networkMs - 100, 'רק אחרי שהמתינו לרשת');
    assert.equal(state.waiting.length, 1, 'הבקשה לרשת עוד בדרך');
    release();
    await keptIs(page, 181);
    // השרת בתקלה (503): העותק השמור, לא דף השגיאה
    state.error = true;
    await page.goto(app);
    assert.equal(await shown(page), 181);
    state.error = false;
    // עותק שמור שאושר מול השרת לפני 8 ימים לא נפתח בלי רשת; לפני 6 ימים — כן
    await setKeptAge(page, 8); state.down = true;
    await page.goto(app).catch(() => {});
    await offlineShown(page);
    assert.equal(await page.evaluate(() => window.pageVersion), undefined, 'שום עותק לא רץ — גם לא הישן');
    await setKeptAge(page, 6);
    await page.click('button');
    await page.waitForFunction(() => window.pageVersion === 181, null, { timeout: 15000 });
    // אין עותק שמור בכלל: "אין חיבור לאינטרנט"; "נסה שוב" כשהרשת חזרה מביא את הדף מהרשת
    await page.evaluate(() => caches.delete('berman-page-from-179'));
    await page.goto(app).catch(() => {});
    await offlineShown(page);
    state.down = false;
    await page.click('button');
    await page.waitForFunction(() => window.pageVersion === 181, null, { timeout: 15000 });
    await keptIs(page, 181);
    assert.deepEqual(errors, []);
    // ה-worker נעלם (דפדפן שמנקה אתרים שלא ביקרו בהם): לשונית משוחזרת מקבלת מהמטמון של הדפדפן את 181 — העותק הישן הוחלף שם
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.unregister(); });
    state.page = pageOf(185, oldRegistration.replace("register('sw.js')", "getRegistration()")); // בשרת כבר גרסה אחרת, והדף הזה לא רושם worker
    await restoreFromCache(page);
    assert.equal(await shown(page), 181, 'במטמון של הדפדפן נשאר העותק האחרון שנטען מהרשת, לא 86');
    await context.close();
  }

  // ===== 5. שתי לשוניות: הישנה שנשארה פתוחה מוחלפת, העדכנית לא נקטעת =====
  {
    const { context, page: oldTab, errors } = await fresh();
    state.page = pageOf(178, oldRegistration); state.worker = oldWorker; state.maxAge = 0;
    await oldTab.goto(app); await controlled(oldTab);
    await oldTab.evaluate(() => { window.marker = 'לשונית ישנה'; });
    // 179 עולה; לשונית שנייה נפתחת, מקבלת את הדף החדש ומביאה את ה-worker החדש
    state.page = pageOf(179, registration); state.worker = worker2; state.maxAge = 600;
    const newTab = await context.newPage(); const newErrors = []; newTab.on('pageerror', e => newErrors.push(e.message));
    await newTab.goto(app);
    assert.equal(await shown(newTab), 179);
    await newTab.evaluate(() => { window.marker = 'לשונית חדשה'; });
    await oldTab.waitForFunction(() => window.pageVersion === 179, null, { timeout: replacedWithin });
    assert.equal(await oldTab.evaluate(() => window.marker), undefined, 'הלשונית הישנה נטענה מחדש');
    await oldTab.waitForFunction(() => window.replacedNotes === 1, null, { timeout: 5000 });
    await newTab.waitForTimeout(pastTheWait);
    assert.equal(await newTab.evaluate(() => window.marker), 'לשונית חדשה', 'הלשונית העדכנית ענתה ולא נטענה מחדש');
    assert.equal(await newTab.evaluate(() => window.replacedNotes), undefined, 'ההודעה הגיעה רק ללשונית שהוחלפה');
    assert.deepEqual(errors, []); assert.deepEqual(newErrors, []);
    await context.close();
  }

  // ===== 6. כתובת עם # : הדף הישן נטען מחדש באמת, לא רק "קופץ" בתוך עצמו =====
  {
    const { context, page, errors } = await fresh();
    state.page = pageOf(86, oldRegistration); state.worker = oldWorker; state.maxAge = 600;
    await page.goto(app + '#returns'); await controlled(page);
    assert.equal(await shown(page), 86);
    state.page = pageOf(179, registration); state.worker = worker2;
    await restoreFromCache(page);
    assert.equal(await shown(page), 86, 'קודם כול העותק הישן מהמטמון');
    await page.waitForFunction(() => window.pageVersion === 179, null, { timeout: replacedWithin });
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ===== 7. מיד אחרי העדכון ל-179 כבר יש עותק שמור: בלי רשת האפליקציה נפתחת =====
  {
    const { context, page, errors } = await fresh();
    state.page = pageOf(178, oldRegistration); state.worker = oldWorker; state.maxAge = 0;
    await page.goto(app); await controlled(page);
    state.page = pageOf(179, registration); state.worker = worker2; state.maxAge = 600;
    await page.goto(app); // הדף הזה עוד עבר ב-worker הישן; החדש מותקן אחריו ושומר עותק בעצמו
    assert.equal(await shown(page), 179);
    await keptIs(page, 179);
    state.down = true;
    await page.goto(app).catch(() => {});
    await page.waitForFunction(() => window.pageVersion === 179 && window.loads === 3, null, { timeout: 15000 });
    state.down = false;
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ===== 8. הדף הישן יורד מהמסך גם כשאי אפשר להביא את החדש: "אין חיבור", ואחרי "נסה שוב" — 179 =====
  {
    const { context, page } = await fresh();
    state.page = pageOf(86, oldRegistration); state.worker = oldWorker; state.maxAge = 600;
    await page.goto(app); await controlled(page);
    state.page = pageOf(179, registration); state.worker = worker2;
    state.pageDown = true; // sw.js מגיע, הדף לא: ה-worker החדש מותקן, אבל אין לו מאיפה להביא דף
    await restoreFromCache(page);
    assert.equal(await shown(page), 86, 'קודם כול העותק הישן מהמטמון');
    await offlineShown(page);
    assert.equal(await page.evaluate(() => window.pageVersion), undefined, 'העותק הישן כבר לא רץ');
    state.pageDown = false;
    await page.click('button');
    await page.waitForFunction(() => window.pageVersion === 179, null, { timeout: 15000 });
    await context.close();
  }
  console.log('✓ דפדפן: דף ישן מהמטמון מוחלף לבד (גם בלשונית אחרת, גם בכתובת עם #); עם ה-worker החדש הדף מהרשת, ו-304 כשלא השתנה; דף עדכני לא נקטע; בלי רשת — העותק השמור האחרון (עד שבוע), ואם אין — "אין חיבור"');
} finally { await browser.close(); server.close(); }
