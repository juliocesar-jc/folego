// Iguala o volume sentido das notas gravadas: mede cada gravação já com o filtro do app e guarda o acerto (`trim`) em som.json.
// Uso: node scripts/som/igualar.mjs   (com o app aberto em TELAS_URL ou localhost:5173). Rode depois de gerar.py ou de mexer em SOFTEN.
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

/** Volume de chegada em LUFS (BS.1770). O mesmo para os três instrumentos. */
const TARGET = -19.5
const FILE = 'src/assets/som.json'
const URL = process.env.TELAS_URL ?? 'http://localhost:5173'
const browser = await chromium.launch()
const measure = async (id) => {
  const page = await browser.newPage()
  await page.goto(`${URL}/icon-192.png`)
  return page.evaluate(async (id) => {
    const at = '/src/audio/synth.ts', RATE = 48000, LONG = 1.4
    const from = async (name) => (await (await fetch(at)).text()).match(new RegExp(`"(/src/audio/${name}\\.ts[^"]*)"`))[1]
    const [synth, room, bank] = await Promise.all([at, await from('room'), await from('bank')].map((u) => import(u)))
    await bank.loadBank(id)
    const { pieces } = bank.bank(id)
    const mids = pieces.map((p) => Math.round(p.midi))
    // O volume sorteado de cada nota atrapalharia a medida.
    Math.random = () => 0.5
    const c = new OfflineAudioContext(1, Math.round(RATE * LONG * mids.length), RATE), to = room.room(c)
    mids.forEach((m, i) => synth.reedNote(c, m, { when: i * LONG + 0.02, seconds: 1, gain: 0.2, of: id, to }))
    const k = new OfflineAudioContext(1, c.length, RATE), s = k.createBufferSource()
    s.buffer = await c.startRendering()
    s.connect(new IIRFilterNode(k, { feedforward: [1.53512485958697, -2.69169618940638, 1.19839281085285], feedback: [1, -1.69065929318241, 0.73248077421585] }))
      .connect(new IIRFilterNode(k, { feedforward: [1, -2, 1], feedback: [1, -1.99004745483398, 0.99007225036621] })).connect(k.destination)
    s.start()
    const y = (await k.startRendering()).getChannelData(0)
    return mids.map((_, i) => {
      const a = Math.round((i * LONG + 0.12) * RATE), b = Math.round((i * LONG + 0.95) * RATE)
      let sum = 0
      for (let j = a; j < b; j++) sum += y[j] ** 2
      return -0.691 + 10 * Math.log10(sum / (b - a))
    })
  }, id)
}
const table = JSON.parse(readFileSync(FILE, 'utf8'))
const ids = ['gaita', 'flauta', 'escaleta']
const all = await Promise.all(ids.map(measure))
await browser.close()
ids.forEach((id, n) => {
  table[id].forEach((p, i) => { p.trim = Math.round(((p.trim ?? 0) + TARGET - all[n][i]) * 10) / 10 })
  console.log(`${id}: medido ${Math.min(...all[n]).toFixed(1)} a ${Math.max(...all[n]).toFixed(1)} LUFS, acerto ${Math.min(...table[id].map((p) => p.trim))} a ${Math.max(...table[id].map((p) => p.trim))} dB`)
})
// Uma gravação por linha, como o gerador escreve.
const line = (p) => `    ${JSON.stringify(p).replaceAll('":', '": ').replaceAll(',', ', ')}`
writeFileSync(FILE, `{\n${Object.entries(table).map(([k, v]) => `  "${k}": [\n${v.map(line).join(',\n')}\n  ]`).join(',\n')}\n}\n`)
