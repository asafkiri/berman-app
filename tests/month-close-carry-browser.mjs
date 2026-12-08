// v192 — סגירת חודש עם חוסר פתוח: שאלה על כל חוסר ("זוכה" / "עובר לחודש הבא"), בדפדפן אמיתי ברוחב טלפון (390), בלחיצות:
// - המרכזת של אוקטובר: הכרטיס "השווית את אוקטובר 2026 לחשבונית?" אומר שיש 3 חוסרים ושתופיע עליהם שאלה;
// - "סגור את אוקטובר 2026 מול החשבונית" פותח חלון (dialog) — שורה לכל חוסר, ובה "זוכה" ו"עובר לנובמבר" בגובה של לחיצה;
//   הכפתור שנבחר מסומן (aria-pressed), ואפשר להחליף תשובה; "סגור" לפני שכל חוסר קיבל תשובה — הודעה, ולא נכתב כלום;
//   "ביטול" ולחיצה מחוץ לחלון — לא נכתב כלום; החלון בתוך המסך, בלי גלילה לצדדים;
// - התשובות נשמרות: "זוכה" — תשובה "ברמן זיכתה" מ-31.10 בענן (papers); הסגירה — ב-config/app, עם מה שעובר (ledgerCarried);
// - אחרי הסגירה: הכרטיס "נסגר ✓" עם "2 חוסרים עברו לנובמבר", התיבה האדומה בניהול ("עבר מאוקטובר: …"), ובמאזן — "ברמן זיכתה —
//   אין נייר" על החוסר שעבר, עם תאריך מ-1.11 בלבד; אחרי האישור החוסר נסגר;
// - "פתח מחדש": אומר שמה שסומן "זוכה" נשאר רשום, ומחזיר את הסגירה — בלי מה שעבר בה.
// הנתונים: הקליטה של 5.10 מ-tests/ledger-2026-10.json (חויבו 20 לחמניות 10 בשקית, נספרו 18), והחזרה מומצאת מ-29.10 שלא הגיעה
// לה תעודת זיכוי — ואחריה 4 משלוחים מומצאים (30.10, 31.10, 2.11, 3.11), כך שב-5.11 היא כבר "חסר זיכוי".
// Run: TZ=Asia/Jerusalem node tests/month-close-carry-browser.mjs (Playwright + Chromium; BERMAN_CHROMIUM optional)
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
const RC = L.receipts.find(x => (x.docDate || x.date) === '2026-10-05');
const delivery = date => ({ id: 'rc_' + date, date, docDate: date, timestamp: Date.parse(date + 'T06:00:00'),
  items: [{ productId: 'code_101', code: '101', name: name('101'), barcode: '', qty: 4, noteQty: 4 }] });
const RECS = [delivery('2026-11-03'), delivery('2026-11-02'), delivery('2026-10-31'), delivery('2026-10-30'), RC];
const RETS = [{ id: 'ret_2910', date: '2026-10-29', docDate: '2026-10-29', credited: false, timestamp: Date.parse('2026-10-29T19:00:00'), sentTo: 'הנהג',
  items: [['238', 2], ['344', 1]].map(([code, qty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '', qty })) }];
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
const updateDoc=(path,value)=>window.__sharedRpc('batch',{writes:[[path,value]]});
const deleteDoc=path=>window.__sharedRpc('batch',{writes:[[path,null,'delete']]});
`;
const replay = `
const testData = ${JSON.stringify(data)};
products=testData.products;promos=testData.promos;receipts=${JSON.stringify(RECS)};returns=${JSON.stringify(RETS)};papers=[];
todayStr=()=>'2026-11-05';ledgerInvalidate();
window.fetch=async(url)=>{throw new Error('External network is forbidden in local replay: '+url)};
window.t={ view:v=>setView(v), history:()=>{ receiptHistoryFilter='all'; setView('receiptsHistory'); }, ledger:()=>{ ledgerInvalidate(); setView('ledger'); },
  closed:()=>ledgerClosedThrough, carried:()=>ledgerCarried.map(e=>e.key+'>'+e.through),
  items:()=>currentLedger().items.map(i=>i.kind+'|'+i.state+'|'+ledgerItemText(i,currentLedger(),ledgerAllPapers(currentLedger())).text),
  answers:()=>papers.filter(p=>p.kind==='declared'&&!p.deleted).map(p=>[p.declare,p.docDay,p.atClose||'',p.rows.map(r=>[r.productId,r.qty]),p.standsFor]),
  toast:()=>{ const t=document.getElementById('toast'); return t.classList.contains('hidden') ? '' : document.getElementById('toastMsg').textContent; }, hideToast:()=>hideToast() };
