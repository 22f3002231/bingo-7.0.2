import assert from 'node:assert/strict'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { _electron as electron } from 'playwright'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const runId = `e2e-${Date.now()}`
const profile = join(root, 'tests/e2e/.user-data', runId)
const screenshotsDir = join(root, 'docs/screenshots')
const failureScreenshot = join(root, 'tests/e2e/.last-failure.png')
const resultPath = join(root, 'docs/e2e-result.json')
mkdirSync(profile, { recursive: true })
mkdirSync(screenshotsDir, { recursive: true })
rmSync(failureScreenshot, { force: true })

const startedAt = Date.now()
const results = {
  success: false,
  startedAt: new Date().toISOString(),
  durationMs: 0,
  profile: relative(root, profile),
  steps: [],
  screenshots: [],
  pnr: null,
  consoleErrors: [],
  failure: null
}

let app
let currentPage

function passed(label) {
  results.steps.push(label)
  console.log(`  PASS  ${label}`)
}

function trackPage(page) {
  page.setDefaultTimeout(15_000)
  page.on('console', (message) => {
    if (message.type() === 'error') results.consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => results.consoleErrors.push(`pageerror: ${error.message}`))
}

async function clearToasts(page) {
  for (let index = 0; index < 4; index += 1) {
    const button = page.locator('.toast-viewport button').first()
    if ((await button.count()) === 0) break
    await button.click({ timeout: 800 }).catch(() => {})
  }
}

async function shot(page, name) {
  currentPage = page
  await clearToasts(page)
  await page.waitForTimeout(260)
  await page.screenshot({ path: join(screenshotsDir, name) })
  results.screenshots.push(name)
}

async function openBrandItem(page, label) {
  currentPage = page
  await page.locator('.tb-brand').click()
  await page.getByRole('menuitem', { name: new RegExp(label) }).click()
}

try {
  app = await electron.launch({
    args: ['.', '--no-sandbox', '--disable-gpu', '--force-device-scale-factor=1'],
    cwd: root,
    env: {
      ...process.env,
      BINGO_USER_DATA_DIR: profile,
      ELECTRON_RUN_AS_NODE: undefined
    }
  })

  // 01 — the free product build opens directly into the workspace
  const page = await app.firstWindow()
  trackPage(page)
  currentPage = page
  await page.waitForLoadState('domcontentloaded')
  await page.waitForURL(/#\/tickets$/)
  await page.getByRole('heading', { name: 'Tickets' }).waitFor()
  await page.getByText('Mumbai weekend').waitFor()
  assert.equal(await page.evaluate(() => 'license' in window.bingo), false)
  await page.evaluate(() => {
    window.location.hash = '/license'
  })
  await page.waitForURL(/#\/tickets$/)
  await page.getByRole('heading', { name: 'Tickets' }).waitFor()
  await shot(page, '02-tickets.png')
  passed('Free product build opens directly and the legacy licence route redirects to the workspace')

  // 02 — create a ticket in the original-style form
  await page.locator('.tb-actions').getByRole('button', { name: 'Book', exact: true }).click()
  await page.waitForURL(/#\/tickets\/new$/)
  await page.getByRole('heading', { name: 'Book A Ticket' }).waitFor()

  const from = page.getByRole('combobox', { name: 'From station' })
  await from.fill('NDLS')
  await page.getByRole('option', { name: /NDLS — NEW DELHI/ }).click()
  const to = page.getByRole('combobox', { name: 'To station' })
  await to.fill('MMCT')
  await page.getByRole('option', { name: /MMCT — MUMBAI CENTRAL/ }).click()
  const train = page.getByRole('combobox', { name: 'Train', exact: true })
  await train.fill('12951')
  await page.getByRole('option', { name: /12951 — NDLS TEJAS RAJ/ }).click()
  await page.getByLabel('Passenger 1 full name').fill('Ravi Kumar')
  await page.getByLabel('Passenger 1 age').fill('34')
  await page.locator('#ticket-name').fill('E2E Mumbai run')
  await shot(page, '03-new-ticket.png')
  passed('New-ticket form accepts stations, train and passenger details')

  const newWindowPromise = app.waitForEvent('window', { timeout: 20_000 })
  await page.getByRole('button', { name: /^Save & Open$/ }).click()
  const booking = await newWindowPromise
  trackPage(booking)
  currentPage = booking
  await booking.waitForLoadState('domcontentloaded')
  await booking.locator('.booking-page').waitFor()
  await page.waitForURL(/#\/tickets$/)
  await page.locator('.tickets-table').getByRole('button', { name: 'E2E Mumbai run', exact: true }).waitFor()
  passed('Save & Open persists the ticket and opens a compact booking window')

  // 03 — compact window, fare, captcha, payment, booked card
  await booking.getByRole('button', { name: 'TLS', exact: true }).waitFor()
  await shot(booking, '04-booking-standby.png')
  await booking.getByRole('button', { name: 'TLS', exact: true }).click()
  const fareDialog = booking.getByRole('dialog', { name: 'Simulated fare found' })
  await fareDialog.waitFor()
  assert.match(await booking.locator('.booking-status').innerText(), /SIMULATED FARE READY/)
  await shot(booking, '05-fare-ready.png')
  passed('TLS run reaches the simulated fare checkpoint')

  await booking.getByRole('button', { name: 'Proceed to practice check' }).click()
  const captchaDialog = booking.getByRole('dialog', { name: 'Practice captcha' })
  await captchaDialog.waitFor()
  const practicePhrase = booking.getByRole('textbox', { name: 'Practice phrase' })
  await practicePhrase.fill('WRONG')
  await booking.getByRole('button', { name: 'Submit' }).click()
  await captchaDialog.getByText('That phrase did not match').waitFor()
  await shot(booking, '06-captcha-retry.png')
  await practicePhrase.fill('DEMO')
  await booking.getByRole('button', { name: 'Submit' }).click()
  const paymentDialog = booking.getByRole('dialog', { name: 'Choose a demo payment method' })
  await paymentDialog.waitFor()
  await shot(booking, '07-payment.png')
  passed('Wrong practice phrase is rejected, then DEMO advances to payment')

  await booking.getByRole('button', { name: 'Complete demo booking' }).click()
  await booking.locator('.booked-card').waitFor()
  await booking.getByRole('button', { name: /^SLOT IP/ }).waitFor()
  const pnr = (await booking.locator('.booked-pnr').innerText()).trim()
  assert.match(pnr, /^DEMO[A-Z0-9]{6}$/)
  results.pnr = pnr
  await shot(booking, '08-booked-card.png')
  passed(`Simulation ends with a synthetic DEMO PNR (${pnr})`)

  const closePromise = booking.waitForEvent('close')
  await booking
    .getByRole('button', { name: 'Close', exact: true })
    .click({ noWaitAfter: true })
    .catch((error) => {
      if (!booking.isClosed()) throw error
    })
  await closePromise
  currentPage = page
  passed('Booked card closes the compact window cleanly')

  // 04 — history records the rehearsal
  await page.bringToFront()
  await page.getByRole('button', { name: 'History', exact: true }).click()
  await page.waitForURL(/#\/history$/)
  await page.locator('.history-table').waitFor()
  assert.ok((await page.locator('.history-table').innerText()).includes(pnr))
  await shot(page, '09-history.png')
  passed('Booking history receives the DEMO PNR and simulated record')

  // 05 — local profiles
  await page.locator('.tb-actions').getByRole('button', { name: 'Profile', exact: true }).click()
  await page.waitForURL(/#\/profiles$/)
  await page.locator('#profile-username').fill('e2e_traveller')
  await page.locator('#profile-name').fill('Ravi Kumar')
  await page.getByRole('button', { name: 'Verify & add' }).click()
  await page.locator('.management-table').getByText('e2e_traveller', { exact: true }).waitFor()
  await shot(page, '10-profiles.png')
  passed('A local profile can be added and marked ready without credentials')

  // 06 — proxy labels (syntax-only check)
  await openBrandItem(page, 'Proxies')
  await page.waitForURL(/#\/proxies$/)
  await page.locator('#proxy-label').fill('Mumbai Demo')
  await page.locator('#proxy-host').fill('mumbai.demo.invalid')
  await page.getByRole('button', { name: 'Add proxy' }).click()
  await page.locator('.management-table').getByText('Mumbai Demo', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Check syntax for Mumbai Demo' }).click()
  await page.locator('.toast-success', { hasText: 'Syntax accepted for mumbai.demo.invalid:8080' }).waitFor()
  await shot(page, '11-proxies.png')
  passed('Proxy route is stored and its syntax is checked offline')

  // 07 — demo payment labels
  await page.locator('.tb-actions').getByRole('button', { name: 'Payment', exact: true }).click()
  await page.waitForURL(/#\/payments$/)
  await page.locator('#payment-label').fill('Demo Wallet')
  await page.locator('#payment-kind').selectOption('WALLET')
  await page.locator('#payment-identifier').fill('demo-wallet')
  await page.getByRole('button', { name: 'Add payment' }).click()
  await page.locator('.management-table').getByText('Demo Wallet', { exact: true }).waitFor()
  await shot(page, '12-payments.png')
  passed('A demo payment label can be added without collecting payment secrets')

  // 08 — token readiness checks
  await page.locator('.tb-actions').getByRole('button', { name: 'Tokens', exact: true }).click()
  await page.waitForURL(/#\/tokens$/)
  await page.getByRole('button', { name: 'Check all' }).click()
  await page.locator('.toast-success', { hasText: 'All four offline method checks passed.' }).waitFor()
  await page.getByText('4/4 ready locally').waitFor()
  await page.locator('.token-external-panel').getByRole('button', { name: /Download APK/ }).waitFor()
  await shot(page, '13-tokens.png')
  passed('Token centre records local readiness for all four methods')

  // 09 — PNR AI parser and prefilled form
  await openBrandItem(page, 'PNR AI')
  await page.waitForURL(/#\/pnr-ai$/)
  await page.getByRole('button', { name: 'Book Delhi to Mumbai tomorrow on 12951, 3A Tatkal, Ravi 34', exact: true }).click()
  await page.locator('.ai-preview').getByText('Ready for form').waitFor()
  await shot(page, '14-pnr-ai.png')
  await page.getByRole('button', { name: 'Continue to booking form' }).click()
  await page.waitForURL(/#\/tickets\/new$/)
  assert.equal(await page.locator('#ticket-from').inputValue(), 'NDLS — NEW DELHI')
  assert.equal(await page.locator('#ticket-to').inputValue(), 'MMCT — MUMBAI CENTRAL')
  assert.equal(await page.getByLabel('Passenger 1 full name').inputValue(), 'Ravi')
  assert.equal(await page.getByLabel('Passenger 1 age').inputValue(), '34')
  await shot(page, '15-pnr-ai-prefilled.png')
  passed('PNR AI parses the example locally and fills the booking form')

  // 10 — premium preview is a local cosmetic entitlement
  await openBrandItem(page, 'Premium Pass')
  await page.waitForURL(/#\/premium$/)
  await page.getByRole('button', { name: 'Start local preview' }).click()
  await page.locator('.tb-premium').waitFor()
  await shot(page, '16-premium-preview.png')
  await page.getByRole('button', { name: 'Turn preview off' }).click()
  await page.locator('.tb-premium').waitFor({ state: 'detached' })
  passed('Premium preview toggles locally and never opens a checkout')

  // 11 — news, backup and settings screens render
  await openBrandItem(page, 'News & updates')
  await page.waitForURL(/#\/news$/)
  await page.locator('.news-page').waitFor()
  await page.locator('.news-card').first().waitFor()
  assert.ok((await page.locator('.news-card').count()) >= 4)
  for (const label of ['Video Tutorials', 'WhatsApp Channel', 'Telegram Channel', 'Bingo Training Center']) {
    await page.locator('.news-community-actions').getByRole('button', { name: new RegExp(label) }).waitFor()
  }
  const rejectedExternalKey = await page.evaluate(async () => {
    try {
      await window.bingo.app.openExternal('https://example.com')
      return null
    } catch (error) {
      return String(error)
    }
  })
  assert.match(rejectedExternalKey ?? '', /not in the original-link allowlist/)
  await page.locator('.tb-brand').click()
  for (const label of ['Support', 'WhatsApp channel', 'Training Center']) {
    await page.getByRole('menuitem', { name: new RegExp(label) }).waitFor()
  }
  await page.keyboard.press('Escape')
  await shot(page, '20-news-live-links.png')
  passed('News page shows updates, live original-link buttons, and rejects non-allowlisted URLs')

  // 11b — every missing original feature is wired to a disabled gateway stub
  await openBrandItem(page, 'Original live tools')
  await page.waitForURL(/#\/integrations$/)
  await page.locator('.integration-card').first().waitFor()
  assert.equal(await page.locator('.integration-card').count(), 10)
  assert.equal(await page.locator('.integration-action').count(), 114)
  await page.getByRole('button', { name: /Launch Chrome/ }).click()
  const integrationError = page.locator('.integration-result.is-error')
  await integrationError.waitFor()
  const integrationMessage = await integrationError.innerText()
  assert.match(integrationMessage, /Launch Chrome — unavailable/)
  assert.match(integrationMessage, /commented out/)
  assert.match(integrationMessage, /No browser, account, payment, proxy, network or file operation was attempted/)
  await shot(page, '21-original-live-tools.png')
  passed('Original live tools call disabled gateway stubs and display the explicit unavailable error')

  await openBrandItem(page, 'Export / Import')
  await page.waitForURL(/#\/transfer$/)
  await page.getByRole('tab', { name: 'Import' }).click()
  await page.getByRole('tab', { name: 'Export' }).click()
  await shot(page, '17-transfer.png')
  passed('Encrypted Export / Import page renders in both directions')

  await page.locator('.tb-actions').getByRole('button', { name: 'Settings', exact: true }).click()
  await page.waitForURL(/#\/settings$/)
  await page.getByRole('heading', { name: 'Settings' }).waitFor()
  assert.match(await page.locator('.settings-page').innerText(), /no licence key required/i)
  assert.equal(await page.getByRole('button', { name: 'Forget licence' }).count(), 0)
  // Keep the documentation screenshot free of a contributor's home-directory name.
  await page.locator('.settings-path code').evaluate((element) => {
    element.textContent = 'C:\\Users\\Public\\BingoE2E\\workspace'
  })
  await shot(page, '18-settings.png')
  passed('Settings page renders simulation, local-data and about panels with no licence controls')

  // 11c — Guide & Safety and Vault screens; contextual live button also errors
  await page.locator('.settings-links').getByRole('button', { name: 'Guide & safety' }).click()
  await page.waitForURL(/#\/guide$/)
  await page.getByRole('heading', { name: 'Guide & Safety' }).waitFor()
  await page.getByRole('heading', { name: 'Vendor-only instruction pages' }).waitFor()
  await page.getByRole('button', { name: /Try live IRCTC login/ }).waitFor()
  await page.locator('.tb-actions').getByRole('button', { name: 'Settings', exact: true }).click()
  await page.waitForURL(/#\/settings$/)
  await page.locator('.settings-links').getByRole('button', { name: 'Vault (disabled)' }).click()
  await page.waitForURL(/#\/vault$/)
  await page.getByRole('heading', { name: 'Vault', exact: true }).waitFor()
  await page.getByRole('button', { name: 'Create vault', exact: true }).click()
  await page.locator('.toast-error', { hasText: 'commented out' }).waitFor()
  await shot(page, '22-vault-disabled-actions.png')
  passed('Guide & Safety and Vault pages render; contextual vault action shows the disabled-gateway error')

  // 12 — resetting data clears an active compact-window session
  await page.locator('.tb-actions').getByRole('button', { name: 'Tickets', exact: true }).click()
  await page.waitForURL(/#\/tickets$/)
  const resetWindowPromise = app.waitForEvent('window', { timeout: 20_000 })
  await page
    .locator('.tickets-table tbody tr', { hasText: 'Mumbai weekend' })
    .getByRole('button', { name: 'Open', exact: true })
    .click()
  const resetBooking = await resetWindowPromise
  trackPage(resetBooking)
  currentPage = resetBooking
  await resetBooking.locator('.booking-page').waitFor()
  await resetBooking.getByRole('button', { name: 'TLS', exact: true }).click()
  await resetBooking.getByRole('dialog', { name: 'Simulated fare found' }).waitFor()
  await page.evaluate(() => window.bingo.data.reset())
  await resetBooking.locator('.booking-page.phase-idle').waitFor()
  assert.equal(await resetBooking.locator('.booking-dialog').count(), 0)
  const resetClosePromise = resetBooking.waitForEvent('close')
  await resetBooking.evaluate(() => window.bingo.app.closeCurrentWindow()).catch(() => {})
  await resetClosePromise
  currentPage = page
  passed('Workspace reset clears a dialog left open in an active booking window')

  assert.deepEqual(results.consoleErrors, [], 'Renderer console errors were recorded')
  passed('No renderer console or page errors were recorded')

  results.success = true
  results.durationMs = Date.now() - startedAt
  results.finishedAt = new Date().toISOString()
  writeFileSync(resultPath, `${JSON.stringify(results, null, 2)}\n`, 'utf8')
  console.log(`\nE2E PASS — ${results.steps.length} checks, ${results.screenshots.length} screenshots, PNR ${pnr}`)
} catch (error) {
  results.durationMs = Date.now() - startedAt
  results.failure = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error)
  results.consoleErrors = results.consoleErrors ?? []
  try {
    if (currentPage && !currentPage.isClosed()) await currentPage.screenshot({ path: failureScreenshot })
  } catch {
    // The failure screenshot is best-effort only.
  }
  writeFileSync(resultPath, `${JSON.stringify(results, null, 2)}\n`, 'utf8')
  console.error('\nE2E FAILED:', error)
  process.exitCode = 1
} finally {
  if (app) await app.close().catch(() => {})
}
