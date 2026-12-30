import { expect, test, type Page } from '@playwright/test'
import { micFrom, saved, setting, skipWelcome } from './helpers.ts'
import { acceptGoogle, agree, startApp } from './server.ts'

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
  // No segundo aparelho, o aceite já vale.
  const box = page.getByLabel('Tenho 18 anos ou mais')
  await expect(box.or(page.getByText(/Tudo sincronizado/))).toBeVisible({ timeout: 10_000 })
  if (await box.count()) await agree(page)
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
  await agree(page)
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

test('aberto ao público: aceita os textos antes de subir, manda recado e o dono lê', async ({ page, browser }) => {
  Object.assign(app.env, { SIGNUP: 'aberto', CONTROLLER_NAME: 'Pessoa Responsável' })
  app.state.email = 'nova@exemplo.test'
  await page.setViewportSize({ width: 390, height: 780 })
  await skipWelcome(page, {}, [attempt('dela')], app.home)
  await acceptGoogle(page, app.home)
  await page.goto(`${app.home}/#/ajustes`)
  await expect(page.getByText('precisam de um convite')).toHaveCount(0)
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  await expect(page.getByText('Falta um passo')).toBeVisible()
  await page.screenshot({ path: 'test-results/aceite.png' })
  await expect(page.getByRole('button', { name: 'Continuar', exact: true })).toBeDisabled()
  const count = async () => (await app.env.DB.prepare('SELECT id FROM records').all()).results.length
  expect(await count()).toBe(0)
  await agree(page)
  await expect(page.getByText(/Tudo sincronizado/)).toBeVisible({ timeout: 10_000 })
  expect(await count()).toBeGreaterThan(0)

  // Os textos mudam com o app aberto: ele percebe sozinho, avisa em Hoje e só volta a subir depois do aceite.
  await app.env.DB.prepare(`UPDATE agreements SET version = 'antiga'`).run()
  await page.getByRole('button', { name: 'Sincronizar agora' }).click()
  await expect(page.getByText('Falta um passo')).toBeVisible()
  await page.goto(`${app.home}/#/conversa/${'x'.repeat(20)}`)
  await expect(page.getByText('Nada foi apagado')).toBeVisible()
  await page.goto(`${app.home}/#/`)
  await page.getByRole('heading', { name: 'Falta aceitar os textos' }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'test-results/aceitar-de-novo.png' })
  await page.getByRole('button', { name: 'Ver e aceitar' }).click()
  await agree(page)
  await expect(page.getByText(/Tudo sincronizado/)).toBeVisible({ timeout: 10_000 })

  await page.goto(`${app.home}/#/privacidade`)
  await expect(page.getByText('Pessoa Responsável')).toBeVisible()
  await page.goto(`${app.home}/#/contato/direitos`)
  await expect(page.getByLabel('Assunto')).toHaveValue('direitos')
  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.getByRole('alert')).toContainText('Conte um pouco mais')
  await page.getByLabel('Recado').fill('Esta obra é minha e não autorizei o uso dela.')
  await page.getByLabel(/^E-mail para resposta/).fill('autora@exemplo.test')
  await page.screenshot({ path: 'test-results/contato.png', fullPage: true })
  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.getByText('A resposta vai para autora@exemplo.test')).toBeVisible()

  app.state.email = 'dona@exemplo.test'
  const owner = await (await browser.newContext({ baseURL: app.home, viewport: { width: 1366, height: 768 } })).newPage()
  await skipWelcome(owner, {}, [], app.home)
  await enter(owner)
  await app.env.DB.prepare('INSERT INTO app_errors VALUES (?, ?, ?, ?, ?, ?, ?)').bind('e1', Date.now(), Date.now(), 3, 'musica', 'TypeError: Cannot read properties of undefined (reading \'midi\')', 'at ver (/assets/SongPage-abc.js:12:345)\nat outra (/assets/index-abc.js:1:99)').run()
  await owner.reload()
  await owner.getByRole('link', { name: 'Recados: 2 esperando você' }).click()
  await expect(owner.getByText('Esta obra é minha')).toBeVisible()
  await owner.screenshot({ path: 'test-results/recados.png' })
  await owner.getByRole('button', { name: 'Apagar', exact: true }).click()
  await owner.getByRole('button', { name: 'Apagar de vez' }).click()
  await expect(owner.getByText('Nenhum recado por aqui')).toBeVisible()
  await owner.getByText('Detalhes', { exact: true }).click()
  await owner.screenshot({ path: 'test-results/erros-dona.png', fullPage: true })
  await owner.getByRole('button', { name: 'Já resolvi' }).click()
  await expect(owner.getByRole('heading', { name: 'Erros do app' })).toBeHidden()
})

test('privacidade e termos abrem antes de qualquer configuração', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 })
  for (const [path, title] of [['privacidade', 'Privacidade'], ['termos', 'Termos de uso'], ['contato', 'Fale com quem cuida do app']] as const) {
    await page.goto(`${app.home}/#/${path}`)
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
    await page.screenshot({ path: `test-results/${path}.png`, fullPage: true })
  }
})
