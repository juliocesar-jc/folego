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
  {
    id: 'primeiro', name: 'Primeiro dia de sopro', style: 'infantil',
    text: 'Dez melodias de poucas notas para sair tocando ainda hoje, de Mary a Mozart.',
    songs: ['jingle', 'mary', 'lightly', 'trem', 'saints', 'a3074d47d', 'acde4e162', 'aa0306b23', 'buns', 'ponte'],
  },
  {
    id: 'rodas1911', name: 'A roda de 1911', style: 'brasileira',
    text: 'Cantigas anotadas por Alexina de Magalhães Pinto há mais de cem anos, quase nunca ouvidas hoje.',
    songs: ['a17876ffc', 'a4d2aebfc', 'acd27b159', 'aed128958', 'a4f0caab2', 'a9c07ee1e', 'aac44d830', 'a2fb46fc5', 'a1a223070', 'ad7a1b67a', 'a87d558c8', 'a58ddfa84'],
  },
  {
    id: 'bicharada', name: 'Bicharada solta', style: 'brasileira',
    text: 'Galinha, papagaio, barata, pulga e caranguejo, cada um com a sua cantiga.',
    songs: ['angolinhas', 'periquito', 'gaviao', 'a9168aec1', 'a1a223070', 'ad30196de', 'a7a1ba264', 'afee3e678', 'a9ad65eac', 'marreca', 'ac38dade8'],
  },
  {
    id: 'ensaio', name: 'Mário de Andrade anotou', style: 'brasileira',
    text: 'O que o povo cantava em 1928, de coco a toada, nas páginas do Ensaio sobre a Música Brasileira.',
    songs: ['ad843cf43', 'aa3e97118', 'abce0d1ab', 'a581f24e2', 'a53ab39e0', 'a7d5da943', 'aa99b283d', 'aedea2996', 'ab66463b2', 'a0526b0b6', 'a8121c64a', 'a4733d04e'],
  },
  {
    id: 'modinhas', name: 'Modinhas ao luar', style: 'brasileira',
    text: 'Versos de amor e janela aberta, do jeito que se cantava em casa em 1911.',
    songs: ['a3bc2660c', 'abf2f39a8', 'a30f32a44', 'a32bc9ace', 'ac35f7f82', 'a72db6ae9', 'ab34fd71e', 'a25556ea8', 'a54de4d74', 'a7fbbb0ad', 'ab30d9c4e'],
  },
  {
    id: 'reis', name: 'Folia de Reis', style: 'brasileira',
    text: 'De porta em porta: pastoris, taieiras, nau catarineta e o bumba meu boi.',
    songs: ['adee46014', 'aeac21191', 'a6dc3a855', 'a9b441e4f', 'a6d0a3c43', 'a4c1cea9c', 'a638ef54a', 'a5ae614f8'],
  },
  {
    id: 'marujada', name: 'Marujada', style: 'folk',
    text: 'Cantos de remo, de porto e de pescador, para tocar olhando a água.',
    songs: ['michael', 'sailor', 'skye', 'a538d0f74', 'ae0cdb486', 'a62f03b6f', 'a8e9733be', 'adaa6adb3', 'a33775b03', 'a88877810', 'aec953148', 'a3fc5f843'],
  },
  {
    id: 'chiquinha', name: 'Um sarau com Chiquinha', style: 'brasileira',
    text: 'Chiquinha Gonzaga em nove cenas, da modinha de sala ao Corta-Jaca.',
    songs: ['a739e69c3', 'a9f5eae46', 'aa9d29f34', 'lua', 'a9be6a057', 'a7e02300c', 'a057593c1', 'a65cf8e00', 'afa0a43f1'],
  },
  {
    id: 'maxixe', name: 'Lundu, tango e maxixe', style: 'brasileira',
    text: 'O balanço que virou samba, de Xisto Bahia ao Brejeiro de Nazareth.',
    songs: ['a829eff85', 'a8532acc4', 'abb805732', 'a842e337f', 'a227c639e', 'a65cf8e00', 'a4c15a7e2', 'a2fcf7d18', 'a23585878'],
  },
  {
    id: 'estrada', name: 'Estrada de terra', style: 'folk',
    text: 'Fogueira, boiada e saudade de casa: canções americanas de quem vive viajando.',
    songs: ['a38e47991', 'a0c556a96', 'a731a1183', 'ae98ee35e', 'aaa4cc523', 'river', 'range', 'abf08d45f', 'a79112251', 'a6c8586e9', 'ad7fe6018'],
  },
  {
    id: 'ocarolan', name: 'A harpa de O’Carolan', style: 'celta',
    text: 'O harpista cego da Irlanda e as melodias que ele fez para quem o hospedava.',
    songs: ['ae4d5167e', 'a3981b9cc', 'a08e12bb8', 'carolan', 'aea335de6', 'a29a5a480', 'a88230951', 'a60d618a8', 'a35398448', 'add2ad139', 'af453d90e'],
  },
  {
    id: 'bach', name: 'Bach em casa', style: 'classica',
    text: 'Do caderno de Anna Magdalena até Jesus, Alegria dos Homens, um degrau por vez.',
    songs: ['minueto', 'aba8f4d73', 'adf002199', 'a95adfcc1', 'a0328fc18', 'a7f076efe', 'a209a0ad5', 'a5f9cf2bf', 'a09467768', 'a780f8eb9'],
  },
  {
    id: 'mozart', name: 'Mozart de bolso', style: 'classica',
    text: 'Dez melodias que cabem na mão, do tema da Sonata em Lá à Marcha Turca.',
    songs: ['aa0306b23', 'afc94cb4d', 'ae967355a', 'a6ce7f567', 'afea95204', 'ad3853052', 'a4212257e', 'ab3074407', 'a766cde35', 'aa79f4a92'],
  },
  {
    id: 'schubert', name: 'Uma noite com Schubert', style: 'classica',
    text: 'A tília, o rei dos elfos e a serenata, com a voz do cantor no seu instrumento.',
    songs: ['a1f69aee0', 'a27335705', 'a03d7d9d5', 'a0cd18782', 'accc36150', 'ae2f992b3', 'a9d944b82', 'a23eacbfb', 'af9fe44dc', 'a1fcf8865'],
  },
  {
    id: 'chopin', name: 'Chopin sem piano', style: 'classica',
    text: 'Prelúdios, valsas e noturnos só com a melodia, do sussurro ao galope.',
    songs: ['ae4357ad5', 'a33f07050', 'a113b7fd6', 'ab79a94d2', 'a10bc8cb1', 'ab89c6b14', 'aee999fbc', 'a7aa0a901', 'a9af57c18', 'aa747f5d2'],
  },
  {
    id: 'paris', name: 'Paris à meia-luz', style: 'classica',
    text: 'Satie e Debussy bem devagar, com espaço para ouvir cada nota acabar.',
    songs: ['ac687579e', 'a13fa13a8', 'ab556549a', 'a460f1bc1', 'a2c3e6542', 'aabc4535a', 'aa703a6d8', 'a2ed1d41d', 'ad889ab37'],
  },
  {
    id: 'peer', name: 'Peer Gynt e os trolls', style: 'classica',
    text: 'O Grieg das montanhas, do amanhecer ao salão do rei, onde a música dispara.',
    songs: ['ae232e52f', 'a3f8247d2', 'a480fb518', 'a904f877f', 'aaa39208c', 'af2582ffc', 'a5137e173', 'ac82135ee', 'ac2c665f8'],
  },
  {
    id: 'tango', name: 'Tango e castanholas', style: 'dancas',
    text: 'La Cumparsita, El Choclo e a Espanha de salão, para tocar de sobrancelha erguida.',
    songs: ['af9619f9b', 'a65cf8e00', 'ad06f0271', 'a70861aa0', 'a65c2ed52', 'a0dd28bcb'],
  },
  {
    id: 'ragtime', name: 'Pianola de ragtime', style: 'blues',
    text: 'Scott Joplin e seus vizinhos, no andamento que ele pedia: nunca depressa.',
    songs: ['a45079945', 'a7863588b', 'ae9cf92b3', 'a62294261', 'a1442797e', 'aa65af363', 'a1520a202', 'ae39566fe', 'ad1f684fd', 'a2f50be27'],
  },
  {
    id: 'taverna', name: 'Taverna renascentista', style: 'dancas',
    text: 'Canções de alaúde, madrigais e uma pavana, com queijo e vela na mesa.',
    songs: ['a9f28a5e8', 'aa0294ebd', 'a029647a4', 'a41581f71', 'a43b6d4e6', 'a93262c89', 'a158ac06b', 'a3fbacc67', 'a011e7cd7'],
  },
  {
    id: 'casamento', name: 'Casamento na capela', style: 'classica',
    text: 'Entrada, votos e saída: a cerimônia inteira com um instrumento só.',
    songs: ['a63014cc2', 'a16a1c5b9', 'afda55704', 'ae2f992b3', 'a5cb14bb0', 'a0328fc18', 'a45b4809e', 'a780f8eb9', 'a69e88445'],
  },
  {
    id: 'napoles', name: 'Varanda em Nápoles', style: 'folk',
    text: 'Canções italianas para abrir a janela e cantar para a rua inteira.',
    songs: ['a435a1b16', 'donna', 'a33977967', 'a0a73c2ed', 'ad3072c2d', 'a423fcc66'],
  },
  {
    id: 'despedida', name: 'Fim de festa', style: 'folk',
    text: 'As últimas da noite, para tocar baixo enquanto todo mundo procura o casaco.',
    songs: ['a52a7ffe3', 'auld', 'a538d0f74', 'afbca4471', 'a1a8ec22b', 'danny', 'a7d2c226b'],
  },
]
