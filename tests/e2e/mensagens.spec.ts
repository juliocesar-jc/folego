import { expect, test, type Page } from '@playwright/test'
import type { Message } from '../../shared/social.ts'
import { skipWelcome } from './helpers.ts'

const PID = '11111111-2222-4333-8444-555555555555'
type Call = { path: string; body: Record<string, unknown> }

/** Servidor de mentira na própria página: dá para atrasar e derrubar respostas na hora certa. */
async function open(page: Page, count: number, over: { slow?: number; song?: string } = {}) {
  const now = Date.now()
  const all: Message[] = Array.from({ length: count }, (_, i) => ({ id: i + 1, mine: i % 2 === 1, text: `mensagem ${i + 1}`, song: null, at: now - (count - i) * 60_000 }))
  if (over.song) all.push({ id: count + 1, mine: false, text: '', song: over.song, at: now })
  const calls: Call[] = []
  const keys = new Set<string>()
  const state = { all, calls, slow: over.slow ?? 0, drop: 0, offline: false }
  await page.context().route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace('/api/', '')
    const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>
    calls.push({ path, body })
    if (path === 'account') return route.fulfill({ json: { ready: true, open: false, by: null, letters: 0, person: { id: 'eu', name: 'Eu', email: 'eu@exemplo.test', owner: false, agreed: true } } })
    if (state.offline && path !== 'account') return route.abort()
    if (path === 'social/say') {
      const { key, text, song } = body as { key: string; text: string; song: string | null }
      if (!keys.has(key)) all.push({ id: all.at(-1)!.id + 1, mine: true, text, song, at: Date.now(), key })
      keys.add(key)
      if (state.slow) await new Promise((ok) => setTimeout(ok, state.slow))
      if (state.drop-- > 0) return route.abort()
    }
    if (path === 'social/unsay') all.splice(all.findIndex((m) => m.id === body.id), 1)
    if (path === 'social/chat' || path === 'social/say' || path === 'social/unsay') {
      const rest = all.filter((m) => m.id < ((body.before as number) ?? Infinity))
      return route.fulfill({ json: { messages: rest.slice(-50), more: rest.length > 50 } })
    }
    if (path.startsWith('social')) return route.fulfill({ json: { profile: { nick: 'Lua', code: 'abc', since: 1, share: true }, closed: false, friends: [{ pid: PID, nick: 'Rafa', week: null, days: 0, goal: 5, unread: 0 }], asks: [], blocked: [], feed: [], reports: [] } })
    return route.fulfill({ json: {} })
  })
  await page.goto(`/#/conversa/${PID}`)
  // A conta só é perguntada ao abrir o app.
  await page.reload()
  await expect(page.locator('.bubble').last()).toBeVisible()
  return state
}
const field = (page: Page) => page.getByLabel('Mensagem para Rafa')
const send = (page: Page) => page.getByRole('button', { name: 'Enviar' })
const gap = (page: Page) => page.locator('.chat-list').evaluate((e) => Math.round(e.scrollHeight - e.scrollTop - e.clientHeight))

test.use({ serviceWorkers: 'block' })

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`conversa longa em ${viewport.width}x${viewport.height}: só a lista rola, e ela abre no fim`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await skipWelcome(page)
    // A última é uma música do acervo: a capa chega depois e não pode empurrar o fim para fora.
    await open(page, 60, { song: 'adf002199' })
    await expect(page.locator('.sent-song')).toBeVisible()
    await expect.poll(() => gap(page)).toBeLessThan(3)
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThan(2)
  })
}

test('o que é digitado durante o envio fica, e voltar no meio não duplica', async ({ page }) => {
  await skipWelcome(page)
  const server = await open(page, 2, { slow: 500 })
  await field(page).fill('Oi')
  await page.keyboard.press('Enter')
  await expect(field(page)).toHaveValue('')
  await page.keyboard.type('tudo bem?')
  await expect(field(page)).toHaveValue('tudo bem?')
  await send(page).click()
  await page.getByRole('button', { name: 'Voltar' }).click()
  await page.evaluate((pid) => { location.hash = `#/conversa/${pid}` }, PID)
  await expect(page.locator('.bubble')).toHaveCount(4)
  await expect(field(page)).toHaveValue('')
  await expect(page.locator('.going')).toHaveCount(0)
  expect(server.all.map((m) => m.text)).toEqual(['mensagem 1', 'mensagem 2', 'Oi', 'tudo bem?'])
})

