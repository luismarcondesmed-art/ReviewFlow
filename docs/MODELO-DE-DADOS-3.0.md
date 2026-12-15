# Modelo de dados da 3.0

Os tipos estão em `src/domain/entities.ts`. O acesso aos dados passa pela interface `StudyRepository` (`src/data/repository.ts`). Este documento explica as decisões.

## Firestore como banco do app

O Firestore, com cache offline persistente, guarda os dados. Por cima dele, o repositório sincronizado (`src/data/syncedRepository.ts`) mantém as coleções em memória e gasta pouco do plano Spark (dezembro de 2026):

- **Leituras locais:** as telas leem das tabelas em memória (`watch`, `list`, `get`), nunca do servidor.
- **Só o que mudou:** cada gravação leva `serverAt` (hora do servidor). Cada coleção é acompanhada com a consulta `serverAt > última marca`, guardada em `rf3-sync:{uid}` no localStorage. Abrir o app lê só o que mudou desde a última visita. A primeira visita num aparelho, ou depois de o navegador limpar o cache, lê a coleção inteira uma vez.
- **Abertura instantânea:** uma cópia das tabelas fica no localStorage (`rf3-boot:{uid}:{coleção}`). Quem já usou o app abre com os dados antes de o SDK do Firebase carregar. O que for feito nesse intervalo vai para uma fila (`rf3-outbox:{uid}`), enviada quando o Firestore conecta. Coleções grandes demais para o localStorage carregam do Firestore.
- **Offline:** as gravações entram na fila do Firestore e são enviadas quando a conexão volta. A tela não espera o servidor: `put` devolve os registros na hora, e `synced` só informa quando o servidor confirmou.
- **Tempo real:** `watch` avisa a tela a cada mudança, seja desta aba, de outra aba ou de outro aparelho.
- **Conta:** um login anônimo é criado na primeira visita, que precisa de internet. Na etapa 8 ele pode virar login Google sem perder os dados.
- **Caminho:** `users/{uid}/{coleção}/{id}`. As regras (`firebase/firestore.rules`) só deixam cada conta ler e gravar o próprio caminho.

Sem as variáveis do Firebase (desenvolvimento local, testes de ponta a ponta), o mesmo repositório roda sem servidor (`createMemoryBackend`). `createMemoryRepository` é a versão mínima usada nos testes unitários.

A 2.0 (banco `reviewflow` no IndexedDB e sincronização por chave compartilhada) não é tocada. A 3.0 não importa dados dela.

## Coleções

| Coleção | Entidade | Para quê |
| --- | --- | --- |
| `profile` | Perfil (documento único, id `me`) | Trilha, data da prova, minutos disponíveis por dia da semana, ajustes do FSRS, cronograma ativo |
| `subjects` | Matéria | Disciplina compartilhada por cronogramas, temas e baralhos (nome, área, cor) |
| `schedules` | Cronograma | Metadados e ordem dos blocos |
| `lessons` | Aula | Uma aula do cronograma e o seu status (`pending`, `done`, `skipped`) |
| `topics` | Tema | O que se revisa com repetição espaçada; nasce de uma ou mais aulas e guarda notas e um link |
| `sessions` | Sessão de estudo | Tempo realmente estudado; base da carga diária e do Progresso |
| `reviews` | Revisão | Um evento de revisão de tema ou cartão (nota 1–4 e, se houver, acertos/total) |
| `exams` | Simulado | Resultado de prova ou bateria de questões |
| `decks` | Baralho | Conjunto de flashcards |
| `cards` | Cartão | Frente e verso de um flashcard |

## Regras comuns

- **IDs estáveis.** Registros criados no app usam `crypto.randomUUID()`. Aulas importadas usam `{idDoCronograma}~{idDaAula}` (o Firestore não aceita `/` em IDs). Matérias usam o nome normalizado (`Cálculo I` → `calculo-i`), então dois cronogramas que citam a mesma disciplina apontam para a mesma Matéria.
- **Reimportação.** Importar de novo o mesmo cronograma atualiza as aulas alteradas, não regrava as iguais, mantém o progresso (status e data de conclusão) e apaga as aulas que saíram do arquivo. O resultado informa quantas foram adicionadas, atualizadas, removidas e mantidas.
- **Exclusão por marca.** `remove` grava uma lápide (`{ id, deleted: true, createdAt, updatedAt }`) em vez de apagar o documento, porque a consulta "mudou desde" não enxerga um documento apagado. As telas nunca veem lápides.
- **FSRS.** Temas e cartões guardam o estado de memória (`memory`, modelo `fsrs-7`), mas a fonte da verdade são as revisões: o estado sempre pode ser recalculado repetindo-as em ordem.
- **Formato.** Mudanças em uma entidade devem continuar lendo documentos antigos (campos novos opcionais). Se isso não bastar, a mudança vem com um passo de migração e teste.

## Etapa 5 (13/12/2026)

