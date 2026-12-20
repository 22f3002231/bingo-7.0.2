import type { Quota, TravelClass } from '@shared/schemas'
import { addDaysIso, formatDate, toLocalIsoDate } from './format'

export interface TripStation {
  code: string
  name: string
}

export interface TripTrain {
  number: string
  name: string
}

export interface TripParserContext {
  stations: TripStation[]
  trains: TripTrain[]
  today?: string
}

export interface ParsedPassenger {
  name: string
  age: number
}

export interface ParsedTripDraft {
  from: TripStation | null
  to: TripStation | null
  date: string
  travelClass: TravelClass
  quota: Quota
  train: TripTrain | null
  passengers: ParsedPassenger[]
}

export interface TripParseResult {
  draft: ParsedTripDraft
  missing: string[]
  reply: string
}

export const TRIP_EXAMPLES = [
  'Book Delhi to Mumbai tomorrow on 12951, 3A Tatkal, Ravi 34',
  'Plan Chennai to Bengaluru on 12007, CC general, Ravi 31 and Meera 29',
  'From Howrah to New Delhi on 12301, 2A, Ravi 44'
] as const

const CITY_ALIASES: Record<string, string[]> = {
  delhi: ['NDLS', 'DLI', 'NZM'],
  'new delhi': ['NDLS'],
  mumbai: ['MMCT', 'CSMT', 'LTT'],
  bombay: ['MMCT', 'CSMT'],
  chennai: ['MAS', 'MS'],
  madras: ['MAS'],
  kolkata: ['HWH', 'SDAH', 'KOAA'],
  calcutta: ['HWH', 'SDAH'],
  howrah: ['HWH'],
  bengaluru: ['SBC', 'YPR', 'SMVB'],
  bangalore: ['SBC', 'YPR', 'SMVB'],
  hyderabad: ['SC', 'HYB', 'KCG'],
  pune: ['PUNE'],
  jaipur: ['JP'],
  lucknow: ['LKO', 'LJN'],
  patna: ['PNBE'],
  bhopal: ['BPL'],
  nagpur: ['NGP'],
  ahmedabad: ['ADI'],
  surat: ['ST'],
  kanpur: ['CNB'],
  varanasi: ['BSB'],
  prayagraj: ['PRYJ'],
  allahabad: ['PRYJ'],
  agra: ['AGC'],
  goa: ['MAO'],
  kochi: ['ERS'],
  cochin: ['ERS'],
  thiruvananthapuram: ['TVC'],
  trivandrum: ['TVC'],
  visakhapatnam: ['VSKP'],
  vijayawada: ['BZA'],
  guwahati: ['GHY'],
  ranchi: ['RNC'],
  raipur: ['R'],
  indore: ['INDB'],
  vadodara: ['BRC'],
  baroda: ['BRC']
}

const STOP_PREFIX = /^(?:please\s+)?(?:i\s+(?:want|need|would like)\s+(?:a\s+|an\s+)?(?:ticket|train|trip|journey)?\s*)?/i
const PLACE_PREFIX = /^.*\b(?:from|book|plan|create|make|ticket|travel|train|want|need)\s+/i
const NAME_STOPWORDS = new Set([
  'for',
  'with',
  'and',
  'passenger',
  'passengers',
  'named',
  'name',
  'age',
  'years',
  'yrs',
  'of',
  'is',
  'a',
  'an',
  'the',
  'on',
  'at',
  'in',
  'to',
  'from'
])

function cleanPlace(raw: string): string {
  let value = raw.trim().replace(STOP_PREFIX, '')
  value = value.replace(PLACE_PREFIX, '')
  value = value.replace(/\s+(?:on|for|in|by|via|at)\s*$/i, '')
  return value.replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').replace(/\s+/g, ' ')
}

function resolvePlace(raw: string, stations: TripStation[]): TripStation | null {
  const query = cleanPlace(raw)
  if (!query) return null
  const lower = query.toLowerCase()
  const upper = query.toUpperCase()

  const exactCode = stations.find((station) => station.code.toUpperCase() === upper)
  if (exactCode) return exactCode

  const aliasCodes = CITY_ALIASES[lower]
  if (aliasCodes) {
    for (const code of aliasCodes) {
      const match = stations.find((station) => station.code.toUpperCase() === code)
      if (match) return match
    }
  }

  const exactName = stations.find((station) => station.name.toLowerCase() === lower)
  if (exactName) return exactName

  const partial = stations
    .filter((station) => {
      const name = station.name.toLowerCase()
      return name.includes(lower) || lower.includes(name)
    })
    .sort((left, right) => left.name.length - right.name.length)
  return partial[0] ?? null
}

