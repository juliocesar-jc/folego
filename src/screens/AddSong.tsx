import { lazy, Suspense, useMemo, useRef, useState, type DragEvent } from 'react'
import { Icon } from '../components/Icon.tsx'
import { Ways } from '../components/Ways.tsx'
import { findSong } from '../content/songs.ts'
import { looksLikeAudio } from '../import/audio.ts'
import { ImportError, type Tune } from '../import/tune.ts'
import { readAnyText, readFile, type Loaded } from '../import/file.ts'
import type { Pasted } from '../import/text.ts'
import { blankDraft, draftOf, songOf, type Draft, type Item } from '../library/draft.ts'
import { Editor } from '../library/Editor.tsx'
import { Preview } from '../library/Preview.tsx'
import { TapRhythm } from '../library/TapRhythm.tsx'
import { Transcribe } from '../library/Transcribe.tsx'
import type { Song } from '../music/song.ts'
import { MicGate } from '../practice/mic.tsx'
import { back, go } from '../router.ts'
import { takeShared } from '../shared.ts'
import { useStore } from '../store/store.tsx'
import '../library/cantar.css'

const Photo = lazy(() => import('../library/Photo.tsx'))
const Sing = lazy(() => import('../library/Sing.tsx'))
const FromAudio = lazy(() => import('../library/FromAudio.tsx'))

type Step =
  | { at: 'choose' }
  | { at: 'paste' }
  | { at: 'file' }
  | { at: 'sing' }
  | { at: 'audio'; file: File }
  | { at: 'preview'; tune: Tune; origin: string }
  | { at: 'rhythm'; pasted: Pasted }
  | { at: 'mic' }
  | { at: 'photo' }
  | { at: 'edit'; draft: Draft }

const EXAMPLE = '6 6 6 -5 5 5\n6 6 6 -5 5 5'

const ACCEPT = '.mid,.midi,.kar,.xml,.musicxml,.mxl,.abc,.txt,.wav,.mp3,.m4a,.aac,.ogg,.oga,.opus,.flac,audio/*'

/** Cada caminho de Ways.tsx tem um endereço: é por aqui que ele abre. */
const START: Record<string, Step> = { cantar: { at: 'sing' }, colar: { at: 'paste' }, arquivo: { at: 'file' }, foto: { at: 'photo' }, microfone: { at: 'mic' } }

