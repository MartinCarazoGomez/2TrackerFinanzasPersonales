const BUNDLE = /assets\/index-[A-Za-z0-9_-]+\.js/

function bundleName(value: string): string | null {
  return value.match(BUNDLE)?.[0] ?? null
}

/** Nombre del JS con el que se abrió esta pestaña. En local no hay hash. */
export function currentBundle(): string | null {
  for (const script of document.scripts) {
    const name = bundleName(script.src)
    if (name) return name
  }
  return null
}

/** Nombre del JS que publica ahora mismo index.html, sin usar la caché. */
export async function publishedBundle(): Promise<string | null> {
  const url = new URL('index.html', document.baseURI)
  url.searchParams.set('t', String(Date.now()))
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) return null
  return bundleName(await res.text())
}

/**
 * Pide el HTML nuevo (otra URL, sin service worker ni Cache API)
 * y recarga esa versión. El hash de la ruta se conserva.
 */
export async function hardRefresh(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map((reg) => reg.unregister()))
    }
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map((key) => caches.delete(key)))
    }
  } catch {
    /* la recarga sigue aunque falle la limpieza */
  }
  const url = new URL(window.location.href)
  url.searchParams.set('app', String(Date.now()))
  window.location.replace(url.toString())
}
