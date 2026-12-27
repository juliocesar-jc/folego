export type FluteSystem = 'german' | 'baroque'

/** 0 aberto, 0.5 meio furo, 1 fechado. A ordem é polegar, depois furos de 1 a 7. */
export type Fingering = readonly number[]

const parse = (text: string): Fingering => [...text].map((c) => (c === '-' ? 0 : c === '/' ? 0.5 : 1))

/** Dó grave da flauta soprano, na altura em que soa. */
export const FLUTE_LOW = 72
export const FLUTE_HIGH = 98

// Tabelas oficiais da Yamaha para flauta soprano, conferidas nota por nota.
// https://www.yamaha.com/en/musical_instrument_guide/common/images/recorder/fingering_german.pdf
// https://www.yamaha.com/en/musical_instrument_guide/common/images/recorder/fingering_baroque.pdf
const SHARED: Record<number, string> = {
  72: 'xxxxxxxx', 73: 'xxxxxxx/', 74: 'xxxxxxx-', 75: 'xxxxxx/-', 76: 'xxxxxx--',
  79: 'xxxx----', 80: 'xxx-xx/-', 81: 'xxx-----', 82: 'xx-xx---', 83: 'xx------',
  84: 'x-x-----', 85: '-xx-----', 86: '--x-----', 87: '--xxxxx-', 88: '/xxxxx--',
  91: '/xxx----', 93: '/xx-----', 96: '/x--xx--', 98: '/x-xx-x-',
}
const TABLE: Record<FluteSystem, Record<number, string>> = {
  german: { ...SHARED, 77: 'xxxxx---', 78: 'xxxx-xxx', 89: '/xxxx---', 90: '/xxx-x-x', 92: '/xxx-xxx', 94: '/xx-xxx-', 95: '/xx-xx--', 97: '/x-xx-xx' },
  baroque: { ...SHARED, 77: 'xxxxx-xx', 78: 'xxxx-xx-', 89: '/xxxx-x-', 90: '/xxx-x--', 92: '/xx-x---', 94: '/xx-xxx-', 95: '/xx-xx--', 97: '/x-xxx-x' },
}

export const fingering = (system: FluteSystem, midi: number): Fingering | null => {
  const text = TABLE[system][midi]
  return text ? parse(text) : null
}

const HOLES = ['polegar', '1', '2', '3', '4', '5', '6', '7']

/** Descrição para quem não vê o desenho. */
export function describeFingering(f: Fingering): string {
  const closed = HOLES.filter((_, i) => f[i] === 1)
  const half = HOLES.filter((_, i) => f[i] === 0.5)
  if (!closed.length && !half.length) return 'Todos os furos abertos'
  return `Feche ${closed.join(', ')}${half.length ? `; ${half.join(' e ')} só pela metade` : ''}`
}
