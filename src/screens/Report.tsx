import { Back } from '../components/Back.tsx'
import { useState } from 'react'
import { downloadSounds, soundCount } from '../sounds.ts'

export function Report({ text, onBack }: { text: string; onBack: () => void }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }
  return (
    <main className="report">
      <Back onClick={onBack} />
      <h1>Resultado do teste</h1>
      <p>É o que o app ouviu em cada nota pedida. Se um furo falhar sempre, copie e mande para quem cuida do app.</p>
      <pre tabIndex={0}>{text}</pre>
      <div className="actions">
        <button className="primary" onClick={copy}>{status === 'copied' ? 'Copiado' : 'Copiar resultado'}</button>
        {soundCount() > 0 && <button className="quiet" onClick={downloadSounds}>Baixar {soundCount()} sons do teste</button>}
      </div>
      <p role="status">{status === 'failed' && 'Não consegui copiar. Selecione o texto acima e copie.'}</p>
    </main>
  )
}
