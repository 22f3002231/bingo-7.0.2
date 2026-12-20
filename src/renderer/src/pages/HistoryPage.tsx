import { useMemo, useState } from 'react'
import {
  CalendarCheck2,
  History as HistoryIcon,
  RefreshCw,
  SearchX,
  Trash2
} from 'lucide-react'
import type { HistoryRecord } from '@shared/schemas'
import { PageHeader } from '@renderer/components/PageHeader'
import { Badge } from '@renderer/components/ui/Badge'
import { Button, IconButton } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/Modal'
import { EmptyState } from '@renderer/components/ui/EmptyState'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { formatDate, formatDateTime, formatInr, pluralize, toLocalIsoDate } from '@renderer/lib/format'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

type FilterId = 'all' | 'upcoming' | 'past' | 'today' | 'last7' | 'last30' | 'month'
type ConfirmState = { kind: 'one'; record: HistoryRecord } | { kind: 'all' } | null

const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming Journey' },
  { id: 'past', label: 'Past Journey' },
  { id: 'today', label: 'Today' },
  { id: 'last7', label: 'Last 7 days' },
  { id: 'last30', label: 'Last 30 days' },
  { id: 'month', label: 'This month' }
]

function matchesFilter(record: HistoryRecord, filter: FilterId, now = new Date()): boolean {
  const today = toLocalIsoDate(now)
  if (filter === 'all') return true
  if (filter === 'upcoming') return record.journeyDate >= today
  if (filter === 'past') return record.journeyDate < today
  if (filter === 'today') return record.journeyDate === today
  const booked = new Date(record.bookedAt)
  const delta = now.getTime() - booked.getTime()
  if (filter === 'last7') return delta >= 0 && delta <= 7 * 24 * 60 * 60 * 1000
  if (filter === 'last30') return delta >= 0 && delta <= 30 * 24 * 60 * 60 * 1000
  return booked.getFullYear() === now.getFullYear() && booked.getMonth() === now.getMonth()
}

export function HistoryPage(): React.JSX.Element {
  usePageTitle('Bingo · Booking history')
  const history = useAppStore((state) => state.data?.history ?? [])
  const setData = useAppStore((state) => state.setData)
  const [filter, setFilter] = useState<FilterId>('all')
  const [confirm, setConfirm] = useState<ConfirmState>(null)
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const sorted = useMemo(
    () => [...history].sort((left, right) => right.bookedAt.localeCompare(left.bookedAt)),
    [history]
  )
  const counts = useMemo(() => {
    const result = {} as Record<FilterId, number>
    for (const item of FILTERS) {
      result[item.id] = sorted.filter((record) => matchesFilter(record, item.id)).length
    }
    return result
  }, [sorted])
  const visible = sorted.filter((record) => matchesFilter(record, filter))

  const refresh = async (): Promise<void> => {
    setRefreshing(true)
    try {
      setData(await window.bingo.data.snapshot())
      notify('History refreshed from local workspace.', 'info')
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setRefreshing(false)
    }
  }

  const remove = async (): Promise<void> => {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm.kind === 'one') {
        await window.bingo.history.remove(confirm.record.id)
        notify(`Removed history entry ${confirm.record.pnr}.`)
      } else {
        await window.bingo.history.clear()
        notify('Cleared booking history.')
      }
      setConfirm(null)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page history-page">
      <PageHeader
        icon={HistoryIcon}
        title="Booking History"
        actions={
          <>
            <Badge tone="purple">{pluralize(history.length, 'entry', 'entries')}</Badge>
            <Button variant="secondary" size="sm" onClick={() => void refresh()} loading={refreshing}>
              <RefreshCw size={14} />
              Refresh
            </Button>
          </>
        }
      />

      <div className="history-filterbar" role="group" aria-label="Filter booking history">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`filter-chip${filter === item.id ? ' is-active' : ''}`}
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            <span>{item.label}</span>
            <span className="filter-count">{counts[item.id]}</span>
          </button>
        ))}
      </div>

      <div className="history-table-wrap">
        {history.length === 0 ? (
          <EmptyState
            icon={CalendarCheck2}
            title="No booking history yet"
            description="Completed offline simulations appear here once a DEMO PNR is generated."
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No entries in this filter"
            description="Try another date range, or choose All to see every simulated booking."
            action={<Button variant="secondary" onClick={() => setFilter('all')}>Show all entries</Button>}
          />
        ) : (
          <table className="data-table history-table">
            <thead>
              <tr>
                <th className="col-index">#</th>
                <th>PNR</th>
                <th>Ticket</th>
                <th>Train</th>
                <th>Route</th>
                <th>Class</th>
                <th>Journey date</th>
                <th>Gateway</th>
                <th>Amount</th>
                <th>Booked</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((record, index) => (
                <tr key={record.id}>
                  <td className="col-index">{index + 1}</td>
                  <td><span className="pnr-code">{record.pnr}</span></td>
                  <td>
                    <strong>{record.ticketName}</strong>
                    <span className="cell-sub">{pluralize(record.passengerCount, 'passenger')}</span>
                  </td>
                  <td>
                    <span className="train-number">{record.train.number}</span>
                    <span className="train-name">{record.train.name}</span>
                  </td>
                  <td><span className="route-cell">{record.from.code} → {record.to.code}</span></td>
                  <td><Badge tone="purple">{record.travelClass}</Badge></td>
                  <td>{formatDate(record.journeyDate, true)}</td>
                  <td>{record.gateway}</td>
                  <td><strong>{formatInr(record.amount)}</strong></td>
                  <td>{formatDateTime(record.bookedAt)}</td>
                  <td className="col-actions">
                    <IconButton
                      size="sm"
                      tone="danger"
                      label={`Delete history entry ${record.pnr}`}
                      onClick={() => setConfirm({ kind: 'one', record })}
                    >
                      <Trash2 size={15} />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <footer className="history-footer">
        <span>{pluralize(visible.length, 'entry', 'entries')} shown</span>
        <span className="history-footer-note">All PNRs are synthetic DEMO references · not valid for travel</span>
        <Button variant="danger" size="sm" disabled={history.length === 0} onClick={() => setConfirm({ kind: 'all' })}>
          <Trash2 size={15} />
          Clear all
        </Button>
      </footer>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.kind === 'all' ? 'Clear all booking history?' : 'Delete this history entry?'}
        message={
          confirm?.kind === 'all'
            ? `This removes ${pluralize(history.length, 'history entry', 'history entries')} from this device. Saved tickets are not affected.`
            : confirm
              ? `${confirm.record.pnr} · ${confirm.record.ticketName} will be removed from history.`
              : ''
        }
        confirmLabel="Delete"
        danger
        busy={busy}
        onConfirm={() => void remove()}
        onClose={() => { if (!busy) setConfirm(null) }}
      />
    </div>
  )
}
