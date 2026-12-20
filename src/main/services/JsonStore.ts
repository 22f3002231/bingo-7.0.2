import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/**
 * A tiny dependency-free JSON document store.
 *
 * The rewrite stores a single, schema-validated workspace document. Writes are
 * synchronous and atomic (write to a sibling file, then rename) which keeps
 * IPC mutations deterministic and makes the store easy to test without
 * Electron. It is intentionally small: replace it with SQLite later without
 * touching renderer code because all access goes through the repository.
 */
export class JsonStore<T> {
  private data: T
  private readonly filePath: string
  private readonly validate: (input: unknown) => T
  private readonly createDefault: () => T
  private recoveredFromCorruption = false
  private recoveryBackupPath: string | null = null

  constructor(filePath: string, validate: (input: unknown) => T, createDefault: () => T) {
    this.filePath = filePath
    this.validate = validate
    this.createDefault = createDefault
    this.data = this.load()
  }

  get recovered(): boolean {
    return this.recoveredFromCorruption
  }

  get recoveredBackupPath(): string | null {
    return this.recoveryBackupPath
  }

  snapshot(): T {
    return structuredClone(this.data)
  }

  replace(next: T): T {
    const validated = this.validate(next)
    this.write(validated)
    this.data = validated
    return this.snapshot()
  }

  mutate(mutator: (draft: T) => void): T {
    const draft = structuredClone(this.data)
    mutator(draft)
    return this.replace(draft)
  }

  reset(): T {
    return this.replace(this.createDefault())
  }

  private load(): T {
    if (!existsSync(this.filePath)) {
      const fresh = this.validate(this.createDefault())
      this.write(fresh)
      return fresh
    }

    try {
      const parsed: unknown = JSON.parse(readFileSync(this.filePath, 'utf8'))
      return this.validate(parsed)
    } catch (error) {
      // Never silently destroy a user's data. Keep the unreadable document and
      // start a fresh one; callers can surface store.recovered in diagnostics.
      const backup = `${this.filePath}.corrupt-${Date.now()}`
      try {
        renameSync(this.filePath, backup)
        this.recoveryBackupPath = backup
      } catch {
        // If the rename is not possible, the fresh document below still wins.
      }
      this.recoveredFromCorruption = true
      console.warn(`[store] Could not read ${this.filePath}; moved it to ${backup}`, error)
      const fresh = this.validate(this.createDefault())
      this.write(fresh)
      return fresh
    }
  }

  private write(value: T): void {
    mkdirSync(dirname(this.filePath), { recursive: true })
    const tempPath = `${this.filePath}.${process.pid}.tmp`
    writeFileSync(tempPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
    renameSync(tempPath, this.filePath)
  }
}
