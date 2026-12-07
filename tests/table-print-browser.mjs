// v185 — הטבלה המלאה כתמונה להדפסה, בדפדפן אמיתי ברוחב טלפון (390), בלחיצות. v186 — הכפתור בראש תוצאת המרכזת.
// 7.12.2026, בעל העסק, על "טבלה מלאה — כל החודש בפריסה אחת (גוללת לצדדים)": "הייתי רוצה שיהיה אפשרות להוריד אותה כתמונה
// ואז לעשות אותה להדפסה". הבדיקה עוברת את הדרך כולה על נתוני ספטמבר 2026 (tests/month-2026-09.json):
// - המרכזת של ספטמבר: מ-186 הכפתור "תמונה להדפסה" הוא הדבר הראשון בתוצאה — מיד מתחת ל"חשב סכום", מעל הסכום והפירוט,
//   ברוחב מלא וגבוה מ"חשב סכום", נראה ונלחץ בלי לפתוח שום כרטיס (7.12.2026, בעל העסק: "הכי שימושי לי זה ההדפסה הזאת
//   אני רוצה שזה יופיע הכי למעלה הכי בולט"; עד 185 הוא ישב בתוך הכרטיס הסגור "טבלה מלאה", יותר ממסך שלם למטה);
// - "טבלה מלאה": הטבלה שבמסך גוללת לצדדים בתוך המסגרת שלה (בגלל זה צילום מסך לא מספיק) — ובכרטיס אין עוד כפתור;
// - לחיצה: תצוגה מקדימה עם תמונה אחת, 2970 נקודות לרוחב (A4 לרוחב), שנכנסת לרוחב הטלפון בלי גלילה; הקשה עליה מגדילה;
// - מה שבתמונה הוא מה שבמסך: כל תא שצויר — הכמויות, הזיכויים, המחירון, הכמות, המחיר, לתשלום ושורות הסה״כ — מושווה לתא
//   המקביל בטבלה שבמסך; שום טקסט לא יוצא מהעמודה שלו (במידות האמיתיות של הדפדפן); השוליים לבנים והמסגרת שחורה;
// - "הורד תמונה": קובץ PNG בשם berman-2026-09.png, במידות של הדף;
// - "הדפס": דף A4 אחד לרוחב שבו רק התמונה (נבדק ב-PDF שהדפדפן מפיק מאותם כללי הדפסה), ואחרי ההדפסה המסך חוזר;
// - התצוגה נשארת פתוחה כשהמסך שמאחוריה מצויר מחדש (עדכון מהענן); נסגרת ב-X וב-Escape;
// - טווח קצר — דף לאורך; הרבה מוצרים — שני דפים, שני קבצים ושני דפי הדפסה;
// - אייפון (דפדפן שמזדהה כאייפון ויודע לשתף קבצים): כפתור אחד, "שתף / שמור תמונה", וחלון השיתוף מקבל את קובץ ה-PNG;
// - בלי גלילה לצדדים, שום דבר לא נכתב לענן, ואין שגיאות דף.
// מה שבדיקת היחידה (table-print-v185.test.mjs) בודקת על קנבס מדומה — כאן על הקנבס, הקבצים וההדפסה של דפדפן אמיתי.
// Run: TZ=Asia/Jerusalem node tests/table-print-browser.mjs (Playwright + Chromium; BERMAN_CHROMIUM optional)
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { html, moduleSource, fixture } from './receipt-scan-harness.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const MONTH = JSON.parse(fs.readFileSync(new URL('./month-2026-09.json', import.meta.url), 'utf8')).collections;
const withId = o => Object.entries(o).map(([id, v]) => ({ id, ...v }));
const data = { ...fixture(), products: withId(MONTH.products), promos: withId(MONTH.promos) };
const MINUS = '−';
const LONG_NAME = 'לחמניות המבורגר ענקיות עם שומשום וקצח באריזה משפחתית גדולה במיוחד לאירועים ולמסיבות (12)';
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
products=testData.products;promos=testData.promos;receipts=${JSON.stringify(withId(MONTH.receipts))};returns=${JSON.stringify(withId(MONTH.returns))};papers=[];
todayStr=()=>'2026-10-05';ledgerInvalidate();
window.fetch=async(url)=>{throw new Error('External network is forbidden in local replay: '+url)};
window.t={
  history:()=>{ receiptHistoryFilter='all'; setView('receiptsHistory'); },
  rerender:()=>rerender(),
  // התצוגה המקדימה שפתוחה: הדפים שלה
  state:()=>mtxPrint ? { busy: mtxPrint.busy, landscape: mtxPrint.landscape, pages: mtxPrint.pages.map(p => ({ name: p.name, w: p.w, h: p.h, size: p.file ? p.file.size : 0, type: p.file ? p.file.type : '' })) } : null,
  matrix:()=>({ rows: lastRangeData.matrix.list.length, days: lastRangeData.matrix.days.map(x => x.day), total: lastRangeData.matrix.total }),
  rows:()=>lastRangeData.matrix.list.map(r => ({ code: r.code, name: r.name })),
  // אותו דף, מצויר שוב על קנבס של הבדיקה: המקומות (geo), והנקודות — להשוואה עם התמונה שבתצוגה המקדימה
  draw:index=>{ const d=lastRangeData, m=d.matrix, plan=mtxPrintPlan(m.list.length, m.days.length), cv=document.createElement('canvas');
    const geo=mtxPrintDrawPage(cv, m, plan, index||0, mtxPrintInfo(d)); return { cv, geo, plan }; },
  // הרבה מוצרים: כל שורה פעמיים ועוד שמונה (58 שורות), בקודים אחרים — רק בזיכרון של המסך. לאחת מהן (בדף השני) שם ארוך
  // מכדי להיכנס לעמודה
  many:()=>{ const m=lastRangeData.matrix; m.list=m.list.concat(m.list.map(x=>({ ...x, key:'x'+x.key, code:'9'+x.code })), m.list.slice(0,8).map(x=>({ ...x, key:'y'+x.key, code:'8'+x.code })));
    m.list[40]={ ...m.list[40], name:${JSON.stringify(LONG_NAME)} }; return m.list.length; } };
