import { mkdirSync, writeFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { SONGS, songById } from '../../src/content/songs.ts'
import { band, writeMidi } from '../bench/banda.ts'
import { zip } from '../zip.ts'
import { saved, skipWelcome } from './helpers.ts'

const long = SONGS.filter((s) => s.notes.length > 30)
const songs = long.slice(0, 24)
/** Fora da coleção, para não ser repetida. */
const apart = long[30]!.id
const midi = (id: string, up = 0) => writeMidi([{ name: 'Vocal', program: 0, notes: songById(id).notes.map((n) => ({ ...n, midi: n.midi + up })) }])
/** Inventada para este teste. */
const TAB = 'Cantiga da Roda\n\n4 4 -4 5 5\nroda, roda, minha gente\n(6) 5 -4 +4'

const collection = () => zip([
  ...songs.map((s, i) => ({ name: `Coleção/${String(i + 1).padStart(2, '0')} - ${s.title}.mid`, data: band(s, songs[(i + 5) % songs.length]!, 900 + i, false).file })),
  { name: 'Coleção/The Beatles - Help.mid', data: midi(apart) },
  { name: 'Coleção/cópia.mid', data: midi(apart, 3) },
  { name: 'Coleção/roda.txt', data: TAB },
  { name: 'Coleção/estragado.mid', data: new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0]) },
  { name: 'Coleção/encarte.pdf', data: 'x' },
])
const bring = async (page: Page, name: string, data: Uint8Array) =>
  page.locator('input[type=file]').first().setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(data) })
const barriers = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.flatMap((v) => v.nodes.slice(0, 4).map((n) => `${v.id}: ${n.target.join(' ')} ${n.any[0]?.message ?? ''}`))
const guide = (page: Page) => expect(page).toHaveURL(/#\/musica\/minha-[\w-]+\/ver$/)

test('um zip inteiro: lê, confere, corrige e guarda de uma vez', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/adicionar/lote')
  await bring(page, 'colecao.zip', collection())
  await expect(page.getByRole('heading', { name: '26 músicas' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('1 arquivo de outro tipo ficou de fora.')).toBeAttached()

  await page.getByRole('button', { name: /^Não abriram/ }).click()
  await expect(page.getByText('estragado.mid')).toBeVisible()
  await page.getByRole('button', { name: /^Repetidas/ }).click()
  await expect(page.getByText('Igual a Help!')).toBeVisible()
  await page.getByRole('button', { name: /^Para guardar/ }).click()

  expect.soft(await barriers(page), 'lista').toEqual([])
  const name = page.getByRole('textbox', { name: 'Título' }).first()
  await name.fill('Meu nome para ela')
  await page.getByRole('button', { name: 'Ouvir Meu nome para ela' }).click()
  await expect(page.getByRole('button', { name: 'Parar Meu nome para ela' })).toBeVisible()
  await expect(page.locator('.lot-row').first().locator('.melody rect[data-at="now"]')).toHaveCount(1)

  // Trocar de faixa: o arquivo é reaberto dentro do zip.
  await page.getByRole('button', { name: 'Detalhes de Meu nome para ela' }).click()
  const voices = page.getByRole('radio')
  await voices.nth(2).waitFor()
  expect.soft(await barriers(page), 'detalhes').toEqual([])
  await voices.nth(1).check()
  await page.getByRole('textbox', { name: 'Artista' }).fill('Ana Prado')
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.locator('.lot-row').first()).toContainText('Ana Prado')

  const second = songs[1]!.title
  await page.getByRole('button', { name: `Tirar ${second}` }).click()
  await expect(page.getByRole('button', { name: 'Guardar 25 músicas' })).toBeVisible()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await page.getByRole('button', { name: `Tirar ${second}` }).click()
  await page.screenshot({ path: 'test-results/lote.png' })
  await page.getByRole('button', { name: 'Guardar 25 músicas' }).click()

  await expect(page).toHaveURL(/#\/musicas\/minhas$/)
  await expect(page.locator('.record:visible').first()).toContainText('Meu nome para ela')
  const rows = await saved(page, 'songs')
  expect(rows).toHaveLength(25)
  expect(await saved(page, 'pending')).toHaveLength(25)
  // A música famosa já aparece pronta na página dela.
  await page.goto('/#/conhecida/Help!/The%20Beatles/1965')
  await expect(page.getByRole('heading', { name: 'Pronta para tocar' })).toBeVisible()
  // Trazer de novo não duplica.
  await page.goto('/#/adicionar/lote')
  await bring(page, 'colecao.zip', zip([{ name: 'a.mid', data: midi(apart) }, { name: 'b.mid', data: midi('saints') }]))
  await page.getByRole('button', { name: /^Repetidas/ }).click()
  await expect(page.getByText('Você já tem esta').first()).toBeVisible()
})

test('se a gravação falha no meio, nada entra', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/adicionar/lote')
  await bring(page, 'c.zip', collection())
  const keep = page.getByRole('button', { name: 'Guardar 26 músicas' })
  await expect(page.getByRole('heading', { name: '26 músicas' })).toBeVisible({ timeout: 30_000 })
  await page.evaluate(() => {
    const real = IDBObjectStore.prototype.put
    let n = 0
    Object.assign(window, { mend: () => { IDBObjectStore.prototype.put = real } })
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: Parameters<typeof real>) {
      if (this.name === 'songs' && ++n === 10) throw new DOMException('cheio', 'QuotaExceededError')
      return real.apply(this, a)
    }
  })
  await keep.click()
  await expect(page.getByRole('alert')).toContainText('nada foi gravado')
  expect(await saved(page, 'songs')).toHaveLength(0)
  await page.evaluate(() => (window as unknown as { mend: () => void }).mend())
  await keep.click()
  await expect(page).toHaveURL(/minhas$/)
  expect(await saved(page, 'songs')).toHaveLength(26)
})

