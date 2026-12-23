import { toast } from "sonner";
import i18n from "./i18n/config";

// 保留原始异常给路由错误边界。阻止 Vite 抛错会让 React.lazy 收到空模块。
let preloadError: unknown;
window.addEventListener("vite:preloadError", event => {
  preloadError = event.payload;
});

export function isPreloadError(error: unknown) {
  return error != null && error === preloadError;
}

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
