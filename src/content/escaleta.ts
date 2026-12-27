import { MORE_KEYS, MORE_KEYS_DRILLS } from './mais/escaleta.ts'
import { byLevel } from './mais/make.ts'
import type { Course, Drill, Jam, Skill } from './types.ts'

export const KEYS_SKILLS = {
  'e-sopro': { name: 'Sopro da escaleta', tip: 'Ar constante enquanto os dedos mudam', level: 1 },
  'e-cinco': { name: 'Cinco notas', tip: 'Um dedo por tecla, de Dó a Sol', level: 1 },
  'e-articulacao': { name: 'Articular com a língua', tip: 'Separar notas com "ta" e "da"', level: 1 },
  'e-polegar': { name: 'Passar o polegar', tip: 'Andar pelo teclado sem parar', level: 2 },
  'e-pretas': { name: 'Teclas pretas', tip: 'Fá sustenido, Si bemol e outros tons', level: 3 },
  'e-saltos': { name: 'Saltos no teclado', tip: 'Abrir a mão e trocar de posição', level: 3 },
  'e-dinamica': { name: 'Forte e suave', tip: 'O volume vem do ar, não da tecla', level: 4 },
  'e-acordes': { name: 'Acordes', tip: 'Três teclas ao mesmo tempo', level: 4 },
  'e-improviso': { name: 'Improvisar na escaleta', tip: 'Criar frases e usar duas vozes', level: 5 },
} satisfies Record<string, Skill>

const drill = (id: string, skill: keyof typeof KEYS_SKILLS, title: string, tip: string, notes: string): Drill => ({ id, skill, title, tip, notes })

export const KEYS_DRILLS: Drill[] = [
  drill('e-longas', 'e-sopro', 'Notas longas', 'A tecla fica embaixo e o ar faz o som.', 'C4@1*2000 E4@3*2000 G4@5*2000 E4@3*2000 C4@1*2500'),
  drill('e-sobe-desce', 'e-cinco', 'De Dó a Sol', 'Um dedo para cada tecla, sem mover a mão.', 'C4@1 D4@2 E4@3 F4@4 G4@5 F4@4 E4@3 D4@2 C4@1'),
  drill('e-cinco-salto', 'e-cinco', 'Pular dedos', 'Os dedos que não tocam descansam nas teclas.', 'C4@1 E4@3 D4@2 F4@4 E4@3 G4@5 F4@4 D4@2 C4@1'),
  drill('e-ta', 'e-articulacao', 'Ta, ta, ta', 'O dedo segura a tecla. Quem separa é a língua.', 'C4@1 C4@1 C4@1 D4@2 D4@2 D4@2 E4@3 E4@3 E4@3 C4@1'),
  drill('e-escala-do', 'e-polegar', 'Escala de Dó', 'Depois do Mi, o polegar passa por baixo.', 'C4@1 D4@2 E4@3 F4@1 G4@2 A4@3 B4@4 C5@5 B4@4 A4@3 G4@2 F4@1 E4@3 D4@2 C4@1'),
  drill('e-escala-longa', 'e-polegar', 'Além de uma oitava', 'O polegar chega antes de ser preciso.', 'C4@1 D4@2 E4@3 F4@1 G4@2 A4@3 B4@4 C5@1 D5@2 E5@3 F5@4 G5@5'),
  drill('e-sol-maior', 'e-pretas', 'Escala de Sol', 'O Fá sustenido fica com o quarto dedo.', 'G4@1 A4@2 B4@3 C5@1 D5@2 E5@3 F#5@4 G5@5 F#5@4 E5@3 D5@2 C5@1 B4@3 A4@2 G4@1'),
  drill('e-fa-maior', 'e-pretas', 'Escala de Fá', 'O Si bemol vai no quarto dedo.', 'F4@1 G4@2 A4@3 Bb4@4 C5@1 D5@2 E5@3 F5@4 E5@3 D5@2 C5@1 Bb4@4 A4@3 G4@2 F4@1'),
  drill('e-arpejo', 'e-saltos', 'Acorde nota por nota', 'Abra a mão antes de tocar.', 'C4@1 E4@2 G4@3 C5@5 G4@3 E4@2 C4@1 F4@1 A4@2 C5@4 A4@2 F4@1'),
  drill('e-oitavas', 'e-saltos', 'Saltos de oitava', 'Polegar e mínimo viram um compasso.', 'C4@1 C5@5 D4@1 D5@5 E4@1 E5@5 F4@1 F5@5'),
  drill('e-triades', 'e-acordes', 'Três acordes', 'As três teclas descem juntas, no mesmo sopro.', 'C4@1+E4@3+G4@5 F4@1+A4@3+C5@5 C4@1+E4@3+G4@5 G4@1+B4@3+D5@5 C4@1+E4@3+G4@5'),
  drill('e-menores', 'e-acordes', 'Acordes menores', 'A mesma forma da mão, com um som mais triste.', 'A3@1+C4@3+E4@5 D4@1+F4@3+A4@5 E4@1+G4@3+B4@5 A3@1+C4@3+E4@5'),
  drill('e-vizinhos', 'e-acordes', 'Trocar sem saltar', 'Procure os dedos que já estão perto do próximo acorde.', 'C4@1+E4@3+G4@5 C4@1+F4@3+A4@5 C4@1+E4@3+G4@5 B3@1+D4@2+G4@5 C4@1+E4@3+G4@5'),
  drill('e-tercas-juntas', 'e-acordes', 'Duas vozes em terças', 'Os dois dedos andam juntos, uma tecla por vez.', 'C4@1+E4@3 D4@2+F4@4 E4@3+G4@5 D4@2+F4@4 C4@1+E4@3'),
  drill('e-crescer', 'e-dinamica', 'Crescer e diminuir', 'Comece quase sem som, cresça e volte.', 'C4@1*3000 E4@3*3000 G4@5*3000 C5@5*3500'),
  ...MORE_KEYS_DRILLS,
]

