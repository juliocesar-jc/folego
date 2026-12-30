import './ensemble.css'

/** Um volume deslizante, de 0 a 1. `say` é o que o leitor de tela diz no lugar da porcentagem. */
export function Fader({ label, value, onChange, say }: { label: string; value: number; onChange: (v: number) => void; say?: string }) {
  return (
    <label className="fader">
      <span>{label}</span>
      <span className="fader-track" style={{ '--part': value } as React.CSSProperties}>
        <input type="range" min={0} max={1} step={0.05} value={value} aria-valuetext={say ?? `${Math.round(value * 100)}%`} onChange={(e) => onChange(Number(e.target.value))} />
      </span>
    </label>
  )
}
