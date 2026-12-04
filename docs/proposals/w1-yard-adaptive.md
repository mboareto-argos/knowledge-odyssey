# Proposta — The Practice Pavilion: `w1-yard` · Models from Scratch

Status: **revisão 2 aprovada** (opção A de evidência em partes; datasets padrão Concrete + Breast Cancer Wisconsin) · ✅ implementada: Etapas 1–4 · prévias: [sala](w1-yard-art.png), [Yard Master](w1-yard-master.png), [blockout](w1-yard-blockout.png) · 2026-12-04 · [ADR 0020](../adr/0020-yard-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0016 (checks e adaptação), ADR 0017 (observatório), ADR 0018 (cottage), ADR 0019 (HUD dos interiores), [proposta do cottage](w1-cottage-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

### Revisão 2 — o que mudou

| # | Mudança | Motivo |
| --- | --- | --- |
| 1 | Evidência em partes (formulário por parte + regra para checks com `part`) | Hoje uma evidência genérica libera todos os checks (§9.1) |
| 2 | O painel de inglês aceita `englishPresentation` | Ele só reconhecia `englishPractice`: a Speaker's Stand diria "This place has no English step" |
| 3 | Ordem das fontes de prontidão: check → skill → evidência | Uma skill primeiro esconderia um "Not yet" |
| 4 | `skimWith` é skill; strong em todos os `needs` dá "Go further" | A revisão 1 descrevia o `readiness.ts` errado |
| 5 | Pré-requisito `bayes`; o Threshold Gate se apoia no Parcel Map | O cottage já ensina precision × recall pela taxa-base |
| 6 | O critério do boss é `analyse` | É o id real na rubrica |
| 7 | XP total: **60** (30 + 30) | Valor real de `balance.ts` |
| 8 | Curve Bench em 3 fases, baú selado, segundo baú, val/test dentro da faixa do treino, grau ≤ 10 | O protótipo mostrou erro de 13 000 no grau 12 quando a validação extrapola |
| 9 | Critérios de dataset, par padrão com licença verificada, fatia `datasets` no kit | Recursos têm máximo 4 |
| 10 | "Ready for the Guardian?" com 5 estados por check | Separar "gravado, não marcado" de "meets" |

---

## 1. Diagnóstico

- **Nó** (`journey.ts`): `challenge`, 2 semanas. Requer `w1-observatory` e `w1-cottage` (via `extra`); como os dois exigem a biblioteca, as três salas estão concluídas quando o yard abre. `w1-guardian` requer o yard.
- **Atividades** (fixas por tipo): `practicalChallenge` obrigatória (30 XP), `englishPresentation` de mastery (30 XP). Um passo "Project 1 — ML from scratch" com três partes (linear, logística, polinomial + L2) e um relatório; apresentação de 5 minutos.
- **Sem** checks, kit, interior e widgets. `studyKits.test.ts` lista o yard entre os lugares sem kit.
- **Recursos:** `R.cs229`, `R.mml`.
- **Skills:** `machine-learning` e `presentations` citam o yard; base linear-algebra (biblioteca), calculus (observatório), probability (cottage).
- **Mapa:** a arte `practiceYard` é um pavilhão com postes, quadro-negro e bancada; o rótulo é *Practice Pavilion*.
- **Boss:** a rubrica tem explain, solve, implement, analyse, justify. `implement`, `analyse` e `justify` dependem do yard.
- **Evidência e checks** (`domain/journal.ts`): uma evidência por atividade, gravada uma vez e imutável; um check só exige que a atividade tenha evidência; meets/strong são autoavaliados; não existe validação por check. Uma evidência genérica libera todos os checks da atividade.
- **Painéis:** o ponto `english` e o `englishPrompt` só reconhecem `englishPractice`; a prática só esconde `englishPractice`.

## 2. Objetivos e escopo

Implementar regressão linear e logística à mão (NumPy), com GD próprio; avaliar com honestidade (split, métricas certas, teste aberto uma vez); mostrar under/overfitting e escolher pela validação; defender o modelo em inglês.

**Dentro:** interior, NPC, 8 pontos, 2 widgets, kit (8 pré-requisitos, 10 unidades, aquecimento), 6 checks com evidência em partes, recursos, datasets, prompts, a lista "Ready for the Guardian?".
**Fora:** XP, skills, pré-requisitos dos nós, requisitos do boss, formato do save (continua 4), interiores concluídos, deep learning, estatística inferencial, treino de modelos no jogo.

## 3. Unidades e pré-requisitos

### 3.1 Pré-requisitos (fontes em ordem; a primeira que existe é o sinal)

| id | Fontes |
| --- | --- |
| `matrix-form` | check library/numpy → skill linear-algebra@silver → ev library/independentExercise |
| `loss-gradients` | check observatory/loss-gradients → ev observatory/guidedExercise |
| `descent` | check observatory/descent → skill calculus@silver → ev observatory/independentExercise |
| `likelihood` | check cottage/likelihood → skill probability@silver → ev cottage/guidedExercise |
| `describe` | check cottage/describe → ev cottage/guidedExercise |
| `bayes` | check cottage/bayes → ev cottage/guidedExercise |
| `framing` | check camp/framing → ev camp/activeReview |
| `english` | check observatory/speaking → check cottage/listen-explain → check library/math-reading → ev englishPractice (observatório, cottage, biblioteca) |

Como as três salas estão concluídas, o fallback de evidência (vale "meets") quase sempre existe; por isso o check vem primeiro.

### 3.2 Unidades

| # | id | Título | step | needs | Notas |
| --- | --- | --- | --- | --- | --- |
| 1 | `forward` | The model and its forward pass | practicalChallenge | matrix-form | intro; skimWith linear-algebra@silver |
| 2 | `mse-by-hand` | MSE and its gradient, checked by hand | practicalChallenge | loss-gradients | skimWith calculus@silver |
| 3 | `own-descent` | Your own descent loop: scaling, rate, stopping | practicalChallenge | descent | |
| 4 | `reading-weights` | Reading the parameters | practicalChallenge | matrix-form | |
| 5 | `sigmoid-decision` | Scores to probabilities: sigmoid and the decision | practicalChallenge | likelihood | |
| 6 | `bce-from-scratch` | BCE from the likelihood, and its gradient | practicalChallenge | likelihood, loss-gradients | |
| 7 | `sealed-chest` | Train, validation, test: the sealed chest | practicalChallenge | framing | |
| 8 | `honest-metrics` | Metrics that tell the truth | practicalChallenge | describe, bayes | reinforce → Parcel Map do cottage |
| 9 | `complexity` | Complexity vs generalisation, and an L2 brake | practicalChallenge | descent | stretch: k-fold |
| 10 | `defend-it` | Defend your model in English | englishPresentation | english | |

Aquecimento: 5 questões, nível **silver** (um aquecimento certo sugere pular as unidades 1 e 2).

## 4. Projeto e entregáveis

O passo `practicalChallenge` pede cinco **partes rotuladas**, gravadas num formulário com um campo por parte (§9.1):

| Parte | Entregável | Evidência |
| --- | --- | --- |
| 1 · Linear regression | Regressão linear em dataset real, só NumPy | Repo + curva de loss, gradiente conferido, MSE e R² de validação contra o baseline da média |
| 2 · Logistic regression | Classificador binário com sigmoid, BCE e GD próprios | Accuracy, precision, recall, matriz de confusão, limiar escolhido e por quê |
| 3 · Evaluation protocol | Protocolo honesto | Como foi o split, o que foi ajustado só no treino, quando o teste foi aberto, um risco de leakage evitado |
| 4 · Complexity and regularisation | Grau polinomial + L2 | Gráfico treino × validação, grau e λ escolhidos pela validação, score final de teste |
| 5 · Report | Relatório (README) | Escolha justificada com números de validação, limitações |

Bibliotecas: NumPy para o modelo; matplotlib e pandas só para gráficos e carga. Conferências permitidas: `np.linalg.lstsq` e diferenças finitas. Nada de scikit-learn no modelo.

### 4.1 Datasets

Critérios (checklist no relatório): (1) licença aberta declarada na fonte (CC BY 4.0 ou CC0), com citação e DOI; (2) 300–20 000 linhas, 4–30 features numéricas; (3) target documentado (contínuo na Parte 1, binário na Parte 2); (4) sem faltantes, ou tratamento documentado e ajustado só no treino; (5) baseline possível (média / classe majoritária); (6) sem leakage óbvio — sem IDs, colunas posteriores ao resultado ou duplicatas entre splits; datas pedem split temporal ou justificativa; (7) o GD em NumPy converge em segundos com features padronizadas.

Um **par padrão**, com escolha livre que cumpra a checklist. Páginas da UCI conferidas em 2026-12-04; todas declaram *Creative Commons Attribution 4.0 International (CC BY 4.0)* e *Has Missing Values? No*:

| Papel | Dataset | Linhas × features | Target | DOI | Notas |
| --- | --- | --- | --- | --- | --- |
| **Padrão, Partes 1 e 4** | Concrete Compressive Strength (Yeh, 1998) | 1030 × 8 | resistência (MPa) | 10.24432/C5PK67 | Parte 4: `Age` → resistência como feature única (confirmar a curva com um gráfico na etapa 2) |
| **Padrão, Parte 2** | Breast Cancer Wisconsin (Diagnostic) (Wolberg et al., 1993) | 569 × 30 | Diagnosis M/B | 10.24432/C5DW2B | Remover a coluna ID; o custo de um falso negativo motiva o limiar; exercício didático, não clínico |
| Alternativa, regressão | Real Estate Valuation (Yeh, 2018) | 414 × 6 | preço por área | 10.24432/C5J30W | Tem data de transação: justificar o split |
| Alternativa, classificação | Banknote Authentication (Lohweg, 2012) | 1372 × 4 | class | 10.24432/C55P57 | |
| Alternativa, ambos | Wine Quality (Cortez et al., 2009) | 4898 (contagem da página) × 11 | quality 0–10 | 10.24432/C56S3T | A classe binária vem de um corte, que deve ser justificado |

As proporções de classes não aparecem nas páginas; o jogador as mede ao carregar. Os datasets ficam numa fatia `datasets` do kit, mostrada no Tool Rack (nome, licença, DOI, link, nota de leakage).

## 5. Conceito visual e narrativa

**The Practice Pavilion**: pavilhão de madeira aberto num pátio de treino, à luz do dia, chão de terra batida e cercas — o primeiro interior sem teto fechado, continuando a arte do mapa (postes, quadro-negro, bancada). Biblioteca = estantes; observatório = cúpula noturna; cottage = lareira e chuva; pavilhão = oficina ao ar livre.

A metáfora é o split em três áreas: **Training Ground** (postes e giz: ajustar), **Sparring Ring** (cercado: escolher, validação) e **The Sealed Chest** (baú lacrado com fita de cera, guardado pelo NPC: o teste, aberto uma vez). Aqui não se aprende nada novo do zero: **constrói-se**. O Yard Master pede provas.

## 6. Layout, dimensões e pontos

352 × 208 art pixels (a largura do observatório, a altura do cottage). A 812 × 375 no modo só-sala cabe a largura toda a 2×. Quadro-negro ao norte, portão ao sul.

```
 ┌──────────────────────────────────────────────────────────┐
 │ [Tool Rack]   ════ CHALKBOARD (Yard Notes) ════  [Ribbon │
 │  resources                                         Post] │
 │  ┌ Training Ground ┐     (Yard Master)     ┌ Sparring ─┐ │
 │  │ [Curve Bench] ◆ │     [Sealed Chest]    │[Threshold │ │
 │  └─────────────────┘                       │ Gate] ◆   │ │
 │ [Planning Table]     [Build Bench]       [Speaker's      │
 │  lesson               practice            Stand] english │
 │                    ▓▓ gate / doormat ▓▓                  │
 └──────────────────────────────────────────────────────────┘
```

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `yard-master` | mentor | The Yard Master | |
| `tool-rack` | resources | Tool Rack | |
| `planning-table` | lesson | Planning Table | |
| `build-bench` | practice | Build Bench | |
| `speakers-stand` | english | Speaker's Stand | |
| `ribbon-post` | archive | Ribbon Post | |
| `curve-bench` | explorable | Curve Bench | `curveBench` |
| `threshold-gate` | explorable | Threshold Gate | `thresholdGate` |

As coordenadas finais estão em `interiors.ts` (ADR 0020). O Sealed Chest é decoração.

## 7. NPC: The Yard Master

Treinador e revisor: não ensina, cobra e confere. Painel padrão de mentor (passos, rota adaptada, aquecimento), o estado de cada parte e a lista "Ready for the Guardian?". Falas: *"Fit on the training ground. Choose in the ring. Open the chest once."*, *"A number without a baseline is a rumour."* 18 × 28, avental de couro, apito, giz atrás da orelha; 4 poses na arte final.

## 8. Widgets

### 8.1 Curve Bench (overfitting)

Três fases: **Fit** (grau 1–10, só o erro de treino); **Choose** (curva de validação por grau, depois λ ∈ {0; 0,001; 0,01; 0,1}, medidor ‖w‖, "Commit" fixa grau e λ); **Final test** ("Break the seal" revela o erro de teste da escolha fixada, uma vez).

Para não ensinar que se pode consultar o teste: o número fica preso à escolha fixada e nunca é recalculado; os sliders seguem para explorar com a faixa *"This is no longer a test — your test score was spent on degree 5, λ = 0.001"*; não há reabrir; outra escolha só com **"Ask for a fresh chest"** (segundo teste, *"In a real project you rarely get fresh data"*); e o Yard Master mostra **"What if you had tuned on the chest?"** — o grau que minimiza o baú A, com seus scores no A e num B nunca visto, para mostrar o otimismo. O estado não é salvo: voltar à sala lacra o baú de novo, apresentado como *"Each visit is a new study. In your project, the test set is opened once — and your report says when."*

Dados: coeficientes **pré-calculados** por um gerador offline (forma fechada, §11), guardados como dados; o widget só avalia polinômios. x de validação e teste dentro da faixa do treino (que inclui as pontas); eixo de erro cortado com "off the chart".

Testes (propriedades, não números): (1) com λ = 0, o erro de treino não sobe com o grau; (2) o mínimo de validação (λ = 0) é num grau intermediário e o grau 10 tem ≥ 5× esse mínimo; (3) no grau 10, algum λ > 0 reduz a validação; (4) a seleção só recebe treino e validação; (5) o baú A é otimista para o grau que ele mesmo escolhe; (6) os coeficientes reproduzem o gerador (1e-9); (7) todo x de val/teste está na faixa do treino.

### 8.2 Threshold Gate (métricas)

40 exemplos fixos (20 + 20) com a probabilidade de um modelo; positivo se p ≥ t. Mostra a matriz de confusão, accuracy, precision ("—" se TP + FP = 0), recall e o custo total FP·c_FP + FN·c_FN, com custo igual ou FN = 5 × FP. Modo **imbalanced**: 38 negativos e 2 positivos, com a linha **"Always say no"**. Só contagem.

Divisão com o cottage: o Parcel Map mostra que, com recall e FPR fixos, a precision depende da taxa-base; o Threshold Gate mostra que o limiar move recall e FPR, e o custo decide onde parar.

## 9. Checks, evidências e mastery

### 9.1 Evidência em partes (opção A)

1. Checks ganham o campo opcional de conteúdo `part`; só os 5 do yard o usam.
2. Quando os checks de uma atividade têm `part`, o formulário de gravação tem um campo por parte (≥ 30 caracteres cada) e grava **uma** string com cabeçalhos fixos (`## Part 1 — Linear regression`, …). Botão "Copy template" para o README.
3. `evidenceParts(text, parts)` (pura) faz o parsing. **Regra nova em `check()`**: um check com `part` só pode ser marcado se a parte existir na evidência com ≥ 30 caracteres. Segura no replay: hoje não há checks no yard.
4. Evidência antiga sem nenhum cabeçalho: marcação como hoje, com o aviso *"Your evidence predates the parts"*.
5. O painel mostra o trecho da parte ao lado de cada check.
6. Save inalterado (formato 4): a evidência continua uma string. 30 XP uma vez; marcar dá 0 XP.

Alternativa não escolhida (B): nota de evidência no evento `check` — mudaria o save (o correto seria o formato 5) e a ADR 0016.

### 9.2 Checks

| id | activity | part | meets | strong |
| --- | --- | --- | --- | --- |
| `linear` | practicalChallenge | Part 1 — Linear regression | Forward, MSE e gradiente em NumPy; a loss cai; MSE e R² de validação contra o baseline da média | + gradiente conferido por diferenças finitas (erro relativo < 1e-4) e pesos comparados com `lstsq` |
| `logistic` | practicalChallenge | Part 2 — Logistic regression | Sigmoid, BCE e gradiente próprios; matriz de confusão, accuracy, precision e recall na validação | + sigmoid/BCE estáveis e limiar escolhido na validação pelo custo dos erros |
| `evaluation` | practicalChallenge | Part 3 — Evaluation protocol | Split antes de tudo com semente registrada; μ e σ só do treino; teste aberto uma vez, com data | + um risco de leakage nomeado e evitado; métrica escolhida considerando o desbalanceamento |
| `complexity` | practicalChallenge | Part 4 — Complexity and regularisation | Gráfico treino × validação por grau; grau escolhido pela validação | + grade de λ com b não penalizado, escolha justificada, efeito em ‖w‖ |
| `report` | practicalChallenge | Part 5 — Report | Escolha justificada com números de validação; teste reportado uma vez | + limitações e o que mudaria a decisão |
| `presentation` | englishPresentation | — | 5 minutos em inglês: problema, modelo, validação, escolha | + responde sem notas a 2 perguntas difíceis do prompt do mentor |

Meets/strong continuam autoavaliados: o sistema garante a **presença** de cada parte, não a qualidade. A Planning Table oferece um prompt "review my Part N against Meets/Strong".

Mastery (ADR 0007) não muda: `machine-learning` (S *build and evaluate… from scratch, choosing models by validation*; G *spot flawed evaluations, defend model and metric choices*) e `presentations` (B *a prepared 5-minute technical presentation in English*).

## 10. Skills e progressão

Nada muda em `skills.ts`, `balance.ts` ou nos pré-requisitos. XP: 60 (30 + 30). Checks, widgets, a lista do Guardian e os painéis dão 0 XP. Registrar a mastery de `machine-learning` continua exigindo Bronze nas 3 skills de base (`skillGate`).

## 11. Fórmulas

**Linear** (n de treino, X padronizado): ŷ = Xw + b; J = (1/n)·Σ(ŷᵢ − yᵢ)²; ∇w J = (2/n)·Xᵀ(ŷ − y); ∂J/∂b = (2/n)·Σ(ŷᵢ − yᵢ). Conferência: (J(w + εeⱼ) − J(w − εeⱼ)) / 2ε, ε = 1e-5. R² = 1 − SS_res/SS_tot, SS_tot em torno da média do treino.

**Logística:** p = σ(z), z = Xw + b; σ estável: 1/(1 + e⁻ᶻ) se z ≥ 0, eᶻ/(1 + eᶻ) se z < 0; J = (1/n)·Σ[log(1 + eᶻⁱ) − yᵢzᵢ] (em NumPy `np.logaddexp(0, z) - y*z`); ∇w J = (1/n)·Xᵀ(p − y); ∂J/∂b = (1/n)·Σ(pᵢ − yᵢ).

**L2:** J = (1/n)·‖Xw + b − y‖² + λ‖w‖², ∇w = (2/n)·Xᵀ(ŷ − y) + 2λw; logística: J = BCE + λ‖w‖², ∇w = (1/n)·Xᵀ(p − y) + 2λw. **b não é penalizado.** Padronização com μ e σ **só do treino**; polinômios gerados de x padronizado e padronizados de novo coluna a coluna, com estatísticas do treino. λ ∈ {0, 1e-4, 1e-3, 1e-2, 1e-1, 1}, junto com o grau; vence o menor MSE de validação, empate → maior λ. O teste fica de lado (fora de μ/σ, grau, λ, limiar e critério de parada) e é avaliado uma vez. Forma fechada, só no gerador offline, com X e y centrados no treino: (XcᵀXc + nλI)·w = Xcᵀyc, b = ȳ_treino.

**Métricas:** accuracy = (TP + TN)/N; precision = TP/(TP + FP) (indefinida se 0/0); recall = TP/(TP + FN); custo = c_FP·FP + c_FN·FN; stretch, só com probabilidades calibradas: t* = c_FP/(c_FP + c_FN) (FN = 5 × FP → t* ≈ 0,17).

**Threshold Gate, balanceado** (positivos: 0.95 0.92 0.88 0.85 0.81 0.78 0.74 0.71 0.68 0.64 0.61 0.58 0.55 0.52 0.47 0.43 0.38 0.33 0.27 0.18; negativos: 0.82 0.73 0.66 0.59 0.54 0.49 0.45 0.42 0.39 0.35 0.31 0.28 0.25 0.22 0.19 0.16 0.13 0.10 0.07 0.04):

| t | TP | FP | FN | TN | Acc | Prec | Rec | Custo 1:1 | Custo FN = 5 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0,1 | 20 | 18 | 0 | 2 | 0,550 | 0,526 | 1,00 | 18 | **18** |
| 0,3 | 18 | 11 | 2 | 9 | 0,675 | 0,621 | 0,90 | 13 | 21 |
| 0,5 | 14 | 5 | 6 | 15 | **0,725** | 0,737 | 0,70 | **11** | 35 |
| 0,7 | 8 | 2 | 12 | 18 | 0,650 | 0,800 | 0,40 | 14 | 62 |
| 0,9 | 2 | 0 | 18 | 20 | 0,550 | 1,000 | 0,10 | 18 | 90 |

**Desbalanceado** (positivos 0.81 e 0.44; negativos: os 20 acima mais 0.30 0.26 0.24 0.21 0.17 0.15 0.12 0.11 0.09 0.08 0.06 0.05 0.04 0.03 0.03 0.02 0.02 0.01):

| | TP | FP | FN | TN | Acc | Prec | Rec |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Always say no | 0 | 0 | 2 | 38 | **0,950** | — | **0,00** |
| t = 0,4 | 2 | 8 | 0 | 30 | 0,800 | 0,200 | 1,00 |
| t = 0,5 | 1 | 5 | 1 | 33 | 0,850 | 0,167 | 0,50 |
| t = 0,7 | 1 | 2 | 1 | 36 | 0,925 | 0,333 | 0,50 |

**Curve Bench (protótipo, ilustrativo; os números finais saem do gerador):** λ = 0: grau 1 treino 0,471 / val 0,733; grau 5 treino 0,061 / val **0,230**; grau 10 treino 0,010 / val 8,759. λ = 0,001 no grau 10: val 0,448. Escolher pelo baú A deu grau 7 (A 0,129, B 0,170); pela validação, grau 5 (A 0,140, B 0,200).

## 12. Recursos e prompts

Recursos (4): `R.cs229`, `R.mml`, Google MLCC *Datasets, generalization, and overfitting* (`https://developers.google.com/machine-learning/crash-course/overfitting`) e *Thresholds and the confusion matrix* (`https://developers.google.com/machine-learning/crash-course/classification/thresholding`), conferidos em 2026-12-04. A página de L2 (`…/overfitting/regularization`) é citada no texto da unidade 9.

Prompts: o tutor conduz a derivação e não entrega código pronto; nunca sugere scikit-learn para o modelo; pede conferência numérica; pergunta *"what is your baseline?"* e *"when did you open the test set?"*; "review my Part N against Meets/Strong"; na unidade 10, uma banca em inglês com 2 perguntas difíceis.

## 13. Integração com The Mathematical Guardian

`guardianReadiness(journey, ledger, map)` (pura, em `readiness.ts`) lê o mapa da fatia `guardian` do kit e mostra, no painel do Yard Master, só leitura, cinco estados por check: **Strong**, **Meets**, **Not yet**, **Recorded, not marked**, **No evidence yet**, com o lugar de origem e um resumo por critério. Frase fixa: *"This list adds no requirement and no XP; the Guardian is scored by its own rubric."*

| Critério | Checks lidos |
| --- | --- |
| `explain` | library/transform · observatory/gradient · observatory/descent · cottage/likelihood · yard/complexity · observatory/speaking |
| `solve` (não depende do yard) | library/by-hand · observatory/derivatives · observatory/loss-gradients · cottage/bayes · cottage/distributions |
| `implement` | yard/linear · yard/logistic · yard/evaluation |
| `analyse` | yard/evaluation · cottage/bayes |
| `justify` | yard/report · yard/complexity · yard/presentation |

## 14. Impacto técnico

**Novos:** `src/art/v2/interiors/yard.ts`; domínio e componentes de `curveBench` e `thresholdGate`, com testes; o gerador em `scripts/`; ADR 0020; esta proposta.
**Alterados:** `interiors.ts` (estágio, `WIDGETS`), o registro ROOMS/PEOPLE, os painéis de inglês e `englishPrompt` (lista de atividades de inglês), `journey.ts` (checks com `part`, passo, recursos), `schema.ts` (`part` opcional), `journal.ts` (regra de `part`), o formulário de gravação, `studyKits.ts` (kit, fatias `datasets` e `guardian`), `readiness.ts` (`guardianReadiness`), testes, README, ADR 0016 (adendo).
**Inalterados:** `balance.ts`, `skills.ts`, pré-requisitos, boss, save (formato 4), as salas concluídas.

Auditoria (revisão 2): todos os ids de checks citados existem (camp framing; library by-hand, numpy, transform, math-reading; observatory derivatives, loss-gradients, gradient, descent, speaking; cottage describe, bayes, distributions, likelihood, listen-explain). `independentExercise` existe na biblioteca e no observatório, não no cottage (lá a evidência é `guidedExercise`). `readiness.ts` não tem ids fixos. Os ids da rubrica são explain, solve, implement, analyse, justify.

## 15. Plano em etapas

Cada etapa: tarefa na Central; testes, `tsc -b`, `vite build`; browser em desktop, 375 × 812, 812 × 375 e 667 × 375 com `midJourney`, restaurando `real`; ADR e README; **aprovação**.

1. **Palco, blockout e contrato de inglês** — a sala em blocos, 8 pontos, Yard Master provisório, colisões, `WIDGETS` com os dois nomes (painel "Nothing is laid out here yet." até a etapa 3), a lista de atividades de inglês, esta proposta.
2. **Checks em partes, kit, adaptação e a lista do Guardian** — `part`, `evidenceParts`, formulário, regra em `check()` com fallback; 6 checks; kit; `datasets`; `guardian`; recursos; prompts; adendo à ADR 0016.
3. **Domínio e widgets** — gerador e dados da Curve Bench, `curveBench`, `thresholdGate`.
4. **Arte final** — sala diurna, Yard Master em 4 poses, 2 props animados, PNGs de prévia.

## 16. Riscos e limitações

1. Meets/strong continuam autoavaliados; a opção A garante presença, não qualidade.
2. A evidência é imutável: as 5 partes vão juntas ao fim do projeto; o progresso das 2 semanas fica no repo.
3. O baú lacra a cada visita (estado não salvo), mitigado pelo enquadramento "a new study" e pelo check `evaluation`.
4. A regra em `check()` muda o domínio; é segura no replay porque entra junto com os primeiros checks do yard.
5. Os números da Curve Bench dependem do gerador; os testes conferem propriedades.
6. A curva de `Age` no Concrete precisa ser confirmada; o Breast Cancer é dado médico e o texto diz que é didático.
7. Saves em outros aparelhos não são visíveis; o fallback para evidência sem cabeçalhos cobre o caso.
