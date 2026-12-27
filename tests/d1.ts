import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

/** D1 sobre o SQLite do Node, com as migrações reais. */
export function makeD1(): D1Database {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  const dir = fileURLToPath(new URL('../worker/migrations/', import.meta.url).href)
  for (const f of readdirSync(dir).toSorted()) db.exec(readFileSync(dir + f, 'utf8'))
  const prepare = (sql: string) => {
    let args: SQLInputValue[] = []
    // O D1 aceita ?1 repetido com um valor só; aqui é preciso passar por nome.
    const run = () => {
      const s = db.prepare(sql)
      if (s.columns().length) return { results: s.all(...args), meta: { changes: 0 } }
      const r = s.run(...args)
      return { results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }
    }
    const q = {
      bind: (...a: unknown[]) => ((args = a.map((v) => (v instanceof Date ? v.toISOString() : typeof v === 'boolean' ? Number(v) : v) as SQLInputValue)), q),
      all: async () => ({ success: true, ...run() }),
      run: async () => ({ success: true, ...run() }),
      first: async () => run().results[0] ?? null,
      raw: async () => run().results.map((r) => Object.values(r)),
    }
    return q
  }
  const batch = async (list: { run: () => Promise<unknown> }[]) => {
    db.exec('BEGIN')
    try {
      const out = []
      for (const q of list) out.push(await q.run())
      db.exec('COMMIT')
      return out
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  return { prepare, batch, exec: async (sql: string) => db.exec(sql) } as unknown as D1Database
}
