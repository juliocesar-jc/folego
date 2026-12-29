import './stopped.css'

/** A contagem parou e recomeçar sozinho não resolveu: dizer isso é melhor do que esperar para sempre. */
export function Stopped({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="stopped" role="alert">
      <p>A contagem travou. Confira se o som do aparelho está livre.</p>
      <button className="primary" onClick={onRetry}>Tentar de novo</button>
    </div>
  )
}
