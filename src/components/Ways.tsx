import { go } from '../router.ts'
import { Icon, type IconName } from './Icon.tsx'

const WAYS: { how: string; name: string; text: string; icon: IconName; ink: string }[] = [
  { how: 'cantar', name: 'Cantar ou assobiar', text: 'Eu acho as notas e mostro o instrumento tocando.', icon: 'mic', ink: 'jam' },
  { how: 'colar', name: 'Colar tablatura', text: 'Copie de um site e cole aqui.', icon: 'paste', ink: 'drill' },
  { how: 'arquivo', name: 'Abrir arquivo', text: 'MIDI, MusicXML, ABC ou áudio.', icon: 'file', ink: 'lesson' },
  { how: 'foto', name: 'Fotografar partitura', text: 'De um método ou folha impressa.', icon: 'camera', ink: 'ear' },
  { how: 'microfone', name: 'Tirar de ouvido', text: 'Você toca, eu anoto as notas.', icon: 'ear', ink: 'read' },
  { how: 'escrever', name: 'Escrever nota por nota', text: 'Com o instrumento desenhado na tela.', icon: 'edit', ink: 'silent' },
]

/** Os caminhos para trazer uma música. `about` é título e artista, já prontos para o endereço. */
export function Ways({ about }: { about?: string }) {
  return (
    <ul className="ways">
      {WAYS.map((w) => (
        <li key={w.how}>
          <button className={`of-${w.ink}`} onClick={() => go(about ? `adicionar/${w.how}/${about}` : `adicionar/${w.how}`)}>
            <Icon name={w.icon} /><span><strong>{w.name}</strong><small>{w.text}</small></span>
          </button>
        </li>
      ))}
    </ul>
  )
}
