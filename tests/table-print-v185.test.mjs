// v185 — הטבלה המלאה כתמונה להדפסה.
// 7.12.2026, בעל העסק, על "טבלה מלאה — כל החודש בפריסה אחת (גוללת לצדדים)" שבמרכזת החודשית: "הייתי רוצה שיהיה אפשרות
// להוריד אותה כתמונה ואז לעשות אותה להדפסה". במסך הטבלה גוללת לצדדים (חודש שלם אינו נכנס לרוחב טלפון), ולכן צילום מסך
// נותן רק חלק ממנה. מ-185 כפתור "תמונה להדפסה": אותה טבלה מצוירת על דף A4 (index.html: mtxPrintPlan,
// mtxPrintDrawPage, openMtxPrint), ומהתצוגה המקדימה — שיתוף / שמירה / הדפסה.
// מ-186 הכפתור כבר לא בראש הטבלה אלא בראש תוצאת המרכזת (rangePrintButtonHtml) — המקום והמראה שלו נבדקים ב-
// tests/print-button-top-v186.test.mjs; כאן נשאר מה שהכפתור עושה.
// מה שנבדק כאן, על הקוד עצמו ועל נתוני ספטמבר 2026 (tests/month-2026-09.json — אותם נתונים של monthly-invoice.test.mjs):
// - החלוקה לדפים (mtxPrintPlan): חודש שלם — דף אחד לרוחב; טווח קצר — לאורך; הרבה מוצרים או יותר מחודש — כמה דפים; ובכל
//   מקרה כל שורה וכל יום מצוירים פעם אחת בדיוק, הכתב לא קטן מהמותר, והדף לא גולש.
// - הציור (mtxPrintDrawPage), על קנבס שמקליט מה צויר ואיפה: כל כמות וכל זיכוי בתא של המוצר והיום שלהם — לא חסר, לא עודף,
//   לא זז; עמודות הסיכום ושורות הסה״כ; שום טקסט לא יוצא מהעמודה שלו; הכול בשחור על לבן.
// - הכותרת ושם הקובץ (mtxPrintInfo), סימוני השורה כטקסט (mtxRowFlagsText), וההתאמה לרוחב (mtxPrintFit).
// - התצוגה המקדימה: מה נפתח, אילו כפתורים בכל מכשיר, שיתוף, הורדה, הדפסה וסגירה.
// הדפדפן האמיתי (התמונה עצמה, חלון השיתוף, קובץ ההורדה ודף ההדפסה) — tests/table-print-browser.mjs.
// הרצה: TZ=Asia/Jerusalem node --test tests/table-print-v185.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runtime, fixture, html } from './receipt-scan-harness.mjs';

const MONTH = JSON.parse(fs.readFileSync(new URL('./month-2026-09.json', import.meta.url), 'utf8')).collections;
const withId = o => Object.entries(o).map(([id, v]) => ({ id, ...v }));
const MINUS = '−';

// קנבס שמקליט: כל טקסט (מה, איפה, באיזה כתב, יישור וכיוון), כל מלבן (הקווים) והמסגרת. רוחב טקסט — 0.56 מגובה הכתב לכל
// תו: לא המידות של Heebo, אבל עקבי — מה שהקוד מדד הוא מה שהבדיקה מודדת
function fakeCanvas() {
  const texts = [], rects = [], frames = [];
  const sizeOf = font => Number((/(\d+(?:\.\d+)?)px/.exec(font) || [])[1]) || 10;
  const ctx = {
    fillStyle: '', strokeStyle: '', textBaseline: '', direction: 'ltr', textAlign: 'start', font: '', lineWidth: 1,
    measureText(str) { return { width: [...String(str)].length * sizeOf(this.font) * 0.56 }; },
    fillText(text, x, y) {
      const width = this.measureText(text).width;
      const left = this.textAlign === 'right' ? x - width : this.textAlign === 'left' ? x : x - width / 2;
      texts.push({ text, x, y, left, right: left + width, size: sizeOf(this.font), weight: Number(this.font.split(' ')[0]), align: this.textAlign, dir: this.direction, color: this.fillStyle });
    },
    fillRect(x, y, w, h) { rects.push({ x, y, w, h, color: this.fillStyle }); },
    strokeRect(x, y, w, h) { frames.push({ x, y, w, h, line: this.lineWidth, color: this.strokeStyle }); }
  };
  const cv = { width: 0, height: 0, texts, rects, frames, getContext: () => ctx,
    toBlob(done, type) { cv.encoded = (cv.encoded || 0) + 1; done(new Blob(['png ' + cv.width + 'x' + cv.height], { type })); } };
  return cv;
}

// האפליקציה עם החודש. d — מה שהמסך מחזיק אחרי "חשב" (lastRangeData); ua — הדפדפן (אייפון / אחר); share — האם הוא יודע
// לשתף קבצים, ומה קורה כשמשתפים ('ok', 'abort' — המשתמש סגר את החלון, 'fail')
function app({ from = '2026-09-01', to = '2026-09-30', ua = 'Mozilla/5.0 (Linux; Android 14) Chrome/130', share = null } = {}) {
  const r = runtime({ data: { ...fixture(), products: withId(MONTH.products), promos: withId(MONTH.promos) }, globals: { Blob, File } });
  r.context.testMonth = structuredClone({ receipts: withId(MONTH.receipts), returns: withId(MONTH.returns) });
  r.j = expr => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
  r.run(`receipts = testMonth.receipts; returns = testMonth.returns; todayStr = () => '2026-10-05'; ledgerInvalidate();
    var d = receiptRangeData('${from}', '${to}'); lastRangeData = d;`);
  // מה שחסר בדפדפן המדומה של הבדיקות: הסרת מאזין, חלון ההדפסה, קנבס, וקישור להורדה
  const win = r.context.window, doc = r.context.document, nav = r.context.navigator;
  r.printed = 0; r.listening = new Set(); r.canvases = []; r.downloads = []; r.shared = [];
  win.addEventListener = type => { r.listening.add(type); };
  win.removeEventListener = type => { r.listening.delete(type); };
  win.print = () => { r.printed++; };
  const create = doc.createElement;
  doc.createElement = tag => {
    if (tag === 'canvas') { const cv = fakeCanvas(); r.canvases.push(cv); return cv; }
    if (tag === 'a') { const a = { href: '', download: '', click() { r.downloads.push({ href: a.href, name: a.download }); }, remove() {} }; return a; }
    return create(tag);
  };
  nav.userAgent = ua; nav.platform = '';
  if (share) {
    nav.canShare = data => !!(data && data.files && data.files.length);
    nav.share = async data => {
      r.shared.push(Array.from(data.files || [], f => ({ name: f.name, type: f.type }))); // Array.from: מערך של הבדיקה, לא של ה-VM
      if (share === 'abort') throw Object.assign(new Error('closed'), { name: 'AbortError' });
      if (share === 'fail') throw Object.assign(new Error('not allowed'), { name: 'NotAllowedError' });
    };
  }
  // מצייר דף אחד ומחזיר את מה שצויר: geo (המקומות), texts, rects, frames
  r.draw = (index = 0, expr = 'd') => {
    const cv = fakeCanvas(); r.context.testCanvas = cv;
    const geo = r.j(`(() => { const x = ${expr}, plan = mtxPrintPlan(x.matrix.list.length, x.matrix.days.length); return { plan, info: mtxPrintInfo(x, new Date('2026-12-07T08:03:00')), geo: mtxPrintDrawPage(testCanvas, x.matrix, plan, ${index}, mtxPrintInfo(x, new Date('2026-12-07T08:03:00'))) }; })()`);
    return { ...geo, cv, texts: cv.texts, rects: cv.rects, frames: cv.frames };
  };
  r.visible = id => !r.node(id).classList.contains('hidden');
  // לחיצה על "תמונה להדפסה", והמתנה עד שהתמונה מוכנה (או שההכנה נכשלה)
  r.open = async () => { r.click('mtx-print'); for (let i = 0; i < 5; i++) await new Promise(done => setImmediate(done)); };
  r.runTimers = () => { const list = r.callbacks.splice(0); list.forEach(fn => { try { fn(); } catch (e) {} }); };
  return r;
}
// העמודה של טקסט: לפי נקודת העיגון שלו (אמצע העמודה; בעמודת השם — הקצה הימני שלה)
const colOf = (geo, t) => geo.cols.findIndex(c => t.align === 'right' ? (t.x > c.l && t.x <= c.r) : (t.x >= c.l && t.x < c.r));
const rowOf = (geo, t) => Math.floor((t.y - geo.bodyTop) / geo.rowH);
const inBody = (geo, t) => t.y > geo.bodyTop && t.y < geo.footTop;

