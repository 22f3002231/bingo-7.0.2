export const IPC = {
  appInfo: 'app:info',
  appQuit: 'app:quit',
  appOpenDataFolder: 'app:open-data-folder',
  appCopyText: 'app:copy-text',
  appCloseCurrentWindow: 'app:close-current-window',
  appOpenExternal: 'app:open-external',
  appNavigate: 'app:navigate',

  dataSnapshot: 'data:snapshot',
  dataChanged: 'data:changed',
  dataReset: 'data:reset',

  ticketCreate: 'tickets:create',
  ticketUpdate: 'tickets:update',
  ticketRemove: 'tickets:remove',
  ticketRemoveMany: 'tickets:remove-many',
  ticketDuplicate: 'tickets:duplicate',
  ticketImportCode: 'tickets:import-code',

  profileCreate: 'profiles:create',
  profileRemove: 'profiles:remove',
  profileVerify: 'profiles:verify',
  profileSetActive: 'profiles:set-active',

  paymentCreate: 'payments:create',
  paymentRemove: 'payments:remove',
  paymentSetDefault: 'payments:set-default',

  proxyCreate: 'proxies:create',
  proxyRemove: 'proxies:remove',
  proxyTest: 'proxies:test',

  tokenCheck: 'tokens:check',
  tokenCheckAll: 'tokens:check-all',

  settingsUpdate: 'settings:update',
  premiumSetPreview: 'premium:set-preview',

  historyRemove: 'history:remove',
  historyClear: 'history:clear',

  bookingGet: 'booking:get',
  bookingStart: 'booking:start',
  bookingConfirmFare: 'booking:confirm-fare',
  bookingSubmitCaptcha: 'booking:submit-captcha',
  bookingChoosePayment: 'booking:choose-payment',
  bookingCancel: 'booking:cancel',
  bookingReset: 'booking:reset',
  bookingEvent: 'booking:event',

  windowOpenBooking: 'window:open-booking',

  transferExport: 'transfer:export',
  transferImport: 'transfer:import',

  integrationInvoke: 'integrations:invoke'
} as const

export type IpcChannel = (typeof IPC)[keyof typeof IPC]
