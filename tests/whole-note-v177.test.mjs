// v177 — תעודה ארוכה שחולקה מוצגת כתעודה אחת, במסך האישור ובכרטיס הצילום.
// 29.11.2026, בעל העסק, בצילום הראשון של תעודת ברמן ארוכה (244867470, 15 שורות) מאז ש-175 התחיל לחלק: "אני מצלם, הוא חותך
// לי ומעלה רק חצי אחד, וצילמתי תעודה שלמה". שני החלקים נשלחו (בקשה אחת, שני עמודים) — אבל מסך האישור הציג רק את החלק
// הראשון ("חלק 1 מתוך 2", "אשר תמונה חתוכה"), וכך גם התמונה הממוזערת בכרטיס: מי שצילם תעודה שלמה ראה חצי תעודה.
// מה שנבדק (הכול בקוד של האפליקציה; המצלמה, הכנת התמונה והשרת — מזויפים, כמו ב-photo-confirm-v175):
// - הפריסה (aiSplitWholeLayout): כל החלקים זה אחרי זה, בלי חפיפה ובאותו רוחב; שלושה חלקים; 180° — לפי סדר העמודים; רבע
//   סיבוב — זה לצד זה, ראש הצילום בצד הנכון; חלק בלי נתוני מקור; עמוד רגיל וחלק שנשאר לבד — בלי איחוד.
// - מסך האישור של צילום נייר: כל החלקים בציור אחד לפי הסדר, התמונה הבודדת מוסתרת, "זו כל התעודה שצילמת", "אשר את כל
//   התעודה" (ולא "אשר תמונה חתוכה"), ואחרי האישור — בקשה אחת עם כל החלקים.
// - הכרטיס במסך הניירות: כל החלקים בתמונה הממוזערת; "כל התעודה כאן / נשלחה — ב-2 חלקים" לפני האישור, בתור ובזמן הקריאה.
// - סיבוב במסך: הציור מתעדכן (180° — הסדר מתהפך; 90° — זה לצד זה).
// - "חתוך תמונה" על תעודה שחולקה: הצילום המלא מחליף את החלקים והמסגרת נפתחת עליו; מה שמאושר נשלח כתמונה אחת.
//   בלי צילום מלא לחזור אליו (רשומה ישנה) — כמו עד 176: מסגרת על החלק שבמסך, ו"בטל חיתוך" מחזיר את כל התעודה.
// - "השאר תמונה מלאה": עמוד אחד, והמסך והכרטיס מציגים תמונה אחת.
// - תעודה רגילה (עמוד אחד): כמו תמיד; התמונה הממוזערת מציגה את כל התמונה (object-contain).
// - הקליטה עצמה ("עמוד אחרי עמוד"): אותו מסך מציג את כל התעודה; צפייה בחלק אחרי הקריאה — החלק עצמו.
// הרצה: TZ=Asia/Jerusalem node --test tests/whole-note-v177.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { app, delivery } from './one-button-helpers.mjs';

