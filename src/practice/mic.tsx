import { Back } from '../components/Back.tsx'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { MicError, Microphone, type MicProblem } from '../audio/microphone.ts'
import { back } from '../router.ts'
import { Calibrate } from '../screens/Calibrate.tsx'

export const PROBLEMS: Record<MicProblem, string> = {
  denied: 'O microfone está bloqueado. Toque no ícone ao lado do endereço, permita o microfone e tente de novo.',
  missing: 'Não encontrei um microfone neste aparelho.',
  insecure: 'O navegador só libera o microfone em endereços seguros, que começam com https.',
  busy: 'Não consegui abrir o microfone. Feche outros apps que possam estar usando e tente de novo.',
}

interface MicState {
  mic: Microphone | null
  ready: boolean
  opening: boolean
  problem: MicProblem | null
  open: () => Promise<void>
  calibrated: () => void
}

const MicContext = createContext<MicState | null>(null)
export const useMic = () => useContext(MicContext)!

export function MicProvider({ children }: { children: ReactNode }) {
  const [mic, setMic] = useState<Microphone | null>(null)
  const [ready, setReady] = useState(false)
  const [opening, setOpening] = useState(false)
  const [problem, setProblem] = useState<MicProblem | null>(null)

  const open = useCallback(async () => {
    setOpening(true)
    setProblem(null)
    try {
      const opened = await Microphone.open()
      opened.onLost(() => {
        setMic(null)
        setReady(false)
        setProblem('busy')
      })
      setMic(opened)
    } catch (e) {
      setProblem(e instanceof MicError ? e.problem : 'busy')
    } finally {
      setOpening(false)
    }
  }, [])
  const calibrated = useCallback(() => setReady(true), [])

  const value = useMemo(() => ({ mic, ready, opening, problem, open, calibrated }), [mic, ready, opening, problem, open, calibrated])
  return <MicContext value={value}>{children}</MicContext>
}

interface Gate {
  children: (mic: Microphone) => ReactNode
  /** Para onde ir quem não quer ou não pode ligar o microfone. Sem isto, volta uma tela. */
  onLeave?: () => void
  /** Outro jeito de seguir sem microfone. */
  instead?: { label: string; go: () => void }
}

/** Abre e calibra o microfone uma vez por sessão, só quando algo precisa ouvir. */
export function MicGate({ children, onLeave = back, instead }: Gate) {
  const { mic, ready, opening, problem, open, calibrated } = useMic()
  // Sem nenhum toque na página, o navegador não libera o áudio: aí aparece o botão.
  const [canAsk] = useState(() => navigator.userActivation?.hasBeenActive ?? false)
  useEffect(() => {
    if (!mic && !opening && !problem && canAsk) void open()
  }, [mic, opening, problem, canAsk, open])

  if (mic && ready) {
    void mic.context.resume()
    return children(mic)
  }
  if (mic) return <Calibrate mic={mic} onDone={calibrated} onLeave={onLeave} />
  return (
    <main className="calibrate velvet">
      <Back onClick={onLeave} />
      <h1>{problem ? 'Preciso do microfone' : 'Vou ouvir você tocar'}</h1>
      <p role={problem ? 'alert' : undefined}>
        {problem ? PROBLEMS[problem] : 'O som é analisado aqui no aparelho e nunca é enviado.'}
      </p>
      <div className="actions">
        <button className="primary" onClick={open} disabled={opening}>{opening ? 'Abrindo o microfone…' : 'Ligar o microfone'}</button>
        {instead && <button className="quiet" onClick={instead.go}>{instead.label}</button>}
      </div>
    </main>
  )
}
