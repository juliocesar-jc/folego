// Guarda uma cópia do banco fora do projeto, só para esta conta do computador, e apaga as que passaram do prazo.
// Uso: npm run copia (ou, para testar, npm run copia -- --local)
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { DAYS, dropOld, folder } from './copias.mjs'

process.umask(0o077)
// Antes de tudo: o prazo vale mesmo se a cópia nova falhar.
dropOld()
mkdirSync(folder, { recursive: true, mode: 0o700 })
const file = join(folder, `folego-${new Date().toISOString().slice(0, 16).replace(':', '-')}.sql`)
const place = process.argv.includes('--local') ? '--local' : '--remote'
const r = spawnSync('npx', ['wrangler', 'd1', 'export', 'folego', place, '--output', file], { stdio: ['inherit', 'ignore', 'inherit'] })
if (r.status !== 0 || !existsSync(file) || !statSync(file).size) {
  console.error('\nA cópia não foi feita. Se o erro falar em login, rode antes: npx wrangler login')
  process.exit(1)
}
chmodSync(file, 0o600)
console.log(`\nCópia pronta: ${file}`)
console.log(`Ela tem dados das pessoas: não compartilhe. Vale por ${DAYS} dias. Depois disso, a próxima cópia ou publicação a apaga.`)
