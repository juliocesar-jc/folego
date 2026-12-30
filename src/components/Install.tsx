import { useState } from 'react'
import { install, putOff, useInstall, useInviting } from '../install.ts'
import { Icon } from './Icon.tsx'
import { Prop } from './Prop.tsx'
import { Sheet } from './Sheet.tsx'

/** Instala de uma vez, ou mostra onde fica no iPhone e nos outros navegadores. */
export function InstallButton({ primary = false }: { primary?: boolean }) {
  const how = useInstall()
  const [open, setOpen] = useState(false)
  if (how === 'done') return null
  return (
    <>
      <button className={primary ? 'primary' : 'quiet'} onClick={() => (how === 'ask' ? void install() : setOpen(true))}>
        {how === 'ask' ? 'Instalar o app' : 'Ver como instalar'}
      </button>
      {open && (
        <Sheet title={how === 'iphone' ? 'Instalar no iPhone ou iPad' : 'Instalar por este navegador'} onClose={() => setOpen(false)}>
          <ol className="install-steps">
            {(how === 'iphone' ? [
              <>Toque em Compartilhar, o quadrado com uma seta para cima <Icon name="share" />.</>,
              <>Role a lista e escolha <strong>Adicionar à Tela de Início</strong>.</>,
              <>Confirme em <strong>Adicionar</strong> e abra o Fôlego pelo ícone novo.</>,
            ] : [
              <>Abra o menu do navegador.</>,
              <>Escolha <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</>,
              <>Não achou? No Chrome, a opção costuma aparecer.</>,
            ]).map((step, i) => <li key={i}><span>{step}</span></li>)}
          </ol>
          {how === 'iphone' && <p className="hint">Entre com a sua conta ou restaure uma cópia no app instalado: ele pode começar sem o progresso do navegador.</p>}
          <div className="actions"><button className="primary" autoFocus onClick={() => setOpen(false)}>Entendi</button></div>
        </Sheet>
      )}
    </>
  )
}

/** Convite em Hoje, para quem já treinou pelo menos um dia no navegador do celular. */
export function InstallCard() {
  if (!useInviting()) return null
  return (
    <section className="card tint install-card">
      <Prop of="estojo" size="mini" />
      <div>
        <h2>Fôlego na tela inicial</h2>
        <p>Abre em tela cheia, funciona sem internet e recebe os lembretes.</p>
        <div className="actions"><InstallButton primary /><button className="quiet" onClick={putOff}>Agora não</button></div>
      </div>
    </section>
  )
}
