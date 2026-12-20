import type {
  ActionResult,
  AppData,
  AppInfo,
  BookingActionResponse,
  BookingMethodId,
  BookingSession,
  PaymentInput,
  ProfileInput,
  ProxyInput,
  SettingsPatch,
  Ticket,
  TicketInput,
  TransferResult
} from './schemas'
import type { OriginalExternalLinkKey } from './originalLinks'
import type { OriginalIntegrationKey } from './integrations'

export type Unsubscribe = () => void

export interface BingoBridge {
  app: {
    getInfo: () => Promise<AppInfo>
    quit: () => Promise<void>
    openDataFolder: () => Promise<void>
    copyText: (text: string) => Promise<void>
    closeCurrentWindow: () => Promise<void>
    openExternal: (key: OriginalExternalLinkKey) => Promise<void>
    onNavigate: (callback: (path: string) => void) => Unsubscribe
  }
  data: {
    snapshot: () => Promise<AppData>
    reset: () => Promise<AppData>
    onChanged: (callback: (data: AppData) => void) => Unsubscribe
  }
  tickets: {
    create: (input: TicketInput) => Promise<Ticket>
    update: (id: string, input: TicketInput) => Promise<Ticket>
    remove: (id: string) => Promise<void>
    removeMany: (ids: string[]) => Promise<void>
    duplicate: (id: string) => Promise<Ticket>
    importCode: (code: string) => Promise<Ticket>
  }
  profiles: {
    create: (input: ProfileInput) => Promise<void>
    remove: (id: string) => Promise<void>
    verify: (id: string) => Promise<void>
    setActive: (id: string, active: boolean) => Promise<void>
  }
  payments: {
    create: (input: PaymentInput) => Promise<void>
    remove: (id: string) => Promise<void>
    setDefault: (id: string) => Promise<void>
  }
  proxies: {
    create: (input: ProxyInput) => Promise<void>
    remove: (id: string) => Promise<void>
    test: (id: string) => Promise<ActionResult>
  }
  tokens: {
    check: (method: BookingMethodId) => Promise<void>
    checkAll: () => Promise<void>
  }
  settings: {
    update: (patch: SettingsPatch) => Promise<void>
  }
  premium: {
    setPreview: (enabled: boolean) => Promise<void>
  }
  history: {
    remove: (id: string) => Promise<void>
    clear: () => Promise<void>
  }
  booking: {
    get: (ticketId: string) => Promise<BookingSession | null>
    start: (ticketId: string, method: BookingMethodId) => Promise<BookingActionResponse>
    confirmFare: (ticketId: string) => Promise<BookingActionResponse>
    submitCaptcha: (ticketId: string, text: string) => Promise<BookingActionResponse>
    choosePayment: (ticketId: string, paymentId: string) => Promise<BookingActionResponse>
    cancel: (ticketId: string) => Promise<BookingActionResponse>
    reset: (ticketId: string) => Promise<BookingActionResponse>
    onEvent: (callback: (session: BookingSession | null) => void) => Unsubscribe
  }
  windows: {
    openBooking: (ticketId: string) => Promise<ActionResult>
  }
  transfer: {
    export: (password: string) => Promise<TransferResult>
    import: (password: string, mode: 'merge' | 'replace') => Promise<TransferResult>
  }
  integrations: {
    invoke: (key: OriginalIntegrationKey) => Promise<void>
  }
}
