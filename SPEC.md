# Fôlego: especificação

> Status: **aprovada em 24/12/2026**. Etapa 0 testada com as 7 gaitas. Etapas 1 a 8 construídas, **em teste com você**. Faltam as configurações da seção 11.

Um coach que ensina gaita, flauta doce e escaleta do zero ao avançado. Ele ouve você tocar, monta o treino do dia, mostra a evolução e lembra você de treinar.

## 1. Decisões do grill me

| Tema | Decisão |
|---|---|
| Público | Você primeiro; estrutura pronta para receber outras pessoas depois |
| Plataforma | App web instalável (PWA), com foco em celular Android |
| Microfone | Reconhece uma nota por vez e confere acordes nas lições de gaita e escaleta |
| Biblioteca | Híbrida: acervo aberto tocável, índice com músicas do mundo todo, importação e links externos |
| Gaita | 7 diatônicas de 10 furos: C, D, E, F, G, A e Bb |
| Flauta | Yamaha soprano, digitação **germânica** |
| Escaleta | 32 teclas (suposição; ajustável para 37) |
| Nível inicial | Do zero |
| Rotina | 15 minutos, 5 vezes por semana |
| Ordem | **Gaita primeiro**, depois flauta e escaleta |
| Repertório | Brasileira, blues/folk/rock, clássica/celta, filmes/games/pop |
| Motivação | Meta semanal flexível; perder um dia não zera nada |
| Papel da IA | Opcional, por cima de uma trilha fixa que funciona sem ela |
| Objetivo em 3 meses | Tocar cerca de cinco músicas inteiras na gaita |
| Primeiras músicas | Famosas na gaita e clássicas simples |
| Tocar junto | Primeiro espera a nota certa; depois corre no ritmo |
| Lições | Texto curto, desenho animado e som, tudo offline; vídeo externo como apoio |
| Nome das notas | Dó, Ré, Mi com a cifra ao lado: Sol (G) |
| Ambiente | Silencioso, com fone; às vezes é preciso tocar baixo |
| Conta | Login com Google e vários aparelhos desde a primeira versão |
| Gravações | Opcionais e só no aparelho; o áudio nunca vai para o servidor |
| Músicas importadas | Sincronizadas na sua conta, visíveis só para você |
| Custo | Zero de hospedagem; IA paga por uso, desligada até você ativar e com limite mensal |
| Visual | Uma galeria à noite: uma sala escura para cada instrumento (vinho, petróleo e azul-noite), capas com pinturas de museu e instrumentos em 3D sob um foco de luz (refeito em 27/12/2026, para ficar mais sóbrio, divertido e marcante) |
| Horário | Noite, entre 19h e 21h |
| Rigor | Cresce com o nível |
| Autonomia | O coach propõe o treino e você ajusta |
| Teoria | Em doses curtas, quando uma música precisa |
| No fone | Guia que some aos poucos: melodia, metrônomo, acompanhamento |
| Pausas | Retomada leve, sem perder nada |
| Pontuação | De 0 a 100 e até três estrelas por música; você compete só com o seu recorde |
| Depois da novidade | Uma música como meta a cada ciclo de duas ou três semanas |
| Quando travar | Você escolhe: repetir, facilitar ou pular |
| Controle | Botões grandes ou soprar o furo indicado |
| Primeira vez | Tocar logo e configurar depois |
| Semana | Segunda a sexta, com o fim de semana para repor |
| Tablatura da gaita | Padrão da internet (`6` soprar, `-6` aspirar) com uma gaita 3D |
| Posição do celular | Deitado, apoiado na mesa, sem precisar tocar na tela |
| Tom do coach | Direto e gentil: o que houve e o que tentar |
| Flauta e escaleta | Entram nos treinos depois das cinco músicas na gaita |
| Montar treinos | Modelos prontos, escolha de foco e edição bloco por bloco |
| Adicionar músicas | Arquivo, tablatura colada, foto de partitura, microfone e editor |
| IA | Pequena, grátis e dentro do navegador: escolhe a lição certa, não escreve respostas. Decidido em 29/12/2026, no lugar do Claude pago |
| Amigos | Meta da semana em grupo, conquistas e aplausos e mensagens entre amigos; sem ranking |
| Construção | Etapas 1b a 5 feitas em sequência, a seu pedido; você testa o conjunto |
| Nome | Fôlego (disponibilidade como marca ainda não verificada) |

### O que aprendemos com o mercado

Comparação feita por resenhas e páginas das lojas, sem testar os apps. As páginas das lojas são escritas pelos próprios desenvolvedores.

