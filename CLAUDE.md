# ReviewFlow — contexto para o Claude

Organizador pessoal de estudos com revisão espaçada (FSRS-7). PWA em React 19 + TypeScript + Vite + Tailwind 3, com versão desktop em Electron e sincronização opcional via Firebase. Interface e documentação em português; comentários de código em inglês.

Planejamento da 3.0: [docs/REVIEWFLOW-3.0-PONTO-DE-PARTIDA.md](docs/REVIEWFLOW-3.0-PONTO-DE-PARTIDA.md).

## Comandos

```sh
npm ci                 # Node 24
npm run dev            # http://localhost:3000 (config de preview em .claude/launch.json)
npm run lint           # tsc --noEmit
npm test               # vitest (src/**/*.test.ts, ambiente node)
npm run check          # lint + testes + checagem do desktop — rodar antes de commitar
npm run build          # bundle + service worker
```

- Não rode `npm run autosubmit`, `npm run submit` nem `.update.bat`: eles criam commit e fazem push sozinhos.
- `npm run deploy` publica em produção na Vercel. Só rode se o usuário pedir.
- Neste ambiente o npm bloqueia scripts de instalação. O app web funciona assim; para o Electron, rode `npm run desktop:runtime` antes.

## Arquitetura

- `src/index.tsx`: aguarda `localStore.init()` e depois renderiza `App`.
- `src/App.tsx`: estado principal e handlers. É grande e a divisão está pendente (P2).
- `src/hooks/index.ts` → `useSync`: dono dos dados de estudo (`topics`, `simulados`, `config`, `scheduleProgress`, `dailyNotes`). Cuida da persistência local, da mescla entre abas e da sincronização com o Firebase.
- `src/services/localStore.ts`: dados de estudo no IndexedDB (banco `reviewflow`, stores `kv` e `meta`). As leituras são síncronas, vindas de um cache; as gravações vão em lote; as abas se avisam via BroadcastChannel. Se não houver IndexedDB, usa o localStorage. Os dados de estudo nunca vão direto para o `localStorage`: use `localStore.get/set`.
- localStorage guarda só coisas pequenas: tema, barra lateral, tutorial, `reviewflow_sync_key`, `reviewflow_sync_meta:*` e o lease de sincronização.
- `src/services/syncMerge.ts` + `cloudSync.ts`: mescla por item usando `updatedAt` e marca de exclusão (`deleted`), em vez de apagar de verdade. Não remova itens de arrays: marque `deleted: true` e atualize `updatedAt`.
- `src/services/fsrsService.ts`: agendamento FSRS-7 via `ts-fsrs` 6 (`defineScheduler` + `FSRS7Model`, pesos padrão). O cartão salvo guarda `model: "fsrs-7"`; o agendamento é recalculado a partir do histórico, então trocar de modelo não exige migração. Cada conclusão gera exatamente uma revisão futura.
- `src/views/view-*.tsx`: telas carregadas sob demanda (lazy). `src/modals/`, `src/components/`, `src/utils/`.
- Cronogramas fixos (`medcofSchedule`, `medreviewSchedule`, `estrategiaSchedule`, `fafipaSchedule`) são dados grandes embutidos no código.
- `api/ai/[action].ts`: rota reservada que hoje responde 503. A IA fica desativada (`VITE_ENABLE_AI=false`) e não há chave de provedor no frontend.
- `desktop/`: Electron (`main.cjs`, `security.cjs` com testes `node --test`).

## Convenções

- O repositório guarda LF; no Windows a cópia de trabalho usa CRLF (`core.autocrlf=true`). Edições por script devem lidar com `\r\n`.
- TypeScript tem `strict: false`. Ative aos poucos, por módulo, sem ligar tudo de uma vez.
- Testes ficam ao lado do serviço (`*.test.ts`). Para IndexedDB use `fake-indexeddb`.
- Commits: mensagem convencional (`feat:`, `fix:`, `chore:`). O Git local usa a identidade do dono do repositório.
- A CI do GitHub (`.github/workflows/ci.yml`) roda `npm run check` e `npm run build`. A Vercel faz o deploy da `main` e cria previews dos PRs. O build do Cloudflare Workers foi desconectado em 09/12/2026.

## Cuidados

- Mudar o formato dos dados exige migração versionada em `localStore` (subir `SCHEMA_VERSION`) e compatibilidade com backups (`services/backup.ts`) e com a sincronização.
- Nunca deixe o app abrir vazio por falha de armazenamento: o usuário acha que perdeu os dados e passa a editar sobre um estado errado. Prefira mostrar uma tela de erro (veja `StorageFailure` em `src/index.tsx`).
- Regras do Firestore não estão neste repositório e não foram auditadas (pendência P0).