test('הכפתור "תמונה להדפסה", הטבלה המלאה שבמסך, והנתונים של החודש', () => {
  const r = app();
  const m = r.j('({ rows: d.matrix.list.length, days: d.matrix.days.length, total: d.matrix.total, inc: d.matrix.totalInc, first: d.matrix.days[0], last: d.matrix.days[d.matrix.days.length - 1] })');
  assert.deepEqual([m.rows, m.days, m.total], [25, 29, 14316.09], 'ספטמבר 2026: 25 פריטים, 29 ימי תנועה, 14,316.09 לפני מע״מ');
  assert.equal(m.first.day, '2026-09-01'); assert.equal(m.last.day, '2026-09-30');
  // v186: הכפתור הוא rangePrintButtonHtml, בראש התוצאה; בכרטיס "טבלה מלאה" הוא כבר לא מופיע (כפתור אחד, במקום אחד)
  const button = r.run('rangePrintButtonHtml(d)');
  assert.match(button, /^<button data-role="mtx-print"[^>]*>.*תמונה להדפסה.*כל הטבלה על דף A4.*<\/button>$/);
  const grid = r.run('rangeProductGridHtml(d.matrix)');
  assert.ok(!grid.includes('mtx-print') && !grid.includes('<button'), 'בכרטיס "טבלה מלאה" אין כפתור');
  assert.ok(grid.indexOf('טבלה מלאה — כל החודש בפריסה אחת') > 0 && grid.indexOf('טבלה מלאה — כל החודש בפריסה אחת') < grid.indexOf('<table'));
  // הטבלה שבמסך לא השתנתה: אותן עמודות ואותן שורות סיכום
  ['>פריט<', '>מחירון<', '>כמות<', '>מחיר<', '>לתשלום<', 'סה״כ כמות', 'סה״כ ₪'].forEach(x => assert.ok(grid.includes(x), x));
  assert.match(html, /role === 'mtx-print'\) openMtxPrint\(\)/, 'הלחיצה מגיעה ל-openMtxPrint');
  ['mtxPrintModal', 'mtxPrintPages', 'mtxPrintClose', 'mtxPrintShare', 'mtxPrintSave', 'mtxPrintPrint', 'mtxPrintSheet'].forEach(id => assert.ok(html.includes('id="' + id + '"'), id));
});

test('החלוקה לדפים: חודש שלם על דף אחד לרוחב, טווח קצר לאורך', () => {
  const r = app();
  const plan = (rows, days) => r.j(`mtxPrintPlan(${rows}, ${days})`);
  const month = plan(25, 29);
  assert.equal(month.landscape, true); assert.equal(month.pages.length, 1);
  assert.deepEqual([month.pageW, month.pageH], [297, 210]);
  assert.deepEqual(month.pages[0], { rows: [0, 25], days: [0, 29], totals: true, foot: true });
  assert.ok(month.scale > 0.83 && month.scale < 0.85, 'הכתב מוקטן רק כמה שצריך כדי ש-29 ימים ייכנסו ברוחב: ' + month.scale);
  // חודש של 31 ימים, ועד 31 מוצרים — עדיין דף אחד
  assert.equal(plan(25, 31).pages.length, 1); assert.equal(plan(25, 31).landscape, true);
  assert.equal(plan(31, 31).pages.length, 1, '31 מוצרים על 31 ימים נכנסים בדף אחד');
  assert.ok(plan(31, 31).scale >= 0.78);
  assert.equal(plan(29, 29).pages.length, 1, '29 מוצרים: הכתב קטן במעט במקום לפתוח דף שני');
  // שבוע: דף לאורך, בגודל מלא
  const week = plan(22, 6);
  assert.equal(week.landscape, false); assert.equal(week.scale, 1); assert.equal(week.pages.length, 1);
  assert.deepEqual([week.pageW, week.pageH], [210, 297]);
  // חצי חודש: נכנס בדף אחד בשני הכיוונים — נבחר הכיוון שבו הכתב גדול יותר
  const half = plan(24, 14);
  assert.equal(half.pages.length, 1); assert.equal(half.landscape, true); assert.ok(half.scale > 0.95);
  // טבלה ריקה או מספרים לא תקינים: דף אחד, בלי לקרוס
  [[0, 0], [NaN, 5], [-3, 2], [1, 1]].forEach(([a, b]) => assert.equal(r.j(`mtxPrintPlan(${a}, ${b})`).pages.length, 1));
});

test('החלוקה לדפים: הרבה מוצרים — כמה דפים שווים; יותר מחודש — הימים מתחלקים, והסיכום בדף האחרון', () => {
  const r = app();
  const plan = (rows, days) => r.j(`mtxPrintPlan(${rows}, ${days})`);
  const many = plan(58, 29);
  assert.equal(many.pages.length, 2); assert.equal(many.landscape, true);
  assert.deepEqual(many.pages.map(p => p.rows), [[0, 29], [29, 58]], 'השורות מתחלקות בשווה בין הדפים');
  assert.deepEqual(many.pages.map(p => [p.totals, p.foot]), [[true, false], [true, true]], 'עמודות הסיכום בכל דף; שורות הסה״כ רק באחרון');
  assert.deepEqual(plan(32, 30).pages.map(p => p.rows), [[0, 16], [16, 32]]);
  const two = plan(25, 58);
  assert.equal(two.parts, 2);
  assert.deepEqual(two.pages.map(p => p.days), [[0, 29], [29, 58]]);
  assert.deepEqual(two.pages.map(p => [p.totals, p.foot]), [[false, true], [true, true]], 'כמות, מחיר ולתשלום — בדף של הימים האחרונים');
  const big = plan(70, 70);
  assert.equal(big.pages.length, big.parts * (big.pages.length / big.parts));
  assert.ok(big.pages.length >= 6);
});