| O que se vê hoje | O que o Fôlego faz |
|---|---|
| [tonestro](https://apps.apple.com/us/app/id1447013514) e [HarpMaster](https://apps.apple.com/app/id6760230580) já mostram na hora a nota ou o furo tocado | Trata isso como o mínimo esperado, não como diferencial |
| Resenha critica o [Simply Piano](https://americansongwriter.com/simply-piano-review/) por não deixar pular o básico | Cada lição tem um "já sei isso", com um teste curto |
| No [Simply Piano](https://www.musicradar.com/reviews/simply-piano-review), o acompanhamento não pode ser desligado | Guia, metrônomo e acompanhamento podem ser desligados |
| A empolgação cai quando a novidade passa | Ciclos com uma música como meta |
| Nesta busca não apareceu um app que junte gaita, flauta doce e escaleta | Uma melodia serve para gaita, flauta e escaleta, com repertório brasileiro e em português |

## 2. Como funciona um dia de treino

**Na primeira vez,** você calibra o microfone e já toca as primeiras notas de uma melodia conhecida. Horário, lembretes e conta aparecem depois, quando forem necessários.

**Nos outros dias:**

1. O lembrete chega no horário escolhido, só se você ainda não treinou.
2. O app abre direto no treino do dia, já montado para 15 minutos:

| Bloco | Tempo | Conteúdo |
|---|---|---|
| Aquecimento | 2 min | Respiração e notas longas |
| Revisão | 3 min | O que você errou ou está prestes a esquecer |
| Técnica | 5 min | A habilidade nova da trilha |
| Música | 4 min | Um trecho de uma música do seu nível |
| Fechamento | 1 min | Resultado e o que vem no próximo treino |

3. Cada música passa por três modos:
   - **Aprender:** a tablatura espera você acertar a nota.
   - **Ritmo lento:** corre no tempo, em andamento reduzido.
   - **Tocar:** andamento normal, do começo ao fim.

   Nos modos com ritmo, cada nota fica marcada como certa, errada ou fora do tempo.

**Ciclos:** a cada duas ou três semanas, uma música é a meta. O ciclo termina com você tocando a música inteira e, se quiser, gravando no aparelho para comparar depois.

**Pontuação:** cada execução nos modos com ritmo vale de 0 a 100, usando o que conta para o seu nível. Valores iniciais: uma estrela a partir de 60, duas de 80 e três de 95. O app mostra o seu recorde e quanto falta para superá-lo. Treinar pouco nunca tira pontos.

**Sem soltar a gaita:** as escolhas aparecem em botões grandes, cada um com um furo indicado. Você toca na tela ou sopra o furo. Sem resposta, o app repete o exercício.

**No fone:** no modo Aprender, você ouve a melodia de exemplo. No Ritmo lento, só o metrônomo. No Tocar, um acompanhamento simples gerado a partir dos acordes da música. Se a música não tiver acordes, como em algumas importações, fica o metrônomo.

**Treino silencioso:** para quando não dá para fazer barulho. Traz respiração, leitura de tablatura, ritmo por toque na tela e escuta no fone. Conta para a meta semanal, mas não para o avanço de técnica. Depois das 22h (horário ajustável), o app o sugere primeiro.

**Tela de treino:** na horizontal, com tablatura grande, fundo na cor da sala do instrumento e poucos elementos. Laranja é soprar, azul é aspirar, e a flauta e a escaleta usam uma cor só para as notas. Como a gaita ocupa as mãos, os exercícios avançam sozinhos, com contagem antes de começar.

**Gaita 3D:** mostra o furo aceso e o ar entrando ou saindo.
- Nas lições e no modo Aprender, fica grande e pode ser girada.
- Nos modos com ritmo, encolhe e dá espaço à tablatura.
- Se o celular não der conta, um desenho simples assume. O reconhecimento das notas tem prioridade sobre o 3D.
- O modelo será próprio, sem a marca Fender.

Metrônomo e acompanhamento tocam no fone para não atrapalhar o microfone.

**Personalização:** o treino sempre vem pronto, e trocar um bloco ou a música leva um toque. Para criar o seu, há três caminhos que levam ao mesmo editor:

1. **Modelo pronto:** iniciar ou duplicar, como "aquecimento rápido" ou "dia de blues".
2. **Foco:** escolher uma técnica ou música e o tempo (5 a 45 min); o app monta os blocos.
3. **Bloco por bloco:** definir exercícios, duração, andamento e repetições.

Dá para salvar os treinos e abrir lições adiante, com um aviso do que falta treinar antes.

### Regras do coach (sem IA)

Valores iniciais, a calibrar com o seu uso:

- **Avaliar:** o rigor cresce com o nível.

  | Níveis | O que conta |
  |---|---|
  | 0 e 1 | Acertar a nota; o tempo é mostrado, mas não reprova |
  | 2 e 3 | Nota e ritmo; nota limpa e afinação dos bends aparecem como dica |
  | 4 e 5 | Nota, ritmo, limpeza e afinação |

- **Técnicas que o microfone não confere,** como postura e posição da língua: checklist curto, somado aos sinais do som, como nota fraca ou dois furos juntos.
- **Atraso do aparelho:** celular e fone Bluetooth atrasam o som, cada um de um jeito. Se todas as entradas chegam com o mesmo atraso, o app entende que é o aparelho, desconta e guarda para a próxima música. Entradas desencontradas continuam valendo como erro de ritmo.
- **Corrigir:** dizer o que houve e o que tentar. Exemplo: "O furo 5 soou junto com o 4. Feche um pouco mais os lábios."
- **Avançar:** 85% de acerto, no que conta para o nível, em dois dias diferentes.
- **Quando travar:** após duas tentativas seguidas abaixo de 60%, o app pergunta se você quer repetir, facilitar (mais lento e só o trecho difícil) ou pular. O que for pulado volta em outro dia.
- **Revisar:** cada habilidade volta em intervalos crescentes, que encurtam quando você erra, e a revisão mistura habilidades diferentes. A [pesquisa com músicos](https://pmc.ncbi.nlm.nih.gov/articles/PMC4989027/) sobre isso ainda é limitada, então vamos ajustar pelo seu resultado.
- **Retomar:** após 7 dias sem treinar, o primeiro treino é mais curto e só revisa o que você já sabia.
- **Descansar:** o app lembra de fazer pausas e nunca incentiva a tocar com tontura ou dor.

## 3. Trilhas

A trilha é guiada por repertório: cada técnica aparece quando uma música precisa dela, e cada nível termina com uma música tocada por inteiro.

### Gaita (primeira a ser construída, na gaita em C)

| Nível | Habilidades |
|---|---|
| 0. Primeiros sons | Segurar, respirar pelo diafragma, soprar e aspirar, ler a tablatura |
| 1. Nota limpa | Um furo por vez, escala de Dó nos furos 4 a 7, primeiras melodias |
| 2. Fluência | Ritmo, saltos, articulação com a língua, vibrato de mão, outros tons |
| 3. Blues | Segunda posição, bends aspirados, blues de 12 compassos |
| 4. Expressão | Precisão dos bends, vibrato de garganta, tongue blocking, oitavas |
| 5. Avançado | Bends soprados, terceira posição, improviso, introdução a overblows |

**Meta dos primeiros três meses,** em ordem provável de dificuldade:

1. When the Saints Go Marching In
2. Ode à Alegria (Beethoven)
3. Oh! Susanna (Stephen Foster)
4. Largo da Sinfonia do Novo Mundo (Dvořák), tema simplificado
5. Amazing Grace

São melodias tradicionais ou de autores mortos há mais de 70 anos. A versão de cada uma será transcrita para o app e conferida.

**Famosas e protegidas,** como "Piano Man", "Love Me Do", "Heart of Gold" e "Blowin' in the Wind", não podem vir no app com as notas. A busca acha essas músicas, mostra onde procurar a tablatura e traz para a sua biblioteca o que você colar, fotografar ou importar. O app indica o nível necessário para cada uma.

### Flauta doce

Sopro e postura → notas da mão esquerda (Si, Lá, Sol) → mão direita → articulação → registro agudo → alterações → ornamentos e repertório.

A digitação germânica atende bem ao começo. Em peças com muitos sustenidos e bemóis ela fica limitada, e o app avisará quando valer a pena considerar uma flauta barroca.

### Escaleta

Sopro e posição da mão → cinco notas → passagem do polegar → escalas → dinâmica com o sopro → acordes → duas vozes e improviso. O microfone confere os acordes e diz qual nota faltou ou sobrou.

## 4. Biblioteca

As músicas são guardadas como **notas**, não como tablatura pronta. A partir da mesma melodia, o app gera:

- **Gaita:** furos no padrão da internet (`4` soprar, `-4` aspirar), a gaita 3D e a indicação de qual das 7 gaitas usar.
- **Flauta:** desenho dos furos cobertos.
- **Escaleta:** teclas destacadas.
- **Partitura:** sempre opcional, introduzida aos poucos.

Se uma melodia não couber no instrumento, o app tenta mudar o tom ou a oitava e avisa quando não houver solução.

### Encontrar e adicionar músicas

- **Descobrir:** o app destaca o que você já consegue tocar e o que exige só uma técnica nova, com filtros de estilo e instrumento.
- **Não está no catálogo:** a busca segue por um índice de 74.717 músicas do mundo todo, com nome, artista e ano. Cada uma abre uma página com os sites onde procurar e as formas de trazer a tablatura. Se ainda faltar, dá para buscar ao vivo no MusicBrainz.
- **Adicionar para uso próprio:**
  - Arquivo MIDI, MusicXML ou ABC, um por vez ou em lote: vários arquivos, uma pasta ou um .zip.
  - Tablatura colada em texto. Como ela não traz o ritmo, você marca batendo na tela.
  - Foto de partitura impressa, lida no próprio aparelho.
  - Tocando no microfone, com correção depois no editor.
  - Editor nota por nota, com a gaita desenhada.

### Fontes verificadas

| Fonte | Uso no app | Motivo |
|---|---|---|
| [PDMX](https://zenodo.org/records/15571083) | **Tocável no app, após conferência** | Rotulado como domínio público ou CC0, mas o rótulo tem erros; dar crédito |
| Arquivos seus (MIDI, MusicXML, ABC) | **Tocável no app** | Privados e sincronizados na sua conta; nunca entram no catálogo |
| [The Session](https://thesession.org) | Só link | A [licença dos dados](https://github.com/adactio/TheSession-data/blob/main/LICENSE.md) proíbe o uso em aplicações ligadas a LLMs, e o app terá IA |
| [HarpTabs](https://www.harptabs.com) | Só link | O site bloqueia robôs na busca e na API |
| [Musica Brasilis](https://musicabrasilis.org.br) | Só link | O site bloqueia robôs na pasta de arquivos |
| [OpenScore Lieder](https://github.com/OpenScore/Lieder) | **Tocável no app** | CC0; entra a linha da voz |
| [Open Hymnal](http://openhymnal.org/) | **Tocável no app** | Hinos em domínio público |
| [Livros transcritos por John Chambers](http://trillian.mit.edu/~jc/music/book/) | **Tocável no app** | Livros impressos entre 1651 e 1882 |
| [Wikidata](https://www.wikidata.org) | **Índice da busca** | Dados em CC0: nome, artista, autor e ano, sem notas |
| [MusicBrainz](https://musicbrainz.org) | Busca ao vivo, só quando você pede | Enciclopédia aberta de gravações |
| [YouTube](https://www.youtube.com) | Vídeo incorporado, só depois do seu clique | O vídeo continua no YouTube; o app guarda só o endereço, o título e o canal |
| Songsterr, MuseScore, IMSLP e outros | Só link | Termos a conferir antes de qualquer integração |

A busca é única: primeiro o que toca no app, depois os atalhos que abrem a pesquisa em cada site externo. O app não copia o conteúdo desses sites.

**Tamanho do acervo aberto** (medido no índice do PDMX, sem abrir as partituras):

| Filtro | Músicas |
|---|---|
| Sem conflito de licença | 222.856 |
| Arquivos válidos e sem repetição | 77.321 |
| Uma única faixa | 42.411 |
| Curtas e com poucas notas por compasso | 20.091 |
| Dessas, marcadas como clássica / folk | 3.552 / 2.084 |
| Dessas, com termos brasileiros no título, autor ou etiquetas | 17, várias por engano |

**O acervo não pode ser importado em massa só pelo rótulo.** Entre as músicas rotuladas como livres aparecem títulos como "Can't Help Falling In Love", "Só Danço Samba" e uma de Sam Smith, que são protegidas. Por isso:

- Quem decide é o autor, não o rótulo: só entra obra de quem morreu até 1955, com a data conferida no Wikidata.
- "Tradicional" só vale com prova: o título aparece em um livro antigo ou a partitura cita a fonte.
- O resultado são 15 mil melodias de seis fontes abertas. O passo a passo está em [scripts/acervo/LEIA.md](scripts/acervo/LEIA.md).
- **O repertório brasileiro será transcrito para o app**, a partir de cantigas tradicionais e de autores já em domínio público, porque o acervo quase não tem esse material.

**Direitos autorais:** no Brasil, a regra geral é de 70 anos após a morte do autor. Chiquinha Gonzaga e Ernesto Nazareth já estão livres; "Asa Branca" e a maior parte de filmes, games e pop não estão, e entram por importação sua ou link.

**Por que o catálogo não traz as notas das protegidas:** aceitar as condições vale para o seu uso, mas não substitui a autorização dos autores. Distribuir essas melodias no app e em um repositório público seria publicar a obra de outra pessoa. O índice resolve a parte de achar qualquer música, e a tablatura entra só na sua biblioteca.

**Leitura de foto:** partitura impressa, em clave de sol e com uma voz. Em 25 músicas de teste, cada uma com dois tipos de impressão, a altura e a duração saíram certas em 96% a 98% das notas em imagem limpa e em 93% a 95% em fotos simuladas. Com imagem em baixa resolução, caiu para 88% a 95%. Ainda não foi testada com foto de celular de verdade. Quiálteras e ligaduras longas são os erros mais comuns, e tudo passa pelo editor antes de salvar.

**Importações na sua conta:** o servidor guardará cópias de arquivos que podem ser protegidos. Enquanto só você usa, eles ficam privados e podem ser apagados a qualquer momento. Essa regra precisa ser revista antes de abrir o app para outras pessoas.

## 5. Progresso e lembretes

A tela abre com um resumo das quatro visões, e cada uma leva aos detalhes:

- **Calendário:** dias treinados, meta da semana e tempo total. O padrão é de segunda a sexta. O fim de semana serve para repor, e um treino a mais é bônus.
- **Gráficos de precisão:** notas certas, afinação e ritmo ao longo das semanas.
- **Mapa de técnicas:** dominadas, em treino e a revisar.
- **Repertório:** músicas aprendidas e gravações opcionais, guardadas só no aparelho, para comparar o antes e o depois.
- **Lembretes:** no máximo um por dia, nenhum depois do treino feito ou da meta cumprida. No fim de semana, só se faltar treino para a meta. O horário inicial é 19h, com uma segunda chance às 21h só se você pedir para adiar. Se você ignorar vários, o app sugere outro horário.
- **Outros avisos:** resumo da semana e meta em risco, que substitui o lembrete daquele dia. Conquistas aparecem no app após o treino, sem notificação.
- **Pausa:** você pode avisar uma viagem ou doença. Os lembretes param, e a semana não conta como meta perdida.

## 6. Coach com IA

"Pergunte ao coach" sempre responde com o trecho da lição que trata da dúvida, com botões para a lição e para a ferramenta certa. Há dois jeitos de achar a lição, e eles se somam:

| Jeito | Como funciona |
|---|---|
| Palavras | Vale para todos, sem baixar nada. Conhece sinônimos e o jeito como as pessoas perguntam |
| IA no aparelho, opcional | Baixa cerca de 47 MB, uma vez. Entende a pergunta pelo sentido, mesmo sem palavra em comum com a lição |

- **Por que não uma IA que conversa:** testei quatro modelos que rodam no navegador. Os de 450 MB a 1,1 GB inventaram técnica. O de 2,8 GB distorceu cerca de 4 de 11 respostas e não escolheu lições melhor que a busca por palavras. Ensinar errado é pior que não conversar.
- **O que foi escolhido:** o Multilingual E5 Small, reduzido ao português. Ele não escreve nada, então não inventa: a resposta é sempre o texto da lição.
- **Medida, em 102 perguntas que não serviram para ajustar:** a lição certa veio em primeiro em 39 antes desta mudança, 55 só com as palavras novas e 69 com a IA. Entre as três primeiras: 55, 72 e 84. Em 48 perguntas sem lição, respondeu mesmo assim a 10, 10 e 12. As perguntas foram escritas por outra IA, não por alunos.
- **Privacidade:** o que se digita não sai do aparelho.
- **O que saiu:** comentário semanal, treino e melodia escritos por IA. O resumo da semana, os treinos por foco e as frases de Improvisar continuam, feitos por regras.
- **Saúde:** dor, tontura ou falta de ar não viram conselho técnico; o coach orienta parar e procurar um profissional.

## 7. Arquitetura

| Parte | Escolha | Motivo |
|---|---|---|
| Interface | React, TypeScript e Vite | O app é interativo e quase todo local |
| Instalação e offline | vite-plugin-pwa | Treino funciona sem internet |
| Dados no aparelho | IndexedDB (Dexie), com exportação | Treina offline e sincroniza quando a internet volta |
| Reconhecimento de nota | Análise de harmônicos própria | Som de gaita real raramente é puro; o detector da pitchy desistia com ruído ou com o furo vizinho vazando |
| Partitura | abcjs | Mais leve, e só carrega quando a partitura é aberta |
| Gaita 3D | Three.js com React Three Fiber | Roda no navegador, sem instalar nada |
| Sons e metrônomo | Web Audio | Precisão de tempo |
| Servidor | Hono em Cloudflare Workers | O [plano gratuito](https://developers.cloudflare.com/workers/platform/limits/) inclui 100 mil requisições por dia e 5 tarefas agendadas |
| Banco | Cloudflare D1, com SQL direto | Até 5 GB no plano gratuito; são poucas consultas |
| Login | Better Auth com Google | Sem senhas para guardar; também poupa o limite de 10 ms de CPU por requisição |
| Envio de lembretes | Implementação própria do padrão Web Push | O pacote web-push tradicional não é adequado ao Workers |
| IA | Multilingual E5 Small em ONNX Runtime Web, em um worker | Grátis, sem servidor, funciona offline e não inventa texto |
| Testes | Vitest e Playwright | Regras musicais e fluxos principais |

- **Lembretes precisam de servidor:** o navegador ainda não tem uma forma lançada de agendar notificações locais. Uma tarefa agendada verifica quem ainda não treinou e envia.
- **Sincronização:** cada treino é um registro novo, então dois aparelhos nunca apagam o treino um do outro. Nas configurações, vale a mudança mais recente.
- **O que o servidor guarda:** nome e e-mail da conta Google, progresso, configurações, músicas importadas e inscrição para lembretes. Você pode exportar e apagar tudo.
- **Privacidade:** o áudio é analisado no aparelho e nunca é enviado.
- **Novos instrumentos:** cada um é um módulo com extensão, tablatura, digitação e trilha.

## 8. Etapas

Uma etapa só está aprovada depois do seu teste com os instrumentos.

| Etapa | Entrega | Pronta quando |
|---|---|---|
| 0. Prova do microfone | Tela que mostra a nota e o furo tocados | Reconhece corretamente pelo menos 95% das notas limpas nas suas 7 gaitas, no seu celular |
| 1. Gaita treinável | Níveis 0 e 1, três modos de música com pontuação, gaita 3D, treino diário e silencioso, modelos prontos e foco, progresso e lembretes | Você completa uma semana de treinos só com o app |
| 1b. Conta | Login com Google e sincronização, logo após o treino funcionar | Um treino feito offline no celular aparece no computador |
| 2. Biblioteca | Busca, catálogo conferido (meta inicial: 100 músicas, 30 brasileiras), importação de arquivos, tablatura colada, editor, treino bloco por bloco, links e níveis 2 e 3 da gaita | Uma música importada vira tablatura tocável |
| 3. Flauta e escaleta | As duas trilhas, do início ao intermediário | A mesma música toca nos três instrumentos |
| 4. Avançado e IA | Níveis finais, coach com IA e transcrição pelo microfone | O app continua completo com a IA desligada |
| 5. Outras pessoas | Convites, termos, LGPD e revisão da regra de importações | Um convidado usa sem a sua ajuda |
| 6. Além da primeira versão | Acordes pelo microfone, foto de partitura, índice de músicas e amigos | Você traz uma música famosa e toca, e um amigo aparece na sua turma |
| 7. Acervo e visual | 13 mil músicas, guia em 3D para todas, 159 lições, favoritas, cantar para trazer uma música e novo visual | Você abre qualquer música e vê o instrumento tocando |
| 8. Galeria | Visual novo em todas as telas, vídeos do YouTube, capas de museu, roteiros, lista de favoritas e importação em lote | Você abre o app e tem vontade de tocar |
| 9 a 12. Som, estudo, companhia e base | Som gravado, mapa da música, andamento que sobe, afinador, duetos, recital, trilhas por tema e testes automáticos | Você sabe, sem ler, qual compasso estudar, e reconhece o instrumento de olhos fechados |

**Resultado da etapa 0 (24/12/2026):** 140 de 140 notas reconhecidas, 20 em cada gaita, sem nenhuma marcada como erro do app. Em 119 delas, a primeira nota ouvida já era a pedida; nas outras 21, o app ouviu antes um furo vizinho, dois furos juntos ou uma nota dobrada. Falta confirmar no celular, se o teste foi feito no computador.

**O que isso ensina para a etapa 1:** os furos 1 e 2 aspirados saíram dobrados (graves demais) em cinco gaitas. Aspirar sem dobrar a nota entra cedo na trilha, junto com acertar um furo por vez.

**O que a etapa 1 entrega (24/12/2026):**

- 9 lições dos níveis 0 e 1, e 9 músicas livres de direitos, entre elas as cinco da meta.
- Aprender, Ritmo lento e Tocar, com pontuação, estrelas, recorde e gravação opcional.
- Treino do dia de 5 a 45 minutos, treino silencioso, três modelos prontos e escolha de foco.
- Progresso com calendário, precisão, técnicas e repertório, mais uma cópia dos dados em arquivo até a conta existir.
- Lembretes e uso sem internet. Os lembretes só funcionam depois de publicar.

**O que as etapas 1b a 5 entregam (24/12/2026):** a pedido seu, foram construídas em sequência, e a configuração ficou para o fim.

- **Conta (1b):** login com Google, sincronização offline, baixar e apagar tudo. Aparece só depois de configurar as chaves.
- **Biblioteca (2):** catálogo conferido, busca, filtros, músicas ao seu alcance, links externos, importação, tablatura colada, editor e treino bloco por bloco.
- **Flauta e escaleta (3):** trilhas do início ao avançado. O mesmo catálogo toca nos três instrumentos.
- **Avançado e IA (4):** níveis 2 a 5 da gaita, tocar livre sobre bases, transcrição pelo microfone e coach com IA. Só a sua conta usa a IA, porque a cobrança vai para você.
- **Outras pessoas (5):** convite por link, para uma pessoa e por 14 dias, páginas de privacidade e termos.

**Regra das músicas importadas, revista:** cada pessoa só vê as suas, não há compartilhamento, e os termos pedem que se adicione só o que se pode usar. O servidor ainda guarda cópias. Se isso incomodar ao convidar outras pessoas, a alternativa é deixar de sincronizar músicas.

**Revisão feita sem você (24/12/2026):**

- Flauta e escaleta reconhecidas em 100% das notas simuladas, em cinco tipos de sala, inclusive com ruído forte. Em cinco gravações reais de flauta doce, as notas bateram com um segundo método de medição em 95% a 100% do tempo.
- O atraso do aparelho deixou de contar como erro de ritmo. Com 0,3 s de atraso, uma execução certa valia 58 pontos; agora vale 100.
- Três falhas de sincronização corrigidas antes de chegar a uma conta de verdade.
- Telas principais conferidas com o axe nas regras WCAG 2.2 AA, sem falhas.

**O que a etapa 6 entrega (26/12/2026):** o que estava fora da primeira versão, menos lojas e pagamentos.

- **Acordes:** o microfone confere duas ou três notas juntas. Em salas simuladas comuns, reconheceu o acorde certo e a nota que faltou em 100% dos casos; nota vizinha sobrando, em 80% a 100%. Com ruído forte, o acerto do acorde cai para 58% a 100%.
- **Foto de partitura** e **índice de músicas**, descritos na seção 4.
- **Amigos:** apelido, link de amizade com pedido, meta da turma, conquistas e aplausos. Dá para esconder, bloquear, denunciar e apagar. As mensagens vieram na etapa 15. Não há ranking, e músicas importadas nunca aparecem. Só funciona com a conta configurada.
- **Código público:** [github.com/juliocesar-jc/folego](https://github.com/juliocesar-jc/folego).

**O que a etapa 7 entrega (27/12/2026):** mais música, mais lição e um visual à altura.

- **Acervo:** 15.099 melodias livres, além das 100 do catálogo conferido. Um teste confere uma por uma: todas cabem inteiras na gaita, na flauta (germânica e barroca) e na escaleta (32 e 37 teclas), então todas abrem em "Ver tocando".
- **Ver tocando:** instrumentos modelados no Blender, mãos articuladas que fazem a digitação, ar entrando e saindo, velocidade, repetição de trecho e acompanhamento.
- **Músicas protegidas:** as notas não vêm no app. Você canta, cola, abre, fotografa, toca ou escreve, e o instrumento mostra.
- **Cantar para trazer uma música:** com voz sintética, de 97% a 99% das notas certas em condições boas e de 89% a 97% com eco, ruído ou desafinação. Na única gravação de pessoa cantando que deu para conferir, 81%, e ela ajudou a regular o reconhecimento. Por isso a tela sempre pede para ouvir e deixa corrigir. Faixa com banda ou coro é recusada.
- **Trilha:** 159 lições, 69 de gaita, 46 de flauta e 44 de escaleta.
- **Favoritas:** qualquer música, inclusive as famosas que ainda não têm notas no app.
- **Uso:** o treino interrompido continua do mesmo bloco, a capa toca sem abrir a música e a troca de abas leva menos de 0,1 s, sem tela vazia (medido na versão final, neste computador).
- **Sem internet:** as fotos ficam guardadas na instalação, e cada modelo 3D, na primeira vez que aparece.

**O que a etapa 8 entrega (27/12/2026):** o visual de galeria à noite, descrito em [DESIGN.md](DESIGN.md).

- **Salas:** cada instrumento tem uma cor de parede, e cada música aberta pinta o app com a cor da própria capa. Trocar de instrumento abre a sala nova a partir do toque.
- **Capas:** 337 obras de museu em domínio público ou com licença aberta, com a ficha na página da música.
- **Vídeos:** 5.338 gravações originais e 396 vídeos de gente tocando no instrumento (233 de gaita, 103 de flauta e 60 de escaleta), dentro da página da música. Cada endereço foi conferido pelo título e pelo canal, sem assistir a todos. Nada é pedido ao YouTube antes do clique.
- **Descobrir:** caixa de discos, 18 roteiros, coleções e 28 famosas com a gravação original.
- **Favoritas:** viraram lista de reprodução, com "Ouvir todas" e "Misturar".
- **Trazer muitas de uma vez:** uma pasta ou um .zip vira uma lista para conferir e guardar.
- **Peças em 3D:** 14 medalhas esmaltadas e um objeto para cada tipo de bloco, treino e forma de trazer música.
- **Troca de abas:** a tela nova aparece em até 0,04 s, sem quadro vazio (medido na versão final, neste computador).

**Conferido com som sintético e serviços simulados. Falta conferir de verdade:** os três instrumentos reais nos modos novos, o atraso do som e a gaita 3D no seu celular, o lembrete no Android, o login do Google e as respostas da IA.

**O que as etapas 9 a 12 entregam (28/12/2026):** o que o handoff listava como fraqueza ou próximo passo.

- **Som (9):** gaita, flauta, escaleta, violão e percussão gravados de verdade, com licença livre, no lugar do som sintetizado. Todos soam na mesma sala. A banda muda de levada conforme o estilo da música, e o volume dela se ajusta em "Ver tocando". Cada acerto, estrela, recorde e medalha tem um som próprio, e dá para desligar em Ajustes.
- **Estudar (10):**
  - Mapa da música: cada compasso enche conforme a sua precisão. Dá para treinar só o mais difícil.
  - Subida de andamento: seis degraus. Sobe com 85 ou mais e desce depois de duas passadas ruins.
  - Antes e depois: duas gravações na mesma linha do tempo, trocando sem parar.
  - Afinador, nota longa e metrônomo, abertos em Hoje.
- **Tocar com alguém (11):** dueto, trio e cânone, com o app nas outras vozes e fone obrigatório. No recital, a luz apaga, a música vai inteira, e no fim há a gravação e um cartaz para guardar.
- **Trilhas:** 283 lições (103 de gaita, 93 de flauta e 87 de escaleta). São 178 na trilha principal e o restante em 15 trilhas por tema, cinco por instrumento, inclusive leitura de partitura.
- **Repertório:** as músicas brasileiras foram de 54 para 254. Quase todas as novas foram transcritas de três livros em domínio público: *Cantigas das Creanças e do Povo* (Alexina de Magalhães Pinto, 1911), *Canções Populares do Brazil* (Júlia de Brito Mendes, 1911) e *Ensaio sobre a Música Brasileira* (Mário de Andrade, 1928). *Brejeiro*, de Nazareth, vem de uma edição de 1914. Cada uma mostra livro e página. O acervo tem 15.299 melodias, e os roteiros foram de 18 para 41.
- **Vídeos:** 136 de flauta e 81 de escaleta, conferidos por título e canal.
- **Medalhas:** 18, com recital, dueto, trilha por tema e 25 lições.
- **Mãos em 3D:** na flauta, cada furo aberto ou fechado aparece. Na escaleta, a tecla acende por inteiro com o nome da nota. Os modelos têm três níveis de qualidade, e a cena só desenha quando algo muda.
- **Partitura e nomes das notas:** seguem o tom da música, como Fá♯ em Ré maior. Em alguns tons, a partitura não abria; agora um teste confere as doze notas nos doze tons.
- **Base (12):** a cada envio, o GitHub confere tipos, código e telas, compara 12 telas com a foto aprovada e abre o app no motor do Safari.
- **Canto, medido com 40 vozes reais:** o app concorda com as notas de músicos treinados em 65% a 70%. Dois músicos concordam entre si em 71%. O reconhecimento ficou como estava, porque nenhum ajuste melhorou isso.

**Endereços novos:** `musica/<id>/subir`, `musica/<id>/recital`, `afinador`, `metronomo`, `tema/<id>` e `creditos`. **Campos novos, todos opcionais:** `bars` e `stage` em cada tentativa, `lead` e `recital` em cada gravação, e `themes` nos ajustes.

**Falta conferir de verdade:** tudo isso com os seus instrumentos, o seu microfone e o seu celular.

### Etapa 13: o que os outros apps ensinam

Comparação com apps de gaita, flauta e estudo, feita em 28/12/2026 por páginas de loja e resenhas, sem testar os apps.

- **Improvisar:** onze climas (três blues, baião, choro, samba, folk, celta, dub, balada e valsa), com a banda em volta sem fim. As notas do acorde acendem no instrumento. Dá para mudar o andamento, calar um músico, gravar e ver o resumo. Em "Pergunta e resposta", o app toca uma frase e a pessoa devolve de ouvido, em oito níveis, ou responde do seu jeito.
- **Laboratório do som:** o bend vira um traço que desce até a faixa da nota, com 20 centésimos de folga e os segundos lá dentro. O vibrato tem velocidade, profundidade e regularidade medidas. Na articulação, oito notas sobre o clique são comparadas em força, tamanho e tempo. Vinte e quatro lições de técnica passam por ele antes do exercício.
- **Notas e escalas:** todas as notas do instrumento em uma prancha, com som, pauta e como fazer. São onze escalas, acordes ou arpejos, "Achar pelo som" e uma folha A4 para a parede.
- **À primeira vista:** uma melodia nova a cada vez, em cinco níveis, sem pressa ou no tempo. O nível muda sozinho, e só a primeira leitura conta. Há uma frase do dia.
- **Partitura em tom menor:** a sétima levantada sai como sustenido (Fá♯ em Sol menor), igual ao nome embaixo da nota. Antes saía como bemol.
- **Ritmo nos exercícios de técnica:** depois que as notas saem, o exercício volta com metrônomo, de 60 a 120 bpm. Com 85 ou mais, o próximo andamento é sugerido. O treino do dia faz isso sozinho nas revisões a partir do nível 2, e no treino montado dá para escolher.
- **Correção na conta do ritmo:** entrar ora no tempo, ora quase meio segundo depois, podia valer 100. Agora só um atraso constante, que é do aparelho, é descontado. Um sopro comprido por cima de notas repetidas também não conta mais como todas elas: o app pede para separar com a língua. A regra vale para músicas e exercícios, então notas antigas podem estar um pouco altas.
- **Diário:** no fim do treino, "Pesado, No ponto ou Leve" e uma frase. O recado aparece em Hoje no treino seguinte, e cada dia do calendário abre com o que foi tocado. Acompanha a conta e não vai para a IA.
- **Folha para imprimir:** a música em A4, com o furo ou o nome da nota embaixo de cada nota da pauta. Quando o ritmo não cabe em figuras simples, sai só a tablatura.
- **Treino sem microfone:** se ele não abre no meio do treino, dá para pular o bloco. Antes, só dava para sair.

**Endereços novos:** `improvisar`, `laboratorio/<aba>`, `notas/<aba>` e `leitura`. **Dados novos:** `tempo` em cada tentativa, `tempo` em cada bloco de exercício e a tabela `notes`, uma linha por dia.

### Etapa 14: fraquezas e coach

- **Pergunte ao coach:** funciona para todos, sem IA e sem internet. Procura a dúvida nas lições do instrumento e mostra o trecho, a lição e a ferramenta que ajuda. Com a IA ligada, a resposta parte das mesmas lições, e os botões só levam a lições e telas que existem. A conversa continua lá quando a pessoa volta da lição, e queixa de dor, tontura ou falta de ar recebe só o conselho de parar.
- **Cópia e conta completas:** marcas do Laboratório, nível de leitura e escolhas de Improvisar entram na cópia e na sincronização. Entre dois aparelhos, fica a melhor marca de cada um. A conta é lida antes de receber qualquer coisa, para um aparelho novo não apagar o recorde do antigo. Restaurar uma cópia não troca as preferências que já existem aqui nem as da conta, e valor estranho no arquivo é ignorado.
- **Improvisar sem fone:** o app sabe o que a banda tocou e desconta isso do microfone. Em simulação com 132 notas nos 11 climas, e a banda a um quarto do volume da pessoa, todas foram ouvidas, e o tempo com nota falsa caiu de 29 para 0,2 segundo. Com a banda tão alta quanto a pessoa, ele perde cerca de uma nota em cada sete.
- **Vibrato na flauta:** só conta quando a altura também ondula. Onda só de volume costuma ser a sala.
- **Relógio do som:** se ele para com a tela aberta, o app o religa sozinho.
- **Fontes das lições:** as páginas da Yamaha e da Thomann foram reabertas, e a tabela germânica foi conferida outra vez, nota por nota. A página da pianica saiu do ar, e as lições de escaleta citam outras. Quatro lições de escaleta que são só conselho de estudo ficaram sem fonte.

### Etapa 15: mensagens e publicação

- **Mensagens entre amigos:** texto de até 500 letras e músicas do catálogo, que chegam como capa e abrem no instrumento de quem recebe. Só entre amigos aceitos. Quem mandou pode apagar, e some para os dois.
- **O que o servidor guarda:** o texto, por até um ano, sem criptografia de ponta a ponta. Desfazer a amizade, bloquear ou apagar a conta apaga a conversa inteira.
- **Aviso:** opcional e por aparelho. Diz quem escreveu, nunca o texto, e não se repete enquanto a conversa não for aberta.
- **Fora:** grupos, fotos, áudio e músicas importadas.
- **Publicação:** o app está na Cloudflare, no plano gratuito. O login do Google está configurado desde 29/12/2026, em modo de teste: cada pessoa convidada precisa entrar na lista de usuários de teste.

### Etapa 16: IA no aparelho e abertura

- **IA do coach grátis e local:** descrita na seção 6.
- **Conta para qualquer pessoa com 18 anos ou mais:** desligada até o dono rodar `npm run configurar -- abrir`. Até 300 contas. Sem conta, o app serve a todas as idades.
- **Aceite:** nada sobe para a conta antes de a pessoa confirmar a idade e aceitar Privacidade e Termos. Texto novo pede aceite novo.
- **Fale com quem cuida do app:** formulário aberto a qualquer pessoa, para dados pessoais, direitos autorais, proteção de menores, abuso e erros. O dono lê em Ajustes.
- **Denúncias:** guardam o motivo e, quando são sobre a conversa, até 30 mensagens, mesmo que a pessoa apague a conta. Quem tem o perfil fechado vê o motivo, pode pedir revisão e não volta criando outra conta com o mesmo e-mail.
- **Prazos cumpridos pelo servidor:** uma limpeza diária apaga mensagens de mais de um ano, conquistas de mais de 90 dias, recados, denúncias e contas sem aceite.
- **Privacidade e Termos:** reescritos a partir da LGPD, da resolução para agentes de pequeno porte, do ECA Digital e do código. Não substituem um advogado.
- **Travas do site:** só scripts do próprio app rodam, e só YouTube e MusicBrainz podem ser chamados de fora.
- **Vídeos:** 31 recusados por título ou canal. "Vídeo errado?" esconde na hora e mostra outro ou pede um link.
- **Contagem inicial:** recomeça sozinha quando trava, quando a tela é escondida e quando o aparelho informa um atraso absurdo.
- **Cantar:** o app marca as notas em que tem dúvida e deixa ouvir a sua voz ao lado do instrumento, trocar, juntar e dividir.

### Etapa 17: defeitos e proteção

- **Lembretes:** 20 cadastros por rede e 500 por dia, até 3.000 aparelhos. O servidor guarda só os campos que conhece. Quem fica de fora de uma volta vem primeiro na próxima.
- **Tela que quebra:** o resto do app continua. A pessoa recarrega, volta ao início ou baixa os dados. O dono vê o defeito em "Recados", sem saber de quem veio.
- **Um som por vez:** YouTube, música, trecho e gravação param uns aos outros. A tela do celular não apaga enquanto toca.
- **Lições com base:** valem depois de um minuto (ou metade da base, se for curta) e 12 notas. Sem microfone, vale o tempo. Se o app não ouvir, a pessoa pode dizer que tocou.
- **iPhone no silencioso:** o app se declara tocador de música. Falta provar em um aparelho.
- **Atraso do som:** valores absurdos informados pelo aparelho são ignorados em todas as telas.
- **Denúncia e proteção de menores:** avisam o dono sempre, mesmo com outros recados na fila.
- **Cópia do banco:** `npm run copia`, fora do projeto e com prazo de 30 dias. É feita à mão.
- **Conta:** até 20 MB por pessoa, para ninguém encher o banco de todos.

### Etapa 18: ritmo, volume e atalhos

- **Volume:** um controle para tudo e outro para o metrônomo, em Ajustes, no Metrônomo e na pausa do modo com ritmo. Vale só para o aparelho. O YouTube tem o volume dele.
- **Ritmo de verdade:** uma trilha por instrumento, com 8 lições: duração, colcheia, pausa, pontuada, semicolcheia, síncope, 6/8 e mistura. Só cinco notas, para o relógio ser o único desafio. Sempre no metrônomo, a partir de 50, com a contagem escrita em cada nota. Agora são 307 lições.
- **Adiantou ou atrasou:** cada nota ganha uma seta, e o resultado diz para que lado o tempo fugiu e o que fazer.
- **Duração:** a nota longa que acaba cedo perde 30% dos pontos dela, do nível 2 em diante e nos exercícios com metrônomo. Respirar no fim não conta como erro. O som que invade a pausa só é cobrado nos exercícios de ritmo.
- **Repertório:** música com 80 ou mais volta ao treino do dia depois de 3, 7, 14, 30 e 60 dias. A partir de 10 minutos de treino.
- **Próxima lição:** o botão aparece quando a pessoa passa. Quem foi mal continua vendo "tentar de novo" primeiro.
- **Instalar:** um botão quando o navegador deixa, e o passo a passo quando não deixa. O convite em Hoje só aparece no celular, depois do primeiro treino, e some com "Agora não".
- **Velocidade:** de 50% a 100% no Ritmo lento, lembrada por música. Abaixo de 60% vale como estudo.

## 9. Riscos

| Risco | Resposta |
|---|---|
| O microfone confundir notas da gaita, sobretudo com dois furos soando | Testar na etapa 0, antes de construir o resto |
| Música protegida entrar no catálogo por rótulo errado | Só publicar o que foi conferido; registrar a fonte de cada música |
| O metrônomo vazar para o microfone | Fone de ouvido ou marcação visual e por vibração |
| O 3D atrasar o reconhecimento das notas ou gastar muita bateria | Medir os dois juntos no seu celular; trocar para o desenho simples |
| Apelido ofensivo ou pedido indesejado entre amigos | Mensagem só entre amigos aceitos; bloqueio, denúncia e fechamento do perfil por você |
| A leitura da foto errar uma nota | Mostrar a leitura sobre a folha, marcar compassos que não fecham e passar pelo editor |
| Lição ensinar técnica errada | Conferir em métodos reconhecidos e citar a fonte; tabela da flauta conferida com o folheto da Yamaha |
| O app escutar uma nota do exercício como se fosse uma escolha | Aceitar o furo só na tela de escolha e depois de meio segundo de silêncio, porque a última nota da música ainda pode estar soando |
| O plano gratuito mudar ou o limite de CPU não bastar | Medir na etapa 1b; código em padrões comuns, para poder trocar de hospedagem |
| O primeiro login passar do limite de processamento do plano gratuito | Conferir ao publicar. Os pedidos comuns gastaram de 2 a 3 ms em teste local; o primeiro login, a frio, 66 ms |
| O Android atrasar notificações | Testar no seu aparelho e orientar o ajuste de bateria |

## 10. Fora do projeto

Lojas de aplicativos e pagamentos, por decisão sua. Cópia automática de sites de tablatura e notas de músicas protegidas dentro do catálogo, porque os sites e a lei não permitem.

## 11. O que depende de você

O passo a passo está no [README.md](README.md). Nada disso impede o uso no computador.

1. **Publicar:** feito em 28/12/2026. Cada versão nova pede `npm run publicar`.
2. **Conta:** feita. Falta convidar uma segunda pessoa e trocar mensagens de verdade.
3. **Escaleta:** conferir se tem 32 ou 37 teclas e ajustar no app.
4. **Testar com os instrumentos:** gaita nos modos com ritmo, acordes, flauta, escaleta, foto de uma partitura, gaita 3D e lembrete no celular.
5. **Abrir ao público:** publicar o app no Google Cloud e rodar `npm run configurar -- abrir`, que pede o nome do responsável pelos dados.
6. **Licença do código:** o repositório é público, mas não tem licença. Sem uma, outras pessoas podem ver o código, mas não têm permissão para reutilizar.
