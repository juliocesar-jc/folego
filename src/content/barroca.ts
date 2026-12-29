import type { Instrument } from '../music/instrument.ts'
import type { Card, Lesson } from './types.ts'

export const isBaroque = (inst: Instrument) => inst.id === 'flauta' && inst.system === 'baroque'

/** As lições ensinam a flauta germânica. Estes são os trechos que mudam para quem tem a barroca. */
export const BAROQUE: Record<string, { title?: string; text: string }> = {
  'Fá germânico': { title: 'Fá barroco', text: 'Com todos da esquerda fechados, feche o quarto furo, pule o quinto e feche o sexto e o sétimo. É o dedo cruzado mais comum da barroca.' },
  'Mi: mais um dedo': { title: 'Mi: todos em fila', text: 'Feche o quarto e o quinto furos e solte os de baixo. O ar fica ainda mais suave.' },
  'Um furo aberto no meio': { text: 'Na barroca, feche os três da esquerda, abra o quarto e feche o quinto e o sexto.' },
  'Os dedos chegam juntos': { text: 'Pratique a troca com o Sol bem devagar. Dois dedos descem de uma vez: se um atrasa, aparece uma nota no meio.' },
  'Três dedos pulam': { title: 'Dois dedos pulam', text: 'No Fá sustenido barroco, o furo 4 abre e os furos 5 e 6 fecham.' },
  'A mão direita entra': { text: 'Na flauta barroca, o Fá grave cruza os dedos: feche o furo 4, pule o 5 e feche o 6 e o 7.' },
  'O preço da germânica': { title: 'A vantagem da barroca', text: 'Nela o Fá é que cruza os dedos. Em troca, o Fá sustenido sai mais simples e mais afinado.' },
  'Vindo do Mi': { text: 'O dedo 4 sobe enquanto o 6 desce, e o 5 fica. Treine sem soprar até ouvir um só estalo nos furos.' },
  'Vindo do Sol': { text: 'Aqui dois dedos descem de uma vez, o 5 e o 6, e o 4 fica no ar.' },
  'Um por um': { title: 'Descendo da esquerda para a direita', text: 'Do Sol para o Fá, três dedos descem juntos: 4, 6 e 7. Do Fá para o Mi, o 5 fecha e os dois de baixo levantam. Daí até o Dó, é um dedo por nota.' },
  'Abrindo a flauta': { text: 'De baixo para cima, quase sempre um dedo sai e a nota sobe. As exceções são o Fá, que cruza os dedos da direita, e o Dó agudo.' },
  'Quase a mesma digitação': { text: 'Sol e Lá repetem os dedos do grave, com a fresta atrás. O Fá muda na barroca: feche o 4 e o 6 e deixe o 5 e o 7 abertos.' },
  'Quando a barroca compensa': { title: 'O mesmo nas duas flautas', text: 'A barroca e a germânica têm o mesmo Si bemol. O que muda é o Fá e alguns sustenidos.' },
}

export const cardIn = (card: Card, baroque: boolean): Card => (baroque && BAROQUE[card.title] ? { ...card, ...BAROQUE[card.title] } : card)

const TIPS: Record<string, string> = {
  'f-fa-sus': 'Na barroca, feche os furos 5 e 6 e deixe o 4 aberto.',
  'f-desce-tudo': 'No Fá, o furo 5 fica aberto. Do Mi para baixo, acrescente um dedo por nota.',
  'f-escala-do': 'O Fá cruza os dedos: 4, 6 e 7 fechados, 5 aberto.',
  'tf-troca-fa': 'O furo 4 abre, o 5 e o 6 fecham. Tudo no mesmo instante.',
  'f-re-maior': 'Use a digitação barroca do Fá sustenido.',
}
export const tipIn = (id: string, tip: string, baroque: boolean) => (baroque && TIPS[id]) || tip

const CHECKS: Record<string, string> = {
  'Os três dedos da direita descem ao mesmo tempo': 'Os dois dedos da direita descem ao mesmo tempo',
  'Os dedos 5, 6 e 7 chegaram juntos': 'Os dedos 5 e 6 chegaram juntos',
}
export const checkIn = (text: string, baroque: boolean) => (baroque && CHECKS[text]) || text

const CHART = { name: 'Yamaha, tabela barroca', url: 'https://www.yamaha.com/en/musical_instrument_guide/common/images/recorder/fingering_baroque.pdf' }
/** Objetivos, descrições e buscas: só o nome do sistema muda. */
export const nameIn = (text: string, baroque: boolean) => (baroque ? text.replace('Fazer quatro dedos chegarem juntos', 'Fazer os dedos da direita trocarem juntos').replaceAll('germânica', 'barroca') : text)
export const sourceIn = (source: Lesson['source'], baroque: boolean) => (baroque && source?.name === 'Yamaha, tabela germânica' ? CHART : source)
export const BAROQUE_KEYS = { cards: Object.keys(BAROQUE), tips: Object.keys(TIPS), checks: Object.keys(CHECKS) }