test('החלוקה לדפים: בכל גודל — כל שורה וכל יום פעם אחת, הכתב לא קטן מהמותר, והדף לא גולש', () => {
  const r = app();
  const out = r.j(`(() => {
    const bad = [];
    for (let rows = 1; rows <= 130; rows += (rows < 40 ? 1 : 7)) for (let days = 1; days <= 95; days += (days < 35 ? 1 : 6)) {
      const p = mtxPrintPlan(rows, days), note = msg => bad.push(rows + 'x' + days + ': ' + msg);
      const seen = {};
      p.pages.forEach(pg => { for (let i = pg.rows[0]; i < pg.rows[1]; i++) for (let j = pg.days[0]; j < pg.days[1]; j++) seen[i + ':' + j] = (seen[i + ':' + j] || 0) + 1; });
      let cells = 0, dup = 0; Object.keys(seen).forEach(k => { cells++; if (seen[k] !== 1) dup++; });
      if (cells !== rows * days || dup) note('cells ' + cells + ' dup ' + dup);
      if (!(p.scale <= 1 && p.scale >= MTX_MIN_SCALE - 1e-9)) note('scale ' + p.scale);
      if (!(p.row >= MTX_DIM.rowTight * p.scale - 1e-9 && p.row <= MTX_DIM.row * p.scale + 1e-9)) note('row ' + p.row);
      const totalsPages = {}, footRows = {};
      p.pages.forEach(pg => {
        const nd = pg.days[1] - pg.days[0], nr = pg.rows[1] - pg.rows[0];
        const width = (MTX_DIM.name + MTX_DIM.list + MTX_DIM.day * nd + (pg.totals ? MTX_DIM.qty + MTX_DIM.unit + MTX_DIM.amount : 0)) * p.scale;
        if (width > p.pageW - 2 * MTX_PAGE.margin + 1e-6) note('width ' + width);
        const height = MTX_DIM.top + MTX_DIM.bottom + (MTX_DIM.head + (pg.foot ? 2 * MTX_DIM.foot : 0)) * p.scale + nr * p.row;
        if (height > p.pageH - 2 * MTX_PAGE.margin + 1e-6) note('height ' + height);
        if (nd < 1 || nr < 1) note('empty page');
        if (pg.totals) totalsPages[pg.rows[0]] = (totalsPages[pg.rows[0]] || 0) + 1;
        if (pg.totals && pg.days[1] !== days) note('totals not on the last days');
        if (pg.foot) footRows[pg.days[0]] = (footRows[pg.days[0]] || 0) + 1;
        if (pg.foot && pg.rows[1] !== rows) note('foot not on the last rows');
      });
      // כל קבוצת שורות מקבלת את עמודות הסיכום פעם אחת, וכל קבוצת ימים את שורות הסה״כ פעם אחת
      if (Object.keys(totalsPages).length !== p.pages.length / p.parts || Object.keys(totalsPages).some(k => totalsPages[k] !== 1)) note('totals count');
      if (Object.keys(footRows).length !== p.parts || Object.keys(footRows).some(k => footRows[k] !== 1)) note('foot count');
    }
    return bad;
  })()`);
  assert.deepEqual(out, []);
});

test('הציור: כל כמות וכל זיכוי בתא של המוצר והיום שלהם — לא חסר, לא עודף, לא זז', () => {
  const r = app();
  const p = r.draw(0), g = p.geo, m = r.j('d.matrix');
  assert.deepEqual([p.cv.width, g.width], [2970, 2970], 'דף A4 לרוחב ב-10 נקודות למ״מ');
  assert.ok(p.cv.height <= 2100 && p.cv.height > 1900, 'גובה הדף: ' + p.cv.height);
  // העמודות מימין לשמאל, צמודות, מקצה לקצה
  assert.deepEqual(g.cols.map(c => c.kind), ['name', 'list'].concat(m.days.map(() => 'day'), ['qty', 'unit', 'amount']));
  assert.deepEqual(g.cols.filter(c => c.kind === 'day').map(c => c.day), m.days.map(x => x.day), 'הימים לפי הסדר, הראשון מימין');
  assert.equal(g.cols[0].r, g.x1); assert.equal(g.cols[g.cols.length - 1].l, g.x0);
  assert.deepEqual([g.x0, g.x1], [70, 2900], 'שוליים של 7 מ״מ בתוך התמונה');
  g.cols.forEach((c, i) => { assert.ok(c.r > c.l); if (i) assert.equal(c.r, g.cols[i - 1].l, 'עמודה ' + i + ' צמודה לקודמת'); });
  const dayW = g.cols.filter(c => c.kind === 'day').map(c => c.r - c.l);
  assert.ok(Math.max(...dayW) - Math.min(...dayW) <= 1, 'עמודות הימים שוות');
  // מה שצויר בתאי הימים, לפי שורה ועמודה
  const drawn = {};
  p.texts.filter(t => inBody(g, t)).forEach(t => {
    const c = g.cols[colOf(g, t)];
    if (c && c.kind === 'day') (drawn[rowOf(g, t) + '|' + c.day] = drawn[rowOf(g, t) + '|' + c.day] || []).push(t.text);
  });
  const expected = {};
  m.list.forEach((row, i) => m.days.forEach(x => {
    const cell = row.days[x.day];
    if (!cell || (!cell.q && !cell.r)) return;
    expected[i + '|' + x.day] = (cell.q ? [String(cell.q)] : []).concat(cell.r ? [MINUS + cell.r] : []);
  }));
  assert.deepEqual(drawn, expected);
  assert.ok(Object.keys(expected).length > 300, 'ספטמבר: מאות תאים מלאים (' + Object.keys(expected).length + ')');
  // כמה ערכים מהנייר של ספטמבר, כפי שהם בטבלה שבמסך
  const at = (code, day) => drawn[m.list.findIndex(x => x.code === code) + '|' + day];
  assert.deepEqual(at('101', '2026-09-01'), ['20']);
  assert.deepEqual(at('101', '2026-09-05'), [MINUS + '6'], 'יום של החזרה בלבד: רק המינוס, בשורה התחתונה');
  assert.deepEqual(at('233', '2026-09-01'), ['15', MINUS + '1'], 'כמות, ומתחתיה מה שזוכה באותו יום');
  assert.equal(at('111', '2026-09-01'), undefined, 'תא ריק נשאר ריק');
  // הכמות בשורה העליונה של התא והזיכוי בתחתונה, שניהם באמצע העמודה, משמאל לימין (שהמינוס יישב משמאל לספרה)
  p.texts.filter(t => inBody(g, t) && (g.cols[colOf(g, t)] || {}).kind === 'day').forEach(t => {
    const c = g.cols[colOf(g, t)], top = g.bodyTop + rowOf(g, t) * g.rowH, part = (t.y - top) / g.rowH;
    assert.equal(t.x, (c.l + c.r) / 2); assert.equal(t.align, 'center'); assert.equal(t.dir, 'ltr');
    if (t.text.startsWith(MINUS)) assert.ok(part > 0.75 && part < 0.95, 'זיכוי בשורה התחתונה'); else assert.ok(part > 0.35 && part < 0.6, 'כמות בשורה העליונה');
    assert.ok(t.text.startsWith(MINUS) ? t.size < 26 : t.size > 26, 'הזיכוי בכתב קטן מהכמות');
  });
});

