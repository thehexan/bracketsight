/** Starts the offline helper once the page is idle, and tells it what this page used. */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('/sw.js');
      const { active } = await navigator.serviceWorker.ready;
      const used = performance
        .getEntriesByType('resource')
        .map((r) => new URL(r.name))
        .filter((u) => u.origin === location.origin)
        .map((u) => u.pathname);
      active?.postMessage({ keep: [location.pathname, ...new Set(used)] });
    } catch {
      /* Private windows and blocked storage: the site works, just not offline. */
    }
  });
}
