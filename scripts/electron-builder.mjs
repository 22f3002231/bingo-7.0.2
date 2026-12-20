import { mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Keep NSIS, 7-Zip and electron-builder scratch files inside the project. This
// avoids shared-temp permission issues on managed Windows machines and makes
// packaging a self-contained operation.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const localTemp = join(root, '.tmp', 'packager-tmp')
const cacheDir = join(root, '.tmp', 'electron-builder-cache')
mkdirSync(localTemp, { recursive: true })
mkdirSync(cacheDir, { recursive: true })

const env = {
  ...process.env,
  TEMP: localTemp,
  TMP: localTemp,
  TMPDIR: localTemp,
  ELECTRON_BUILDER_CACHE: cacheDir,
  // Unsigned builds are allowed for the public release. Supplying a
  // certificate (CSC_LINK/CSC_KEY_PASSWORD or WIN_CSC_LINK) enables signing
  // without changing this wrapper.
  CSC_IDENTITY_AUTO_DISCOVERY:
    process.env.CSC_LINK || process.env.WIN_CSC_LINK || process.env.CSC_NAME ? 'true' : 'false'
}
delete env.ELECTRON_RUN_AS_NODE

const cli = join(root, 'node_modules', 'electron-builder', 'cli.js')
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd: root,
  env,
  stdio: 'inherit'
})

if (result.error) throw result.error
process.exit(result.status ?? 1)
