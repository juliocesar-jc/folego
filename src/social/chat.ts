import { useCallback, useEffect, useSyncExternalStore } from 'react'
import type { Chat, Message } from '../../shared/social.ts'

const EVERY = 5000

async function ask(path: string, body: object): Promise<Chat | string> {
  try {
    const r = await fetch(`/api/social/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const answer = (await r.json()) as Chat & { error?: string }
    return r.ok ? answer : answer.error ?? 'erro'
  } catch {
    return 'sem conexão'
  }
}

/** A parte nova do servidor substitui a nossa: assim, o que foi apagado do outro lado some daqui também. */
export function joinPages(old: Message[], fresh: Chat): Message[] {
  const first = fresh.messages[0]
  if (!first) return []
  // Chegou mais do que cabe em uma página: melhor recomeçar dela que esconder um buraco no meio.
  if (fresh.more && (old.at(-1)?.id ?? 0) < first.id) return fresh.messages
  return fresh.more ? [...old.filter((m) => m.id < first.id), ...fresh.messages] : fresh.messages
}

/** Ainda não confirmada pelo servidor. A chave é sempre a mesma: mandar de novo não repete a mensagem. */
export interface Pending { key: string; text: string; song: string | null; at: number; failed: string | null }

interface View { messages: Message[] | null; more: boolean; problem: string; pending: Pending[] }

/** Uma conversa vive fora da tela: sair e voltar no meio de um envio não perde nem repete nada. */
export class Conversation {
  view: View = { messages: null, more: false, problem: '', pending: [] }
  draft = ''
  #listeners = new Set<() => void>()
  #paged = false
  #running = false
  /** Uma resposta antiga não pode apagar uma mais nova. */
  #turn = 0
  #acting = 0

  pid: string
  constructor(pid: string) {
    this.pid = pid
  }

  subscribe = (l: () => void) => {
    this.#listeners.add(l)
    return () => { this.#listeners.delete(l) }
  }
  #set(part: Partial<View>) {
    this.view = { ...this.view, ...part }
    for (const l of this.#listeners) l()
  }
  #take(answer: Chat, mine: number) {
    if (mine !== this.#turn) return
    const old = this.view.messages ?? []
    if ((old.at(-1)?.id ?? 0) < (answer.messages[0]?.id ?? 0)) this.#paged = false
    const arrived = new Set(answer.messages.map((m) => m.key))
    this.#set({
      messages: joinPages(old, answer),
      // Quem já voltou no tempo sabe se há mais para trás; a página nova não sabe.
      more: this.#paged && answer.more ? this.view.more : answer.more,
      pending: this.view.pending.filter((p) => !arrived.has(p.key)),
    })
  }

  look = async () => {
    // Enquanto algo está sendo enviado, a resposta dele já traz as novidades.
    if (this.#acting) return
    const mine = ++this.#turn
    const answer = await ask('chat', { pid: this.pid })
    if (typeof answer === 'string') return this.#set({ problem: answer })
    this.#set({ problem: '' })
    this.#take(answer, mine)
    // A internet voltou: o que ficou parado por causa dela segue sozinho.
    if (this.view.pending.some((p) => p.failed === 'sem conexão')) this.retry()
  }

  older = async () => {
    const answer = await ask('chat', { pid: this.pid, before: this.view.messages?.[0]?.id })
    if (typeof answer === 'string') return this.#set({ problem: answer })
    const now = this.view.messages ?? []
    this.#paged = true
    this.#set({ messages: [...answer.messages.filter((m) => m.id < (now[0]?.id ?? Infinity)), ...now], more: answer.more })
  }

  async #act(path: string, body: object): Promise<string | null> {
    const mine = ++this.#turn
    this.#acting++
    const answer = await ask(path, { pid: this.pid, ...body })
    this.#acting--
    if (typeof answer === 'string') return answer
    this.#take(answer, mine)
    return null
  }

  say(text: string, song: string | null = null) {
    this.#set({ pending: [...this.view.pending.map((p) => ({ ...p, failed: null })), { key: crypto.randomUUID(), text: text.trim(), song, at: Date.now(), failed: null }] })
    void this.#run()
  }
  retry = () => {
    this.#set({ pending: this.view.pending.map((p) => ({ ...p, failed: null })) })
    void this.#run()
  }
  drop = (key: string) => this.#set({ pending: this.view.pending.filter((p) => p.key !== key) })

  /** A conta mudou: nada do que era dela pode sair daqui. */
  close() {
    this.draft = ''
    this.#set({ messages: null, pending: [] })
  }

  /** Uma por vez, na ordem em que foram escritas. */
  async #run() {
    if (this.#running) return
    this.#running = true
    for (let p; (p = this.view.pending.find((o) => !o.failed));) {
      const { key, text, song } = p
      const problem = await this.#act('say', { key, text, song })
      // Uma parada segura as de trás, para nenhuma passar na frente. A recusada pelo servidor não segura ninguém.
      if (problem) this.#set({ pending: this.view.pending.map((o) => (o.key === key || problem !== 'mensagem inválida' ? { ...o, failed: o.failed ?? problem } : o)) })
      else this.drop(key)
    }
    this.#running = false
  }

  unsay = async (id: number) => {
    const problem = await this.#act('unsay', { id })
    // A resposta traz só a página mais nova; uma mensagem antiga precisa sair daqui também.
    this.#set(problem ? { problem } : { problem: '', messages: this.view.messages?.filter((m) => m.id !== id) ?? null })
  }
}

const open = new Map<string, Conversation>()
function chatWith(pid: string): Conversation {
  let c = open.get(pid)
  if (!c) open.set(pid, (c = new Conversation(pid)))
  return c
}
export function forgetChats() {
  open.forEach((c) => c.close())
  open.clear()
}
if (typeof window !== 'undefined') addEventListener('online', () => open.forEach((c) => c.view.pending.some((p) => p.failed === 'sem conexão') && c.retry()))

/** Pergunta por novidades só enquanto a tela está à vista. */
export function useChat(pid: string) {
  const chat = chatWith(pid)
  const view = useSyncExternalStore(chat.subscribe, useCallback(() => chat.view, [chat]))
  useEffect(() => {
    const again = () => { if (document.visibilityState === 'visible') void chat.look() }
    again()
    const id = setInterval(again, EVERY)
    document.addEventListener('visibilitychange', again)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', again)
    }
  }, [chat])
  return { chat, ...view }
}
