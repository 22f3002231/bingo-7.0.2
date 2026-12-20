import { mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Some managed Windows environments deny esbuild cleanup in the shared system
// temp folder. Giving the toolchain its own workspace-local temp directory is
// portable and keeps the build self-contained.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const localTemp = join(root, '.tmp')
mkdirSync(localTemp, { recursive: true })

const cli = join(root, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')
const env = {
  ...process.env,
  TEMP: localTemp,
  TMP: localTemp,
  TMPDIR: localTemp
}
delete env.ELECTRON_RUN_AS_NODE

const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd: root,
  env,
  stdio: 'inherit'
})

if (result.error) throw result.error
process.exit(result.status ?? 1)
