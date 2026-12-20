import { session } from 'electron'
import { RENDERER_ORIGIN } from '../shared/constants'

export const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'none'",
  "object-src 'none'",
  "media-src 'none'",
  "worker-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'"
].join('; ')

function isDevUrl(url: string, devUrl: string | null): boolean {
  if (!devUrl) return false
  try {
    const candidate = new URL(url)
    const development = new URL(devUrl)
    if (candidate.origin === development.origin) return true
    // Vite's HMR socket uses the same host and port with the ws/wss scheme.
    const socketScheme = development.protocol === 'https:' ? 'wss:' : 'ws:'
    return candidate.protocol === socketScheme && candidate.host === development.host
  } catch {
    return false
  }
}

/**
 * The renderer is a local-only surface. Block every non-local HTTP/WS request
 * (including accidental telemetry or a pasted remote URL) and set a strict CSP.
 * Vite's dev server and HMR socket are the only development exceptions.
 */
export function installSecurityPolicy(): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL'] ?? null
  const currentSession = session.defaultSession

  // The workbench is entirely local and needs no camera, microphone,
  // notifications, geolocation, clipboard-read or other Chromium permission.
  currentSession.setPermissionCheckHandler(() => false)
  currentSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false)
  })

  currentSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url
    if (
      url === RENDERER_ORIGIN ||
      url.startsWith(`${RENDERER_ORIGIN}/`) ||
      (devUrl !== null && url.startsWith('file:')) ||
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      url.startsWith('devtools:') ||
      url.startsWith('chrome:') ||
      url.startsWith('about:')
    ) {
      callback({})
      return
    }

    if (isDevUrl(url, devUrl)) {
      callback({})
      return
    }

    // Deny every other custom/remote scheme by default rather than allowing
    // schemes added by future Chromium releases.
    if (/^(https?|wss?):/i.test(url)) console.warn('[network-blocked]', url.slice(0, 200))
    callback({ cancel: true })
  })

  currentSession.webRequest.onHeadersReceived((details, callback) => {
    const csp = devUrl
      ? [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          `connect-src 'self' ${devUrl} ws://localhost:* ws://127.0.0.1:*`,
          "object-src 'none'",
          "media-src 'none'",
          "worker-src 'none'",
          "form-action 'none'",
          "base-uri 'none'"
        ].join('; ')
      : PRODUCTION_CSP

    const responseHeaders = { ...details.responseHeaders }
    for (const key of Object.keys(responseHeaders)) {
      if (key.toLowerCase() === 'content-security-policy') delete responseHeaders[key]
    }
    responseHeaders['Content-Security-Policy'] = [csp]
    callback({ responseHeaders })
  })
}
