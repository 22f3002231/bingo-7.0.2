import { useState, type FormEvent } from 'react'
import {
  CreditCard,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  WalletCards
} from 'lucide-react'
import {
  GATEWAYS,
  GATEWAY_LABELS,
  PAYMENT_KINDS,
  PAYMENT_KIND_LABELS
} from '@shared/constants'
import { PaymentInputSchema } from '@shared/schemas'
import type { Gateway, Payment, PaymentInput, PaymentKind } from '@shared/schemas'
import { PageHeader } from '@renderer/components/PageHeader'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { Badge } from '@renderer/components/ui/Badge'
import { Button, IconButton } from '@renderer/components/ui/Button'
import { ConfirmDialog } from '@renderer/components/ui/Modal'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { pluralize } from '@renderer/lib/format'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

interface PaymentForm {
  label: string
  kind: PaymentKind
  gateway: Gateway
  identifier: string
}

const EMPTY_FORM: PaymentForm = {
  label: '',
  kind: 'UPI',
  gateway: 'DEVLAB_UPI',
  identifier: ''
}

const DEFAULT_GATEWAY: Record<PaymentKind, Gateway> = {
  UPI: 'DEVLAB_UPI',
  NETBANKING: 'DEMO_NETBANKING',
  WALLET: 'DEMO_WALLET'
}

