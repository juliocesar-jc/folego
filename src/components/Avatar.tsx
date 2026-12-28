/** Inicial do apelido, com uma cor que não muda. */
export function Avatar({ nick }: { nick: string }) {
  const tone = [...nick].reduce((n, c) => n + c.codePointAt(0)!, 0) % 5
  return <span className={`avatar tone-${tone}`} aria-hidden="true">{[...nick][0]!.toUpperCase()}</span>
}
