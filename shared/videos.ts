/** Um vídeo achado pela busca do servidor. */
export interface FoundVideo {
  id: string
  title: string
  channel: string
  channelId: string
}

export type VideoWant = 'original' | 'gaita' | 'flauta' | 'escaleta'
export const WANTS: VideoWant[] = ['original', 'gaita', 'flauta', 'escaleta']

/** `off`: sem chave no servidor. `limit`: acabou a cota do dia. */
export type VideoAnswer = { videos: FoundVideo[] } | { problem: 'off' | 'limit' | 'busy' }