const json = (r, expr) => JSON.parse(r.run('JSON.stringify(' + expr + ')'));
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise(res => setImmediate(res)); };
const idle = async r => {
  for (let i = 0; i < 400 && r.run('!!(paperIntake && paperIntake.busy)'); i++) await new Promise(res => setImmediate(res));
  await r.run('paperJoinChain'); await settle();
};
const screen = r => { r.run('renderPaperIntake()'); return r.node('app').innerHTML; };
const sent = (r, i) => JSON.parse(r.requests[i].body).documents[0].pages;
const hidden = (r, id) => r.node(id).classList.contains('hidden');
// סדר התמונות בציור (לפי מקומן בקוד ה-SVG), ומלבן כל אחת
const drawn = svg => Array.from(svg.matchAll(/<image href="([^"]+)" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)).map(m => ({ url: m[1], x: +m[2], y: +m[3], w: +m[4], h: +m[5] }));
const box = svg => svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
// המלבנים של החלקים במקור, כמו שהצינור האמיתי נתן לצילום של 29.11 (3024×4032): אותו רוחב, והשני מתחיל מעט לפני שהראשון
// נגמר (גובה הנטייה — 70 פיקסל). לשלושה חלקים — שלישים של אותו נייר.
const REGIONS = { 2: [[344, 129, 2022, 1930], [344, 1989, 2022, 2043]], 3: [[344, 129, 2022, 1330], [344, 1400, 2022, 1330], [344, 2670, 2022, 1362]] };
// הכנת התמונה (מזויפת) כפי שהצינור האמיתי מחזיר אותה: עמוד אחד שנחתך, או חלקים של תעודה ארוכה שחולקה
function camera(r, parts = 1, extra = {}) {
  r.context.testParts = parts; r.context.testExtra = extra; r.context.testRegions = REGIONS[parts] || [[344, 129, 2022, 3903]];
  // התרשים הקטן שליד ההנחיה (מה נשלח מתוך הצילום): רושמים מה צויר בו
  const map = r.node('aiOrientationCropMap'); map.width = 84; map.height = 63; r.mapFills = [];
  map.getContext = () => ({ fillRect(...args) { r.mapFills.push([this.fillStyle].concat(args.map(v => Math.round(v * 10) / 10))); }, strokeRect() {} });
  r.run(`aiCompressInvoiceImage = async file => {
      const made = Array.from({ length: testParts }, (unused, i) => { const g = testRegions[i]; return Object.assign({
        dataUrl: 'data:image/jpeg;base64,' + file.name + (i + 1), baseDataUrl: 'data:image/jpeg;base64,' + file.name + (i + 1), rotation: 0,
        orientationConfirmed: false, cropped: true, autoCropped: true,
        cropInfo: testParts > 1 ? { v: 166, reason: 'split', part: i + 1, parts: testParts, pitch: 32, value: 35, tilt: -2, kept: { x: g[0] / 3024, y: g[1] / 4032, w: g[2] / 3024, h: g[3] / 4032 } }
          : { v: 180, reason: 'cropped', value: 35, splitReason: 'pitch_ok', kept: { x: g[0] / 3024, y: g[1] / 4032, w: g[2] / 3024, h: g[3] / 4032 } },
        quality: { v: 1, paperPx: 1850, sharpness: 0.6, contrast: 80, glarePct: 0, darkPct: 0, paperLuma: 215 }, qualityAdvice: null,
        originalImage: { dataUrl: 'data:image/jpeg;base64,' + file.name + 'full', region: { x: 0, y: 0, width: 3024, height: 4032 }, scale: 0.4588, rotationOffset: 0 },
        sourceRegion: { x: g[0], y: g[1], width: g[2], height: g[3] }, processScale: 1850 / Math.max(g[2], g[3]),
        name: file.name + '.jpg', bytes: 100 }, testParts > 1 ? { split: { group: 'g-' + file.name, index: i, count: testParts } } : {}, testExtra); });
      return made.length === 1 ? made[0] : made;
    };
    paperFileHash = async f => 'h-' + f.name;
    aiRenderInvoiceRotation = async (url, turns) => ({ dataUrl: turns ? url + '@' + turns : url, bytes: 100 });`);
}
const shoot = (r, name) => r.run(`paperPhotoFiles([{ name: ${JSON.stringify(name)} }])`);
const part = (name, n, turns) => 'data:image/jpeg;base64,' + name + n + (turns ? '@' + turns : '');
const layout = (r, pages, at) => { r.context.testLayoutPages = pages; return json(r, `(() => { const made = aiSplitWholeLayout({ pages: testLayoutPages }, testLayoutPages[${at || 0}]); return made && { width: made.width, height: made.height, side: made.side, count: made.count, tiles: made.tiles.map(t => [t.page.dataUrl, t.x, t.y, t.w, t.h]) }; })()`); };
const fake = (n, count, rotation, region) => Object.assign({ dataUrl: 'p' + n, rotation, split: { group: 'g', index: n - 1, count } }, region ? { sourceRegion: { x: region[0], y: region[1], width: region[2], height: region[3] } } : {});

