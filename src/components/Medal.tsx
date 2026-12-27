import type { Badge } from '../coach/badges.ts'

const FILES = import.meta.glob<string>('../assets/medalhas/*.webp', { eager: true, import: 'default' })

/** Medalha esmaltada de cada selo. Antes de ganhar, a mesma peça em ardósia, sem cor. */
export function Medal({ of, got }: { of: Badge['id']; got: boolean }) {
  return <img className="medal" src={FILES[`../assets/medalhas/${of}${got ? '' : '-off'}.webp`]} width={320} height={320} alt="" decoding="async" draggable={false} />
}
