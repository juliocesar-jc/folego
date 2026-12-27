import { describe, expect, test } from 'vitest'
import { readText } from '../src/import/text.ts'

// Ode à Alegria, Cai, Cai, Balão e Frère Jacques: melodias tradicionais, com a tablatura escrita aqui.
const ODE = ['5', '5', '-5', '6', '6', '-5', '5', '-4', '4', '4', '-4', '5', '5', '-4', '-4']
const read = (text: string) => readText(text).tabs

describe('jeitos de escrever tablatura', () => {
  const ways: [string, string][] = [
    ['menos na frente', '5 5 -5 6 6 -5 5 -4\n4 4 -4 5 5 -4 -4'],
    ['mais e menos na frente', '+5 +5 -5 +6 +6 -5 +5 -4\n+4 +4 -4 +5 +5 -4 -4'],
    ['mais e menos atrás', '5+ 5+ 5- 6+ 6+ 5- 5+ 4-\n4+ 4+ 4- 5+ 5+ 4- 4-'],
    ['só o menos atrás', '5 5 5- 6 6 5- 5 4- 4 4 4- 5 5 4- 4-'],
    ['traço comprido', '5 5 –5 6 6 —5 5 −4 4 4 –4 5 5 –4 –4'],
    ['setas atrás', '5↑ 5↑ 5↓ 6↑ 6↑ 5↓ 5↑ 4↓\n4↑ 4↑ 4↓ 5↑ 5↑ 4↓ 4↓'],
    ['setas na frente', '↑5 ↑5 ↓5 ↑6 ↑6 ↓5 ↑5 ↓4 ↑4 ↑4 ↓4 ↑5 ↑5 ↓4 ↓4'],
    ['circunflexo e v', '5^ 5^ 5v 6^ 6^ 5v 5^ 4v 4^ 4^ 4v 5^ 5^ 4v 4v'],
    ['B e D', '5B 5B 5D 6B 6B 5D 5B 4D 4B 4B 4D 5B 5B 4D 4D'],
    ['b e d minúsculos', '5b 5b 5d 6b 6b 5d 5b 4d 4b 4b 4d 5b 5b 4d 4d'],
    ['B e D na frente', 'B5 B5 D5 B6 B6 D5 B5 D4 B4 B4 D4 B5 B5 D4 D4'],
    ['S e A, em português', '5S 5S 5A 6S 6S 5A 5S 4A 4S 4S 4A 5S 5S 4A 4A'],
    ['só o D atrás', '5 5 5D 6 6 5D 5 4D 4 4 4D 5 5 4D 4D'],
    ['parênteses para aspirar', '5 5 (5) 6 6 (5) 5 (4) 4 4 (4) 5 5 (4) (4)'],
    ['parênteses em grupo', '5 5 (5) 6 6 (5) 5 (4) 4 4 (4) 5 5 (4 4)'],
    ['tudo colado, com sinal', '+5+5-5+6+6-5+5-4 +4+4-4+5+5-4-4'],
    ['compassos e vírgulas', '|5 5 -5 6|6 -5 5 -4|| 4, 4, -4, 5 |5 -4 -4|'],
    ['números em bolinha', '⑤ ⑤ -⑤ ⑥ ⑥ -⑤ ⑤ -④ ④ ④ -④ ⑤ ⑤ -④ -④'],
    ['notas seguradas', '5 5 -5 6-- 6~ -5 5 -4... 4 4 -4 5 5~~~ -4 -4---'],
  ]
  for (const [name, text] of ways) test(name, () => expect(read(text)).toEqual(ODE))

  test('a letra no meio, os títulos das partes e as repetições ficam de fora', () => {
    const text = `Cai, Cai, Balão
Cantiga de roda

[Verso 1]
6 -5 5 -5  6 5
Cai, cai, balão, cai, cai, balão
Refrão: 6 -5 5 (2x)
aqui na minha mão
Verse 2:
-4 5 -5 -4
não cai não, não cai não, não cai não`
    const p = readText(text)
    expect(p.tabs).toEqual(['6', '-5', '5', '-5', '6', '5', '6', '-5', '5', '-4', '5', '-5', '-4'])
    expect(p.ignored).toEqual([])
    expect(p.heading).toBe('Cai, Cai, Balão')
  })
  test('a sílaba do lado de cada furo não atrapalha', () => {
    expect(read('4 Frè- -4 re 5 Jac- 4 ques\n4 Frè- -4 re 5 Jac- 4 ques')).toEqual(['4', '-4', '5', '4', '4', '-4', '5', '4'])
    expect(read('4 -4 5\nEu tenho 2 gatos e 3 cachorros\n4')).toEqual(['4', '-4', '5', '4'])
  })
  test('bends com apóstrofo, aspas, acento, linha e letra b', () => {
    const wanted = ["-3'", "-3''", '-2', "-3'''", '4', "-2''"]
    for (const text of ["-3' -3'' -2 -3''' 4 -2''", '-3’ -3” -2 -3”’ 4 -2"', '-3´ -3´´ -2 -3´´´ 4 -2´´', '-3′ -3″ -2 -3‴ 4 -2″', '-3b -3bb -2 -3bbb 4 -2bb', '3D\' 3D\'\' 2D 3D\'\'\' 4B 2D\'\'', "3-' 3-'' 2- 3-''' 4 2-''", "3'- 3''- 2- 3'''- 4 2''-"]) {
      expect(read(text), text).toEqual(wanted)
    }
    expect(read("8' 9b 10'' 8")).toEqual(["8'", "9'", "10''", '8'])
  })
  test('overblow e acordes', () => {
    expect(read('6 6o -6')).toEqual(['6', '6o', '-6'])
    // De furos vizinhos soando juntos, a melodia é o de cima.
    expect(read('45 -45 56 10 -10')).toEqual(['5', '-5', '6', '10', '-10'])
  })
  test('nomes de notas não viram B e D', () => {
    expect(readText('D4 E4 F4 G4 A4 B4')).toMatchObject({ kind: 'notes', midis: [62, 64, 65, 67, 69, 71] })
    expect(readText('Dó-Ré-Mi Dó-Mi')).toMatchObject({ kind: 'notes', midis: [72, 74, 76, 72, 76] })
    expect(readText('(Sol) Lá, Si | Dó')).toMatchObject({ kind: 'notes', midis: [67, 69, 71, 72] })
  })
  test('números que não são furos ficam de fora', () => {
    expect(readText('Tradicional, 1892\nwww.exemplo.com/12345\n4 -4 5 4').tabs).toEqual(['4', '-4', '5', '4'])
    expect(readText('4 -4 11 12 4').ignored).toEqual(['11', '12'])
    expect(readText('Gravada em 1965\n24/12/1999').midis).toEqual([])
  })
  test('tablatura de violão é reconhecida, e não lida errado', () => {
    const p = readText('e|---0---1---3---|\nB|---1---1---0---|\nG|---0---2---0---|\nD|---2---3---0---|')
    expect(p.guitar).toBe(true)
    expect(p.midis).toEqual([])
  })
  test('texto enorme ou estranho não trava', () => {
    const at = performance.now()
    readText('4'.repeat(50_000))
    readText(`${'('.repeat(20_000)}4`)
    readText('4 -4 '.repeat(20_000))
    readText('a'.repeat(100_000))
    readText("4'b-".repeat(20_000))
    expect(performance.now() - at).toBeLessThan(2500)
  })
})
