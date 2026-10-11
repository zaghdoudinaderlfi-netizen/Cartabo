// Fusionné automatiquement dans le service worker généré par next-pwa (voir
// next.config.ts — option par défaut customWorkerSrc: "worker"). Gère la
// réception d'une notification push et le clic dessus. Le son joué à la
// réception est celui du système d'exploitation du téléphone, selon ses
// propres réglages de notification pour l'app — ce script ne le contrôle pas.

self.addEventListener("push", (event) => {
  let donnees = {};
  try {
    donnees = event.data ? event.data.json() : {};
  } catch {
    donnees = { body: event.data ? event.data.text() : "" };
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(donnees.title || "Cartabo", {
        body: donnees.body || "",
        icon: "/icons/notifications/notification-icon-192.png",
        // Badge Android : symbole blanc sur fond transparent.
        badge: "/icons/notifications/badge-96.png",
        // Même étiquette (une par discussion) : la nouvelle notification remplace la précédente au lieu de s'empiler.
        tag: donnees.tag || undefined,
        renotify: Boolean(donnees.tag),
        requireInteraction: Boolean(donnees.urgent),
        data: { url: donnees.url || "/" },
      }),
      // Les onglets ouverts rafraîchissent leur compteur tout de suite (NotificationsProvider).
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
        for (const client of clients) client.postMessage({ type: "cartabo-push" });
      }),
    ])
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      // Un onglet déjà sur la bonne page passe au premier plan ; sinon un onglet de Cartabo y est conduit ; sinon on en ouvre un.
      const exact = clients.find((client) => client.url === url);
      if (exact) return exact.focus();
      const ouvert = clients.find((client) => new URL(client.url).origin === self.location.origin);
      if (ouvert) {
        const conduit = "navigate" in ouvert ? await ouvert.navigate(url).catch(() => null) : null;
        return (conduit || ouvert).focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
