import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { micFrom, skipWelcome } from './helpers.ts'
import { acceptGoogle, agree, startApp } from './server.ts'

test.use({ launchOptions: micFrom('escala.wav'), contextOptions: { reducedMotion: 'reduce' } })

let app: Awaited<ReturnType<typeof startApp>>
test.beforeEach(async ({}, info) => {
  app = await startApp(4500 + info.workerIndex)
})
test.afterEach(() => app.stop())

const today = () => new Date().toLocaleDateString('en-CA')
const played = (ref: string, score: number) => ({ id: `${ref}${score}`, at: Date.now() + 60_000, day: today(), kind: 'song', ref, mode: 'play', score })

async function enter(page: Page, email: string) {
  app.state.email = email
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  await expect(page.getByText(email)).toBeVisible()
  await agree(page)
  await expect(page.getByText(/Tudo sincronizado/)).toBeVisible({ timeout: 10_000 })
}
async function clean(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect.soft(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.any[0]?.message ?? ''}`)), screen).toEqual([])
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen).toBeLessThanOrEqual(0)
}

test('duas pessoas viram amigas, treinam juntas, conversam e aplaudem', async ({ browser }) => {
  test.setTimeout(90_000)
  const contexts = await Promise.all([{ width: 1366, height: 768 }, { width: 390, height: 780 }].map((viewport) => browser.newContext({ baseURL: app.home, viewport, reducedMotion: 'reduce' })))
  const [dona, ana] = (await Promise.all(contexts.map((c) => c.newPage()))) as [Page, Page]
  for (const p of [dona, ana]) await acceptGoogle(p, app.home)

  await skipWelcome(dona, {}, [], app.home)
  await dona.goto(`${app.home}/#/ajustes`)
  await enter(dona, 'dona@exemplo.test')
  await dona.getByRole('button', { name: 'Criar um convite' }).click()
  const invite = await dona.getByLabel('Link do convite').inputValue()
  await dona.getByRole('navigation').getByRole('link', { name: 'Amigos' }).click()
  await expect(dona.getByRole('heading', { name: 'Treinar com amigos' })).toBeVisible()
  await dona.screenshot({ path: 'test-results/amigos-criar.png', fullPage: true })
  await clean(dona, 'criar')
  await dona.getByLabel('Seu apelido').fill('<oi>')
  await dona.getByRole('button', { name: 'Criar perfil' }).click()
  await expect(dona.getByRole('alert')).toContainText('2 a 24')
  await dona.getByLabel('Seu apelido').fill('Lua')
  await dona.getByRole('button', { name: 'Criar perfil' }).click()
  await dona.getByRole('button', { name: 'Chamar amigo' }).click()
  const link = await dona.getByLabel('Link de amizade').inputValue()
  await clean(dona, 'link')
  await dona.getByRole('button', { name: 'Fechar' }).click()

  // A Ana recebe o convite do app e o link de amizade, e abre o link antes de ter conta.
  await skipWelcome(ana, {}, [played('ode', 97), played('saints', 84)], app.home)
  await ana.goto(invite)
  await ana.goto(link)
  await expect(ana.getByRole('heading', { name: 'Um amigo chamou você' })).toBeVisible()
  await ana.getByRole('button', { name: 'Entrar na conta' }).click()
  app.state.email = 'ana@exemplo.test'
  await ana.getByRole('button', { name: 'Entrar com Google' }).click()
  // Depois do login, o app volta sozinho para o convite do amigo.
  await agree(ana)
  await ana.getByLabel('Seu apelido').fill('Ana')
  await ana.getByRole('button', { name: 'Criar perfil' }).click()
  await ana.getByRole('button', { name: 'Pedir amizade' }).click()
  await expect(ana.getByText('Pedido enviado')).toBeVisible()
  await expect(ana.getByText(/Você tirou três estrelas em/)).toBeVisible({ timeout: 8000 })

  await dona.goto(`${app.home}/#/`)
  await dona.reload()
  await expect(dona.getByText('Ana pediu a sua amizade.')).toBeVisible()
  await dona.screenshot({ path: 'test-results/amigos-hoje.png' })
  await dona.getByRole('button', { name: 'Ver amigos' }).click()
  await dona.getByRole('button', { name: 'Aceitar' }).click()
  await expect(dona.getByText('Você e Ana agora são amigos.')).toBeVisible()
  await expect(dona.getByText(/tirou três estrelas em Ode à Alegria/)).toBeVisible()
  await dona.getByRole('button', { name: 'Aplaudir Ana' }).first().click()
  await expect(dona.getByRole('button', { name: /aplaudir Ana/, pressed: true })).toHaveCount(1)
  await expect(dona.getByText('0 de 10 treinos', { exact: true })).toBeVisible()
  await dona.screenshot({ path: 'test-results/amigos-computador.png', fullPage: true })
  await clean(dona, 'turma')

  await ana.reload()
  await expect(ana.getByText('1 aplauso')).toBeVisible()
  await ana.screenshot({ path: 'test-results/amigos-celular.png', fullPage: true })
  await clean(ana, 'turma no celular')
  // Conversa: a Ana escreve, manda uma música e a dona vê o número, abre e responde.
  await ana.getByRole('button', { name: 'Conversar com Lua' }).click()
  await expect(ana.getByRole('heading', { name: 'Puxe conversa com Lua' })).toBeVisible()
  await clean(ana, 'conversa vazia')
  await ana.screenshot({ path: 'test-results/conversa-vazia.png' })
  await ana.getByLabel('Mensagem para Lua').fill('Oi! <b>Bora</b> tocar?')
  await ana.getByRole('button', { name: 'Enviar' }).click()
  await expect(ana.locator('.bubble')).toContainText('<b>Bora</b>')
  await ana.getByRole('button', { name: 'Mandar uma música' }).click()
  await ana.getByLabel('Buscar no app').fill('ode a alegria')
  await ana.locator('.chat-songs button').first().click()
  await expect(ana.locator('.sent-song')).toContainText('Ode à Alegria')
  await dona.reload()
  await expect(dona.getByRole('button', { name: 'Conversar com Ana, 2 mensagens novas' })).toBeVisible()
  await dona.screenshot({ path: 'test-results/amigos-nova.png' })
  await dona.getByRole('button', { name: 'Conversar com Ana, 2 mensagens novas' }).click()
  await expect(dona.locator('.bubble')).toHaveCount(2)
  await dona.getByLabel('Mensagem para Ana').fill('Bora! Já abri a sua.')
  await dona.keyboard.press('Enter')
  await expect(dona.locator('.said.by-me')).toHaveCount(1)
  // A resposta chega sozinha na tela da Ana.
  await expect(ana.getByText('Bora! Já abri a sua.', { exact: true })).toBeVisible({ timeout: 9000 })
  await clean(dona, 'conversa no computador')
  await clean(ana, 'conversa no celular')
  await dona.screenshot({ path: 'test-results/conversa-computador.png' })
  await ana.screenshot({ path: 'test-results/conversa-celular.png' })
  await ana.getByRole('button', { name: /^Apagar: Oi!/ }).click()
  await ana.getByRole('button', { name: 'Apagar', exact: true }).click()
  await expect(dona.locator('.bubble')).toHaveCount(2, { timeout: 9000 })
  await dona.locator('.sent-song').click()
  await expect(dona.getByRole('heading', { name: 'Ode à Alegria', level: 1 })).toBeVisible()
  await dona.goto(`${app.home}/#/amigos`)
  await ana.getByRole('button', { name: 'Voltar' }).click()

  await ana.getByRole('button', { name: 'Opções de Lua' }).click()
  await ana.screenshot({ path: 'test-results/amigos-opcoes.png' })
  await clean(ana, 'opções')
  // Desfazer apaga a conversa dos dois: o primeiro toque só pergunta.
  await ana.getByRole('button', { name: 'Desfazer amizade' }).click()
  await expect(ana.getByText('Desfazer a amizade com Lua?')).toBeVisible()
  await ana.getByRole('button', { name: 'Manter' }).click()
  await ana.getByLabel('Denunciar').selectOption('outro motivo')
  await ana.getByRole('button', { name: 'Enviar denúncia' }).click()
  await expect(ana.getByText('Denúncia enviada.')).toBeVisible()

  await dona.reload()
  await expect(dona.getByRole('heading', { name: 'A sua semana' })).toBeVisible()
  await expect(dona.getByText(/tirou três estrelas/)).toHaveCount(0)

  // A dona lê a denúncia junto dos recados, com as mensagens que a conversa já não tem.
  await dona.goto(`${app.home}/#/recados`)
  await dona.getByText('Ler as mensagens denunciadas').click()
  await expect(dona.getByText('Bora! Já abri a sua.')).toBeVisible()
  await clean(dona, 'denúncias')
  await dona.screenshot({ path: 'test-results/denuncias.png', fullPage: true })
  await dona.getByRole('button', { name: 'Fechar perfil' }).click()
  await expect(dona.getByText('Esta denúncia é sobre você')).toBeVisible()
  await dona.getByRole('button', { name: 'Descartar' }).click()
  await expect(dona.getByText('Denúncia descartada.')).toBeVisible()
  await dona.getByText('Agir na conta de alguém').click()
  await dona.getByLabel('E-mail da conta').fill('ana@exemplo.test')
  await dona.getByRole('button', { name: 'Apagar a conta' }).click()
  await clean(dona, 'agir na conta')
  await dona.screenshot({ path: 'test-results/agir.png', fullPage: true })
  await dona.getByRole('button', { name: 'Apagar a conta' }).click()
  await expect(dona.getByText('Conta apagada.')).toBeVisible()
})
