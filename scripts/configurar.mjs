// Guarda as chaves da conta e do coach no cofre da Cloudflare. Cada valor é digitado direto no wrangler:
// não passa por arquivo nem aparece na tela. Uso: npm run configurar -- conta, ia ou videos
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'

// Sem publicar nada: a chave da IA fica só neste computador, em um arquivo que o Git ignora e só você lê.
if (process.argv[2] === 'ia-local') {
  const file = new URL('../.dev.vars', import.meta.url)
  // O terminal repete cada tecla pela saída; depois da pergunta, a saída se cala.
  let hidden = false
  const output = new Writable({ write(chunk, _, done) { if (!hidden) process.stdout.write(chunk); done() } })
  const ask = createInterface({ input: process.stdin, output, terminal: true })
  const asked = ask.question('Cole a chave da API da Anthropic e aperte Enter. Ela não aparece na tela: ')
  hidden = true
  const key = (await asked).trim()
  ask.close()
  if (!/^sk-ant-[\w-]{20,}$/.test(key)) {
    console.error('\nIsso não parece uma chave da Anthropic: ela começa com sk-ant-. Nada foi guardado.')
    process.exit(1)
  }
  const others = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith('ANTHROPIC_API_KEY')) : []
  writeFileSync(file, [...others, `ANTHROPIC_API_KEY=${key}`, ''].join('\n'), { mode: 0o600 })
  chmodSync(file, 0o600)
  console.log('\nPronto. Abra o app com npm run dev e entre em Pergunte ao coach.')
  process.exit(0)
}

const GROUPS = {
  conta: [
    ['GOOGLE_CLIENT_ID', 'ID do cliente, criado no Google Cloud'],
    ['GOOGLE_CLIENT_SECRET', 'chave secreta do cliente, do mesmo lugar'],
    ['OWNER_EMAIL', 'e-mail da sua conta Google. Só ele entra sem convite e pode usar a IA'],
  ],
  ia: [['ANTHROPIC_API_KEY', 'chave da API da Anthropic, criada no Claude Console']],
  videos: [['YOUTUBE_API_KEY', 'chave da YouTube Data API v3, criada no Google Cloud']],
}
const group = GROUPS[process.argv[2]]
if (!group) {
  console.log('Diga o que configurar:\n  npm run configurar -- conta\n  npm run configurar -- ia\n  npm run configurar -- ia-local\n  npm run configurar -- videos')
  process.exit(1)
}

const wrangler = (args, options) => spawnSync('npx', ['wrangler', ...args], { encoding: 'utf8', ...options })
const list = wrangler(['secret', 'list', '--format', 'json'])
if (list.status !== 0) {
  console.error('Não consegui ler as chaves. Publique o app uma vez antes: npm run publicar')
  process.exit(1)
}
const saved = new Set(JSON.parse(list.stdout).map((s) => s.name))
const put = (name, options) => {
  if (wrangler(['secret', 'put', name], options).status !== 0) {
    console.error(`\nNão consegui guardar ${name}. Rode de novo quando quiser: o que já foi guardado continua.`)
    process.exit(1)
  }
}

for (const [name, text] of group) {
  console.log(`\n${name}: ${text}.`)
  if (saved.has(name)) {
    const ask = createInterface({ input: process.stdin, output: process.stdout })
    const answer = await ask.question('Já existe uma. Trocar? (s/N) ')
    ask.close()
    if (answer.trim().toLowerCase() !== 's') continue
  }
  put(name, { stdio: 'inherit' })
}
if (process.argv[2] === 'conta' && !saved.has('BETTER_AUTH_SECRET')) put('BETTER_AUTH_SECRET', { input: randomBytes(32).toString('base64url') })
console.log('\nPronto. Vale em alguns segundos, sem publicar de novo.')
