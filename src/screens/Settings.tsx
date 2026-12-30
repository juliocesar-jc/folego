import { useReader } from '../coach/understand.ts'
import { Understanding } from './AskCoach.tsx'
import { useRef, useState, type ReactNode } from 'react'
import { hasAll, saveAll } from '../library/acervo.ts'
import { addDays, fromKey } from '../coach/days.ts'
import { AccountCard } from '../components/AccountCard.tsx'
import { HarpPicker } from '../components/HarpPicker.tsx'
import { Icon } from '../components/Icon.tsx'
import { Photo } from '../components/Photo.tsx'
import { Prop, type PropName } from '../components/Prop.tsx'
import { enterRoom } from '../components/room.ts'
import { buildHarp } from '../music/harmonica.ts'
import { INSTRUMENT_IDS, INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'
import { go } from '../router.ts'
import { pushState, test, turnOff, turnOn, type PushProblem } from '../push.ts'
import { importData, type Settings } from '../store/db.ts'
import { useAccount } from '../store/account.tsx'
import { downloadCopy } from '../store/copy.ts'
import { useStore } from '../store/store.tsx'
import { InstallButton } from '../components/Install.tsx'
import { useTrial, Volumes } from '../components/Volumes.tsx'
import { useInstall } from '../install.ts'

const PUSH: Record<PushProblem, string> = {
  unsupported: 'Este navegador não recebe lembretes aqui. No Android, use o Chrome e instale o app na tela inicial.',
  denied: 'As notificações estão bloqueadas. Toque no ícone ao lado do endereço e permita.',
  full: 'Muitos aparelhos ligaram os lembretes hoje. Tente de novo amanhã.',
  offline: 'Não consegui falar com o servidor de lembretes. Eles só funcionam no endereço publicado do app, com internet.',
}
const DAYS = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [0, 'Dom']] as const

function Check({ on, onChange, children, disabled }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return <label className="keep"><input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>
}

/** O que o app sabe sobre cada instrumento da pessoa, em poucas palavras. */
const TOLD: Record<InstrumentId, (s: Settings) => string> = {
  gaita: (s) => `Em ${buildHarp(s.harp).label.name}`,
  flauta: (s) => `Soprano, digitação ${s.flute === 'german' ? 'germânica' : 'barroca'}`,
  escaleta: (s) => `${s.keys} teclas`,
}

/** O título já diz como está agora: quase sempre a pessoa só quer conferir. */
function Panel({ of, title, now, children }: { of: PropName; title: string; now: string; children: ReactNode }) {
  return (
    <section className="panel">
      <header><Prop of={of} /><div><h2>{title}</h2><p>{now}</p></div></header>
      {children}
    </section>
  )
}

