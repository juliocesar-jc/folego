import { useEffect, useState } from 'react'

/** Endereços depois do #: funcionam offline e o botão voltar do Android faz o esperado. */
const read = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)

export function useRoute(): string[] {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const change = () => {
      setRoute(read())
      scrollTo(0, 0)
    }
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  return route
}

let moves = 0

export function go(path: string) {
  moves++
  location.hash = `/${path}`
}

/** Volta uma tela; se o app foi aberto direto nela, vai para o início. */
export function back() {
  if (moves > 0) {
    moves--
    history.back()
  } else location.replace('#/')
}
