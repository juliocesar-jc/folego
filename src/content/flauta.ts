import { MORE_FLUTE, MORE_FLUTE_DRILLS } from './mais/flauta.ts'
import { byLevel } from './mais/make.ts'
import type { Course, Drill, Jam, Skill } from './types.ts'

export const FLUTE_SKILLS = {
  'f-sopro': { name: 'Sopro da flauta', tip: 'Ar leve e constante, sem apitar', level: 1 },
  'f-esquerda': { name: 'Mão esquerda', tip: 'Si, Lá, Sol, Dó e Ré', level: 1 },
  'f-articulacao': { name: 'Articular na flauta', tip: 'Começar cada nota com "du"', level: 1 },
  'f-direita': { name: 'Mão direita', tip: 'Fá, Mi, Ré e Dó graves', level: 2 },
  'f-escala': { name: 'Escala na flauta', tip: 'As oito notas de Dó a Dó', level: 2 },
  'f-alteracoes': { name: 'Sustenidos e bemóis', tip: 'Fá sustenido, Si bemol e outros', level: 3 },
  'f-agudo': { name: 'Registro agudo', tip: 'Polegar em meio furo', level: 4 },
  'f-ornamentos': { name: 'Ornamentos', tip: 'Trinado, ligado e vibrato', level: 5 },
} satisfies Record<string, Skill>

const drill = (id: string, skill: keyof typeof FLUTE_SKILLS, title: string, tip: string, notes: string, tolerance?: number): Drill => ({
  id, skill, title, tip, notes, ...(tolerance ? { tolerance } : {}),
})

export const FLUTE_DRILLS: Drill[] = [
  drill('f-longas', 'f-sopro', 'Notas longas', 'Sopre como quem embaça um vidro.', 'B5*2000 A5*2000 G5*2000 A5*2000 B5*2500'),
  drill('f-longas-graves', 'f-sopro', 'Longas descendo', 'Quanto mais grave, mais suave.', 'G5*2000 F5*2000 E5*2000 D5*2000'),
  drill('f-afinar', 'f-sopro', 'Afinar com o ar', 'Mais ar sobe a nota, menos ar desce.', 'B5*1500 A5*1500 G5*1500 C6*1500 G5*2000', 20),
  drill('f-sol-la-si', 'f-esquerda', 'Si, Lá e Sol', 'Levante um dedo por vez, perto do furo.', 'B5 A5 G5 A5 B5 G5 B5 A5 G5 G5 A5 B5'),
  drill('f-do-re', 'f-esquerda', 'Dó e Ré agudos', 'No Ré, o polegar sai do furo.', 'B5 C6 B5 A5 C6 D6 C6 A5 B5 D6 C6 B5'),
  drill('f-du', 'f-articulacao', 'Du, du, du', 'A língua toca atrás dos dentes, sem fechar o ar.', 'B5 B5 B5 A5 A5 A5 G5 G5 G5 A5 A5 B5'),
  drill('f-fa-mi', 'f-direita', 'Fá e Mi', 'Os dedos fecham com a polpa, não com a ponta.', 'G5 F5 G5 F5 E5 F5 E5 G5 F5 E5'),
  drill('f-re-do', 'f-direita', 'Ré e Dó graves', 'Se apitar, um furo ficou aberto ou o ar está forte.', 'G5 E5 D5 E5 D5 C5*800 D5 E5 G5 C5*1000'),
  drill('f-escala-do', 'f-escala', 'Escala de Dó', 'Um dedo por vez até o Sol.', 'C5 D5 E5 F5 G5 A5 B5 C6 B5 A5 G5 F5 E5 D5 C5'),
  drill('f-saltos', 'f-escala', 'Pular notas da escala', 'Vários dedos se movem juntos.', 'C5 E5 D5 F5 E5 G5 F5 A5 G5 B5 A5 C6'),
  drill('f-fa-sus', 'f-alteracoes', 'Fá sustenido', 'Na germânica, feche também os furos 5, 6 e 7.', 'G5 F#5 G5 A5 G5 F#5 E5 F#5 G5'),
  drill('f-si-bemol', 'f-alteracoes', 'Si bemol', 'Vindo do Lá, o dedo 2 levanta enquanto o 3 e o 4 descem.', 'A5 Bb5 A5 G5 A5 Bb5 C6 Bb5 A5'),
  drill('f-mi-agudo', 'f-agudo', 'Mi agudo', 'Role o polegar até sobrar uma fresta.', 'E5 E6 E5 E6 D6 E6 D6 E6'),
  drill('f-agudas', 'f-agudo', 'Até o Lá agudo', 'O ar fica mais rápido, não mais forte.', 'D6 E6 F6 G6 A6 G6 F6 E6 D6'),
  drill('f-trinado', 'f-ornamentos', 'Trinado lento', 'Começa devagar e acelera aos poucos.', 'A5 B5 A5 B5 A5 B5 A5*800 G5 A5 G5 A5 G5*1000'),
  drill('f-vibrato', 'f-ornamentos', 'Vibrato de ar', 'Ondas pequenas vindas da barriga.', 'G5*3000 A5*3000 B5*3000 G5*3500'),
  ...MORE_FLUTE_DRILLS,
]