/** Uma música nova: voz, arquivo, texto, foto, microfone ou nota por nota. Quem veio da busca já traz nome e artista. */
export function AddSong({ edit, how = '', title = '', author = '' }: { edit?: string; how?: string; title?: string; author?: string }) {
  const about = useMemo(() => ({ title, author }), [title, author])
  const { instrument: inst, saveSong } = useStore()
  const [first] = useState<Step>(() => {
    const song = edit ? findSong(edit) : undefined
    if (song?.own) return { at: 'edit', draft: draftOf(song) }
    return how === 'escrever' ? { at: 'edit', draft: blankDraft('Escrita por você', [], 90, about) } : START[how] ?? { at: 'choose' }
  })
  const [step, setStep] = useState<Step>(first)
  const [text, setText] = useState(() => (how === 'colar' ? takeShared() : ''))
  const [problem, setProblem] = useState('')
  const [skipped, setSkipped] = useState<string[]>([])
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const save = (song: Song) => {
    saveSong(song)
    go(`musica/${song.id}`)
  }
  const watch = (song: Song) => {
    saveSong(song)
    go(`musica/${song.id}/ver`)
  }
  const correct = (draft: Draft) => setStep({ at: 'edit', draft })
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
  const open = async (file: File | undefined) => {
    if (!file) return
    setProblem('')
    if (await looksLikeAudio(file).catch(() => false)) return setStep({ at: 'audio', file })
    await attempt(() => readFile(file), 'Arquivo importado')
  }
  const paste = async () => {
    try {
      const copied = await navigator.clipboard.readText()
      setProblem(copied.trim() ? '' : 'Não há texto copiado. Copie a tablatura no site e volte aqui.')
      if (copied.trim()) setText(copied)
    } catch {
      setProblem('O navegador não deixou ler o que você copiou. Toque no campo e cole por lá.')
    }
  }
  // Dentro de um caminho, voltar leva ao começo dele; no começo, leva à tela de onde a pessoa veio.
  const home = () => {
    setProblem('')
    if (step === first) back()
    else setStep(first)
  }
  const dropping = step.at === 'choose' || step.at === 'file'
  const drop = dropping ? {
    onDragOver: (e: DragEvent) => { e.preventDefault(); setOver(true) },
    onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) },
    onDrop: (e: DragEvent) => { e.preventDefault(); setOver(false); void open(e.dataTransfer.files[0]) },
  } : {}
  const picker = (
    <input ref={input} type="file" hidden accept={ACCEPT} onChange={(e) => {
      void open(e.target.files?.[0])
      e.target.value = ''
    }} />
  )
  const wait = <main className="play sing" aria-busy="true"><p className="sing-center" role="status">Preparando o palco</p></main>

  const body = () => {
    switch (step.at) {
      case 'edit': return (
        <>
          {skipped.length > 0 && <p className="problem">Não entendi {skipped.length === 1 ? 'este trecho' : 'estes trechos'}: {skipped.slice(0, 8).join(' ')}. Confira se falta alguma nota.</p>}
          <Editor inst={inst} draft={step.draft} onSave={save} onCancel={home} />
        </>
      )
      case 'preview': return <Preview tune={step.tune} origin={step.origin} about={about} onSave={save} onEdit={(song) => setStep({ at: 'edit', draft: draftOf(song) })} onCancel={home} />
      case 'rhythm': return <TapRhythm pasted={step.pasted} onDone={(items, bpm) => correct(blankDraft('Colada como texto', items, bpm, about))}
        onWatch={(items: Item[], bpm) => watch(songOf(blankDraft('Colada como texto, com ritmo provisório', items, bpm, { ...about, title: title || 'Minha tablatura' })))} />
      case 'photo': return <Suspense fallback={<p className="hint">Preparando o leitor…</p>}><Photo inst={inst} about={about} onCancel={home} onDone={(draft) => setStep({ at: 'edit', draft })} /></Suspense>
      case 'paste': return (
        <section className="paste-form">
          <p>Serve tablatura de gaita, como 4 −4 5, nomes de notas, como Dó Ré Mi, ou ABC. A letra no meio não atrapalha.</p>
          <textarea value={text} rows={8} aria-label="Texto da tablatura" placeholder={EXAMPLE} onChange={(e) => setText(e.target.value)} />
          <div className="actions">
            {!text.trim() && <button className="quiet" onClick={() => void paste()}><Icon name="paste" />Colar o que copiei</button>}
            <button className="primary" disabled={!text.trim()} onClick={() => void attempt(() => readAnyText(text), 'Colada como texto')}>Ler as notas</button>
            <button className="quiet" onClick={home}>Cancelar</button>
          </div>
        </section>
      )
      case 'file': return (
        <>
          <button className={`drop ${over ? 'over' : ''}`} onClick={() => input.current?.click()}>
            <span className="option-icon"><Icon name="file" /></span>
            <strong>Escolher arquivo</strong>
            <span>Ou solte aqui. O app encontra a melodia e mostra antes de guardar.</span>
          </button>
          {picker}
          <ul className="facts">
            <li><strong>Partitura digital:</strong> MIDI, MusicXML, ABC ou texto. Já traz o ritmo certo.</li>
            <li><strong>Áudio:</strong> MP3, WAV, M4A ou OGG com uma voz ou um instrumento sozinho. Faixa com banda não dá certo.</li>
          </ul>
        </>
      )
      default: return (
        <section className="tray choose-way">
          <h2>Como você quer trazer?</h2>
          <Ways {...(title ? { about: `${encodeURIComponent(title)}/${encodeURIComponent(author || '-')}` } : {})} />
          {picker}
        </section>
      )
    }
  }

  // Palcos de tela cheia. Ficam fora da página para não haver dois <main>.
  if (step.at === 'sing') return <MicGate>{(mic) => <Suspense fallback={wait}><Sing mic={mic} about={about} onWatch={watch} onEdit={correct} onCancel={home} /></Suspense>}</MicGate>
  if (step.at === 'audio') {
    return <Suspense fallback={wait}><FromAudio file={step.file} about={about} onSing={() => (how === 'cantar' ? home() : go(`adicionar/cantar${title ? `/${encodeURIComponent(title)}/${encodeURIComponent(author || '-')}` : ''}`))} onOther={home} onWatch={watch} onEdit={correct} /></Suspense>
  }
  if (step.at === 'mic') {
    return <MicGate>{(mic) => <main className="page add"><header className="page-head"><button className="round" aria-label="Voltar" onClick={home}><Icon name="back" /></button></header><Transcribe mic={mic} inst={inst} onCancel={home} onDone={(items, bpm) => correct(blankDraft('Anotada pelo microfone', items, bpm, about))} /></main>}</MicGate>
  }
  // Prévia e foto já têm o próprio título, que muda conforme a etapa.
  const heading = step.at === 'choose' ? ['Adicionar música', title ? `${title}${author ? `, ${author}` : ''}` : 'Fica só com você, adaptada para o seu instrumento.']
    : step.at === 'file' ? ['Abrir arquivo', title]
    : step.at === 'paste' ? ['Colar tablatura', title]
    : step.at === 'rhythm' ? [`Achei ${step.pasted.midis.length} notas`, title]
    : step.at === 'edit' ? [edit ? 'Editar música' : step.draft.items.length ? 'Corrigir a melodia' : 'Escrever a melodia', '']
    : null

  return (
    <main className={`page add ${dropping && over ? 'over' : ''}`} {...drop}>
      {heading ? (
        <header className="builder-head field-band bleed">
          <button className="round" aria-label="Voltar" onClick={home}><Icon name="back" /></button>
          <h1>{heading[0]}</h1>
          {heading[1] && <p>{heading[1]}</p>}
        </header>
      ) : <header className="page-head"><button className="round" aria-label="Voltar" onClick={home}><Icon name="back" /></button></header>}
      {problem && <p className="problem" role="alert">{problem}</p>}
      {body()}
    </main>
  )
}
