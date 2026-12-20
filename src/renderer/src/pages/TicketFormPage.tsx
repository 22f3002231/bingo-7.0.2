import { useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  Armchair,
  ArrowLeftRight,
  Plus,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  X
} from 'lucide-react'
import { PageHeader } from '@renderer/components/PageHeader'
import { Field } from '@renderer/components/ui/Field'
import { SearchSelect, type ComboOption } from '@renderer/components/ui/SearchSelect'
import { Button, IconButton } from '@renderer/components/ui/Button'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { Switch } from '@renderer/components/ui/Switch'
import { EmptyState } from '@renderer/components/ui/EmptyState'
import { usePageTitle } from '@renderer/hooks/usePageTitle'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { addDaysIso, toLocalIsoDate } from '@renderer/lib/format'
import { STATION_OPTIONS, TRAIN_OPTIONS, stationOption, trainOption } from '@renderer/lib/catalogue'
import { simulatedAvailability, type AvailabilityPreview } from '@renderer/lib/availability'
import {
  BERTH_PREFERENCES,
  BOOKING_METHODS,
  FOOD_PREFERENCES,
  GENDERS,
  GENDER_LABELS,
  MAX_PASSENGERS,
  QUOTAS,
  TRAVEL_CLASSES
} from '@shared/constants'
import { TicketInputSchema } from '@shared/schemas'
import type {
  BookingMethodId,
  Gender,
  Quota,
  Ticket,
  TicketInput,
  TicketOptions,
  TravelClass
} from '@shared/schemas'

type BerthPreference = (typeof BERTH_PREFERENCES)[number]
type FoodPreference = (typeof FOOD_PREFERENCES)[number]

interface PassengerDraft {
  name: string
  age: string
  gender: Gender
  berthPreference: BerthPreference
  foodPreference: FoodPreference
}

interface TicketFormState {
  name: string
  from: ComboOption | null
  to: ComboOption | null
  date: string
  train: ComboOption | null
  travelClass: TravelClass
  quota: Quota
  passengers: PassengerDraft[]
  mobile: string
  profileId: string
  paymentId: string
  proxyId: string
  method: BookingMethodId
  options: TicketOptions
}

interface PrefillState {
  prefill?: TicketInput
}

function emptyPassenger(): PassengerDraft {
  return {
    name: '',
    age: '',
    gender: 'M',
    berthPreference: 'No Preference',
    foodPreference: 'No Preference'
  }
}

function defaultOptions(): TicketOptions {
  return {
    autoUpgrade: false,
    fillCaptchaManually: false,
    travelInsurance: false,
    food: false,
    bookOnlyConfirmed: true,
    maxFare: null
  }
}

function formStateFromInput(input: TicketInput | Ticket | null, profiles: { id: string; active: boolean }[], payments: { id: string; isDefault: boolean }[], proxies: { id: string; isSystem?: boolean }[]): TicketFormState {
  const profileId = input?.profileId ?? profiles.find((profile) => profile.active)?.id ?? profiles[0]?.id ?? ''
  const paymentId = input?.paymentId ?? payments.find((payment) => payment.isDefault)?.id ?? payments[0]?.id ?? ''
  const proxyId = input?.proxyId ?? proxies.find((proxy) => proxy.isSystem)?.id ?? proxies[0]?.id ?? ''
  const passengers: PassengerDraft[] =
    input?.passengers.map((passenger) => ({
      ...passenger,
      age: String(passenger.age)
    })) ?? [emptyPassenger()]

  return {
    name: input?.name ?? '',
    from: input ? stationOption(input.from.code, input.from.name) : null,
    to: input ? stationOption(input.to.code, input.to.name) : null,
    date: input?.date ?? addDaysIso(toLocalIsoDate(), 1),
    train: input ? trainOption(input.train.number, input.train.name) : null,
    travelClass: input?.travelClass ?? '3A',
    quota: input?.quota ?? 'TQ',
    passengers,
    mobile: input?.mobile ?? '',
    profileId,
    paymentId,
    proxyId,
    method: input?.method ?? 'tls',
    options: input?.options ?? defaultOptions()
  }
}

