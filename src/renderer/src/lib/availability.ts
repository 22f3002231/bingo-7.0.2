export interface AvailabilityPreview {
  status: 'AVAILABLE' | 'RAC' | 'WAITLIST'
  count: number
  detail: string
}

export function simulatedAvailability(input: {
  trainNumber: string
  date: string
  travelClass: string
  quota: string
}): AvailabilityPreview {
  const seed = [...`${input.trainNumber}${input.date}${input.travelClass}${input.quota}`].reduce(
    (total, character) => total + character.charCodeAt(0),
    0
  )
  const slot = seed % 3
  if (slot === 0) {
    const count = 18 + (seed % 61)
    return { status: 'AVAILABLE', count, detail: `${count} simulated berths` }
  }
  if (slot === 1) {
    const count = 2 + (seed % 12)
    return { status: 'RAC', count, detail: `${count} simulated RAC places` }
  }
  const count = 1 + (seed % 21)
  return { status: 'WAITLIST', count, detail: `WL ${count} · simulated queue position` }
}
