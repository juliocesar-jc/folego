import { expect, it } from 'vitest'
import { SCREENS } from '../shared/coach.ts'
import { SKILLS, skillsOf } from '../src/content/lessons.ts'
import { aboutTime, aboutHealth, findLessons, followsUp, screenFor, toCoach } from '../src/coach/library.ts'
import type { InstrumentId } from '../src/music/instrument.ts'

const first = (inst: InstrumentId, asked: string) => findLessons(inst, asked)[0]?.lesson.title

it('a dúvida leva à lição que ensina o assunto', () => {
  expect(first('gaita', 'Como faço bend?')).toBe('O primeiro bend')
  expect(first('gaita', 'Por que minha nota sai abafada?')).toBe('Um furo por vez')
  expect(first('gaita', 'como limpar a gaita')).toBe('Cuidar da gaita')
  expect(first('gaita', 'fico sem fôlego')).toBe('Segurar e respirar')
  expect(first('flauta', 'a flauta apita')).toBe('O sopro certo')
  expect(first('flauta', 'como tocar fá sustenido')).toContain('Fá sustenido')
  expect(first('flauta', 'como ler partitura')).toBe('Cinco linhas e uma clave')
  expect(first('escaleta', 'como passar o polegar')).toBe('Passar o polegar')
  expect(first('escaleta', 'quero aprender acordes')).toBe('Os primeiros acordes')
})

it('frase comum não cai no assunto errado por causa de uma palavra solta', () => {
  for (const asked of ['estou tocando dois furos ao mesmo tempo', 'toco dois furos juntos', 'como tocar uma nota só', 'como fazer som limpo']) expect(first('gaita', asked), asked).toBe('Um furo por vez')
  expect(first('gaita', 'quanto tempo devo treinar por dia')).toBeUndefined()
  expect(first('flauta', 'como tocar dó')).toContain('Dó')
  expect(first('flauta', 'como separar as notas')).toBe('Começar com a língua')
  expect(first('escaleta', 'quando devo respirar')).toBe('Ar solto')
  // Bloqueio de língua é outra técnica.
  expect(first('gaita', 'Como melhorar em articular com a língua?')).toBe('Separar as notas')
})

it('entende sinônimos e erros de digitação, e diz que não sabe do que o app não ensina', () => {
  expect(first('gaita', 'uma palheta travou')).toBe('Cuidar da gaita')
  expect(first('gaita', 'qual a diferença de 1ª e 2ª posição')).toBe('Segunda posição')
  expect(first('gaita', 'tongue blocking')).toBe('Bloqueio de língua')
  expect(first('gaita', 'bendi no 2')).toMatch(/bend/i)
  expect(first('flauta', 'saliva na flauta')).toBe('Montar e guardar')
  expect(first('escaleta', 'como passar o dedao')).toBe('Passar o polegar')
  expect(first('escaleta', 'como tocar legato')).toBe('Ligar com os dedos')
  // Palavra certa de outro assunto não vira palavra parecida das lições, e cumprimento não anula a pergunta.
  expect(first('gaita', 'bom dia, como faço bend?')).toBe('O primeiro bend')
  expect(first('gaita', 'como fazer uma nota comprida')).toBeDefined()
  expect(first('gaita', 'como se marca o tempo')).toBeDefined()
  expect(aboutTime('quantos tempos dura a semibreve quando toco')).toBe(false)
  for (const asked of ['quanto tempo devo treinar', 'quantas vezes tocar por semana', 'quanto tempo preciso tocar']) expect(aboutTime(asked), asked).toBe(true)
  for (const inst of ['gaita', 'flauta', 'escaleta'] as const) for (const asked of ['que instrumento comprar', 'obrigado', 'qual a melhor marca', 'qual o melhor filme', 'onde fica o mercado', 'quem ganhou a eleição']) expect(first(inst, asked), asked).toBeUndefined()
})

it('a ideia pronta para cada técnica sempre acha uma lição', () => {
  for (const inst of ['gaita', 'flauta', 'escaleta'] as const) for (const id of skillsOf(inst)) {
    expect(findLessons(inst, `Como melhorar em ${SKILLS[id].name.toLowerCase()}?`).length, `${id}: ${SKILLS[id].name}`).toBeGreaterThan(0)
  }
})

it('queixa do corpo é reconhecida, e nome de nota ou de acorde não é', () => {
  for (const said of ['Fico com tontura', 'estou com falta de ar', 'dor no pulso', 'minha boca dói', 'formigamento nos dedos']) expect(aboutHealth(said), said).toBe(true)
  for (const said of ['como tocar dó', 'quero aprender acordes', 'dois furos', 'fico sem fôlego', 'nota dobrada']) expect(aboutHealth(said), said).toBe(false)
})

it('só uma continuação usa a pergunta de antes', () => {
  expect(followsUp('E na gaita em Sol?')).toBe(true)
  for (const said of ['obrigado!', 'qual a capital da França?']) expect(followsUp(said)).toBe(false)
})

it('assunto de fora e texto vazio não viram lição', () => {
  for (const asked of ['', '?!', 'oi', 'qual a capital da França?', 'receita de bolo de cenoura']) expect(findLessons('flauta', asked)).toEqual([])
})

it('cada pergunta aponta para uma tela que existe no instrumento', () => {
  expect(screenFor('gaita', 'meu bend não chega')).toBe('laboratorio/bend')
  expect(screenFor('flauta', 'meu bend não chega')).toBeNull()
  expect(screenFor('flauta', 'como treinar ritmo')).toBe('metronomo')
  expect(screenFor('gaita', 'minha nota tá desafinada')).toBe('afinador')
  expect(screenFor('gaita', 'como acelerar a música')).toBe('metronomo')
  expect(screenFor('gaita', 'jamais consigo o som')).toBeNull()
  for (const asked of ['vibrato', 'articulação', 'improvisar', 'partitura', 'desafinado', 'escala']) expect(Object.keys(SCREENS)).toContain(screenFor('escaleta', asked))
})

it('o texto que vai para a IA cabe no limite do servidor', () => {
  for (const inst of ['gaita', 'flauta', 'escaleta'] as const) for (const f of findLessons(inst, 'ar língua dedo escala ritmo', 5)) expect(toCoach(f).text.length).toBeLessThanOrEqual(900)
})
