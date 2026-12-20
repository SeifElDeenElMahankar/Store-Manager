// ============================================
// sw.js - Service Worker (PWA Offline Cache)
// ملاحظة: هذه الملفات (sw.js + manifest.json) للاستخدام كـ PWA في المتصفح فقط.
// عند التحويل إلى Desktop (Electron/Tauri) يمكن استثناؤها من البناء؛
// التطبيق لا يعتمد على Service Worker في أي وظيفة أساسية.
// ============================================

const CACHE_NAME = "store-manager-v7";

const ASSETS = [
  "./",
  "index.html",
  "dashboard.html",
  "salesLog.html",
  "customers.html",
  "productsAdjustMenu.html",
  "purchases.html",
  "expenses.html",
  "debts.html",
  "closing.html",
  "auditLog.html",
  "settings.html",
  "about.html",
  "style.css",
  "css/base.css",
  "css/layout.css",
  "css/forms.css",
  "css/dashboard.css",
  "css/components.css",
  "css/print.css",
  "manifest.json",
  "icon.svg",
  "images/logo.png",
  "Fonts/IBMPlexSansArabic-Regular.woff2",
  "Fonts/IBMPlexSansArabic-Medium.woff2",
  "Fonts/IBMPlexSansArabic-SemiBold.woff2",
  "Fonts/IBMPlexSansArabic-Bold.woff2",
  "Fonts/JetBrainsMono-Regular.woff2",
  "Fonts/JetBrainsMono-Medium.woff2",
  "Fonts/JetBrainsMono-SemiBold.woff2",
  "Scripts/i18n.js",
  "Scripts/GlobalScript.js",
  "Scripts/SaveScript.js",
  "Scripts/indexScript.js",
  "Scripts/dashboardScript.js",
  "Scripts/salesLogScript.js",
  "Scripts/customersScript.js",
  "Scripts/ProductsAdjustScript.js",
  "Scripts/purchasesScript.js",
  "Scripts/expensesScript.js",
  "Scripts/debtsScript.js",
  "Scripts/closingScript.js",
  "Scripts/auditLogScript.js",
  "Scripts/SettingsScript.js",
  "Scripts/lib/chart.umd.min.js",
  "Scripts/lib/jspdf.umd.min.js",
  "Scripts/lib/html2canvas.min.js"
];

self.addEventListener("install", function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(ASSETS);
    }).then(function() {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.map(function(key) {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

function offlineResponse() {
  return new Response("Offline", {
    status: 503,
    statusText: "Service Unavailable",
    headers: { "Content-Type": "text/plain; charset=utf-8" }
  });
}

function cacheResponse(request, response) {
  if (response && response.status === 200) {
    let copy = response.clone();
    caches.open(CACHE_NAME).then(function(cache) {
      cache.put(request, copy);
    });
  }
  return response;
}

self.addEventListener("fetch", function(event) {
  if (event.request.method !== "GET") return;

  let request = event.request;
  let url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  let isStatic = url.pathname.indexOf("/Scripts/lib/") !== -1 || url.pathname.indexOf("/Fonts/") !== -1;
  let isNavigate = request.mode === "navigate";

  if (isStatic) {
    // أصول ثابتة: cache-first ثم الشبكة وتحديث الكاش
    event.respondWith(
      caches.match(request).then(function(cached) {
        if (cached) return cached;
        return fetch(request).then(function(response) {
          return cacheResponse(request, response);
        }).catch(function() {
          return offlineResponse();
        });
      })
    );
    return;
  }

  // بقية الطلبات (HTML/CSS/JS): network-first مع تحديث الكاش والرجوع للكاش عند الفشل
  event.respondWith(
    fetch(request).then(function(response) {
      return cacheResponse(request, response);
    }).catch(function() {
      return caches.match(request).then(function(cached) {
        if (cached) return cached;
        if (isNavigate) {
          return caches.match("index.html").then(function(indexResponse) {
            return indexResponse || offlineResponse();
          });
        }
        return offlineResponse();
      });
    })
  );
});
