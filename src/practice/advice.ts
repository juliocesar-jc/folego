import type { Outcome } from './task.ts'

const many = (n: number, one: string, more: string) => (n === 1 ? one : `${n} ${more}`)
/** Quando quase todas erram para o mesmo lado, o conselho muda. */
const LEAN = 0.7

/** O que houve com o tempo, em uma ou duas frases: para que lado fugiu, o que emendou e o que não durou. */
export function timingSay(o: Pick<Outcome, 'off' | 'early' | 'late' | 'joined' | 'cut' | 'over'>): string {
  const { off = 0, early = 0, late = 0, joined = 0, cut = 0, over = 0 } = o
  const sided = early + late
  const said: string[] = []
  if (joined * 2 > off) said.push('As notas repetidas emendaram. Separe com a língua: “tu, tu”.')
  else if (sided >= 2 && early >= sided * LEAN) said.push(`${many(early, 'Uma entrou', 'entraram')} antes da hora. Espere ouvir o clique e toque junto com ele.`)
  else if (sided >= 2 && late >= sided * LEAN) said.push(`${many(late, 'Uma entrou', 'entraram')} depois da hora. Prepare a boca e o ar antes do clique.`)
  else if (off) said.push(sided > 1 ? `${off} entraram fora do tempo, ora antes, ora depois. Bata o pé com o clique.` : `Uma entrou ${early ? 'antes' : late ? 'depois' : 'fora'} da hora.`)
  // Duas correções bastam: mais que isso, a pessoa não leva nenhuma para a próxima vez.
  if (cut && cut >= over) said.push(`${many(cut, 'Uma nota longa acabou', 'notas longas acabaram')} cedo. Segure até perto da próxima.`)
  else if (over) said.push(`${many(over, 'Uma nota invadiu', 'notas invadiram')} a pausa. Corte o som quando ela chegar.`)
  return said.join(' ')
}
