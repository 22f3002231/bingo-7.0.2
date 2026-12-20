import { contextBridge, ipcRenderer } from 'electron'
import type { BingoBridge, Unsubscribe } from '../shared/bridge'
import { IPC } from '../shared/ipc-channels'

function subscribe<T>(channel: string, callback: (payload: T) => void): Unsubscribe {
  const listener = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const invoke = ipcRenderer.invoke.bind(ipcRenderer)

const bridge: BingoBridge = {
  app: {
    getInfo: () => invoke(IPC.appInfo),
    quit: () => invoke(IPC.appQuit),
    openDataFolder: () => invoke(IPC.appOpenDataFolder),
    copyText: (text) => invoke(IPC.appCopyText, text),
    closeCurrentWindow: () => invoke(IPC.appCloseCurrentWindow),
    openExternal: (key) => invoke(IPC.appOpenExternal, key),
    onNavigate: (callback) => subscribe(IPC.appNavigate, callback)
  },
  data: {
    snapshot: () => invoke(IPC.dataSnapshot),
    reset: () => invoke(IPC.dataReset),
    onChanged: (callback) => subscribe(IPC.dataChanged, callback)
  },
  tickets: {
    create: (input) => invoke(IPC.ticketCreate, input),
    update: (id, input) => invoke(IPC.ticketUpdate, id, input),
    remove: (id) => invoke(IPC.ticketRemove, id),
    removeMany: (ids) => invoke(IPC.ticketRemoveMany, ids),
    duplicate: (id) => invoke(IPC.ticketDuplicate, id),
    importCode: (code) => invoke(IPC.ticketImportCode, code)
  },
  profiles: {
    create: (input) => invoke(IPC.profileCreate, input),
    remove: (id) => invoke(IPC.profileRemove, id),
    verify: (id) => invoke(IPC.profileVerify, id),
    setActive: (id, active) => invoke(IPC.profileSetActive, id, active)
  },
  payments: {
    create: (input) => invoke(IPC.paymentCreate, input),
    remove: (id) => invoke(IPC.paymentRemove, id),
    setDefault: (id) => invoke(IPC.paymentSetDefault, id)
  },
  proxies: {
    create: (input) => invoke(IPC.proxyCreate, input),
    remove: (id) => invoke(IPC.proxyRemove, id),
    test: (id) => invoke(IPC.proxyTest, id)
  },
  tokens: {
    check: (method) => invoke(IPC.tokenCheck, method),
    checkAll: () => invoke(IPC.tokenCheckAll)
  },
  settings: {
    update: (patch) => invoke(IPC.settingsUpdate, patch)
  },
  premium: {
    setPreview: (enabled) => invoke(IPC.premiumSetPreview, enabled)
  },
  history: {
    remove: (id) => invoke(IPC.historyRemove, id),
    clear: () => invoke(IPC.historyClear)
  },
  booking: {
    get: (ticketId) => invoke(IPC.bookingGet, ticketId),
    start: (ticketId, method) => invoke(IPC.bookingStart, ticketId, method),
    confirmFare: (ticketId) => invoke(IPC.bookingConfirmFare, ticketId),
    submitCaptcha: (ticketId, text) => invoke(IPC.bookingSubmitCaptcha, ticketId, text),
    choosePayment: (ticketId, paymentId) => invoke(IPC.bookingChoosePayment, ticketId, paymentId),
    cancel: (ticketId) => invoke(IPC.bookingCancel, ticketId),
    reset: (ticketId) => invoke(IPC.bookingReset, ticketId),
    onEvent: (callback) => subscribe(IPC.bookingEvent, callback)
  },
  windows: {
    openBooking: (ticketId) => invoke(IPC.windowOpenBooking, ticketId)
  },
  transfer: {
    export: (password) => invoke(IPC.transferExport, password),
    import: (password, mode) => invoke(IPC.transferImport, password, mode)
  },
  integrations: {
    invoke: (key) => invoke(IPC.integrationInvoke, key)
  }
}

contextBridge.exposeInMainWorld('bingo', bridge)
