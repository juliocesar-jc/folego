/** Sem acentos e em minúsculas, para comparar buscas. */
export const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
