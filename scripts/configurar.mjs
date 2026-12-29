// Guarda as chaves da conta no cofre da Cloudflare. Cada valor é digitado direto no wrangler:
// não passa por arquivo nem aparece na tela. Uso: npm run configurar -- conta, abrir, fechar ou videos
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createInterface } from 'node:readline/promises'

const GROUPS = {
  conta: [
    ['GOOGLE_CLIENT_ID', 'ID do cliente, criado no Google Cloud'],
    ['GOOGLE_CLIENT_SECRET', 'chave secreta do cliente, do mesmo lugar'],
    ['OWNER_EMAIL', 'e-mail da sua conta Google. Quem entra com ele cuida do app'],
  ],
  videos: [['YOUTUBE_API_KEY', 'chave da YouTube Data API v3, criada no Google Cloud']],
}
const wish = process.argv[2]
const group = GROUPS[wish]
if (!group && wish !== 'abrir' && wish !== 'fechar') {
  console.log('Diga o que configurar:\n  npm run configurar -- conta\n  npm run configurar -- abrir\n  npm run configurar -- fechar\n  npm run configurar -- videos')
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

// Conta para qualquer pessoa. A lei exige dizer quem responde pelos dados, e só o dono pode decidir pôr o nome dele em público.
if (wish === 'fechar') {
  put('SIGNUP', { input: 'convite' })
  console.log('\nPronto. Contas novas voltam a precisar de convite. Quem já entrou continua.')
  process.exit(0)
}
if (wish === 'abrir') {
  const ask = createInterface({ input: process.stdin, output: process.stdout })
  console.log(`
Antes de abrir, leia as páginas de Privacidade e Termos do app.
O nome que você digitar aqui aparece em público nelas: é quem responde pelos dados de todos.`)
  const name = (await ask.question('\nSeu nome ou o da sua empresa: ')).trim()
  const sure = name.length >= 3 && name.length <= 80 && (await ask.question(`"${name}" vai aparecer em público, e qualquer pessoa poderá criar conta. Confirma? (s/N) `)).trim().toLowerCase() === 's'
  ask.close()
  if (!sure) {
    console.log('\nNada mudou.')
    process.exit(0)
  }
  put('CONTROLLER_NAME', { input: name })
  put('SIGNUP', { input: 'aberto' })
  console.log('\nAberto. Falta um passo no Google Cloud: em "Público-alvo", toque em "Publicar app". Sem isso, só os usuários de teste entram.')
  process.exit(0)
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
