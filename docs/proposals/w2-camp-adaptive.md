# Proposta — The Lantern Grove: `w2-camp` · From Lines to Neurons

Status: **aprovada** (padrão completo; 3 widgets com as Embers; ordem pelas marcas do aluno; sem ponto de kit; Lamplighter e The Embers) · ✅ implementada: Etapas 1–4 · prévias: [sala](w2-camp-art.png), [Lamplighter](w2-camp-lamplighter.png), [blockout](w2-camp-blockout.png) · 2026-12-07 · [ADR 0027](../adr/0027-grove-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0015 (camp do W1), ADR 0016 (checks e adaptação), ADR 0020 (yard: dados pré-calculados e evidência em partes), ADR 0022 (Guardian), [proposta do camp do W1](w1-camp-interior.md), [proposta das pedras](w1-stones-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

É a primeira sala do World 02 e segue o padrão completo do W1, escolhido em 2026-12-07: uma proposta por lugar e 4 etapas (palco, conteúdo, widgets, arte). Tudo cabe nos mecanismos existentes. XP, atividades, skills, pré-requisitos, save e as salas do W1 não mudam.

## 1. Diagnóstico

- **Nó** (`journey.ts`): `checkpoint`, 0,5 semana. Requer o boss do mundo anterior (`w1-guardian`). No mapa, o rótulo é *Lantern Grove* (ART_DIRECTION: W2 ao entardecer, chão de floresta escuro cortado por raízes-"axônios" que brilham, vaga-lumes).
- **Papel do checkpoint** (CONTENT_PLAN §2): é a porta de entrada do mundo. Faz a **revisão espaçada do mundo anterior** e ensina o **tópico-ponte**. Aqui a ponte vai da regressão logística ao neurônio, e do neurônio ao limite que obriga a empilhar camadas.
- **Atividades** (fixas por tipo, iguais em todo `checkpoint`): `activeReview` obrigatória (10 XP), mais `explainWithoutNotes` (20) e `englishPractice` (20) de mastery. Total: 50 XP.
- **O passo obrigatório** junta três trabalhos com o rótulo "Active review": revisar o W1 sem notas, implementar a regra do perceptron em AND e OR, e mostrar e explicar por que ela nunca converge em XOR.
- **Ordem real de visita:** quem chega aqui já venceu o Guardian. Todos os lugares obrigatórios do W1 estão feitos e as pedras podem não estar. Nada do W2 foi feito.
- **Sem** checks, kit, interior e widgets. Os recursos são `R.nn3b1b` (série inteira) e `R.d2l` (o livro inteiro), sem nota nem capítulo.
- **Skills:** `neural-networks` (Bronze: "Explain perceptrons, layers, activation functions and why depth needs non-linearity") cita `w2-camp` e `w2-shrine`. `speaking` cita `w2-camp`.
- **O que o W1 deixou pronto** (checks que existem e serão lidos, nunca copiados):
  - `w1-library/similarity` (produto escalar) e `w1-library/transform` (matriz como transformação);
  - `w1-observatory/loss-gradients` ("both are (prediction − target) × input");
  - `w1-yard/logistic` (sigmoid, cross-entropy e o gradiente próprio) e `w1-yard/complexity`;
  - `w1-observatory/speaking` e `w1-cottage/listen-explain` (falar sem roteiro).
- **Demo:** `midJourney` já conclui `w2-camp` sem partes. Ele cai no comportamento antigo (passo marcado como um todo), como as pedras.

## 2. Objetivos e escopo

**Dentro:**
- **Revisão do W1 por recuperação:** escrever de memória e depois conferir, começando pelo que está mais fraco. Não é reler.
- **O perceptron como classificador linear:** o escore `w·x + b`, o degrau e a fronteira como uma reta (um hiperplano).
- **A regra do perceptron:** `w ← w + η (y − ŷ) x`, que só muda nos erros. Compará-la com o gradiente da logística, `(ŷ − y) x`, que muda em todo exemplo: a mesma forma, com outra saída e outro critério.
- **AND e OR convergem, XOR não.** A prova geométrica de que nenhuma reta separa XOR (quatro desigualdades que se contradizem), e o ciclo dos pesos.
- **A ponte para o shrine:** duas lanternas escondidas dobram o espaço e tornam XOR separável. Sem a não linearidade, empilhar não adianta: a composição de mapas lineares é linear.

**Só como nomes:** o teorema de convergência do perceptron (Novikoff), *Perceptrons* (Minsky e Papert, 1969) e o "inverno da IA". Eles entram como contexto de uma frase e como `stretch`.

**Fora** (ficam com o shrine e a árvore): ativações além do degrau e da sigmoid, forward pass vetorizado de várias camadas, backpropagation, treinar a rede de duas camadas e PyTorch.

## 3. Unidades

Sete unidades, dentro dos passos existentes.

| # | Unidade | Passo | `needs` | Adaptação |
| --- | --- | --- | --- | --- |
| 1 | Back at the fire (revisão do W1 de memória, pela ordem das Embers) | activeReview | world1 | reforço: voltar à sala do W1 do card mais fraco |
| 2 | One line that decides (escore, degrau, a fronteira como reta; `w` é perpendicular a ela) | activeReview | vectors | `skimWith` `linear-algebra` **Gold** |
| 3 | Learning from mistakes (a regra do perceptron ao lado do gradiente da logística) | activeReview | logistic, gradients | reforço: um passo da logística à mão. `stretch`: ler o enunciado do teorema de convergência e dizer o que a margem controla |
| 4 | AND, OR — and XOR (treinar nos três, mesma ordem e mesma taxa) | activeReview | vectors | |
| 5 | Why no line exists (as quatro desigualdades de XOR se contradizem; o ciclo dos pesos) | activeReview | vectors | reforço: escrever as quatro desigualdades de AND e achar uma solução |
| 6 | Two lanterns bend the space (OR e AND escondidos; XOR vira separável no espaço escondido) | explainWithoutNotes | transform | |
| 7 | Without the bend (dois mapas lineares viram um; por que a não linearidade é necessária) | explainWithoutNotes | transform | `stretch`: escrever `W₂W₁` e mostrar que é uma reta só |

A revisão em inglês (`englishPractice`) usa o painel de inglês, como nas outras salas.

**Aquecimento:** 4 perguntas.
1. `[2, −1]·[3, 4]`.
2. `σ(0)`.
3. O sinal de `w·x + b` para um ponto e uma reta dados.
4. A forma do gradiente da cross-entropy binária.

Todas certas contam como `linear-algebra` Gold só na visita, para pular a introdução da unidade 2.

## 4. Desafio e entregáveis

O passo `activeReview` vira **"Light the first neuron"**, gravado em **3 partes** com o mecanismo do yard: evidência em partes e regra em `check()`, sem mudar schema nem save.

| Parte | Entregável |
| --- | --- |
| **Part 1 — World 1 from memory** | Sem notas, uma página: o learning loop; o gradiente de MSE e de cross-entropy; por que se divide treino, validação e teste; o que é overfitting e como se vê; uma frase sobre a verossimilhança. Depois conferir e listar o que faltou, com a sala do W1 de onde veio. |
| **Part 2 — The perceptron rule** | A regra em NumPy (vetorizada no escore, com laço sobre os exemplos), treinada em AND e OR a partir de pesos zero. Os pesos e a fronteira desenhados ao fim de cada época, e a época em que os erros chegam a zero. |
| **Part 3 — XOR, and why** | A mesma regra em XOR: os erros nunca chegam a zero, e os pesos voltam a um estado já visitado (o ciclo mostrado). O porquê escrito de forma geométrica: as quatro desigualdades e a contradição. |

**Conclusão:** as três partes gravadas. Abrir painel ou marcar check não concede nada.

## 5. Conceito visual e narrativa

**The Lantern Grove ao entardecer.** Uma clareira na entrada da floresta neural. As árvores-sinapse (a árvore-assinatura do W2) seguram lanternas em galhos que parecem dendritos. Raízes brilhantes cruzam o chão e levam a luz de uma lanterna a outra. É a metáfora da sala: **uma lanterna acende ou não, conforme a soma do que chega a ela passa de um limiar**. No centro fica a fogueira do acampamento, com o mastro de bandeira de todo checkpoint. As brasas são o W1 lembrado.

**Paleta:** `stone` escuro e `violet` (telhados e céu do W2), `neon` ciano só nas raízes e nas lanternas acesas, `molten` baixo na fogueira e `pine` para a mata. As lanternas apagadas ficam cinza-violeta, então ciano quer dizer "disparou".

**Luz:** crepúsculo violeta, a fogueira quente no centro com cintilação e o brilho ciano das lanternas acesas. Pulsos de luz correm pelas raízes. Vaga-lumes.

**Frase-tema:** *"One lantern draws one line. To bend the world, light two."*

## 6. Layout, dimensões e pontos

**336 × 208**, como as pedras. A 812 × 375, no modo só-sala, cabe a largura toda a 2× e a câmera segue na vertical. A entrada fica ao sul, pela trilha que vem do Guardian.

```
   Hollow Log ◆    ▲ First Lantern       (The Lamplighter)       ▲ Twin Lanterns     Echo Hollow ◆
   (tronco oco)      (1 lanterna)                                   (2 + 1)          (árvore oca)

   Firefly Bench ◆                       🔥 The Embers
                                         (fogueira no centro)
   Stump Desk ◆                                                                    Camp Banner ◆
                          ── trilha sul (saída, vinda do W1) ──
```

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `lamplighter` | mentor | The Lamplighter | |
| `first-lantern` | explorable | The First Lantern | `firstLantern` |
| `twin-lanterns` | explorable | The Twin Lanterns | `twinLanterns` |
| `embers` | explorable | The Embers | `emberReview` |
| `hollow-log` | resources | Hollow Log | |
| `firefly-bench` | lesson | Firefly Bench | |
| `stump-desk` | practice | Stump Desk | |
| `echo-hollow` | english | Echo Hollow | |
| `camp-banner` | archive | Camp Banner | |

As coordenadas finais estão em `interiors.ts` (ADR 0027): as árvores das lanternas, o Hollow Log e o Echo Hollow fecham o norte; a fogueira fica no centro, com a trilha chegando a ela pelo sul.

**Rota sugerida:** Embers → First Lantern → Twin Lanterns → Hollow Log → Firefly Bench → Stump Desk → Echo Hollow → Camp Banner. Primeiro lembrar, depois ver o limite, depois estudar e gravar.

Sem ponto `kit`: o perceptron usa o NumPy do W1. O ambiente PyTorch fica para `w2-tree`, onde é preciso.

## 7. NPC: The Lamplighter

O guarda das lanternas da floresta. É acolhedor e marca o começo de um mundo novo, mas é preciso: cada lanterna tem um peso por raiz e um limiar. Usa o painel padrão de mentor (passos, rota adaptada, aquecimento, estado de cada parte).

Falas:
- *"Welcome back. Before we light anything new, warm your hands on what you know."*
- *"A lantern adds what reaches it. Past the threshold, it lights."*
- *"It only learns when it is wrong — your logistic regression learned from every example."*
- *"Some patterns no single lantern can draw."*

Mede 18 × 28. Veste capa escura com capuz e leva uma vara de acender com a ponta ciano e um molho de pavios na cintura. A arte final tem quatro poses: de pé, respirando, piscando e **erguendo a vara para acender uma lanterna**.

## 8. Widgets

**Dados:** como nas pedras, nada é treinado no jogo. O gerador offline `scripts/grove-data.ts` (com `--check`) grava as trajetórias da regra do perceptron, e o jogo só **avalia** escores com pesos fixos. As funções puras ficam em `domain/perceptron.ts`.

Alternativa (não recomendada): rodar a regra no navegador. Ela tem 5 linhas, mas quebra a regra da ADR 0020 e entrega pronto o algoritmo que o aluno deve escrever na Part 2.

### 8.1 `firstLantern` — The First Lantern

Os quatro cantos de `{0,1}²` como pedras sob uma lanterna com duas raízes (`w₁`, `w₂`) e um limiar (`b`).

- **Gate:** AND, OR ou XOR. *Step* aplica o próximo exemplo da época. Antes de cada passo o widget pergunta "will it change the weights?" e então mostra `y − ŷ`, os pesos novos e a reta se movendo. Um contador de erros por época acompanha.
- **AND e OR** convergem e a lanterna "aprende": a reta para e os erros ficam em zero. **XOR** roda até o gerador encontrar um estado de pesos repetido, e então a mensagem *"These weights were here before. It will loop forever."* aparece.
- **Conferido por simulação** (pesos zero, ordem `(0,0), (0,1), (1,0), (1,1)`, η = 1, acende com `z > 0`): AND zera os erros na época 6 (`w = (2, 1)`, `b = −2`), OR na época 4 (`w = (1, 1)`, `b = 0`). Em XOR, a época 4 começa com os mesmos pesos da época 3 (`w = (−1, 0)`, `b = 1`): um ciclo de uma época, curto o bastante para o aluno vê-lo inteiro.
- **Side by side:** o mesmo exemplo com o passo da logística, `(σ(z) − y) x`. Mostra que a forma é a mesma e que só muda o critério: o perceptron atualiza só nos erros, a logística em todo exemplo e por quanto errou.

### 8.2 `twinLanterns` — The Twin Lanterns

Duas lanternas escondidas (OR e AND, com pesos dados, não treinados) alimentam uma terceira.

- **Input space:** as duas retas sobre os quatro cantos de XOR.
- **Hidden space:** os mesmos quatro pontos levados a `(h₁, h₂)`. `(0,1)` e `(1,0)` caem no mesmo lugar, e uma reta só passa a separar XOR. O movimento dos pontos é animado entre os dois espaços.
- **Remove the bend:** troca o degrau pela identidade. As duas camadas viram um único mapa linear (`W₂W₁` mostrado), a fronteira volta a ser uma reta só e XOR volta a falhar. *"Depth without a bend is one line."*
- **Soften:** troca o degrau pela sigmoid. A fronteira fica suave, o que prepara o shrine e a árvore, onde ela será treinada.

### 8.3 `emberReview` — The Embers

A revisão espaçada do W1. São cerca de 12 cards de recuperação, cada um ligado a um check do W1 (`node`, `check`). Cada card tem uma pergunta para responder de memória, no papel, e uma resposta para autoconferir.

- **Ordem:** do mais fraco ao mais forte, pela marca que o aluno já deu a cada check: Not yet → Recorded, not marked → Meets → Strong. Usa o `STATE_RANK` de `readiness.ts`, o mesmo do "Ready for the Guardian?". Em caso de empate, vale a ordem do mundo. Os checks das pedras entram só se houver evidência.
- **Depois de cada card:** *Got it* ou *Missed it*. O que faltou mostra a sala do W1 de onde veio e o ponto que ensina o assunto, para revisitar.
- **Nada é gravado.** O resultado dura só a visita, como o aquecimento. A evidência é a Part 1 escrita.

Os três widgets terminam com uma referência e um prompt para o tutor, e não gravam nada.

## 9. Checks, evidências e mastery

| id | Atividade · parte | Meets | Strong |
| --- | --- | --- | --- |
| `recall-w1` | activeReview · Part 1 | Uma página sem notas cobrindo o loop, os dois gradientes, a divisão dos dados e o overfitting; conferida depois, com as lacunas listadas por sala | Também revisitou as duas lacunas mais fracas e reescreveu cada uma de memória |
| `perceptron` | activeReview · Part 2 | A regra em NumPy; AND e OR chegam a zero erros a partir de pesos zero; fronteira desenhada por época | Também diz em que época converge e por que a ordem dos exemplos muda o caminho, mas não o fato de convergir |
| `xor` | activeReview · Part 3 | XOR nunca chega a zero erros; o ciclo dos pesos mostrado; o porquê escrito com as quatro desigualdades | Também resolve XOR com duas unidades escondidas de pesos escolhidos à mão e mostra os pontos no espaço escondido |
| `limit` | explainWithoutNotes | Sem notas: o perceptron é uma logística com degrau, que aprende só nos erros; uma reta não separa XOR; duas camadas com não linearidade separam | Também explica por que tirar a não linearidade junta as camadas num mapa linear só |
| `review-talk` | englishPractice | Três minutos em inglês, sem notas, revisando o W1 para alguém que chega agora; três hesitações anotadas | Também é fluente, usa os termos certos e termina ligando o W1 ao que o W2 vai construir |

A mastery do lugar continua "explicar sem notas + revisão em inglês".

## 10. Skills e progressão

**Sem mudanças** em XP (50), atividades, skills, pré-requisitos ou save. O lugar dá evidência para:
- `neural-networks` Bronze: perceptrons e o porquê da não linearidade;
- `speaking`: a revisão gravada;
- reforço de `machine-learning` e `calculus`, porque a revisão do W1 é evidência nova, mas não sobe nível sozinha.

Decisões sobre sistemas compartilhados:
- **O passo pesado é um `activeReview` de 10 XP.** É o mesmo caso das pedras: as atividades são fixas por tipo, e mudar `checkpoint` mexeria nos 6 checkpoints. Fica como está, e só o título do passo muda para "Light the first neuron".
- **0,5 semana** mantida. As três partes cabem nesse tempo porque a regra do perceptron é curta. O tempo vai para a revisão e para a explicação.

## 11. Readiness e adaptação

Usa os mecanismos da ADR 0016: as fontes em ordem (check → skill → evidência), `needs`, reforço, `stretch`, `skimWith` e aquecimento.

| Pré-requisito | Fontes |
| --- | --- |
| `world1` | evidência `w1-guardian` · bossPassed (sempre existe aqui) |
| `vectors` | w1-library/similarity → `linear-algebra` |
| `transform` | w1-library/transform → `linear-algebra` |
| `logistic` | w1-yard/logistic → `machine-learning` |
| `gradients` | w1-observatory/loss-gradients → `calculus` |
| `speaking` | w1-observatory/speaking → w1-cottage/listen-explain → `speaking` |

É a primeira sala em que **todas** as fontes vêm de outro mundo. O mecanismo já aceita `node` de qualquer lugar e não precisa de mudança.

## 12. Recursos e prompts

**Recursos principais (3 de no máximo 3)**, todos conferidos em 2026-12-07 (HTTP 200):
- **Cornell CS4780 — Lecture 3: The Perceptron** (Weinberger; `cs.cornell.edu/courses/cs4780/2018fa/lectures/lecturenote03.html`; nova entrada `cs4780Perceptron`). O hiperplano, a regra vista geometricamente e a prova de convergência. *Troca feita na etapa 2:* a proposta indicava o cap. 1 do livro de Nielsen, mas em 2026-12-07 o site do livro redireciona todos os capítulos para um aviso de que foi tirado do ar.
- **D2L — Multilayer Perceptrons, 5.1** (`d2l.ai/chapter_multilayer-perceptrons/mlp.html`; nova entrada `d2lMlp`). A seção *Limits of Linear Models* com o problema de XOR. O `d2l` global fica intocado.
- **3Blue1Brown — Neural Networks, lição 1** (`3blue1brown.com/lessons/neural-networks`; nova entrada `nn3b1bIntro`). O `nn3b1b` global fica para a árvore.

Referência contextual: **CS231n — Neural Networks Part 1** (`cs231n.github.io/neural-networks-1/`), pelo modelo de neurônio e pela figura de camadas.

**Regras do tutor (`tutor`):**
- conduzir sem entregar código pronto;
- pedir uma previsão antes de cada passo ("will the weights change?");
- toda conclusão sobre XOR precisa de um argumento geométrico, não só "não convergiu em N épocas";
- na revisão, perguntar antes de explicar;
- não ensinar backpropagation aqui: só dizer que a árvore vai mostrar como treinar as lanternas escondidas.

**Prompts novos:**
- `firstLanternPrompt`: dois passos da regra à mão e prever a convergência;
- `twinLanternsPrompt`: levar os quatro pontos ao espaço escondido e achar a reta;
- `emberReviewPrompt(cards)`: um tutor que faz as perguntas dos cards que o aluno errou, uma a uma, sem dar a resposta antes da tentativa.

`partReviewPrompt` é reaproveitado.

## 13. Integração com The Transformer Titan

A sala **não muda** o boss nem a lista "Ready for the Titan?", que nasce com `w2-trial` (o mapa de prontidão do W2 fica com aquela proposta). Fica registrado para ela: `limit` contribui com *explain* (por que profundidade precisa de não linearidade) e `recall-w1` com nenhum critério, porque a revisão não é conteúdo do W2.

## 14. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | passos (task em 3 partes), 5 checks, recursos (`cs4780Perceptron`, `d2lMlp`, `nn3b1bIntro`), conclusão; sem mudar tipo nem XP |
| `content/kits/w2-camp.ts` (novo) | kit GROVE: pré-requisitos, unidades, aquecimento, tutor e as fatias `lantern`, `twins` e `embers` |
| `kits/schema.ts` | schemas `Lantern`, `Twins` e `Embers`, com validação de que todo card das Embers aponta para um check que existe |
| `interiors.ts` | sala GROVE; `WIDGETS` ganha `firstLantern`, `twinLanterns` e `emberReview` |
| `domain/perceptron.ts` (novo) | funções puras: escore, degrau, passo da regra, treino com detecção de ciclo e a rede de duas camadas com pesos dados |
| `domain/review.ts` (novo) | `reviewOrder(cards, states)`, que reusa `STATE_RANK` e os estados de `readiness.ts` |
| `scripts/grove-data.ts` + `content/groveData.data.ts` | gerador com `--check`, incluído em `check:data` |
| `app/interior/` | `FirstLantern.tsx`, `TwinLanterns.tsx`, `EmberReview.tsx`, fatias da visita, ligação em `Interior.tsx` (sala carregada sob demanda, ADR 0024) |
| `domain/prompts.ts` | 3 prompts |
| `art/v2/interiors/grove.ts` | sala, Lamplighter e props animados |
| Testes | propriedades do gerador; schema; checks e partes; kit; ordem das Embers; prompts; arte; smoke test da sala (`e2e/`) |
| Docs | ADR 0027, README, esta proposta |

Não mudam: o schema das partes, `check()`, readiness, save, skills, itens, o Guardian e as salas do W1.

## 15. Plano em etapas

Cada etapa segue o mesmo ritual:
- tarefa na Central;
- testes, `tsc -b`, `vite build`, `check:data` e os smoke tests;
- browser em desktop, 375 × 812, 812 × 375 e 667 × 375, com `midJourney` e depois restaurando o progresso real;
- ADR e README atualizados;
- **aprovação**.

1. **Palco e blockout:** os 9 pontos, colisões e alcance, Lamplighter provisório e os três nomes em `WIDGETS`, com o painel "Nothing is laid out here yet." até a etapa 3. Prévia `w2-camp-blockout.png`.
2. **Conteúdo e kit:** passos em 3 partes, checks, recursos conferidos, kit (pré-requisitos, unidades, aquecimento, tutor), os cards das Embers ligados a checks reais e os prompts.
3. **Gerador e widgets:** `perceptron.ts`, `review.ts`, o gerador e os três widgets, com testes de propriedade:
   - AND e OR chegam a zero erros, a partir de zero, em poucas épocas;
   - XOR revisita um estado de pesos e nunca chega a zero erros;
   - no espaço escondido, XOR é linearmente separável;
   - sem o degrau, as duas camadas dão um mapa linear igual a `W₂W₁`;
   - as Embers ordenam do estado mais fraco ao mais forte e respeitam a ordem do mundo nos empates.
4. **Arte final:** prévia em PNG (`interior-preview.ts`) aprovada antes de integrar, o Lamplighter em 4 poses, pulsos nas raízes, vaga-lumes e a fogueira cintilando.

## 16. Decisões para revisar

1. **Três widgets.** As outras salas têm dois. As Embers são o que torna o checkpoint uma revisão de verdade. Alternativa: tirar as Embers e pôr os cards no painel do mentor, com uma lista simples e sem a ordem por fraqueza.
2. **A ordem das Embers usa as marcas que o aluno deu.** Não usa as notas do boss por critério, que não são uma fonte de readiness hoje. Alternativa: um novo tipo de fonte `boss` (critério e nota), que tocaria a ADR 0016 e o schema de `Source`. Não recomendo agora.
3. **Sem ponto de kit.** O PyTorch fica para a árvore. Alternativa: um Outfitter que já prepare o PyTorch aqui, adiantando a árvore.
4. **Lamplighter como nome do mentor**, e a fogueira chamada *The Embers*. Os dois nomes são originais.

## 17. Riscos e limitações

1. O passo principal vale 10 XP, pouco para três partes. É o desenho do tipo `checkpoint` e fica registrado, como nas pedras.
2. A revisão é autoconferida. Os checks garantem que as partes existem, não a honestidade da conferência, como no resto do jogo.
3. As Embers dependem de o aluno ter marcado os checks do W1. Sem marcas, a ordem cai na ordem do mundo, que continua útil.
4. O ciclo de XOR depende da ordem dos exemplos e da taxa. O gerador fixa as duas, e o texto diz isso para que o aluno não ache que é o único ciclo possível.