/** Poucas opções ficam todas à vista, sem abrir lista. */
function Pick<T extends string | number>({ label, unit, value, of, onPick }: { label: string; unit?: string; value: T; of: (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <fieldset className="pick">
      <legend>{label}</legend>
      <div className="segmented">
        {of.map(([v, name]) => <label key={v}><input type="radio" name={label} checked={v === value} onChange={() => onPick(v)} /><span>{name}{unit && <span className="unseen"> {unit}</span>}</span></label>)}
      </div>
    </fieldset>
  )
}

/** Hora e minuto em 24 horas: o campo do navegador segue a língua dele, e podia mostrar "7 PM". */
function Clock({ value, onPick }: { value: string; onPick: (v: string) => void }) {
  const [h, m] = value.split(':') as [string, string]
  const minutes = [...new Set(['00', '15', '30', '45', m])].sort()
  return (
    <span className="clock" role="group" aria-labelledby="hora">
      <select aria-label="Hora" value={h} onChange={(e) => onPick(`${e.target.value}:${m}`)}>{Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((v) => <option key={v}>{v}</option>)}</select>
      <b aria-hidden="true">:</b>
      <select aria-label="Minuto" value={m} onChange={(e) => onPick(`${h}:${e.target.value}`)}>{minutes.map((v) => <option key={v}>{v}</option>)}</select>
    </span>
  )
}

const DATE = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
/** Os próximos três meses, por extenso. */
function Day({ value, first, onPick }: { value: string; first: string; onPick: (day: string) => void }) {
  const list = Array.from({ length: 92 }, (_, i) => addDays(first, i))
  return <select value={value} onChange={(e) => onPick(e.target.value)}>{list.map((d) => <option key={d} value={d}>{DATE.format(fromKey(d)).replaceAll('.', '')}</option>)}</select>
}

export function SettingsScreen() {
  const { settings, set, instrument: { id: inst }, attempts, practice, today, reload } = useStore()
  const how = useInstall()
  const trial = useTrial()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [data, setData] = useState('')
  const [saving, setSaving] = useState<number | null>(null)
  const [whole, setWhole] = useState(hasAll)
  const [kept, setKept] = useState('')
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(addDays(today, 7))
  /** A pausa que acabou de ser marcada: ela não é um conflito com ela mesma. */
  const [marked, setMarked] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const { reminder } = settings
  const { info } = useAccount()
  const reader = useReader()
  const signedIn = Boolean(info?.ready && info.person?.agreed)
  const active = settings.pauses.filter((p) => p.to >= today)
  const clash = active.some((p) => p.from <= to && from <= p.to)

  const toggle = async (on: boolean) => {
    setBusy(true)
    setNote('')
    if (on) {
      const problem = await turnOn(pushState(settings, attempts, practice))
      if (problem) setNote(PUSH[problem])
      else set({ reminder: { ...reminder, on: true } })
    } else {
      await turnOff()
      set({ reminder: { ...reminder, on: false } })
    }
    setBusy(false)
  }

  const load = async (f: File) => {
    try {
      const n = await importData(f)
      await reload()
      setData(`Cópia lida: ${n} ${n === 1 ? 'registro' : 'registros'} e as suas preferências. Nada do que já estava aqui foi apagado.`)
    } catch {
      setData('Este arquivo não é uma cópia do Fôlego.')
    }
  }

  const keepAll = async () => {
    setSaving(0)
    setKept('')
    try {
      await saveAll(setSaving)
      setWhole(true)
      setKept('Pronto. Todas as músicas do acervo estão neste aparelho.')
    } catch {
      setKept('A conexão caiu no meio. O que já baixou ficou guardado: toque de novo para continuar.')
    }
    setSaving(null)
  }
  const days = DAYS.filter(([d]) => reminder.days.includes(d)).map(([, name]) => name.toLowerCase())
  return (
    <div className="settings">
      <h1>Ajustes</h1>
      <AccountCard />

      <section className="case bleed" aria-labelledby="harp">
        <h2 id="harp">O que você toca</h2>
        <div className="case-row" role="group" aria-label="Instrumento">
          {INSTRUMENT_IDS.map((id) => (
            <button key={id} className="case-item" data-inst={id} aria-pressed={inst === id} onClick={(e) => void enterRoom(id, e.currentTarget, () => set({ instrument: id }))}>
              <Photo of={id} /><strong>{INSTRUMENTS[id].name}</strong><span>{TOLD[id](settings)}</span>
            </button>
          ))}
        </div>
        <div className="case-fit">
          {inst === 'gaita' && <><h3 id="tom">Tom da gaita</h3><HarpPicker value={settings.harp} onPick={(harp) => set({ harp })} labelledBy="tom" /><p className="hint">A tablatura é a mesma em todas. O que muda é a altura das notas.</p></>}
          {inst === 'flauta' && <><Pick label="Digitação da flauta" value={settings.flute} of={[['german', 'Germânica, como a YRS-23'], ['baroque', 'Barroca, como a YRS-24B']]} onPick={(flute) => set({ flute })} /><p className="hint">Na germânica, o furo 5 é menor que o 4. Na barroca, é o contrário.</p></>}
          {inst === 'escaleta' && <Pick label="Teclas da escaleta" value={settings.keys} of={[[32, '32 teclas'], [37, '37 teclas']]} onPick={(keys) => set({ keys })} />}
          <button className="quiet" onClick={() => go(inst === 'gaita' ? 'microfone' : 'notas')}><Icon name="mic" />{inst === 'gaita' ? 'Tocar livre e testar o ouvido' : 'Achar notas pelo som'}</button>
        </div>
      </section>

      <div className="panels">
        <Panel of="drill" title="Treino" now={`${settings.minutes} minutos, ${settings.goal} vezes por semana`}>
          <Pick label="Duração padrão" unit="min" value={settings.minutes} of={[5, 10, 15, 20, 30, 45].map((m) => [m, `${m}`])} onPick={(minutes) => set({ minutes })} />
          <Pick label="Meta da semana" unit="treinos" value={settings.goal} of={[2, 3, 4, 5, 6, 7].map((n) => [n, `${n}`])} onPick={(goal) => set({ goal })} />
          <label className="field"><span>Sugerir treino silencioso depois das</span>
            <select value={settings.quietAfter} onChange={(e) => set({ quietAfter: Number(e.target.value) })}>{[19, 20, 21, 22, 23, 24].map((h) => <option key={h} value={h}>{h === 24 ? 'Nunca' : `${h}h`}</option>)}</select>
          </label>
          <Check on={!settings.flatHarp} onChange={(on) => set({ flatHarp: !on })}>Mostrar os instrumentos em 3D</Check>
        </Panel>

        <Panel of="ear" title="Som" now={settings.headphones ? 'Com fone' : 'Sem fone'}>
          <Volumes />
          <button className="quiet" onClick={() => void trial.toggle()}><Icon name={trial.playing ? 'pause' : 'play'} fill />{trial.playing ? 'Parar' : 'Ouvir como fica'}</button>
          <p className="hint">Vale só para este aparelho. O YouTube tem o volume dele.</p>
          <Check on={settings.headphones} onChange={(headphones) => set({ headphones })}>Uso fone para treinar</Check>
          <Check on={settings.cues} onChange={(cues) => set({ cues })}>Sons do app, como o de uma estrela nova</Check>
        </Panel>

        {how !== 'done' && (
          <Panel of="novo" title="Na tela inicial" now="Aberto pelo navegador">
            <p>Instalado, o Fôlego abre em tela cheia, funciona sem internet e recebe os lembretes.</p>
            <InstallButton />
          </Panel>
        )}

        <Panel of="lembrete" title="Lembretes" now={reminder.on ? `Ligado, às ${reminder.time}` : 'Desligado'}>
          <Check on={reminder.on} disabled={busy} onChange={(on) => void toggle(on)}>Avisar quando for hora de treinar</Check>
          {reminder.on && <><div className="field"><span id="hora">Horário</span><Clock value={reminder.time} onPick={(time) => set({ reminder: { ...reminder, time } })} /></div>
          <div className="pick" role="group" aria-label="Dias de treino">
            <span aria-hidden="true">Dias de treino</span>
            <div className="day-row">
              {DAYS.map(([d, name]) => (
                <button key={d} aria-pressed={reminder.days.includes(d)} onClick={() => set({ reminder: { ...reminder, days: reminder.days.includes(d) ? reminder.days.filter((n) => n !== d) : [...reminder.days, d] } })}>{name}</button>
              ))}
            </div>
          </div>
          <p className="hint">{days.length ? 'No máximo um aviso por dia, e nenhum se você já treinou.' : 'Escolha pelo menos um dia para receber avisos.'} Nos outros dias, só aviso se a meta da semana ainda der para cumprir.</p></>}
          {reminder.on && <button className="quiet" onClick={async () => setNote((await test()) ? 'Enviei um aviso de teste.' : PUSH.offline)}>Enviar um teste</button>}
          {note && <p className="problem" role="status">{note}</p>}
        </Panel>

        <Panel of="estojo" title="Vou ficar fora" now={active.length ? 'Pausa marcada' : 'Nenhuma pausa marcada'}>
          <p>Viagem ou doença? Os lembretes param e a semana não conta como perdida.</p>
          {active.map((p) => (
            <p key={p.from + p.to} className="pause">
              <span>De {p.from.split('-').reverse().join('/')} a {p.to.split('-').reverse().join('/')}</span>
              <button className="quiet" onClick={() => set({ pauses: settings.pauses.filter((o) => o !== p) })}>Cancelar</button>
            </p>
          ))}
          <div className="dates">
            <label className="field"><span>De</span><Day value={from} first={today} onPick={(d) => { setFrom(d); const end = addDays(d, 91); setTo(to < d ? addDays(d, 7) : to > end ? end : to) }} /></label>
            <label className="field"><span>Até</span><Day value={to} first={from} onPick={setTo} /></label>
            <button className="quiet" disabled={to < from || clash} onClick={() => { setMarked(from + to); set({ pauses: [...settings.pauses, { from, to }] }) }}>Marcar pausa</button>
          </div>
          {clash && <p className="hint" role="status">{marked === from + to ? 'Pausa marcada. Os lembretes voltam sozinhos quando ela acabar.' : 'Já existe uma pausa marcada nesses dias.'}</p>}
        </Panel>

        <Panel of="lote" title="Músicas sem internet" now="Cada música que você abre já fica guardada">
          {whole ? !kept && <p>Todas as músicas do acervo já estão neste aparelho.</p> : <p>Para ter o acervo inteiro sem internet, baixe tudo de uma vez.</p>}
          {saving === null
            ? !whole && <button className="quiet" onClick={() => void keepAll()}>Baixar todas as músicas</button>
            : <div className="load-bar" role="progressbar" aria-label="Baixando as músicas" aria-valuenow={Math.round(saving * 100)}><i style={{ transform: `scaleX(${saving})` }} /></div>}
          <p role="status">{kept}</p>
        </Panel>

        <Panel of="microfone" title="IA do coach" now={reader.is === 'on' ? 'Ligada neste aparelho' : reader.is === 'downloading' ? 'Baixando' : 'Desligada'}>
          <Understanding titled={false} />
        </Panel>

        <Panel of="minhas" title="Seus dados" now={signedIn ? 'Neste aparelho e na sua conta' : 'Só neste aparelho'}>
          <p>{signedIn ? 'Uma cópia extra nunca é demais.' : 'Guarde uma cópia do progresso de vez em quando.'}</p>
          <div className="actions">
            <button className="quiet" onClick={() => void downloadCopy().catch(() => setData('Não consegui criar a cópia. Recarregue a página e tente de novo.'))}>Baixar cópia</button>
            <button className="quiet" onClick={() => file.current?.click()}>Restaurar cópia</button>
            <input ref={file} type="file" accept="application/json" hidden onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void load(f)
            }} />
          </div>
          <p className="hint">As gravações não entram na cópia. <a href="#/privacidade">Privacidade</a>, <a href="#/termos">termos</a> e <a href="#/creditos">créditos</a>.</p>
          <p role="status">{data}</p>
        </Panel>
      </div>
    </div>
  )
}
