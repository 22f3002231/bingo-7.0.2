/**
 * Catalogue of the original app's live integration surfaces.
 *
 * These are the operations that would require real browsers, IRCTC, payment
 * gateways, proxies, remote services or a vault provider. Every action here is
 * wired through typed IPC to a main-process gateway stub that intentionally
 * throws until the commented-out upstream is implemented and configured.
 */

export interface OriginalIntegrationAction {
  id: string
  label: string
  detail: string
}

export interface OriginalIntegrationGroup {
  id: string
  title: string
  description: string
  actions: readonly OriginalIntegrationAction[]
}

export const ORIGINAL_INTEGRATION_GROUPS = [
  {
    id: 'browser',
    title: 'Browser launching & automation',
    description: 'Real Chromium-family browser processes, browser profiles and Camoufox automation.',
    actions: [
      { id: 'browser.chrome.launch', label: 'Launch Chrome', detail: 'Start an automated Chrome profile' },
      { id: 'browser.edge.launch', label: 'Launch Edge', detail: 'Start an automated Edge profile' },
      { id: 'browser.brave.launch', label: 'Launch Brave', detail: 'Start an automated Brave profile' },
      { id: 'browser.opera.launch', label: 'Launch Opera', detail: 'Install/launch Opera automation' },
      { id: 'browser.profiles.list', label: 'Inspect Chrome profiles', detail: 'List real browser profiles' },
      { id: 'browser.camoufox.launch', label: 'Launch Camoufox', detail: 'Start Camoufox automation' },
      { id: 'browser.profiles.clean', label: 'Clean browser profiles', detail: 'Clear the original isolated browser profiles' },
      { id: 'browser.profiles.probe', label: 'Probe Web3–Web7 profiles', detail: 'Check the original browser-profile variants' },
      { id: 'browser.web6.download', label: 'Download Web6 browser', detail: 'Fetch the original Web6 browser package' }
    ]
  },
  {
    id: 'irctc',
    title: 'IRCTC login, OTP & CAPTCHA',
    description: 'Live account login, OTP, CAPTCHA/OCR, browser token capture and phone pairing.',
    actions: [
      { id: 'irctc.login', label: 'Log in to IRCTC', detail: 'Open a real authenticated session' },
      { id: 'irctc.otp.request', label: 'Send login OTP', detail: 'Request a one-time password' },
      { id: 'irctc.otp.verify', label: 'Verify OTP', detail: 'Submit OTP to the live login flow' },
      { id: 'irctc.captcha.fetch', label: 'Fetch CAPTCHA', detail: 'Request a live CAPTCHA image' },
      { id: 'irctc.captcha.ocr', label: 'Solve CAPTCHA with OCR', detail: 'Run live CAPTCHA OCR' },
      { id: 'irctc.tokens.capture', label: 'Capture browser tokens', detail: 'Read real session tokens/cookies' },
      { id: 'irctc.phone.pair', label: 'Pair phone bridge', detail: 'Pair the Live Token phone app' },
      { id: 'irctc.qr.generate', label: 'Generate pairing QR', detail: 'Request a real pairing QR payload' },
      { id: 'irctc.profile.verify', label: 'Verify IRCTC profile live', detail: 'Verify a saved account with IRCTC' },
      { id: 'irctc.profiles.bulk_verify', label: 'Bulk-verify IRCTC profiles', detail: 'Verify multiple real accounts at once' }
    ]
  },
  {
    id: 'rail',
    title: 'Live trains, booking & e-ticket',
    description: 'Real train search, availability, fare, booking, cancellation and e-ticket output.',
    actions: [
      { id: 'rail.search.live', label: 'Search live trains', detail: 'Query real trains between stations' },
      { id: 'rail.availability.live', label: 'Check live availability', detail: 'Query real berth availability' },
      { id: 'rail.fare.live', label: 'Fetch live fare', detail: 'Request the real fare breakdown' },
      { id: 'rail.booking.start', label: 'Start live booking', detail: 'Create a real booking request' },
      { id: 'rail.booking.cancel', label: 'Cancel live booking', detail: 'Cancel a real booked ticket' },
      { id: 'rail.ticket.pdf', label: 'Generate e-ticket PDF', detail: 'Render a real e-ticket document' },
      { id: 'rail.pnr.lookup', label: 'Look up live PNR', detail: 'Query a real PNR status' },
      { id: 'rail.route.live', label: 'Look up live train route', detail: 'Query real train stops and schedule' },
      { id: 'rail.run_days.live', label: 'Fetch live run days', detail: 'Query a train’s real running days' }
    ]
  },
  {
    id: 'pnrai',
    title: 'PNR AI live service & credits',
    description: 'Remote AI chat, parsing, agent runs, ticket PDF access and credit checks.',
    actions: [
      { id: 'pnrai.chat', label: 'Ask remote PNR AI', detail: 'Send a chat request to the original AI gateway' },
      { id: 'pnrai.parse', label: 'Parse ticket with remote AI', detail: 'Send ticket text to the remote parser' },
      { id: 'pnrai.agent', label: 'Run PNR AI agent', detail: 'Start the original remote agent workflow' },
      { id: 'pnrai.ticket_pdf', label: 'Fetch PNR AI ticket PDF', detail: 'Read a ticket PDF from the remote service' },
      { id: 'pnrai.credits', label: 'Check PNR AI credits', detail: 'Query the remote PNR AI credit balance' }
    ]
  },
  {
    id: 'payments',
    title: 'Live payments, Freecharge & refunds',
    description: 'Real payment gateways, Freecharge, bank linking, balance checks and refunds.',
    actions: [
      { id: 'payments.gateway.charge', label: 'Charge through gateway', detail: 'Submit a real payment instruction' },
      { id: 'payments.freecharge.register', label: 'Register with Freecharge', detail: 'Create a live Freecharge registration' },
      { id: 'payments.freecharge.otp', label: 'Verify Freecharge OTP', detail: 'Verify a Freecharge device/login OTP' },
      { id: 'payments.bank.link', label: 'Link bank account', detail: 'Link a real bank/UPI account' },
      { id: 'payments.bank.balance', label: 'Check bank balance', detail: 'Query a linked account balance' },
      { id: 'payments.refund.request', label: 'Request a refund', detail: 'Submit a real refund request' }
    ]
  },
  {
    id: 'network',
    title: 'Proxies, TLS clients & IP switching',
    description: 'Live proxy testing, rotation, IP switching and real TLS-client requests.',
    actions: [
      { id: 'network.proxy.test_live', label: 'Test proxy live', detail: 'Open a real proxy connection' },
      { id: 'network.proxy.rotate', label: 'Rotate proxy', detail: 'Switch to another live proxy' },
      { id: 'network.proxy.switch_ip', label: 'Switch IP', detail: 'Request a new egress address' },
      { id: 'network.tls.request', label: 'Send TLS-client request', detail: 'Send traffic through the native TLS client' },
      { id: 'network.tls.session', label: 'Launch TLS session', detail: 'Start an authenticated native TLS session' }
    ]
  },
  {
    id: 'parallel',
    title: 'Multi-account & parallel slots',
    description: 'Real account-to-slot assignment, coordinated live launches and cancellations.',
    actions: [
      { id: 'parallel.account.assign', label: 'Assign account to slot', detail: 'Bind a real account to a live slot' },
      { id: 'parallel.slots.launch', label: 'Launch parallel slots', detail: 'Start multiple live booking slots' },
      { id: 'parallel.slots.stop', label: 'Stop all live slots', detail: 'Stop real booking workers' },
      { id: 'parallel.slots.cancel_booking', label: 'Cancel slot booking', detail: 'Cancel a live slot booking' }
    ]
  },
  {
    id: 'platform',
    title: 'Activation server, passes & updates',
    description: 'Remote activation, paid passes, auto-updates, remote news and support gateways.',
    actions: [
      { id: 'platform.activation.validate', label: 'Validate with activation server', detail: 'Contact the original licence service' },
      { id: 'platform.pass.purchase', label: 'Purchase daily/premium pass', detail: 'Start a real pass checkout' },
      { id: 'platform.updates.check', label: 'Check for app updates', detail: 'Query the remote update feed' },
      { id: 'platform.updates.download', label: 'Download update', detail: 'Download a real update package' },
      { id: 'platform.news.fetch', label: 'Fetch remote news', detail: 'Pull remote announcements' },
      { id: 'platform.support.fetch', label: 'Fetch remote support links', detail: 'Query the original support gateway' }
    ]
  },
  {
    id: 'vault',
    title: 'Vault & legacy data',
    description: 'Password-vault creation, unlocking and reset operations.',
    actions: [
      { id: 'vault.create', label: 'Create encrypted vault', detail: 'Create the original vault container' },
      { id: 'vault.unlock', label: 'Unlock vault', detail: 'Derive the key and unlock stored data' },
      { id: 'vault.reset', label: 'Reset vault data', detail: 'Permanently delete vault contents' }
    ]
  },
  {
    id: 'bridge',
    title: 'Original bridge compatibility',
    description: 'Additional original preload methods kept as disabled compatibility actions so bridge-level coverage is complete.',
    actions: [
      { id: 'app.cache.clear', label: 'Clear app cache', detail: 'Original app.clearCache bridge' },
      { id: 'app.beep', label: 'Beep system sound', detail: 'Original app.beep bridge' },
      { id: 'app.qr_data_url', label: 'Generate QR data URL', detail: 'Original app.qrDataUrl helper' },
      { id: 'app.copy_image', label: 'Copy image to clipboard', detail: 'Original app.copyImage helper' },
      { id: 'app.show_dialog', label: 'Show native dialog', detail: 'Original app.showDialog bridge' },
      { id: 'vault.status', label: 'Vault status', detail: 'Original vaultStatus bridge' },
      { id: 'vault.set', label: 'Set vault password', detail: 'Original vaultSet bridge' },
      { id: 'vault.proceed', label: 'Proceed past vault', detail: 'Original vaultProceed bridge' },
      { id: 'vault.back', label: 'Vault back action', detail: 'Original vaultBack bridge' },
      { id: 'vault.resize', label: 'Resize vault window', detail: 'Original vaultResize helper' },
      { id: 'platform.license_resize', label: 'Resize licence window', detail: 'Original licenseResize helper' },
      { id: 'irctc.profile.update', label: 'Update IRCTC profile', detail: 'Original irctc.update bridge' },
      { id: 'irctc.profiles.remove_many', label: 'Remove many profiles', detail: 'Original irctc.removeMany bridge' },
      { id: 'irctc.profiles.remove_inactive', label: 'Remove inactive profiles', detail: 'Original irctc.removeInactive bridge' },
      { id: 'irctc.verify_and_add', label: 'Verify and add profile', detail: 'Original irctc.verifyAndAdd bridge' },
      { id: 'irctc.profiles.bulk_import', label: 'Bulk import IRCTC profiles', detail: 'Original irctc.bulkImport bridge' },
      { id: 'rail.trains.list', label: 'List trains for route', detail: 'Original trains.list(from,to) bridge' },
      { id: 'data.export_counts', label: 'Preview export counts', detail: 'Original data.exportCounts bridge' },
      { id: 'data.import_preview', label: 'Preview backup import', detail: 'Original data.importPreview bridge' },
      { id: 'history.detail', label: 'Open history detail', detail: 'Original history.get/open bridge' },
      { id: 'history.apply_pending_filter', label: 'Apply pending history filter', detail: 'Original history.getPendingFilter bridge' },
      { id: 'history.counts_by_account', label: 'Count history by account', detail: 'Original history.countsByIrctcId bridge' },
      { id: 'network.proxy.update', label: 'Update proxy route', detail: 'Original proxies.update bridge' },
      { id: 'network.proxy.set_active', label: 'Set active proxy', detail: 'Original proxies.active bridge' },
      { id: 'payments.banks.list', label: 'List linked banks', detail: 'Original banks.list bridge' },
      { id: 'payments.banks.create', label: 'Add linked bank', detail: 'Original banks.create bridge' },
      { id: 'payments.banks.update', label: 'Update linked bank', detail: 'Original banks.update bridge' },
      { id: 'payments.banks.remove', label: 'Remove linked bank', detail: 'Original banks.remove bridge' },
      { id: 'payments.freecharge.send_login_otp', label: 'Send Freecharge login OTP', detail: 'Original freecharge.sendLoginOtp bridge' },
      { id: 'payments.freecharge.verify_login_otp', label: 'Verify Freecharge login OTP', detail: 'Original freecharge.verifyLoginOtp bridge' },
      { id: 'payments.freecharge.verify_device_otp', label: 'Verify Freecharge device OTP', detail: 'Original freecharge.verifyDeviceOtp bridge' },
      { id: 'payments.freecharge.select_account', label: 'Select Freecharge account', detail: 'Original freecharge.selectAccount bridge' },
      { id: 'payments.freecharge.saved_balance', label: 'Read saved bank balance', detail: 'Original freecharge.savedBalance bridge' },
      { id: 'payments.freecharge.cancel', label: 'Cancel Freecharge flow', detail: 'Original freecharge.cancel bridge' },
      { id: 'platform.pass.status', label: 'Daily pass status', detail: 'Original dailyPass.status bridge' },
      { id: 'platform.pass.order_status', label: 'Daily pass order status', detail: 'Original dailyPass.orderStatus bridge' },
      { id: 'platform.premium_pass.open', label: 'Open premium pass window', detail: 'Original premiumPass.open bridge' },
      { id: 'platform.premium_pass.close', label: 'Close premium pass window', detail: 'Original premiumPass.close bridge' },
      { id: 'irctc.extension.check', label: 'Check token extension', detail: 'Original tokens.checkExtension bridge' },
      { id: 'irctc.extension.download', label: 'Download token extension', detail: 'Original tokens.downloadExtension bridge' },
      { id: 'irctc.tokens.clear', label: 'Clear captured tokens', detail: 'Original tokens.clear/app.clearTokens bridge' },
      { id: 'irctc.tokens.open_window', label: 'Open token window', detail: 'Original tokens.openWindow bridge' },
      { id: 'irctc.phone.pair_info', label: 'Get phone pair info', detail: 'Original app.pairInfo bridge' },
      { id: 'irctc.phone.pair_status', label: 'Get phone pair status', detail: 'Original app.pairStatus bridge' },
      { id: 'irctc.phone.unpair', label: 'Unpair phone bridge', detail: 'Original app.unpair bridge' },
      { id: 'browser.web6.info', label: 'Get Web6 browser info', detail: 'Original web6.browserInfo bridge' },
      { id: 'parallel.mini.pair', label: 'Pair mini booking window', detail: 'Original mini.pair bridge' },
      { id: 'parallel.mini.set_height', label: 'Resize mini booking window', detail: 'Original mini.setHeight bridge' },
      { id: 'parallel.mini.set_account', label: 'Assign account to mini window', detail: 'Original mini.setIrctc bridge' },
      { id: 'parallel.mini.preview', label: 'Preview booked mini card', detail: 'Original mini.onPreviewBooked bridge' },
      { id: 'rail.booking.resend_otp', label: 'Resend booking OTP', detail: 'Original booking.resendOtp bridge' },
      { id: 'rail.booking.cancel_qr', label: 'Cancel QR pairing', detail: 'Original booking.cancelQr bridge' },
      { id: 'rail.booking.confirm_pair_qr', label: 'Confirm QR pairing', detail: 'Original booking.confirmPairQr bridge' },
      { id: 'rail.booking.manual_login_done', label: 'Confirm manual login', detail: 'Original booking.manualLoginDone bridge' },
      { id: 'rail.booking.web2_warmup', label: 'Web2 warm-up status', detail: 'Original booking.web2WarmupStatus bridge' },
      { id: 'rail.booking.confirm_date', label: 'Confirm booking date', detail: 'Original booking.confirmDate bridge' },
      { id: 'rail.pnr.preview', label: 'Preview live PNR', detail: 'Original pnr.preview bridge' }
    ]
  }
] as const satisfies readonly OriginalIntegrationGroup[]

export type OriginalIntegrationKey = (typeof ORIGINAL_INTEGRATION_GROUPS)[number]['actions'][number]['id']

export interface FoundOriginalIntegration {
  group: (typeof ORIGINAL_INTEGRATION_GROUPS)[number]
  action: OriginalIntegrationAction
}

export function getOriginalIntegrationAction(key: string): FoundOriginalIntegration | undefined {
  for (const group of ORIGINAL_INTEGRATION_GROUPS) {
    const action = group.actions.find((candidate) => candidate.id === key)
    if (action) return { group, action }
  }
  return undefined
}
