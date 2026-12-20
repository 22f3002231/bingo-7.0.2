import {
  BOOKING_METHOD_IDS,
  GENDERS,
  MAX_PASSENGERS
} from '../../shared/constants'
import type { AppData } from '../../shared/schemas'

function toLocalDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

export function createSeedData(now = new Date()): AppData {
  const timestamp = now.toISOString()
  const journeyDate = toLocalDate(addDays(now, 3))

  return {
    schemaVersion: 1,
    tickets: [
      {
        id: 'ticket_demo_mumbai',
        name: 'Mumbai weekend',
        from: { code: 'NDLS', name: 'NEW DELHI' },
        to: { code: 'MMCT', name: 'MUMBAI CENTRAL' },
        date: journeyDate,
        train: { number: '12951', name: 'NDLS TEJAS RAJ' },
        travelClass: '3A',
        quota: 'TQ',
        passengers: [
          {
            name: 'Aarav Sharma',
            age: 32,
            gender: GENDERS[0],
            berthPreference: 'No Preference',
            foodPreference: 'No Preference'
          }
        ],
        mobile: '',
        profileId: 'profile_demo',
        paymentId: 'payment_demo_upi',
        proxyId: 'proxy_direct',
        method: 'tls',
        options: {
          autoUpgrade: false,
          fillCaptchaManually: false,
          travelInsurance: false,
          food: false,
          bookOnlyConfirmed: true,
          maxFare: null
        },
        createdAt: timestamp,
        updatedAt: timestamp,
        isDemo: true
      }
    ],
    profiles: [
      {
        id: 'profile_demo',
        name: 'Aarav Sharma',
        username: 'demo_aarav',
        verified: true,
        active: true,
        createdAt: timestamp,
        isDemo: true
      }
    ],
    payments: [
      {
        id: 'payment_demo_upi',
        label: 'Demo UPI',
        kind: 'UPI',
        gateway: 'DEVLAB_UPI',
        identifier: 'demo@invalid',
        isDefault: true,
        createdAt: timestamp,
        isDemo: true
      }
    ],
    proxies: [
      {
        id: 'proxy_direct',
        label: 'Home IP',
        protocol: 'DIRECT',
        host: 'local',
        port: 0,
        isSystem: true,
        createdAt: timestamp,
        isDemo: true
      }
    ],
    history: [],
    tokens: BOOKING_METHOD_IDS.map((method) => ({
      method,
      status: 'ready',
      lastCheckedAt: timestamp
    })),
    settings: {
      fastMode: false,
      premiumPreview: false,
      acknowledgedNewsIds: []
    }
  }
}

export const SEEDED_IDS = {
  ticket: 'ticket_demo_mumbai',
  profile: 'profile_demo',
  payment: 'payment_demo_upi',
  proxy: 'proxy_direct'
} as const

export const MAX_PASSENGER_COUNT = MAX_PASSENGERS
