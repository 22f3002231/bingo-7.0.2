import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, firefox, webkit } from 'playwright'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const siteRoot = resolve(root, 'site')
const resultPath = resolve(root, 'docs/site-browser-result.json')
const mountPath = '/bingo-7.0.2/'
const expectedInstaller =
  'https://github.com/22f3002231/bingo-7.0.2/releases/latest/download/Bingo-7.0.2-x64.exe'
const expectedRepo = 'https://github.com/22f3002231/bingo-7.0.2'
const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
  { name: 'small', width: 320, height: 720 }
]
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8'
}

const liveUrl = process.env.BINGO_SITE_URL?.replace(/\/?$/, '/')
let server = null
let baseUrl = liveUrl

if (!baseUrl) {
  server = createServer(async (request, response) => {
    try {
      const requestUrl = new URL(request.url ?? '/', 'http://127.0.0.1')
      if (!requestUrl.pathname.startsWith(mountPath)) {
        response.writeHead(404).end('Not found')
        return
      }
      let relativePath
      try {
        relativePath = decodeURIComponent(requestUrl.pathname.slice(mountPath.length))
      } catch {
        response.writeHead(400).end('Bad request')
        return
      }
      if (!relativePath || relativePath.endsWith('/')) relativePath += 'index.html'
      const filePath = resolve(siteRoot, relativePath)
      if (!filePath.startsWith(`${siteRoot}${sep}`)) {
        response.writeHead(403).end('Forbidden')
        return
      }
      const data = await readFile(filePath)
      response.writeHead(200, {
        'Content-Type': mimeTypes[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': 'no-store'
      })
      response.end(data)
    } catch {
      response.writeHead(404).end('Not found')
    }
  })
  await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
  const address = server.address()
  baseUrl = `http://127.0.0.1:${address.port}${mountPath}`
}

const result = {
  success: false,
  mode: liveUrl ? 'live' : 'local-static',
  url: baseUrl,
  startedAt: new Date().toISOString(),
  engines: [],
  failure: null
}
const browserTypes = { chromium, firefox, webkit }

try {
  for (const [engineName, browserType] of Object.entries(browserTypes)) {
    const engineResult = {
      engine: engineName,
      version: null,
      status: 'failed',
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      externalRequests: [],
      viewports: [],
      checks: []
    }
    result.engines.push(engineResult)
    let browser
    try {
      browser = await browserType.launch({ headless: true })
      engineResult.version = browser.version()
      const context = await browser.newContext({ viewport: viewports[0] })
      const page = await context.newPage()
      page.setDefaultTimeout(15_000)
      page.on('console', (message) => {
        if (message.type() === 'error') engineResult.consoleErrors.push(message.text())
      })
      page.on('pageerror', (error) => engineResult.pageErrors.push(error.message))
      page.on('requestfailed', (request) => {
        engineResult.failedRequests.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`)
      })
      page.on('request', (request) => {
        try {
          if (new URL(request.url()).origin !== new URL(baseUrl).origin) {
            engineResult.externalRequests.push(request.url())
          }
        } catch {
          engineResult.externalRequests.push(request.url())
        }
      })

      const response = await page.goto(baseUrl, { waitUntil: 'networkidle' })
      assert.equal(response?.status(), 200, 'Landing page must return HTTP 200')
      assert.match(await page.title(), /^Bingo 7\.0\.2\b/)
      assert.equal(await page.locator('h1').count(), 1)
      assert.match((await page.locator('h1').innerText()).replace(/\s+/g, ' '), /Run the whole booking drill\.\s*Book nothing\./i)
      assert.equal(await page.locator(`a[href="${expectedInstaller}"]`).count() > 0, true)
      assert.equal(await page.locator(`a[href="${expectedRepo}"]`).count() > 0, true)
      assert.equal(
        await page.locator('a[href$="/releases/latest/download/SHA256SUMS.txt"]').count() > 0,
        true
      )
      assert.equal(await page.locator('a[href$="/releases/latest"]').count() > 0, true)
      assert.match(await page.locator('#smart-screen').innerText(), /unsigned/i)
      assert.match(await page.locator('body').innerText(), /no licence key/i)
      engineResult.checks.push('Title, single H1, primary CTAs, release links and honest unsigned/simulator copy')

      // The gallery uses native lazy-loading; scroll it into view before
      // judging image availability, then return to the top for layout checks.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForFunction(
        () => [...document.images].every((image) => image.complete && image.naturalWidth > 0),
        undefined,
        { timeout: 15_000 }
      )
      await page.evaluate(() => window.scrollTo(0, 0))
      const imageState = await page.evaluate(() =>
        [...document.images].map((image) => ({
          src: image.getAttribute('src'),
          complete: image.complete,
          naturalWidth: image.naturalWidth
        }))
      )
      assert.equal(imageState.length, 7)
      assert.equal(imageState.every((image) => image.complete && image.naturalWidth > 0), true)
      engineResult.checks.push('All 7 local images loaded')

      const fontState = await page.evaluate(async () => {
        await document.fonts.ready
        return [...document.fonts].map((font) => ({ family: font.family, status: font.status }))
      })
      assert.equal(fontState.some((font) => font.status === 'loaded'), true)
      assert.equal(fontState.some((font) => font.status === 'error'), false)
      engineResult.checks.push('Local fonts loaded without font errors')

      for (const viewport of viewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        await page.waitForTimeout(120)
        const layout = await page.evaluate(() => ({
          viewportWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          h1Height: document.querySelector('h1')?.getBoundingClientRect().height ?? 0
        }))
        assert.ok(
          layout.scrollWidth <= layout.viewportWidth + 1,
          `${viewport.name} has horizontal overflow (${layout.scrollWidth} > ${layout.viewportWidth})`
        )
        assert.ok(layout.h1Height > 0, 'Headline must remain visible')
        engineResult.viewports.push({ ...viewport, ...layout })
      }
      engineResult.checks.push('No horizontal overflow at 1440, 768, 390 and 320 px widths')

      const closedDetail = page.locator('details:not([open])').first()
      if ((await closedDetail.count()) > 0) {
        const openedBefore = await page.locator('details[open]').count()
        await closedDetail.locator('summary').click()
        assert.equal(await page.locator('details[open]').count(), openedBefore + 1)
        engineResult.checks.push('CSS-only FAQ opens natively')
      }

      assert.deepEqual(engineResult.consoleErrors, [])
      assert.deepEqual(engineResult.pageErrors, [])
      assert.deepEqual(engineResult.failedRequests, [])
      assert.deepEqual(engineResult.externalRequests, [])
      engineResult.checks.push('Zero console errors, page errors, failed requests or external requests')
      engineResult.status = 'passed'
    } catch (error) {
      engineResult.failure = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error)
      result.failure = `${engineName}: ${engineResult.failure}`
    } finally {
      if (browser) await browser.close().catch(() => {})
    }
  }

  result.success = result.engines.every((engine) => engine.status === 'passed')
  result.finishedAt = new Date().toISOString()
  if (!result.success) process.exitCode = 1
  console.log(
    result.engines.map((engine) => `${engine.engine}: ${engine.status} (${engine.checks.length} checks)`).join('\n')
  )
} finally {
  const { writeFile } = await import('node:fs/promises')
  await writeFile(resultPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
  if (server) await new Promise((resolveClose) => server.close(resolveClose))
}
