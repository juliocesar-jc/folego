import { ART, type Artwork, type Shelf } from '../content/art.ts'
import { FAMOUS } from '../content/famous.ts'
import type { Style } from '../music/song.ts'
import { plain } from '../text.ts'

export type { Artwork }

/** Capas escolhidas à mão: as coleções e as cem músicas que vêm no app. */
export const HAND: Record<string, string> = {
  mary: 'joshua-lamb', 'frei-joao': 'catedral-de-belem', brilha: 'noite-estrelada', saints: 'bersaglieri', ode: 'nuvem-rosa', jingle: 'inverno-no-campo',
  susanna: 'barqueiros-alegres', largo: 'montanhas-rochosas', amazing: 'matterhorn-rosa', atirei: 'gata-e-gatinhos', ciranda: 'cabra-cega', pobre: 'menino-na-ladeira',
  carneirinho: 'a-caminho-do-curral', ratao: 'no-pomar-greenaway', itororo: 'gloria-angas', margarida: 'flores-monet', angolinhas: 'galo-e-galinhas',
  trem: 'gare-saint-lazare', lightly: 'passeio-de-barco', nobody: 'melancolia-munch', long: 'longa-estrada', sakura: 'cerejeiras-hokusai', noel: 'vitral-estrela',
  canoa: 'canoa-na-margem', escravos: 'menina-com-arco', soldado: 'crianca-cavalinho', cravo: 'rosas-estevao-silva', lou: 'rosas-greenaway', michael: 'remadores-chatou',
  mountain: 'caravana', river: 'penhascos-green-river', range: 'reino-pacifico', swing: 'aurora', wayfaring: 'luar-blakelock', gifts: 'colcha-tulipas',
  joy: 'colcha-aguia', auld: 'a-partida', scarborough: 'zinnia-vermelha', sailor: 'navio-a-pleno-pano', lomond: 'torre-em-ruinas', water: 'mar-do-nordeste',
  county: 'moca-de-branco', sally: 'pomar-em-flor', vision: 'inicial-b-davi', korobeiniki: 'cabriole-nicholson', noite: 'bosque-inverno', deck: 'flor-de-pascoa',
  mundo: 'anjo-gabriel', wenceslas: 'roma-na-neve', gentlemen: 'patinadores-amstel', adeste: 'vitral-anjo', caranguejo: 'caranguejos-gakutei', bahia: 'bananeiras-de-paqueta',
  francisco: 'o-violeiro', gaviao: 'tres-beija-flores', lele: 'macacos-na-mata', bambalalao: 'acrobatas-a-cavalo', balao: 'balao-dourado',
  periquito: 'papagaios-carolina', abobora: 'abobora-e-ananas', borboletinha: 'flor-e-borboletas-casa-branca', ponte: 'ponte-pensil', sapo: 'sapo',
  maninha: 'duas-meninas-greenaway', peixinhos: 'peixe-homer', buns: 'cesta-frutas-flores', mice: 'camundongo-zeshin', row: 'ponte-argenteuil', clair: 'luar-denis',
  alouette: 'dando-de-comer-ao-passaro', itsy: 'teia-e-folhas', weasel: 'raposa-dancando', clementine: 'gansos-morisot', yankee: 'bandeira-boston', hymn: 'liberdade',
  james: 'corvo-e-lua', rising: 'magnolias', skye: 'poente-scheveningen', rover: 'veleiro-dourado', carolan: 'orfeu', washer: 'papai-vem-ai',
  swallow: 'pintassilgos-cardo', maggie: 'sinfonia-em-branco', minueto: 'camargo-dancando', ninar: 'meu-netinho', kalinka: 'sanhacus-vermelhos',
  pinheiro: 'anjo-na-neve', merry: 'amantes-na-neve', bells: 'sombrinhas-na-neve', rua: 'palmeiras-de-botafogo', careless: 'repouso-sargent', danny: 'trigais-vallotton',
  foggy: 'carvoeiros-ao-luar', cisnes: 'cisne-nicholson', donna: 'camarote', lua: 'luar-em-botafogo', marreca: 'pato-mandarim', teresinha: 'menina-de-vermelho',
  greensleeves: 'adeline-ravoux', independencia: 'pedra-da-gavea', 'colecao-infantil': 'menina-com-regador', 'colecao-brasileira': 'melancia-e-bananas',
  'colecao-folk': 'crazy-quilt', 'colecao-classica': 'leitora-fragonard', 'colecao-celta': 'porto-e-castelo', 'colecao-blues': 'baile-bellevue',
  'colecao-natal': 'guarda-chuva-na-neve', 'colecao-hinos': 'vitral-visitacao', 'colecao-dancas': 'bailarina-renoir', 'colecao-propria': 'marmorizado-pedras',
  // Do acervo, as que muita gente procura primeiro: Für Elise, Parabéns a Você, O Animador e A Marselhesa.
  a230dd987: 'mary-bacher', a60efd7b8: 'flores-redon-amarelo', a62294261: 'no-concerto-lautrec', a2ab9a703: 'pont-neuf',
  // As que abrem os roteiros, para a pilha de capas de cada um ter sentido e não repetir.
  aa7919e34: 'vitral-leao', afa52d293: 'fuji-vermelho', af8fc0324: 'fazenda-na-neve', acd2b3e86: 'praia-do-mar', aa0d47c4d: 'aurora', a93b114a7: 'gloria-angas',
  ac9e92ac1: 'baile-bellevue', a0988a823: 'cannaregio', af1924c79: 'colcha-aguia', ae6a26cfa: 'baia-do-rio', abfcc4b3f: 'lua-ryukyu', a6ff1e697: 'cesta-peonias',
  a668bf343: 'moca-de-branco', a2caaf747: 'bolero-lautrec', a886bbc51: 'iris', a40553418: 'jardim-de-vetheuil', ad81ed8d9: 'longa-estrada',
  a5f990520: 'rosas-e-tulipa', a50c31147: 'flores-redon-laranja', a56fdcabb: 'anjo-gabriel', a1d8a7227: 'chegada-a-veneza', ac3940f25: 'beato-estrelas',
  a20ae8290: 'repouso-sargent', a2e16145d: 'mulher-bandolim', aa8730f62: 'acrobatas-a-cavalo', ac83d15cd: 'tempestade-bisoes', a24fc713f: 'a-partida',
  ad98d296c: 'anjo-com-orgao', a5a8d6b3f: 'rio-brueghel', abc520353: 'rosas-van-gogh', a16a1c5b9: 'evocacao-de-roussel', add62e0bc: 'veneza-turner',
  a8bd20095: 'luar-denis', aa81d7592: 'aves-exoticas', ad0dd0107: 'mascarada-vermelha', a4ecff754: 'bailarina-renoir', a1cb59918: 'moulin-rouge',
  a63014cc2: 'o-beijo-visconti', a96eef2e6: 'alaudista', a36af4364: 'rio-azul', a01cb9553: 'praia-do-mar', a9f5eae46: 'espanhola-com-violao',
  aa9d29f34: 'parque-visconti', afd13a34c: 'mamao-e-melancia', a8e78a8b9: 'orquideas-da-mota', a66b05ee0: 'cavalo-de-corrida',
  // Brasileiras transcritas de livros antigos e as que abrem os roteiros de composição.
  abb805732: 'solar-das-magnolias',
  a72db6ae9: 'luar-em-botafogo', a3bc2660c: 'ponta-de-icarai', abf2f39a8: 'cartaz-noite-azul', a30f32a44: 'o-violeiro', a32bc9ace: 'solar-das-magnolias', aa3e97118: 'recanto-de-jardim',
  ad843cf43: 'maracuja', abce0d1ab: 'boi-no-pasto', a581f24e2: 'mascarada-tochas', a53ab39e0: 'rosas-estevao-silva', afee3e678: 'sapo', a4733d04e: 'buritis', a2fcf7d18: 'bretas-dancando',
  a829eff85: 'baia-de-botafogo', a8532acc4: 'bico-de-papagaio', a842e337f: 'orquideas-brasileiras', a057593c1: 'bailarina-renoir', a739e69c3: 'mulher-de-verde', a7e02300c: 'rosas-e-tulipa',
  a227c639e: 'udaipur', adee46014: 'canto-de-praia', aeac21191: 'corticeira', a6dc3a855: 'catedral-de-belem', a9b441e4f: 'flores-do-campo-brasil', a6d0a3c43: 'ponta-de-icarai', a5ae614f8: 'carro-de-bois',
  aed128958: 'peixe-homer', a17876ffc: 'perobeiras', a4d2aebfc: 'rosas-estevao-silva', acd27b159: 'flor-e-borboletas-casa-branca', a4f0caab2: 'catedral-de-belem', a1a223070: 'arara-vermelha', a9ad65eac: 'caranguejos-gakutei',
  ad7a1b67a: 'balao-dourado', ae0cdb486: 'baia-do-rio', a62f03b6f: 'canoa-na-margem', aec953148: 'canto-de-praia', a88877810: 'remadores-chatou', a8e9733be: 'navio-a-pleno-pano', adaa6adb3: 'veleiro-dourado',
  ac50089b9: 'longa-estrada', a45079945: 'camarote-dourado', a7863588b: 'manha-azul', ae9cf92b3: 'repouso-sargent', a1442797e: 'terraco-do-cafe', ad1f684fd: 'baile-bellevue', a1f69aee0: 'catedral-de-belem',
  a27335705: 'ciprestes', a03d7d9d5: 'guarda-chuva-na-neve', a0cd18782: 'orfeu', a33f07050: 'guarda-chuva-na-neve', ae4357ad5: 'melancolia-munch', a113b7fd6: 'evocacao-de-roussel', ab79a94d2: 'flores-monet',
  af9619f9b: 'mascarada-vermelha', ad06f0271: 'bolero-lautrec', a0dd28bcb: 'espanhola-com-violao', ae232e52f: 'fazenda-na-neve', a3f8247d2: 'melancolia-munch', a480fb518: 'camargo-dancando', a904f877f: 'leitora-fragonard',
  ac2c665f8: 'montanhas-rochosas', a9f28a5e8: 'alaudista', aa0294ebd: 'mascarada-musicos', a029647a4: 'adeline-ravoux', a41581f71: 'concerto-honthorst',
}

