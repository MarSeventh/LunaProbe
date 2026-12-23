import { toast } from "sonner";
import i18n from "./i18n/config";

// 长时间打开的标签页可能仍引用上个版本的懒加载文件。只重试一次，避免网络故障导致循环刷新。
window.addEventListener("vite:preloadError", event => {
  if (!navigator.onLine) return;
  try {
    const key = "luna:preload-retry";
    if (Date.now() - Number(sessionStorage.getItem(key)) < 60_000) return;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  location.reload();
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const worker = navigator.serviceWorker;
  let controlled = !!worker.controller;
  worker.addEventListener("controllerchange", async () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    // 导航可能已先从网络拿到新入口，随后才安装对应的 SW，不重复提示或刷新。
    const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
    if (entry) {
      const response = await fetch("/", { cache: "no-store" }).catch(() => null);
      if (!response?.ok || (await response.text()).includes(new URL(entry.src).pathname)) return;
    }
    // 仅自动刷新只读视图，保留正在编辑的内容和 SSH 会话。
    if (/^\/(dashboard|status\/public\/\d+)?\/?$/.test(location.pathname)
        && !document.querySelector('[role="dialog"]')) {
      location.reload();
    } else {
      toast(i18n.t("app.updated"), {
        duration: Infinity,
        action: { label: i18n.t("app.reload"), onClick: () => location.reload() },
      });
    }
  });

  window.addEventListener("load", async () => {
    try {
      const registration = await worker.register("/sw.js", { updateViaCache: "none" });
      let lastCheck = Date.now();
      const check = () => {
        if (document.hidden || !navigator.onLine || Date.now() - lastCheck < 60_000) return;
        lastCheck = Date.now();
        registration.update().catch(() => { /* 网络恢复后重试 */ });
      };
      document.addEventListener("visibilitychange", check);
      window.setInterval(check, 15 * 60_000);
    } catch (error) {
      console.warn("Service worker registration failed", error);
    }
  });
}
