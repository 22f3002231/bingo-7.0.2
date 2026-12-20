import { create } from 'zustand'

export type ToastTone = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

interface UiStore {
  toasts: ToastItem[]
  notify: (message: string, tone?: ToastTone) => void
  dismiss: (id: number) => void
}

let nextId = 1

export const useUiStore = create<UiStore>((set, get) => ({
  toasts: [],
  notify: (message, tone = 'success') => {
    const id = nextId++
    set((state) => ({ toasts: [...state.toasts.slice(-2), { id, message, tone }] }))
    window.setTimeout(() => get().dismiss(id), 4200)
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
}))

export function notify(message: string, tone: ToastTone = 'success'): void {
  useUiStore.getState().notify(message, tone)
}
