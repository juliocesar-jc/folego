import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon.tsx'
import { findSong } from '../content/songs.ts'
import { ImportError, type Tune } from '../import/tune.ts'
import { readAnyText, readFile, type Loaded } from '../import/file.ts'
import type { Pasted } from '../import/text.ts'
import { blankDraft, draftOf, type Draft } from '../library/draft.ts'
import { Editor } from '../library/Editor.tsx'
import { Preview } from '../library/Preview.tsx'
import { TapRhythm } from '../library/TapRhythm.tsx'
import { Transcribe } from '../library/Transcribe.tsx'
import type { Song } from '../music/song.ts'
import { MicGate } from '../practice/mic.tsx'
import { back, go } from '../router.ts'
import { takeShared } from '../shared.ts'
import { useStore } from '../store/store.tsx'

const Photo = lazy(() => import('../library/Photo.tsx'))

type Step =
  | { at: 'choose' }
  | { at: 'paste' }
  | { at: 'preview'; tune: Tune; origin: string }
  | { at: 'rhythm'; pasted: Pasted }
  | { at: 'mic' }
  | { at: 'photo' }
  | { at: 'edit'; draft: Draft }

const EXAMPLE = '6 6 6 -5 5 5\n6 6 6 -5 5 5'

const START: Record<string, Step> = { colar: { at: 'paste' }, microfone: { at: 'mic' }, foto: { at: 'photo' } }

/** Uma música nova: arquivo, texto, foto, microfone ou nota por nota. Quem veio da busca já traz nome e artista. */
export function AddSong({ edit, how = '', title = '', author = '' }: { edit?: string; how?: string; title?: string; author?: string }) {
  const about = useMemo(() => ({ title, author }), [title, author])
  const { instrument: inst, saveSong } = useStore()
  const [step, setStep] = useState<Step>(() => {
    const song = edit ? findSong(edit) : undefined
    return song?.own ? { at: 'edit', draft: draftOf(song) } : START[how] ?? { at: 'choose' }
  })
  const [text, setText] = useState(() => (how === 'colar' ? takeShared() : ''))
  const [problem, setProblem] = useState('')
  const [skipped, setSkipped] = useState<string[]>([])
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const save = (song: Song) => {
    saveSong(song)
    go(`musica/${song.id}`)
  }
  const receive = (loaded: Loaded, origin: string) => {
    setProblem('')
    if (loaded.kind === 'tune') return setStep({ at: 'preview', tune: loaded.tune, origin })
    setSkipped(loaded.pasted.ignored)
    setStep({ at: 'rhythm', pasted: loaded.pasted })
  }
  const attempt = async (read: () => Loaded | Promise<Loaded>, origin: string) => {
    try {
      receive(await read(), origin)
    } catch (e) {
      setProblem(e instanceof ImportError ? e.message : 'Não consegui ler este arquivo. Ele pode estar incompleto.')
    }
  }
  const open = (file: File | undefined) => file && void attempt(() => readFile(file), 'Arquivo importado')
  const paste = async () => {
    try {
      const copied = await navigator.clipboard.readText()
      setProblem(copied.trim() ? '' : 'Não há texto copiado. Copie a tablatura no site e volte aqui.')
      if (copied.trim()) setText(copied)
    } catch {
      setProblem('O navegador não deixou ler o que você copiou. Toque no campo e cole por lá.')
    }
  }
  const home = () => (edit ? back() : setStep({ at: 'choose' }))

  const body = () => {
    switch (step.at) {
      case 'edit': return (
        <>
          <h1>{edit ? 'Editar música' : 'Escrever a melodia'}</h1>
          {skipped.length > 0 && <p className="problem">Não entendi {skipped.length === 1 ? 'este trecho' : 'estes trechos'}: {skipped.slice(0, 8).join(' ')}. Confira se falta alguma nota.</p>}
          <Editor inst={inst} draft={step.draft} onSave={save} onCancel={home} />
        </>
      )
      case 'preview': return <Preview tune={step.tune} origin={step.origin} about={about} onSave={save} onEdit={(song) => setStep({ at: 'edit', draft: draftOf(song) })} onCancel={home} />
      case 'rhythm': return <TapRhythm pasted={step.pasted} onDone={(items, bpm) => setStep({ at: 'edit', draft: blankDraft('Colada como texto', items, bpm, about) })} />
      case 'mic': return (
        <MicGate>{(mic) => <Transcribe mic={mic} inst={inst} onCancel={home} onDone={(items, bpm) => setStep({ at: 'edit', draft: blankDraft('Anotada pelo microfone', items, bpm, about) })} />}</MicGate>
      )
      case 'photo': return <Suspense fallback={<p className="hint">Preparando o leitor…</p>}><Photo inst={inst} about={about} onCancel={home} onDone={(draft) => setStep({ at: 'edit', draft })} /></Suspense>
      case 'paste': return (
        <section className="card paste">
          <h1>Colar tablatura</h1>
          <p>Serve tablatura de gaita, como 4 −4 5, nomes de notas, como Dó Ré Mi, ou ABC. A letra no meio não atrapalha.</p>
          <textarea value={text} rows={8} aria-label="Texto da tablatura" placeholder={EXAMPLE} onChange={(e) => setText(e.target.value)} />
          <div className="actions">
            {!text.trim() && <button className="quiet" onClick={() => void paste()}><Icon name="paste" />Colar o que copiei</button>}
            <button className="primary" disabled={!text.trim()} onClick={() => void attempt(() => readAnyText(text), 'Colada como texto')}>Ler as notas</button>
            <button className="quiet" onClick={home}>Cancelar</button>
          </div>
        </section>
      )
      default: return (
        <>
          <h1>{title ? `Trazer “${title}”` : 'Adicionar música'}</h1>
          <button
            className={`drop ${over ? 'over' : ''}`}
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true) }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); open(e.dataTransfer.files[0]) }}
          >
            <span className="option-icon"><Icon name="file" /></span>
            <strong>Abrir um arquivo</strong>
            <span>MIDI, MusicXML, ABC ou texto. O app encontra a melodia e mostra o nível antes de guardar.</span>
          </button>
          <input ref={input} type="file" hidden accept=".mid,.midi,.kar,.xml,.musicxml,.mxl,.abc,.txt,audio/midi" onChange={(e) => {
            open(e.target.files?.[0])
            e.target.value = ''
          }} />
          <div className="tiles">
            <button className="option" onClick={() => setStep({ at: 'paste' })}><span className="option-icon"><Icon name="paste" /></span><strong>Colar tablatura</strong><span>De um site ou de um caderno. Depois você bate o ritmo.</span></button>
            <button className="option" onClick={() => setStep({ at: 'photo' })}><span className="option-icon"><Icon name="camera" fill /></span><strong>Fotografar partitura</strong><span>Melodia impressa, com uma pauta por vez.</span></button>
            <button className="option" onClick={() => setStep({ at: 'mic' })}><span className="option-icon"><Icon name="mic" fill /></span><strong>Tocar no microfone</strong><span>Você toca, eu anoto, e você corrige.</span></button>
            <button className="option" onClick={() => setStep({ at: 'edit', draft: blankDraft('Escrita por você', [], 90, about) })}><span className="option-icon"><Icon name="edit" fill /></span><strong>Escrever nota por nota</strong><span>Com o instrumento desenhado na tela.</span></button>
          </div>
        </>
      )
    }
  }

  return (
    <main className="page add">
      <header className="page-head"><button className="round" aria-label="Voltar" onClick={() => (step.at === 'choose' ? back() : home())}><Icon name="back" /></button></header>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {body()}
    </main>
  )
}
