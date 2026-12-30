import { dayKey } from '../coach/days.ts'
import { db, exportData } from './db.ts'

/** Lê cada tabela por conta própria: uma estragada não impede de salvar as outras. */
async function rescue(): Promise<Blob> {
  const read = (name: string) => db.table(name).toArray().catch(() => [] as unknown[])
  const [attempts, practice, notes, workouts, songs, settings] = await Promise.all(['attempts', 'practice', 'notes', 'workouts', 'songs', 'settings'].map(read))
  if (![attempts, practice, notes, workouts, songs, settings].some((t) => t?.length)) throw new Error('nada para copiar')
  return new Blob([JSON.stringify({
    app: 'folego', version: 2, attempts, practice, notes, workouts,
    songs: (songs as { song?: unknown }[]).flatMap((s) => s?.song ?? []),
    settings: Object.fromEntries((settings as { key: string; value: unknown }[]).map((s) => [s.key, s.value])),
  }, null, 1)], { type: 'application/json' })
}

/** Baixa a cópia do progresso. Serve também quando a tela quebrou. */
export async function downloadCopy(): Promise<void> {
  const url = URL.createObjectURL(await exportData().catch(rescue))
  Object.assign(document.createElement('a'), { href: url, download: `folego-${dayKey(new Date())}.json` }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
