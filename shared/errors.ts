/** Um erro do app como ele viaja e fica guardado: o defeito, nunca o que a pessoa escreveu ou tocou. */
export interface AppError {
  /** Só o nome da tela, sem a música, a pessoa ou o texto do endereço. */
  screen: string
  message: string
  stack: string
}

export interface StoredError extends AppError {
  id: string
  first_at: number
  last_at: number
  times: number
}

export const ERROR_DAYS = 30
const [MESSAGE, STACK, SCREEN] = [200, 600, 40]

/** Cada par de aspas, com o que as abre e fecha. Apóstrofo entre letras, como em “can't”, não é aspa. */
const PAIRS: [open: string, close: string][] = [['"', '"'], ['`', '`'], ['“', '”'], ['‘', '’'], ["(?<![\\p{L}\\d])'", "'(?![\\p{L}\\d])"]]
/** Aqui, até uma palavra só pode ser o texto que a pessoa escreveu. */
const PARSING = /JSON|Unexpected (token|identifier|string)/

/**
 * Nome de variável ajuda a achar o defeito; qualquer outra coisa entre aspas pode ser texto da pessoa.
 * Na dúvida, corta demais: da primeira aspa até a última do mesmo tipo.
 */
function quoted(text: string): string {
  const kept: string[] = []
  let out = text.replace(/[\u0000-\u0008]/g, '')
  for (const [open, close] of PAIRS) {
    if (!PARSING.test(text)) out = out.replace(new RegExp(`${open}[\\w$.]{1,40}${close}`, 'gu'), (ok) => `\u0001${kept.push(ok) - 1}\u0002`)
    out = out.replace(new RegExp(`${open}.*${close}`, 'gsu'), '\u0003').replace(new RegExp(`${open}.*$`, 'su'), '\u0003')
  }
  return out.replace(/\u0003/g, '"…"').replace(/\u0001(\d+)\u0002/g, (_, i: string) => kept[Number(i)]!)
}

export const cleanMessage = (text: string) => quoted(text)
  .replace(/\S+@\S+/g, '…')
  .replace(/https?:\/\/\S+/g, (url) => url.match(/\/(assets\/[\w.-]+)/)?.[1] ?? '…')
  .replace(/\?\S+/g, '?…')
  .replace(/\s+/g, ' ').trim().slice(0, MESSAGE)

/** Só função, arquivo e linha. A primeira linha da pilha repete a mensagem e fica de fora. */
export const cleanStack = (text: string) => text.split('\n').flatMap((line) => {
  const place = line.match(/([\w.-]+\.(?:js|ts|tsx|mjs)(?:\?[\w=&]*)?:\d+(?::\d+)?)\)?\s*$/)?.[1]
  if (!place) return []
  const name = line.match(/^\s*at (?:async )?([\w$.<>]{1,60}) \(/)?.[1] ?? line.match(/^([\w$.<>]{1,60})@/)?.[1]
  return `${name ? `${name} ` : ''}${place.replace(/\?[\w=&]*/, '')}`
}).slice(0, 5).join('\n').slice(0, STACK)

export const cleanScreen = (text: string) => text.replace(/[^\w-]/g, '').slice(0, SCREEN) || 'hoje'
