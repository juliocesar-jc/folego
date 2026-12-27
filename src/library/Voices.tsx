import { Icon } from '../components/Icon.tsx'
import type { Choice } from '../import/batch.ts'
import type { useHear } from './useHear.ts'

/** As faixas do arquivo, da mais provável para a menos: ouvir ajuda mais do que o nome. */
export function Voices({ choices, at, onPick, hear }: { choices: Choice[]; at: number; onPick: (at: number) => void; hear: ReturnType<typeof useHear> }) {
  return (
    <fieldset className="voices">
      <legend>Qual faixa é a melodia?</legend>
      <ul>
        {choices.map(({ name, song, fit }, i) => {
          const key = `${song.id}/${i}`
          const on = hear.on === key
          return (
            <li key={key}>
              <button className="round" aria-label={`${on ? 'Parar' : 'Ouvir'} ${name}`} onClick={() => void hear.toggle(key, song)}><Icon name={on ? 'pause' : 'play'} fill /></button>
              <label><span><strong>{name}</strong><small>{fit.notes} notas{fit.missing > 0 && `, ${fit.missing} não cabem`}</small></span><input type="radio" name="faixa" checked={i === at} onChange={() => onPick(i)} /></label>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}
