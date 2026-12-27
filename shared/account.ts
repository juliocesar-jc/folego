export type AccountInfo =
  /** Publicado sem as chaves do login: o app funciona só no aparelho. */
  | { ready: false }
  | {
      ready: true
      person: { id: string; name: string; email: string; owner: boolean } | null
      /** Só para o dono, quando a chave da IA existe. Em dólares. */
      ai: { spent: number; cap: number } | null
    }
