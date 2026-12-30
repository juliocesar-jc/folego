import { BODY_LIMIT, ID_LIMIT, KINDS, PULL_LIMIT, PUSH_LIMIT, RECORD_LIMIT, TRIP, type Change, type SyncAnswer } from '../shared/sync.ts'

/** Teto de registros por conta, contra abuso. São décadas de treino diário. */
const ACCOUNT_LIMIT = 300_000
/** E de tamanho, em bytes: centenas de músicas longas cabem. O banco grátis inteiro tem 500 MB. */
const SIZE_LIMIT = 20_000_000
/** Somar tudo lê a conta inteira: basta conferir de tantos em tantos registros, ou quando chega algo grande. */
const [WEIGH_EVERY, HEAVY] = [200, 50_000]
/** Um relógio adiantado não pode vencer todas as mudanças futuras. */
const CLOCK_SLACK = 5 * 60_000

export function validChanges(v: unknown): v is Change[] {
  return Array.isArray(v) && v.length <= PUSH_LIMIT && v.every((c) =>
    typeof c === 'object' && c !== null && KINDS.includes(c.kind) &&
    typeof c.id === 'string' && c.id.length > 0 && c.id.length <= ID_LIMIT &&
    Number.isSafeInteger(c.updated) && c.updated >= 0 &&
    typeof c.data === 'object' && c.data !== null && JSON.stringify(c.data).length <= RECORD_LIMIT)
}

export async function parseSync(request: Request): Promise<{ since: number; changes: Change[] } | null> {
  const text = await request.text()
  if (text.length > BODY_LIMIT) return null
  try {
    const body = JSON.parse(text) as { since?: unknown; changes?: unknown }
    if (!Number.isSafeInteger(body.since) || (body.since as number) < 0 || !validChanges(body.changes)) return null
    return { since: body.since as number, changes: body.changes }
  } catch {
    return null
  }
}

export async function sync(db: D1Database, user: string, since: number, changes: Change[], now = Date.now()): Promise<SyncAnswer | 'full'> {
  if (changes.length) {
    const top = await db.prepare('SELECT MAX(seq) AS seq FROM records WHERE user_id = ?').bind(user).first<{ seq: number | null }>()
    const at = top?.seq ?? 0
    if (at > ACCOUNT_LIMIT) return 'full'
    const rows = changes.map((c) => ({ ...c, updated: Math.min(c.updated, now + CLOCK_SLACK), data: JSON.stringify(c.data) }))
    const incoming = rows.reduce((n, r) => n + new TextEncoder().encode(r.data).length, 0)
    if (incoming > HEAVY || Math.floor((at + changes.length) / WEIGH_EVERY) > Math.floor(at / WEIGH_EVERY)) {
      // Só o que cresce pode ser recusado: apagar, encurtar e reenviar o que já está lá sempre passa, senão a conta cheia não teria saída.
      const size = await db.prepare(`
        SELECT (SELECT SUM(LENGTH(CAST(data AS BLOB))) FROM records WHERE user_id = ?1) AS total,
          SUM(LENGTH(CAST(j.value ->> 'data' AS BLOB)) - COALESCE(LENGTH(CAST(r.data AS BLOB)), 0)) AS growth
        FROM json_each(?2) AS j LEFT JOIN records AS r ON r.user_id = ?1 AND r.kind = j.value ->> 'kind' AND r.id = j.value ->> 'id'
        WHERE r.id IS NULL OR (j.value ->> 'updated' > r.updated AND r.kind NOT IN ('attempt', 'practice'))`,
      ).bind(user, JSON.stringify(rows)).first<{ total: number | null; growth: number | null }>()
      const growth = size?.growth ?? 0
      if (growth > 0 && (size?.total ?? 0) + growth > SIZE_LIMIT) return 'full'
    }
    // Um comando só: ou entra tudo, ou nada. Treino é registro novo e não muda; no resto, vale a última mudança.
    await db.prepare(`
      WITH last AS MATERIALIZED (SELECT COALESCE(MAX(seq), 0) AS seq FROM records WHERE user_id = ?1)
      INSERT INTO records (user_id, kind, id, data, updated, seq)
      SELECT ?1, j.value ->> 'kind', j.value ->> 'id', j.value ->> 'data', j.value ->> 'updated', last.seq + j.key + 1
      FROM json_each(?2) AS j, last WHERE true
      ON CONFLICT (user_id, kind, id) DO UPDATE SET data = excluded.data, updated = excluded.updated, seq = excluded.seq
      WHERE excluded.updated > records.updated AND records.kind NOT IN ('attempt', 'practice')`,
    ).bind(user, JSON.stringify(rows)).run()
  }
  // Corta por quantidade e por tamanho. O primeiro registro sempre passa, mesmo que seja grande.
  const { results } = await db.prepare(`
    SELECT * FROM (
      SELECT kind, id, data, updated, seq, SUM(LENGTH(data)) OVER (ORDER BY seq) - LENGTH(data) AS before, COUNT(*) OVER () AS found
      FROM (SELECT * FROM records WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT ?)
    ) WHERE before < ? ORDER BY seq`,
  ).bind(user, since, PULL_LIMIT, TRIP).all<{ kind: Change['kind']; id: string; data: string; updated: number; seq: number; found: number }>()
  const found = results[0]?.found ?? 0
  return {
    changes: results.map(({ kind, id, data, updated }) => ({ kind, id, updated, data: JSON.parse(data) as unknown })),
    cursor: results.at(-1)?.seq ?? since,
    more: found === PULL_LIMIT || results.length < found,
  }
}
