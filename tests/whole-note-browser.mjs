// v177 — תעודה ארוכה שחולקה מוצגת כתעודה אחת: בדפדפן אמיתי (Chromium), ברוחב טלפון (390px), עם צינור התמונה האמיתי
// (פענוח, זיהוי הנייר, חיתוך, חלוקה). 29.11.2026, בעל העסק: "אני מצלם, הוא חותך לי ומעלה רק חצי אחד, וצילמתי תעודה שלמה" —
// שני החלקים נשלחו, אבל מסך האישור והכרטיס הציגו רק את הראשון. כאן נמדד מה שבאמת על המסך (מלבני התמונות), לא רק הקוד:
// - תעודה ארוכה, צילום ישר: במסך האישור שתי התמונות שנשלחות מוצגות זו מתחת לזו — אותו רוחב, בלי רווח ובלי חפיפה, כולן
//   בתוך אזור התמונה ובגודל המרבי שנכנס בו, כל אחת גלויה (לא מכוסה); התמונה הבודדת מוסתרת; "זו כל התעודה שצילמת",
//   "אשר את כל התעודה"; בלי גלילה לצדדים.
// - "סובב ימינה" בלחיצה אמיתית: התעודה שוכבת, החלקים זה לצד זה (ראש הצילום בצד ימין); "סובב שמאלה" מחזיר.
// - "אשר": בקשה אחת עם שני עמודים; בזמן הקריאה הכרטיס מציג את כל התעודה (64 פיקסל רוחב, שתי תמונות זו מתחת לזו)
//   וכתוב "כל התעודה נשלחה — ב-2 חלקים, כי היא ארוכה."
// - תעודה ארוכה נוספת, "חתוך תמונה": הצילום המלא מחליף את החלקים והמסגרת נפתחת עליו; גרירת פינה באצבע (עכבר) ו"אשר
//   חיתוך והמשך" — עמוד אחד נשלח, חתוך לפי המסגרת.
// - תעודה קצרה (עמוד אחד): מסך האישור מציג את התמונה הבודדת כמו תמיד, והתמונה הממוזערת מציגה את כולה (object-contain).
// - בלי שגיאות דף.
// Run: node tests/whole-note-browser.mjs (Playwright + Chromium; BERMAN_CHROMIUM optional; BERMAN_TEST_APP — קובץ אפליקציה אחר)
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { html, moduleSource, fixture } from './receipt-scan-harness.mjs';
import { delivery, TODAY } from './one-button-helpers.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const fx = fixture();
const data = { products: fx.products, promos: fx.promos, paper: delivery('77001234') };
const documents = new Map();
const rpc = async (operation, args = {}) => {
  if (operation === 'read') return documents.get(args.path) ?? null;
  if (operation === 'commit' || operation === 'batch') for (const [p, value, op] of args.writes) { if (op === 'delete') documents.delete(p); else documents.set(p, structuredClone(value)); }
  return true;
};
const setup = `
const initializeApp = () => ({}), getAuth = () => ({currentUser:{uid:'whole-note',getIdToken:async()=> 'test'}});
const initializeFirestore = () => ({}), getFirestore = () => ({});
const persistentLocalCache = () => ({}), persistentMultipleTabManager = () => ({});
const signInAnonymously = async () => ({}), onAuthStateChanged = () => {};
const doc = (_db, ...path) => path.join('/');
const snapshot = value => ({exists:()=>value!==null,data:()=>structuredClone(value),metadata:{fromCache:false,hasPendingWrites:false}});
const getDoc = async path => snapshot(await window.__sharedRpc('read',{path}));
const onSnapshot = () => () => {};
const runTransaction = async(_db,body)=>{const writes=[];const value=await body({get:getDoc,set:(path,value)=>writes.push([path,value]),update:(path,value)=>writes.push([path,value]),delete:path=>writes.push([path,null,'delete'])});await window.__sharedRpc('commit',{writes});return value;};
const serverTimestamp=()=>({__serverTimestamp:true}); // v179: אישור המחיקה נושא את שעת השרת
const writeBatch=()=>{const writes=[];return{set:(path,value)=>writes.push([path,value]),update:(path,value)=>writes.push([path,value]),delete:path=>writes.push([path,null,'delete']),commit:()=>window.__sharedRpc('batch',{writes})};};
const setDoc=(path,value)=>window.__sharedRpc('batch',{writes:[[path,value]]});
const updateDoc=(path,value)=>window.__sharedRpc('batch',{writes:[[path,value]]});
const deleteDoc=path=>window.__sharedRpc('batch',{writes:[[path,null,'delete']]});
`;
const replay = `
const D = ${JSON.stringify(data)};
products = D.products; promos = D.promos; receipts = []; returns = []; papers = [];
todayStr = () => '${TODAY}'; ledgerInvalidate();
window.__scans = []; window.__gate = null;
window.fetch = async (url, options) => {
  if (String(url) !== AI_SCAN_WORKER_URL) throw new Error('External network is forbidden in local replay: ' + url);
  const body = JSON.parse(options.body), n = window.__scans.push(body);
  if (window.__gate) await window.__gate.promise; // הבקשה מוחזקת — הכרטיס נשאר ב"קורא…"
  const payload = structuredClone(D.paper), d = payload.scan.documents[0];
  d.pageCount = body.documents[0].pages.length; // השרת האמיתי מחזיר בדיוק את מספר התמונות שקיבל
  d.docNumber = String(77001233 + n); payload.requestId = 'req-' + n;
  return { ok: true, status: 200, json: async () => payload };
};
// נייר מסונתז (כמו ב-photo-confirm-browser): רקע אפור, נייר בהיר, שורות של "אותיות" 5×7 במילים; השליש העליון צפוף יותר.
window.t = {
  bytes: async ({ u = 8, seed = 7 } = {}) => {
    const W = 3000, H = 4000, paper = { x: 900, y: 300, w: 1200, h: 3400 };
    let s = seed >>> 0; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(100,100,100)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgb(240,240,240)'; g.fillRect(paper.x, paper.y, paper.w, paper.h);
    g.fillStyle = 'rgb(60,60,60)';
    const cellW = 6 * u, rowStep = 12 * u, cols = Math.floor(paper.w * 0.88 / cellW), rows = Math.floor(paper.h * 0.94 / rowStep);
    const left = paper.x + Math.round(paper.w * 0.06), top = paper.y + Math.round(paper.h * 0.03);
    for (let r = 0; r < rows; r++) {
      const fill = r < rows * 0.3 ? 0.62 : 0.3; let word = 0;
      for (let col = 0; col < cols; col++) {
        if (word <= 0) { word = 3 + Math.floor(rnd() * 6); continue; }
        word--;
        for (let gy = 0; gy < 7; gy++) for (let gx = 0; gx < 5; gx++) if (rnd() < fill) g.fillRect(left + col * cellW + gx * u, top + r * rowStep + gy * u, u, u);
      }
    }
    const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.9));
    return new Uint8Array(await blob.arrayBuffer());
  },
  photo: async options => {
    const bytes = await window.t.bytes(options);
    let text = ''; for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(text);
  },
  // לא כל פריסה מסונתזת עוברת את הזיהוי, וזה תלוי גם בגרסת הדפדפן — הבדיקה בוחרת זרעים שבהם הצילום מתחלק / נחתך
  picks: async ({ u, want, count }) => {
    const found = [];
    for (const seed of [7, 11, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61]) {
      const made = [].concat(await aiCompressInvoiceImage(new File([await window.t.bytes({ u, seed })], 'pick.jpg', { type: 'image/jpeg' })));
      if (made[0].cropInfo.reason === want && !made[0].autoRotated && made.length === (want === 'split' ? 2 : 1)) found.push(seed);
      if (found.length >= count) break;
    }
    return found;
  },
  hold: () => { let release; const promise = new Promise(res => { release = res; }); window.__gate = { promise, release }; },
  release: () => { const gate = window.__gate; window.__gate = null; if (gate) gate.release(); },
  state: () => ({ view: currentView, session: aiOrientationSession ? { paper: !!aiOrientationSession.paper, crop: !!aiOrientationSession.cropMode } : null, obusy: !!aiOrientationBusy,
    scans: window.__scans.map(body => body.documents[0].pages.length), busy: !!(paperIntake && paperIntake.busy),
    items: paperIntake ? paperIntake.items.map(x => ({ status: x.status,
      pages: paperItemPages(x).map(p => ({ rotation: p.rotation, reason: p.cropInfo && p.cropInfo.reason, split: p.split ? [p.split.index, p.split.count] : null, region: p.sourceRegion })) })) : [] }),
  pending: () => { const it = paperIntake && paperIntake.items.find(x => x.status === 'photo'); return it ? paperItemPages(it).map(p => p.dataUrl) : []; },
  sent: i => window.__scans[i].documents[0].pages,
  crop: () => aiCropState ? { w: aiCropState.w, h: aiCropState.h, rect: { ...aiCropState.rect } } : null,
  size: dataUrl => new Promise((res, rej) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = rej; i.src = dataUrl; }),
  // מה שעל המסך: מלבן אזור התמונה, מלבני התמונות שבציור (ומה שנמצא בנקודת האמצע של כל אחת), והאם התמונה הבודדת מוצגת
  shown: selector => {
    const rect = el => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
    const host = document.querySelector(selector), svg = host && host.querySelector('svg');
    const images = svg ? Array.from(svg.querySelectorAll('image')).map(el => { const b = rect(el), top = document.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2); return { href: el.getAttribute('href'), box: b, onTop: top === el }; }) : [];
    const single = document.getElementById('aiOrientationImage');
    return { host: host ? rect(host) : null, hostShown: !!host && getComputedStyle(host).display !== 'none', frame: host && host.parentElement ? rect(host.parentElement) : null,
      images, lines: svg ? svg.querySelectorAll('line').length : 0, single: getComputedStyle(single).display !== 'none', singleSrc: single.getAttribute('src') };
  }
};
setView('receiving'); window.t.loaded = true;
`;
const css = `.hidden{display:none!important}.flex{display:flex}.flex-col{flex-direction:column}.flex-1{flex:1 1 0%}.min-h-0{min-height:0}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.grid{display:grid}.grid-cols-2{grid-template-columns:repeat(2,minmax(0,1fr))}.col-span-2{grid-column:span 2/span 2}.gap-2{gap:.5rem}.fixed{position:fixed}.absolute{position:absolute}.relative{position:relative}.inset-0{inset:0}.w-full{width:100%}.h-full{height:100%}.p-3{padding:.75rem}.object-contain{object-fit:contain}.overflow-hidden{overflow:hidden}.items-center{align-items:center}.justify-center{justify-content:center}.z-\\[95\\]{z-index:95}.bg-slate-950{background:#020617}.bg-white{background:#fff}.text-white{color:#fff}.w-16{width:4rem}.h-20{height:5rem}.object-cover{object-fit:cover}*{box-sizing:border-box}button{min-height:44px}img{max-width:100%}`;
const pageHtml = html.replace(/<script\s+src="https:[^"]+"><\/script>/g, '').replace(/<link[^>]+(?:href="https:[^"]+"|rel="manifest")[^>]*>/g, '')
  .replace(/<script type="module">[\s\S]*?<\/script>/, () => '<script type="module">' + setup + moduleSource + replay + '</script>')
  .replace('</head>', '<style>' + css + '</style></head>');
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' data: blob:; worker-src 'none'");
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(pageHtml); }
  else { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true, executablePath: process.env.BERMAN_CHROMIUM, args: ['--no-sandbox'] });