function extractRoute(message: string): { raw: string; left: string; right: string } | null {
  const suffix = String.raw`(?=\s+(?:on|for|in|by|via|at|tomorrow|today|next|this|with|departing|around|and)\b|\s*[,.;!?]|\s*$)`
  const fromPattern = new RegExp(
    String.raw`\bfrom\s+([A-Za-z][A-Za-z .'-]{1,36}?)\s+to\s+([A-Za-z][A-Za-z .'-]{1,36}?)${suffix}`,
    'i'
  )
  const directPattern = new RegExp(
    String.raw`\b([A-Za-z][A-Za-z .'-]{1,36}?)\s+to\s+([A-Za-z][A-Za-z .'-]{1,36}?)${suffix}`,
    'i'
  )
  const match = fromPattern.exec(message) ?? directPattern.exec(message)
  if (!match || !match[1] || !match[2]) return null
  return { raw: match[0], left: match[1], right: match[2] }
}

function validIsoDate(year: number, month: number, day: number): string | null {
  const candidate = new Date(year, month - 1, day)
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function extractDate(
  message: string,
  today: string
): { date: string; matched: string | null; assumed: boolean } {
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(message)
  if (iso) {
    const date = validIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))
    if (date) return { date, matched: iso[0], assumed: false }
  }

  const numeric = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/.exec(message)
  if (numeric) {
    const yearNumber = Number(numeric[3])
    const year = yearNumber < 100 ? 2000 + yearNumber : yearNumber
    const date = validIsoDate(year, Number(numeric[2]), Number(numeric[1]))
    if (date) return { date, matched: numeric[0], assumed: false }
  }

  const lower = message.toLowerCase()
  if (/\bday\s+after\s+tomorrow\b/.test(lower)) {
    return { date: addDaysIso(today, 2), matched: 'day after tomorrow', assumed: false }
  }
  if (/\btomorrow\b/.test(lower)) {
    return { date: addDaysIso(today, 1), matched: 'tomorrow', assumed: false }
  }
  if (/\btoday\b/.test(lower)) {
    return { date: today, matched: 'today', assumed: false }
  }
  return { date: addDaysIso(today, 1), matched: null, assumed: true }
}

function extractClass(message: string): { value: TravelClass; assumed: boolean } {
  const upper = message.toUpperCase()
  const direct = /\b(1A|2A|3A|SL|CC|EC|2S)\b/.exec(upper)
  if (direct?.[1]) return { value: direct[1] as TravelClass, assumed: false }
  if (/\bsleeper\b/i.test(message)) return { value: 'SL', assumed: false }
  if (/\b(?:ac\s*)?first\s+class\b/i.test(message)) return { value: '1A', assumed: false }
  if (/\b(?:ac\s*)?2\s*tier\b/i.test(message)) return { value: '2A', assumed: false }
  if (/\b(?:ac\s*)?3\s*tier\b/i.test(message)) return { value: '3A', assumed: false }
  return { value: '3A', assumed: true }
}

