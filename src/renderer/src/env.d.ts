/// <reference types="vite/client" />
import type { BingoBridge } from '@shared/bridge'

declare global {
  interface Window {
    bingo: BingoBridge
  }
}

export {}
