// v187 — "ברמן זיכתה — אין נייר", בדפדפן אמיתי ברוחב טלפון (390), בלחיצות:
// - מאזן: הכפתור בכרטיס האדום "חסר זיכוי על … — לבקש זיכוי מהנהג", בגובה של לחיצה ובלי גלילה לצדדים;
// - שאלת האישור: המוצר, הכמות וההחזרה; "מתי ברמן זיכתה?" (היום כברירת מחדל, בין יום ההחזרה להיום); "ביטול" ולחיצה מחוץ
//   לחלון סוגרים בלי לרשום, לחיצה בתוך החלון לא סוגרת; תאריך מלפני ההחזרה או ריק — הודעה, והחלון נשאר;
// - "כן, ברמן זיכתה": תשובה אחת נשמרת, הכרטיס האדום נעלם, והתשובה ב"התשובות שלך";
// - כמה מוצרים חסרים: תיבת סימון לכל מוצר — מה שלא סומן נשאר "חסר זיכוי"; בלי סימון — הודעה, ולא נרשם דבר;
// - היסטוריה: כרטיס ההחזרה "זוכתה — נייר ואישור שלך" עם התיבה הירוקה; "בטל את האישור" מחזיר את החוסר, והכפתור שבתוך
//   "מה לעשות" בכרטיס פותח את אותה שאלה — והמסך נשאר בהיסטוריה.
// ההחזרות והניירות כאן מומצאים (מוצרי הקטלוג מ-tests/ledger-2026-10.json).
// Run: TZ=Asia/Jerusalem node tests/credited-no-paper-browser.mjs (Playwright + Chromium; BERMAN_CHROMIUM optional)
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
const ret = (id, rows, date) => ({ id, date, docDate: date, credited: false, timestamp: Date.parse(date + 'T08:00:00'), sentTo: 'הנהג',
  items: rows.map(([code, qty]) => ({ productId: 'code_' + code, code, name: name(code), barcode: '4000000', qty })) });
const credit = (number, rows, docDay) => ({ schema: 1, state: 'accepted', id: 'paper_' + number, kind: 'credit', kindKnown: true, number, terminalNumber: number, numerator: number.slice(-5), docDay, printedTime: null,
  timestamp: Date.parse(docDay + 'T10:00:00') + Number(number.slice(-2)),
  rows: rows.map(([code, qty], i) => ({ line: i + 1, itemCode: code, barcode: '', description: code, qty, productId: 'code_' + code, matchedBy: 'tnuva_code_exact' })),
  anchors: { units: rows.reduce((a, x) => a + x[1], 0), lines: rows.length, source: 'printed' }, proof: { unitsOk: true, linesOk: true } });
