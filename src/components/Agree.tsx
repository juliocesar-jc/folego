import { useState } from 'react'
import { TERMS_VERSION } from '../../shared/account.ts'
import { useAccount } from '../store/account.tsx'

/** Nada sobe para a conta antes disto. Vale para quem acabou de entrar e quando os textos mudam. */
export function Agree({ onDelete, onLeave }: { onDelete: () => void; onLeave: () => void }) {
  const { refresh } = useAccount()
  const [adult, setAdult] = useState(false)
  const [read, setRead] = useState(false)
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'old'>('idle')
  const agree = async () => {
    setState('busy')
    const r = await fetch('/api/agree', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ version: TERMS_VERSION, adult: true }) }).catch(() => null)
    if (!r?.ok) return setState(r?.status === 400 ? 'old' : 'failed')
    await refresh()
  }
  return (
    <div className="agree">
      <p>Falta um passo para a conta funcionar. Até lá, seus treinos ficam só neste aparelho.</p>
      <label className="keep"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} /><span>Tenho 18 anos ou mais</span></label>
      <label className="keep"><input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} /><span>Li a <a href="#/privacidade">Privacidade</a> e aceito os <a href="#/termos">Termos de uso</a></span></label>
      <div className="actions">
        <button className="primary" disabled={!adult || !read || state === 'busy'} onClick={() => void agree()}>{state === 'busy' ? 'Guardando' : 'Continuar'}</button>
        <button className="quiet" onClick={onLeave}>Sair</button>
        <button className="link" onClick={onDelete}>Apagar a conta</button>
      </div>
      {state === 'failed' && <p className="problem" role="alert">Não consegui guardar. Confira a internet e tente de novo.</p>}
      {state === 'old' && <p className="problem" role="alert">Este aparelho está com uma versão antiga do app. Feche todas as janelas dele, abra de novo e aceite.</p>}
      <p className="hint">Com menos de 18 anos, use o app sem conta: lições, músicas e treinos funcionam igual.</p>
    </div>
  )
}
