# ReviewFlow 3.0 — ponto de partida

Material de apoio para definirmos juntos o escopo da 3.0. Nada aqui está decidido: são o estado atual medido, as pendências já conhecidas e as perguntas a responder antes de começar.

## Estado em 09/12/2026 (base: 2.0 + IndexedDB)

| Item | Valor |
| --- | --- |
| Código em `src/` | ~16 mil linhas TS/TSX; `App.tsx` 850, `view-cronograma.tsx` 1.100 |
| Testes | 12 arquivos, 49 testes (vitest), mais testes do desktop via `node --test` |
| TypeScript | `strict: false` |
| Build | `main` 427 kB, `view-cronograma` 313 kB, `vendor-ui` 160 kB, CSS 147 kB (sem compressão); `dist` ~1,4 MB |
| Armazenamento | IndexedDB (feito); cada chave antiga virou um registro JSON |
| Sincronização | Firestore, um documento com todos os dados por chave de sincronização |
| Deploy | Vercel (`main` → produção, PR → preview); CI do GitHub roda check + build |

### Dependências

`npm audit`: 14 alertas (2 críticos, 1 alto, 10 moderados, 1 baixo), quase todos na cadeia de build do Electron (`electron-builder`, `tar`, `cross-spawn`), na do PWA (`vite-plugin-pwa` → `workbox-build`) e no `websocket-driver`, dependência transitiva.

Atualizações de versão maior disponíveis, cada uma precisa ser avaliada:

| Pacote | Atual | Mais recente |
| --- | --- | --- |
| vite | 7.3 | 8.4 |
| tailwindcss | 3.4 | 4.3 |
| typescript | 5.9 | 7.0 |
| ts-fsrs | 5.4.2 | 6.0 |
| firebase | 12.10 | 13.4 |
| framer-motion | 12 | 15 |
| lucide-react | 0.562 | 1.89 |
| vite-plugin-pwa | 1.2 | 2.0 |
| @vitejs/plugin-react | 5 | 6 |
| @vercel/analytics e speed-insights | 1 | 2 |

## Pendências conhecidas (de `ANALISE-GLOBAL.md`)

**Dados (P0)**
- Auditar as regras do Firestore e trocar a chave compartilhada por contas autenticadas.
- Dividir o documento único do Firestore em coleções (tema, sessão, cartão), com eventos de revisão de ID estável.
- Dividir os registros do IndexedDB por entidade, aproveitando a mesma modelagem.

**Método de estudo (P1)**
- Flashcards completos: baralhos, frente e verso, 4 avaliações, FSRS por cartão, importação e exportação.
- Cronogramas personalizados de qualquer área, em vez de só os modelos médicos embutidos.
- Separar o planejamento de aulas da fila de revisão e mostrar a carga diária estimada.
- Curadoria das questões: fonte, licença e revisão.
- "Concluir em um clique" sem registrar 100% de acerto automaticamente.

**Plataforma (P1)**
- Testar em iPhone, iPad e Android reais.
- Lembretes com o app fechado (push + backend).
- Orçamento de desempenho: carregar o Firebase sob demanda, tirar os cronogramas do bundle e virtualizar listas.

**Manutenção (P2)**
- Dividir `App.tsx` e os componentes por domínio; ativar o `strict` aos poucos.
- Juntar as estatísticas e as funções duplicadas de sequência de estudo (streak).
- Atualizar as dependências acima.

## Perguntas para decidirmos juntos

1. **Objetivo da 3.0:** o que precisa mudar para você no dia a dia de estudo? Por exemplo: flashcards, cronograma próprio, visual, desempenho ou celular.
2. **Público:** continua sendo de uso pessoal ou vai ser oferecido para outras pessoas? Isso define se contas e autorização no Firestore são obrigatórias.
3. **Plataformas:** web/PWA continua sendo a principal? O desktop em Electron continua?
4. **Sincronização:** manter o Firebase ou avaliar outra opção, já que a modelagem vai mudar de qualquer forma?
5. **IA:** a 3.0 deve ter IA de verdade (servidor com chave, autenticação, limite de gasto) ou continuar só com o "Preparar no ChatGPT"?
6. **Visual:** manter o estilo atual inspirado no Windows (Mica/acrílico) ou redesenhar?
7. **Compatibilidade:** os backups e dados da 2.0 precisam abrir na 3.0 sem perda? Hoje a resposta padrão é sim.

## Como trabalhar

- Criar uma branch por etapa a partir da `main`, abrir um PR com Auto-fix e deixar a CI verde antes de juntar.
- Migrações de dados sempre versionadas e testadas (`fake-indexeddb`) e verificadas no navegador com dados reais simulados.
- Contexto técnico do projeto: [CLAUDE.md](../CLAUDE.md).
