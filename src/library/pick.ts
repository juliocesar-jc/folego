import type { Source } from '../import/batch.ts'

/** Pasta escolhida por engano, como a do sistema, não pode prender a tela. */
const MOST = 20_000

/** Escolhidos no seletor: na escolha de pasta, cada um vem com o caminho dentro dela. */
export const sourcesOf = (files: Iterable<File>): Source[] => Array.from(files, (file) => ({ file, path: file.webkitRelativePath || file.name }))

const entries = (reader: FileSystemDirectoryReader) => new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no))
const fileOf = (entry: FileSystemFileEntry) => new Promise<File>((ok, no) => entry.file(ok, no))

/** Soltos na tela, com pastas dentro de pastas. Os itens somem quando o evento acaba: a leitura deles vem antes de qualquer espera. */
export async function dropped(data: DataTransfer): Promise<Source[]> {
  const roots = Array.from(data.items, (i) => (i.kind === 'file' ? i.webkitGetAsEntry() : null)).filter((e) => !!e)
  if (!roots.length) return sourcesOf(data.files)
  const loose = sourcesOf(data.files)
  if (roots.every((r) => r.isFile)) return loose
  const out: Source[] = []
  const walk = async (entry: FileSystemEntry) => {
    if (out.length >= MOST) return
    if (entry.isFile) {
      const file = await fileOf(entry as FileSystemFileEntry).catch(() => null)
      if (file) out.push({ file, path: entry.fullPath.slice(1) })
      return
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader()
    // O navegador entrega a pasta em porções de cem.
    for (let some = await entries(reader).catch(() => []); some.length; some = await entries(reader).catch(() => [])) {
      for (const e of some) await walk(e)
    }
  }
  for (const root of roots) await walk(root)
  return out
}