// שתי החזרות מומצאות: באחת חסרה יחידה אחת של "חלומית אישית"; בשנייה חסרים שני מוצרים
const RETS = [ret('ret_a', [['238', 2], ['450', 3], ['3701', 3]], '2026-10-03'), ret('ret_m', [['451', 2], ['458', 2], ['101', 1]], '2026-10-05')];
const PAPERS = [credit('290099318', [['238', 2], ['450', 3], ['3701', 2]], '2026-10-04'), credit('290099320', [['451', 1], ['458', 1], ['101', 1]], '2026-10-06')];
const ITEM_A = 'returnedNotCredited|problem||ret_a', ITEM_M = 'returnedNotCredited|problem||ret_m';
const MISSING_A = 'חסר זיכוי על חלומית אישית 3 יח׳ ×1 מההחזרה של 3.10 — לבקש זיכוי מהנהג';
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
const runTransaction = async(_db,body)=>{const writes=[];const value=await body({get:getDoc,set:(path,value)=>writes.push([path,value]),update:(path,value)=>writes.push([path,value]),delete:path=>writes.push([path,null,'delete'])});await window.__sharedRpc('commit',{writes});return value;};
const serverTimestamp=()=>({__serverTimestamp:true});
const writeBatch=()=>{const writes=[];return{set:(path,value)=>writes.push([path,value]),update:(path,value)=>writes.push([path,value]),delete:path=>writes.push([path,null,'delete']),commit:()=>window.__sharedRpc('batch',{writes})};};
const setDoc=(path,value)=>window.__sharedRpc('batch',{writes:[[path,value]]});
const updateDoc=(path,value)=>window.__sharedRpc('batch',{writes:[[path,value]]});
const deleteDoc=path=>window.__sharedRpc('batch',{writes:[[path,null,'delete']]});
`;
const replay = `
const testData = ${JSON.stringify(data)};
products=testData.products;promos=testData.promos;receipts=[];returns=${JSON.stringify(RETS)};papers=${JSON.stringify(PAPERS)};
todayStr=()=> '2026-10-20';ledgerInvalidate();
window.__saved=[];runCloudTask=async(label,task)=>{window.__saved.push(JSON.parse(JSON.stringify(task)));return true;};
window.fetch=async(url)=>{throw new Error('External network is forbidden in local replay: '+url)};
window.t={ view:()=>currentView, go:v=>setView(v), ledger:()=>{ ledgerInvalidate(); setView('ledger'); }, history:()=>{ receiptHistoryFilter='all'; setView('receiptsHistory'); },
  open:()=>currentLedger().items.filter(i=>i.state==='problem'||i.state==='question').map(i=>ledgerItemText(i,currentLedger(),ledgerAllPapers(currentLedger())).text),
  answers:()=>papers.filter(p=>p.kind==='declared'&&!p.deleted).map(p=>[p.id,p.declare,p.docDay,p.rows.map(r=>[r.productId,r.qty]),p.standsFor.returnId,currentLedger().states[p.id]]),
  state:id=>returnStateNow(returns.find(r=>r.id===id)), toast:()=>{ const t=document.getElementById('toast'); return t.classList.contains('hidden') ? '' : document.getElementById('toastMsg').textContent; }, hideToast:()=>hideToast() };
setView('manage');window.t.loaded=true;
`;
const css = `*,::before,::after{box-sizing:border-box}.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.block{display:block}.flex-1{flex:1}.flex-wrap{flex-wrap:wrap}.min-w-0{min-width:0}.shrink-0{flex-shrink:0}.truncate{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.justify-between{justify-content:space-between}.justify-center{justify-content:center}.items-center{align-items:center}.items-start{align-items:flex-start}.gap-1\\.5{gap:.375rem}.gap-2{gap:.5rem}.gap-3{gap:.75rem}.fixed{position:fixed}.inset-0{top:0;right:0;bottom:0;left:0}.bottom-0{bottom:0}.bottom-24{bottom:6rem}.inset-x-0{left:0;right:0}.z-\\[60\\]{z-index:60}.z-\\[70\\]{z-index:70}.pointer-events-none{pointer-events:none}.bg-black\\/50{background:rgba(0,0,0,.5)}.bg-white{background:#fff}.w-full{width:100%}.max-w-sm{max-width:24rem}.w-5{width:1.25rem}.h-5{height:1.25rem}.h-11{height:2.75rem}.min-h-\\[44px\\]{min-height:44px}.h-24{height:6rem}.text-left{text-align:left}.text-center{text-align:center}body{margin:0;font:16px Arial}#app{padding:12px}button,input{font:inherit;padding:8px;max-width:100%;box-sizing:border-box}.text-xs{font-size:12px}.text-sm{font-size:14px}.text-lg{font-size:18px}.text-\\[11px\\]{font-size:11px}.font-black{font-weight:900}.p-2{padding:.5rem}.p-3{padding:.75rem}.p-4{padding:1rem}.px-3{padding-left:.75rem;padding-right:.75rem}.py-2{padding-top:.5rem;padding-bottom:.5rem}.py-2\\.5{padding-top:.625rem;padding-bottom:.625rem}.mt-1{margin-top:.25rem}.mt-2{margin-top:.5rem}.mb-1{margin-bottom:.25rem}.mb-2{margin-bottom:.5rem}.mb-3{margin-bottom:.75rem}.rounded-xl{border-radius:.75rem}.rounded-2xl{border-radius:1rem}.border{border:1px solid #cbd5e1}.border-2{border:2px solid #cbd5e1}.bg-slate-100{background:#f1f5f9}.bg-emerald-600{background:#059669;color:#fff}.bg-emerald-50{background:#ecfdf5}.bg-rose-50{background:#fff1f2}`;
const pageHtml = html.replace(/<script\s+src="https:[^"]+"><\/script>/g, '').replace(/<link[^>]+(?:href="https:[^"]+"|rel="manifest")[^>]*>/g, '')
  .replace(/<script type="module">[\s\S]*?<\/script>/, () => '<script type="module">' + setup + moduleSource + replay + '</script>')
  .replace('</head>', '<style>' + css + '</style></head>');
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; worker-src 'none'");
  if (/^\/(shared-receiving|draft-handoff|local-receiving|shared-return-events)\.js/.test(req.url)) { res.setHeader('Content-Type', 'text/javascript'); res.end(fs.readFileSync(new URL('..' + req.url.split('?')[0], import.meta.url))); }
  else if (req.url === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(pageHtml); }
  else { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true, executablePath: process.env.BERMAN_CHROMIUM, args: ['--no-sandbox'] });