test('הציור: שם המוצר, הקוד, המחירון, עמודות הסיכום ושורות הסה״כ', () => {
  const r = app();
  const p = r.draw(0), g = p.geo, m = r.j('d.matrix');
  const fmt = r.j(`d.matrix.list.map(x => ({ list: x.list ? fmt3(x.list) : '—', qty: mtxQty(x.expectedQty), credited: x.credited ? mtxQty(x.credited) : '', unit: fmt3(x.unit), amount: fmtMoney(x.amount) }))`);
  const cell = (i, kind) => p.texts.filter(t => inBody(g, t) && rowOf(g, t) === i && (g.cols[colOf(g, t)] || {}).kind === kind).sort((a, b) => a.y - b.y).map(t => t.text);
  m.list.forEach((row, i) => {
    const name = cell(i, 'name');
    assert.equal(name.length, 2, row.code);
    assert.ok(name[0] === row.name || (name[0].endsWith('…') && row.name.startsWith(name[0].slice(0, -1).trim())), 'השם, שלם או מקוצר ב"…": ' + name[0]);
    assert.ok(name[1] === row.code || name[1].startsWith(row.code + ' · '), 'מתחת לשם הקוד: ' + name[1]);
    assert.deepEqual(cell(i, 'list'), [fmt[i].list]);
    assert.deepEqual(cell(i, 'qty'), [fmt[i].qty].concat(fmt[i].credited ? [MINUS + fmt[i].credited] : []));
    assert.deepEqual(cell(i, 'unit'), [fmt[i].unit]);
    assert.deepEqual(cell(i, 'amount'), [fmt[i].amount]);
  });
  // השורה של אחיד פרוס (101) כמו בחשבונית: 412 יחידות (18 זוכו), 5.741, 2,365.29
  const i101 = m.list.findIndex(x => x.code === '101');
  assert.deepEqual([cell(i101, 'name'), cell(i101, 'list'), cell(i101, 'qty'), cell(i101, 'unit'), cell(i101, 'amount')],
    [['אחיד פרוס ברמן', '101'], ['6.24'], ['412', MINUS + '18'], ['5.741'], ['2,365.29']]);
  // מוצר במבצע מסומן ליד הקוד
  assert.deepEqual(cell(m.list.findIndex(x => x.code === '1231'), 'name'), ['לחמניות 10 בשקית', '1231 · מבצע']);
  // השם מיושר לימין, בעברית מימין לשמאל
  p.texts.filter(t => inBody(g, t) && colOf(g, t) === 0).forEach(t => { assert.equal(t.align, 'right'); assert.equal(t.dir, 'rtl'); assert.ok(t.x < g.cols[0].r && t.x > g.cols[0].r - 20); });
  // הכותרות
  const head = p.texts.filter(t => t.y > g.top && t.y < g.bodyTop);
  const headOf = kind => head.filter(t => (g.cols[colOf(g, t)] || {}).kind === kind).map(t => t.text);
  assert.deepEqual([headOf('name'), headOf('list'), headOf('qty'), headOf('unit'), headOf('amount')], [['פריט'], ['מחירון'], ['כמות'], ['מחיר'], ['לתשלום']]);
  g.cols.forEach((c, k) => {
    if (c.kind !== 'day') return;
    const x = m.days.find(y => y.day === c.day);
    assert.deepEqual(head.filter(t => colOf(g, t) === k).sort((a, b) => a.y - b.y).map(t => t.text), [x.num, x.wd], 'מספר היום ומתחתיו היום בשבוע');
  });
  // שורות הסה״כ: כמות לכל יום (חויב פחות זוכה) וסכום מעוגל, ובעמודות הסיכום — סך הכמות וסך החשבונית
  assert.equal(g.footTop, g.bodyTop + 25 * g.rowH); assert.equal(g.bottom, g.footTop + 2 * g.footH);
  const foot = k => p.texts.filter(t => t.y > g.footTop + k * g.footH && t.y < g.footTop + (k + 1) * g.footH);
  const footOf = (k, kind, day) => foot(k).filter(t => { const c = g.cols[colOf(g, t)] || {}; return c.kind === kind && (!day || c.day === day); }).map(t => t.text);
  assert.deepEqual(footOf(0, 'name'), ['סה״כ כמות']); assert.deepEqual(footOf(1, 'name'), ['סה״כ ₪ (מעוגל)']);
  m.days.forEach(x => {
    const a = m.dayAgg[x.day];
    assert.deepEqual(footOf(0, 'day', x.day), [String(a.q - a.r).replace('-', MINUS)], 'סה״כ כמות ב-' + x.md);
    assert.deepEqual(footOf(1, 'day', x.day), [(Math.round(a.amount) || 0).toLocaleString('he-IL').replace(/[‎‏]/g, '').replace('-', MINUS)], 'סה״כ ₪ ב-' + x.md);
  });
  assert.deepEqual(footOf(0, 'day', '2026-09-01'), ['81']); assert.deepEqual(footOf(1, 'day', '2026-09-01'), ['598']);
  assert.deepEqual(footOf(0, 'day', '2026-09-05'), [MINUS + '36'], 'יום של החזרות בלבד — במינוס');
  assert.deepEqual([footOf(0, 'qty'), footOf(0, 'unit'), footOf(0, 'amount')], [['1,992'], [], []]);
  assert.deepEqual([footOf(1, 'qty'), footOf(1, 'unit'), footOf(1, 'amount')], [[], [], ['14,316.09']]);
  assert.equal(m.list.reduce((a, x) => a + x.expectedQty, 0), 1992);
});

test('הציור: שום טקסט לא יוצא מהעמודה שלו או מהדף, והכול בשחור מלא על לבן', () => {
  const r = app();
  const p = r.draw(0), g = p.geo;
  // הרקע: לבן על כל הדף, לפני כל דבר אחר
  assert.deepEqual(p.rects[0], { x: 0, y: 0, w: 2970, h: p.cv.height, color: '#ffffff' });
  p.rects.slice(1).forEach(x => assert.equal(x.color, '#000000'));
  p.texts.forEach(t => assert.equal(t.color, '#000000', t.text));
  assert.deepEqual(p.frames.map(f => f.color), ['#000000']);
  // בתוך הטבלה כל טקסט בתוך העמודה שלו; מחוץ לה — בתוך השוליים
  p.texts.forEach(t => {
    assert.ok(t.left >= g.x0 - 0.5 && t.right <= g.x1 + 0.5, 'בתוך שולי הדף: ' + t.text);
    assert.ok(t.y > 70 && t.y < p.cv.height - 70, 'לא בשוליים העליונים/התחתונים: ' + t.text);
    if (t.y <= g.top || t.y >= g.bottom) return;
    const c = g.cols[colOf(g, t)];
    assert.ok(c, 'טקסט בטבלה שייך לעמודה: ' + t.text);
    assert.ok(t.left >= c.l && t.right <= c.r, 'בתוך העמודה (' + c.kind + '): ' + t.text + ' ' + Math.round(t.left) + '–' + Math.round(t.right) + ' מול ' + c.l + '–' + c.r);
  });
  // שם ארוך מקוצר ב"…" ולא גולש; מספר לא נחתך אף פעם
  r.run(`var long = structuredClone(d); long.matrix.list[0].name = 'לחם מחמצת כוסמין מלא עם גרעיני דלעת וחמניות בתוספת שיפון — מארז משפחתי גדול במיוחד'; long.matrix.list[0].amount = 1234567.89;`);
  const q = r.draw(0, 'long'), first = q.texts.filter(t => inBody(q.geo, t) && rowOf(q.geo, t) === 0);
  const name = first.find(t => colOf(q.geo, t) === 0 && t.weight === 800);
  assert.ok(name.text.endsWith('…') && name.text.length < 60 && name.left >= q.geo.cols[0].l, 'השם קוצר: ' + name.text);
  assert.ok(first.some(t => t.text === '1,234,567.89'), 'הסכום נשאר שלם');
  // הקווים: מסגרת, קו עבה מתחת לכותרות ומעל הסה״כ, קו דק בין כל שתי שורות, וקו בין כל שתי עמודות — בינוני בין שבוע לשבוע
  assert.deepEqual(p.frames.map(f => [f.w, f.h, f.line]), [[g.x1 - g.x0, g.bottom - g.top, 5]]);
  const rows = p.rects.slice(1).filter(x => x.w === g.x1 - g.x0), colsLines = p.rects.slice(1).filter(x => x.h === g.bottom - g.top);
  assert.equal(rows.length, 1 + 24 + 2, 'קווי השורות'); assert.equal(colsLines.length, g.cols.length - 1, 'קווי העמודות');
  assert.deepEqual(rows.filter(x => x.h === 5).map(x => x.y + 2), [g.bodyTop, g.footTop]);
  assert.ok(rows.filter(x => x.h !== 5).every(x => x.h === 2));
  const lineAt = x => colsLines.find(l => l.x <= x && l.x + l.w > x).w;
  const border = (a, b) => lineAt(g.cols.find(c => c.day === b).r);
  assert.equal(border('2026-09-01', '2026-09-02'), 2, 'בתוך שבוע — קו דק');
  assert.equal(border('2026-09-05', '2026-09-06'), 4, 'בין שבת לראשון — קו בינוני');
  assert.equal(border('2026-09-11', '2026-09-13'), 4, 'שבוע חדש גם כשיום שבת חסר');
  assert.equal(lineAt(g.cols[1].l), 5, 'בין המחירון לימים — קו עבה'); assert.equal(lineAt(g.cols[g.cols.length - 3].r), 5, 'בין הימים לסיכום — קו עבה');
  assert.equal(lineAt(g.cols[0].l), 2); assert.equal(lineAt(g.cols[g.cols.length - 1].r), 2);
});