setView('manage');window.t.loaded=true;
`;
const css = `.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.flex-1{flex:1}.flex-col{flex-direction:column}.flex-wrap{flex-wrap:wrap}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.overflow-auto{overflow:auto}.overflow-hidden{overflow:hidden}.justify-between{justify-content:space-between}.justify-center{justify-content:center}.items-center{align-items:center}.gap-2{gap:.5rem}.fixed{position:fixed}.bottom-0{bottom:0}.inset-x-0{left:0;right:0}.inset-0{top:0;right:0;bottom:0;left:0}.z-50{z-index:50}.z-\\[58\\]{z-index:58}.z-\\[60\\]{z-index:60}.bottom-24{bottom:6rem}.bg-white{background:#fff}.bg-slate-800{background:#1e293b}.w-full{width:100%}.w-11{width:2.75rem}.h-11{height:2.75rem}.w-12{width:3rem}.max-h-\\[70vh\\]{max-height:70vh}.text-center{text-align:center}.text-left{text-align:left}body{margin:0;font:16px Arial}button,input{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}.p-3{padding:.75rem}.p-4{padding:1rem}.px-3{padding-left:.75rem;padding-right:.75rem}.px-4{padding-left:1rem;padding-right:1rem}.pb-3{padding-bottom:.75rem}.pb-4{padding-bottom:1rem}.py-1{padding-top:.25rem;padding-bottom:.25rem}.py-2{padding-top:.5rem;padding-bottom:.5rem}.text-\\[11px\\]{font-size:11px}.font-black{font-weight:900}` +
  // v186: המחלקות שקובעות את הגודל של "תמונה להדפסה" ושל "חשב סכום" שמעליו — בהגדרות של Tailwind עצמו (הדף בבדיקה נטען
  // בלי ה-CDN). המראה האמיתי (צבע, כתב Heebo, אייקון) נבדק בצילומי מסך מול בנייה מקומית של Tailwind — ראה README.
  `.block{display:block}.py-4{padding-top:1rem;padding-bottom:1rem}.py-2\\.5{padding-top:.625rem;padding-bottom:.625rem}.text-xl{font-size:1.25rem;line-height:1.75rem}.text-3xl{font-size:1.875rem;line-height:2.25rem}.text-\\[13px\\]{font-size:13px}.leading-tight{line-height:1.25}.mb-3{margin-bottom:.75rem}.mt-3{margin-top:.75rem}.mt-0\\.5{margin-top:.125rem}.gap-3{gap:.75rem}`;
const pageHtml = html.replace(/<script\s+src="https:[^"]+"><\/script>/g, '').replace(/<link[^>]+(?:href="https:[^"]+"|rel="manifest")[^>]*>/g, '')
  .replace(/<script type="module">[\s\S]*?<\/script>/, () => '<script type="module">' + setup + moduleSource + replay + '</script>')
  .replace('</head>', '<style>' + css + '</style></head>');
const LOCAL = ['/shared-receiving.js', '/local-receiving.js', '/shared-return-events.js'];
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'none'");
  const u = req.url.split('?')[0];
  if (LOCAL.includes(u)) { res.setHeader('Content-Type', 'text/javascript'); res.end(fs.readFileSync(new URL('..' + u, import.meta.url))); }
  else if (u === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(pageHtml); }
  else { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true, executablePath: process.env.BERMAN_CHROMIUM, args: ['--no-sandbox'] });
