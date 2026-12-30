/** Muda quando Privacidade ou Termos mudam de sentido: todos leem e aceitam de novo. */
export const TERMS_VERSION = '2026-12-29b'

export type AccountInfo =
  /** Publicado sem as chaves do login: o app funciona só no aparelho. */
  | { ready: false }
  | {
      ready: true
      /** Qualquer pessoa pode criar conta, ou só com convite. */
      open: boolean
      /** Quem responde pelos dados, como aparece em Privacidade. null até quem publica informar. */
      by: string | null
      person: {
        id: string
        name: string
        email: string
        owner: boolean
        /** Já confirmou a idade e aceitou a versão atual dos textos. */
        agreed: boolean
      } | null
      /** Só para o dono: recados que chegaram pelo formulário de contato. */
      letters: number
    }
