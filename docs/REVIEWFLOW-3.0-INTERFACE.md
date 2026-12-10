# ReviewFlow 3.0 — plano da interface

Proposta de 09/12/2026 para as etapas 4 a 9. Ponto de partida: [REVIEWFLOW-3.0.md](REVIEWFLOW-3.0.md) (escopo e as quatro abas) e o pedido do dono do projeto: interface moderna, interativa e dinâmica, fonte serifada, pouco texto, explicações atrás de um botão, pronta para o uso diário de qualquer estudante.

## 1. Para quem e para quê

O estudante abre o app em três situações, e cada uma tem uma tela principal:

| Momento | Pergunta | Onde responde |
| --- | --- | --- |
| Começo do dia (celular, 30 s) | "O que eu faço hoje e quanto tempo vai levar?" | **Hoje** |
| Hora de estudar (computador ou celular) | "Qual a próxima coisa? Me deixa focar." | **Sessão** (tela cheia, a partir de Hoje) |
| Fim da semana / antes da prova | "Estou em dia? Onde estou fraco?" | **Progresso** |

Cronograma e Revisar são lugares para organizar, não para ficar. O app precisa ser bom no gesto mais repetido: **abrir → ver o próximo item → começar → marcar como feito**, em poucos toques.

## 2. Princípios

1. **Uma ação principal por tela.** Hoje: "Começar". Revisar: "Revisar agora". Cronograma: "Importar ou montar". O resto fica secundário.
2. **Mostrar, não explicar.** Sem parágrafos fixos. Cada conceito novo (FSRS, carga do dia, prioridade) tem um botão **?** que abre uma explicação curta em popover, com um link "saiba mais".
3. **Desfazer em vez de confirmar.** Concluir, apagar e adiar acontecem na hora e mostram "Desfeito? Desfazer" por alguns segundos. Diálogos de confirmação ficam só para o que não pode voltar (apagar a conta).
4. **Nunca esperar a rede.** Toda ação aparece na hora (Firestore offline). Um indicador discreto mostra "salvo" ou "offline, vai sincronizar".
5. **Celular primeiro, teclado de primeira classe.** Polegar no celular (barra inferior, gestos); atalhos e paleta de comandos no computador.
6. **Movimento com propósito.** Transições entre telas e ao concluir algo dão continuidade; nada se mexe só para enfeitar. Respeita "reduzir movimento".
7. **Calmo e legível.** Papel, tinta e uma cor de destaque. Números com dígitos de largura fixa para não "pular".

## 3. Identidade visual (decidir no protótipo)

| Item | Proposta | Alternativas para escolher |
| --- | --- | --- |
| Texto e títulos | Serifada feita para tela: **Literata** (variável, ótima em tamanhos pequenos) | Newsreader (mais editorial), Source Serif 4 (mais neutra), Fraunces só nos títulos |
| Números, rótulos curtos, botões | Sans com dígitos tabulares: **Inter** | IBM Plex Sans, Geist |
| Base | Claro "papel" (`#f7f5f0`) e escuro "grafite" (`#141414`), automáticos pelo sistema, com opção manual | — |
| Destaque | Um verde-petróleo (`#2f5d50`) | Azul-tinta, vinho |
| Matérias | 8 cores suaves, atribuídas automaticamente e trocáveis | — |
| Prioridade | Forma e texto, não só cor (essencial ●●●, alta ●●, …) | — |
| Densidade | Confortável no celular, compacta opcional no computador | — |

Fontes servidas pelo próprio app (sem Google Fonts em tempo de execução), em subconjunto latino, com `font-display: swap`.

Tecnologia do visual: CSS próprio com os tokens acima como variáveis CSS (`src/v3/ui/tokens.css`). O Tailwind 4 ficou para depois: não convive com o Tailwind 3 da 2.0 no mesmo build. Componentes próprios em `src/v3/ui/`; Base UI ou Radix só se um componente complexo pedir (menus, combobox). `<dialog>`, Popover API e View Transitions nativos sempre que bastarem. Sem framer-motion.

## 4. Estrutura e navegação

