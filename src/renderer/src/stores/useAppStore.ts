import { create } from 'zustand'
import type { AppData, AppInfo } from '@shared/schemas'

type BootStatus = 'booting' | 'ready' | 'error'

interface AppStore {
  status: BootStatus
  bootError: string | null
  data: AppData | null
  info: AppInfo | null
  bootstrap: () => Promise<void>
  loadWorkspace: () => Promise<void>
  setData: (data: AppData) => void
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export const useAppStore = create<AppStore>((set, get) => ({
  status: 'booting',
  bootError: null,
  data: null,
  info: null,

  bootstrap: async () => {
    set({ status: 'booting', bootError: null })
    try {
      await get().loadWorkspace()
      set({ status: 'ready' })
    } catch (error) {
      set({ status: 'error', bootError: messageOf(error) })
    }
  },

  loadWorkspace: async () => {
    const [data, info] = await Promise.all([
      window.bingo.data.snapshot(),
      window.bingo.app.getInfo()
    ])
    set({ data, info })
  },

  setData: (data) => set({ data })
}))
