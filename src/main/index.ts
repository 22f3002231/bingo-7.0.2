import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { IPC } from '../shared/ipc-channels'
import { registerIpcHandlers } from './ipc/registerIpc'
import { registerRendererScheme, serveRendererDirectory } from './rendererProtocol'
import { installSecurityPolicy } from './security'
import { BookingEngine } from './services/BookingEngine'
import { WorkspaceRepository } from './services/WorkspaceRepository'
import { WindowManager } from './windows/WindowManager'

registerRendererScheme()

// Tests and portable runs can isolate all local state. This must happen before
// requestSingleInstanceLock() and app.whenReady().
if (process.env['BINGO_USER_DATA_DIR']) {
  const customUserData = resolve(process.env['BINGO_USER_DATA_DIR'])
  mkdirSync(customUserData, { recursive: true })
  app.setPath('userData', customUserData)
}

const hasSingleInstanceLock = app.requestSingleInstanceLock()

let windows: WindowManager | null = null
let booking: BookingEngine | null = null

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!windows) return
    if (windows.getMainWindow()) windows.focusMain()
    else windows.createMainWindow()
  })

  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => event.preventDefault())
  })

  app.whenReady().then(() => {
    installSecurityPolicy()

    const userDataPath = app.getPath('userData')
    const preloadPath = join(__dirname, '../preload/index.js')
    serveRendererDirectory(join(__dirname, '../renderer'))

    let windowManager: WindowManager
    windowManager = new WindowManager({
      preloadPath,
      onMainWindowClosed: () => windowManager.closeBookingWindows()
    })
    windows = windowManager

    const repository = new WorkspaceRepository(join(userDataPath, 'workspace.json'), {
      onChanged: (data) => windowManager.broadcast(IPC.dataChanged, data)
    })

    const engine = new BookingEngine({
      delayFor: (kind) => {
        const fast = repository.snapshot().settings.fastMode
        if (fast) return 120
        return kind === 'search' ? 850 : 900
      },
      onUpdate: (session) => windowManager.broadcast(IPC.bookingEvent, session),
      onBooked: (record) => repository.addHistory(record)
    })
    booking = engine

    registerIpcHandlers({
      repository,
      booking: engine,
      windows: windowManager,
      userDataPath
    })

    windowManager.createMainWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        windowManager.createMainWindow()
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('before-quit', () => {
    booking?.dispose()
  })
}
