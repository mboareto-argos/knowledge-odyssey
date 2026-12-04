# Proposta — Observatório adaptativo: `w1-observatory` · Gradients and Descent

Status: **revisão 2** · ✅ implementada: Etapas 1–4 aprovadas · 2026-12-04 · [ADR 0017](../adr/0017-observatory-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0015 (camp), [ADR 0016](../adr/0016-place-checks.md) (checks e adaptação), [proposta da biblioteca](w1-library-adaptive.md), [proposta do camp](w1-camp-interior.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português. **Nada aqui foi implementado.**

Todos os números de gradient descent desta proposta foram calculados sobre os dados reais do Learning Loop do camp (`x = 10…60 KB`, `y = 36…109 ms`) e serão fixados em testes, como os do camp. Cada número vem com o critério de parada exato que o produz (§8).

### Revisão 2 — o que mudou

| # | Ponto da revisão | Correção |
| --- | --- | --- |
| 1 | **Q7: aquecimento e Silver** | O aquecimento 5/5 deixa de valer para qualquer `skimWith`. O kit declara o nível que o aquecimento vale (`warmup.level`, Bronze por omissão), e o `readiness.ts` só sugere *skim* quando esse nível alcança o `skimWith` da unidade. U1 e U2 (Bronze) podem ser puladas; U4 (Silver) só com Silver registrado. É uma linha de regra, genérica, sem caso especial (§4.3) |
| 2 | **Notação dos gradientes** | Uma convenção para todo o lugar: perda por amostra ℓᵢ, perda do dataset L como média, gradiente por amostra e gradiente médio, para MSE e para sigmoid + BCE, com o bias. Corrigido um erro: a forma matricial do MSE é (2/n) Xᵀ(ŷ − y) com ŷ = Xw + b, e não (2/n) Xᵀ(Xw − y). U4, U5, o check `loss-gradients`, a tarefa do nó e os prompts usam a mesma notação (§3.4) |
| 3 | **Critério de convergência** | Definidos espaço, distância, tolerância, limite de passos e divergência para os dois widgets (§8.1, §8.2). Recalculado com esse critério: em KB brutos são **20.633** passos, e não ~10.600 (o número antigo media a distância em unidades brutas, partindo de outro ponto) |
| 4 | **Centrado ↔ bruto** | Nova seção com a equivalência entre os modelos, a prova de que o mínimo é o mesmo, o porquê do condicionamento e o que a interface mostra (§8.3) |
| 5 | **Decisões preservadas** | Mantidos: 2 widgets, 8 pontos, 1 NPC, 4 recursos, 5 checks, 9 unidades em 4 movimentos, 80 XP, save v4, estado só da visita, biblioteca e camp sem mudanças de conteúdo ou arte (§11) |
| 6 | **Etapas** | Cada etapa ganha critério de saída: testes, typecheck, build, navegador em desktop e celular, relatório e pausa. A Etapa 1 valida o palco, a 3 valida os widgets, a 4 mostra a arte em preview antes de integrar (§13) |

---

## 1. Diagnóstico da implementação atual

### 1.1 O nó em `journey.ts`

| Campo | Hoje |
| --- | --- |
| Tipo | `main` (o segundo do W1): exige `w1-library` concluída |
| Objetivo | *Differentiate the losses models use and minimise them with gradient descent, choosing the learning rate on purpose.* |
| Tópicos | Derivatives and Gradients · Loss Functions · Gradient Descent |
| Objetivos | Derivar os gradientes de MSE e cross-entropy · Implementar gradient descent e explicar o efeito do learning rate |
| Passos | `guidedExercise` *Derive the gradients* (Essence of Calculus 1–4, MML cap. 5, gradiente do MSE e da BCE à mão) · `independentExercise` *Descend a loss* (GD numa função de dois parâmetros e no MSE, três learning rates) · `explainWithoutNotes` *Explain the descent* · `englishPractice` *Think aloud in English* (gravação de 2 minutos, três hesitações) |
| Conclusão / mastery | *Both gradients are derived and your gradient descent converges…* / *You explain gradients and losses without notes, and the English recording is made.* |
| XP | 4 × 20 = 80 (`main`), inalterado nesta proposta |
| Recursos | 2: `calc3b1b` (sem `kind` nem `note`) e `mml` |
| Checks | **nenhum** |

### 1.2 O que falta ou difere

- **Não há interior.** `interiorOf('w1-observatory')` não existe. Um teste (`viewModel.test.ts`) afirma que o observatório não tem interior. Ele terá de mudar. Os testes de interiores percorrem `INTERIORS` e passam a validar o novo interior sem mudança.
- **Não há kit** em `STUDY_KITS`: nem pré-requisitos, nem unidades, nem aquecimento.
- **Duas promessas já feitas pelo jogo:**
  - o Learning Loop do camp diz, em `simplified`, que o otimizador de verdade (*Gradient Descent*) vem no observatório;
  - a unidade *Linear models in matrix form* da biblioteca termina com *"This is the form the observatory differentiates next."*
  A proposta cumpre as duas, com os mesmos dados.
- **Skills:**
  - `calculus` (Calculus and Optimisation) tem um único lugar, o observatório. Como não tem `builds`, fica avaliável assim que o observatório é iniciado;
  - `speaking` também é ensinada aqui (gravação em inglês);
  - o Bronze de `calculus` é um terço do gate de `machine-learning`.
- **Os recursos estão aquém** dos outros lugares (2 de no máximo 4, sem nota).

### 1.3 O que já funciona para qualquer lugar (sem código novo)

A adaptação do ADR 0016 é genérica e só depende de dados:

| Peça | Onde | Já é genérica? |
| --- | --- | --- |
| Evento `check`, recusa sem evidência, sem XP | `journal.ts` | Sim. Bastam os `checks` no nó |
| Marcação *How did it go?* e *How it went · n/m* | `Checks.tsx`, `panels.tsx` | Sim, para qualquer nó com checks |
| `signOf`, `route`, `lessonContext`, `unknownSources` | `readiness.ts` | Sim, lê qualquer kit |
| *What earlier places tell me*, *Your route*, aquecimento | `Route.tsx` (Mentor) | Sim, lê `studyKit(place)` |
| Linhas *Reinforce* / *Go further* nos passos | `StepAdvice` | Sim |
| Contexto no Study Desk | `lessonPrompt(..., context)` | Sim |
| Contexto no prompt de conversação em inglês | `englishPrompt` | **Não** (limite conhecido do ADR 0016) |
| Widgets | `WIDGETS = ['learningLoop', 'labelSorter']` | Lista fechada de propósito: um widget novo entra quando um lugar precisa |

Conclusão: **para adaptar, o observatório precisa só de dados** (checks, kit). O trabalho novo de verdade é o interior (palco, arte e NPC), os widgets exploráveis e um parâmetro opcional em `englishPrompt`.

## 2. Mapa de dependências pedagógicas

### 2.1 O que o observatório usa, e de onde vem o sinal

Fontes na ordem do ADR 0016: vale a primeira que diz algo. Todas existem hoje no código.

| Pré-requisito (id · UI) | Fontes, em ordem | Por quê |
| --- | --- | --- |
| `loop` · *The learning loop* | check `w1-camp:loop` → evidência `w1-camp:explainWithoutNotes` | O gradient descent **é** o otimizador do loop. A curva de loss é a do camp |
| `ml-basics` · *Machine Learning basics* | check `w1-camp:framing` → evidência `w1-camp:activeReview` | Regressão vs classificação decide entre MSE e cross-entropy |
| `dot-product` · *Dot product and distance* | check `w1-library:similarity` → evidência `w1-library:explainWithoutNotes` | Por que o gradiente é a direção de maior subida: `∇f·u = ‖∇f‖ cos θ` |
| `matrix-form` · *NumPy and the matrix form* | check `w1-library:numpy` → evidência `w1-library:independentExercise` | `∇_w L = (2/n) Xᵀ(ŷ − y)`, com ŷ = Xw + b, e o GD vetorizado. O *Strong* do check `numpy` já diz *"You write the matrix form directly"* |
| `english` · *Technical English* | check `w1-library:math-reading` → check `w1-camp:glossary` → evidência `w1-library:englishPractice` → evidência `w1-camp:englishPractice` | Vocabulário para explicar em voz alta. O check mais recente e mais próximo (leitura de matemática) vem primeiro |

Além disso, a skill `calculus` entra como `skimWith` das unidades introdutórias (Bronze) e da unidade de gradientes de loss (Silver). O **aquecimento** (só na visita) sugere *skim* apenas onde o `skimWith` pede Bronze (§4.3).

**O que não uso, e por quê:**
- `w1-library:by-hand` e `transform`: o observatório quase não depende deles. Colocá-los como necessidade só tornaria o *go further* mais raro.
- `w1-camp:env`: quem chegou ao observatório já passou pelo NumPy da biblioteca, e `matrix-form` é um sinal melhor.

### 2.2 Lacuna de evidência, e como cobrir sem burocracia

- **Cálculo prévio.** Nada antes do observatório toca em derivadas. Os sinais honestos são só dois, e os dois já existem:
  - a skill `calculus`, se o aluno já registrou Bronze por estudo anterior;
  - o aquecimento de cinco perguntas, que vale só na visita.
  Não proponho um check novo para isso: o primeiro sinal durável de cálculo nasce dos checks do próprio observatório.
- **Modelo linear em forma matricial.** A biblioteca não tem um check só para isso. Ele está dentro do `numpy`. Proponho **não** mexer na biblioteca. O `numpy` cobre o essencial, e a evidência do `independentExercise` já inclui o MSE matricial (decisão Q6).
- **Fala em inglês.** Nenhum lugar anterior avalia a fala, só a leitura. O sinal `english` é de vocabulário e leitura, e a unidade de inglês diz isso. O primeiro sinal de fala é o check `speaking` deste lugar.

### 2.3 Grafo (o que vem de onde, o que vai para onde)

```
camp:loop ─────────┬─► slopes ─► descent ──────────┐
                   ├─► loss-gradients ─────────────┼─► yard (GD próprio, LR, regularização, escala)
                   └─► what-loss-decides ──┐       │
camp:framing ──────┬─► cross-entropy ──────┼───────┼─► cottage (BCE = máxima verossimilhança)
                   └───────────────────────┘       │
library:similarity ──► gradient ───────────────────┼─► guardian (explain), W2 backprop
library:numpy ─────┬─► loss-gradients              │
                   └─► descent-numpy ──────────────┘─► yard, stones (objetivo por iteração)
library:math-reading ► think-aloud ─────────────────► yard (apresentação), guardian (oral em inglês)
```

## 3. Progressão de conteúdos e unidades

### 3.1 A sequência

Os nove itens do brief foram reorganizados em **quatro movimentos**, cada um com intuição, visualização, formalização e implementação. Eles não são nove unidades soltas:

1. **Inclinação** (intuição). A curva de loss do camp tem uma inclinação em cada ponto. Ela diz para onde e quanto andar.
2. **Cálculo** (formalização). Regras para obter essa inclinação de qualquer função. Muitos botões: derivadas parciais e o gradiente.
3. **Losses** (aplicação). O gradiente do MSE e da cross-entropy, e o que a escolha da loss decide.
4. **Descida** (implementação). A regra de atualização, o learning rate, a convergência e o código em NumPy, comparados com o otimizador simplificado do camp.

São **nove unidades em quatro passos**. Elas organizam o estudo dentro dos passos que já existem. Nenhuma é atividade nova, e a evidência continua registrada nos passos.

### 3.2 As unidades (texto do jogo em inglês)

| # | Unidade (UI) | Passo | `needs` | Intro | `skimWith` |
| --- | --- | --- | --- | --- | --- |
| U1 | *Slopes and rates of change* | guided | `loop` | sim | calculus Bronze |
| U2 | *The derivatives you will use* | guided | — | — | calculus Bronze |
| U3 | *Many knobs: partial derivatives and the gradient* | guided | `dot-product` | — | — |
| U4 | *The gradient of a loss* | guided | `loop`, `matrix-form` | — | calculus Silver |
| U5 | *A loss for yes or no: cross-entropy* | guided | `ml-basics` | — | — |
| U6 | *Stepping downhill: the learning rate* | independent | `loop` | — | — |
| U7 | *Gradient descent in NumPy* | independent | `matrix-form` | — | — |
| U8 | *What the loss decides* | explain | `loop`, `ml-basics` | — | — |
| U9 | *Thinking aloud in English* | english | `english` | — | — |

**U1 · Slopes and rates of change**
- *text:* The camp's loss curve has a slope at every w. Estimate it with two nearby points — (L(w + h) − L(w)) / h — and watch the estimate settle as h shrinks: that limit is the derivative. At w = 0.5 the slope is about −3,023: steep, and pointing downhill to the right.
- *reinforce:* First recompute the camp's MSE at w = 0.5 and w = 0.6 by hand. The change in loss divided by 0.1 is your first slope.
- *prepara:* U6, e o widget do telescópio.

**U2 · The derivatives you will use**
- *text:* The few rules ML needs: power, sum and constant multiple; exp and log; and the chain rule, which differentiates a function inside a function. Finish with the sigmoid: σ′(z) = σ(z)(1 − σ(z)).
- Sem `needs` (nenhum lugar anterior diz algo sobre cálculo), por isso sem reforço nem desafio. Só *core* ou *skim*.
- *prepara:* U4 e U5, cottage (derivar a verossimilhança), W2 backprop (a regra da cadeia em toda parte).

**U3 · Many knobs: partial derivatives and the gradient**
- *text:* With two knobs, L(w, b) is a landscape. A partial derivative is the slope along one knob with the other held still. Together they make the gradient ∇L — a vector that points uphill, steepest, at right angles to the contour lines; its length says how steep.
- *reinforce:* At one point of f(w, b) = w² + 4b², compute ∇f·u for the four directions (1, 0), (0, 1), (−1, 0) and (0, −1), and find which climbs fastest.
- *stretch:* Show with the dot product why ∇f is the steepest direction: ∇f·u = ‖∇f‖ cos θ is largest when θ = 0.
- *prepara:* U6 e U7, guardian (*explain*), W2 (gradientes de camadas).

**U4 · The gradient of a loss**
- *text:* For one example, the squared error (ŷᵢ − yᵢ)² has the gradient 2(ŷᵢ − yᵢ)·xᵢ for w and 2(ŷᵢ − yᵢ) for b. The loss of the dataset is their mean, so its gradient is the mean too: ∂L/∂w = (2/n) Σ (ŷᵢ − yᵢ)·xᵢ and ∂L/∂b = (2/n) Σ (ŷᵢ − yᵢ). Then stack it, as at the library: with ŷ = Xw + b, ∇_w L = (2/n) Xᵀ(ŷ − y). Check one value: at w = 0.5 with b = 20, ∂L/∂w ≈ −3,023.
- *reinforce:* Derive it for one example first, then for six with a sum, and only then stack the six rows into X.
- *stretch:* Set the gradient to zero to get the normal equations, XᵀXw = Xᵀy. With b fixed at 20 they reduce to the library's closed form, w = xᵀ(y − b) / xᵀx ≈ 1.4967; with b free, solve for both and get w ≈ 1.483, b ≈ 20.6.
- *prepara:* yard (regressão linear com GD próprio), guardian (*solve*).

**U5 · A loss for yes or no: cross-entropy**
- *text:* For a yes/no label, the model outputs a probability pᵢ = σ(w·xᵢ + b), and each example's loss is binary cross-entropy, ℓᵢ = −[yᵢ log pᵢ + (1 − yᵢ) log(1 − pᵢ)]. For one example the gradient is (pᵢ − yᵢ)·xᵢ for w and (pᵢ − yᵢ) for b. For the dataset, whose loss is the mean, it is (1/n) Σ (pᵢ − yᵢ)·xᵢ and (1/n) Σ (pᵢ − yᵢ) — in matrix form (1/n) Xᵀ(p − y). That is MSE's shape, prediction minus target times input, without MSE's factor 2. Where this loss comes from (likelihood) is the cottage's question.
- *reinforce:* Before deriving, take one of your camp classification problems and write what the model outputs (a probability) and what the label is (0 or 1).
- *stretch:* Show that MSE on a sigmoid adds a factor σ′(z) to the gradient, and explain why it learns slowly when it is confidently wrong.
- *prepara:* cottage (BCE = máxima verossimilhança), yard (regressão logística).

**U6 · Stepping downhill: the learning rate**
- *text:* Gradient descent repeats one rule: w ← w − η · ∂L/∂w. On the camp's data, from w = 0.5, try these rates:
  - η = 0.0001: 15 steps to the minimum;
  - η = 0.0003: 3 steps (the camp's optimiser needed 11 tries);
  - η = 0.0006: 27 steps, jumping from side to side;
  - η = 0.0007: diverges.
  Stop when the gradient (or the change in loss) is small enough.
- *reinforce:* Before the code, take three steps by hand with η = 0.0003 from w = 0.5, using U4's gradient, and write down w and the loss after each one.
- *stretch:* Find the η that lands in one step (η = 1/a, with a = 2Σx²/n ≈ 3,033), and explain why that only works on a perfect bowl.
- *prepara:* yard (escolher e justificar o learning rate), guardian (*justify*).

**U7 · Gradient descent in NumPy**
- *text:* Implement batch gradient descent for w and b with one vectorised gradient, a stopping rule and a loss history, and plot the loss per step for three rates. Check your gradient against a finite-difference estimate before you trust it. Then compare the result with the closed form: w ≈ 1.483, b ≈ 20.6.
- *reinforce:* Write the loop version for the six camp examples first, check it against U4's numbers, then replace the sum with (2/n) Xᵀ(ŷ − y).
- *stretch:* Run it on the raw kilobytes and on sizes centred and scaled. Count the steps to the same tolerance — the Contour Table shows 20,633 against 10 — and explain the difference.
- *prepara:* yard (projeto só com NumPy; padronizar features), W2 (gradient check em backprop).

**U8 · What the loss decides**
- *text:* The loss is what the model is told to care about. Squared error punishes large errors heavily, so one outlier pulls the line; absolute error does not. Cross-entropy punishes confident mistakes. Explain, without notes, why the same data gives different models under different losses.
- *reinforce:* First explain the camp loop aloud again (data, model, loss, optimiser), then add one sentence: the optimiser now follows the loss's slope.
- *stretch:* Add an outlier to the camp data (70 KB, 300 ms), fit it with squared and with absolute error, and explain the difference.
- *prepara:* yard (métricas e loss), guardian (*analyse*).

**U9 · Thinking aloud in English**
- *text:* Explaining maths aloud needs its own words: slope, steep, derivative, partial derivative, gradient, learning rate, step, overshoot, converge, diverge, minimum. Say each in a sentence, record your two minutes, and listen for where you hesitated.
- *reinforce:* Add these eleven terms to your glossary first, each with your own definition and an example sentence, and say each one aloud.
- *stretch:* After the two-minute recording, record a one-minute version for a non-technical manager, without the words "derivative" or "gradient".
- *prepara:* yard (apresentação de 5 minutos), guardian (oral de 20 minutos em inglês).

### 3.3 Ajustes mínimos no nó (`journey.ts`)

As tarefas atuais já cobrem quase tudo. Proponho só tornar explícitas as pontes com o camp e a biblioteca. **Conclusão, mastery, atividades e XP não mudam.**

- **objectives:** acrescentar *"Read the gradient as the direction of steepest increase, and check a gradient numerically"*.
- **guidedExercise** (task): inserir no início *"Start from the camp's loss curve: estimate its slope at w = 0.5 from two nearby points."* No fim, trocar *"Derive by hand the gradient of MSE for a linear model…"* por *"Derive by hand the gradient of MSE for a linear model — per example, as the mean over the dataset, and in matrix form, (2/n) Xᵀ(ŷ − y) — and of binary cross-entropy for a logistic model, (1/n) Σ (pᵢ − yᵢ)·xᵢ."*
- **independentExercise** (task): acrescentar no fim *"Start with the camp's six examples and compare your steps with the Learning Loop's 11 tries, and check your gradient against a finite-difference estimate."*
- **resources:** os 4 do §6.

### 3.4 Notação dos gradientes (uma só, para todo o lugar)

Convenção: *o gradiente*, sem adjetivo, é sempre o **gradiente médio do dataset**, o que o batch gradient descent usa. Quando for de uma amostra, o texto diz *per example*. Os índices são `i = 1…n`; `xᵢ` é o vetor de features de um exemplo, `X` a matriz com um exemplo por linha e `1` o vetor de uns.

| | MSE (modelo linear) | BCE (sigmoid) |
| --- | --- | --- |
| Previsão | ŷᵢ = w·xᵢ + b | pᵢ = σ(w·xᵢ + b), σ(z) = 1 / (1 + e⁻ᶻ) |
| Perda por amostra | ℓᵢ = (ŷᵢ − yᵢ)² | ℓᵢ = −[yᵢ log pᵢ + (1 − yᵢ) log(1 − pᵢ)] |
| Perda do dataset | L = (1/n) Σ ℓᵢ | L = (1/n) Σ ℓᵢ |
| Gradiente por amostra, w | 2(ŷᵢ − yᵢ)·xᵢ | (pᵢ − yᵢ)·xᵢ |
| Gradiente por amostra, b | 2(ŷᵢ − yᵢ) | pᵢ − yᵢ |
| Gradiente do dataset, w | (2/n) Σ (ŷᵢ − yᵢ)·xᵢ | (1/n) Σ (pᵢ − yᵢ)·xᵢ |
| Gradiente do dataset, b | (2/n) Σ (ŷᵢ − yᵢ) | (1/n) Σ (pᵢ − yᵢ) |
| Forma matricial | ∇_w L = (2/n) Xᵀ(ŷ − y), ŷ = Xw + b·1 | ∇_w L = (1/n) Xᵀ(p − y), p = σ(Xw + b·1) |

- **Por que a BCE não tem o 2:** com a sigmoid, ∂ℓᵢ/∂zᵢ = pᵢ − yᵢ, porque o σ′(z) = σ(z)(1 − σ(z)) da regra da cadeia cancela o denominador da derivada do log. É o que a U5 deriva e o que o *stretch* dela explora.
- **No camp** há uma feature só, então xᵢ é um número e w também. Os números do lugar usam sempre o gradiente do dataset: em w = 0,5 e b = 20, ∂L/∂w = (2/6) · (−9.070) ≈ −3.023,33.
- **Onde a notação aparece:** U4, U5, U6, U7, o check `loss-gradients`, a tarefa guiada (§3.3), os widgets (os números ∂L/∂w e ∂L/∂b exibidos são do dataset) e o `lossCurvePrompt` (que cita 2/n para MSE e 1/n para BCE).

## 4. Estratégia de adaptação baseada nos checks anteriores

A regra é a do `readiness.ts`, com **uma** mudança genérica no aquecimento (§4.3):
- qualquer necessidade fraca → **reinforce**;
- senão, a skill de `skimWith` registrada no nível pedido → **skim**;
- senão, o aquecimento 5/5 nesta visita, **se o nível que ele vale alcança o `skimWith` da unidade** → **skim**;
- senão, todas as necessidades fortes → **go further** (ou **skim**, se a unidade for introdutória);
- senão → **core**.

### 4.1 Perfis (cada um vira um teste)

| Perfil (do journal) | U1 | U2 | U3 | U4 | U5 | U6 | U7 | U8 | U9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **A.** Sem sinais | core | core | core | core | core | core | core | core | core |
| **B.** Demo *Mid-journey* (camp `loop` notYet, `framing` strong · biblioteca `similarity` strong, `numpy` notYet, `math-reading` meets · `calculus` Bronze⁶) | reinforce | skim⁶ | go further | reinforce | go further | reinforce | reinforce | reinforce | core |
| **B + aquecimento 5/5** | reinforce¹ | skim⁶ | go further | reinforce | go further | reinforce | reinforce | reinforce | core |
| **C.** Tudo *strong* no camp e na biblioteca | skim² | core | go further | go further | go further | go further | go further | go further | go further |
| **D.** `calculus` Bronze registrado, resto sem sinal | skim | skim | core | core | core | core | core | core | core |
| **E.** `calculus` Silver | skim | skim | core | skim | core | core | core | core | core |
| **I.** Só o aquecimento 5/5, nenhum outro sinal | skim | skim | core | **core**⁴ | core | core | core | core | core |
| **I + Bronze.** Aquecimento 5/5 e `calculus` Bronze | skim | skim | core | **core**⁴ | core | core | core | core | core |
| **E + aquecimento.** `calculus` Silver e aquecimento 5/5 | skim | skim | core | skim⁵ | core | core | core | core | core |
| **F.** Só `numpy` notYet | core | core | core | reinforce | core | core | reinforce | core | core |
| **G.** `math-reading` notYet, `glossary` strong | core | core | core | core | core | core | core | core | reinforce³ |
| **H.** Biblioteca só com evidências (sem marcas) | core | core | core | core | core | core | core | core | core |

1. Uma necessidade fraca sempre vence o *skim* (regra do ADR 0016).
2. U1 é introdutória: com `loop` forte, ela é para passar rápido, não para aprofundar.
3. O check mais recente e mais próximo (`math-reading`) é a primeira fonte de `english`, então ele decide.
4. O aquecimento vale Bronze, e U4 pede Silver: ela segue a recomendação normal (aqui *core*, porque `loop` e `matrix-form` não têm sinal). No perfil B + aquecimento ela continua *reinforce*.
5. O *skim* de U4 vem da skill registrada, e o motivo exibido é *You hold Silver in Calculus and Optimisation*, não o aquecimento.
6. **Correção da Etapa 2.** O demo *Mid-journey* já registra `calculus` Bronze (`src/app/demo.ts`), o que a revisão 2 não considerou. Por isso U2 aparece em *skim* pela skill (*You hold Bronze in Calculus and Optimisation*) mesmo sem aquecimento, e B + aquecimento fica igual a B. U1 continua *reinforce* (a necessidade fraca vence) e U4 continua *reinforce* (o aquecimento não vale Silver). O efeito do aquecimento sozinho é coberto pelos perfis I e I + Bronze.

O perfil B é o demo *Mid-journey* existente, **sem nenhuma mudança no demo**. Os perfis B + aquecimento, C, D, E, F, G e H não mudam com a revisão; I, I + Bronze e E + aquecimento são novos. Ele já mostra no observatório os quatro tipos de sugestão: *reinforce*, *go further*, *core* e, com o aquecimento, *skim*.

### 4.2 Onde aparece

Tudo nos lugares que já existem e já são genéricos:
- **o mentor (The Astronomer)**:
  - *What earlier places tell me*, uma linha por pré-requisito com o motivo;
  - *Your route through this place*;
  - o aquecimento;
- **o Study Desk**: prompt com contexto, só com o que vale para o passo escolhido;
- **a Practice e o passo de inglês**: linhas *Reinforce* / *Go further*;
- **o prompt de conversação em inglês**: passa a receber o contexto do passo de inglês (§11, item 7).

Nenhuma unidade, passo ou ponto fica trancado. Sem sinal, o observatório funciona como o de hoje, mais as pontes do §3.3.

### 4.3 Aquecimento (só na visita, nunca salvo)

*"Five quick questions, on paper, before you open a book. If all five are right, the first units are yours to skim today."*

| # | Pergunta | Resposta |
| --- | --- | --- |
| 1 | What is the derivative of f(x) = 3x² + 2x at x = 1? | f′(x) = 6x + 2, so f′(1) = 8. |
| 2 | What is the slope of the line through (1, 1) and (1.1, 1.21) on y = x²? | (1.21 − 1) / 0.1 = 2.1 — close to the tangent's slope, 2. |
| 3 | What is the derivative of (2x + 1)²? | Chain rule: 2(2x + 1) · 2 = 4(2x + 1). |
| 4 | What is the gradient of f(w, b) = w² + 3wb at (1, 2)? | ∂f/∂w = 2w + 3b = 8 and ∂f/∂b = 3w = 3, so ∇f = (8, 3). |
| 5 | At w = 1 the slope of the loss is −4. With η = 0.1, where does one gradient-descent step take w? | w ← 1 − 0.1 · (−4) = 1.4: it moves right, downhill. |

**Decisão Q7 (revisada).** As cinco perguntas medem derivadas simples, uma secante, a regra da cadeia, um gradiente de duas variáveis e um passo de descida. É o que o Bronze de `calculus` pede: *explain derivatives, gradients and why gradient descent moves against the gradient*. Elas **não** medem o que o Silver pede: derivar o gradiente do MSE e a forma matricial, derivar a BCE e conferir gradientes numericamente. Por isso:
- 5/5 sugere *skim* em U1 e U2 (`skimWith` Bronze), só nesta visita;
- U4 (`skimWith` Silver) recebe *skim* **só com Silver registrado**. Sem ele, segue a recomendação normal (reinforce, go further ou core) e continua aberta.

**Hoje o código não faz essa distinção.** Em `route()`, a linha é `if (unit.skimWith && visit.warmup) return skim`: o aquecimento vale para qualquer `skimWith`, de qualquer nível.

**A menor mudança genérica** (um campo opcional e uma condição, sem caso especial do observatório):

1. **Schema** (`studyKits.ts`): `warmup` ganha `level?: SkillLevel`, o nível que o 5/5 vale, com **Bronze por omissão**. Documentação: *"All right counts as holding the units' `skimWith` skill at this level, for this visit only."*
2. **Regra** (`readiness.ts`, em `route`), no lugar da linha atual:
   ```ts
   const warm = visit.warmup && unit.skimWith && levelRank(kit.warmup?.level ?? 'bronze') >= levelRank(unit.skimWith.level);
   if (warm) return { unit, advice: 'skim', because: [WARMUP_SIGN] };
   ```
   `levelRank` já existe em `domain/skills.ts` e já é usado na leitura de skills. `lessonContext` chama `route`, então o prompt segue a mesma regra sem outra mudança.
3. **Teste de conteúdo** (`studyKits.test.ts`): num kit com aquecimento, todos os `skimWith` nomeiam a mesma skill. O aquecimento é sobre a skill do lugar, e o teste impede que ele vire sinal de outra skill.

**Efeito em cada kit:**
- **biblioteca:** sem `level`, vale Bronze. Todas as unidades dela pedem `linear-algebra` Bronze, então o comportamento é idêntico. O kit da biblioteca não muda, e os testes dela continuam como estão;
- **observatório:** sem `level`, vale Bronze. U1 e U2 podem ser puladas, U4 não;
- **um lugar futuro** cujo aquecimento meça mais (por exemplo, derivar à mão) pode declarar `level: 'silver'` sem tocar no código.

**Regra de readiness para Bronze, Silver e aquecimento**, na ordem em que o `route` decide:

| # | Condição | Sugestão | Motivo exibido |
| --- | --- | --- | --- |
| 1 | Alguma necessidade *Not yet* | reinforce | o check fraco |
| 2 | Skill de `skimWith` registrada no nível pedido ou acima (Silver cobre Bronze) | skim | *You hold Silver in Calculus and Optimisation.* |
| 3 | Aquecimento 5/5 nesta visita **e** `warmup.level` (Bronze por omissão) ≥ nível do `skimWith` | skim | *Your warm-up today: all right.* |
| 4 | Todas as necessidades *Strong* (e há ao menos uma) | go further, ou skim se a unidade for introdutória | os checks fortes |
| 5 | Nenhuma das anteriores | core | — |

## 5. Checks do observatório

Cinco checks, um por competência, cada um preso a uma atividade que o nó já tem. Eles seguem o ADR 0016:
- só podem ser marcados depois da evidência da atividade;
- não dão XP;
- não desbloqueiam nada;
- não mudam conclusão, mastery, skills nem bosses.

| Check (id · UI) | Atividade | Meets | Strong |
| --- | --- | --- | --- |
| `derivatives` · *Derivatives and the chain rule* | guidedExercise | You differentiate polynomials, exp, log and the sigmoid, and composite functions with the chain rule, correctly. | You check each derivative with a quick numerical slope and can say what each chain-rule factor means. |
| `loss-gradients` · *Gradients of MSE and cross-entropy* | guidedExercise | For MSE and for sigmoid with binary cross-entropy, you derive the gradient per example and as the dataset mean, for w and for b, and write MSE's in matrix form, (2/n) Xᵀ(ŷ − y). | You explain why both are (prediction − target) × input, why MSE has a 2 and cross-entropy does not, and confirm a gradient numerically. |
| `gradient` · *The gradient as a direction* | explainWithoutNotes | You explain partial derivatives, and the gradient as the direction of steepest increase, so descent steps against it. | You show why with the dot product (∇f·u = ‖∇f‖ cos θ) and relate the gradient to contour lines. |
| `descent` · *Gradient descent and the learning rate* | independentExercise | Your gradient descent converges on MSE with a rate you chose, and you explain the too-small, good and too-large curves. | You predict when a rate will diverge, use a stopping rule, and check your gradient with finite differences. |
| `speaking` · *Explaining aloud in English* | englishPractice | Two unscripted minutes on gradient descent, with three hesitation points noted. | You explain it fluently with the right terms, and can adapt it for a non-specialist. |

Por que não um check para *What the loss decides*: ele faz parte da mesma explicação sem notas, e o check `gradient` cobre a parte que os próximos lugares leem. O resto é avaliado pela rubrica do boss (*analyse*).

## 6. Recursos e referências de estudo

### 6.1 Recursos principais do nó (4, o limite do ADR 0014)

Todos os links responderam 200 em 2026-12-04.

| Recurso | URL | `kind` | `note` (UI) |
| --- | --- | --- | --- |
| 3Blue1Brown — Essence of Calculus | https://www.3blue1brown.com/topics/calculus | video | *Chapters 1–4 build the intuition: what a derivative is, the rules seen geometrically, and the chain rule.* |
| Mathematics for Machine Learning | https://mml-book.github.io/ | book | (a nota atual de `R.mml`). O passo guiado já aponta o capítulo 5, *Vector Calculus* |
| Dive into Deep Learning — Calculus | https://d2l.ai/chapter_preliminaries/calculus.html | book | *Derivatives, partial derivatives, gradients and the chain rule as code uses them, with plots.* |
| Google for Developers — Gradient descent | https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent | course | *The official crash-course pages on gradient descent and on choosing the learning rate, with interactive exercises.* |

### 6.2 Referências de contexto (no kit, fora dos 4)

Elas aparecem dentro dos widgets, como a referência do glossário do camp:
- D2L — *Gradient Descent* (https://d2l.ai/chapter_optimization/gd.html), no painel do mapa de contorno. Mostra o learning rate e as curvas em 2D.
- Google — *Hyperparameters* (https://developers.google.com/machine-learning/crash-course/linear-regression/hyperparameters), no painel do telescópio. Mostra learning rate, batch e épocas.

O vídeo de gradient descent da série *Neural Networks* do 3Blue1Brown fica para o W2, onde já está `R.nn3b1b`.

## 7. Conceito visual e pontos de interação do interior

### 7.1 Identidade

O lado de fora já está desenhado (`art/v2/w1.ts`): torre de pedra em tambor, cúpula de cobre com nervuras, fenda aberta, telescópio dourado e varanda de madeira. O interior é **o mesmo prédio visto por dentro**, e não se parece com a biblioteca (madeira quente, estantes) nem com o camp (clareira ao entardecer):

- **Noite azul e fria.** Pedra cinza-azulada, nervuras de cobre e a fenda da cúpula aberta para um céu com estrelas. Elas piscam com a luz `flicker` que já existe, e ficam paradas com `prefers-reduced-motion`.
- **Um feixe de luar** desce da fenda sobre o telescópio. É a única luz fria. As luzes quentes são a lâmpada da mesa e uma vela no púlpito.
- **O chão é a metáfora.** Um mosaico de anéis concêntricos, como curvas de nível, desce até um disco de latão no ponto mais baixo. O explorador literalmente anda sobre uma paisagem de loss. Só decoração, sem interação.
- **Latão e vidro:** telescópio, instrumentos de medir, a corneta de gravação.

Tamanho proposto: **352 × 224** px de arte, no padrão do camp. Escala inteira, nunca abaixo de 2×, e a câmera segue quando não cabe.

### 7.2 Layout (rascunho; as coordenadas finais saem do blockout, como no camp)

```
 ┌──────────────── cúpula: nervuras de cobre, fenda com estrelas ────────────────┐
 │ [Chart Cabinet]          ░░ luar ░░   [Great Telescope]      [Speaking Horn]  │
 │  resources                  ▼          explorable · pier       english        │
 │                       The Astronomer                                          │
 │ [Observer's Desk]         (mentor)              [Contour Table]               │
 │  lesson                                          explorable                   │
 │                    ◎ mosaico de curvas de nível ◎                             │
 │ [Derivation Slate]          ● latão: o mínimo                 [Logbook Shelf] │
 │  practice                                                      archive        │
 └──────────────────────────────── porta ────────────────────────────────────────┘
```

### 7.3 Pontos e NPC

| Ponto (id) | Tipo | UI | Hint | Finalidade pedagógica |
| --- | --- | --- | --- | --- |
| `astronomer` | mentor | **The Astronomer** | *Your mentor here: the steps, your route and a warm-up.* | Objetivo, passos, rota adaptada, aquecimento |
| `telescope` | explorable · `slopeScope` | **Great Telescope** | *Look closely at one slope, then follow it down.* | Derivada como inclinação e limite. GD em 1D com η |
| `contour-table` | explorable · `contourTable` | **Contour Table** | *A landscape with two knobs: the gradient and the path down.* | Derivadas parciais, gradiente como vetor, zigue-zague, divergência, escala |
| `charts` | resources | **Chart Cabinet** | *Study materials for this place.* | Os 4 recursos |
| `desk` | lesson | **Observer's Desk** | *Start a lesson with an AI tutor.* | Prompt com contexto |
| `slate` | practice | **Derivation Slate** | *The exercises of this place, and your evidence.* | Passos, evidência, *Reinforce* / *Go further*, checks |
| `horn` | english | **Speaking Horn** | *Record yourself explaining it in English.* | Passo de inglês, prompt de conversação com contexto |
| `logbook` | archive | **Logbook Shelf** | *What you have recorded here, and your skills.* | Evidências, checks marcados, skills, *Where the trail leads* |

- Rota sugerida (o "!"): `telescope → contour-table → charts → desk → slate → horn → logbook`.
- **The Astronomer:** sprite original 18×28, como o Scholar e o Trail Guide. Quadros parados: respirar, piscar, ajustar a ocular. Fala (inglês):
  1. *Welcome to the observatory, explorer. From up here, every slope of the landscape can be measured.*
  2. *At the camp, your optimiser felt its way: try a little left, a little right, keep what helps. Here you will learn to read the slope itself, and step straight downhill.*
  3. *Look through the telescope first. Then let the table show you a landscape with two knobs.*
  4. *As always, only the evidence you write on the slate earns experience.*

## 8. Experiências práticas e widgets exploráveis

Proponho **dois widgets**, porque são dois conceitos que um só não mostra bem: a derivada vive numa curva, o gradiente vive numa superfície. Os dois usam os dados do camp, para a continuidade ser visível, e uma única peça de domínio puro, `domain/descent.ts`, testada como o `learningLoop.ts`. O estado é da visita: some ao sair, nunca é salvo e não dá XP (ADR 0014/0015).

### 8.1 Great Telescope (`slopeScope`): uma curva, um botão

A curva L(w) do camp, com b = 20 fixo (o mesmo modelo do Learning Loop). Três estações:

1. **Slope.**
   - Escolha w (slider de 0 a 3, passo 0,01, como no camp) e h ∈ {1, 0,1, 0,01}.
   - A secante entre w e w + h se aproxima da tangente.
   - Aparecem os números (L(w + h) − L(w)) / h e a derivada exata.
   - Em w = 0,5 a derivada é −3.023,3, e as secantes se aproximam dela: −1.506,7 (h = 1), −2.871,7 (h = 0,1) e −3.008,2 (h = 0,01).
2. **Descend.**
   - Escolha η entre quatro valores e avance passo a passo, ou rode tudo.
   - O caminho aparece sobre a curva e, ao lado, a loss por passo.
   - **Critério de parada (1D):**
     - um só parâmetro, w (ms/KB), com b = 20 fixo. Não há unidades a misturar;
     - w* = Σxᵢ(yᵢ − 20) / Σxᵢ² = 13.620 / 9.100 ≈ 1,4967 (o `bestW` do camp, já testado);
     - antes de cada passo k = 0, 1, 2… calcula-se dₖ = |wₖ − w*|;
     - **convergiu** no primeiro k com dₖ < 0,005; o número de passos é k;
     - **divergiu** no primeiro k com dₖ > 100 · d₀ ou valor não finito;
     - **parou** se k chega a 60 sem nenhum dos dois (o limite do otimizador do camp).
   - Resultados a partir de w₀ = 0,5 (d₀ ≈ 0,9967):

   | η | Resultado | O que se vê |
   | --- | --- | --- |
   | 0,0001 | converge em 15 | Desce devagar, sempre do mesmo lado |
   | 0,0003 | converge em 3 | 0,5 → 1,407 → 1,489 → 1,496 |
   | 0,0006 | converge em 27 | Passa do mínimo e volta: 2,314 → 0,827 → 2,046… |
   | 0,0007 | diverge no passo 40 | Sai da janela do gráfico (w de 0 a 3) já no passo 4. Daí em diante, só os números |
3. **Compare.** A mesma tela mostra os 11 tries do otimizador simplificado do camp contra os 3 passos com η = 0,0003. A conclusão vem em uma linha: o otimizador do camp comparava vizinhos, o gradient descent lê a inclinação.

Rodapé:
- uma nota honesta: o η é tão pequeno porque o tamanho em KB vai até 60, e a curva fica muito íngreme (segunda derivada ≈ 3.033). O Contour Table mostra o que fazer com isso;
- o prompt *More derivatives* (§9.3).

### 8.2 Contour Table (`contourTable`): dois botões, um gradiente

L(w, b) com w e b livres, desenhada como curvas de nível (SVG, como o gráfico do Learning Loop).

- **Espaço de trabalho: centrado e escalado.** A feature é s = (x − 35)/10: o tamanho medido a partir da média (35 KB), em unidades de 10 KB. O modelo é y = w_s · s + b_s. A equivalência com o modelo em KB está no §8.3.
- **Clique num ponto:** aparece a seta do gradiente do dataset, perpendicular à curva de nível, com os números ∂L/∂w_s = (2/n) Σ (ŷᵢ − yᵢ)·sᵢ e ∂L/∂b_s = (2/n) Σ (ŷᵢ − yᵢ). A seta de descida é a mesma ao contrário.
- **Descer:** escolha η e avance passo a passo, ou rode tudo.

**Critério de convergência (exato, e o mesmo nos testes):**

| Item | Definição |
| --- | --- |
| Espaço | Coordenadas centradas e escaladas θ = (w_s, b_s). Como s não tem unidade, w_s e b_s estão os dois em ms: a distância soma grandezas da mesma unidade |
| Mínimo | θ* = (w_s*, b_s*), em forma fechada: w_s* = Σ sᵢ(yᵢ − ȳ) / Σ sᵢ² = 259,5 / 17,5 ≈ 14,8286 ms; b_s* = ȳ = 72,5 ms (porque Σ sᵢ = 0). MSE mínimo ≈ 0,9143 |
| Distância | dₖ = ‖θₖ − θ*‖₂ = √((w_s,ₖ − w_s*)² + (b_s,ₖ − b_s*)²), calculada **antes** de cada passo k = 0, 1, 2… |
| Tolerância | ε = 0,05 ms nesse espaço. **Convergiu** no primeiro k com dₖ < ε; o número de passos é k |
| Limite | K = 200 passos no espaço centrado. Ao chegar a K sem convergir nem divergir: **parou** |
| Divergência | **Divergiu** no primeiro k com dₖ > 100 · d₀ ou qualquer valor não finito. A janela do desenho pode perder o ponto antes; a regra é a dos números |
| Início | θ₀ = (0, 40), então d₀ = √(14,8286² + 32,5²) ≈ 35,72 |

**Resultados** (exatamente com esse critério):

| η | Resultado | O que se vê |
| --- | --- | --- |
| 0,05 | converge em 62 | Curva suave e lenta |
| 0,25 | converge em 10 | Quase reta até o fundo |
| 0,33 | converge em 74 | Zigue-zague em w_s, a direção mais íngreme |
| 0,36 | diverge no passo 58 | O zigue-zague cresce a cada passo |

Por que esses quatro: no espaço centrado, a curvatura é 5,833 na direção de w_s e 2 na de b_s, então o maior η estável é 2 / 5,833 ≈ 0,343. O 0,33 fica logo abaixo do limite, e o 0,36 logo acima.

**Raw kilobytes** (alternância):
- A descida roda no modelo em KB, y = w_x · x + b_x, com o gradiente em KB e η = 0,0006 (≈ 91% do limite estável em KB, 0,000659).
- O início é o mesmo ponto, θ₀ = (0, 40), nos dois espaços: com w = 0 as duas representações coincidem.
- **A parada usa o mesmo critério, no mesmo espaço:** a cada passo, (w_x, b_x) é levado ao espaço centrado por w_s = 10 · w_x e b_s = b_x + 35 · w_x, e a distância e a tolerância são as da tabela acima. Assim a comparação é justa, e w_x e b_x nunca são somados diretamente.
- Limite K = 50.000 passos, com a mesma regra de divergência.
- Resultado: **converge em 20.633 passos**, contra 10 no espaço centrado com η = 0,25. A tela mostra o número e o caminho até ali, sem animar os 20 mil passos (é um laço numérico puro, rápido).

Rodapé: a referência D2L *Gradient Descent* e o prompt *Read my loss curve* (§9.3).

### 8.3 Centrado e bruto: o mesmo modelo, outra régua

**Matemática.** Com s = (x − 35)/10:

```
y = w_s · s + b_s
  = w_s · (x − 35)/10 + b_s
  = (w_s / 10) · x + (b_s − 3,5 · w_s)
```

Logo, o modelo centrado e o original são **o mesmo conjunto de retas**, com:

| De centrado para bruto | De bruto para centrado |
| --- | --- |
| w_x = w_s / 10 | w_s = 10 · w_x |
| b_x = b_s − 3,5 · w_s | b_s = b_x + 35 · w_x |

Cada par (w_s, b_s) faz, para cada exemplo, a mesma previsão que o par (w_x, b_x) correspondente. Então o MSE é o mesmo ponto a ponto, e o mínimo também. Conferido: (14,8286; 72,5) ↦ (1,4829; 20,6), a forma fechada em KB, com MSE ≈ 0,9143 nos dois.

**O que muda é a otimização, não o problema.** Os dados, o modelo e a melhor reta são os mesmos. Muda a representação da feature e, com ela, a forma da tigela que o gradient descent desce. A curvatura (a matriz de segundas derivadas do MSE) é:

| | Centrado e escalado | Bruto (KB) |
| --- | --- | --- |
| Matriz | [[2·média(s²), 2·média(s)], [2·média(s), 2]] = [[5,833; 0], [0; 2]] | [[2·média(x²), 2·média(x)], [2·média(x), 2]] = [[3.033,3; 70], [70; 2]] |
| Termo cruzado | 0: centrar torna w e b independentes | 70: mexer em w muda o melhor b |
| Direção mais íngreme / mais plana | 5,833 / 2 | 3.034,9 / 0,384 |
| Razão (condição) | ≈ 2,9 | ≈ 7.895 |
| Alongamento das elipses | ≈ 1,7 : 1 | ≈ 89 : 1, um cânion estreito e inclinado |
| Maior η estável | ≈ 0,343 | ≈ 0,000659 |
| Passos até ε = 0,05 (§8.2) | 10 (η = 0,25) | 20.633 (η = 0,0006) |

O η precisa ser pequeno para não explodir na direção íngreme. Num cânion, esse η anda quase nada na direção plana, e por isso são milhares de passos.

**O que a interface mostra** (texto em inglês):
- Ao ligar *Raw kilobytes*, as curvas de nível passam de elipses quase redondas para o cânion. O mínimo é marcado nos dois mapas, com as duas leituras lado a lado: *w_s = 14.83, b_s = 72.5 ↔ w_x = 1.483 ms/KB, b_x = 20.6 ms*.
- Uma linha com a conversão: *Same model, another ruler: w_x = w_s / 10, b_x = b_s − 3.5 · w_s.*
- Uma linha com o porquê: *Measured in KB, w multiplies numbers up to 60, so the loss reacts to w about 1,500 times more than to b, and the two are tangled. Centring untangles them; scaling evens them out.*
- O contador de passos dos dois lados, com o mesmo critério: *10 steps* contra *20,633 steps*.
- A ponte: *At the training yard you will standardise every feature for this reason.*

### 8.4 O que fica de fora, de propósito

- Momentum, Adam e SGD com minibatch ficam para o W2 (`w2-tree`), onde a skill `backpropagation` os ensina.
- Uma superfície 3D: as curvas de nível ensinam o mesmo com menos código, e funcionam no celular.
- Um widget para a cross-entropy: o passo guiado e o prompt dão conta. Um terceiro widget seria complexidade sem ganho claro.

## 9. Prompts para ChatGPT, Gemini e Claude

Os três assistentes continuam com as configurações próprias de `assistants.ts`. Nada é enviado pelo jogo: o aluno copia o prompt e abre o assistente.

### 9.1 Observer's Desk: `lessonPrompt` (existente)

Sem mudança no código. Com o perfil B, no passo guiado, o bloco adaptado sai assim:

```
What I have already shown:
- Machine Learning basics
- Dot product and distance

Where I need more care:
- The learning loop
- NumPy and the matrix form
- Slopes and rates of change: First recompute the camp's MSE at w = 0.5 and w = 0.6 by hand…
- The gradient of a loss: Derive it for one example first, then for six with a sum…

Go further on:
- Many knobs: partial derivatives and the gradient: Show with the dot product why ∇f is the steepest direction…
- A loss for yes or no: cross-entropy: Show that MSE on a sigmoid adds a factor σ′(z)…

Adapt the lesson to this: do not re-teach what I have shown, spend more time where I need care, and keep the exercises and their criteria the same.
```

Sem sinais, o prompt é idêntico, byte a byte, ao de hoje.

### 9.2 Speaking Horn: `englishPrompt(node, world, context?)` (parâmetro novo, opcional)

Recebe `lessonContext(..., 'englishPractice')` e acrescenta as mesmas seções antes de *"Start now with your first question."*. Sem contexto, o texto é idêntico ao atual. Isso fecha o limite conhecido do ADR 0016.

**Efeito colateral:** a biblioteca também tem uma unidade de inglês, então o prompt de conversação dela passa a se adaptar quando houver sinal (decisão Q4).

### 9.3 Dois prompts novos e pequenos (nos widgets, como o `sorterPrompt` do camp)

**`derivativesPrompt()`**, no Great Telescope:

> You are my calculus tutor for Machine Learning. [LEARNER.profile]
> Give me 10 functions to differentiate, one at a time, from easy to hard: polynomials, exp and log, products, the chain rule, and finally the sigmoid and a squared error. After each answer, do not just say right or wrong: ask me to check it with a numerical slope at one point, (f(x + h) − f(x)) / h with a small h, then correct me and explain which rule I missed. Keep a score and, at the end, list the rules I keep getting wrong. Start with the first function.

**`lossCurvePrompt()`**, no Contour Table:

> You are my Machine Learning tutor. [LEARNER.profile]
> I am implementing gradient descent. I will paste the loss after each step for one or more learning rates. For each run, tell me whether the rate looks too small, good or too large, or whether the curve suggests a bug (for example a wrong sign, or a missing 2/n for squared error or 1/n for cross-entropy in the dataset gradient), and ask me one question that would confirm it before you explain. Then suggest what to try next and why. Wait for my numbers.

## 10. Como o observatório alimenta os próximos lugares

| Lugar | O que ele vai pedir | Sinais do observatório que servem de fonte (quando ele tiver kit) |
| --- | --- | --- |
| `w1-cottage` · Probability and Statistics | Derivar a log-verossimilhança da Bernoulli e chegar à BCE | `derivatives` (log e regra da cadeia), `loss-gradients` (a BCE já derivada) |
| `w1-yard` · Models from Scratch | Regressão linear e logística com GD próprio, polinômios, L2, só NumPy | `descent` (learning rate, parada, gradient check), `loss-gradients`, `w1-library:numpy`. U7 já exercita padronizar features, e U5 a regressão logística |
| `w1-stones` · Clusters in the Stones | k-means: minimizar a soma das distâncias ao quadrado, iteração a iteração | `descent` (ler um objetivo que cai a cada passo, mínimos locais), `w1-library:similarity` |
| `w1-guardian` · The Mathematical Guardian | *explain* gradientes e descida; *solve* derivadas sem consulta; *justify* o learning rate; oral em inglês | `gradient` → *explain*; `derivatives` → *solve*; `descent` → *justify*; `speaking` → a parte oral |
| W2 (`w2-tree`, backprop) | Regra da cadeia em grafos, gradient check, otimizadores | `derivatives`, `descent` (gradient check), skill `calculus` (a skill `backpropagation` exige `calculus` em `builds`) |

O projeto do yard é onde tudo se junta: matemática (U2–U5), NumPy (biblioteca + U7), otimização (U6–U7), avaliação (yard) e raciocínio experimental (comparar rates, escalas e losses, como nos dois widgets). Esta proposta **não** cria o kit do yard. Ela só garante que os sinais que ele vai ler existam.

## 11. Mudanças técnicas necessárias

| # | Onde | Mudança | Tamanho |
| --- | --- | --- | --- |
| 1 | `content/journey.ts` | `checks` do observatório (§5), ajustes do §3.3, 4 recursos com `kind` e `note` | Pequeno (dados) |
| 2 | `content/studyKits.ts` | Kit `OBSERVATORY`: `prerequisites` (5), `units` (9), `warmup` (5), material dos widgets (rates, pontos de partida, referências). Os dados do camp ficam numa constante compartilhada, sem cópia | Médio (conteúdo) |
| 3 | `domain/descent.ts` (novo) | Puro: `slope`, `secant`, `descend1` (b fixo, reusa `mse` e `bestW` do `learningLoop`), `loss2`, `grad2`, `descend2`, `toCentred` / `toRaw`, `curvature`. Os critérios de parada do §8.1 e do §8.2 ficam numa constante (`ε`, `K`, fator de divergência 100), usada pelo painel e pelos testes | Pequeno |
| 3b | `content/studyKits.ts`, `domain/readiness.ts` | `warmup.level?` (Bronze por omissão) e a condição do §4.3 em `route` | Mínimo |
| 4 | `content/interiors.ts` | Interior `OBSERVATORY` (palco), rota, `WIDGETS += 'slopeScope', 'contourTable'` | Pequeno |
| 5 | `art/v2/interiors/observatory.ts` (novo), `index.ts` | Pintura da sala, quadros de estrelas (`flicker`), feixe de luar, sprite do Astronomer | Grande (arte) |
| 6 | `app/interior/SlopeScope.tsx`, `ContourTable.tsx` (novos), `visit.ts`, `Interior.tsx` | Os dois painéis em SVG e as duas fatias de estado da visita | Médio |
| 7 | `domain/prompts.ts`, `panels.tsx` (English) | `englishPrompt(..., context?)`, `derivativesPrompt()`, `lossCurvePrompt()` | Pequeno |
| 8 | `viewModel.test.ts` | O observatório passa a ter interior. O teste continua esperando recusa enquanto ele está trancado | Mínimo |
| 9 | Docs | ADR 0017 (interior do observatório e widgets), adendo no ADR 0016 (checks e kit do observatório; contexto no prompt de inglês), README, esta proposta | Pequeno |

**Não muda:**
- `readiness.ts`, fora a condição do aquecimento (§4.3): nenhuma outra regra, peso ou sinal novo;
- `journal.ts`, o evento `check` e o **formato do save (continua 4)**;
- XP, níveis, `requires`, `nodeState`, skills, `skillGate`, a rubrica do boss;
- o interior, a arte e o conteúdo da biblioteca e do camp (o kit da biblioteca não ganha `level`; a omissão vale Bronze);
- os 2 widgets, 8 pontos, 1 NPC, 4 recursos, 5 checks e 9 unidades aprovados;
- nenhum sistema novo de XP, progressão ou persistência: o estado dos widgets é só da visita;
- o demo (o perfil B já é o *Mid-journey*).

## 12. Critérios de aceitação e testes

### Critérios de aceitação

1. O observatório tem interior próprio, com os 8 pontos do §7.3, a rota sugerida e o Astronomer como único NPC. Ele não reutiliza a arte da biblioteca nem a do camp.
2. Os 5 checks existem, cada um numa atividade do nó, e só podem ser marcados depois da evidência dessa atividade.
3. Os checks não alteram XP, nível, `nodeState`, skills nem bosses (mesmos valores com e sem marcas). O lugar continua valendo 80 XP.
4. O kit tem 5 pré-requisitos e 9 unidades. `unknownSources` não acha nada: toda fonte aponta para um check, evidência ou skill que existe.
5. A rota segue a tabela do §4.1 para os perfis A–I, B + aquecimento, I + Bronze e E + aquecimento.
6. O aquecimento 5/5 sugere *skim* em U1 e U2 e nunca em U4. U4 só recebe *skim* com `calculus` Silver registrado. Na biblioteca, o aquecimento continua com o mesmo efeito de hoje.
7. Sem sinais, a rota é toda *core*, e `lessonPrompt` e `englishPrompt` são idênticos, byte a byte, aos atuais.
8. U4, U5, o check `loss-gradients`, a tarefa guiada e os prompts usam a notação do §3.4: gradiente médio do dataset por padrão; 2/n no MSE e 1/n na BCE; a forma matricial do MSE é (2/n) Xᵀ(ŷ − y).
9. Os números de `descent.ts` batem com o §8, **com os critérios de parada exatos do §8.1 e do §8.2**:
   - 1D: derivada −3.023,33 em w = 0,5; secantes −1.506,7 / −2.871,7 / −3.008,2; convergência em 15 / 3 / 27 passos e divergência no passo 40;
   - 2D centrado: mínimo (14,8286; 72,5) com MSE ≈ 0,9143; convergência em 62 / 10 / 74 passos e divergência no passo 58;
   - bruto: convergência em 20.633 passos com η = 0,0006, medida no espaço centrado; condição ≈ 7.895;
   - conversão: `toRaw(toCentred(θ)) = θ`, e o mínimo centrado convertido é a forma fechada em KB (1,4829; 20,6).
10. O estado dos widgets e do aquecimento some ao sair e nunca chega ao journal nem ao save. O save continua no formato 4, sem migração.
11. Nenhuma unidade, passo ou ponto fica bloqueado. Conclusão, mastery, skills e bosses não mudam.
12. O conteúdo, a arte e o interior da biblioteca e do camp ficam como estão (os testes deles continuam verdes sem mudança).

### Testes

**Novos:**
- `descent.test.ts`:
  - os números do critério 9, cada um com o critério de parada da documentação (as mesmas constantes que o painel usa);
  - com η estável, a loss nunca sobe; acima do limite, a divergência é detectada no passo dito;
  - a conversão centrado ↔ bruto é inversa, e as previsões são iguais exemplo a exemplo.
- `readiness.test.ts`, bloco do observatório:
  - um teste por perfil: A–H, B + aquecimento, I, I + Bronze, E + aquecimento;
  - o motivo exibido: *Your warm-up today: all right* em I, e o da skill em E + aquecimento;
  - `lessonContext` do passo guiado no perfil I: U1 e U2 em *skim*, U4 fora da lista;
  - o demo *Mid-journey* mostra *reinforce*, *go further* e *core* no observatório.
- `readiness.test.ts`, regra genérica, com um kit de teste:
  - um aquecimento com `level: 'silver'` sugere *skim* numa unidade com `skimWith` Silver;
  - um aquecimento sem `level` não sugere em Silver, só em Bronze.

**Alterados:**
- `studyKits.test.ts`: kit do observatório válido, `unknownSources` vazio, unidades em ordem; `warmup.level` aceita só níveis de skill; num kit com aquecimento, todos os `skimWith` nomeiam a mesma skill (vale para a biblioteca e o observatório).
- `checks.test.ts`: os checks do observatório são recusados sem evidência e não têm efeito no progresso.
- `prompts.test.ts`: `englishPrompt` sem contexto igual ao atual, e com contexto estável; os prompts novos contêm o perfil, e o `lossCurvePrompt` cita 2/n e 1/n.
- `interiors.test.ts`: passa a validar o observatório pelos laços que já percorrem `INTERIORS` (sem texto pedagógico nem link no palco; todo ponto explorável tem material). Ganha uma linha que conta os 8 pontos, como a que já conta os 9 do camp.
- `visit.test.ts`: as fatias dos widgets são descartadas ao sair.
- `viewModel.test.ts`: o comentário *"locked, and no interior"* vira *"locked"*. A recusa continua, porque o lugar está trancado.

**Sem mudança:** os testes atuais da biblioteca (inclusive o do aquecimento) e do camp. Eles provam que a omissão de `level` vale Bronze.

## 13. Etapas recomendadas de implementação

A estratégia continua em quatro etapas. **Cada uma termina com:**
- testes automatizados (`vitest`);
- typecheck (`tsc`) e build (`vite build`);
- verificação real no navegador, em desktop e em 375 × 812, com o demo *Mid-journey* e depois o progresso real restaurado (opção *real*);
- ADR e README atualizados;
- um relatório com os arquivos alterados e os resultados;
- **pausa para a sua aprovação explícita** antes da etapa seguinte.

1. **Palco e blockout.** ✅ aprovada
   - Interior em cores chapadas, jogável: entrada pela porta do mapa, spawn e saída, paredes e móveis sólidos.
   - Os 8 pontos na posição do §7.2, com o alcance de cada um conferido pelo `canStand`, `route` e `pointInReach` reais (como no camp), e a rota sugerida com o "!".
   - Os 6 pontos compartilhados funcionando. Os dois exploráveis abrem um painel "em construção".
   - O Astronomer com a fala, ainda sem sprite final.
   - O que você valida: navegação (teclado, clique, toque), câmera, escala (inteira, nunca abaixo de 2×) e a disposição dos oito pontos, em desktop e celular.
2. **Checks, kit e adaptação.** ✅ aprovada
   - Checks (§5), ajustes do nó (§3.3), recursos (§6).
   - Kit com pré-requisitos, unidades e aquecimento.
   - `warmup.level` e a condição do §4.3; `englishPrompt` com contexto.
   - Testes dos perfis.
3. **Widgets.** ✅ aprovada
   - `domain/descent.ts` com os testes numéricos, antes dos painéis.
   - Great Telescope e Contour Table, com a alternância *Raw kilobytes* e a explicação do §8.3.
   - `derivativesPrompt` e `lossCurvePrompt`.
   - O que você valida: a matemática (os números do §8 na tela batem com os testes) e o visual dos dois widgets, ainda sobre o blockout, antes da arte definitiva.
4. **Arte definitiva e fechamento.** ✅ aprovada
   - **Primeiro, o preview:** a sala pintada, as estrelas, o luar e o sprite do Astronomer, mostrados no preview de arte (`src/art/v2/preview`) e numa imagem em `docs/proposals/`, como no camp. Só integra depois da sua aprovação.
   - Depois: integração, remoção do blockout, revisão das etapas 1–3, ADR 0017, adendo ao ADR 0016, README e proposta marcada como implementada.
   - Feito: o preview de arte (`src/art/v2/preview`) só mostra o mapa, não interiores, então o preview foi feito só como imagem, como no camp: [sala](w1-observatory-art.png), [Astronomer](w1-observatory-astronomer.png) e o [blockout](w1-observatory-blockout.png) que ela substitui.

### Decisões

Q1–Q6 foram aprovadas com a direção geral. A Q7 foi revisada na revisão 2.

| # | Decisão | Situação |
| --- | --- | --- |
| Q1 | Dois widgets (telescópio em 1D e mapa de contorno em 2D) | **Aprovada: dois** |
| Q2 | Os ajustes de texto do nó no §3.3 (agora com a notação do §3.4) | Aprovada |
| Q3 | Os 4 recursos do §6.1 | Aprovada |
| Q4 | `englishPrompt` com contexto, o que também adapta o prompt de conversação da biblioteca quando há sinal (o conteúdo da biblioteca não muda) | Aprovada |
| Q5 | O mapa de contorno em unidades centradas de 10 KB, com a alternância *Raw kilobytes* | Aprovada, com o critério do §8.2 e a explicação do §8.3 |
| Q6 | Não criar um check novo na biblioteca para o modelo matricial (usar o `numpy`) | Aprovada |
| Q7 | O aquecimento sugere *skim* em U4? | **Revisada: não.** O aquecimento vale Bronze (`warmup.level`, omissão Bronze); U4 só com Silver registrado (§4.3) |
