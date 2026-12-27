const KEY = 'folego-recebido'

/**
 * O menu "Compartilhar" do celular abre o app com o texto na busca do endereço.
 * Guarda o texto e abre a tela de colar, sem deixar a tablatura no endereço.
 */
export function receiveShared() {
  const search = new URLSearchParams(location.search)
  const text = search.get('texto')
  if (text === null) return
  sessionStorage.setItem(KEY, text.slice(0, 20_000))
  const title = (search.get('titulo') ?? '').slice(0, 120)
  history.replaceState(null, '', `/#/adicionar/colar${title ? `/${encodeURIComponent(title)}` : ''}`)
}

/** O texto recebido vale uma vez. */
export function takeShared(): string {
  const text = sessionStorage.getItem(KEY) ?? ''
  sessionStorage.removeItem(KEY)
  return text
}
