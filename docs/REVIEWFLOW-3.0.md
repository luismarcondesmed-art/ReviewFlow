# ReviewFlow 3.0 — escopo e etapas

Combinado com o dono do projeto em 09/12/2026. Linha de base, pendências e métricas da 2.0: [REVIEWFLOW-3.0-PONTO-DE-PARTIDA.md](REVIEWFLOW-3.0-PONTO-DE-PARTIDA.md) (chega à `main` com o PR #4).

## Objetivo

Transformar o ReviewFlow num app pronto para o dia a dia de **qualquer estudante** (universitário, concurseiro, residência, etc.), não só para os cronogramas médicos embutidos: mais completo, direcionado à rotina de quem estuda, com todas as funções funcionando de verdade, visual moderno e menos texto na tela.

## Decisões

| Tema | Decisão |
| --- | --- |
| Público | Uso pessoal agora, aberto a outras pessoas depois. Os dados já são modelados por usuário para permitir abrir sem refazer tudo. |
| Plataformas | Web/PWA é a principal (desktop e celular). O Electron continua funcionando como está, sem recursos novos. |
| Sincronização | Firebase, com contas (login) no lugar da chave compartilhada, regras do Firestore auditadas e dados divididos em coleções. |
| IA | Sem IA dentro do app na 3.0. O app gera um **prompt copiável**: o estudante cola no ChatGPT/Claude junto com prints ou PDFs do cronograma das aulas, recebe um JSON padronizado e importa no ReviewFlow. Sem servidor, sem chave, sem custo. |
| Visual | Redesenho completo: nova identidade, fonte serifada, interface mais interativa e dinâmica, menos texto inútil, explicações atrás de um botão (ex.: ícone "?") em vez de parágrafos fixos. Usar os plugins/skills de design do Claude no processo. |
| Dados da 2.0 | Não é obrigatório abrir os dados da 2.0 sem perda. Um importador de dados antigos (parcial) fica para o fim do projeto. Até lá a 3.0 usa banco próprio e não mexe nos dados da 2.0. |

## Escopo

**Entra na 3.0**
- Cronogramas de qualquer área: presets (os atuais convertidos para o novo formato), importação de JSON e montagem do próprio cronograma no app.
- Formato JSON de cronograma documentado, versionado e validado, com mensagens de erro claras ao importar.
- Prompt de IA para gerar esse JSON a partir de prints/PDFs.
- Flashcards: baralhos, frente e verso, 4 avaliações, FSRS por cartão, importação e exportação.
- Revisão espaçada (FSRS) mantida, separando o planejamento de aulas da fila de revisão e mostrando a carga diária estimada.
- Novo design system e redesenho de todas as telas, pensado para celular desde o início.
- Base de código reescrita onde necessário: `App.tsx` e componentes divididos por domínio, `strict` ativado, dependências atualizadas, Firebase e cronogramas fora do bundle inicial, menos acoplamento entre partes.
- Cada função visível precisa funcionar de ponta a ponta e ter teste; o que não funcionar é corrigido ou removido.
- Contas no Firebase, regras auditadas, sincronização por coleções.
- Testes em celulares reais (iPhone, Android).

**Fica fora (por enquanto)**
- IA integrada ao app (upload direto, chave no servidor).
- Novos recursos no Electron.
- Lembretes com o app fechado (push com backend) — reavaliar ao fim da etapa 7.
- Monetização, planos, painel administrativo.

## Etapas

Cada etapa sai em uma branch a partir da `main`, com PR, CI verde e Auto-fix ligado. O Claude faz o merge quando a CI está verde e a mudança foi verificada.

| # | Etapa | Entrega principal |
| --- | --- | --- |
| 1 | **Fundação** | Dependências atualizadas e `npm audit` limpo (avaliar uma a uma, com atenção ao `ts-fsrs` 6), `App.tsx` dividido por domínio, `strict` nos módulos tocados, Firebase carregado sob demanda, cronogramas fora do bundle. Inventário das funções atuais: funciona / corrigir / remover. |
| 2 | **Modelo de dados 3.0** | Entidades (usuário, cronograma, aula, tema, sessão, revisão, baralho, cartão) com IDs estáveis; IndexedDB por entidade num banco novo; esquema do JSON de cronograma (versão 1) com validador e testes. |
| 3 | **Design system** | Identidade nova (tipografia serifada, cores, espaçamento, movimento), componentes base, padrão de "explicação em botão", layout responsivo. Protótipo das telas principais antes de implementar. |
| 4 | **Cronogramas** | Presets convertidos, importação de JSON, editor para montar do zero, prompt copiável para IA, carga diária estimada, separação aulas × revisões. |
| 5 | **Flashcards** | Baralhos, cartões, sessão de estudo com 4 avaliações e FSRS por cartão, importação/exportação (CSV e JSON). |
| 6 | **Contas e sincronização** | Login no Firebase, regras do Firestore no repositório e auditadas, sincronização por coleções, migração da chave compartilhada. |
| 7 | **Celular e polimento** | Testes em aparelhos reais, ajustes de PWA/offline, desempenho, acessibilidade. |
| 8 | **Importar dados da 2.0** (opcional) | Importador do que fizer sentido trazer (temas, revisões, histórico) a partir do backup ou do banco da 2.0. |

As etapas 3 e 4/5 podem se sobrepor: as telas novas de cronograma e flashcards já nascem no design system novo, em vez de reaproveitar as telas da 2.0.

## Andamento

- **Etapa 1 — Fundação**: concluída em 09/12/2026 (PR #6), com o FSRS-7. Resultado e pendências em [REVIEWFLOW-3.0-INVENTARIO.md](REVIEWFLOW-3.0-INVENTARIO.md).
- **Etapa 2 — Modelo de dados**: entidades, banco `reviewflow3` e formato de cronograma v1. Veja [MODELO-DE-DADOS-3.0.md](MODELO-DE-DADOS-3.0.md) e [FORMATO-CRONOGRAMA.md](FORMATO-CRONOGRAMA.md). O modelo novo não preserva o formato de aulas da 2.0; trazer dados antigos fica para a etapa 8.