test('resposta perdida: texto e música voltam a ser mandados uma vez só', async ({ page }) => {
  await skipWelcome(page)
  const server = await open(page, 2)
  server.drop = 1
  await field(page).fill('ok')
  await send(page).click()
  await expect(page.locator('.said.by-me').last()).toContainText('ok')
  await expect(field(page)).toHaveValue('')
  // A consulta seguinte mostra que ela chegou, e o aviso de falha some sozinho.
  await expect(page.locator('.stuck')).toHaveCount(0, { timeout: 9000 })
  server.drop = 1
  await page.getByRole('button', { name: 'Mandar uma música' }).click()
  await page.locator('.chat-songs button').first().click()
  await expect(page.locator('.stuck')).toHaveCount(1)
  await page.getByRole('button', { name: 'Mandar de novo' }).click()
  await expect(page.locator('.stuck')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  // O mesmo texto, de propósito, é outra mensagem.
  await field(page).fill('ok')
  await send(page).click()
  await expect.poll(() => server.all.slice(2).map((m) => m.text || 'música')).toEqual(['ok', 'música', 'ok'])
  await expect(page.locator('.bubble')).toHaveCount(5)
})

test('sem internet: a fila espera na ordem, sobrevive a sair da tela e vai sozinha', async ({ page }) => {
  await skipWelcome(page)
  const server = await open(page, 2)
  server.offline = true
  for (const text of ['um', 'dois', 'tres']) {
    await field(page).fill(text)
    await send(page).click()
  }
  await expect(page.locator('.stuck')).toHaveCount(3)
  await expect(page.getByRole('alert')).toContainText('Sem internet')
  await page.screenshot({ path: 'test-results/conversa-parada.png' })
  await page.getByRole('button', { name: 'Descartar: dois' }).click()
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page.locator('.stuck')).toHaveCount(0)
  await page.evaluate((pid) => { location.hash = `#/conversa/${pid}` }, PID)
  await expect(page.locator('.stuck')).toHaveCount(2)
  server.offline = false
  await expect.poll(() => server.all.map((m) => m.text), { timeout: 9000 }).toEqual(['mensagem 1', 'mensagem 2', 'um', 'tres'])
  await expect(page.locator('.stuck, .going')).toHaveCount(0)
  await expect(page.locator('.bubble')).toHaveCount(4)
})

test('mensagem antiga: carregar para trás guarda o lugar, e apagar tira da tela', async ({ page }) => {
  await skipWelcome(page)
  const server = await open(page, 120)
  await page.getByRole('button', { name: 'Ver mais antigas' }).click()
  await expect(page.locator('.bubble')).toHaveCount(100)
  await page.getByRole('button', { name: 'Apagar: mensagem 30', exact: true }).click()
  await page.getByRole('button', { name: 'Apagar', exact: true }).click()
  await expect(page.locator('.bubble')).toHaveCount(99)
  expect(server.all.some((m) => m.id === 30)).toBe(false)
  // Quem está relendo não é levado para o fim quando chega outra; o botão leva.
  await page.locator('.chat-list').evaluate((e) => { e.scrollTop = 600 })
  server.all.push({ id: 200, mine: false, text: 'cheguei', song: null, at: Date.now() })
  const below = page.getByRole('button', { name: 'Mensagem nova' })
  await expect(below).toBeVisible({ timeout: 9000 })
  expect(await gap(page)).toBeGreaterThan(500)
  const box = (await below.boundingBox())!
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height / 2)
  await expect.poll(() => gap(page)).toBeLessThan(3)
})

test('aviso de outra conta neste aparelho é desligado no servidor', async ({ page }) => {
  await skipWelcome(page)
  await page.evaluate(() => {
    localStorage.setItem('folego:aparelho', 'a'.repeat(72))
    localStorage.setItem('folego:avisar-mensagens', 'outra-pessoa')
  })
  const server = await open(page, 2)
  await expect.poll(() => server.calls.some((c) => c.path === 'push/messages')).toBe(true)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('folego:avisar-mensagens'))).toBeNull()
})

test('amigo apaga a última: quem está relendo não sai do lugar', async ({ page }) => {
  await skipWelcome(page)
  const server = await open(page, 49)
  await page.locator('.chat-list').evaluate((e) => { e.scrollTop = 300 })
  server.all.pop()
  await expect(page.locator('.bubble')).toHaveCount(48, { timeout: 9000 })
  expect(await page.locator('.chat-list').evaluate((e) => e.scrollTop)).toBeLessThan(400)
})

test('quem ainda não fez a primeira lição também conversa', async ({ page }) => {
  await open(page, 2)
  await expect(field(page)).toBeVisible()
})
