import { useEffect, useMemo, useRef, useState } from 'react'
import { barReport, barsName, hardestPart, meanOf } from '../coach/bars.ts'
import { PASS, type SongMode } from '../coach/progress.ts'
import type { Arrangement } from '../music/arrange.ts'
import { barsOf, type Song } from '../music/song.ts'
import { useExcerpt } from '../practice/useExcerpt.ts'
import { useStore } from '../store/store.tsx'
import { Icon } from './Icon.tsx'
import { SongMapPicker } from './SongMap.tsx'

type Part = [number, number]

interface Props {
  song: Song
  arrangement: Arrangement
  value: Part | null
  onChange: (part: Part | null) => void
  suggested: SongMode
  onTrain: (mode: SongMode | 'subir', part: Part) => void
}

const upper = (s: string) => s[0]!.toUpperCase() + s.slice(1)

/** O mapa da música e o que fazer com o trecho escolhido. Sem escolha, o app já propõe o mais difícil. */
export function Study({ song, arrangement, value, onChange, suggested, onTrain }: Props) {
  const { attempts, instrument: inst } = useStore()
  const total = barsOf(song)
  const marks = useMemo(() => barReport(song.id, attempts, inst.id, total), [song.id, attempts, inst.id, total])
  const hard = useMemo(() => hardestPart(marks), [marks])
  const part = value ?? hard
  const excerpt = useExcerpt(song, arrangement, part)
  const known = marks.some((m) => m !== null)
  const mean = value && meanOf(marks, value)

  const [idle, how] = hard
    ? [`O mais difícil está ${hard[1] - hard[0] === 1 ? 'no' : 'nos'} ${barsName(hard)}`, 'Quanto mais cheio o compasso, mais certo ele saiu. Toque em um para treinar só ele, ou arraste por vários.']
    : known ? ['Cada compasso no lugar', 'Toque em um para treinar só ele, ou arraste por vários.']
      : ['A música, compasso por compasso', 'Toque em um para treinar só ele, ou arraste por vários. Cada um enche conforme você acerta.']
  const found = mean === null ? 'Você ainda não tocou este trecho.' : mean >= PASS ? `Precisão ${mean}. Já está no lugar.` : `Precisão ${mean} nas últimas vezes.`
  // Trecho se estuda devagar; quem já toca a música inteira sobe pela escada.
  const mode = suggested === 'learn' ? 'learn' : 'slow'

  // No celular os botões ficam abaixo do mapa: assim que a escolha para de mudar, eles aparecem.
  const doing = useRef<HTMLDivElement>(null)
  const chosen = value?.join('-')
  // Com o dedo no mapa, a página fica parada: deslizar no meio do arrasto trocaria o compasso debaixo dele.
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!held) return
    const free = () => setHeld(false)
    addEventListener('pointerup', free)
    addEventListener('pointercancel', free)
    return () => {
      removeEventListener('pointerup', free)
      removeEventListener('pointercancel', free)
    }
  }, [held])
  useEffect(() => {
    if (!chosen || held) return
    const id = setTimeout(() => doing.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 450)
    return () => clearTimeout(id)
  }, [chosen, held])

  return (
    <section className="study" aria-label="Mapa da música" onPointerDownCapture={() => setHeld(true)}>
      <div className="study-head">
        <h2>{value ? upper(barsName(value)) : idle}</h2>
        <h2 className="ghost" aria-hidden="true">{idle}</h2>
      </div>
      <SongMapPicker id={song.id} song={arrangement} marks={marks} hard={hard} value={value} onChange={onChange} />
      <p className="study-say" role="status">{value ? found : how}</p>
      {part && (
        <div className="study-go" ref={doing}>
          <button className="primary" onClick={() => onTrain(mode, part)}>{value ? 'Treinar este trecho' : 'Treinar o mais difícil'}</button>
          <button className="quiet" onClick={() => onTrain('subir', part)}><Icon name="stairs" />Subir o andamento</button>
          <button className="quiet" onClick={excerpt.toggle}><Icon name={excerpt.playing ? 'pause' : 'play'} fill />{excerpt.playing ? 'Parar' : 'Ouvir'}</button>
          {value && <button className="link" onClick={() => onChange(null)}>Voltar à música inteira</button>}
        </div>
      )}
    </section>
  )
}
