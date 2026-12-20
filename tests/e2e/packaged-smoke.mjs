import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import electronFuses from '@electron/fuses'
import { chromium } from 'playwright'

const { FuseV1Options, getCurrentFuseWire } = electronFuses
const FUSE_DISABLED = 48
const FUSE_ENABLED = 49

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const executable = join(root, 'release', 'win-unpacked', 'Bingo.exe')
if (!existsSync(executable)) {
  console.error('No packaged app found. Run `npm run pack` first.')
  process.exit(1)
}

const profile = join(root, 'tests/e2e/.user-data', `packaged-${Date.now()}`)
mkdirSync(profile, { recursive: true })
const errors = []
const result = {
  success: false,
  executable: relative(root, executable),
  profile: relative(root, profile),
  harness: 'Chromium DevTools Protocol (works with production inspector fuse disabled)',
  checks: [],
  consoleErrors: errors,
  startedAt: new Date().toISOString()
}

const delay = (milliseconds) => new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds))

/** Playwright's Electron driver needs --inspect, which production fuses block. */
async function launchWithCdp() {
  const child = spawn(
    executable,
    ['--remote-debugging-port=0', '--no-sandbox', '--disable-gpu', '--force-device-scale-factor=1'],
    {
      cwd: root,
      env: { ...process.env, BINGO_USER_DATA_DIR: profile, ELECTRON_RUN_AS_NODE: undefined },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: false
    }
  )

  const endpoint = await new Promise((resolveEndpoint, rejectEndpoint) => {
    let output = ''
    const timer = setTimeout(() => {
      cleanup()
      rejectEndpoint(new Error(`Packaged app did not expose a DevTools endpoint in time.\n${output}`))
    }, 25_000)

    const receive = (chunk) => {
      output += chunk.toString()
      const match = output.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/\S+)/)
      if (!match) return
      cleanup()
      resolveEndpoint(match[1])
    }
    const exited = (code, signal) => {
      cleanup()
      rejectEndpoint(new Error(`Packaged app exited before CDP attached (code=${code}, signal=${signal}).\n${output}`))
    }
    function cleanup() {
      clearTimeout(timer)
      child.stdout.off('data', receive)
      child.stderr.off('data', receive)
      child.off('exit', exited)
    }

    child.stdout.on('data', receive)
    child.stderr.on('data', receive)
    child.once('exit', exited)
  })

  const browser = await chromium.connectOverCDP(endpoint)
  return { child, browser }
}

let appProcess = null
let browser = null

