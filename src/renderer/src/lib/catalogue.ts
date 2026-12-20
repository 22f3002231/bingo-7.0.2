import stationsJson from '@assets/data/stations.json'
import trainsJson from '@assets/data/trains.json'
import type { ComboOption } from '@renderer/components/ui/SearchSelect'

interface StationRecord {
  code: string
  name: string
  district?: string
  state?: string
}

export const STATION_OPTIONS: ComboOption[] = (stationsJson as StationRecord[]).map((station) => ({
  key: station.code,
  label: `${station.code} — ${station.name}`,
  hint: [station.district, station.state].filter(Boolean).join(', '),
  search: `${station.code} ${station.name} ${station.district ?? ''} ${station.state ?? ''}`,
  payload: { name: station.name }
}))

export const TRAIN_OPTIONS: ComboOption[] = (trainsJson as string[]).map((entry) => {
  const separator = entry.indexOf(' - ')
  const number = separator >= 0 ? entry.slice(0, separator) : entry
  const name = separator >= 0 ? entry.slice(separator + 3) : entry
  return {
    key: number,
    label: `${number} — ${name}`,
    search: `${number} ${name}`,
    payload: { name }
  }
})

const stationByCode = new Map(STATION_OPTIONS.map((option) => [option.key, option]))
const trainByNumber = new Map(TRAIN_OPTIONS.map((option) => [option.key, option]))

export function stationOption(code: string, name?: string): ComboOption {
  const normalized = code.trim().toUpperCase()
  const known = stationByCode.get(normalized)
  if (known && (!name || known.payload?.name === name)) return known
  if (known) return known
  const displayName = name?.trim() || normalized
  return {
    key: normalized,
    label: `${normalized} — ${displayName}`,
    hint: 'Station',
    payload: { name: displayName }
  }
}

export function trainOption(number: string, name?: string): ComboOption {
  const normalized = number.trim()
  const known = trainByNumber.get(normalized)
  if (known && (!name || known.payload?.name === name)) return known
  if (known) return known
  const displayName = name?.trim() || 'Unlisted train'
  return {
    key: normalized,
    label: `${normalized} — ${displayName}`,
    hint: 'Custom train',
    payload: { name: displayName }
  }
}
