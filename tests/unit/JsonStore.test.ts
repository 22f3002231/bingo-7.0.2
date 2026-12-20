import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { JsonStore } from '../../src/main/services/JsonStore'
import { createSeedData } from '../../src/main/services/seed'
import { AppDataSchema, type AppData } from '../../src/shared/schemas'

const FIXED_NOW = new Date('2026-12-20T06:00:00.000Z')
const tempDirs: string[] = []

function tempFile(): string {
  const base = resolve(process.cwd(), '.tmp')
  mkdirSync(base, { recursive: true })
  const dir = mkdtempSync(join(base, 'json-store-'))
  tempDirs.push(dir)
  return join(dir, 'workspace.json')
}

function newStore(filePath: string): JsonStore<AppData> {
  return new JsonStore(
    filePath,
    (input) => AppDataSchema.parse(input),
    () => createSeedData(FIXED_NOW)
  )
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('JsonStore', () => {
  it('creates, persists and reloads a schema-validated document', () => {
    const file = tempFile()
    const store = newStore(file)
    expect(store.recovered).toBe(false)
    expect(store.recoveredBackupPath).toBeNull()
    expect(existsSync(file)).toBe(true)
    expect(store.snapshot().tickets).toHaveLength(1)

    const mutated = store.mutate((draft) => {
      draft.tickets[0]!.name = 'Changed name'
      draft.settings.fastMode = true
    })
    expect(mutated.tickets[0]?.name).toBe('Changed name')

    const reloaded = newStore(file)
    expect(reloaded.snapshot().tickets[0]?.name).toBe('Changed name')
    expect(reloaded.snapshot().settings.fastMode).toBe(true)
  })

  it('keeps a malformed JSON file and reports where it was preserved', () => {
    const file = tempFile()
    writeFileSync(file, '{ this is not valid json', 'utf8')
    const store = newStore(file)
    expect(store.recovered).toBe(true)
    expect(store.recoveredBackupPath).toMatch(/workspace\.json\.corrupt-\d+$/)
    expect(store.recoveredBackupPath && existsSync(store.recoveredBackupPath)).toBe(true)
    expect(readFileSync(store.recoveredBackupPath!, 'utf8')).toBe('{ this is not valid json')
    expect(store.snapshot().tickets[0]?.id).toBe('ticket_demo_mumbai')
    expect(JSON.parse(readFileSync(file, 'utf8')).schemaVersion).toBe(1)
  })

  it('recovers from schema-invalid JSON without silently discarding it', () => {
    const file = tempFile()
    const invalid = JSON.stringify({ schemaVersion: 999, tickets: 'wrong' })
    writeFileSync(file, invalid, 'utf8')
    const store = newStore(file)
    expect(store.recovered).toBe(true)
    expect(store.recoveredBackupPath && readFileSync(store.recoveredBackupPath, 'utf8')).toBe(invalid)
    expect(store.snapshot().tickets).toHaveLength(1)
  })

  it('rolls back a mutation when validation or the mutator fails', () => {
    const file = tempFile()
    const store = newStore(file)
    expect(() =>
      store.mutate((draft) => {
        draft.tickets[0]!.name = 'Should not persist'
        throw new Error('mutator failed')
      })
    ).toThrow(/mutator failed/)
    expect(store.snapshot().tickets[0]?.name).toBe('Mumbai weekend')
    expect(() =>
      store.mutate((draft) => {
        // @ts-expect-error deliberately invalid schemaVersion for runtime check
        draft.schemaVersion = 99
      })
    ).toThrow()
    expect(store.snapshot().schemaVersion).toBe(1)
  })
})