export function PaymentsPage(): React.JSX.Element {
  usePageTitle('Bingo · Payment methods')
  const payments = useAppStore((state) => state.data?.payments ?? [])
  const tickets = useAppStore((state) => state.data?.tickets ?? [])
  const [form, setForm] = useState<PaymentForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<Payment | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [defaultBusyId, setDefaultBusyId] = useState<string | null>(null)

  const update = <K extends keyof PaymentForm>(key: K, value: PaymentForm[K]): void => {
    setForm((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => ({ ...previous, [key]: '' }))
    if (formError) setFormError(null)
  }

  const changeKind = (kind: PaymentKind): void => {
    setForm((previous) => ({
      ...previous,
      kind,
      gateway: previous.kind === kind ? previous.gateway : DEFAULT_GATEWAY[kind]
    }))
    setErrors({})
    if (formError) setFormError(null)
  }

  const addPayment = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    const parsed = PaymentInputSchema.safeParse({
      label: form.label.trim(),
      kind: form.kind,
      gateway: form.gateway,
      identifier: form.identifier.trim()
    })
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        if (!next[key]) next[key] = issue.message
      }
      setErrors(next)
      setFormError('Check the payment label details.')
      return
    }
    setAdding(true)
    try {
      await window.bingo.payments.create(parsed.data as PaymentInput)
      notify(`Added demo payment method “${parsed.data.label}”.`)
      setForm((previous) => ({ ...EMPTY_FORM, kind: previous.kind, gateway: DEFAULT_GATEWAY[previous.kind] }))
      setErrors({})
      setFormError(null)
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setAdding(false)
    }
  }

  const makeDefault = async (payment: Payment): Promise<void> => {
    if (payment.isDefault) return
    setDefaultBusyId(payment.id)
    try {
      await window.bingo.payments.setDefault(payment.id)
      notify(`“${payment.label}” is now the default demo payment method.`)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setDefaultBusyId(null)
    }
  }

  const removePayment = async (): Promise<void> => {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await window.bingo.payments.remove(deleting.id)
      notify(`Removed demo payment method “${deleting.label}”.`)
      setDeleting(null)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="page payments-page">
      <PageHeader
        icon={CreditCard}
        title="Payment Methods"
        actions={<Badge tone="purple">{pluralize(payments.length, 'method')}</Badge>}
      />

      <div className="page-scroll">
        <div className="privacy-strip">
          <ShieldCheck size={17} aria-hidden="true" />
          <div>
            <strong>Demo payment labels only.</strong>
            <span>
              Never enter a real card number, UPI PIN, CVV, password or OTP here. This rewrite stores a label, a demo
              gateway and a harmless identifier so the practice booking dialog has something to select. No payment
              network is contacted.
            </span>
          </div>
        </div>

        <div className="live-disabled-strip">
          <span><ShieldCheck size={14} aria-hidden="true" /> Live payment adapter (disabled):</span>
          <IntegrationActionButton actionKey="payments.freecharge.register">Freecharge</IntegrationActionButton>
          <IntegrationActionButton actionKey="payments.freecharge.otp">Freecharge OTP</IntegrationActionButton>
          <IntegrationActionButton actionKey="payments.bank.link">Link bank</IntegrationActionButton>
          <IntegrationActionButton actionKey="payments.gateway.charge">Charge gateway</IntegrationActionButton>
          <IntegrationActionButton actionKey="payments.refund.request">Request refund</IntegrationActionButton>
        </div>

        <form className="entry-card payment-entry-card" onSubmit={(event) => void addPayment(event)} noValidate>
          <div className="entry-fields payment-entry-fields">
            <div className={`field${errors.label ? ' has-error' : ''}`}>
              <label className="field-label" htmlFor="payment-label">LABEL</label>
              <input
                id="payment-label"
                className="control"
                placeholder="e.g. Demo UPI"
                value={form.label}
                onChange={(event) => update('label', event.target.value)}
                maxLength={40}
                autoComplete="off"
              />
              {errors.label ? <span className="field-error">{errors.label}</span> : null}
            </div>
            <div className="field">
              <label className="field-label" htmlFor="payment-kind">TYPE</label>
              <select
                id="payment-kind"
                className="control"
                value={form.kind}
                onChange={(event) => changeKind(event.target.value as PaymentKind)}
              >
                {PAYMENT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>{PAYMENT_KIND_LABELS[kind]}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="payment-gateway">DEMO GATEWAY</label>
              <select
                id="payment-gateway"
                className="control"
                value={form.gateway}
                onChange={(event) => update('gateway', event.target.value as Gateway)}
              >
                {GATEWAYS.map((gateway) => (
                  <option key={gateway} value={gateway}>{GATEWAY_LABELS[gateway]} · {gateway}</option>
                ))}
              </select>
            </div>
            <div className={`field${errors.identifier ? ' has-error' : ''}`}>
              <label className="field-label" htmlFor="payment-identifier">DEMO IDENTIFIER</label>
              <input
                id="payment-identifier"
                className="control"
                placeholder="demo@invalid"
                value={form.identifier}
                onChange={(event) => update('identifier', event.target.value)}
                autoComplete="off"
                spellCheck={false}
                maxLength={80}
              />
              {errors.identifier ? <span className="field-error">{errors.identifier}</span> : null}
            </div>
            <Button type="submit" loading={adding} disabled={adding}>
              <Plus size={16} />
              Add payment
            </Button>
          </div>
          <div className="entry-card-foot">
            <span><WalletCards size={13} aria-hidden="true" /> A UPI-style label needs an @, for example demo@invalid.</span>
            {formError ? <span className="inline-error" role="alert">{formError}</span> : null}
          </div>
        </form>

        <div className="list-heading">
          <div>
            <h2>All Methods</h2>
            <Badge tone="purple">{payments.length}</Badge>
          </div>
          <span>{pluralize(tickets.length, 'saved ticket')} reference these methods</span>
        </div>

        <div className="table-shell">
          <table className="data-table management-table">
            <thead>
              <tr>
                <th className="col-index">#</th>
                <th>Type</th>
                <th>Label</th>
                <th>Gateway</th>
                <th>Identifier</th>
                <th>Default</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7}><div className="table-empty">No payment methods yet. Add one above to begin.</div></td>
                </tr>
              ) : (
                payments.map((payment, index) => (
                  <tr key={payment.id}>
                    <td className="col-index">{index + 1}</td>
                    <td>
                      <Badge tone={payment.kind === 'UPI' ? 'pink' : payment.kind === 'WALLET' ? 'teal' : 'purple'}>
                        {PAYMENT_KIND_LABELS[payment.kind]}
                      </Badge>
                    </td>
                    <td><strong>{payment.label}</strong></td>
                    <td className="mono-cell">{payment.gateway}</td>
                    <td className="mono-cell">{payment.identifier}</td>
                    <td>
                      {payment.isDefault ? (
                        <Badge tone="green"><Star size={11} fill="currentColor" aria-hidden="true" /> Default</Badge>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={defaultBusyId === payment.id}
                          onClick={() => void makeDefault(payment)}
                        >
                          <Star size={14} />
                          Make default
                        </Button>
                      )}
                    </td>
                    <td className="col-actions">
                      <div className="row-actions">
                        <IconButton
                          size="sm"
                          tone="danger"
                          label={`Delete payment method ${payment.label}`}
                          onClick={() => setDeleting(payment)}
                        >
                          <Trash2 size={15} />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this demo payment method?"
        message={deleting ? `“${deleting.label}” will be removed. A saved ticket still using it must be changed first; if it was the default, another saved method becomes the default.` : ''}
        confirmLabel="Delete method"
        danger
        busy={deleteBusy}
        onConfirm={() => void removePayment()}
        onClose={() => { if (!deleteBusy) setDeleting(null) }}
      />
    </div>
  )
}
