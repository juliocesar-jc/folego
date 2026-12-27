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
      <h1>Resultado da prova</h1>
      <p>Copie e cole na nossa conversa. Com ele, dá para ajustar o que o app ainda erra.</p>
      <pre tabIndex={0}>{text}</pre>
      <div className="actions">
        <button className="primary" onClick={copy}>{status === 'copied' ? 'Copiado' : 'Copiar resultado'}</button>
        {soundCount() > 0 && <button className="quiet" onClick={downloadSounds}>Baixar {soundCount()} sons do teste</button>}
        <button className="quiet" onClick={onBack}>Voltar</button>
      </div>
      <p role="status">{status === 'failed' && 'Não consegui copiar. Selecione o texto acima e copie.'}</p>
    </main>
  )
}
