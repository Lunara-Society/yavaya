/*
 * What Yavaya does on a telephone when no page of ours is open (docs/ALERTS.md, docs/roxi/LIST.md): it shows an alert, does
 * what was pressed on it, and keeps the shopping list open where there is no signal. It keeps no other page and looks at no
 * other request.
 */
const LIST = '/roxi/lista';
const KEPT = 'yavaya-lista-1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let said = {};
  try { said = event.data ? event.data.json() : {}; } catch { /* An alert that cannot be read still says that there is one. */ }
  event.waitUntil(self.registration.showNotification(said.title || 'Yavaya', {
    body: said.body || '', tag: said.tag || 'yavaya', renotify: Boolean(said.tag) && !said.silent, silent: Boolean(said.silent), timestamp: said.at || Date.now(),
    icon: '/icon-192.png', badge: '/roxi/badge-96.png', actions: said.actions || [], requireInteraction: Boolean(said.actions && said.actions.length), data: { url: said.url || '/notifications', id: said.id },
  }));
});

async function open(url) {
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const page = pages.find((one) => new URL(one.url).origin === self.location.origin);
  if (page) {
    try { await page.focus(); await page.navigate(url); return; } catch { /* That page cannot be moved: another one. */ }
  }
  await self.clients.openWindow(url);
}

self.addEventListener('notificationclick', (event) => {
  const { url, id } = event.notification.data || {};
  event.notification.close();
  // Only pages of ours, whatever the message says.
  const page = new URL(url || '/notifications', self.location.origin);
  const safe = page.origin === self.location.origin ? page.href : '/notifications';
  if (!event.action) { event.waitUntil(open(safe)); return; }
  event.waitUntil((async () => {
    const answer = await fetch('/api/push', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ do: event.action, id }) }).catch(() => null);
    // Signed out, or without signal: they do it on the page.
    if (!answer || !answer.ok) await open(safe);
  })());
});

/* The browser changed its address by itself: the new one takes the place of the old. */
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    const answer = await fetch('/api/push', { credentials: 'same-origin' }).catch(() => null);
    const { key } = answer && answer.ok ? await answer.json() : {};
    if (!key) return;
    const phone = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await fetch('/api/push', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ do: 'save', phone: phone.toJSON(), quiet: true }) });
  })());
});

/* The list, in a market without signal: the page as it was the last time. What is on it lives on the telephone. */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode !== 'navigate' || request.method !== 'GET' || new URL(request.url).pathname !== LIST) return;
  event.respondWith((async () => {
    const kept = await caches.open(KEPT);
    try {
      const page = await fetch(request);
      if (page.ok && !page.redirected) await kept.put(LIST, page.clone());
      return page;
    } catch (error) {
      const before = await kept.match(LIST);
      if (before) return before;
      throw error;
    }
  })());
});
