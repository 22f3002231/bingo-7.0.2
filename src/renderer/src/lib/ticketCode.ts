import type { Ticket } from '@shared/schemas'

/** Encode only portable ticket fields — never local ids, timestamps or flags. */
export function encodeTicketShareCode(ticket: Ticket): string {
  const payload = {
    name: ticket.name,
    from: ticket.from,
    to: ticket.to,
    date: ticket.date,
    train: ticket.train,
    travelClass: ticket.travelClass,
    quota: ticket.quota,
    passengers: ticket.passengers,
    mobile: ticket.mobile,
    profileId: ticket.profileId,
    paymentId: ticket.paymentId,
    proxyId: ticket.proxyId,
    method: ticket.method,
    options: ticket.options
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `BT1.${btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}`
}
