import type { Style } from '../music/song.ts'

/** Uma lista curada, da música mais fácil para a mais difícil. */
export interface Journey {
  id: string
  name: string
  /** O que a pessoa vai tocar, em uma frase. */
  text: string
  /** Estilo que manda na capa. */
  style: Style
  /** Ids do app ou do acervo. */
  songs: string[]
}

export const JOURNEYS: Journey[] = [
  {
    id: 'roda', name: 'Primeira roda de amigos', style: 'folk',
    text: 'Refrões que todo mundo canta junto, com poucas notas e sem pressa.',
    songs: ['saints', 'michael', 'susanna', 'long', 'amazing', 'a538d0f74', 'clementine', 'mountain', 'range'],
  },
  {
    id: 'quintal', name: 'Cantigas de roda', style: 'brasileira',
    text: 'Do trem de ferro à ciranda, as cantigas que se aprende antes de ler.',
    songs: ['trem', 'borboletinha', 'peixinhos', 'soldado', 'a6c3e11f3', 'atirei', 'canoa', 'balao', 'sapo', 'escravos', 'itororo', 'ciranda'],
  },
  {
    id: 'ninar', name: 'Para ninar', style: 'infantil',
    text: 'Melodias baixas e lentas, boas para tocar com a luz apagada.',
    songs: ['brilha', 'abfcc4b3f', 'a6ff1e697', 'ninar', 'clair', 'a08506349', 'skye', 'a438999a8', 'a07b63e84'],
  },
  {
    id: 'pub', name: 'Pub irlandês', style: 'celta',
    text: 'Canções de balcão primeiro, jigas e reels quando os dedos esquentarem.',
    songs: ['a47532a67', 'sailor', 'a668bf343', 'a2caaf747', 'rover', 'county', 'washer', 'sally', 'aca6fd379', 'swallow', 'maggie', 'danny'],
  },
  {
    id: 'natal', name: 'Natal em família', style: 'natal',
    text: 'Uma noite inteira de Natal, de Jingle Bells a Noite Feliz.',
    songs: ['jingle', 'noel', 'deck', 'bells', 'mundo', 'merry', 'pinheiro', 'wenceslas', 'adeste', 'noite'],
  },
  {
    id: 'classicas', name: 'Clássicas que todo mundo conhece', style: 'classica',
    text: 'Da Ode à Alegria a Para Elisa: a plateia reconhece no primeiro compasso.',
    songs: ['largo', 'ode', 'a886bbc51', 'a40553418', 'minueto', 'a6ce7f567', 'a36af4364', 'a0328fc18', 'cisnes', 'ae579e916', 'aa79f4a92'],
  },
  {
    id: 'mundo', name: 'Volta ao mundo', style: 'folk',
    text: 'Rússia, Coreia, Geórgia, México, China e Peru, uma melodia por parada.',
    songs: ['kalinka', 'ad81ed8d9', 'a5f990520', 'a50c31147', 'sakura', 'aa270f668', 'a61e799d3', 'a241d374a', 'ae8919b59', 'a33977967', 'a7d2c226b'],
  },
  {
    id: 'spirituals', name: 'Spirituals em coro', style: 'blues',
    text: 'Cantos afro-americanos de chamada e resposta, feitos para puxar um coro.',
    songs: ['nobody', 'a56fdcabb', 'a5d0800db', 'a1d8a7227', 'aa830189f', 'af415161a', 'swing', 'aababd598', 'a3f241354', 'aade73d61', 'a625e00fb'],
  },
  {
    id: 'blues', name: 'Noite de blues', style: 'blues',
    text: 'Lamento, estrada e rua escura, com notas longas que pedem vibrato.',
    songs: ['ac3940f25', 'wayfaring', 'a20ae8290', 'a2e16145d', 'rising', 'careless', 'a249e276d', 'aacfdfd69', 'a7438dade', 'a105268e8'],
  },
  {
    id: 'hinos', name: 'Hinos antes do jogo', style: 'hinos',
    text: 'Onze países em pé: do hino japonês, de onze compassos, ao brasileiro e ao português.',
    songs: ['aa7919e34', 'afa52d293', 'a956cb261', 'acd2b3e86', 'aa0d47c4d', 'a2ab9a703', 'a93b114a7', 'ac9e92ac1', 'a0988a823', 'af1924c79', 'ae6a26cfa'],
  },
  {
    id: 'beethoven', name: 'Beethoven em dez temas', style: 'classica',
    text: 'Uma melodia de cada obra, da Ode à Alegria à Sonata ao Luar.',
    songs: ['ode', 'aa8730f62', 'ac83d15cd', 'a24fc713f', 'acd16c7b8', 'a68ec8854', 'a804fcd20', 'a98a6eaa2', 'ae579e916', 'a0fa70a69'],
  },
  {
    id: 'barroco', name: 'Barroco à luz de velas', style: 'classica',
    text: 'Vivaldi, Handel, Pachelbel e Bach, do Te Deum de Charpentier à Tocata em Ré menor.',
    songs: ['ad98d296c', 'a40553418', 'a5a8d6b3f', 'minueto', 'a53d30319', 'afda55704', 'a42c843ef', 'a96eef2e6', 'a0328fc18', 'a25674a7b', 'a780f8eb9', 'aba8a7dfe'],
  },
  {
    id: 'serenata', name: 'Serenata na janela', style: 'classica',
    text: 'Canções de amor para tocar devagar, de O Sole Mio à Serenata de Schubert.',
    songs: ['abc520353', 'a16a1c5b9', 'add62e0bc', 'a8bd20095', 'ac66a1f17', 'ad9b10041', 'a509010a5', 'a45b4809e'],
  },
  {
    id: 'bale', name: 'Noite de balé', style: 'classica',
    text: 'Tchaikovsky de sapatilha: o Lago dos Cisnes, o Quebra-Nozes e a Bela Adormecida.',
    songs: ['aa81d7592', 'ad0dd0107', 'a4ecff754', 'cisnes', 'a2254bbbe', 'a932c01a8', 'aa093f9f2', 'af45ece84'],
  },
  {
    id: 'opera', name: 'Camarote na ópera', style: 'classica',
    text: 'O cancã de Offenbach abre a noite, e Bizet e Verdi trazem as árias famosas.',
    songs: ['a1cb59918', 'a63014cc2', 'add62e0bc', 'a96eef2e6', 'a5f5d99a6', 'a32706e1c', 'adbfe3591', 'a1d57b4be', 'adfe8e841'],
  },
  {
    id: 'baile', name: 'Baile imperial', style: 'dancas',
    text: 'Valsas e polcas de salão, do Danúbio Azul à Viúva Alegre.',
    songs: ['a0886b192', 'a36af4364', 'a01cb9553', 'a4ecff754', 'aaadf75c5', 'aab0b64f8', 'a96b79b00', 'a51b33b65', 'a96bf3a3f'],
  },
  {
    id: 'choro', name: 'Choro no quintal', style: 'brasileira',
    text: 'Chiquinha, Callado, Nazareth e Zequinha de Abreu, para dedos já soltos.',
    songs: ['a9f5eae46', 'aa9d29f34', 'afd13a34c', 'a8e78a8b9', 'afa0a43f1', 'a65cf8e00', 'a23585878', 'a4c15a7e2', 'a1058ba37'],
  },
  {
    id: 'cinema', name: 'Cinema mudo', style: 'blues',
    text: 'Perseguição, vilão e final feliz: trilhas de pianista de sala escura.',
    songs: ['a1cb59918', 'a0886b192', 'a66b05ee0', 'ac2c665f8', 'ac46931d9', 'a62294261', 'a2f50be27', 'a804ae1ad', 'a74e8748e'],
  },
]