setView('manage');window.t.loaded=true;
`;
const css = `*,::before,::after{box-sizing:border-box}.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.block{display:block}.flex-1{flex:1}.flex-wrap{flex-wrap:wrap}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.justify-between{justify-content:space-between}.justify-center{justify-content:center}.items-center{align-items:center}.items-start{align-items:flex-start}.gap-1\\.5{gap:.375rem}.gap-2{gap:.5rem}.gap-3{gap:.75rem}.fixed{position:fixed}.inset-0{top:0;right:0;bottom:0;left:0}.bottom-0{bottom:0}.bottom-24{bottom:6rem}.inset-x-0{left:0;right:0}.z-50{z-index:50}.z-\\[60\\]{z-index:60}.z-\\[70\\]{z-index:70}.pointer-events-none{pointer-events:none}.bg-black\\/50{background:rgba(0,0,0,.5)}.bg-white{background:#fff}.w-full{width:100%}.max-w-sm{max-width:24rem}.max-h-\\[90vh\\]{max-height:90vh}.overflow-y-auto{overflow-y:auto}.h-11{height:2.75rem}.min-h-\\[44px\\]{min-height:44px}.text-left{text-align:left}.text-center{text-align:center}body{margin:0;font:16px Arial}#app{padding:12px}button,input{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}.text-xs{font-size:12px}.text-sm{font-size:14px}.text-lg{font-size:18px}.text-\\[11px\\]{font-size:11px}.font-black{font-weight:900}.p-2{padding:.5rem}.p-3{padding:.75rem}.p-4{padding:1rem}.px-2{padding-left:.5rem;padding-right:.5rem}.px-3{padding-left:.75rem;padding-right:.75rem}.py-2{padding-top:.5rem;padding-bottom:.5rem}.py-2\\.5{padding-top:.625rem;padding-bottom:.625rem}.mt-1{margin-top:.25rem}.mt-1\\.5{margin-top:.375rem}.mt-2{margin-top:.5rem}.mb-1{margin-bottom:.25rem}.mb-2{margin-bottom:.5rem}.mb-3{margin-bottom:.75rem}.rounded-xl{border-radius:.75rem}.rounded-2xl{border-radius:1rem}.border{border:1px solid #cbd5e1}.border-2{border:2px solid #cbd5e1}.bg-slate-100{background:#f1f5f9}.bg-slate-800{background:#1e293b;color:#fff}.bg-emerald-600{background:#059669;color:#fff}.bg-amber-500{background:#f59e0b;color:#fff}.bg-emerald-50{background:#ecfdf5}.bg-rose-50{background:#fff1f2}`;
const pageHtml = html.replace(/<script\s+src="https:[^"]+"><\/script>/g, '').replace(/<link[^>]+(?:href="https:[^"]+"|rel="manifest")[^>]*>/g, '')
  .replace(/<script type="module">[\s\S]*?<\/script>/, () => '<script type="module">' + setup + moduleSource + replay + '</script>')
  .replace('</head>', '<style>' + css + '</style></head>');
