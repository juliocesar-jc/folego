// Onde ficam as cópias do banco e por quanto tempo. Usado por copia.mjs e publicar.mjs.
import { existsSync, readdirSync, unlinkSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** O mesmo prazo prometido em Privacidade. */
export const DAYS = 30
export const folder = process.env.FOLEGO_COPIAS ?? join(homedir(), 'folego-copias')
const NAME = /^folego-(\d{4}-\d{2}-\d{2})T\d{2}-\d{2}\.sql$/

/** Só mexe no que tem o nome das nossas cópias. */
export function dropOld() {
  if (!existsSync(folder)) return
  const limit = Date.now() - DAYS * 86_400_000
  const old = readdirSync(folder).filter((n) => Date.parse(n.match(NAME)?.[1] ?? '') < limit)
  for (const n of old) unlinkSync(join(folder, n))
  if (old.length) console.log(old.length === 1 ? 'Uma cópia antiga do banco passou do prazo e foi apagada.' : `${old.length} cópias antigas do banco passaram do prazo e foram apagadas.`)
}
