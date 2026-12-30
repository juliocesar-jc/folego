import { Component, useState, type ReactNode } from 'react'
import { report } from '../errors.ts'
import { downloadCopy } from '../store/copy.ts'
import './crash.css'

/** O que aparece no lugar da tela que quebrou. Não usa nada do resto do app, que pode ser justo o que falhou. */
function Notice({ home }: { home: boolean }) {
  const [copy, setCopy] = useState('')
  const save = () => downloadCopy().then(() => setCopy('Cópia baixada.'), () => setCopy('Não consegui ler os seus dados agora. Eles não foram apagados: recarregue e tente de novo.'))
  const start = () => {
    location.hash = '#/'
    location.reload()
  }
  return (
    <div className="crash" role="alert">
      <h1>Esta tela parou</h1>
      <p>Algo deu errado aqui. O seu progresso continua guardado neste aparelho.</p>
      <div className="actions">
        <button className="primary" onClick={() => location.reload()}>Recarregar</button>
        {!home && <button className="quiet" onClick={start}>Voltar ao início</button>}
        <button className="quiet" onClick={() => void save()}>Baixar cópia dos dados</button>
      </div>
      <p className="hint" role="status">{copy}</p>
    </div>
  )
}

interface Props {
  /** O endereço da tela. Ao mudar, ela ganha uma nova chance. */
  at: string
  /** Ocupa a janela toda, sem o menu em volta. */
  full?: boolean
  children: ReactNode
}

/** Segura o erro de uma tela: sem isto, qualquer falha deixa o app inteiro em branco. */
export class Guard extends Component<Props, { failed: boolean; at: string }> {
  override state = { failed: false, at: this.props.at }
  static getDerivedStateFromError = () => ({ failed: true })
  static getDerivedStateFromProps = (props: Props, state: { at: string }) => (props.at === state.at ? null : { at: props.at, failed: false })
  override componentDidCatch(e: unknown) {
    report(e)
  }
  override render() {
    if (!this.state.failed) return this.props.children
    const notice = <Notice home={this.props.at === ''} />
    return this.props.full ? <main className="page">{notice}</main> : notice
  }
}
