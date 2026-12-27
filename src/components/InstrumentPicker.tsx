import { INSTRUMENT_IDS, INSTRUMENTS } from '../music/instrument.ts'
import { useStore } from '../store/store.tsx'
import { Photo } from './Photo.tsx'

/** Troca o instrumento do app inteiro. */
export function InstrumentPicker() {
  const { settings, set } = useStore()
  return (
    <div className="instruments" role="group" aria-label="Instrumento">
      {INSTRUMENT_IDS.map((id) => (
        <button key={id} aria-pressed={settings.instrument === id} onClick={() => set({ instrument: id })}>
          <Photo of={id} mini />
          <span>{INSTRUMENTS[id].name}</span>
        </button>
      ))}
    </div>
  )
}
