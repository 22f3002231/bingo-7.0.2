import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { protocol } from 'electron'
import { RENDERER_HOST, RENDERER_SCHEME } from '../shared/constants'
import { PRODUCTION_CSP } from './security'

const MIME_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
}

/** Must run before Electron's `ready` event. */
export function registerRendererScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: RENDERER_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        stream: true
      }
    }
  ])
}

/**
 * Serve the bundled renderer from a confined custom origin. This replaces
 * `file://` loading, whose legacy extra privileges are disabled by an
 * Electron fuse in the packaged product.
 */
export function serveRendererDirectory(rootDirectory: string): void {
  const root = resolve(rootDirectory)
  const rootPrefix = root.endsWith(sep) ? root : `${root}${sep}`

  protocol.handle(RENDERER_SCHEME, async (request) => {
    let url: URL
    try {
      url = new URL(request.url)
    } catch {
      return new Response('Bad request', { status: 400 })
    }
    if (url.host !== RENDERER_HOST) return new Response('Not found', { status: 404 })

    let pathname: string
    try {
      pathname = decodeURIComponent(url.pathname)
    } catch {
      return new Response('Bad request', { status: 400 })
    }
    if (pathname === '/' || pathname === '') pathname = '/index.html'
    const relativePath = pathname.replace(/^[/\\]+/, '')
    if (!relativePath || relativePath.includes('\0')) {
      return new Response('Not found', { status: 404 })
    }

    const filePath = resolve(root, relativePath)
    if (!filePath.startsWith(rootPrefix)) return new Response('Forbidden', { status: 403 })

    try {
      const data = await readFile(filePath)
      const extension = extname(filePath).toLowerCase()
      const headers: Record<string, string> = {
        'Content-Type': MIME_TYPES[extension] ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control':
          extension === '.html' ? 'no-store' : 'public, max-age=31536000, immutable'
      }
      if (extension === '.html') headers['Content-Security-Policy'] = PRODUCTION_CSP
      return new Response(data, { status: 200, headers })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return new Response('Not found', { status: 404 })
      }
      console.error('[renderer-protocol] Failed to read a renderer asset.', error)
      return new Response('Internal error', { status: 500 })
    }
  })
}
