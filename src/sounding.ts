let current: (() => void) | null = null

/**
 * Um som de cada vez: quem vai soar avisa aqui, e o que soava antes para. `stop` é quem identifica cada som,
 * então precisa ser sempre a mesma função. Devolve como sair da vez, para quem terminou não calar ninguém depois.
 */
export function takeTurn(stop: () => void): () => void {
  const before = current
  current = stop
  if (before && before !== stop) before()
  return () => { if (current === stop) current = null }
}