export const FLUTE_JAMS: Record<string, Jam> = {
  'f-roda': { chords: 'G C G D G C D G', bpm: 84, notes: 'G5 A5 B5 D6 E6', tip: 'Termine as frases no Sol. Deixe um compasso vazio de vez em quando.' },
}

const YAMAHA = { name: 'Yamaha, como tocar flauta doce', url: 'https://www.yamaha.com/en/musical_instrument_guide/recorder/play/index.html' }
const CHART = { name: 'Yamaha, tabela germânica', url: 'https://www.yamaha.com/en/musical_instrument_guide/common/images/recorder/fingering_german.pdf' }
const THOMANN = { name: 'Thomann, técnica da flauta doce', url: 'https://www.thomann.co.uk/onlineexpert_page_recorders_technique.html' }
const SYSTEMS = { name: 'Yamaha, barroca e germânica', url: 'https://hub.yamaha.com/winds/wood/recorders-baroque-vs-german/' }

export const FLUTE: Course = {
  levels: [
    { level: 0, name: 'Primeiro sopro', text: 'Segurar, soprar leve e ler a digitação' },
    { level: 1, name: 'Mão esquerda', text: 'Si, Lá, Sol, Dó e Ré' },
    { level: 2, name: 'Mão direita', text: 'Fá, Mi, Ré, Dó e a escala inteira' },
    { level: 3, name: 'Sustenidos e bemóis', text: 'Outros tons e dedos cruzados' },
    { level: 4, name: 'Registro agudo', text: 'O polegar em meio furo' },
    { level: 5, name: 'Expressão', text: 'Trinado, ligado e vibrato' },
  ],
  lessons: byLevel([
    {
      id: 'f-segurar', instrument: 'flauta', level: 0, title: 'Segurar a flauta', goal: 'Achar o equilíbrio sem apertar',
      cards: [
        { title: 'Esquerda em cima', text: 'A mão esquerda cuida do furo de trás, com o polegar, e dos três primeiros da frente. A direita cuida dos quatro de baixo.' },
        { title: 'Três pontos de apoio', text: 'O lábio de baixo, o polegar direito e o dedo médio esquerdo sustentam a flauta. Os outros dedos ficam livres.' },
        { title: 'Quase a 45 graus', text: 'Sente ou fique em pé com as costas retas e a flauta inclinada para a frente. Ombros soltos.' },
      ],
      checklist: ['A mão esquerda está em cima', 'O bico está entre os lábios, sem morder', 'Os ombros estão soltos'],
      exercise: { kind: 'breath' }, source: YAMAHA, video: 'como segurar flauta doce soprano iniciante',
    },
    {
      id: 'f-ler', instrument: 'flauta', level: 0, title: 'Ler a digitação', goal: 'Saber quais furos fechar',
      cards: [
        { title: 'Cheio é fechado', text: 'No desenho, o furo colorido pede um dedo. O vazio fica aberto. O primeiro, separado, é o polegar atrás.', demo: 'B5 A5 G5' },
        { title: 'Metade é meio furo', text: 'Quando só metade está colorida, o dedo deixa uma fresta. Isso aparece no registro agudo.', demo: 'E6' },
        { title: 'Polpa, não ponta', text: 'Cubra cada furo com a parte macia do dedo. Uma fresta mínima já faz a nota apitar.' },
      ],
      checklist: ['O furo aparece marcado na pele quando você solta o dedo'],
      exercise: { kind: 'read' }, source: CHART, video: 'digitação flauta doce germânica iniciante',
    },
    {
      id: 'f-si', instrument: 'flauta', level: 1, title: 'O primeiro som: Si', goal: 'Tirar uma nota calma',
      cards: [
        { title: 'Polegar e indicador', text: 'Feche o furo de trás e o primeiro da frente. Só isso já é um Si.', demo: 'B5' },
        { title: 'Ar de embaçar vidro', text: 'Sopre pouco e constante. Forte demais, a nota pula para cima e apita.', demo: 'B5' },
      ],
      checklist: ['As bochechas não incham', 'O som não treme'],
      exercise: { kind: 'drill', drill: 'f-longas' }, source: YAMAHA, video: 'flauta doce primeira nota si',
    },
    {
      id: 'f-si-la-sol', instrument: 'flauta', level: 1, title: 'Si, Lá e Sol', goal: 'Descer fechando um dedo por vez',
      cards: [
        { title: 'Um dedo a mais, uma nota abaixo', text: 'Do Si, feche o segundo furo e sai o Lá. Feche o terceiro e sai o Sol.', demo: 'B5 A5 G5' },
        { title: 'Dedos perto dos furos', text: 'Levante só um pouco. Dedo que voa longe chega atrasado.', demo: 'G5 A5 B5' },
      ],
      checklist: ['Os dedos livres ficam a cerca de um centímetro dos furos'],
      exercise: { kind: 'drill', drill: 'f-sol-la-si' }, source: YAMAHA, video: 'flauta doce si lá sol exercício',
    },
    {
      id: 'f-articular', instrument: 'flauta', level: 1, title: 'Começar com a língua', goal: 'Dar um começo claro a cada nota',
      cards: [
        { title: 'Diga "du" no bico', text: 'A língua encosta atrás dos dentes de cima e solta o ar. Sem voz.', demo: 'B5 B5 B5' },
        { title: 'O sopro continua', text: 'A língua só separa as notas. O ar não para entre elas.' },
      ],
      checklist: ['A língua não toca o bico'],
      exercise: { kind: 'drill', drill: 'f-du' }, source: THOMANN, video: 'flauta doce articulação du tu',
    },
    {
      id: 'f-do-re-agudo', instrument: 'flauta', level: 1, title: 'Dó e Ré agudos', goal: 'Completar a mão esquerda',
      cards: [
        { title: 'Dó: o do meio', text: 'Feche atrás e só o segundo furo da frente. Do Si para o Dó, dois dedos trocam de lugar juntos.', demo: 'B5 C6' },
        { title: 'Ré: sem polegar', text: 'Continue no segundo furo e abra o de trás. Segure a flauta com o polegar direito.', demo: 'C6 D6' },
      ],
      checklist: ['A flauta não balança quando o polegar sai'],
      exercise: { kind: 'drill', drill: 'f-do-re' }, source: CHART, video: 'flauta doce dó ré agudo',
    },
    {
      id: 'f-fa-e-mi', instrument: 'flauta', level: 2, title: 'Fá e Mi', goal: 'Colocar a mão direita para trabalhar',
      cards: [
        { title: 'Fá germânico', text: 'Com todos da esquerda fechados, feche só o quarto furo. Essa facilidade é a marca da flauta germânica.', demo: 'G5 F5' },
        { title: 'Mi: mais um dedo', text: 'Feche também o quinto furo. O ar fica ainda mais suave.', demo: 'F5 E5' },
      ],
      checklist: ['Os três dedos da esquerda continuam vedando'],
      exercise: { kind: 'drill', drill: 'f-fa-mi' }, source: CHART, video: 'flauta doce germânica fá mi',
    },
    {
      id: 'f-re-e-do', instrument: 'flauta', level: 2, title: 'Ré e Dó graves', goal: 'Fechar todos os furos sem vazar',
      cards: [
        { title: 'Desça devagar', text: 'Ré fecha o sexto furo inteiro, que tem dois buraquinhos. Dó fecha o sétimo também, com o dedo mínimo.', demo: 'E5 D5 C5' },
        { title: 'Quando apita', text: 'Quase sempre é um furo mal fechado lá em cima. Confira o polegar antes de culpar o mínimo.' },
        { title: 'Ar quente e lento', text: 'O Dó é a nota mais frágil. Sopre como em um espelho.', demo: 'C5' },
      ],
      checklist: ['O dedo mínimo alcança sem esticar', 'Gire o pé da flauta se precisar'],
      exercise: { kind: 'drill', drill: 'f-re-do' }, source: THOMANN, video: 'flauta doce dó grave sem apitar',
    },
    {
      id: 'f-escala-completa', instrument: 'flauta', level: 2, title: 'A escala de Dó', goal: 'Ligar as duas mãos',
      cards: [
        { title: 'Abrindo a flauta', text: 'De baixo para cima, cada dedo que sai sobe uma nota, até o Si. O Dó agudo é a exceção.', demo: 'C5 D5 E5 F5 G5 A5 B5 C6' },
        { title: 'A mesma música, outro instrumento', text: 'Depois desta lição, você já toca na flauta quase todas as músicas fáceis que aprendeu na gaita.' },
      ],
      checklist: [], exercise: { kind: 'drill', drill: 'f-escala-do' }, source: CHART, video: 'escala de dó flauta doce germânica',
    },
    {
      id: 'f-sustenido', instrument: 'flauta', level: 3, title: 'Fá sustenido', goal: 'Usar o primeiro dedo cruzado',
      cards: [
        { title: 'Um furo aberto no meio', text: 'Na germânica, feche os três da esquerda, abra o quarto e feche o quinto, o sexto e o sétimo.', demo: 'G5 F#5 G5' },
        { title: 'Os dedos chegam juntos', text: 'Pratique a troca com o Sol bem devagar. Se um dedo atrasa, aparece uma nota no meio.', demo: 'G5 F#5' },
      ],
      checklist: ['Os três dedos da direita descem ao mesmo tempo'],
      exercise: { kind: 'drill', drill: 'f-fa-sus' }, source: CHART, video: 'flauta doce germânica fá sustenido',
    },
    {
      id: 'f-bemol', instrument: 'flauta', level: 3, title: 'Si bemol', goal: 'Tocar no tom de Fá',
      cards: [
        { title: 'Pinça', text: 'Polegar, primeiro e terceiro da esquerda, mais o quarto. O segundo fica aberto.', demo: 'A5 Bb5 A5' },
        { title: 'Quando a barroca compensa', text: 'As duas flautas têm o mesmo Si bemol. A diferença pesa em outros sustenidos e no agudo, que afinam melhor na barroca. Vale pensar nela se este nível ficar confortável.' },
      ],
      checklist: [], exercise: { kind: 'drill', drill: 'f-si-bemol' }, source: SYSTEMS, video: 'flauta doce si bemol',
    },
    {
      id: 'f-meio-furo', instrument: 'flauta', level: 4, title: 'Meio furo no polegar', goal: 'Subir para o registro agudo',
      cards: [
        { title: 'Dobre o polegar', text: 'Incline a ponta do polegar até a unha quase tocar a flauta. Sobra uma fresta pequena no furo de trás.', demo: 'E5 E6' },
        { title: 'A fresta faz a oitava', text: 'Os dedos da frente ficam como no Mi grave. O que muda é a fresta, não a força do sopro.', demo: 'E6' },
      ],
      checklist: ['A fresta é menor que metade do furo', 'O polegar rola em vez de escorregar'],
      exercise: { kind: 'drill', drill: 'f-mi-agudo' }, source: THOMANN, video: 'flauta doce polegar meio furo agudo',
    },
    {
      id: 'f-agudo-la', instrument: 'flauta', level: 4, title: 'Até o Lá agudo', goal: 'Tocar com calma lá em cima',
      cards: [
        { title: 'Quase a mesma digitação', text: 'Fá, Sol e Lá repetem os dedos do grave, com a fresta atrás.', demo: 'E6 F6 G6 A6' },
        { title: 'Ar mais rápido', text: 'Faça a boca de "i" e deixe o ar fino. Se soprar forte, a nota desafina para cima.' },
      ],
      checklist: [], exercise: { kind: 'drill', drill: 'f-agudas' }, source: THOMANN, video: 'flauta doce notas agudas sem apitar',
    },
    {
      id: 'f-ornamentar', instrument: 'flauta', level: 5, title: 'Trinado e ligado', goal: 'Enfeitar sem perder o tempo',
      cards: [
        { title: 'Ligado: uma língua só', text: 'Articule a primeira nota e mude os dedos com o ar contínuo.', demo: 'G5 A5 B5' },
        { title: 'Trinado: alternar vizinhas', text: 'Alterne a nota com a de cima, devagar e igual, e só depois acelere. No barroco ele costuma começar pela de cima.', demo: 'A5 B5 A5 B5 A5' },
      ],
      checklist: ['O dedo se move pouco e solto'],
      exercise: { kind: 'drill', drill: 'f-trinado' }, source: THOMANN, video: 'flauta doce trinado barroco',
    },
    {
      id: 'f-vibrar', instrument: 'flauta', level: 5, title: 'Vibrato de ar', goal: 'Dar vida às notas longas',
      cards: [
        { title: 'Ondas na barriga', text: 'Sustente uma nota e aumente e diminua o ar bem pouco, como se dissesse "hu hu hu" sem parar o som.', demo: 'G5' },
        { title: 'Use como tempero', text: 'Na flauta doce, o vibrato entra em algumas notas longas, não em todas.' },
      ],
      checklist: ['A nota não troca de altura', 'As ondas são iguais'],
      exercise: { kind: 'drill', drill: 'f-vibrato' }, source: THOMANN, video: 'flauta doce vibrato',
    },
    ...MORE_FLUTE,
  ]),
}
