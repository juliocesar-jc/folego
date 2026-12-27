import { useRef, useState, type ReactNode } from 'react'
import { saveAll } from '../library/acervo.ts'
import { addDays } from '../coach/days.ts'
import { AccountCard } from '../components/AccountCard.tsx'
import { HarpPicker } from '../components/HarpPicker.tsx'
import { InstrumentPicker } from '../components/InstrumentPicker.tsx'
import type { MelodicaKeys } from '../music/instrument.ts'
import type { FluteSystem } from '../music/recorder.ts'
import { go } from '../router.ts'
import { pushState, test, turnOff, turnOn, type PushProblem } from '../push.ts'
import { exportData, importData } from '../store/db.ts'
import { useAccount } from '../store/account.tsx'
import { useStore } from '../store/store.tsx'

const PUSH: Record<PushProblem, string> = {
  unsupported: 'Este navegador não recebe lembretes aqui. No Android, use o Chrome e instale o app na tela inicial.',
  denied: 'As notificações estão bloqueadas. Toque no ícone ao lado do endereço e permita.',
  offline: 'Não consegui falar com o servidor de lembretes. Eles só funcionam no endereço publicado do app, com internet.',
}
const DAYS = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [0, 'Dom']] as const

function Check({ on, onChange, children, disabled }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return <label className="keep"><input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span></label>
}

