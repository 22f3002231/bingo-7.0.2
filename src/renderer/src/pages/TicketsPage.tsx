import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarDays,
  ClipboardCopy,
  Copy,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Ticket as TicketIcon,
  Trash2,
  Zap
} from 'lucide-react'
import { PageHeader } from '@renderer/components/PageHeader'
import { Button, IconButton } from '@renderer/components/ui/Button'
import { ConfirmDialog, Modal } from '@renderer/components/ui/Modal'
import { Badge } from '@renderer/components/ui/Badge'
import { EmptyState } from '@renderer/components/ui/EmptyState'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { formatDate, pluralize, toLocalIsoDate } from '@renderer/lib/format'
import { encodeTicketShareCode } from '@renderer/lib/ticketCode'
import { simulatedAvailability } from '@renderer/lib/availability'
import { usePageTitle } from '@renderer/hooks/usePageTitle'
import type { Ticket } from '@shared/schemas'

type SortKey = 'name' | 'from' | 'to' | 'train' | 'date' | 'quota' | 'travelClass'
type SortState = { key: SortKey; direction: 'asc' | 'desc' }
type ConfirmState =
  | { kind: 'deleteAll' }
  | { kind: 'deletePast'; ids: string[] }
  | { kind: 'deleteSelected'; ids: string[] }
  | { kind: 'deleteOne'; ticket: Ticket }
  | null

function sortValue(ticket: Ticket, key: SortKey): string {
  switch (key) {
    case 'name':
      return ticket.name.toLowerCase()
    case 'from':
      return ticket.from.code
    case 'to':
      return ticket.to.code
    case 'train':
      return ticket.train.number
    case 'date':
      return ticket.date
    case 'quota':
      return ticket.quota
    case 'travelClass':
      return ticket.travelClass
  }
}

interface SortHeaderProps {
  label: string
  sortKey: SortKey
  sort: SortState
  onSort: (key: SortKey) => void
}

function SortHeader({ label, sortKey, sort, onSort }: SortHeaderProps): React.JSX.Element {
  const active = sort.key === sortKey
  return (
    <button type="button" className="table-sort" onClick={() => onSort(sortKey)}>
      {label}
      {active ? (
        sort.direction === 'asc' ? (
          <ArrowUp size={12} aria-hidden="true" />
        ) : (
          <ArrowDown size={12} aria-hidden="true" />
        )
      ) : (
        <ArrowUpDown size={12} aria-hidden="true" />
      )}
    </button>
  )
}

