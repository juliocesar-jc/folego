import type { ReactNode } from 'react'
import { Icon } from '../components/Icon.tsx'
import { back } from '../router.ts'

const UPDATED = '26 de dezembro de 2026'

function TextPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="page text-page">
      <header className="page-head"><button className="round" aria-label="Voltar" onClick={back}><Icon name="back" /></button><div><h1>{title}</h1><p className="hint">Atualizado em {UPDATED}</p></div></header>
      {children}
    </main>
  )
}

export function Privacy() {
  return (
    <TextPage title="Privacidade">
      <p>O Fôlego funciona sem conta. Nesse caso, tudo fica no seu aparelho.</p>
      <h2>O que nunca sai do aparelho</h2>
      <ul>
        <li>O som do microfone. As notas são reconhecidas no próprio aparelho.</li>
        <li>As gravações que você decide guardar.</li>
        <li>As fotos de partitura. A leitura acontece no aparelho, e a foto não é guardada.</li>
      </ul>
      <h2>O que a conta guarda</h2>
      <ul>
        <li>Nome e e-mail da conta Google, para saber quem é você. A foto e as chaves de acesso do Google não são guardadas.</li>
        <li>Resultados dos treinos, tempo praticado, anotações do diário, ajustes e treinos montados.</li>
        <li>Músicas que você adicionou. Só a sua conta tem acesso a elas dentro do app.</li>
        <li>Um registro da sessão, para você continuar conectado por até 60 dias sem uso.</li>
      </ul>
      <p>Esses dados servem só para o app funcionar. Não há anúncios, venda de dados nem medição de uso.</p>
      <h2>Amigos</h2>
      <p>Só existe se você criar um perfil. O servidor guarda o apelido, a lista de amigos, pedidos e bloqueios, quantos treinos você fez na semana, a sua meta, os aplausos e as conquistas dos últimos 90 dias: músicas do catálogo aprendidas, metas cumpridas e níveis. Só os amigos que você aceitou veem isso, e dá para esconder ou apagar quando quiser. Nome, e-mail, músicas importadas e erros não aparecem. Quem cuida do app vê o apelido e o motivo de uma denúncia.</p>
      <p>As mensagens entre amigos ficam no servidor por até um ano, sem criptografia de ponta a ponta: no app, só vocês dois leem, mas quem administra o banco de dados conseguiria abrir. Apagar uma mensagem, desfazer a amizade ou bloquear remove dos dois lados. Se você ligar o aviso de mensagem, o servidor liga este aparelho à sua conta, e o aviso diz só quem escreveu.</p>
      <h2>Busca de músicas</h2>
      <p>O índice de músicas fica no aparelho. Se você tocar em “Buscar ao vivo”, o texto da busca vai para o MusicBrainz, uma enciclopédia musical aberta, que também recebe o seu endereço de internet. Os links para outros sites abrem fora do app e seguem as regras deles.</p>
      <h2>Vídeos</h2>
      <p>Os vídeos ficam no YouTube, e o app usa os serviços de API do YouTube. Nada é pedido a ele até você tocar no play ou colar um link, quando o app busca o título do vídeo. A partir daí, valem os <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">termos do YouTube</a> e a <a href="https://www.google.com/policies/privacy" target="_blank" rel="noreferrer">política de privacidade do Google</a>. Se você procurar um vídeo pelo app, o nome da música passa pelo servidor do Fôlego e vai para o YouTube, sem dizer quem perguntou.</p>
      <h2>Lembretes</h2>
      <p>Se você ligar os lembretes, o servidor guarda um endereço de aviso do aparelho, o horário, o fuso, os dias treinados nas duas últimas semanas, as pausas e a técnica em foco. O aviso passa pelo serviço de notificações do seu navegador, com o conteúdo cifrado. Ao desligar, tudo isso é apagado.</p>
      <h2>Coach com IA</h2>
      <p>Fica desligado até você ligar. Cada pedido envia à Anthropic, empresa que oferece a IA, o que você escreveu, seu nível, as técnicas, as medidas do Laboratório, da leitura e de Improvisar, os erros frequentes, os dias treinados, a meta da semana, os minutos por dia e as músicas do catálogo que você toca, junto com trechos das lições do app. Áudio, nome, e-mail, diário e músicas adicionadas não vão. A Anthropic guarda os pedidos por 30 dias.</p>
      <h2>Quem processa os dados</h2>
      <p>A Cloudflare hospeda o app e o banco de dados. O Google confirma a sua identidade no login. A Anthropic responde aos pedidos do coach com IA. Essas empresas podem processar dados fora do Brasil.</p>
      <h2>Seus direitos</h2>
      <ul>
        <li>Ver e levar seus dados: em Ajustes, use “Baixar o que está na conta” ou “Baixar cópia”.</li>
        <li>Corrigir: mude os ajustes, as músicas e os treinos no próprio app.</li>
        <li>Apagar: “Apagar a conta” remove tudo do banco na hora, inclusive o perfil de amigos. Cópias de segurança automáticas da hospedagem podem durar até 30 dias.</li>
        <li>Parar: desligue os lembretes, a IA ou saia da conta quando quiser.</li>
      </ul>
      <p>Para outras dúvidas sobre os seus dados, fale com quem convidou você para o app.</p>
    </TextPage>
  )
}

export function Terms() {
  return (
    <TextPage title="Termos de uso">
      <h2>O que é o Fôlego</h2>
      <p>Um app gratuito para aprender gaita, flauta doce e escaleta. O acesso à conta é por convite, pessoal e pode mudar ou acabar. Se isso acontecer, seus dados continuam no aparelho e você pode baixá-los antes.</p>
      <h2>Músicas do catálogo</h2>
      <p>As músicas que vêm no app são tradicionais ou de autores em domínio público, com a origem indicada em cada uma. Se encontrar um erro, avise para que ela seja corrigida ou retirada.</p>
      <h2>Músicas que você adiciona</h2>
      <ul>
        <li>Adicione só o que você pode usar: obras suas, em domínio público, com licença ou obtidas legalmente para o seu estudo.</li>
        <li>Elas ficam restritas à sua conta. O app não as mostra, compartilha nem publica para ninguém.</li>
        <li>Se um titular de direitos pedir a retirada de uma música, ela pode ser apagada do servidor.</li>
      </ul>
      <h2>Músicas do índice</h2>
      <p>A busca mostra nome, artista e ano de músicas do mundo todo, inclusive protegidas. As notas dessas músicas não vêm no app: quem traz é você, para o seu estudo, seguindo o item acima.</p>
      <h2>Amigos</h2>
      <p>Use um apelido que não ofenda nem imite outra pessoa, e trate bem quem conversa com você. Você pode bloquear e denunciar, e um perfil denunciado pode ser fechado.</p>
      <h2>Saúde</h2>
      <p>O app não substitui um professor nem orientação médica. Pare se sentir dor, tontura, formigamento ou falta de ar. Quem tem problema respiratório ou cardíaco deve conversar com um profissional de saúde antes de começar.</p>
      <h2>Avaliação e IA</h2>
      <p>O app ouve pelo microfone e pode errar, principalmente com ruído. As respostas da IA também podem ter erros. Use as notas e sugestões como guia para treinar.</p>
      <h2>Seu lado</h2>
      <p>Não tente acessar dados de outras pessoas nem sobrecarregar o serviço. Contas que fizerem isso podem ser encerradas.</p>
    </TextPage>
  )
}