export function SettingsScreen() {
  const { settings, set, attempts, practice, today, reload } = useStore()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [data, setData] = useState('')
  const [saving, setSaving] = useState<number | null>(null)
  const [kept, setKept] = useState('')
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(addDays(today, 7))
  const file = useRef<HTMLInputElement>(null)
  const { reminder } = settings
  const { info } = useAccount()
  const signedIn = Boolean(info?.ready && info.person)
  const active = settings.pauses.filter((p) => p.to >= today)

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

  const save = async () => {
    const url = URL.createObjectURL(await exportData())
    const a = Object.assign(document.createElement('a'), { href: url, download: `folego-${today}.json` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const load = async (f: File) => {
    try {
      const n = await importData(f)
      await reload()
      setData(`${n} registros lidos. Nada do que já estava aqui foi apagado.`)
    } catch {
      setData('Este arquivo não é uma cópia do Fôlego.')
    }
  }

  const keepAll = async () => {
    setSaving(0)
    setKept('')
    try {
      await saveAll(setSaving)
      setKept('Pronto. Todas as músicas do acervo estão neste aparelho.')
    } catch {
      setKept('A conexão caiu no meio. O que já baixou ficou guardado: toque de novo para continuar.')
    }
    setSaving(null)
  }
  return (
    <div className="settings">
      <header className="page-head"><h1>Ajustes</h1></header>

      <section className="card">
        <h2 id="harp">Instrumento</h2>
        <InstrumentPicker />
        {settings.instrument === 'gaita' && (
          <>
            <HarpPicker value={settings.harp} onPick={(harp) => set({ harp })} labelledBy="harp" />
            <p className="hint">A tablatura é a mesma em todas. O que muda é a altura das notas.</p>
          </>
        )}
        {settings.instrument === 'flauta' && (
          <>
            <label className="field"><span>Digitação da flauta</span>
              <select value={settings.flute} onChange={(e) => set({ flute: e.target.value as FluteSystem })}>
                <option value="german">Germânica, como a YRS-23</option>
                <option value="baroque">Barroca, como a YRS-24B</option>
              </select>
            </label>
            <p className="hint">Na germânica, o furo 5 é menor que o 4. Na barroca, é o contrário.</p>
          </>
        )}
        {settings.instrument === 'escaleta' && (
          <label className="field"><span>Teclas da escaleta</span>
            <select value={settings.keys} onChange={(e) => set({ keys: Number(e.target.value) as MelodicaKeys })}>
              <option value={32}>32 teclas</option>
              <option value={37}>37 teclas</option>
            </select>
          </label>
        )}
        <button className="quiet" onClick={() => go('microfone')}>Tocar livre e testar o ouvido</button>
      </section>

      <AccountCard />

      <section className="card">
        <h2>Lembretes</h2>
        <Check on={reminder.on} disabled={busy} onChange={(on) => void toggle(on)}>Avisar quando for hora de treinar</Check>
        <label className="field"><span>Horário</span><input type="time" value={reminder.time} step={900} onChange={(e) => e.target.value && set({ reminder: { ...reminder, time: e.target.value } })} /></label>
        <div className="chips" role="group" aria-label="Dias de treino">
          {DAYS.map(([d, name]) => (
            <button key={d} className="chip-button" aria-pressed={reminder.days.includes(d)} onClick={() => set({ reminder: { ...reminder, days: reminder.days.includes(d) ? reminder.days.filter((n) => n !== d) : [...reminder.days, d] } })}>{name}</button>
          ))}
        </div>
        <p className="hint">No máximo um aviso por dia, e nenhum se você já treinou. Nos outros dias, só aviso se a meta da semana ainda der para cumprir.</p>
        {reminder.on && <button className="quiet" onClick={async () => setNote((await test()) ? 'Enviei um aviso de teste.' : PUSH.offline)}>Enviar um teste</button>}
        {note && <p className="problem" role="status">{note}</p>}
      </section>

      <section className="card">
        <h2>Treino</h2>
        <label className="field"><span>Duração padrão</span>
          <select value={settings.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })}>{[5, 10, 15, 20, 30, 45].map((m) => <option key={m} value={m}>{m} minutos</option>)}</select>
        </label>
        <label className="field"><span>Meta da semana</span>
          <select value={settings.goal} onChange={(e) => set({ goal: Number(e.target.value) })}>{[2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n} treinos</option>)}</select>
        </label>
        <label className="field"><span>Sugerir treino silencioso depois das</span>
          <select value={settings.quietAfter} onChange={(e) => set({ quietAfter: Number(e.target.value) })}>{[19, 20, 21, 22, 23, 24].map((h) => <option key={h} value={h}>{h === 24 ? 'Nunca' : `${h}h`}</option>)}</select>
        </label>
        <Check on={settings.headphones} onChange={(headphones) => set({ headphones })}>Uso fone para treinar</Check>
        <Check on={!settings.flatHarp} onChange={(on) => set({ flatHarp: !on })}>Mostrar os instrumentos em 3D</Check>
      </section>

      <section className="card">
        <h2>Vou ficar fora</h2>
        <p>Viagem ou doença? Os lembretes param e a semana não conta como perdida.</p>
        {active.map((p) => (
          <p key={p.from + p.to} className="pause">
            <span>De {p.from.split('-').reverse().join('/')} a {p.to.split('-').reverse().join('/')}</span>
            <button className="quiet" onClick={() => set({ pauses: settings.pauses.filter((o) => o !== p) })}>Cancelar</button>
          </p>
        ))}
        <div className="dates">
          <label className="field"><span>De</span><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="field"><span>Até</span><input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
          <button className="quiet" disabled={!from || !to || to < from} onClick={() => set({ pauses: [...settings.pauses, { from, to }] })}>Marcar pausa</button>
        </div>
      </section>

      {info?.ready && info.ai && (
        <section className="card">
          <h2>Coach com IA</h2>
          <p>{settings.ai ? 'Está ligado. O gasto do mês aparece na conversa.' : 'Está desligado. Antes de ligar, você vê o que é enviado.'}</p>
          <button className="quiet" onClick={() => go('coach')}>Abrir</button>
        </section>
      )}

      <section className="card">
        <h2>Músicas sem internet</h2>
        <p>Cada música que você abre fica guardada. Para ter o acervo inteiro sem internet, baixe tudo de uma vez.</p>
        {saving === null
          ? <div className="actions"><button className="quiet" onClick={() => void keepAll()}>Baixar todas as músicas</button></div>
          : <div className="load-bar" role="progressbar" aria-label="Baixando as músicas" aria-valuenow={Math.round(saving * 100)}><i style={{ transform: `scaleX(${saving})` }} /></div>}
        <p role="status">{kept}</p>
      </section>

      <section className="card">
        <h2>Seus dados</h2>
        <p>{signedIn ? 'O progresso está neste aparelho e na sua conta.' : 'O progresso fica só neste aparelho. Guarde uma cópia de vez em quando.'}</p>
        <div className="actions">
          <button className="quiet" onClick={() => void save()}>Baixar cópia</button>
          <button className="quiet" onClick={() => file.current?.click()}>Restaurar cópia</button>
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void load(f)
          }} />
        </div>
        <p className="hint">As gravações não entram na cópia. <a href="#/privacidade">Privacidade</a> e <a href="#/termos">termos</a>.</p>
        <p role="status">{data}</p>
      </section>
    </div>
  )
}
