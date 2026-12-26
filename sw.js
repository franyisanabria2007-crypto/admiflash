// Pedidos Flash Admin — Service Worker para Notificaciones en Segundo Plano & Web Push
const ICON_DATA_URL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 192 192'%3E%3Crect width='192' height='192' rx='36' fill='%23111827'/%3E%3Ctext x='96' y='124' font-family='Arial,sans-serif' font-size='84' font-weight='800' text-anchor='middle' fill='%23FFFFFF'%3EPF%3C/text%3E%3C/svg%3E";

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Recibe Web Push reales enviados desde servidor (incluso con la app cerrada)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Pedidos Flash Admin',
    body: 'Nuevo movimiento registrado en el sistema.',
    tag: 'pf-push-' + Date.now(),
    data: { tipo: 'movimiento', pedidoId: null, tab: 'pedidos' }
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch (err) {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon || ICON_DATA_URL,
    badge: payload.badge || ICON_DATA_URL,
    tag: payload.tag || 'pf-admin-alert',
    renotify: true,
    requireInteraction: Boolean(payload.urgente),
    vibrate: payload.urgente ? [300, 120, 300, 120, 400] : [200, 100, 200],
    data: payload.data || {},
    actions: payload.actions || [
      { action: 'abrir', title: 'Ver en el Panel' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, options)
  );
});

// También permite mostrar notificaciones enviadas por postMessage desde la pestaña
self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || msg.type !== 'SHOW_NOTIFICATION') return;
  const options = {
    body: msg.body || '',
    icon: msg.icon || ICON_DATA_URL,
    badge: msg.badge || ICON_DATA_URL,
    tag: msg.tag || 'pf-admin-' + Date.now(),
    renotify: true,
    requireInteraction: Boolean(msg.urgente),
    vibrate: msg.urgente ? [300, 120, 300, 120, 400] : [180, 90, 180],
    data: msg.data || {}
  };
  event.waitUntil(
    self.registration.showNotification(msg.title || 'Pedidos Flash Admin', options)
  );
});

// Al tocar la notificación, enfoca la pestaña del panel y abre el pedido/sección exacta
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = './index.html' +
    (data.pedidoId ? `#pedido=${encodeURIComponent(data.pedidoId)}` : (data.tab ? `#tab=${encodeURIComponent(data.tab)}` : ''));

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if (client.url && (client.url.includes('index.html') || client.url.endsWith('/'))) {
          client.postMessage({ type: 'NOTIF_CLICK', data });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
