/** Sem acentos e em minúsculas, para comparar buscas. */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Palavras de um texto guardado. Com apóstrofo valem as duas formas: "carolan" e "ocarolan" acham "O'Carolan". */
export const indexed = (s: string) => {
  const joined = words(s)
  const split = plain(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  return joined === split ? joined : `${joined} ${split}`
}

/** Texto para a busca. O apóstrofo some em vez de virar espaço: "dont" acha "Don't". */
export const words = (s: string) => plain(s).replace(/(?<=\p{L})['’‘`´](?=\p{L})/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
