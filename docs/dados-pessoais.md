# Registro do tratamento de dados pessoais

Registro simplificado, como pede o art. 37 da LGPD, no formato reduzido que a Resolução CD/ANPD nº 2/2022 permite a agentes de pequeno porte. Atualizado em 29/12/2026. O responsável é quem publica o app, com o nome mostrado em Privacidade.

| Dado | Para quê | Base legal | Onde e por quanto tempo |
|---|---|---|---|
| Nome e e-mail da conta Google | Saber quem é a pessoa | Contrato | Banco D1, enquanto a conta existir |
| Treinos, diário, ajustes, treinos montados e músicas adicionadas | Mostrar o progresso em todos os aparelhos | Contrato | Banco D1, enquanto a conta existir |
| Sessão | Manter conectado | Contrato | 60 dias sem uso |
| Versão aceita dos textos e data | Provar o aceite | Contrato | Enquanto a conta existir |
| Perfil, amizades, bloqueios, aplausos e conquistas | Treinar com amigos | Contrato | Enquanto o perfil existir; conquistas, 90 dias |
| Mensagens | Conversar com amigos | Contrato | Um ano |
| Denúncias, com até 30 mensagens quando são sobre a conversa | Proteger as pessoas | Interesse legítimo | Até a análise, no máximo um ano, mesmo com a conta apagada |
| Resumo do e-mail de quem teve o perfil fechado | Impedir que volte em seguida | Interesse legítimo | Dois anos |
| Endereço de aviso, horário, fuso, duração, meta, dias treinados, pausas e técnica em foco | Lembretes | Consentimento | Até desligar |
| Recado e e-mail de resposta | Responder ao pedido | Obrigação legal e interesse legítimo | Até resolver, ou um ano |
| Resumo do endereço de internet, misturado com o dia e um segredo | Conter abuso do formulário, dos lembretes, dos avisos de defeito e da busca de vídeos | Interesse legítimo | Até dois dias |
| Defeitos do app: tela, mensagem técnica e lugar no código, sem ligação com pessoa | Corrigir o app | Interesse legítimo | 30 dias depois da última vez |
| Cópia do banco feita com `npm run copia` | Recuperar os dados depois de um acidente | Interesse legítimo | 30 dias, no computador de quem cuida do app |

**Quem mais processa:** Cloudflare (hospedagem e banco), Google (login) e o serviço de avisos do navegador da pessoa. YouTube e MusicBrainz só recebem algo quando a pessoa pede.

**Não coletamos:** som, gravações, fotos, perguntas ao coach, localização, dados de uso ou de publicidade.

## Quando chegar um pedido

1. Leia em Ajustes, cartão "Conta", "Ler os recados". Responda em até 15 dias.
2. **Ver ou apagar:** a pessoa faz sozinha em Ajustes. Se não conseguir entrar, confirme por e-mail que a conta é dela. Para apagar, use "Agir na conta de alguém". Para ver, consulte no banco as tabelas citadas acima, pelo painel da Cloudflare.
3. **Obra usada sem permissão:** tire a música ou o vídeo do ar, analise e responda.
4. **Menor de idade com conta:** apague em "Recados", "Agir na conta de alguém".
5. Apague o recado quando terminar.

## Se precisar voltar uma cópia do banco

A cópia, ou a volta no tempo da Cloudflare, traz de novo o que foi apagado depois dela: contas, mensagens, músicas e lembretes. **Antes de voltar no tempo, rode `npm run copia`:** a volta substitui o banco na hora. Depois, compare a tabela `user` da cópia com a do banco que voltou e apague de novo as contas que saíram, em "Recados", "Agir na conta de alguém". O resto não dá para reconhecer: avise por e-mail quem tem conta, como Privacidade promete. Os endereços estão na mesma tabela. Os passos estão no README.

## Se vazar algum dado

1. Feche a entrada: `npm run configurar -- fechar`, e troque as chaves do Google e do login.
2. Anote o que vazou, de quantas pessoas e quando.
3. Se houver risco relevante para as pessoas, avise a Autoridade Nacional de Proteção de Dados e quem foi afetado. Confira o prazo atual no site da ANPD.

## Idade

O app ensina música e pode atrair menores. Por isso, tudo funciona sem conta, e o que envolve outras pessoas (perfil, amigos e mensagens) exige declarar 18 anos ou mais. A idade é declarada, não comprovada: é um risco aceito porque o conteúdo é próprio para todas as idades, não há busca de desconhecidos, e só se fala com quem aceitou um link. Se o uso crescer, esta decisão precisa ser revista.
