# Modelo de dados da 3.0

Os tipos estão em `src/domain/entities.ts` e o banco em `src/data/studyDb.ts`. Este documento explica as decisões.

## Banco novo

A 3.0 usa o banco IndexedDB `reviewflow3`, com uma store por entidade. O banco da 2.0 (`reviewflow`, um blob por chave em `services/localStore.ts`) fica intocado. Trazer dados da 2.0 é uma importação explícita e opcional (etapa 8), não uma migração automática. Por isso o modelo novo não precisa repetir o formato antigo de aulas nem os seus IDs.

Se o navegador não tiver IndexedDB, `StudyDb.open` falha com erro em vez de abrir vazio.

## Entidades

| Store | Entidade | Para quê | Índices |
| --- | --- | --- | --- |
| `profile` | Perfil (linha única, id `me`) | Trilha, data da prova, tempo por dia da semana, ajustes do FSRS, cronograma ativo | — |
| `schedules` | Cronograma | Metadados e ordem dos blocos | `updatedAt` |
| `lessons` | Aula | Uma aula do cronograma e o seu status (`pending`, `done`, `skipped`) | `scheduleId`, `date`, `updatedAt` |
| `topics` | Tema | O que se revisa com repetição espaçada; nasce de uma ou mais aulas | `updatedAt` |
| `sessions` | Sessão de estudo | Tempo realmente estudado; base da carga diária e das estatísticas | `date`, `updatedAt` |
| `reviews` | Revisão | Um evento de revisão de tema ou cartão (nota 1–4 e, se houver, acertos/total) | `targetId`, `date`, `updatedAt` |
| `decks` | Baralho | Conjunto de flashcards, opcionalmente ligado a um tema | `updatedAt` |
| `cards` | Cartão | Frente e verso de um flashcard | `deckId`, `updatedAt` |

## Regras comuns

- **IDs estáveis.** Entidades criadas no app usam `crypto.randomUUID()`. Aulas importadas usam `${idDoCronograma}/${idDaAula}`. Assim, importar de novo o mesmo arquivo atualiza as aulas em vez de duplicá-las, e o progresso (status, data de conclusão) é mantido.
- **Sincronização.** Toda linha tem `createdAt`, `updatedAt` e, quando excluída, `deleted: true`. Nada é apagado de verdade. `changedSince(store, t)` devolve o que mudou, exclusões incluídas, e é a base da sincronização por coleções (etapa 6).
- **FSRS.** Temas e cartões guardam o estado de memória (`memory`, modelo `fsrs-7`), mas a fonte da verdade são as revisões: o estado sempre pode ser recalculado repetindo-as em ordem.
- **Reimportação.** Aulas que saíram do arquivo viram exclusão lógica; aulas alteradas são atualizadas; aulas iguais não são regravadas. O resultado informa quantas foram adicionadas, atualizadas, removidas e mantidas.
- **Migrações.** `STUDY_DB_VERSION` começa em 1. Mudanças de formato sobem a versão e ganham um passo em `onupgradeneeded`, com teste.
