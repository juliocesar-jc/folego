import type { AccountInfo } from '../../shared/account.ts'
import { ID_LIMIT, PUSH_LIMIT, RECORD_LIMIT, TRIP, type Change, type Kind, type SyncAnswer } from '../../shared/sync.ts'
import { db, fits, isNote, isSong, LOCAL_SETTINGS, TABLE_OF, type Settings } from './db.ts'
import { JOINED, same } from './merge.ts'

/** Com qual conta este aparelho está ligado e até onde já leu. */
interface Link {
  user: string
  cursor: number
}
const KEY = 'folego:conta'
export const readLink = (): Link | null => JSON.parse(localStorage.getItem(KEY) ?? 'null') as Link | null
const saveLink = (link: Link) => localStorage.setItem(KEY, JSON.stringify(link))
export const forgetLink = () => localStorage.removeItem(KEY)

/** null: sem internet ou sem servidor, como no computador de desenvolvimento. */
export async function accountInfo(): Promise<AccountInfo | null> {
  try {
    const r = await fetch('/api/account')
    return r.ok && r.headers.get('content-type')?.includes('json') ? ((await r.json()) as AccountInfo) : null
  } catch {
    return null
  }
}

type Row = Record<string, unknown>
/** Data estranha, de um arquivo editado à mão, vira zero: o servidor recusaria o lote inteiro. */
export const updatedOf = (kind: Kind, row: Row): number => {
  const at = kind === 'attempt' || kind === 'practice' ? row.at : row.updated
  return Number.isSafeInteger(at) && (at as number) > 0 ? (at as number) : 0
}

/** Primeira vez nesta conta: tudo o que já existe aqui precisa subir. */
async function queueAll() {
  for (const [kind, name] of Object.entries(TABLE_OF) as [Kind, string][]) {
    const ids = (await db.table(name).toCollection().primaryKeys()) as string[]
    const shared = kind === 'setting' ? ids.filter((id) => !LOCAL_SETTINGS.includes(id as keyof Settings)) : ids
    await db.pending.bulkPut(shared.map((id) => ({ key: `${kind}:${id}`, kind, id })))
  }
}

async function nextBatch(skip: Set<string>): Promise<Change[]> {
  const waiting = (await db.pending.toArray()).filter((p) => !skip.has(p.key))
  const batch: Change[] = []
  let size = 0
  for (const { key, kind, id } of waiting) {
    const data = (await db.table(TABLE_OF[kind]).get(id)) as Row | undefined
    if (!data) {
      await db.pending.delete(key)
      continue
    }
    const length = JSON.stringify(data).length
    if (length > RECORD_LIMIT || id.length > ID_LIMIT) {
      skip.add(key)
      continue
    }
    if (batch.length === PUSH_LIMIT || (batch.length && size + length > TRIP)) break
    size += length + 200
    batch.push({ kind, id, updated: updatedOf(kind, data), data })
  }
  return batch
}

/** Tira da fila só o que não mudou de novo enquanto subia. */
const confirmSent = (batch: Change[]) =>
  db.transaction('rw', [db.pending, ...Object.values(TABLE_OF).map((t) => db.table(t))], async () => {
    for (const c of batch) {
      const now = (await db.table(TABLE_OF[c.kind]).get(c.id)) as Row | undefined
      if (!now || updatedOf(c.kind, now) === c.updated) await db.pending.delete(`${c.kind}:${c.id}`)
    }
  })

/** O que chega veio de outro aparelho, talvez com outra versão do app: só entra o que esta entende. */
export function understood({ kind, id, data }: Change): boolean {
  const row = data as Row
  switch (kind) {
    case 'attempt': return row.id === id && typeof row.score === 'number' && typeof row.day === 'string'
    case 'practice': return row.id === id && typeof row.seconds === 'number' && typeof row.day === 'string'
    case 'song': return row.id === id && (row.song === null || isSong(row.song))
    case 'workout': return row.id === id && typeof row.name === 'string' && Array.isArray(row.blocks)
    case 'note': return row.id === id && isNote(row)
    case 'setting': return row.key === id && fits(id, row.value) && !LOCAL_SETTINGS.includes(id)
    default: return false
  }
}

/** Duas versões de uma marca pessoal: junta. `back` é quando a conta ainda não tem o resultado e ele precisa voltar para lá. */
export function joined(id: string, mine: Row, theirs: Row): { row: Row; back: boolean } {
  const [a, b] = [updatedOf('setting', mine), updatedOf('setting', theirs)]
  const value = a > b ? JOINED[id]!(theirs.value, mine.value) : JOINED[id]!(mine.value, theirs.value)
  const back = !same(value, theirs.value)
  return { row: back ? { key: id, value, updated: Math.max(a, b) + 1 } : theirs, back }
}

async function apply(changes: Change[]): Promise<{ changed: number; back: boolean }> {
  let changed = 0
  let back = false
  await db.transaction('rw', [db.pending, ...Object.values(TABLE_OF).map((t) => db.table(t))], async () => {
    for (const c of changes) {
      if (!understood(c)) continue
      const table = db.table(TABLE_OF[c.kind])
      const mine = (await table.get(c.id)) as Row | undefined
      if (mine && c.kind === 'setting' && JOINED[c.id]) {
        const join = joined(c.id, mine, c.data as Row)
        if (join.back) {
          back = true
          await db.pending.put({ key: `setting:${c.id}`, kind: 'setting', id: c.id })
        }
        if (!same(join.row.value, mine.value)) changed++
        await table.put(join.row)
        continue
      }
      if (mine && (c.kind === 'attempt' || c.kind === 'practice' || updatedOf(c.kind, mine) >= c.updated)) continue
      await table.put(c.data)
      changed++
    }
  })
  return { changed, back }
}

export type SyncResult = { state: 'done'; changed: number; tooBig: number } | { state: 'other' | 'signed-out' | 'terms' | 'offline' | 'full' }

/** Sobe o que falta e baixa o que mudou. `join` aceita juntar este aparelho a uma conta diferente da anterior. */
export async function syncNow(user: string, join = false): Promise<SyncResult> {
  let link = readLink()
  if (link && link.user !== user && !join) return { state: 'other' }
  if (!link || link.user !== user) {
    await queueAll()
    saveLink((link = { user, cursor: 0 }))
  }
  let changed = 0
  const skip = new Set<string>()
  // Lê a conta antes de enviar: assim as marcas dos dois lados se juntam aqui, em vez de a mais nova apagar a outra lá.
  let caught = false
  for (;;) {
    const batch = caught ? await nextBatch(skip) : []
    let r: Response
    try {
      r = await fetch('/api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ since: link.cursor, changes: batch }) })
    } catch {
      return { state: 'offline' }
    }
    if (r.status === 401) return { state: 'signed-out' }
    // Os textos mudaram com o app aberto.
    if (r.status === 409) return { state: 'terms' }
    if (r.status === 507) return { state: 'full' }
    if (!r.ok) return { state: 'offline' }
    const answer = (await r.json()) as SyncAnswer
    await confirmSent(batch)
    const applied = await apply(answer.changes)
    changed += applied.changed
    // Só avança depois de gravar: se o app fechar no meio, relê em vez de perder.
    saveLink((link = { user, cursor: answer.cursor }))
    if (caught && !batch.length && !answer.more && !applied.back) return { state: 'done', changed, tooBig: skip.size }
    if (!answer.more) caught = true
  }
}
