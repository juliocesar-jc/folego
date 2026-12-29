import { dropDraft, unfinished } from '../library/unfinished.ts'
import { Back } from '../components/Back.tsx'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { Icon } from '../components/Icon.tsx'
import { Prop } from '../components/Prop.tsx'
import { Ways } from '../components/Ways.tsx'
import { findSong } from '../content/songs.ts'
import { looksLikeAudio } from '../import/audio.ts'
import { ImportError, type Tune } from '../import/tune.ts'
import { tuneChoices, type Source } from '../import/batch.ts'
import { openTunes, readAnyText, type Loaded } from '../import/file.ts'
import { nameFor } from '../import/names.ts'
import { nameOf } from '../import/reader.ts'
import type { Pasted } from '../import/text.ts'
import { blankDraft, draftOf, itemsOf, songOf, newId, type About, type Draft, type Item } from '../library/draft.ts'
import { Editor } from '../library/Editor.tsx'
import { Lot } from '../library/Lot.tsx'
import { dropped, sourcesOf } from '../library/pick.ts'
import { Preview } from '../library/Preview.tsx'
import { GUESSED, guessRhythm } from '../import/rhythm.ts'
import { TapRhythm } from '../library/TapRhythm.tsx'
import { Transcribe } from '../library/Transcribe.tsx'
import type { Song } from '../music/song.ts'
import { MicGate } from '../practice/mic.tsx'
import { back, go, swap } from '../router.ts'
import { takeShared } from '../shared.ts'
import { useStore } from '../store/store.tsx'
import '../library/cantar.css'
import '../library/trazer.css'

const Photo = lazy(() => import('../library/Photo.tsx'))
const Sing = lazy(() => import('../library/Sing.tsx'))
const FromAudio = lazy(() => import('../library/FromAudio.tsx'))

type Step =
  | { at: 'choose' }
  | { at: 'paste' }
  | { at: 'file' }
  | { at: 'many' }
  | { at: 'lot'; sources: Source[] }
  | { at: 'sing' }
  | { at: 'audio'; file: File }
  | { at: 'preview'; tune: Tune; origin: string; about: About; better?: Promise<About | null> }
  | { at: 'rhythm'; pasted: Pasted }
  | { at: 'mic' }
  | { at: 'photo' }
  | { at: 'edit'; draft: Draft; from?: Step }

const EXAMPLE = '6 6 6 -5 5 5\n6 6 6 -5 5 5'

const ACCEPT = '.mid,.midi,.kar,.rmi,.xml,.musicxml,.mxl,.abc,.txt,.tab,.zip,.wav,.mp3,.m4a,.aac,.ogg,.oga,.opus,.flac,audio/*'

/** Cada caminho de Ways.tsx tem um endereço: é por aqui que ele abre. */
const START: Record<string, Step> = { cantar: { at: 'sing' }, colar: { at: 'paste' }, arquivo: { at: 'file' }, lote: { at: 'many' }, foto: { at: 'photo' }, microfone: { at: 'mic' } }

const folders = () => 'webkitdirectory' in HTMLInputElement.prototype && matchMedia('(pointer: fine)').matches

/** Abre o seletor assim que a tela chega: a pessoa já disse que quer um arquivo. Só uma vez, para voltar não abrir de novo. */
function useChooser(input: React.RefObject<HTMLInputElement | null>, wanted: boolean) {
  useEffect(() => {
    const state = history.state as { asked?: boolean } | null
    if (!wanted || state?.asked || !navigator.userActivation?.isActive) return
    history.replaceState({ ...state, asked: true }, '')
    input.current?.click()
  }, [input, wanted])
}

const DONE = 'folego:trouxe'
const VISIT = 'folego:trazer'
/** A música entrou: a escolha de como trazer não tem mais o que fazer no caminho de volta. */
const finished = () => sessionStorage.setItem(DONE, sessionStorage.getItem(VISIT) ?? '')
function usePassed(choosing: boolean) {
  useEffect(() => {
    if (!choosing) return
    const state = history.state as { visit?: string } | null
    if (state?.visit && state.visit === sessionStorage.getItem(DONE)) {
      sessionStorage.removeItem(DONE)
      return back()
    }
    const visit = state?.visit ?? crypto.randomUUID()
    history.replaceState({ ...state, visit }, '')
    sessionStorage.setItem(VISIT, visit)
  }, [choosing])
}