test('הציור: מעל הטבלה הכותרת והסכום, מתחתיה ההסבר ומי הפיק ומתי', () => {
  const r = app();
  const p = r.draw(0), g = p.geo;
  const above = p.texts.filter(t => t.y < g.top), below = p.texts.filter(t => t.y > g.bottom);
  assert.deepEqual(above.map(t => [t.text, t.align]), [
    ['מרכזת חודשית ברמן — ספטמבר 2026', 'right'],
    ['צפוי בחשבונית: ₪14,316.09 לפני מע״מ · ₪16,892.99 כולל מע״מ', 'left'],
    ['25 פריטים · 29 ימי תנועה', 'right']]);
  assert.equal(above[0].x, g.x1); assert.equal(above[1].x, g.x0); assert.ok(above[0].size > above[1].size);
  assert.ok(above[2].right < above[0].left && above[2].left > above[1].right, 'הספירה בין הכותרת לסכום, בלי לעלות עליהם');
  assert.deepEqual(below.map(t => [t.text, t.align]), [
    ['מיני מרקט שלום · הופק ב-7.12.2026 08:03', 'left'],
    ['בכל תא: הכמות שחויבה בתעודה, ומתחתיה במינוס מה שזוכה באותו יום · כמות = חויב פחות זוכה · המחירים לפי מחיר הלקוח ומבצעי המרכזת, לפני מע״מ', 'right']]);
  assert.ok(below[1].left > below[0].right, 'ההסבר לא עולה על שורת ההפקה');
  assert.equal(p.info.fullMonth, true); assert.equal(p.info.file, 'berman-2026-09');
});

test('כמה דפים: כל דף עם הכותרת והכותרות שלו, "דף 1 מתוך 2", ושורות הסה״כ רק בדף האחרון', () => {
  const r = app();
  // 58 מוצרים: כל שורה פעמיים, בקודים אחרים
  r.run(`var many = structuredClone(d); many.matrix.list = many.matrix.list.concat(many.matrix.list.map(x => ({ ...x, key: 'x' + x.key, code: '9' + x.code, name: x.name + ' (2)' })), many.matrix.list.slice(0, 8).map(x => ({ ...x, key: 'y' + x.key, code: '8' + x.code })));`);
  const a = r.draw(0, 'many'), b = r.draw(1, 'many');
  assert.equal(a.plan.pages.length, 2);
  assert.deepEqual([a.geo.rows, b.geo.rows], [[0, 29], [29, 58]]);
  [a, b].forEach(p => {
    assert.equal(p.texts[0].text, 'מרכזת חודשית ברמן — ספטמבר 2026');
    assert.ok(p.texts.some(t => t.text === 'פריט') && p.texts.some(t => t.text === 'לתשלום'), 'שורת הכותרות בכל דף');
    assert.ok(p.cv.height <= 2100);
  });
  assert.ok(!a.texts.some(t => t.text === 'סה״כ כמות') && b.texts.some(t => t.text === 'סה״כ כמות'));
  assert.equal(a.geo.bottom, a.geo.footTop, 'בדף הראשון אין שורות סה״כ');
  assert.ok(a.texts.some(t => t.text.endsWith(' · דף 1 מתוך 2')) && b.texts.some(t => t.text.endsWith(' · דף 2 מתוך 2')));
  const codes = p => p.texts.filter(t => inBody(p.geo, t) && colOf(p.geo, t) === 0 && t.weight === 700).map(t => t.text.split(' · ')[0]);
  assert.deepEqual(codes(a).concat(codes(b)), r.j('many.matrix.list.map(x => x.code)'), 'כל המוצרים, כל אחד פעם אחת, לפי הסדר');
});

test('יותר מחודש: הימים מתחלקים בין דפים, החודש מסומן בכותרת היום הראשון, והסיכום בדף האחרון', () => {
  const r = app();
  // ספטמבר ועוד אותו חודש שוב כאוקטובר
  r.run(`var two = structuredClone(d); (() => {
    const m = two.matrix, oct = k => k.replace('2026-09', '2026-10');
    const days2 = m.days.map(x => ({ ...x, day: oct(x.day), md: x.md.replace('/09', '/10') }));
    m.list.forEach(row => Object.keys(row.days).forEach(k => { row.days[oct(k)] = row.days[k]; }));
    Object.keys(m.dayAgg).forEach(k => { m.dayAgg[oct(k)] = m.dayAgg[k]; });
    m.days = m.days.concat(days2); two.to = '2026-10-31';
  })();`);
  const a = r.draw(0, 'two'), b = r.draw(1, 'two');
  assert.equal(a.plan.parts, 2); assert.equal(a.plan.pages.length, 2);
  assert.equal(a.info.title, 'מרכזת ברמן — 1.9.2026 עד 31.10.2026'); assert.equal(a.info.file, 'berman-2026-09-01_2026-10-31');
  assert.deepEqual(a.geo.cols.map(c => c.kind).slice(-1), ['day'], 'בדף הראשון אין עמודות סיכום');
  assert.deepEqual(b.geo.cols.map(c => c.kind).slice(-3), ['qty', 'unit', 'amount']);
  assert.ok(a.geo.cols.every(c => !c.day || c.day < '2026-10') && b.geo.cols.every(c => !c.day || c.day > '2026-10'));
  const headDay = (p, k) => p.texts.filter(t => t.y > p.geo.top && t.y < p.geo.bodyTop && colOf(p.geo, t) === k).sort((x, y) => x.y - y.y)[0].text;
  assert.equal(headDay(a, 2), '01/09', 'היום הראשון בדף — עם החודש'); assert.equal(headDay(a, 3), '02');
  assert.equal(headDay(b, 2), '01/10'); assert.equal(headDay(b, 3), '02');
  assert.ok(a.texts.some(t => t.text.endsWith(' · דף 1 מתוך 2 · ימים 01/09–30/09')) && b.texts.some(t => t.text.endsWith(' · דף 2 מתוך 2 · ימים 01/10–30/10')));
  [a, b].forEach(p => assert.ok(p.texts.some(t => t.text === 'סה״כ כמות'), 'שורות הסה״כ של הימים בכל דף'));
  // טווח שחוצה חודש בתוך דף אחד: היום הראשון של החודש החדש כתוב עם החודש, ולפניו קו עבה
  r.run(`var cross = structuredClone(d); (() => {
    const m = cross.matrix, mv = k => k < '2026-09-16' ? k.replace('2026-09', '2026-10') : k;
    m.days = m.days.map(x => ({ ...x, day: mv(x.day), md: mv(x.day).slice(8) + '/' + mv(x.day).slice(5, 7) })).sort((x, y) => x.day < y.day ? -1 : 1);
    m.list.forEach(row => { const o = {}; Object.keys(row.days).forEach(k => { o[mv(k)] = row.days[k]; }); row.days = o; });
    const agg = {}; Object.keys(m.dayAgg).forEach(k => { agg[mv(k)] = m.dayAgg[k]; }); m.dayAgg = agg;
    cross.from = '2026-09-16'; cross.to = '2026-10-15';
  })();`);
  const c = r.draw(0, 'cross'), g = c.geo, k = g.cols.findIndex(x => x.day === '2026-10-01');
  assert.equal(c.plan.pages.length, 1);
  assert.equal(headDay(c, 2), '16/09'); assert.equal(headDay(c, k), '01/10'); assert.equal(headDay(c, k + 1), '02'); assert.equal(headDay(c, k - 1), '30');
  const line = c.rects.slice(1).find(l => l.h === g.bottom - g.top && l.x <= g.cols[k].r && l.x + l.w > g.cols[k].r);
  assert.equal(line.w, 5, 'בין חודש לחודש — קו עבה');
});