test('הפריסה: החלקים זה אחרי זה, באותו רוחב ובלי חפיפה — גם כשאזורי המקור שלהם חופפים בגובה הנטייה', () => {
  const r = app(delivery('77001234'));
  const two = layout(r, REGIONS[2].map((g, i) => fake(i + 1, 2, 0, g)));
  assert.deepEqual(two, { width: 2022, height: 1930 + 2043, side: false, count: 2, tiles: [['p1', 0, 0, 2022, 1930], ['p2', 0, 1930, 2022, 2043]] },
    'במקור החלק השני מתחיל ב-1989 והראשון נגמר ב-2059; בציור השני מתחיל בדיוק איפה שהראשון נגמר');
  // אותה תוצאה מכל חלק של הקבוצה (המסך יכול להיפתח על כל אחד מהם)
  assert.deepEqual(layout(r, REGIONS[2].map((g, i) => fake(i + 1, 2, 0, g)), 1), two);
  const three = layout(r, REGIONS[3].map((g, i) => fake(i + 1, 3, 0, g)));
  assert.deepEqual([three.count, three.height, three.tiles.map(t => t[2])], [3, 1330 + 1330 + 1362, [0, 1330, 2660]]);
  // עמוד רגיל, וחלק שנשאר לבד — אין מה לאחד
  assert.equal(layout(r, [{ dataUrl: 'solo', rotation: 0 }]), null);
  assert.equal(layout(r, [fake(1, 2, 0, REGIONS[2][0])]), null);
  // עמוד אחר של אותה תעודה (צילום נוסף, לא חלק) אינו נכנס לציור
  r.context.testLayoutPages = [{ dataUrl: 'other', rotation: 0 }].concat(REGIONS[2].map((g, i) => fake(i + 1, 2, 0, g)));
  assert.deepEqual(json(r, 'aiSplitWholeLayout({ pages: testLayoutPages }, testLayoutPages[1]).tiles.map(t => t.page.dataUrl)'), ['p1', 'p2']);
  assert.equal(r.run('aiSplitWholeLayout({ pages: testLayoutPages }, testLayoutPages[0])'), null);
});

test('הפריסה אחרי סיבוב: 180° — כסדר העמודים (שכבר התהפך); רבע סיבוב — זה לצד זה, וראש הצילום בצד שאליו הסתובב', () => {
  const r = app(delivery('77001234'));
  // 180°: aiOrderSplitGroup כבר הפך את סדר העמודים — מה שהיה תחתית הצילום הוא עכשיו למעלה
  const upside = layout(r, [fake(2, 2, 180, REGIONS[2][1]), fake(1, 2, 180, REGIONS[2][0])]);
  assert.deepEqual([upside.side, upside.tiles.map(t => [t[0], t[2]])], [false, [['p2', 0], ['p1', 2043]]]);
  // רבע סיבוב ימינה: ראש הצילום עבר לצד ימין — החלק הראשון בצד ימין, והחלקים רחבים מגובהם
  const right = layout(r, REGIONS[2].map((g, i) => fake(i + 1, 2, 90, g)));
  assert.deepEqual(right, { width: 2043 + 1930, height: 2022, side: true, count: 2, tiles: [['p2', 0, 0, 2043, 2022], ['p1', 2043, 0, 1930, 2022]] });
  // רבע סיבוב שמאלה: ראש הצילום בצד שמאל
  const left = layout(r, REGIONS[2].map((g, i) => fake(i + 1, 2, 270, g)));
  assert.deepEqual(left.tiles.map(t => [t[0], t[1]]), [['p1', 0], ['p2', 1930]]);
  // חלק בלי נתוני מקור (רשומה ישנה, בדיקות) — עדיין כל החלקים, כל אחד בריבוע
  const bare = layout(r, [fake(1, 2, 0), fake(2, 2, 0)]);
  assert.deepEqual([bare.width, bare.height, bare.tiles.map(t => [t[0], t[2], t[3], t[4]])], [1000, 2000, [['p1', 0, 1000, 1000], ['p2', 1000, 1000, 1000]]]);
  // חלק צר מאחיו (נחתך ביד, עד 176) — ממורכז ברוחב
  const narrow = layout(r, [fake(1, 2, 0, [500, 129, 1000, 1930]), fake(2, 2, 0, REGIONS[2][1])]);
  assert.deepEqual([narrow.width, narrow.tiles[0].slice(1, 4)], [2022, [511, 0, 1000]]);
});

