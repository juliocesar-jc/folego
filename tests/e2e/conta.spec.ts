import { expect, test, type Page } from '@playwright/test'
import { micFrom, saved, setting, skipWelcome } from './helpers.ts'
import { acceptGoogle, startApp } from './server.ts'

test.use({ launchOptions: micFrom('escala.wav') })
test.describe.configure({ mode: 'serial' })

let app: Awaited<ReturnType<typeof startApp>>
test.beforeEach(async ({}, info) => {
  app = await startApp(4300 + info.workerIndex)
})
test.afterEach(() => app.stop())

const attempt = (id: string, score = 90) => ({ id, at: Date.now() - 1e6, day: new Date().toLocaleDateString('en-CA'), kind: 'song', ref: 'ode', mode: 'play', score })

async function enter(page: Page) {
  await acceptGoogle(page, app.home)
  await page.goto(`${app.home}/#/ajustes`)
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  await expect(page.getByText('dona@exemplo.test')).toBeVisible()
  await expect(page.getByText(/Tudo sincronizado/)).toBeVisible({ timeout: 10_000 })
}

test('treino sem internet no celular aparece no computador', async ({ browser }) => {
  const phone = await (await browser.newContext({ baseURL: app.home, viewport: { width: 390, height: 780 } })).newPage()
  const computer = await (await browser.newContext({ baseURL: app.home, viewport: { width: 1366, height: 768 } })).newPage()
  await skipWelcome(phone, {}, [attempt('antes', 71)], app.home)
  await enter(phone)
  await phone.screenshot({ path: 'test-results/conta-celular.png', fullPage: true })

  await phone.context().setOffline(true)
  await phone.getByRole('group', { name: 'Meta da semana' }).getByRole('radio', { name: '3 treinos' }).check()
  await expect(phone.getByText(/Sem conexão/)).toBeVisible({ timeout: 8000 })
  expect((await saved(phone, 'pending')).length).toBeGreaterThan(0)
  await phone.context().setOffline(false)
  await expect(phone.getByText(/Tudo sincronizado/)).toBeVisible({ timeout: 10_000 })
  expect(await saved(phone, 'pending')).toEqual([])

  await skipWelcome(computer, {}, [], app.home)
  await enter(computer)
  await expect(computer.getByRole('group', { name: 'Meta da semana' }).getByRole('radio', { name: '3 treinos' })).toBeChecked()
  await computer.screenshot({ path: 'test-results/conta-computador.png', fullPage: true })
  await computer.goto(`${app.home}/#/musica/ode`)
  await expect(computer.getByText('Melhor nota: 71')).toBeVisible()
})

test('recordes de dois aparelhos se juntam, mesmo com o novo entrando depois', async ({ browser }) => {
  const open = async () => (await browser.newContext({ baseURL: app.home, viewport: { width: 390, height: 780 } })).newPage()
  const [old, fresh] = [await open(), await open()]
  await skipWelcome(old, { lab: { bends: { "-4'": { held: 5, off: 0 } } } }, [], app.home)
  await enter(old)
  await skipWelcome(fresh, { lab: { bends: { "-2'": { held: 1, off: 0 } } } }, [], app.home)
  await enter(fresh)
  await expect.poll(() => setting(fresh, 'lab').then((l) => Object.keys(l.bends).toSorted())).toEqual(["-2'", "-4'"])
  await expect.poll(() => saved(fresh, 'pending')).toEqual([])
  // O antigo nunca mais abre: a conta precisa guardar os dois sozinha.
  const data = await app.env.DB.prepare("SELECT data FROM records WHERE kind = 'setting' AND id = 'lab'").first() as { data: string }
  expect(Object.keys(JSON.parse(data.data).value.bends).toSorted()).toEqual(["-2'", "-4'"])
})

