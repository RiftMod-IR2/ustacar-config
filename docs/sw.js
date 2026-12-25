// Service Worker for UstaCar Web Push (VAPID)
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let data = { title: 'اوستاکار', body: 'رویداد جدید در بازار خودرو', route: { tab: 'home' } };
  try {
    data = event.data.json();
  } catch {
    data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      dir: 'rtl',
      lang: 'fa',
      data: data.route,
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      if (clientList.length > 0) {
        return clientList[0].focus();
      }
      return self.clients.openWindow('/');
    })
  );
});
