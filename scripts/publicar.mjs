// Publica o app na Cloudflare. Na primeira vez, cria também o banco e a chave dos lembretes.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dropOld } from './copias.mjs'

const CONFIG = 'wrangler.jsonc'

function run(args, { input, capture = false } = {}) {
  const r = spawnSync('npx', ['wrangler', ...args], {
    input, encoding: 'utf8', stdio: [input ? 'pipe' : 'inherit', capture ? 'pipe' : 'inherit', capture ? 'pipe' : 'inherit'],
  })
  if (r.status !== 0) {
    if (capture) console.error(r.stderr || r.stdout)
    console.error('\nA publicação parou aqui. Se o erro falar em login, rode antes: npx wrangler login')
    process.exit(1)
  }
  return r.stdout
}

dropOld()
const build = spawnSync('npm', ['run', 'build'], { stdio: 'inherit' })
if (build.status !== 0) process.exit(1)

const config = readFileSync(CONFIG, 'utf8')
if (!config.includes('"database_id"')) {
  const find = () => JSON.parse(run(['d1', 'list', '--json'], { capture: true })).find((d) => d.name === 'folego')
  if (!find()) run(['d1', 'create', 'folego'], { capture: true })
  const id = find()?.uuid
  if (!id) throw new Error('O banco foi criado, mas não apareceu na lista. Rode de novo.')
  writeFileSync(CONFIG, config.replace('"database_name": "folego"', `"database_name": "folego", "database_id": "${id}"`))
  console.log('Banco de dados pronto.')
}
run(['d1', 'migrations', 'apply', 'folego', '--remote'])
run(['deploy'])

const secrets = JSON.parse(run(['secret', 'list', '--format', 'json'], { capture: true }))
if (!secrets.some((s) => s.name === 'VAPID_PRIVATE_JWK')) {
  // A chave vai direto para o cofre da Cloudflare: não é mostrada nem salva aqui.
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])
  const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', pair.privateKey)
  run(['secret', 'put', 'VAPID_PRIVATE_JWK'], { input: JSON.stringify({ alg: 'ES256', kty, crv, x, y, d }), capture: true })
  console.log('Chave dos lembretes criada.')
}
console.log('\nPronto. Abra no celular o endereço que termina em workers.dev, mostrado acima.')
