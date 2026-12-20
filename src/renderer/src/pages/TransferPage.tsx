import { useState, type FormEvent } from 'react'
import {
  ArrowLeftRight,
  CheckCircle2,
  CloudOff,
  Download,
  FileKey2,
  FolderOpen,
  LockKeyhole,
  Upload
} from 'lucide-react'
import type { TransferResult } from '@shared/schemas'
import { PageHeader } from '@renderer/components/PageHeader'
import { Button } from '@renderer/components/ui/Button'
import { Field } from '@renderer/components/ui/Field'
import { notify } from '@renderer/stores/useUiStore'
import { errorMessage } from '@renderer/lib/errors'
import { usePageTitle } from '@renderer/hooks/usePageTitle'

type Mode = 'export' | 'import'
type ImportMode = 'merge' | 'replace'

export function TransferPage(): React.JSX.Element {
  usePageTitle('Bingo · Export / Import')
  const [mode, setMode] = useState<Mode>('export')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [importMode, setImportMode] = useState<ImportMode>('merge')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<TransferResult | null>(null)

  const switchMode = (next: Mode): void => {
    setMode(next)
    setPassword('')
    setConfirmPassword('')
    setError(null)
    setResult(null)
  }

  const runExport = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (password.length < 8) {
      setError('Use a backup password of at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setError('The two passwords do not match.')
      return
    }
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const response = await window.bingo.transfer.export(password)
      setResult(response)
      if (!response.canceled) {
        setPassword('')
        setConfirmPassword('')
        notify('Encrypted backup exported.')
      }
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const runImport = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (password.length < 8) {
      setError('Enter the backup password (at least 8 characters).')
      return
    }
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const response = await window.bingo.transfer.import(password, importMode)
      setResult(response)
      if (!response.canceled) {
        setPassword('')
        notify(response.message ?? 'Backup imported.')
      }
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page transfer-page">
      <PageHeader
        icon={ArrowLeftRight}
        title="Export / Import"
        actions={
          <div className="segmented-tabs" role="tablist" aria-label="Backup direction">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'export'}
              className={mode === 'export' ? 'is-active' : ''}
              onClick={() => switchMode('export')}
            >
              Export
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'import'}
              className={mode === 'import' ? 'is-active' : ''}
              onClick={() => switchMode('import')}
            >
              Import
            </button>
          </div>
        }
      />

      <div className="page-scroll">
        <div className="transfer-copy">
          <span className="eyebrow">Encrypted local backup</span>
          <h2>{mode === 'export' ? 'Save this workspace to one protected file.' : 'Restore a workspace from a protected file.'}</h2>
          <p>
            {mode === 'export'
              ? 'Includes saved tickets, local profiles, demo payment labels, proxy routes and booking history. Licence details and app preferences are not included.'
              : 'Unlock a backup made by this rewrite. Merge keeps your existing records and lets matching ids come from the file. Replace swaps the workspace data.'}
          </p>
        </div>

        {mode === 'export' ? (
          <form className="transfer-card" onSubmit={(event) => void runExport(event)} noValidate>
            <div className="transfer-card-head">
              <span className="transfer-icon"><FileKey2 size={20} /></span>
              <div>
                <h3>Protect the backup</h3>
                <p>The password is used only for this file. It is never stored in the workspace or sent anywhere.</p>
              </div>
            </div>
            <div className="transfer-password-grid">
              <Field label="FILE PASSWORD" htmlFor="export-password">
                <input
                  id="export-password"
                  type="password"
                  className="control"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); if (error) setError(null) }}
                  autoComplete="new-password"
                />
              </Field>
              <Field label="CONFIRM PASSWORD" htmlFor="export-password-confirm">
                <input
                  id="export-password-confirm"
                  type="password"
                  className="control"
                  placeholder="Re-type the password"
                  value={confirmPassword}
                  onChange={(event) => { setConfirmPassword(event.target.value); if (error) setError(null) }}
                  autoComplete="new-password"
                />
              </Field>
            </div>
            <div className="transfer-info-strip">
              <LockKeyhole size={15} aria-hidden="true" />
              <span>
                Encrypted with <strong>AES-256-GCM</strong> using a key derived with <strong>scrypt</strong>. There is no
                password recovery: if you lose the password, the file cannot be imported.
              </span>
            </div>
            {error ? <div className="inline-error" role="alert">{error}</div> : null}
            {result && !result.canceled ? (
              <div className="transfer-result" role="status">
                <CheckCircle2 size={16} aria-hidden="true" />
                <div>
                  <strong>Backup exported</strong>
                  <span>{result.filePath}</span>
                  {result.counts ? (
                    <small>
                      {Object.entries(result.counts).map(([key, value]) => `${value} ${key}`).join(' · ')}
                    </small>
                  ) : null}
                </div>
              </div>
            ) : null}
            <div className="transfer-actions">
              <span><CloudOff size={13} aria-hidden="true" /> File stays on this device</span>
              <Button type="submit" loading={busy}>
                <Download size={16} />
                Export data
              </Button>
            </div>
          </form>
        ) : (
          <form className="transfer-card" onSubmit={(event) => void runImport(event)} noValidate>
            <div className="transfer-card-head">
              <span className="transfer-icon transfer-icon-import"><FolderOpen size={20} /></span>
              <div>
                <h3>Open an encrypted backup</h3>
                <p>Choose a <code>.bingo.json</code> file made by this rewrite, then enter its password.</p>
              </div>
            </div>
            <Field label="BACKUP PASSWORD" htmlFor="import-password">
              <input
                id="import-password"
                type="password"
                className="control"
                placeholder="Password used when the file was exported"
                value={password}
                onChange={(event) => { setPassword(event.target.value); if (error) setError(null) }}
                autoComplete="off"
              />
            </Field>
            <fieldset className="import-mode-fieldset">
              <legend className="field-label">IMPORT MODE</legend>
              <label className={`import-mode-option${importMode === 'merge' ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="import-mode"
                  value="merge"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                />
                <span>
                  <strong>Merge with this workspace</strong>
                  <small>Keep existing records. Imported records win on matching ids.</small>
                </span>
              </label>
              <label className={`import-mode-option is-danger${importMode === 'replace' ? ' is-selected' : ''}`}>
                <input
                  type="radio"
                  name="import-mode"
                  value="replace"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                />
                <span>
                  <strong>Replace workspace data</strong>
                  <small>Tickets, profiles, payment labels, proxies and history are replaced. The built-in Home IP stays.</small>
                </span>
              </label>
            </fieldset>
            {error ? <div className="inline-error" role="alert">{error}</div> : null}
            {result && !result.canceled ? (
              <div className="transfer-result" role="status">
                <CheckCircle2 size={16} aria-hidden="true" />
                <div>
                  <strong>{result.message ?? 'Backup imported'}</strong>
                  <span>{result.filePath}</span>
                </div>
              </div>
            ) : null}
            <div className="transfer-actions">
              <span><Upload size={13} aria-hidden="true" /> A file picker opens next</span>
              <Button type="submit" loading={busy}>
                <Upload size={16} />
                Choose file &amp; import
              </Button>
            </div>
          </form>
        )}

        <div className="transfer-included-grid">
          <div>
            <h3>Included in every backup</h3>
            <ul>
              <li>Tickets, passenger details and preferences</li>
              <li>Local profiles and readiness labels</li>
              <li>Demo payment labels and proxy routes</li>
              <li>Booking history with DEMO PNRs</li>
            </ul>
          </div>
          <div>
            <h3>Never included</h3>
            <ul>
              <li>App preferences such as fast mode and the premium preview flag</li>
              <li>App preferences such as fast mode</li>
              <li>Any real credential, token, cookie or bank secret</li>
              <li>Anything from another application</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
