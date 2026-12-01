// v179 — עותק ישן של הדף לא נשאר על המסך: ה-service worker האמיתי (sw.js) ב-Chromium, מול שרת מקומי שמגיש את הדף עם
// max-age=600 כמו GitHub Pages. הדפים כאן קטנים ומומצאים; הקוד של ה-worker ושל הדף (המענה על 'app-version?', כפי שהוא
// ב-index.html) אמיתי.
// מה שנבדק:
// - דף ישן שהדפדפן שחזר מהמטמון שלו (ניווט אחורה — כמו לשונית משוחזרת): ה-worker החדש מותקן, שואל את הדף באיזו גרסה
//   הוא, לא מקבל תשובה, וטוען אותו מחדש מהרשת — בלי שום לחיצה.
// - כשה-worker החדש כבר בתפקיד: ניווט אחורה מקבל את הדף מהרשת ולא מהמטמון (בלי ה-worker מתקבל הדף הישן — נבדק גם זה).
// - דף עדכני לא נטען מחדש כשה-worker מתעדכן.
// - בלי רשת: "אין חיבור לאינטרנט" עם "נסה שוב" — לא עותק מהמטמון. וכשה-worker כבר לא שם, במטמון של הדפדפן נמצא העותק
//   האחרון שנטען מהרשת, לא הישן.
// - בקשות אחרות (לא ניווט) לא עוברות ב-worker.
// הפעלה: BERMAN_CHROMIUM=/path/to/chromium node tests/stale-copy-browser.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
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
assert.match(newWorker, /const MIN_PAGE_VERSION = 179;/);
// הדף עד 178: רושם את ה-worker, ולא מכיר את השאלה
const oldRegistration = "if ('serviceWorker' in navigator) { window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); }); }";
const pageOf = (version, script) => '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>v' + version + '</title></head><body><h1 id="v">' + version + '</h1>' +
  '<script>window.pageVersion = ' + version + '; const APP_VERSION = \'' + version + '\'; const showToast = () => {};\n' + script + '\n</script></body></html>';

const state = { page: '', worker: '', maxAge: 600, down: false, hits: { page: 0, worker: 0, data: 0 } };
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (state.down) { req.socket.destroy(); return; } // "אין רשת": החיבור נקטע בלי תשובה
  if (url === '/app/' || url === '/app/index.html') { state.hits.page++; res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'max-age=' + state.maxAge }); res.end(state.page); }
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
    state.page = pageOf(179, registration); state.worker = newWorker;
    const started = Date.now();
    await restoreFromCache(page); // הדף הישן חוזר מהמטמון ורושם את sw.js; הדפדפן מוצא worker חדש
    await page.waitForFunction(() => window.pageVersion === 179, null, { timeout: 20000 });
    const took = Date.now() - started;
    assert.match(await workerText(page), /service worker v2/);
    assert.deepEqual(errors, []);
    console.log('  הדף הישן הוחלף בגרסה 179 אחרי ' + took + 'ms מהשחזור');
    // ומכאן: גם ניווט אחורה מקבל את הדף מהרשת
    state.page = pageOf(180, registration);
    await restoreFromCache(page);
    assert.equal(await shown(page), 180, 'כשה-worker החדש בתפקיד, הדף לא מוגש מהמטמון של הדפדפן');
    await context.close();
  }

  // ===== 3. דף עדכני לא נטען מחדש כשה-worker מתעדכן; בקשות אחרות לא עוברות בו =====
  {
    const { context, page, errors } = await fresh();
    state.page = pageOf(179, registration); state.worker = newWorker; state.maxAge = 600;
    await page.goto(app); await controlled(page);
    await page.evaluate(() => { window.marker = 'אותו דף'; });
    // גרסה 180 עולה: worker חדש (תוכן אחר), אותו סף
    state.worker = newWorker.replace('גרסת אפליקציה 179', 'גרסת אפליקציה 180'); state.page = pageOf(180, registration);
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active && !r.installing && !r.waiting); }, null, { timeout: 15000 });
    await page.waitForTimeout(4000); // יותר מזמן ההמתנה של ה-worker לתשובה
    assert.equal(await page.evaluate(() => window.marker), 'אותו דף', 'דף בגרסה 179 ענה ל-worker ולא נטען מחדש');
    assert.equal(await shown(page), 179);
    // בקשה רגילה מהדף: מהמטמון של הדפדפן כמו תמיד (ה-worker לא נוגע בה)
    const before = state.hits.data;
    const a = await page.evaluate(async () => (await (await fetch('data.json')).json()).n), b = await page.evaluate(async () => (await (await fetch('data.json')).json()).n);
    assert.equal(a, b); assert.equal(state.hits.data, before + 1, 'הבקשה השנייה מהמטמון — לא עברה ב-worker');
    // סף שעלה מוציא גם דף עדכני-לשעבר מהמסך (כך מחליפים בכוח גרסה מסוכנת)
    state.worker = newWorker.replace('const MIN_PAGE_VERSION = 179;', 'const MIN_PAGE_VERSION = 180;');
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    await page.waitForFunction(() => window.pageVersion === 180, null, { timeout: 20000 });
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ===== 4. בלי רשת: "אין חיבור לאינטרנט" — לא עותק מהמטמון; וכשה-worker כבר לא שם, במטמון של הדפדפן העותק האחרון =====
  {
    const { context, page } = await fresh();
    state.page = pageOf(86, oldRegistration); state.worker = oldWorker; state.maxAge = 600;
    await page.goto(app); await controlled(page); // העותק הישן במטמון של הדפדפן
    state.page = pageOf(179, registration); state.worker = newWorker;
    await restoreFromCache(page);
    await page.waitForFunction(() => window.pageVersion === 179, null, { timeout: 20000 });
    // השרת לא עונה (הדפדפן עצמו "מחובר"): הטעינה נכשלת ברשת
    state.down = true;
    await page.goto(base + '/elsewhere-offline').catch(() => {});
    await page.goto(app).catch(() => {});
    assert.match(await page.evaluate(() => document.body.innerText), /אין חיבור לאינטרנט[\s\S]*נסה שוב/);
    assert.equal(await page.evaluate(() => window.pageVersion), undefined, 'בלי רשת לא רץ שום עותק מהמטמון — גם לא הישן');
    state.down = false;
    await page.click('button');
    await page.waitForFunction(() => window.pageVersion === 179, null, { timeout: 15000 });
    // ה-worker נעלם (דפדפן שמנקה אתרים שלא ביקרו בהם): לשונית משוחזרת מקבלת מהמטמון את 179 — העותק הישן הוחלף שם
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.unregister(); });
    state.page = pageOf(185, oldRegistration.replace("register('sw.js')", "getRegistration()")); // בשרת כבר גרסה אחרת, והדף הזה לא רושם worker
    await restoreFromCache(page);
    assert.equal(await shown(page), 179, 'במטמון של הדפדפן נשאר העותק האחרון שנטען מהרשת, לא 86');
    await context.close();
  }
  console.log('✓ דפדפן: דף ישן מהמטמון מוחלף לבד; עם ה-worker החדש הדף תמיד מהרשת; דף עדכני לא נקטע; בלי רשת — "אין חיבור", לא עותק מהמטמון');
} finally { await browser.close(); server.close(); }
