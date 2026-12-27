/** Baixa uma vez e guarda no aparelho: na próxima, vale o guardado, com ou sem internet. */
export async function fetchSaved(url: string, store: string, type: RegExp): Promise<string> {
  const cache = await caches.open(store).catch(() => null)
  const saved = await cache?.match(url)
  if (saved) return saved.text()
  const r = await fetch(url)
  // Servidores de página única respondem com o HTML do app quando o arquivo não existe.
  if (!r.ok || !type.test(r.headers.get('content-type') ?? '')) throw new Error(`Arquivo fora do ar: ${url}`)
  if (cache) {
    const { pathname } = new URL(url, location.href)
    for (const old of await cache.keys()) if (new URL(old.url).pathname === pathname) await cache.delete(old)
    await cache.put(url, r.clone()).catch(() => undefined)
  }
  return r.text()
}

export const TABLE = /tab-separated|text\/plain|octet/
export const JSON_TYPE = /json/
