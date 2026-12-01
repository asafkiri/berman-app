// קליטת ברמן — service worker v2 · גרסת אפליקציה 179
// הדף עצמו (index.html) מגיע מהרשת. רק כשהרשת לא עונה מוגש עותק שמור — ורק זה שה-worker הזה עצמו הביא מהרשת, ורק אם
// הוא מהשבוע האחרון. עותק ישן שנשאר במטמון של הדפדפן לא מוגש אף פעם.
//
// למה (v179): ב-30.11.2026 עותק ישן של האפליקציה (עד גרסה 86) נפתח במכשיר כלשהו ומחק עשר החזרות. דפדפן שמשחזר לשונית
// ישנה טוען את הדף מהמטמון שלו בלי לשאול את השרת, והקוד הישן רץ כאילו לא עברו חודשים. מכאן:
// 1. בקשת ניווט (טעינת הדף) עוברת כאן ונשלחת לרשת עם cache: 'no-cache' — הדפדפן שואל את השרת בכל טעינה. לא השתנה
//    כלום: תשובה קצרה, והדף מגיע מהמטמון. השתנה: הדף החדש יורד ומחליף את העותק שבמטמון. (לא 'no-store': אז העותק הישן
//    נשאר במטמון, וחוזר ביום שה-worker הזה כבר לא שם — נבדק ב-Chromium. ולא 'reload': אז כל פתיחה מורידה את כל הדף.)
// 2. הדף שהגיע מהרשת נשמר כאן (Cache Storage) כעותק יחיד. כשהרשת נכשלת, לא עונה בתוך NETWORK_WAIT_MS, או שהשרת עצמו
//    בתקלה — מוגש העותק הזה, אם אושר מול השרת ב-KEPT_MAX_AGE_MS האחרונים. כך האפליקציה נפתחת גם בלי קליטה, ותמיד
//    בגרסה 179 ומעלה (ה-worker הזה קיים רק מ-179), שלא מנקה כלום בלי אישור מהשרת שהיא העדכנית. אין עותק כזה — דף "אין
//    חיבור לאינטרנט" עם "נסה שוב".
// 3. אחרי שה-worker הזה נכנס לתפקיד הוא שואל כל דף פתוח באיזו גרסה הוא. דף שלא עונה, או שעונה פחות מ-MIN_PAGE_VERSION,
//    נטען מחדש — דרך (1). כך גם דף ישן שכבר נפתח מוחלף בגרסה העדכנית, והדף החדש מקבל הודעה על כך ורושם אותה ביומן
//    הפעולות (כך יודעים באיזה מכשיר היה עותק ישן).
// שום בקשה אחרת (הענן, הסריקה, תמונות, סקריפטים) לא נוגעים בה: המאזין חוזר בלי respondWith.
//
// MIN_PAGE_VERSION: דפים בגרסה נמוכה ממנה נטענים מחדש כשה-worker מתעדכן, והעותק השמור נזרק (שם המטמון כולל אותה).
// מעלים אותו רק כשחייבים להוציא גרסה ישנה מהמסכים (למשל תיקון של קוד שמוחק נתונים); אחרת הדף הפתוח ממשיך, ומוצג לו
// "גרסה חדשה מוכנה — רענן".
const MIN_PAGE_VERSION = 179;
// כמה מחכים לתשובה של דף. דף עדכני שעוד נטען (ה-worker מתעדכן בדרך כלל באמצע טעינת הדף) עונה רק כשהקוד שלו רץ.
const ASK_TIMEOUT_MS = 10000;
// כמה מחכים לרשת לפני שמגישים את העותק השמור (הבקשה ממשיכה ברקע, ומעדכנת אותו כשהיא חוזרת)
const NETWORK_WAIT_MS = 4000;
// עותק שמור ישן מזה לא מוגש: מכשיר שלא פתח את האפליקציה עם רשת יותר משבוע צריך רשת כדי לפתוח אותה
const KEPT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const PAGE_CACHE = 'berman-page-from-' + MIN_PAGE_VERSION;
const PAGE_KEY = self.registration.scope;                      // הדף עצמו
const META_KEY = self.registration.scope + '__kept-page-meta'; // מתי אושר מול השרת, ואיזה ETag
const OFFLINE_PAGE = '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>קליטת ברמן</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#1e293b;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center}' +
  'main{padding:24px;max-width:340px}h1{font-size:22px;margin:0 0 8px}p{font-size:15px;line-height:1.6;color:#475569;margin:0 0 20px}' +
  'button{font:inherit;font-weight:800;font-size:16px;background:#2563eb;color:#fff;border:0;border-radius:14px;padding:14px 28px}</style></head>' +
  '<body><main><h1>אין חיבור לאינטרנט</h1><p>אין בטלפון עותק עדכני של האפליקציה, ולכן צריך חיבור כדי לפתוח אותה. מה שנשמר בטלפון נשאר במקומו.</p>' +
  '<button onclick="location.reload()">נסה שוב</button></main></body></html>';