```
Celular                          Computador (≥ 1024 px)
┌──────────────────────┐         ┌─────────┬──────────────────────────┐
│ Hoje        ⚙  ●sync │         │ Hoje    │                          │
│                      │         │ Cronogr.│   conteúdo               │
│   conteúdo           │         │ Revisar │   (até 2 colunas)        │
│                      │         │ Progres.│                          │
│              [+]     │         │         │                          │
├──────────────────────┤         │ ⌘K      │                          │
│ Hoje Crono Rev Prog  │         │ Ajustes │                          │
└──────────────────────┘         └─────────┴──────────────────────────┘
```

- **Celular:** barra de abas flutuante e translúcida embaixo (4 ícones + rótulos) com o botão de busca ao lado; Ajustes no canto superior direito.
- **Computador:** a mesma barra de abas, no topo e ao centro (como no iPad). Sem barra lateral (decisão de 10/12/2026).
- **Paleta de comandos (Ctrl/⌘ K):** buscar qualquer aula, tema ou cartão; ações rápidas ("Começar revisão", "Importar cronograma", "Tema escuro").
- **Atalhos:** `G H/C/R/P` para trocar de aba, `Espaço` começa/pausa o timer, `1–4` avaliam na revisão, `?` mostra os atalhos.
- **Endereços reais:** cada aula, tema e baralho tem URL própria (dá para favoritar e o voltar funciona).

## 5. Telas

### Hoje
- **Topo:** data, e uma barra de **carga do dia**: minutos planejados × minutos disponíveis (do perfil). Se passar do limite, aparece "Dia cheio: adiar 2 itens?" com a sugestão pronta.
- **"Próximo"** em destaque: o item mais importante agora, com botão **Começar** (abre a Sessão).
- **Lista do dia**, em dois grupos: **Aulas** (do cronograma) e **Revisões** (FSRS), cada item com matéria (cor), duração estimada e prioridade.
- **Gestos:** deslizar para a direita conclui, para a esquerda adia para amanhã; no computador, botões ao passar o mouse.
- **Atrasados:** um bloco recolhido "3 atrasados" com "Redistribuir" (reagenda sem estourar a carga dos próximos dias).
- **Vazio:** "Nada para hoje. Que tal adiantar a próxima aula?" com um botão.

### Sessão (tela cheia, a partir de Hoje)
- **Modo foco** com timer (pomodoro opcional) que grava uma Sessão de estudo ao terminar.
- **Aula:** título, link do material, notas; ao concluir, pergunta "Criar tema para revisar?" (um toque, já ligado à aula).
- **Revisão de tema:** registrar acertos/total ou só a avaliação 1–4; mostra quando será a próxima revisão antes de confirmar ("próxima em 6 dias").
- **Flashcards:** frente → toque ou Espaço vira → 4 botões grandes (De novo, Difícil, Bom, Fácil) com o intervalo previsto em cada um. Progresso no topo; "desfazer última".
- Ao fim: resumo curto (tempo, itens, próxima revisão) e volta para Hoje.

### Cronograma
- **Visões:** Lista (por bloco/semana, recolhível) e **Calendário** (semana/mês, com arrastar e soltar para remarcar).
- **Adicionar cronograma** abre três caminhos lado a lado: **Usar um pronto** (presets), **Importar arquivo/JSON** (também abrindo o `.json` direto no app ou pelo "Compartilhar" do celular) e **Gerar com IA** (copia o prompt; o estudante cola no ChatGPT/Claude com prints ou PDFs e traz o JSON de volta).
- **Pré-visualização antes de importar:** quantas aulas, matérias novas, avisos do validador, e na reimportação o que muda ("2 novas, 1 removida, progresso mantido").
- **Editor:** criar/editar blocos e aulas inline, duplicar semana, mover aulas entre dias.
- Progresso por cronograma (aulas feitas / total) e por matéria.

### Revisar
- Topo: **"Revisar agora (12)"**, que abre a Sessão com tudo que vence hoje (temas e cartões, misturados ou separados).
- **Temas:** lista por matéria com o estado de memória (nova, aprendendo, firme) e a próxima data; abrir um tema mostra notas, link, aulas de origem e histórico.
- **Baralhos:** criar, importar CSV/JSON, editar cartões em tabela; "gerar cartões com IA" pelo mesmo modelo de prompt copiável.
- Busca e filtros por matéria e por etiqueta.