test('מסך האישור של תעודה ארוכה: כל התעודה על המסך — שני החלקים בציור אחד, "זו כל התעודה שצילמת", "אשר את כל התעודה"', async () => {
  const r = app(longDelivery());
  camera(r, 2);
  await shoot(r, 'a');
  assert.equal(r.requests.length, 0);
  assert.equal(hidden(r, 'aiOrientationParts'), false, 'הציור של כל התעודה מוצג');
  assert.equal(hidden(r, 'aiOrientationImage'), true, 'התמונה של החלק הראשון לבדו מוסתרת');
  const svg = r.node('aiOrientationParts').innerHTML;
  assert.match(svg, /^<svg data-whole-note="2" /);
  assert.deepEqual(box(svg), [2022, 3973]);
  assert.deepEqual(drawn(svg), [{ url: part('a', 1), x: 0, y: 0, w: 2022, h: 1930 }, { url: part('a', 2), x: 0, y: 1930, w: 2022, h: 2043 }], 'התמונות שנשלחות עצמן, הראשונה למעלה');
  assert.equal((svg.match(/<line /g) || []).length, 1, 'קו מקווקו אחד, בתפר');
  assert.match(svg, /<line x1="0" y1="1930" x2="2022" y2="1930" stroke="#f59e0b" stroke-width="3" stroke-dasharray="9 6"/);
  assert.match(svg, /aria-label="כל התעודה, ב-2 חלקים"/);
  assert.equal(r.node('aiOrientationLabel').textContent, 'נייר מהנהג · כל התעודה · v166 · תעודה ארוכה ב-2 חלקים · הוסרו 35% מהשוליים · נטייה 2° (החיתוך עוקב אחרי השורות)');
  assert.equal(r.node('aiOrientationHint').textContent, 'זו כל התעודה שצילמת. היא ארוכה, ולכן תיקרא ב-2 חלקים (הקו המקווקו) — שניהם נשלחים יחד. ודא שהכול בפנים, מהכותרת עד הסיכום.');
  assert.match(r.node('aiOrientationConfirm').innerHTML, /אשר את כל התעודה/);
  assert.doesNotMatch(r.node('aiOrientationConfirm').innerHTML, /חתוכה/);
  assert.doesNotMatch(r.node('aiOrientationLabel').textContent + r.node('aiOrientationHint').textContent, /חלק 1 מתוך/);
  assert.match(r.node('aiOrientationRestore').textContent, /השאר תמונה מלאה/);
  // התרשים: האזור הבהיר הוא כל חלקי התעודה יחד (344..2366 × 129..4032 מתוך 3024×4032), לא רק החלק הראשון
  assert.deepEqual(r.mapFills.filter(f => f[0] === '#f8fafc').pop(), ['#f8fafc', 9.6, 2, 56.2, 61]);
  // אישור אחד — בקשה אחת עם שני החלקים, לפי הסדר; והמסך לא משאיר את התמונות בדף
  await r.run('aiConfirmOrientationReview()');
  assert.equal(r.run('aiOrientationSession'), null);
  assert.equal(r.node('aiOrientationParts').innerHTML, '');
  assert.equal(hidden(r, 'aiOrientationParts'), true);
  await idle(r);
  assert.equal(r.requests.length, 1);
  assert.deepEqual(sent(r, 0), [part('a', 1), part('a', 2)]);
  assert.equal(r.run('paperIntake.items[0].status'), 'delivery');
});

// תעודה ארוכה: השרת מחזיר ב-pageCount את מספר התמונות שקיבל
function longDelivery(number = '77001234', pages = 2) {
  const p = delivery(number);
  const doc = p.scan.documents[0];
  doc.pageCount = pages;
  doc.rows.forEach((row, i) => { row.sourcePage = i < 3 ? 1 : pages; });
  return p;
}

