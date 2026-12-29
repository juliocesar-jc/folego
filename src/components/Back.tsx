import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { back } from '../router.ts'
import { Icon } from './Icon.tsx'

interface Props {
  onClick?: () => void
  label?: string
  /** Encerra algo em andamento, em vez de só voltar uma tela. */
  leave?: boolean
}

/** A saída de toda tela cheia: mesmo lugar, mesmo tamanho e sempre à vista, inclusive depois de rolar. Esc faz o mesmo. */
export function Back({ onClick = back, label = 'Voltar', leave = false }: Props) {
  const button = useRef<HTMLButtonElement>(null)
  const [away, setAway] = useState(false)
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setAway(!e!.isIntersecting && e!.boundingClientRect.top < 0 && e!.boundingClientRect.width > 0))
    watch.observe(button.current!)
    return () => watch.disconnect()
  }, [])
  // Antes de a tela aparecer: quem aperta Esc assim que a vê não pode ser ignorado.
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open], [aria-expanded="true"]:not(.block-name)')) return
      const at = e.target
      // Quem está escrevendo sai do campo antes de sair da tela.
      if (at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement || at instanceof HTMLSelectElement) return at.blur()
      // Sem isto, o mesmo Esc fecharia a janela que o clique acabou de abrir.
      e.preventDefault()
      button.current?.click()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])
  const face = <><Icon name={leave ? 'close' : 'back'} /><span className="back-word" aria-hidden="true">{leave ? 'Sair' : 'Voltar'}</span></>
  return (
    <>
      <button ref={button} type="button" className="round back" aria-label={label} onClick={onClick}>{face}</button>
      {/* O mesmo botão, ao alcance do dedo. Fica fora do teclado e do leitor de tela, que já têm o de cima. */}
      {away && createPortal(<button type="button" className="round back back-float" tabIndex={-1} aria-hidden="true" onClick={() => button.current?.click()}>{face}</button>, document.body)}
    </>
  )
}