test('pasta com pastas dentro, parar no meio e livro em ABC', async ({ page }, info) => {
  await skipWelcome(page)
  await page.goto('/#/adicionar/lote')
  const folder = info.outputPath('pasta')
  mkdirSync(`${folder}/The Beatles`, { recursive: true })
  writeFileSync(`${folder}/The Beatles/Help.mid`, midi(apart))
  writeFileSync(`${folder}/roda.txt`, TAB)
  await page.locator('input[type=file]').last().setInputFiles(folder)
  await expect(page.getByRole('heading', { name: '2 músicas' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Detalhes de Help!' })).toContainText('The Beatles')
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Voltar' }).click()

  // Um livro grande solto na tela, interrompido: fica o que já foi lido.
  const book = Array.from({ length: 2500 }, (_, i) => `X:${i + 1}\nT:Peça ${i + 1}\nM:4/4\nL:1/8\nK:G\n${'GABc d2ef|gfed cBAG|'.repeat(12)}\n`).join('\n')
  const data = await page.evaluateHandle((text) => {
    const d = new DataTransfer()
    d.items.add(new File([text], 'livro.abc'))
    return d
  }, book)
  await page.locator('.add').dispatchEvent('drop', { dataTransfer: data })
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(page.locator('.lot-row, .chip-button').first()).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Parar aqui' }).click()
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Guardar/ }).or(page.getByRole('button', { name: 'Ver tocando' }))).toBeVisible()
})

test('da página da música até vê-la tocando: colar são dois toques, arquivo são dois e a escolha', async ({ page }) => {
  await skipWelcome(page)
  const known = '/#/conhecida/Valsa%20da%20Serra/Ana%20Prado/0'
  await page.goto(known)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate((t) => navigator.clipboard.writeText(t), TAB)
  await page.getByRole('button', { name: /Colar tablatura/ }).click()
  await page.getByRole('button', { name: 'Colar e ver tocando' }).click()
  await guide(page)
  // Voltar do guia leva à página da música, que agora está pronta.
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page.getByRole('heading', { name: 'Pronta para tocar' })).toBeVisible()
  const [row] = await saved(page, 'songs')
  expect(row).toMatchObject({ song: { title: 'Valsa da Serra', author: 'Ana Prado' } })

  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: /Abrir arquivo/ }).click()
  await (await chooser).setFiles({ name: 'qualquer.mid', mimeType: 'audio/midi', buffer: Buffer.from(midi('saints')) })
  await page.getByRole('button', { name: 'Ver tocando' }).click()
  await guide(page)
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page).toHaveURL(/conhecida/)
})

test('um arquivo só chega com nome e artista; tablatura com trecho estranho avisa antes', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/adicionar/arquivo')
  await bring(page, 'the_beatles-help.mid', midi(apart))
  await expect(page.getByRole('textbox', { name: 'Nome' })).toHaveValue('Help!', { timeout: 15_000 })
  await expect(page.getByRole('textbox', { name: 'Artista' })).toHaveValue('The Beatles')
  expect.soft(await barriers(page), 'prévia').toEqual([])
  await page.goto('/#/adicionar/colar')
  await page.getByRole('textbox', { name: 'Texto da tablatura' }).fill('4 -4 5 10? 6 -5 5')
  await page.getByRole('button', { name: 'Ver tocando' }).click()
  await expect(page.getByText(/Não entendi este trecho: 10/)).toBeVisible()
  await page.getByRole('button', { name: 'Ver tocando' }).click()
  await guide(page)
})