test('הכרטיס במסך הניירות: כל התעודה בתמונה הממוזערת, ו"כל התעודה כאן / נשלחה — ב-2 חלקים" בכל מצב שבו הצילום עוד מוצג', async () => {
  const r = app(longDelivery());
  camera(r, 2);
  await shoot(r, 'a');
  // מחכה לאישור
  let html = screen(r);
  const thumb = html.match(/<div data-thumb-parts="2" class="[^"]*w-16[^"]*" style="height:(\d+)px">(<svg[\s\S]*?<\/svg>)<\/div>/);
  assert.ok(thumb, 'התמונה הממוזערת היא כל התעודה');
  assert.equal(Number(thumb[1]), Math.round(64 * 3973 / 2022), 'גובה המסגרת לפי התעודה (126 פיקסל לרוחב 64)');
  assert.deepEqual(drawn(thumb[2]).map(t => t.url), [part('a', 1), part('a', 2)]);
  assert.match(thumb[2], /stroke-width="1\.5" stroke-dasharray="4 3"/, 'קו דק בתמונה הקטנה');
  assert.doesNotMatch(html, /object-cover/);
  assert.match(html, /מחכה לאישור התמונה<\/div><div[^>]*>לא נשלח לקריאה לפני שתאשר\. כל התעודה כאן — ב-2 חלקים, כי היא ארוכה\.<\/div>/);
  // בזמן הקריאה (הבקשה מוחזקת): "קורא…" — וכל התעודה נשלחה
  const release = r.hold();
  await r.run('aiConfirmOrientationReview()');
  for (let i = 0; i < 400 && r.requests.length < 1; i++) await new Promise(res => setImmediate(res));
  assert.equal(r.run('paperIntake.items[0].status'), 'reading');
  html = screen(r);
  assert.match(html, /קורא…<\/div><div class="text-\[11px\] text-blue-700 font-bold">כל התעודה נשלחה — ב-2 חלקים, כי היא ארוכה\.<\/div>/);
  assert.match(html, /<div data-thumb-parts="2"/);
  assert.deepEqual(sent(r, 0), [part('a', 1), part('a', 2)]);
  release();
  await idle(r);
  // אושר ועוד לא נקרא (בלי רשת) — "מוכן לקריאה", ובתור — "ממתין לקריאה"
  const b = app(longDelivery());
  camera(b, 2);
  b.run('navigator.onLine = false');
  await shoot(b, 'a');
  await b.run('aiConfirmOrientationReview()');
  await idle(b);
  assert.equal(b.requests.length, 0);
  assert.match(screen(b), /מוכן לקריאה<\/div><div[^>]*>התמונה אושרה\. כל התעודה כאן — ב-2 חלקים, כי היא ארוכה\.<\/div>/);
  b.run(`paperIntake.items[0].status = 'queued'`);
  assert.match(screen(b), /ממתין לקריאה<\/div><div class="text-\[11px\] text-slate-500 font-bold">כל התעודה כאן — ב-2 חלקים, כי היא ארוכה\.<\/div>/);
  // קריאה שנכשלה — הצילום עוד כאן, כולו
  b.run(`paperIntake.items[0].status = 'error'; paperIntake.items[0].message = 'הקריאה נכשלה — נסה שוב'`);
  assert.match(screen(b), /<div data-thumb-parts="2"[\s\S]*הקריאה נכשלה — נסה שוב/);
});

test('שלושה חלקים: כולם בציור ובתמונה הממוזערת, "כולם נשלחים יחד", ובקשה אחת עם שלושה עמודים', async () => {
  const r = app(longDelivery('77001234', 3));
  camera(r, 3);
  await shoot(r, 'a');
  const svg = r.node('aiOrientationParts').innerHTML;
  assert.deepEqual(drawn(svg).map(t => [t.url, t.y]), [[part('a', 1), 0], [part('a', 2), 1330], [part('a', 3), 2660]]);
  assert.equal((svg.match(/<line /g) || []).length, 2);
  assert.match(r.node('aiOrientationLabel').textContent, /^נייר מהנהג · כל התעודה · v166 · תעודה ארוכה ב-3 חלקים/);
  assert.match(r.node('aiOrientationHint').textContent, /תיקרא ב-3 חלקים \(הקו המקווקו\) — כולם נשלחים יחד\./);
  const html = screen(r);
  assert.match(html, /<div data-thumb-parts="3"[^>]*style="height:127px"/, '64 × 4022 / 2022');
  assert.match(html, /כל התעודה כאן — ב-3 חלקים, כי היא ארוכה\./);
  await r.run('aiConfirmOrientationReview()');
  await idle(r);
  assert.deepEqual(sent(r, 0), [part('a', 1), part('a', 2), part('a', 3)]);
});

