import { useEffect, useRef, type ReactNode } from 'react'
import { overlay } from '../router.ts'

/** Janela de escolha. O <dialog> nativo já cuida do foco e da tecla Esc. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const dialog = box.current!
    const from = document.activeElement
    dialog.showModal()
    const release = overlay(() => close.current())
    return () => {
      release()
      dialog.close()
      // Fechou com a tela ainda ali: o teclado continua de onde a janela abriu.
      if (from instanceof HTMLElement && from.isConnected && from.checkVisibility()) from.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={box}
      className="sheet paper"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="sheet-body"><h2>{title}</h2>{children}</div>
    </dialog>
  )
}