- `Topic.priority` (opcional): copiada da aula; muda a retenção desejada do tema (essencial +4 pontos, alta +2, baixa −3, opcional −5, entre 80% e 97%).
- `Review.notes` (opcional): caderno de erros da revisão.
- Tema criado a partir de uma aula: id `t~{id da aula}`; o estudo inicial é a revisão `t~{id da aula}~0` com nota Bom e sem questões (não entra nas estatísticas de acerto).
- Campos novos são opcionais: não exigem migração nem mudança nas regras do Firestore.

## Etapa 5b (14/12/2026)

- `Profile.examName` e `Profile.goals` (`{ questions, newTopics, reviewLimit }`, padrão 30 / 1 / 30): objetivo e metas do dia. A data continua em `Profile.examDate`.
- `StudySession.kind` aceita `questions` e `theory`; campos opcionais `questions` (`{ correct, total }`), `errors`, `notes` e `reviewId`. Quando o registro também gera uma revisão, `reviewId` aponta para ela e as questões contam uma vez só (na revisão).
- `Review.errors` (opcional): contagem por motivo (`unknown` não sabia, `confused` confundi, `careless` desatenção, `reading` interpretação).
- O cronômetro em andamento fica no `localStorage` (`reviewflow3_timer`), só no aparelho; ao parar, abre o Registrar estudo com os minutos.
- Aparência (`reviewflow3_appearance`) passa à versão 2: fonte `sans` e cor `azul` como padrão; tema e tamanho do texto salvos continuam valendo.
- Tudo opcional: sem migração e sem mudança nas regras do Firestore (`sessions` já estava liberada).

## Etapa 6 (14/12/2026)

- `Schedule.origin` aceita `edital`. O plano pelo edital é um cronograma comum: cada tema do edital é uma aula com `priority`, data e duração; `extra` guarda `{ kind: "edital", finalWeeks, minutesPerTopic }`. Ids: cronograma `edital-{nome}`, aulas `{disciplina}-{tema}` (gerar de novo com o mesmo nome mantém o que já foi concluído).
- Reta final: `replayMemory` recebe a data da prova (`Profile.examDate`) e limita a próxima revisão para cair nas 2 semanas antes dela quando o tema não foi revisto nesse período. Continua derivado das revisões: sem campo novo.
- Sem mudança nas regras do Firestore.

## Etapa 6b (14/12/2026)

- Plano montado do zero: `Schedule` com `origin: "manual"`, id `manual-{nome}-{base36 do instante}`, `blocks` começando vazio. Blocos criados no editor têm id `b-{8 letras}`; aulas, `sourceId` `m-{8 letras}` e id `{cronograma}~{sourceId}`, como nas importadas.
- Exportar (`scheduleToFile` em `src/domain/schedule/toEntities.ts`) gera o formato de arquivo v1 a partir do cronograma salvo, usando o nome da matéria; importar o arquivo de volta reconstrói as mesmas aulas (teste de ida e volta).
- Treino: o banco de questões é dado estático do app, não vai para o Firestore. As últimas 80 questões respondidas ficam em `localStorage` (`reviewflow3_treino_recent`) só para variar os blocos. O resultado entra como qualquer bloco de questões, por **Registrar estudo**.
- Sem mudança nas regras do Firestore.

## Etapa 7 (14/12/2026)

- Coleção nova `tasks` (`users/{uid}/tasks`): `Task { id, title, date, done, doneAt?, order, createdAt, updatedAt }`. Exige a regra com `'tasks'` na lista de coleções de `firebase/firestore.rules`; o teste `src/domain/rules.test.ts` falha se a lista das regras e `COLLECTIONS` divergirem.
- Tarefas não concluídas de dias anteriores aparecem hoje sem mudar a `date` salva (derivado em `tasksForDay`).
- Cronômetro e bloco de foco ficam no `localStorage` do aparelho (`reviewflow3_timer` com `startedAt`, `pausedAt`, `pausedMs`, `blockMinutes`; `reviewflow3_focus_block`), não no Firestore. O tempo vira `StudySession` só ao registrar.
- Primeira vez grava o `profile` (objetivo, data da prova, `weeklyMinutes`); "Agora não" fica em `reviewflow3_welcome_dismissed` no aparelho.

## Etapa 8 (14/12/2026)

- Backup da conta: `{ format: 'reviewflow.backup', version: 1, exportedAt, collections: { [coleção]: Entity[] } }` (`src/domain/backup.ts`). Coleções desconhecidas e itens sem `id`/`createdAt`/`updatedAt` são ignorados e informados. Restaurar grava só o que falta ou tem `updatedAt` maior no arquivo; nunca apaga.
- Conta: o Google é ligado à conta anônima (`linkWithPopup`), então o uid e `users/{uid}` continuam os mesmos. Se a conta Google já existe, entrar nela troca o uid; "Juntar e entrar" copia os dados da conta anônima com a mesma regra do backup. As regras do Firestore não mudam.
- `reviewflow3_last_backup` (localStorage) guarda a data do último backup feito no aparelho.