test('סיבוב במסך האישור: הציור מתעדכן — אחרי 180° הסדר מתהפך, ואחרי רבע סיבוב החלקים זה לצד זה', async () => {
  const r = app(longDelivery());
  camera(r, 2);
  await shoot(r, 'a');
  await r.run('aiRotateOrientationReview(1)');
  let svg = r.node('aiOrientationParts').innerHTML;
  assert.deepEqual(box(svg), [3973, 2022], 'רבע סיבוב ימינה: התעודה שוכבת');
  assert.deepEqual(drawn(svg).map(t => [t.url, t.x, t.w, t.h]), [[part('a', 2, 1), 0, 2043, 2022], [part('a', 1, 1), 2043, 1930, 2022]], 'ראש הצילום (החלק הראשון) בצד ימין');
  assert.match(svg, /<line x1="2043" y1="0" x2="2043" y2="2022"/);
  assert.match(r.node('aiOrientationLabel').textContent, /^נייר מהנהג · כל התעודה · סיבוב 90° · v166/);
  assert.match(r.node('aiOrientationConfirm').innerHTML, /אשר את כל התעודה/);
  await r.run('aiRotateOrientationReview(1)');
  svg = r.node('aiOrientationParts').innerHTML;
  assert.deepEqual(box(svg), [2022, 3973]);
  assert.deepEqual(drawn(svg).map(t => [t.url, t.y]), [[part('a', 2, 2), 0], [part('a', 1, 2), 2043]], '180°: מה שהיה תחתית הצילום למעלה — כמו שהתמונות יישלחו');
  // הכרטיס שמאחורי המסך מציג אותו דבר
  assert.deepEqual(drawn(screen(r).match(/<div data-thumb-parts="2"[^>]*>(<svg[\s\S]*?<\/svg>)/)[1]).map(t => t.url), [part('a', 2, 2), part('a', 1, 2)]);
  await r.run('aiRotateOrientationReview(1)');
  assert.deepEqual(drawn(r.node('aiOrientationParts').innerHTML).map(t => [t.url, t.x]), [[part('a', 1, 3), 0], [part('a', 2, 3), 1930]], 'רבע סיבוב שמאלה: ראש הצילום בצד שמאל');
  await r.run('aiConfirmOrientationReview()');
  await idle(r);
  assert.deepEqual(sent(r, 0), [part('a', 1, 3), part('a', 2, 3)]);
});

test('"חתוך תמונה" על תעודה שחולקה: הצילום המלא מחליף את החלקים והמסגרת נפתחת עליו — ומה שמאושר נשלח כתמונה אחת', async () => {
  const r = app(delivery('77001234'));
  camera(r, 2);
  await shoot(r, 'a');
  r.run('aiToggleCropMode()');
  await settle();
  assert.deepEqual(json(r, 'paperIntake.items[0].pages.map(p => [p.dataUrl, p.split, p.cropped, p.cropInfo.reason, p.orientationConfirmed])'), [[part('a', 'full'), null, false, 'full_image', false]]);
  assert.equal(r.run('paperIntake.items[0].page === paperIntake.items[0].pages[0]'), true);
  assert.deepEqual(json(r, '[aiOrientationSession.cropMode, aiOrientationSession.paper, !!aiOrientationSession.wasSplit]'), [true, true, true]);
  assert.equal(hidden(r, 'aiOrientationImage'), false, 'הצילום המלא מוצג, והמסגרת נפתחת עליו כשהוא נטען');
  assert.equal(hidden(r, 'aiOrientationParts'), true);
  assert.equal(r.node('aiOrientationParts').innerHTML, '');
  assert.equal(r.node('aiOrientationTitle').textContent, 'חיתוך התמונה');
  assert.equal(r.node('aiOrientationHint').textContent, 'גרור את הפינות כך שכל התעודה בתוך המסגרת, מהכותרת עד הסיכום. תמונה שנחתכת ביד נשלחת כתמונה אחת.');
  assert.match(r.node('aiOrientationConfirm').innerHTML, /אשר חיתוך והמשך/);
  assert.match(r.node('aiOrientationCrop').innerHTML, /בטל חיתוך/);
  assert.equal(r.requests.length, 0, 'שום דבר לא נשלח בלי אישור');
  // "בטל חיתוך" — הצילום המלא נשאר (כמו אחרי "השאר תמונה מלאה"), והמסך חוזר לבדיקה רגילה
  r.run('aiToggleCropMode()');
  assert.equal(r.run('aiOrientationSession.cropMode'), false);
  assert.match(r.node('aiOrientationConfirm').innerHTML, /אשר תמונה מלאה/);
  assert.equal(r.run('paperIntake.items[0].pages.length'), 1);
  // חיתוך שוב (עכשיו עמוד אחד — המסלול הרגיל), ואישור בלי להזיז את המסגרת: הצילום המלא נשלח, עמוד אחד
  r.run('aiToggleCropMode()');
  assert.equal(r.run('aiOrientationSession.cropMode'), true);
  await r.run('aiConfirmOrientationReview()');
  await idle(r);
  assert.equal(r.requests.length, 1);
  assert.deepEqual(sent(r, 0), [part('a', 'full')]);
});