export function TicketsPage(): React.JSX.Element {
  usePageTitle('Bingo · Tickets')
  const navigate = useNavigate()
  const tickets = useAppStore((state) => state.data?.tickets ?? [])
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [sort, setSort] = useState<SortState>({ key: 'date', direction: 'asc' })
  const [confirm, setConfirm] = useState<ConfirmState>(null)
  const [busy, setBusy] = useState(false)
  const [availabilityTicket, setAvailabilityTicket] = useState<Ticket | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [importCode, setImportCode] = useState('')
  const [importError, setImportError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return tickets
      .filter((ticket) => {
        if (!needle) return true
        return [
          ticket.name,
          ticket.from.code,
          ticket.from.name,
          ticket.to.code,
          ticket.to.name,
          ticket.train.number,
          ticket.train.name,
          ticket.travelClass,
          ticket.quota
        ]
          .join(' ')
          .toLowerCase()
          .includes(needle)
      })
      .sort((left, right) => {
        const comparison = sortValue(left, sort.key).localeCompare(sortValue(right, sort.key))
        return sort.direction === 'asc' ? comparison : -comparison
      })
  }, [search, sort, tickets])

  const allVisibleSelected = visible.length > 0 && visible.every((ticket) => selected.has(ticket.id))
  const selectedTickets = tickets.filter((ticket) => selected.has(ticket.id))
  const pastIds = tickets.filter((ticket) => ticket.date < toLocalIsoDate()).map((ticket) => ticket.id)

  const onSort = (key: SortKey): void => {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }))
  }

  const toggleSelected = (id: string): void => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = (): void => {
    setSelected((current) => {
      const next = new Set(current)
      if (allVisibleSelected) visible.forEach((ticket) => next.delete(ticket.id))
      else visible.forEach((ticket) => next.add(ticket.id))
      return next
    })
  }

  const launch = async (ids: string[]): Promise<void> => {
    if (ids.length === 0) return
    try {
      for (const id of ids) await window.bingo.windows.openBooking(id)
      notify(ids.length === 1 ? 'Booking window opened.' : `${pluralize(ids.length, 'booking window')} opened.`)
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  const duplicate = async (id: string): Promise<void> => {
    try {
      const copy = await window.bingo.tickets.duplicate(id)
      notify(`Duplicated as “${copy.name}”.`)
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  const copyCode = async (ticket: Ticket): Promise<void> => {
    try {
      await window.bingo.app.copyText(encodeTicketShareCode(ticket))
      notify(`Code copied for “${ticket.name}”.`)
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  const copyAll = async (): Promise<void> => {
    if (tickets.length === 0) return
    try {
      await window.bingo.app.copyText(tickets.map((ticket) => encodeTicketShareCode(ticket)).join('\n'))
      notify(`${pluralize(tickets.length, 'ticket code')} copied.`)
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  const importCodes = async (): Promise<void> => {
    const lines = importCode
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length === 0) {
      setImportError('Paste at least one BT1 ticket code.')
      return
    }
    setImporting(true)
    setImportError(null)
    let imported = 0
    try {
      for (const line of lines) {
        await window.bingo.tickets.importCode(line)
        imported += 1
      }
      setImportOpen(false)
      setImportCode('')
      notify(`${pluralize(imported, 'ticket')} imported.`)
    } catch (error) {
      setImportError(
        imported > 0
          ? `${pluralize(imported, 'ticket')} imported, then: ${errorMessage(error)}`
          : errorMessage(error)
      )
    } finally {
      setImporting(false)
    }
  }

  const performDelete = async (): Promise<void> => {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm.kind === 'deleteOne') {
        await window.bingo.tickets.remove(confirm.ticket.id)
        notify(`Deleted “${confirm.ticket.name}”.`)
      } else {
        const ids =
          confirm.kind === 'deleteAll'
            ? tickets.map((ticket) => ticket.id)
            : confirm.ids
        await window.bingo.tickets.removeMany(ids)
        notify(`${pluralize(ids.length, 'ticket')} deleted.`)
      }
      setSelected((current) => {
        const next = new Set(current)
        if (confirm.kind === 'deleteAll') next.clear()
        else if (confirm.kind === 'deleteOne') next.delete(confirm.ticket.id)
        else confirm.ids.forEach((id) => next.delete(id))
        return next
      })
      setConfirm(null)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page tickets-page">
      <PageHeader
        icon={TicketIcon}
        title="Tickets"
        actions={
          <>
            <div className="search-box page-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search tickets"
                placeholder="Search name, station, train…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('/history')}>
              <History size={15} />
              History
            </Button>
          </>
        }
      />

      <div className="tickets-table-wrap">
        {tickets.length === 0 ? (
          <div className="tickets-empty">
            <EmptyState
              icon={TicketIcon}
              title="No saved tickets yet"
              description="Click Book on the toolbar or create your first journey draft now."
              action={
                <Button onClick={() => navigate('/tickets/new')}>
                  <Plus size={16} />
                  Book a ticket
                </Button>
              }
            />
          </div>
        ) : visible.length === 0 ? (
          <div className="tickets-empty">
            <EmptyState
              icon={Search}
              title="No tickets match that search"
              description="Try a station code, train number or ticket name."
              action={
                <Button variant="secondary" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              }
            />
          </div>
        ) : (
          <table className="data-table tickets-table">
            <thead>
              <tr>
                <th className="col-check">
                  <input
                    type="checkbox"
                    aria-label="Select all tickets"
                    checked={allVisibleSelected}
                    onChange={toggleAll}
                  />
                </th>
                <th className="col-index">#</th>
                <th>
                  <SortHeader label="Ticket" sortKey="name" sort={sort} onSort={onSort} />
                </th>
                <th>
                  <SortHeader label="From" sortKey="from" sort={sort} onSort={onSort} />
                </th>
                <th>
                  <SortHeader label="To" sortKey="to" sort={sort} onSort={onSort} />
                </th>
                <th>
                  <SortHeader label="Train no" sortKey="train" sort={sort} onSort={onSort} />
                </th>
                <th>
                  <SortHeader label="Date" sortKey="date" sort={sort} onSort={onSort} />
                </th>
                <th>
                  <SortHeader label="Quota" sortKey="quota" sort={sort} onSort={onSort} />
                </th>
                <th>
                  <SortHeader label="Class" sortKey="travelClass" sort={sort} onSort={onSort} />
                </th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((ticket, index) => (
                <tr key={ticket.id} className={selected.has(ticket.id) ? 'is-selected' : undefined}>
                  <td className="col-check">
                    <input
                      type="checkbox"
                      aria-label={`Select ${ticket.name}`}
                      checked={selected.has(ticket.id)}
                      onChange={() => toggleSelected(ticket.id)}
                    />
                  </td>
                  <td className="col-index">{index + 1}</td>
                  <td>
                    <button
                      type="button"
                      className="ticket-name-link"
                      onClick={() => navigate(`/tickets/${ticket.id}/edit`)}
                    >
                      {ticket.name}
                    </button>
                    <span className="ticket-passenger-count">
                      {pluralize(ticket.passengers.length, 'passenger')}
                    </span>
                  </td>
                  <td>
                    <span className="station-code">{ticket.from.code}</span>
                  </td>
                  <td>
                    <span className="station-code">{ticket.to.code}</span>
                  </td>
                  <td>
                    <span className="train-number">{ticket.train.number}</span>
                    <span className="train-name">{ticket.train.name}</span>
                  </td>
                  <td>
                    <span className="date-cell">
                      <CalendarDays size={13} aria-hidden="true" />
                      {formatDate(ticket.date)}
                    </span>
                  </td>
                  <td>
                    <Badge tone="purple" className="quota-badge">
                      {ticket.quota}
                    </Badge>
                  </td>
                  <td>
                    <Badge tone="purple" className="class-badge">
                      {ticket.travelClass}
                    </Badge>
                  </td>
                  <td className="col-actions">
                    <div className="row-actions">
                      <Button size="sm" onClick={() => void launch([ticket.id])}>
                        <Zap size={14} fill="currentColor" />
                        Open
                      </Button>
                      <IconButton
                        size="sm"
                        label={`Simulated availability for ${ticket.name}`}
                        onClick={() => setAvailabilityTicket(ticket)}
                      >
                        <RefreshCw size={14} />
                      </IconButton>
                      <IconButton
                        size="sm"
                        label={`Edit ${ticket.name}`}
                        onClick={() => navigate(`/tickets/${ticket.id}/edit`)}
                      >
                        <Pencil size={14} />
                      </IconButton>
                      <IconButton
                        size="sm"
                        label={`Duplicate ${ticket.name}`}
                        onClick={() => void duplicate(ticket.id)}
                      >
                        <Copy size={14} />
                      </IconButton>
                      <IconButton
                        size="sm"
                        label={`Copy code for ${ticket.name}`}
                        onClick={() => void copyCode(ticket)}
                      >
                        <Share2 size={14} />
                      </IconButton>
                      <IconButton
                        size="sm"
                        tone="danger"
                        label={`Delete ${ticket.name}`}
                        onClick={() => setConfirm({ kind: 'deleteOne', ticket })}
                      >
                        <Trash2 size={14} />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <footer className="tickets-footer">
        <span className="ticket-count">{pluralize(visible.length, 'ticket')}</span>
        <Button variant="secondary" size="sm" onClick={() => void copyAll()} disabled={tickets.length === 0}>
          <ClipboardCopy size={15} />
          Copy all
        </Button>
        <Button variant="secondary" size="sm" onClick={() => { setImportError(null); setImportOpen(true) }}>
          <Plus size={15} />
          Import
        </Button>
        <div className="footer-spacer" />
        <Button
          size="sm"
          onClick={() => void launch(selectedTickets.length > 0 ? selectedTickets.map((ticket) => ticket.id) : tickets.map((ticket) => ticket.id))}
          disabled={tickets.length === 0}
        >
          <Zap size={15} fill="currentColor" />
          {selectedTickets.length > 0 ? `Launch selected (${selectedTickets.length})` : 'Launch all'}
        </Button>
        <Button
          variant="danger"
          size="sm"
          disabled={pastIds.length === 0}
          onClick={() => setConfirm({ kind: 'deletePast', ids: pastIds })}
        >
          <Trash2 size={15} />
          Delete past tickets
        </Button>
        <Button
          variant="danger"
          size="sm"
          disabled={tickets.length === 0}
          onClick={() => setConfirm({ kind: 'deleteAll' })}
        >
          <Trash2 size={15} />
          Delete all
        </Button>
      </footer>

      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm?.kind === 'deleteAll'
            ? 'Delete all saved tickets?'
            : confirm?.kind === 'deletePast'
              ? 'Delete past tickets?'
              : confirm?.kind === 'deleteOne'
                ? 'Delete this ticket?'
                : 'Delete selected tickets?'
        }
        message={
          confirm?.kind === 'deleteAll'
            ? `This removes all ${pluralize(tickets.length, 'saved ticket')} from this device. Booking history stays untouched.`
            : confirm?.kind === 'deletePast'
              ? `This removes ${pluralize(confirm.ids.length, 'ticket')} whose journey date has passed.`
              : confirm?.kind === 'deleteOne'
                ? `“${confirm.ticket.name}” will be removed from your saved tickets.`
                : `This removes ${pluralize(confirm?.ids.length ?? 0, 'selected ticket')}.`
        }
        confirmLabel="Delete"
        danger
        busy={busy}
        onConfirm={() => void performDelete()}
        onClose={() => { if (!busy) setConfirm(null) }}
      />

      <Modal
        open={importOpen}
        onClose={() => { if (!importing) setImportOpen(false) }}
        title="Import ticket codes"
        eyebrow="Tickets"
        size="md"
        footer={
          <>
            <button type="button" className="btn btn-secondary btn-md" onClick={() => setImportOpen(false)} disabled={importing}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary btn-md" onClick={() => void importCodes()} disabled={importing}>
              {importing ? 'Importing…' : 'Import tickets'}
            </button>
          </>
        }
      >
        <p className="modal-copy">
          Paste one <strong>BT1.</strong> code per line. Codes restore journey details and reuse the first matching local
          profile, payment method and IP if a referenced one is missing.
        </p>
        <label className="field-label" htmlFor="ticket-import-code">
          Ticket code(s)
        </label>
        <textarea
          id="ticket-import-code"
          className="control textarea code-input"
          rows={7}
          value={importCode}
          onChange={(event) => { setImportCode(event.target.value); if (importError) setImportError(null) }}
          placeholder="BT1.eyJ…"
          spellCheck={false}
        />
        {importError ? <div className="inline-error" role="alert">{importError}</div> : null}
      </Modal>

      <Modal
        open={availabilityTicket !== null}
        onClose={() => setAvailabilityTicket(null)}
        title="Simulated availability"
        eyebrow={availabilityTicket ? `${availabilityTicket.train.number} · ${availabilityTicket.travelClass} · ${availabilityTicket.quota}` : undefined}
        size="sm"
        footer={
          <button type="button" className="btn btn-primary btn-md" onClick={() => setAvailabilityTicket(null)}>
            Close
          </button>
        }
      >
        {availabilityTicket ? (
          <div className="availability-preview">
            <div className="availability-route">
              <strong>{availabilityTicket.from.code}</strong>
              <span>→</span>
              <strong>{availabilityTicket.to.code}</strong>
              <span className="availability-date">{formatDate(availabilityTicket.date)}</span>
            </div>
            <div className="availability-result">
              <span>
                {simulatedAvailability({
                  trainNumber: availabilityTicket.train.number,
                  date: availabilityTicket.date,
                  travelClass: availabilityTicket.travelClass,
                  quota: availabilityTicket.quota
                }).status}
              </span>
              <p>
                {simulatedAvailability({
                  trainNumber: availabilityTicket.train.number,
                  date: availabilityTicket.date,
                  travelClass: availabilityTicket.travelClass,
                  quota: availabilityTicket.quota
                }).detail}
              </p>
            </div>
            <p className="inline-note">Offline preview only. No real seat inventory was queried and this value is not a reservation.</p>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