### Progresso
- **Semana:** minutos estudados × planejados, por dia (barras), e sequência de dias.
- **Calendário de atividade** (mapa de calor do ano).
- **Por matéria:** tempo, aulas concluídas, acerto nas revisões, temas em risco (retenção prevista baixa).
- **Simulados:** registrar nota e ver a evolução; ligar a matérias para mostrar fraquezas.
- **Metas** simples (ex.: "10 h/semana"), ligadas aos dados reais, sem XP nem níveis.

### Ajustes
- Perfil: trilha, data da prova, **minutos disponíveis por dia da semana** (seletor visual de 7 barras).
- Revisão: retenção desejada (com ?), intervalo máximo.
- Aparência: tema, tamanho do texto, densidade, reduzir movimento.
- Conta: entrar com Google (mantendo os dados da conta anônima), exportar tudo (JSON), apagar conta.

### Primeira vez (onboarding em 3 passos, pode pular)
1. "O que você estuda?" (trilha) e data da prova (opcional).
2. "Quanto tempo por dia?" (as 7 barras, com um valor sugerido).
3. "Seu cronograma": pronto, importar, gerar com IA ou "montar depois".
Termina em Hoje já com conteúdo, sem tutorial em texto.

## 6. Componentes base (etapa 4)

Botão (primário, secundário, fantasma, perigo), campo de texto, seletor, alternador, controle segmentado, chip de matéria, indicador de prioridade, **botão "?" com popover**, toast com desfazer, folha inferior (celular) / diálogo (computador), menu, abas, item de lista com gesto, cartão (flashcard) com virar, barra de carga, timer, gráfico de barras e mapa de calor, estado vazio, esqueleto de carregamento, indicador de sincronização, paleta de comandos.

Cada componente nasce com: estados (foco, desabilitado, carregando, erro), suporte a teclado, contraste AA, alvo de toque ≥ 44 px, versões claro/escuro e uma página de demonstração (`/nova/componentes`, só em desenvolvimento).

## 7. Qualidade (vale para todas as etapas)

- **Acessibilidade:** WCAG 2.2 AA, navegação completa por teclado, leitores de tela nos fluxos principais, texto até 200% sem quebrar.
- **Desempenho:** JS inicial da 3.0 ≤ 100 kB gzip; abrir Hoje em < 1,5 s num celular intermediário; telas pesadas (calendário, gráficos) sob demanda.
- **Offline:** tudo funciona sem rede depois da primeira visita; o service worker da 3.0 entra na etapa 9.
- **Testes:** cada fluxo principal ganha um teste Playwright (desktop e celular) na etapa em que nasce.

## 8. Como chegar lá

| Etapa | Entrega de interface |
| --- | --- |
| 4 — Design system | Escolha das fontes e da cor (protótipo com 2–3 variações de Hoje), tokens no Tailwind 4, componentes base da seção 6, layout responsivo e protótipo navegável das quatro abas com dados de exemplo. |
| 5 — Cronograma | Lista, calendário, "Adicionar cronograma" (pronto, importar, IA), pré-visualização, editor. |
| 6 — Hoje | Carga do dia, "Próximo", gestos, atrasados, Sessão com timer, onboarding. |
| 7 — Revisar | Temas, baralhos, Sessão de revisão e flashcards. |
| 8 — Progresso e conta | Gráficos, simulados, metas, login Google, exportar. |
| 9 — Celular e troca | Ajustes finos em aparelhos reais, PWA da 3.0 (instalar, offline, abrir arquivos, compartilhar), paleta de comandos e atalhos completos. |

## 9. Decisões para o dono do projeto (no protótipo da etapa 4)

1. Fonte serifada: Literata, Newsreader ou Source Serif 4.
2. Cor de destaque: verde-petróleo, azul-tinta ou vinho.
3. Revisar temas e flashcards juntos numa fila única ou separados.
4. Pomodoro ligado por padrão ou só o cronômetro livre.
