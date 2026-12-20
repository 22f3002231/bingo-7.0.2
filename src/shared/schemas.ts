import { z } from 'zod'
import {
  BERTH_PREFERENCES,
  BOOKING_METHOD_IDS,
  FOOD_PREFERENCES,
  GATEWAYS,
  GENDERS,
  PAYMENT_KINDS,
  PROXY_PROTOCOLS,
  QUOTA_CODES,
  TRAVEL_CLASS_CODES
} from './constants'

const isoDateRegex = /^(\d{4})-(\d{2})-(\d{2})$/

export const IsoDateSchema = z
  .string()
  .regex(isoDateRegex, 'Use a YYYY-MM-DD date')
  .refine((value) => {
    const match = isoDateRegex.exec(value)
    if (!match) return false
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    const date = new Date(Date.UTC(year, month - 1, day))
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    )
  }, 'Use a real calendar date')

export const IsoDateTimeSchema = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid timestamp')

export const TrainRefSchema = z.object({
  number: z.string().trim().regex(/^\d{4,5}$/, 'Train number must have 4 or 5 digits'),
  name: z.string().trim().min(2, 'Train name is required').max(90)
})

export const StationRefSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,6}$/, 'Use a station code like NDLS'),
  name: z.string().trim().min(2, 'Station name is required').max(80)
})

export const PassengerSchema = z.object({
  name: z.string().trim().min(2, 'Passenger name is required').max(60),
  age: z.number().int().min(1, 'Age must be at least 1').max(120, 'Age must be 120 or below'),
  gender: z.enum(GENDERS),
  berthPreference: z.enum(BERTH_PREFERENCES),
  foodPreference: z.enum(FOOD_PREFERENCES)
})

export const TicketOptionsSchema = z.object({
  autoUpgrade: z.boolean(),
  fillCaptchaManually: z.boolean(),
  travelInsurance: z.boolean(),
  food: z.boolean(),
  bookOnlyConfirmed: z.boolean(),
  maxFare: z.number().int().min(0).max(100000).nullable()
})

const TicketFields = z.object({
  name: z.string().trim().min(2, 'Ticket name needs at least 2 characters').max(50, 'Ticket name is too long'),
  from: StationRefSchema,
  to: StationRefSchema,
  date: IsoDateSchema,
  train: TrainRefSchema,
  travelClass: z.enum(TRAVEL_CLASS_CODES),
  quota: z.enum(QUOTA_CODES),
  passengers: z.array(PassengerSchema).min(1, 'Add at least one passenger').max(4, 'Maximum 4 passengers'),
  mobile: z.union([z.literal(''), z.string().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number')]),
  profileId: z.string().min(1, 'Choose a profile'),
  paymentId: z.string().min(1, 'Choose a payment method'),
  proxyId: z.string().min(1, 'Choose an IP / proxy'),
  method: z.enum(BOOKING_METHOD_IDS),
  options: TicketOptionsSchema
})

function refineJourney(
  value: { from: { code: string }; to: { code: string }; passengers: { name: string }[] },
  ctx: z.RefinementCtx
): void {
  if (value.from.code.toUpperCase() === value.to.code.toUpperCase()) {
    ctx.addIssue({ code: 'custom', path: ['to'], message: 'Destination must differ from origin' })
  }
  const names = new Set<string>()
  value.passengers.forEach((passenger, index) => {
    const key = passenger.name.toLocaleLowerCase()
    if (names.has(key)) {
      ctx.addIssue({ code: 'custom', path: ['passengers', index, 'name'], message: 'Passenger names must differ' })
    }
    names.add(key)
  })
}

export const TicketInputSchema = TicketFields.superRefine(refineJourney)

export const TicketSchema = TicketFields.extend({
  id: z.string().min(1),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
  isDemo: z.boolean().optional()
}).superRefine(refineJourney)

export const ProfileInputSchema = z.object({
  name: z.string().trim().min(2, 'Profile name is required').max(50),
  username: z
    .string()
    .trim()
    .min(3, 'Username needs at least 3 characters')
    .max(32)
    .regex(/^[A-Za-z0-9_.-]+$/, 'Use letters, numbers, dot, dash or underscore only')
})

export const ProfileSchema = ProfileInputSchema.extend({
  id: z.string().min(1),
  verified: z.boolean(),
  active: z.boolean(),
  createdAt: IsoDateTimeSchema,
  isDemo: z.boolean().optional()
})

export const PaymentInputSchema = z
  .object({
    label: z.string().trim().min(2, 'Label is required').max(40),
    kind: z.enum(PAYMENT_KINDS),
    gateway: z.enum(GATEWAYS),
    identifier: z.string().trim().min(3, 'Identifier is required').max(80).regex(/^\S+$/, 'No spaces in identifier')
  })
  .superRefine((value, ctx) => {
    if (value.kind === 'UPI' && !/^[^\s@]+@[^\s@]+$/.test(value.identifier)) {
      ctx.addIssue({ code: 'custom', path: ['identifier'], message: 'A UPI handle looks like name@bank' })
    }
  })

export const PaymentSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  kind: z.enum(PAYMENT_KINDS),
  gateway: z.enum(GATEWAYS),
  identifier: z.string().min(1),
  isDefault: z.boolean(),
  createdAt: IsoDateTimeSchema,
  isDemo: z.boolean().optional()
})

