# Proposta — The Trial of Attention: `w2-trial` · Attention, Built by Hand

Status: **aprovada** (2026-12-21) · implementada (etapas 1–4, ADR 0034)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0016 (checks e adaptação), ADR 0020 (o yard: o outro `challenge`, evidência em partes e "Ready for the Guardian?"), ADR 0022 (o Guardian), ADR 0024 (salas sob demanda), ADR 0027–0029 e 0033 (grove, shrine, tree e hut), [proposta do yard](w1-yard-adaptive.md), [proposta da cabana](w2-hut-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

É o `challenge` do World 02 e a segunda das quatro salas que faltam para fechar o mundo (hut ✅, trial, well, hydra). O mundo até aqui construiu, peça por peça, tudo de que a atenção precisa: o neurônio e a camada (grove e shrine), o gradiente e o treino em PyTorch (tree) e a tabela de embeddings (hut). O trial junta as peças no **Project 2**: atenção feita à mão, um bloco transformer e um mini-GPT de caracteres treinado de verdade, defendido numa apresentação em inglês. Tudo cabe nos mecanismos existentes; XP, atividades, skills, pré-requisitos, save e as outras salas não mudam.

## 1. Diagnóstico

- **Nó** (`journey.ts`, W2 `challenge`): **2 semanas**, título *Attention, Built by Hand*. Requer `w2-tree` (o segundo `main`) e `w2-hut` (via `extra`). `w2-hydra` (o Titan) requer o trial.
- **Atividades** (fixas por tipo, iguais às do yard): `practicalChallenge` obrigatória (30 XP) e `englishPresentation` de mastery (30 XP). Total **60 XP**.
- **Os passos hoje:**
  - *Project 2 — A didactic transformer*: em PyTorch, sem `nn.MultiheadAttention`, atenção por produto escalar com escala, multi-head com máscara causal, codificação posicional e um bloco (atenção, MLP, resíduos, layer norm); treinar um mini-GPT de caracteres num corpus pequeno e amostrar; entregar código, curva de loss, amostras e um mapa de atenção;
  - *Present the block*: 5 minutos em inglês, "How a transformer block works", com o próprio mapa de atenção.
- **O passo prático tem cinco entregas** num check só (nenhum check hoje). Ele vira cinco partes, com o mecanismo do yard.
- **Sem** checks, kit, interior e widgets. Recursos: `R.illustrated`, `R.attention` e `R.nanogpt`, sem nota.
- **nanoGPT está descontinuado.** O README, conferido em 2026-12-21, abre com *"nanoGPT (this repo) is now very old and deprecated"* e aponta o nanochat, grande demais para um projeto didático. O caminho certo é a aula *Let's build GPT: from scratch, in code, spelled out* e o seu repositório `ng-video-lecture` (`bigram.py`, `gpt.py`, `input.txt`).
- **Ambiente:** o trial vem depois da árvore, então o `.venv` já tem PyTorch (kit da árvore), NumPy, JupyterLab e Matplotlib. Nada novo a instalar. Falta só o corpus.
- **Corpus:** *tiny Shakespeare*, o `input.txt` do `ng-video-lecture`, idêntico ao do `char-rnn` (conferido byte a byte): **1.115.394 caracteres, 65 distintos**. 90/10 dá 1.003.854 de treino e 111.540 de validação. O texto de Shakespeare é de domínio público.
- **Skills:** `transformers` cita `w2-trial` e `w2-well`. Bronze: *"Explain attention, Query, Key and Value, and the parts of a transformer block."* Silver: *"Implement self-attention and a small transformer from scratch, and train it."* O trial entrega o Silver inteiro. `presentations` cita o trial (Bronze: 5 minutos preparados em inglês).
- **Mapa:** a arte `trialDais` é um círculo de runas sobre um estrado de pedra, vigiado por **quatro totens de coruja**. O rótulo é *The Trial of Gradients*, que não combina com o conteúdo (ver decisão 2).
- **Boss:** a rubrica do Titan tem explain, solve, implement, analyse e justify. Ela pede atenção explicada sem notas, as formas em cada passo da multi-head, um bloco escrito de memória e testado, e a comparação de duas variantes (pre- × post-LN, posições aprendidas × senoidais). O trial é onde isso se constrói.
- **Checks que já existem e serão lidos** (nunca copiados):
  - árvore: `by-hand` (softmax e entropia cruzada à mão), `autograd`, `training-loop`, `optimisers`, `init-norm` (batch norm), `explain`, `talk`;
  - cabana: `embeddings`, `pipeline`, `summary`;
  - shrine: `forward`, `by-hand`, `activations`, `no-bend`, `glossary`;
  - biblioteca: `similarity` (produto escalar).
- **Demo:** `midJourney` deixa o shrine em andamento, então o trial abre trancado. Para conferir a sala, usa-se *Complete current place* na barra de demo até a árvore e a cabana estarem concluídas (ou uma variante de demo com as duas), como nas salas anteriores.

## 2. Objetivos e escopo

**Dentro:**
- **Query, Key e Value:** cada token pergunta (query), se anuncia (key) e entrega (value). O peso é a semelhança entre a pergunta de um e o anúncio do outro.
- **Atenção por produto escalar com escala:** `softmax(QKᵀ / √d) V`. Por que dividir por `√d`: com entradas de variância 1, o produto escalar tem desvio-padrão `√d`, e o softmax satura.
- **Máscara causal:** um token só vê os anteriores e a si mesmo; a máscara é `−∞` antes do softmax, não zero depois.
- **Várias cabeças:** `C = h × d`; cada cabeça olha para uma coisa; as saídas são concatenadas e projetadas. As formas `(B, T, C) → (B, h, T, d) → (B, T, C)`.
- **Ordem:** a atenção sozinha não vê a ordem. Trocar os tokens de lugar só troca as saídas de lugar. As posições (aprendidas ou senoidais) resolvem isso.
- **O bloco:** atenção e MLP, cada um com resíduo e layer norm (pre-LN, como no GPT-2); por que resíduos e normalização deixam empilhar.
- **Treinar um mini-GPT** de caracteres: divisão treino/validação, a loss de partida `ln 65 ≈ 4,17`, curva de loss, amostragem, e um orçamento que cabe numa CPU.
- **Ler e mexer:** um mapa de atenção de uma cabeça, e **uma ablação** com o mesmo orçamento (sem posições, ou post-LN), que prepara o *analyse* do Titan.

**Só como nomes:** atenção cruzada e o encoder do artigo original, KV cache, FlashAttention, RoPE. Entram numa frase ou num `stretch`.

**Fora:** pré-treino e fine-tuning (são do `w2-well`), tokenização (feita na cabana; aqui o tokenizer é de caracteres) e modelos grandes. O jogo **não treina** nada: os números dos widgets são calculados offline, sobre exemplos pequenos e fixos.

## 3. Unidades

Dez unidades, dentro dos passos existentes.

| # | Unidade | Passo | `needs` | Adaptação |
| --- | --- | --- | --- | --- |
| 1 | Tokens in, vectors out (a tabela da cabana e as posições somadas) | practical · Part 3 | table | intro; `skimWith` `embeddings` **Silver**; reforço: a estação *Lookup* do Spore Field |
| 2 | Asking and announcing (Q, K, V; o peso como semelhança) | practical · Part 1 | dot | reforço: a estação *Near* do Spore Field (cosseno × produto escalar) |
| 3 | Scale, then softmax (`√d`, saturação, subtrair o máximo) | practical · Part 1 | softmax | reforço: o softmax à mão da árvore |
| 4 | Only the past (a máscara causal) | practical · Part 2 | — | `stretch`: por que a máscara vai antes do softmax |
| 5 | Many heads (formas, `view`/`transpose`, projeção) | practical · Part 2 | matmul | reforço: as formas da árvore; `stretch`: contar os parâmetros de uma camada de atenção |
| 6 | Order (por que a atenção não vê ordem; posições aprendidas e senoidais) | practical · Part 3 | — | `stretch`: RoPE pelo nome |
| 7 | The block (resíduo, layer norm, MLP de 4×) | practical · Part 3 | norm, autograd | reforço: a parte de normalização da árvore |
| 8 | Train it (divisão, `ln 65`, orçamento de CPU, amostragem) | practical · Part 4 | loop, optimisers | reforço: o loop de treino da árvore |
| 9 | Read it, then break it (mapa de atenção e uma ablação) | practical · Part 5 | — | `stretch`: pre- × post-LN em duas profundidades |
| 10 | Present the block (5 minutos em inglês) | englishPresentation | english | reforço: o glossário do shrine e a palestra da árvore |

**Aquecimento:** 5 perguntas, nível **Silver**. Todas certas contam como `embeddings` Silver só na visita, para pular a introdução da unidade 1.
1. Uma tabela de embeddings com 65 tokens e `C = 128`: que forma? (`65 × 128`.)
2. O produto escalar de `(2, 0, 0, 0)` e `(2, 0, 0, 0)`? (`4`.)
3. `softmax(0, 2)`? (`(0,119; 0,881)`.)
4. `QKᵀ` com Q e K de forma `T × d`: que forma? (`T × T`.)
5. A loss de entropia cruzada de um modelo que dá a mesma probabilidade aos 65 caracteres? (`ln 65 ≈ 4,17`.)

## 4. Desafio e entregáveis

O passo prático vira **cinco partes**, com o mecanismo do yard (evidência em partes e regra em `check()`; sem mudar schema nem save).

| Parte | Entregável |
| --- | --- |
| **Part 1 — Attention by hand** | Uma função `attention(q, k, v, mask=None)` com `softmax(QKᵀ/√d)V`, conferida contra `F.scaled_dot_product_attention` em tensores aleatórios, com e sem máscara causal (diferença máxima abaixo de `1e-5`). O exemplo do Gazing Circle (*the owl saw it*) refeito à mão e no código. |
| **Part 2 — Heads and the mask** | Uma `MultiHeadAttention` sem `nn.MultiheadAttention`: projeções, `view`/`transpose` para `(B, h, T, d)`, máscara causal, concatenação e projeção. As formas impressas em cada passo, e um teste de causalidade: mudar o último token não muda as saídas dos anteriores. |
| **Part 3 — The block** | Embeddings de token e de posição, e um bloco pre-LN: `x + attn(ln(x))`, `x + mlp(ln(x))`, com MLP de 4×. Vários blocos empilhados, um layer norm final e a cabeça de saída. O número de parâmetros conferido. |
| **Part 4 — A character-level mini-GPT** | Treinado no *tiny Shakespeare* (ou num corpus próprio, com a fonte), com divisão 90/10. A curva de treino e validação, a loss de partida comparada com `ln(vocabulário)`, a configuração e o tempo de treino, e 500 caracteres amostrados. |
| **Part 5 — Reading and breaking it** | O mapa de atenção de uma cabeça sobre uma amostra, com uma frase sobre o que ela olha. **Uma ablação** com o mesmo orçamento: sem embeddings de posição, ou post-LN no lugar de pre-LN. As duas curvas de validação comparadas e explicadas. |

**Conclusão** (o texto `completion` é atualizado): as cinco partes gravadas. Abrir painel ou marcar check não concede nada.

**Orçamento de CPU.** O `gpt.py` da aula (C = 384, 6 cabeças, 6 camadas, contexto 256) tem **10.788.929** parâmetros e foi feito para GPU. A unidade 8 propõe uma configuração pequena para CPU ou MPS: C = 128, 4 cabeças, 4 camadas, contexto 128, com **824.897** parâmetros. O tempo real é medido na etapa 2.

**Texto corrigido dos passos** (só o texto, o tipo não muda):
- prático: as cinco partes como acima, com o corpus, a referência de conferência (`F.scaled_dot_product_attention`) e a ablação nomeados;
- inglês: sem mudança de conteúdo; passa a pedir, além do mapa de atenção, a ablação da Part 5 como exemplo, e duas perguntas respondidas no fim.

## 5. Conceito visual e narrativa

**O estrado das corujas, à noite.** Uma clareira na floresta de neurônios, a céu aberto, sob lua. No centro, o **estrado de pedra** do mapa, com o círculo de runas. Quatro **totens de coruja** o vigiam, um em cada canto. Cada token é uma **pedra rúnica** no círculo; quando um token pergunta, fios de luz saem dele para as pedras que ele olha, mais grossos onde o peso é maior. Cada coruja olha para uma coisa diferente: são as cabeças. É a metáfora da sala: **cada palavra pergunta, todas respondem, e cada coruja ouve uma coisa**.

- **The Gazing Circle:** o círculo de runas no estrado, onde a atenção de uma cabeça é calculada pedra por pedra.
- **The Four Totems:** os quatro totens, onde as cabeças, a ordem e as formas são comparadas.

**Paleta:** a pedra do estrado do mapa, o ciano `neon` das runas acesas, o `gold` dos olhos das corujas e dos fios de atenção, o violeta da noite do W2 e o verde-escuro da floresta. As runas que a máscara esconde ficam apagadas.

**Luz:** fria, de lua e de runas, com o calor dos olhos das corujas e de dois braseiros.

**Frase-tema:** *"Every word asks, every word answers, and each owl listens for something different."*

## 6. Layout, dimensões e pontos

**352 × 208**, como o yard, o outro `challenge`. Entrada ao sul. O estrado ocupa o centro e é colisão; os totens também.

```
   Scroll Cairn ◆        ═══ floresta ═══          Feather Ledger ◆
   🔥 Torch Brazier   🦉        ◯ ESTRADO ◯        🦉   Herald's Rostrum ◆
                       (The Owl Arbiter)
                     ◇ The Gazing Circle (no estrado)
   Lantern Lectern ◆  🦉   ◇ The Four Totems    🦉   Proving Slab ◆
                       ── trilha sul (saída) ──
```

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `owl-arbiter` | mentor | The Owl Arbiter | |
| `gazing-circle` | explorable | The Gazing Circle | `gazingCircle` |
| `four-totems` | explorable | The Four Totems | `fourTotems` |
| `scroll-cairn` | resources | Scroll Cairn | |
| `lantern-lectern` | lesson | Lantern Lectern | |
| `proving-slab` | practice | Proving Slab | |
| `heralds-rostrum` | english | Herald's Rostrum | |
| `feather-ledger` | archive | Feather Ledger | |
| `torch-brazier` | **kit** | Torch Brazier | |

As coordenadas finais saem na etapa 1 (`interiors.ts`).

**Rota sugerida:** Owl Arbiter → Torch Brazier → Gazing Circle → Scroll Cairn → Lantern Lectern → Four Totems → Proving Slab → Herald's Rostrum → Feather Ledger.

**Ponto `kit` (Torch Brazier):** nada a instalar. O caminho *existing* ativa o `.venv` e roda uma célula que:
- mostra as versões e o dispositivo (CUDA, MPS ou CPU);
- confere a própria atenção contra `F.scaled_dot_product_attention` num tensor pequeno;
- baixa o `input.txt` uma vez para `data/` e mostra `1115394` caracteres e `65` distintos.

O caminho *fresh* manda primeiro ao Potting Bench da árvore, onde o PyTorch é instalado.

## 7. NPC: The Owl Arbiter

A juíza do estrado, com um manto de penas e uma máscara de coruja erguida sobre a testa. Não ensina do zero: pede provas, como o Yard Master, e lembra que tudo já foi visto em outra sala. Painel padrão de mentor (passos, rota adaptada, aquecimento, estado de cada parte) e a lista **"Ready for the Titan?"** (§13).

Falas:
- *"Welcome to the dais. Here every word must ask, and every word must answer."*
- *"Show me the weights before you show me the words."*
- *"An owl that sees the future is a cheat. Mask it."*
- *"Shuffle the stones. If nothing changes, you forgot the order."*

Mede 18 × 28. A arte final tem quatro poses: de pé, respirando, piscando e **baixando a máscara**, quando os olhos das corujas acendem.

## 8. Widgets

**Dados:** nada é treinado no jogo. O gerador offline `scripts/trial-data.ts` (com `--check`) grava os pesos, as saídas e a tabela da escala. As funções puras ficam em `domain/attention.ts`: produto escalar, softmax estável, atenção com e sem escala e máscara, várias cabeças, codificação senoidal e a contagem de parâmetros. Os números abaixo foram conferidos por cálculo em 2026-12-21.

### 8.1 `gazingCircle` — The Gazing Circle

Uma cabeça, quatro pedras: *the owl saw it*. As chaves têm 4 dimensões com nome (substantivo, verbo, artigo, pronome), como o brinquedo do Spore Field, e a tela diz que é um brinquedo. Com `d = 4`, a escala é `√4 = 2`, fácil de fazer à mão.

| token | Key | Query (cabeça A, "onde está o substantivo?") | Value (coruja, ver) |
| --- | --- | --- | --- |
| the | (0, 0, 2, 0) | (0, 0, 0, 0) | (0, 0) |
| owl | (2, 0, 0, 0) | (0, 0, 2, 0) — procura o artigo | (4, 0) |
| saw | (0, 2, 0, 0) | (2, 0, 0, 0) | (0, 4) |
| it | (0, 0, 0, 2) | (2, 0, 0, 0) | (0, 0) |

Estações:
- **Scores:** `QKᵀ`, linha por linha. A linha de `it` é `(0, 4, 0, 0)`. O widget pede uma previsão de qual pedra `it` olha antes de revelar.
- **Scale:** dividir por 2 e aplicar o softmax. A linha de `it` dá `e² / (e² + 3) = ` **0,711** em `owl` e 0,096 nas outras. Sem a escala, 0,948. A tabela da escala mostra o porquê, com `q` e `k` aleatórios de variância 1 e 8 chaves (protótipo; os números finais saem do gerador):

  | d | desvio do score | maior peso, sem escala | maior peso, com escala |
  | --- | --- | --- | --- |
  | 4 | 2,0 | 0,52 | 0,34 |
  | 16 | 4,0 | 0,75 | 0,36 |
  | 64 | 8,0 | 0,88 | 0,36 |
  | 256 | 15,9 | 0,94 | 0,36 |

  A linha: *"without the scale, the softmax picks one stone and stops listening."*
- **Mask:** a máscara causal. `the` só vê a si mesmo (peso 1); `owl` dá **0,881** a `the`; `saw` dá **0,787** a `owl`. As runas mascaradas apagam.
- **Mix:** os pesos vezes os values. A saída de `it` é `0,711·(4, 0) + 0,096·(0, 4) = ` **(2,845; 0,385)**: `it` passou a carregar a coruja.

### 8.2 `fourTotems` — The Four Totems

Estações:
- **Heads:** duas cabeças sobre as mesmas pedras. A cabeça A (acima) procura o substantivo; a cabeça B procura o verbo (`it` pergunta `(0, 2, 0, 0)` e dá 0,711 a `saw`, saída (0,385; 2,845)). As duas saídas de `it` concatenadas dão `(2,845; 0,385; 0,385; 2,845)`. A linha: *"each owl listens for something different."*
- **Order:** sem máscara e sem posições, *the owl saw it* e *it saw the owl* dão a `it` **a mesma saída**, (2,845; 0,385), com o peso 0,711 em `owl` onde quer que ela esteja. Somando a codificação senoidal (d = 4) às queries e às keys, as duas ordens dão saídas diferentes: (2,785; 0,210) e (1,040; 1,657). A linha: *"shuffle the stones; without positions, nothing changes."*
- **Shapes:** a configuração pequena da unidade 8 (B = 4, T = 128, C = 128, h = 4, d = 32), forma a forma: `x (4, 128, 128)`, `q (4, 4, 128, 32)`, `scores (4, 4, 128, 128)`, a saída de volta a `(4, 128, 128)`. A contagem de parâmetros por parte e no total: 824.897; e a do `gpt.py`, 10.788.929.

Os dois widgets terminam com uma referência e um prompt para o tutor, e não gravam nada.

## 9. Checks, evidências e mastery

| id | Atividade · parte | Meets | Strong |
| --- | --- | --- | --- |
| `attention` | practical · Part 1 | `softmax(QKᵀ/√d)V` própria, conferida contra `F.scaled_dot_product_attention` com e sem máscara (diferença < 1e-5); o exemplo *the owl saw it* refeito | Também mostra a saturação sem a escala, e o softmax estável subtraindo o máximo |
| `heads` | practical · Part 2 | Multi-head sem `nn.MultiheadAttention`, com as formas impressas e o teste de causalidade | Também conta os parâmetros da camada à mão e explica por que `C` precisa ser divisível por `h` |
| `block` | practical · Part 3 | Embeddings de token e posição, bloco pre-LN com resíduos e MLP de 4×, empilhado; parâmetros conferidos | Também explica o papel de cada resíduo e de cada layer norm, e diferencia layer norm de batch norm |
| `mini-gpt` | practical · Part 4 | Treinado com divisão 90/10; curvas de treino e validação; loss inicial comparada com `ln(vocabulário)`; configuração, tempo e amostras | Também justifica a configuração pelo orçamento, e mostra o efeito da temperatura na amostragem |
| `reading` | practical · Part 5 | Um mapa de atenção comentado; uma ablação com o mesmo orçamento, as duas curvas de validação comparadas | Também liga o resultado da ablação ao que a atenção não vê sozinha, ou à estabilidade do treino |
| `presentation` | englishPresentation | 5 minutos em inglês: Q, K e V, a máscara, as cabeças e o bloco, com o próprio mapa de atenção | Também responde sem notas a duas perguntas difíceis do prompt do mentor |

Meets e strong continuam autoavaliados: o sistema garante a **presença** de cada parte, não a qualidade. O Lantern Lectern oferece o prompt "review my Part N against Meets/Strong".

A mastery do lugar continua "a apresentação em inglês".

## 10. Skills e progressão

**Sem mudanças** em XP (60 = 30 + 30), atividades, skills, pré-requisitos ou save. O lugar dá evidência para:
- `transformers` Bronze e Silver inteiros;
- `presentations` Bronze;
- reforço de `backpropagation`, `embeddings` e `neural-networks`.

Decisões sobre sistemas compartilhados:
- **Partes no passo prático** (decisão 3), como no yard.
- **2 semanas** mantidas: as partes 1–3 são pequenas e a 4 é a maior; a 5 reaproveita a 4.

## 11. Readiness e adaptação

Usa os mecanismos da ADR 0016: as fontes em ordem (check → skill → evidência), `needs`, reforço, `stretch`, `skimWith` e aquecimento.

| Pré-requisito | Fontes |
| --- | --- |
| `table` | w2-hut/embeddings → w2-hut/pipeline → `embeddings` |
| `dot` | w1-library/similarity → w2-hut/embeddings → `linear-algebra` |
| `softmax` | w2-tree/by-hand → `backpropagation` |
| `matmul` | w2-shrine/forward → w1-library/by-hand → `linear-algebra` |
| `norm` | w2-tree/init-norm → `neural-networks` |
| `autograd` | w2-tree/autograd → `backpropagation` |
| `loop` | w2-tree/training-loop → `neural-networks` |
| `optimisers` | w2-tree/optimisers → `neural-networks` |
| `english` | w2-tree/talk → w2-shrine/glossary → w2-hut/summary → w1-yard/presentation |

Todos os checks citados existem hoje (conferido em `journey.ts`), e as skills `embeddings`, `linear-algebra`, `backpropagation` e `neural-networks` também (`skills.ts`).

## 12. Recursos e prompts

**Recursos principais (4, o máximo)**, conferidos em 2026-12-21 (HTTP 200, títulos lidos):
- **Karpathy — Let's build GPT: from scratch, in code, spelled out** (YouTube `kCc8FmEb1nY`; nova entrada `buildGpt`, `kind: 'video'`). A aula que faz exatamente o projeto: o bigrama, a atenção como média ponderada, a máscara, as cabeças, o bloco e o treino no *tiny Shakespeare*. Nota: assistir em partes, escrevendo antes de ver.
- **karpathy/ng-video-lecture** (`github.com/karpathy/ng-video-lecture`; nova entrada `ngLecture`, `kind: 'code'`). `gpt.py` e `input.txt` da aula. Nota: *"Write your own first, then compare with gpt.py."* Substitui `R.nanogpt`, que se declara descontinuado. O repositório não declara licença; só é lido e linkado.
- **Dive into Deep Learning — Attention** (`d2l.ai/chapter_attention-mechanisms-and-transformers/…`; nova entrada `d2lAttention`). Citado pelos **títulos de seção**, porque o D2L acabou de renumerar (hoje *10.1 Queries, Keys, and Values*, *10.2 Attention Scoring and Masking*, *10.3 Self-Attention and Multiple Heads*, *10.4 Positional Information*, *11.1 The Transformer Block*).
- **The Illustrated Transformer** (Jay Alammar; entrada **existente** `illustrated`, com nota nova): a leitura visual de Q, K, V e das cabeças antes do código.

`R.attention` (o artigo) sai da lista do trial e fica no Titan, onde a rubrica o pede; o texto da unidade 9 cita a Seção 3.2 pelo título.

Referências contextuais (nos widgets e nas unidades, não na lista):
- **PyTorch — `torch.nn.functional.scaled_dot_product_attention`** (docs estáveis), a conferência da Part 1;
- **3Blue1Brown — Attention in transformers, step-by-step**, no reforço da unidade 2;
- **The Annotated Transformer** (Harvard NLP), no `stretch` da unidade 7.

**Regras do tutor (`tutor`):**
- conduzir sem entregar código pronto, e revisar o código que eu escrevo;
- pedir a **forma** de todo tensor antes de qualquer número;
- pedir uma previsão antes de revelar ("which stone does *it* look at?", "what does the mask hide?");
- não aceitar atenção própria sem a conferência contra `F.scaled_dot_product_attention`;
- não aceitar comparação de variantes sem o mesmo orçamento, a mesma semente e a mesma divisão.

**Prompts novos:**
- `gazingCirclePrompt`: calcular à mão os scores, os pesos e a saída de um token num exemplo de 3 ou 4 tokens, com e sem máscara;
- `fourTotemsPrompt`: prever as formas de cada passo da multi-head e explicar por que a atenção sem posições não vê a ordem.

`partReviewPrompt`, o prompt da apresentação (duas perguntas difíceis, como no yard) e o de ajuda do kit são reaproveitados.

## 13. Integração com The Transformer Titan

Como o yard faz com o Guardian, o painel da Owl Arbiter ganha a lista **"Ready for the Titan?"**, lida de um mapa `W2_TITAN` (o mesmo schema de `W1_GUARDIAN`), só leitura, com a frase fixa *"This list adds no requirement and no XP; the Titan is scored by its own rubric."* O campo `at` (o ponto que prepara cada critério na sala do boss) fica vazio até a sala do `w2-hydra` existir.

| Critério | Checks lidos |
| --- | --- |
| `explain` | tree/explain · shrine/no-bend · hut/pipeline · trial/presentation |
| `solve` | tree/by-hand · shrine/by-hand · trial/attention · trial/heads |
| `implement` | tree/autograd · trial/attention · trial/heads · trial/block |
| `analyse` | tree/optimisers · tree/init-norm · shrine/activations · trial/reading |
| `justify` | trial/mini-gpt · tree/optimisers · trial/presentation |

## 14. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | texto dos passos (cinco partes; corpus; conferência; ablação), 6 checks (5 com partes), recursos (`buildGpt`, `ngLecture`, `d2lAttention`, `illustrated` com nota), `completion` atualizado; sem mudar tipo nem XP |
| `art/v2/regions/w2.ts` | o rótulo do mapa (decisão 2) |
| `content/kits/w2-trial.ts` (novo) | kit TRIAL: `setup` sem instalação, pré-requisitos, unidades, aquecimento, tutor, as fatias `circle` e `totems` e a fatia `guardian` com `W2_TITAN` |
| `kits/schema.ts` | schemas `Circle` e `Totems` |
| `interiors.ts` | sala TRIAL com ponto `kit`; `WIDGETS` ganha `gazingCircle` e `fourTotems` |
| `domain/attention.ts` (novo) | softmax estável, atenção com escala e máscara, várias cabeças, codificação senoidal, contagem de parâmetros |
| `scripts/trial-data.ts` + `content/trialData.data.ts` | gerador com `--check`, incluído em `check:data` |
| `app/interior/` | `GazingCircle.tsx`, `FourTotems.tsx`, fatias da visita, ligação em `Interior.tsx` |
| `domain/prompts.ts` | 2 prompts |
| `art/v2/interiors/trial.ts` | sala, Owl Arbiter e props animados |
| Testes | propriedades das funções e do gerador; schema; checks e partes; kit; a lista do Titan; prompts; arte |
| Docs | ADR 0034, README, esta proposta |

Não mudam: o schema das partes, `check()`, `guardianReadiness`, save, skills, itens, a música (decisão 8) e as outras salas.

## 15. Plano em etapas

Cada etapa segue o mesmo ritual:
- tarefa na Central;
- testes, `tsc -b`, `vite build`, `check:data` e os smoke tests;
- browser em desktop, 375 × 812, 812 × 375 e 667 × 375, com o demo e *Complete current place*, depois restaurando o progresso real;
- ADR e README atualizados;
- **aprovação**.

1. **Palco e blockout:** os 9 pontos (com o `kit`), o estrado e os totens como colisão, a Owl Arbiter provisória, o rótulo do mapa e os dois nomes em `WIDGETS`, com o painel "Nothing is laid out here yet." até a etapa 3. Prévia `w2-trial-blockout.png`.
2. **Conteúdo e kit:** passos com o texto corrigido, partes, checks, recursos conferidos, o `setup` (a célula rodada de verdade, e o tempo de treino da configuração pequena medido), pré-requisitos, unidades, aquecimento, tutor, prompts e a lista "Ready for the Titan?".
3. **Gerador e widgets:** `attention.ts`, o gerador e os dois widgets, com testes de propriedade:
   - toda linha de pesos soma 1, e com a máscara tudo acima da diagonal é 0;
   - o softmax não muda quando se soma uma constante à linha;
   - a atenção própria bate com a fórmula ingênua em entradas aleatórias;
   - sem máscara e sem posições, permutar os tokens permuta as saídas (equivariância); com posições, não;
   - na tabela da escala, o desvio do score fica perto de `√d`, o maior peso sem escala cresce com `d` e com escala fica estável;
   - os números da §8: 0,711, 0,881, 0,787, (2,845; 0,385), as duas ordens, e os parâmetros 824.897 e 10.788.929.
4. **Arte final:** prévia em PNG aprovada antes de integrar, a Owl Arbiter em 4 poses, as runas acendendo pedra a pedra, os olhos das corujas piscando e os braseiros.

## 16. Decisões para revisar

1. **Dois widgets**, como nas outras salas: uma cabeça calculada pedra a pedra, e as cabeças, a ordem e as formas.
2. **Renomear o rótulo do mapa** de *The Trial of Gradients* para **The Trial of Attention**, também o nome da sala. Os gradientes são da árvore; aqui o tema é a atenção. Alternativa: manter o rótulo e dar à sala outro nome.
3. **Cinco partes no passo prático**, com a ablação na Part 5, que prepara o *analyse* do Titan. Alternativa: quatro partes, sem a ablação.
4. **Ponto `kit` sem instalação**, só a célula de conferência e o download do corpus. Alternativa: sem ponto de kit, com o corpus no Proving Slab.
5. **O *tiny Shakespeare* como corpus padrão**, com corpus próprio permitido. É o da aula, então dá para comparar com o `gpt.py`.
6. **A configuração pequena para CPU** (824.897 parâmetros) como padrão da unidade 8, e a do `gpt.py` só com GPU.
7. **Trocar `R.nanogpt`** pela aula e pelo `ng-video-lecture`, e tirar `R.attention` da lista do trial (fica no Titan).
8. **A música:** a sala fica com o tema do mapa do W2 por enquanto, e as variações das quatro salas novas são feitas juntas, no fim do mundo (como decidido na cabana).
9. **Nomes originais:** *The Trial of Attention*, *The Owl Arbiter*, *The Gazing Circle*, *The Four Totems*, *Scroll Cairn*, *Lantern Lectern*, *Proving Slab*, *Herald's Rostrum*, *Feather Ledger*, *Torch Brazier*.

## 17. Riscos e limitações

1. **O tempo de treino em CPU** da configuração pequena não foi medido aqui (não há PyTorch nesta máquina de desenvolvimento). A etapa 2 o mede; se passar de uns 15 minutos, a configuração encolhe (C = 64 ou 3 camadas) e o texto muda. **Medido na etapa 2** (ADR 0034): 45 ms por passo na CPU de um Apple M5; 5.000 passos em 3,7 minutos, validação de 4,36 a 1,54. A configuração fica.
2. **A Part 4 depende do hardware** do jogador. O check pede a configuração e o tempo, não uma loss-alvo.
3. **O brinquedo do Gazing Circle tem dimensões com nome**, que uma cabeça real não tem. A tela diz isso, como no Spore Field.
4. **A equivalência com `F.scaled_dot_product_attention`** depende da versão do PyTorch e do dispositivo (em MPS e em float16 as tolerâncias são maiores). A Part 1 pede float32 na CPU.
5. **Meets e strong continuam autoavaliados**; as partes garantem presença, não qualidade.
6. **O D2L renumera os capítulos** de tempos em tempos; por isso ele é citado pelos títulos de seção.
