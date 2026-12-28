/** Objetos de estúdio feitos em scripts/arte/blender/objetos: mesma luz, mesma lente, sombra de contato na própria imagem. */
export type PropName = 'breath' | 'drill' | 'lesson' | 'song' | 'read' | 'tap' | 'ear' | 'silent' | 'jam' | 'aquecer' | 'limpa' | 'musica' | 'silencio' | 'novo' | 'cantar' | 'colar' | 'arquivo' | 'lote' | 'foto' | 'microfone' | 'escrever' | 'favoritas' | 'minhas' | 'lembrete' | 'estojo' | 'trofeu' | 'banda' | 'improvisar' | 'laboratorio' | 'notas'

const FILES = import.meta.glob<string>('../assets/objetos/*.webp', { eager: true, import: 'default' })

const PIECE: Record<PropName, string> = {
  breath: 'catavento', drill: 'metronomo', lesson: 'caderno', song: 'vinil', read: 'estante', tap: 'tambor', ear: 'fones', silent: 'abajur', jam: 'microfone',
  aquecer: 'ampulheta', limpa: 'diapasao', musica: 'vinil', silencio: 'abajur', novo: 'blocos',
  cantar: 'microfone', colar: 'prancheta', arquivo: 'pasta', lote: 'lote', foto: 'camera', microfone: 'gramofone', escrever: 'lapis',
  favoritas: 'coracao', minhas: 'caixa', lembrete: 'sino', estojo: 'estojo', trofeu: 'trofeu', banda: 'pandeiro', improvisar: 'amplificador', laboratorio: 'medidor', notas: 'prancha',
}

/** Quanto da imagem sobra embaixo do objeto. Quem o apoia em uma prateleira desconta isso. */
const FOOT: Record<string, number> = { caderno: 0.203, caixa: 0.198, camera: 0.192, estojo: 0.137, lapis: 0.144, lote: 0.173, pasta: 0.153, tambor: 0.122, vinil: 0.162 }

/** `mini` serve até uns 90 px na tela. A medida é fixa no HTML, então a página não pula quando a imagem chega. */
export function Prop({ of, size = 'full' }: { of: PropName; size?: 'mini' | 'full' }) {
  const mini = size === 'mini'
  const side = mini ? 160 : 640
  return <img className="prop" style={{ '--foot': FOOT[PIECE[of]] ?? 0.1 } as React.CSSProperties} src={FILES[`../assets/objetos/${PIECE[of]}${mini ? '-mini' : ''}.webp`]} width={side} height={side} alt="" decoding="async" draggable={false} />
}
