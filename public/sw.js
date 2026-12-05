// Service Worker بسيط: بيخلّي المتصفح يعتبر الموقع تطبيق قابل للتثبيت (من غير تخزين مؤقت)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});