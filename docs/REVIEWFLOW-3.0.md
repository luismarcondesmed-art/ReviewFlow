# ReviewFlow 3.0 — escopo e etapas

Combinado com o dono do projeto em 09/12/2026. Linha de base, pendências e métricas da 2.0: [REVIEWFLOW-3.0-PONTO-DE-PARTIDA.md](REVIEWFLOW-3.0-PONTO-DE-PARTIDA.md) (chega à `main` com o PR #4).

## Objetivo

Transformar o ReviewFlow num app pronto para o dia a dia de **qualquer estudante** (universitário, concurseiro, residência, etc.), não só para os cronogramas médicos embutidos: mais completo, direcionado à rotina de quem estuda, com todas as funções funcionando de verdade, visual moderno e menos texto na tela.

## Decisões

| Tema | Decisão |
| --- | --- |
| Público | Uso pessoal agora, aberto a outras pessoas depois. Os dados já são modelados por usuário para permitir abrir sem refazer tudo. |
| Plataformas | Web/PWA é a principal (desktop e celular). O Electron continua funcionando como está, sem recursos novos. |
| Sincronização | Firebase. O Firestore com cache offline persistente é o próprio banco do app, sem camada de sincronização feita à mão. Conta anônima desde a primeira visita, que depois pode virar login Google sem perder dados. Dados em `users/{uid}/{coleção}`, regras no repositório. |
| IA | Sem IA dentro do app na 3.0. O app gera um **prompt copiável**: o estudante cola no ChatGPT/Claude junto com prints ou PDFs do cronograma das aulas, recebe um JSON padronizado e importa no ReviewFlow. Sem servidor, sem chave, sem custo. |
| Navegação | Quatro abas, mais Ajustes: **Hoje**, **Cronograma**, **Revisar** e **Progresso** (detalhes abaixo). |
| Visual | Redesenho completo: nova identidade, fonte serifada, interface mais interativa e dinâmica, menos texto inútil, explicações atrás de um botão (ex.: ícone "?") em vez de parágrafos fixos. Usar os plugins/skills de design do Claude no processo. |
| Dados da 2.0 | A 3.0 é um sistema novo. Não há importação nem migração de dados da 2.0 no plano (decisão de 09/12/2026). A 2.0 continua no ar até a 3.0 substituí-la. |

## Escopo

**Entra na 3.0**
- Cronogramas de qualquer área: presets no novo formato, importação de JSON e montagem do próprio cronograma no app.
- Formato JSON de cronograma documentado, versionado e validado, com mensagens de erro claras ao importar.
- Prompt de IA para gerar esse JSON a partir de prints/PDFs.
- Flashcards: baralhos, frente e verso, 4 avaliações, FSRS por cartão, importação e exportação.
- Revisão espaçada (FSRS) mantida, separando o planejamento de aulas da fila de revisão e mostrando a carga diária estimada.
- Novo design system e redesenho de todas as telas, pensado para celular desde o início.
- App novo, construído ao lado da 2.0 e sem reaproveitar as telas dela: rotas de verdade, recursos nativos do navegador (popover, `<dialog>`, View Transitions) no lugar de bibliotecas pesadas, `strict` e lint no código novo.
- Cada função visível precisa funcionar de ponta a ponta e ter teste; o que não funcionar é corrigido ou removido.
- Contas no Firebase, regras auditadas, sincronização por coleções.
- Testes em celulares reais (iPhone, Android).

**Fica fora (por enquanto)**
- IA integrada ao app (upload direto, chave no servidor).
- Novos recursos no Electron.
- Importar dados da 2.0.
- Lembretes com o app fechado (push com backend) — reavaliar ao fim da etapa 7.
- Monetização, planos, painel administrativo.

## Etapas

Cada etapa sai em uma branch a partir da `main`, com PR, CI verde e Auto-fix ligado. O Claude faz o merge quando a CI está verde e a mudança foi verificada.

| # | Etapa | Entrega principal |
| --- | --- | --- |
| 1 | **Fundação** ✅ | Dependências atualizadas, `npm audit` limpo, TypeScript 7 `strict`, Vite 8, FSRS-7, carga sob demanda, inventário da 2.0. |
| 2 | **Modelo de dados** ✅ | Entidades (perfil, matéria, cronograma, aula, tema, sessão, revisão, simulado, baralho, cartão), repositório sobre o Firestore offline, formato de cronograma v1 com validador, regras do Firestore no repositório, lint (Biome) no código novo. |
| 3 | **Base do app 3.0** ✅ | Entrada própria (`src/v3/`, servida em `/nova` enquanto a 2.0 segue em `/`), rotas (React Router), React Compiler só no código novo, conta anônima e repositório ligados, esqueleto das quatro abas com importação de JSON funcionando e testes de ponta a ponta (Playwright, desktop e celular) na CI. |
| 4 | **Design system** ✅ | CSS próprio com tokens, fontes e cores escolhidas pelo usuário, componentes base, explicação em botão. |
| 4b | **Visual Apple e paridade inicial** ✅ | Barra de abas flutuante (sem barra lateral), títulos grandes, listas agrupadas, widgets e anéis em Hoje, deslizar para concluir/adiar, painel da aula, busca (Ctrl/⌘ K), página de cada cronograma, cronogramas prontos da 2.0 (Medcof, MedReview, Estratégia, FAFIPA), prompt de IA, Progresso com sequência, mapa de atividade, matérias e simulados, tempo de estudo por dia em Ajustes. |
| 5 | **Temas e revisão por questões** ✅ | Temas a partir de aulas, de itens do edital ou à mão; aba Revisar com acertos/total virando nota do FSRS-7; caderno de erros; anotações por tema. Detalhes em [EDITAL-E-QUESTOES-3.0.md](EDITAL-E-QUESTOES-3.0.md). |
| 5b | **Objetivo, registro e ritmo** ✅ | Data da prova e metas diárias; botão + Registrar estudo com cronômetro; Hoje como painel (Agora, ritmo até a prova, metas, onde focar, previsão de revisões); motivos de erro e Caderno de erros; barra lateral no computador. |
| 6 | **Plano por edital** ✅ | Conteúdo do edital vira árvore disciplina → tema com peso; plano com prazo, período-alvo e reta final; revisões pelo FSRS-7 com retenção por importância; painel visto/falta. |
| 6b | **Cronograma completo** ✅ | Agenda/calendário, editor para montar do zero, matriz e questões da FAFIPA, abrir arquivo direto no app. |
| 7 | **Hoje completo** ✅ | Foco/temporizador que registra o tempo, to-do do dia (coleção nova, exige publicar as regras), metas, reforço, redistribuir atrasadas, primeira vez (onboarding). |
| 8 | **Progresso e conta** ✅ | Estatísticas detalhadas, constância, login Google ligado à conta anônima, backup/exportação. |
| 9 | **Celular e troca** | Flashcards ✅ (9a), PWA/offline, testes em aparelhos reais, desempenho, acessibilidade. A 3.0 passa a ser servida em `/` e o código da 2.0 é removido. |

Cada etapa é pequena de propósito: termina com algo que funciona e passa na CI, sem deixar meia tela pela metade na `main`.

## Navegação da 3.0

Plano detalhado da interface (telas, interações, identidade visual, componentes): [REVIEWFLOW-3.0-INTERFACE.md](REVIEWFLOW-3.0-INTERFACE.md).

| Aba | O que reúne da 2.0 |
| --- | --- |
| **Hoje** | Meu dia, Agenda e To-Do |
| **Cronograma** | Cronograma (lista e calendário), importar e montar |
| **Revisar** | Matérias/temas e os flashcards novos |
| **Progresso** | Estatísticas, Simulados e Metas |
| Ajustes | Perfil, tempo disponível por dia, FSRS, conta |

Saem: a aba ChatGPT (vira o botão de prompt dentro de Cronograma e Flashcards), Anotações/Notion (vira notas e link em cada tema), o Temporizador como aba (vira o timer de sessão), e XP, níveis, avatar e "premium".

## Andamento

- **Etapa 1 — Fundação**: concluída em 09/12/2026 (PR #6). Resultado em [REVIEWFLOW-3.0-INVENTARIO.md](REVIEWFLOW-3.0-INVENTARIO.md).
- **Etapa 2 — Modelo de dados**: concluída em 09/12/2026 (PRs #7 e #8). A revisão do PR #8 trocou o IndexedDB feito à mão pelo Firestore offline, criou Matéria e Simulado, pôs as regras do Firestore no repositório e o lint no código novo. Veja [MODELO-DE-DADOS-3.0.md](MODELO-DE-DADOS-3.0.md) e [FORMATO-CRONOGRAMA.md](FORMATO-CRONOGRAMA.md).
- **Etapa 3 — Base do app 3.0**: concluída em 09/12/2026 (PR #9). A prévia abre em `/nova`. O Tailwind 4 passou para a etapa 4: ele não convive com o Tailwind 3 da 2.0 no mesmo build, e a escolha faz mais sentido junto com o visual novo. Por enquanto a 3.0 usa um CSS neutro e mínimo.
- **Rodada de correções (etapas 1–3)**: concluída em 09/12/2026 (PR #10). Regras do Firestore publicadas e testadas na API (13 casos). Corrigidos: datas em UTC nas estatísticas da 2.0 à noite, IDs de cronograma inseguros para o Firestore, falhas de gravação silenciosas, risco de sobrescrever o perfil com o padrão e a tela Hoje que não virava o dia.
- **Etapa 4 — Design system**: concluída em 09/12/2026. CSS próprio com tokens (`src/v3/ui/tokens.css`) em vez do Tailwind 4, que não convive com o Tailwind 3 da 2.0 no mesmo build; dá para migrar quando a 2.0 sair. Fontes Literata, Newsreader e Source Serif e cores verde-petróleo, azul-tinta e vinho, escolhidas em Ajustes ou em `/nova/visual` (vale por aparelho). Tema claro/escuro, texto grande, componentes base (`src/v3/ui/`) com popover nativo, `<dialog>`, aviso com desfazer e transições de página. Hoje mostra a carga do dia, o próximo item e a lista com prioridade e matéria.
- **Etapa 4b — Visual Apple e paridade inicial**: concluída em 10/12/2026. O visual mínimo da etapa 4 foi recusado (vazio e sem as funções da 2.0). Ficou: barra de abas flutuante no lugar da barra lateral (embaixo no celular, no topo no computador), fonte Source Serif e azul-tinta por padrão, Hoje com widgets, cronogramas prontos da 2.0 e Progresso com dados reais. As etapas seguintes foram reordenadas para chegar à paridade com a 2.0.
- **Etapa 5 — Revisão por questões e banco de estudo**: concluída em 13/12/2026. Concluir uma aula cria o tema (id `t~{aula}`) com o estudo inicial como primeira revisão. A aba Revisar mostra a fila do dia, os próximos 7 dias e "Onde focar"; cada revisão registra acertos/total, que viram a nota do FSRS-7 (menos de 50% De novo, até 69% Difícil, até 89% Bom, 90% ou mais Fácil; abaixo de 5 questões o estudante escolhe), e "O que errei", que aparece na revisão seguinte. A retenção desejada sobe para temas essenciais e de alta importância. O estado do FSRS é sempre recalculado a partir das revisões. Banco de estudo em `/revisar/banco` com acerto por matéria e filtros; Progresso com questões por semana e onde focar.
- **Etapa 5b — Objetivo, registro e ritmo**: concluída em 14/12/2026, a partir do protótipo aprovado (pesquisa em Estudei, Ritmo, Rotinize, Estude Certo, OrganizaMed e Medway). Ajustes ganha **Objetivo** (prova, data, questões por dia, temas novos por dia, limite de revisões por dia). O botão **+ Registrar estudo** (barra lateral no computador, centro da barra de abas no celular) registra questões, teoria ou revisão: com tema e questões vira revisão do FSRS-7, e sempre grava uma sessão. O **Hoje** virou painel: cartão Agora (a revisão mais atrasada ou a aula do dia, com cronômetro e "Tenho só 30 min"), ritmo até a prova (visto, dias, aulas por semana necessárias × seu ritmo de 4 semanas), metas de hoje, revisões, matriz importância × acerto, números da semana e previsão de revisões em 14 dias com o limite diário. Erros ganham motivo (não sabia, confundi, desatenção, interpretação) e a página **Caderno de erros** (`/caderno`) junta anotações e motivos. Fonte padrão sem serifa e cor azul (aparência v2).
- **Etapa 6 — Plano por edital**: concluída em 14/12/2026. Em Plano de estudo → **Montar pelo edital** (`/cronograma/edital`) você cola o conteúdo programático; um leitor local (sem IA, `src/domain/edital/parse.ts`) reconhece títulos em maiúsculas, contagem de questões, numeração (1., 1.1, 2 –) e tópicos separados por ponto e vírgula, e monta a árvore disciplina → tema. A importância vem da fatia de questões de cada disciplina e pode ser trocada por disciplina ou tema; temas podem ser removidos. O plano (`src/domain/edital/plan.ts`) intercala disciplinas com as mais importantes aparecendo mais, usa 70% do tempo de cada dia para temas novos (30% fica para as revisões), mostra se a 1ª passada termina antes da reta final (2 a 8 semanas antes da prova) e sugere tirar os temas de peso baixo quando não cabe. O resultado é um cronograma comum (origem `edital`). A página de cada plano ganhou **Visto e falta** por disciplina, com total ponderado pela importância, previsão da 1ª passada no ritmo atual e **Redistribuir pendentes** quando há aulas atrasadas. Reta final no FSRS-7: se a próxima revisão de um tema cairia na prova ou depois e ele não foi revisto nas últimas 2 semanas, ela é puxada para dentro desse período, espalhada entre os dias.
- **Etapa 6b — Cronograma completo**: concluída em 14/12/2026. **Agenda** (`/cronograma/agenda`, ícone de calendário em Plano de estudo): mês em semanas de segunda a domingo; cada dia soma as aulas pendentes e 10 min por revisão prevista pelo FSRS-7 (atrasadas contam hoje) e fica verde, laranja ou vermelho comparado ao tempo daquele dia da semana em Ajustes. Tocar num dia mostra as aulas, com campo para mover cada uma de data (com desfazer). **Montar do zero** cria um plano vazio (origem `manual`) e já abre **Adicionar aula** (título, matéria nova ou existente, bloco novo ou existente, data, minutos, importância, link e anotações). O painel da aula ganhou **Editar** e **Excluir** (com desfazer); a página do plano ganhou **Exportar** (arquivo ReviewFlow .json, que importa de volta igual) e **Excluir plano**. **Treino de questões**: banco local com 46 questões no estilo da FAFIPA vindas da 2.0 (`src/v3/data/questions/`, carregado sob demanda), 5 por bloco, escolhidas pelo título e pela matéria do tema; cada resposta mostra a explicação e como a banca cobra, e o resultado abre **Registrar estudo** já preenchido. Aparece em **Treinar questões** no painel da aula, em **Revisar tema** e, no plano FAFIPA, por área. Sem IA: os botões "Questões IA" e "Raio-X" da 2.0 não voltaram. A matriz dos 56 temas da FAFIPA é o próprio plano pronto com **Visto e falta**. **Abrir arquivo**: arrastar um .json para a janela em Plano de estudo abre a importação com o arquivo lido (registrar a 3.0 como app que abre .json pelo sistema fica para quando ela tiver manifesto de PWA).
- **Etapa 7 — Hoje completo**: concluída em 14/12/2026. **Tarefas** no Hoje: escrever e Enter, marcar, clicar no texto para editar, lixeira com desfazer; as setas planejam outros dias e as pendentes de dias anteriores passam para hoje com "desde dd/mm" (coleção `tasks`, regras publicadas). **Foco**: o botão de play usa o bloco escolhido em "Foco: livre / 25 min / 50 min" (preferência do aparelho); dá para pausar e retomar sem contar o tempo parado; no fim do bloco o cartão avisa, o título da aba muda, o celular vibra e, se você permitiu ao escolher um bloco, sai uma notificação; "Mais um bloco" estende sem perder o tempo; parar abre Registrar estudo com os minutos estudados. Com tudo em dia há **estudo livre**. Fora do Hoje, um indicador no topo mostra o tempo. **Metas**: o cartão fica verde com "Metas de hoje cumpridas" quando todas são batidas. **Redistribuir** nas aulas atrasadas do Hoje junta as pendentes de todos os planos numa fila e as distribui a partir de hoje nos dias com tempo (com desfazer). **Primeira vez**: com a conta vazia, o Hoje mostra boas-vindas em 3 passos (objetivo e data da prova, tempo por dia, por onde começar). Na nuvem o cartão só aparece depois de o servidor confirmar que não há perfil, plano nem tema, e nunca offline, para não gravar padrões por cima de um perfil que ainda não chegou ao aparelho.
- **Etapa 8 — Progresso e conta**: concluída em 14/12/2026. **Progresso** ganha recorde de sequência, horas por semana (8 semanas, a atual em destaque), constância em 30 dias (dias com estudo, total e média por dia estudado) e tempo por matéria nos últimos 30 dias, além das aulas por matéria. **Conta** (Ajustes → Conta e dados): "Entrar com Google" liga o Google à conta anônima do aparelho (mesmo uid, nada muda de lugar). Se essa conta Google já foi usada em outro aparelho, o app pergunta: "Juntar e entrar" leva os dados daqui para ela (sem apagar nada; vale a versão editada por último) ou "Entrar sem os dados daqui". "Sair desta conta" volta o aparelho a uma conta anônima vazia. Atalho no Hoje: enquanto a conta for anônima e já tiver plano, tema ou perfil, um cartão "Guarde seus dados na sua conta Google" oferece o mesmo botão (com "Agora não"); se a conta Google já existir, ele leva a Ajustes para escolher se junta os dados. Requer o provedor Google ativado no Firebase (Authentication → Sign-in method) e o domínio da Vercel em Authorized domains. **Backup**: "Exportar tudo" baixa um arquivo `reviewflow.backup` v1 com todas as coleções; "Restaurar de um arquivo" mostra antes quantos itens são novos, mais recentes no arquivo ou mantidos, e só acrescenta ou atualiza.
- **Etapa 9a — Flashcards**: concluída em 14/12/2026. Página **Flashcards** (`/flashcards`, na barra lateral e em Revisar): baralhos com matéria opcional, cartões de frente e verso adicionados à mão (Ctrl + Enter emenda o próximo) ou importados colando ou abrindo texto (uma linha por cartão; tab, “;” ou “|” separam frente e verso, então a exportação do Anki funciona), exportação no mesmo formato, edição e exclusão com desfazer. **Estudar** mostra os vencidos (mais atrasados primeiro) e até 20 novos por sessão; Espaço vira o cartão e 1 a 4 avaliam (De novo, Difícil, Bom, Fácil). Cada avaliação é uma revisão (`targetKind: card`) e o FSRS-7 refaz a memória do cartão pelo histórico, com a mesma reta final dos temas; "De novo" repete o cartão no fim da sessão. O tempo vira uma sessão "flashcards". O **Agora** do Hoje passa a seguir o tema e a cor de destaque (fundo tingido, brilho que acompanha o ponteiro, botões em pílula, play pulsando durante o foco) e, com tudo em dia, sugere os flashcards do dia. Falta da etapa 9: PWA/offline, testes em aparelhos reais, desempenho, acessibilidade e a troca da 2.0 pela 3.0 em `/`.
