import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  shell,
  type IpcMainInvokeEvent
} from 'electron'
import {
  BOOKING_METHOD_IDS,
  RENDERER_HOST,
  RENDERER_SCHEME
} from '../../shared/constants'
import { IPC } from '../../shared/ipc-channels'
import { getOriginalLink } from '../../shared/originalLinks'
import {
  PaymentInputSchema,
  ProfileInputSchema,
  ProxyInputSchema,
  SettingsPatchSchema,
  TicketInputSchema
} from '../../shared/schemas'
import type {
  AppInfo,
  BookingMethodId,
  PaymentInput,
  ProfileInput,
  ProxyInput,
  SettingsPatch,
  TransferResult
} from '../../shared/schemas'
import type { BookingEngine } from '../services/BookingEngine'
import {
  backupCounts,
  backupPayload,
  decryptBackup,
  encryptBackup,
  mergeBackup,
  replaceFromBackup
} from '../services/backup'
import type { WorkspaceRepository } from '../services/WorkspaceRepository'
import type { WindowManager } from '../windows/WindowManager'
import { invokeOriginalIntegration } from '../integrations/originalIntegrations'

export interface IpcDependencies {
  repository: WorkspaceRepository
  booking: BookingEngine
  windows: WindowManager
  userDataPath: string
}

function text(value: unknown, label: string, maxLength = 1000): string {
  if (typeof value !== 'string') throw new Error(`${label} must be text.`)
  if (value.length > maxLength) throw new Error(`${label} is too long.`)
  return value
}

function boolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${label} must be true or false.`)
  return value
}

function isTrustedRendererUrl(url: string): boolean {
  if (!url) return false
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  try {
    if (devUrl) return new URL(url).origin === new URL(devUrl).origin
    const candidate = new URL(url)
    return (
      candidate.protocol === `${RENDERER_SCHEME}:` &&
      candidate.host === RENDERER_HOST &&
      candidate.pathname === '/index.html'
    )
  } catch {
    return false
  }
}

export function registerIpcHandlers(deps: IpcDependencies): void {
  const { repository, booking, windows, userDataPath } = deps
  const clearAllBookingSessions = (): void => {
    booking.dispose()
    windows.broadcast(IPC.bookingEvent, null)
  }
  const clearBookingForTicket = (ticketId: string): void => {
    booking.reset(ticketId)
    windows.broadcast(IPC.bookingEvent, null)
  }

  const handle = <TArgs extends unknown[], TResult>(
    channel: string,
    handler: (event: IpcMainInvokeEvent, ...args: TArgs) => TResult | Promise<TResult>
  ): void => {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) {
        throw new Error('Blocked an IPC request from a sub-frame.')
      }
      const senderUrl = event.senderFrame?.url || event.sender.getURL()
      if (!isTrustedRendererUrl(senderUrl)) {
        throw new Error('Blocked an IPC request from an untrusted page.')
      }
      return handler(event, ...(args as TArgs))
    })
  }

  const parentWindow = (event: IpcMainInvokeEvent): BrowserWindow | undefined => {
    const parent = BrowserWindow.fromWebContents(event.sender)
    return parent && !parent.isDestroyed() ? parent : undefined
  }

  // -------------------------------------------------------------------------
  // Application shell
  // -------------------------------------------------------------------------
  handle(IPC.appInfo, (): AppInfo => ({
    name: 'Bingo',
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    userDataPath,
    isPackaged: app.isPackaged,
    storeRecovered: repository.storeRecovered,
    corruptBackupPath: repository.corruptBackupPath
  }))

  handle(IPC.appQuit, () => {
    app.quit()
  })

  handle(IPC.appOpenDataFolder, async () => {
    const error = await shell.openPath(userDataPath)
    if (error) throw new Error(error)
  })

  handle(IPC.appCopyText, (_event, value: unknown) => {
    clipboard.writeText(text(value, 'Clipboard text', 250_000))
  })

  handle(IPC.appCloseCurrentWindow, (event) => {
    parentWindow(event)?.close()
  })

  handle(IPC.appOpenExternal, async (_event, key: unknown) => {
    if (typeof key !== 'string') throw new Error('External link key must be text.')
    const link = getOriginalLink(key)
    if (!link) throw new Error('That external link is not in the original-link allowlist.')
    const parsed = new URL(link.url)
    if (parsed.protocol !== 'https:') throw new Error('Only HTTPS external links are allowed.')
    await shell.openExternal(link.url)
  })

  // -------------------------------------------------------------------------
  // Workspace data
  // -------------------------------------------------------------------------
  handle(IPC.dataSnapshot, () => repository.snapshot())

  handle(IPC.dataReset, () => {
    clearAllBookingSessions()
    return repository.reset()
  })

  handle(IPC.ticketCreate, (_event, input) => repository.createTicket(TicketInputSchema.parse(input)))
  handle(IPC.ticketUpdate, (_event, id: unknown, input) => {
    const ticketId = text(id, 'Ticket id')
    const updated = repository.updateTicket(ticketId, TicketInputSchema.parse(input))
    clearBookingForTicket(ticketId)
    return updated
  })
  handle(IPC.ticketRemove, (_event, id: unknown) => {
    const ticketId = text(id, 'Ticket id')
    repository.removeTicket(ticketId)
    clearBookingForTicket(ticketId)
  })
  handle(IPC.ticketRemoveMany, (_event, ids: unknown) => {
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
      throw new Error('Ticket ids must be a list of strings.')
    }
    const ticketIds = ids as string[]
    repository.removeTickets(ticketIds)
    ticketIds.forEach((ticketId) => booking.reset(ticketId))
    windows.broadcast(IPC.bookingEvent, null)
  })
  handle(IPC.ticketDuplicate, (_event, id: unknown) => repository.duplicateTicket(text(id, 'Ticket id')))
  handle(IPC.ticketImportCode, (_event, code: unknown) => repository.importTicketCode(text(code, 'Ticket code', 100_000)))

  handle(IPC.profileCreate, (_event, input) => repository.createProfile(ProfileInputSchema.parse(input) as ProfileInput))
  handle(IPC.profileRemove, (_event, id: unknown) => repository.removeProfile(text(id, 'Profile id')))
  handle(IPC.profileVerify, (_event, id: unknown) => repository.verifyProfile(text(id, 'Profile id')))
  handle(IPC.profileSetActive, (_event, id: unknown, active: unknown) =>
    repository.setProfileActive(text(id, 'Profile id'), boolean(active, 'Active'))
  )

  handle(IPC.paymentCreate, (_event, input) => repository.createPayment(PaymentInputSchema.parse(input) as PaymentInput))
  handle(IPC.paymentRemove, (_event, id: unknown) => repository.removePayment(text(id, 'Payment id')))
  handle(IPC.paymentSetDefault, (_event, id: unknown) => repository.setDefaultPayment(text(id, 'Payment id')))

  handle(IPC.proxyCreate, (_event, input) => repository.createProxy(ProxyInputSchema.parse(input) as ProxyInput))
  handle(IPC.proxyRemove, (_event, id: unknown) => repository.removeProxy(text(id, 'Proxy id')))
  handle(IPC.proxyTest, (_event, id: unknown) => repository.testProxy(text(id, 'Proxy id')))

  const checkMethod = (value: unknown): BookingMethodId => {
    if (typeof value !== 'string' || !BOOKING_METHOD_IDS.includes(value as BookingMethodId)) {
      throw new Error('Unknown booking method.')
    }
    return value as BookingMethodId
  }

  handle(IPC.tokenCheck, async (_event, method: unknown) => {
    await new Promise((resolve) => setTimeout(resolve, 180))
    repository.checkToken(checkMethod(method))
  })

  handle(IPC.tokenCheckAll, async () => {
    await new Promise((resolve) => setTimeout(resolve, 260))
    repository.checkAllTokens()
  })

  handle(IPC.settingsUpdate, (_event, patch) => {
    repository.updateSettings(SettingsPatchSchema.parse(patch) as SettingsPatch)
  })

  handle(IPC.premiumSetPreview, (_event, enabled: unknown) => {
    repository.updateSettings({ premiumPreview: boolean(enabled, 'Premium preview') })
  })

  handle(IPC.historyRemove, (_event, id: unknown) => repository.removeHistory(text(id, 'History id')))
  handle(IPC.historyClear, () => repository.clearHistory())

  // -------------------------------------------------------------------------
  // Booking simulation (separate compact window)
  // -------------------------------------------------------------------------
  handle(IPC.bookingGet, (_event, ticketId: unknown) => booking.get(text(ticketId, 'Ticket id')))

  handle(IPC.bookingStart, (_event, ticketId: unknown, method: unknown) => {
    const id = text(ticketId, 'Ticket id')
    const ticket = repository.snapshot().tickets.find((item) => item.id === id)
    if (!ticket) throw new Error('That saved ticket no longer exists.')
    return booking.start(ticket, checkMethod(method))
  })

  handle(IPC.bookingConfirmFare, (_event, ticketId: unknown) => booking.confirmFare(text(ticketId, 'Ticket id')))
  handle(IPC.bookingSubmitCaptcha, (_event, ticketId: unknown, phrase: unknown) =>
    booking.submitCaptcha(text(ticketId, 'Ticket id'), text(phrase, 'Practice phrase', 40))
  )
  handle(IPC.bookingChoosePayment, (_event, ticketId: unknown, paymentId: unknown) => {
    const id = text(ticketId, 'Ticket id')
    const snapshot = repository.snapshot()
    const ticket = snapshot.tickets.find((item) => item.id === id)
    if (!ticket) throw new Error('That saved ticket no longer exists.')
    const payment = snapshot.payments.find((item) => item.id === text(paymentId, 'Payment id'))
    if (!payment) throw new Error('Choose a saved payment method.')
    return booking.choosePayment(ticket, payment, id)
  })
  handle(IPC.bookingCancel, (_event, ticketId: unknown) => booking.cancel(text(ticketId, 'Ticket id')))
  handle(IPC.bookingReset, (_event, ticketId: unknown) => booking.reset(text(ticketId, 'Ticket id')))

  handle(IPC.windowOpenBooking, (_event, ticketId: unknown) => {
    const ticket = repository.snapshot().tickets.find((item) => item.id === text(ticketId, 'Ticket id'))
    if (!ticket) throw new Error('That saved ticket no longer exists.')
    windows.openBooking(ticket.id, ticket.name)
    return { ok: true }
  })

  // -------------------------------------------------------------------------
  // Encrypted backup export / import
  // -------------------------------------------------------------------------
  handle(IPC.transferExport, async (event, password: unknown): Promise<TransferResult> => {
    const secret = text(password, 'Backup password', 500)
    if (secret.length < 8) throw new Error('Use a backup password of at least 8 characters.')

    const options: Electron.SaveDialogOptions = {
      title: 'Export encrypted Bingo backup',
      defaultPath: join(app.getPath('documents'), `bingo-backup-${new Date().toISOString().slice(0, 10)}.bingo.json`),
      filters: [{ name: 'Bingo encrypted backup', extensions: ['bingo.json', 'json'] }]
    }
    const parent = parentWindow(event)
    const result = parent ? await dialog.showSaveDialog(parent, options) : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) return { canceled: true }

    const payload = backupPayload(repository.snapshot())
    const encrypted = encryptBackup(repository.snapshot(), secret)
    writeFileSync(result.filePath, `${encrypted}\n`, 'utf8')
    return {
      canceled: false,
      filePath: result.filePath,
      counts: backupCounts(payload),
      message: 'Encrypted backup exported.'
    }
  })

  handle(IPC.transferImport, async (event, password: unknown, mode: unknown): Promise<TransferResult> => {
    const secret = text(password, 'Backup password', 500)
    if (secret.length < 8) throw new Error('Enter the backup password (at least 8 characters).')
    if (mode !== 'merge' && mode !== 'replace') throw new Error('Import mode must be merge or replace.')

    const options: Electron.OpenDialogOptions = {
      title: 'Import encrypted Bingo backup',
      properties: ['openFile'],
      filters: [{ name: 'Bingo encrypted backup', extensions: ['json'] }]
    }
    const parent = parentWindow(event)
    const result = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options)
    const filePath = result.filePaths[0]
    if (result.canceled || !filePath) return { canceled: true }
    if (statSync(filePath).size > 25 * 1024 * 1024) {
      throw new Error('That backup file is larger than the 25 MB safety limit.')
    }

    const incoming = decryptBackup(readFileSync(filePath, 'utf8'), secret)
    const current = repository.snapshot()
    clearAllBookingSessions()
    repository.replace(mode === 'replace' ? replaceFromBackup(current, incoming) : mergeBackup(current, incoming))
    return {
      canceled: false,
      filePath,
      counts: backupCounts(incoming),
      message: mode === 'replace' ? 'Backup replaced the local workspace.' : 'Backup merged into the local workspace.'
    }
  })

  // -------------------------------------------------------------------------
  // Original live integrations (deliberately disabled gateway stubs)
  // -------------------------------------------------------------------------
  handle(IPC.integrationInvoke, async (_event, key: unknown) => {
    if (typeof key !== 'string') throw new Error('Integration key must be text.')
    await invokeOriginalIntegration(key)
  })
}
