import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight,
  CheckCheck,
  ChevronDown,
  Contact,
  CreditCard,
  Crown,
  GraduationCap,
  History as HistoryIcon,
  KeyRound,
  LifeBuoy,
  Megaphone,
  Network,
  Plus,
  PlugZap,
  Power,
  Settings,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Ticket
} from 'lucide-react'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { useClock } from '@renderer/hooks/useClock'
import { formatClock } from '@renderer/lib/format'
import { errorMessage } from '@renderer/lib/errors'
import { cx } from '@renderer/lib/cx'
import { Brand } from './Brand'
import type { OriginalExternalLinkKey } from '@shared/originalLinks'

type OpenMenu = 'brand' | 'tokens' | 'settings' | null

interface NavButtonProps {
  icon: ReactNode
  label: string
  active?: boolean
  primary?: boolean
  onClick: () => void
}

function NavButton({ icon, label, active = false, primary = false, onClick }: NavButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      className={cx('tb-btn', primary && 'tb-btn-primary', active && 'is-active')}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}

interface MenuItemProps {
  icon: ReactNode
  label: string
  hint?: string
  onClick: () => void
  danger?: boolean
}

function MenuItem({ icon, label, hint, onClick, danger = false }: MenuItemProps): React.JSX.Element {
  return (
    <button type="button" role="menuitem" className={cx('tb-menu-item', danger && 'is-danger')} onClick={onClick}>
      {icon}
      <span className="tb-menu-copy">
        <span>{label}</span>
        {hint ? <small>{hint}</small> : null}
      </span>
    </button>
  )
}