const errors = [];
const shots = process.env.BERMAN_SHOTS || '/tmp';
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
  const saved = () => page.evaluate(() => window.__saved);
  // text — מה שנראה על המסך (שורה לכל בלוק); raw — גם מה שבתוך כרטיס מקופל ("התשובות שלך")
  const text = loc => loc.evaluate(el => el.innerText.replace(/\s+/g, ' ').trim());
  const raw = loc => loc.evaluate(el => el.textContent.replace(/\s+/g, ' ').trim());
  const overlay = page.locator('#ledgerCreditedOverlay'), day = page.locator('#ledgerCreditedDay');
  const yes = overlay.locator('button[data-lc="save"]'), no = overlay.locator('button[data-lc="close"]');
  const btn = item => page.locator('#app button[data-role="ledger-credited"][data-item="' + item + '"]');

  // ניהול: החוסר בהתראה העליונה
  assert.ok((await page.evaluate(() => window.t.open())).includes(MISSING_A));
  // מאזן: כפתור אחד בכל כרטיס אדום של חוסר, בגובה של לחיצה
  await page.evaluate(() => window.t.ledger());
  assert.equal(await tappable(page.locator('#app button[data-role="ledger-credited"]'), 'ברמן זיכתה — אין נייר'), 2);
  assert.equal(await text(btn(ITEM_A)), 'ברמן זיכתה — אין נייר');
  assert.match(await text(page.locator('#app')), new RegExp(MISSING_A));
  await noScroll('מאזן');
  assert.equal(await overlay.count(), 0);

  // שאלת האישור
  await btn(ITEM_A).click();
  await overlay.waitFor();
  assert.match(await text(overlay), /^ברמן זיכתה — אין נייר לרשום שברמן זיכתה על חלומית אישית 3 יח׳ ×1 מההחזרה של 3\.10, בלי נייר זיכוי\? מתי ברמן זיכתה\? הזיכוי ייספר במרכזת בחודש של התאריך הזה, כמו נייר זיכוי מאותו יום\. יש נייר זיכוי מהנהג\? אל תאשר כאן — צלם אותו בכפתור "צלם נייר מהנהג", וזה ייסגר לבד\. את האישור אפשר לבטל אחר כך: במאזן, ב"התשובות שלך"\. כן, ברמן זיכתה ביטול$/);
  assert.equal(await overlay.getAttribute('role'), 'dialog');
  assert.equal(await day.inputValue(), '2026-10-20', 'ברירת המחדל — היום');
  assert.deepEqual([await day.getAttribute('min'), await day.getAttribute('max'), await day.getAttribute('type')], ['2026-10-03', '2026-10-20', 'date']);
  assert.equal(await overlay.locator('input[type="checkbox"]').count(), 0, 'מוצר אחד — בלי תיבות סימון');
  await tappable(yes, 'כן, ברמן זיכתה'); await tappable(no, 'ביטול');
  const dayBox = await day.boundingBox();
  assert.ok(dayBox.height >= 44 && dayBox.x >= 0 && dayBox.x + dayBox.width <= 391, 'שדה התאריך');
  const dlg = await overlay.locator('> div').boundingBox();
  assert.ok(dlg.x >= 0 && dlg.x + dlg.width <= 391 && dlg.y >= 0 && dlg.y + dlg.height <= 860, 'החלון כולו בתוך המסך: ' + JSON.stringify(dlg));
  await noScroll('שאלת האישור');
  await page.screenshot({ path: shots + '/berman-v187-confirm.png' });
  // לחיצה בתוך החלון (על הטקסט) — לא סוגרת; "ביטול" — סוגר; לחיצה מחוץ לחלון — סוגרת. שום דבר לא נרשם
  await overlay.locator('#ledgerCreditedTitle').click();
  assert.equal(await overlay.count(), 1);
  await no.click();
  assert.equal(await overlay.count(), 0);
  await btn(ITEM_A).click();
  await overlay.waitFor();
  await page.mouse.click(195, Math.max(4, Math.round(dlg.y / 2)));
  assert.equal(await overlay.count(), 0, 'לחיצה מחוץ לחלון');
  assert.deepEqual(await saved(), []);
  assert.deepEqual(await page.evaluate(() => window.t.answers()), []);

  // תאריך מלפני ההחזרה, ותאריך ריק — הודעה, והחלון נשאר פתוח
  await btn(ITEM_A).click();
  await overlay.waitFor();
  await day.fill('2026-10-02');
  await yes.click();
  await page.waitForFunction(() => window.t.toast() !== '');
  assert.equal(await page.evaluate(() => window.t.toast()), 'בחר תאריך בין 3.10 להיום');
  assert.equal(await overlay.count(), 1);
  await page.evaluate(() => window.t.hideToast());
  await day.fill('');
  await yes.click();
  await page.waitForFunction(() => window.t.toast() !== '');
  assert.equal(await page.evaluate(() => window.t.toast()), 'בחר תאריך בין 3.10 להיום');
  assert.equal(await overlay.count(), 1);
  assert.deepEqual(await saved(), []);
  // "כן, ברמן זיכתה", עם היום שבו זיכתה
  await day.fill('2026-10-12');
  await yes.click();
  await page.waitForFunction(() => !document.getElementById('ledgerCreditedOverlay'));
  let s = await saved();
  assert.equal(s.length, 1);
  assert.deepEqual([s[0].op, s[0].path.at(-2), s[0].data.kind, s[0].data.declare, s[0].data.docDay, s[0].data.rows, s[0].data.standsFor],
    ['set', 'papers', 'declared', 'credited', '2026-10-12', [{ line: 1, itemCode: '3701', productId: 'code_3701', qty: 1 }], { returnId: 'ret_a' }]);
  const idA = s[0].data.id;
  assert.equal(await page.evaluate(() => window.t.toast()), 'נרשם: ברמן זיכתה על חלומית אישית 3 יח׳ ×1 ✓');
  assert.equal(await page.evaluate(() => window.t.state('ret_a')), 'done');
  assert.equal(await btn(ITEM_A).count(), 0, 'הכרטיס האדום נעלם');
  assert.equal(await page.locator('#app button[data-role="ledger-credited"]').count(), 1, 'נשאר רק החוסר של ההחזרה השנייה');
  assert.doesNotMatch(await text(page.locator('#app')), new RegExp(MISSING_A));
  assert.match(await raw(page.locator('#app')), /התשובות שלך \(1\)\s*אישרת: ברמן זיכתה על חלומית אישית 3 יח׳ ×1 בלי נייר \(ההחזרה מ-3\.10\) — נספר ב-12\.10\s*בטל/);
  await page.evaluate(() => window.t.hideToast());

  // כמה מוצרים חסרים: תיבת סימון לכל אחד, כולן מסומנות
  await btn(ITEM_M).click();
  await overlay.waitFor();
  assert.match(await text(overlay), /^ברמן זיכתה — אין נייר על מה ברמן זיכתה, מההחזרה של 5\.10, בלי נייר זיכוי\? חלה קלועה ברמן ×1 חלומית ארוזה ברמן ×1 מתי ברמן זיכתה\?/);
  const boxes = overlay.locator('input[type="checkbox"]');
  assert.equal(await boxes.count(), 2);
  assert.deepEqual(await boxes.evaluateAll(list => list.map(c => [c.dataset.lcKey, c.checked])), [['code_451', true], ['code_458', true]]);
  const rows = overlay.locator('label:has(input[type="checkbox"])');
  for (let i = 0; i < 2; i++) { const b = await rows.nth(i).boundingBox(); assert.ok(b.height >= 44, 'שורת מוצר ' + i + ': גובה ' + b.height); }
  assert.equal(await day.getAttribute('min'), '2026-10-05');
  const dlg2 = await overlay.locator('> div').boundingBox();
  assert.ok(dlg2.x >= 0 && dlg2.x + dlg2.width <= 391 && dlg2.y >= 0 && dlg2.y + dlg2.height <= 860, 'החלון עם שני מוצרים בתוך המסך: ' + JSON.stringify(dlg2));
  await noScroll('שאלת האישור, שני מוצרים');
  await page.screenshot({ path: shots + '/berman-v187-confirm-two.png' });
  // שום מוצר לא מסומן — הודעה, לא נרשם דבר, והחלון נשאר
  await rows.nth(0).click(); await rows.nth(1).click();
  assert.deepEqual(await boxes.evaluateAll(list => list.map(c => c.checked)), [false, false], 'לחיצה על השורה מסמנת ומבטלת');
  await yes.click();
  await page.waitForFunction(() => window.t.toast() !== '');
  assert.equal(await page.evaluate(() => window.t.toast()), 'סמן לפחות מוצר אחד שברמן זיכתה עליו');
  assert.equal(await overlay.count(), 1);
  assert.equal((await saved()).length, 1);
  await page.evaluate(() => window.t.hideToast());
  // רק "חלומית ארוזה": היא נסגרת, ו"חלה קלועה" נשארת "חסר זיכוי"
  await rows.nth(1).click();
  assert.deepEqual(await boxes.evaluateAll(list => list.map(c => c.checked)), [false, true]);
  await day.fill('2026-10-15');
  await yes.click();
  await page.waitForFunction(() => !document.getElementById('ledgerCreditedOverlay'));
  s = await saved();
  assert.equal(s.length, 2);
  assert.deepEqual([s[1].data.declare, s[1].data.docDay, s[1].data.rows, s[1].data.standsFor], ['credited', '2026-10-15', [{ line: 1, itemCode: '458', productId: 'code_458', qty: 1 }], { returnId: 'ret_m' }]);
  assert.deepEqual(await page.evaluate(() => window.t.open()), ['חסר זיכוי על חלה קלועה ברמן ×1 מההחזרה של 5.10 — לבקש זיכוי מהנהג']);
  assert.equal(await page.evaluate(() => window.t.state('ret_m')), 'open');
  assert.equal(await btn(ITEM_M).count(), 1, 'הכפתור נשאר, על מה שעוד חסר');
  assert.match(await raw(page.locator('#app')), /התשובות שלך \(2\)/);
  await noScroll('מאזן אחרי התשובות');
  await page.evaluate(() => window.t.hideToast());

  // היסטוריה: כרטיס ההחזרה — "זוכתה — נייר ואישור שלך", התיבה הירוקה ו"בטל את האישור"
  await page.evaluate(() => window.t.history());
  const cardA = page.locator('#app details[data-rc-card="ret:ret_a"]');
  await cardA.locator('summary').first().click();
  assert.match(await text(cardA), /זוכתה — נייר ואישור שלך/);
  const box = cardA.locator('[data-ret-declared]');
  assert.equal(await box.count(), 1);
  assert.match(await text(box), /^✓ על חלומית אישית 3 יח׳ ×1 אישרת שברמן זיכתה בלי נייר \(12\.10\); את השאר זיכה נייר הזיכוי 99318 מ-4\.10 — ההחזרה זוכתה\. אין מה לעשות\. בטל את האישור$/);
  assert.match(await text(cardA), /חלומית אישית 3 יח׳ 3 3 1 מהן בלי נייר — אישרת שברמן זיכתה/);
  const undo = box.locator('button[data-role="ledger-undo"]');
  assert.equal(await tappable(undo, 'בטל את האישור'), 1);
  assert.equal(await undo.getAttribute('data-id'), idA);
  await noScroll('היסטוריה, כרטיס שזוכה באישור');
  await page.screenshot({ path: shots + '/berman-v187-card.png', fullPage: true });
  // "בטל את האישור": התשובה נמחקת, הכרטיס חוזר ל"חסר זיכוי" — ונשאר פתוח, עם הכפתור בתוך "מה לעשות"
  await undo.click();
  await page.waitForFunction(() => window.__saved.length === 3);
  s = await saved();
  assert.deepEqual([s[2].op, s[2].path.at(-1)], ['delete', idA]);
  await page.waitForFunction(() => !document.querySelector('#app [data-ret-declared]'));
  assert.equal(await page.evaluate(() => window.t.state('ret_a')), 'open');
  assert.equal(await page.evaluate(() => window.t.view()), 'receiptsHistory');
  const inCard = cardA.locator('button[data-role="ledger-credited"]');
  assert.equal(await tappable(inCard, 'ברמן זיכתה — אין נייר, בכרטיס'), 1);
  assert.match(await text(cardA), /מה לעשות לבקש מהנהג זיכוי על חלומית אישית 3 יח׳ ×1 מההחזרה של 3\.10\. ברמן זיכתה — אין נייר הנהג הביא עוד נייר זיכוי\? צלם אותו בכפתור "צלם נייר מהנהג" למעלה — וזה ייסגר לבד\. ברמן כבר זיכתה ואין נייר לצלם\? לחץ "ברמן זיכתה — אין נייר"\./);
  await noScroll('היסטוריה, כרטיס עם חוסר');
  // ומהכרטיס: אותה שאלה, עם היום כברירת מחדל — והמסך נשאר בהיסטוריה, עם הכרטיס פתוח
  await inCard.click();
  await overlay.waitFor();
  assert.equal(await day.inputValue(), '2026-10-20');
  await yes.click();
  await page.waitForFunction(() => !document.getElementById('ledgerCreditedOverlay'));
  s = await saved();
  assert.equal(s.length, 4);
  assert.deepEqual([s[3].op, s[3].data.id, s[3].data.docDay], ['set', idA, '2026-10-20']);
  assert.equal(await page.evaluate(() => window.t.view()), 'receiptsHistory');
  await page.waitForFunction(() => !!document.querySelector('#app details[data-rc-card="ret:ret_a"][open] [data-ret-declared]'));
  assert.match(await text(cardA.locator('[data-ret-declared]')), /אישרת שברמן זיכתה בלי נייר \(20\.10\)/);
  assert.deepEqual(await page.evaluate(() => window.t.answers().map(a => [a[1], a[2], a[4], a[5]])), [['credited', '2026-10-15', 'ret_m', 'counted'], ['credited', '2026-10-20', 'ret_a', 'counted']]);
  assert.deepEqual(errors, []);
  console.log('✓ v187 בדפדפן: "ברמן זיכתה — אין נייר" במאזן ובכרטיס ההחזרה, שאלת האישור עם התאריך ותיבות הסימון, ביטול ולחיצה בחוץ בלי לרשום, שמירה, "בטל את האישור" — בלחיצות אמיתיות ובלי גלילה לצדדים');
} finally {
  await browser.close();
  server.close();
}
