import { useMemo, useState, type FormEvent } from 'react'
import {
  BadgeCheck,
  Contact,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserRound
} from 'lucide-react'
import { PageHeader } from '@renderer/components/PageHeader'
import { IntegrationActionButton } from '@renderer/components/IntegrationActionButton'
import { Button, IconButton } from '@renderer/components/ui/Button'
import { Badge } from '@renderer/components/ui/Badge'
import { ConfirmDialog } from '@renderer/components/ui/Modal'
import { Switch } from '@renderer/components/ui/Switch'
import { useAppStore } from '@renderer/stores/useAppStore'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { formatTime, initials, pluralize } from '@renderer/lib/format'
import { usePageTitle } from '@renderer/hooks/usePageTitle'
import { ProfileInputSchema } from '@shared/schemas'
import type { Profile } from '@shared/schemas'

export function ProfilesPage(): React.JSX.Element {
  usePageTitle('Bingo · Profiles')
  const profiles = useAppStore((state) => state.data?.profiles ?? [])
  const tickets = useAppStore((state) => state.data?.tickets ?? [])
  const [username, setUsername] = useState('')
  const [name, setName] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'add' | 'add-check' | null>(null)
  const [search, setSearch] = useState('')
  const [deleting, setDeleting] = useState<Profile | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [checkingId, setCheckingId] = useState<string | null>(null)

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle) return profiles
    return profiles.filter((profile) =>
      `${profile.name} ${profile.username}`.toLowerCase().includes(needle)
    )
  }, [profiles, search])

  const addProfile = async (checkAfter: boolean): Promise<void> => {
    const parsed = ProfileInputSchema.safeParse({ name, username })
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Check the profile details.')
      return
    }
    setBusy(checkAfter ? 'add-check' : 'add')
    setFormError(null)
    try {
      await window.bingo.profiles.create(parsed.data)
      if (checkAfter) {
        const snapshot = await window.bingo.data.snapshot()
        const created = snapshot.profiles.find(
          (profile) => profile.username.toLowerCase() === parsed.data.username.toLowerCase()
        )
        if (created) await window.bingo.profiles.verify(created.id)
        notify(`Added “${parsed.data.username}” and marked its local check ready.`)
      } else {
        notify(`Added local profile “${parsed.data.username}”.`)
      }
      setUsername('')
      setName('')
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  const markReady = async (profile: Profile): Promise<void> => {
    setCheckingId(profile.id)
    try {
      await window.bingo.profiles.verify(profile.id)
      notify(`Local readiness check marked for “${profile.username}”. No IRCTC login was attempted.`)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setCheckingId(null)
    }
  }

  const toggleActive = async (profile: Profile, active: boolean): Promise<void> => {
    try {
      await window.bingo.profiles.setActive(profile.id, active)
    } catch (error) {
      notify(errorMessage(error), 'error')
    }
  }

  const removeProfile = async (): Promise<void> => {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await window.bingo.profiles.remove(deleting.id)
      notify(`Removed local profile “${deleting.username}”.`)
      setDeleting(null)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="page profiles-page">
      <PageHeader
        icon={Contact}
        title="IRCTC Accounts"
        actions={
          <>
            <div className="search-box page-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search profiles"
                placeholder="Search username…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <Badge tone="purple">{pluralize(profiles.length, 'account')}</Badge>
          </>
        }
      />

      <div className="page-scroll">
        <div className="privacy-strip">
          <ShieldCheck size={17} aria-hidden="true" />
          <div>
            <strong>Offline profiles only.</strong>
            <span>
              This rewrite never asks for or stores an IRCTC password, OTP or cookie. A profile is a local label for
              rehearsing a workflow. “Verify &amp; add” marks a local readiness check — it does not sign in to IRCTC.
            </span>
          </div>
        </div>

        <div className="live-disabled-strip">
          <span><ShieldCheck size={14} aria-hidden="true" /> Live IRCTC adapter (disabled):</span>
          <IntegrationActionButton actionKey="irctc.profile.verify">Verify live IRCTC</IntegrationActionButton>
          <IntegrationActionButton actionKey="irctc.profiles.bulk_verify">Bulk-verify live</IntegrationActionButton>
        </div>

        <form
          className="entry-card profile-entry-card"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            void addProfile(false)
          }}
          noValidate
        >
          <div className="entry-fields entry-fields-profile">
            <div className="field">
              <label className="field-label" htmlFor="profile-username">IRCTC USERNAME / LOCAL LABEL</label>
              <input
                id="profile-username"
                className="control"
                placeholder="e.g. demo_aarav"
                value={username}
                onChange={(event) => { setUsername(event.target.value); if (formError) setFormError(null) }}
                autoComplete="off"
                spellCheck={false}
                maxLength={32}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="profile-name">DISPLAY NAME</label>
              <input
                id="profile-name"
                className="control"
                placeholder="e.g. Aarav Sharma"
                value={name}
                onChange={(event) => { setName(event.target.value); if (formError) setFormError(null) }}
                autoComplete="off"
                maxLength={50}
              />
            </div>
            <Button type="submit" loading={busy === 'add'} disabled={busy !== null}>
              <Plus size={16} />
              Add account
            </Button>
            <Button
              variant="secondary"
              loading={busy === 'add-check'}
              disabled={busy !== null}
              onClick={() => void addProfile(true)}
            >
              <UserCheck size={16} />
              Verify &amp; add
            </Button>
          </div>
          {formError ? <div className="inline-error" role="alert">{formError}</div> : null}
        </form>

        <div className="list-heading">
          <div>
            <h2>All Accounts</h2>
            <Badge tone="purple">{profiles.length}</Badge>
          </div>
          <span>{pluralize(tickets.length, 'saved ticket')} in this workspace</span>
        </div>

        <div className="table-shell">
          <table className="data-table management-table">
            <thead>
              <tr>
                <th className="col-index">#</th>
                <th>Username</th>
                <th>Display name</th>
                <th>Bookings</th>
                <th>Verified</th>
                <th>Active</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="table-empty">
                      {profiles.length === 0
                        ? 'No accounts yet. Add a local label above to begin.'
                        : 'No profiles matched that search.'}
                    </div>
                  </td>
                </tr>
              ) : (
                visible.map((profile, index) => {
                  const usage = tickets.filter((ticket) => ticket.profileId === profile.id).length
                  return (
                    <tr key={profile.id}>
                      <td className="col-index">{index + 1}</td>
                      <td>
                        <div className="identity-cell">
                          <span className="identity-avatar">{initials(profile.name)}</span>
                          <div>
                            <strong>{profile.username}</strong>
                            <span>{formatTime(profile.createdAt)}</span>
                          </div>
                        </div>
                      </td>
                      <td>{profile.name}</td>
                      <td>
                        <Badge tone={usage > 0 ? 'purple' : 'gray'}>{usage}</Badge>
                      </td>
                      <td>
                        {profile.verified ? (
                          <Badge tone="green">
                            <BadgeCheck size={12} aria-hidden="true" />
                            Ready
                          </Badge>
                        ) : (
                          <Badge tone="gray">Not checked</Badge>
                        )}
                      </td>
                      <td>
                        <Switch
                          checked={profile.active}
                          onChange={(active) => void toggleActive(profile, active)}
                          label={`Profile ${profile.username} active`}
                        />
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <IconButton
                            size="sm"
                            label={`Mark local readiness check for ${profile.username}`}
                            onClick={() => void markReady(profile)}
                            disabled={checkingId === profile.id}
                          >
                            <UserCheck size={15} />
                          </IconButton>
                          <IconButton
                            size="sm"
                            tone="danger"
                            label={`Delete profile ${profile.username}`}
                            onClick={() => setDeleting(profile)}
                          >
                            <Trash2 size={15} />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Remove this local profile?"
        message={
          deleting
            ? `“${deleting.username}” will be removed. Profiles used by a saved ticket cannot be deleted until that ticket is changed or removed.`
            : ''
        }
        confirmLabel="Delete profile"
        danger
        busy={deleteBusy}
        onConfirm={() => void removeProfile()}
        onClose={() => { if (!deleteBusy) setDeleting(null) }}
      />
    </div>
  )
}
