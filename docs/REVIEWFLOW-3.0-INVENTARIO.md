# ReviewFlow 3.0 — inventário de funções (etapa 1)

Levantamento feito em 09/12/2026, durante a etapa 1 (Fundação). Classifica cada função da 2.0 em **funciona**, **corrigir** ou **removida**. "Verificado" significa testado no navegador nesta etapa; "testes" significa coberto por teste automatizado.

## Funciona

| Função | Onde | Como foi conferido |
| --- | --- | --- |
| Fila do dia e "Revisar" (registrar acertos/total/dificuldade) | Meu dia | Verificado + testes (`studyActions`) |
| Agendamento FSRS-7 (uma revisão futura por conclusão) | `fsrsService` | Verificado + testes |
| Criar, editar e excluir tema | Novo tema / Editar tema | Verificado + testes |
| Cronogramas prontos: FAFIPA, Medcof, Estratégia, MedReview | Cronograma | Verificado (os quatro carregam sob demanda) + testes |
| Matriz dos 56 temas FAFIPA | Cronograma | Verificado (corrigido nesta etapa, ver abaixo) |
| Treino de questões FAFIPA (banco local) | Cronograma | Verificado |
| Configurações (Geral, Algoritmo) | Ajustes | Verificado |
| Metas, perfil/nível (XP) | Meu dia, topo | Verificado |
| Agenda, Matérias, Simulados, Estatísticas, ChatGPT, Anotações | Telas | Abrem sem erro; fluxos internos não exercitados |
| Backup: exportar e importar | Ajustes → Dados | Testes (`buildBackup`/`applyBackup`); não exercitado no navegador |
| Mescla entre abas e sincronização (lógica) | `syncMerge`, `cloudSync` | Testes; Firebase real não exercitado |

## Corrigir (próximas etapas)

| Item | Problema | Etapa sugerida |
| --- | --- | --- |
| Conclusão em 1 clique | Registra 100% de acerto sem perguntar, o que distorce o FSRS. A lógica já está isolada em `quickCompleteReview`. | 4 (cronogramas/fluxo de revisão) |
| Exclusões com `confirm()` nativo | Visual destoa e não funciona em alguns contextos embutidos. Trocar por diálogo próprio. | 3 (design system) |
| "Registrar resultado" | Campos de acertos/total sem rótulo acessível (`aria-label`). | 3 |
| "Foco Auto" premium | O desbloqueio é só um botão local, sem cobrança. Para um app pessoal, liberar a otimização e remover o conceito de premium. | 3 |
| Botões "Questões IA" / "Raio-X" da FAFIPA | A IA está desligada; na prática usam o banco local. Renomear para não prometer IA, ou remover. | 4 |
| Sincronização em builds locais | Só funciona se as variáveis `VITE_FIREBASE_*` existirem no build (na Vercel existem). Será refeita com contas. | 6 |
| Camada de "clique fora" do menu de avatar (`components/index.tsx`) | Usa `fixed inset-0` dentro da área de trabalho, que tem `transform`; pode não cobrir a tela toda. Mesmo tipo de bug da matriz FAFIPA. | 3 |
| Textos "2.0" (título, manifesto, tutorial) | Trocar por 3.0 no lançamento. | 7 |
| framer-motion | 148 kB só para algumas animações (Metas, Matérias). Substituir por CSS no redesenho. | 3 |
| Tailwind 3 → 4 | Adiado de propósito: a migração faz mais sentido junto com o novo design system. | 3 |

## Corrigido nesta etapa

- **Modais da FAFIPA abriam fora da tela.** A área de trabalho tem `transform` e `backdrop-filter`, o que prende `position: fixed`; a matriz abria ~12.000 px abaixo e só a camada escura aparecia. Agora usam portal no `body`.
- **Ordenação de matérias** alterava a lista compartilhada entre telas (`sort` sem cópia).
- **Concluir revisão no modo fixo** alterava o objeto da revisão seguinte diretamente.
- `alert()` em importar backup e otimizar agenda trocados por avisos (toast).

## Removido (código sem uso)

`TodoModal`, `DailyTodoContent`, `DeepFocusModal`, `TopicCard`, `LevelSystem`, `CompactLevelSystem`, `DetailedStatsWidget`, `AreaStatsWidget`, `AnalyticsHub` (`view-analytics.tsx`), o barrel `views/index.ts` e `services/aiService.ts`. Nenhum era importado.

## Números da etapa 1

| Medida | Antes | Depois |
| --- | --- | --- |
| JS carregado na abertura (gzip) | ~191 kB | ~128 kB |
| Chunk `main` | 437 kB | 184 kB |
| `view-cronograma` | 321 kB | 41 kB (+ o cronograma escolhido, 12–86 kB) |
| `App.tsx` | 848 linhas | 562 linhas |
| `modals/index.tsx` | 1.987 linhas | 11 arquivos, um por modal |
| Testes | 49 | 68 |
| TypeScript | `strict: false`, 5.9 | `strict: true`, 7.0 |
| `npm audit` | 14 alertas | 0 |

O `dist` ficou maior (~2,2 MB) porque o Firebase agora entra no build local como chunk sob demanda; antes ele só era removido quando faltavam as variáveis do Firebase. Ele não é baixado até a primeira sincronização.