const errors = [];
const near = (a, b, tolerance = 1.5) => Math.abs(a - b) <= tolerance;
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 860 }, serviceWorkers: 'block', locale: 'he-IL', timezoneId: 'Asia/Jerusalem' });
  await context.exposeBinding('__sharedRpc', (_source, operation, args) => rpc(operation, args));
  await context.route('**/*', route => { const u = route.request().url(); if (u.startsWith(url) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue(); return route.abort(); });
  const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.waitForFunction(() => window.t && window.t.loaded);
  const state = () => page.evaluate(() => window.t.state());
  const shown = selector => page.evaluate(sel => window.t.shown(sel), selector);
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const text = async selector => (await page.locator(selector).innerText()).replace(/\s+/g, ' ').trim();
  const modalOpen = () => page.waitForSelector('#aiOrientationModal:not(.hidden)');
  const modalClosed = () => page.waitForSelector('#aiOrientationModal.hidden', { state: 'attached' });
  const settled = () => page.waitForFunction(() => !window.t.state().obusy);
  const shoot = async options => {
    const base64 = await page.evaluate(o => window.t.photo(o), options);
    await page.setInputFiles('#paperCamGlobal', { name: 'paper-' + options.u + '-' + options.seed + '.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') });
    await modalOpen();
  };
  // כל התמונות בתוך המסגרת, ובגודל המרבי שנכנס בה (כמו object-contain על התעודה כולה)
  const fits = (view, label) => {
    const frame = view.frame, pad = 12; // p-3
    const inner = { x: frame.x + pad, y: frame.y + pad, w: frame.w - 2 * pad, h: frame.h - 2 * pad };
    const x0 = Math.min(...view.images.map(i => i.box.x)), y0 = Math.min(...view.images.map(i => i.box.y));
    const x1 = Math.max(...view.images.map(i => i.box.x + i.box.w)), y1 = Math.max(...view.images.map(i => i.box.y + i.box.h));
    assert.ok(x0 >= inner.x - 1 && y0 >= inner.y - 1 && x1 <= inner.x + inner.w + 1 && y1 <= inner.y + inner.h + 1, label + ': כל התעודה בתוך אזור התמונה');
    assert.ok(near(x1 - x0, inner.w, 2) || near(y1 - y0, inner.h, 2), label + ': התעודה בגודל המרבי שנכנס (' + Math.round(x1 - x0) + '×' + Math.round(y1 - y0) + ' בתוך ' + Math.round(inner.w) + '×' + Math.round(inner.h) + ')');
    view.images.forEach((image, i) => assert.equal(image.onTop, true, label + ': חלק ' + (i + 1) + ' גלוי, לא מכוסה'));
    return { w: x1 - x0, h: y1 - y0 };
  };

  const long = await page.evaluate(() => window.t.picks({ u: 5, want: 'split', count: 2 }));
  const short = await page.evaluate(() => window.t.picks({ u: 8, want: 'cropped', count: 1 }));
  assert.ok(long.length === 2 && short.length === 1, 'נמצאו פריסות מסונתזות שהזיהוי מקבל (ארוכות: ' + long + ', קצרה: ' + short + ')');

  // 1. תעודה ארוכה, צילום ישר: כל התעודה על המסך — שתי התמונות שנשלחות, זו מתחת לזו
  await shoot({ u: 5, seed: long[0] });
  let s = await state();
  assert.deepEqual(s.items.map(x => [x.status, x.pages.map(p => p.split)]), [['photo', [[0, 2], [1, 2]]]], 'התעודה חולקה לשני חלקים');
  assert.deepEqual(s.scans, [], 'שום דבר לא נשלח לפני האישור');
  let view = await shown('#aiOrientationParts');
  const pending = await page.evaluate(() => window.t.pending());
  assert.equal(view.hostShown, true); assert.equal(view.single, false, 'התמונה של החלק הראשון לבדו אינה מוצגת');
  assert.deepEqual(view.images.map(i => i.href), pending, 'מה שעל המסך הוא התמונות שיישלחו, לפי הסדר');
  assert.equal(view.lines, 1, 'קו מקווקו אחד, בתפר');
  let [top, bottom] = view.images.map(i => i.box);
  assert.ok(near(top.x, bottom.x) && near(top.w, bottom.w), 'אותו רוחב, אותו מקום (' + [top.x, top.w, bottom.x, bottom.w].map(Math.round) + ')');
  assert.ok(near(top.y + top.h, bottom.y), 'החלק השני מתחיל איפה שהראשון נגמר — בלי רווח ובלי חפיפה (' + Math.round(top.y + top.h) + ' מול ' + Math.round(bottom.y) + ')');
  let whole = fits(view, 'צילום ישר');
  const regions = s.items[0].pages.map(p => p.region);
  assert.ok(near(whole.w / whole.h, regions[0].width / (regions[0].height + regions[1].height), 0.01), 'הפרופורציה של התעודה כולה נשמרת');
  assert.ok(whole.h > whole.w * 1.5, 'תעודה ארוכה נראית ארוכה (' + Math.round(whole.w) + '×' + Math.round(whole.h) + ')');
  assert.match(await text('#aiOrientationLabel'), /^נייר מהנהג · כל התעודה · v166 · תעודה ארוכה ב-2 חלקים · הוסרו \d+% מהשוליים/);
  assert.equal(await text('#aiOrientationHint'), 'זו כל התעודה שצילמת. היא ארוכה, ולכן תיקרא ב-2 חלקים (הקו המקווקו) — שניהם נשלחים יחד. ודא שהכול בפנים, מהכותרת עד הסיכום.');
  assert.match(await text('#aiOrientationConfirm'), /^אשר את כל התעודה$/);
  assert.ok(await over() <= 1, 'בלי גלילה לצדדים');

  // 2. "סובב ימינה" בלחיצה אמיתית: התעודה שוכבת, החלקים זה לצד זה — ראש הצילום (החלק הראשון) בצד ימין
  await page.locator('#aiOrientationRight').click();
  await page.waitForFunction(() => /סיבוב 90°/.test(document.getElementById('aiOrientationLabel').textContent));
  await settled();
  view = await shown('#aiOrientationParts');
  const turned = await page.evaluate(() => window.t.pending());
  assert.deepEqual(view.images.map(i => i.href), [turned[1], turned[0]], 'משמאל לימין: החלק השני, ואז הראשון');
  let [leftBox, rightBox] = view.images.map(i => i.box);
  assert.ok(near(leftBox.y, rightBox.y) && near(leftBox.h, rightBox.h), 'אותו גובה');
  assert.ok(near(leftBox.x + leftBox.w, rightBox.x), 'זה לצד זה, בלי רווח ובלי חפיפה');
  whole = fits(view, 'אחרי רבע סיבוב');
  assert.ok(whole.w > whole.h * 1.5, 'התעודה שוכבת (' + Math.round(whole.w) + '×' + Math.round(whole.h) + ')');
  assert.equal(view.single, false);
  assert.ok(await over() <= 1);
  await page.locator('#aiOrientationLeft').click();
  await page.waitForFunction(() => !/סיבוב/.test(document.getElementById('aiOrientationLabel').textContent));
  await settled();
  view = await shown('#aiOrientationParts');
  assert.deepEqual(view.images.map(i => i.href), pending, 'חזרה לצילום כפי שצולם');
  assert.deepEqual((await state()).scans, []);

  // 3. "אשר": בקשה אחת עם שני עמודים; בזמן הקריאה הכרטיס מציג את כל התעודה וכתוב שכולה נשלחה
  await page.evaluate(() => window.t.hold());
  await page.locator('#aiOrientationConfirm').click();
  await modalClosed();
  await page.waitForFunction(() => window.t.state().scans.length === 1);
  s = await state();
  assert.deepEqual(s.scans, [2], 'שני החלקים באותה בקשה');
  assert.deepEqual(await page.evaluate(() => window.t.sent(0)), pending, 'התמונות שנשלחו הן אלה שהוצגו');
  assert.deepEqual(s.items.map(x => x.status), ['reading']);
  assert.equal(await page.locator('#aiOrientationParts svg').count(), 0, 'המסך שנסגר לא משאיר את התמונות בדף');
  let card = await shown('#paperIntakeList [data-thumb-parts="2"]');
  assert.ok(card.host, 'בכרטיס — תמונה ממוזערת של כל התעודה');
  assert.ok(near(card.host.w, 64), 'רוחב 64 פיקסל (' + card.host.w + ')');
  assert.ok(near(card.host.h, Math.min(144, Math.round(64 * (regions[0].height + regions[1].height) / regions[0].width)), 1), 'גובה לפי התעודה (' + card.host.h + ')');
  assert.deepEqual(card.images.map(i => i.href), pending);
  [top, bottom] = card.images.map(i => i.box);
  assert.ok(near(top.y + top.h, bottom.y, 1) && near(top.w, bottom.w, 1), 'גם בתמונה הקטנה: זו מתחת לזו');
  assert.ok(top.y >= card.host.y - 1 && bottom.y + bottom.h <= card.host.y + card.host.h + 1 && top.x >= card.host.x - 1 && top.x + top.w <= card.host.x + card.host.w + 1, 'כל התעודה בתוך המסגרת הקטנה');
  assert.match(await text('#paperIntakeList'), /קורא… כל התעודה נשלחה — ב-2 חלקים, כי היא ארוכה\./);
  assert.ok(await over() <= 1);
  await page.evaluate(() => window.t.release());
  await page.waitForFunction(() => { const x = window.t.state(); return !x.busy && x.items[0].status === 'delivery'; });

  // 4. תעודה ארוכה נוספת, "חתוך תמונה": הצילום המלא מחליף את החלקים, והמסגרת נפתחת עליו
  await shoot({ u: 5, seed: long[1] });
  const waiting = async () => (await state()).items.find(x => x.status === 'photo'); // הצילום שמחכה לאישור (הסבב הקודם הסתיים)
  assert.deepEqual((await waiting()).pages.map(p => p.split), [[0, 2], [1, 2]]);
  await page.locator('#aiOrientationCrop').click();
  await page.waitForFunction(() => { const x = window.t.state(); return !x.obusy && x.session && x.session.crop && !!window.t.crop(); });
  s = await state();
  assert.deepEqual((await waiting()).pages.map(p => [p.split, p.reason, p.region]), [[null, 'full_image', { x: 0, y: 0, width: 3000, height: 4000 }]], 'עמוד אחד — הצילום המלא');
  view = await shown('#aiOrientationParts');
  assert.equal(view.hostShown, false); assert.equal(view.single, true, 'הצילום המלא מוצג');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('aiCropCanvas')).display !== 'none'), true, 'מסגרת החיתוך פתוחה');
  let cropState = await page.evaluate(() => window.t.crop());
  assert.deepEqual([cropState.w, cropState.h, cropState.rect], [1388, 1850, { x: 0, y: 0, w: 1388, h: 1850 }], 'המסגרת על כל הצילום המלא (3000×4000, שהוקטן ל-1388×1850)');
  assert.equal(await text('#aiOrientationTitle'), 'חיתוך התמונה');
  assert.equal(await text('#aiOrientationHint'), 'גרור את הפינות כך שכל התעודה בתוך המסגרת, מהכותרת עד הסיכום. תמונה שנחתכת ביד נשלחת כתמונה אחת.');
  assert.deepEqual(s.scans, [2], 'שום דבר לא נשלח');
  // גרירת הפינה השמאלית-העליונה פנימה (רבע מהרוחב, עשירית מהגובה), ואז הימנית-התחתונה
  const canvas = await page.locator('#aiCropCanvas').boundingBox();
  const scale = Math.min(canvas.width / cropState.w, canvas.height / cropState.h);
  const origin = { x: canvas.x + (canvas.width - cropState.w * scale) / 2, y: canvas.y + (canvas.height - cropState.h * scale) / 2 };
  const drag = async (fromX, fromY, toX, toY) => {
    await page.mouse.move(origin.x + fromX * cropState.w * scale, origin.y + fromY * cropState.h * scale);
    await page.mouse.down();
    await page.mouse.move(origin.x + toX * cropState.w * scale, origin.y + toY * cropState.h * scale, { steps: 6 });
    await page.mouse.up();
  };
  await drag(0.01, 0.01, 0.26, 0.06);
  await drag(0.99, 0.99, 0.74, 0.94);
  cropState = await page.evaluate(() => window.t.crop());
  assert.ok(near(cropState.rect.x / cropState.w, 0.25, 0.02) && near(cropState.rect.y / cropState.h, 0.05, 0.02) && near(cropState.rect.w / cropState.w, 0.5, 0.03) && near(cropState.rect.h / cropState.h, 0.9, 0.03), 'המסגרת זזה עם האצבע: ' + JSON.stringify(cropState.rect));
  assert.match(await text('#aiOrientationConfirm'), /^אשר חיתוך והמשך$/);
  await page.locator('#aiOrientationConfirm').click();
  await modalClosed();
  await page.waitForFunction(() => { const x = window.t.state(); return x.scans.length === 2 && !x.busy; });
  s = await state();
  assert.deepEqual(s.scans, [2, 1], 'מה שנחתך ביד נשלח כתמונה אחת');
  const manual = await page.evaluate(() => window.t.size(window.t.sent(1)[0]));
  assert.ok(near(manual[0] / manual[1], (0.5 * 3000) / (0.9 * 4000), 0.03), 'התמונה שנשלחה חתוכה לפי המסגרת (' + manual + ')');
  assert.equal(Math.max(...manual), 1850, 'בצלע הארוכה 1850 פיקסל, מהמקור');

  // 5. תעודה קצרה (עמוד אחד): התמונה הבודדת כמו תמיד, והתמונה הממוזערת מציגה את כל התמונה
  await shoot({ u: 8, seed: short[0] });
  view = await shown('#aiOrientationParts');
  assert.equal(view.hostShown, false); assert.equal(view.single, true);
  assert.deepEqual(view.images, []);
  assert.equal(view.singleSrc, (await page.evaluate(() => window.t.pending()))[0]);
  assert.match(await text('#aiOrientationLabel'), /^נייר מהנהג · v180 · חיתוך אוטומטי · הוסרו \d+% מהשוליים$/);
  assert.match(await text('#aiOrientationConfirm'), /^אשר תמונה חתוכה$/);
  await page.evaluate(() => window.t.hold());
  await page.waitForTimeout(500); // אדם שמסתכל על הצילום (ההגנה מהקשה כפולה)
  await page.locator('#aiOrientationConfirm').click();
  await modalClosed();
  await page.waitForFunction(() => window.t.state().scans.length === 3);
  const thumb = await page.evaluate(() => { const el = document.querySelector('#paperIntakeList img[src^="data:image/jpeg"]'); const b = el.getBoundingClientRect(); return { fit: getComputedStyle(el).objectFit, w: b.width, h: b.height, parts: document.querySelectorAll('#paperIntakeList [data-thumb-parts]').length }; });
  assert.deepEqual(thumb, { fit: 'contain', w: 64, h: 80, parts: 0 }, 'כל התמונה בתוך המסגרת — לא רק האמצע שלה');
  assert.doesNotMatch(await text('#paperIntakeList'), /כל התעודה/);
  await page.evaluate(() => window.t.release());
  await page.waitForFunction(() => !window.t.state().busy);
  assert.deepEqual((await state()).scans, [2, 1, 1]);

  assert.deepEqual(errors, [], 'בלי שגיאות דף');
  console.log('✓ v177 בדפדפן: תעודה ארוכה שחולקה מוצגת במסך האישור כתעודה אחת — שתי התמונות שנשלחות, זו מתחת לזו, בלי רווח ובלי חפיפה, כולן בתוך המסך; אחרי "סובב" — זו לצד זו; "אשר" שולח שני עמודים, והכרטיס מציג את כל התעודה ("כל התעודה נשלחה — ב-2 חלקים"); "חתוך תמונה" פותח מסגרת על הצילום המלא, והחיתוך נשלח כתמונה אחת; תעודה קצרה — כמו תמיד, והתמונה הממוזערת מציגה את כולה; 390px בלי גלילה לצדדים');
} finally {
  await browser.close();
  server.close();
}
