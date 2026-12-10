# ReviewFlow 3.0 — revisão por questões e plano por edital

Proposta de 10/12/2026 para as etapas 5 e 6. O app não serve só para aulas: a unidade de estudo é o **tema** (um assunto do edital, uma aula, um capítulo), e a revisão é feita **resolvendo questões**.

## 1. Revisão por questões (etapa 5)

Por que questões: recuperar a resposta ativamente (testar-se) fixa mais do que reler, e espaçar as revisões no tempo evita o esquecimento. O FSRS-7 decide **quando** revisar; as questões dizem **quanto você lembrou**.

Como funciona:

1. **Tema**: nasce de uma aula concluída, de um item do edital ou à mão. Cada tema tem matéria, importância e o estado de memória do FSRS-7.
2. **Primeiro estudo**: ao concluir a aula ou o tópico, o tema entra na fila de revisões.
3. **Revisão no dia marcado**: você resolve um bloco de questões do tema (de qualquer banco: Qconcursos, TEC, MedCof, livro) e registra **acertos/total** (e, se quiser, o tempo).
4. **Nota do FSRS-7 a partir do acerto**, com ajuste manual se a sensação foi outra:

   | Acerto | Nota FSRS | Efeito |
   | --- | --- | --- |
   | abaixo de 50% | De novo | volta em 1–2 dias |
   | 50–69% | Difícil | intervalo curto |
   | 70–89% | Bom | intervalo normal |
   | 90% ou mais | Fácil | intervalo longo |

   Com poucas questões (menos de 5), o app pergunta a nota em vez de calcular.
5. **Próxima revisão**: o FSRS-7 calcula a data pela retenção desejada (Ajustes). Os intervalos crescem a cada acerto: revisão a longo prazo.
6. **Caderno de erros**: em cada revisão dá para anotar o que errou. As anotações aparecem na próxima revisão do tema.

O modelo de dados já prevê isso: `Review.questions = { total, correct }` e `Topic.memory` (estado do FSRS). Simulados continuam separados (prova inteira) e podem marcar temas com dificuldade, que ganham prioridade.

## 2. Plano por edital (etapa 6)

Você fornece a lista de conteúdos e o app monta um plano adaptado à sua realidade.

**Entrada**

- O conteúdo programático do edital: colar o texto ou enviar o PDF.
- Data da prova (prazo) e período-alvo: quando quer terminar a 1ª passada (por exemplo, 4 semanas antes da prova, para sobrar tempo só de revisão).
- Horas por dia da semana (já existe em Ajustes).
- Peso de cada disciplina (número de questões ou peso na prova), se o edital informar.

**Conversão**

- O texto vira uma árvore **disciplina → tópico**. Cada tópico vira um tema.
- Caminho sem IA, que funciona offline: um leitor separa o texto pelos padrões comuns de edital (numeração "1.", "1.1", ponto e vírgula, ponto final). Você revisa na tela e corrige.
- Caminho com IA: a IA junta tópicos pequenos demais, quebra os grandes e sugere a importância (incidência histórica da banca). Ver a decisão pendente na seção 4.

**Plano gerado**

- **Ordem**: disciplinas intercaladas (não uma de cada vez), começando pelos tópicos de maior importância e peso.
- **Distribuição**: os tópicos novos ocupam o tempo livre de cada dia, depois de descontar o tempo previsto das revisões do FSRS.
- **Número de revisões**: não é fixo. O FSRS-7 decide pelo desempenho. Antes da prova, o app limita os intervalos para que todo tema seja revisto ao menos uma vez nas últimas semanas (reta final).
- **Importância** muda a retenção desejada por tema: tópicos de peso alto usam retenção maior (revisões mais frequentes); tópicos de peso baixo, menor.
- **Replanejar sozinho**: se você atrasar, o plano empurra os novos e mantém as revisões. Se a carga não couber até a prova, o app avisa e sugere cortar os tópicos de menor peso.

**Acompanhamento**

- Visto / falta por disciplina e no total, ponderado pelo peso.
- Domínio por tema (retenção estimada pelo FSRS) e acerto em questões por disciplina.
- Previsão: "no ritmo atual, a 1ª passada termina em …".

## 3. Ordem das etapas

1. **Etapa 5 — Temas e revisão por questões**: temas, aba Revisar, registro de acertos/total, nota do FSRS-7, caderno de erros, temas a partir de aulas concluídas, anotações por tema.
2. **Etapa 6 — Plano por edital**: leitor de edital, árvore de temas com peso, gerador de plano com prazo e período-alvo, reta final, painel visto/falta.
3. Depois seguem Cronograma completo, Hoje completo (foco/temporizador), Progresso e conta, e Celular e troca, como em [REVIEWFLOW-3.0.md](REVIEWFLOW-3.0.md).

## 4. Decisão pendente: IA dentro do app

Hoje a IA está desligada e não há chave de provedor no app. Para a conversão do edital há dois caminhos:

- **Sem custo**: leitor local mais o prompt copiável (você cola no ChatGPT ou no Claude e importa o resultado).
- **Integrada**: a rota `api/ai` passa a chamar um modelo (Claude, por exemplo) com uma chave guardada na Vercel. É mais prático, mas tem custo por uso e exige definir um limite.

A etapa 6 começa pelo caminho sem custo; a IA integrada entra quando o dono do projeto decidir.
