import { expect, test } from 'vitest'
import { cleanText, MESSAGE_MAX, publicSong, type Message } from '../shared/social.ts'
import { joinPages } from '../src/social/chat.ts'

const m = (id: number): Message => ({ id, mine: false, text: String(id), song: null, at: id })

test('texto: quebra de linha fica, controle some, tamanho conta depois de limpar', () => {
  expect(cleanText('  oi\r\ntudo\u0000 bem?\n\n\n\nsim  ')).toBe('oi\ntudo bem?\n\nsim')
  expect(cleanText('a'.repeat(MESSAGE_MAX))).toHaveLength(MESSAGE_MAX)
  expect(cleanText('a'.repeat(MESSAGE_MAX + 1))).toBeNull()
  expect(cleanText(3)).toBeNull()
  expect(cleanText('👩‍👩‍👧 café')).toBe('👩‍👩‍👧 café')
})

test('só música do catálogo pode ser mandada', () => {
  expect(publicSong('ode')).toBe(true)
  expect(publicSong('a1b2c3d4')).toBe(true)
  expect(publicSong('minha-123')).toBe(false)
  expect(publicSong('../x')).toBe(false)
})

test('juntar páginas: a nova manda no fim, e o que foi apagado some', () => {
  expect(joinPages([m(1), m(2), m(3)], { messages: [m(1), m(3)], more: false }).map((x) => x.id)).toEqual([1, 3])
  // Com páginas antigas abertas, só o pedaço que o servidor mandou é trocado.
  expect(joinPages([m(1), m(2), m(5), m(6)], { messages: [m(5), m(7)], more: true }).map((x) => x.id)).toEqual([1, 2, 5, 7])
  // Chegou mais de uma página de uma vez: sem buraco escondido no meio.
  expect(joinPages([m(1), m(2)], { messages: [m(60), m(61)], more: true }).map((x) => x.id)).toEqual([60, 61])
  expect(joinPages([m(1)], { messages: [], more: false })).toEqual([])
})
