import { INSTRUMENTS, type InstrumentId } from '../music/instrument.ts'

/** Sites que não permitem trazer o conteúdo para dentro do app: só abrimos a busca neles. */
export function outsideLinks(query: string, inst: InstrumentId, title = query): { name: string; url: string }[] {
  const q = encodeURIComponent(query)
  const t = encodeURIComponent(title)
  const what = { gaita: 'tablatura gaita diatônica', flauta: 'partitura flauta doce soprano', escaleta: 'partitura escaleta' }[inst]
  return [
    { name: 'Google', url: `https://www.google.com/search?q=${q}+${encodeURIComponent(what)}` },
    ...(inst === 'gaita' ? [{ name: 'HarpTabs', url: `https://www.google.com/search?q=site%3Aharptabs.com+${t}` }] : []),
    { name: 'MuseScore', url: `https://musescore.com/sheetmusic?text=${q}` },
    { name: 'Songsterr', url: `https://www.songsterr.com/?pattern=${q}` },
    { name: 'Musicnotes', url: `https://www.musicnotes.com/search/go?w=${q}` },
    { name: 'The Session', url: `https://thesession.org/tunes/search?q=${t}` },
    { name: 'Musica Brasilis', url: `https://www.google.com/search?q=site%3Amusicabrasilis.org.br+${t}` },
    { name: 'IMSLP', url: `https://imslp.org/index.php?search=${t}` },
    { name: 'YouTube', url: `https://www.youtube.com/results?search_query=${q}+${encodeURIComponent(INSTRUMENTS[inst].name.toLowerCase())}` },
  ]
}

/** Onde ouvir a gravação original quando o vídeo da página não basta. */
export const hearLink = (query: string) => `https://open.spotify.com/search/${encodeURIComponent(query)}`
