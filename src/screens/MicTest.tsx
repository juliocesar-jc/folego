import { useCallback, useMemo, useState, useEffect } from 'react'
import { buildHarp, type HarpKey } from '../music/harmonica.ts'
import { MicGate } from '../practice/mic.tsx'
import { useWakeLock } from '../practice/wakelock.ts'
import { loadOldResults, loadResults, report, saveResults, type Result, type Results } from '../results.ts'
import { back, go, swap } from '../router.ts'
import { useStore } from '../store/store.tsx'
import { MicHome } from './MicHome.tsx'
import { Play } from './Play.tsx'
import { Report } from './Report.tsx'

function fullReport(results: Results): string {
  const old = loadOldResults()
  const now = report(results)
  return Object.keys(old).length ? `${now}\n\n${report(old, 'Versão anterior')}` : now
}

/** Tocar livre e testar o reconhecimento de cada gaita. */
export function MicTest({ step }: { step?: string }) {
  const { settings, set } = useStore()
  const [results, setResults] = useState(loadResults)
  const harp = useMemo(() => buildHarp(settings.harp), [settings.harp])
  const pick = (key: HarpKey) => set({ harp: key })
  // O teste é furo a furo. Flauta e escaleta tocam livre em Notas, com a figura delas.
  useEffect(() => { if (settings.instrument !== 'gaita') swap('notas') }, [settings.instrument])
  useWakeLock(step === 'tocar')

  const keep = useCallback((result: Result) => {
    setResults((old) => {
      const next = { ...old, [settings.harp]: result }
      saveResults(next)
      return next
    })
  }, [settings.harp])

  if (step === 'resultado') return <Report text={fullReport(results)} onBack={back} />
  if (step === 'tocar') {
    return (
      <MicGate>
        {(mic) => <Play key={settings.harp} mic={mic} harp={harp} results={results} onResult={keep} onSwitch={pick} onHome={back} />}
      </MicGate>
    )
  }
  return <MicHome harpKey={settings.harp} onPick={pick} onStart={() => go('microfone/tocar')} results={results} onReport={() => go('microfone/resultado')} onBack={back} />
}
