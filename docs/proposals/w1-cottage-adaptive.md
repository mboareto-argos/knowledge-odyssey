# Proposta — The Cartographer's Cottage: `w1-cottage` · Probability and Statistics

Status: **revisão 2** · ✅ implementada: Etapas 1–4 aprovadas · 2026-12-04 · [ADR 0018](../adr/0018-cottage-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0015 (camp), ADR 0016 (checks e adaptação), ADR 0017 (observatório), [proposta da biblioteca](w1-library-adaptive.md), [proposta do camp](w1-camp-interior.md), [proposta do observatório](w1-observatory-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português. **Implementado:** as quatro etapas do §12 (palco, checks e adaptação, widgets, arte definitiva).

Todos os números desta proposta foram calculados e serão fixados em testes, como os do camp e os do observatório (§6). As medições do Cartógrafo e os cenários de Bayes são inventados para o jogo, com valores escolhidos para dar contas exatas. A ponte para o modelo usa os dados reais do Learning Loop do camp.

### Revisão 2 — o que mudou

| # | Ponto da revisão | Correção |
| --- | --- | --- |
| 1 | **U8: comparação pareada** | Os dois modelos usam o mesmo teste, então as estimativas não são independentes e √(SE_A² + SE_B²) não vale. O cenário agora traz a tabela pareada (162 acertos dos dois, 8 só do A, 14 só do B, 16 erros dos dois) e decide pelos **22 exemplos em que discordam**: 14 contra 8, com 11 ± 2,3 esperado se fossem iguais (≈1,3 desvio). A conclusão é "este teste não dá evidência suficiente", nunca "são iguais", e nunca por sobreposição de intervalos (§3.2 U8, §6.2) |
| 2 | **Segunda pista do Parcel Map** | Os parâmetros ficam explícitos e ajustáveis: sensibilidade 90%, falso-positivo 5%, independência condicional dado o estado real. O posterior 18/67 vira o prior; nas chances, 18 : 49 × 18 = 324 : 49, e 324/373 ≈ 86,86%. Há um teste para esse valor (§6.3) |
| 3 | **Bias e variance** | O stretch da U4 vira a decomposição de um *estimador* com alvo fixo (erro quadrático médio = bias² + variância, exata nesse caso). Para previsões com alvo ruidoso, entra o termo irredutível σ². A U5 separa variabilidade aleatória, viés de estimador e viés de amostragem (§3.2) |
| 4 | **Notação da normal** | Em todo lugar: X ~ Normal(μ = 42, σ = 0.2), com σ = 0,2 o desvio-padrão e σ² = 0,04 a variância. No NumPy, `scale` é o desvio-padrão (§3.2, §6.2, §9.2) |
| 5 | **Simulação: widget e testes** | Widget: 200 amostras por sorteio, sem tolerância, só exibição. Testes: determinismo exato com semente fixa, e um teste estatístico separado com 2.000 amostras e tolerância de 5% (≈3 erros-padrão do próprio desvio estimado). Conferido com um mulberry32 de referência: em 200 sementes, o pior desvio com 2.000 amostras foi 4,9% (§6.2, §10.2) |
| 6 | **Checks e evidência** | Inspecionado: um texto de evidência por atividade, gravado uma vez, libera todos os checks dela; o evento `check` não tem nota. Solução sem código: o passo pede **partes rotuladas**, uma por check, e cada check diz a parte que avalia. Sem mudança de schema, journal ou save (§5) |
| 7 | **Skill Probability** | A correspondência anterior estava frouxa. Bronze pede *explicar sem notas*, o que corresponde a `recall` mais `bayes` e `distributions`; `describe` não aparece no descritor. Silver pede *resolver e implementar*, o que corresponde a `likelihood` e `bayes`, mais `distributions` em Strong (a simulação). Descritores mantidos (§5.3) |
| 8 | **CS229** | O cottage usa uma entrada própria, `cs229Probability`. O `cs229` global (yard, stones, guardian) fica intocado. Hoje nenhum interior o mostra, mas uma nota específica do cottage estaria errada nos outros lugares (§9.1) |
| 9 | **Números** | Todos refeitos de forma independente (§6.6). Divergência só no SE não pareado da diferença, que saiu da proposta |

---

## 1. Diagnóstico do estado atual

### 1.1 O nó em `journey.ts`

| Campo | Hoje |
| --- | --- |
| Tipo | `side` (missão secundária do W1) |
| Pré-requisito | só `w1-library`: o side abre depois do primeiro main (`nodesOf`) |
| Quem depende dele | `w1-yard` (via `extra: { 'w1-yard': ['w1-cottage'] }`). O yard também exige o observatório |
| Atividades | obrigatória: `guidedExercise` (20 XP); mastery: `activeReview` (10) e `englishPractice` (20). **50 XP**, fixo por tipo (`ACTIVITIES`, "unchanged per kind, so saves stay valid") |
| Objetivo | *Reason with distributions, expectation, variance and Bayes' rule, and see where common losses come from.* |
| Tópicos | Probability · Statistics |
| Objetivos | 2: expectation, variance e probabilidades condicionais · minimizar cross-entropy é maximum likelihood |
| Passos | `guidedExercise` *Solve under uncertainty* (MML cap. 6 ou a revisão de probabilidade do CS229, mais a derivação Bernoulli → BCE) · `activeReview` *Recall it cold* (uma semana depois) · `englishPractice` *Listen and note* (uma aula do CS229, lista de termos) |
| Recursos | 2: `mml` e `cs229` (este sem `kind` nem `note`) |
| Checks | **nenhum** |
| Kit, interior, widgets | nenhum |
| Resumo | *"In the quiet cottage, an old scholar weighs the world in chances…"* |
| Rótulo no mapa | **"The Cartographer's Cottage"** (`art/v2/regions/w1.ts`), que não combina com o resumo |

### 1.2 Skills e progressão

- **`probability`** é ensinada só aqui (`places: ['w1-cottage']`, `builds: []`).
  - Bronze: *explicar variáveis aleatórias, expectation, variance e Bayes com exemplos*.
  - Silver: *resolver problemas e derivar uma loss por maximum likelihood*.
  - Gold: *ensinar e julgar afirmações estatísticas*.
- **`machine-learning`** (camp, yard, stones) tem `builds: ['linear-algebra', 'calculus', 'probability']`. Ou seja, sem Bronze em Probability a skill de ML nunca pode ser avaliada. O cottage é o único caminho para isso.
- **`listening`** (inglês) é ensinada aqui, em `w2-hut` e em `w6-tree`. Hoje o cottage é o único lugar do W1 que treina compreensão oral.
- Nenhum item depende de Probability. O boss do W1 cobra explicitamente "where losses come from (likelihood)", "probability questions (Bayes, expectation, variance)" e "wrong metric for imbalance".

### 1.3 Promessas que o jogo já fez

- A unidade *A loss for yes or no: cross-entropy* do observatório termina com: *"Where this loss comes from (likelihood) is the cottage's question."*
- O passo `guidedExercise` atual do cottage já pede a derivação Bernoulli → BCE.
- O yard vai pedir regressão logística com BCE, accuracy, precision, recall, confusion matrix e escolha de modelo por validação.

### 1.4 O que já funciona para qualquer lugar, sem código novo

O código real das três salas prontas mostra que estas peças são genéricas:

- **Palco** (`interiors.ts`): tamanho, spawn, saída, sólidos, NPC com fala e pontos com caixa e ponto de parada, mais rota sugerida. O teste de interiores cobre alcance, folga de 3 px, bolsões, rota pela porta e móveis sobre chão sólido, para qualquer sala.
- **Painéis compartilhados:** `mentor`, `resources`, `lesson` (`lessonPrompt` adaptado), `practice` (passos, evidência e *How did it go?*), `archive` e `english` (`englishPrompt` com contexto).
- **Checks** (ADR 0016): dados no nó, marcados só depois da evidência, sem XP nem desbloqueio.
- **Readiness** (`readiness.ts`): pré-requisitos com fontes em ordem (skill, check, evidência), uma tabela (core, reinforce, skim, stretch), aquecimento com `warmup.level`, e o contexto do prompt.
- **Estado da visita** (`visit.ts`): uma fatia por widget, descartada ao sair e nunca salva.
- **Arte:** `InteriorArt` (base, props com `baseY`, luzes, grade e flicker) e quadros de pessoa. O flicker some com movimento reduzido.

**Não existe hoje:** um módulo de estatística, um gerador pseudoaleatório com semente (o jogo não sorteia nada), e widgets de distribuição ou de Bayes.

### 1.5 Uma particularidade: a ordem não é fixa

O cottage exige só a biblioteca. O estudante pode chegar **antes ou depois do observatório**, e o yard exige os dois.

- O observatório deriva os gradientes de MSE e BCE. O cottage mostra de onde essas losses vêm.
- As duas ordens precisam funcionar.

A proposta resolve isso **sem regra nova**:
- os pré-requisitos do observatório só dão sinal se ele já foi feito; sem sinal, a unidade fica *core* (a regra atual);
- os textos das unidades U6 e U7 trazem a linha mínima de cálculo de que precisam, para quem ainda não passou por lá (§3.2).

---

## 2. Objetivos pedagógicos e escopo

### 2.1 A ideia central

> **A map is a model, and a survey is a sample.**

O Cartógrafo nunca mede nada exatamente.
- Cada medição se espalha e cada mapa é um palpite com margem de erro.
- Uma pista muda o quanto ele acredita em cada parcela do mapa.
- O melhor mapa é o que torna as medições mais prováveis.

Essas três frases organizam o lugar:

| Movimento | Pergunta | Conteúdo |
| --- | --- | --- |
| **1. Medir** | O que os dados dizem, e o quanto se espalham? | estatística descritiva, variáveis aleatórias, expectation, variance, Gaussiana, amostra e população, standard error |
| **2. Acreditar** | Como uma pista muda a probabilidade? | eventos, regras, probabilidade condicional, Bayes, base rate, independência |
| **3. Ajustar** | Qual modelo torna os dados mais prováveis? | likelihood, MLE, Gaussiana → MSE, Bernoulli → BCE |
| **4. Duvidar** | Quanto dá para concluir? | incerteza de uma métrica, correlação ≠ causalidade, viés de amostragem |

### 2.2 Escopo

Dentro, com o que o estudante deve conseguir fazer:

| Assunto | O estudante consegue… |
| --- | --- |
| Descriptive statistics | calcular média, mediana, variância e desvio-padrão; escolher qual reportar quando há outlier |
| Probability fundamentals | listar o espaço amostral; usar complemento, união e a regra do produto; reconhecer independência |
| Conditional probability e Bayes | resolver um problema de base rate com a fórmula e com contagens em 1.000; distinguir P(A\|B) de P(B\|A) |
| Random variables e distributions | tratar um label como Bernoulli e um erro de medida como Gaussiana; usar 68–95–99,7 |
| Expected value e variance | calcular E e Var de uma variável discreta e de uma Bernoulli; usar a linearidade de E |
| Sampling | separar população de amostra; explicar por que a média de n medições se espalha σ/√n |
| MLE | derivar o MLE da média gaussiana; mostrar que MSE e BCE são negative log-likelihoods |
| Intuição estatística para ML | comparar dois modelos no mesmo teste pelas discordâncias, sem concluir igualdade por falta de evidência; desconfiar de correlação e de amostra enviesada |

Fora, de propósito (§6.4): testes de hipótese e p-values formais, intervalos de confiança com t de Student, Bayes contínuo e priors conjugados, entropia e KL. MAP fica como *stretch* (ponte com a regularização L2 do yard).

### 2.3 Sem repetir o que já foi ensinado

| Já visto | Onde | Como o cottage amplia, sem repetir |
| --- | --- | --- |
| Os 6 dados do Learning Loop e o MSE | camp | o mesmo MSE reaparece como o negativo da log-likelihood gaussiana; a melhor reta do camp é a reta mais provável |
| Vetores e NumPy | biblioteca | a simulação de amostras em NumPy é vetorizada (`rng.normal(loc=42, scale=0.2, size=(2000, n)).mean(axis=1)`) |
| Gradiente de MSE e BCE | observatório | o observatório perguntou *como descer*; o cottage pergunta *por que essa loss* |
| "One outlier pulls the line" | observatório (unidade *What the loss decides*) | a média, que é o MLE gaussiano, é puxada por uma leitura errada; a mediana não. É a mesma lição, vista pelo lado estatístico |
| Classificação supervisionada | camp (Sorting Crates) | um classificador que sinaliza fraude: o que significa um *flag* (Bayes, precisão) |

---

## 3. Unidades de aprendizagem

### 3.1 A sequência

Nove unidades em quatro movimentos, dentro dos três passos do nó. Uma unidade nunca é atividade nova (ADR 0016): é conteúdo de um passo.

| # | Unidade | Passo | Movimento | Widget |
| --- | --- | --- | --- | --- |
| U1 | Describing a scatter of readings | guidedExercise | Medir | Tally Board · *Readings* |
| U2 | Chance: events and the rules | guidedExercise | Acreditar | — |
| U3 | A clue changes the odds: Bayes | guidedExercise | Acreditar | Parcel Map |
| U4 | Random variables: expectation and variance | guidedExercise | Medir | — |
| U5 | Samples and the standard error | guidedExercise | Medir | Tally Board · *Samples* |
| U6 | The most likely value: maximum likelihood | guidedExercise | Ajustar | Tally Board · *Likelihood* |
| U7 | Where losses come from | guidedExercise | Ajustar | — (ponte com o camp e o observatório) |
| U8 | How sure can we be? | guidedExercise | Duvidar | Tally Board · *Samples* (uma accuracy e a comparação pareada) |
| U9 | Listen, then tell it back | englishPractice | — | — |

O passo `activeReview` (*Recall it cold*) não tem unidade própria: ele revisa o lugar inteiro uma semana depois. Ganha o check `recall` (§5).

### 3.2 As unidades (texto do jogo em inglês)

Pré-requisitos (`needs`) no §6.1.

**U1 · Describing a scatter of readings** · `intro` · `needs: []` · `skimWith: probability bronze`
> The Cartographer chained the span of the river bridge twelve times: 41.8, 42.1, 41.9, 42.3, 42.0, 41.7, 42.2, 42.0, 41.9, 42.1, 42.0 and 48.0 metres. One reading was copied wrong. The mean is 42.5, but the median is 42.0. The sample standard deviation is 1.74, and without the misread it is 0.17. Compute each by hand and say which summary you would put on the map, and why.
- *reinforce* — (sem need fraco possível; omitido)
- *stretch* — *Find a dataset from your own work with a long tail (response times, order values) and report the mean, the median and the 95th percentile. Say which one a dashboard should show.*

**U2 · Chance: events and the rules** · `intro` · `needs: []` · `skimWith: probability bronze`
> An event is a set of outcomes. The rules you will use: P(not A) = 1 − P(A); P(A or B) = P(A) + P(B) − P(A and B); P(A and B) = P(A) · P(B | A). A and B are independent when P(B | A) = P(B). Two fair coins: the chance of at least one head is 1 − 1/4 = 3/4.

**U3 · A clue changes the odds: Bayes** · `needs: ['framing']`
> A model flags fraudulent transactions. 2% are fraud. It flags 90% of fraud and 5% of honest ones. A transaction is flagged: how likely is fraud? Count it out of 1,000: 18 fraud flagged, 49 honest flagged, so 18 / 67 ≈ 26.9%. Bayes' rule says the same: P(fraud | flag) = P(flag | fraud) · P(fraud) / P(flag). P(flag | fraud) is the model's recall; P(fraud | flag) is its precision. They are not the same number.
- *reinforce* — *First frame the fraud model as at the camp: the input, the label, and what a flag means. Then fill the four counts (flagged or not, fraud or not) out of 1,000.*
- *stretch* — *Find the base rate at which a flag means fraud more often than not (with 90% and 5% it is about 5.3%), and explain why rare classes make precision hard.*

**U4 · Random variables: expectation and variance** · `needs: ['loop']`
> A random variable gives a number to each outcome. A yes/no label is a Bernoulli variable: 1 with probability p, so its mean is p and its variance is p(1 − p). A measurement error is often a Gaussian: centred on μ, with about 68% within one σ, 95% within two and 99.7% within three. Expectation is linear, E[aX + b] = a E[X] + b, and Var[X] = E[X²] − E[X]². The camp's MSE is an expectation too: the mean squared error over the examples.
- *reinforce* — *First redo the camp loop in one line each (data, model, loss, optimiser). Then, with b = 20, compute the six camp errors at w = 1.5 — they are −1, 1, −1, 1, −1, 1 — and their mean (0) and variance (1).*
- *stretch* — *Show that Var[X] = E[X²] − E[X]² from the definition. Then use it on an estimator θ̂ of a fixed number θ (like the true span): its mean squared error is E[(θ̂ − θ)²] = (E[θ̂] − θ)² + Var[θ̂], bias squared plus variance, exactly. For a model predicting a noisy target y = f(x) + ε, a third term appears: the noise variance σ², which no model can remove.*

**U5 · Samples and the standard error** · `needs: ['numpy']`
> The bridge has one true span, the population's mean. Model one reading as X ~ Normal(μ = 42, σ = 0.2): a standard deviation of 0.2 m, a variance of σ² = 0.04. Each set of readings is a sample, and its mean is itself a random variable. The mean of n readings spreads with σ / √n: 0.2 for one, 0.1 for four, 0.05 for sixteen, 0.025 for sixty-four. Simulate it in NumPy — `rng.normal(loc=42, scale=0.2, size=(2000, n))`, where `scale` is σ, not σ² — take each row's mean, and compare their spread with σ / √n.
>
> Three different things go by "error" or "bias" here. *Random variability*: the spread of an estimate from sample to sample, the standard error, which more readings shrink. *An estimator's bias*: a rule that is off on average however many samples you take — the variance that divides by n comes out too small by a factor (n − 1)/n. *Sampling bias*: readings that do not represent the population — a chain measured only on dry days. More readings fix only the first.
- *reinforce* — *Write the loop version first (one sample at a time, with `random.gauss`), check one sample mean by hand, then replace it with `rng.normal(loc=42, scale=0.2, size=(2000, n)).mean(axis=1)`.*
- *stretch* — *Repeat with a skewed population (an exponential): the sample means still become Gaussian as n grows. Plot it, and name the theorem.*

**U6 · The most likely value: maximum likelihood** · `needs: ['derivatives']`
> Assume each reading is the true span plus Gaussian error. For a guess μ, the likelihood is how probable the readings are under it, and its log turns the product into a sum: ℓ(μ) = −(n/2) log(2πσ²) − Σ(xᵢ − μ)² / (2σ²). Set dℓ/dμ = 0 and μ comes out as the mean: 42.0 for the eleven good readings. The most likely σ² divides by n (0.027), not by n − 1 (0.030). Probability fixes the model and asks about data; likelihood fixes the data and compares models. (New to derivatives? You only need d/dμ (x − μ)² = −2(x − μ).)
- *reinforce* — *First plot ℓ(μ) for the eleven readings at μ = 41.8, 41.9, …, 42.2 with σ = 0.2 held fixed, and find the peak by eye.*
- *stretch* — *Derive the MLE of σ² too (Σ(xᵢ − x̄)² / n), and show that it is a biased estimator: on average it is (n − 1)/n · σ², which is why the sample variance divides by n − 1.*

**U7 · Where losses come from** · `needs: ['loop', 'loss-gradients']`
> Put the model inside the likelihood. With Gaussian noise, yᵢ = w·xᵢ + b + error, the negative log-likelihood is (n/2) log(2πσ²) + Σ(yᵢ − ŷᵢ)² / (2σ²): for a fixed σ, maximising the likelihood is minimising squared error. On the camp's data the most likely line is w ≈ 1.483 ms/KB, b ≈ 20.6 ms, the same line the observatory reached by descent, with σ² = MSE ≈ 0.914. With yes/no labels, P(yᵢ) = pᵢ^yᵢ (1 − pᵢ)^(1 − yᵢ), and the negative log-likelihood, averaged, is binary cross-entropy. Each loss is a belief about the noise.
- *reinforce* — *First write P(y) for y = 1 and for y = 0 with p = 0.8, check that pʸ(1 − p)^(1 − y) gives both, then take −log.*
- *stretch* — *Add a Gaussian prior on w and show that maximising the posterior (MAP) adds an L2 penalty to the loss: the regularisation you will use at the training yard.*

**U8 · How sure can we be?** · `needs: ['framing']`
> An accuracy is a mean of yes/no results, so on its own it has a standard error of √(p(1 − p)/n): model A's 85% on 200 test examples is give or take 2.5 points. Now compare A with model B, 88%, on the same 200 examples. Because the examples are shared, the two scores are not independent — the examples both get right, or both get wrong, say nothing about which is better. Only the disagreements do: A alone is right on 8, B alone on 14. If the two models were equally good, each of those 22 would be a coin flip: about 11 ± 2.3 for B. Fourteen is about 1.3 of those spreads above 11 — easily chance. So this test gives no good evidence that B is better; it does not show they are equal either. With ten times as many examples and the same rates (140 against 80), the gap would be about 4 spreads: convincing. Two more traps: a correlation (the camp's size and time correlate at 0.999) does not say which causes which, and a sample collected from one kind of user does not speak for the others.
- *reinforce* — *First compute the standard error of a coin's heads rate after 100 tosses (p = 0.5): 5 points. Then count the disagreements of two models in a 2×2 table: both right, only A, only B, both wrong.*
- *stretch* — *Find a published claim that one model beats another (a paper, a model card or a blog) and judge it: the test size, whether the comparison is paired, the spread across runs, and what is left unsaid. (The disagreement count above is the idea behind McNemar's test, if you want the name.)*

**U9 · Listen, then tell it back** · `step: englishPractice` · `needs: ['english']`
> Listening comes before speaking. Watch one lecture in English on probability or likelihood (without subtitles if you can) and note the terms that were new. Then, without a script, explain for two minutes to a colleague the difference between probability and likelihood, using: probability distribution, conditional probability, expected value, variance, sample, population, likelihood, prior, posterior, standard error. Record it and note where you hesitated.
- *reinforce* — *Add the ten terms to your glossary first, each with your own definition and an example sentence, and say each one aloud.*
- *stretch* — *Record a one-minute version for a product manager: what a 26.9% chance of fraud after a flag means, and how sure we are, without the words "posterior" or "likelihood".*

### 3.3 Ajustes mínimos no nó (`journey.ts`) — Q2

IDs, tipo, pré-requisitos, atividades, XP, `weeks: 1` e posições: **nada muda**.

| Campo | Proposta |
| --- | --- |
| `summary` | *In the cartographer's cottage, every measurement scatters and every map is a best guess: distributions, evidence and likelihood.* (alinha com o rótulo do mapa; o "old scholar" é o NPC da biblioteca) |
| `objective` | *Describe data and reason with probability — distributions, expectation, variance and Bayes' rule — and show where common losses come from.* |
| `topics` | Probability · Statistics · Bayes' Rule · Maximum Likelihood (o primeiro continua sendo o assunto do `lessonPrompt`) |
| `objectives` | 1. *Summarise data with the right statistics, and solve conditional-probability problems with Bayes' rule, with counts as a check* · 2. *Work with random variables, the Gaussian and samples, and say how sure an estimate is* · 3. *Show that maximum likelihood gives squared error under Gaussian noise and binary cross-entropy for yes/no labels* |
| `guidedExercise` | *Solve under uncertainty* — *Work through the MML chapter 6 exercises (or the CS229 probability review) on events, conditional probability, Bayes' rule, random variables, expectation, variance and the Gaussian. Hand in four labelled parts. (1) Describe: the Cartographer's twelve readings — mean, median, variance and standard deviation, with and without the misread, and which summary goes on the map. (2) Bayes: one base-rate problem solved with Bayes' rule and with counts out of 1,000, naming P(A \| B) and P(B \| A). (3) Distributions: expectation and variance of a Bernoulli and one discrete variable, and a NumPy simulation of the standard error for n = 1, 4, 16 and 64 compared with σ / √n. (4) Likelihood: derive that the Gaussian MLE of the mean is the sample mean, that maximising the Gaussian likelihood of a line is minimising squared error, and that maximising the Bernoulli likelihood is minimising binary cross-entropy.* |
| `activeReview` | *Recall it cold* — *A week later, without notes: write down Bayes' rule, the mean and variance of a Bernoulli and a Gaussian, the standard error of a mean, and both MLE–loss links (Gaussian → squared error, Bernoulli → cross-entropy). Then solve one fresh base-rate problem. Check, and hand in what you wrote, what you got wrong, and the problem.* |
| `englishPractice` | *Listen, then tell it back* — *Watch one lecture in English on probability or likelihood (CS229, or the 3Blue1Brown Bayes lesson), without subtitles if you can, and list the new terms with definitions. Then record a 2-minute unscripted explanation of probability versus likelihood, and note three places you hesitated. Hand in the lecture, the terms, the link to your recording and the three hesitations.* |
| `completion` | *The exercise set is solved, one base-rate problem is answered with Bayes' rule and with counts, and the MLE derivations (mean, squared error, cross-entropy) are written out.* |
| `mastery` | *You recall the key results a week later, and you can explain probability versus likelihood aloud in English without a script.* |

O inglês continua centrado em **listening** (a skill do lugar) e ganha os 2 minutos de fala, sem roteiro. Não muda a atividade nem o XP (Q7).

---

## 4. Conceito visual e layout do interior

### 4.1 Identidade

**The Cartographer's Cottage** numa tarde de chuva.

| | Biblioteca | Camp | Observatório | **Cottage** |
| --- | --- | --- | --- | --- |
| Hora | dia, interior | crepúsculo, ao ar livre | noite | **tarde de chuva** |
| Material | estantes | lona, madeira, fogueira | pedra, cobre | **enxaimel: madeira escura e reboco creme, vigas baixas** |
| Luz fria | — | — | luar | **luz cinza-azulada de uma janela grande com chuva** |
| Luz quente | lâmpadas | fogueira | lâmpada e vela | **lareira** |
| Cores-chave | — | — | cobre esverdeado, latão, neon | **ocre de pergaminho, tinta sépia, lacre vermelho, verde-musgo** |

- A cabana do mapa (`w1.ts`, enxaimel com telhado vermelho e chaminé) vista de dentro: vigas, reboco e chão de tábuas largas (sem lajotas nem mosaico).
- **O que se move:**
  - a chuva escorre na janela, em 2–3 quadros;
  - a lareira tremula;
  - os dois param com movimento reduzido.
- **A metáfora no ambiente:**
  - correntes de agrimensor e prumos pendurados nas vigas;
  - um pluviômetro no peitoril, que mede a chuva de cada dia, e cada dia dá um valor diferente;
  - mapas marcados com margens de erro.
- Nada copia as outras salas: não há globo, telescópio, estante de livros grande, armário de cartas nem neon.

### 4.2 Layout (rascunho; as coordenadas finais saem do blockout, como no camp e no observatório)

Sala de **320 × 208**, menor que o observatório (352 × 224). É uma cabana, e o lugar é um side de uma semana.

```
 x→ 0                                                          320
 y  ┌────────────────────────────────────────────────────────────┐
 0  │ vigas · correntes · prumos pendurados                      │
    │ [TALLY BOARD]    [ JANELA GRANDE COM CHUVA ]  [PIGEONHOLES]│
 56 │══════════════════════ parede do fundo ═════════════════════│
    │[ATLAS]          [ MESA DE DESENHO ]                ┌LAREIRA│
    │[SHELF]              Cartógrafo                     │       │
    │                                       [PARCEL MAP] │(fogo) │
    │[DRAFTING                                 (mesa)   [FIRESIDE│
    │  DESK]                                             CHAIR]  │
    │                                                            │
    │[SURVEY        tapete trançado                              │
    │ LEDGER]                                                    │
196 │════════════════════════╗ porta ╔═══════════════════════════│
208 └────────────────────────╨───────╨───────────────────────────┘
```

- spawn ≈ (160, 188); saída ≈ {146, 197, 28, 11}.
- Sólidos: parede do fundo (y < 56), laterais e frente fora da porta, e cada móvel.
- O centro fica livre, com um tapete, para andar e para ver o Cartógrafo da porta.

### 4.3 Pontos e NPC (8 pontos, 1 NPC)

| id | kind | Rótulo (jogo) | Dica (jogo) | O que ensina |
| --- | --- | --- | --- | --- |
| `cartographer` | mentor | **The Cartographer** | *Your mentor here: the steps, your route and a warm-up.* | objetivo, passos, rota adaptada e aquecimento |
| `tally-board` | explorable · `tallyBoard` | **Tally Board** | *Readings pinned by the hundred: spread, samples and the most likely value.* | U1, U5, U6, U8 |
| `parcel-map` | explorable · `parcelMap` | **Parcel Map** | *A thousand parcels and one clue: how evidence changes the odds.* | U2, U3 |
| `atlas` | resources | **Atlas Shelf** | *Study materials for this place.* | os 4 recursos |
| `desk` | lesson | **Drafting Desk** | *Start a lesson with an AI tutor.* | `lessonPrompt` adaptado |
| `ledger` | practice | **Survey Ledger** | *The exercises of this place, and your evidence.* | passos, evidência e checks |
| `fireside` | english | **Fireside Chair** | *Listen to a lecture, then tell it back in English.* | U9 e `englishPrompt` adaptado |
| `pigeonholes` | archive | **Pigeonholes** | *What you have recorded here, and your skills.* | registro e skills |

**Rota sugerida** (sem o mentor, como o teste exige): `tally-board → parcel-map → atlas → desk → ledger → fireside → pigeonholes`. Primeiro ver, depois estudar e registrar, por fim falar.

**O Cartógrafo** (sprite 18 × 28, quadros parados):
- viseira verde de desenhista;
- colete cor de ferrugem e mangas arregaçadas;
- lápis atrás da orelha e dedos manchados de tinta;
- um compasso de pontas secas.

Quadros: parado, respirando, piscando, medindo o mapa com o compasso.

Falas (`greeting`):
1. *Come in out of the rain, explorer. Every map I have drawn is wrong — the question is by how much.*
2. *Measure a bridge twice and you get two answers. Measure it a hundred times and you get a distribution.*
3. *Look at my Tally Board and my Parcel Map first. Then we will see where your losses come from.*

Cada objeto tem função pedagógica. Não há ponto decorativo. Correntes, prumos e pluviômetro fazem parte da arte, não são pontos.

---

## 5. Checks, evidências e critérios de mastery

### 5.1 Como o sistema funciona hoje (inspecionado no código)

- **Evidência:** uma por atividade.
  - O `Activity` (`Panel.tsx`) mostra o `task` do passo acima do campo, com o rótulo de `ACTIVITY_PROMPT`.
  - O evento `activity` grava o texto **uma vez**: repetir dá "Already recorded here". Não há edição.
  - O único teste automático é o comprimento: `EVIDENCE_MIN_CHARS = 30`.
- **Checks:** o componente `Checks.tsx` só aparece depois da evidência da atividade. Mostra uma linha de três botões por check, com o `meets` e o `strong` como dica.
  - O clique chama `markCheck(node, check, level)`, que vira o evento `check { node, check, level, at, demo? }`.
  - **Não há nota no evento.** O journal só recusa se o lugar está trancado, o check ou o nível não existem, ou a atividade não tem evidência (`journal.ts`, `check()`).
- **Consequência:** sim, um único texto genérico de 30 caracteres no `guidedExercise` libera os quatro checks dessa atividade. Não existe forma de prender uma evidência a um check.
  - O boss é o único lugar com nota por critério (`fightBoss` exige `notes` por critério), mas é outro evento.

### 5.2 A menor adaptação: partes rotuladas, sem código

O mecanismo do ADR 0016 fica como está: sem schema novo, sem nota no evento, sem mudança de journal ou save. A distinção vem do conteúdo:

1. **O passo pede uma parte por check**, com rótulo. O `guidedExercise` pede *(1) Describe, (2) Bayes, (3) Distributions, (4) Likelihood* (§3.3). O `activeReview` e o `englishPractice` dizem exatamente o que entregar. O estudante lê isso logo acima do campo de evidência.
2. **Cada check diz qual parte avalia** e o que essa parte precisa mostrar para *Meets* e para *Strong*. O estudante vê isso ao marcar, ao lado da própria evidência no registro.
3. **O que continua igual:** a marcação é autoavaliação honesta com descritores concretos, como o ADR 0016 já assume ("Marks are honest only if the learner is honest"). Inflar não dá nada: nenhum XP ou desbloqueio depende dela.

**Alternativa avaliada e recusada:** uma nota por check no evento `check`.
- Daria rastreabilidade por check, mas muda o schema do save (um campo novo no evento), o que esta revisão preserva.
- Também muda um componente compartilhado.
- Fica registrada como evolução possível do ADR 0016, para quando mais lugares precisarem.

### 5.3 Os seis checks

| id | Atividade | Rótulo | Meets the bar | Strong — could teach it |
| --- | --- | --- | --- | --- |
| `describe` | guidedExercise | Describing data | *Part 1 of your evidence: the twelve readings' mean, median, variance and standard deviation by hand, with and without the misread, and the median chosen for the map.* | *You also say when a standard deviation misleads (skew, two peaks) and what to report instead.* |
| `bayes` | guidedExercise | Conditional probability and Bayes | *Part 2: one base-rate problem solved with Bayes' rule and with counts out of 1,000, with the same answer, and P(A \| B) told from P(B \| A).* | *You also read recall and precision as the two conditionals, and predict how the answer moves with the base rate.* |
| `distributions` | guidedExercise | Random variables and sampling | *Part 3: expectation and variance of a Bernoulli and a discrete variable, and a NumPy simulation whose spread of means matches σ / √n.* | *You also tell random variability, an estimator's bias and sampling bias apart, and say which one more data fixes.* |
| `likelihood` | guidedExercise | Maximum likelihood and losses | *Part 4: the Gaussian MLE of the mean derived as the sample mean, and maximising the Bernoulli likelihood shown to be minimising binary cross-entropy.* | *You also show that squared error is the Gaussian negative log-likelihood up to constants, and explain probability versus likelihood.* |
| `recall` | activeReview | Recall a week later | *A week later, without notes, you wrote Bayes' rule, the Bernoulli and Gaussian moments, the standard error and the MLE–loss links, and noted what you missed.* | *You also solved the fresh base-rate problem right the first time, and can explain each result without notes.* |
| `listen-explain` | englishPractice | Listening and telling it back | *You followed a lecture in English, listed the new terms with definitions, and recorded two unscripted minutes on probability versus likelihood with three hesitations noted.* | *You explain it fluently with the right terms, say how sure a result is, and can adapt it for a non-specialist.* |

A incerteza (U8) entra no `distributions` (os três tipos de erro) e no `listen-explain` ("say how sure a result is"). Não ganha um sétimo check.

Nenhum check dá XP, muda status, desbloqueia algo ou afeta o boss (ADR 0016).

**Mastery do lugar:** a de hoje, sem mudança. Fazer `activeReview` + `englishPractice` depois do `guidedExercise`.

### 5.4 A skill Probability: o que os checks sustentam

A skill continua avaliada à parte (ADR 0007): o jogo **não** concede skill por check, e os descritores **não mudam**. Para avaliar, há o critério genérico do nível e o descritor específico da skill:

| Nível | Critério genérico (`MASTERY`) | Descritor da skill (`skills.ts`) | Checks que sustentam | Lacuna |
| --- | --- | --- | --- | --- |
| Bronze | *Explain the core ideas in your own words, without notes* | *Explain random variables, expectation, variance and Bayes' rule with examples* | `recall` (sem notas) e `bayes` e `distributions` em *Meets* | `describe` não está no descritor: ajuda, mas não conta |
| Silver | *Solve problems* e *Implement a solution* | *Solve probability problems and derive a loss from maximum likelihood* | `bayes` e `likelihood` em *Meets* (resolver e derivar), e `distributions` em *Strong* ou a simulação da parte 3 (implementar) | nenhuma |
| Gold | *Teach, compare, defend* | *Teach probabilistic reasoning, and judge statistical claims (significance, variance across runs, sampling bias)* | não é objetivo do cottage; a U8 e o `claimsPrompt` apontam para lá | intencional |

**Correção da revisão 1:** "Silver ↔ todos os outros em Strong" pedia mais do que o descritor exige. A tabela acima é a correspondência mínima. Ela só aparece neste documento e no ADR: nenhuma regra lê isso.

---

## 6. Widgets e experiências interativas

Dois widgets, como no observatório: o **Tally Board** (três estações) e o **Parcel Map** (duas estações). Toda a matemática fica em um módulo puro, `domain/stats.ts`, testado antes dos painéis. Os widgets só desenham o que ele devolve.

### 6.1 Pré-requisitos do kit (de onde vem cada sinal)

| id | Rótulo | Fontes, em ordem (a primeira que existe é o sinal) | Unidades |
| --- | --- | --- | --- |
| `loop` | The learning loop | check `w1-camp/loop` → evidência `w1-camp/explainWithoutNotes` | U4, U7 |
| `framing` | Framing a problem | check `w1-camp/framing` → evidência `w1-camp/activeReview` | U3, U8 |
| `numpy` | NumPy and vectorised code | check `w1-library/numpy` → evidência `w1-library/independentExercise` | U5 |
| `derivatives` | Derivatives | skill `calculus` Bronze → check `w1-observatory/derivatives` → evidência `w1-observatory/guidedExercise` | U6 |
| `loss-gradients` | Gradients of MSE and cross-entropy | check `w1-observatory/loss-gradients` → evidência `w1-observatory/guidedExercise` | U7 |
| `english` | Technical English | check `w1-observatory/speaking` → check `w1-library/math-reading` → check `w1-camp/glossary` → evidência `englishPractice` do observatório, da biblioteca e do camp | U9 |

São seis pré-requisitos, todos com fontes que já existem no conteúdo. Sem passar pelo observatório, `derivatives` (sem a skill) e `loss-gradients` ficam sem sinal, e U6 e U7 ficam *core* (§1.5).

### 6.2 Tally Board (`tallyBoard`): medir, amostrar, ajustar

Um quadro de cortiça onde cada leitura é uma tacha num intervalo, formando um histograma de tachas, como contagem de tally.

**Estação 1 · *Readings*** (U1)
- Mostra as 12 leituras como tachas e marca média, mediana e ±1 desvio-padrão.
- Um botão *Include the misread (48.0)* liga e desliga a leitura errada.

| | n | média | mediana | DP amostral (n − 1) | DP do MLE (n) |
| --- | --- | --- | --- | --- | --- |
| com a leitura errada | 12 | **42,5** | **42,0** | **1,74** | 1,67 |
| sem ela | 11 | **42,0** | **42,0** | **0,17** | 0,165 |

Linha do jogo: *One misread moved the mean by half a metre and multiplied the spread by ten. The median did not move.*

**Estação 2 · *Samples*** (U5 e U8)
- **População:** X ~ Normal(μ = 42, σ = 0.2), o erro da corrente (desvio-padrão 0,2 m, variância 0,04 m²).
- Escolha de n ∈ {1, 4, 16, 64}. Cada *Draw* sorteia **200 amostras** de n leituras e empilha as **médias** no quadro, com a curva Normal(μ = 42, σ = 0.2/√n) por cima.
- A tela mostra o desvio das 200 médias ao lado do σ/√n teórico, **sem tolerância nem veredito**. Linha: *Close to σ / √n, not equal: with 200 samples the spread itself wobbles by about 5%.*
- **Semente:** o kit fixa uma semente inicial. O *Draw* número k usa `seed + k`, então a mesma visita, refeita, mostra os mesmos sorteios. O estado volta ao início ao sair.
- O sorteio usa mulberry32 + Box–Muller em `stats.ts`, que é determinístico.

| n | σ/√n | O que o widget mostra (200 amostras) | O que os testes exigem |
| --- | --- | --- | --- |
| 1 | 0,200 | o desvio das 200 médias, como está | (a) com a semente do kit, as 200 médias são exatamente as fixadas no teste; (b) com 2.000 amostras e semente fixa, o desvio das médias fica a menos de 5% de σ/√n |
| 4 | 0,100 | idem | idem |
| 16 | 0,050 | idem | idem |
| 64 | 0,025 | idem | idem |

Por que 5% com 2.000 e nada com 200:
- O erro relativo de um desvio estimado com N amostras é cerca de 1/√(2N): 1,6% com 2.000 (então 5% ≈ 3 desvios) e 5% com 200.
- Num mulberry32 de referência, em 200 sementes:
  - o pior caso com 2.000 amostras foi **4,9%**;
  - com 200 amostras chegou a **16%**.
- Exigir 5% da tela seria exigir sorte. O teste estatístico usa uma semente fixa, então também é determinístico. A margem só garante que a semente escolhida não está numa cauda.

**Mesma ideia para uma métrica** (U8). *An accuracy is a mean of yes/no results.*
1. **Uma accuracy:** A = 85% em 200 exemplos, ± 2,5 pontos de erro-padrão.
2. **Dois modelos no mesmo teste:** uma tabela 2 × 2 pareada.

   | | B certo | B errado |
   | --- | --- | --- |
   | **A certo** | 162 | 8 |
   | **A errado** | 14 | 16 |

   A = (162 + 8)/200 = 85%; B = (162 + 14)/200 = 88%.
3. **Só as discordâncias decidem:** 22 exemplos, 14 para B e 8 para A.
   - Se fossem igualmente bons, cada discordância seria uma moeda: 11 ± √(22 · ¼) ≈ 11 ± 2,35.
   - 14 fica a ≈1,28 desses desvios de 11.
   - É o mesmo número que o desvio pareado da diferença: d̄ = 0,03 com erro-padrão ≈ 0,0234.
4. **Linha do jogo:** *This test gives no good evidence that B is better — and no evidence that they are equal. Ten times more examples at the same rates (140 against 80) would put the gap at about 4 spreads.*

O widget não desenha dois intervalos de confiança lado a lado, para não sugerir a leitura errada "se sobrepõem, então são iguais". Não há p-value nem nome de teste na tela; McNemar só aparece no *stretch*.

**Estação 3 · *Likelihood*** (U6 e U7)
- As 11 leituras boas e a curva de Normal(μ, σ) com μ e σ ajustáveis (σ é o desvio-padrão; a tela mostra σ² ao lado). Embaixo, a curva ℓ(μ) com σ fixo e o ponto atual.
- ℓ(μ) tem pico em **μ = 42,0**, a média. O σ mais provável é **0,165** (σ² = 0,0273, divide por n), contra 0,173 (σ² = 0,030, n − 1). O primeiro é o MLE e é enviesado para baixo; o segundo é a variância amostral.
- *Include the misread* move o pico para **42,5**. Linha: *The Gaussian likelihood is squared error in disguise, so one outlier pulls it — the observatory's lesson, from the other side.*
- **Ponte com o camp** (texto do kit, sem gráfico novo): *The camp's line works the same way: its most likely w and b under Gaussian noise are w ≈ 1.483, b ≈ 20.6 — the observatory's minimum — with σ² = MSE ≈ 0.914.*

**Prompts** (§9.2): *Samples* mostra o `claimsPrompt` (Gemini pré-selecionado) e *Likelihood* mostra o `likelihoodLabPrompt` (Claude pré-selecionado).

**Referência do widget** (fora dos 4 recursos, como no observatório): o capítulo de probabilidade do D2L (a verificar na Etapa 2).

### 6.3 Parcel Map (`parcelMap`): uma pista muda as chances

Um mapa de **1.000 parcelas** (grade de 40 × 25). Cada parcela é uma transação; a narrativa do Cartógrafo é *"I mark each parcel; the clue marks some of them"*.

**Estação 1 · *Count*** (U2, U3)
- **Primeiro o palpite.** Antes de revelar, o estudante escolhe entre *≈10% · ≈25% · ≈50% · ≈75% · ≈90%*. Prever antes de ver é o que faz o base rate surpreender. O palpite não é salvo nem avaliado.
- Revela, com os valores padrão 2% de fraude, recall 90% e falso-positivo 5%:
  - **18** parcelas fraude sinalizadas (TP), **2** fraude não sinalizadas (FN);
  - **49** honestas sinalizadas (FP), **931** honestas não sinalizadas (TN);
  - **P(fraud | flag) = 18 / 67 ≈ 26,9%**. Isso é a precisão; o recall é 18 / 20 = 90%.
- A fórmula de Bayes aparece com os mesmos números, ao lado das contagens.
- Três controles (base rate, recall, falso-positivo) com contagens arredondadas para parcelas inteiras. A tela diz quando arredonda.

**Estação 2 · *Update*** (U3)
- **Curva do base rate:** P(fraud | flag) contra o base rate, mantendo a primeira pista em 90% e 5%:

  | base rate | P(fraud \| flag) |
  | --- | --- |
  | 0,1% | 1,8% |
  | 2% | 26,9% |
  | ≈5,26% (= 0,05/0,95) | 50% |
  | 20% | 81,8% |
  | 50% | 94,7% |

- **Uma segunda pista**, com os parâmetros na tela e em controles próprios:
  - *Second check: flags 90% of fraud (sensitivity) and 5% of honest transactions (false-positive rate).*
  - *Assumed independent of the first clue, given whether the transaction is really fraud.*
- **O posterior vira o prior,** em três linhas:
  1. Antes da segunda pista: P(fraud) = 18 / 67 ≈ 26,9% (o resultado do *Count*).
  2. Bayes com a segunda pista: P(fraud | both) = 0,9 · 18/67 ÷ (0,9 · 18/67 + 0,05 · 49/67) = **324 / 373 ≈ 86,86%**.
  3. A mesma conta em chances, com inteiros: as chances de 18 : 49 vezes a razão de verossimilhança 0,9 / 0,05 = 18 dão 324 : 49, ou seja 324 / 373. A primeira pista fez o mesmo: 1 : 49 × 18 = 18 : 49.
- **O aviso da suposição:** *If both clues come from the same signal — the same model run twice — they are not independent, and this update overstates the evidence.* Linha do jogo: *Yesterday's posterior is today's prior.*
- Com os controles da segunda pista em outros valores, as três linhas se recalculam. O padrão, 90% e 5%, é o do teste.

**Prompt:** `bayesDrillPrompt` (ChatGPT pré-selecionado).

**Referência do widget:** Google ML Crash Course — *Classification: accuracy, recall, precision* (a verificar). É a ponte para as métricas do yard.

### 6.4 O que fica de fora, de propósito

- **Correlação:** fica em texto e prompt (U8). O widget de dispersão já existe no camp e não acrescentaria nada.
- **Teste de hipótese e p-value formal:** a pergunta "dá para concluir?" é respondida com standard error, que é suficiente para o yard e para o boss.
- **Bayes contínuo e MAP:** MAP fica no *stretch* da U7.
- **Uma terceira estação de distribuições** (Poisson, exponencial…): só no *stretch* da U5. O cottage é um side de uma semana.

### 6.5 Estado da visita (`visit.ts`)

- `tally: { station, misread: boolean, n, seed, draws, mu, sigma }`
- `parcels: { station, base, recall, fpr, recall2, fpr2, guess: number | null, revealed: boolean }`

O padrão é o mesmo de `scope` e `contour`: descartado ao sair, nunca salvo, nunca chega ao journal.

### 6.6 Conferência independente dos números (revisão 2)

Tudo foi recalculado do zero. Só um ponto divergiu.

| Item | Cálculo | Resultado |
| --- | --- | --- |
| 11 leituras boas | soma 462,0 | média **42,0**; mediana **42,0**; Σ(x − x̄)² = 0,30; variância 0,30/11 = **0,02727** (DP 0,1651) pelo MLE; 0,30/10 = **0,030** (DP 0,1732) amostral |
| 12 leituras, com 48,0 | soma 510,0 | média **42,5**; mediana (6ª e 7ª ordenadas: 42,0 e 42,0) **42,0**; variância 2,775 (DP **1,666**) pelo MLE; 3,027 (DP **1,740**) amostral |
| MLE gaussiano | dℓ/dμ = Σ(xᵢ − μ)/σ² = 0 | μ̂ = x̄; σ̂² = Σ(xᵢ − x̄)²/n, com E[σ̂²] = (n − 1)/n · σ² (enviesado) |
| Gaussiana ↔ MSE | −log L = (n/2) log(2πσ²) + Σ(yᵢ − ŷᵢ)²/(2σ²) | com σ fixo, o argmin em (w, b) é o do MSE; o σ̂² do MLE é o próprio MSE no ótimo |
| Reta do camp | mínimos quadrados em x = 10…60, y = 36…109 | w = 259,5/175 = **1,48286**, b = **20,6**, MSE = **0,9143** = σ̂²; correlação **0,9993** |
| Bernoulli ↔ BCE | P(yᵢ) = pᵢ^yᵢ (1 − pᵢ)^(1 − yᵢ) | −(1/n) log L = −(1/n) Σ [yᵢ log pᵢ + (1 − yᵢ) log(1 − pᵢ)] = BCE |
| Bayes, contagem | 1.000; 20 fraude, 980 honestas | TP 18, FN 2, FP 49, TN 931; **18/67 = 0,26866** |
| Bayes, fórmula | 0,9 · 0,02 / (0,9 · 0,02 + 0,05 · 0,98) = 0,018 / 0,067 | **0,26866**, igual |
| Base rate para 50% | 0,9 p = 0,05 (1 − p) | p = 0,05/0,95 = **0,05263** |
| Curva | 0,1%, 20%, 50% | **0,0177**, **0,8182**, **0,9474** |
| Segunda pista | (18 · 18) : 49 | **324/373 = 0,868633** |
| SE de uma accuracy | √(0,85 · 0,15/200), √(0,88 · 0,12/200) | **0,0252**, **0,0230** |
| Comparação pareada | b = 8, c = 14, n = 200 | d̄ = 0,03; Var(Dᵢ) = (b + c)/n − d̄² = 0,1091; SE = **0,0234**; z ≈ **1,28**; pelas discordâncias, (14 − 11)/2,345 ≈ **1,28** |
| ×10 exemplos | b = 80, c = 140 | (140 − 110)/√(220/4) ≈ **4,05** |
| Erros do camp em w = 1,5, b = 20 | ŷ − y | −1, 1, −1, 1, −1, 1: média **0**, variância **1** |
| Simulação | erro relativo do desvio ≈ 1/√(2N) | N = 2.000: 1,6% (pior de 200 sementes: 4,9%); N = 200: 5% (pior: 16%) |
| Aquecimento | — | média 5 e mediana 3; 3/4; 24/31 ≈ 77%; 3,5; 0,2 e 0,16 |

**Divergência encontrada:** o SE da diferença √(SE_A² + SE_B²) = 0,0341 da revisão 1 supunha amostras independentes. Saiu da proposta, substituído pela análise pareada (§6.2).

---

## 7. Readiness e adaptação

Nenhuma regra nova. O cottage usa `route`, `lessonContext`, `warmup.level` e `englishPrompt(…, context)` como estão.

### 7.1 Perfis (cada um vira um teste)

Advices na ordem U1…U9.

| Perfil | Situação | Rota esperada |
| --- | --- | --- |
| **A · Recém-chegado** | biblioteca concluída, camp e biblioteca só com evidência, observatório não começado, sem skills | C C C C C C C C C |
| **B · Demo *Mid-journey*** | Probability e Calculus Bronze (o demo já tem); camp `loop` notYet e `framing` strong; biblioteca `numpy` notYet e `math-reading` meets; observatório com evidência e sem checks | **S S F R R F R F C** |
| **C · Antes do observatório** | como A, com camp `framing` strong | C C F C C **C C** F C |
| **D · Observatório forte** | B, mais observatório `loss-gradients` strong e camp `loop` strong | S S F F R F F F C |
| **E · Aquecimento 5/5** | A, com o aquecimento todo certo | **S S** C C C C C C C |

- **Perfil B:** a U6 vai a *go further* porque a primeira fonte de `derivatives` é a skill Calculus Bronze, que o demo já tem (a mesma lição da Etapa 2 do observatório).
- **Perfil C:** U6 e U7 ficam *core* sem nenhum sinal do observatório. É o caso "cottage antes do observatório", e o texto das unidades traz o cálculo mínimo.

No perfil B aparecem os quatro tipos de advice (skim, core, reinforce, go further), como a biblioteca e o observatório já mostram no demo.

### 7.2 Aquecimento (só na visita, `level: 'bronze'`)

*Five quick questions, on paper, before you open a book. Check each answer honestly. If all five are right, the first two units are yours to skim today.*

| Pergunta | Resposta |
| --- | --- |
| *Readings 2, 3, 3, 4 and 13: what are the mean and the median?* | *Mean 5, median 3 — the 13 pulls the mean, not the median.* |
| *Two fair coins: what is the chance of at least one head?* | *1 − P(no heads) = 1 − 1/4 = 3/4.* |
| *30% of emails are spam. A filter flags 80% of spam and 10% of the rest. Of 100 emails, how many are flagged, and how many of those are spam?* | *24 spam + 7 others = 31 flagged; 24 / 31 ≈ 77% are spam.* |
| *What is the expected value of a fair die?* | *(1 + 2 + … + 6) / 6 = 3.5.* |
| *A label is 1 with probability 0.2. What are its mean and its variance?* | *Mean 0.2, variance 0.2 · 0.8 = 0.16.* |

Vale Bronze, então só U1 e U2 (`skimWith: probability bronze`) podem ser puladas. Nenhuma unidade pede Silver: U6 e U7 nunca são puladas pelo aquecimento nem pela skill Bronze.

### 7.3 Onde a adaptação aparece

- **Cartógrafo:** *What earlier places tell me*, a rota com os advices e motivos, e o aquecimento.
- **Drafting Desk:** `lessonPrompt` com contexto, byte a byte igual ao de hoje quando não há sinal.
- **Survey Ledger:** linhas *Reinforce* e *Go further* das unidades de cada passo.
- **Fireside Chair:** `englishPrompt` com o contexto da U9.

---

## 8. Integração com skills e progressão

- **XP:** 50, como hoje (20 + 10 + 20). Nenhum número muda em `balance.ts`.
- **Status:** concluído com `guidedExercise`; mastery com `activeReview` + `englishPractice`. Inalterado.
- **Desbloqueios:** o yard continua exigindo o cottage concluído. Nada novo trava ou destrava.
- **Skills:**
  - `probability` e `listening` continuam com os mesmos lugares e descritores;
  - nenhuma skill nova;
  - por consequência indireta, já existente: Bronze em Probability abre a avaliação de Machine Learning.
- **Boss:** sem mudança. O cottage prepara três critérios do Guardian: *explain* (likelihood), *solve* (Bayes, expectation, variance) e *analyse* (métrica errada para classe rara, a lição do Parcel Map).
- **Save:** formato 4, sem migração. Checks usam o evento `check` existente.
- **Biblioteca, camp e observatório:** nenhuma mudança de conteúdo, arte, IDs ou posições. O cottage só **lê** os checks deles.

### 8.1 O que o cottage entrega aos próximos lugares

| Para | O quê |
| --- | --- |
| `w1-yard` | `likelihood` → regressão logística com BCE; `bayes` → precisão, recall e confusion matrix; `distributions` → train, validação e teste como amostras, e ruído na métrica; MAP → L2 |
| `w1-guardian` | os três critérios acima, sem regra nova |
| `w2-*` | `listen-explain` como sinal de inglês oral |

---

## 9. Recursos e prompts de IA

### 9.1 Recursos principais do nó (4, o limite do schema) — Q3

| # | Recurso | Tipo | Nota (jogo) |
| --- | --- | --- | --- |
| 1 | **Mathematics for Machine Learning**, cap. 6 e 8.3 (existente, `mml`) | book | já tem nota; o texto do passo indica os capítulos |
| 2 | **Stanford CS229 — probability review and lectures** (entrada nova, `cs229Probability`, mesmo endereço oficial do `cs229`) | course | *The probability review notes and the lectures on generalised linear models and maximum likelihood, in English — also this place's listening practice.* |
| 3 | **3Blue1Brown — Bayes' theorem** | video | *Bayes' rule seen as areas and counts: the clearest picture of how evidence updates a belief.* |
| 4 | **Seeing Theory** (Brown University) | course | *Interactive visual chapters on probability, distributions, the central limit theorem and inference.* |

As URLs de 3 e 4 são verificadas na Etapa 2. Sem endereço oficial confirmado, o recurso entra sem `url`, como pendente, nunca com link chutado (regra do `ResourceSchema`).

As referências de widget (D2L Probability e Google MLCC Classification) ficam no kit, fora dos 4, como no observatório.

**Por que uma entrada própria para o CS229:**
- O `cs229` global está no cottage, no yard, no stones e no guardian.
- O `kind` e a `note` só aparecem no cartão de recurso dos interiores (`ResourceCard`); o painel do mapa mostra só o título. Hoje, portanto, nenhum interior mostraria a diferença.
- Mas a nota proposta é do cottage ("this place's listening practice", revisão de probabilidade). Ficaria errada no yard e no guardian quando eles ganharem interior.
- Uma entrada `cs229Probability` com o mesmo endereço oficial preserva os outros lugares e dá ao cottage a nota certa.
- O `cs229` do cottage atual é **substituído** por ela; o limite de 4 continua.

### 9.2 Prompts

O que já existe e serve sem mudança:
- **Drafting Desk → `lessonPrompt`:** os três assistentes, com `LESSON_MODE` do passo, `TEACHING_RULES`, o estilo de cada assistente e o contexto adaptado.
- **Fireside Chair → `englishPrompt(node, world, context)`:** o coach de fala com a U9 no contexto. O seletor já existe.

Três prompts novos e pequenos, nos widgets, como o `sorterPrompt` e o `derivativesPrompt`. Cada um vem com o assistente que melhor serve à tarefa **pré-selecionado** no seletor do próprio widget, com uma linha dizendo por quê. Os três funcionam em qualquer assistente. `assistants.ts` e os painéis compartilhados não mudam (Q5).

**`bayesDrillPrompt()` · Parcel Map · ChatGPT — tutor, exercícios e avaliação**
```
You are my probability tutor for Machine Learning.
<LEARNER.profile>

Give me 8 conditional-probability problems, one at a time, from easy to hard:
two dice and cards first, then base-rate problems from ML (fraud flags, spam
filters, a medical screening model, a rare defect on a production line), and
finally one with two pieces of evidence that are independent given the true
class (state each clue's sensitivity and false-positive rate).

For each: ask me to estimate first, in one sentence, before calculating. Then
make me solve it twice — with Bayes' rule and with counts out of 1,000 — and
check that both agree. Correct me and name the trap I fell into (confusing
P(A|B) with P(B|A), ignoring the base rate, assuming independence). Keep a
score, and at the end tell me which trap I fall into most.

Start with the first problem.
```

**`likelihoodLabPrompt()` · Tally Board, *Likelihood* · Claude — implementação e experimentos**
```
You are my pair programmer for a small statistics experiment in Python with NumPy
and Matplotlib. I write the code; you review it, point out bugs, and suggest
the next step. Build any plot I ask for as a small interactive visualisation
if you can.
<LEARNER.profile>

The experiment, in four parts:
1. Draw 11 readings from X ~ Normal(mu = 42, sigma = 0.2) — standard deviation
   0.2, variance 0.04; in NumPy, rng.normal(loc=42, scale=0.2), where scale is
   the standard deviation — with a fixed seed. Compute the mean, the median and
   both standard deviations (divide by n and by n − 1), and say which one is
   the maximum-likelihood estimate and why it is biased.
2. Plot the Gaussian log-likelihood ℓ(μ) on a grid of μ with σ fixed, find its
   maximum numerically, and confirm it equals the sample mean.
3. Add one outlier (48.0) and show how the peak moves; then fit the median
   instead and compare.
4. Fit a line to x = [10, 20, 30, 40, 50, 60], y = [36, 49, 66, 79, 96, 109] by
   maximising the Gaussian likelihood (or minimising its negative) with
   gradient descent, and check it matches least squares (w ≈ 1.483, b ≈ 20.6).

Ask me to predict each result before I run it. Do not write the whole solution
for me. Start with part 1.
```

**`claimsPrompt()` · Tally Board, *Samples* · Gemini — pesquisa, materiais e aprofundamento**
```
You are my research assistant for statistical thinking in Machine Learning.
<LEARNER.profile>

1. Find two or three recent, real claims that one model or method beats another
   (a paper, a model card or an engineering blog). Give me the links and say
   which sources are primary.
2. For each, extract: the test set size, the metric, the reported gap, whether
   the spread across runs or seeds is given, whether both models were tested on
   the same examples (a paired comparison), and how the test data was sampled.
3. Help me judge each claim: estimate the standard error of the metric where you
   can; for a paired comparison, ask whether the disagreements are reported.
   Never conclude that two models are equal just because a gap is small or two
   intervals overlap. Say what would make the conclusion stronger.
4. Suggest one short reading (a chapter or an article) on uncertainty in model
   evaluation, at my level.

Use a small table for step 2. Do not judge the claims for me before I try.
Start with step 1.
```

---

## 10. Critérios de aceitação e testes

### 10.1 Critérios de aceitação

1. O cottage pode ser visitado a partir do mapa, pelo mesmo "Enter …" dos outros lugares, quando está aberto.
2. O palco tem 8 pontos (1 mentor, 2 exploráveis, resources, lesson, practice, english e archive), 1 NPC e rota sem o mentor. Todos passam nos testes de alcance, folga, bolsão e rota.
3. O nó mantém id, tipo, pré-requisitos, atividades, XP (50) e semanas. Só mudam os textos do §3.3, os 6 checks e os 4 recursos. O `cs229` global e os outros lugares ficam idênticos.
4. O kit tem 6 pré-requisitos com fontes existentes (`unknownSources` vazio), 9 unidades e aquecimento `level: 'bronze'`.
5. Os perfis A–E do §7.1 produzem exatamente as rotas da tabela, e o lugar funciona antes e depois do observatório.
6. `stats.ts` reproduz todos os números do §6.6 nos testes, e os widgets mostram os mesmos números.
7. Cada check diz qual parte da evidência avalia, e o passo pede essas partes rotuladas (§5.2). Sem campo novo no schema, no journal ou no save.
8. A U8 compara os modelos pela tabela pareada e nunca conclui igualdade. A segunda pista mostra sensibilidade, falso-positivo e independência condicional.
9. A notação Normal(μ = …, σ = …) é a única usada, com σ como desvio-padrão.
10. O Tally Board e o Parcel Map funcionam no desktop e em 375 × 812, com teclado, clique e toque. O estado só dura a visita.
11. Os três prompts novos trazem o assistente recomendado pré-selecionado e funcionam nos três assistentes.
12. A arte é original e segue o §4.1. Primeiro é mostrada em preview (PNG em `docs/proposals/`) e só é integrada depois da aprovação. A chuva e a lareira param com movimento reduzido.
13. Save formato 4 sem migração. Biblioteca, camp e observatório sem mudanças. Nenhum sistema paralelo de XP, progresso ou persistência.

### 10.2 Testes

- **`interiors.test.ts`:**
  - o cottage tem 8 pontos dos tipos certos, widgets `tallyBoard` e `parcelMap`, NPC `cartographer` e rota;
  - os testes genéricos (alcance, folga, bolsões, ida e volta, móveis sobre chão) passam a incluir o cottage.
- **`studyKits.test.ts`:**
  - o kit do cottage é válido, os `skimWith` estão todos em `probability`, e o `warmup.level` é Bronze;
  - os dados do Tally Board e do Parcel Map batem com o schema.
- **`checks.test.ts`:**
  - os 6 checks estão nas atividades certas;
  - os quatro checks do `guidedExercise` citam "Part 1" a "Part 4", e o `task` do passo contém as quatro partes rotuladas;
  - `markCheck` é recusado antes da evidência e aceito depois, sem XP.
- **`readiness.test.ts`:** os perfis A–E, incluindo "antes do observatório", sem nenhum sinal de lá.
- **`stats.test.ts` (novo):**
  - média, mediana, variâncias e DPs das leituras, com e sem a leitura errada (§6.6);
  - **determinismo:** a mesma semente dá a mesma sequência; as 200 médias do primeiro *Draw* do widget, com a semente do kit, são fixadas como valores exatos;
  - **estatística:** com 2.000 amostras e semente fixa, o DP das médias fica a menos de 5% de σ/√n para n = 1, 4, 16 e 64, e a média das médias a menos de 3·σ/√(nN) de 42;
  - `normal(μ, σ)` recebe o desvio-padrão (um teste falha se alguém passar σ²);
  - ℓ(μ) com máximo na média, σ̂² = 0,02727, e o pico indo para 42,5 com a leitura errada;
  - a reta do camp por máxima verossimilhança é igual à de mínimos quadrados (1,48286; 20,6; σ̂² = 0,9143);
  - −log L de Bernoulli dividido por n é igual à BCE nos mesmos p e y;
  - Bayes por contagem e por fórmula (18/67), o base rate de 50% (0,05263), a curva (0,0177; 0,8182; 0,9474);
  - **segunda pista** com sensibilidade 0,9, falso-positivo 0,05 e independência condicional: **0,868633** (= 324/373), pela fórmula e pelas chances;
  - SE de uma accuracy (0,0252); comparação pareada com b = 8, c = 14 (d̄ = 0,03, SE 0,0234, z ≈ 1,28); com ×10 exemplos, z ≈ 4,05.
- **`prompts.test.ts`:**
  - os 3 prompts novos;
  - o `lessonPrompt` e o `englishPrompt` do cottage com e sem contexto (sem contexto, byte a byte iguais ao de hoje).
- **`visit.test.ts`:** as fatias `tally` e `parcels`.
- **`viewModel.test.ts`:** o cottage tem interior; continua recusado enquanto está trancado.
- **Navegador**, a cada etapa, como no observatório:
  - desktop e 375 × 812, com o demo *Mid-journey*;
  - depois restaurar o progresso real ("Your progress (saved)").

---

## 11. Mudanças técnicas necessárias

| Arquivo | Mudança |
| --- | --- |
| `content/interiors.ts` | `COTTAGE`; `WIDGETS += 'tallyBoard', 'parcelMap'` |
| `content/journey.ts` | textos do nó (§3.3), 6 checks, 4 recursos (`cs229Probability`, `threeB1bBayes` e `seeingTheory` novos; o `cs229` global não muda) |
| `content/studyKits.ts` | kit `COTTAGE`: pré-requisitos, unidades, aquecimento, `tally` e `parcels` (schemas novos, opcionais) |
| `domain/stats.ts` (novo) | descritivas, PRNG com semente, Gaussiana, médias de amostras, log-likelihood, MLE, Bayes (contagens e fórmula), atualização, SE |
| `app/interior/TallyBoard.tsx`, `ParcelMap.tsx` (novos) | os dois painéis |
| `app/interior/visit.ts`, `Interior.tsx` | fatias `tally` e `parcels`, e a ligação dos dois widgets |
| `domain/prompts.ts` | `bayesDrillPrompt`, `likelihoodLabPrompt`, `claimsPrompt` |
| `app/app.css` | estilos dos dois widgets |
| `art/v2/interiors/cottage.ts` (novo), `index.ts` | blockout, depois a arte final, e os quadros do Cartógrafo |
| `app/demo.ts` (Q9, opcional) | marcar `w1-observatory/loss-gradients: strong` no demo, para que a U7 mostre o motivo vindo do observatório. Não altera nenhum outro lugar |
| docs | ADR 0018 (novo), adendo ao ADR 0016, README, esta proposta |

**Sem mudança:** `schema.ts` (nem campo novo nos checks), `journal.ts`, o save, `Checks.tsx`, `Panel.tsx`, `assistants.ts`, `readiness.ts` e os outros lugares.

---

## 12. Plano de implementação em etapas

Toda etapa termina com:
- testes automatizados, `tsc -b` e `vite build`;
- verificação real no navegador, em desktop e em 375 × 812, com o demo *Mid-journey* e depois o progresso real restaurado (opção *real*);
- ADR, README e esta proposta atualizados;
- um relatório com os arquivos alterados e os resultados;
- **pausa para a sua aprovação explícita** antes da etapa seguinte.

1. **Palco e blockout.** ✅ concluída em 2026-12-04 (ADR 0018).
   - Interior em cores chapadas e jogável: entrada pelo mapa, spawn, saída, sólidos.
   - Os 8 pontos com alcance conferido pelo `canStand`, `route` e `pointInReach` reais, e a rota com "!".
   - Os 6 pontos compartilhados funcionando. Os dois exploráveis abrem um painel "em construção".
   - O Cartógrafo com as falas, ainda sem sprite final.
   - **Você valida:** navegação (teclado, clique, toque), câmera, escala e a disposição dos pontos.
2. **Checks, kit e adaptação.** ✅ concluída em 2026-12-04 (ADR 0018). Q9 adotada: o demo marca `loss-gradients` do observatório como *strong*.
   - Textos do nó (§3.3), 6 checks, 4 recursos com URLs verificadas.
   - Kit com pré-requisitos, unidades e aquecimento.
   - Testes dos perfis A–E, incluindo "antes do observatório". Demo (Q9).
   - **Você valida:** rota, advices, prompts adaptados e checks, no demo.
3. **Widgets.** ✅ concluída em 2026-12-04 (ADR 0018). Semente do kit: 22. Referências dos widgets verificadas: D2L *Probability and Statistics* e Google *Classification: accuracy, recall, precision*.
   - Primeiro `domain/stats.ts` com os testes numéricos.
   - Depois Tally Board (3 estações) e Parcel Map (2 estações), com os 3 prompts.
   - **Você valida:** os números na tela batem com os testes, e o visual dos widgets, ainda sobre o blockout.
4. **Arte definitiva e fechamento.** ✅ concluída em 2026-12-04 (ADR 0018). Prévias aprovadas: [sala](w1-cottage-art.png), [Cartógrafo](w1-cottage-cartographer.png) e o [blockout](w1-cottage-blockout.png) para comparar.
   - **Primeiro o preview:** a sala na chuva, a lareira e o sprite do Cartógrafo, como PNG em `docs/proposals/`. Só integra depois da sua aprovação.
   - Depois: integração, remoção do blockout, revisão das etapas 1–3, ADR 0018, adendo ao ADR 0016, README e proposta marcada como implementada.

### Decisões

| # | Decisão | Proposta |
| --- | --- | --- |
| Q1 | Dois widgets: **Tally Board** (Readings, Samples, Likelihood) e **Parcel Map** (Count, Update) | Recomendo dois. Com um só, Bayes ou distribuições ficariam sem experiência visual |
| Q2 | Os ajustes de texto do nó no §3.3, incluindo o `summary` com o Cartógrafo | Recomendo. Hoje o resumo fala de um "old scholar", que é o NPC da biblioteca |
| Q3 | Os 4 recursos do §9.1, com o CS229 como entrada própria do cottage | Recomendo. O `cs229` global e os outros lugares ficam intocados (revisão 2) |
| Q4 | Seis checks, com partes rotuladas na evidência (§5.2) | Recomendo. Distingue os quatro checks do `guidedExercise` sem mudar schema, journal ou save |
| Q5 | Assistente recomendado pré-selecionado em cada prompt novo, só dentro do widget | Recomendo. Atende ChatGPT, Gemini e Claude por função sem mudar `assistants.ts` nem os painéis |
| Q6 | A ordem livre (antes ou depois do observatório) resolvida por texto das unidades, sem regra nova | Recomendo. Uma regra sensível à ordem seria um caso especial no `readiness.ts` |
| Q7 | O `englishPractice` passa a "ouvir e depois contar": listening e 2 minutos sem roteiro | Recomendo. Mantém a skill Listening e o XP, e cumpre a fala sem roteiro |
| Q8 | Nomes: interior *The Cartographer's Cottage* (do rótulo do mapa), NPC *The Cartographer* | Recomendo |
| Q9 | Marcar `loss-gradients` do observatório no demo | Opcional; aparece em "What I have already shown" no prompt. O perfil B já mostra os quatro advices; isso só deixa visível um motivo vindo do observatório. Não muda nenhum outro lugar |
