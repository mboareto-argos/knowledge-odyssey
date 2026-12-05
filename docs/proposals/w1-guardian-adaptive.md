# Proposta — The Guardian's Gate: `w1-guardian` · The Mathematical Guardian

Status: **aprovada** (D1–D5 como propostas; sem mudar rubrica, XP nem save) · **concluída** (Etapas 1–4) · prévias: [blockout](w1-guardian-blockout.png), [arte](w1-guardian-art.png), [depois da vitória](w1-guardian-art-after.png), [o Guardian](w1-guardian-guardian.png) · 2026-12-04 · [ADR 0022](../adr/0022-guardian-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0016 (checks e adaptação), ADR 0019 (HUD dos interiores), ADR 0020 (yard e "Ready for the Guardian?"), ADR 0021 (pedras), [proposta do yard](w1-yard-adaptive.md), [proposta das pedras](w1-stones-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

A premissa é a mesma das outras seis salas:
- um interior andável;
- um mentor que adapta a rota ao que você já provou;
- 8 pontos de tipos conhecidos e 2 widgets que não gravam nada;
- conteúdo real, dados pré-calculados e arte original;
- entrega em 4 etapas, cada uma aprovada antes da seguinte.

A diferença é o papel: aqui **não se aprende nada novo**. É a sala da **prova**. Revisa-se o mundo pelos cinco critérios da rubrica, e é daqui que se enfrenta o Guardian.

Regras, XP, journal e save do boss **não mudam**.

## 1. Diagnóstico

- **Nó** (`journey.ts`): tipo `boss`, 1 semana.
  - Requer `w1-library` e `w1-observatory` (os dois mains) e `w1-yard` (o challenge).
  - Como o yard exige o cottage (`extra`), quatro salas já estão concluídas quando o Guardian abre. Camp, library, observatory, cottage e yard estão feitos; só as pedras, opcionais, podem faltar.
- **Atividade:** só `bossPassed` (100 XP, uma vez). Não há passos de mastery nem passo de inglês.
  - O passo pede quatro coisas: uma explicação oral de 20 minutos em inglês, uma lista cronometrada de problemas sem consulta, um dataset novo modelado de ponta a ponta e uma avaliação falha para criticar.
- **Rubrica:** cinco critérios (`explain`, `solve`, `implement`, `analyse`, `justify`), cada um avaliado como *Not yet*, *Meets the bar* ou *Strong — could teach it*.
  - O boss cai com todos em "Meets", cada um com evidência (≥ 30 caracteres), e é dominado com todos em "Strong".
  - A barra de vida é a fração de critérios abaixo da barra.
  - Tentativas que falham ficam no histórico.
- **Boss fight** (`BossFight.tsx`): um modal de tela cheia com retrato, barra de vida, conteúdos, objetivos, tentativas e o formulário da rubrica.
  - **No mapa, ativar o Guardian abre o modal direto** (`MapHost.tsx`, `onActivate`).
  - O painel do nó também tem o botão.
- **"Ready for the Guardian?"** já existe no Yard Master (ADR 0020). Ele mostra, para cada critério, o estado dos checks do mundo que falam dele (5 estados, só leitura). O mapa fica em `studyKits.ts` (`guardian`, dentro do kit do yard).
- **Sem** interior, kit, widgets ou checks próprios.
  - Recursos: `R.mml` (com tipo e nota) e `R.cs229` (a entrada global, sem tipo nem nota).
  - O nó não tem `checks`: a rubrica faz esse papel.
- **Arte:** `guardianGate(awake)` no mapa (104 × 96) é uma cabeça de pedra com coroa geométrica, pilares com glifos (π, Σ, ∫, δ, √, ∞), um anel-sigilo na abertura e olhos dourados quando desperto.
- **Recompensa:** a relíquia **Axiom Sigil** (`items.ts`), a chave do World 02.

## 2. Objetivos e escopo

**Dentro:**
- uma sala que prepara cada critério da rubrica num ponto próprio;
- um mentor que lê **todos os checks do mundo** e monta uma rota de revisão: o que está forte se pula, o que está fraco manda de volta à sala e ao widget onde foi ensinado;
- dois widgets de ensaio (*solve* e *analyse*);
- um dataset que o aluno ainda não viu, para *implement*;
- um examinador de IA para *explain* e *justify*;
- o boss fight aberto de dentro da sala.

**Fora:**
- mudar a rubrica, o cálculo da vida, o XP, a regra de "Meets/Strong" com evidência, o journal ou o save (continua 4);
- correção automática da prova: a autoavaliação continua honesta por desenho (ADR 0004);
- conteúdo novo de matemática;
- os bosses dos outros mundos (o desenho deve servir a eles, mas eles não entram).

## 3. Unidades

O kit tem 6 unidades, todas no passo `bossPassed`. Nenhuma ensina conteúdo novo: cada uma é uma **revisão dirigida** de um critério.

| # | Unidade | Critério | `needs` | Adaptação |
| --- | --- | --- | --- | --- |
| 1 | How the Guardian judges (a rubrica, as evidências, o que é "Meets" e "Strong", tentar de novo) | todos | — | intro; pulada depois da primeira tentativa |
| 2 | Say it without notes | explain | transform, gradient, descent, likelihood, complexity | reforço: volta à sala com o check mais fraco |
| 3 | Solve against the clock | solve | by-hand, derivatives, loss-gradients, bayes, distributions | reforço: mesmo critério; `stretch`: a lista "hard" |
| 4 | Model what you have not seen | implement | linear, logistic, evaluation | reforço: o Build Bench do yard |
| 5 | Find the flaw | analyse | evaluation, bayes | reforço: o Threshold Gate e o Parcel Map |
| 6 | Defend every choice | justify | report, complexity, presentation | `stretch`: "what would change your mind?" |

Cada pré-requisito é um check de outra sala, na ordem check → skill → evidência (ADR 0016).

O **reforço** aponta a sala e o widget pelo nome, por exemplo: *"Revisit the Parcel Map in the Cottage: Bayes is Not yet."*

**Aquecimento:** 5 perguntas, uma por critério, no nível Silver. Todas certas sugerem pular a unidade 1 (o mecanismo da ADR 0016, só na visita).

## 4. A prova e as evidências

O passo `bossPassed` continua sendo um só. A tarefa é reescrita para nomear o ponto da sala que prepara cada parte. O formulário da luta **não muda**: ele já pede evidência por critério.

| Critério | Ponto da sala | O que levar como evidência |
| --- | --- | --- |
| **explain** | Speaker's Dais | o roteiro e a gravação dos 20 minutos em inglês, e as perguntas do examinador respondidas |
| **solve** | Reckoning Tablets | a lista cronometrada: acertos, tempo e os erros refeitos |
| **implement** | Unseen Chest | o repositório com um dataset que não foi usado no yard: baseline, split, teste aberto uma vez, métricas |
| **analyse** | Flawed Ledger | as falhas encontradas em um relatório dado, com a consequência de cada uma |
| **justify** | Examiner's Table | a defesa das escolhas (modelo, features, taxa, regularização, métrica) e o que mudaria sua opinião |

**Datasets "não vistos"** (fatia `datasets`, mesma checklist do yard). Os candidatos são da UCI, com CC BY 4.0, e **os DOIs, as licenças e os tamanhos serão conferidos na etapa 2**:

| Papel | Dataset | Linhas × features | Target |
| --- | --- | --- | --- |
| Padrão, regressão | Airfoil Self-Noise (Brooks, Pope, Marcolini, 1989) | 1503 × 5 | nível de pressão sonora (dB) |
| Padrão, classificação | Rice (Cammeo and Osmancik) (Cinar e Koklu, 2019) | 3810 × 7 | variedade |
| Alternativa | Combined Cycle Power Plant (Tüfekci, 2014) | 9568 × 4 | energia gerada |
| Alternativa | Raisin (Cinar et al., 2020) | 900 × 7 | variedade |

A regra é **um que você não usou no yard**. O Unseen Chest repete a do baú selado: separe o teste **antes** de olhar os dados.

## 5. Conceito visual e narrativa

**The Guardian's Gate, por dentro.** Atravessar o portão do mapa leva a um salão de pedra cortado na encosta, sob a cabeça do Guardian:
- pilares com as faixas de glifos do mapa (π, Σ, ∫, δ, √, ∞);
- no chão, um **pentagrama de cinco eixos** incrustado em pedra mais clara, um eixo por critério, que acende onde a rubrica está forte;
- ao norte, o Guardian sentado num nicho, com o anel-sigilo atrás dele (a passagem para o World 02);
- dois braseiros e luz dourada dos olhos e dos glifos.

As outras salas eram lugares de estudo; esta é um **tribunal**: solene, simétrica, sem bagunça.

**Paleta:** `stone` (a sala toda), `gold` (olhos, glifos, sigilo), `ink` (sombras e o nicho), `molten` baixo (braseiros) e `metal` (grades).
- Nenhum verde nem céu.
- É a primeira sala fechada e sem janelas desde a biblioteca.

**Luz:** o anel-sigilo ao norte (dourado, pulsando), dois braseiros com cintilação e um feixe fraco vindo do portão ao sul.

**Frase-tema:** *"I do not ask what you read. I ask what you can show."*

**Depois da vitória:** o Guardian inclina a cabeça, o sigilo se abre e mostra uma passagem iluminada, e os olhos ficam acesos e calmos. Ver a decisão D4 (§16).

## 6. Layout, dimensões e pontos

**336 × 224**, um pouco mais alta que as pedras, pela altura do Guardian. A 812 × 375, no modo só-sala, cabe a largura toda a 2×, e a câmera segue na vertical como no yard. O desenho é simétrico, com o portão ao sul.

```
 ┌────────────────────────────────────────────────────────────┐
 │ [Axiom Shelf]     ╔═ sigil ring ═╗          [Hall of       │
 │  resources        ║  GUARDIAN   ║           Attempts]      │
 │                   ╚═ (mentor) ══╝            archive       │
 │ [Reckoning                                    [Flawed      │
 │  Tablets] ◆          ✶ five-axis inlay ✶      Ledger] ◆    │
 │  solve                                        analyse      │
 │ [Examiner's Table]                         [Speaker's      │
 │  lesson · justify   [Unseen Chest]          Dais] english  │
 │                      practice · implement   · explain      │
 │  ▲ brazier            ▓▓ gate (exit) ▓▓          brazier ▲ │
 └────────────────────────────────────────────────────────────┘
```

| id | kind | Rótulo | widget | Critério |
| --- | --- | --- | --- | --- |
| `guardian` | mentor | The Mathematical Guardian | | todos (e a luta) |
| `axiom-shelf` | resources | Axiom Shelf | | |
| `examiners-table` | lesson | Examiner's Table | | justify |
| `unseen-chest` | practice | Unseen Chest | | implement |
| `speakers-dais` | english | Speaker's Dais | | explain |
| `hall-of-attempts` | archive | Hall of Attempts | | |
| `reckoning-tablets` | explorable | Reckoning Tablets | `reckoningTablets` | solve |
| `flawed-ledger` | explorable | Flawed Ledger | `flawedLedger` | analyse |

**Rota sugerida:** Reckoning Tablets → Flawed Ledger → Axiom Shelf → Examiner's Table → Unseen Chest → Speaker's Dais → Hall of Attempts, a mesma ordem das outras salas (widgets, materiais, lição, tarefa, inglês, registro). A etapa 2 faz o mentor destacar o critério mais fraco primeiro.

## 7. O mentor: The Mathematical Guardian

O próprio boss é o mentor. Ele não ensina nem consola: **examina**. Falas:
- *"I do not ask what you read. I ask what you can show."*
- *"Five questions. Every one must hold."*
- *"Fall, and you may return. I keep what you said."*

Painel do mentor, o padrão com três adições:
1. **"Ready for the Guardian?"** (a lista que hoje fica no yard), agora com cada linha ligada ao ponto desta sala que prepara aquele critério.
2. **A rota de revisão** (unidades 1–6), com o aquecimento.
3. **"Face the Guardian"**, que abre o `BossFight` atual por cima da sala. O histórico de tentativas aparece em resumo.

**Sprite:** o Guardian não cabe em 18 × 28. Ele é um **sprite grande** (56 × 72) no nicho. Na etapa 1 virou um NPC com sprite grande em vez de prop, porque o motor já desenha pessoas de qualquer tamanho; assim a saudação e o "!" funcionam sem código novo (ADR 0022). Tem 4 quadros: adormecido, desperto, falando (glifos pulsando) e, depois da vitória, curvado. Ver a decisão D1.

## 8. Widgets

**Dados:** como no yard e nas pedras, nada é gerado no navegador. Um gerador offline (`scripts/guardian-data.ts`, com `--check`) grava as listas de problemas e os números dos relatórios. O jogo só confere respostas e mostra o que já está calculado. Nenhum dos dois grava nada.

### 8.1 `reckoningTablets` — Reckoning Tablets (solve)

- **Três listas fixas** (A, B e C) de 10 problemas cada, mais uma lista "hard". Cada lista cobre:
  - produto de matrizes (uma entrada);
  - determinante 2 × 2;
  - derivada e regra da cadeia;
  - gradiente num ponto;
  - um passo de descida;
  - Bayes com taxa-base;
  - esperança;
  - variância;
  - verossimilhança de uma moeda;
  - uma norma.
- **Respostas numéricas**, com tolerância por problema. O papel é o rascunho: o widget não mostra fórmula nenhuma durante a lista.
- **Relógio visível** (20 minutos sugeridos), que não bloqueia nada.
- No fim, aparecem:
  - acertos e tempo;
  - para cada erro, a sala onde aquilo foi ensinado ("derivatives → the Observatory");
  - **uma linha pronta para colar como evidência**, por exemplo: "List B: 9/10 in 17 min; missed the chain rule, redone".

### 8.2 `flawedLedger` — Flawed Ledger (analyse)

Três relatórios de avaliação curtos, cada um com 6 linhas e de 2 a 3 falhas plantadas. O aluno marca as linhas suspeitas e diz o tipo de falha, entre:
- vazamento do target;
- normalização ajustada antes do split;
- escolha feita no teste;
- acurácia num conjunto desbalanceado;
- split aleatório em série temporal;
- duplicatas entre treino e teste.

Ao revelar, aparecem:
- as falhas que ele achou e as que deixou passar;
- **a consequência em números**: o score relatado contra o score honesto, calculado pelo gerador em dados sintéticos. Por exemplo, "accuracy 0.95 = always saying 'no'".

Os três relatórios são:
1. **The leaky clinic:** uma coluna que só existe depois do diagnóstico, e a normalização feita antes do split.
2. **The tuned chest:** o grau escolhido no teste. Reaproveita os dados da Curve Bench do yard.
3. **The quiet fraud:** 2% de positivos, relatado só por acurácia.

Os dois widgets terminam com uma referência e um prompt para o tutor.

## 9. Pontos sem widget

- **Unseen Chest** (`practice`): a tarefa do boss, a lista de datasets não vistos e a checklist do protocolo (split antes de olhar, baseline, teste aberto uma vez, quando foi aberto). A gravação fica na luta, não aqui.
- **Speaker's Dais** (`english`): o roteiro dos 20 minutos em quatro blocos:
  - matrizes como transformações;
  - gradientes e descida;
  - verossimilhança e as perdas;
  - overfitting.

  Para cada bloco, um "say it in one sentence" e um prompt de **mock oral**: o tutor faz três perguntas de acompanhamento, uma de cada vez.
  - O painel de inglês hoje só reconhece `englishPractice` e `englishPresentation`, e aqui só existe `bossPassed`. Por isso o painel passa a mostrar a parte *explain* do passo do boss e o prompt, sem formulário (§14).
- **Examiner's Table** (`lesson`): o prompt de lição recebe as regras de **examinador cético** do kit:
  - uma pergunta por vez;
  - nunca dizer a resposta;
  - cobrar um número para cada escolha;
  - terminar com "what would change your mind?";
  - dar uma nota com a rubrica só no fim.
- **Axiom Shelf** (`resources`): os recursos do nó (§12).
- **Hall of Attempts** (`archive`): o arquivo padrão (evidências e skills) mais o histórico de tentativas, que já está no registro: data, resultado, vida restante e o nível de cada critério. Depois da vitória, mostra a **Axiom Sigil**.

## 10. Checks e mastery

**O nó não ganha `checks`.** A rubrica já é a lista de critérios com "Meets" e "Strong", com evidência por critério, e criar checks duplicaria isso.

A mastery continua sendo "todos os critérios em Strong", podendo lutar de novo quantas vezes quiser.

## 11. Prontidão e adaptação

O mapa "Ready for the Guardian?" passa a ser **dado do kit do Guardian** e o yard **lê o mesmo mapa**: uma fonte só, para os dois não divergirem.

Os pré-requisitos do kit são os checks desse mapa, agrupados por critério:

| Critério | Checks (sala/check) |
| --- | --- |
| explain | library/transform, observatory/gradient, observatory/descent, cottage/likelihood, yard/complexity, observatory/speaking |
| solve | library/by-hand, observatory/derivatives, observatory/loss-gradients, cottage/bayes, cottage/distributions |
| implement | yard/linear, yard/logistic, yard/evaluation |
| analyse | yard/evaluation, cottage/bayes |
| justify | yard/report, yard/complexity, yard/presentation |

As pedras, opcionais, **não** entram, como já decidido na ADR 0021. Uma linha opcional do mentor menciona *reading* e *choose-k* como reforço extra de *analyse*, sem estado.

## 12. Recursos e prompts

**Recursos** (no máximo 4):
- `R.mml`, para os exercícios dos capítulos 2, 5 e 6, no treino de *solve*;
- `cs229Guardian`, uma entrada nova com tipo e nota apontando as notas de revisão de álgebra linear e de probabilidade (o `R.cs229` global fica intocado);
- `mlccOverfitting`, que já existe, para *analyse*;
- **Kaufman, Rosset e Perlich (2012), *Leakage in data mining*** (ACM TKDD), sobre vazamento, também para *analyse*.

As URLs serão conferidas na etapa 2.

**Regras do tutor:** as do examinador (§9).

**Prompts novos:**
- `mockOralPrompt`: três perguntas de acompanhamento sobre um bloco da fala;
- `examinerPrompt`: defender escolhas contra um cético;
- `ledgerPrompt`: criticar uma avaliação que o aluno cola.

O `reckoningTablets` reaproveita o padrão "explain my mistake" dos prompts existentes.

## 13. Integração com o boss fight

- **A luta é a mesma.** O `BossFight` abre por cima da sala, que fica coberta, como já acontece com outros overlays. O estado da sala volta intacto ao fechar.
- **No mapa** (decisão D2): ativar o Guardian passa a **selecionar** o nó, como em todos os outros lugares. O painel oferece "Face the Guardian" **e** "Enter The Guardian's Gate". Hoje ele abre direto a luta.
- **Bloqueio** (decisão D3): a sala só abre quando o Guardian abre, como todas as salas. Antes disso, o painel do nó já lista o que falta.
- **Depois da vitória** (decisão D4): a arte muda (Guardian curvado, sigilo aberto) e a relíquia aparece no Hall of Attempts.

## 14. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | o texto do passo `bossPassed` nomeia os pontos; recursos novos; sem mudar tipo, rubrica nem XP |
| `studyKits.ts` | kit GUARDIAN (pré-requisitos, 6 unidades, aquecimento, datasets não vistos, regras de examinador) + fatias `tablets` e `ledger`; o mapa `guardian` sai do yard e vem para cá (o yard o lê) |
| `interiors.ts` | sala GUARDIAN; `WIDGETS` ganha `reckoningTablets` e `flawedLedger` |
| `domain/` | conferência de respostas (tolerância); métricas para o gerador (acurácia, recall, MSE) e a função que, dado o node, diz qual sala/widget reforça um check |
| `scripts/guardian-data.ts` + `content/guardianData.data.ts` | gerador com `--check` |
| `app/interior/` | `ReckoningTablets.tsx`, `FlawedLedger.tsx`, fatias da visita, mentor com "Face the Guardian" e a lista ligada aos pontos; painel de inglês e arquivo cientes de `bossPassed` |
| `app/MapHost.tsx` | ativar um boss com interior seleciona em vez de abrir a luta (D2) |
| `art/v2/interiors/guardian.ts` | sala, Guardian como prop grande (4 quadros), variante depois da vitória (D4) |
| Testes | gerador (as listas têm resposta única dentro da tolerância; o score honesto é sempre pior que o relatado); schema; kit; prompts; mapa; arte |
| Docs | ADR 0022, README, esta proposta |

**Não mudam:** a rubrica, `bossHp`, o journal, o save, o XP, as skills, os itens e as outras salas.

A demo `midJourney` já deixa o Guardian **derrotado, sem mastery**. Assim, a sala abre, a luta pode ser repetida e a variante pós-vitória aparece. O estado "desperto e ainda não derrotado" será conferido com uma demo `fresh` avançada só para o teste, ou com testes de unidade, sem mudar as demos.

## 15. Plano em etapas

Cada etapa segue o mesmo ritual:
- tarefa na Central;
- testes, `tsc -b` e `vite build`;
- conferência no navegador em desktop, 375 × 812, 812 × 375 e 667 × 375, restaurando `real`;
- ADR e README;
- **aprovação**.

1. **Palco e blockout:** 8 pontos, colisões e alcance; o Guardian provisório como prop; "Face the Guardian" abrindo a luta por cima da sala; a mudança do mapa (D2); os dois nomes em `WIDGETS` (painel "Nothing is laid out here yet.").
2. **Conteúdo e kit:** tarefa do passo, pré-requisitos e unidades, aquecimento, o mapa movido para o kit do Guardian (o yard continua igual na tela), datasets e URLs conferidos, regras do examinador, prompts, painéis de inglês e arquivo.
3. **Gerador e widgets:** `guardian-data.ts`, `reckoningTablets` e `flawedLedger`, com testes de propriedade.
4. **Arte final:** prévia em PNG aprovada antes de integrar; o Guardian em 4 quadros; o pentagrama que acende; braseiros; a variante pós-vitória.

## 16. Decisões para revisar

| # | Decisão | Proposta | Alternativa |
| --- | --- | --- | --- |
| D1 | Como é o Guardian | Prop grande animado no nicho, sendo o próprio mentor | Um arauto 18 × 28 (*The Warden*) como mentor, com o Guardian só como cenário |
| D2 | Clique no mapa | Seleciona; o painel oferece lutar ou entrar | Manter o clique abrindo a luta direto (a sala só pelo painel) |
| D3 | Quando a sala abre | Junto com o Guardian (regra de todas as salas) | Sempre aberta para treinar (Tablets e Ledger servem antes); só a luta fica selada |
| D4 | Arte depois da vitória | Variante por estado do nó (pequena extensão em `InteriorArt`) | Nenhuma variante; só a relíquia no Hall of Attempts |
| D5 | O mapa "Ready for the Guardian?" | Fonte única no kit do Guardian, lida pelo yard | Duas cópias (risco de divergir) |

## 17. Riscos e limitações

1. A prova continua autoavaliada. A sala prepara e organiza, mas não corrige (ADR 0004).
2. As Reckoning Tablets conferem respostas numéricas, não o raciocínio. Por isso a evidência pede "os erros refeitos".
3. Os números do Flawed Ledger vêm de dados sintéticos. A sala diz isso e aponta o Kaufman et al. para casos reais.
4. Os DOIs, licenças e tamanhos dos datasets e as URLs dos recursos precisam ser conferidos na etapa 2.
5. Para o padrão servir aos outros bosses, o kit deve ser data-driven: o mapa de critérios, as listas e os relatórios são por mundo, e nada fica preso ao W1.