const LOCAL = ['/shared-receiving.js', '/local-receiving.js', '/shared-return-events.js', '/draft-handoff.js'];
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
const SHORT = 'חוסר בקליטה של 5.10: לחמניות 10 בשקית ×2';
const CARRIED = 'עבר מאוקטובר: ' + SHORT + ' — לבקש זיכוי מהנהג';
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
  const tappable = async (locator, label) => {
    const n = await locator.count();
    assert.ok(n > 0, label + ': אין כפתור');
    for (let i = 0; i < n; i++) {
      const box = await locator.nth(i).boundingBox();
      assert.ok(box && box.height >= 44, label + ' ' + i + ': גובה ' + (box && box.height));
      assert.ok(box.x >= 0 && box.x + box.width <= 390 + 1, label + ' ' + i + ': מחוץ למסך (' + box.x + ' + ' + box.width + ')');
    }
    return n;
  };
  const text = async loc => (await loc.innerText()).replace(/\s+/g, ' ').trim();
  const toast = () => page.evaluate(() => window.t.toast());
  const hideToast = () => page.evaluate(() => window.t.hideToast());
  const cfg = () => { const k = [...documents.keys()].find(x => /\/config\/app$/.test(x)); return k ? documents.get(k) : null; };
  const answerDocs = () => [...documents.keys()].filter(k => /\/papers\//.test(k));
  const monthBtn = role => page.locator('#rcRangeResult button[data-role="' + role + '"]');
  const openOctober = async () => {
    await page.evaluate(() => window.t.history());
    await page.fill('#rcFrom', '2026-10-01');
    await page.fill('#rcTo', '2026-10-31');
    await page.locator('#app button[data-role="rc-calc"]').click();
    await page.locator('#rcRangeResult').waitFor();
  };
  const overlay = page.locator('#monthCloseOverlay');
  const answer = (i, kind) => overlay.locator('button[data-mc="' + kind + '"][data-i="' + i + '"]');
  const pressed = async i => [await answer(i, 'credited').getAttribute('aria-pressed'), await answer(i, 'carry').getAttribute('aria-pressed')];
  const save = overlay.locator('button[data-mc="save"]'), cancel = overlay.locator('button[data-mc="close"]');

  // ===== 1. המרכזת של אוקטובר: הכרטיס של הסגירה =====
  await openOctober();
  const close = monthBtn('rc-month-close');
  await close.waitFor();
  assert.equal(await text(close), 'סגור את אוקטובר 2026 מול החשבונית');
  assert.match(await text(page.locator('#rcRangeResult')), /השווית את אוקטובר 2026 לחשבונית\? סגור את החודש — המאזן ימשיך מ-1\.11\.2026, והחודש הזה כבר לא יופיע בו\. יש 3 חוסרים פתוחים — לפני הסגירה תופיע שאלה על כל אחד: זוכה, או עובר לנובמבר\./);
  assert.doesNotMatch(await text(page.locator('#rcRangeResult')), /ייצא/);

  // ===== 2. החלון =====
  await close.click();
  await overlay.waitFor();
  assert.deepEqual([await overlay.getAttribute('role'), await overlay.getAttribute('aria-modal'), await overlay.getAttribute('aria-labelledby')], ['dialog', 'true', 'monthCloseTitle']);
  assert.equal(await text(overlay.locator('#monthCloseTitle')), 'לסגור את אוקטובר 2026?');
  const rows = overlay.locator('[data-mc-row]');
  assert.equal(await rows.count(), 3);
  // השורות לפי הסדר של המאזן: 0 — 344 מההחזרה, 1 — 238 מההחזרה, 2 — החוסר בקליטה
  assert.deepEqual(await rows.evaluateAll(list => list.map(r => r.firstElementChild.textContent.trim())), ['חסר זיכוי על ' + name('344') + ' ×1 מההחזרה של 29.10',
    'חסר זיכוי על ' + name('238') + ' ×2 מההחזרה של 29.10', SHORT]);
  assert.equal(await tappable(overlay.locator('button[data-mc="credited"]'), 'זוכה'), 3);
  assert.equal(await tappable(overlay.locator('button[data-mc="carry"]'), 'עובר לנובמבר'), 3);
  assert.equal(await text(answer(0, 'carry')), 'עובר לנובמבר');
  await tappable(save, 'סגור את אוקטובר'); await tappable(cancel, 'ביטול');
  for (let i = 0; i < 3; i++) assert.deepEqual(await pressed(i), ['false', 'false'], 'שורה ' + i + ': אף תשובה עוד לא נבחרה');
  const dlg = await overlay.locator('> div').boundingBox();
  assert.ok(dlg.x >= 0 && dlg.x + dlg.width <= 391 && dlg.y >= 0 && dlg.y + dlg.height <= 860, 'החלון כולו בתוך המסך: ' + JSON.stringify(dlg));
  await noScroll('חלון הסגירה');
  // "סגור" בלי תשובות — הודעה, והחלון נשאר; לא נכתב כלום
  await save.click();
  await page.waitForFunction(() => window.t.toast() !== '');
  assert.equal(await toast(), 'נשארו 3 חוסרים בלי תשובה — זוכה, או עובר לנובמבר');
  assert.equal(await overlay.count(), 1);
  await hideToast();
  // תשובה מסומנת, ואפשר להחליף אותה
  await answer(0, 'credited').click();
  assert.deepEqual(await pressed(0), ['true', 'false']);
  assert.match(await answer(0, 'credited').getAttribute('class'), /bg-emerald-600/);
  await answer(0, 'carry').click();
  assert.deepEqual(await pressed(0), ['false', 'true']);
  assert.match(await answer(0, 'carry').getAttribute('class'), /bg-amber-500/);
  assert.doesNotMatch(await answer(0, 'credited').getAttribute('class'), /bg-emerald-600/);
  await answer(1, 'carry').click();
  await page.screenshot({ path: shots + '/berman-v192-close-ask.png' });
  // עוד חוסר בלי תשובה
  await save.click();
  await page.waitForFunction(() => window.t.toast() !== '');
  assert.equal(await toast(), 'נשאר חוסר אחד בלי תשובה — זוכה, או עובר לנובמבר');
  await hideToast();
  // "ביטול" — נסגר בלי לכתוב; ולחיצה מחוץ לחלון — גם
  await cancel.click();
  assert.equal(await overlay.count(), 0);
  await close.click();
  await overlay.waitFor();
  assert.deepEqual(await pressed(0), ['false', 'false'], 'חלון חדש — בלי התשובות של הקודם');
  await page.mouse.click(195, 8);
  assert.equal(await overlay.count(), 0, 'לחיצה מחוץ לחלון');
  assert.equal(cfg(), null, 'לא נכתב כלום');
  assert.deepEqual(answerDocs(), []);
  assert.equal(await page.evaluate(() => window.t.closed()), '');

  // ===== 3. התשובות, והסגירה =====
  await close.click();
  await overlay.waitFor();
  await answer(0, 'carry').click();
  await answer(1, 'credited').click();
  await answer(2, 'carry').click();
  await save.click();
  await page.waitForFunction(() => window.t.closed() === '2026-10-31');
  await overlay.waitFor({ state: 'detached' });
  await page.waitForFunction(() => window.t.toast() !== '');
  assert.equal(await toast(), 'אוקטובר 2026 נסגר מול החשבונית ✓ · 2 חוסרים עברו לנובמבר');
  assert.deepEqual([cfg().ledgerClosedThrough, cfg().ledgerCarried], ['2026-10-31', [{ key: 'code_344', from: '2026-09-01', through: '2026-10-31' }, { key: 'code_1231', from: '2026-09-01', through: '2026-10-31' }]]);
  assert.equal(answerDocs().length, 1);
  const decl = documents.get(answerDocs()[0]);
  assert.deepEqual([decl.declare, decl.docDay, decl.atClose, decl.rows.map(r => [r.productId, r.qty]), decl.standsFor], ['credited', '2026-10-31', '2026-10-31', [['code_238', 2]], { returnId: 'ret_2910' }]);
  await hideToast();
  // הכרטיס במרכזת (מצויר מחדש): נסגר, ומה שעבר
  await monthBtn('rc-month-reopen').waitFor();
  assert.match(await text(page.locator('#rcRangeResult')), /אוקטובר 2026 נסגר מול החשבונית ✓ המאזן מתחיל מ-1\.11\.2026\. ניירות ופריטים עד 31\.10\.2026 כבר לא בו\. 2 חוסרים עברו לנובמבר — במאזן ובתיבה האדומה עד שיזוכו\./);
  assert.deepEqual((await page.evaluate(() => window.t.items())).sort(), ['carriedShort|problem|' + CARRIED, 'carriedShort|problem|עבר מאוקטובר: חסר זיכוי על ' + name('344') + ' ×1 מההחזרה של 29.10 — לבקש זיכוי מהנהג'].sort());
  await noScroll('המרכזת, אחרי הסגירה');

  // ===== 4. מסך הניהול — התיבה האדומה; ומסך המאזן — "ברמן זיכתה — אין נייר" על החוסר שעבר =====
  await page.evaluate(() => window.t.view('manage'));
  assert.match(await text(page.locator('#app')), new RegExp('2 דברים לטיפול מול ברמן .*' + CARRIED.replace(/[.()×]/g, '\\$&')));
  await page.evaluate(() => window.t.ledger());
  const ledger = await text(page.locator('#app'));
  assert.match(ledger, new RegExp('מ-1\\.11 · עד 31\\.10 נסגר מול החשבונית .*' + CARRIED.replace(/[.()×]/g, '\\$&')));
  const credBtn = page.locator('#app button[data-role="ledger-credited"]');
  assert.equal(await tappable(credBtn, 'ברמן זיכתה — אין נייר'), 2);
  await page.locator('#app button[data-role="ledger-credited"][data-item="carriedShort|problem||receipt:' + RC.id + '"]').click();
  const credOverlay = page.locator('#ledgerCreditedOverlay'), day = page.locator('#ledgerCreditedDay');
  await credOverlay.waitFor();
  assert.match(await text(credOverlay), /^ברמן זיכתה — אין נייר לרשום שברמן זיכתה על לחמניות 10 בשקית ×2 מהחוסר בקליטה של 5\.10, בלי נייר זיכוי\?/);
  assert.deepEqual([await day.inputValue(), await day.getAttribute('min'), await day.getAttribute('max')], ['2026-11-05', '2026-11-01', '2026-11-05'], 'לא לפני היום שאחרי החודש שנסגר');
  await day.fill('2026-10-30');
  await credOverlay.locator('button[data-lc="save"]').click();
  await page.waitForFunction(() => window.t.toast() !== '');
  assert.equal(await toast(), 'בחר תאריך בין 1.11 להיום');
  await hideToast();
  await day.fill('2026-11-04');
  await credOverlay.locator('button[data-lc="save"]').click();
  await credOverlay.waitFor({ state: 'detached' });
  assert.equal(await toast(), 'נרשם: ברמן זיכתה על לחמניות 10 בשקית ×2 ✓');
  await hideToast();
  assert.equal(answerDocs().length, 2);
  assert.deepEqual((await page.evaluate(() => window.t.answers())).find(a => a[1] === '2026-11-04'), ['credited', '2026-11-04', '', [['code_1231', 2]], { receiptId: RC.id }]);
  assert.deepEqual((await page.evaluate(() => window.t.items())).map(x => x.split('|')[0]), ['carriedShort'], 'נשאר רק החוסר מההחזרה');
  assert.equal(await credBtn.count(), 1);
  await noScroll('המאזן, אחרי האישור');

  // ===== 5. "פתח מחדש" =====
  await openOctober();
  await monthBtn('rc-month-reopen').click();
  await page.locator('#confirmOk').waitFor();
  assert.equal(await text(page.locator('#confirmMsg')), 'הניירות והפריטים של אוקטובר 2026 יחזרו למאזן. מה שסימנת "זוכה" בסגירה נשאר רשום — אפשר לבטל אותו במאזן, ב"התשובות שלך".');
  await page.locator('#confirmOk').click();
  await page.waitForFunction(() => window.t.closed() === '');
  assert.deepEqual([cfg().ledgerClosedThrough, cfg().ledgerCarried], ['', []]);
  assert.deepEqual(await page.evaluate(() => window.t.carried()), []);
  // אחרי הפתיחה: 238 ×2 — "זוכה" מהסגירה; 1231 ×2 — "ברמן זיכתה" מ-4.11; נשאר 344 ×1, שממתין לתעודת זיכוי
  assert.deepEqual(await page.evaluate(() => window.t.items()), ['returnNotCreditedYet|problem|חסר זיכוי על ההחזרה מ-29.10 (' + name('344') + ' ×1) — לא הגיעה תעודת זיכוי. לבקש זיכוי מהנהג']);
  assert.ok([...documents.keys()].every(k => !/\/(returns|receipts)\//.test(k)), 'שום דבר לא נכתב להחזרות ולקליטות: ' + [...documents.keys()].join(', '));
  assert.deepEqual(errors, []);
  console.log('✓ v192 בדפדפן: "סגור את אוקטובר 2026 מול החשבונית" עם 3 חוסרים — שאלה על כל אחד ("זוכה" / "עובר לנובמבר"), הודעה כשחסרה תשובה, "ביטול" ולחיצה בחוץ בלי כתיבה; "זוכה" נשמר מ-31.10, ו-2 חוסרים עברו — בכרטיס, בתיבה האדומה ובמאזן; "ברמן זיכתה — אין נייר" עליהם מ-1.11 בלבד; "פתח מחדש" מחזיר את הסגירה');
} finally {
  await browser.close();
  server.close();
}
