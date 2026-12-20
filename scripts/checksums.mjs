import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const releaseDir = join(root, 'release')
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const installerName = `Bingo-${packageJson.version}-x64.exe`
const installerPath = join(releaseDir, installerName)

if (!existsSync(installerPath)) {
  console.error(`Missing installer: ${installerPath}. Run npm run dist first.`)
  process.exit(1)
}

const unexpected = readdirSync(releaseDir).filter(
  (name) =>
    name.endsWith('.exe') &&
    name !== installerName
)
if (unexpected.length > 0) {
  console.error(`Unexpected installer(s) in release/: ${unexpected.join(', ')}`)
  process.exit(1)
}

const digest = createHash('sha256').update(readFileSync(installerPath)).digest('hex')
const sumsPath = join(releaseDir, 'SHA256SUMS.txt')
writeFileSync(sumsPath, `${digest}  ${installerName}\n`, 'utf8')
console.log(`${digest}  ${installerName}`)
