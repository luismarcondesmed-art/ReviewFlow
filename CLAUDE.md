# ReviewFlow — contexto para o Claude

Organizador pessoal de estudos com revisão espaçada (FSRS-7). A 3.0 abre em `/`; a 2.0 fica arquivada em `/classico` (e é o que o app desktop carrega). PWA em React 19 + TypeScript 7 + Vite 8 (Rolldown) + Tailwind 3, com versão desktop em Electron e sincronização opcional via Firebase. Interface e documentação em português; comentários de código em inglês.

Planejamento da 3.0: escopo e etapas em [docs/REVIEWFLOW-3.0.md](docs/REVIEWFLOW-3.0.md); inventário de funções em [docs/REVIEWFLOW-3.0-INVENTARIO.md](docs/REVIEWFLOW-3.0-INVENTARIO.md); linha de base em [docs/REVIEWFLOW-3.0-PONTO-DE-PARTIDA.md](docs/REVIEWFLOW-3.0-PONTO-DE-PARTIDA.md).

## Comandos

```sh
npm ci                 # Node 24
npm run dev            # http://localhost:3000 (config de preview em .claude/launch.json)
npm run lint           # tsc --noEmit + Biome (só no código da 3.0: src/domain, src/data, src/v3, e2e)
npm test               # vitest (src/**/*.test.ts, ambiente node)
npm run check          # lint + testes + checagem do desktop — rodar antes de commitar
npm run test:e2e       # Playwright na 3.0, desktop e celular, com armazenamento em memória
npm run build          # bundle + service worker
```

- Não rode `npm run autosubmit`, `npm run submit` nem `.update.bat`: eles criam commit e fazem push sozinhos.
- `npm run deploy` publica em produção na Vercel. Só rode se o usuário pedir.
- `.npmrc` usa `legacy-peer-deps` por causa de um peer opcional do Babel 8 na cadeia do `@vitejs/plugin-react` 6.
- Neste ambiente o npm bloqueia scripts de instalação. O app web funciona assim; para o Electron, rode `npm run desktop:runtime` antes.

## Arquitetura

