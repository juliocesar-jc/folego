// Junta o texto das licenças de tudo o que vai para o navegador e o servidor. uso: node scripts/licencas.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
const at = (p) => new URL(`../${p}`, import.meta.url)
const { packages } = JSON.parse(readFileSync(at('package-lock.json'), 'utf8'))
const root = packages['']
const seen = new Map()
const visit = (name, from) => {
  // Como o Node procura: primeiro dentro de quem pediu, depois subindo.
  let base = from
  let path
  for (;;) {
    path = `${base ? `${base}/` : ''}node_modules/${name}`
    if (packages[path] || !base) break
    base = base.includes('/node_modules/') ? base.slice(0, base.lastIndexOf('/node_modules/')) : ''
  }
  const pack = packages[path]
  if (!pack || seen.has(path) || !existsSync(at(path))) return
  seen.set(path, pack)
  for (const dep of Object.keys(pack.dependencies ?? {})) visit(dep, path)
}
for (const name of Object.keys(root.dependencies)) visit(name, '')
const text = [...seen].map(([path, pack]) => {
  const files = readdirSync(at(path)).filter((f) => /^(licen[cs]e|copying|notice)/i.test(f)).sort()
  const name = path.slice(path.lastIndexOf('node_modules/') + 13)
  return `${name} ${pack.version}\nLicença: ${pack.license ?? 'ver o texto'}\n\n${files.map((f) => readFileSync(at(`${path}/${f}`), 'utf8').trim()).join('\n\n') || '(o pacote não traz o texto; vale a licença indicada acima)'}`
}).sort()
const model = `IA do coach: Multilingual E5 Small\nLicença: MIT\nhttps://huggingface.co/intfloat/multilingual-e5-small\nModificado: convertido para ONNX por Xenova e reduzido ao vocabulário do português por este projeto.`
writeFileSync(at('public/licencas.txt'), [`Programas de outras pessoas usados no Fôlego\n${seen.size} pacotes`, model, ...text].join(`\n\n${'-'.repeat(72)}\n\n`) + '\n')
const odd = [...seen].filter(([, p]) => !/^(\(?(MIT|ISC|Apache-2\.0|BSD-[23]-Clause|0BSD|OFL-1\.1|CC0-1\.0|Unlicense|MIT-0|BlueOak-1\.0\.0)\b)/.test(p.license ?? ''))
console.log(seen.size, 'pacotes; para olhar:', odd.map(([p, x]) => `${p} ${x.license}`).join(', ') || 'nenhum')
