import { Back } from '../components/Back.tsx'
import type { ReactNode } from 'react'
import { MEGABYTES } from '../coach/understand.ts'
import { useAccount } from '../store/account.tsx'

/** Ao mudar o sentido destes textos, mude também TERMS_VERSION em shared/account.ts: todos leem e aceitam de novo. */
const UPDATED = '29 de dezembro de 2026'

function TextPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="page text-page">
      <header className="page-head"><Back /><div><h1>{title}</h1><p className="hint">Atualizado em {UPDATED}</p></div></header>
      {children}
    </main>
  )
}

/** Quem responde pelos dados. O nome é escolhido por quem publica o app. */
function Who() {
  const { info } = useAccount()
  const by = info?.ready ? info.by : null
  return <>{by ? <><strong>{by}</strong> publica o Fôlego e responde pelos dados.</> : <>Quem publica este app responde pelos dados.</>} O canal para qualquer pedido é a página <a href="#/contato">Fale com quem cuida do app</a>, com ou sem conta.</>
}

export function Privacy() {
  return (
    <TextPage title="Privacidade">
      <p>O Fôlego funciona inteiro sem conta. Nesse caso, o seu progresso fica no seu aparelho. Se você ligar os lembretes, o servidor guarda só o que eles precisam. Se algo quebrar, o app conta o defeito, sem dizer de quem é o aparelho. Os dois casos estão descritos abaixo. Não há anúncios, venda de dados nem medição de uso.</p>
      <p><Who /></p>
      <h2>O que nunca sai do aparelho</h2>
      <ul>
        <li>O som do microfone. As notas são reconhecidas no próprio aparelho.</li>
        <li>As gravações que você decide guardar.</li>
        <li>As fotos de partitura. A leitura acontece no aparelho, e a foto não é guardada.</li>
        <li>O que você pergunta ao coach. A busca nas lições e a IA rodam no aparelho.</li>
      </ul>
      <h2>O que a conta guarda, e por quê</h2>
      <ul>
        <li><strong>Nome e e-mail da conta Google</strong>, e o número que o Google dá a ela, para saber quem é você. A foto e as chaves de acesso do Google não são guardadas.</li>
        <li><strong>Resultados dos treinos, tempo praticado, diário, ajustes, treinos montados e músicas que você adicionou</strong>, para o progresso aparecer em todos os seus aparelhos.</li>
        <li><strong>A sessão</strong>, para você continuar conectado por até 60 dias sem uso.</li>
        <li><strong>A versão dos textos que você aceitou e quando</strong>, como prova do aceite.</li>
      </ul>
      <p>Tudo isso é usado para entregar o que você pediu ao criar a conta: a base legal é a execução do contrato, que são os Termos de uso. Os dados ficam enquanto a conta existir. Quem entra e não aceita os Termos tem o nome e o e-mail apagados em até oito dias. Os convites guardam só um código embaralhado e o prazo.</p>
      <p>O diário é um campo livre. Evite escrever nele informações de saúde ou de outras pessoas.</p>
      <h2>Amigos e mensagens</h2>
      <p>Só existem se você criar um perfil. O servidor guarda o apelido, a lista de amigos, pedidos e bloqueios, quantos treinos você fez na semana, a sua meta, os aplausos e as conquistas dos últimos 90 dias. Só os amigos que você aceitou veem isso, e dá para esconder a semana, a meta e as conquistas ou apagar o perfil quando quiser. Quem recebe um pedido seu vê o seu apelido. Nome, e-mail, músicas adicionadas e erros não aparecem.</p>
      <p>As mensagens ficam no servidor por até um ano, sem criptografia de ponta a ponta: no app, só vocês dois leem, mas quem administra o banco de dados conseguiria abrir. Isso só pode acontecer para cumprir uma ordem da Justiça. Apagar uma mensagem, desfazer a amizade ou bloquear remove dos dois lados.</p>
      <p>Uma denúncia leva a quem cuida do app o apelido, o motivo e, se for sobre a conversa, as últimas 30 mensagens entre vocês. Ela fica guardada até ser analisada, no máximo um ano, mesmo que alguém apague a conta. Junto vai um código embaralhado do e-mail da pessoa denunciada. Se o perfil dela é fechado, esse código fica por dois anos, para ela não abrir outro em seguida. A base legal é o legítimo interesse de proteger quem usa.</p>
      <h2>Lembretes e avisos</h2>
      <p>Não precisam de conta. Dependem da sua autorização, que é a base legal, e param quando você desligar. O servidor guarda um endereço de aviso do aparelho, o horário, o fuso, a duração do treino, a meta e os dias escolhidos, os dias treinados nas duas últimas semanas, as pausas, a técnica em foco e quando foi o último aviso. Se você ligar o aviso de mensagem, o aparelho fica ligado à sua conta. O aviso passa pelo serviço de notificações do seu navegador, com o conteúdo cifrado. Ao desligar os lembretes, tudo isso é apagado; sem internet, some na próxima vez que o app abrir conectado. Eles são do aparelho: apagar a conta não os desliga. No aviso de mensagem, aparece só quem escreveu.</p>
      <h2>Recados que você manda</h2>
      <p>O recado e o e-mail de resposta servem só para tratar do assunto. Saem do servidor quando ele se resolve ou em até um ano. A resposta vai do e-mail de quem cuida do app, e a conversa fica lá pelo tempo necessário para provar o atendimento. A base legal é cumprir a lei e responder a você.</p>
      <p>Para conter abusos, os recados, os lembretes, os avisos de defeito e a busca de vídeos guardam por até dois dias um código do seu endereço de internet, embaralhado com uma chave secreta. O endereço em si não é gravado.</p>
      <h2>Quando algo quebra</h2>
      <p>O app avisa o servidor sozinho, para o defeito ser corrigido. Vão o nome da tela, a mensagem técnica do erro e o lugar no código. Não vão a sua conta, o seu nome, a música, o que você escreveu nem o som. Defeitos iguais são somados, sem dizer de quem vieram, e saem 30 dias depois da última vez. A base legal é o legítimo interesse de manter o app funcionando.</p>
      <h2>IA do coach</h2>
      <p>É opcional. Ao ligar, o aparelho baixa {MEGABYTES} MB do próprio Fôlego. Ela só compara a sua pergunta com as lições, dentro do aparelho: não escreve respostas, não aprende com você, não toma decisões sobre você e não envia nada.</p>
      <h2>Outros serviços</h2>
      <ul>
        <li><strong>Cloudflare</strong> hospeda o app e o banco de dados, e recebe o endereço de internet de quem acessa.</li>
        <li><strong>Google</strong> confirma a sua identidade, se você entrar com a conta dele.</li>
        <li><strong>YouTube</strong>: o app usa os serviços de API do YouTube. Nada é pedido a ele até você tocar no play, colar um link ou procurar um vídeo. A partir daí, valem os <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">termos do YouTube</a> e a <a href="https://www.google.com/policies/privacy" target="_blank" rel="noreferrer">política de privacidade do Google</a>. Se você procurar um vídeo pelo app, o nome da música passa pelo servidor do Fôlego, sem dizer quem perguntou, e a resposta fica guardada por até 30 dias. O player pode usar a memória do navegador e reconhecer o seu aparelho, pelas regras do Google.</li>
        <li><strong>MusicBrainz</strong>, uma enciclopédia musical aberta, recebe o texto da busca e o seu endereço de internet, só se você tocar em “Buscar ao vivo”.</li>
      </ul>
      <p>Esses serviços têm servidores em vários países, então os dados podem ser processados fora do Brasil. Isso acontece porque é necessário para entregar o que você pediu, como a lei permite. Fora eles, seus dados não são passados a ninguém, a não ser por ordem da Justiça. Os links para outros sites abrem fora do app e seguem as regras deles.</p>
      <h2>Cookies e memória do aparelho</h2>
      <p>O app usa só o necessário para funcionar: a memória do navegador, para o progresso e os ajustes, e cookies de login: um para a sessão, um passageiro durante a entrada e um que guarda o convite por um dia. O Fôlego não usa cookie de publicidade nem de rastreamento.</p>
      <h2>Crianças e adolescentes</h2>
      <p>A conta, os amigos e as mensagens são só para maiores de 18 anos. Sem conta, qualquer pessoa pode usar as lições, as músicas e os treinos, e o progresso dela fica no aparelho. Os lembretes são a única exceção e ficam desligados até alguém ligar. Se você souber de uma conta de menor de idade, <a href="#/contato/protecao">avise</a>: ela será apagada.</p>
      <h2>Seus direitos</h2>
      <p>A Lei Geral de Proteção de Dados garante estes, e você não paga nada por eles:</p>
      <ul>
        <li><strong>Confirmar, ver e levar</strong>: em Ajustes, use “Baixar o que está na conta” ou “Baixar cópia”.</li>
        <li><strong>Corrigir</strong>: mude os ajustes, as músicas, o apelido e os treinos no próprio app. O nome e o e-mail vêm do Google: para corrigir, mande um recado.</li>
        <li><strong>Apagar</strong>: “Apagar a conta” remove na hora os treinos, as músicas, o perfil, as mensagens e o seu nome e e-mail. Ficam só o que está em denúncias, perfis fechados e recados, pelos prazos acima, e os lembretes do aparelho. Cópias de segurança do banco, da hospedagem ou de quem cuida do app, podem durar até 30 dias. Se uma delas precisar voltar depois de um acidente, algo que você apagou nesse período pode reaparecer. Quem cuida do app avisa por e-mail quem tem conta, e você apaga de novo ou manda um recado.</li>
        <li><strong>Voltar atrás</strong>: desligue os lembretes ou saia da conta quando quiser. O que foi feito antes continua válido.</li>
        <li><strong>Bloquear ou tornar anônimo</strong> o que for desnecessário ou estiver fora da lei, e <strong>saber com quem</strong> seus dados foram compartilhados: mande um recado.</li>
        <li><strong>Perguntar, se opor ou pedir explicação</strong>: <a href="#/contato/dados">mande um recado</a>. A resposta chega em até 15 dias.</li>
      </ul>
      <p>Se a resposta não resolver, você pode reclamar à <a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">Autoridade Nacional de Proteção de Dados</a>.</p>
      <h2>Segurança</h2>
      <p>A conexão é cifrada, a conta não tem senha para vazar e cada pessoa só alcança os próprios dados. Nenhum sistema é infalível: se houver um incidente com risco para você, você e a Autoridade serão avisados.</p>
      <h2>Mudanças</h2>
      <p>Se algo importante mudar aqui, o app pede que você leia e aceite de novo antes de continuar usando a conta.</p>
    </TextPage>
  )
}

