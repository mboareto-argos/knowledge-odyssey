# Proposta — The Perceptron Shrine: `w2-shrine` · Layers and Activations

Status: **aprovada** (padrão completo; 2 widgets; D2L por título de seção; partes só no passo independente; sem ponto de kit; Shrinekeeper) · ✅ implementada: Etapas 1–4 · prévias: [sala](w2-shrine-art.png), [Shrinekeeper](w2-shrine-keeper.png), [blockout](w2-shrine-blockout.png) · 2026-12-07 · [ADR 0028](../adr/0028-shrine-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0016 (checks e adaptação), ADR 0020 (dados pré-calculados e evidência em partes), ADR 0024 (salas sob demanda), ADR 0027 (Lantern Grove), [proposta do grove](w2-camp-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

É o primeiro lugar `main` do World 02. Continua de onde o grove parou: lá, duas lanternas escondidas dobraram o espaço e XOR virou separável; aqui, as camadas ganham nome, forma de matriz e função de ativação. Tudo cabe nos mecanismos existentes. XP, atividades, skills, pré-requisitos, save, o grove e as salas do W1 não mudam.

## 1. Diagnóstico

- **Nó** (`journey.ts`, W2 `main[0]`): `main`, 1,5 semana. No mapa, o rótulo é *Perceptron Shrine* (ART_DIRECTION: W2 ao entardecer, raízes-"axônios" que brilham, vaga-lumes).
- **Atividades** (fixas por tipo, iguais em todo `main`): `guidedExercise` (20) e `independentExercise` (20) obrigatórias, `explainWithoutNotes` (20) e `englishPractice` (20) de mastery. Total: 80 XP.
- **Os passos hoje:**
  - *Follow the signal* (guiado): "D2L chapter 5", o forward de um MLP de 2 camadas como operações de matriz e uma conta à mão;
  - *Build the forward pass* (independente): forward vetorizado para qualquer número de camadas; ReLU, sigmoid, tanh e GELU com as derivadas; onde a sigmoid satura;
  - *Explain the layers*: sem não linearidade, a rede é um modelo linear;
  - *Read the chapter in English*: "D2L 5.1" e dez termos no glossário.
- **Erro de referência:** o D2L renumerou os capítulos. O capítulo de MLP agora é o **4** e a seção é a **4.1** (*Multilayer Perceptrons*). "Chapter 5" e "5.1" levam a outro lugar. O forward como grafo de computação está na **4.3** (*Forward Propagation, Backward Propagation, and Computational Graphs*).
- **Sem** checks, kit, interior e widgets. Os recursos são `R.d2l` (o livro inteiro) e `R.nn3b1b` (a série inteira), sem nota nem seção.
- **Skills:** `neural-networks` cita `w2-camp` e `w2-shrine`; o Silver é "Implement a vectorised multilayer network forward pass and reason about activations in practice". `technical-reading` cita `w2-shrine`.
- **Ordem real de visita:** quem chega aqui fez o grove (requisito). Os checks do grove e de todo o W1 existem e serão lidos, nunca copiados:
  - `w2-camp/xor`, `w2-camp/limit` (duas camadas com não linearidade separam XOR; sem ela, um mapa só);
  - `w1-library/by-hand`, `w1-library/numpy`, `w1-library/transform`, `w1-library/math-reading`;
  - `w1-observatory/derivatives`;
  - `w1-yard/logistic` (a sigmoid e a derivada dela);
  - `w1-camp/glossary`.
- **Demo:** `midJourney` conclui `w2-shrine` sem partes e cai no comportamento antigo (passo marcado como um todo), como o grove.

## 2. Objetivos e escopo

**Dentro:**
- **O forward pass como álgebra:** `H = φ(XW + b)`, camada por camada, com as formas (`n × d` vezes `d × h`) e o broadcasting do viés. Um lote inteiro numa multiplicação, não um laço por exemplo.
- **Qualquer profundidade:** a rede como uma lista de `(W, b)` e um laço sobre ela, a última camada sem ativação.
- **O que a camada faz ao espaço:** a parte afim estica, gira e desloca; a ativação dobra (ReLU) ou espreme sem dobrar (tanh e sigmoid). Compor camadas com ReLU multiplica as regiões lineares (a função "tenda" do D2L: `2^m` pedaços com `2m` unidades).
- **As quatro ativações e as derivadas:** ReLU, sigmoid, tanh e GELU; onde cada uma é plana; por que a derivada importa (ela multiplica todo gradiente que passa pela unidade).
- **Saturação e unidades mortas:** pesos grandes demais levam a sigmoid e a tanh para a região plana; um viés muito negativo apaga uma ReLU em todos os exemplos. A escala `1/√d` como o motivo de existir uma inicialização.
- **Sem a não linearidade:** qualquer profundidade colapsa num mapa afim só (`W₂W₁`, `W₂b₁ + b₂`).

**Só como nomes:** Leaky ReLU, SiLU/Swish e o teorema da aproximação universal. Entram como contexto de uma frase e como `stretch`.

**Fora** (ficam com a árvore): backpropagation, treinar a rede, inicialização de Xavier e He como receita, batch norm, otimizadores e PyTorch. O shrine **não treina** nada: os pesos são dados.

## 3. Unidades

Oito unidades, dentro dos passos existentes.

| # | Unidade | Passo | `needs` | Adaptação |
| --- | --- | --- | --- | --- |
| 1 | Follow the signal (uma entrada por uma rede 2-2-2 dada: `z`, `h` e a saída, à mão) | guidedExercise | matmul | reforço: voltar às Twin Lanterns, estação *Hidden*, e refazer os quatro cantos |
| 2 | A batch is a matrix (`XW + b`, as formas e o broadcasting do viés) | guidedExercise | matmul | `skimWith` `linear-algebra` **Gold**; reforço: um exemplo de broadcasting do NumPy à mão |
| 3 | Any depth (a rede como lista de camadas; a última sem ativação) | independentExercise · Part 1 | matmul | |
| 4 | Each layer bends the space (a grade pela camada: a ReLU dobra, a tanh espreme sem dobrar) | explainWithoutNotes | transform | `stretch`: ler *Topology of tanh Layers* (Colah) e dizer quando uma camada tanh é invertível |
| 5 | Four flames (as quatro ativações e as derivadas, lado a lado) | independentExercise · Part 2 | derivatives, sigmoid | |
| 6 | When the flame goes flat (saturação: a escala dos pesos e a fração saturada) | independentExercise · Part 3 | derivatives | `stretch`: por que `σ′ ≤ 1/4` encolhe o gradiente em pelo menos `4^−K` ao longo de `K` camadas |
| 7 | Dead lanterns (unidades ReLU que nunca acendem; a Leaky ReLU) | independentExercise · Part 3 | matmul | `stretch`: a nota do CS231n sobre até 40% de unidades mortas com taxa de aprendizado alta |
| 8 | Without the bend (qualquer profundidade sem ativação é um mapa afim) | explainWithoutNotes | xor | reforço: a estação *Flat* das Twin Lanterns |

A leitura em inglês (`englishPractice`) usa o painel de inglês, como nas outras salas.

**Aquecimento:** 4 perguntas.
1. A forma de `X @ W` com `X` de `32 × 3` e `W` de `3 × 4`.
2. `ReLU(−2)` e `ReLU(3)`.
3. `σ′(0)`.
4. `W₂W₁` para duas matrizes 2 × 2 dadas.

Todas certas contam como `linear-algebra` Gold só na visita, para pular a introdução da unidade 2.

## 4. Desafio e entregáveis

O passo guiado fica **inteiro** (um check, sem partes): é curto e serve de gabarito para a Part 1. O passo independente vira **"Build the forward pass"** em **3 partes**, com o mecanismo do yard: evidência em partes e regra em `check()`, sem mudar schema nem save.

| Passo · parte | Entregável |
| --- | --- |
| **Guided — Follow the signal** | O forward da rede 2-2-2 do santuário escrito como operações de matriz e calculado à mão para `x = (1, 2)`: `z₁`, `h` e a saída, com as formas de cada termo. |
| **Part 1 — The forward pass** | `forward(X, layers, act)` em NumPy, vetorizado, para qualquer número de camadas. Confere com a conta à mão do passo guiado e com uma rede de 3 camadas sobre um lote; as formas checadas com `assert`. |
| **Part 2 — Four activations** | ReLU, sigmoid, tanh e GELU e as derivadas num gráfico só (duas colunas: `φ` e `φ′`). Marcados: o máximo de `σ′`, a inclinação da GELU em 0 e o mínimo dela. Uma frase por função sobre onde ela é plana. |
| **Part 3 — Saturation and dead units** | Com a própria rede e entradas aleatórias: a fração de pré-ativações saturadas da sigmoid com pesos de desvio 1 e de desvio `1/√d`; e quantas unidades ReLU morrem quando o viés é empurrado para baixo. Um parágrafo sobre o que isso faria com o treino da árvore. |

**Conclusão** do passo independente: as três partes gravadas. Abrir painel ou marcar check não concede nada.

**Texto corrigido dos passos** (só o texto, o tipo não muda):
- guiado: "Work through D2L 4.1 (*Hidden Layers*) and 4.3 (*Forward Propagation*)…" no lugar de "chapter 5" (*ajuste da etapa 2:* a 4.3.1 do D2L se chama *Computational Graphs*, e é esse o título citado);
- inglês: "Read D2L 4.1, *Multilayer Perceptrons*, in English…" no lugar de "5.1".

Proponho citar o D2L **pelo título da seção, com o número entre parênteses**, para que uma nova renumeração não volte a quebrar a instrução.

## 5. Conceito visual e narrativa

**The Perceptron Shrine ao entardecer.** Um santuário de pedra numa clareira mais funda da floresta, com três fileiras de colunas, uma por camada. Raízes ciano sobem do chão e ligam cada coluna de uma fileira a todas da seguinte: é a rede densa, visível. É a metáfora da sala: **o sinal entra pela fileira da frente e muda de forma a cada fileira que atravessa**.

- **The Folding Glass:** um grande painel de vidro numa moldura de pedra, com uma grade desenhada que se curva.
- **The Four Flames:** quatro braseiros em linha, cada um com uma chama de cor própria (ReLU, sigmoid, tanh e GELU). Um deles quase apagado, pela unidade morta.

**Paleta:** `stone` claro nas colunas e escuro no chão, `violet` no céu, `neon` ciano só nas raízes e nas runas ativas, as quatro chamas em `molten`, `amber`, `rose` e `neon`. Unidades "mortas" em cinza-violeta, como as lanternas apagadas do grove.

**Luz:** crepúsculo violeta, as quatro chamas quentes com cintilação e pulsos ciano subindo pelas fileiras de colunas, da frente para o fundo. Motes no ar.

**Frase-tema:** *"Each layer bends the world a little. Without the bend, a hundred layers are one."*

## 6. Layout, dimensões e pontos

**320 × 200**, como as salas `main` do W1. A 812 × 375, no modo só-sala, cabe a largura toda a 2× e a câmera segue na vertical. A entrada fica ao sul.

```
   Scroll Niche ◆      ║ ║ ║   (fileira 3)   ║ ║ ║        Whispering Alcove ◆
                        ║ ║ ║   (fileira 2)   ║ ║ ║
   ▣ The Folding Glass   ║ ║ ║  (fileira 1)  ║ ║ ║       🔥🔥🔥🔥 The Four Flames
                         (The Shrinekeeper, no altar)
   Reading Plinth ◆                                          Rune Table ◆
   Layer Stele ◆           ── degraus sul (saída) ──
```

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `shrinekeeper` | mentor | The Shrinekeeper | |
| `folding-glass` | explorable | The Folding Glass | `foldingGlass` |
| `four-flames` | explorable | The Four Flames | `fourFlames` |
| `scroll-niche` | resources | Scroll Niche | |
| `reading-plinth` | lesson | Reading Plinth | |
| `rune-table` | practice | Rune Table | |
| `whispering-alcove` | english | Whispering Alcove | |
| `layer-stele` | archive | Layer Stele | |

As coordenadas finais saem na etapa 1 (`interiors.ts`). As colunas são colisão, com corredores entre as fileiras.

**Rota sugerida:** Shrinekeeper → Folding Glass → Scroll Niche → Reading Plinth → Four Flames → Rune Table → Whispering Alcove → Layer Stele (*ajuste da etapa 1:* a Scroll Niche faltava na rota e entra antes da lição, como os recursos nas outras salas). Primeiro ver o sinal mudar de forma, depois estudar, depois as chamas e a evidência.

Sem ponto `kit`: o forward usa o NumPy e o Matplotlib do W1. O ambiente PyTorch continua com `w2-tree`.

## 7. NPC: The Shrinekeeper

A guardiã do santuário, que acende as fileiras na ordem certa. Calma e exata: quer ver as formas das matrizes antes de qualquer número. Usa o painel padrão de mentor (passos, rota adaptada, aquecimento, estado de cada parte).

Falas:
- *"The signal enters at the front row. Watch what each row does to it."*
- *"Tell me the shapes first. The numbers come after."*
- *"A flame that is flat passes nothing back."*
- *"Take away the bend, and all these rows are one stone."*

Mede 18 × 28. Veste túnica longa cor de pedra com faixa violeta e carrega um bastão com uma pequena chama ciano. A arte final tem quatro poses: de pé, respirando, piscando e **erguendo o bastão para acender a fileira seguinte**.

## 8. Widgets

**Dados:** como no grove e nas pedras, nada é treinado no jogo. O gerador offline `scripts/shrine-data.ts` (com `--check`) grava as amostras das estações de saturação e de unidades mortas, com semente fixa. O jogo só **avalia** funções com pesos dados. As funções puras ficam em `domain/activations.ts` (as quatro ativações e derivadas, a camada, o forward e o colapso linear), reaproveitando o que couber de `domain/perceptron.ts`.

GELU é a exata, `z·Φ(z)` com `erf`. A aproximação com tanh do PyTorch (`approximate='tanh'`) difere dela em no máximo 0,0005 em `[−6, 6]`; o texto diz isso numa linha.

### 8.1 `foldingGlass` — The Folding Glass

O sinal atravessando as camadas, e o que cada camada faz ao espaço.

- **Trace:** a rede 2-2-2 do santuário (`W₁ = [[1, −1], [2, 1]]`, `b₁ = (0, −3)`, `W₂ = [[1, 1], [−1, 2]]`, `b₂ = (1, 0)`) com `x = (1, 2)`. O widget pede uma previsão ("which hidden unit stays dark?") e então revela: `z₁ = (−1, 1)`, `h = (0, 1)`, saída `(2, 2)`. É a conta do passo guiado; a primeira unidade está apagada para essa entrada.
- **Bend:** uma grade do quadrado `[−2, 2]²` passa por `W₁x + b₁` e por uma ativação à escolha (identity, ReLU, sigmoid, tanh, GELU). Identity dá um paralelogramo: só afim. ReLU achata as regiões negativas sobre os eixos (dobra e perde informação). Sigmoid e tanh espremem a grade num quadrado sem cortá-la nem dobrá-la (com `W` invertível, a camada é um homeomorfismo, como em Colah). GELU parece a ReLU, com a curva suave perto de zero.
- **Stack:** a função tenda do D2L, `g(z) = 2·ReLU(z) − 4·ReLU(z − ½)`, composta `m` vezes sobre `[0, 1]`. Conferido por cálculo: `m = 1, 2, 3, 4` dão **2, 4, 8 e 16** pedaços lineares, com `2m` unidades, e a imagem continua `[0, 1]`.
- **Flat:** a mesma rede sem ativação. Mostra o mapa composto, `W₂W₁ = [[3, 0], [3, 3]]` e `W₂b₁ + b₂ = (−2, −6)`, e a saída `(1, 3)` no lugar de `(2, 2)`: uma camada só faria o mesmo. *"Depth without a bend is one layer."*

### 8.2 `fourFlames` — The Four Flames

As quatro ativações, as derivadas e os dois modos de uma unidade parar de aprender.

- **Curves:** `φ` e `φ′` das quatro, com um controle de `z`. Conferido por cálculo:
  - `σ′(0) = 0,25` é o máximo da sigmoid; `tanh′(0) = 1`; `GELU′(0) = 0,5`;
  - o mínimo da GELU é **≈ −0,170**, em **z ≈ −0,752** (D2L: "near −0.75");
  - em `z = 3`: `σ′ ≈ 0,045`, `tanh′ ≈ 0,0099` e `GELU′ ≈ 1,012` (a GELU passa um pouco de 1 antes de voltar a 1);
  - em `z = 5`: `σ′ ≈ 0,0066` e `tanh′ ≈ 0,00018`.
- **Saturation:** uma camada sigmoid com 100 entradas, sobre 256 entradas aleatórias pré-calculadas, com desvio dos pesos em `1`, `0,3` e `0,1` (`= 1/√100`). O desvio de `z` fica perto de 10, 3 e 1, e a fração com `|z| > 3` perto de **76%, 32% e 0,3%** (valores esperados de `2(1 − Φ(3/s))`; o gerador grava os da amostra e o teste confere a distância). Uma linha: com `σ′ ≤ 1/4`, cinco camadas sigmoid encolhem o gradiente em pelo menos `4⁻⁵ ≈ 0,001`.
- **Dead units:** 8 unidades ReLU sobre 64 entradas pré-calculadas, com um controle que desloca o viés para baixo. Cada unidade mostra em quantas entradas acende; as que não acendem em nenhuma ficam cinza ("dead: no input lights it, so no gradient reaches it"). Os números por posição do controle saem do gerador. Um botão troca para Leaky ReLU (`α = 0,01`) e mostra a inclinação pequena que sobra.

Os dois widgets terminam com uma referência e um prompt para o tutor, e não gravam nada.

## 9. Checks, evidências e mastery

| id | Atividade · parte | Meets | Strong |
| --- | --- | --- | --- |
| `by-hand` | guidedExercise | O forward da rede dada como operações de matriz, com as formas, e calculado à mão até a saída `(2, 2)` | Também refaz sem a ReLU, chega a `(1, 3)` e mostra que é `W₂W₁x + W₂b₁ + b₂` |
| `forward` | independentExercise · Part 1 | `forward` vetorizado para qualquer profundidade; bate com a conta à mão; formas checadas | Também roda um lote numa multiplicação só por camada e explica o broadcasting do viés |
| `activations` | independentExercise · Part 2 | As quatro funções e derivadas plotadas; o máximo de `σ′` e a inclinação da GELU em 0 marcados | Também marca o mínimo da GELU e diz qual derivada passa de 1 e onde |
| `saturation` | independentExercise · Part 3 | A fração saturada com pesos de desvio 1 e `1/√d`; unidades ReLU mortas contadas com o viés deslocado | Também liga os dois casos ao gradiente (`φ′ ≈ 0`) e propõe uma correção para cada um |
| `no-bend` | explainWithoutNotes | Sem notas: sem ativação, qualquer profundidade é um mapa afim; com ela, cada camada dobra o espaço | Também mostra o colapso com `W₂W₁` e diferencia o que a ReLU e a tanh fazem com uma grade |
| `glossary` | englishPractice | D2L 4.1 lido em inglês; dez termos novos com frases próprias | Também escreve um parágrafo em inglês, sem notas, sobre saturação e unidades mortas usando os termos |

A mastery do lugar continua "explicar sem notas + glossário".

## 10. Skills e progressão

**Sem mudanças** em XP (80), atividades, skills, pré-requisitos ou save. O lugar dá evidência para:
- `neural-networks` Silver: o forward vetorizado e o raciocínio sobre ativações (o texto do Silver é quase este lugar);
- `technical-reading`: o glossário;
- reforço de `linear-algebra` e `calculus`.

Decisões sobre sistemas compartilhados:
- **Partes só no passo independente.** O guiado é curto e vira o gabarito da Part 1; dividi-lo daria checks pequenos demais.
- **1,5 semana** mantida. As três partes reaproveitam o mesmo código: a Part 1 é a base das outras duas.

## 11. Readiness e adaptação

Usa os mecanismos da ADR 0016: as fontes em ordem (check → skill → evidência), `needs`, reforço, `stretch`, `skimWith` e aquecimento.

| Pré-requisito | Fontes |
| --- | --- |
| `matmul` | w1-library/numpy → w1-library/by-hand → `linear-algebra` |
| `transform` | w1-library/transform → `linear-algebra` |
| `derivatives` | w1-observatory/derivatives → `calculus` |
| `sigmoid` | w1-yard/logistic → `machine-learning` |
| `xor` | w2-camp/limit → w2-camp/xor → `neural-networks` |
| `reading` | w1-library/math-reading → w1-camp/glossary → `technical-reading` |

Todos os checks citados existem hoje. É a primeira sala que lê um check do próprio W2 (`w2-camp`); o mecanismo já aceita `node` de qualquer lugar.

## 12. Recursos e prompts

**Recursos principais (3 de no máximo 3)**, todos conferidos em 2026-12-07 (HTTP 200, conteúdo lido):
- **D2L — Multilayer Perceptrons, 4.1** (`d2l.ai/chapter_multilayer-perceptrons/mlp.html`; entrada **existente** `d2lMlp`, com nota nova só para este lugar). Lido: 4.1.2 *Hidden Layers* (o modelo e o papel da não linearidade), 4.1.3 *Depth and Space Folding* (a função tenda e os `2^m` pedaços) e 4.1.4 *Activation Functions* (ReLU e a unidade morta, Leaky ReLU, GELU com inclinação ½ em 0 e o mergulho perto de −0,75, sigmoid com `σ′ ≤ 1/4`, tanh, saturação além de `|z| ≈ 3`). Nota proposta: *"Read 4.1.2 Hidden Layers, 4.1.3 Depth and Space Folding and 4.1.4 Activation Functions."*
- **CS231n — Neural Networks Part 1** (`cs231n.github.io/neural-networks-1/`; nova entrada `cs231nNn1`). *Commonly used activation functions* (sigmoid que satura e não é centrada em zero, tanh, ReLU que "morre", Leaky ReLU) e *Example feed-forward computation* (o forward de 3 camadas em poucas linhas de NumPy).
- **Colah — Neural Networks, Manifolds, and Topology** (`colah.github.io/posts/2014-03-NN-Manifolds-Topology/`; nova entrada `colahManifolds`). *Continuous Visualization of Layers* e *Topology of tanh Layers*: a camada como estica, desloca e espreme, sem dobrar quando `W` é invertível. É a referência do Folding Glass.

`R.d2l` e `R.nn3b1b` saem deste lugar e ficam para a árvore, onde já estão.

Referências contextuais (nos widgets, não na lista):
- **D2L 4.3**, *Forward Propagation, Backward Propagation, and Computational Graphs* (`d2l.ai/chapter_multilayer-perceptrons/backprop.html`), no Trace (*nota de 2026-12-07, proposta da árvore:* o D2L renomeou a seção para *Backpropagation*; o jogo cita só a subseção *4.3.1 Computational Graphs*, que não mudou);
- **Hendrycks e Gimpel, *Gaussian Error Linear Units*** (`arxiv.org/abs/1606.08415`) e a documentação do `torch.nn.GELU`, nas Four Flames;
- **NumPy — Broadcasting** (`numpy.org/doc/stable/user/basics.broadcasting.html`), no reforço da unidade 2.

**Regras do tutor (`tutor`):**
- conduzir sem entregar código pronto;
- pedir as formas de cada matriz antes de qualquer número;
- pedir uma previsão antes de revelar ("which unit stays dark?", "how much of this layer is saturated?");
- toda afirmação sobre uma ativação precisa de um valor da derivada ou de um gráfico;
- não ensinar backpropagation aqui: só dizer que a árvore vai usar estas derivadas.

**Prompts novos:**
- `foldingGlassPrompt`: o forward da rede dada à mão, com e sem a ReLU;
- `fourFlamesPrompt`: prever onde cada ativação é plana e conferir com as derivadas.

`partReviewPrompt` é reaproveitado.

## 13. Integração com The Transformer Titan

A sala **não muda** o boss nem a lista "Ready for the Titan?", que nasce com `w2-trial`. Fica registrado para aquela proposta: `forward` contribui com *build* (o forward vetorizado), `activations` e `saturation` com *reason* (escolher a ativação e ver quando ela trava) e `no-bend` com *explain*.

## 14. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | texto dos passos (D2L por título de seção; independente em 3 partes), 6 checks, recursos (`d2lMlp`, `cs231nNn1`, `colahManifolds`), conclusão; sem mudar tipo nem XP |
| `content/kits/w2-shrine.ts` (novo) | kit SHRINE: pré-requisitos, unidades, aquecimento, tutor e as fatias `glass` e `flames` |
| `kits/schema.ts` | schemas `Glass` e `Flames` |
| `interiors.ts` | sala SHRINE; `WIDGETS` ganha `foldingGlass` e `fourFlames` |
| `domain/activations.ts` (novo) | as quatro ativações e derivadas, a camada, o forward de qualquer profundidade, o colapso afim e a tenda |
| `scripts/shrine-data.ts` + `content/shrineData.data.ts` | gerador com `--check` (amostras de saturação e de unidades mortas), incluído em `check:data` |
| `app/interior/` | `FoldingGlass.tsx`, `FourFlames.tsx`, fatias da visita, ligação em `Interior.tsx` (sala sob demanda, ADR 0024) |
| `domain/prompts.ts` | 2 prompts |
| `art/v2/interiors/shrine.ts` | sala, Shrinekeeper e props animados |
| Testes | propriedades das funções e do gerador; schema; checks e partes; kit; prompts; arte; smoke test da sala (`e2e/`) |
| Docs | ADR 0028, README, esta proposta |

Não mudam: o schema das partes, `check()`, readiness, save, skills, itens, o grove e as salas do W1.

## 15. Plano em etapas

Cada etapa segue o mesmo ritual:
- tarefa na Central;
- testes, `tsc -b`, `vite build`, `check:data` e os smoke tests;
- browser em desktop, 375 × 812, 812 × 375 e 667 × 375, com `midJourney` e depois restaurando o progresso real;
- ADR e README atualizados;
- **aprovação**.

1. **Palco e blockout:** os 8 pontos, as colunas como colisão, alcance, Shrinekeeper provisória e os dois nomes em `WIDGETS`, com o painel "Nothing is laid out here yet." até a etapa 3. Prévia `w2-shrine-blockout.png`.
2. **Conteúdo e kit:** passos com o texto do D2L corrigido, partes, checks, recursos conferidos, kit (pré-requisitos, unidades, aquecimento, tutor) e os prompts.
3. **Gerador e widgets:** `activations.ts`, o gerador e os dois widgets, com testes de propriedade:
   - o Trace dá `z₁ = (−1, 1)`, `h = (0, 1)` e `(2, 2)`; sem ativação, `(1, 3)` e o mapa `W₂W₁` igual ao forward;
   - derivadas analíticas batem com diferenças finitas nas quatro funções;
   - `σ′ ≤ 1/4`, `GELU′(0) = ½` e o mínimo da GELU perto de `(−0,752; −0,170)`;
   - a tenda composta `m` vezes tem `2^m` pedaços para `m ≤ 4`;
   - a fração saturada cai com a escala dos pesos e fica perto dos valores esperados;
   - o número de unidades mortas nunca diminui quando o viés desce.
4. **Arte final:** prévia em PNG (`interior-preview.ts`) aprovada antes de integrar, a Shrinekeeper em 4 poses, pulsos subindo pelas fileiras, as quatro chamas cintilando e motes.

## 16. Decisões para revisar

1. **Dois widgets**, o padrão das salas `main` do W1. Alternativa: um terceiro só para a Stack (a tenda), hoje uma estação do Folding Glass.
2. **D2L citado pelo título da seção**, com o número entre parênteses, para sobreviver a uma nova renumeração. Alternativa: só o número (4.1), como era.
3. **Partes só no passo independente**; o guiado fica inteiro e serve de gabarito.
4. **Trocar `R.d2l` e `R.nn3b1b`** por D2L 4.1, CS231n e Colah. O 3Blue1Brown já está no grove (lição 1) e na árvore (série).
5. **GELU exata** (`erf`) no jogo, com uma linha sobre a aproximação do PyTorch.
6. **Sem ponto de kit.** O PyTorch continua com a árvore.
7. **Nomes originais:** *The Shrinekeeper*, *The Folding Glass*, *The Four Flames*, *Scroll Niche*, *Reading Plinth*, *Rune Table*, *Whispering Alcove*, *Layer Stele*.

## 17. Riscos e limitações

1. As frações de saturação e as unidades mortas dependem da amostra. O gerador fixa a semente e o texto diz que os números do aluno vão variar perto dos do santuário.
2. "Saturado" usa o corte `|z| > 3`, o do D2L. É um limiar didático, e o texto diz isso.
3. A analogia "a ReLU dobra o espaço" vale para a parte negativa achatada sobre os eixos; a tenda mostra a dobra de verdade com duas ReLU. O texto separa os dois casos para não confundir "achatar" com "dobrar".
4. O D2L pode mudar de novo. O link checker (ADR 0025) pega a página fora do ar, mas não uma seção renumerada; citar pelo título reduz esse risco.