const errors = [];
const shots = process.env.BERMAN_SHOTS || os.tmpdir();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'berman-table-print-'));
// מה שנרשם בכל דף לפני שהאפליקציה עולה: כל טקסט שמצויר על קנבס (מה, איפה, באיזה רוחב אמיתי), וחלון ההדפסה
const recorder = () => {
  window.__texts = []; window.__prints = [];
  const fill = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
    const m = this.measureText(text), align = this.textAlign;
    const left = align === 'right' ? x - m.width : align === 'left' ? x : x - m.width / 2;
    window.__texts.push({ text: String(text), x, y, align, dir: this.direction, left, right: left + m.width, ink: [x - m.actualBoundingBoxLeft, x + m.actualBoundingBoxRight], font: this.font });
    return fill.apply(this, arguments);
  };
  // חלון ההדפסה לא נפתח בבדיקה; נרשם מה היה על הדף ברגע שהאפליקציה ביקשה להדפיס
  window.print = () => { window.__prints.push({ printing: document.body.classList.contains('mtx-printing'), images: document.querySelectorAll('#mtxPrintSheet img').length,
    page: (document.getElementById('mtxPrintPageStyle') || {}).textContent || '' }); };
};
const pngSize = file => { const b = fs.readFileSync(file); assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'קובץ PNG'); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), bytes: b.length }; };
// כמה דפים ובאיזה גודל ב-PDF שהדפדפן הפיק (נקודות: A4 הוא 595×842)
const pdfPages = buf => { const s = buf.toString('latin1'); return { count: (s.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length,
  boxes: [...s.matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map(m => [Math.round(m[3] - m[1]), Math.round(m[4] - m[2])]) }; };

// העמודה של טקסט שצויר (לפי נקודת העיגון שלו)
const columnOf = (g, t) => g.cols.findIndex(c => t.align === 'right' ? (t.x > c.l && t.x <= c.r) : (t.x >= c.l && t.x < c.r));
// שום טקסט לא יוצא מהעמודה שלו או משולי הדף — במידות האמיתיות של הדפדפן (גם הדיו עצמו, לא רק רוחב התו)
const assertInColumns = (list, g, label) => {
  let inTable = 0;
  list.forEach(t => {
    assert.ok(t.left >= g.x0 - 1 && t.right <= g.x1 + 1, label + ' — בתוך שולי הדף: ' + t.text);
    if (t.y <= g.top || t.y >= g.bottom) return;
    const c = g.cols[columnOf(g, t)];
    assert.ok(c, label + ' — טקסט בטבלה שייך לעמודה: ' + t.text);
    assert.ok(t.left >= c.l && t.right <= c.r && t.ink[0] >= c.l && t.ink[1] <= c.r, label + ' — בתוך העמודה (' + c.kind + '): ' + t.text + ' ' + Math.round(t.left) + '–' + Math.round(t.right) + ' מול ' + c.l + '–' + c.r);
    inTable++;
  });
  return inTable;
};
// השם והקוד שצוירו בכל שורה של דף (עמודת השם: השם למעלה, ומתחתיו הקוד והסימונים)
const namesOf = (list, g) => Array.from({ length: g.rows[1] - g.rows[0] }, (_, i) => {
  const cell = list.filter(t => columnOf(g, t) === 0 && t.y > g.bodyTop + i * g.rowH && t.y < g.bodyTop + (i + 1) * g.rowH).sort((x, y) => x.y - y.y);
  assert.equal(cell.length, 2, 'שם וקוד בשורה ' + (g.rows[0] + i + 1));
  return { name: cell[0].text, code: cell[1].text.split(' · ')[0], box: cell[0] };
});

async function open(options = {}, init = null) {
  const context = await browser.newContext({ viewport: { width: 390, height: 860 }, serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', acceptDownloads: true, ...options });
  await context.exposeBinding('__sharedRpc', (_source, operation, args) => rpc(operation, args));
  await context.route('**/*', route => { const u = route.request().url(); if (u.startsWith(url) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue(); return route.abort(); });
  await context.addInitScript(recorder);
  if (init) await context.addInitScript(init);
  const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForFunction(() => window.t && window.t.loaded);
  const text = async loc => (await loc.innerText()).replace(/\s+/g, ' ').trim();
  const noScroll = async label => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 1, label + ': גלילה לצדדים ' + over);
  };
  // המרכזת של הטווח: היסטוריית התעודות → התאריכים → "חשב סכום". שום כרטיס לא נפתח: מ-186 "תמונה להדפסה" בראש התוצאה
  const calcRange = async (from, to) => {
    await page.evaluate(() => window.t.history());
    await page.fill('#rcFrom', from); await page.fill('#rcTo', to);
    await page.locator('#app button[data-role="rc-calc"]').click();
    await page.locator('#rcRangeResult > button[data-role="mtx-print"]').waitFor();
  };
  // "טבלה מלאה — כל החודש בפריסה אחת": הכרטיס הסגור שבתחתית המרכזת (עד 185 הכפתור היה בתוכו; עד 189 הוא ישב בסוף
  // "פירוט לפי מוצר", שנמחק ב-190) — פותחים אותו
  const openFull = async () => {
    const full = page.locator('#rcRangeResult details', { hasText: 'טבלה מלאה — כל החודש בפריסה אחת' }).last();
    await full.locator('> summary').click();
    await full.locator('table').waitFor();
  };
  // לחיצה על "תמונה להדפסה", עד שהתמונות מוכנות
  const openPreview = async pagesCount => {
    await page.evaluate(() => { window.__texts = []; });
    await page.locator('button[data-role="mtx-print"]').click();
    await page.locator('#mtxPrintModal').waitFor();
    await page.waitForFunction(n => { const st = window.t.state(); return st && !st.busy && document.querySelectorAll('#mtxPrintPages img').length === n && [...document.querySelectorAll('#mtxPrintPages img')].every(im => im.complete && im.naturalWidth > 0); }, pagesCount);
    return page.evaluate(() => window.t.state());
  };
  const visible = id => page.locator('#' + id).isVisible();
  return { context, page, text, noScroll, calcRange, openFull, openPreview, visible };
}

try {
  // ===== 1. המרכזת של ספטמבר: "תמונה להדפסה" הוא הדבר הראשון בתוצאה, מיד מתחת ל"חשב סכום" (v186) =====
  const a = await open();
  const { page } = a;
  await page.evaluate(() => window.t.history());
  const button = page.locator('button[data-role="mtx-print"]');
  assert.equal(await button.count(), 0, 'לפני חישוב אין כפתור הדפסה');
  // חודש בלי תנועה: התוצאה מוצגת, בלי כפתור — אין מה להדפיס
  await page.fill('#rcFrom', '2026-01-01'); await page.fill('#rcTo', '2026-01-31');
  await page.locator('#app button[data-role="rc-calc"]').click();
  await page.locator('#rcRangeResult').waitFor();
  assert.match(await a.text(page.locator('#rcRangeResult > div').first()), /^0 תעודות קליטה · 0 תעודות החזרה · 0 מוצרים$/);
  assert.equal(await button.count(), 0, 'חודש בלי תנועה — בלי כפתור');
  await a.calcRange('2026-09-01', '2026-09-30');
  const m = await page.evaluate(() => window.t.matrix());
  assert.deepEqual([m.rows, m.days.length, m.total], [25, 29, 14316.09]);
  assert.equal(await button.count(), 1, 'כפתור אחד בכל המסך');
  assert.equal(await a.text(button), 'תמונה להדפסה כל הטבלה על דף A4');
  assert.equal(await button.isVisible(), true, 'נראה מיד אחרי "חשב סכום", בלי לפתוח שום כרטיס');
  const place = await page.evaluate(() => {
    const res = document.getElementById('rcRangeResult'), b = res.querySelector('button[data-role="mtx-print"]'), calc = document.querySelector('#app button[data-role="rc-calc"]');
    const box = el => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, w: r.width, h: r.height }; };
    const cs = getComputedStyle(res), full = [...res.querySelectorAll('details')].filter(d => d.querySelector(':scope > summary').textContent.includes('טבלה מלאה — כל החודש בפריסה אחת')).pop();
    return { first: res.firstElementChild === b, inCard: !!b.closest('details'), b: box(b), calc: box(calc),
      inner: res.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
      // כל שאר חלקי התוצאה שעל המסך: איפה הם מתחילים
      others: [...res.children].filter(el => el !== b && el.getClientRects().length).map(el => el.getBoundingClientRect().top),
      titleSize: parseFloat(getComputedStyle(b.querySelector('span span')).fontSize), calcSize: parseFloat(getComputedStyle(calc).fontSize),
      full: { top: full.getBoundingClientRect().top, open: full.open, buttons: full.querySelectorAll('button').length },
      // v190: "סגור את ספטמבר 2026 מול החשבונית" — מיד מתחת לכפתור
      close: box(res.querySelector('button[data-role="rc-month-close"]').parentElement), closeNext: res.children[1] === res.querySelector('button[data-role="rc-month-close"]').parentElement };
  });
  assert.equal(place.first, true, 'הדבר הראשון בתיבת התוצאה');
  assert.equal(place.closeNext, true, 'v190: מיד אחריו — כרטיס סגירת החודש');
  assert.ok(place.close.top - place.b.bottom <= 16, 'צמוד לכפתור: ' + Math.round(place.close.top - place.b.bottom));
  assert.equal(place.inCard, false, 'לא בתוך כרטיס נפתח');
  assert.ok(place.b.top >= place.calc.bottom && place.b.top - place.calc.bottom <= 40, 'מיד מתחת ל"חשב סכום": ' + Math.round(place.b.top - place.calc.bottom) + ' נקודות');
  assert.ok(place.others.length >= 5 && place.others.every(top => top >= place.b.bottom), 'כל שאר התוצאה — הספירה, הסכום, ההסבר והפירוט — מתחתיו');
  assert.ok(Math.abs(place.b.w - place.inner) <= 1 && place.b.w >= 280, 'ברוחב מלא של התוצאה: ' + place.b.w + ' מתוך ' + place.inner);
  assert.ok(place.b.h >= 64 && place.b.h >= place.calc.h * 1.5, 'גבוה מ"חשב סכום" שמעליו: ' + place.b.h + ' מול ' + place.calc.h);
  assert.ok(place.titleSize > place.calcSize, 'והכותרת שלו בכתב גדול יותר: ' + place.titleSize + ' מול ' + place.calcSize);
  // המקום הישן: הכרטיס "טבלה מלאה" — סגור, מתחת לכפתור ולסגירת החודש, ובלי כפתור משלו. (עד 189 הוא ישב יותר ממסך שלם
  // למטה, בסוף "פירוט לפי מוצר"; מ-190 הפירוט נמחק והוא קרוב יותר — אבל הכפתור עדיין הדבר הראשון.)
  assert.ok(place.full.top > place.close.bottom && place.close.top >= place.b.bottom, 'הסדר: הכפתור, סגירת החודש, ואז "טבלה מלאה": ' + JSON.stringify([place.b, place.close, place.full.top]));
  assert.deepEqual([place.full.open, place.full.buttons], [false, 0]);
  await button.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shots + '/berman-v186-top.png' });
  // לחיצה עליו כשכל הכרטיסים סגורים — התצוגה המקדימה נפתחת (עד 185 היה צריך קודם לגלול ל"טבלה מלאה" ולפתוח אותה)
  const early = await a.openPreview(1);
  assert.deepEqual([early.pages.length, early.pages[0].name, early.pages[0].w], [1, 'berman-2026-09.png', 2970]);
  await page.locator('#mtxPrintClose').click();
  assert.equal(await a.visible('mtxPrintModal'), false);
  // "טבלה מלאה" עצמה לא השתנתה: גוללת לצדדים בתוך המסגרת שלה — ובלי כפתור; הכפתור שבראש התוצאה נשאר היחיד
  await a.openFull();
  const frame = await page.evaluate(() => { const t = document.querySelector('#rcRangeResult table'), box = t.parentElement;
    return { table: t.scrollWidth, box: box.clientWidth, buttons: t.closest('details').querySelectorAll('button').length }; });
  assert.ok(frame.table > frame.box * 2, 'הטבלה שבמסך רחבה פי כמה מהמסך וגוללת לצדדים (' + frame.table + ' מול ' + frame.box + ') — צילום מסך נותן רק חלק ממנה');
  assert.equal(frame.buttons, 0, 'בכרטיס "טבלה מלאה" אין כפתור'); assert.equal(await button.count(), 1);
  await a.noScroll('המרכזת עם הטבלה המלאה');
  // מה שכתוב בטבלה שבמסך, תא אחרי תא — להשוואה עם התמונה
  // (בלי סימני הכיוון הנסתרים שהדפדפן מוסיף למספר שלילי — בתמונה הם לא מצוירים)
  const screen = await page.evaluate(() => { const t = document.querySelector('#rcRangeResult table'), cells = tr => [...tr.children].map(td => td.innerText.replace(/[\u200e\u200f\u061c]/g, '').replace(/\s+/g, ' ').trim());
    return { head: cells(t.querySelector('thead tr')), body: [...t.querySelectorAll('tbody tr')].map(cells), foot: [...t.querySelectorAll('tfoot tr')].map(cells) }; });
  assert.equal(screen.body.length, 25); assert.equal(screen.head.length, 2 + 29 + 3);

  // ===== 2. לחיצה: תצוגה מקדימה עם דף A4 אחד לרוחב =====
  const st = await a.openPreview(1);
  assert.equal(st.landscape, true);
  assert.deepEqual([st.pages.length, st.pages[0].name, st.pages[0].w, st.pages[0].type], [1, 'berman-2026-09.png', 2970, 'image/png']);
  assert.ok(st.pages[0].h > 1900 && st.pages[0].h <= 2100, 'גובה הדף: ' + st.pages[0].h); assert.ok(st.pages[0].size > 20000, 'קובץ תמונה אמיתי: ' + st.pages[0].size);
  assert.equal(await a.text(page.locator('#mtxPrintTitle')), 'תמונה להדפסה');
  assert.equal(await a.text(page.locator('#mtxPrintSub')), 'ספטמבר 2026 · דף A4 לרוחב');
  const shown = await page.evaluate(() => { const im = document.querySelector('#mtxPrintPages img'), r = im.getBoundingClientRect(), box = document.querySelector('#mtxPrintModal').getBoundingClientRect();
    return { nw: im.naturalWidth, nh: im.naturalHeight, w: r.width, h: r.height, left: r.left, right: r.right, modalW: box.width, modalH: box.height, alt: im.alt }; });
  assert.deepEqual([shown.nw, shown.nh], [2970, st.pages[0].h]);
  assert.ok(shown.left >= 0 && shown.right <= 390 && shown.w > 330, 'התמונה כולה ברוחב הטלפון: ' + shown.left + '–' + shown.right);
  assert.ok(Math.abs(shown.w / shown.h - shown.nw / shown.nh) < 0.01, 'בלי עיוות');
  assert.deepEqual([shown.modalW, shown.modalH], [390, 860], 'התצוגה על כל המסך');
  assert.equal(shown.alt, 'מרכזת חודשית ברמן — ספטמבר 2026');
  // דפדפן רגיל בלי שיתוף קבצים: "הדפס" ו"הורד תמונה"
  assert.deepEqual([await a.visible('mtxPrintPrint'), await a.visible('mtxPrintSave'), await a.visible('mtxPrintShare')], [true, true, false]);
  assert.equal(await a.text(page.locator('#mtxPrintSave')), 'הורד תמונה'); assert.equal(await a.text(page.locator('#mtxPrintPrint')), 'הדפס');
  assert.equal(await a.text(page.locator('#mtxPrintHint')), '״הדפס״ פותח את חלון ההדפסה, על דף A4 לרוחב. ״הורד תמונה״ שומר בתיקיית ההורדות.');
  assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'mtxPrintClose', 'המיקוד עובר לחלון');
  await a.noScroll('התצוגה המקדימה');
  await page.screenshot({ path: shots + '/berman-v185-preview.png' });
  // הקשה על הדף מגדילה אותו פי שלושה — גוללים בתוכו, והמסך עצמו לא נגלל לצדדים; הנקודה שהוקשה נשארת במקומה; הקשה נוספת מחזירה
  assert.equal(await a.text(page.locator('#mtxPrintPages > div').last()), 'הקשה על הדף מגדילה אותו, והקשה נוספת מחזירה');
  const tap = { x: shown.left + shown.w * 0.8, y: (await page.locator('#mtxPrintPages img').boundingBox()).y + shown.h * 0.3 };
  const zoomState = () => page.evaluate(() => { const im = document.querySelector('#mtxPrintPages img'), r = im.getBoundingClientRect(), box = document.getElementById('mtxPrintPages');
    return { w: r.width, left: r.left, top: r.top, h: r.height, scrolls: box.scrollWidth > box.clientWidth + 1, cursor: im.style.cursor }; });
  await page.mouse.click(tap.x, tap.y);
  const zoomed = await zoomState();
  assert.ok(Math.abs(zoomed.w - shown.w * 3) < 2, 'הדף גדל פי שלושה: ' + zoomed.w); assert.equal(zoomed.scrolls, true); assert.equal(zoomed.cursor, 'zoom-out');
  assert.ok(Math.abs(zoomed.left + zoomed.w * 0.8 - tap.x) < 3, 'הנקודה שהוקשה נשארה מתחת לאצבע: ' + (zoomed.left + zoomed.w * 0.8) + ' מול ' + tap.x);
  await a.noScroll('התצוגה המקדימה, מוגדלת');
  await page.screenshot({ path: shots + '/berman-v185-preview-zoom.png' });
  await page.mouse.click(tap.x, tap.y);
  const fit = await zoomState();
  assert.ok(Math.abs(fit.w - shown.w) < 1 && Math.abs(fit.left - shown.left) < 1 && !fit.scrolls, 'הקשה נוספת מחזירה לרוחב המסך'); assert.equal(fit.cursor, 'zoom-in');

  // ===== 3. מה שבתמונה הוא מה שבמסך =====
  const drawn = await page.evaluate(() => window.__texts.slice());
  const geo = await page.evaluate(() => window.t.draw(0).geo);
  assert.deepEqual([geo.width, geo.height, geo.x0, geo.x1], [2970, st.pages[0].h, 70, 2900]);
  assert.deepEqual(geo.cols.map(c => c.kind), ['name', 'list'].concat(m.days.map(() => 'day'), ['qty', 'unit', 'amount']));
  assert.deepEqual(geo.cols.filter(c => c.kind === 'day').map(c => c.day), m.days);
  const colOf = t => columnOf(geo, t);
  // הטקסטים של תא: מלמעלה למטה, במינוס רגיל כמו במסך
  const cellText = (list, k) => list.filter(t => colOf(t) === k).sort((x, y) => x.y - y.y).map(t => t.text.replace(MINUS, '-'));
  const bodyRow = i => drawn.filter(t => t.y > geo.bodyTop + i * geo.rowH && t.y < geo.bodyTop + (i + 1) * geo.rowH);
  let compared = 0;
  screen.body.forEach((cells, i) => {
    const row = bodyRow(i);
    cells.forEach((onScreen, k) => {
      const inImage = cellText(row, k);
      if (k === 0) { // שם וקוד: במסך "שם קוד", בתמונה השם ומתחתיו הקוד (ואחריו הסימונים, כמו "מבצע")
        assert.equal(inImage.length, 2);
        const code = inImage[1].split(' · ')[0], name = inImage[0];
        assert.ok(onScreen.endsWith(' ' + code), 'הקוד: ' + onScreen + ' / ' + inImage[1]);
        assert.ok(name.endsWith('…') ? onScreen.startsWith(name.slice(0, -1)) : onScreen.startsWith(name), 'השם: ' + onScreen + ' / ' + name);
      } else assert.equal(inImage.join(' ') || '·', onScreen, 'שורה ' + (i + 1) + ', עמודה ' + (k + 1) + ' (' + screen.head[k] + ')');
      compared++;
    });
  });
  screen.foot.forEach((cells, i) => {
    const row = drawn.filter(t => t.y > geo.footTop + i * geo.footH && t.y < geo.footTop + (i + 1) * geo.footH);
    cells.forEach((onScreen, k) => { assert.equal(cellText(row, k).join(' '), onScreen.replace(/\s*\(מעוגל\)/, k === 0 && i === 1 ? ' (מעוגל)' : ''), 'סה״כ ' + (i + 1) + ', עמודה ' + (k + 1)); compared++; });
  });
  assert.equal(compared, 27 * 34, 'כל 918 התאים של הטבלה הושוו');
  // הכותרות: כמו במסך (מספר היום ומתחתיו היום בשבוע)
  const headRow = drawn.filter(t => t.y > geo.top && t.y < geo.bodyTop);
  screen.head.forEach((onScreen, k) => assert.equal(cellText(headRow, k).join(' '), onScreen, 'כותרת עמודה ' + (k + 1)));
  // שום טקסט לא יוצא מהעמודה שלו — במידות האמיתיות של הדפדפן
  assert.ok(assertInColumns(drawn, geo, 'ספטמבר') > 500, 'כל הטקסטים של הטבלה נבדקו');
  assert.equal(drawn[0].text, 'מרכזת חודשית ברמן — ספטמבר 2026');
  assert.ok(drawn.some(t => t.text === 'צפוי בחשבונית: ₪14,316.09 לפני מע״מ · ₪16,892.99 כולל מע״מ'), 'הסכום הצפוי בחשבונית בראש הדף');
  assert.ok(drawn.some(t => /^מיני מרקט שלום · הופק ב-\d{1,2}\.\d{1,2}\.\d{4} \d{2}:\d{2}$/.test(t.text)), 'מי הפיק ומתי');
  // התמונה עצמה: זהה נקודה-נקודה לדף שמצויר שוב (עד סוף הטבלה — מתחתיה כתובה השעה), שוליים לבנים, מסגרת שחורה
  const pixels = await page.evaluate(async () => {
    const im = document.querySelector('#mtxPrintPages img'), again = window.t.draw(0), g = again.geo;
    const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(im, 0, 0);
    const one = ctx.getImageData(0, 0, cv.width, g.bottom + 3).data, two = again.cv.getContext('2d').getImageData(0, 0, cv.width, g.bottom + 3).data;
    let diff = 0, dark = 0, grey = 0;
    for (let i = 0; i < one.length; i += 4) { if (one[i] !== two[i] || one[i + 1] !== two[i + 1] || one[i + 2] !== two[i + 2]) diff++; if (one[i] < 60) dark++; if (one[i] !== one[i + 1] || one[i] !== one[i + 2]) grey++; }
    const at = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data.slice(0, 3));
    const white = (x, y, w, h) => { const d = ctx.getImageData(x, y, w, h).data; for (let i = 0; i < d.length; i += 4) if (d[i] !== 255 || d[i + 1] !== 255 || d[i + 2] !== 255) return false; return true; };
    const midY = Math.round((g.top + g.bottom) / 2);
    return { diff, dark: dark / (one.length / 4), colored: grey, corners: [at(3, 3), at(cv.width - 4, 3), at(3, cv.height - 4), at(cv.width - 4, cv.height - 4)],
      margins: [white(0, 0, 60, cv.height), white(cv.width - 60, 0, 60, cv.height), white(0, 0, cv.width, 60), white(0, cv.height - 60, cv.width, 60)],
      frame: [at(g.x0, midY), at(g.x1, midY), at(Math.round((g.x0 + g.x1) / 2), g.top), at(Math.round((g.x0 + g.x1) / 2), g.bottom)] };
  });
  assert.equal(pixels.diff, 0, 'התמונה שבתצוגה היא הדף המלא, כמו שצויר');
  assert.ok(pixels.dark > 0.02 && pixels.dark < 0.3, 'דף לבן עם טקסט וקווים בשחור: ' + pixels.dark);
  assert.equal(pixels.colored, 0, 'בלי צבע — שחור, לבן והחלקת קצוות בלבד');
  assert.deepEqual(pixels.corners, [[255, 255, 255], [255, 255, 255], [255, 255, 255], [255, 255, 255]]);
  assert.deepEqual(pixels.margins, [true, true, true, true], 'שוליים לבנים מסביב — מדפסת לא מדפיסה עד קצה הדף');
  assert.deepEqual(pixels.frame, [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], 'מסגרת שחורה סביב הטבלה');

  // ===== 4. "הורד תמונה": קובץ PNG בשם החודש =====
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#mtxPrintSave').click()]);
  assert.equal(download.suggestedFilename(), 'berman-2026-09.png');
  const saved = path.join(tmp, 'month.png'); await download.saveAs(saved);
  const png = pngSize(saved);
  assert.deepEqual([png.w, png.h], [2970, st.pages[0].h]); assert.equal(png.bytes, st.pages[0].size);
  await page.locator('#toast').waitFor();
  assert.equal(await a.text(page.locator('#toastMsg')), 'התמונה ירדה — פתח אותה מהקבצים/הורדות');
  const stack = await page.evaluate(() => [getComputedStyle(document.getElementById('toast')).zIndex, getComputedStyle(document.getElementById('mtxPrintModal')).zIndex].map(Number));
  assert.ok(stack[0] > stack[1], 'ההודעה מעל התצוגה המקדימה');
  fs.copyFileSync(saved, shots + '/berman-v185-month.png');

  // ===== 5. "הדפס": דף A4 אחד לרוחב, ובו רק התמונה =====
  await page.locator('#mtxPrintPrint').click();
  await page.waitForFunction(() => window.__prints.length === 1);
  assert.deepEqual(await page.evaluate(() => window.__prints[0]), { printing: true, images: 1, page: '@page { size: A4 landscape; margin: 0; }' });
  await page.emulateMedia({ media: 'print' });
  const onPaper = await page.evaluate(() => { const show = el => getComputedStyle(el).display, im = document.querySelector('#mtxPrintSheet img').getBoundingClientRect();
    return { shown: [...document.body.children].filter(el => !['SCRIPT', 'STYLE'].includes(el.tagName) && show(el) !== 'none').map(el => el.id), sheet: show(document.getElementById('mtxPrintSheet')), ratio: im.width / document.documentElement.clientWidth }; });
  assert.deepEqual(onPaper.shown, ['mtxPrintSheet'], 'על הנייר רק דפי התמונה — לא המסך ולא התצוגה המקדימה');
  assert.equal(onPaper.sheet, 'block'); assert.ok(onPaper.ratio > 0.98 && onPaper.ratio <= 0.991, 'התמונה ברוחב הדף: ' + onPaper.ratio);
  const pdf = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  assert.equal(pdf.count, 1, 'דף אחד, בלי דף ריק אחריו');
  assert.deepEqual(pdf.boxes[0], [842, 595], 'A4 לרוחב');
  await page.emulateMedia({ media: null });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  assert.deepEqual(await page.evaluate(() => [document.body.classList.contains('mtx-printing'), document.querySelectorAll('#mtxPrintSheet img').length, document.getElementById('mtxPrintPageStyle').textContent]), [false, 0, ''], 'אחרי ההדפסה המסך חוזר');
  assert.equal(await a.visible('mtxPrintModal'), true);
  // הדפסה רגילה של המסך (בלי "הדפס" של הטבלה) לא מושפעת מהכללים האלה
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('app')).display !== 'none' && getComputedStyle(document.getElementById('mtxPrintSheet')).display === 'none'), true);
  await page.emulateMedia({ media: null });

  // ===== 6. המסך שמאחור מצויר מחדש (עדכון מהענן) — התצוגה נשארת; נסגרת ב-X וב-Escape =====
  await page.evaluate(() => window.t.rerender());
  assert.equal(await a.visible('mtxPrintModal'), true, 'ציור מחדש של המסך לא סוגר את התצוגה');
  assert.equal(await page.evaluate(() => { const im = document.querySelector('#mtxPrintPages img'); return !!im && im.complete && im.naturalWidth; }), 2970);
  assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden', 'המסך שמאחור לא נגלל');
  await page.locator('#mtxPrintClose').click();
  assert.equal(await a.visible('mtxPrintModal'), false);
  assert.deepEqual(await page.evaluate(() => [window.t.state(), document.querySelectorAll('#mtxPrintPages img').length, document.body.style.overflow]), [null, 0, '']);
  // (הציור מחדש של המסך מאפס את המרכזת שמאחור, כמו תמיד — מחשבים שוב, והכפתור שוב בראש התוצאה)
  assert.equal(await button.count(), 0);
  await a.calcRange('2026-09-01', '2026-09-30');
  await a.openPreview(1);
  await page.keyboard.press('Escape');
  await page.locator('#mtxPrintModal').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => window.t.state()), null);
  await a.noScroll('אחרי הסגירה');

  // ===== 7. טווח קצר: דף לאורך =====
  await a.calcRange('2026-09-06', '2026-09-11');
  const week = await a.openPreview(1);
  assert.equal(week.landscape, false);
  assert.deepEqual([week.pages[0].name, week.pages[0].w], ['berman-2026-09-06_2026-09-11.png', 2100]); assert.ok(week.pages[0].h < 2970);
  assert.equal(await a.text(page.locator('#mtxPrintSub')), '6.9.2026 עד 11.9.2026 · דף A4 לאורך');
  const tall = await page.evaluate(() => { const r = document.querySelector('#mtxPrintPages img').getBoundingClientRect(); return [r.left >= 0, r.right <= 390]; });
  assert.deepEqual(tall, [true, true]);
  // גם בדף לאורך (כתב בגודל מלא, עמודות רחבות יותר): כל הימים של הטווח, ושום טקסט לא יוצא מהעמודה שלו
  const weekDrawn = await page.evaluate(() => window.__texts.slice());
  const weekGeo = await page.evaluate(() => window.t.draw(0).geo), weekM = await page.evaluate(() => window.t.matrix());
  assert.deepEqual([weekGeo.width, weekGeo.height], [2100, week.pages[0].h]);
  assert.deepEqual(weekGeo.cols.filter(c => c.kind === 'day').map(c => c.day), weekM.days); assert.ok(weekM.days.length >= 4 && weekM.days.length <= 6, 'ימי התנועה של השבוע: ' + weekM.days.length);
  assert.deepEqual(weekGeo.rows, [0, weekM.rows]);
  assert.ok(assertInColumns(weekDrawn, weekGeo, 'שבוע, דף לאורך') > 50);
  assert.deepEqual(namesOf(weekDrawn, weekGeo).map(x => x.code), (await page.evaluate(() => window.t.rows())).map(r => r.code), 'כל המוצרים של השבוע, בסדר של הטבלה');
  await page.locator('#mtxPrintPrint').click();
  await page.waitForFunction(() => window.__prints.length === 2);
  assert.equal(await page.evaluate(() => window.__prints[1].page), '@page { size: A4 portrait; margin: 0; }');
  await page.emulateMedia({ media: 'print' });
  const pdfTall = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  assert.equal(pdfTall.count, 1); assert.deepEqual(pdfTall.boxes[0], [595, 842], 'A4 לאורך');
  await page.emulateMedia({ media: null });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.locator('#mtxPrintClose').click();

  // ===== 8. הרבה מוצרים: שני דפים — שתי תמונות, שני קבצים, שני דפי הדפסה =====
  await a.calcRange('2026-09-01', '2026-09-30');
  assert.equal(await page.evaluate(() => window.t.many()), 58);
  const two = await a.openPreview(2);
  assert.deepEqual(two.pages.map(p => p.name), ['berman-2026-09-1.png', 'berman-2026-09-2.png']);
  assert.ok(two.pages.every(p => p.w === 2970 && p.h <= 2100));
  assert.equal(await a.text(page.locator('#mtxPrintSub')), 'ספטמבר 2026 · 2 דפי A4 לרוחב');
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#mtxPrintPages figcaption')].map(x => x.textContent)), ['דף 1 מתוך 2', 'דף 2 מתוך 2']);
  assert.equal(await a.text(page.locator('#mtxPrintSave')), 'הורד תמונות');
  // מה שצויר בכל דף: לכל דף הכותרת שלו, והשורות שלו — 29 הראשונות בדף הראשון, 29 האחרות בשני (לא אותן שורות פעמיים)
  const twoDrawn = await page.evaluate(() => window.__texts.slice());
  const starts = twoDrawn.map((t, i) => t.text === 'מרכזת חודשית ברמן — ספטמבר 2026' ? i : -1).filter(i => i >= 0);
  assert.equal(starts.length, 2, 'כותרת בראש כל דף'); assert.equal(starts[0], 0);
  const sheets = [twoDrawn.slice(0, starts[1]), twoDrawn.slice(starts[1])];
  const geos = await page.evaluate(() => [0, 1].map(i => window.t.draw(i).geo)), allRows = await page.evaluate(() => window.t.rows());
  assert.deepEqual(geos.map(g => g.rows), [[0, 29], [29, 58]]); assert.deepEqual(geos.map(g => g.height), two.pages.map(p => p.h));
  sheets.forEach((list, s) => {
    assert.ok(assertInColumns(list, geos[s], 'דף ' + (s + 1) + ' מתוך 2') > 500);
    assert.deepEqual(namesOf(list, geos[s]).map(x => x.code), allRows.slice(geos[s].rows[0], geos[s].rows[1]).map(r => r.code), 'השורות של דף ' + (s + 1));
    assert.ok(list.some(t => / · דף \d מתוך 2$/.test(t.text) && t.text.endsWith('דף ' + (s + 1) + ' מתוך 2')), 'בתחתית הדף: דף ' + (s + 1) + ' מתוך 2');
  });
  // שורות הסה״כ רק בדף האחרון
  assert.deepEqual(sheets.map(list => list.some(t => t.text === 'סה״כ כמות')), [false, true]);
  // שם ארוך מדי נחתך ב"…" בתוך העמודה שלו (ולא נכתב על העמודות שלידו); הקוד שמתחתיו שלם
  assert.equal(allRows[40].name, LONG_NAME);
  const long = namesOf(sheets[1], geos[1])[40 - 29];
  assert.ok(long.name.endsWith('…') && long.name.length > 12 && LONG_NAME.startsWith(long.name.slice(0, -1).trim()), 'השם הארוך נחתך: ' + long.name);
  assert.ok(long.box.left >= geos[1].cols[0].l && long.box.right <= geos[1].cols[0].r, 'ונשאר בעמודת השם');
  assert.equal(long.code, allRows[40].code);
  const files = []; const onDownload = d => files.push(d); page.on('download', onDownload);
  await page.locator('#mtxPrintSave').click();
  await page.waitForFunction(() => document.getElementById('toastMsg').textContent === '2 תמונות ירדו — פתח אותן מהקבצים/הורדות');
  for (let i = 0; i < 50 && files.length < 2; i++) await page.waitForTimeout(100);
  page.off('download', onDownload);
  assert.deepEqual(files.map(d => d.suggestedFilename()).sort(), ['berman-2026-09-1.png', 'berman-2026-09-2.png']);
  for (const d of files) { const f = path.join(tmp, d.suggestedFilename()); await d.saveAs(f); assert.equal(pngSize(f).w, 2970); }
  await page.locator('#mtxPrintPrint').click();
  await page.waitForFunction(() => window.__prints.length === 3);
  assert.equal(await page.evaluate(() => window.__prints[2].images), 2);
  await page.emulateMedia({ media: 'print' });
  const pdfTwo = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  assert.equal(pdfTwo.count, 2, 'דף לכל תמונה, בלי דף ריק'); assert.deepEqual(pdfTwo.boxes, [[842, 595], [842, 595]]);
  await page.emulateMedia({ media: null });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.locator('#mtxPrintClose').click();
  assert.equal(documents.size, 0, 'שום דבר לא נכתב לענן: ' + [...documents.keys()].join(', '));
  await a.context.close();

  // ===== 9. אייפון: כפתור אחד, "שתף / שמור תמונה", וחלון השיתוף מקבל את קובץ התמונה =====
  const b = await open({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', hasTouch: true, isMobile: true }, () => {
    window.__shared = [];
    navigator.canShare = data => !!(data && data.files && data.files.length && data.files.every(f => f instanceof File));
    navigator.share = async data => { const out = []; for (const f of data.files) { const head = new Uint8Array(await f.slice(0, 24).arrayBuffer()); out.push({ name: f.name, type: f.type, size: f.size, sig: Array.from(head.slice(0, 8)), w: new DataView(head.buffer).getUint32(16), h: new DataView(head.buffer).getUint32(20) }); }
      window.__shared.push({ files: out, keys: Object.keys(data), active: navigator.userActivation ? navigator.userActivation.isActive : null }); };
  });
  await b.calcRange('2026-09-01', '2026-09-30');
  await b.noScroll('אייפון: המרכזת');
  const ios = await b.openPreview(1);
  assert.deepEqual([await b.visible('mtxPrintPrint'), await b.visible('mtxPrintSave'), await b.visible('mtxPrintShare')], [false, false, true], 'באייפון רק "שתף / שמור תמונה" — חלון השיתוף שם שומר וגם מדפיס');
  assert.equal(await b.text(b.page.locator('#mtxPrintShare')), 'שתף / שמור תמונה');
  assert.equal(await b.text(b.page.locator('#mtxPrintHint')), 'בחלון השיתוף: ״הדפס״ שולח למדפסת, ״שמור תמונה״ שומר בתמונות. אפשר גם לחיצה ארוכה על התמונה.');
  const shareBox = await b.page.locator('#mtxPrintShare').boundingBox();
  assert.ok(shareBox.width > 300 && shareBox.y > 700 && shareBox.y + shareBox.height <= 860, 'כפתור רחב בתחתית המסך: ' + JSON.stringify(shareBox));
  await b.page.locator('#mtxPrintShare').tap();
  await b.page.waitForFunction(() => window.__shared.length === 1);
  const shared = await b.page.evaluate(() => window.__shared[0]);
  assert.deepEqual(shared.keys, ['files'], 'משתפים רק את הקובץ — כדי שבחלון השיתוף יופיעו "שמור תמונה" ו"הדפס"');
  assert.deepEqual(shared.files.map(f => [f.name, f.type, f.w, f.h]), [['berman-2026-09.png', 'image/png', 2970, ios.pages[0].h]]);
  assert.deepEqual(shared.files[0].sig, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'קובץ PNG אמיתי');
  assert.equal(shared.files[0].size, ios.pages[0].size);
  assert.notEqual(shared.active, false, 'השיתוף נקרא ישר מהלחיצה (אחרת אייפון חוסם אותו)');
  assert.equal(await b.visible('mtxPrintModal'), true);
  // (הודעה אחרת של האפליקציה יכולה להיות על המסך — בבדיקה ה-service worker חסום)
  assert.doesNotMatch(await b.page.evaluate(() => document.getElementById('toastMsg').textContent), /תמונ|ירד/, 'שיתוף שהצליח — בלי הודעת הורדה');
  assert.equal(await b.page.evaluate(() => document.querySelectorAll('a[download]').length), 0);
  // התמונה בתצוגה היא <img> רגיל — לחיצה ארוכה עליה באייפון מציעה "שמור בתמונות"
  assert.equal(await b.page.evaluate(() => { const im = document.querySelector('#mtxPrintPages img'); return im.tagName + ' ' + im.src.slice(0, 5); }), 'IMG blob:');
  await b.noScroll('אייפון: התצוגה המקדימה');
  await b.page.screenshot({ path: shots + '/berman-v185-iphone.png' });
  await b.page.locator('#mtxPrintClose').tap();
  assert.equal(await b.visible('mtxPrintModal'), false);
  await b.context.close();

  assert.equal(documents.size, 0, 'שום דבר לא נכתב לענן');
  assert.deepEqual(errors, []);
  console.log('✓ v185–v186 בדפדפן: "תמונה להדפסה" הוא הדבר הראשון בתוצאת המרכזת (מיד מתחת ל"חשב סכום", ברוחב מלא, בלי לפתוח שום כרטיס) — כל הטבלה של ספטמבר (25 מוצרים × 29 ימים) על דף A4 אחד לרוחב, תא אחרי תא כמו במסך; הורדה כ-berman-2026-09.png, הדפסה על דף אחד, שיתוף באייפון; טווח קצר לאורך, והרבה מוצרים בשני דפים');
} finally {
  await browser.close();
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
