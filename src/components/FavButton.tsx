import { useState } from 'react'
import { cue } from '../audio/cues.ts'
import { useFavorites, type Fav } from '../store/favorites.ts'
import { Icon } from './Icon.tsx'
import { Tip } from './Tip.tsx'

/** Coração de favoritar. Com `wide`, vem com o texto ao lado. */
export function FavButton({ song, wide = false }: { song: Fav; wide?: boolean }) {
  const { has, toggle } = useFavorites()
  // A comemoração é só para quem acabou de tocar, não para toda favorita que aparece na lista.
  const [fresh, setFresh] = useState(false)
  const on = has(song)
  const label = on ? `Tirar ${song.title} das favoritas` : `Pôr ${song.title} nas favoritas`
  const button = (
    <button
      className={`${wide ? 'quiet' : 'round'} fav`} data-fresh={fresh && on} aria-pressed={wide ? undefined : on} data-on={on} aria-label={wide ? undefined : label}
      onClick={() => { setFresh(!on); toggle(song); if (!on) void cue('gosto') }}
    >
      <span className="fav-heart" aria-hidden="true"><Icon name="heart" fill={on} /></span>
      {wide && (on ? 'Nas favoritas' : 'Favoritar')}
    </button>
  )
  return wide ? button : <Tip text={on ? 'Tirar das favoritas' : 'Favoritar'}>{button}</Tip>
}