export const KEYS_JAMS: Record<string, Jam> = {
  'e-acordes': { chords: 'C F G C C F G7 C', bpm: 72, notes: '', tip: 'Toque o acorde que está aceso, um por compasso.' },
  'e-tercas': { chords: 'C C F C G G C C', bpm: 76, notes: 'C4 D4 E4 F4 G4 A4 B4 C5', tip: 'Toque duas teclas juntas, com uma no meio sobrando.' },
  'e-livre': { chords: 'Am F C G Am F G Am', bpm: 88, notes: 'A4 C5 D5 E5 G5 A5', tip: 'Cinco notas bastam. Deixe espaço entre as frases.' },
}

const WORLD = { name: 'Melodica World, primeiros passos', url: 'https://melodicaworld.com/?p=7506' }
const YAMAHA = { name: 'Yamaha, como tocar pianica', url: 'https://www.yamaha.com/en/musical_instrument_guide/pianica/play/index.html' }

export const KEYS: Course = {
  levels: [
    { level: 0, name: 'Primeiro contato', text: 'Segurar, soprar e achar as notas' },
    { level: 1, name: 'Cinco notas', text: 'Um dedo por tecla e língua clara' },
    { level: 2, name: 'O teclado inteiro', text: 'Passar o polegar e tocar escalas' },
    { level: 3, name: 'Outros tons', text: 'Teclas pretas e saltos' },
    { level: 4, name: 'Volume e acordes', text: 'Forte, suave e três notas juntas' },
    { level: 5, name: 'Linguagem própria', text: 'Duas vozes e improviso' },
  ],
  lessons: byLevel([
    {
      id: 'e-segurar', instrument: 'escaleta', level: 0, title: 'Segurar e soprar', goal: 'Deixar a mão direita livre',
      cards: [
        { title: 'Na mão ou na mesa', text: 'Passe a mão esquerda pela alça de trás e use o bocal curto. Ou apoie na mesa e use o tubo comprido, que é mais fácil para começar.' },
        { title: 'O ar é o som', text: 'Sem sopro, a tecla não faz nada. Aperte primeiro e sopre depois, com calma.', demo: 'C4@1' },
        { title: 'Esvazie a água', text: 'A umidade se junta por dentro. Ao terminar, aperte o botão de saída e sopre para limpar.' },
      ],
      checklist: ['O punho direito está reto', 'Os ombros estão soltos', 'O bocal fica entre os lábios, sem morder'],
      exercise: { kind: 'breath' }, source: YAMAHA, video: 'escaleta como segurar e soprar iniciante',
    },
    {
      id: 'e-achar', instrument: 'escaleta', level: 0, title: 'Achar as notas', goal: 'Reconhecer o Dó sem contar',
      cards: [
        { title: 'Grupos de duas e três', text: 'As teclas pretas vêm em grupos. O Dó é a branca logo à esquerda do grupo de duas.', demo: 'C4@1 C5@5' },
        { title: 'Siga as brancas', text: 'Para a direita: Dó, Ré, Mi, Fá, Sol, Lá, Si, e recomeça.', demo: 'C4 D4 E4 F4 G4 A4 B4 C5' },
      ],
      checklist: [], exercise: { kind: 'read' }, source: YAMAHA, video: 'escaleta nome das teclas',
    },
    {
      id: 'e-cinco-notas', instrument: 'escaleta', level: 1, title: 'Cinco dedos, cinco notas', goal: 'Tocar de Dó a Sol sem olhar',
      cards: [
        { title: 'Cada dedo tem número', text: 'O polegar é o 1 e o mínimo é o 5. Polegar no Dó, e os outros caem nas teclas seguintes.', demo: 'C4@1 D4@2 E4@3 F4@4 G4@5' },
        { title: 'Mão em arco', text: 'Dedos curvos, como segurando uma laranja. Eles encostam nas teclas mesmo sem tocar.' },
      ],
      checklist: ['Os dedos estão curvos', 'O punho não afunda'],
      exercise: { kind: 'drill', drill: 'e-sobe-desce' }, source: WORLD, video: 'escaleta cinco notas exercício iniciante',
    },
    {
      id: 'e-longas-notas', instrument: 'escaleta', level: 1, title: 'Notas longas', goal: 'Manter o som firme',
      cards: [
        { title: 'Um "aaaa" sem voz', text: 'Solte o ar igual do começo ao fim. A tecla continua apertada até o som acabar.', demo: 'C4@1' },
        { title: 'Respire nas pausas', text: 'Diferente da gaita, aqui só se sopra. Planeje onde vai puxar o ar.' },
      ],
      checklist: ['O volume não treme'],
      exercise: { kind: 'drill', drill: 'e-longas' }, source: WORLD, video: 'escaleta respiração notas longas',
    },
    {
      id: 'e-lingua', instrument: 'escaleta', level: 1, title: 'Separar com a língua', goal: 'Repetir notas sem soltar a tecla',
      cards: [
        { title: '"Ta" e "da"', text: 'Com a tecla apertada, diga "ta ta ta" sem voz. Cada sílaba é uma nota. "Da" sai mais macio.', demo: 'C4@1 C4@1 C4@1' },
        { title: 'Dedo e língua juntos', text: 'Quando a nota muda, a língua e o dedo chegam no mesmo instante.', demo: 'C4@1 D4@2 E4@3' },
      ],
      checklist: ['A tecla continua embaixo nas notas repetidas'],
      exercise: { kind: 'drill', drill: 'e-ta' }, source: WORLD, video: 'escaleta articulação ta da',
    },
    {
      id: 'e-passar', instrument: 'escaleta', level: 2, title: 'Passar o polegar', goal: 'Tocar a escala inteira sem buraco',
      cards: [
        { title: 'Três e quatro', text: 'Toque Dó, Ré e Mi com 1, 2, 3. Passe o polegar por baixo para o Fá e siga com 1, 2, 3, 4, 5 até o Dó.', demo: 'C4@1 D4@2 E4@3 F4@1 G4@2 A4@3 B4@4 C5@5' },
        { title: 'Na volta, o 3 cruza', text: 'Descendo, depois do Fá com o polegar, o terceiro dedo passa por cima para o Mi.', demo: 'G4@2 F4@1 E4@3 D4@2 C4@1' },
      ],
      checklist: ['O cotovelo não levanta na passagem'],
      exercise: { kind: 'drill', drill: 'e-escala-do' }, source: WORLD, video: 'passagem do polegar teclado escala de dó',
    },
    {
      id: 'e-mesma-musica', instrument: 'escaleta', level: 2, title: 'Uma música que você conhece', goal: 'Levar a gaita para as teclas',
      cards: [
        { title: 'A melodia é a mesma', text: 'No modo Aprender, a tecla certa acende e espera por você. Tente achar os dedos antes de olhar.', demo: 'C4@1 E4@3 F4@4 G4@5' },
      ],
      checklist: [], exercise: { kind: 'song', song: 'saints' }, source: WORLD, video: 'escaleta when the saints go marching in',
    },
    {
      id: 'e-teclas-pretas', instrument: 'escaleta', level: 3, title: 'Teclas pretas', goal: 'Tocar em Sol e em Fá',
      cards: [
        { title: 'Sustenido sobe, bemol desce', text: 'A preta à direita do Fá é o Fá sustenido. A preta à esquerda do Si é o Si bemol.', demo: 'F4 F#4 B4 Bb4' },
        { title: 'Polegar fica nas brancas', text: 'Os dedos 2, 3 e 4 são mais compridos e alcançam as pretas. Evite usar o polegar nelas.', demo: 'G4@1 A4@2 B4@3 C5@1 D5@2 E5@3 F#5@4 G5@5' },
      ],
      checklist: ['A mão vai um pouco para dentro do teclado'],
      exercise: { kind: 'drill', drill: 'e-sol-maior' }, source: WORLD, video: 'escala de sol maior teclado mão direita',
    },
    {
      id: 'e-saltar', instrument: 'escaleta', level: 3, title: 'Abrir a mão', goal: 'Saltar sem procurar a tecla',
      cards: [
        { title: 'Arpejo: o acorde em fila', text: 'Dó, Mi, Sol e Dó com 1, 2, 3 e 5. A mão abre antes, não durante.', demo: 'C4@1 E4@2 G4@3 C5@5' },
      ],
      checklist: ['A mão relaxa entre um salto e outro'],
      exercise: { kind: 'drill', drill: 'e-arpejo' }, source: WORLD, video: 'arpejo dó maior mão direita',
    },
    {
      id: 'e-volume', instrument: 'escaleta', level: 4, title: 'Forte e suave', goal: 'Desenhar o volume com o ar',
      cards: [
        { title: 'A tecla não muda o volume', text: 'Apertar mais forte não faz diferença. Quem cresce e diminui é o sopro.' },
        { title: 'Um arco em cada nota', text: 'Comece suave, cresça até o meio e volte. É o que faz a escaleta cantar.', demo: 'C4@1 E4@3 G4@5' },
      ],
      checklist: ['O começo é quase um sussurro', 'A afinação não cai no forte'],
      exercise: { kind: 'drill', drill: 'e-crescer' }, source: WORLD, video: 'escaleta dinâmica expressão sopro',
    },
    {
      id: 'e-tres-notas', instrument: 'escaleta', level: 4, title: 'Os primeiros acordes', goal: 'Acompanhar uma música com três acordes',
      cards: [
        { title: 'Uma sim, uma não', text: 'Dó, Mi e Sol com 1, 3 e 5 formam o acorde de Dó. A mesma forma em outras teclas dá outros acordes.', demo: 'C4@1 E4@3 G4@5' },
        { title: 'Mais notas, mais ar', text: 'Três palhetas dividem o seu sopro. Use um pouco mais de ar e acordes curtos.' },
        { title: 'O app confere as três', text: 'O microfone diz qual nota faltou ou qual entrou a mais. Segure o acorde por um instante até ele acender.', demo: 'C4@1+E4@3+G4@5 F4@1+A4@3+C5@5 G4@1+B4@3+D5@5' },
      ],
      checklist: ['As três notas começam juntas'],
      exercise: { kind: 'drill', drill: 'e-triades' }, source: WORLD, video: 'escaleta acordes dó fá sol',
    },
    {
      id: 'e-duas-vozes', instrument: 'escaleta', level: 5, title: 'Duas vozes', goal: 'Somar uma terça à melodia',
      cards: [
        { title: 'Terças acompanham', text: 'Toque a melodia e, ao mesmo tempo, a nota duas teclas brancas abaixo. É o som de dupla sertaneja.', demo: 'C4@1+E4@3 D4@2+F4@4 E4@3+G4@5' },
      ],
      checklist: ['As duas notas soam com o mesmo volume'],
      exercise: { kind: 'drill', drill: 'e-tercas-juntas' }, source: WORLD, video: 'tocar em terças teclado',
    },
    {
      id: 'e-criar', instrument: 'escaleta', level: 5, title: 'Improvisar', goal: 'Inventar frases sobre uma base',
      cards: [
        { title: 'Cinco notas que não brigam', text: 'Lá, Dó, Ré, Mi e Sol funcionam sobre todos os acordes desta base.', demo: 'A4 C5 D5 E5 G5' },
        { title: 'Copie, depois mude', text: 'Repita a mesma frase três vezes e varie só na quarta.', demo: 'A4 C5 D5 C5 A4' },
      ],
      checklist: [], exercise: { kind: 'jam', jam: 'e-livre' }, source: WORLD, video: 'improvisação pentatônica teclado iniciante',
    },
    ...MORE_KEYS,
  ]),
}
