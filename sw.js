// sw.js - Service Worker para Notificaciones en Segundo Plano (Pedidos Flash Admin)
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Recibir notificación Push real desde el servidor / VPS / PocketBase
self.addEventListener('push', (event) => {
  let data = {
    title: '🚨 Nueva Orden — Pedidos Flash',
    body: 'Tienes un nuevo pedido pendiente en el panel de administración.',
    url: './index.html',
    tag: 'pf-admin-orden'
  };

  if (event.data) {
    try {
      const json = event.data.json();
      data = { ...data, ...json };
    } catch (e) {
      data.body = event.data.text() || data.body;
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || './icon-192.png',
    badge: data.badge || './icon-192.png',
    tag: data.tag || 'pf-admin-orden',
    renotify: true,
    requireInteraction: true,
    vibrate: [300, 100, 300, 100, 400],
    data: {
      url: data.url || './index.html',
      pedidoId: data.pedidoId || null
    }
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Al tocar la notificación, abrir o enfocar el panel Admin
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './index.html';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if (event.notification.data && event.notification.data.pedidoId) {
            client.postMessage({
              type: 'ABRIR_PEDIDO_ADMIN',
              pedidoId: event.notification.data.pedidoId
            });
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