/** Palavras que pedem um assunto, em português, inglês e nas línguas das canções de câmara. Sem acento. */
const SUBJECTS: Record<string, string> = {
  lua: 'lua luar moon moonlight moonbeams mond mondnacht mondschein lune luna',
  estrela: 'estrela estrelas estrelinha star stars starlight stern sterne etoile etoiles stella stelle',
  noite: 'noite noites night nights evening nacht abend abendlied nuit soir notte serenade serenata nocturne noturno midnight',
  sol: 'sol sun sunshine sunrise morning morgen sonne soleil sole manha dawn aurora matin',
  mar: 'mar mares sea seas ocean onda ondas wave waves meer mer mare praia beach shore island ilha sailor sailors marinheiro marinheiros peixinhos',
  barco: 'barco barca barquinho navio canoa jangada boat boatman ship ships sail sails sailing schiff bateau gondola gondolier barcarola barcarolle fisherman',
  rio: 'rio rios river rivers riacho brook stream bach water waters agua aguas ruisseau fluss tejo danube',
  lago: 'lago lake loch lagoa',
  peixe: 'peixe peixes peixinho fish fishes trout forelle salmon herring',
  passaro: 'passaro passaros passarinho passarinhos aves bird birds birdie sabia bemtevi gaviao nightingale rouxinol lark cuckoo cuco swallow linnet blackbird robin wren thrush dove pomba pombinha andorinha beija-flor vogel voglein vogelein nachtigall oiseau rossignol eagle aguia hawk raven crow magpie',
  cisne: 'cisne cisnes swan swans schwan',
  pato: 'pato patos patinho duck ducks marreca goose geese ganso',
  galo: 'galo galinha galinhas cock rooster hen chicken pintinho',
  papagaio: 'papagaio periquito arara parrot',
  rosa: 'rosa rosas rose roses rosebud roslein roselein rosen',
  flor: 'flor flores flower flowers blume blumen blumlein fleur fleurs fiore fiori violet violets veilchen lily lilies lirio daisy primrose margarida cravo thistle heather blossom blossoms bloom jasmin jasmine lilac bouquet garland',
  jardim: 'jardim garden gardens garten jardin giardino',
  arvore: 'arvore arvores tree trees oak willow ash elm baum lindenbaum laranjeira pinheiro floresta forest wood woods greenwood wald foret bosque grove',
  outono: 'outono autumn herbst automne harvest colheita',
  primavera: 'primavera spring fruhling lenz printemps may maio mai',
  verao: 'verao summer sommer ete',
  inverno: 'inverno winter hiver neve snow snowy frost frosty frosty ice gelo schnee neige noel',
  chuva: 'chuva rain rainy storm tempest tempestade regen pluie thunder',
  montanha: 'montanha montanhas monte mountain mountains hill hills serra braes brae berg alpen highland highlands',
  campo: 'campo campos field fields meadow meadows farm fazenda plains prairie sertao plow ploughboy ploughman reaper reapers barley corn wheat',
  caminho: 'caminho estrada road way journey wanderer wandering traveller travellers viagem trail highway',
  ponte: 'ponte bridge brucke',
  trem: 'trem train railroad railway locomotive',
  cavalo: 'cavalo cavalos cavalinho horse horses pony mare colt foal rider reiter hunt hunting huntsman jager caca chase fox galope gallop',
  gato: 'gato gatinho cat cats kitty kitten pussy pussycat',
  cachorro: 'cachorro cachorrinho dog dogs hound hounds doggie',
  carneiro: 'carneiro carneirinho cordeiro ovelha lamb lambs sheep ewe ewes shepherd shepherds shepherdess pastor pastores pastorinha schafer schaferlied berger',
  boi: 'boi vaca cow cows bull calf ox cattle kine',
  borboleta: 'borboleta borboletinha butterfly butterflies papillon papillons schmetterling moth bee bees abelha',
  sapo: 'sapo sapinho frog froggy ra',
  rato: 'rato ratinho ratao mouse mice rat rats rabbit coelho hare',
  boneca: 'boneca doll dolls dolly toy toys brinquedo soldadinho',
  crianca: 'crianca criancas menino menina child children baby kind kinder bebe enfant',
  dormir: 'dorme dormir ninar nana lullaby sleep slumber wiegenlied schlaflied berceuse cradle sono',
  sonho: 'sonho sonhos dream dreams dreaming dreamer traum traume reve revons',
  amor: 'amor amores love lover lovers liebe liebes amour amours amore sweetheart namorada heart hearts coracao herz coeur kiss beijo darling',
  mulher: 'lady ladies girl maid maiden maids lass lassie lasses moca donzela madchen dame woman mulher queen rainha princess princesa bride noiva',
  rei: 'rei king kings prince principe duke konig roi',
  soldado: 'soldado soldados soldier soldiers marcha march marche marsch army battle guerra drum drummer tambor grenadier dragoon dragoons',
  bandeira: 'bandeira flag banner liberty yankee',
  danca: 'danca dancas dance dances dancing dancer tanz tanze valsa waltz walzer valse polka minueto minuet menuet menuetto gavotte gavota gavotta mazurka quadrille quadrilha ballet bal ball ballo cotillion galliard pavane pavan allemande sarabande courante bourree branle ronde rigaudon contradanca',
  festa: 'festa party merry carnaval carnival feast wedding casamento frolic',
  musica: 'musica music musik song sing singing cantar cancao canto harp harpa piper pipes pipe piping fiddle fiddler violin violino viola guitar guitarra violao bagpipe bagpipes flute flauta piano organ minstrel bard leiermann lyre musette',
  sino: 'sino sinos bell bells glocken cloches',
  anjo: 'anjo anjos angel angels engel ange anges',
  igreja: 'igreja church chapel capela kirche temple templo',
  ceu: 'ave maria aleluia hallelujah alleluia kyrie sanctus agnus magnificat requiem amen ceu heaven heavens heavenly sky himmel ciel cloud clouds nuvem glory gloria',
  luz: 'luz light lights lamp candle vela licht lumiere',
  fogo: 'fogo fire fogueira feuer flame flames balao',
  casa: 'casa casinha house home cottage cabin heim heimat maison',
  castelo: 'castelo castle palace palacio tower torre hall schloss chateau',
  cidade: 'cidade city town street rua streets paris london londres vienna wien lisboa dublin edinburgh',
  cafe: 'coffee tea cha cafe wine vinho whiskey whisky ale beer drink drinking punch',
  fruta: 'fruta laranja laranjas orange apple apples maca cherry cherries lemon limao banana abacaxi peach strawberry berry grapes uva',
  palmeira: 'palmeira palmeiras coqueiro coco palm bahia brasil brazil',
  circo: 'circo circus palhaco clown harlequin arlequim pierrot joker',
  moinho: 'moinho mill miller muller mullerin windmill',
  jogo: 'cards poker jogo game ace ases',
  ouro: 'ouro gold golden dourado silver prata',
  azul: 'azul blue blues bleu blau',
  vermelho: 'vermelho red scarlet rouge',
  adeus: 'adeus farewell goodbye adieu parting lebewohl abschied saudade despedida lonely sozinho',
}
const TAG = new Map(Object.entries(SUBJECTS).flatMap(([tag, words]) => words.split(' ').map((w) => [w, tag] as const)))