export function TicketFormPage(): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const { ticketId } = useParams<{ ticketId: string }>()
  const data = useAppStore((state) => state.data!)
  const prefill = (location.state as PrefillState | null)?.prefill ?? null
  const editingTicket = ticketId ? data.tickets.find((ticket) => ticket.id === ticketId) : undefined
  const isEditing = Boolean(ticketId)
  usePageTitle(isEditing ? 'Bingo · Edit ticket' : 'Bingo · Book')

  const [form, setForm] = useState<TicketFormState>(() =>
    formStateFromInput(editingTicket ?? prefill, data.profiles, data.payments, data.proxies)
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<'save' | 'open' | null>(null)
  const [availability, setAvailability] = useState<AvailabilityPreview | null>(null)

  const selectedProfile = data.profiles.find((profile) => profile.id === form.profileId)
  const setupMissing = data.profiles.length === 0 || data.payments.length === 0 || data.proxies.length === 0
  const errorMessages = useMemo(() => Object.values(errors), [errors])

  if (isEditing && !editingTicket) {
    return (
      <div className="page">
        <PageHeader icon={X} title="Ticket not found" actions={<Button variant="secondary" size="sm" onClick={() => navigate('/tickets')}>Back to tickets</Button>} />
        <div className="centered-state">
          <EmptyState
            icon={AlertCircle}
            title="That saved ticket is no longer here"
            description="It may have been deleted or replaced by a backup import."
            action={<Button onClick={() => navigate('/tickets')}>Back to tickets</Button>}
          />
        </div>
      </div>
    )
  }

  const update = <K extends keyof TicketFormState>(key: K, value: TicketFormState[K]): void => {
    setErrors({})
    setForm((previous) => ({ ...previous, [key]: value }))
  }

  const updateOption = <K extends keyof TicketOptions>(key: K, value: TicketOptions[K]): void => {
    setErrors({})
    setForm((previous) => ({ ...previous, options: { ...previous.options, [key]: value } }))
  }

  const updatePassenger = (index: number, patch: Partial<PassengerDraft>): void => {
    setErrors({})
    setAvailability(null)
    setForm((previous) => ({
      ...previous,
      passengers: previous.passengers.map((passenger, passengerIndex) =>
        passengerIndex === index ? { ...passenger, ...patch } : passenger
      )
    }))
  }

  const addPassenger = (): void => {
    if (form.passengers.length >= MAX_PASSENGERS) return
    setErrors({})
    setForm((previous) => ({ ...previous, passengers: [...previous.passengers, emptyPassenger()] }))
  }

  const removePassenger = (index: number): void => {
    if (form.passengers.length <= 1) return
    setErrors({})
    setForm((previous) => ({
      ...previous,
      passengers: previous.passengers.filter((_, passengerIndex) => passengerIndex !== index)
    }))
  }

  const validate = (): { input: TicketInput | null; nextErrors: Record<string, string> } => {
    const nextErrors: Record<string, string> = {}
    if (!form.from) nextErrors.from = 'Choose a station from the suggestions.'
    if (!form.to) nextErrors.to = 'Choose a destination from the suggestions.'
    if (!form.train) nextErrors.train = 'Choose a train from the suggestions.'
    if (form.date < toLocalIsoDate()) nextErrors.date = 'Journey date cannot be in the past.'

    const candidate = {
      name: form.name.trim(),
      from: form.from ? { code: form.from.key, name: form.from.payload?.name ?? form.from.key } : null,
      to: form.to ? { code: form.to.key, name: form.to.payload?.name ?? form.to.key } : null,
      date: form.date,
      train: form.train ? { number: form.train.key, name: form.train.payload?.name ?? 'Unlisted train' } : null,
      travelClass: form.travelClass,
      quota: form.quota,
      passengers: form.passengers.map((passenger) => ({
        ...passenger,
        name: passenger.name.trim(),
        age: passenger.age.trim() === '' ? 0 : Number(passenger.age)
      })),
      mobile: form.mobile.trim(),
      profileId: form.profileId,
      paymentId: form.paymentId,
      proxyId: form.proxyId,
      method: form.method,
      options: form.options
    }

    const parsed = TicketInputSchema.safeParse(candidate)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || 'form'
        if (!nextErrors[key]) nextErrors[key] = issue.message
      }
    }
    for (const passenger of form.passengers) {
      const index = form.passengers.indexOf(passenger)
      if (nextErrors[`passengers.${index}.age`] === 'Age must be at least 1' && passenger.age.trim() === '') {
        nextErrors[`passengers.${index}.age`] = 'Enter an age from 1 to 120.'
      }
    }

    if (!data.profiles.some((profile) => profile.id === form.profileId)) {
      nextErrors.profileId = 'Choose a saved profile.'
    }
    if (!data.payments.some((payment) => payment.id === form.paymentId)) {
      nextErrors.paymentId = 'Choose a saved payment method.'
    }
    if (!data.proxies.some((proxy) => proxy.id === form.proxyId)) {
      nextErrors.proxyId = 'Choose a saved IP / proxy.'
    }

    return {
      input: parsed.success && Object.keys(nextErrors).length === 0 ? (parsed.data as TicketInput) : null,
      nextErrors
    }
  }

  const save = async (openAfterSave: boolean): Promise<void> => {
    const { input, nextErrors } = validate()
    setErrors(nextErrors)
    if (!input) {
      notify('Check the highlighted fields before saving.', 'error')
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('.has-error input, .has-error select, .is-invalid')?.focus()
      })
      return
    }

    setSaving(openAfterSave ? 'open' : 'save')
    try {
      const saved: Ticket = editingTicket
        ? await window.bingo.tickets.update(editingTicket.id, input)
        : await window.bingo.tickets.create(input)
      if (openAfterSave) {
        await window.bingo.windows.openBooking(saved.id)
        notify(`Saved “${saved.name}” and opened its booking window.`)
      } else {
        notify(isEditing ? `Updated “${saved.name}”.` : `Saved “${saved.name}”.`)
      }
      navigate('/tickets')
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setSaving(null)
    }
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    void save(false)
  }

  const checkAvailability = (): void => {
    if (!form.train) {
      setErrors((previous) => ({ ...previous, train: 'Choose a train before checking simulated availability.' }))
      return
    }
    setErrors({})
    setAvailability(
      simulatedAvailability({
        trainNumber: form.train.key,
        date: form.date,
        travelClass: form.travelClass,
        quota: form.quota
      })
    )
  }

  const passengerError = (index: number): string | null => {
    for (const field of ['name', 'age', 'gender']) {
      const message = errors[`passengers.${index}.${field}`]
      if (message) return message
    }
    return null
  }

  return (
    <div className="page ticket-form-page">
      <PageHeader
        icon={isEditing ? SlidersHorizontal : Plus}
        title={isEditing ? 'Edit Ticket' : 'Book A Ticket'}
        actions={
          <Button variant="secondary" size="sm" onClick={() => navigate('/tickets')}>
            <X size={15} />
            Close
          </Button>
        }
      />

      <form className="ticket-form-layout" onSubmit={onSubmit} noValidate>
        <div className="ticket-form-scroll">
          {prefill && !isEditing ? (
            <div className="assistant-banner">
              <Sparkles size={15} aria-hidden="true" />
              <span>Draft filled by PNR AI. Review the fields, then save when ready.</span>
            </div>
          ) : null}
          {setupMissing ? (
            <div className="inline-warning">
              <AlertCircle size={16} aria-hidden="true" />
              <span>
                Add a <Link to="/profiles">profile</Link>, <Link to="/payments">payment method</Link> and{' '}
                <Link to="/proxies">IP</Link> before saving a ticket.
              </span>
            </div>
          ) : null}
          {errorMessages.length > 0 ? (
            <div className="form-error-banner" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>
                Please fix {errorMessages.length === 1 ? 'one field' : `${errorMessages.length} fields`}: {errorMessages[0]}
                {errorMessages.length > 1 ? '…' : ''}
              </span>
            </div>
          ) : null}

          <section className="form-card journey-card" aria-label="Journey">
            <div className="journey-row journey-row-main">
              <Field label="FROM" htmlFor="ticket-from" error={errors.from} className="journey-station-field">
                <SearchSelect
                  id="ticket-from"
                  ariaLabel="From station"
                  inputName="from"
                  value={form.from}
                  options={STATION_OPTIONS}
                  onChange={(option) => {
                    setAvailability(null)
                    update('from', option)
                  }}
                  placeholder="Code or station name"
                  noResultsText="No station matched that search"
                />
              </Field>
              <button
                type="button"
                className="swap-btn"
                aria-label="Swap from and to stations"
                title="Swap stations"
                onClick={() => {
                  setErrors({})
                  setAvailability(null)
                  setForm((previous) => ({ ...previous, from: previous.to, to: previous.from }))
                }}
              >
                <ArrowLeftRight size={16} />
              </button>
              <Field label="TO" htmlFor="ticket-to" error={errors.to} className="journey-station-field">
                <SearchSelect
                  id="ticket-to"
                  ariaLabel="To station"
                  inputName="to"
                  value={form.to}
                  options={STATION_OPTIONS}
                  onChange={(option) => {
                    setAvailability(null)
                    update('to', option)
                  }}
                  placeholder="Code or station name"
                  noResultsText="No station matched that search"
                />
              </Field>
              <Field label="DATE" htmlFor="ticket-date" error={errors.date} className="journey-date-field">
                <input
                  id="ticket-date"
                  name="date"
                  type="date"
                  className="control"
                  min={toLocalIsoDate()}
                  value={form.date}
                  onChange={(event) => {
                    setAvailability(null)
                    update('date', event.target.value)
                  }}
                />
              </Field>
              <IntegrationActionButton
                actionKey="rail.search.live"
                className="btn btn-primary btn-md journey-search-btn"
              >
                <Search size={16} />
                Search
              </IntegrationActionButton>
            </div>

            <div className="journey-row journey-row-secondary">
              <Field label="TRAIN" htmlFor="ticket-train" error={errors.train} className="journey-train-field">
                <SearchSelect
                  id="ticket-train"
                  ariaLabel="Train"
                  inputName="train"
                  value={form.train}
                  options={TRAIN_OPTIONS}
                  onChange={(option) => {
                    setAvailability(null)
                    update('train', option)
                  }}
                  placeholder="Type a train number or name"
                  noResultsText="No train matched that search"
                />
              </Field>
              <Field label="CLASS" htmlFor="ticket-class" className="journey-class-field">
                <select
                  id="ticket-class"
                  name="travelClass"
                  className="control"
                  value={form.travelClass}
                  onChange={(event) => {
                    setAvailability(null)
                    update('travelClass', event.target.value as TravelClass)
                  }}
                >
                  {TRAVEL_CLASSES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.code} · {item.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="QUOTA" htmlFor="ticket-quota" className="journey-quota-field">
                <select
                  id="ticket-quota"
                  name="quota"
                  className="control"
                  value={form.quota}
                  onChange={(event) => {
                    setAvailability(null)
                    update('quota', event.target.value as Quota)
                  }}
                >
                  {QUOTAS.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </Field>
              <IntegrationActionButton
                actionKey="rail.availability.live"
                className="btn btn-primary btn-md journey-availability-btn"
              >
                <Armchair size={16} />
                Availability
              </IntegrationActionButton>
            </div>

            {availability ? (
              <div className={`availability-strip availability-${availability.status.toLowerCase()}`}>
                <span className="availability-status">{availability.status}</span>
                <span>{availability.detail}</span>
                <span className="availability-note">Simulation only · no real inventory was queried</span>
              </div>
            ) : null}
          </section>

          <section className="form-card passenger-card" aria-label="Passenger information">
            <div className="form-card-title">
              <UserRound size={17} aria-hidden="true" />
              <h2>Passenger Information</h2>
              <span className="form-card-meta">(Max {MAX_PASSENGERS})</span>
            </div>
            <div className="passenger-grid">
              <div className="passenger-row passenger-row-head" aria-hidden="true">
                <span>S.NO</span>
                <span>FULL NAME</span>
                <span>AGE</span>
                <span>GENDER</span>
                <span>BERTH PREF</span>
                <span>FOOD</span>
                <span />
              </div>
              {form.passengers.map((passenger, index) => {
                const rowError = passengerError(index)
                return (
                  <div key={index}>
                    <div className="passenger-row">
                      <span className="passenger-index">{index + 1}</span>
                      <input
                        className={`control passenger-name${errors[`passengers.${index}.name`] ? ' is-invalid' : ''}`}
                        aria-label={`Passenger ${index + 1} full name`}
                        placeholder="Enter full name"
                        value={passenger.name}
                        onChange={(event) => updatePassenger(index, { name: event.target.value })}
                        autoComplete="off"
                      />
                      <input
                        className={`control passenger-age${errors[`passengers.${index}.age`] ? ' is-invalid' : ''}`}
                        aria-label={`Passenger ${index + 1} age`}
                        placeholder="Age"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={120}
                        value={passenger.age}
                        onChange={(event) => updatePassenger(index, { age: event.target.value })}
                      />
                      <select
                        className={`control passenger-select${errors[`passengers.${index}.gender`] ? ' is-invalid' : ''}`}
                        aria-label={`Passenger ${index + 1} gender`}
                        value={passenger.gender}
                        onChange={(event) => updatePassenger(index, { gender: event.target.value as Gender })}
                      >
                        {GENDERS.map((gender) => (
                          <option key={gender} value={gender}>
                            {GENDER_LABELS[gender]}
                          </option>
                        ))}
                      </select>
                      <select
                        className="control passenger-select"
                        aria-label={`Passenger ${index + 1} berth preference`}
                        value={passenger.berthPreference}
                        onChange={(event) => updatePassenger(index, { berthPreference: event.target.value as BerthPreference })}
                      >
                        {BERTH_PREFERENCES.map((preference) => (
                          <option key={preference} value={preference}>
                            {preference}
                          </option>
                        ))}
                      </select>
                      <select
                        className="control passenger-select"
                        aria-label={`Passenger ${index + 1} food preference`}
                        value={passenger.foodPreference}
                        onChange={(event) => updatePassenger(index, { foodPreference: event.target.value as FoodPreference })}
                      >
                        {FOOD_PREFERENCES.map((preference) => (
                          <option key={preference} value={preference}>
                            {preference}
                          </option>
                        ))}
                      </select>
                      <IconButton
                        label={`Remove passenger ${index + 1}`}
                        tone="ghost"
                        size="sm"
                        disabled={form.passengers.length <= 1}
                        onClick={() => removePassenger(index)}
                      >
                        <X size={15} />
                      </IconButton>
                    </div>
                    {rowError ? <div className="passenger-row-error" role="alert">{rowError}</div> : null}
                  </div>
                )
              })}
            </div>
            <button
              type="button"
              className="add-passenger-btn"
              onClick={addPassenger}
              disabled={form.passengers.length >= MAX_PASSENGERS}
            >
              <Plus size={15} />
              Add passenger
              {form.passengers.length >= MAX_PASSENGERS ? ' (maximum reached)' : ''}
            </button>
          </section>

          <section className="form-card options-card" aria-label="Contact, bank and options">
            <div className="form-card-title">
              <SlidersHorizontal size={17} aria-hidden="true" />
              <h2>Contact · Bank · Options</h2>
              <span className="form-card-meta">Offline labels only</span>
            </div>

            <div className="options-grid">
              <Field label="PROFILE / IRCTC ID" htmlFor="ticket-profile" error={errors.profileId}>
                <select
                  id="ticket-profile"
                  className="control"
                  value={form.profileId}
                  onChange={(event) => update('profileId', event.target.value)}
                >
                  {data.profiles.length === 0 ? <option value="">No profiles yet</option> : null}
                  {data.profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.username} · {profile.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="MOBILE (+91)" htmlFor="ticket-mobile" error={errors.mobile}>
                <input
                  id="ticket-mobile"
                  type="tel"
                  inputMode="numeric"
                  className="control"
                  placeholder="Optional 10-digit number"
                  value={form.mobile}
                  onChange={(event) => update('mobile', event.target.value.replace(/[^\d]/g, '').slice(0, 10))}
                />
              </Field>
              <Field label="BANK / GATEWAY" htmlFor="ticket-payment" error={errors.paymentId}>
                <select
                  id="ticket-payment"
                  className="control"
                  value={form.paymentId}
                  onChange={(event) => update('paymentId', event.target.value)}
                >
                  {data.payments.length === 0 ? <option value="">No payment methods yet</option> : null}
                  {data.payments.map((payment) => (
                    <option key={payment.id} value={payment.id}>
                      {payment.label} · {payment.gateway}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="MAX PT FARE" htmlFor="ticket-max-fare" hint="Blank means no limit" error={errors['options.maxFare']}>
                <input
                  id="ticket-max-fare"
                  type="text"
                  inputMode="numeric"
                  className="control"
                  placeholder="Optional cap in ₹"
                  value={form.options.maxFare === null ? '' : String(form.options.maxFare)}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/[^\d]/g, '').slice(0, 6)
                    updateOption('maxFare', digits === '' ? null : Number(digits))
                  }}
                />
              </Field>
            </div>

            <div className="switches-grid">
              <div className="switch-field">
                <Switch checked={form.options.autoUpgrade} onChange={(value) => updateOption('autoUpgrade', value)} label="Auto upgradation" />
                <span>Auto Upgradation</span>
              </div>
              <div className="switch-field">
                <Switch
                  checked={form.options.fillCaptchaManually}
                  onChange={(value) => updateOption('fillCaptchaManually', value)}
                  label="Fill captcha manually"
                />
                <span>Fill practice phrase manually</span>
              </div>
              <div className="switch-field">
                <Switch
                  checked={form.options.bookOnlyConfirmed}
                  onChange={(value) => updateOption('bookOnlyConfirmed', value)}
                  label="Book only if confirmed berths are available"
                />
                <span>Book only if confirmed berths</span>
              </div>
              <div className="switch-field">
                <Switch checked={form.options.travelInsurance} onChange={(value) => updateOption('travelInsurance', value)} label="Travel insurance" />
                <span>Travel Insurance</span>
              </div>
              <div className="switch-field">
                <Switch checked={form.options.food} onChange={(value) => updateOption('food', value)} label="Food preference" />
                <span>Food</span>
              </div>
            </div>

            <div className="method-row">
              <div>
                <span className="field-label">PREFERRED METHOD</span>
                <p className="field-hint">Used as the initial run setup in the compact booking window.</p>
              </div>
              <div className="method-picker" role="group" aria-label="Preferred booking method">
                {BOOKING_METHODS.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    className={`method-pick${form.method === method.id ? ' is-active' : ''}`}
                    aria-pressed={form.method === method.id}
                    onClick={() => update('method', method.id)}
                  >
                    {method.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {selectedProfile?.verified === false ? (
            <p className="inline-note">The selected profile has not had its local readiness check yet. This does not block an offline rehearsal.</p>
          ) : null}
        </div>

        <footer className="ticket-savebar">
          <Field label="TICKET NAME" htmlFor="ticket-name" error={errors.name} className="ticket-name-field">
            <input
              id="ticket-name"
              className="control"
              placeholder="e.g. Mumbai weekend"
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
              maxLength={50}
              autoComplete="off"
            />
          </Field>
          <Field label="IP" htmlFor="ticket-proxy" error={errors.proxyId} className="ticket-proxy-field">
            <select
              id="ticket-proxy"
              className="control"
              value={form.proxyId}
              onChange={(event) => update('proxyId', event.target.value)}
            >
              {data.proxies.length === 0 ? <option value="">No IP configured</option> : null}
              {data.proxies.map((proxy) => (
                <option key={proxy.id} value={proxy.id}>
                  {proxy.label}
                </option>
              ))}
            </select>
          </Field>
          <Button variant="danger" onClick={() => navigate('/tickets')} disabled={saving !== null}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving === 'save'} disabled={saving !== null}>
            <Save size={16} />
            Save
          </Button>
          <Button
            variant="primary"
            className="save-open-btn"
            loading={saving === 'open'}
            disabled={saving !== null}
            onClick={() => void save(true)}
          >
            <Save size={16} />
            Save &amp; Open
          </Button>
        </footer>
      </form>
    </div>
  )
}
