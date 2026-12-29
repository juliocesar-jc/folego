// Confere o som do app sem ouvido: renderiza no navegador, passa pelo ouvinte do próprio app e mede volume e estouro.
// Uso: node scripts/som/medir.mjs [pasta para salvar .wav]   (com o app aberto em TELAS_URL ou localhost:5173)
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const URL = process.env.TELAS_URL ?? 'http://localhost:5173'
const out = process.argv[2]
if (out) mkdirSync(out, { recursive: true })
// Uma imagem serve de página: o som não depende das telas.
const browser = await chromium.launch()
// Cada parte em uma janela própria, ao mesmo tempo: de uma vez só, passava de dois minutos.
const SLICES = 4
const PARTS = ['gaita', 'flauta', 'escaleta', 'cliques', ...Array.from({ length: SLICES }, (_, i) => `musicas-${i}`), 'climas-0', 'climas-1']
const measure = async (part) => {
const page = await (await browser.newContext()).newPage()
await page.goto(`${URL}/icon-192.png`)
return page.evaluate(async ({ part, SLICES }) => {
  const mine = (kind, i, of) => part === `${kind}-${i % of}`
  const [listener, inst, songs, arrange] = await Promise.all(['audio/listener', 'music/instrument', 'content/songs', 'music/arrange'].map((m) => import(`/src/${m}.ts`)))
  // Depois de uma edição, o Vite serve cada módulo com outro endereço. Os do som precisam ser os mesmos que tocam, senão quem soa é a reserva.
  const from = async (url, name) => (await (await fetch(url)).text()).match(new RegExp(`"(/src/audio/${name}\\.ts[^"]*)"`))[1]
  const bandAt = '/src/audio/band.ts', synthAt = await from(bandAt, 'synth')
  const [band, synth, room, bank] = await Promise.all([bandAt, synthAt, await from(synthAt, 'room'), await from(synthAt, 'bank')].map((u) => import(u)))
  const RATE = 48000
  const render = async (seconds, draw) => {
    const c = new OfflineAudioContext(1, Math.round(RATE * seconds), RATE)
    draw(c, room.room(c))
    return (await c.startRendering()).getChannelData(0)
  }
  // Volume perto do que o ouvido sente: o grave do contrabaixo e da zabumba pesa pouco.
  const felt = async (x) => {
    const c = new OfflineAudioContext(1, x.length, RATE), b = c.createBuffer(1, x.length, RATE), s = c.createBufferSource()
    b.copyToChannel(x, 0); s.buffer = b
    const cut = () => Object.assign(c.createBiquadFilter(), { type: 'highpass' })
    const f = cut(), g = cut(); f.frequency.value = 420; g.frequency.value = 120; f.Q.value = g.Q.value = -3
    s.connect(f).connect(g).connect(c.destination); s.start()
    return level((await c.startRendering()).getChannelData(0)).rms
  }
  const level = (x, a = 0, b = x.length) => { let s = 0, p = 0; for (let i = a; i < b; i++) { s += x[i] ** 2; p = Math.max(p, Math.abs(x[i])) } return { rms: 20 * Math.log10(Math.sqrt(s / (b - a)) + 1e-9), peak: p } }
  const hear = (i, x, noise = 0.0005) => {
    const l = new listener.Listener(i, noise), W = listener.WINDOW, pad = new Float32Array(x.length + W), got = []
    pad.set(x, W)
    for (let e = W; e <= pad.length; e += 800) { const r = l.push(pad.subarray(e - W, e), RATE, ((e - W) / RATE) * 1000); if (r.steady) got.push(r.steady) }
    return got
  }
  await Promise.all(['gaita', 'flauta', 'escaleta', 'violao', 'banda', 'sinais'].map(bank.loadBank))
  if (!bank.bank('gaita') || !bank.bank('banda')) throw new Error('as gravações não carregaram')
  const report = { notes: [], clicks: [], songs: [], wavs: {} }
  const gear = { harp: 'C', flute: 'german', keys: 32 }
  for (const id of ['gaita', 'flauta', 'escaleta'].filter((id) => id === part)) {
    bank.setTimbre(id)
    const i = inst.buildInstrument(id, gear)
    const [lo, hi] = inst.range(i)
    let ok = 0, n = 0
    const levels = [], cents = [], wrong = []
    for (let m = lo; m <= hi; m++) {
      const p = inst.playOf(i, m)
      if (!p || p.spot?.bend || p.spot?.over) continue
      n++
      const x = await render(1.5, (c, to) => synth.reedNote(c, m, { when: 0.05, seconds: 1.2, gain: 0.2, to }))
      const got = hear(i, x)
      if (got.length === 1 && got[0].kind === 'note' && got[0].midi === m) { ok++; cents.push(got[0].cents) } else wrong.push([m, got.map((g) => g.midi ?? g.kind)])
      levels.push([m, Math.round(level(x, 9600, 48000).rms * 10) / 10])
    }
    const v = levels.map((l) => l[1])
    report.notes.push({ id, ok, n, wrong, cents: [Math.min(...cents), Math.max(...cents)], db: [Math.min(...v), Math.max(...v)] })
  }
  for (const id of part === 'cliques' ? ['gaita', 'flauta', 'escaleta'] : []) {
    const i = inst.buildInstrument(id, gear)
    for (const bpm of [60, 132, 200]) {
      const x = await render(6, (c, to) => { for (let b = 0; b * 60 / bpm < 5.6; b++) synth.click(c, 0.1 + (b * 60) / bpm, b % 4 === 0, to) })
      report.clicks.push(`${id} ${bpm}: ${hear(i, x).filter((g) => g.kind !== 'unclear').length} notas falsas, pico ${level(x).peak.toFixed(2)}`)
    }
  }
  const pick = {}
  for (const s of songs.SONGS ?? songs.allSongs?.() ?? []) pick[`${s.style}-${s.beatsPerBar}${s.pulse ? 'c' : ''}`] ??= s
  bank.setTimbre('gaita')
  const g = inst.buildInstrument('gaita', gear)
  for (const [k, s] of Object.entries(pick).filter((_, i) => mine('musicas', i, SLICES))) {
    const a = arrange.arrange(s, g), beat = 60 / s.bpm, long = Math.min(11, s.beats * beat + 1)
    const notes = band.arrangeBand({ ...a, pulse: s.pulse }, a.chordShift)
    const only = await render(long, (c, to) => { for (const n of notes) if (n.at * beat < long - 1) band.playBand(c, n, 0.05 + n.at * beat, beat, to) })
    const mel = await render(long, (c, to) => { for (const n of a.notes) if (n.start * beat < long - 1) synth.reedNote(c, n.midi, { when: 0.05 + n.start * beat, seconds: n.beats * beat - 0.05, gain: 0.2, to }) })
    const both = await render(long, (c, to) => {
      for (const n of notes) if (n.at * beat < long - 1) band.playBand(c, n, 0.05 + n.at * beat, beat, to)
      for (const n of a.notes) if (n.start * beat < long - 1) synth.reedNote(c, n.midi, { when: 0.05 + n.start * beat, seconds: n.beats * beat - 0.05, gain: 0.2, to })
    })
    report.songs.push(`${k.padEnd(14)} ${s.id.padEnd(20)} banda ${((await felt(only)) - (await felt(mel))).toFixed(1)} dB sobre a melodia, juntos ${level(both).rms.toFixed(1)} dB, pico ${level(both).peak.toFixed(2)}, ${notes.length} batidas`)
    const pcm = new Int16Array(both.length); for (let j = 0; j < both.length; j++) pcm[j] = Math.max(-1, Math.min(1, both[j])) * 32767
    let bin = ''; const u = new Uint8Array(pcm.buffer); for (let j = 0; j < u.length; j += 8192) bin += String.fromCharCode(...u.subarray(j, j + 8192))
    report.wavs[`${k}-${s.id}`] = btoa(bin)
  }
  // Os climas de Improvisar: sem melodia, então a referência é uma nota longa do instrumento no mesmo volume.
  const { CLIMAS } = await import('/src/jam/climas.ts')
  const tone = !part.startsWith('climas') ? 0 : await felt(await render(8, (c, to) => { for (let t = 0; t < 8; t++) synth.reedNote(c, 72, { when: t, seconds: 0.95, gain: 0.2, to }) }))
  for (const m of CLIMAS.filter((_, i) => mine('climas', i, 2))) {
    const beat = 60 / m.bpm, long = 4 * m.beatsPerBar * beat
    const chords = m.bars.map((name, i) => ({ name, start: i * m.beatsPerBar, beats: m.beatsPerBar }))
    const notes = band.arrangeBand({ beats: chords.length * m.beatsPerBar, beatsPerBar: m.beatsPerBar, pulse: m.pulse, chords, style: m.style }, 0)
    const x = await render(long, (c, to) => { for (const n of notes) if (n.at * beat < long - 0.1) band.playBand(c, n, 0.02 + n.at * beat, beat, to) })
    report.songs.push(`clima ${m.id.padEnd(28)} banda ${((await felt(x)) - tone).toFixed(1)} dB sobre a nota, pico ${level(x).peak.toFixed(2)}, ${(notes.filter((n) => n.at * beat < long).length / (4 * m.beatsPerBar)).toFixed(1)} batidas por tempo`)
  }
  return report
}, { part, SLICES })
}
const all = await Promise.all(PARTS.map(measure))
const result = { notes: all.flatMap((r) => r.notes), clicks: all.flatMap((r) => r.clicks), songs: all.flatMap((r) => r.songs), wavs: Object.assign({}, ...all.map((r) => r.wavs)) }
for (const n of result.notes) console.log(`${n.id}: ${n.ok} de ${n.n} notas, desvio ${n.cents.map((c) => c.toFixed(0)).join(' a ')} centésimos, volume ${n.db.join(' a ')} dB`, n.wrong.length ? JSON.stringify(n.wrong) : '')
console.log(result.clicks.join('\n'))
console.log(result.songs.join('\n'))
if (out) for (const [k, b] of Object.entries(result.wavs)) {
  const pcm = Buffer.from(b, 'base64'), h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(48000, 24); h.writeUInt32LE(96000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  writeFileSync(join(out, `${k}.wav`), Buffer.concat([h, pcm]))
}
await browser.close()
