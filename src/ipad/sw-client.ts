// Service-worker client. The worker saves every file on the first load; new versions only apply from checkForUpdate().
export function registerSW(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  navigator.serviceWorker.register('./sw.js').catch(() => {})
}

/**
 * The app shell a reload needs offline: the page (scope and index.html) and the page's own scripts and stylesheets.
 * Assets from another origin or outside the scope are not ours to cache and are left out.
 */
export function shellUrls(scope: string, assets: string[]): string[] {
  const s = new URL(scope)
  const own = assets.map((a) => new URL(a, s)).filter((u) => u.origin === s.origin && u.pathname.startsWith(s.pathname))
  return [...new Set([s.href, new URL('index.html', s).href, ...own.map((u) => `${u.origin}${u.pathname}`)])]
}

/**
 * The staff panel's "오프라인 준비" line: true when a service worker controls this page and one of its caches holds the
 * whole app shell (shellUrls), so a reload with the Wi-Fi off still opens the app.
 */
export async function offlineReady(): Promise<boolean> {
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller || typeof caches === 'undefined') return false
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return false
  const assets = [
    ...Array.from(document.querySelectorAll<HTMLScriptElement>('script[src]'), (e) => e.src),
    ...Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]'), (e) => e.href),
  ]
  const shell = shellUrls(reg.scope, assets)
  for (const key of (await caches.keys()).filter((k) => k.startsWith('curlown-'))) {
    const cache = await caches.open(key)
    const hits = await Promise.all(shell.map((u) => cache.match(u, { ignoreSearch: true, ignoreVary: true })))
    if (hits.every(Boolean)) return true
  }
  return false
}

const INSTALL_TIMEOUT_MS = 60_000
let reloading = false

// 'updated': the new version took over and the page reloads. 'none': already current.
// 'offline': the update check could not reach the network. 'failed': the new version could not be saved (or hung).
export async function checkForUpdate(): Promise<'updated' | 'none' | 'offline' | 'failed'> {
  if (!('serviceWorker' in navigator)) return 'none'
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return 'none'
  try {
    await reg.update()
  } catch {
    // update() rejects when sw.js cannot be fetched (offline) or is broken; a navigator flag tells them apart.
    return navigator.onLine ? 'failed' : 'offline'
  }
  const installing = reg.installing
  if (installing) {
    const state = await new Promise<string>((resolve) => {
      const timer = setTimeout(() => resolve('timeout'), INSTALL_TIMEOUT_MS)
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' || installing.state === 'redundant' || installing.state === 'activated') {
          clearTimeout(timer)
          resolve(installing.state)
        }
      })
    })
    if (state === 'redundant' || state === 'timeout') return 'failed'
  }
  if (!reg.waiting) return 'none'
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => {
      if (reloading) return
      reloading = true
      location.reload()
    },
    { once: true },
  )
  reg.waiting.postMessage('skip-waiting')
  return 'updated'
}
