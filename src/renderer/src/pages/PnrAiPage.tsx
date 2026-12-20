import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bot,
  CalendarDays,
  CircleAlert,
  MessageCircleMore,
  SendHorizontal,
  Sparkles,
  Ticket,
  TrainFront,
  Trash2,
  UserRound
} from 'lucide-react'
import { TRAVEL_CLASSES } from '@shared/constants'
import type { Quota, TicketInput, TravelClass } from '@shared/schemas'
import { PageHeader } from '@renderer/components/PageHeader'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { Button, IconButton } from '@renderer/components/ui/Button'
import { Badge } from '@renderer/components/ui/Badge'
import { EmptyState } from '@renderer/components/ui/EmptyState'
import { STATION_OPTIONS, TRAIN_OPTIONS } from '@renderer/lib/catalogue'
import {
  parseTripMessage,
  TRIP_EXAMPLES,
  type ParsedTripDraft,
  type TripParserContext
} from '@renderer/lib/tripParser'
import { formatDate, toLocalIsoDate } from '@renderer/lib/format'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

interface ChatMessage {
  id: number
  role: 'assistant' | 'user'
  text: string
}

const PARSER_CONTEXT: TripParserContext = {
  stations: STATION_OPTIONS.map((option) => ({
    code: option.key,
    name: option.payload?.name ?? option.key
  })),
  trains: TRAIN_OPTIONS.map((option) => ({
    number: option.key,
    name: option.payload?.name ?? 'Unlisted train'
  }))
}

const WELCOME =
  'Hi, I’m PNR AI 👋 — describe a trip and I’ll turn it into a booking draft. Everything runs locally; no message leaves this device. Try: “Delhi to Mumbai tomorrow on 12951, 3A Tatkal, Ravi 34”.'

const CLASS_LABEL = Object.fromEntries(TRAVEL_CLASSES.map((item) => [item.code, item.label])) as Record<
  TravelClass,
  string
>

const QUOTA_LABEL: Record<Quota, string> = {
  TQ: 'Tatkal',
  GN: 'General',
  LD: 'Ladies',
  SS: 'Lower berth / Senior citizen',
  PT: 'Premium Tatkal'
}