function extractQuota(message: string): { value: Quota; assumed: boolean } {
  if (/\bpremium\s+tatkal\b/i.test(message)) return { value: 'PT', assumed: false }
  if (/\btatkal\b/i.test(message)) return { value: 'TQ', assumed: false }
  if (/\blad(?:y|ies)(?:'s)?\b|\bladies\s+quota\b/i.test(message)) return { value: 'LD', assumed: false }
  if (/\b(?:senior\s+citizen|lower\s+berth)\b/i.test(message)) return { value: 'SS', assumed: false }
  if (/\bgeneral\b|\bgn\b/i.test(message)) return { value: 'GN', assumed: false }
  return { value: 'GN', assumed: true }
}

function extractTrain(message: string, trains: TripTrain[]): TripTrain | null {
  const numbers = message.match(/\b\d{4,5}\b/g) ?? []
  for (const number of numbers) {
    const match = trains.find((train) => train.number === number)
    if (match) return match
  }
  const lower = message.toLowerCase()
  const named = trains
    .filter((train) => train.name.length >= 4 && lower.includes(train.name.toLowerCase()))
    .sort((left, right) => right.name.length - left.name.length)
  return named[0] ?? null
}

function extractPassengers(message: string): ParsedPassenger[] {
  const passengers: ParsedPassenger[] = []
  const pattern = /\b([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,2})\s+(\d{1,3})\b/g
  let match = pattern.exec(message)
  while (match) {
    const rawName = match[1] ?? ''
    const age = Number(match[2])
    const words = rawName.split(/\s+/).filter((word) => !NAME_STOPWORDS.has(word.toLowerCase()))
    const name = words.join(' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '')
    if (name.length >= 2 && age >= 1 && age <= 120 && !/\d/.test(name)) {
      passengers.push({ name, age })
      if (passengers.length >= 4) break
    }
    match = pattern.exec(message)
  }
  return passengers
}

/**
 * Deterministic, local English parser for the PNR AI page. It is not an LLM and
 * never makes a network request. `context` is plain data so the parser is easy
 * to unit test with a handful of stations and trains.
 */
export function parseTripMessage(message: string, context: TripParserContext): TripParseResult {
  const raw = message.trim()
  const today = context.today ?? toLocalIsoDate()
  const route = extractRoute(raw)
  const from = route ? resolvePlace(route.left, context.stations) : null
  const to = route ? resolvePlace(route.right, context.stations) : null
  const dateInfo = extractDate(raw, today)
  const classInfo = extractClass(raw)
  const quotaInfo = extractQuota(raw)
  const train = extractTrain(raw, context.trains)

  // Strip structured tokens before looking for "<name> <age>" pairs.
  let working = raw
  if (route) working = working.replace(route.raw, ' ')
  if (dateInfo.matched) working = working.replace(new RegExp(dateInfo.matched.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ')
  if (train) working = working.replace(new RegExp(`\\b${train.number}\\b`, 'g'), ' ')
  working = working
    .replace(/\b(?:1A|2A|3A|SL|CC|EC|2S)\b/gi, ' ')
    .replace(/\b(?:premium\s+tatkal|tatkal(?:\s+quota)?|general(?:\s+quota)?|ladies(?:\s+quota)?|senior\s+citizen|lower\s+berth)\b/gi, ' ')
    .replace(/\b(?:book|plan|ticket|train|journey|please|for|with|on|at|in|to|from)\b/gi, ' ')
  const passengers = extractPassengers(working)

  const missing: string[] = []
  if (!from) missing.push('origin station')
  if (!to) missing.push('destination station')
  if (!train) missing.push('train number or name')
  if (passengers.length === 0) missing.push('passenger name and age')

  const draft: ParsedTripDraft = {
    from,
    to,
    date: dateInfo.date,
    travelClass: classInfo.value,
    quota: quotaInfo.value,
    train,
    passengers
  }

  if (raw.length === 0) {
    return {
      draft,
      missing,
      reply: 'Tell me your route, train, class/quota and passenger. For example: “Delhi to Mumbai tomorrow on 12951, 3A Tatkal, Ravi 34”.'
    }
  }

  const hasAnything = Boolean(from || to || train || passengers.length > 0)
  if (!hasAnything) {
    return {
      draft,
      missing,
      reply:
        'I am a local trip-draft parser, not a live AI service. I can only turn a journey description into form fields. Try: “Delhi to Mumbai tomorrow on 12951, 3A Tatkal, Ravi 34”.'
    }
  }

  const notes: string[] = []
  if (dateInfo.assumed) notes.push('I assumed tomorrow’s date.')
  if (classInfo.assumed) notes.push('I assumed 3A.')
  if (quotaInfo.assumed) notes.push('I assumed General quota.')

  if (missing.length > 0) {
    return {
      draft,
      missing,
      reply: `I found part of a draft${from && to ? ` for ${from.code} → ${to.code}` : ''}. Still needed in your message: ${missing.join(
        ', '
      )}. ${notes.join(' ')}`.trim()
    }
  }

  return {
    draft,
    missing,
    reply: `Draft ready: ${from?.code} → ${to?.code} on ${formatDate(dateInfo.date, true)} · ${train?.number} ${train?.name} · ${
      classInfo.value
    } / ${quotaInfo.value} · ${passengers.map((passenger) => `${passenger.name} (${passenger.age})`).join(', ')}. ${
      notes.join(' ')
    } Review the preview and continue to the booking form.`.replace(/\s+/g, ' ').trim()
  }
}
