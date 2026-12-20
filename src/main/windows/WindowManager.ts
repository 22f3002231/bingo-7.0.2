import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, Menu, screen } from 'electron'
import { MAX_BOOKING_WINDOWS, RENDERER_ENTRY_URL } from '../../shared/constants'
import { IPC } from '../../shared/ipc-channels'

interface WindowManagerOptions {
  preloadPath: string
  onMainWindowClosed?: () => void
}

function routeSuffix(route: string): string {
  return route.startsWith('/') ? route : `/${route}`
}

function loadRoute(win: BrowserWindow, route: string): Promise<void> {
  const hash = routeSuffix(route)
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) return win.loadURL(`${devUrl.replace(/\/$/, '')}#${hash}`)
  return win.loadURL(`${RENDERER_ENTRY_URL}#${hash}`)
}

/**
 * Owns every BrowserWindow in the rewrite: the workspace window and one
 * compact booking window per ticket.
 */
export class WindowManager {
  private mainWindow: BrowserWindow | null = null
  private readonly bookingWindows = new Map<string, BrowserWindow>()
  private readonly preloadPath: string
  private readonly onMainWindowClosed?: () => void

  constructor(options: WindowManagerOptions) {
    this.preloadPath = options.preloadPath
    this.onMainWindowClosed = options.onMainWindowClosed
  }

  getMainWindow(): BrowserWindow | null {
    return this.mainWindow && !this.mainWindow.isDestroyed() ? this.mainWindow : null
  }

  createMainWindow(): BrowserWindow {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.focus()
      return this.mainWindow
    }

    const win = new BrowserWindow({
      ...this.workspaceBounds(),
      minWidth: 1100,
      minHeight: 720,
      title: 'Bingo',
      icon: this.iconPath(),
      show: false,
      backgroundColor: '#f8fafc',
      autoHideMenuBar: true,
      maximizable: true,
      resizable: true,
      webPreferences: this.webPreferences()
    })

    this.mainWindow = win
    this.configureWindow(win)
    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) win.show()
    })
    win.on('closed', () => {
      if (this.mainWindow === win) {
        this.mainWindow = null
        // The toolbar/workspace window is the app's control surface. Closing
        // it must not strand users with only compact booking windows open.
        this.onMainWindowClosed?.()
      }
    })

    void loadRoute(win, '/tickets')
    return win
  }

  focusMain(): void {
    const win = this.getMainWindow()
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  }

  navigateMain(path: string): void {
    this.focusMain()
    this.getMainWindow()?.webContents.send(IPC.appNavigate, routeSuffix(path))
  }

  openBooking(ticketId: string, ticketName: string): void {
    const existing = this.bookingWindows.get(ticketId)
    if (existing && !existing.isDestroyed()) {
      if (existing.isMinimized()) existing.restore()
      existing.show()
      existing.focus()
      return
    }

    if (this.bookingWindows.size >= MAX_BOOKING_WINDOWS) {
      throw new Error(`Up to ${MAX_BOOKING_WINDOWS} booking windows can be open at once.`)
    }

    const display = screen.getDisplayMatching(
      this.getMainWindow()?.getBounds() ?? screen.getPrimaryDisplay().bounds
    )
    const index = this.bookingWindows.size
    const width = Math.min(620, display.workAreaSize.width - 40)
    const height = Math.min(850, display.workAreaSize.height - 40)
    const x = Math.max(
      display.workArea.x,
      Math.min(
        display.workArea.x + display.workAreaSize.width - width,
        display.workArea.x + 48 + index * 26
      )
    )
    const y = Math.max(
      display.workArea.y,
      Math.min(
        display.workArea.y + display.workAreaSize.height - height,
        display.workArea.y + 28 + index * 24
      )
    )

    const win = new BrowserWindow({
      x,
      y,
      width,
      height,
      minWidth: 520,
      minHeight: 700,
      title: `${ticketName} · Bingo`,
      icon: this.iconPath(),
      show: false,
      backgroundColor: '#ffffff',
      autoHideMenuBar: true,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      webPreferences: this.webPreferences()
    })
    this.bookingWindows.set(ticketId, win)
    this.configureWindow(win)
    win.once('ready-to-show', () => {
      if (win.isDestroyed()) return
      // Some Windows shell/automation environments open a second window
      // maximized even when explicit bounds were supplied. Re-assert the
      // compact layout after the window is ready, before showing it.
      if (win.isMaximized()) win.unmaximize()
      win.setBounds({ x, y, width, height })
      win.show()
    })
    win.on('closed', () => {
      if (this.bookingWindows.get(ticketId) === win) this.bookingWindows.delete(ticketId)
    })
    void loadRoute(win, `/booking/${encodeURIComponent(ticketId)}`)
  }

  broadcast(channel: string, ...args: unknown[]): void {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) win.webContents.send(channel, ...args)
    }
  }

  bookingWindowCount(): number {
    return [...this.bookingWindows.values()].filter((win) => !win.isDestroyed()).length
  }

  closeBookingWindows(): void {
    for (const win of [...this.bookingWindows.values()]) {
      if (!win.isDestroyed()) win.close()
    }
    this.bookingWindows.clear()
  }

  private configureWindow(win: BrowserWindow): void {
    Menu.setApplicationMenu(null)
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (event, url) => {
      // HashRouter changes do not fire will-navigate. A real navigation away
      // from our own document is never allowed.
      const current = win.webContents.getURL().split('#')[0]
      if (url.split('#')[0] !== current) event.preventDefault()
    })
  }

  private webPreferences(): Electron.WebPreferences {
    return {
      preload: this.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      navigateOnDragDrop: false,
      spellcheck: false
    }
  }

  private workspaceBounds(): { width: number; height: number } {
    const workArea = screen.getPrimaryDisplay().workAreaSize
    return {
      width: Math.max(1100, Math.min(1480, workArea.width - 48)),
      height: Math.max(720, Math.min(940, workArea.height - 48))
    }
  }

  private iconPath(): string | undefined {
    const candidate = app.isPackaged
      ? join(process.resourcesPath, 'icon.png')
      : join(__dirname, '../../build/icon.png')
    return existsSync(candidate) ? candidate : undefined
  }
}
