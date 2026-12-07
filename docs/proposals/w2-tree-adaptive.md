# Proposta — The Great Neuron Tree: `w2-tree` · Backpropagation

Status: **aprovada** (2 widgets; rede do shrine reaproveitada; partes nos dois passos obrigatórios; ponto de kit com PyTorch; Fashion-MNIST; D2L por título de seção; Rootwarden) · ✅ implementada: Etapas 1–4 · prévias: [sala](w2-tree-art.png), [Rootwarden](w2-tree-rootwarden.png), [blockout](w2-tree-blockout.png) · 2026-12-07 · [ADR 0029](../adr/0029-tree-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0016 (checks e adaptação), ADR 0020 (dados pré-calculados e evidência em partes), ADR 0024 (salas sob demanda), ADR 0027 (Lantern Grove), ADR 0028 (Perceptron Shrine), [proposta do shrine](w2-shrine-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

É o segundo lugar `main` do World 02. Continua de onde o shrine parou: lá, o sinal atravessou as camadas com pesos dados, e as derivadas das ativações foram desenhadas mas não usadas. Aqui o erro faz o caminho de volta, cada peso recebe a sua parte da culpa, e a rede finalmente **treina**. Tudo cabe nos mecanismos existentes. XP, atividades, skills, pré-requisitos, save, o grove, o shrine e as salas do W1 não mudam.

## 1. Diagnóstico

- **Nó** (`journey.ts`, W2 `main[1]`): `main`, **2 semanas**, título *Backpropagation*. No mapa, *The Great Neuron Tree* (*ajuste da etapa 2:* a versão aprovada chamava a sala de *Backpropagation Tree*; o nome segue o mapa e os textos do grove e do shrine, que já diziam *Great Neuron Tree*). O resumo já tem a metáfora: *"Through the roots of the great tree, errors flow backwards, and every weight learns its share of the blame."*
- **Atividades** (fixas por tipo, iguais em todo `main`): `guidedExercise` (20) e `independentExercise` (20) obrigatórias, `explainWithoutNotes` (20) e `englishPractice` (20) de mastery. Total: 80 XP.
- **Os passos hoje:**
  - *Derive the backward pass* (guiado): gradientes à mão de uma rede de 2 camadas com entropia cruzada, refazer o micrograd e conferir com diferenças numéricas;
  - *Train with optimisers* (independente): MLP em MNIST ou Fashion-MNIST no PyTorch com SGD, SGD com momentum e Adam; curvas de perda; inicialização e batch norm;
  - *Explain backprop*: a regra da cadeia de trás para frente e por que o Adam adapta o passo por parâmetro;
  - *Explain the chain rule*: gravação de 3 minutos em inglês, com desenho, sem roteiro.
- **O passo guiado é grande demais para um check só.** Ele tem duas entregas de natureza diferente (a conta à mão e um motor de autograd). O independente tem três (o laço de treino, a comparação de otimizadores, inicialização e normalização).
- **Sem** checks, kit, interior e widgets. Os recursos são `R.micrograd` (só o repositório), `R.d2l` (o livro inteiro) e `R.nn3b1b` (a série inteira), sem nota nem seção.
- **O D2L renumerou de novo.** Conferido em 2026-12-07: *Backpropagation* é a **4.3**, *Numerical Stability and Initialization* a **4.4**, *Stochastic and Minibatch Gradient Descent* a **9.2**, *Momentum* a **9.4**, *Adam and AdamW* a **9.5** e *Normalization Layers* a **7.3**. O shrine cita a 4.3 com o título antigo (*Forward Propagation, Backward Propagation, and Computational Graphs*); a seção agora se chama *Backpropagation* e a subseção *4.3.1 Computational Graphs* continua. É mais um motivo para citar pelo título (decisão 2 do shrine), e a correção do texto do shrine entra na etapa 2 daqui. *Ajuste da etapa 2:* o código do shrine cita só a subseção *4.3.1 Computational Graphs*, que não mudou; a correção ficou na proposta do shrine.
- **Ambiente:** nenhum lugar até aqui instala o PyTorch. O kit do W1 (`w1-camp`, Outfitter’s Table) instala NumPy, JupyterLab e Matplotlib. A árvore é o primeiro lugar que precisa de `torch`.
- **Skills:** `backpropagation` cita só `w2-tree`. O Silver é *"Implement autograd for a small network, pass a gradient check, and train real networks in PyTorch"*: é o lugar quase palavra por palavra. `speaking` cita `w2-tree` (a gravação).
- **Ordem real de visita:** quem chega aqui fez o shrine (requisito). Os checks do shrine, do grove e do W1 existem e serão lidos, nunca copiados:
  - `w2-shrine/by-hand`, `w2-shrine/forward`, `w2-shrine/activations`, `w2-shrine/saturation`;
  - `w1-observatory/derivatives`, `w1-observatory/loss-gradients`, `w1-observatory/descent`;
  - `w1-library/numpy`, `w1-library/by-hand`;
  - `w1-observatory/speaking`.
- **Demo:** `midJourney` deixa o shrine em andamento, então a árvore abre trancada nele. Para conferir a sala, usa-se *Complete current place* na barra de demo (conclui o shrine na cópia de demonstração). *Ajuste da etapa 1:* a versão aprovada dizia que o `midJourney` concluía a árvore; não conclui.

## 2. Objetivos e escopo

**Dentro:**
- **A regra da cadeia num grafo:** cada nó conhece só a própria derivada local; o gradiente que chega de cima é multiplicado por ela e passado para baixo. Os padrões das portas: a soma distribui, o produto troca as entradas, o máximo (e a ReLU) roteia.
- **Backprop em forma de matriz:** `δ = p − y` na saída com softmax e entropia cruzada; `∂L/∂W = δ hᵀ`, `∂L/∂h = Wᵀ δ`, e `δ` multiplicado por `φ′(z)` ao atravessar a ativação. As formas do gradiente são as formas do parâmetro.
- **Um motor de autograd escalar** (o micrograd): o `Value`, o grafo, a ordem topológica e o gradiente **acumulado** (`+=`), não atribuído.
- **Checagem de gradiente:** diferença central, erro relativo, a escolha de `h`, e o que acontece perto de uma dobra da ReLU.
- **Treinar:** o laço do PyTorch (`zero_grad`, `backward`, `step`), o minilote, a taxa de aprendizado e o limite em que o SGD diverge.
- **Otimizadores:** SGD, momentum (a velocidade e a janela `1/(1 − β)`), Adam (média do gradiente, média do quadrado, correção de viés, passo por coordenada).
- **Inicialização e normalização:** o gradiente como produto ao longo das camadas (some ou explode), Xavier e He como a escala que mantém a variância, e a batch norm como estabilizador.

**Só como nomes:** Nesterov, AdaGrad, RMSProp, AdamW e layer norm. Entram como contexto de uma frase e como `stretch`. A layer norm volta com o transformer (`w2-trial`).

**Fora:** convoluções, regularização além do weight decay em uma frase, agendas de taxa de aprendizado além de "diminuir com o tempo", treino em GPU e treino distribuído. O jogo **não treina** nada: as trajetórias e os gradientes são calculados offline ou com pesos dados.

## 3. Unidades

Nove unidades, dentro dos passos existentes.

| # | Unidade | Passo | `needs` | Adaptação |
| --- | --- | --- | --- | --- |
| 1 | The chain on a graph (um grafo pequeno à mão: valores para frente, gradientes para trás) | guidedExercise · Part 1 | chain | reforço: a estação *Chain rule* do observatório e uma composta de três funções à mão |
| 2 | Gates (soma, produto e máximo; o que cada porta faz com o gradiente que chega) | guidedExercise · Part 1 | chain | `skimWith` `calculus` **Gold** |
| 3 | Blame through the shrine (a rede 2-2-2 do shrine com softmax e entropia cruzada, de trás para frente) | guidedExercise · Part 1 | forward, loss-grad | reforço: refazer o Trace do Folding Glass |
| 4 | Build the engine (o `Value`, a ordem topológica, `+=` e o `backward`) | guidedExercise · Part 2 | matmul | `stretch`: `tanh` e `exp` como operações próprias, com a derivada local |
| 5 | Check the gradient (diferença central, erro relativo, a escolha de `h` e as dobras) | guidedExercise · Part 2 | chain (*ajuste da etapa 2:* `derivatives` não é um pré-requisito deste kit; `chain` lê o mesmo check) | `stretch`: por que a diferença para frente erra `O(h)` e a central `O(h²)` |
| 6 | The training loop in PyTorch (dataset, `DataLoader`, modelo, `zero_grad`/`backward`/`step`) | independentExercise · Part 1 | descent | reforço: o kit do PyTorch (ponto `kit`) e o tutorial *Learn the Basics* |
| 7 | Three winds (SGD, momentum e Adam no mesmo modelo, cada um com a sua taxa) | independentExercise · Part 2 | descent | `stretch`: AdamW e por que o weight decay sai do gradiente |
| 8 | Roots that vanish (inicialização: o gradiente como produto; Xavier e He; batch norm) | independentExercise · Part 3 | saturation | `stretch`: a quebra de simetria (pesos iguais aprendem igual) |
| 9 | The blame, explained (a regra da cadeia de trás para frente e o passo por coordenada do Adam) | explainWithoutNotes | chain | reforço: a estação *Blame* das Roots of Blame |

A gravação em inglês (`englishPractice`) usa o painel de inglês, como nas outras salas.

**Aquecimento:** 4 perguntas.
1. `d/dx (3x + 1)²` em `x = 1` (resposta: `24`).
2. `ReLU′(−1)` e `σ′(0)` (`0` e `0,25`).
3. Com softmax e entropia cruzada, `p = (0,7; 0,3)` e alvo `y = (1, 0)`: `∂L/∂logits` (`(−0,3; 0,3)`).
4. Um passo de SGD com `w = 2`, gradiente `4` e `η = 0,1` (`1,6`).

Todas certas contam como `calculus` Gold só na visita, para pular a introdução da unidade 2.

## 4. Desafio e entregáveis

Os **dois** passos obrigatórios viram partes, com o mecanismo do yard (evidência em partes e regra em `check()`, sem mudar schema nem save). É a primeira sala com partes no passo guiado: o passo é de duas semanas e tem duas entregas de natureza diferente (decisão 3).

| Passo · parte | Entregável |
| --- | --- |
| **Guided · Part 1 — Blame by hand** | Os gradientes da rede 2-2-2 do shrine com `x = (1, 2)`, softmax e entropia cruzada para a classe 0, de trás para frente: `δ₂`, `∂L/∂W₂`, `∂L/∂h`, `δ₁`, `∂L/∂W₁`, com as formas. Uma frase sobre a unidade apagada. |
| **Guided · Part 2 — Your own autograd** | Um `Value` escalar com `+`, `*`, `**`, `relu` e `backward` por ordem topológica, seguindo o micrograd. Os gradientes da Part 1 refeitos com ele, e uma checagem de gradiente (diferença central) com erro relativo abaixo de `1e-6` num MLP pequeno. |
| **Independent · Part 1 — The training loop** | Um MLP no Fashion-MNIST em PyTorch com o laço completo, a curva de perda de treino e a acurácia de teste por época. |
| **Independent · Part 2 — Three optimisers** | O mesmo modelo, a mesma semente e o mesmo número de épocas com SGD, SGD com momentum (`β = 0,9`) e Adam; uma busca curta de taxa para cada um; as três curvas no mesmo gráfico e um parágrafo sobre quem ganhou e por quê. |
| **Independent · Part 3 — Initialisation and normalisation** | Uma rede mais funda (5 a 8 camadas) com pesos pequenos demais, grandes demais e com Xavier/He; a norma do gradiente por camada no primeiro passo; depois a mesma rede com batch norm. Um parágrafo sobre o que mudou. |

**Conclusão** (o texto `completion` continua valendo): as duas partes do guiado e as três do independente gravadas. Abrir painel ou marcar check não concede nada.

**Texto corrigido dos passos** (só o texto, o tipo não muda):
- guiado: cita D2L *Backpropagation* (4.3) e o micrograd, e diz qual rede derivar (a do shrine), no lugar de "a 2-layer network";
- independente: **Fashion-MNIST** (o do tutorial do PyTorch) no lugar de "MNIST or Fashion-MNIST", e a rede mais funda da Part 3;
- explicar e gravar: sem mudança de conteúdo.

## 5. Conceito visual e narrativa

**The Great Neuron Tree ao entardecer.** Uma clareira em volta de uma árvore enorme, de tronco largo, cujas raízes saem do chão em três anéis e se ligam como camadas. As folhas da copa são a saída; as raízes mais fundas, as entradas. É a metáfora da sala: **o sinal sobe da raiz à copa; a culpa desce da copa à raiz**. Pulsos ciano sobem (o forward, como no shrine) e pulsos âmbar descem (o gradiente).

- **The Roots of Blame:** uma laje de pedra no pé da árvore com as raízes gravadas num grafo, onde a luz âmbar desce de nó em nó.
- **The Three Winds:** um vale em miniatura num tanque raso de areia, com três folhas (uma por otimizador) descendo cada uma por um caminho.

**Paleta:** `bark`/`stone` escuro no tronco, `violet` no céu, `neon` ciano no forward, `amber` no gradiente. As três folhas em `molten`, `neon` e `rose` (SGD, momentum, Adam). Raízes "mortas" (gradiente zero) em cinza-violeta, como as lanternas do grove e as unidades do shrine.

**Luz:** crepúsculo violeta, pulsos âmbar descendo pelas raízes, folhas caindo devagar da copa e vaga-lumes.

**Frase-tema:** *"Every weight takes its share of the blame, and no more."*

## 6. Layout, dimensões e pontos

**320 × 200**, como as salas `main`. A entrada fica ao sul. O tronco ocupa o centro-norte e é colisão; as raízes do primeiro anel são colisão baixa, com passagens entre elas.

```
   Hollow Archive ◆        (copa)  ▓▓▓▓▓▓▓▓      Knothole ◆
                              ║ TRONCO ║
   ▣ Roots of Blame      ══ raízes, 3 anéis ══     ≈ The Three Winds
                        (The Rootwarden, junto ao tronco)
   Seed Shelf ◆   Potting Bench ⚙           Bark Desk ◆      Ring Stump ◆
                         ── trilha sul (saída) ──
```

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `rootwarden` | mentor | The Rootwarden | |
| `roots-of-blame` | explorable | The Roots of Blame | `rootsOfBlame` |
| `three-winds` | explorable | The Three Winds | `threeWinds` |
| `hollow-archive` | resources | Hollow Archive | |
| `bark-desk` | lesson | Bark Desk | |
| `ring-stump` | practice | Ring Stump | |
| `knothole` | english | The Knothole | |
| `seed-shelf` | archive | Seed Shelf | |
| `potting-bench` | **kit** | Potting Bench | |

As coordenadas finais saem na etapa 1 (`interiors.ts`).

**Rota sugerida:** Rootwarden → Potting Bench → Roots of Blame → Hollow Archive → Bark Desk → Three Winds → Ring Stump → Knothole → Seed Shelf. O ambiente vem cedo porque a Part 2 do guiado já roda código e o independente inteiro precisa do PyTorch.

**Ponto `kit` (Potting Bench):** reaproveita o schema `setup` do `w1-camp` (caminhos *fresh* e *existing*, comandos por sistema, célula de validação). Ativa o mesmo `.venv`, instala `torch` e `torchvision` e roda uma célula que mostra as versões, o dispositivo disponível (`cpu`, `cuda` ou `mps`) e um autograd mínimo: `x = 2`, `y = x³`, `y.backward()`, `x.grad == 12`. O comando de instalação sai do seletor do pytorch.org e é conferido na etapa 2 (no Linux, a roda padrão do pip traz CUDA; o kit oferece a variante só-CPU).

## 7. NPC: The Rootwarden

O guardião da árvore, que acompanha a culpa descendo pelas raízes. Paciente e justo: cada peso recebe exatamente a sua parte, nem mais nem menos. Usa o painel padrão de mentor (passos, rota adaptada, aquecimento, estado de cada parte).

Falas:
- *"The signal climbs. The blame comes down. Same roots, both ways."*
- *"Each knot only knows its own slope. That is enough."*
- *"A root that never lit gets no blame — and learns nothing."*
- *"Check the gradient before you trust it."*

Mede 18 × 28. Manto cor de casca com capuz de musgo e um cajado de raiz com um pequeno fruto âmbar. A arte final tem quatro poses: de pé, respirando, piscando e **apoiando o cajado no chão, que manda um pulso âmbar pelas raízes**.

## 8. Widgets

**Dados:** como no grove e no shrine, nada é treinado no jogo. O gerador offline `scripts/tree-data.ts` (com `--check`) grava as trajetórias dos otimizadores e a tabela da checagem de gradiente. As funções puras ficam em `domain/backprop.ts` (o grafo escalar com forward e backward, o backward da rede 2-2-2, a diferença central e os três otimizadores num quadrático), reaproveitando `forward`, `act` e `slope` de `domain/activations.ts`.

### 8.1 `rootsOfBlame` — The Roots of Blame

A culpa descendo pelo grafo, nó por nó.

- **Chain:** um grafo pequeno, `L = (a·b + c)²` com `a = 2`, `b = −3`, `c = 10` (`a·b + c = 4`, `L = 16`). O widget pede uma previsão do gradiente em cada nó antes de revelar: `∂L/∂(ab+c) = 8`, `∂L/∂c = 8`, `∂L/∂a = 8·b = −24`, `∂L/∂b = 8·a = 16`.
- **Gates:** as três portas lado a lado com o mesmo gradiente chegando de cima. A soma passa igual para as duas entradas; o produto troca (cada entrada recebe o valor da outra); o máximo e a ReLU mandam tudo para um lado e zero para o outro.
- **Blame:** a rede 2-2-2 do shrine com `x = (1, 2)`, softmax e entropia cruzada para a classe 0. Conferido por cálculo:
  - saída `(2, 2)`, `p = (0,5; 0,5)`, `L = ln 2 ≈ 0,693`;
  - `δ₂ = p − y = (−0,5; 0,5)`; `∂L/∂W₂ = [[0, −0,5], [0, 0,5]]`, `∂L/∂b₂ = (−0,5; 0,5)`;
  - `∂L/∂h = W₂ᵀδ₂ = (−1; 0,5)`;
  - `δ₁ = (0; 0,5)`, porque a primeira unidade está apagada (`z₁ = −1`, `ReLU′ = 0`);
  - `∂L/∂W₁ = [[0, 0], [0,5, 1]]`, `∂L/∂b₁ = (0; 0,5)`.
  A primeira linha de `W₁` não recebe culpa nenhuma: é a unidade morta do shrine vista por dentro. *"A root that never lit gets no blame."*
- **Check:** a diferença central e a diferença para frente para um peso escolhido, com `h` em `10⁻¹ … 10⁻⁹`, numa tabela de erro relativo: a central cai como `h²` e a para frente como `h` (para frente, conferido no `W₁[1][0]`: `2,5·10⁻²`, `2,5·10⁻⁴`, `2,5·10⁻⁶` com `h = 10⁻¹, 10⁻³, 10⁻⁵`), até o arredondamento vencer perto de `10⁻⁷`–`10⁻⁹`. Uma segunda linha mostra a dobra: perturbar `W₁[0][0]` com `h` grande faz `z₁[0]` passar de `−1` para cima de zero, e a diferença numérica deixa de ser `0` (CS231n, *kinks*). O peso de exemplo da tabela é escolhido na etapa 3 para que o erro da central não seja zero por simetria (no `W₁[1][0]` a perda é simétrica em torno do ponto e a central sai exata até `10⁻¹³`). *Ajuste da etapa 3:* a estação usa `x = (2, 1)`, porque em `x = (1, 2)` vale `p = (0,5; 0,5)` e a diferença central sai exata por simetria; em `(2, 1)` a central cai como `h²` até cerca de `4·10⁻¹¹` em `h = 10⁻⁵`, e a para frente erra `7,5·10⁻²`, `7,3·10⁻³`, … A tabela vai de `10⁻¹` a `10⁻⁸`.

### 8.2 `threeWinds` — The Three Winds

Três otimizadores descendo o mesmo vale.

- **Valley:** o quadrático mal condicionado `f(x, y) = ½(x² + 25y²)` a partir de `(−4, 1)`, em curvas de nível, com as três trajetórias pré-calculadas e um botão de passo a passo. Conferido por cálculo (passos até `f < 10⁻³`):
  - SGD com `η = 0,05`: **88 passos**, ziguezagueando em `y`;
  - momentum `β = 0,9`, `η = 0,005`: **48 passos**;
  - Adam (`β₁ = 0,9`, `β₂ = 0,999`, `ε = 10⁻⁸`), `η = 0,3`: **61 passos**, com o passo quase igual nas duas coordenadas.
- **Too fast:** um controle de `η` para o SGD. Com curvatura máxima `25`, o limite é `2/25 = 0,08`: `η = 0,05` converge, `η = 0,09` **diverge** (passa de `10⁶` no passo 26) e `η = 0,1` no passo 14. A linha: *"the steepest direction sets the speed limit."* *Ajuste da etapa 3:* o controle vira seis taxas, `0,02`, `0,05`, `0,07`, `0,079`, `0,081` e `0,09`, para mostrar os dois lados do limite: `0,079` ainda chega ao fundo (em 187 passos) e `0,081` diverge no passo 229.
- **Memory:** o momentum como média dos gradientes passados, com a janela `1/(1 − β)` (D2L 9.4: `β = 0,9` lembra cerca de 10 passos e multiplica o passo efetivo por 10). Um controle de `β` em `0`, `0,5`, `0,9` e `0,99` mostra a trajetória mudar.
- **Correction:** o primeiro passo do Adam com e sem a correção de viés. Sem ela, `m₁ = 0,1·g` e `v₁ = 0,001·g²`, e o primeiro passo é `0,1/√0,001 ≈ 3,16` vezes `η`; com ela, é `η` vezes o sinal do gradiente.

Os dois widgets terminam com uma referência e um prompt para o tutor, e não gravam nada.

## 9. Checks, evidências e mastery

| id | Atividade · parte | Meets | Strong |
| --- | --- | --- | --- |
| `by-hand` | guidedExercise · Part 1 | Os gradientes da rede do shrine de trás para frente, com as formas, até `∂L/∂W₁ = [[0, 0], [0,5, 1]]` | Também explica por que a primeira linha é zero e escreve o caso geral `∂L/∂W = δ hᵀ` |
| `autograd` | guidedExercise · Part 2 | Um `Value` com `+`, `*`, `**`, `relu` e `backward` topológico; reproduz a Part 1; checagem central com erro relativo `< 1e-6` | Também mostra o bug de atribuir em vez de acumular (um nó usado duas vezes) e o efeito de `h` no erro |
| `training-loop` | independentExercise · Part 1 | MLP no Fashion-MNIST com o laço completo; curva de perda e acurácia de teste por época | Também explica cada linha do laço e o que acontece sem `zero_grad` |
| `optimisers` | independentExercise · Part 2 | SGD, momentum e Adam no mesmo modelo, semente e épocas; taxa buscada para cada um; três curvas no mesmo gráfico | Também explica o resultado com a janela do momentum e o passo por coordenada do Adam, e mostra uma taxa que diverge |
| `init-norm` | independentExercise · Part 3 | Rede funda com três escalas de inicialização e com batch norm; norma do gradiente por camada no primeiro passo | Também liga o resultado ao produto ao longo das camadas e justifica Xavier ou He pela ativação |
| `explain` | explainWithoutNotes | Sem notas: a regra da cadeia de trás para frente num grafo e por que o Adam adapta o passo por parâmetro | Também desenha as três portas e o primeiro passo do Adam com e sem correção de viés |
| `talk` | englishPractice | 3 minutos sem roteiro, em inglês, sobre backprop numa rede de 2 camadas, com desenho; três pontos de hesitação anotados | Também explica com os termos certos e adapta para alguém que não é da área |

A mastery do lugar continua "explicar sem notas + gravação".

## 10. Skills e progressão

**Sem mudanças** em XP (80), atividades, skills, pré-requisitos ou save. O lugar dá evidência para:
- `backpropagation` Silver: autograd, checagem de gradiente e treino em PyTorch (o texto do Silver é este lugar);
- `backpropagation` Gold, em parte: `init-norm` Strong toca em "diagnose training problems";
- `speaking`: a gravação;
- reforço de `calculus` e `neural-networks`.

Decisões sobre sistemas compartilhados:
- **Partes nos dois passos obrigatórios** (decisão 3).
- **2 semanas** mantidas: cinco partes, mas a Part 2 do guiado reaproveita a Part 1, e as três do independente usam o mesmo código.

## 11. Readiness e adaptação

Usa os mecanismos da ADR 0016: as fontes em ordem (check → skill → evidência), `needs`, reforço, `stretch`, `skimWith` e aquecimento.

| Pré-requisito | Fontes |
| --- | --- |
| `chain` | w1-observatory/derivatives → `calculus` |
| `loss-grad` | w1-observatory/loss-gradients → `calculus` |
| `descent` | w1-observatory/descent → `calculus` |
| `forward` | w2-shrine/forward → w2-shrine/by-hand → `neural-networks` |
| `saturation` | w2-shrine/saturation → w2-shrine/activations → `neural-networks` |
| `matmul` | w1-library/numpy → w1-library/by-hand → `linear-algebra` |

Todos os checks citados existem hoje (conferido em `journey.ts`).

## 12. Recursos e prompts

**Recursos principais (3 de no máximo 3)**, conferidos em 2026-12-07 (HTTP 200, títulos lidos):
- **Karpathy — micrograd** (`github.com/karpathy/micrograd`; entrada **existente** `micrograd`, com nota nova). Licença MIT; o README mostra o `Value` com `+`, `*`, `**`, `relu`, `backward`, `.data` e `.grad`, e o `demo.ipynb` treina um MLP de duas camadas ocultas no dataset *moons*. Nota proposta: *"Rebuild Value and backward yourself, then compare with engine.py; demo.ipynb trains a small MLP with it."*
- **D2L — Backpropagation, 4.3** (`d2l.ai/chapter_multilayer-perceptrons/backprop.html`; nova entrada `d2lBackprop`). *4.3.1 Computational Graphs*, *4.3.2 Backpropagation through an MLP* (com *Local Rules for Matrices* e *Checking the Backward Pass on a Minibatch*). Substitui `R.d2l`.
- **PyTorch — Learn the Basics** (`docs.pytorch.org/tutorials/beginner/basics/intro.html`; nova entrada `pytorchBasics`). Usa o Fashion-MNIST; as páginas *Datasets & DataLoaders*, *Build Model*, *Automatic Differentiation* e *Optimization Loop* são a Part 1 do independente.

`R.nn3b1b` sai da lista principal e vira referência contextual, agora com as lições certas: *Backpropagation, intuitively* (cap. 4) e *Backpropagation calculus* (cap. 5) (`3blue1brown.com/lessons/backpropagation` e `/backpropagation-calculus`).

Referências contextuais (nos widgets e no reforço, não na lista):
- **CS231n — Backpropagation, Intuitions** (`cs231n.github.io/optimization-2/`), *Patterns in backward flow*, nas Gates;
- **CS231n — Neural Networks Part 3** (`cs231n.github.io/neural-networks-3/`), *Gradient Checks* e *Parameter updates*, na Check e nas Three Winds;
- **D2L 9.2, 9.4 e 9.5** (*Stochastic and Minibatch Gradient Descent*, *Momentum*, *Adam and AdamW*), nas Three Winds;
- **D2L 4.4** (*Numerical Stability and Initialization*: Xavier com variância `2/(n_in + n_out)`, He com `2/n_in`) e **D2L 7.3** (*Normalization Layers*), no reforço da unidade 8.

**Regras do tutor (`tutor`):**
- conduzir sem entregar código pronto;
- pedir a forma de cada gradiente antes de qualquer número (é a forma do parâmetro);
- pedir uma previsão antes de revelar ("which weight gets no blame?", "which optimiser reaches the floor first?");
- todo gradiente escrito à mão precisa de uma checagem numérica;
- toda comparação de otimizadores precisa da mesma semente, do mesmo modelo e de uma taxa buscada para cada um.

**Prompts novos:**
- `rootsOfBlamePrompt`: o backward da rede do shrine à mão, porta por porta;
- `threeWindsPrompt`: prever a trajetória de cada otimizador no vale e explicar a diferença.

`partReviewPrompt` e o prompt de ajuda do kit (`setupHelp`) são reaproveitados.

## 13. Integração com The Transformer Titan

A sala **não muda** o boss nem a lista "Ready for the Titan?", que nasce com `w2-trial`. Fica registrado para aquela proposta: `autograd` e `training-loop` contribuem com *build* (o mini-GPT do desafio treina com este laço), `optimisers` e `init-norm` com *reason* (escolher Adam/AdamW e entender por que o bloco tem normalização), e `explain` com *explain*.

## 14. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | texto dos passos (D2L pelo título; Fashion-MNIST; a rede do shrine), 7 checks com partes nos dois passos obrigatórios, recursos (`micrograd` com nota, `d2lBackprop`, `pytorchBasics`); o título da 4.3 corrigido também no shrine; sem mudar tipo nem XP |
| `content/kits/w2-tree.ts` (novo) | kit TREE: `setup` do PyTorch, pré-requisitos, unidades, aquecimento, tutor e as fatias `roots` e `winds` |
| `kits/schema.ts` | schemas `Roots` e `Winds` |
| `interiors.ts` | sala TREE com ponto `kit`; `WIDGETS` ganha `rootsOfBlame` e `threeWinds` |
| `domain/backprop.ts` (novo) | grafo escalar, backward da 2-2-2, diferença central, SGD/momentum/Adam num quadrático |
| `scripts/tree-data.ts` + `content/treeData.data.ts` | gerador com `--check` (trajetórias e tabela da checagem), incluído em `check:data` |
| `app/interior/` | `RootsOfBlame.tsx`, `ThreeWinds.tsx`, fatias da visita, ligação em `Interior.tsx` (sala sob demanda, ADR 0024) |
| `domain/prompts.ts` | 2 prompts |
| `art/v2/interiors/tree.ts` | sala, Rootwarden e props animados |
| Testes | propriedades das funções e do gerador; schema; checks e partes; kit e setup; prompts; arte; smoke test da sala (`e2e/`) |
| Docs | ADR 0029, README, esta proposta |

Não mudam: o schema das partes, `check()`, readiness, save, skills, itens, o grove, o shrine (só o título da 4.3) e as salas do W1.

## 15. Plano em etapas

Cada etapa segue o mesmo ritual:
- tarefa na Central;
- testes, `tsc -b`, `vite build`, `check:data` e os smoke tests;
- browser em desktop, 375 × 812, 812 × 375 e 667 × 375, com `midJourney` e depois restaurando o progresso real;
- ADR e README atualizados;
- **aprovação**.

1. **Palco e blockout:** os 9 pontos (com o `kit`), o tronco e as raízes como colisão, alcance, Rootwarden provisório e os dois nomes em `WIDGETS`, com o painel "Nothing is laid out here yet." até a etapa 3. Prévia `w2-tree-blockout.png`.
2. **Conteúdo e kit:** passos com o texto corrigido, partes, checks, recursos conferidos, o `setup` do PyTorch (comando conferido no seletor), pré-requisitos, unidades, aquecimento, tutor e os prompts.
3. **Gerador e widgets:** `backprop.ts`, o gerador e os dois widgets, com testes de propriedade:
   - o Chain dá `−24`, `16` e `8`; o Blame dá os gradientes da §8.1 e bate com diferenças centrais em todos os pesos;
   - a unidade apagada tem gradiente zero na linha inteira de `W₁`;
   - o erro da diferença central cai mais rápido que o da diferença para frente quando `h` diminui (até o arredondamento);
   - SGD converge abaixo de `η = 0,08` e diverge acima, no vale `κ = 25`;
   - o primeiro passo do Adam sem correção é `≈ 3,16 η` e com correção `η`;
   - o gerador reproduz as contagens de passos da §8.2.
4. **Arte final:** prévia em PNG aprovada antes de integrar, o Rootwarden em 4 poses, pulsos âmbar descendo e ciano subindo pelas raízes, folhas caindo e o tanque de areia com as três folhas.

## 16. Decisões para revisar

1. **Dois widgets**, o padrão das salas `main`. Alternativa: um terceiro só para a checagem de gradiente, hoje uma estação das Roots of Blame.
2. **Reaproveitar a rede 2-2-2 do shrine** no Blame e na Part 1. Liga as duas salas e mostra a unidade morta por dentro. Alternativa: uma rede nova, maior.
3. **Partes nos dois passos obrigatórios** (2 no guiado, 3 no independente). É a primeira sala com partes no guiado. Alternativa: o guiado inteiro, como no shrine.
4. **Ponto `kit` com o PyTorch**, reaproveitando o schema `setup` do `w1-camp`. Alternativa: só um parágrafo de instalação no Ring Stump.
5. **Fashion-MNIST fixo** (o do tutorial oficial) no lugar de "MNIST or Fashion-MNIST": todo mundo compara números no mesmo dataset.
6. **Trocar `R.d2l` e `R.nn3b1b`** por D2L 4.3 e PyTorch Learn the Basics; o micrograd fica, com nota. O 3Blue1Brown vira referência contextual, com as duas lições certas.
7. **Vale quadrático** (`κ = 25`) nas Three Winds, não uma superfície de rede real: os números são exatos e conferíveis, e o ziguezague aparece. O texto diz que a perda de uma rede não é um quadrático.
8. **Nomes originais:** *The Rootwarden*, *The Roots of Blame*, *The Three Winds*, *Hollow Archive*, *Bark Desk*, *Ring Stump*, *The Knothole*, *Seed Shelf*, *Potting Bench*.

## 17. Riscos e limitações

1. **Instalar o PyTorch é o passo mais frágil do W2** (tamanho da roda, CUDA no Linux, Python novo demais). O kit oferece a variante só-CPU e a célula de validação diz qual dispositivo foi encontrado; o prompt de ajuda do kit cobre os erros comuns.
2. **No vale quadrático, o Adam não é o campeão** (com estas taxas, o momentum chega antes). É honesto e didático, mas pode surpreender; o texto diz que a vantagem do Adam aparece com escalas de gradiente muito diferentes entre parâmetros, como em redes reais.
3. **Os números da Part 2 e da Part 3 variam** com a máquina, a semente e a taxa escolhida. Os checks pedem a comparação justa e a explicação, não um valor.
4. **A checagem de gradiente perto de uma dobra da ReLU falha de verdade.** A estação Check mostra isso de propósito; o texto diz para checar em pontos longe das dobras.
5. O D2L mudou a numeração duas vezes. Citar pelo título reduz o risco; o link checker (ADR 0025) pega a página fora do ar, mas não a renumeração.
