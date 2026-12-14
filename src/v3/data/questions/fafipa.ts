import type { BankQuestion } from './bank';

// Questions in the style of Fundação FAFIPA, written for the 2.0 study bank (not past exam papers).
// Loaded on demand by bank.ts; do not import this file statically.

export const FAFIPA_QUESTIONS: BankQuestion[] = [
  {
    id: "port-4000206882",
    area: "portugues",
    subtopic: "Regras de Acentuação Gráfica (Oxítonas, Paroxítonas e Proparoxítonas)",
    statement: "Em um dos textos, o autor discute: \"...ao mesmo tempo, de suportar as dores diárias da sobrevivência... pois desde que nascemos as pedras espreitam nosso caminho... Não só os da periferia geográfica... Aliás, ser artista neste país não é um privilégio...\".\n\nTodos os vocábulos abaixo, retirados do texto, recebem o acento gráfico em razão da mesma regra de acentuação, EXCETO:",
    options: [
      {
        letter: "A",
        text: "diárias"
      },
      {
        letter: "B",
        text: "sobrevivência"
      },
      {
        letter: "C",
        text: "geográfica"
      },
      {
        letter: "D",
        text: "privilégio"
      }
    ],
    answer: "C",
    explanation: "Os vocábulos \"di-á-rias\", \"so-bre-vi-vên-cia\" e \"pri-vi-lé-gio\" são acentuados pela regra das paroxítonas terminadas em ditongo oral crescente (eventualmente tratadas como proparoxítonas eventuais). Já \"geo-grá-fi-ca\" diverge das demais porque é proparoxítona pura, e toda palavra proparoxítona é obrigatoriamente acentuada.",
    tip: "Bancas de concursos adoram opor paroxítonas terminadas em ditongo crescente a proparoxítonas legítimas. Lembre-se: toda proparoxítona é acentuada!"
  },
  {
    id: "port-4000206895",
    area: "portugues",
    subtopic: "Emprego do Hífen e Novo Acordo Ortográfico",
    statement: "Quanto às regras de ortografia e emprego do hífen conforme o Novo Acordo Ortográfico, assinale a alternativa em que há uma palavra grafada INCORRETAMENTE:",
    options: [
      {
        letter: "A",
        text: "super-homem, sobrenatural, cosseno."
      },
      {
        letter: "B",
        text: "cooperador, coexistente, agroindustrial."
      },
      {
        letter: "C",
        text: "anti-inflacionário, pan-americano, autoescola."
      },
      {
        letter: "D",
        text: "girassol, hiper-ativo, recém-casado."
      }
    ],
    answer: "D",
    explanation: "A grafia incorreta é \"hiper-ativo\". Com o prefixo \"hiper-\", só se utiliza hífen se o segundo elemento iniciar por \"h\" ou por \"r\" (ex.: hiper-humano, hiper-resistente). Diante de vogal, junta-se sem hífen: \"hiperativo\". Nas outras alternativas todas estão corretas: super-homem (prefixo + h), anti-inflacionário (vogais iguais com hífen), autoescola (vogais diferentes sem hífen).",
    tip: "Regra geral do hífen com prefixos: letras iguais se separam com hífen (anti-inflacionário, micro-ondas); letras diferentes se unem sem hífen (autoescola, semiaberto); antes de H sempre tem hífen."
  },
  {
    id: "port-4000198769",
    area: "portugues",
    subtopic: "Homônimos, Parônimos e Expressões Problemáticas",
    statement: "A frase abaixo em que a grafia da palavra sublinhada está CORRETA é:",
    options: [
      {
        letter: "A",
        text: "Não vejo porque os homens que creem em elétrons devam considerar-se menos crédulos do que os homens que creem em anjos."
      },
      {
        letter: "B",
        text: "As universidades são lugares aonde os cascalhos são polidos e os brilhantes embaciados;"
      },
      {
        letter: "C",
        text: "A educação deve ter algo haver com a tolice dominante nas crianças;"
      },
      {
        letter: "D",
        text: "Nem todos os professores estão afim de fazer seus alunos progredir;"
      },
      {
        letter: "E",
        text: "Ao invés de falar, o inteligente caça."
      }
    ],
    answer: "E",
    explanation: "Em \"Ao invés de falar\", a expressão indica oposição exata (falar vs caçar/calar), estando perfeitamente empregada. Erros das demais: A) \"por que\" em pergunta indireta deve ser separado; B) \"lugares onde\" (sem movimento, não \"aonde\"); C) deve ser \"algo a ver com\"; D) locução \"a fim de\" (finalidade/interesse) escreve-se separada, pois \"afim\" junto significa semelhante.",
    tip: "\"A fim de\" = com o intuito de. \"Ao invés de\" = oposição estrita. \"Em vez de\" = em lugar de (serve para oposição ou mera substituição)."
  },
  {
    id: "port-4000195161",
    area: "portugues",
    subtopic: "Processos de Derivação e Semântica de Prefixos",
    statement: "Considere o poema \"O rio da minha terra\": \"Nas solidões das noites enluaradas / a maldição de Crispim desce / sobre as águas encrespadas...\".\n\nConsiderado no contexto do poema, o prefixo \"en-\", constituinte de \"enluaradas\" e \"encrespadas\", apresenta, respectivamente, efeito semântico semelhante nas palavras:",
    options: [
      {
        letter: "A",
        text: "enterradas e enraizadas."
      },
      {
        letter: "B",
        text: "ensacadas e engarrafadas."
      },
      {
        letter: "C",
        text: "enfeitiçadas e enroladas."
      },
      {
        letter: "D",
        text: "enlatadas e ensimesmadas."
      },
      {
        letter: "E",
        text: "encaixadas e enchidas."
      }
    ],
    answer: "C",
    explanation: "O prefixo \"en-\" expressa a ideia de passagem para um estado ou transformação provocada: \"enluaradas\" (iluminadas pela lua, enfeitiçadas pela luz da lua) e \"encrespadas\" (que se tornaram crespas, enroladas/onduladas em ondas). Nas outras alternativas o prefixo atua como locativo (\"pôr dentro de\": em terra, em saco, em lata, em caixa).",
    tip: "Prefixos parassintéticos (en-...-ar) podem denotar localização física (ensacar = pôr no saco) ou mudança/atribuição de estado (entristecer, enfeitiçar)."
  },
  {
    id: "port-4000206873",
    area: "portugues",
    subtopic: "Processos de Formação de Palavras: Parassíntese e Sufixação",
    statement: "Considerando-se o vocábulo destacado em \"Centro de Envelhecimento Cognitivo e Epidemiologia Cognitiva\", é possível notar que foi constituído a partir dos seguintes processos formadores:",
    options: [
      {
        letter: "A",
        text: "prefixação e aglutinação."
      },
      {
        letter: "B",
        text: "parassíntese e sufixação."
      },
      {
        letter: "C",
        text: "justaposição e prefixação."
      },
      {
        letter: "D",
        text: "hibridismo e sufixação."
      },
      {
        letter: "E",
        text: "aglutinação e parassíntese."
      }
    ],
    answer: "B",
    explanation: "A palavra \"envelhecimento\" tem como raiz \"velho\". Primeiro formou-se o verbo \"envelhecer\" por derivação parassintética (en- + velh- + -ecer, onde não existem isoladamente *envelho nem *velhecer). A seguir, agregou-se o sufixo nominal formador de ação \"-mento\" (envelhecer + mento), configurando sufixação sobre base parassintética.",
    tip: "Na derivação parassintética, o acréscimo simultâneo de prefixo e sufixo é obrigatório: se você retirar um deles, a palavra resultante não existe no vocabulário."
  },
  {
    id: "port-4000195106",
    area: "portugues",
    subtopic: "Transposição de Voz Ativa para Voz Passiva Analítica",
    statement: "Considere a oração: \"Harold Bloom descreve as razões que marcam a relação entre escritores de diferentes gerações.\"\n\nTranspondo-se a oração principal para a voz passiva, a forma verbal resultante será:",
    options: [
      {
        letter: "A",
        text: "são descritas."
      },
      {
        letter: "B",
        text: "descreve-se."
      },
      {
        letter: "C",
        text: "descrito."
      },
      {
        letter: "D",
        text: "tinha sido descrito."
      },
      {
        letter: "E",
        text: "eram descritas."
      }
    ],
    answer: "A",
    explanation: "Na transposição de voz ativa para passiva analítica: 1) O objeto direto (\"as razões\") vira o sujeito paciente (feminino plural); 2) O verbo auxiliar \"ser\" assume o mesmo tempo e modo do verbo ativo (\"descreve\" = presente do indicativo -> \"são\"); 3) O particípio concorda em gênero e número com o novo sujeito -> \"descritas\". Resultado: \"As razões são descritas por Harold Bloom\".",
    tip: "Regra infalível de transposição verbal: o tempo verbal do verbo principal ativo torna-se o tempo do verbo auxiliar SER na passiva analítica!"
  },
  {
    id: "port-4000195112",
    area: "portugues",
    subtopic: "Uniformidade de Tempo e Modo Verbal no Período",
    statement: "Os verbos que se encontram nos mesmos tempo e modo estão reunidos em:",
    options: [
      {
        letter: "A",
        text: "Mas o que experimentava naquele momento era diferente"
      },
      {
        letter: "B",
        text: "mas era como se já tivessem sido amigos a vida inteira"
      },
      {
        letter: "C",
        text: "Um amigo é alguém com quem estivemos desde sempre."
      },
      {
        letter: "D",
        text: "Repetia para si mesmo: “tenho um amigo”."
      },
      {
        letter: "E",
        text: "Dei-me conta da coisa rara que é a amizade."
      }
    ],
    answer: "A",
    explanation: "Em \"experimentava\" e \"era\", ambas as formas verbais estão conjugadas no Pretérito Imperfeito do Modo Indicativo. Nas demais alternativas há mistura de tempos: B) \"era\" (pret. imperf. ind.) e \"tivessem sido\" (pret. mais-que-perf. composto do subjuntivo); C) \"é\" (presente) e \"estivemos\" (pret. perfeito); D) \"repetia\" (imperfeito) e \"tenho\" (presente); E) \"dei\" (perfeito) e \"é\" (presente).",
    tip: "Ao buscar verbos no mesmo tempo/modo, classifique cada um: desinências -va, -ia indicam pretérito imperfeito do indicativo."
  },
  {
    id: "port-4000195170",
    area: "portugues",
    subtopic: "Correlação Verbal entre Modos Indicativo e Subjuntivo",
    statement: "Considere o período: \"Todavia, também somos bastante desprovidos de imaginação, e raramente − exceto quando crianças ou se somos poetas − logramos conceber mais do que meras duplicações dos acontecimentos...\"\n\nNuma nova redação, mantém-se a adequada correlação entre os tempos e modos verbais da frase acima substituindo-se os verbos sublinhados por:",
    options: [
      {
        letter: "A",
        text: "seremos, seríamos, lográvamos"
      },
      {
        letter: "B",
        text: "somos, fomos, lográvamos"
      },
      {
        letter: "C",
        text: "éramos, formos, lograríamos"
      },
      {
        letter: "D",
        text: "fôramos, fôramos, lográssemos"
      },
      {
        letter: "E",
        text: "fomos, fôssemos, logramos"
      }
    ],
    answer: "E",
    explanation: "A oração condicional introduzida por \"se\" demanda pretérito imperfeito do subjuntivo (\"se fôssemos poetas\"), harmonizando-se no pretérito com a oração de fato pretérito (\"fomos desprovidos\") e a ação concomitante expressa no pretérito perfeito/presente histórico (\"logramos\"). As outras alternativas geram anomalias lógicas (ex.: \"se seríamos\" é erro crasso; \"se formos\" requer futuro do presente, não pretérito imperfeito).",
    tip: "Emprego clássico de hipótese condicional: \"Se eu tivesse/fizesse (imperfeito do subjuntivo), eu teria/faria (futuro do pretérito)\". Nunca use futuro do pretérito com a conjunção \"se\"!"
  },
  {
    id: "port-4000198768",
    area: "portugues",
    subtopic: "Diferenciação de Voz Passiva vs Estrutura Ativa/Predicativa",
    statement: "A frase abaixo que, ao CONTRÁRIO das demais, NÃO apresenta uma estrutura na voz passiva é:",
    options: [
      {
        letter: "A",
        text: "Avalia-se a inteligência de um indivíduo pela quantidade de incertezas que ele é capaz de suportar;"
      },
      {
        letter: "B",
        text: "Má é uma opinião que não pode ser mudada;"
      },
      {
        letter: "C",
        text: "Um problema está, de início, resolvido, se está bem colocado;"
      },
      {
        letter: "D",
        text: "Se você quiser ser uma ponte, precisa estar preparado para ser pisado;"
      },
      {
        letter: "E",
        text: "De erro em erro descobre-se a verdade inteira."
      }
    ],
    answer: "C",
    explanation: "Na opção C, \"está resolvido\" indica o estado resultante do problema (verbo de ligação \"estar\" + predicativo do sujeito \"resolvido\"), não uma ação passiva analítica praticada por um agente. Já nas demais: A) \"avalia-se\" (passiva sintética = a inteligência é avaliada); B) \"pode ser mudada\" (locução passiva); D) \"ser pisado\" (passiva analítica); E) \"descobre-se\" (passiva sintética = a verdade é descoberta).",
    tip: "Cuidado: verbo \"estar\" + particípio frequentemente expressa estado resultante (predicativo), enquanto \"ser\" + particípio expressa o processo dinâmico da voz passiva."
  },
  {
    id: "port-4000195165",
    area: "portugues",
    subtopic: "Identificação de Sujeito e Objeto Direto em Orações Invertidas",
    statement: "Considere os versos:\n\"Pois tão irado e tão potente fez-se o rio\nque todo um povo se juntou para enfrentá-lo\"\n\nOs termos sublinhados nos versos acima (\"o rio\" e \"-lo\") exercem, respectivamente, a função sintática de:",
    options: [
      {
        letter: "A",
        text: "objeto indireto e objeto direto."
      },
      {
        letter: "B",
        text: "sujeito e objeto direto."
      },
      {
        letter: "C",
        text: "objeto direto e sujeito."
      },
      {
        letter: "D",
        text: "objeto direto e objeto indireto."
      },
      {
        letter: "E",
        text: "sujeito e objeto indireto."
      }
    ],
    answer: "B",
    explanation: "Na oração \"fez-se o rio\" (o rio se tornou irado e potente), \"o rio\" é o termo sobre o qual se faz a declaração, isto é, o sujeito da oração. Já em \"para enfrentá-lo\", o verbo transitivo direto \"enfrentar\" exige complemento sem preposição; o pronome oblíquo \"lo\" retoma \"o rio\" exercendo a função de objeto direto.",
    tip: "Os pronomes oblíquos átonos o, a, os, as (e suas variantes lo, la, no, na) funcionam sempre como Objeto Direto quando complementam verbos transitivos diretos."
  },
  {
    id: "port-4000206880",
    area: "portugues",
    subtopic: "Transitividade Verbal: Objeto Direto e Objeto Indireto",
    statement: "Assinale a alternativa que apresenta a correta classificação sintática dos fragmentos numerados na oração:\n\"(01) O júri concedeu (02) à Liebeck (03) o equivalente a dois dias de receita de vendas de café.\"",
    options: [
      {
        letter: "A",
        text: "(01) sujeito – (02) objeto direto – (03) complemento nominal."
      },
      {
        letter: "B",
        text: "(01) predicativo do sujeito – (02) complemento nominal – (03) objeto direto."
      },
      {
        letter: "C",
        text: "(01) sujeito – (02) objeto indireto – (03) objeto direto."
      },
      {
        letter: "D",
        text: "(01) objeto indireto – (02) complemento nominal – (03) sujeito."
      },
      {
        letter: "E",
        text: "(01) complemento nominal – (02) sujeito – (03) predicativo do sujeito."
      }
    ],
    answer: "C",
    explanation: "O verbo \"conceder\" é transitivo direto e indireto (VTDI - quem concede, concede algo a alguém). (01) \"O júri\" é quem pratica a ação = sujeito; (02) \"à Liebeck\" é o destinatário preposicionado = objeto indireto; (03) \"o equivalente...\" é o complemento sem preposição = objeto direto.",
    tip: "VTDI sempre exige um complemento sem preposição (OD) e outro com preposição (OI). Não existem dois complementos diretos nem dois indiretos para um mesmo verbo."
  },
  {
    id: "port-4000206897",
    area: "portugues",
    subtopic: "Predicativo do Sujeito, Predicado Nominal e Adjunto Adnominal",
    statement: "Analise as afirmativas sobre o enunciado: \"A vida é singular ao tempo, pois que o tempo é eterno, e a criatura humana é botão de rosa, matéria orgânica falível na passagem do eterno\".\n\nI. O vocábulo \"singular\" funciona como predicativo do sujeito.\nII. Há a presença de predicados nominais em todas as orações do período composto.\nIII. O vocábulo \"humana\" funciona como complemento nominal.\nIV. As palavras \"orgânica\" e \"falível\" funcionam como adjuntos adnominais.\n\nAssinale a alternativa correta:",
    options: [
      {
        letter: "A",
        text: "Apenas as afirmativas II, III e IV estão corretas."
      },
      {
        letter: "B",
        text: "Apenas as afirmativas I, II e IV estão corretas."
      },
      {
        letter: "C",
        text: "Apenas as afirmativas I, II e III estão corretas."
      },
      {
        letter: "D",
        text: "Apenas as afirmativas I, III e IV estão corretas."
      }
    ],
    answer: "B",
    explanation: "I está correta: \"singular\" é predicativo do sujeito \"a vida\" ligado pelo verbo \"é\". II está correta: todas as 3 orações utilizam verbo de ligação \"é\" acompanhado de predicativo (\"singular\", \"eterno\", \"botão de rosa\"), logo todos são predicados nominais. III está incorreta: \"humana\" é adjetivo sem preposição caracterizando \"criatura\", logo é adjunto adnominal (o complemento nominal seria obrigatoriamente preposicionado). IV está correta: \"orgânica\" e \"falível\" qualificam o substantivo \"matéria\", atuando como adjuntos adnominais.",
    tip: "Complemento nominal liga-se a substantivo abstrato, adjetivo ou advérbio e é SEMPRE preposicionado com sentido passivo. Se não tiver preposição, é adjunto adnominal!"
  },
  {
    id: "port-4000206885",
    area: "portugues",
    subtopic: "Aposto Explicativo e Vocativo",
    statement: "A Sintaxe estuda a disposição e relação que as palavras exercem dentro de um enunciado ou texto. A este respeito, assinale a alternativa que apresenta corretamente a função sintática da expressão sublinhada em: \"O diretor médico da Dasa, Gustavo Campana, lembrou que 80% das 8 mil doenças consideradas raras têm origem genética\":",
    options: [
      {
        letter: "A",
        text: "Aposto"
      },
      {
        letter: "B",
        text: "Sujeito"
      },
      {
        letter: "C",
        text: "Vocativo"
      },
      {
        letter: "D",
        text: "Complemento Nominal"
      }
    ],
    answer: "A",
    explanation: "A expressão entre vírgulas \"Gustavo Campana\" tem valor substantivo que identifica e esclarece o termo substantivo antecedente (\"O diretor médico da Dasa\"), caracterizando um aposto explicativo.",
    tip: "O aposto explica ou especifica um termo substantivo antecedente e pode ser retirado da oração sem quebrar a estrutura sintática; já o vocativo é um chamamento/invocação e não pertence nem ao sujeito nem ao predicado."
  },
  {
    id: "port-4000195162",
    area: "portugues",
    subtopic: "Orações Subordinadas Adverbiais: Finais e Consecutivas",
    statement: "Considere os trechos do texto \"O rio de minha terra\":\n\"Um dia ele deixou o monótono caminhar de corpo mole para subir as poucas rampas do seu cais.\"\n\"Pois tão irado e tão potente fez-se o rio que todo um povo se juntou para enfrentá-lo.\"\n\nNo contexto em que aparecem, as orações sublinhadas transmitem, respectivamente, ideias de:",
    options: [
      {
        letter: "A",
        text: "finalidade e consequência."
      },
      {
        letter: "B",
        text: "condição e concessão."
      },
      {
        letter: "C",
        text: "proporcionalidade e conformidade."
      },
      {
        letter: "D",
        text: "temporalidade e comparação."
      },
      {
        letter: "E",
        text: "causa e explicação."
      }
    ],
    answer: "A",
    explanation: "\"Para subir as poucas rampas...\" é oração reduzida de infinitivo com valor de finalidade (objetivo da ação de deixar o caminhar). Já em \"tão irado... que todo um povo se juntou\", a correlação \"tão... que\" introduz o resultado/efeito da intensidade da ira do rio, configurando oração subordinada adverbial consecutiva.",
    tip: "A correlação intensiva (tão... que, tanto... que, tamanho... que) sempre introduz oração subordinada adverbial consecutiva!"
  },
  {
    id: "port-4000206924",
    area: "portugues",
    subtopic: "Orações Subordinadas Substantivas Objetivas Diretas",
    statement: "Analise o trecho destacado a seguir e assinale a alternativa que classifica corretamente a oração nele sublinhada:\n\"Não diga à sua mãe que eu falei isso\".",
    options: [
      {
        letter: "A",
        text: "Oração Subordinada Substantiva Subjetiva."
      },
      {
        letter: "B",
        text: "Oração Subordinada Adjetiva Explicativa."
      },
      {
        letter: "C",
        text: "Oração Subordinada Substantiva Objetiva Direta."
      },
      {
        letter: "D",
        text: "Oração Subordinada Adverbial de Companhia."
      }
    ],
    answer: "C",
    explanation: "O verbo principal \"dizer\" é transitivo direto e indireto. A quem não diga? À sua mãe (objeto indireto). Não diga o quê? \"Que eu falei isso\" (equivale a: não diga ISSO). Por ser substituível por \"isso\" e exercer a função de objeto direto do verbo \"diga\", classifica-se como Oração Subordinada Substantiva Objetiva Direta.",
    tip: "Macete infalível para oração subordinada substantiva: substitua a oração inteira introduzida por \"que/se\" pelo pronome \"ISSO\". Se couber com sentido (Não diga à sua mãe ISSO), ela é substantiva!"
  },
  {
    id: "port-4000206860",
    area: "portugues",
    subtopic: "Paralelismo Sintático na Coordenação",
    statement: "O período: \"Por meio do último decreto, solicitou-se a saída dos moradores e que demolissem as construções.\" possui uma falha em sua estruturação que seria resolvida com a seguinte reescritura:",
    options: [
      {
        letter: "A",
        text: "Por meio do último decreto, foram solicitadas a saída dos moradores e que demolissem as construções."
      },
      {
        letter: "B",
        text: "Por meio do último decreto, solicitou-se a saída dos moradores e a demolição das construções."
      },
      {
        letter: "C",
        text: "Solicitou-se, por meio do último decreto, a saída dos moradores e que demolissem as construções."
      },
      {
        letter: "D",
        text: "Solicitaram-se, por meio do último decreto, a saída dos moradores e que demolissem as construções."
      },
      {
        letter: "E",
        text: "Por meio do último decreto, foi solicitada a saída dos moradores e que demolissem as construções."
      }
    ],
    answer: "B",
    explanation: "A frase original quebra o paralelismo sintático porque coordena um sintagma nominal (\"a saída dos moradores\") com uma oração desenvolvida (\"e que demolissem as construções\"). Para manter a simetria gramatical, ambos os termos coordenados devem ter a mesma forma gramatical: dois sintagmas nominais (\"a saída dos moradores e a demolição das construções\") ou duas orações (\"que os moradores saíssem e que demolissem as construções\").",
    tip: "Paralelismo sintático exige estruturas coordenadas simétricas: substantivo com substantivo, oração com oração, infinitivo com infinitivo."
  },
  {
    id: "port-4000195153",
    area: "portugues",
    subtopic: "Concordância Verbal com Pronomes e Sujeitos Compostos/Invertidos",
    statement: "As normas de concordância verbal encontram-se plenamente observadas na frase:",
    options: [
      {
        letter: "A",
        text: "Aos melancólicos, a menos que fossem grandes artistas, ninguém perdoava sua condição infeliz."
      },
      {
        letter: "B",
        text: "Convêm evitar os chatos, mas é justo que não se os confundam com os melancólicos criativos."
      },
      {
        letter: "C",
        text: "Nas mais variadas artes destacam-se o desempenho superior dos grandes criadores melancólicos."
      },
      {
        letter: "D",
        text: "A realização plena das formas artísticas trazem consigo o prazer estética, que se sobrepõe à melancolia de fundo."
      },
      {
        letter: "E",
        text: "Chaplin encarnou-se em Carlitos, e à poesia de ambos vieram-se render-se a plateia de todos os cinemas."
      }
    ],
    answer: "A",
    explanation: "Em A, o sujeito \"ninguém\" é singular e o verbo \"perdoava\" concorda perfeitamente no singular; a oração adverbial \"a menos que fossem\" concorda com \"grandes artistas\". Erros das demais: B) \"Convém\" (singular para oração subjetiva infinitiva); C) \"destaca-se o desempenho\" (sujeito singular posposto); D) \"A realização plena... traz\" (núcleo singular); E) \"veio render-se a plateia\" (sujeito singular).",
    tip: "Em orações com o verbo antes do sujeito, atente-se ao núcleo real do sujeito paciente/agente para não concordar erroneamente com o adjunto."
  },
  {
    id: "port-4000195175",
    area: "portugues",
    subtopic: "Voz Passiva Sintética e Flexão Obrigatória no Plural",
    statement: "O verbo indicado entre parênteses deverá flexionar-se numa forma do PLURAL para integrar adequadamente a frase:",
    options: [
      {
        letter: "A",
        text: "Muitos dos anseios aos quais se (curvar) são na verdade caprichos dele, como o de habitar uma ilha."
      },
      {
        letter: "B",
        text: "Velhas perguntas imaginosas a toda hora se (formular), só para se avaliar o caráter de quem responde."
      },
      {
        letter: "C",
        text: "As ilhas em que se (imaginar) viver dias tranquilos podem propiciar surpresas desagradáveis."
      },
      {
        letter: "D",
        text: "Todas as suas aspirações (poder) uma ilha proporcionar-lhe caso ele não temesse o mar."
      },
      {
        letter: "E",
        text: "A muitos curiosos (intrigar) esse tipo de pergunta especulativa, que pretende revelar algo íntimo do próximo."
      }
    ],
    answer: "B",
    explanation: "Em B, temos voz passiva sintética: \"Velhas perguntas imaginosas... se formulam\" (= velhas perguntas são formuladas). O sujeito paciente é plural (\"Velhas perguntas imaginosas\"), exigindo a flexão do verbo no plural: \"formulam\". Nas outras: A) sujeito de curvar é ele (se curva); C) sujeito oracional \"viver dias tranquilos\" deixa o verbo no singular (se imagina); D) sujeito é \"uma ilha\" (pode); E) sujeito é \"esse tipo de pergunta\" (intriga).",
    tip: "Com o pronome apassivador \"se\" + VTD, o substantivo que o acompanha é o sujeito paciente. Se o substantivo estiver no plural, o verbo TEM de ir para o plural: \"Alugam-se casas\", \"Formulam-se perguntas\"."
  },
  {
    id: "port-4000206878",
    area: "portugues",
    subtopic: "Concordância Nominal e Nomes Próprios Plurais",
    statement: "Em relação às normas de concordância nominal e verbal, assinale a alternativa INCORRETA:",
    options: [
      {
        letter: "A",
        text: "A mãe ou a esposa o acompanhará, visto que só há a permissão para um acompanhante."
      },
      {
        letter: "B",
        text: "Os Estados Unidos ficou entre os melhores países nos jogos olímpicos."
      },
      {
        letter: "C",
        text: "Pais, professores, alunos, cada um teve sua participação e envolvimento no projeto escolar."
      },
      {
        letter: "D",
        text: "Ângela disse depois de sua merecida festa: - Aos que me prestigiaram, meu muito obrigada."
      }
    ],
    answer: "B",
    explanation: "Nomes de lugar que têm forma no plural precedidos de artigo no plural exigem verbo no plural: \"Os Estados Unidos ficaram...\". Se não houvesse artigo (\"Estados Unidos\"), o verbo ficaria no singular (\"Estados Unidos domina o mercado\"). As demais estão corretas: A) \"ou\" com valor de exclusão mantém singular; C) pronome indefinido \"cada um\" resume o sujeito e atrai singular; D) mulher diz \"muito obrigada\".",
    tip: "Topônimos no plural: com artigo -> concordância no plural (\"Os Estados Unidos venceram\"); sem artigo -> verbo no singular (\"Minas Gerais produz café\")."
  },
  {
    id: "port-4000195176",
    area: "portugues",
    subtopic: "Regência de Pronomes Relativos e Complementos Preposicionados",
    statement: "Considere a frase: \"Todos nós temos um traço romântico que gostamos de preservar.\"\n\nA frase acima permanecerá gramaticalmente CORRETA caso se substitua o elemento sublinhado por:",
    options: [
      {
        letter: "A",
        text: "ao qual nos envaidecemos."
      },
      {
        letter: "B",
        text: "de que amamos cultuar."
      },
      {
        letter: "C",
        text: "cujo mantemos vivo."
      },
      {
        letter: "D",
        text: "onde nos orgulhamos."
      },
      {
        letter: "E",
        text: "de que não abrimos mão."
      }
    ],
    answer: "E",
    explanation: "A locução verbal \"abrir mão\" rege a preposição \"de\" (quem abre mão, abre mão DE algo). Essa preposição deve obrigatoriamente anteceder o pronome relativo \"que\": \"de que não abrimos mão\". Nas outras opções: A) \"envaidecer-se\" exige preposição \"com\" ou \"de\"; B) \"cultuar\" é VTD (não admite \"de que\"); C) \"cujo\" exige relação de posse entre dois substantivos; D) \"onde\" só pode ser empregado para lugares físicos concretos.",
    tip: "\"Onde\" só retoma lugar físico! Para situações abstratas, teorias ou traços psicológicos, use \"em que\", \"no qual\" ou a preposição solicitada pela regência do verbo subordinado."
  },
  {
    id: "port-4000195130",
    area: "portugues",
    subtopic: "Crase Diante de Pronomes Demonstrativos e Termos Subentendidos",
    statement: "Considere a frase adaptada de Adam Smith:\n\"I_______ habituados II_______ posse, ou mesmo III _______esperança da admiração pública, todos os demais prazeres esmaecem e definham.\"\n\nEm conformidade com a norma-padrão da língua portuguesa, as lacunas I, II e III do texto devem ser preenchidas, respectivamente, por:",
    options: [
      {
        letter: "A",
        text: "Àqueles − à – a"
      },
      {
        letter: "B",
        text: "Aqueles − à – à"
      },
      {
        letter: "C",
        text: "Àqueles − a – a"
      },
      {
        letter: "D",
        text: "Aqueles − à – a"
      },
      {
        letter: "E",
        text: "Àqueles − à − à"
      }
    ],
    answer: "E",
    explanation: "I: A oração está na ordem indireta: \"todos os demais prazeres esmaecem e definham [a quem?] ÀQUELES habituados...\" (preposição \"a\" exigida pela regência + \"aqueles\" = Àqueles). II: O adjetivo \"habituados\" rege a preposição \"a\", que se funde com o artigo feminino de \"posse\" = \"à posse\". III: Pela elipse do termo regente (\"ou mesmo habituados à esperança\"), a preposição \"a\" continua sendo exigida diante de \"esperança\" = \"à esperança\". Assim, todas recebem crase.",
    tip: "A crase em pronomes demonstrativos (àquele, àquela, àquilo) ocorre quando a palavra anterior exige preposição \"a\". Dica: troque por \"a este\" / \"a estes\". Se der \"a este\", leva acento grave!"
  },
  {
    id: "port-4000206879",
    area: "portugues",
    subtopic: "Casos Proibidos e Obrigatórios do Acento Grave",
    statement: "Em relação ao uso do acento indicativo de crase, assinale a alternativa CORRETA:",
    options: [
      {
        letter: "A",
        text: "Muitos pais estavam à espera de seus filhos na frente do colégio."
      },
      {
        letter: "B",
        text: "Com a chegada do verão, vamos à Veneza, cidade encantadora."
      },
      {
        letter: "C",
        text: "Em todo lugar, há muitos divagando a vida e à morte."
      },
      {
        letter: "D",
        text: "Os aventureiros percorreram a Rota 66 de ponta à ponta."
      }
    ],
    answer: "A",
    explanation: "Em A, \"à espera de\" é uma locução prepositiva com núcleo feminino, cujo uso do acento grave é obrigatório. Erros das demais: B) Cidade de Veneza não aceita artigo feminino (\"Vou a Veneza, volto de Veneza\"); C) \"divagar\" não rege crase antes de objeto direto coordenado sem preposição; D) Entre palavras repetidas (\"ponta a ponta\", \"cara a cara\", \"gota a gota\"), a crase é estritamente proibida.",
    tip: "Macete para cidades: \"Se vou A e volto DA, crase há; se vou A e volto DE, crase pra quê?\". Ex: Vou a Veneza, volto de Veneza (sem crase); Vou à Bahia, volto da Bahia (com crase)."
  },
  {
    id: "port-4000206916",
    area: "portugues",
    subtopic: "Regência de Verbos Específicos e Casos Proibidos",
    statement: "Quanto às normas para o uso do acento grave indicador de crase, assinale a alternativa CORRETA:",
    options: [
      {
        letter: "A",
        text: "Os médicos atenderão nas salas de 1 à 5."
      },
      {
        letter: "B",
        text: "Desde às duas horas estou no ponto."
      },
      {
        letter: "C",
        text: "Eu assisti à cerimônia do casamento de minha sobrinha."
      },
      {
        letter: "D",
        text: "As encomendas já foram repassadas à todas as escolas."
      },
      {
        letter: "E",
        text: "A moça vai à pé todos os dias para o trabalho."
      }
    ],
    answer: "C",
    explanation: "O verbo \"assistir\" no sentido de presenciar/ver é transitivo indireto regido pela preposição \"a\" (assistir a algo). Diante do substantivo feminino determinado \"a cerimônia\", ocorre a fusão da preposição com o artigo, exigindo o acento grave: \"assisti à cerimônia\". Erros: A) Em \"de 1 a 5\" há apenas preposição, sem artigo; B) Após a preposição \"desde\" não se usa crase (\"desde as duas horas\"); D) Nunca há crase antes do pronome indefinido \"todas\"; E) \"Pé\" é palavra masculina (crase proibida).",
    tip: "Nunca ocorre crase: 1) antes de palavra masculina; 2) antes de verbo; 3) antes de pronomes indefinidos (todas, qualquer); 4) depois de preposições como para, desde, perante, com."
  },
  {
    id: "port-4000195119",
    area: "portugues",
    subtopic: "Retomada de Referentes: Pronomes Anafóricos e Relativos",
    statement: "Considere as passagens do texto sobre o filme \"Parasita\":\n\"...entre os muros que os separam da realidade\" (5° parágrafo)\n\"...como a esconde, encobre, transforma-a em fantasma\" (8° parágrafo)\n\nOs pronomes sublinhados acima referem-se, respectivamente, a:",
    options: [
      {
        letter: "A",
        text: "muros − casa da família rica"
      },
      {
        letter: "B",
        text: "desempregados – modernidade"
      },
      {
        letter: "C",
        text: "ricos frívolos − desigualdade econômica"
      },
      {
        letter: "D",
        text: "ricos frívolos − casa da família rica"
      },
      {
        letter: "E",
        text: "desempregados − desigualdade econômica"
      }
    ],
    answer: "C",
    explanation: "No 5º parágrafo: \"o filme opõe uma família de desempregados... a uma família de ricos frívolos... entre os muros que os separam [separam os ricos frívolos] da realidade\". No 8º parágrafo: \"A casa da família rica... não resolve a desigualdade econômica como a esconde, encobre, transforma-a [transforma a desigualdade econômica] em fantasma\". Assim, os pronomes anafóricos recuperam \"ricos frívolos\" e \"desigualdade econômica\".",
    tip: "Em questões de coesão referencial anafórica, faça a pergunta direta ao verbo: quem é separado da realidade? Quem é transformado em fantasma?"
  },
  {
    id: "port-4000206861",
    area: "portugues",
    subtopic: "Pronomes Demonstrativos como Mecanismos de Coesão Textual",
    statement: "Considere o trecho: \"Sabemos que o processo trabalhista se divide em dois tipos fundamentais não coincidentes em todos os seus aspectos e diferentes nos seus fins, dissídios individuais e dissídios coletivos. Estes são da competência originária dos órgãos de segundo grau. Aqueles, da competência originária das Varas do Trabalho...\".\n\nEm relação ao papel coesivo dos pronomes \"Estes\" e \"Aqueles\", é correto afirmar que estão empregados:",
    options: [
      {
        letter: "A",
        text: "na representação espacial dos referentes."
      },
      {
        letter: "B",
        text: "em referência textual anafórica."
      },
      {
        letter: "C",
        text: "na indicação de tempos distintos."
      },
      {
        letter: "D",
        text: "em uma alusão catafórica."
      },
      {
        letter: "E",
        text: "para explicitar o sentido dos referentes."
      }
    ],
    answer: "B",
    explanation: "Os pronomes demonstrativos \"Estes\" e \"Aqueles\" atuam como elementos de coesão anafórica textual, recuperando termos já citados anteriormente no texto: \"Estes\" retoma o elemento mais próximo (\"dissídios coletivos\") e \"Aqueles\" retoma o elemento mais afastado (\"dissídios individuais\").",
    tip: "Regra canônica da FGV e FAFIPA: ao citar dois termos, \"este\" retoma o segundo (último citado, mais próximo) e \"aquele\" retoma o primeiro (mais distante)."
  },
  {
    id: "port-4000206763",
    area: "portugues",
    subtopic: "Substituição Pronominal e Alomorfia de Clíticos (-lo, -lhe)",
    statement: "Considere o período: \"O nosso tempo é a nossa medida exclusiva, tornamos o nosso próprio tempo o soberano de nós mesmos, atribuímos ao nosso próprio tempo qualidades que não deveriam transformar o nosso próprio tempo num tempo absoluto.\"\n\nEvitam-se as viciosas repetições do texto acima substituindo-se os elementos sublinhados, na ordem dada, por:",
    options: [
      {
        letter: "A",
        text: "tornamos-lhe - atribuímos-lhe - transformar-lhe"
      },
      {
        letter: "B",
        text: "tornamo-lo - atribuímo-lo - transformá-lo"
      },
      {
        letter: "C",
        text: "o tornamos - lhe atribuímos - lhe transformamos"
      },
      {
        letter: "D",
        text: "tornamo-lhe - o atribuímos - o transformar"
      },
      {
        letter: "E",
        text: "tornamo-lo - atribuímos-lhe - transformá-lo"
      }
    ],
    answer: "E",
    explanation: "1) \"tornamos [o quê?] o nosso próprio tempo\" = Objeto Direto. Verbo terminado em \"s\" perde a terminação ao receber o pronome \"o\", virando \"tornamo-lo\". 2) \"atribuímos [a quê?] ao nosso próprio tempo\" = Objeto Indireto, substituído pelo pronome \"lhe\" -> \"atribuímos-lhe\". 3) \"transformar [o quê?] o nosso próprio tempo\" = Objeto Direto com verbo no infinitivo terminado em \"r\", virando \"transformá-lo\".",
    tip: "Lembre-se: verbos terminados em R, S ou Z perdem a consoante e recebem LO, LA, LOS, LAS: amar + o = amá-lo; fizemos + o = fizemo-lo; diz + o = di-lo."
  },
  {
    id: "port-4000195140",
    area: "portugues",
    subtopic: "Significação Contextual e Sinonímia no Texto Literário",
    statement: "Considere a passagem de Quincas Borba, de Machado de Assis:\n\"O espírito do ex-professor, vexado daquele pensamento, arrepiou caminho, buscou outro assunto...\"\n\nSem que haja prejuízo para o sentido do texto, as expressões sublinhadas (\"vexado\" e \"arrepiou caminho\") podem ser substituídas, respectivamente, por:",
    options: [
      {
        letter: "A",
        text: "horrorizado e tomou um susto"
      },
      {
        letter: "B",
        text: "desanimado e desconfiou da direção"
      },
      {
        letter: "C",
        text: "orgulhoso e discordou da direção"
      },
      {
        letter: "D",
        text: "constrangido e mudou de rumo"
      },
      {
        letter: "E",
        text: "desconfiado e tomou uma decisão"
      }
    ],
    answer: "D",
    explanation: "\"Vexado\" significa envergonhado, embaraçado, constrangido moralmente perante o próprio pensamento egoísta. \"Arrepiar caminho\" é locução tradicional que denota retroceder, recuar ou mudar a direção do pensamento/caminho.",
    tip: "O vocabulário machadiano é recorrente em provas: \"vexado\" = constrangido; \"arrepiar caminho\" = retroceder ou mudar de rumo."
  },
  {
    id: "port-4000198754",
    area: "portugues",
    subtopic: "Inferência Semântica e Interpretação de Aforismos",
    statement: "“Os médicos trabalham sem cessar para conservar a nossa saúde e os cozinheiros para destruí-la; os segundos estão certos do seu êxito.” (Diderot)\n\nAssinale a opção que apresenta uma inferência adequada retirada desse pensamento:",
    options: [
      {
        letter: "A",
        text: "Os cozinheiros não possuem conhecimentos de Medicina."
      },
      {
        letter: "B",
        text: "Os médicos são profissionais extremamente competentes."
      },
      {
        letter: "C",
        text: "Os cozinheiros são mais admirados que os médicos."
      },
      {
        letter: "D",
        text: "Os cozinheiros mostram má intenção no que fazem."
      },
      {
        letter: "E",
        text: "Os médicos devem indicar a alimentação natural."
      }
    ],
    answer: "E",
    explanation: "Se a culinária dos cozinheiros tradicionais destrói a saúde e obtém êxito nisso, a inferência preventiva na perspectiva da preservação da saúde é que cabe aos médicos orientar hábitos alimentares saudáveis e naturais para combater os efeitos nocivos dessa culinária.",
    tip: "Questões de inferência da FGV exigem identificar a dedução plausível que decorre do raciocínio global sem extrapolar para juízos morais descabidos (como atribuir \"má intenção\" aos cozinheiros)."
  },
  {
    id: "port-4000195146",
    area: "portugues",
    subtopic: "Identificação de Tipologia Narrativa e Progressão Temporal",
    statement: "Considere o texto \"Velha história\" de Mario Quintana:\n\"Era uma vez um homem que estava pescando, Maria. Até que apanhou um peixinho!... E desde então ficaram inseparáveis... Ora, um dia o homem e o peixinho passeavam à margem do rio... Dito isso, verteu copioso pranto e atirou o peixinho n’água... e o peixinho morreu afogado...\"\n\nTendo em vista a tipologia textual predominante, “Velha história” constitui um texto, sobretudo:",
    options: [
      {
        letter: "A",
        text: "injuntivo."
      },
      {
        letter: "B",
        text: "expositivo."
      },
      {
        letter: "C",
        text: "informativo."
      },
      {
        letter: "D",
        text: "narrativo."
      },
      {
        letter: "E",
        text: "dissertativo."
      }
    ],
    answer: "D",
    explanation: "O texto organiza-se com todos os pilares essenciais da narrativa: enredo (pesca, convivência inusitada e desfecho trágico), personagens (o homem e o peixinho), narrador, tempo cronológico marcado por verbos de ação no pretérito (\"apanhou\", \"passeavam\", \"verteu\", \"morreu\") e espaço.",
    tip: "A tipologia narrativa tem como espinha dorsal a evolução de ações no tempo desencadeadas por personagens. Os tempos verbais típicos são pretérito perfeito e imperfeito do indicativo."
  },
  {
    id: "port-4000195110",
    area: "portugues",
    subtopic: "Transposição de Discurso Direto para Discurso Indireto",
    statement: "Considere a fala do texto: \"Tanto tempo que a gente não se vê.\" (1º parágrafo)\n\nO sentido da frase acima está mantido em discurso indireto do seguinte modo: \"Ele percebeu que...\"",
    options: [
      {
        letter: "A",
        text: "há muito que já não haveremos de nos ver."
      },
      {
        letter: "B",
        text: "faria bastante tempo sem que nós nos víssemos."
      },
      {
        letter: "C",
        text: "haveria muito tempo que eles não tinham se visto."
      },
      {
        letter: "D",
        text: "houvera bastante tempo que não se verão."
      },
      {
        letter: "E",
        text: "fazia muito tempo que eles não se viam."
      }
    ],
    answer: "E",
    explanation: "Na transposição para discurso indireto regido por verbo no pretérito (\"ele percebeu que\"): 1) O presente do indicativo \"vê\" transforma-se no pretérito imperfeito do indicativo \"viam\"; 2) A 1ª pessoa plural/coloquial \"a gente\" passa para a 3ª pessoa do plural \"eles\"; 3) O verbo \"fazer\" impessoal indicando tempo decorrido no pretérito assume a forma \"fazia\". Logo: \"fazia muito tempo que eles não se viam\".",
    tip: "Tabela de conversão do discurso indireto: Presente -> Pretérito Imperfeito; Pretérito Perfeito -> Pretérito Mais-que-perfeito; 1ª pessoa -> 3ª pessoa."
  },
  {
    id: "port-4000195678",
    area: "portugues",
    subtopic: "Discurso Indireto Livre: Características e Reconhecimento",
    statement: "A frase abaixo que mostra a presença do discurso indireto livre é:",
    options: [
      {
        letter: "A",
        text: "Passageiros e parentes estavam na plataforma. Adeus, meu filho. O trem teve sua chegada anunciada pelo alto-falante;"
      },
      {
        letter: "B",
        text: "Todos os passageiros carregavam malas e reclamavam bastante do calor;"
      },
      {
        letter: "C",
        text: "O trem chegou buzinando de forma estridente. Todos se prepararam para entrar nos vagões;"
      },
      {
        letter: "D",
        text: "Os vagões estavam vazios e muito bem limpos, não deixando espaço para reclamações;"
      },
      {
        letter: "E",
        text: "A viagem transcorreu com tranquilidade e ouviam-se roncos de alguns que dormiam."
      }
    ],
    answer: "A",
    explanation: "No discurso indireto livre, a fala ou pensamento da personagem irrompe no meio da narrativa do narrador sem verbos dicendi (dizer, falar) e sem pontuação demarcadora explícita (como aspas ou travessão). Em A, \"Adeus, meu filho\" é a fala/pensamento da personagem fundida diretamente à narrativa dos passageiros.",
    tip: "Discurso indireto livre é a fusão da voz do narrador com o pensamento/fala interna do personagem sem travessão e sem verbo de elocução prévio."
  },
  {
    id: "port-4000206398",
    area: "portugues",
    subtopic: "Falácias e Estratégias Argumentativas (Generalização Excessiva)",
    statement: "Numa reunião de departamento, um professor mostrou os péssimos resultados de seus alunos no primeiro semestre para demonstrar a falência do ensino universitário.\n\nEssa argumentação do professor mostra um problema de raciocínio lógico, que é:",
    options: [
      {
        letter: "A",
        text: "um círculo vicioso, pois a primeira e a segunda parte do raciocínio mostram o mesmo significado."
      },
      {
        letter: "B",
        text: "uma falsa relação de causa e efeito, pois a primeira parte indica uma causa não verdadeira para a conclusão."
      },
      {
        letter: "C",
        text: "um estereótipo, pois hoje se consideram os alunos universitários como símbolos da incompetência."
      },
      {
        letter: "D",
        text: "uma falsa analogia, já que os elementos comparados são diferentes em um ponto essencial."
      },
      {
        letter: "E",
        text: "uma generalização excessiva, pois fez uma dedução para um todo (o ensino universitário), que pode ser injusta."
      }
    ],
    answer: "E",
    explanation: "O professor incorre na falácia da generalização precipitada/excessiva ao projetar a experiência isolada e específica de uma única turma particular para decretar a falência de todo o complexo sistema de ensino universitário.",
    tip: "Generalização precipitada é a falácia em que se extrai uma conclusão universal ou ampla com base em evidências insuficientes ou amostragem pontual."
  },
  {
    id: "fafipa-port-01",
    area: "portugues",
    statement: "Em conformidade com a norma-padrão da Língua Portuguesa quanto à regência e ao emprego do sinal indicativo de crase, assinale a alternativa que apresenta a redação CORRETA:",
    options: [
      {
        letter: "A",
        text: "O médico assistiu o paciente durante toda a madrugada no pronto atendimento."
      },
      {
        letter: "B",
        text: "A equipe multiprofissional referiu-se à solicitações de novos leitos com urgência."
      },
      {
        letter: "C",
        text: "O relatório técnico a que o auditor fez menção continha todos os dados epidemiológicos."
      },
      {
        letter: "D",
        text: "Os servidores aspiram pelo cargo de chefia desde a publicação do novo edital."
      },
      {
        letter: "E",
        text: "O médico assistente desobedeceu o protocolo sanitário vigente no município."
      }
    ],
    answer: "C",
    explanation: "O verbo \"fazer menção\" rege a preposição \"a\" (\"menção a algo\"). Antes do pronome relativo \"que\", essa preposição é obrigatória: \"a que fez menção\". Nas demais: A) \"assistir\" no sentido de prestar assistência admite objeto direto ou indireto, mas B) não há crase antes de palavra no plural sem o artigo (\"a solicitações\"); D) \"aspirar\" no sentido de almejar rege preposição \"a\" (\"ao cargo\"); E) \"desobedecer\" é VTI regido pela preposição \"a\" (\"ao protocolo\").",
    tip: "A FAFIPA tem predileção por cobrar o pronome relativo precedido da preposição correta exigida pela regência verbal/nominal da oração adjetiva."
  },
  {
    id: "fafipa-port-02",
    area: "portugues",
    statement: "Assinale a alternativa em que a palavra destacada expressa ideia de CONCESSÃO no período:",
    options: [
      {
        letter: "A",
        text: "Como os exames não estavam prontos, a conduta clínica precisou ser adiada."
      },
      {
        letter: "B",
        text: "Embora o quadro clínico fosse grave, o paciente respondeu satisfatoriamente ao tratamento."
      },
      {
        letter: "C",
        text: "Caso a febre persista por mais de 48 horas, retorne imediatamente à UBS."
      },
      {
        letter: "D",
        text: "O tratamento foi realizado conforme preconizam os manuais do Ministério da Saúde."
      },
      {
        letter: "E",
        text: "O antibiótico foi administrado logo que os sintomas foram identificados."
      }
    ],
    answer: "B",
    explanation: "\"Embora\" é a conjunção subordinativa concessiva por excelência, introduzindo uma oração que quebra a expectativa lógica sem impedir o acontecimento principal. As demais expressam: A) Causa (\"Como\"); C) Condição (\"Caso\"); D) Conformidade (\"conforme\"); E) Tempo (\"logo que\").",
    tip: "A FAFIPA sempre inclui ao menos uma questão de classificação de orações subordinadas e conjunções (adverbiais causais vs. concessivas vs. conformativas)."
  },
  {
    id: "fafipa-mat-01",
    area: "matematica",
    statement: "Em uma Unidade de Saúde, 40% dos pacientes atendidos em um determinado dia apresentavam sintomas respiratórios. Dentre os pacientes com sintomas respiratórios, 25% testaram positivo para Influenza. Se 30 pacientes testaram positivo para Influenza, qual foi o número total de pacientes atendidos naquela unidade nesse dia?",
    options: [
      {
        letter: "A",
        text: "150 pacientes"
      },
      {
        letter: "B",
        text: "250 pacientes"
      },
      {
        letter: "C",
        text: "300 pacientes"
      },
      {
        letter: "D",
        text: "350 pacientes"
      },
      {
        letter: "E",
        text: "400 pacientes"
      }
    ],
    answer: "C",
    explanation: "Seja T o total de pacientes. Sintomas respiratórios = 0,40 * T. Positivos para Influenza = 0,25 * (0,40 * T) = 0,10 * T. Temos que 0,10 * T = 30 -> T = 30 / 0,10 = 300 pacientes.",
    tip: "Em matemática financeira e porcentagem, a FAFIPA adora encadeamento de frações percentuais sucessivas."
  },
  {
    id: "fafipa-leg-01",
    area: "sus_legislacao",
    statement: "Nos termos da Lei Orgânica da Saúde (Lei nº 8.080/1990), o princípio que preconiza a conjunção de ações e serviços de saúde voltados à promoção, proteção e recuperação da saúde, em todos os níveis de complexidade do sistema, é denominado:",
    options: [
      {
        letter: "A",
        text: "Universalidade de acesso aos serviços de saúde."
      },
      {
        letter: "B",
        text: "Integralidade de assistência."
      },
      {
        letter: "C",
        text: "Igualdade da assistência à saúde."
      },
      {
        letter: "D",
        text: "Descentralização político-administrativa."
      },
      {
        letter: "E",
        text: "Participação da comunidade."
      }
    ],
    answer: "B",
    explanation: "O Art. 7º, inciso II, da Lei 8.080/1990 define a integralidade de assistência como o conjunto articulado e contínuo das ações e serviços preventivos e curativos, individuais e coletivos, exigidos para cada caso em todos os níveis de complexidade do sistema.",
    tip: "A FAFIPA cobra a literalidade dos incisos do Art. 7º da Lei 8.080/90. Diferencie com precisão Integralidade, Universalidade e Equidade."
  },
  {
    id: "fafipa-leg-02",
    area: "sus_legislacao",
    statement: "Com as alterações promovidas pela Lei Federal nº 14.230/2021 na Lei de Improbidade Administrativa (Lei nº 8.429/1992), assinale a afirmativa CORRETA a respeito do elemento subjetivo:",
    options: [
      {
        letter: "A",
        text: "Permanece punível a conduta culposa no caso de prejuízo ao erário."
      },
      {
        letter: "B",
        text: "Exige-se expressamente a comprovação de dolo específico para a configuração de qualquer ato de improbidade administrativa."
      },
      {
        letter: "C",
        text: "O dolo eventual passou a ser suficiente para responsabilização por enriquecimento ilícito."
      },
      {
        letter: "D",
        text: "A culpa grave equipara-se ao dolo nas violações a princípios da administração pública."
      },
      {
        letter: "E",
        text: "A perda da função pública pode recair sobre qualquer cargo, mesmo desvinculado da conduta ilícita."
      }
    ],
    answer: "B",
    explanation: "A Lei 14.230/2021 extinguiu a modalidade culposa da Lei de Improbidade Administrativa. Atualmente, exige-se dolo específico (vontade livre e consciente de alcançar o resultado ilícito tipificado nos arts. 9º, 10 e 11), não bastando a voluntariedade do agente.",
    tip: "Ponto altíssimo na FAFIPA: a extinção dos atos de improbidade culposos e a exigência de dolo específico após a reforma da Lei 14.230/2021."
  },
  {
    id: "fafipa-med-01",
    area: "medicina_aps",
    statement: "Homem de 54 anos, assintomático, comparece à UBS para consulta de rotina. Nega comorbidades prévias. Ao exame físico: IMC = 28 kg/m², PA = 148x94 mmHg em membro superior direito e 146x92 mmHg em membro superior esquerdo. Duas semanas após, retorna para reavaliação e sua PA aferida é de 146x94 mmHg. De acordo com as Diretrizes Brasileiras de Hipertensão Arterial (2020), assinale a conduta CORRETA:",
    options: [
      {
        letter: "A",
        text: "Diagnosticar pré-hipertensão e orientar apenas mudança do estilo de vida por 12 meses."
      },
      {
        letter: "B",
        text: "Confirmar o diagnóstico de Hipertensão Arterial estágio 1 e iniciar de imediato terapia farmacológica em monoterapia com IECA ou BRA."
      },
      {
        letter: "C",
        text: "Classificar como estágio 2 e associar de imediato três classes anti-hipertensivas distintas."
      },
      {
        letter: "D",
        text: "Confirmar Hipertensão Arterial estágio 1; se o risco cardiovascular for baixo, pode-se tentar mudança de estilo de vida por 3 a 6 meses antes de fármacos."
      },
      {
        letter: "E",
        text: "Solicitar MAPA ou MRPA obrigatoriamente antes de qualquer diagnóstico."
      }
    ],
    answer: "D",
    explanation: "PA entre 140-159 / 90-99 mmHg confirmada em consultas distintas caracteriza Hipertensão Estágio 1. Em pacientes de baixo risco cardiovascular, é aceitável intervenção não farmacológica (MEV) por 3 a 6 meses; caso não haja controle ou o paciente seja de risco moderado/alto, inicia-se monoterapia.",
    tip: "A FAFIPA prioriza condutas escalonadas de acordo com as diretrizes do Ministério da Saúde e Sociedade Brasileira de Cardiologia."
  },
  {
    id: "fafipa-med-02",
    area: "medicina_aps",
    statement: "Mulher de 32 anos procura o serviço de pronto atendimento com história de febre súbita, cefaleia retrorbitária, mialgia e náuseas há 3 dias. Ao exame físico: PA 115x75 mmHg, FC 82 bpm, afebril no momento. Prova do laço positiva. Nega sangramentos espontâneos, dor abdominal ou vômitos persistentes. Hematócrito normal para a idade. Segundo o Ministério da Saúde (2024), a paciente é classificada em qual grupo e qual a conduta indicada?",
    options: [
      {
        letter: "A",
        text: "Grupo A; hidratação oral ambulatorial com 60 ml/kg/dia."
      },
      {
        letter: "B",
        text: "Grupo B; hidratação oral supervisionada na unidade com 60 ml/kg/dia até resultado do hemograma."
      },
      {
        letter: "C",
        text: "Grupo C; hidratação venosa imediata com 10 ml/kg na primeira hora e internação em enfermaria."
      },
      {
        letter: "D",
        text: "Grupo D; ressuscitação volêmica vigorosa com 20 ml/kg a cada 20 minutos e vaga em UTI."
      },
      {
        letter: "E",
        text: "Grupo A; prescrição de ácido acetilsalicílico (AAS) e alta sem necessidade de retorno."
      }
    ],
    answer: "B",
    explanation: "A presença de prova do laço positiva (ou manifestações hemorrágicas induzidas/espontâneas de pele) na ausência de sinais de alarme classifica a dengue no GRUPO B. A conduta do Grupo B exige hidratação oral na unidade (1/3 com solução salina e 2/3 com líquidos caseiros), solicitação obrigatória de hemograma completo e acompanhamento até o resultado.",
    tip: "Classificação e estadiamento de Dengue (Grupos A, B, C e D) é tema certeiro em provas de concursos municipais no Paraná organizados pela FAFIPA."
  },
  {
    id: "fafipa-ped-01",
    area: "saude_crianca",
    statement: "Durante a consulta de puericultura de um lactente hígido de 6 meses de idade, o médico avalia os marcos de desenvolvimento neuropsicomotor. É ESPERADO que um lactente típico nessa faixa etária seja capaz de:",
    options: [
      {
        letter: "A",
        text: "Andar sozinho sem apoio e falar pelo menos três palavras com significado."
      },
      {
        letter: "B",
        text: "Sentar sem apoio por tempo indeterminado e realizar a preensão em pinça fina superior."
      },
      {
        letter: "C",
        text: "Rolar sobre si mesmo, sentar com apoio (tripé) e transferir objetos de uma mão para a outra."
      },
      {
        letter: "D",
        text: "Ficar em pé sustentando o próprio peso com apoio e atender prontamente quando chamado pelo nome."
      },
      {
        letter: "E",
        text: "Subir degraus e construir torres com três blocos de madeira."
      }
    ],
    answer: "C",
    explanation: "Aos 6 meses, os marcos típicos são: rolar completamente, sentar-se com apoio (apoio anterior/tripé), segurar objetos e passá-los de uma mão para a outra, balbuciar dissílabos e interagir ativamente. Pinça fina ocorre entre 9 e 10 meses; sentar sem apoio firme ocorre aos 7 meses; marcha independente por volta dos 12 meses.",
    tip: "A FAFIPA cobra marcos do DNPM alinhados à Caderneta da Criança do Ministério da Saúde (3 meses: sustentação cefálica; 6 meses: rolar e sentar com apoio; 9 meses: sentar sem apoio e pinça radial; 12 meses: primeiros passos e palavras)."
  },
  {
    id: "fafipa-ped-02",
    area: "saude_crianca",
    statement: "Lactente de 1 ano e 2 meses é levado à UBS com história de 6 episódios de fezes líquidas ao dia há 48 horas. Ao exame físico: alerta, olhos normais, lágrimas presentes, boca úmida, bebe água avidamente sem engasgos, sinal da prega desaparece rapidamente, pulsos cheios. De acordo com as normas do Ministério da Saúde para o manejo da diarreia aguda, qual o plano de tratamento indicado?",
    options: [
      {
        letter: "A",
        text: "Plano A: tratamento domiciliar com aumento da oferta de líquidos, continuidade da alimentação, uso de soro de reidratação oral após perdas e zinco por 10 a 14 dias."
      },
      {
        letter: "B",
        text: "Plano B: terapia de reidratação oral imediata na unidade com solução de sais de reidratação oral por 4 a 6 horas."
      },
      {
        letter: "C",
        text: "Plano C: hidratação venosa imediata com Ringer Lactato ou Soro Fisiológico a 0,9%."
      },
      {
        letter: "D",
        text: "Prescrição imediata de antimicrobiano oral (Ciprofloxacino) e antiespasmódico."
      },
      {
        letter: "E",
        text: "Plano B com suspensão do aleitamento materno durante as primeiras 24 horas."
      }
    ],
    answer: "A",
    explanation: "O lactente está hidratado (sem sinais de desidratação). Portanto, enquadra-se no Plano A: prevenir a desidratação no domicílio oferecendo mais líquidos que o habitual, fornecer SRO após cada evacuação diarreica, manter a alimentação habitual (incluindo leite materno) e prescrever suplementação de Zinco por 10 a 14 dias para reduzir a gravidade e recorrência dos episódios.",
    tip: "Memorize a tríade dos Planos da Diarreia no SUS: Plano A (Domicílio, Zinco, SRO preventivo); Plano B (UBS, TRO 50-100 ml/kg em 4 a 6h); Plano C (Hospitalar/Urgência, expansão venosa rápida)."
  },
  {
    id: "fafipa-go-01",
    area: "saude_mulher",
    statement: "Primigesta de 24 anos, com 10 semanas de gestação confirmadas por ultrassonografia, comparece à primeira consulta de pré-natal de baixo risco na Unidade Básica de Saúde. De acordo com as diretrizes do Ministério da Saúde para a atenção pré-natal, qual conduta profilática deve ser orientada de imediato?",
    options: [
      {
        letter: "A",
        text: "Suplementação universal de ácido fólico (0,4 mg/dia) e sulfato ferroso (40 mg de ferro elementar/dia a partir da 20ª semana se hemoglobina > 11 g/dL)."
      },
      {
        letter: "B",
        text: "Prescrição imediata de ácido acetilsalicílico (AAS 100 mg/dia) para todas as gestantes primigestas."
      },
      {
        letter: "C",
        text: "Vacinação imediata com vacina tríplice bacteriana acelular (dTpa) no primeiro trimestre."
      },
      {
        letter: "D",
        text: "Administração de vacina contra rubéola e sarampo (tríplice viral) para garantir imunização do concepto."
      },
      {
        letter: "E",
        text: "Suplementação rotineira de vitamina A e cálcio em altas doses para toda gestante sadia."
      }
    ],
    answer: "A",
    explanation: "A conduta padrão no pré-natal de baixo risco inclui ácido fólico (0,4 a 5 mg/dia conforme o risco) no primeiro trimestre para prevenir defeitos do tubo neural, e suplementação profilática de ferro elementar (40 mg/dia) a partir da 20ª semana até o término da lactação em gestantes sem anemia. A vacina dTpa é indicada a partir da 20ª semana (idealmente entre a 27ª e a 36ª semana). Vacinas de vírus vivos atenuados (como tríplice viral) são formalmente contraindicadas na gravidez.",
    tip: "A banca FAFIPA adora indagações sobre contraindicações vacinais na gravidez (vírus vivos: febre amarela com ressalvas, tríplice viral e varicela CONTRAINDICADAS) e idade gestacional recomendada para dTpa."
  },
  {
    id: "fafipa-go-02",
    area: "saude_mulher",
    statement: "Mulher de 28 anos realizou exame citopatológico do colo do útero (Papanicolau) pela primeira vez há um ano, cujo resultado foi negativo para neoplasia ou lesão intraepitelial. Neste ano, repetiu o exame na UBS, com novo laudo normal. De acordo com as Diretrizes Brasileiras para o Rastreamento do Câncer do Colo do Útero (INCA/MS), qual deve ser a recomendação quanto ao próximo exame?",
    options: [
      {
        letter: "A",
        text: "Repetir anualmente até os 40 anos de idade."
      },
      {
        letter: "B",
        text: "Realizar o próximo exame citopatológico após 3 anos."
      },
      {
        letter: "C",
        text: "Encaminhar de imediato para colposcopia com biópsia preventiva."
      },
      {
        letter: "D",
        text: "Dispensar a paciente de novos exames por ter menos de 30 anos."
      },
      {
        letter: "E",
        text: "Solicitar tipagem de DNA-HPV como substituto imediato."
      }
    ],
    answer: "B",
    explanation: "Segundo as diretrizes do INCA/MS, a faixa etária para rastreamento citopatológico é de 25 a 64 anos em mulheres que já iniciaram atividade sexual. A rotina preconiza dois exames anuais consecutivos normais e, a partir de então, periodicidade a cada 3 anos.",
    tip: "Periodicidade do preventivo (2 normais anuais seguidos de intervalo trienal até os 64 anos) é figurinha carimbada em qualquer concurso da FAFIPA."
  },
  {
    id: "fafipa-oorl-01",
    area: "oftalmo_orl",
    statement: "Homem de 42 anos chega ao Pronto Atendimento queixando-se de dor ocular intensa e súbita no olho direito, com irradiação frontotemporal, borramento visual, halos coloridos ao redor das luzes, náuseas e vômitos. Ao exame: hiperemia conjuntival ciliar (pericerática), edema de córnea e pupila midriática fixa. A principal hipótese diagnóstica e a conduta inicial emergencial são:",
    options: [
      {
        letter: "A",
        text: "Conjuntivite bacteriana aguda; colírio de ciprofloxacino e curativo oclusivo."
      },
      {
        letter: "B",
        text: "Glaucoma agudo de ângulo fechado; hipotensores oculares, manitol venoso e avaliação oftalmológica imediata."
      },
      {
        letter: "C",
        text: "Ceratite herpética superficial; corticoide tópico e pomada de aciclovir."
      },
      {
        letter: "D",
        text: "Hemorragia subconjuntival; compressas frias e observação ambulatorial."
      },
      {
        letter: "E",
        text: "Uveíte anterior aguda; colírio midriático e alta para retorno em 7 dias."
      }
    ],
    answer: "B",
    explanation: "O quadro de dor ocular intensa unilateral associada a náuseas/vômitos, borramento visual, halos coloridos, injeção ciliar e pupila em média midríase não reagente é típico de Glaucoma Agudo de Ângulo Fechado. Trata-se de uma emergência oftalmológica que requer medidas imediatas para redução da pressão intraocular (agentes osmóticos como manitol, acetazolamida oral/venosa, colírios betabloqueadores/alfa-2-agonistas e mióticos como pilocarpina após descompressão inicial).",
    tip: "Em questões de olho vermelho na atenção básica/PA, a FAFIPA cobra a identificação de sinais de alarme: dor profunda, baixa acuidade visual, fotofobia importante e alterações pupilares."
  },
  {
    id: "fafipa-vig-01",
    area: "vigilancia",
    statement: "Segundo a Lista Nacional de Notificação Compulsória de doenças, agravos e eventos de saúde pública do Ministério da Saúde, assinale a condição cuja notificação às autoridades sanitárias deve ser realizada de forma IMEDIATA (em até 24 horas):",
    options: [
      {
        letter: "A",
        text: "Hanseníase e Tuberculose em adultos hígidos."
      },
      {
        letter: "B",
        text: "Suspeita de Raiva Humana ou Botulismo."
      },
      {
        letter: "C",
        text: "Esquistossomose e Leishmaniose Tegumentar."
      },
      {
        letter: "D",
        text: "Hepatites virais crônicas B e C."
      },
      {
        letter: "E",
        text: "Acidente de trabalho sem óbito e sem mutilação."
      }
    ],
    answer: "B",
    explanation: "Raiva humana, Botulismo, Cólera, Febre Amarela, Peste e Sarampo são agravos de notificação compulsória IMEDIATA (até 24 horas) para as secretarias municipal, estadual e federal de saúde. Hanseníase, Tuberculose, Hepatites Virais e Leishmanioses possuem notificação compulsória semanal.",
    tip: "A FAFIPA exige conhecimento minucioso da distinção entre Notificação Imediata (até 24 horas) e Notificação Semanal. Memorize os agravos de alta letalidade ou potencial epidêmico imediato."
  },
  {
    id: "fafipa-vig-02",
    area: "vigilancia",
    statement: "Mulher de 29 anos é atendida na UBS com hematomas múltiplos e escoriações em antebraços e dorso, compatíveis com agressão física perpetrada por seu cônjuge. De acordo com a Lei Maria da Penha (Lei nº 11.340/2006) e as normas de notificação do SUS, qual é o dever do profissional de saúde assistente?",
    options: [
      {
        letter: "A",
        text: "Realizar a Notificação Compulsória da violência no formulário do SINAN, independentemente do consentimento da vítima, com caráter sigiloso e epidemiológico."
      },
      {
        letter: "B",
        text: "Acionar a polícia imediatamente para que seja dada voz de prisão em flagrante ao agressor, mesmo contra a vontade da paciente."
      },
      {
        letter: "C",
        text: "Apenas registrar no prontuário, sendo vedada qualquer notificação ao SINAN sem autorização judicial expressa."
      },
      {
        letter: "D",
        text: "Exigir que a paciente compareça primeiro à Delegacia da Mulher antes de receber o atendimento de saúde."
      },
      {
        letter: "E",
        text: "Notificar apenas se houver fratura óssea ou risco iminente de óbito."
      }
    ],
    answer: "A",
    explanation: "A notificação de violência interpessoal/doméstica é compulsória para todos os serviços de saúde públicos e privados (Ficha do SINAN). Tem finalidade sanitária, de proteção e planejamento de políticas públicas, devendo ser preenchida sem juízo de valor ou exigência de denúncia policial. Para adultos capazes, a comunicação policial direta pelo médico sem autorização da vítima não é obrigatória (diferente de crianças e idosos), mas a notificação no SINAN é estritamente obrigatória.",
    tip: "Atenção à regra de ouro da FAFIPA: Notificação Epidemiológica no SINAN é obrigatória e imediata em casos de violência sexual e tentativa de suicídio, e em até 24h para violência contra mulher no âmbito público/privado."
  }
];