export function PnrAiPage(): React.JSX.Element {
  usePageTitle('Bingo · PNR AI')
  const navigate = useNavigate()
  const data = useAppStore((state) => state.data!)
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: 1, role: 'assistant', text: WELCOME }])
  const [input, setInput] = useState('')
  const [draft, setDraft] = useState<ParsedTripDraft | null>(null)
  const [missing, setMissing] = useState<string[]>([])
  const nextId = useRef(2)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [messages])

  const sendMessage = (text: string): void => {
    const trimmed = text.trim()
    if (!trimmed) return
    const result = parseTripMessage(trimmed, PARSER_CONTEXT)
    const hasAnything = Boolean(
      result.draft.from || result.draft.to || result.draft.train || result.draft.passengers.length > 0
    )
    setMessages((previous) => [
      ...previous,
      { id: nextId.current++, role: 'user', text: trimmed },
      { id: nextId.current++, role: 'assistant', text: result.reply }
    ])
    if (hasAnything) {
      setDraft(result.draft)
      setMissing(result.missing)
    } else {
      setDraft(null)
      setMissing([])
    }
    setInput('')
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    sendMessage(input)
  }

  const clearChat = (): void => {
    nextId.current = 2
    setMessages([{ id: 1, role: 'assistant', text: WELCOME }])
    setDraft(null)
    setMissing([])
    setInput('')
  }

  const ready = Boolean(
    draft?.from && draft.to && draft.train && draft.passengers.length > 0 && missing.length === 0
  )

  const continueToForm = (): void => {
    if (!draft?.from || !draft.to || !draft.train || draft.passengers.length === 0) return
    const profile = data.profiles.find((item) => item.active) ?? data.profiles[0]
    const payment = data.payments.find((item) => item.isDefault) ?? data.payments[0]
    const proxy = data.proxies.find((item) => item.isSystem) ?? data.proxies[0]
    if (!profile || !payment || !proxy) {
      notify('Add a profile, demo payment method and IP before continuing from PNR AI.', 'error')
      navigate('/profiles')
      return
    }

    const prefill: TicketInput = {
      name: `${draft.to.code} trip`,
      from: draft.from,
      to: draft.to,
      date: draft.date,
      train: draft.train,
      travelClass: draft.travelClass,
      quota: draft.quota,
      passengers: draft.passengers.map((passenger) => ({
        name: passenger.name,
        age: passenger.age,
        gender: 'M',
        berthPreference: 'No Preference',
        foodPreference: 'No Preference'
      })),
      mobile: '',
      profileId: profile.id,
      paymentId: payment.id,
      proxyId: proxy.id,
      method: 'tls',
      options: {
        autoUpgrade: false,
        fillCaptchaManually: false,
        travelInsurance: false,
        food: false,
        bookOnlyConfirmed: true,
        maxFare: null
      }
    }
    navigate('/tickets/new', { state: { prefill } })
  }

  const draftSummary = useMemo(() => {
    if (!draft) return []
    return [
      { label: 'From', value: draft.from ? `${draft.from.code} — ${draft.from.name}` : null, icon: Ticket },
      { label: 'To', value: draft.to ? `${draft.to.code} — ${draft.to.name}` : null, icon: Ticket },
      { label: 'Journey date', value: formatDate(draft.date, true), icon: CalendarDays },
      { label: 'Train', value: draft.train ? `${draft.train.number} — ${draft.train.name}` : null, icon: TrainFront },
      {
        label: 'Class / Quota',
        value: `${draft.travelClass} · ${CLASS_LABEL[draft.travelClass]} / ${QUOTA_LABEL[draft.quota]}`,
        icon: Sparkles
      },
      {
        label: 'Passengers',
        value:
          draft.passengers.length > 0
            ? draft.passengers.map((passenger) => `${passenger.name}, ${passenger.age}`).join(' · ')
            : null,
        icon: UserRound
      }
    ]
  }, [draft])

  return (
    <div className="page ai-page">
      <PageHeader
        icon={Sparkles}
        title="PNR AI"
        subtitle="Local trip assistant · no network, no LLM"
        actions={
          <>
            <IntegrationActionButton actionKey="pnrai.chat">Remote AI (disabled)</IntegrationActionButton>
            <Button variant="secondary" size="sm" onClick={clearChat}>
              <Trash2 size={14} />
              New form
            </Button>
          </>
        }
      />

      <div className="ai-layout">
        <section className="ai-chat" aria-label="PNR AI chat">
          <div className="ai-intro-card">
            <div className="ai-intro-icon">
              <Bot size={22} aria-hidden="true" />
            </div>
            <div>
              <span className="ai-intro-kicker">Offline booking assistant</span>
              <h2>Turn a sentence into a ticket draft.</h2>
              <p>
                PNR AI reads plain English with a small deterministic parser. It never calls an AI provider, a train
                API or any server. Your chat stays in this window.
              </p>
            </div>
            <div className="ai-local-badge">LOCAL ONLY</div>
          </div>

          <div className="ai-messages" role="log" aria-live="polite" aria-label="Conversation">
            {messages.map((message) => (
              <div key={message.id} className={`ai-message ai-message-${message.role}`}>
                {message.role === 'assistant' ? (
                  <span className="ai-avatar">
                    <Sparkles size={14} aria-hidden="true" />
                  </span>
                ) : null}
                <div className="ai-bubble">{message.text}</div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="ai-examples">
            <span>Try an example</span>
            {TRIP_EXAMPLES.map((example) => (
              <button key={example} type="button" className="ai-example-chip" onClick={() => sendMessage(example)}>
                {example}
              </button>
            ))}
          </div>

          <form className="ai-composer" onSubmit={onSubmit}>
            <MessageCircleMore size={17} className="ai-composer-icon" aria-hidden="true" />
            <label className="sr-only" htmlFor="pnr-ai-message">Message PNR AI</label>
            <input
              id="pnr-ai-message"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Describe a trip, e.g. Delhi to Mumbai tomorrow on 12951, 3A Tatkal, Ravi 34"
              autoComplete="off"
              spellCheck={false}
            />
            <IconButton type="submit" label="Send message" tone="primary" className="ai-send-btn">
              <SendHorizontal size={17} />
            </IconButton>
          </form>
        </section>

        <aside className="ai-preview" aria-label="Draft preview">
          <div className="ai-preview-head">
            <div>
              <span className="eyebrow">Live draft preview</span>
              <h2>Draft preview</h2>
            </div>
            <Badge tone={ready ? 'green' : draft ? 'amber' : 'gray'}>
              {ready ? 'Ready for form' : draft ? 'Needs details' : 'Waiting'}
            </Badge>
          </div>

          {!draft ? (
            <div className="ai-preview-empty">
              <EmptyState
                compact
                icon={Ticket}
                title="Your draft will appear here"
                description="Include a route, train number, class or quota, and a passenger name with age. Nothing is saved until you continue and press Save."
              />
            </div>
          ) : (
            <>
              <div className="ai-draft-fields">
                {draftSummary.map((item) => {
                  const Icon = item.icon
                  return (
                    <div key={item.label} className={`ai-draft-row${item.value ? '' : ' is-missing'}`}>
                      <span className="ai-draft-icon"><Icon size={15} /></span>
                      <div>
                        <span>{item.label}</span>
                        <strong>{item.value ?? 'Still needed'}</strong>
                      </div>
                    </div>
                  )
                })}
              </div>

              {missing.length > 0 ? (
                <div className="ai-missing" role="status">
                  <CircleAlert size={15} aria-hidden="true" />
                  <div>
                    <strong>Still needed</strong>
                    <span>{missing.join(' · ')}</span>
                  </div>
                </div>
              ) : (
                <div className="ai-ready-note">
                  <CircleAlert size={14} aria-hidden="true" />
                  Passenger gender defaults to Male and berth/food to “No Preference” on the next screen. Edit those
                  there before saving.
                </div>
              )}

              <div className="ai-preview-foot">
                <Button block disabled={!ready} onClick={continueToForm}>
                  Continue to booking form
                  <ArrowRight size={16} />
                </Button>
                <span>Parser only · no booking is made and no message is sent anywhere.</span>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
