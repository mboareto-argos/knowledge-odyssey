# Proposta — The Hermit's Toadstool: `w2-hut` · Tokens and Embeddings

Status: **aprovada** (2026-12-21) · ✅ implementada: Etapas 1–4 · prévias: [sala](w2-hut-art.png), [Word-Weaver](w2-hut-wordweaver.png), [blockout](w2-hut-blockout.png) · [ADR 0033](../adr/0033-hut-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0016 (checks e adaptação), ADR 0018 (cottage, a outra sala `side`), ADR 0020 (dados pré-calculados e evidência em partes), ADR 0024 (salas sob demanda), ADR 0027–0029 (grove, shrine e tree), [proposta da árvore](w2-tree-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

É o lugar `side` do World 02 e o primeiro dos quatro que faltam para fechar o mundo: hut, trial, well e hydra. Até aqui o W2 tratou de números que entram na rede. A cabana responde de onde vêm esses números quando a entrada é **texto**. O texto é cortado em tokens, cada token vira um id, e cada id vira uma linha de uma tabela de vetores. O `w2-trial` (a atenção) começa exatamente dessa tabela: por isso o nó já é pré-requisito do trial (`extra: { 'w2-trial': ['w2-hut'] }`). Tudo cabe nos mecanismos existentes. XP, atividades, skills, pré-requisitos, save e as outras salas não mudam.

## 1. Diagnóstico

- **Nó** (`journey.ts`, W2 `side`): `side`, **1 semana**, título *Tokens and Embeddings*. No mapa, *The Hermit's Toadstool*, uma cabana-cogumelo à esquerda do caminho para o trial. O resumo fala de uma *word-weaver's hut*: *"text is cut into tokens and every token gets a place in a space of meaning."*
- **Atividades** (fixas por tipo, iguais em todo `side`): `guidedExercise` obrigatória, `activeReview` e `englishPractice` de mastery.
- **Os passos hoje:**
  - *Build a tokenizer* (guiado): BPE seguindo o minbpe, comparação de contagens com um tokenizer de produção em inglês, português e código, depois embeddings pré-treinados com vizinhos e uma analogia;
  - *Recall the pipeline*: o caminho de uma string até um vetor, sem notas;
  - *Listen and summarise*: uma palestra sobre tokenização (o vídeo do Karpathy) e um resumo de 200 palavras.
- **O passo guiado tem três entregas de natureza diferente** (o algoritmo, a comparação com produção e os embeddings) num check só. Ele vira três partes, como na árvore.
- **Sem** checks, kit, interior e widgets. Os recursos são `R.minbpe` (só o repositório) e `R.hfLlm` (o curso inteiro), sem nota.
- **Ambiente:** (*ajuste da etapa 2:* o `gensim` não instala no Python 3.14 nem no 3.15, sem roda e com a compilação falhando; o kit instala só o `tiktoken` e lê o mesmo arquivo GloVe do gensim-data com NumPy, como o risco 1 da §17 previa. Ver a ADR 0033.) O kit do W1 (`w1-camp`) instala NumPy, JupyterLab e Matplotlib. A árvore acrescenta o PyTorch, mas a cabana pode ser visitada **antes** da árvore (as duas abrem depois do shrine). A cabana não pode contar com o PyTorch. Ela precisa de `tiktoken` (o tokenizer de produção) e de `gensim` (vetores GloVe pré-treinados). Conferido no PyPI em 2026-12-21: `tiktoken` 0.14.0 e `gensim` 4.4.0, ambos com rodas para Python 3.13.
- **Skills:** `embeddings` cita `w2-hut` e `w3-mill`. O Silver é *"Implement a BPE tokenizer and use embeddings for similarity and retrieval"*. A cabana entrega a primeira metade e a similaridade; a recuperação fica com o moinho do W3. `listening` cita `w2-hut` (o vídeo).
- **Ordem real de visita:** quem chega aqui concluiu o shrine (pré-requisito do side). Os checks do W1 e do W2 existem e serão lidos, nunca copiados:
  - `w1-library/similarity` (produto escalar e distância), `w1-library/numpy`, `w1-library/by-hand`;
  - `w2-shrine/forward` (uma camada é um produto de matriz).
- **Demo:** `midJourney` deixa o shrine em andamento, então a cabana abre trancada. Para conferir a sala, usa-se *Complete current place* na barra de demo, como na árvore.

## 2. Objetivos e escopo

**Dentro:**
- **Texto é bytes.** UTF-8 dá 1 byte a `w`, 2 a `ã` e 4 a `🍄`. Um tokenizer de bytes nunca encontra um símbolo desconhecido: no pior caso, cai para os bytes.
- **BPE:** contar pares vizinhos, fundir o mais frequente, repetir. O vocabulário cresce uma fusão por vez, e a sequência encolhe. O empate é decidido por uma regra fixa: no minbpe, ganha o par visto primeiro.
- **Codificar e decodificar:** as fusões são aplicadas **na ordem em que foram aprendidas**. Uma palavra nunca vista se quebra em pedaços conhecidos. Decodificar é concatenar os bytes, e a volta tem que ser exata.
- **Pré-divisão:** sem ela, as fusões atravessam os espaços (`"the w"` vira um token). O GPT-2 introduziu a divisão por regex, e o GPT-4 a mantém.
- **O custo de uma língua:** o mesmo texto gasta mais tokens em português do que em inglês num tokenizer treinado majoritariamente em inglês. Isso pesa no custo, na janela de contexto e na qualidade.
- **Embedding é uma tabela:** o id de um token seleciona uma linha de uma matriz `V × d`. É o mesmo que multiplicar um vetor one-hot pela matriz.
- **Similaridade:** cosseno contra produto escalar. O produto escalar mistura direção e tamanho, e o cosseno só olha a direção.
- **Analogias** por aritmética de vetores, e por que são frágeis: o vizinho mais próximo do resultado costuma ser uma das próprias palavras de entrada, e a avaliação as exclui.

**Só como nomes:** WordPiece, Unigram/SentencePiece, tokens especiais, embeddings de sentença. Entram como contexto de uma frase e como `stretch`. Os embeddings de sentença e a busca vetorial voltam no `w3-mill`.

**Fora:** treinar word2vec ou GloVe, embeddings posicionais (são do `w2-trial`), a camada de embedding sendo treinada dentro de um modelo (é do trial e do well) e bancos vetoriais. O jogo **não treina** nada: as fusões e as similaridades são calculadas offline sobre dados pequenos e fixos.

## 3. Unidades

Oito unidades, dentro dos passos existentes.

| # | Unidade | Passo | `needs` | Adaptação |
| --- | --- | --- | --- | --- |
| 1 | Text is bytes (UTF-8, `encode`, por que bytes e não caracteres) | guidedExercise · Part 1 | — | `stretch`: por que um tokenizer só de caracteres teria um vocabulário de mais de 150 mil símbolos |
| 2 | Count and merge (pares, a fusão mais frequente, o empate) | guidedExercise · Part 1 | numpy | reforço: a estação *Merges* do Merge Loom, à mão, antes do código |
| 3 | Encode and decode (aplicar as fusões em ordem; a volta exata) | guidedExercise · Part 1 | numpy | `stretch`: por que codificar só com a tabela de vocabulário, sem a ordem das fusões, dá outro resultado |
| 4 | Split first (a regex do GPT-2; fusões que atravessam espaços) | guidedExercise · Part 2 | — | `stretch`: o `RegexTokenizer` do minbpe e os tokens especiais |
| 5 | The price of a language (o `o200k_base` do tiktoken em inglês, português e código) | guidedExercise · Part 2 | — | reforço: contar à mão os bytes de três palavras com acento |
| 6 | The table (id → linha; one-hot × E) | guidedExercise · Part 3 | matmul | reforço: a estação *Lookup* do Spore Field |
| 7 | Near and far (cosseno contra produto escalar; vizinhos no GloVe) | guidedExercise · Part 3 | similarity | `skimWith` `linear-algebra` **Gold** |
| 8 | From string to vector (o caminho inteiro, sem notas) | activeReview | — | reforço: refazer as estações *Encode* e *Lookup* em sequência |

O resumo em inglês (`englishPractice`) usa o painel de inglês, como nas outras salas.

**Aquecimento:** 4 perguntas.
1. Quantos bytes tem `"ação"` em UTF-8? (`6`: `ç` e `ã` têm 2 cada.)
2. Em `"aaab"`, qual é o par mais frequente e quantas vezes aparece? (`aa`, 2 vezes.)
3. O cosseno entre `(1, 0)` e `(3, 0)`? (`1`.)
4. Uma tabela de embeddings com 50 mil tokens e `d = 64`: quantos números? (`3.200.000`.)

Todas certas contam como `linear-algebra` Gold só na visita, para pular a introdução da unidade 7.

## 4. Desafio e entregáveis

O passo guiado vira **três partes**, com o mecanismo do yard (evidência em partes e regra em `check()`, sem mudar schema nem save).

| Passo · parte | Entregável |
| --- | --- |
| **Guided · Part 1 — Your own BPE** | Um BPE de bytes seguindo o `BasicTokenizer` do minbpe: `train`, `encode` e `decode`. Treinado num texto seu (por exemplo, as suas notas do W1 e do W2), com as 10 primeiras fusões listadas. A volta `decode(encode(t)) == t` conferida num texto que **não** foi usado no treino, com português e um emoji. |
| **Guided · Part 2 — Against a production tokenizer** | O mesmo parágrafo em inglês, o mesmo em português e um trecho de código, contados pelo seu tokenizer e pelo `o200k_base` do tiktoken, numa tabela de tokens por palavra. Uma palavra mostrada partida pelos dois, e um parágrafo explicando as diferenças: o tamanho do treino, a pré-divisão, a língua. |
| **Guided · Part 3 — A space of meaning** | Os vetores `glove-wiki-gigaword-50` (pelo `gensim`): os vizinhos mais próximos de cinco palavras escolhidas por você, uma analogia que funciona e uma que falha, e uma similaridade calculada à mão com NumPy (cosseno) que bate com a do `gensim`. |

**Conclusão** (o texto `completion` é atualizado): as três partes do guiado gravadas. Abrir painel ou marcar check não concede nada.

**Texto corrigido dos passos** (só o texto, o tipo não muda):
- guiado: as três partes como acima, com o tokenizer de produção nomeado (`o200k_base`), e o GloVe 50 em vez de "pretrained embeddings";
- revisão: sem mudança de conteúdo; o texto passa a dizer "bytes → tokens → ids → vectors";
- inglês: nomeia o vídeo do Karpathy (*Let's build the GPT Tokenizer*) e permite escolher uma das primeiras seções, dizendo quais minutos foram resumidos. O vídeo inteiro tem mais de duas horas.

## 5. Conceito visual e narrativa

**Dentro do cogumelo do eremita.** Uma sala redonda sob o chapéu de um cogumelo gigante, com as lamelas formando o teto, como as costelas de uma tenda. No centro, um **tear** onde fios de letras entram de um lado e saem tecidos em fitas mais largas: cada fusão é um nó do tecido. Do outro lado, um canteiro de **esporos luminosos** flutuando em grupos, cada esporo uma palavra. Palavras parecidas flutuam juntas. É a metáfora da sala: **o texto é tecido em tokens no tear; cada token cai como um esporo no seu lugar no espaço**.

- **The Merge Loom:** o tear central, com os fios de bytes e as fitas das fusões.
- **The Spore Field:** um canteiro de musgo baixo, à direita, onde os esporos pairam em aglomerados.

**Paleta:** o vermelho-escuro e o creme do chapéu do cogumelo (o mesmo do `mushroomHut` do mapa), o teal das lamelas e da palha do mapa, `amber` nos fios do tear, `neon` ciano nos esporos. Esporos de palavras "desconhecidas" em cinza-violeta, como as lanternas apagadas do grove.

**Luz:** interior quente, de lamparina, com os esporos dando um brilho frio ao lado direito. Esporos sobem devagar do canteiro e somem no teto.

**Frase-tema:** *"Every word is woven from smaller threads, and every thread has its place."*

## 6. Layout, dimensões e pontos

**320 × 208**, como o cottage, a outra sala `side`. A entrada fica ao sul. O tear ocupa o centro e é colisão; o canteiro dos esporos é colisão baixa à direita.

```
   Shelf of Spools ◆     (lamelas do chapéu)        Listening Horn ◆
   ⚙ Spore Satchel            ▓ TEAR ▓              ≈ The Spore Field
   ▣ The Merge Loom      (The Word-Weaver, ao tear)
   Thread Basket ◆        Mushroom Desk ◆           Pattern Board ◆
                       ── porta sul (saída) ──
```

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `word-weaver` | mentor | The Word-Weaver | |
| `merge-loom` | explorable | The Merge Loom | `mergeLoom` |
| `spore-field` | explorable | The Spore Field | `sporeField` |
| `shelf-of-spools` | resources | Shelf of Spools | |
| `mushroom-desk` | lesson | Mushroom Desk | |
| `pattern-board` | practice | Pattern Board | |
| `listening-horn` | english | The Listening Horn | |
| `thread-basket` | archive | Thread Basket | |
| `spore-satchel` | **kit** | Spore Satchel | |

As coordenadas finais saem na etapa 1 (`interiors.ts`).

**Rota sugerida:** Word-Weaver → Spore Satchel → Merge Loom → Shelf of Spools → Mushroom Desk → Spore Field → Pattern Board → Listening Horn → Thread Basket. O ambiente vem primeiro porque o GloVe é um download de cerca de 66 MB e pode correr enquanto o BPE é escrito.

**Ponto `kit` (Spore Satchel):** reaproveita o schema `setup` do `w1-camp` (caminhos *fresh* e *existing*, comandos por sistema, célula de validação). Ativa o mesmo `.venv`, instala `tiktoken` e `gensim` e roda uma célula que:
- codifica e decodifica `"hello world"` com o `o200k_base` e confere a volta;
- carrega `glove-wiki-gigaword-50` pelo `gensim.downloader` (o primeiro carregamento baixa o arquivo) e mostra os três vizinhos de `"word"`.

O comando e a compatibilidade do `gensim` com o NumPy do `.venv` são conferidos na etapa 2.

## 7. NPC: The Word-Weaver

O eremita do cogumelo, que tece palavras com fios de letras. Calmo e minucioso: conta cada par antes de dar um nó. Usa o painel padrão de mentor (passos, rota adaptada, aquecimento, estado de cada parte).

Falas:
- *"Welcome, traveller. Mind the spores. Every word here is woven from smaller threads."*
- *"I count every pair before I tie a knot. The commonest pair always wins."*
- *"A word I have never seen still falls apart into threads I know."*
- *"Near in meaning, near in space. Mostly."*

Mede 18 × 28. Túnica de fios coloridos, capuz em forma de pequeno chapéu de cogumelo, barba longa e um carretel na mão. A arte final tem quatro poses: de pé, respirando, piscando e **puxando um fio, que faz o tear dar um nó**.

## 8. Widgets

**Dados:** nada é treinado no jogo. O gerador offline `scripts/hut-data.ts` (com `--check`) grava as fusões, as codificações e as similaridades. As funções puras ficam em `domain/tokens.ts`: os bytes UTF-8, o BPE com a regra de empate do minbpe, `encode`/`decode`, o cosseno, o produto escalar, os vizinhos e a analogia. Os números abaixo foram conferidos por cálculo em 2026-12-21.

### 8.1 `mergeLoom` — The Merge Loom

O texto sendo tecido em tokens, uma fusão por vez.

- **Bytes:** `"word"` tem 4 caracteres e 4 bytes; `"ação"` tem 4 caracteres e **6 bytes** (`97, 195, 167, 195, 163, 111`); `"🍄"` tem 1 caractere e **4 bytes** (`240, 159, 141, 132`). O widget pede uma previsão do número de bytes antes de revelar.
- **Merges:** um corpus de palavras com contagens: `word ×6`, `words ×4`, `weave ×5`, `weaver ×4`, `weaving ×3`, `woven ×3` (**129** símbolos). Um botão funde o par mais frequente. A regra de empate é a do minbpe: ganha o par visto primeiro. A tela mostra os pares empatados.

  | # | Fusão | Contagem | Empatados | Tokens |
  | --- | --- | --- | --- | --- |
  | 1 | `w` + `o` | 13 | — | 116 |
  | 2 | `w` + `e` | 12 | `ea`, `av`, `ve` | 104 |
  | 3 | `we` + `a` | 12 | `av`, `ve` | 92 |
  | 4 | `wea` + `v` | 12 | `ve` | 80 |
  | 5 | `wo` + `r` | 10 | `rd` | 70 |
  | 6 | `wor` + `d` | 10 | — | 60 |
  | 7 | `weav` + `e` | 9 | — | 51 |
  | 8 | `word` + `s` | 4 | `weave`+`r` | 47 |

  No fim: `word`, `words`, `weave`, `weave·r`, `weav·i·n·g`, `wo·v·e·n`. O widget pede uma previsão da próxima fusão antes de cada passo.
- **Encode:** palavras que não estavam no corpus, codificadas aplicando as 8 fusões na ordem: `weavers` → `weave·r·s`, `sword` → `s·word`, `waver` → `w·a·v·e·r` (nenhuma fusão se aplica), `rewoven` → `r·e·wo·v·e·n`. A linha: *"a word I have never seen still falls apart into threads I know."*
- **Split first:** a frase *"the weaver wove the words, and the words wove the weaver"* (56 bytes), treinada como texto corrido, sem pré-divisão. A primeira fusão é `e` + espaço (6 vezes), e na quarta já existe o token `"the w"`, que atravessa o espaço. A linha: *"without a split, the threads cross the gaps between words."* Com a divisão por palavras, isso não acontece.

### 8.2 `sporeField` — The Spore Field

Cada token tem um lugar, e a distância diz alguma coisa.

Um espaço de **brinquedo**, com 8 palavras em 4 dimensões **com nome**: luz, água, tamanho e plural. O widget diz com todas as letras que as dimensões de um embedding real não têm nome. É só assim que os números cabem na cabeça.

| palavra | luz | água | tamanho | plural |
| --- | --- | --- | --- | --- |
| lantern / lanterns | 4 | 0 | 1 | 0 / 3 |
| ember / embers | 3 | 0 | −1 | 0 / 3 |
| river / rivers | 0 | 4 | 2 | 0 / 3 |
| pebble / pebbles | 0 | 1 | −2 | 0 / 3 |

- **Lookup:** a tabela `8 × 4`; o id de `ember` (2) seleciona a terceira linha, e `one-hot(2) · E` dá a mesma linha.
- **Near:** os vizinhos de `lantern` pelo **cosseno**: `ember` 0,844, `lanterns` 0,809, `embers` 0,612. Pelo **produto escalar**: `lanterns` 17 e `ember` 11. As duas medidas discordam sobre quem é o mais próximo: o produto escalar premia o vetor maior. A linha: *"the dot product hears loudness; the cosine hears only direction."*
- **Analogy:** `lanterns − lantern + river = (0, 4, 2, 3)`, exatamente `rivers` (cosseno 1). A direção do plural funciona. Depois, *"lantern is to ember as river is to…?"*: `river − lantern + ember = (−1, 4, 0, 0)`. Sem excluir as entradas, o mais próximo é o próprio `river` (0,868). Excluindo, é `rivers` (0,721), e não `pebble` (0,434). A linha: *"analogies are fragile; always leave the question's own words out."*

Os dois widgets terminam com uma referência e um prompt para o tutor, e não gravam nada.

## 9. Checks, evidências e mastery

| id | Atividade · parte | Meets | Strong |
| --- | --- | --- | --- |
| `bpe` | guidedExercise · Part 1 | Um BPE de bytes com `train`, `encode` e `decode`; as 10 primeiras fusões listadas; a volta exata num texto fora do treino, com português e um emoji | Também mostra que aplicar as fusões fora de ordem muda o resultado, e explica a regra de empate |
| `production` | guidedExercise · Part 2 | Inglês, português e código contados pelos dois tokenizers numa tabela de tokens por palavra; uma palavra partida pelos dois; um parágrafo sobre as diferenças | Também liga a diferença ao custo e à janela de contexto, e mostra uma fusão que atravessa um espaço sem a pré-divisão |
| `embeddings` | guidedExercise · Part 3 | Os vizinhos de cinco palavras no GloVe 50; uma analogia que funciona e uma que falha; um cosseno à mão que bate com o do `gensim` | Também mostra a diferença entre cosseno e produto escalar num par, e explica por que a analogia exclui as palavras de entrada |
| `pipeline` | activeReview | Sem notas: string → bytes → tokens → ids → linhas da tabela, conferido depois, com as lacunas anotadas | Também diz onde a pré-divisão e os tokens especiais entram no caminho |
| `summary` | englishPractice | Um resumo de 200 palavras, em inglês, de uma seção do vídeo do Karpathy, com os minutos indicados | Também é preciso nos termos e cita uma afirmação do vídeo que você conferiu no próprio código |

A mastery do lugar continua "revisão sem notas + resumo em inglês".

## 10. Skills e progressão

**Sem mudanças** em XP, atividades, skills, pré-requisitos ou save. O lugar dá evidência para:
- `embeddings` Silver, a parte do BPE e da similaridade (a recuperação fica com o `w3-mill`);
- `embeddings` Bronze inteiro;
- `listening`: o resumo do vídeo;
- reforço de `linear-algebra`.

Decisões sobre sistemas compartilhados:
- **Partes no passo guiado** (decisão 2), como na árvore.
- **1 semana** mantida: as três partes são pequenas, e a Part 3 é mais leitura que código.

## 11. Readiness e adaptação

Usa os mecanismos da ADR 0016: as fontes em ordem (check → skill → evidência), `needs`, reforço, `stretch`, `skimWith` e aquecimento.

| Pré-requisito | Fontes |
| --- | --- |
| `numpy` | w1-library/numpy → `linear-algebra` |
| `matmul` | w2-shrine/forward → w1-library/by-hand → `linear-algebra` |
| `similarity` | w1-library/similarity → `linear-algebra` |

Todos os checks citados existem hoje (conferido em `journey.ts`).

## 12. Recursos e prompts

**Recursos principais (3 de no máximo 4)**, conferidos em 2026-12-21 (HTTP 200, títulos lidos):
- **Karpathy — minbpe** (`github.com/karpathy/minbpe`; entrada **existente** `minbpe`, com nota nova). O README descreve o `BasicTokenizer`, o `RegexTokenizer` e o `GPT4Tokenizer`, que reproduz o `cl100k_base` do tiktoken. Nota proposta: *"Write BasicTokenizer yourself first, then compare with basic.py; regex.py is the split of Part 2."*
- **Hugging Face LLM Course — Byte-Pair Encoding tokenization** (`huggingface.co/learn/llm-course/chapter6/5`; nova entrada `hfBpe`). O algoritmo passo a passo, com treino e codificação. Substitui `R.hfLlm` (o curso inteiro).
- **D2L — Word Similarity and Analogy, 18.7** (`d2l.ai/chapter_natural-language-processing-pretraining/similarity-analogy.html`; nova entrada `d2lAnalogy`). Vizinhos por cosseno e analogias com vetores GloVe pré-treinados: é a Part 3. Citado pelo título (o D2L renumera).

Referências contextuais (nos widgets e no inglês, não na lista):
- **Karpathy — Let's build the GPT Tokenizer** (YouTube, `zduSFxRajkE`), no passo de inglês;
- **tiktoken** (`github.com/openai/tiktoken`), no kit e na Part 2;
- **Sennrich et al. 2015, Neural Machine Translation of Rare Words with Subword Units** (`arxiv.org/abs/1508.07909`), no `stretch` da unidade 2;
- **The Illustrated Word2vec** (Jay Alammar), no reforço da unidade 7.

**Regras do tutor (`tutor`):**
- conduzir sem entregar código pronto;
- pedir uma previsão antes de revelar ("which pair merges next?", "how many bytes?", "which word is nearest?");
- toda codificação precisa da volta conferida (`decode(encode(t)) == t`);
- toda comparação de tokenizers usa o mesmo texto e conta tokens por palavra, não só o total;
- toda analogia exclui as palavras de entrada, e o texto diz isso.

**Prompts novos:**
- `mergeLoomPrompt`: treinar à mão as primeiras fusões de um corpus pequeno e codificar uma palavra nova;
- `sporeFieldPrompt`: prever os vizinhos por cosseno e por produto escalar e explicar a diferença.

`partReviewPrompt` e o prompt de ajuda do kit (`setupHelp`) são reaproveitados.

## 13. Integração com The Transformer Titan

A sala **não muda** o boss nem a lista "Ready for the Titan?", que nasce com `w2-trial`. Fica registrado para aquela proposta: o trial começa da tabela de embeddings desta sala (a estação *Lookup*), e `pipeline` contribui com *explain* (o caminho do texto até a entrada do bloco).

## 14. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | texto dos passos (três partes; `o200k_base`; GloVe 50; o vídeo nomeado), 5 checks com partes no guiado, recursos (`minbpe` com nota, `hfBpe`, `d2lAnalogy`), `completion` atualizado; sem mudar tipo nem XP |
| `content/kits/w2-hut.ts` (novo) | kit HUT: `setup` com `tiktoken` e `gensim`, pré-requisitos, unidades, aquecimento, tutor e as fatias `loom` e `spores` |
| `kits/schema.ts` | schemas `Loom` e `Spores` |
| `interiors.ts` | sala HUT com ponto `kit`; `WIDGETS` ganha `mergeLoom` e `sporeField` |
| `domain/tokens.ts` (novo) | bytes UTF-8, BPE com a regra de empate do minbpe, `encode`/`decode`, cosseno, produto escalar, vizinhos e analogia |
| `scripts/hut-data.ts` + `content/hutData.data.ts` | gerador com `--check` (fusões, codificações e similaridades), incluído em `check:data` |
| `app/interior/` | `MergeLoom.tsx`, `SporeField.tsx`, fatias da visita, ligação em `Interior.tsx` (sala sob demanda, ADR 0024) |
| `domain/prompts.ts` | 2 prompts |
| `art/v2/interiors/hut.ts` | sala, Word-Weaver e props animados |
| Testes | propriedades das funções e do gerador; schema; checks e partes; kit e setup; prompts; arte; smoke test da sala (`e2e/`) |
| Docs | ADR 0033, README, esta proposta |

Não mudam: o schema das partes, `check()`, readiness, save, skills, itens, a música (ver decisão 7) e as outras salas.

## 15. Plano em etapas

Cada etapa segue o mesmo ritual:
- tarefa na Central;
- testes, `tsc -b`, `vite build`, `check:data` e os smoke tests;
- browser em desktop, 375 × 812, 812 × 375 e 667 × 375, com `midJourney` e *Complete current place*, depois restaurando o progresso real;
- ADR e README atualizados;
- **aprovação**.

1. **Palco e blockout:** os 9 pontos (com o `kit`), o tear e o canteiro como colisão, alcance, Word-Weaver provisório e os dois nomes em `WIDGETS`, com o painel "Nothing is laid out here yet." até a etapa 3. Prévia `w2-hut-blockout.png`.
2. **Conteúdo e kit:** passos com o texto corrigido, partes, checks, recursos conferidos, o `setup` (comando e compatibilidade conferidos), pré-requisitos, unidades, aquecimento, tutor e os prompts.
3. **Gerador e widgets:** `tokens.ts`, o gerador e os dois widgets, com testes de propriedade:
   - `decode(encode(t)) == t` para textos com acentos e emojis;
   - cada fusão reduz o número de tokens exatamente pela contagem do par; (*ajuste da etapa 3:* reduz pelo número de substituições feitas da esquerda para a direita, que é menor quando o par se sobrepõe, como em "aaa"; no corpus da §8.1 nenhum par se sobrepõe e a redução é a contagem. Ver a ADR 0033.)
   - as 8 fusões e as contagens da §8.1, com os empates decididos pelo par visto primeiro;
   - as codificações de `weavers`, `sword`, `waver` e `rewoven`;
   - sem pré-divisão, a 4.ª fusão da frase é `"the w"`;
   - os cossenos e produtos escalares da §8.2, e as duas analogias com e sem exclusão.
4. **Arte final:** prévia em PNG aprovada antes de integrar, o Word-Weaver em 4 poses, o tear com fios âmbar dando nós, esporos subindo do canteiro e as lamelas do chapéu.

## 16. Decisões para revisar

1. **Dois widgets**, como nas outras salas. Alternativa: um só (o tear), com os embeddings em texto.
2. **Três partes no passo guiado**: o algoritmo, a comparação com produção e os embeddings. Alternativa: o guiado inteiro num check, como estava.
3. **Ponto `kit` com `tiktoken` e `gensim`**, sem PyTorch, porque a cabana pode vir antes da árvore. Alternativa: só um parágrafo de instalação no Pattern Board.
4. **GloVe 50 pelo `gensim`** (licença PDDL, cerca de 66 MB) na Part 3, em vez de um modelo de embeddings de sentença. Os vetores de palavras deixam as analogias visíveis; os de sentença ficam para o `w3-mill`.
5. **Espaço de brinquedo com dimensões nomeadas** no Spore Field, dito como brinquedo na tela. Alternativa: uma projeção 2D de vetores GloVe reais, pré-calculada, que é real mas não dá para conferir de cabeça.
6. **Trocar `R.hfLlm`** (o curso inteiro) pela página de BPE do curso e pela seção de analogias do D2L; o minbpe fica, com nota. O vídeo do Karpathy entra só no passo de inglês, com uma seção à escolha.
7. **A música.** A cabana não ganhou variação na etapa de áudio do W2 (só o grove, o shrine e a árvore). Proponho deixar a sala com o tema do mapa do W2 por enquanto e fazer as variações das quatro salas novas juntas, no fim do mundo.
8. **Nomes originais:** *The Word-Weaver*, *The Merge Loom*, *The Spore Field*, *Shelf of Spools*, *Mushroom Desk*, *Pattern Board*, *The Listening Horn*, *Thread Basket*, *Spore Satchel*.

## 17. Riscos e limitações

1. **O `gensim` costuma atrasar o suporte a NumPy e Python novos.** Hoje há rodas para Python 3.13; a etapa 2 confere a instalação no `.venv` do kit, e o prompt de ajuda do kit cobre o erro comum. Se quebrar, a alternativa é ler o arquivo GloVe com NumPy puro.
2. **O download do GloVe** (cerca de 66 MB) pode falhar em redes lentas. O kit avisa o tamanho e o tempo antes.
3. **As contagens de tokens da Part 2 variam** com o texto e a versão do tiktoken. O check pede a comparação e a explicação, não um número.
4. **O espaço de brinquedo pode passar a impressão de que as dimensões de um embedding real têm nome.** O widget diz o contrário na primeira tela, e a Part 3 usa vetores reais.
5. **Analogias famosas** (rei − homem + mulher) funcionam pior do que a fama sugere, e já foram criticadas por isso. O widget mostra uma que falha de propósito, e o tutor pede sempre a exclusão das entradas.