// מה שנעשה פעם אחת אחרי שההפעלה הסתיימה: השאלה לדפים הפתוחים, שמירת עותק של הדף, וניקוי מטמונים של סף קודם.
// לא בתוך ההפעלה עצמה (waitUntil של activate): עד שהיא מסתיימת כל הבקשות של הדפים ממתינות — גם של דף עדכני שעוד
// טוען את הקוד שלו ולכן לא יכול לענות, והוא היה נתקע עד סוף ההמתנה ונטען מחדש בכל עדכון גרסה.
let afterActivation = null;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim().then(() => {
    afterActivation = Promise.all([askPages(), keepNow(), dropOtherCaches()]).then(() => { afterActivation = null; });
  }));
});
self.addEventListener('fetch', event => {
  // מחזיק את ה-worker חי עד שהעבודה שאחרי ההפעלה נגמרה (בלי להשפיע על הבקשה עצמה)
  if (afterActivation) event.waitUntil(afterActivation);
  if (event.request.mode !== 'navigate') return;
  // רשת ביטחון: תקלה לא צפויה כאן לא משאירה את האפליקציה סגורה — הדפדפן טוען את הדף כאילו אין worker
  event.respondWith(freshPage(event).catch(() => fetch(event.request)));
});

const after = ms => new Promise(resolve => setTimeout(() => resolve(null), ms));
// תשובה שאפשר להגיש: כל תשובה של השרת חוץ מתקלה שלו (5xx). הפניה (סטטוס 0, "opaqueredirect") — כן.
const served = response => !!response && response.status < 500;

