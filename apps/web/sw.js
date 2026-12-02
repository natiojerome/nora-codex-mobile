/* No fetch handler and no private cache. Only generic visible notifications. */
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("push", (event) => {
  let id;
  try {
    id = event.data.json().notificationId;
  } catch {
    return;
  }
  if (
    typeof id !== "string" ||
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
  )
    return;
  event.waitUntil(
    self.registration.showNotification("Nora", {
      body: "Une mise à jour est disponible.",
      icon: "/assets/drone.png",
      tag: "nora-" + id,
      data: { notificationId: id },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const id = event.notification.data?.notificationId;
  if (
    typeof id !== "string" ||
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
  )
    return;
  const url = new URL(
    "/notifications?notification=" + encodeURIComponent(id),
    self.location.origin,
  ).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const current = windows.find(
        (c) => new URL(c.url).origin === self.location.origin,
      );
      if (current) {
        await current.navigate(url);
        await current.focus();
      } else await self.clients.openWindow(url);
    })(),
  );
});
