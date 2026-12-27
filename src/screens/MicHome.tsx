import { HarpPicker } from '../components/HarpPicker.tsx'
import { Icon } from '../components/Icon.tsx'
import { Showcase, SHOWCASE_EDGE } from '../components/Showcase.tsx'
import { buildHarp, type HarpKey } from '../music/harmonica.ts'
import { score } from '../music/trial.ts'
import { overall, percent, type Results } from '../results.ts'

interface Props {
  harpKey: HarpKey
  onPick: (k: HarpKey) => void
  onStart: () => void
  results: Results
  onReport: () => void
  onBack: () => void
}

export function MicHome({ harpKey, onPick, onStart, results, onReport, onBack }: Props) {
  const harp = buildHarp(harpKey)
  const sum = overall(results)
  return (
    <main className="page">
      <header className="placard field-band bleed" style={{ background: SHOWCASE_EDGE.gaita }}>
        <Showcase of="gaita" view="hero" />
        <div>
          <button className="round" aria-label="Voltar" onClick={onBack}><Icon name="back" /></button>
          <h1>Tocar livre</h1>
          <p>Sopre qualquer furo e veja que nota saiu. Depois, teste o ouvido do app em cada gaita.</p>
        </div>
      </header>
      <section className="card mic-home">
        <h2 id="pick">Qual gaita está com você?</h2>
        <p className="hint">A letra vem gravada na tampa.</p>
        <HarpPicker
          value={harpKey}
          onPick={onPick}
          labelledBy="pick"
          extra={(key) => {
            const r = results[key]
            const s = r && score(r.items)
            return s && <span className="harp-score">{s.tried ? `${s.ok} de ${s.tried}` : 'pulada'}</span>
          }}
        />
        <button className="primary" onClick={onStart}>Tocar com a gaita em {harp.label.name}</button>
        <p className="hint">O som é analisado aqui no aparelho e nunca é enviado.</p>
        {sum.harps > 0 && (
          <div className="progress-card">
            <p>
              <strong>{sum.harps} de 7 gaitas testadas.</strong>{' '}
              {sum.tried > 0 && `Reconheci ${sum.ok} de ${sum.tried} notas (${percent(sum.rate)}).`}{' '}
              {sum.passed ? 'A meta de 95% foi alcançada!' : 'A meta é 95%, com as 7 gaitas.'}
            </p>
            <button className="quiet" onClick={onReport}>Ver resultado para copiar</button>
          </div>
        )}
      </section>
    </main>
  )
}