test('"חתוך תמונה" כשאין צילום מלא לחזור אליו (רשומה ישנה): כמו עד 176 — מסגרת על החלק שבמסך; "בטל חיתוך" מחזיר את כל התעודה', async () => {
  const r = app(longDelivery());
  camera(r, 2, { originalImage: null });
  await shoot(r, 'a');
  assert.equal(hidden(r, 'aiOrientationParts'), false);
  r.run('aiToggleCropMode()');
  await settle();
  assert.deepEqual(json(r, 'paperIntake.items[0].pages.map(p => [p.dataUrl, p.split.index])'), [[part('a', 1), 0], [part('a', 2), 1]], 'החלקים נשארו');
  assert.equal(r.run('aiOrientationSession.cropMode'), true);
  assert.equal(hidden(r, 'aiOrientationImage'), false, 'החלק שנחתך מוצג לבדו');
  assert.equal(hidden(r, 'aiOrientationParts'), true);
  assert.match(r.node('aiOrientationLabel').textContent, /^נייר מהנהג · חלק 1 מתוך 2 · v166 · תעודה ארוכה · חלק 1 מתוך 2/);
  assert.equal(r.node('aiOrientationHint').textContent, 'גרור את הפינות רק אם צריך. השאר את כל הטקסט והסיכומים בתוך המסגרת.');
  r.run('aiToggleCropMode()');
  assert.equal(r.run('aiOrientationSession.cropMode'), false);
  assert.equal(hidden(r, 'aiOrientationParts'), false, 'כל התעודה חוזרת למסך');
  assert.equal(hidden(r, 'aiOrientationImage'), true);
  assert.match(r.node('aiOrientationConfirm').innerHTML, /אשר את כל התעודה/);
  await r.run('aiConfirmOrientationReview()');
  await idle(r);
  assert.deepEqual(sent(r, 0), [part('a', 1), part('a', 2)]);
});

test('"השאר תמונה מלאה": עמוד אחד — המסך והכרטיס מציגים תמונה אחת, בלי קו ובלי "חלקים"', async () => {
  const r = app(delivery('77001234'));
  camera(r, 2);
  await shoot(r, 'a');
  await r.run('aiRestoreOriginalImage()');
  assert.equal(hidden(r, 'aiOrientationImage'), false);
  assert.equal(hidden(r, 'aiOrientationParts'), true);
  assert.equal(r.node('aiOrientationParts').innerHTML, '');
  assert.equal(r.node('aiOrientationLabel').textContent, 'נייר מהנהג · תמונה מלאה · ללא חיתוך');
  assert.match(r.node('aiOrientationConfirm').innerHTML, /אשר תמונה מלאה/);
  const html = screen(r);
  assert.doesNotMatch(html, /data-thumb-parts|כל התעודה כאן/);
  assert.match(html, new RegExp('<img src="' + part('a', 'full') + '" alt="" class="w-16 h-20 object-contain bg-slate-100 '));
});