test('טווח קצר: דף לאורך, בגודל מלא, והתמונה נגמרת אחרי הטבלה', () => {
  const r = app({ from: '2026-09-06', to: '2026-09-11' });
  const p = r.draw(0), g = p.geo, m = r.j('d.matrix');
  assert.deepEqual([m.list.length, m.days.length], [22, 6]);
  assert.equal(p.plan.landscape, false); assert.equal(p.plan.scale, 1);
  assert.equal(p.cv.width, 2100); assert.ok(p.cv.height < 2970, 'דף שאינו מלא יוצא נמוך יותר: ' + p.cv.height);
  assert.equal(p.cv.height, g.bottom + 125, 'אחרי הטבלה: שורת ההסבר והשוליים');
  assert.equal(p.info.title, 'מרכזת ברמן — 6.9.2026 עד 11.9.2026'); assert.equal(p.info.fullMonth, false);
  assert.equal(p.info.file, 'berman-2026-09-06_2026-09-11');
  // המקום שנשאר ברוחב: קודם לעמודת השם, והשאר בשווה בין האחרות
  assert.ok(g.cols[0].r - g.cols[0].l > 760, 'עמודת השם התרחבה');
  assert.equal(p.texts.filter(t => t.text === 'צפוי בחשבונית: ₪3,869.82 לפני מע״מ · ₪4,566.39 כולל מע״מ').length, 1);
});

test('הכותרת ושם הקובץ: חודש שלם בשמו, טווח אחר בתאריכים שלו', () => {
  const r = app();
  const info = (from, to) => r.j(`mtxPrintInfo({ matrix: d.matrix, from: '${from}', to: '${to}' }, new Date('2026-12-07T08:03:00'))`);
  const pick = x => [x.title, x.file, x.fullMonth];
  assert.deepEqual(pick(info('2026-09-01', '2026-09-30')), ['מרכזת חודשית ברמן — ספטמבר 2026', 'berman-2026-09', true]);
  assert.deepEqual(pick(info('2026-02-01', '2026-02-28')), ['מרכזת חודשית ברמן — פברואר 2026', 'berman-2026-02', true]);
  assert.deepEqual(pick(info('2028-02-01', '2028-02-29')), ['מרכזת חודשית ברמן — פברואר 2028', 'berman-2028-02', true], 'שנה מעוברת');
  assert.deepEqual(pick(info('2028-02-01', '2028-02-28')), ['מרכזת ברמן — 1.2.2028 עד 28.2.2028', 'berman-2028-02-01_2028-02-28', false], 'חודש שלא הסתיים אינו "חודשית"');
  assert.deepEqual(pick(info('2026-09-01', '2026-09-29')), ['מרכזת ברמן — 1.9.2026 עד 29.9.2026', 'berman-2026-09-01_2026-09-29', false]);
  assert.deepEqual(pick(info('2026-09-02', '2026-09-30')), ['מרכזת ברמן — 2.9.2026 עד 30.9.2026', 'berman-2026-09-02_2026-09-30', false]);
  assert.deepEqual(pick(info('2026-09-01', '2026-10-31')), ['מרכזת ברמן — 1.9.2026 עד 31.10.2026', 'berman-2026-09-01_2026-10-31', false]);
  assert.deepEqual(pick(info('2026-09-09', '2026-09-09')), ['מרכזת ברמן — 9.9.2026', 'berman-2026-09-09', false]);
  assert.deepEqual(pick(info('2026-09-09', '')), ['מרכזת ברמן — מ-9.9.2026', 'berman-2026-09-09', false]);
  assert.deepEqual(pick(info('', '2026-09-09')), ['מרכזת ברמן — עד 9.9.2026', 'berman-2026-09-09', false]);
  assert.deepEqual(pick(info('', '')), ['מרכזת ברמן', 'berman-table', false]);
  const x = info('2026-09-01', '2026-09-30');
  assert.equal(x.counts, '25 פריטים · 29 ימי תנועה');
  assert.equal(x.totals, 'צפוי בחשבונית: ₪14,316.09 לפני מע״מ · ₪16,892.99 כולל מע״מ');
  assert.equal(x.made, 'מיני מרקט שלום · הופק ב-7.12.2026 08:03');
  assert.match(x.file, /^[a-z0-9_-]+$/, 'שם קובץ באנגלית ובלי רווחים — נשמר ונשלח בלי הפתעות');
  r.run(`storeName = 'המכולת של דנה';`);
  assert.equal(info('2026-09-01', '2026-09-30').made, 'המכולת של דנה · הופק ב-7.12.2026 08:03');
  r.run(`storeName = '';`);
  assert.equal(info('2026-09-01', '2026-09-30').made, 'הופק ב-7.12.2026 08:03');
});