test('sair, apagar e entrar com outra conta sem misturar', async ({ page }) => {
  await skipWelcome(page, {}, [attempt('dela')], app.home)
  await enter(page)
  await page.getByRole('button', { name: 'Criar um convite' }).click()
  const link = await page.getByLabel('Link do convite').inputValue()
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  await page.getByRole('button', { name: 'Sair e manter' }).click()
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible()

  app.state.email = 'ana@exemplo.test'
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  await expect(page.getByText('ainda não tem convite')).toBeVisible()
  await page.goto(link)
  await expect(page.getByText(/Convite aceito/)).toBeVisible()
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  await expect(page.getByText('já foi usado com outra conta')).toBeVisible({ timeout: 10_000 })
  await page.screenshot({ path: 'test-results/outra-conta.png' })
  const rows = async (email: string) => (await app.env.DB.prepare('SELECT r.id FROM records r JOIN "user" u ON u.id = r.user_id WHERE u.email = ? AND r.kind = ?').bind(email, 'attempt').all()).results.map((r: { id: string }) => r.id) as string[]
  expect(await rows('ana@exemplo.test')).toEqual([])
  // Apagar recarrega a página: espera essa volta antes de seguir.
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: /Apagar daqui/ }).click()])
  await page.goto(`${app.home}/#/ajustes`)
  await expect(page.getByText(/Tudo sincronizado/)).toBeVisible({ timeout: 10_000 })
  expect(await rows('ana@exemplo.test')).toEqual([])
  expect(await rows('dona@exemplo.test')).toEqual(['dela'])
  await expect(page.getByRole('heading', { name: 'Convidar alguém' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Apagar a conta', exact: true }).click()
  await page.getByRole('button', { name: 'Apagar só a conta' }).click()
  await expect(page.getByText('Conta apagada do servidor')).toBeVisible()
  expect((await app.env.DB.prepare('SELECT * FROM "user"').all()).results).toHaveLength(1)
})

test('coach com IA: liga, responde, monta treino e cria melodia', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 340 })
  await skipWelcome(page, {}, [attempt('x'), { ...attempt('y'), kind: 'drill', ref: 'limpa-sopro', skill: 'soprar' }], app.home)
  await page.evaluate(() => new Promise((ok) => { indexedDB.open('folego').onsuccess = (e) => { const t = (e.target as IDBOpenDBRequest).result.transaction('songs', 'readwrite'); t.objectStore('songs').put({ id: 'minha-1', updated: 1, song: { id: 'minha-1', title: 'SEGREDO IMPORTADO', author: '', origin: '', style: 'propria', bpm: 90, beatsPerBar: 4, beats: 4, chords: [], own: true, notes: [{ midi: 72, start: 0, beats: 4 }] } }); t.oncomplete = ok } }))
  await page.reload()
  await enter(page)
  await page.goto(`${app.home}/#/coach`)
  await expect(page.getByText('Quer ligar o coach com IA?')).toBeVisible()
  await page.screenshot({ path: 'test-results/ia-ligar.png', fullPage: true })
  expect(app.state.asked).toHaveLength(0)
  await page.getByRole('button', { name: 'Ligar', exact: true }).click()

  app.state.reply = JSON.stringify({ text: 'Relaxe os lábios e puxe menos ar.\n\nTente quatro notas longas no −2.', lesson: 'um-furo', screen: 'afinador' })
  await page.getByRole('button', { name: 'Por que minha nota sai abafada?' }).click()
  await expect(page.locator('.told').getByText(/Relaxe os lábios/)).toBeVisible()
  await expect(page.getByText('US$ 0,02 de US$ 10,00 neste mês')).toBeVisible()
  await expect(page.getByRole('button', { name: /Abrir o afinador/ })).toBeVisible()
  const sent = JSON.stringify(app.state.asked)
  expect(sent).toContain('<licoes>')
  expect(sent).toContain('Ode à Alegria')
  expect(sent).not.toMatch(/SEGREDO|exemplo\.test|Pessoa de Teste/)

  app.state.reply = JSON.stringify({ name: 'Noite calma', why: 'Começa pelo ar e termina com música.', blocks: [{ kind: 'breath', ref: null, mode: null, minutes: 2 }, { kind: 'drill', ref: 'nao-existe', mode: null, minutes: 5 }, { kind: 'song', ref: 'ode', mode: 'slow', minutes: 5 }] })
  await page.getByRole('button', { name: 'Montar treino' }).click()
  await page.getByRole('textbox').fill('quero relaxar')
  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.getByText('Noite calma')).toBeVisible()
  await expect(page.locator('.ask-blocks li')).toHaveCount(2)
  await page.screenshot({ path: 'test-results/ia-treino.png', fullPage: true })

  await page.getByRole('button', { name: 'Criar melodia' }).click()
  app.state.reply = JSON.stringify({ title: 'Quintal', why: 'Escute cada troca.', bpm: 80, beatsPerBar: 4, notes: ['C5', 'E5', 'G5', 'E5', 'C5', 'E5', 'C5'].map((note, i) => ({ note, beats: i === 6 ? 2 : 1 })) })
  await page.getByRole('textbox').fill('calma')
  await page.getByRole('button', { name: 'Enviar' }).click()
  await page.getByRole('button', { name: 'Ver “Quintal”' }).click()
  await expect(page.getByText(/7 notas em 2 compassos/)).toBeVisible()
  await page.getByRole('button', { name: 'Guardar música' }).click()
  await expect(page.getByRole('heading', { name: 'Quintal' })).toBeVisible()

  app.state.reply = 'Você manteve o ritmo.'
  await page.goto(`${app.home}/#/progresso`)
  await page.getByRole('button', { name: 'Pedir o comentário' }).click()
  await expect(page.getByText('Você manteve o ritmo.')).toBeVisible()
  // A tela mostra o texto enquanto ele é guardado: recarregar no mesmo milésimo cortaria a gravação.
  await expect.poll(() => page.evaluate(() => new Promise((ok) => {
    const q = indexedDB.open('folego')
    q.onsuccess = () => {
      const r = q.result.transaction('settings').objectStore('settings').get('weekNote')
      r.onsuccess = () => { q.result.close(); ok(!!r.result) }
    }
  }))).toBe(true)
  await page.reload()
  await expect(page.getByText('Você manteve o ritmo.')).toBeVisible()
})

test('privacidade e termos abrem antes de qualquer configuração', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  for (const [path, title] of [['privacidade', 'Privacidade'], ['termos', 'Termos de uso']] as const) {
    await page.goto(`${app.home}/#/${path}`)
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await page.screenshot({ path: `test-results/${path}.png`, fullPage: true })
  }
})
