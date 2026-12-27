import { go } from '../router.ts'
import { Prop, type PropName } from './Prop.tsx'

const WAYS: { how: PropName; name: string; text: string }[] = [
  { how: 'cantar', name: 'Cantar ou assobiar', text: 'Eu acho as notas e mostro o instrumento tocando.' },
  { how: 'colar', name: 'Colar tablatura', text: 'Copie de um site e cole aqui.' },
  { how: 'arquivo', name: 'Abrir arquivo', text: 'MIDI, MusicXML, ABC ou áudio.' },
  { how: 'lote', name: 'Vários de uma vez', text: 'Uma pasta ou um .zip com quantas músicas quiser.' },
  { how: 'foto', name: 'Fotografar partitura', text: 'De um método ou folha impressa.' },
  { how: 'microfone', name: 'Tirar de ouvido', text: 'Você toca, eu anoto as notas.' },
  { how: 'escrever', name: 'Escrever nota por nota', text: 'Com o instrumento desenhado na tela.' },
]

/** Os caminhos para trazer uma música. `about` é título e artista, já prontos para o endereço. */
export function Ways({ about }: { about?: string }) {
  // Na página de uma música, cantar já é o passo principal, e o caminho das coleções não serve.
  const ways = WAYS.filter((w) => !about || w.how !== 'lote' && w.how !== 'cantar')
  return (
    <ul className="ways">
      {ways.map((w) => (
        <li key={w.how}>
          <button onClick={() => go(about ? `adicionar/${w.how}/${about}` : `adicionar/${w.how}`)}>
            <Prop of={w.how} size="full" /><span><strong>{w.name}</strong><small>{w.text}</small></span>
          </button>
        </li>
      ))}
    </ul>
  )
}
