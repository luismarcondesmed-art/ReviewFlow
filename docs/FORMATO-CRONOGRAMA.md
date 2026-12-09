# Formato de cronograma do ReviewFlow (versão 1)

Um único formato JSON vale para três caminhos: os cronogramas prontos, os montados no app e os gerados por IA a partir de prints ou PDFs. O app valida o arquivo antes de importar (`src/domain/schedule/validate.ts`) e lista cada problema com o caminho do campo, por exemplo `blocks[2].lessons[0].date: data inválida`.

Exemplo completo e válido: [cronograma-exemplo.json](cronograma-exemplo.json).

## Estrutura

```
cronograma
└── blocks[]        semanas, módulos ou unidades, na ordem
    └── lessons[]   aulas daquele bloco, na ordem
```

### Cronograma

| Campo | Obrigatório | Descrição |
| --- | --- | --- |
| `format` | recomendado | Sempre `"reviewflow.schedule"`. |
| `version` | recomendado | Sempre `1`. |
| `id` | não | Identificador estável. Se faltar, vem do título. Importar de novo um arquivo com o mesmo `id` **atualiza** o cronograma e mantém o progresso. |
| `title` | **sim** | Nome do cronograma. |
| `description`, `source` | não | Descrição livre; origem (curso, banca, edital, professor). |
| `track` | não | `concurso`, `residencia`, `graduacao`, `vestibular`, `idiomas` ou `outro`. |
| `startDate`, `endDate`, `examDate` | não | Datas no formato `AAAA-MM-DD`. |
| `blocks` | **sim** | Lista de blocos, com ao menos um. |
| `extra` | não | Pares chave/valor (texto, número ou booleano) específicos da fonte. |

### Bloco

| Campo | Obrigatório | Descrição |
| --- | --- | --- |
| `title` | **sim** | Por exemplo "Semana 3" ou "Módulo de Cardiologia". |
| `id` | não | Gerado a partir do título se faltar. |
| `week` | não | Número da semana; `0` = estudo contínuo ao longo do plano. |
| `startDate`, `endDate` | não | `AAAA-MM-DD`. |
| `lessons` | **sim** | Lista de aulas, com ao menos uma. |

### Aula

| Campo | Obrigatório | Descrição |
| --- | --- | --- |
| `title` | **sim** | Assunto da aula. |
| `subject` | **sim** | Disciplina. |
| `id` | não | Único dentro do cronograma. Se faltar, vem de bloco + disciplina + título. Use ids próprios quando o mesmo título se repetir. |
| `area` | não | Grande área (ex.: "Clínica", "Exatas", "Direito Público"). |
| `teacher` | não | Professor. |
| `date` | não | Dia planejado, `AAAA-MM-DD`. |
| `durationMinutes` | não | Duração prevista, de 1 a 1440. |
| `priority` | não | `essential`, `high`, `medium`, `low` ou `optional`. Também aceita em português: essencial, alta, média, baixa, opcional. |
| `tags` | não | Lista de etiquetas (até 20). |
| `notes` | não | Observações (até 4.000 caracteres). |
| `link` | não | Endereço `https://` da aula ou do material. |
| `extra` | não | Como no cronograma. |

## Regras de validação

- **Erros** impedem a importação: JSON inválido, campo obrigatório ausente, data inexistente (ex.: `2027-02-30`), fim antes do início, `id` de aula repetido, versão diferente de 1, mais de 500 blocos ou 5.000 aulas.
- **Avisos** não impedem a importação; o campo é ajustado ou ignorado: prioridade ou trilha desconhecida, link que não é `http(s)`, texto longo demais (cortado), etiquetas repetidas.
- O app aceita o JSON colado direto de um chat, mesmo dentro de um bloco ` ```json `.
