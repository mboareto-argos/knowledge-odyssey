# Proposta — The Caravan Rest: `w3-camp` · Talking to Models

Status: **aprovada** (D1–D6 como propostas) · Quatro etapas prontas: [blockout](w3-camp-blockout.png), [arte final](w3-camp-art.png) · 2026-12-30 · [ADR 0037](../adr/0037-caravan-interior.md)
Referências: ADR 0004 (journal e XP), ADR 0016 (checks e adaptação), ADR 0020 (dados pré-calculados e evidência em partes), ADR 0027 (Lantern Grove, o checkpoint do World 02), ADR 0032 (música), ADR 0034 (trial e mini-GPT), ADR 0036 (Titan), [proposta do Lantern Grove](w2-camp-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

É a primeira sala do World 03 e segue o padrão das salas anteriores: proposta, quatro etapas e um PR no fim. XP, atividades, skills, pré-requisitos, save e as salas prontas não mudam.

## 1. Diagnóstico

- **Nó** (`journey.ts`): `checkpoint`, 0,5 semana, abre depois do Titan. No mapa é *The Caravan Rest*: uma tenda listrada, uma carroça e um tapete na areia, à luz do fim da tarde.
- **Papel:** a revisão espaçada do World 02 e a ponte do World 03. A ponte vai de "construí um transformer" a "uso um que não é meu, por uma API, e sei o que ele me custa e onde falha".
- **Sem** checks, kit, sala nem widgets. O passo obrigatório junta cinco trabalhos num parágrafo só.
- **Parte do passo já não funciona como está escrita.** Ele manda variar temperatura e top-p na API. Conferido em 2026-12-30:
  - Anthropic: nos modelos atuais (Opus 5.6, Sonnet 5.6, Haiku 5.5), a documentação manda omitir `temperature`, `top_p` e `top_k`. O Sonnet 5, por exemplo, responde com erro 400.
  - OpenAI: com raciocínio ligado, o guia manda remover os dois campos, que podem dar erro 400.
  - Google: nos modelos Gemini 3, a recomendação é manter a temperatura em 1,0.
- **O teste da agulha pede pouco.** Um acerto em cada comprimento não prova quase nada, e o passo não diz quantas repetições fazer. O RULER (2024) mostra que os modelos já chegam perto da perfeição na agulha simples e caem em tarefas mais difíceis.
- **O que o World 02 deixou pronto:** contar tokens com um tokenizador de produção (cabana) e um mini-GPT próprio, que gera letra por letra (trial). Temperatura só apareceu lá como desafio extra.
- **Recursos atuais:** *Lost in the Middle*, sem nota, e a entrada geral do curso da Hugging Face.

## 2. Objetivos e escopo

**Dentro:**
- revisar o World 02 de memória, começando pelo mais fraco;
- chamar um modelo por API com streaming e registrar tokens, custo, tempo até o primeiro token e tempo total;
- entender amostragem por dentro: temperatura e top-p aplicados a uma distribuição que o aluno enxerga;
- entender que a API não guarda a conversa: o histórico volta inteiro a cada turno, conta na janela e é cobrado;
- medir recuperação em contexto longo com repetições suficientes para concluir algo.

**Só como nomes:** cache de prefixo, compactação de contexto, KV cache, raciocínio cobrado como saída, min-p e beam search.

**Fora:** engenharia de prompt, saída estruturada e ferramentas (`w3-scriptorium`), RAG (`w3-mill`) e a comparação de modelos locais (`w3-stall`).

**Neutro quanto ao provedor.** A sala não escolhe um. O aluno usa o que tiver, em Python ou C#. O jogo não chama nenhuma API e nunca pede uma chave.

## 3. O desafio, em quatro partes

O passo `activeReview` passa a se chamar **"Measure the oracle"** e é gravado em partes, com o mecanismo que já existe.

| Parte | Entregável |
| --- | --- |
| **Part 1 — World 2 from memory** | Uma página sem notas: o caminho do texto ao próximo token (tokens, embeddings, atenção com máscara, bloco, softmax), backprop e o que o pré-treino ensina. Depois conferir e listar as lacunas por sala. |
| **Part 2 — The first message** | Um cliente com streaming que registra, por chamada: modelo, tokens de entrada e de saída, custo pelo preço do dia, tempo até o primeiro token e total. Depois, uma conversa de 10 turnos com o custo acumulado ao lado da conta feita à mão. |
| **Part 3 — The dice** | Temperatura e top-p escritos pelo aluno sobre os logits do próprio mini-GPT (ou de um modelo aberto), com amostras em três ajustes. Na API: o que a documentação do modelo diz dos dois parâmetros, e quantas respostas diferentes saem de 10 chamadas iguais. |
| **Part 4 — The long road** | O teste da agulha em 3 comprimentos × 3 posições (começo, meio e fim) × 10 repetições, com agulha e palheiro novos a cada vez. Uma tabela de acertos com o intervalo, e uma frase com o que ela permite concluir. |

A Part 3 muda de lugar o que o passo pedia: a amostragem é feita onde os números aparecem, e funciona com qualquer provedor.

**Custo da Part 4:** 90 chamadas e cerca de 1,26 milhão de tokens de entrada, com contextos de 2, 8 e 32 mil tokens. A US$ 1 por milhão, dá cerca de US$ 1,26. O passo manda calcular isso **antes** de rodar, e aceita contextos menores ou um modelo local.

## 4. Unidades

| # | Unidade | Passo | Adaptação |
| --- | --- | --- | --- |
| 1 | Back at the fire (o World 02 de memória, pela ordem das Embers) | activeReview · 1 | reforço: voltar à sala do card mais fraco |
| 2 | A message and its receipt (pedido, streaming, uso e custo) | activeReview · 2 | |
| 3 | The oracle forgets you (o histórico volta inteiro a cada turno) | activeReview · 2 | `stretch`: cache de prefixo no seu provedor, e o que quebra o prefixo |
| 4 | Loaded dice (softmax com temperatura; top-p) | activeReview · 3 | reforço: softmax de três números à mão |
| 5 | How much proof is enough (repetições e intervalo) | activeReview · 4 | reforço: a cabana de probabilidade do World 01 |
| 6 | Lost on the long road (por que o meio se perde, e o que a agulha não mede) | activeReview · 4 | `stretch`: duas agulhas que precisam ser combinadas |
| 7 | The limits, aloud | explainWithoutNotes | |

**Aquecimento (4 perguntas):** softmax de `[0, 0]`; o que a máscara causal impede; quantos acertos esperar em 10 tentativas com chance de 0,8, e a chance de 5 em 5; o que 10 de 10 permite concluir. Com as quatro certas, a unidade 5 pode ser só folheada.

## 5. Conceito visual

**Um pouso de caravana no fim da tarde.** Uma grande tenda listrada de carmim e ouro fecha o norte, aberta para dentro: tapetes, almofadas, baús e lamparinas de latão. A leste, a carroça carregada e um camelo deitado. A oeste, um poço de pedra e palmeiras. No centro, a fogueira do acampamento, com o mastro de todo checkpoint. Ao fundo, os telhados da cidade dos escribas contra o céu dourado.

A metáfora: **os oráculos moram longe e só respondem por carta.** Cada carta é pesada e paga na ida e na volta, e o mensageiro não lembra da anterior: é preciso mandar tudo outra vez.

- **Paleta:** areia, arenito quente, carmim e ouro nos tecidos, azul `lagoon` nas sombras e nos azulejos. É o oposto da caverna escura do Titan.
- **Movimento:** a fogueira, o pano da tenda ao vento, uma lamparina, a poeira dourada e o camelo que mastiga.
- **Frase-tema:** *"The oracle remembers nothing. You carry the whole conversation, and you pay for its weight."*

**A mentora: The Caravan Master.** Já negociou com todos os oráculos e não confia em nenhum sem medir. Prática, bem-humorada, com um livro de contas na mão. 18 × 28, quatro poses: de pé, respirando, piscando e anotando no livro.

- *"Every oracle answers with confidence. Count how often it is right."*
- *"Ask the price before the question."*
- *"One good answer is a story. Ten are the start of a number."*

## 6. Sala e pontos

**384 × 224**, como o acampamento do World 01, porque são dez pontos.

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `caravan-master` | mentor | The Caravan Master | |
| `embers` | explorable | The Embers | `emberReview` (já existe) |
| `dice-rug` | explorable | The Dice Rug | `loadedDice` (novo) |
| `toll-scale` | explorable | The Toll Scale | `tollScale` (novo) |
| `supply-chest` | kit | Supply Chest | |
| `saddlebags` | resources | Saddlebags | |
| `story-rug` | lesson | Story Rug | |
| `letter-desk` | practice | Letter Desk | |
| `listening-well` | english | Listening Well | |
| `road-banner` | archive | Road Banner | |

**Rota:** Embers → Supply Chest → Saddlebags → Toll Scale → Dice Rug → Story Rug → Letter Desk → Listening Well → Road Banner.

**Supply Chest (kit):** preparar o acesso com segurança. A chave fica numa variável de ambiente, fora do repositório; um limite de gasto é definido no provedor antes da primeira chamada; nenhum dado de cliente ou do trabalho entra nos testes. Há um caminho sem cartão, com um runtime local. A célula de teste só confere que a variável existe, sem mostrar o valor.

## 7. Widgets

O jogo não treina nem chama modelos: calcula sobre dados fixos. Cada estação pede uma previsão antes de mostrar o resultado. Nada é gravado.

### 7.1 `emberReview` — The Embers

O mesmo widget do Lantern Grove, com 12 cards ligados a checks reais do World 02. Só o texto da introdução e o assunto do prompt, hoje escritos para o World 01, passam a vir do kit. A sala do World 02 não muda.

### 7.2 `loadedDice` — The Dice Rug

A distribuição do próximo token de um modelo de verdade, em três frases: uma quase certa, uma com favorito e cauda longa, e uma aberta.

- **Temperature:** prever o que acontece com o primeiro colocado e mover a temperatura. A ordem nunca muda; só as proporções.
- **Top-p:** prever quantos tokens ficam no copo com p = 0,9. O corte se adapta: poucos na frase certa, muitos na aberta.
- **Roll:** dez lançamentos com semente fixa, para ver a variação que as mesmas chances produzem.
- **O fecho:** *"Many hosted models no longer let you load these dice. They still roll them."*

Com o GPT-2, sobre os 50.257 tokens: em "The United States of", "America" cai de 96,6% em T = 1 para 39,8% em T = 1,5, e o top-p de 0,9 guarda 1 token em T = 1. Em "The traveller opened the", "door" tem 44,5% e o top-p ainda guarda 845. Em "At night the desert is", o primeiro tem só 7,5% e o top-p guarda 850.

### 7.3 `tollScale` — The Toll Scale

Três estações, só com aritmética:

1. **The receipt.** Uma conversa com 1.000 tokens de instruções, perguntas de 200 e respostas de 400. O aluno prevê o total de entrada e depois vê cada turno reenviar os anteriores. Preços de exemplo em moedas: 1 por milhão na entrada e 5 na saída.

| Turnos | Entrada cobrada | Conta ingênua | Conta real | Com cache de prefixo |
| --- | --- | --- | --- | --- |
| 10 | 39.000 | 0,027 | 0,059 | 0,031 |
| 20 | 138.000 | 0,053 | 0,178 | 0,068 |
| 40 | 516.000 | 0,105 | 0,596 | 0,160 |

   A conta ingênua cobra cada texto uma vez só. A coluna do cache supõe leitura a 10% do preço e escrita a 125%, com acerto em todos os turnos; a tela diz que isso varia por provedor.

2. **The load.** A mesma conversa contra uma janela de 32 mil tokens. A resposta também precisa caber: o turno 51 ainda cabe, o 52 não. O aluno escolhe o que deixar para trás (cortar o início, resumir, recomeçar) e vê o que cada escolha perde.
3. **The proof.** Quantas repetições bastam? O aluno olha uma tabela de acertos e diz o que ela sustenta.

| Resultado | A taxa real pode ser (95%) |
| --- | --- |
| 1 de 1 | de 2,5% a 100% |
| 5 de 5 | de 48% a 100% |
| 10 de 10 | de 69% a 100% |
| 20 de 20 | de 83% a 100% |
| 45 de 50 | de 78% a 97% |

   Um modelo que acerta 80% das vezes ainda faz 5 de 5 em um terço das tentativas.

## 8. Checks

| id | Atividade · parte | Meets | Strong |
| --- | --- | --- | --- |
| `recall-w2` | activeReview · 1 | Uma página sem notas do texto ao próximo token, conferida, com as lacunas por sala | Também reescreveu de memória as duas lacunas mais fracas |
| `client` | activeReview · 2 | Streaming; tokens, custo e os dois tempos por chamada; 10 turnos com custo previsto e medido | Também explica a diferença entre os dois, e mede o efeito do cache ou mostra por que não se aplica |
| `dice` | activeReview · 3 | Temperatura e top-p próprios sobre logits visíveis, em três ajustes; o que o modelo da API aceita, com a fonte | Também mostra por que temperatura zero não garante a mesma resposta numa API |
| `haystack` | activeReview · 4 | 3 × 3 × 10, com agulhas e textos novos; acertos com intervalo; conclusão que os números sustentam | Também repete com duas agulhas a combinar e compara |
| `limits` | explainWithoutNotes | Sem notas: o que ocupa a janela, por que custo e tempo crescem, por que o meio se perde | Também separa o que mediu do que leu |
| `review-talk` | englishPractice | Três minutos em inglês sobre como um transformer gera texto token a token; três hesitações anotadas | Também é fluente e liga a explicação ao que a API cobra |

## 9. Prontidão

| Pré-requisito | Fontes |
| --- | --- |
| `world2` | `w2-hydra` · bossPassed |
| `tokens` | w2-hut/production → w2-hut/pipeline → `embeddings` |
| `generation` | w2-trial/mini-gpt → `transformers` |
| `attention` | w2-trial/attention → `transformers` |
| `uncertainty` | w1-cottage/distributions → `probability` |
| `speaking` | w2-trial/presentation → w2-tree/talk → `speaking` |

As salas, os checks e as skills citados já existem.

## 10. Recursos e tutor

Todos abriram em 2026-12-30:

- **Hugging Face LLM Course — Deep dive into Text Generation Inference** (`huggingface.co/learn/llm-course/chapter1/8`), no lugar da entrada geral do curso.
- **Hugging Face — How to generate text** (`huggingface.co/blog/how-to-generate`): temperatura, top-k e top-p.
- **Lost in the Middle** (arXiv 2307.03172), agora com nota: os modelos são de 2023; leia o método, não o ranking.
- **RULER** (arXiv 2404.06654): só o resumo e a introdução; o que a agulha simples não mede.

As páginas de streaming, tokens e contexto de Anthropic, OpenAI, Google e Ollama entram como referência no Supply Chest, para o aluno abrir só a do seu provedor.

**Regras do tutor:** pedir a previsão do custo antes do código; não aceitar conclusão sem o número de tentativas; nunca pedir nem receber a chave; não afirmar de memória preço ou parâmetro de um modelo, e mandar abrir a documentação.

## 11. Música e passos

Uma variação do tema do World 03 em sol mixolídio: a corda dedilhada junto ao fogo e uma flauta que canta o motivo devagar, com um tambor de mão leve. Passos em terra. Prévia em áudio na etapa 4, aprovada de ouvido.

## 12. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | passo em 4 partes, 6 checks, 4 recursos |
| `kits/w3-camp.ts` | kit, cards, fatias `dice` e `toll` |
| `interiors.ts` | sala e os widgets `loadedDice` e `tollScale` |
| `domain/` | `sampling.ts` (softmax, top-p, sorteio) e `toll.ts` (conversa, janela, intervalo) |
| `scripts/` | logits gravados offline e um resumo com `--check` em `check:data` |
| `app/interior/` | dois componentes; `EmberReview` recebe assunto e título pelo kit |
| `audio/` | tema da sala |
| Testes e docs | propriedades, schema, arte, som; ADR 0037, README e esta proposta |

## 13. Etapas

Cada etapa passa pelos testes, pelo navegador nos quatro tamanhos e pela sua aprovação.

1. **Palco e blockout:** sala, dez pontos, mentora provisória.
2. **Conteúdo e kit:** passos, checks, recursos, unidades, cards e prompts.
3. **Gerador e widgets.** Testes: a temperatura nunca muda a ordem; top-p guarda o menor grupo que alcança p; a entrada soma o histórico de cada turno; o intervalo confere com valores de referência.
4. **Arte e música:** prévias aprovadas antes de integrar.

## 14. Decisões para revisar

| # | Decisão | Proposta | Alternativa |
| --- | --- | --- | --- |
| D1 | Temperatura e top-p | O aluno os aplica no próprio mini-GPT, e confere na API o que ela aceita | Manter o passo como está, e exigir um modelo que ainda aceite os parâmetros |
| D2 | De onde vêm as chances do Dice Rug | Do GPT-2 pequeno, aberto e com licença MIT. **Exige baixar 548 MB** da Hugging Face para esta máquina, fora do repositório; só os logits entram no projeto | Usar as contagens de letras do poço, já no projeto: sem download, mas com letras no lugar de palavras |
| D3 | Preços | Moedas de exemplo na tela, e o preço real só na evidência do aluno | Mostrar preços reais, que envelhecem em poucos meses |
| D4 | Quatro partes em 0,5 semana | Manter o tempo | Subir para 1 semana, o que muda o total do World 03 |
| D5 | O widget de revisão | Reaproveitar as Embers em todo checkpoint | Um widget de revisão próprio para cada mundo |
| D6 | Ponto de kit | Incluir, porque chave e limite de gasto pedem cuidado | Deixar a preparação dentro da Part 2 |

## 15. Riscos

1. **As APIs mudam rápido.** Por isso o jogo não cita modelos nem preços, e manda abrir a documentação do dia.
2. **Custa dinheiro de verdade,** pouco. O passo pede a conta antes e um limite no provedor, e aceita um modelo local.
3. **O GPT-2 é antigo e pequeno.** Ele mostra como a amostragem funciona, não como um modelo atual responde. A tela diz isso.
4. **O passo principal vale 10 XP** para quatro partes. É o desenho de todo checkpoint, como no Lantern Grove.
5. **O intervalo supõe tentativas independentes.** Repetir a mesma agulha no mesmo texto não conta como dez provas, e o passo avisa.