test('תעודה רגילה (עמוד אחד): מסך האישור כמו תמיד; התמונה הממוזערת מציגה את כל התמונה ולא רק את אמצעה', async () => {
  const r = app(delivery('77001234'));
  camera(r, 1);
  await shoot(r, 'a');
  assert.equal(hidden(r, 'aiOrientationImage'), false);
  assert.equal(hidden(r, 'aiOrientationParts'), true);
  assert.equal(r.node('aiOrientationParts').innerHTML, '');
  assert.equal(r.node('aiOrientationLabel').textContent, 'נייר מהנהג · v180 · חיתוך אוטומטי · הוסרו 35% מהשוליים');
  assert.match(r.node('aiOrientationHint').textContent, /^השוליים נחתכו אוטומטית\./);
  assert.match(r.node('aiOrientationConfirm').innerHTML, /אשר תמונה חתוכה/);
  let html = screen(r);
  assert.match(html, new RegExp('<img src="' + part('a', 1) + '" alt="" class="w-16 h-20 object-contain bg-slate-100 rounded-lg border border-slate-200 shrink-0">'));
  assert.doesNotMatch(html, /object-cover|data-thumb-parts|כל התעודה/);
  // "חתוך תמונה" על עמוד אחד — המסלול הרגיל: אותה תמונה, בלי להחליף אותה בצילום המלא
  r.run('aiToggleCropMode()');
  assert.deepEqual(json(r, '[aiOrientationSession.cropMode, !!aiOrientationSession.wasSplit, paperIntake.items[0].pages[0].dataUrl]'), [true, false, part('a', 1)]);
  assert.equal(r.node('aiOrientationHint').textContent, 'גרור את הפינות רק אם צריך. השאר את כל הטקסט והסיכומים בתוך המסגרת.');
  r.run('aiToggleCropMode()');
  const release = r.hold();
  await r.run('aiConfirmOrientationReview()');
  for (let i = 0; i < 400 && r.requests.length < 1; i++) await new Promise(res => setImmediate(res));
  html = screen(r);
  assert.match(html, /קורא…<\/div><\/div>/, 'בלי שורת "כל התעודה נשלחה" — אין חלקים');
  release();
  await idle(r);
  assert.deepEqual(sent(r, 0), [part('a', 1)]);
});

test('הקליטה עצמה ("עמוד אחרי עמוד"): אותו מסך מציג את כל התעודה מכל חלק; צפייה בחלק אחרי הקריאה — החלק עצמו', () => {
  const r = app(delivery('77001234'));
  r.context.testGroup = REGIONS[2].map((g, i) => ({ dataUrl: part('r', i + 1), baseDataUrl: part('r', i + 1), rotation: 0, orientationConfirmed: false, cropped: true, autoCropped: true,
    cropInfo: { v: 166, reason: 'split', part: i + 1, parts: 2, value: 35 }, sourceRegion: { x: g[0], y: g[1], width: g[2], height: g[3] }, split: { group: 'g-r', index: i, count: 2 } }));
  r.run('aiScanDocuments = [{ noteIndex: 0, pages: testGroup }]; aiScanResponse = null; aiScanBusy = false;');
  // נפתח על החלק השני — ועדיין כל התעודה, הראשון למעלה
  assert.equal(r.run('aiOpenOrientationReview(0, 1, false)'), true);
  assert.deepEqual(drawn(r.node('aiOrientationParts').innerHTML).map(t => t.url), [part('r', 1), part('r', 2)]);
  assert.equal(hidden(r, 'aiOrientationImage'), true);
  assert.equal(r.node('aiOrientationLabel').textContent, 'תעודה 1 · כל התעודה · v166 · תעודה ארוכה ב-2 חלקים · הוסרו 35% מהשוליים');
  assert.match(r.node('aiOrientationConfirm').innerHTML, /אשר את כל התעודה/);
  r.run('aiCloseOrientationReview(true)');
  // אחרי שיש תוצאה, פתיחה היא צפייה בלבד בחלק שנלחץ
  r.run('aiScanResponse = { scan: { documents: [] } };');
  assert.equal(r.run('aiOpenOrientationReview(0, 1, false)'), true);
  assert.equal(r.run('aiOrientationSession.reviewOnly'), true);
  assert.equal(hidden(r, 'aiOrientationImage'), false, 'החלק שנפתח מוצג לבדו, בגודל מלא');
  assert.equal(hidden(r, 'aiOrientationParts'), true);
  assert.equal(r.node('aiOrientationImage').src, part('r', 2));
  assert.match(r.node('aiOrientationLabel').textContent, /^תעודה 1 · חלק 2 מתוך 2 · v166 · תעודה ארוכה · חלק 2 מתוך 2/);
  assert.match(r.node('aiOrientationConfirm').innerHTML, /סגור וחזור לתוצאות/);
});

test('הגרסה 177 ומעלה, כולל ההערה ב-service worker', () => {
  const v = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').match(/const APP_VERSION = '(\d+)'/)[1];
  assert.ok(Number(v) >= 177, v);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), new RegExp('גרסת אפליקציה ' + v));
});
