export const APP_NAME = 'Bingo'
export const APP_VERSION = '7.0.2'
export const APP_TAGLINE = 'Smart software for smart users'
export const APP_COPYRIGHT = 'Bingo 7.0.2 · Rail booking workspace'
export const RENDERER_SCHEME = 'bingo'
export const RENDERER_HOST = 'app'
export const RENDERER_ORIGIN = `${RENDERER_SCHEME}://${RENDERER_HOST}`
export const RENDERER_ENTRY_URL = `${RENDERER_ORIGIN}/index.html`

export const TRAVEL_CLASS_CODES = ['SL', '3A', '2A', '1A', 'CC', 'EC', '2S'] as const
export const QUOTA_CODES = ['TQ', 'GN', 'LD', 'SS', 'PT'] as const
export const BOOKING_METHOD_IDS = ['web', 'app', 'app_premium', 'tls'] as const
export const GATEWAYS = ['DEVLAB_UPI', 'DEMO_NETBANKING', 'DEMO_WALLET'] as const
export const PAYMENT_KINDS = ['UPI', 'NETBANKING', 'WALLET'] as const
export const PROXY_PROTOCOLS = ['DIRECT', 'HTTP', 'HTTPS', 'SOCKS5'] as const
export const GENDERS = ['M', 'F', 'O'] as const
export const BERTH_PREFERENCES = [
  'No Preference',
  'Lower',
  'Middle',
  'Upper',
  'Side Lower',
  'Side Upper',
  'Window'
] as const
export const FOOD_PREFERENCES = [
  'No Preference',
  'Veg',
  'Non-Veg',
  'Jain',
  'Vegan'
] as const

export const DEMO_CAPTCHA = 'DEMO'
export const MAX_PASSENGERS = 4
export const MAX_BOOKING_WINDOWS = 8

export const TRAVEL_CLASSES = [
  { code: 'SL', label: 'Sleeper', baseFare: 685 },
  { code: '3A', label: 'AC 3 Tier', baseFare: 1245 },
  { code: '2A', label: 'AC 2 Tier', baseFare: 1785 },
  { code: '1A', label: 'AC First Class', baseFare: 2995 },
  { code: 'CC', label: 'AC Chair Car', baseFare: 895 },
  { code: 'EC', label: 'Executive Chair', baseFare: 1485 },
  { code: '2S', label: 'Second Sitting', baseFare: 325 }
] as const

export const QUOTAS = [
  { code: 'TQ', label: 'TATKAL' },
  { code: 'GN', label: 'GENERAL' },
  { code: 'LD', label: 'LADIES' },
  { code: 'SS', label: 'LOWER BERTH / SENIOR CITIZEN' },
  { code: 'PT', label: 'PREMIUM TATKAL' }
] as const

export const BOOKING_METHODS = [
  {
    id: 'web',
    label: 'WEB',
    name: 'Web session',
    description: 'Browser-style session path'
  },
  {
    id: 'app',
    label: 'APP',
    name: 'App path',
    description: 'Mobile-style booking path'
  },
  {
    id: 'app_premium',
    label: 'APP PREMIUM',
    name: 'App Premium path',
    description: 'Premium path preview'
  },
  {
    id: 'tls',
    label: 'TLS',
    name: 'TLS direct path',
    description: 'Lightweight direct path'
  }
] as const

export const GENDER_LABELS: Record<(typeof GENDERS)[number], string> = {
  M: 'Male',
  F: 'Female',
  O: 'Other'
}

export const GATEWAY_LABELS: Record<(typeof GATEWAYS)[number], string> = {
  DEVLAB_UPI: 'Offline UPI',
  DEMO_NETBANKING: 'Offline Netbanking',
  DEMO_WALLET: 'Offline Wallet'
}

export const PAYMENT_KIND_LABELS: Record<(typeof PAYMENT_KINDS)[number], string> = {
  UPI: 'UPI',
  NETBANKING: 'Netbanking',
  WALLET: 'Wallet'
}

export const NEWS_ITEMS = [
  {
    id: 'welcome-702',
    tag: 'WELCOME',
    title: 'Welcome to Bingo 7.0.2',
    body:
      'The compact toolbar, ticket table, compact booking window and management pages are ready. Your workspace data stays on this device.',
    date: '2026-12-20'
  },
  {
    id: 'offline-demo',
    tag: 'OFFLINE EDITION',
    title: 'Practice the whole booking flow without a live connection',
    body:
      'Ticket drafts, profiles, payment labels, proxies and history are stored locally. The booking window runs a clearly labelled simulation that ends with a DEMO PNR and never contacts IRCTC, a bank, a proxy or a token service.',
    date: '2026-12-20'
  },
  {
    id: 'ticket-code-tip',
    tag: 'TIP',
    title: 'Share one ticket setup with a code',
    body:
      'Open any row\'s copy action to turn that ticket into a portable code. Import it from the Tickets footer. For a full encrypted backup, open Export / Import from the brand menu.',
    date: '2026-12-20'
  },
  {
    id: 'safety-note',
    tag: 'PRIVACY',
    title: 'No passwords, card numbers or real tokens are collected',
    body:
      'Profiles are local labels. Payment entries are local handles. The token centre only records a local readiness check. Bingo does not ask for credentials it cannot safely verify.',
    date: '2026-12-20'
  }
] as const
