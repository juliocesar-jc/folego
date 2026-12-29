import { useState } from 'react'
import { enterWithGoogle } from '../store/enter.ts'

/** Entrar com Google, onde quer que apareça. Mostra a espera e o motivo se falhar. */
export function Enter({ className = 'primary', children = 'Entrar com Google' }: { className?: string; children?: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const enter = () => {
    setState('busy')
    enterWithGoogle().catch(() => setState('failed'))
  }
  return (
    <>
      <button className={className} disabled={state === 'busy'} onClick={enter}>{state === 'busy' ? 'Abrindo o Google' : children}</button>
      {state === 'failed' && <p className="hint" role="alert">Não consegui falar com o servidor. Confira a internet e tente de novo.</p>}
    </>
  )
}