export function Toolbar(): React.JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const now = useClock()
  const data = useAppStore((state) => state.data)
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const fastMode = data?.settings.fastMode ?? false
  const premium = data?.settings.premiumPreview ?? false

  useEffect(() => {
    setOpenMenu(null)
  }, [location.pathname])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) setOpenMenu(null)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpenMenu(null)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const go = (path: string): void => {
    setOpenMenu(null)
    navigate(path)
  }

  const checkAllTokens = async (): Promise<void> => {
    setOpenMenu(null)
    try {
      await window.bingo.tokens.checkAll()
      notify('All offline method checks passed.')
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  const toggleFastMode = async (): Promise<void> => {
    try {
      await window.bingo.settings.update({ fastMode: !fastMode })
      setOpenMenu(null)
      notify(!fastMode ? 'Fast simulation is on.' : 'Fast simulation is off.', 'info')
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  const openOriginalLink = async (key: OriginalExternalLinkKey): Promise<void> => {
    setOpenMenu(null)
    try {
      await window.bingo.app.openExternal(key)
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  return (
    <div className="toolbar-wrap" ref={toolbarRef}>
      <header className="toolbar" aria-label="Primary navigation">
        <div className="tb-brand-wrap">
          <button
            type="button"
            className="tb-brand"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'brand'}
            onClick={() => setOpenMenu((current) => (current === 'brand' ? null : 'brand'))}
          >
            <Brand size="sm" />
            <span className={cx('tb-tier', premium ? 'tb-tier-pro' : 'tb-tier-demo')}>{premium ? 'PRO' : 'DEMO'}</span>
            <ChevronDown size={15} className="tb-caret" aria-hidden="true" />
          </button>
          {openMenu === 'brand' ? (
            <div className="tb-menu tb-menu-brand" role="menu" aria-label="Bingo menu">
              <MenuItem icon={<Sparkles size={16} />} label="PNR AI" hint="Offline trip assistant" onClick={() => go('/pnr-ai')} />
              <MenuItem icon={<Crown size={16} />} label="Premium Pass" hint="Local preview and plan status" onClick={() => go('/premium')} />
              <MenuItem icon={<Megaphone size={16} />} label="News & updates" onClick={() => go('/news')} />
              <MenuItem icon={<ArrowLeftRight size={16} />} label="Export / Import" hint="Encrypted backup file" onClick={() => go('/transfer')} />
              <MenuItem icon={<HistoryIcon size={16} />} label="Booking history" hint="Synthetic DEMO PNRs" onClick={() => go('/history')} />
              <MenuItem icon={<Network size={16} />} label="Proxies" hint="Local route labels" onClick={() => go('/proxies')} />
              <MenuItem
                icon={<PlugZap size={16} />}
                label="Original live tools"
                hint="Browser, IRCTC, payments — wired stubs"
                onClick={() => go('/integrations')}
              />
              <div className="tb-menu-separator" />
              <div className="tb-menu-label">Original help &amp; community · opens in browser</div>
              <MenuItem
                icon={<LifeBuoy size={16} />}
                label="Support"
                hint="bingots.unaux.com"
                onClick={() => void openOriginalLink('support')}
              />
              <MenuItem
                icon={<Send size={16} />}
                label="WhatsApp channel"
                hint="Opens WhatsApp in your browser"
                onClick={() => void openOriginalLink('whatsappChannel')}
              />
              <MenuItem
                icon={<GraduationCap size={16} />}
                label="Training Center"
                hint="t.me/Bingotatkal"
                onClick={() => void openOriginalLink('trainingCenter')}
              />
              <div className="tb-menu-separator" />
              <MenuItem icon={<Settings size={16} />} label="Preferences" onClick={() => go('/settings')} />
              <MenuItem icon={<Power size={16} />} label="Quit Bingo" danger onClick={() => void window.bingo.app.quit()} />
            </div>
          ) : null}
        </div>

        {premium ? (
          <button type="button" className="tb-premium" onClick={() => go('/premium')}>
            <Crown size={14} strokeWidth={2.4} />
            <span>Premium</span>
          </button>
        ) : null}

        <nav className="tb-actions" aria-label="Workspace sections">
          <NavButton
            primary
            icon={<Plus size={16} strokeWidth={2.6} />}
            label="Book"
            active={location.pathname === '/tickets/new'}
            onClick={() => go('/tickets/new')}
          />
          <NavButton
            icon={<Ticket size={16} className="ico-cyan" />}
            label="Tickets"
            active={location.pathname === '/tickets'}
            onClick={() => go('/tickets')}
          />
          <div className="tb-split">
            <NavButton
              icon={<KeyRound size={16} className="ico-cyan" />}
              label="Tokens"
              active={location.pathname === '/tokens'}
              onClick={() => go('/tokens')}
            />
            <button
              type="button"
              className="tb-caret-btn"
              aria-label="Tokens menu"
              aria-haspopup="menu"
              aria-expanded={openMenu === 'tokens'}
              onClick={() => setOpenMenu((current) => (current === 'tokens' ? null : 'tokens'))}
            >
              <ChevronDown size={14} />
            </button>
            {openMenu === 'tokens' ? (
              <div className="tb-menu tb-menu-tokens" role="menu" aria-label="Token actions">
                <MenuItem icon={<KeyRound size={16} />} label="Token centre" hint="Method readiness checks" onClick={() => go('/tokens')} />
                <MenuItem icon={<CheckCheck size={16} />} label="Check all methods" hint="Runs locally" onClick={() => void checkAllTokens()} />
              </div>
            ) : null}
          </div>
          <div className="tb-split">
            <NavButton
              icon={<SlidersHorizontal size={16} className="ico-slate" />}
              label="Settings"
              active={['/settings', '/transfer', '/pnr-ai'].includes(location.pathname)}
              onClick={() => go('/settings')}
            />
            <button
              type="button"
              className="tb-caret-btn"
              aria-label="Settings menu"
              aria-haspopup="menu"
              aria-expanded={openMenu === 'settings'}
              onClick={() => setOpenMenu((current) => (current === 'settings' ? null : 'settings'))}
            >
              <ChevronDown size={14} />
            </button>
            {openMenu === 'settings' ? (
              <div className="tb-menu tb-menu-settings" role="menu" aria-label="Settings actions">
                <MenuItem icon={<Settings size={16} />} label="Preferences" hint="Fast mode and local data" onClick={() => go('/settings')} />
                <MenuItem
                  icon={<Sparkles size={16} />}
                  label={fastMode ? 'Fast simulation: ON' : 'Fast simulation: OFF'}
                  hint="Shorten the built-in waits"
                  onClick={() => void toggleFastMode()}
                />
                <MenuItem icon={<ArrowLeftRight size={16} />} label="Export / Import" hint="Encrypted backup file" onClick={() => go('/transfer')} />
              </div>
            ) : null}
          </div>
          <NavButton
            icon={<Contact size={16} className="ico-pink" />}
            label="Profile"
            active={location.pathname === '/profiles'}
            onClick={() => go('/profiles')}
          />
          <NavButton
            icon={<CreditCard size={16} className="ico-cyan" />}
            label="Payment"
            active={location.pathname === '/payments'}
            onClick={() => go('/payments')}
          />
        </nav>

        <div className="tb-right">
          <span className="tb-offline" title="The renderer has no network access. All data stays on this device.">
            <ShieldCheck size={12} aria-hidden="true" />
            Offline
          </span>
          <time className="tb-clock" aria-label="Local time">
            {formatClock(now)}
          </time>
        </div>
      </header>
    </div>
  )
}
