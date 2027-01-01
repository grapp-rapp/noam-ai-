// Only handle opening the public app shell. Account responses, project data,
// model weights and scripts use the browser's normal network path.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== '/') return;
  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
    <html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Reconnect · RappForge AI</title>
    <style>body{font:16px/1.5 system-ui;color:#192523;margin:15vh auto;padding:24px;max-width:370px}a{display:inline-block;background:#087f70;color:white;border-radius:10px;padding:10px 20px;text-decoration:none;font-weight:600}</style>
    <main><strong>RappForge AI</strong><h1>Can’t connect</h1>
    <p>Check your internet connection and try again. Games you downloaded as HTML files can still open directly from your computer.</p>
    <a href="/">Try again</a></main></html>`, {
      status: 503,
      headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}
    })));
});
