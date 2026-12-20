import { randomUUID } from 'node:crypto'
import { BOOKING_METHOD_IDS } from '../../shared/constants'
import {
  AppDataSchema,
  PaymentInputSchema,
  ProfileInputSchema,
  ProxyInputSchema,
  TicketInputSchema
} from '../../shared/schemas'
import type {
  ActionResult,
  AppData,
  BookingMethodId,
  Payment,
  PaymentInput,
  Profile,
  ProfileInput,
  ProxyInput,
  ProxyRecord,
  SettingsPatch,
  Ticket,
  TicketInput
} from '../../shared/schemas'
import { JsonStore } from './JsonStore'
import { createSeedData } from './seed'

function newId(prefix: string): string {
  return `${prefix}_${randomUUID().replaceAll('-', '').slice(0, 12)}`
}

function localDateString(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

type RepositoryOptions = {
  now?: () => Date
  onChanged?: (data: AppData) => void
}

/**
 * Domain-level data access for the main process. IPC handlers stay thin and
 * all invariants (references, system proxy, synthetic history) live here.
 */
export class WorkspaceRepository {
  private readonly store: JsonStore<AppData>
  private readonly now: () => Date
  private readonly onChanged: (data: AppData) => void

  constructor(filePath: string, options: RepositoryOptions = {}) {
    this.now = options.now ?? (() => new Date())
    this.onChanged = options.onChanged ?? (() => undefined)
    this.store = new JsonStore(filePath, (input) => AppDataSchema.parse(input), () => createSeedData(this.now()))
  }

  snapshot(): AppData {
    return this.store.snapshot()
  }

  get storeRecovered(): boolean {
    return this.store.recovered
  }

  get corruptBackupPath(): string | null {
    return this.store.recoveredBackupPath
  }

  reset(): AppData {
    return this.emit(this.store.reset())
  }

  replace(next: AppData): AppData {
    return this.emit(this.store.replace(AppDataSchema.parse(next)))
  }

  createTicket(input: TicketInput, options: { isDemo?: boolean } = {}): Ticket {
    const validated = TicketInputSchema.parse(input)
    this.assertJourneyDate(validated.date)
    const ticket: Ticket = {
      ...validated,
      id: newId('ticket'),
      createdAt: this.now().toISOString(),
      updatedAt: this.now().toISOString(),
      isDemo: options.isDemo
    }
    this.mutate((draft) => {
      this.assertReferences(draft, ticket)
      draft.tickets.unshift(ticket)
    })
    return structuredClone(ticket)
  }

  updateTicket(id: string, input: TicketInput): Ticket {
    const validated = TicketInputSchema.parse(input)
    this.assertJourneyDate(validated.date)
    let updated: Ticket | undefined
    this.mutate((draft) => {
      const index = draft.tickets.findIndex((ticket) => ticket.id === id)
      if (index < 0) throw new Error('That saved ticket no longer exists.')
      this.assertReferences(draft, validated)
      const existing = draft.tickets[index]
      if (!existing) throw new Error('That saved ticket no longer exists.')
      updated = {
        ...validated,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: this.now().toISOString(),
        isDemo: existing.isDemo
      }
      draft.tickets[index] = updated
    })
    if (!updated) throw new Error('The ticket could not be updated.')
    return structuredClone(updated)
  }

  removeTicket(id: string): void {
    this.mutate((draft) => {
      const before = draft.tickets.length
      draft.tickets = draft.tickets.filter((ticket) => ticket.id !== id)
      if (draft.tickets.length === before) throw new Error('That saved ticket no longer exists.')
    })
  }

  removeTickets(ids: string[]): void {
    const wanted = new Set(ids)
    this.mutate((draft) => {
      draft.tickets = draft.tickets.filter((ticket) => !wanted.has(ticket.id))
    })
  }

  duplicateTicket(id: string): Ticket {
    const current = this.snapshot().tickets.find((ticket) => ticket.id === id)
    if (!current) throw new Error('That saved ticket no longer exists.')
    const suffix = ' copy'
    const baseName = current.name.slice(0, 50 - suffix.length)
    return this.createTicket(
      {
        name: `${baseName}${suffix}`,
        from: current.from,
        to: current.to,
        date: current.date,
        train: current.train,
        travelClass: current.travelClass,
        quota: current.quota,
        passengers: current.passengers,
        mobile: current.mobile,
        profileId: current.profileId,
        paymentId: current.paymentId,
        proxyId: current.proxyId,
        method: current.method,
        options: current.options
      },
      { isDemo: false }
    )
  }

  importTicketCode(code: string): Ticket {
    const normalized = code.trim()
    if (!normalized.startsWith('BT1.')) {
      throw new Error('That does not look like a Bingo ticket code.')
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(Buffer.from(normalized.slice(4), 'base64url').toString('utf8'))
    } catch {
      throw new Error('The ticket code is damaged or incomplete.')
    }
    const input = TicketInputSchema.parse(parsed)
    const snapshot = this.snapshot()
    // Ticket codes travel between devices. If a referenced local setup item is
    // absent on the receiving device, map it to that device's first ready
    // equivalent so importing remains useful without leaking local ids.
    const localProfile = snapshot.profiles.find((item) => item.id === input.profileId)
    const profile =
      (localProfile?.active ? localProfile : undefined) ??
      snapshot.profiles.find((item) => item.active && item.verified) ??
      snapshot.profiles.find((item) => item.active) ??
      snapshot.profiles[0]
    const payment =
      snapshot.payments.find((item) => item.id === input.paymentId) ??
      snapshot.payments.find((item) => item.isDefault) ??
      snapshot.payments[0]
    const proxy =
      snapshot.proxies.find((item) => item.id === input.proxyId) ??
      snapshot.proxies.find((item) => item.isSystem) ??
      snapshot.proxies[0]
    if (!profile || !payment || !proxy) {
      throw new Error('Add a profile, payment method and IP before importing ticket codes.')
    }
    return this.createTicket({
      ...input,
      profileId: profile.id,
      paymentId: payment.id,
      proxyId: proxy.id
    })
  }

  createProfile(input: ProfileInput): void {
    const validated = ProfileInputSchema.parse(input)
    this.mutate((draft) => {
      if (draft.profiles.some((profile) => profile.username.toLowerCase() === validated.username.toLowerCase())) {
        throw new Error('A profile with that username already exists.')
      }
      draft.profiles.push({
        ...validated,
        id: newId('profile'),
        verified: false,
        active: true,
        createdAt: this.now().toISOString(),
        isDemo: false
      })
    })
  }

  removeProfile(id: string): void {
    this.mutate((draft) => {
      const profile = draft.profiles.find((item) => item.id === id)
      if (!profile) throw new Error('That profile no longer exists.')
      if (draft.tickets.some((ticket) => ticket.profileId === id)) {
        throw new Error('That profile is used by a saved ticket. Edit or remove the ticket first.')
      }
      draft.profiles = draft.profiles.filter((item) => item.id !== id)
    })
  }

  verifyProfile(id: string): void {
    this.mutate((draft) => {
      const profile = draft.profiles.find((item) => item.id === id)
      if (!profile) throw new Error('That profile no longer exists.')
      profile.verified = true
      profile.active = true
    })
  }

  setProfileActive(id: string, active: boolean): void {
    this.mutate((draft) => {
      const profile = draft.profiles.find((item) => item.id === id)
      if (!profile) throw new Error('That profile no longer exists.')
      profile.active = active
    })
  }

  createPayment(input: PaymentInput): void {
    const validated = PaymentInputSchema.parse(input)
    this.mutate((draft) => {
      draft.payments.push({
        ...validated,
        id: newId('payment'),
        isDefault: draft.payments.length === 0,
        createdAt: this.now().toISOString(),
        isDemo: false
      })
    })
  }

  removePayment(id: string): void {
    this.mutate((draft) => {
      const payment = draft.payments.find((item) => item.id === id)
      if (!payment) throw new Error('That payment method no longer exists.')
      if (draft.tickets.some((ticket) => ticket.paymentId === id)) {
        throw new Error('That payment method is used by a saved ticket. Edit or remove the ticket first.')
      }
      draft.payments = draft.payments.filter((item) => item.id !== id)
      if (payment.isDefault && draft.payments[0]) draft.payments[0].isDefault = true
    })
  }

  setDefaultPayment(id: string): void {
    this.mutate((draft) => {
      if (!draft.payments.some((payment) => payment.id === id)) {
        throw new Error('That payment method no longer exists.')
      }
      draft.payments.forEach((payment) => {
        payment.isDefault = payment.id === id
      })
    })
  }

  createProxy(input: ProxyInput): void {
    const validated = ProxyInputSchema.parse(input)
    this.mutate((draft) => {
      draft.proxies.push({
        ...validated,
        id: newId('proxy'),
        lastCheckedAt: null,
        isDemo: false,
        createdAt: this.now().toISOString()
      })
    })
  }

  removeProxy(id: string): void {
    this.mutate((draft) => {
      const proxy = draft.proxies.find((item) => item.id === id)
      if (!proxy) throw new Error('That proxy no longer exists.')
      if (proxy.isSystem) throw new Error('Home IP is built in and cannot be removed.')
      if (draft.tickets.some((ticket) => ticket.proxyId === id)) {
        throw new Error('That proxy is used by a saved ticket. Edit or remove the ticket first.')
      }
      draft.proxies = draft.proxies.filter((item) => item.id !== id)
    })
  }

  markProxyChecked(id: string): ProxyRecord {
    let checked: ProxyRecord | undefined
    this.mutate((draft) => {
      const proxy = draft.proxies.find((item) => item.id === id)
      if (!proxy) throw new Error('That proxy no longer exists.')
      proxy.lastCheckedAt = this.now().toISOString()
      checked = proxy
    })
    if (!checked) throw new Error('That proxy no longer exists.')
    return structuredClone(checked)
  }

  checkToken(method: BookingMethodId): void {
    if (!BOOKING_METHOD_IDS.includes(method)) throw new Error('Unknown booking method.')
    this.mutate((draft) => {
      const existing = draft.tokens.find((token) => token.method === method)
      if (existing) {
        existing.status = 'ready'
        existing.lastCheckedAt = this.now().toISOString()
      } else {
        draft.tokens.push({ method, status: 'ready', lastCheckedAt: this.now().toISOString() })
      }
    })
  }

  checkAllTokens(): void {
    const timestamp = this.now().toISOString()
    this.mutate((draft) => {
      for (const method of BOOKING_METHOD_IDS) {
        const existing = draft.tokens.find((token) => token.method === method)
        if (existing) {
          existing.status = 'ready'
          existing.lastCheckedAt = timestamp
        } else {
          draft.tokens.push({ method, status: 'ready', lastCheckedAt: timestamp })
        }
      }
    })
  }

  updateSettings(patch: SettingsPatch): void {
    this.mutate((draft) => {
      draft.settings = { ...draft.settings, ...patch }
    })
  }

  removeHistory(id: string): void {
    this.mutate((draft) => {
      draft.history = draft.history.filter((item) => item.id !== id)
    })
  }

  clearHistory(): void {
    this.mutate((draft) => {
      draft.history = []
    })
  }

  addHistory(record: AppData['history'][number]): void {
    this.mutate((draft) => {
      draft.history.unshift(record)
    })
  }

  testProxy(id: string): ActionResult {
    const proxy = this.markProxyChecked(id)
    return {
      ok: true,
      message:
        proxy.protocol === 'DIRECT'
          ? 'Home IP is ready. No network connection was attempted.'
          : `Syntax accepted for ${proxy.host}:${proxy.port}. Offline check only — no network connection was attempted.`
    }
  }

  private emit(snapshot: AppData): AppData {
    this.onChanged(snapshot)
    return snapshot
  }

  private mutate(mutator: (draft: AppData) => void): AppData {
    return this.emit(this.store.mutate(mutator))
  }

  private assertJourneyDate(date: string): void {
    if (date < localDateString(this.now())) {
      throw new Error('Journey date cannot be in the past.')
    }
  }

  private assertReferences(draft: AppData, ticket: Pick<Ticket, 'profileId' | 'paymentId' | 'proxyId'>): void {
    if (!draft.profiles.some((profile) => profile.id === ticket.profileId)) {
      throw new Error('Choose a saved profile before saving this ticket.')
    }
    if (!draft.payments.some((payment) => payment.id === ticket.paymentId)) {
      throw new Error('Choose a saved payment method before saving this ticket.')
    }
    if (!draft.proxies.some((proxy) => proxy.id === ticket.proxyId)) {
      throw new Error('Choose a saved IP / proxy before saving this ticket.')
    }
  }
}
