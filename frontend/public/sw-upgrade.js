// 旧版把 index.html 锁在预缓存里，页面本身没有监听 controllerchange。
// 在 Workbox 清理旧入口前识别这一次升级，只重新打开概览和列表，保留表单和 SSH。
let legacyShell = false;
async function detectLegacyShell() {
  const names = await caches.keys();
  const precache = names.find(name => name.startsWith("workbox-precache-") && name.endsWith(self.registration.scope));
  if (!precache) return;
  const cache = await caches.open(precache);
  legacyShell = !!await cache.match("/index.html", { ignoreSearch: true });
}

self.addEventListener("install", event => event.waitUntil(detectLegacyShell()));

self.addEventListener("activate", event => {
  if (!legacyShell) return;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
    for (const client of clients) {
      const path = new URL(client.url).pathname;
      if (/^\/(dashboard|agents|monitors|status\/public\/\d+)?\/?$/.test(path)) {
        // 导航需要等激活完成，不能让激活事件反过来等待导航。
        client.navigate(client.url).catch(() => {});
      }
    }
  }));
});
