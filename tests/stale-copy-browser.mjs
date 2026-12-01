// v179 — עותק ישן של הדף לא נשאר על המסך: ה-service worker האמיתי (sw.js) ב-Chromium, מול שרת מקומי שמגיש את הדף עם
// max-age=600 כמו GitHub Pages. הדפים כאן קטנים ומומצאים; הקוד של ה-worker ושל הדף (המענה על 'app-version?', כפי שהוא
// ב-index.html) אמיתי.
// מה שנבדק:
// - דף ישן שהדפדפן שחזר מהמטמון שלו (ניווט אחורה — כמו לשונית משוחזרת): ה-worker החדש מותקן, שואל את הדף באיזו גרסה
//   הוא, לא מקבל תשובה, וטוען אותו מחדש מהרשת — בלי שום לחיצה.
// - כשה-worker החדש כבר בתפקיד: ניווט אחורה מקבל את הדף מהרשת ולא מהמטמון (בלי ה-worker מתקבל הדף הישן — נבדק גם זה).
// - דף עדכני לא נטען מחדש כשה-worker מתעדכן — גם כשהעדכון קורה תוך כדי טעינת הדף (המצב הרגיל כשעולה גרסה).
// - שתי לשוניות: לשונית ישנה שנשארה פתוחה מוחלפת כשלשונית אחרת מביאה את ה-worker החדש, והלשונית העדכנית לא נקטעת.
// - כתובת עם # בסופה: גם דף כזה נטען מחדש באמת (ניווט לאותה כתובת עם # הוא רק קפיצה בתוך הדף).
// - בלי רשת: "אין חיבור לאינטרנט" עם "נסה שוב" — לא עותק מהמטמון. וכשה-worker כבר לא שם, במטמון של הדפדפן נמצא העותק
//   האחרון שנטען מהרשת, לא הישן.
// - בקשות אחרות (לא ניווט) לא עוברות ב-worker.
// הפעלה: BERMAN_CHROMIUM=/path/to/chromium node tests/stale-copy-browser.mjs
// כאן ה-worker מחכה לתשובה של דף 2 שניות במקום 10, כדי שהבדיקה לא תארך דקות. STALE_COPY_REAL_WAIT=1 מריץ עם ההמתנה
// האמיתית (ה-worker כמו שהוא בקובץ) — בודק גם שהדפדפן לא מכבה את ה-worker לפני שההמתנה נגמרת.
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
assert.match(registration, /'stale-copy-replaced'\) staleCopyReplaced\(\);/, 'והדף החדש שומע שהחליף דף ישן');
assert.match(newWorker, /const MIN_PAGE_VERSION = 179;/);
assert.match(newWorker, /const ASK_TIMEOUT_MS = 10000;/);
const realWait = !!process.env.STALE_COPY_REAL_WAIT;
const askMs = realWait ? 10000 : 2000;
const worker2 = realWait ? newWorker : newWorker.replace('const ASK_TIMEOUT_MS = 10000;', 'const ASK_TIMEOUT_MS = 2000;');
const replacedWithin = askMs + 20000; // עד מתי דף ישן חייב להתחלף
const pastTheWait = askMs + 1500;     // אחרי זה ה-worker כבר ויתר על תשובה
// הדף עד 178: רושם את ה-worker, ולא מכיר את השאלה
const oldRegistration = "if ('serviceWorker' in navigator) { window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); }); }";
const pageOf = (version, script) => '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>v' + version + '</title></head><body><h1 id="v">' + version + '</h1>' +
  '<script>window.pageVersion = ' + version + '; window.loads = (Number(sessionStorage.getItem("loads")) || 0) + 1; sessionStorage.setItem("loads", window.loads);\n' +
  'const APP_VERSION = \'' + version + '\'; const showToast = () => {}; const staleCopyReplaced = () => { window.replacedNotes = (window.replacedNotes || 0) + 1; };\n' + script + '\n</script></body></html>';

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
    state.page = pageOf(179, registration); state.worker = worker2;
    const started = Date.now();
    await restoreFromCache(page); // הדף הישן חוזר מהמטמון ורושם את sw.js; הדפדפן מוצא worker חדש
    await page.waitForFunction(() => window.pageVersion === 179, null, { timeout: replacedWithin });
    const took = Date.now() - started;
    assert.match(await workerText(page), /service worker v2/);
    await page.waitForFunction(() => window.replacedNotes === 1, null, { timeout: 5000 }); // הדף החדש קיבל הודעה שהחליף דף ישן — פעם אחת
    assert.deepEqual(errors, []);
    console.log('  הדף הישן הוחלף בגרסה 179 אחרי ' + took + 'ms מהשחזור');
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
    // גרסה 180 עולה בזמן שהדף פתוח: worker חדש (תוכן אחר), אותו סף — הדף ממשיך
    state.worker = worker2.replace('גרסת אפליקציה 179', 'גרסת אפליקציה 180'); state.page = pageOf(180, registration);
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
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ===== 4. בלי רשת: "אין חיבור לאינטרנט" — לא עותק מהמטמון; וכשה-worker כבר לא שם, במטמון של הדפדפן העותק האחרון =====
  {
    const { context, page } = await fresh();
    state.page = pageOf(86, oldRegistration); state.worker = oldWorker; state.maxAge = 600;
    await page.goto(app); await controlled(page); // העותק הישן במטמון של הדפדפן
    state.page = pageOf(179, registration); state.worker = worker2;
    await restoreFromCache(page);
    await page.waitForFunction(() => window.pageVersion === 179, null, { timeout: replacedWithin });
    // השרת לא עונה (הדפדפן עצמו "מחובר"): הטעינה נכשלת ברשת
    state.down = true;
    await page.goto(app).catch(() => {});
    await page.waitForFunction(() => /אין חיבור לאינטרנט[\s\S]*נסה שוב/.test(document.body.innerText), null, { timeout: 15000 });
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
  console.log('✓ דפדפן: דף ישן מהמטמון מוחלף לבד (גם בלשונית אחרת, גם בכתובת עם #); עם ה-worker החדש הדף תמיד מהרשת; דף עדכני לא נקטע; בלי רשת — "אין חיבור", לא עותק מהמטמון');
} finally { await browser.close(); server.close(); }
