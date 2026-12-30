import type { Lesson } from '../types.ts'

type Source = NonNullable<Lesson['source']>
const wiki = (name: string, page: string): Source => ({ name: `Wikipédia em inglês, ${name}`, url: `https://en.wikipedia.org/wiki/${page}` })
const dummies = (name: string, page: string): Source => ({ name: `Dummies, ${name}`, url: `https://www.dummies.com/article/${page}` })
const book = (name: string, page: string): Source => ({ name: `Wikibooks, ${name}`, url: `https://en.wikibooks.org/wiki/Harmonica/${page}` })

/** Páginas abertas e lidas para escrever as lições. Cada lição cita só a que sustenta o que ela ensina. */
export const SOURCE = {
  // Ritmo, forma e harmonia
  waltz: wiki('valsa', 'Waltz_(music)'),
  beat: wiki('a batida', 'Beat_(music)'),
  pickup: wiki('notas antes da batida um', 'Anacrusis'),
  syncopation: wiki('síncope', 'Syncopation'),
  counting: wiki('contar o ritmo', 'Counting_(music)'),
  dotted: wiki('nota pontuada', 'Dotted_note'),
  rest: wiki('pausas', 'Rest_(music)'),
  compound: wiki('compasso composto', 'Metre_(music)'),
  swing: wiki('o balanço longo e curto', 'Swing_(jazz_performance_style)'),
  twelve: wiki('blues de 12 compassos', 'Twelve-bar_blues'),
  penta: wiki('escala pentatônica', 'Pentatonic_scale'),
  minor: wiki('escala menor', 'Minor_scale'),
  sequence: wiki('sequência melódica', 'Sequence_(music)'),
  voices: wiki('condução de vozes', 'Voice_leading'),
  motion: wiki('movimento entre vozes', 'Contrapuntal_motion'),
  drone: wiki('bordão', 'Drone_(sound)'),
  bassline: wiki('linha de baixo', 'Bassline'),
  alberti: wiki('baixo de Alberti', 'Alberti_bass'),
  twoFive: wiki('dois, cinco, um', 'Ii–V–I_progression'),
  axis: wiki('os quatro acordes', 'I–V–vi–IV_progression'),
  ornament: wiki('ornamentos', 'Ornament_(music)'),
  trill: wiki('trinado', 'Trill_(music)'),
  circular: wiki('respiração circular', 'Circular_breathing'),
  // Leitura
  clef: wiki('claves', 'Clef'),
  value: wiki('duração das notas', 'Note_value'),
  meter: wiki('fração de compasso', 'Time_signature'),
  signature: wiki('armadura de clave', 'Key_signature'),
  ledger: wiki('linhas suplementares', 'Ledger_line'),
  sight: { name: 'Ted’s List, como melhorar na flauta doce', url: 'https://teds-list.com/beginners-guide/improve-your-recorder-technique/' },
  // Gêneros
  choro: wiki('choro', 'Choro'),
  choroPt: { name: 'Wikipédia, choro', url: 'https://pt.wikipedia.org/wiki/Choro' },
  baiao: { name: 'Revista Per Musi, as levadas e melodias do baião', url: 'https://www.scielo.br/j/pm/a/6sW6mgh4bZhTRngXKxnRygH/' },
  baiaoWiki: wiki('baião', 'Baião_(music)'),
  reggae: wiki('reggae', 'Reggae'),
  dub: wiki('dub', 'Dub_music'),
  reggaeChords: { name: 'Splice, acordes de reggae', url: 'https://splice.com/blog/reggae-chord-progressions/' },
  pavane: wiki('pavana', 'Pavane'),
  galliard: wiki('galharda', 'Galliard'),
  bourree: wiki('bourrée', 'Bourrée'),
  minuet: wiki('minueto', 'Minuet'),
  inegales: wiki('notas desiguais', 'Notes_inégales'),
  jig: wiki('jiga', 'Jig'),
  reel: wiki('reel', 'Reel_(dance)'),
  // Cuidados
  harpCare: { name: 'Hohner, perguntas sobre gaita', url: 'https://hohner.de/en/service/harmonica/faqs' },
  recorderCare: { name: 'Yamaha, cuidados com a flauta doce', url: 'https://www.yamaha.com/en/musical_instrument_guide/recorder/maintenance/index.html' },
  pianica: { name: 'Yamaha, pianica P-37E2', url: 'https://usa.yamaha.com/products/musical_instruments/winds/pianica/p-37e/features.html' },
  // Gaita
  harpTongue: dummies('separar as notas com a língua', 'how-to-articulate-notes-on-the-harmonica-with-your-tongue-146623'),
  positions: book('posições', 'Positions'),
  company: book('acompanhar a si mesmo', 'Self_accompaniment'),
  techniques: wiki('técnicas de gaita', 'Harmonica_techniques'),
  bluesHarp: dummies('blues de 12 compassos', 'play-the-12-bar-blues-on-the-harmonica-with-second-position-146616'),
  firstBend: dummies('o primeiro bend', 'how-to-play-your-first-bend-on-the-harmonica-146603'),
  middleBend: dummies('bends nos furos do meio', 'how-to-bend-draw-notes-down-in-the-harmonicas-middle-register-203416'),
  bendSteps: { name: 'Harmonica.com, como fazer bends', url: 'https://harmonica.com/how-to-bend-harmonica/' },
  bendHoles: { name: 'Modern Blues Harmonica, bends por furo', url: 'https://www.modernbluesharmonica.com/bending.html' },
  folkHarp: dummies('canções folk em primeira posição', 'play-first-position-folk-songs-on-the-harmonica-146617'),
  thirdHarp: dummies('melodias em terceira posição', 'play-third-position-melodies-on-the-harmonica-146597'),
  tongueHarp: dummies('a língua na melodia', 'how-to-reinforce-melody-notes-with-your-tongue-on-the-harmonica-146625'),
  // Flauta
  recorder: wiki('flauta doce', 'Recorder_(musical_instrument)'),
  german: { name: 'Flûte à bec, digitação germânica', url: 'https://flute-a-bec.com/doigtes-allemands-gb.html' },
  articulation: { name: 'World of Lobke, articulação na flauta doce', url: 'https://wombat-robin-czhg.squarespace.com/articles/articulation' },
  tone: { name: 'Helen Hooker, som e fraseado na flauta doce', url: 'https://helen-hooker-recorder.squarespace.com/blog/tag/tone' },
  middle: { name: 'Dolmetsch, exercício do registro médio', url: 'https://www.dolmetsch.com/tex002.htm' },
  whistle: wiki('tin whistle', 'Tin_whistle'),
  taps: { name: 'Siamsa, a batida no whistle', url: 'https://rogermillington.com/siamsa/brosteve/taps.html' },
  slides: { name: 'Siamsa, o escorregão no whistle', url: 'https://rogermillington.com/siamsa/brosteve/slides.html' },
  rolls: { name: 'Pure Ocarinas, rolos irlandeses', url: 'https://pureocarinas.com/ocarina-tutorial/rolls-cranns-strike-cranns-on-ocarina' },
  // Escaleta
  melodica: { name: 'Melodica World, primeiros passos', url: 'https://melodicaworld.com/?p=7506' },
  melodicaTen: { name: 'Melodica World, dez hábitos', url: 'https://melodicaworld.com/10-ways-to-be-a-pro-melodica-player/' },
  melodicaHold: { name: 'Melodica World, como segurar', url: 'https://melodicaworld.com/how-to-hold-a-melodica/' },
  pablo: wiki('Augustus Pablo', 'Augustus_Pablo'),
} satisfies Record<string, Source>
