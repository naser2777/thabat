/* عامل خدمة «ثبات»: يخزّن الملفات ليعمل التطبيق دون إنترنت.
   عند أي تعديل على التطبيق ارفع رقم VERSION ليصل التحديث إلى الأجهزة. */
const VERSION = 'thabat-v10';
const SHELL = ['./', 'index.html', 'quran.json', 'mushaf.json', 'manifest.webmanifest',
               'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'geocoding-api.open-meteo.com') return; // البحث عن المدن يحتاج الإنترنت دائمًا

  // الصفحة نفسها: الشبكة أولًا (ليصل التحديث)، ثم المخزَّن عند انقطاع الإنترنت
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, {cache:'reload'}).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put('index.html', copy));
        return res;
      }).catch(() => caches.match('index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // بقية الملفات (بياناتنا والخطوط ومكتبة المواقيت): المخزَّن فورًا، وتُحدَّث في الخلفية
  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req, {cache:'reload'}).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