export function Terms() {
  const { info } = useAccount()
  const open = info?.ready ? info.open : false
  return (
    <TextPage title="Termos de uso">
      <h2>O que é o Fôlego</h2>
      <p>Um app gratuito para aprender gaita, flauta doce e escaleta. Você pode usar sem conta. {open ? 'Qualquer pessoa com 18 anos ou mais pode criar uma conta, enquanto houver vagas.' : 'Por enquanto, contas novas precisam de um convite.'} Ao criar a conta, você aceita estes termos.</p>
      <h2>A sua conta</h2>
      <ul>
        <li>É pessoal e só para maiores de 18 anos.</li>
        <li>Você pode apagá-la quando quiser, em Ajustes.</li>
        <li>Se o serviço for encerrado, haverá um aviso no app com pelo menos 30 dias para você baixar seus dados. O que está no aparelho continua nele.</li>
      </ul>
      <h2>Amigos e mensagens</h2>
      <p>Use um apelido que não ofenda nem imite outra pessoa. Não é permitido ameaçar, humilhar, discriminar, assediar, enviar conteúdo sexual, enganar ou mandar propaganda. Você pode bloquear e denunciar pela tela de Amigos. Se a pessoa já desfez a amizade, <a href="#/contato/abuso">mande um recado</a> com o apelido dela.</p>
      <p>Quem cuida do app analisa as denúncias e pode fechar o perfil de amigos de quem descumprir isto. A pessoa vê o motivo ao abrir Amigos e pode <a href="#/contato/outro">pedir a revisão</a>. Casos graves, principalmente contra crianças e adolescentes, são levados às autoridades.</p>
      <h2>Músicas do catálogo</h2>
      <p>As músicas que vêm no app são tradicionais, de autores em domínio público ou com licença aberta, com a origem indicada em cada uma. A busca também mostra nome, artista e ano de músicas protegidas, mas as notas delas não vêm no app. Os vídeos são tocados pelo player do YouTube e pertencem a quem os publicou. Ao usá-los, você também aceita os <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">termos do YouTube</a>.</p>
      <h2>Músicas que você adiciona</h2>
      <ul>
        <li>Adicione só o que você pode usar: obras suas, em domínio público, com licença ou obtidas legalmente para o seu estudo.</li>
        <li>Elas ficam restritas à sua conta. O app não as mostra, compartilha nem publica para ninguém.</li>
        <li>Você continua dono do que é seu e só autoriza o app a guardar e tocar para você.</li>
      </ul>
      <h2>Se uma obra sua estiver aqui sem permissão</h2>
      <p><a href="#/contato/direitos">Mande um recado</a> dizendo qual é a obra, onde ela aparece e qual é a sua relação com ela. O material é retirado enquanto o caso é analisado, e você recebe uma resposta por e-mail.</p>
      <h2>Saúde</h2>
      <p>O app não substitui um professor nem orientação médica. Pare se sentir dor, tontura, formigamento ou falta de ar. Quem tem problema respiratório ou cardíaco deve conversar com um profissional de saúde antes de começar.</p>
      <h2>Avaliação e IA</h2>
      <p>O app ouve pelo microfone e pode errar, principalmente com ruído. A IA do coach escolhe qual lição mostrar e também pode errar; o texto da resposta é sempre o da lição. Use as notas e sugestões como guia para treinar.</p>
      <h2>O que esperar do serviço</h2>
      <p>O Fôlego é gratuito e mantido com cuidado, mas pode ficar fora do ar ou ter defeitos. Baixe uma cópia do progresso de vez em quando. Nada aqui diminui os direitos que a lei dá a você como consumidor.</p>
      <p>Não tente acessar dados de outras pessoas, burlar limites nem sobrecarregar o serviço. Contas que fizerem isso podem ser encerradas.</p>
      <h2>Mudanças e lei</h2>
      <p>Se estes termos mudarem de forma importante, o app pede um novo aceite. Vale a lei brasileira, e você pode recorrer à Justiça da cidade onde mora.</p>
      <p>Dúvidas: <a href="#/contato">fale com quem cuida do app</a>. Veja também a <a href="#/privacidade">Privacidade</a> e os <a href="#/creditos">créditos</a>.</p>
    </TextPage>
  )
}