/** Uma música nova: voz, arquivo, texto, foto, microfone ou nota por nota. Quem veio da busca já traz nome e artista. */
export function AddSong({ edit, how = '', title = '', author = '' }: { edit?: string; how?: string; title?: string; author?: string }) {
  const about = useMemo(() => ({ title, author }), [title, author])
  const { instrument: inst, saveSong } = useStore()
  const [first] = useState<Step>(() => {
    const song = edit ? findSong(edit) : undefined
    if (song?.own) return { at: 'edit', draft: draftOf(song) }
    return how === 'escrever' ? { at: 'edit', draft: (!title && unfinished()) || blankDraft('Escrita por você', [], 90, about) } : START[how] ?? { at: 'choose' }
  })
  const [step, setStep] = useState<Step>(first)
  const [text, setText] = useState(() => (how === 'colar' ? takeShared() : ''))
  const [problem, setProblem] = useState('')
  const [skipped, setSkipped] = useState<string[]>([])
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const folder = useRef<HTMLInputElement>(null)
  usePassed(first.at === 'choose')
  useChooser(input, how === 'arquivo' && step.at === 'file')

  // A tela de trazer já cumpriu o papel: ao voltar do guia, a pessoa cai na página de onde veio.
  const save = (song: Song) => {
    finished()
    saveSong(song)
    // Quem edita veio da página da música: trocar de tela deixaria a mesma página duas vezes no histórico.
    if (edit) back()
    else swap(`musica/${song.id}`)
  }
  const watch = (song: Song) => {
    finished()
    saveSong(song)
    swap(`musica/${song.id}/ver`)
  }
  const correct = (draft: Draft) => setStep({ at: 'edit', draft })
  const [half, setHalf] = useState(unfinished)
  const failed = (e: unknown) => setProblem(e instanceof ImportError ? e.message : 'Não consegui ler este arquivo. Ele pode estar incompleto.')
  const watchText = ({ midis, gaps, tabs, heading }: Pasted) => {
    const items = itemsOf(guessRhythm(midis, gaps).map((n, i) => ({ ...n, ...(tabs?.[i] ? { tab: tabs[i] } : {}) })))
    watch(songOf(blankDraft('Colada como texto, com ritmo provisório', items, GUESSED, { ...about, title: title || heading || 'Minha tablatura' })))
  }
  /** Texto colado. Se tudo foi entendido, vai direto para o instrumento tocando; se não, mostra o que faltou. */
  const readPasted = (source: string, straight: boolean) => {
    setProblem('')
    try {
      const loaded = readAnyText(source)
      if (loaded.kind === 'tune') {
        const best = straight && tuneChoices(loaded.tune, newId(), { title: title || loaded.tune.title, artist: author || loaded.tune.author }, inst, 'Colada como texto')[0]
        return best && best.chance >= 0.7 ? watch(best.song) : setStep({ at: 'preview', tune: loaded.tune, origin: 'Colada como texto', about })
      }
      const { ignored } = loaded.pasted
      setSkipped(ignored)
      if (straight && !ignored.length) return watchText(loaded.pasted)
      setStep({ at: 'rhythm', pasted: loaded.pasted })
    } catch (e) {
      failed(e)
    }
  }
  const open = async (source: Source) => {
    setProblem('')
    const { file, path } = source
    if (await looksLikeAudio(file).catch(() => false)) return setStep({ at: 'audio', file })
    try {
      const tunes = await openTunes(file)
      if (tunes.count > 1) return setStep({ at: 'lot', sources: [source] })
      const loaded: Loaded = tunes.read(0)
      if (loaded.kind === 'text') {
        setSkipped(loaded.pasted.ignored)
        // Sem título no texto, o nome do arquivo costuma ser o da música.
        return setStep({ at: 'rhythm', pasted: { ...loaded.pasted, heading: loaded.pasted.heading || path.split('/').at(-1)!.replace(/\.[^.]+$/, '').replace(/[_\s]+/g, ' ').trim() } })
      }
      const first = nameFor(loaded.tune, path, undefined, tunes.format !== 'midi')
      setStep({ at: 'preview', tune: loaded.tune, origin: 'Arquivo importado', about: title ? about : { title: first.title, author: first.artist }, ...(title ? {} : { better: nameOf(source, inst) }) })
    } catch (e) {
      failed(e)
    }
  }
  const receive = (sources: Source[]) => {
    const [only] = sources
    if (!only) return
    if (step.at !== 'many' && sources.length === 1 && !/\.zip$/i.test(only.path)) void open(only)
    else setStep({ at: 'lot', sources })
  }
  const paste = async () => {
    try {
      const copied = await navigator.clipboard.readText()
      setProblem(copied.trim() ? '' : 'Não há texto copiado. Copie a tablatura no site e volte aqui.')
      if (!copied.trim()) return
      setText(copied)
      readPasted(copied, true)
    } catch {
      setProblem('O navegador não deixou ler o que você copiou. Toque no campo e cole por lá.')
    }
  }
  // Dentro de um caminho, voltar leva ao começo dele; no começo, leva à tela de onde a pessoa veio.
  const home = () => {
    setProblem('')
    if (step.at === 'edit' && step.from) return setStep(step.from)
    setHalf(unfinished())
    if (step === first) back()
    else setStep(first)
  }
  const dropping = step.at === 'choose' || step.at === 'file' || step.at === 'many'
  const drop = dropping ? {
    onDragOver: (e: DragEvent) => { e.preventDefault(); setOver(true) },
    onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) },
    onDrop: (e: DragEvent) => { e.preventDefault(); setOver(false); void dropped(e.dataTransfer).then(receive) },
  } : {}
  const chosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    receive(sourcesOf(e.target.files ?? []))
    e.target.value = ''
  }
  const picker = <input ref={input} type="file" hidden multiple accept={ACCEPT} onChange={chosen} />
  const wait = <main className="play sing" aria-busy="true"><p className="sing-center" role="status">Preparando o palco</p></main>

  const missed = skipped.length > 0 && <p className="problem">Não entendi {skipped.length === 1 ? 'este trecho' : 'estes trechos'}: {skipped.slice(0, 8).join(' ')}. Confira se falta alguma nota.</p>
  const body = () => {
    switch (step.at) {
      case 'edit': return (
        <>
          {missed}
          <Editor inst={inst} draft={step.draft} onSave={(song) => { dropDraft(step.draft.id); save(song) }} onCancel={() => {
            if (unfinished(step.draft.id) && !confirm('Descartar o que você escreveu?')) return
            dropDraft(step.draft.id)
            home()
          }} />
        </>
      )
      case 'preview': return <Preview tune={step.tune} origin={step.origin} about={step.about} {...(step.better ? { better: step.better } : {})} onWatch={watch} onSave={save} onEdit={(song) => setStep({ at: 'edit', draft: draftOf(song), from: step })} onCancel={home} />
      case 'rhythm': return <>{missed}<TapRhythm pasted={step.pasted} onDone={(items: Item[], bpm) => correct(blankDraft('Colada como texto', items, bpm, { ...about, title: title || step.pasted.heading || '' }))} onWatch={() => watchText(step.pasted)} /></>
      case 'photo': return <Suspense fallback={<p className="hint">Preparando o leitor…</p>}><Photo inst={inst} about={about} onCancel={home} onDone={(draft) => setStep({ at: 'edit', draft })} /></Suspense>
      case 'paste': return (
        <section className="paste-form">
          <p>Serve tablatura de gaita, como 4 −4 5, nomes de notas, como Dó Ré Mi, ou ABC. A letra no meio não atrapalha.</p>
          <textarea value={text} rows={8} aria-label="Texto da tablatura" placeholder={EXAMPLE} onChange={(e) => { setText(e.target.value); setProblem('') }} />
          <div className="actions">
            {text.trim()
              ? <><button className="primary" onClick={() => readPasted(text, true)}><Icon name="play" fill />Ver tocando</button><button className="quiet" onClick={() => readPasted(text, false)}>Acertar o ritmo</button></>
              : <button className="primary" onClick={() => void paste()}><Icon name="paste" />Colar e ver tocando</button>}
          </div>
        </section>
      )
      case 'file': return (
        <section className="bring">
          <Prop of="arquivo" />
          <div>
            <h2>Um arquivo com a música</h2>
            <p>MIDI, MusicXML, ABC ou tablatura em texto. Áudio também serve, com uma voz ou um instrumento sozinho.</p>
            <button className="primary" onClick={() => input.current?.click()}><Icon name="file" />Escolher arquivo</button>
          </div>
          {picker}
        </section>
      )
      case 'many': return (
        <section className="bring">
          <Prop of="lote" />
          <div>
            <h2>{folders() ? 'Solte aqui a pasta inteira' : 'Sua coleção inteira'}</h2>
            <p>MIDI, MusicXML, ABC e tablatura em .txt, soltos ou dentro de um .zip.</p>
            <div className="actions">
              <button className="primary" onClick={() => input.current?.click()}><Icon name="file" />Escolher arquivos</button>
              {folders() && <button className="quiet" onClick={() => folder.current?.click()}>Escolher uma pasta</button>}
            </div>
          </div>
          {picker}
          <input ref={(el) => { folder.current = el; if (el) el.webkitdirectory = true }} type="file" hidden onChange={chosen} />
        </section>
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

  if (step.at === 'lot') return <Lot sources={step.sources} onBack={home} onSaved={(only) => { finished(); swap(only ? `musica/${only.id}/ver` : 'musicas/minhas') }} />
  // Palcos de tela cheia. Ficam fora da página para não haver dois <main>.
  if (step.at === 'sing') return <MicGate>{(mic) => <Suspense fallback={wait}><Sing mic={mic} about={about} onWatch={watch} onEdit={correct} onCancel={home} /></Suspense>}</MicGate>
  if (step.at === 'audio') {
    return <Suspense fallback={wait}><FromAudio file={step.file} about={about} onSing={() => (how === 'cantar' ? home() : go(`adicionar/cantar${title ? `/${encodeURIComponent(title)}/${encodeURIComponent(author || '-')}` : ''}`))} onOther={home} onWatch={watch} onEdit={correct} /></Suspense>
  }
  if (step.at === 'mic') {
    return <MicGate>{(mic) => <main className="page add"><header className="page-head"><Back onClick={home} /></header><Transcribe mic={mic} inst={inst} onCancel={home} onDone={(items, bpm) => correct(blankDraft('Anotada pelo microfone', items, bpm, about))} /></main>}</MicGate>
  }
  // Prévia e foto já têm o próprio título, que muda conforme a etapa.
  const heading = step.at === 'choose' ? ['Adicionar música', title ? `${title}${author ? `, ${author}` : ''}` : 'Fica só com você, adaptada para o seu instrumento.']
    : step.at === 'file' ? ['Abrir arquivo', title]
    : step.at === 'many' ? ['Vários de uma vez', '']
    : step.at === 'paste' ? ['Colar tablatura', title]
    : step.at === 'rhythm' ? [`Achei ${step.pasted.midis.length} notas`, title]
    : step.at === 'edit' ? [edit ? 'Editar música' : step.draft.items.length ? 'Corrigir a melodia' : 'Escrever a melodia', '']
    : null

  return (
    <main className={`page add ${dropping && over ? 'over' : ''}`} {...drop}>
      {heading ? (
        <header className="builder-head field-band bleed">
          <Back onClick={home} />
          <h1>{heading[0]}</h1>
          {heading[1] && <p>{heading[1]}</p>}
        </header>
      ) : <header className="page-head"><Back onClick={home} /></header>}
      {problem && <p className="problem" role="alert">{problem}</p>}
      {half && step.at === 'choose' && !edit && (
        <section className="card tint unfinished">
          <h2>Uma melodia ficou pela metade</h2>
          <p>{half.title || 'Sem nome'}, {half.items.length} {half.items.length === 1 ? 'nota' : 'notas'}.</p>
          <div className="actions">
            <button className="primary" onClick={() => correct(half)}>Continuar</button>
            <button className="quiet" onClick={() => { dropDraft(half.id); setHalf(unfinished()) }}>Descartar</button>
          </div>
        </section>
      )}
      {body()}
    </main>
  )
}
