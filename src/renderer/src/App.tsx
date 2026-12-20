import { useEffect } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { AlertTriangle, LoaderCircle, RefreshCw } from 'lucide-react'
import { Brand } from '@renderer/components/Brand'
import { AppShell } from '@renderer/components/AppShell'
import { ToastViewport } from '@renderer/components/ui/ToastViewport'
import { Button } from '@renderer/components/ui/Button'
import { useAppStore } from '@renderer/stores/useAppStore'
import { TicketsPage } from '@renderer/pages/TicketsPage'
import { TicketFormPage } from '@renderer/pages/TicketFormPage'
import { BookingPage } from '@renderer/pages/BookingPage'
import { ProfilesPage } from '@renderer/pages/ProfilesPage'
import { TokensPage } from '@renderer/pages/TokensPage'
import { ProxiesPage } from '@renderer/pages/ProxiesPage'
import { PaymentsPage } from '@renderer/pages/PaymentsPage'
import { HistoryPage } from '@renderer/pages/HistoryPage'
import { PnrAiPage } from '@renderer/pages/PnrAiPage'
import { PremiumPage } from '@renderer/pages/PremiumPage'
import { NewsPage } from '@renderer/pages/NewsPage'
import { TransferPage } from '@renderer/pages/TransferPage'
import { SettingsPage } from '@renderer/pages/SettingsPage'
import { IntegrationsPage } from '@renderer/pages/IntegrationsPage'
import { VaultPage } from '@renderer/pages/VaultPage'
import { GuidePage } from '@renderer/pages/GuidePage'
import { NotFoundPage } from '@renderer/pages/NotFoundPage'

function Splash({ label = 'Opening Bingo…' }: { label?: string }): React.JSX.Element {
  return (
    <div className="splash-screen">
      <Brand size="lg" tagline />
      <div className="splash-progress">
        <LoaderCircle size={17} className="spin" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </div>
  )
}

export default function App(): React.JSX.Element {
  const navigate = useNavigate()
  const status = useAppStore((state) => state.status)
  const bootError = useAppStore((state) => state.bootError)
  const data = useAppStore((state) => state.data)

  useEffect(() => {
    void useAppStore.getState().bootstrap()
  }, [])

  useEffect(() => {
    const unsubscribeData = window.bingo.data.onChanged((next) => {
      useAppStore.getState().setData(next)
    })
    const unsubscribeNavigate = window.bingo.app.onNavigate((path) => {
      navigate(path)
    })
    return () => {
      unsubscribeData()
      unsubscribeNavigate()
    }
  }, [navigate])

  if (status === 'booting') return <Splash />

  if (status === 'error') {
    return (
      <div className="fatal-screen">
        <span className="fatal-icon">
          <AlertTriangle size={26} />
        </span>
        <h1>Bingo could not open its workspace</h1>
        <p>{bootError ?? 'An unexpected startup error occurred.'}</p>
        <Button onClick={() => void useAppStore.getState().bootstrap()}>
          <RefreshCw size={15} />
          Try again
        </Button>
      </div>
    )
  }

  if (!data) return <Splash label="Loading your local workspace…" />

  return (
    <>
      <Routes>
        <Route path="/license" element={<Navigate to="/tickets" replace />} />
        <Route path="/booking/:ticketId" element={<BookingPage />} />
        <Route element={<AppShell />}>
          <Route path="/tickets" element={<TicketsPage />} />
          <Route path="/tickets/new" element={<TicketFormPage />} />
          <Route path="/tickets/:ticketId/edit" element={<TicketFormPage />} />
          <Route path="/profiles" element={<ProfilesPage />} />
          <Route path="/tokens" element={<TokensPage />} />
          <Route path="/proxies" element={<ProxiesPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/pnr-ai" element={<PnrAiPage />} />
          <Route path="/premium" element={<PremiumPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/transfer" element={<TransferPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/integrations" element={<IntegrationsPage />} />
          <Route path="/vault" element={<VaultPage />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/tickets" replace />} />
      </Routes>
      <ToastViewport />
    </>
  )
}