- 2.0 (arquivada em `/classico`, entrada `classico/index.html`, sem service worker): `src/index.tsx` aguarda `localStore.init()` e depois renderiza `App`.
- `src/App.tsx`: estado de tela e diálogos, ligando ações às telas. As regras de estudo ficam em `services/studyActions.ts` (funções puras e testadas: criar tema, concluir/editar revisão, simulados, replanejamento do FSRS); os efeitos do app (tema, PWA, lembretes, XP) em `hooks/useAppEnvironment.ts`; `ErrorBoundary` e telas lazy em `src/app/`.
- `src/hooks/index.ts` → `useSync`: dono dos dados de estudo (`topics`, `simulados`, `config`, `scheduleProgress`, `dailyNotes`). Cuida da persistência local, da mescla entre abas e da sincronização com o Firebase.
- `src/services/localStore.ts`: dados de estudo no IndexedDB (banco `reviewflow`, stores `kv` e `meta`). As leituras são síncronas, vindas de um cache; as gravações vão em lote; as abas se avisam via BroadcastChannel. Se não houver IndexedDB, usa o localStorage. Os dados de estudo nunca vão direto para o `localStorage`: use `localStore.get/set`.
- localStorage guarda só coisas pequenas: tema, barra lateral, tutorial, `reviewflow_sync_key`, `reviewflow_sync_meta:*` e o lease de sincronização.
- `src/services/syncMerge.ts` + `cloudSync.ts`: mescla por item usando `updatedAt` e marca de exclusão (`deleted`), em vez de apagar de verdade. Não remova itens de arrays: marque `deleted: true` e atualize `updatedAt`.
- `src/services/fsrsService.ts`: agendamento FSRS-7 via `ts-fsrs` 6 (`defineScheduler` + `FSRS7Model`, pesos padrão). O cartão salvo guarda `model: "fsrs-7"`; o agendamento é recalculado a partir do histórico, então trocar de modelo não exige migração. Cada conclusão gera exatamente uma revisão futura.
- `src/views/view-*.tsx`: telas carregadas sob demanda (lazy). `src/modals/`: um arquivo por modal, carregado na primeira abertura via `MountWhenOpened` (use `portal` para modais abertos de dentro de uma tela: a área de trabalho tem `transform`/`backdrop-filter` e prende `position: fixed`). `src/components/`, `src/utils/`.
- Cronogramas prontos (`medcofSchedule`, `medreviewSchedule`, `estrategiaSchedule`, `fafipaSchedule`) são dados grandes embutidos no código, cada um num chunk carregado por `services/schedulePresets.ts` (`useSchedulePreset`). Não importe esses arquivos estaticamente.
- `api/ai/[action].ts`: rota reservada que hoje responde 503. A IA fica desativada (`VITE_ENABLE_AI=false`) e não há chave de provedor no frontend.
- 3.0 (em `/`): entrada `index.html` → `src/v3/main.tsx` (React Router na raiz, quatro abas em `src/v3/pages/`, CSS neutro provisório). O React Compiler é aplicado só a `src/v3/` (`vite.config.ts`). Tipos em `src/domain/`; dados via `StudyRepository` (`src/data/`) com Firestore offline (`users/{uid}/{coleção}`, conta anônima) ou memória quando faltam as variáveis do Firebase ou com `VITE_RF3_LOCAL=true`. Ler dados na tela com `useCollection`. `src/data/syncedRepository.ts` guarda as coleções em memória, abre com uma cópia no localStorage e sincroniza só o que mudou (`serverAt`); exclusão é lápide (`deleted: true`), nunca apagar o documento. Não leia do servidor direto: cada documento lido gasta cota do plano Spark. Sem importar dados da 2.0. Links antigos `/nova/*` redirecionam para `/*` (`vercel.json` e plugin `siteRoutes` no Vite). Service worker da 3.0 em `/sw.js` (gerado no build a partir de `pwa/sw.template.js`, só em produção; substitui o Workbox da 2.0 e apaga os caches dele); `/nova/sw.js` é um worker que se remove. Manifesto em `public/manifest.webmanifest`. `e2e/a11y.spec.ts` audita WCAG 2.1 AA com axe: cores novas precisam de 4,5:1. Plano em [docs/REVIEWFLOW-3.0.md](docs/REVIEWFLOW-3.0.md); modelo em [docs/MODELO-DE-DADOS-3.0.md](docs/MODELO-DE-DADOS-3.0.md).
- Painéis globais da 3.0 (`src/v3/overlays.tsx`, acessados por `useOverlays` de `overlayContext.ts`): aula, tema, revisão, registro, treino, flashcard e busca abrem de qualquer tela; não crie cópias por página. Links de matéria usam `SubjectLink`/`subjectPath` (`/materia/:id`); filtros de lista ficam na URL com `useParam` (`?materia=`, `?mostrar=`, `?dia=` na Agenda), para outras telas abrirem já filtradas.
- Lembretes (Web Push) da 3.0: `src/domain/reminders.ts` (regras compartilhadas), `src/v3/data/reminders.ts` e `reminderSync.ts` (inscrição e resumo), `api/push/` (envio agendado em `vercel.json`, teste e status) e `api/_lib/`. O servidor só lê `pushDevices` e `reminderDigests`; sem `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `FIREBASE_SERVICE_ACCOUNT` a seção fica oculta. Imports usados por `api/` levam extensão `.js` (rodam como ESM nativo na Vercel).
- `desktop/`: Electron (`main.cjs`, `security.cjs` com testes `node --test`).

## Convenções

- O repositório guarda LF; no Windows a cópia de trabalho usa CRLF (`core.autocrlf=true`). Edições por script devem lidar com `\r\n`.
- TypeScript com `strict: true` (lib ES2022). Código novo sem `any`.
- Código novo da 3.0 passa no Biome (`biome.json`); ao criar pastas da 3.0, inclua-as em `files.includes`.
- Testes ficam ao lado do serviço (`*.test.ts`). Para IndexedDB use `fake-indexeddb`.
- Commits: mensagem convencional (`feat:`, `fix:`, `chore:`). O Git local usa a identidade do dono do repositório.
- A CI do GitHub (`.github/workflows/ci.yml`) roda `npm run check`, `npm run build` e os testes de ponta a ponta. A Vercel faz o deploy da `main` e cria previews dos PRs. O build do Cloudflare Workers foi desconectado em 09/12/2026.

## Cuidados

- Mudar o formato dos dados exige migração versionada em `localStore` (subir `SCHEMA_VERSION`) e compatibilidade com backups (`services/backup.ts`) e com a sincronização.
- Nunca deixe o app abrir vazio por falha de armazenamento: o usuário acha que perdeu os dados e passa a editar sobre um estado errado. Prefira mostrar uma tela de erro (veja `StorageFailure` em `src/index.tsx`).
- Regras do Firestore em `firebase/firestore.rules` (2.0 + 3.0), publicadas em 09/12/2026. Mudou o arquivo? Publique de novo no console (ou `firebase deploy --only firestore:rules`) e teste os casos de permissão.
- Datas do dia: use `toLocalDateStr` (2.0) ou `localDate` (3.0, `src/domain/dates.ts`). Nunca `toISOString()` para obter o dia: é UTC e vira o dia seguinte depois das 21h em Brasília.