async function freshPage(event) {
  const request = event.request;
  const answer = fromNetwork(request).then(response => ({ response }), () => ({}));
  let got = await Promise.race([answer, after(NETWORK_WAIT_MS)]);
  if (got && served(got.response)) return keeping(event, got.response);
  // הרשת לא ענתה בזמן, נכשלה, או שהשרת בתקלה: העותק השמור — אם יש, ואם אינו ישן מדי
  const kept = isAppPage(request) ? await keptPage() : null;
  if (kept) {
    // הבקשה שעוד בדרך ממשיכה ברקע, ומעדכנת את העותק השמור (ואת המטמון של הדפדפן) כשהיא חוזרת
    if (!got) { try { event.waitUntil(answer.then(late => { if (served(late.response)) return keep(late.response); })); } catch (e) {} }
    return kept;
  }
  if (!got) got = await answer; // אין עותק שמור: ממשיכים לחכות לרשת
  if (served(got.response)) return keeping(event, got.response);
  if (got.response) return got.response; // תקלה של השרת, ואין עותק שמור: מה שהשרת ענה
  return new Response(OFFLINE_PAGE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
// אותה בקשה, מהרשת: הפניה (redirect) חוזרת לדפדפן כמו שהיא. אם הדפדפן לא מאפשר לשלוח את הבקשה כך — לפי הכתובת, ותשובה
// שעברה הפניה חוזרת כהפניה (אי אפשר להגיש אותה לניווט). רק כששתי הדרכים נכשלות אין רשת.
async function fromNetwork(request) {
  try { return await fetch(new Request(request, { cache: 'no-cache' })); }
  catch (e) {
    const res = await fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' });
    return res.redirected ? Response.redirect(res.url, 302) : res;
  }
}

// ===== העותק השמור של הדף =====
// רק הדף של האפליקציה (כתובת ה-scope, עם או בלי index.html), ורק תשובה תקינה שלו מהרשת.
function isAppPage(request) {
  try {
    const url = new URL(request.url), scope = new URL(self.registration.scope);
    return url.origin === scope.origin && (url.pathname === scope.pathname || url.pathname === scope.pathname + 'index.html');
  } catch (e) { return false; }
}
function keeping(event, response) {
  if (isAppPage(event.request) && response.ok) { try { event.waitUntil(keep(response.clone())); } catch (e) {} }
  return response;
}
async function keptMeta(cache) {
  try { const res = await cache.match(META_KEY); return res ? await res.json() : null; } catch (e) { return null; }
}
// שומר את הדף (רק כשהוא השתנה — לפי ה-ETag) ורושם מתי אושר מול השרת
async function keep(response) {
  try {
    if (!response.ok || response.type !== 'basic' || response.redirected) return;
    const cache = await caches.open(PAGE_CACHE);
    const etag = response.headers.get('ETag') || '';
    const meta = await keptMeta(cache);
    if (etag && meta && meta.etag === etag && await cache.match(PAGE_KEY)) { try { await response.body.cancel(); } catch (e) {} }
    else await cache.put(PAGE_KEY, response);
    await cache.put(META_KEY, new Response(JSON.stringify({ at: Date.now(), etag }), { headers: { 'Content-Type': 'application/json' } }));
  } catch (e) {}
}
async function keptPage() {
  const look = async () => {
    const cache = await caches.open(PAGE_CACHE);
    const meta = await keptMeta(cache);
    const age = meta ? Date.now() - Number(meta.at) : NaN;
    // שעון שזז אחורה (גיל שלילי) — לא סומכים על העותק
    if (!(age >= -300000 && age <= KEPT_MAX_AGE_MS)) return null;
    return (await cache.match(PAGE_KEY)) || null;
  };
  try { return (await Promise.race([look(), after(1500)])) || null; } catch (e) { return null; }
}
// מיד אחרי ההפעלה: עותק של הדף מהרשת — כך יש עותק שמור גם לפני הטעינה הבאה, והעותק שבמטמון של הדפדפן מוחלף
// גם במכשיר שבו הדף הישן לא נטען מחדש (דפדפן בלי WindowClient.navigate).
async function keepNow() {
  try { await keep(await fetch(self.registration.scope, { cache: 'no-cache', credentials: 'same-origin' })); } catch (e) {}
}
async function dropOtherCaches() {
  try {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.indexOf('berman-page-') === 0 && name !== PAGE_CACHE).map(name => caches.delete(name)));
  } catch (e) {}
}

// ===== הדפים הפתוחים =====
async function askPages() {
  try {
    const pages = await self.clients.matchAll({ type: 'window' });
    await Promise.all(pages.map(async page => {
      if (await pageVersion(page) >= MIN_PAGE_VERSION) return;
      try {
        const fresh = await page.navigate(withoutHash(page.url));
        // הדף החדש רושם ביומן הפעולות שבמכשיר הזה הוחלף דף ישן (index.html: staleCopyReplaced)
        if (fresh) fresh.postMessage({ type: 'stale-copy-replaced' });
      } catch (e) {}
    }));
  } catch (e) {}
}
// ניווט לאותה כתובת כשיש בה # הוא, לפי התקן, רק קפיצה בתוך הדף — בלי טעינה. בלי ה-# זו טעינה מלאה בכל דפדפן.
function withoutHash(address) {
  try { const url = new URL(address); url.hash = ''; return url.href; } catch (e) { return address; }
}
// הדף עונה ב-postMessage על הערוץ שקיבל (index.html: 'app-version?'). דף ישן לא מכיר את השאלה — 0.
function pageVersion(page) {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(0), ASK_TIMEOUT_MS);
    channel.port1.onmessage = event => { clearTimeout(timer); resolve(Number(event.data && event.data.appVersion) || 0); };
    try { page.postMessage({ type: 'app-version?' }, [channel.port2]); } catch (e) { clearTimeout(timer); resolve(0); }
  });
}