const byId = new Map(ART.map((a) => [a.id, a]))
const pools = new Map<string, Artwork[]>()
const poolOf = (key: string, make: () => Artwork[]): Artwork[] => {
  const known = pools.get(key)
  if (known) return known
  const made = make()
  pools.set(key, made)
  return made
}
const shelfOf = (shelf: Shelf) => poolOf(shelf, () => {
  const own = ART.filter((a) => a.shelves.includes(shelf))
  return own.length ? own : ART
})

/** Santo só na estante de hinos, e neve de Natal só no Natal. */
const free = (a: Artwork) => a.shelves.some((s) => s !== 'hinos' && s !== 'natal')

/** Obras com este assunto: primeiro na estante do estilo; com menos de três, também nas outras. O Natal não sai da neve. */
const about = (shelf: Shelf, tag: string) => poolOf(`${shelf}/${tag}`, () => {
  const own = shelfOf(shelf).filter((a) => a.about.includes(tag))
  if (own.length >= 3 || shelf === 'natal') return own
  return ART.filter((a) => a.about.includes(tag) && (free(a) || a.shelves.includes(shelf)))
})

/** FNV-1a com mistura final: ids parecidos caem longe um do outro. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return (h ^ (h >>> 15)) >>> 0
}

function choose(shelf: Shelf, title: string, key: string): Artwork {
  const n = hash(key)
  for (const word of plain(title).split(/[^\p{L}\p{N}]+/u)) {
    const tag = TAG.get(word)
    const list = tag && about(shelf, tag)
    // Com poucas obras do assunto, só parte das músicas vai para elas: a estante não pode virar uma capa só.
    if (list && list.length && (list.length > 2 || n % 3 < list.length)) return list[(n >>> 4) % list.length]!
  }
  const list = shelfOf(shelf)
  return list[n % list.length]!
}

/** A capa de uma música: sempre a mesma para o mesmo id. */
export function artOf({ id, title, style }: { id: string; title: string; author?: string | undefined; style: Style }): Artwork {
  return byId.get(HAND[id] ?? '') ?? choose(style, title, id)
}

/** A capa de uma música famosa que ainda não tem notas. */
const PICKED = new Map(FAMOUS.map(([title, , work]) => [plain(title), work]))
export const artOfKnown = (title: string, artist: string): Artwork => byId.get(PICKED.get(plain(title)) ?? '') ?? choose('moderna', title, `${title}\t${artist}`)