test('סימוני השורה כטקסט, מספרים, והתאמת טקסט לרוחב', () => {
  const r = app();
  const flags = row => r.j(`mtxRowFlagsText(${JSON.stringify(row)})`);
  assert.deepEqual(flags({}), []);
  assert.deepEqual(flags({ promo: true }), ['מבצע']);
  assert.deepEqual(flags({ promo: true, prices: [12, 14.28] }), ['מבצע', 'המחיר השתנה']);
  assert.deepEqual(flags({ prices: [12] }), []);
  assert.deepEqual(flags({ openUnits: 2 }), ['חסר 2 יח׳ שטרם זוכה']);
  assert.deepEqual(flags({ openUnits: -3 }), ['+3 יח׳ מעבר לחיוב']);
  assert.deepEqual(flags({ unpriced: true }), ['ללא מחיר']);
  const other = r.j('d.matrix.list[12]');
  assert.deepEqual(flags({ openUnits: 2, swaps: [{ role: 'a', other: other.pid, q: 2 }] }), ['במקום 2 יח׳ זוכה ' + other.name], 'החלפה שמסבירה את כל החוסר: בלי "חסר"');
  assert.deepEqual(flags({ openUnits: -2, swaps: [{ role: 'b', other: other.pid, q: 2 }] }), ['2 יח׳ זוכו במקום ' + other.name]);
  assert.deepEqual(flags({ openUnits: 1, swaps: [{ role: 'a', other: 'code_777', q: 1 }] }), ['במקום 1 יח׳ זוכה 777'], 'מוצר שנמחק מהקטלוג — הקוד שלו');
  assert.deepEqual(flags({ openUnits: 3, swaps: [{ role: 'a', other: other.pid, q: 2 }] }), ['חסר 1 יח׳ שטרם זוכה', 'במקום 2 יח׳ זוכה ' + other.name], 'מה שההחלפה לא מסבירה נשאר "חסר"');
  // סימני הכיוון הנסתרים של toLocaleString יורדים, ומקף הופך למינוס אמיתי
  assert.equal(r.run(`mtxPrintNum('\\u200e-1,234.5\\u200f')`), MINUS + '1,234.5');
  assert.equal(r.run(`mtxPrintNum(-7)`), MINUS + '7'); assert.equal(r.run(`mtxPrintNum(null)`), ''); assert.equal(r.run(`mtxPrintNum(0)`), '0');
  assert.match(html, /function mtxPrintNum\(s\) \{ return String\(s == null \? '' : s\)\.replace\(\/\[\\u200e\\u200f\\u061c\]\/g, ''\)/, 'הסימנים הנסתרים כתובים בקוד כ-\\u ולא כתווים שלא רואים');
  // mtxPrintFit: נכנס — כמו שהוא; לא נכנס — מקטינים עד הרצפה; עדיין לא — חותכים ב"…" (רק כשמותר)
  r.context.testCanvas = fakeCanvas();
  const fit = (str, size, max, floor, cut) => r.j(`mtxPrintFit(testCanvas.getContext('2d'), ${JSON.stringify(str)}, 800, ${size}, ${max}, ${floor}, ${cut})`);
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  const plain = fit('אבגדה', 20, 100, 0.6, true);
  assert.deepEqual([plain.text, plain.size, plain.fits], ['אבגדה', 20, true]); assert.ok(near(plain.width, 56));
  const small = fit('אבגדהוזחטי', 20, 100, 0.6, true); // 112 ברוחב מלא
  assert.equal(small.text, 'אבגדהוזחטי'); assert.ok(small.size < 20 && small.size >= 12 && small.width <= 100 && small.fits);
  const cut = fit('לחם מחמצת כוסמין מלא עם גרעינים', 20, 100, 0.8, true);
  assert.ok(cut.text.endsWith('…') && cut.width <= 100 && !cut.fits && cut.size === 16, JSON.stringify(cut));
  assert.ok('לחם מחמצת כוסמין מלא עם גרעינים'.startsWith(cut.text.slice(0, -1)), 'נחתך מהסוף');
  assert.ok(!/\s…$/.test(cut.text), 'בלי רווח לפני ה"…"');
  const whole = fit('1,234,567.89', 20, 60, 0.6, false);
  assert.equal(whole.text, '1,234,567.89', 'מספר לא נחתך'); assert.equal(whole.fits, false); assert.equal(whole.size, 12);
  const free = fit('אבג', 20, null, 0.6, true);
  assert.deepEqual([free.text, free.size, free.fits], ['אבג', 20, true], 'בלי הגבלת רוחב'); assert.ok(near(free.width, 33.6));
});

test('פתיחת התצוגה המקדימה: התמונה מוכנה, שם הקובץ, והכפתורים של מכשיר שאינו אייפון', async () => {
  const r = app({ share: 'ok' });
  assert.equal(r.visible('mtxPrintModal'), false);
  await r.open();
  assert.equal(r.visible('mtxPrintModal'), true, 'החלון נפתח');
  assert.equal(r.node('mtxPrintSub').textContent, 'ספטמבר 2026 · דף A4 לרוחב');
  const st = r.j('({ busy: mtxPrint.busy, landscape: mtxPrint.landscape, pages: mtxPrint.pages.map(p => ({ name: p.name, w: p.w, h: p.h, url: p.url.slice(0, 5), file: !!p.file })) })');
  assert.equal(st.busy, false); assert.equal(st.landscape, true);
  assert.equal(st.pages.length, 1);
  assert.deepEqual([st.pages[0].name, st.pages[0].w, st.pages[0].url, st.pages[0].file], ['berman-2026-09.png', 2970, 'blob:', true]);
  assert.ok(st.pages[0].h <= 2100);
  const pages = r.node('mtxPrintPages').innerHTML;
  assert.match(pages, /<img src="blob:[^"]+" width="2970" height="\d+" alt="מרכזת חודשית ברמן — ספטמבר 2026"/);
  assert.equal((pages.match(/<img /g) || []).length, 1); assert.ok(!pages.includes('fa-spinner'), 'ה"מכין את התמונה" ירד');
  assert.equal(r.canvases.length, 1, 'קנבס אחד'); assert.deepEqual([r.canvases[0].width, r.canvases[0].height], [0, 0], 'הזיכרון של הקנבס שוחרר');
  assert.equal(r.run('mtxPrint.pages[0].file.type'), 'image/png');
  // אנדרואיד / מחשב: "הדפס" ו"הורד תמונה", ו"שתף" צדדי כשהדפדפן יודע לשתף קבצים
  assert.deepEqual([r.visible('mtxPrintPrint'), r.visible('mtxPrintSave'), r.visible('mtxPrintShare')], [true, true, true]);
  assert.deepEqual([r.node('mtxPrintPrint').disabled, r.node('mtxPrintSave').disabled, r.node('mtxPrintShare').disabled], [false, false, false]);
  assert.equal(r.node('mtxPrintSaveLabel').textContent, 'הורד תמונה'); assert.equal(r.node('mtxPrintShareLabel').textContent, 'שתף');
  assert.match(r.node('mtxPrintShare').className, /bg-slate-100/);
  assert.equal(r.node('mtxPrintHint').textContent, '״הדפס״ פותח את חלון ההדפסה, על דף A4 לרוחב. ״הורד תמונה״ שומר בתיקיית ההורדות.');
  assert.deepEqual(r.toasts, []);
});

test('אייפון: כפתור אחד — "שתף / שמור תמונה"; בלי שיתוף קבצים — "הורד תמונה" ולחיצה ארוכה', async () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15';
  const r = app({ ua: iphone, share: 'ok' });
  await r.open();
  assert.deepEqual([r.visible('mtxPrintPrint'), r.visible('mtxPrintSave'), r.visible('mtxPrintShare')], [false, false, true]);
  assert.equal(r.node('mtxPrintShareLabel').textContent, 'שתף / שמור תמונה');
  assert.match(r.node('mtxPrintShare').className, /bg-amber-600/, 'הכפתור הראשי');
  assert.equal(r.node('mtxPrintHint').textContent, 'בחלון השיתוף: ״הדפס״ שולח למדפסת, ״שמור תמונה״ שומר בתמונות. אפשר גם לחיצה ארוכה על התמונה.');
  await r.run('mtxPrintShare()');
  assert.deepEqual(r.shared, [[{ name: 'berman-2026-09.png', type: 'image/png' }]], 'חלון השיתוף מקבל את קובץ התמונה');
  assert.deepEqual(r.toasts, []); r.runTimers(); assert.deepEqual(r.downloads, [], 'שיתוף שהצליח — בלי הורדה');
  // אייפון ישן, בלי שיתוף קבצים
  const old = app({ ua: iphone });
  await old.open();
  assert.deepEqual([old.visible('mtxPrintPrint'), old.visible('mtxPrintSave'), old.visible('mtxPrintShare')], [false, true, false]);
  assert.equal(old.node('mtxPrintHint').textContent, 'לחיצה ארוכה על התמונה — ״שמור בתמונות״ או ״שתף״, ומשם אפשר גם להדפיס.');
  // מחשב בלי שיתוף: "הדפס" ו"הורד תמונה" בלבד
  const desk = app({ ua: 'Mozilla/5.0 (Windows NT 10.0) Firefox/133' });
  await desk.open();
  assert.deepEqual([desk.visible('mtxPrintPrint'), desk.visible('mtxPrintSave'), desk.visible('mtxPrintShare')], [true, true, false]);
  // אייפד שמזדהה כמחשב מק עם מגע — כמו אייפון
  const pad = app({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15', share: 'ok' });
  pad.context.navigator.platform = 'MacIntel'; pad.context.navigator.maxTouchPoints = 5;
  await pad.open();
  assert.deepEqual([pad.visible('mtxPrintPrint'), pad.visible('mtxPrintSave'), pad.visible('mtxPrintShare')], [false, false, true]);
});

test('שיתוף: סגירת חלון השיתוף אינה תקלה; שיתוף שנכשל — הורדה; ולחיצה כפולה אינה פותחת שני חלונות', async () => {
  const closed = app({ share: 'abort' });
  await closed.open();
  await closed.run('mtxPrintShare()');
  closed.runTimers();
  assert.equal(closed.shared.length, 1); assert.deepEqual(closed.downloads, []); assert.deepEqual(closed.toasts, [], 'המשתמש סגר את החלון — בלי הודעה ובלי הורדה');
  assert.equal(closed.visible('mtxPrintModal'), true); assert.equal(closed.run('mtxPrint.sharing'), false);
  const failed = app({ share: 'fail' });
  await failed.open();
  const errors = []; const log = console.error; console.error = (...a) => errors.push(a);
  try { await failed.run('mtxPrintShare()'); } finally { console.error = log; }
  failed.runTimers();
  assert.equal(errors.length, 1);
  assert.deepEqual(failed.downloads.map(x => x.name), ['berman-2026-09.png'], 'שיתוף שנכשל — התמונה יורדת');
  assert.deepEqual(failed.toasts, ['התמונה ירדה — פתח אותה מהקבצים/הורדות']);
  // לחיצה שנייה בזמן שחלון השיתוף פתוח
  const twice = app({ share: 'ok' });
  await twice.open();
  let release; twice.context.navigator.share = () => { twice.shared.push('open'); return new Promise(done => { release = done; }); };
  const first = twice.run('mtxPrintShare()'), second = twice.run('mtxPrintShare()');
  await second;
  assert.equal(twice.shared.length, 1, 'חלון שיתוף אחד');
  release(); await first;
  assert.equal(twice.run('mtxPrint.sharing'), false);
});

test('הורדה והדפסה: קובץ PNG בשם החודש; ההדפסה על דף A4 בכיוון של התמונה, ואחריה המסך חוזר', async () => {
  const r = app();
  await r.open();
  r.run('mtxPrintDownload()');
  assert.deepEqual(r.downloads, [], 'ההורדה מתוזמנת'); r.runTimers();
  assert.equal(r.downloads.length, 1); assert.equal(r.downloads[0].name, 'berman-2026-09.png'); assert.match(r.downloads[0].href, /^blob:/);
  assert.deepEqual(r.toasts, ['התמונה ירדה — פתח אותה מהקבצים/הורדות']);
  // הדפסה
  r.run('mtxPrintPrint()');
  assert.equal(r.node('mtxPrintPageStyle').textContent, '@page { size: A4 landscape; margin: 0; }');
  assert.match(r.node('mtxPrintSheet').innerHTML, /^<img src="blob:[^"]+" alt="">$/);
  assert.equal(r.node('body').classList.contains('mtx-printing'), true);
  assert.ok(r.listening.has('afterprint'));
  await new Promise(done => setImmediate(done));
  assert.equal(r.printed, 1, 'חלון ההדפסה נפתח');
  r.run('mtxPrintAfter()');
  assert.equal(r.node('body').classList.contains('mtx-printing'), false);
  assert.equal(r.node('mtxPrintPageStyle').textContent, ''); assert.equal(r.node('mtxPrintSheet').innerHTML, '');
  assert.ok(!r.listening.has('afterprint'));
  assert.equal(r.visible('mtxPrintModal'), true, 'אחרי ההדפסה התצוגה המקדימה עדיין פתוחה');
  // כללי ההדפסה: רק דפי התמונה, דף לכל תמונה, ורק בזמן ההדפסה הזו
  const css = html.slice(html.indexOf('#mtxPrintSheet { display:none; }'), html.indexOf('</style>'));
  assert.match(css, /@media print \{[\s\S]*body\.mtx-printing > \*:not\(#mtxPrintSheet\) \{ display:none !important; \}/);
  assert.match(css, /#mtxPrintSheet img \{[^}]*break-after:page/);
  assert.ok(!/@media print \{\s*body > /.test(css), 'בלי body.mtx-printing הדפסה רגילה של המסך לא משתנה');
  // סגירה: החלון נסגר, התמונות יורדות מהמסך, והכתובות שלהן משתחררות קצת אחר כך
  const url = r.run('mtxPrint.pages[0].url');
  r.run('closeMtxPrint()');
  assert.equal(r.visible('mtxPrintModal'), false); assert.equal(r.node('mtxPrintPages').innerHTML, ''); assert.equal(r.run('mtxPrint'), null);
  r.run('mtxPrintDownload(); mtxPrintPrint(); mtxPrintShare();'); r.runTimers();
  assert.equal(r.downloads.length, 1, 'אחרי הסגירה הכפתורים לא עושים כלום'); assert.equal(r.printed, 1);
  assert.match(url, /^blob:/);
});

test('טווח לאורך וכמה דפים בתצוגה המקדימה; ובלי נתונים — הודעה ולא חלון ריק', async () => {
  const week = app({ from: '2026-09-06', to: '2026-09-11' });
  await week.open();
  assert.equal(week.node('mtxPrintSub').textContent, '6.9.2026 עד 11.9.2026 · דף A4 לאורך');
  assert.equal(week.run('mtxPrint.pages[0].name'), 'berman-2026-09-06_2026-09-11.png'); assert.equal(week.run('mtxPrint.pages[0].w'), 2100);
  week.run('mtxPrintPrint()');
  assert.equal(week.node('mtxPrintPageStyle').textContent, '@page { size: A4 portrait; margin: 0; }');
  assert.match(week.node('mtxPrintHint').textContent, /על דף A4 לאורך/);
  // 58 מוצרים: שני דפים, שני קבצים
  const many = app({ share: 'ok' });
  many.run(`d.matrix.list = d.matrix.list.concat(d.matrix.list.map(x => ({ ...x, key: 'x' + x.key, code: '9' + x.code })), d.matrix.list.slice(0, 8).map(x => ({ ...x, key: 'y' + x.key, code: '8' + x.code })));`);
  await many.open();
  assert.equal(many.node('mtxPrintSub').textContent, 'ספטמבר 2026 · 2 דפי A4 לרוחב');
  assert.deepEqual(many.j('mtxPrint.pages.map(p => p.name)'), ['berman-2026-09-1.png', 'berman-2026-09-2.png']);
  const pages = many.node('mtxPrintPages').innerHTML;
  assert.equal((pages.match(/<img /g) || []).length, 2); assert.ok(pages.includes('דף 1 מתוך 2') && pages.includes('דף 2 מתוך 2'));
  assert.equal(many.node('mtxPrintSaveLabel').textContent, 'הורד תמונות');
  await many.run('mtxPrintShare()');
  assert.deepEqual(many.shared[0].map(f => f.name), ['berman-2026-09-1.png', 'berman-2026-09-2.png'], 'שני הדפים בשיתוף אחד');
  many.run('mtxPrintDownload()'); many.runTimers();
  assert.deepEqual(many.downloads.map(x => x.name), ['berman-2026-09-1.png', 'berman-2026-09-2.png']);
  assert.deepEqual(many.toasts, ['2 תמונות ירדו — פתח אותן מהקבצים/הורדות']);
  many.run('mtxPrintPrint()');
  assert.equal((many.node('mtxPrintSheet').innerHTML.match(/<img /g) || []).length, 2, 'דף לכל תמונה');
  // בלי חישוב של חודש / חודש בלי תנועה
  const none = app();
  none.run('lastRangeData = null;');
  await none.open();
  assert.deepEqual(none.toasts, ['אין טבלה להדפסה — חשב קודם את החודש']); assert.equal(none.visible('mtxPrintModal'), false);
  const empty = app({ from: '2025-01-01', to: '2025-01-31' });
  assert.equal(empty.j('d.matrix.list.length'), 0);
  await empty.open();
  assert.deepEqual(empty.toasts, ['אין טבלה להדפסה — חשב קודם את החודש']); assert.equal(empty.visible('mtxPrintModal'), false);
});

test('תקלה בהכנת התמונה: החלון נסגר עם הודעה, ואפשר לנסות שוב', async () => {
  const r = app();
  let broken = true;
  const create = r.context.document.createElement;
  r.context.document.createElement = tag => {
    const el = create(tag);
    if (tag === 'canvas' && broken) el.toBlob = done => done(null); // הדפדפן לא הצליח לקודד את התמונה
    return el;
  };
  const errors = []; const log = console.error; console.error = (...a) => errors.push(a);
  try { await r.open(); } finally { console.error = log; }
  assert.equal(errors.length, 1);
  assert.deepEqual(r.toasts, ['לא הצלחתי להכין את התמונה — נסה שוב']);
  assert.equal(r.visible('mtxPrintModal'), false); assert.equal(r.run('mtxPrint'), null, 'לא נשאר "מכין את התמונה" תקוע');
  broken = false;
  await r.open();
  assert.equal(r.visible('mtxPrintModal'), true); assert.equal(r.run('mtxPrint.pages.length'), 1);
});

test('התמונה היא תצוגה בלבד: שום חישוב לא משתנה ושום דבר לא נכתב לענן', async () => {
  const r = app({ share: 'ok' });
  const before = r.run('JSON.stringify(d.matrix)'), writes = r.writes.length;
  await r.open();
  await r.run('mtxPrintShare()'); r.run('mtxPrintDownload(); mtxPrintPrint();'); r.runTimers(); r.run('closeMtxPrint()');
  assert.equal(r.run('JSON.stringify(d.matrix)'), before, 'הטבלה שבזיכרון לא השתנתה');
  assert.equal(r.run('JSON.stringify(receiptRangeData("2026-09-01", "2026-09-30").matrix)'), before, 'חישוב חוזר נותן אותה טבלה');
  assert.equal(r.writes.length, writes, 'בלי כתיבה לענן');
  assert.equal(r.requests.length, 0, 'בלי בקשות רשת');
});

test('גרסה 185 בדף וב-service worker', () => {
  const v = html.match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 185);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
