import type { Page } from '@playwright/test'
import { DIR } from './make-audio.ts'

export const micFrom = (file: string) => ({
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    `--use-file-for-fake-audio-capture=${DIR}${file}%noloop`,
  ],
})

export async function openPlay(page: Page) {
  await skipWelcome(page)
  await page.goto('/#/microfone')
  await page.getByRole('button', { name: /Tocar com a gaita/ }).click()
  await page.getByRole('button', { name: 'Testar esta gaita' }).waitFor()
}

/** Pula a primeira vez e, se preciso, já entra com histórico. */
export async function skipWelcome(page: Page, settings: Record<string, unknown> = {}, attempts: object[] = [], home = '') {
  await page.goto(`${home}/`)
  await page.getByRole('heading', { name: 'Toque, que eu escuto.' }).waitFor()
  await page.evaluate(async ({ settings, attempts }) => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const q = indexedDB.open('folego')
      q.onsuccess = () => ok(q.result)
      q.onerror = () => no(q.error)
    })
    const t = db.transaction(['settings', 'attempts'], 'readwrite')
    for (const [key, value] of Object.entries({ welcomed: true, flatHarp: true, quietAfter: 24, ...settings })) t.objectStore('settings').put({ key, value })
    for (const a of attempts) t.objectStore('attempts').put(a)
    await new Promise((ok) => (t.oncomplete = ok))
    db.close()
  }, { settings, attempts })
  await page.reload()
  await page.getByRole('navigation').waitFor()
}

export const saved = (page: Page, table: string) =>
  page.evaluate(async (name) => {
    const db = await new Promise<IDBDatabase>((ok) => {
      const q = indexedDB.open('folego')
      q.onsuccess = () => ok(q.result)
    })
    const rows = await new Promise<Record<string, unknown>[]>((ok) => {
      const q = db.transaction(name).objectStore(name).getAll()
      q.onsuccess = () => ok(q.result)
    })
    db.close()
    return rows
  }, table)

/** O valor de uma preferência guardada. Vazio quando ainda não existe. */
export const setting = async (page: Page, key: string) =>
  ((await saved(page, 'settings')).find((s) => s.key === key)?.value ?? {}) as Record<string, any>