export const ProxyInputSchema = z
  .object({
    label: z.string().trim().min(2, 'Label is required').max(40),
    protocol: z.enum(PROXY_PROTOCOLS).exclude(['DIRECT']),
    host: z
      .string()
      .trim()
      .min(3, 'Host is required')
      .max(120)
      .regex(/^[A-Za-z0-9.-]+$/, 'Use a hostname or IPv4 address, without a scheme'),
    port: z.number().int().min(1).max(65535)
  })
  .strict()

export const ProxySchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  protocol: z.enum(PROXY_PROTOCOLS),
  host: z.string(),
  port: z.number().int().min(0).max(65535),
  isSystem: z.boolean().optional(),
  createdAt: IsoDateTimeSchema,
  lastCheckedAt: IsoDateTimeSchema.nullable().optional(),
  isDemo: z.boolean().optional()
})

export const TokenStateSchema = z.object({
  method: z.enum(BOOKING_METHOD_IDS),
  status: z.enum(['ready', 'unchecked']),
  lastCheckedAt: IsoDateTimeSchema.nullable()
})

export const SettingsSchema = z.object({
  fastMode: z.boolean(),
  premiumPreview: z.boolean(),
  acknowledgedNewsIds: z.array(z.string())
})

export const HistoryRecordSchema = z.object({
  id: z.string().min(1),
  ticketId: z.string().min(1),
  ticketName: z.string().min(1),
  pnr: z.string().regex(/^DEMO[A-Z0-9]{6}$/, 'Only synthetic DEMO PNRs are produced'),
  simulated: z.literal(true),
  from: StationRefSchema,
  to: StationRefSchema,
  train: TrainRefSchema,
  travelClass: z.enum(TRAVEL_CLASS_CODES),
  quota: z.enum(QUOTA_CODES),
  journeyDate: IsoDateSchema,
  passengerNames: z.array(z.string()).min(1).max(4),
  passengerCount: z.number().int().min(1).max(4),
  method: z.enum(BOOKING_METHOD_IDS),
  gateway: z.string().min(1),
  amount: z.number().int().min(1),
  bookedAt: IsoDateTimeSchema
})

export const AppDataSchema = z.object({
  schemaVersion: z.literal(1),
  tickets: z.array(TicketSchema),
  profiles: z.array(ProfileSchema),
  payments: z.array(PaymentSchema),
  proxies: z.array(ProxySchema),
  history: z.array(HistoryRecordSchema),
  tokens: z.array(TokenStateSchema),
  settings: SettingsSchema
})

export const SettingsPatchSchema = SettingsSchema.partial().strict()

export type TrainRef = z.infer<typeof TrainRefSchema>
export type StationRef = z.infer<typeof StationRefSchema>
export type Passenger = z.infer<typeof PassengerSchema>
export type TicketOptions = z.infer<typeof TicketOptionsSchema>
export type TicketInput = z.infer<typeof TicketFields>
export type Ticket = z.infer<typeof TicketSchema>
export type ProfileInput = z.infer<typeof ProfileInputSchema>
export type Profile = z.infer<typeof ProfileSchema>
export type PaymentInput = z.infer<typeof PaymentInputSchema>
export type Payment = z.infer<typeof PaymentSchema>
export type ProxyInput = z.infer<typeof ProxyInputSchema>
export type ProxyRecord = z.infer<typeof ProxySchema>
export type TokenState = z.infer<typeof TokenStateSchema>
export type Settings = z.infer<typeof SettingsSchema>
export type SettingsPatch = z.infer<typeof SettingsPatchSchema>
export type HistoryRecord = z.infer<typeof HistoryRecordSchema>
export type AppData = z.infer<typeof AppDataSchema>
export type TravelClass = (typeof TRAVEL_CLASS_CODES)[number]
export type Quota = (typeof QUOTA_CODES)[number]
export type BookingMethodId = (typeof BOOKING_METHOD_IDS)[number]
export type Gateway = (typeof GATEWAYS)[number]
export type PaymentKind = (typeof PAYMENT_KINDS)[number]
export type ProxyProtocol = (typeof PROXY_PROTOCOLS)[number]
export type Gender = (typeof GENDERS)[number]

export type BookingPhase =
  | 'idle'
  | 'searching'
  | 'fare_ready'
  | 'captcha'
  | 'payment'
  | 'processing'
  | 'booked'
  | 'cancelled'
  | 'failed'

export interface FareBreakdown {
  basePerPassenger: number
  passengerCount: number
  total: number
  currency: 'INR'
}

export interface BookingSession {
  ticketId: string
  phase: BookingPhase
  method: BookingMethodId | null
  message: string
  fare: FareBreakdown | null
  error: string | null
  pnr: string | null
  historyId: string | null
  startedAt: string | null
  updatedAt: string
}

export interface AppInfo {
  name: string
  version: string
  electron: string
  chrome: string
  node: string
  platform: string
  userDataPath: string
  isPackaged: boolean
  storeRecovered?: boolean
  corruptBackupPath?: string | null
}

export interface TransferResult {
  canceled: boolean
  filePath?: string
  counts?: Record<string, number>
  message?: string
}

export interface ActionResult {
  ok: boolean
  message?: string
}

export interface BookingActionResponse {
  ok: boolean
  message?: string
  session?: BookingSession
}
