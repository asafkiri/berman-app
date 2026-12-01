// קליטת ברמן — service worker v2 · גרסת אפליקציה 179
// בלי מטמון של האפליקציה: הדף עצמו (index.html) נטען תמיד מהרשת.
//
// למה (v179): ב-30.11.2026 עותק ישן של האפליקציה (עד גרסה 86) נפתח במכשיר כלשהו ומחק עשר החזרות. דפדפן שמשחזר לשונית
// ישנה טוען את הדף מהמטמון שלו בלי לשאול את השרת, והקוד הישן רץ כאילו לא עברו חודשים. מכאן:
// 1. בקשת ניווט (טעינת הדף) עוברת כאן ונשלחת לרשת עם cache: 'reload' — הדפדפן לא מגיש דף מהמטמון שלו, ומחליף את
//    העותק שבמטמון במה שחזר מהרשת. (לא 'no-store': אז העותק הישן נשאר במטמון, וחוזר ביום שה-worker הזה כבר לא שם —
//    נבדק ב-Chromium.) בלי רשת: דף "אין חיבור לאינטרנט" עם "נסה שוב" — לא עותק מהמטמון.
// 2. אחרי שה-worker הזה נכנס לתפקיד הוא שואל כל דף פתוח באיזו גרסה הוא. דף שלא עונה, או שעונה פחות מ-MIN_PAGE_VERSION,
//    נטען מחדש — דרך (1), כלומר מהרשת. כך גם דף ישן שכבר נפתח מוחלף בגרסה העדכנית, והדף החדש מקבל הודעה על כך
//    ורושם אותה ביומן הפעולות (כך יודעים באיזה מכשיר היה עותק ישן).
// שום בקשה אחרת (הענן, הסריקה, תמונות, סקריפטים) לא נוגעים בה: המאזין חוזר בלי respondWith.
//
// MIN_PAGE_VERSION: דפים בגרסה נמוכה ממנה נטענים מחדש כשה-worker מתעדכן. מעלים אותו רק כשחייבים להוציא גרסה ישנה
// מהמסכים (למשל תיקון של קוד שמוחק נתונים); אחרת הדף הפתוח ממשיך, ומוצג לו "גרסה חדשה מוכנה — רענן".
const MIN_PAGE_VERSION = 179;
// כמה מחכים לתשובה של דף. דף עדכני שעוד נטען (ה-worker מתעדכן בדרך כלל באמצע טעינת הדף) עונה רק כשהקוד שלו רץ.
const ASK_TIMEOUT_MS = 10000;
const OFFLINE_PAGE = '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>קליטת ברמן</title><style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#1e293b;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center}' +
  'main{padding:24px;max-width:340px}h1{font-size:22px;margin:0 0 8px}p{font-size:15px;line-height:1.6;color:#475569;margin:0 0 20px}' +
  'button{font:inherit;font-weight:800;font-size:16px;background:#2563eb;color:#fff;border:0;border-radius:14px;padding:14px 28px}</style></head>' +
  '<body><main><h1>אין חיבור לאינטרנט</h1><p>האפליקציה נטענת תמיד מהרשת, כדי שלא תיפתח גרסה ישנה. מה שנשמר בטלפון נשאר במקומו.</p>' +
  '<button onclick="location.reload()">נסה שוב</button></main></body></html>';

// השאלה לדפים הפתוחים נשאלת פעם אחת, אחרי שההפעלה הסתיימה. לא בתוך ההפעלה עצמה (waitUntil של activate): עד שהיא
// מסתיימת כל הבקשות של הדפים ממתינות — גם של דף עדכני שעוד טוען את הקוד שלו ולכן לא יכול לענות, והוא היה נתקע עד
// סוף ההמתנה ונטען מחדש בכל עדכון גרסה.
let pagesAsked = null;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim().then(() => { pagesAsked = askPages().then(() => { pagesAsked = null; }); }));
});
self.addEventListener('fetch', event => {
  // מחזיק את ה-worker חי עד שהדפים נשאלו (בלי להשפיע על הבקשה עצמה)
  if (pagesAsked) event.waitUntil(pagesAsked);
  if (event.request.mode !== 'navigate') return;
  event.respondWith(freshPage(event.request));
});

async function freshPage(request) {
  try { return await fromNetwork(request); }
  catch (e) { return new Response(OFFLINE_PAGE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }); }
}
// אותה בקשה, מהרשת: הפניה (redirect) חוזרת לדפדפן כמו שהיא. אם הדפדפן לא מאפשר לשלוח את הבקשה כך — לפי הכתובת, ותשובה
// שעברה הפניה חוזרת כהפניה (אי אפשר להגיש אותה לניווט). רק כששתי הדרכים נכשלות אין רשת.
async function fromNetwork(request) {
  try { return await fetch(new Request(request, { cache: 'reload' })); }
  catch (e) {
    const res = await fetch(request.url, { cache: 'reload', credentials: 'same-origin' });
    return res.redirected ? Response.redirect(res.url, 302) : res;
  }
}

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