try {
  const fuseWire = await getCurrentFuseWire(executable)
  const expectedFuses = {
    [FuseV1Options.RunAsNode]: FUSE_DISABLED,
    [FuseV1Options.EnableCookieEncryption]: FUSE_ENABLED,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: FUSE_DISABLED,
    [FuseV1Options.EnableNodeCliInspectArguments]: FUSE_DISABLED,
    [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: FUSE_ENABLED,
    [FuseV1Options.OnlyLoadAppFromAsar]: FUSE_ENABLED,
    [FuseV1Options.LoadBrowserProcessSpecificV8Snapshot]: FUSE_DISABLED,
    [FuseV1Options.GrantFileProtocolExtraPrivileges]: FUSE_DISABLED
  }
  for (const [index, expected] of Object.entries(expectedFuses)) {
    assert.equal(fuseWire[index], expected, `Unexpected production fuse state at wire index ${index}`)
  }
  result.fuseWire = expectedFuses
  result.checks.push('Production Electron fuse wire matches the hardened policy (all 8 configured states)')

  const launched = await launchWithCdp()
  appProcess = launched.child
  browser = launched.browser

  let context = null
  let page = null
  for (let attempt = 0; attempt < 100 && !page; attempt += 1) {
    context = browser.contexts()[0] ?? null
    page = context?.pages().find((candidate) => candidate.url().startsWith('bingo://app/')) ?? null
    if (!page) await delay(100)
  }
  assert.ok(context && page, 'Could not find the packaged Bingo renderer page')
  assert.match(page.url(), /^bingo:\/\/app\/index\.html#\/tickets$/)
  page.setDefaultTimeout(15_000)
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

  // Reload after listeners attach so startup errors are captured too.
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForURL(/#\/tickets$/)
  await page.getByRole('heading', { name: 'Tickets' }).waitFor()
  await page.getByText('Mumbai weekend').waitFor()

  const info = await page.evaluate(() => window.bingo.app.getInfo())
  assert.equal(info.isPackaged, true)
  assert.equal(info.version, '7.0.2')
  assert.equal(info.electron, '45.8.2')
  assert.equal(await page.evaluate(() => 'license' in window.bingo), false)
  result.checks.push('Packaged preload/contextBridge exposes app info from the confined bingo://app origin')
  result.checks.push('Licence-free renderer boots from app.asar; no licence namespace is exposed')

  await page.evaluate(() => {
    window.location.hash = '/news'
  })
  await page.locator('.news-community-actions').waitFor()
  assert.equal(await page.locator('.news-community-actions .original-link-btn').count(), 4)
  const rejectedExternalKey = await page.evaluate(async () => {
    try {
      await window.bingo.app.openExternal('https://example.com')
      return null
    } catch (error) {
      return String(error)
    }
  })
  assert.match(rejectedExternalKey ?? '', /not in the original-link allowlist/)
  result.checks.push('Packaged News page renders original-link buttons and rejects arbitrary URLs')

  await page.evaluate(() => {
    window.location.hash = '/integrations'
  })
  await page.locator('.integration-card').first().waitFor()
  assert.equal(await page.locator('.integration-card').count(), 10)
  assert.equal(await page.locator('.integration-action').count(), 114)
  await page.getByRole('button', { name: /Launch Chrome/ }).click()
  await page.locator('.integration-result.is-error').waitFor()
  assert.match(await page.locator('.integration-result.is-error').innerText(), /commented out/)
  result.checks.push('Packaged Original Live Tools show 10 groups / 114 actions and the disabled-gateway error')

  await page.evaluate(() => {
    window.location.hash = '/tickets'
  })
  await page.locator('.tickets-table').waitFor()
  const existingPages = new Set(context.pages())
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  let booking = null
  for (let attempt = 0; attempt < 150 && !booking; attempt += 1) {
    booking =
      context
        .pages()
        .find((candidate) => !existingPages.has(candidate) && candidate.url().includes('/booking/')) ??
      null
    if (!booking) await delay(100)
  }
  assert.ok(booking, 'The compact booking window did not open')
  booking.setDefaultTimeout(15_000)
  booking.on('console', (message) => {
    if (message.type() === 'error') errors.push(`booking: ${message.text()}`)
  })
  booking.on('pageerror', (error) => errors.push(`booking pageerror: ${error.message}`))
  await booking.locator('.booking-page').waitFor()
  await booking.getByRole('button', { name: 'TLS', exact: true }).waitFor()
  assert.match(booking.url(), /^bingo:\/\/app\/index\.html#\/booking\//)
  result.checks.push('A second compact BrowserWindow loads from the packaged app')

  const dimensions = await booking.evaluate(() => ({
    outerWidth: window.outerWidth,
    outerHeight: window.outerHeight,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio
  }))
  console.log('Compact window dimensions:', JSON.stringify(dimensions))
  assert.equal(dimensions.outerWidth, 620)
  assert.equal(dimensions.outerHeight, 850)
  result.checks.push('Compact booking window keeps its explicit 620 × 850 bounds')

  await delay(300)
  assert.deepEqual(errors, [])
  result.checks.push('No renderer console or page errors were recorded')
  result.success = true
  result.finishedAt = new Date().toISOString()
  writeFileSync(join(root, 'docs', 'packaged-smoke-result.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8')
  console.log(`PACKAGED SMOKE PASS — ${result.checks.length} checks`)
} catch (error) {
  result.failure = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error)
  result.finishedAt = new Date().toISOString()
  writeFileSync(join(root, 'docs', 'packaged-smoke-result.json'), `${JSON.stringify(result, null, 2)}\n`, 'utf8')
  console.error(error)
  process.exitCode = 1
} finally {
  if (browser) await browser.close().catch(() => {})
  if (appProcess && appProcess.exitCode === null) {
    const exited = new Promise((resolveExit) => appProcess.once('exit', resolveExit))
    appProcess.kill()
    await Promise.race([exited, delay(3000)])
    if (appProcess.exitCode === null && process.platform === 'win32') {
      spawnSync('taskkill', ['/pid', String(appProcess.pid), '/t', '/f'], { stdio: 'ignore' })
    }
  }
}
