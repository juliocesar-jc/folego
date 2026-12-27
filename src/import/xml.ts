import { ImportError } from './tune.ts'

/** Um elemento de XML. Só o bastante para ler partituras. */
export interface El {
  name: string
  attrs: Record<string, string>
  children: El[]
  text: string
}

const DEEPEST = 200
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decode = (s: string) => (s.includes('&') ? s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,4}));/gi, (all, ten?: string, hex?: string, name?: string) => {
  const code = ten ? Number(ten) : hex ? parseInt(hex, 16) : 0
  return name ? NAMED[name] ?? all : code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
}) : s)

/**
 * Lê o XML sem o DOMParser, que não existe dentro de um Worker. Não segue DOCTYPE nem entidades de fora:
 * um arquivo malicioso não consegue crescer aqui dentro.
 */
export function readXml(source: string): El {
  const top: El = { name: '', attrs: {}, children: [], text: '' }
  const open = [top]
  const bad = () => new ImportError('Esta partitura está incompleta ou danificada.')
  const past = (mark: string, from: number) => {
    const at = source.indexOf(mark, from)
    if (at < 0) throw bad()
    return at + mark.length
  }
  let at = 0
  while (at < source.length) {
    const here = open.at(-1)!
    const lt = source.indexOf('<', at)
    if (lt !== at) {
      const text = source.slice(at, lt < 0 ? undefined : lt)
      if (text.trim()) here.text += decode(text)
      if (lt < 0) break
    }
    if (source.startsWith('<!--', lt)) at = past('-->', lt)
    else if (source.startsWith('<![CDATA[', lt)) {
      at = past(']]>', lt)
      here.text += source.slice(lt + 9, at - 3)
    } else if (source[lt + 1] === '?') at = past('?>', lt)
    else if (source[lt + 1] === '!') {
      // O DOCTYPE pode trazer declarações entre colchetes: pula tudo.
      const end = past('>', lt)
      const inner = source.indexOf('[', lt)
      at = inner >= 0 && inner < end ? past('>', past(']', inner)) : end
    } else if (source[lt + 1] === '/') {
      at = past('>', lt)
      if (open.length < 2 || source.slice(lt + 2, at - 1).trim() !== here.name) throw bad()
      open.pop()
    } else {
      let end = lt + 1
      for (let quote = ''; end < source.length && (quote || source[end] !== '>'); end++) {
        const c = source[end]!
        if (quote ? c === quote : c === '"' || c === "'") quote = quote ? '' : c
      }
      if (end >= source.length) throw bad()
      const closed = source[end - 1] === '/'
      const tag = source.slice(lt + 1, closed ? end - 1 : end)
      const name = /^[^\s/]+/.exec(tag)?.[0]
      if (!name || open.length > DEEPEST) throw bad()
      const attrs: Record<string, string> = {}
      if (tag.length > name.length) for (const m of tag.matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[m[1]!] = decode(m[2] ?? m[3]!)
      const el: El = { name, attrs, children: [], text: '' }
      here.children.push(el)
      if (!closed) open.push(el)
      at = end + 1
    }
  }
  if (open.length > 1 || !top.children[0]) throw bad()
  return top.children[0]
}

export const kid = (el: El | undefined, name: string): El | undefined => el?.children.find((c) => c.name === name)
export const kids = (el: El | undefined, name: string): El[] => el?.children.filter((c) => c.name === name) ?? []
/** Texto no fim de um caminho: `textAt(nota, 'pitch', 'step')`. */
export const textAt = (el: El | undefined, ...path: string[]): string => path.reduce(kid, el)?.text.trim() ?? ''
