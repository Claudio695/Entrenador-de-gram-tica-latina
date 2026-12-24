const C="latin-v5",F=["./","index.html","estilo-v1.css","app-v4.js","modulo1-v3.js","manifest-v1.webmanifest","icono-192-v1.png","icono-512-v1.png"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("latin-")&&x!==C).map(x=>caches.delete(x))))));
self.addEventListener("fetch",e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))));
