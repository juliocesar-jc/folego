import { Icon } from '../components/Icon.tsx'
import { back } from '../router.ts'

type Credit = [what: string, who: string, href: string, terms: string]

/** Quem emprestou o quê. As licenças de atribuição exigem estes nomes: ao trocar um material, troque aqui também. */
const PARTS: [title: string, list: Credit[]][] = [
  ['Som', [
    ['Gaita, flauta, percussão, sinais e palmas', 'VCSL, Versilian Studios', 'https://github.com/sgossner/VCSL', 'CC0 1.0'],
    ['Escaleta', 'Melodica soundfont, de BAGEL, com cortes, afinação e volume ajustados', 'https://musical-artifacts.com/artifacts/3395', 'CC BY 3.0'],
    ['Violão', 'Spanish Classical Guitar, FreePats', 'https://freepats.zenvoid.org/Guitar/acoustic-guitar.html', 'CC0 1.0'],
    ['Contrabaixo', 'VSCO 2 Community Edition, Versilian Studios', 'https://github.com/sgossner/VSCO-2-CE', 'CC0 1.0'],
  ]],
  ['Músicas', [
    ['Partituras em domínio público', 'PDMX', 'https://zenodo.org/records/15571083', 'Domínio público ou CC0'],
    ['Canções de câmara', 'OpenScore Lieder', 'https://github.com/OpenScore/Lieder', 'CC0 1.0'],
    ['Hinos', 'Open Hymnal', 'http://openhymnal.org/', 'Domínio público'],
    ['Danças', 'Livros de melodias de John Chambers', 'http://trillian.mit.edu/~jc/music/book/', 'Melodias tradicionais'],
    ['Peças clássicas', 'Mutopia Project', 'https://www.mutopiaproject.org', 'Domínio público, CC0 ou CC BY, com o crédito na música'],
    ['Índice de músicas famosas', 'Wikidata e MusicBrainz', 'https://musicbrainz.org/doc/About/Data_License', 'CC0 1.0'],
  ]],
  ['Imagem', [
    ['Obras das capas', 'National Gallery of Art, The Met, Cleveland Museum of Art, Wikimedia Commons e outros acervos', 'https://commons.wikimedia.org', 'Domínio público ou licença aberta, com a ficha na página de cada música'],
    ['Mãos em 3D', 'WebXR Input Profiles', 'https://github.com/immersive-web/webxr-input-profiles', 'MIT'],
    ['Luz de estúdio', 'Poly Haven', 'https://polyhaven.com', 'CC0 1.0'],
    ['Ícones', 'Phosphor Icons', 'https://phosphoricons.com', 'MIT'],
    ['Letra', 'Mona Sans, GitHub', 'https://github.com/github/mona-sans', 'SIL OFL 1.1'],
  ]],
]

export function Credits() {
  return (
    <main className="credits">
      <header className="page-head"><button className="round" aria-label="Voltar" onClick={back}><Icon name="back" /></button><div><h1>Créditos</h1><p>O Fôlego toca com o que muita gente deixou aberto.</p></div></header>
      {PARTS.map(([title, list]) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul>{list.map(([what, who, href, terms]) => <li key={what}><span>{what}</span><a href={href} target="_blank" rel="noreferrer">{who}</a><small>{terms}</small></li>)}</ul>
        </section>
      ))}
    </main>
  )
}
