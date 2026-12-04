# Proposta — Planejamento adaptativo de `w1-library` · Vectors and Matrices

Status: **implementada** (Etapas 1–4) · 2026-12-03 · decisões registradas no [ADR 0016](../adr/0016-place-checks.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0015 (camp), [proposta do camp](w1-camp-interior.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português. Nada aqui foi implementado.

---

## 1. Diagnóstico: como o jogo aprende e progride hoje

Hoje há três eixos, todos derivados do journal (`src/domain/journal.ts`), que é uma lista de eventos só de acréscimo.

| Eixo | Evento | O que é guardado | Regra |
| --- | --- | --- | --- |
| **Lugar concluído / dominado** | `activity` | `node`, `activity` (tipo), `evidence` (texto livre), `at` | `completed` quando todas as atividades obrigatórias têm evidência. `mastered` quando as de mastery também têm. XP uma vez por atividade |
| **Domínio de competência** (Bronze/Silver/Gold) | `skillAssessment` | `skill`, `level`, um texto de evidência por critério de `MASTERY` | Autoavaliação, um nível de cada vez. Liberada (`skillGate`) quando um lugar da skill foi iniciado **e** as skills de `builds` têm Bronze. Não dá XP. Nunca vem de concluir lugares |
| **Boss** | `bossAttempt` | Nota `notYet / meets / strong` por critério da rubrica | Vence quando todos ≥ `meets`. Domina quando todos são `strong` |

Pontos que importam para a adaptação:

- **A evidência é um texto opaco.** A única validação automática é `EVIDENCE_MIN_CHARS = 30`. O sistema sabe *que* o aluno fez a atividade, não *como* foi.
- **A granularidade é a atividade, não o conceito.** A `activeReview` do camp junta numa única evidência três coisas: ambiente, learning loop e os cinco problemas enquadrados.
- **O estado da visita não é salvo** (ADR 0014/0015): placar do Sorting Crates, tentativas do Learning Loop, checklist do Outfitter e Word Cards somem ao sair. É uma decisão correta (o quarto é lugar de experimentar), mas significa que nada do desempenho dentro do camp chega à biblioteca.
- **Os prompts não se adaptam.** `lessonPrompt` usa o perfil fixo (`LEARNER`), os tópicos, os objetivos e a tarefa do passo. `currentStep` só escolhe o primeiro passo sem evidência.
- **O pré-requisito é binário e por lugar.** `w1-library` exige `w1-camp` concluído (`requires`). Não existe noção de "concluído, mas com lacuna em X".
- **Achado: Machine Learning não pode ser avaliado depois do camp.** `machine-learning.builds = ['linear-algebra', 'calculus', 'probability']`. Pelo `skillGate`, o Bronze de ML só fica disponível depois de biblioteca, observatório e cottage. Ao sair do camp, a skill que ele ensina é necessariamente "não avaliada". A regra é coerente com o ADR 0007 e não proponho mudá-la. Mas ela mostra que **as skills são grossas demais e chegam tarde demais para orientar o lugar seguinte**.

## 2. O que o camp realmente informa sobre o aluno

Só o que está no journal e no conteúdo:

| Sinal | De onde vem | O que permite concluir | O que **não** permite |
| --- | --- | --- | --- |
| `activeReview` registrada | Evidência do camp | Declarou ter montado o ambiente, escrito o loop e enquadrado cinco problemas | Se o ambiente funciona. Se o loop estava certo. Quais problemas foram mal enquadrados |
| `explainWithoutNotes` registrada | Evidência (mastery) | Tentou explicar o loop sem notas | Se a explicação foi boa |
| `englishPractice` registrada | Evidência (mastery) | Começou o glossário | Tamanho e qualidade |
| Status `completed` / `mastered` | Fold | Fez as obrigatórias, ou também as de mastery | Domínio de nada |
| Datas (`at`) | Eventos | Ritmo, intervalo entre lugares | Dificuldade |
| `technical-reading` Bronze | `skillAssessment` (possível, sem gate) | Declarou ler textos técnicos e manter glossário | — |
| Perfil `LEARNER` | Conteúdo fixo | Engenheiro sênior, IA intermediária, inglês avançado | Nada específico de matemática ou NumPy |
| Texto das evidências | Journal | Uma pessoa (ou o tutor de IA) pode ler | O jogo não interpreta, e não deve tentar (sem NLP, sem pontuação de texto) |

Em resumo: **o camp informa presença, não qualidade.** O único sinal de qualidade estruturado de todo o sistema é a rubrica do boss, e ela só existe no fim do mundo.

## 3. O que falta e como resolver dentro da arquitetura

### 3.1 Lacunas

1. Qualidade por conceito (ambiente funciona? loop entendido? enquadramento correto? glossário útil?).
2. Desempenho em Python/NumPy. O camp só roda uma célula de validação, e **nenhum lugar anterior à biblioteca exercita NumPy de verdade**. A biblioteca é a primeira evidência real disso. Essa limitação é do conteúdo, não da arquitetura.
3. Base matemática prévia em álgebra linear. O camp não toca nisso. Hoje o único sinal possível é a skill `linear-algebra`, se o aluno já registrou Bronze por estudo anterior.

### 3.2 Solução: *checks* por lugar

Proponho **um único mecanismo novo, pequeno, que reusa o que já existe**:

- Cada lugar pode declarar, no seu nó em `journey.ts`, de 3 a 5 **checks**. Um check é um critério de aceite por conceito, preso a uma atividade do lugar, com o texto do que significa `meets` e do que significa `strong`.
- Depois de registrar a evidência de uma atividade, o aluno marca **honestamente** cada check dela com a escala que já existe: `RUBRIC_LEVELS` = `notYet / meets / strong`, com os rótulos atuais (*Not yet · Meets the bar · Strong — could teach it*). É exatamente o que o boss já pede, só que por lugar e por conceito.
- Novo evento no journal: `{ type: 'check', node, check, level, at, demo? }`.
  - Recusado se a atividade do check ainda não tem evidência. Check sem evidência não é sinal.
  - O último evento de cada check vale. O aluno pode reavaliar depois, sem editar o passado.
  - **Não dá XP, não desbloqueia nada, não muda `nodeState`, não conta para skills.**
- Por que isso não é um sistema paralelo de progressão: não há número acumulado, barra, nível nem recompensa. É só o "como foi" que acompanha a evidência, lido para **sugerir**, nunca para bloquear.
- Records antigos (sem checks) continuam válidos. A falta de sinal leva ao caminho padrão (§5.2). Quem já concluiu o camp pode marcar os checks depois.

Checks propostos para o camp (dados, em inglês na UI):

| Check | Atividade | Meets | Strong |
| --- | --- | --- | --- |
| `env` · *Notebook environment* | activeReview | The validation cell runs in your environment | You can recreate the environment from scratch and explain each step |
| `framing` · *Problem framing* | activeReview | The five problems have inputs, a target (or none) and a success measure | You can say why each is supervised or unsupervised and what would change it |
| `loop` · *The learning loop* | explainWithoutNotes | You explain data → model → loss → optimiser without notes | You explain why a loss is needed and what the optimiser changes, with an example |
| `glossary` · *English glossary* | englishPractice | 20 terms with your own definitions and examples | You use the terms naturally when you write or speak about ML |

## 4. Mapa de pré-requisitos da biblioteca

O que a biblioteca usa, de onde vem o sinal e qual unidade da biblioteca (§5) depende de cada um.

| Pré-requisito | Sinal disponível (ordem de prioridade) | Usado em |
| --- | --- | --- |
| **Fundamentos de ML**: features, target, previsão | check `w1-camp:framing` → evidência da activeReview | U1 (vetores como dados), U7 (aplicações) |
| **Learning loop**: modelo, loss, MSE | check `w1-camp:loop` → evidência de explainWithoutNotes | U3 (dot product como previsão), U7 (MSE em forma matricial) |
| **Python, NumPy e Jupyter** | check `w1-camp:env` → evidência da activeReview | U4 (vetorização), independentExercise |
| **Inglês: vocabulário e leitura técnica** | skill `technical-reading` → check `w1-camp:glossary` → evidência de englishPractice → `LEARNER` | englishPractice (MML §2.7) |
| **Álgebra linear prévia** | skill `linear-algebra` (Bronze ou mais) → aquecimento na sala (não salvo) | U1–U3 (podem ser puladas) |

**Regra de leitura** (uma tabela, não uma árvore): para cada pré-requisito, vale o primeiro sinal existente na ordem acima.

| Sinal encontrado | Encaminhamento |
| --- | --- |
| Nenhum | `standard` (o caminho de hoje, sem pular nem reforçar) |
| Só evidência registrada | `standard` |
| Check `meets` | `standard` |
| Check `notYet` | `reinforce` |
| Check `strong`, ou skill no nível que a unidade ensina | `stretch` (e "pode pular a introdução" quando a unidade é introdutória) |

Não há pesos nem soma. A falta de informação nunca pune e nunca pula conteúdo.

## 5. Progressão pedagógica proposta

### 5.1 Sete unidades, do vetor à aplicação em ML

As unidades são **conteúdo** (texto pedagógico), em `studyKits.ts` (`units` do kit de `w1-library`). Elas não são atividades novas. Organizam o estudo dentro dos quatro passos que já existem, e os passos continuam sendo onde a evidência é registrada.

| # | Unidade (UI) | Conteúdo | Ponte com o camp / o que vem depois | Passo |
| --- | --- | --- | --- | --- |
| U1 | *Vectors as data* | Um exemplo como vetor de features. Soma, escala, norma, distância | O "size" do Learning Loop vira um vetor com várias features. → `w1-stones` (distâncias) | guided |
| U2 | *Combining vectors* | Combinação linear, span, base | Prepara "matriz = para onde vão os vetores da base" | guided |
| U3 | *The dot product* | Definição algébrica e geométrica, similaridade, projeção | `time = w × size + b` vira `ŷ = w·x + b`. → embeddings em W2 | guided + explain |
| U4 | *Matrices as tables* | X (n×d), `Xw` dá todas as previsões de uma vez. Loops vs NumPy vetorizado | As seis linhas do Learning Loop numa matriz | independent |
| U5 | *Matrices as transformations* | Colunas = imagem da base. Rotação, cisalhamento, projeção na grade 2D | Base geométrica de camadas de rede (W2) | independent + explain |
| U6 | *Composition, transpose, inverse, determinant* | Produto = composição. Transposta. Inversa = desfazer. Determinante = mudança de área. Singular quando achata | Por que features colineares quebram a inversa (yard) | guided + explain |
| U7 | *Linear models in matrix form* | `ŷ = Xw + b`, `MSE = ‖Xw + b − y‖² / n`, conferido com o MSE do camp. Prévia das equações normais | → `w1-observatory` (gradiente do MSE em forma matricial), `w1-yard` | independent |

### 5.2 Ajustes mínimos no nó (`journey.ts`)

O nó já cobre U2, U3, U5 e U6. Proponho só tornar explícitas a ponte com o camp e a aplicação em ML (U1, U4 e U7), sem mudar critérios de conclusão nem recursos (os 4 atuais, dentro do limite do ADR 0014):

- **objectives**: acrescentar *"Write a linear model's predictions and its MSE in matrix form, and check them in NumPy"*.
- **guidedExercise** (task): inserir no início *"Start with vectors as feature vectors: add, scale, norm and distance."*
- **independentExercise** (task): acrescentar no fim *"Finally, put the Learning Loop's six examples in a matrix and compute every prediction and the MSE with one NumPy expression; check that it matches the loop."*
- **completion** e **mastery**: inalterados.

### 5.3 O que se adapta, e onde

O interior aprovado **não muda** (layout, arte, pontos, NPC). A adaptação aparece em três pontos que já existem:

1. **The Scholar (mentor)**: mostra as sete unidades como rota sugerida, cada uma marcada como *Suggested: skim* (pode pular a introdução), *Core*, *Reinforce first* ou *Go further*, com uma linha de motivo (*"Your camp check on the learning loop was 'not yet'"*). Nunca é imposta. O "!" da rota segue a mesma regra do camp.
2. **Study Desk (lesson)**: `lessonPrompt` ganha um bloco opcional e determinístico, só quando há sinais:
   *"What I have already shown: … / Where I need more care: … / Skip what I already know and go further on: …"*. Sem sinais, o prompt fica idêntico ao de hoje.
3. **Practice Table**: a tarefa e o *Done when* não mudam. Embaixo, quando houver, aparecem uma linha *Reinforce* (exercício curto com outro ângulo, nunca repetição do camp) e uma linha *Go further* (desafio opcional). Depois de registrar a evidência, aparecem os checks da atividade para marcar.

**Aquecimento (opcional, só na sala):** o Scholar oferece *"Warm-up: five quick questions"* (dot product de dois vetores, `Ax` de 2×2, transposta, determinante de 2×2, o que faz `[[0,-1],[1,0]]`). O aluno resolve no papel, revela as respostas e decide. O resultado vale só para a visita, como no camp (ADR 0015), e serve para sugerir *skim* em U1–U3 quando não existe skill registrada. O sinal durável é o check marcado depois, com evidência.

## 6. Exemplos concretos da experiência mudando

| Perfil (do journal) | O que muda na biblioteca |
| --- | --- |
| **A. Sem sinais** (record antigo, ou checks não marcados) | Tudo `standard`: a biblioteca de hoje, mais a ponte U1/U4/U7. Nenhuma sugestão de pular |
| **B. `loop` = notYet** | U3 e U7 com *Reinforce first*. O Scholar diz *"Let's rebuild the loss with vectors: the camp's six examples, one dot product each."* O prompt pede ao tutor para reconstruir o MSE a partir de resíduos como vetor (`e = ŷ − y`, `MSE = e·e / n`). É outro ângulo, não a mesma explicação do camp |
| **C. `env` = notYet** | No independentExercise aparece *Reinforce: get the validation cell running before the NumPy checks* e o mesmo `setupHelpPrompt` do camp (reuso, sem prompt novo). Os passos à mão (guided) seguem normalmente: nada é bloqueado |
| **D. `framing` e `loop` = strong** | U1 com *Suggested: skim*. U3 com *Go further* (projeção à mão), porque a única necessidade dela é o loop, e ela não é introdutória. U7 com *Go further: with b fixed at 20, solve the camp data in closed form, `w = xᵀ(y − b) / xᵀx` (the one-feature case of the normal equations), and compare with the optimiser's 11 tries.* (Dá 13620 / 9100 ≈ 1,4967, o `bestW` já testado.) O prompt pede para pular a revisão de features e target |
| **E. `linear-algebra` Bronze já registrado** (estudo anterior) | U1–U3 com *Suggested: skim*. O prompt do guided foca em U5–U6. *Go further* em U6: quando `XᵀX` é singular e o que isso diz sobre as features |
| **F. `glossary` = notYet** | englishPractice com *Reinforce: add ten linear-algebra terms to your glossary first (vector, scalar, span, basis, linear map, transpose, inverse, determinant, projection, orthogonal)* |
| **G. `technical-reading` Silver, ou `glossary` = strong** | englishPractice com *Go further: after the 150-word summary, explain one paragraph of §2.7 to a non-specialist in 80 words.* |
| **H. Misto: B + D** (loop fraco, enquadramento forte) | Cada pré-requisito é lido sozinho: U1 *skim*, U3 e U7 *reinforce*. Não é preciso combinar regras |

Em nenhum caso o critério de conclusão muda, uma unidade fica trancada ou o XP muda.

## 7. Como a biblioteca alimenta os próximos lugares

Checks propostos para `w1-library`:

| Check | Atividade | Meets | Strong | Alimenta |
| --- | --- | --- | --- | --- |
| `by-hand` · *Operations by hand* | guidedExercise | You compute products, transposes, inverses and determinants by hand, correctly | You do it fast and spot mistakes by checking shapes and geometry | Observatory (gradientes como vetores), boss: *solve* |
| `numpy` · *Vectorised NumPy* | independentExercise | Your plain-Python functions match NumPy on random inputs | You write the matrix form directly and know when a loop is slower and why | Observatory (descent), yard (projeto só com NumPy), stones (k-means) |
| `similarity` · *Dot product and distance* | explainWithoutNotes | You explain the dot product as alignment and distance as a norm | You connect it to projection and to choosing a distance for a problem | Stones (k-means), W2 embeddings |
| `transform` · *Matrix as transformation* | explainWithoutNotes | You explain a matrix by where it sends the basis, and products as composition | You predict a matrix's effect on the grid before plotting it | W2 neural networks (camada = matriz + não linearidade), boss: *explain* |
| `math-reading` · *Reading maths in English* | englishPractice | Accurate 150-word summary of MML §2.7 | You explain the section's notation to someone else in English | Cottage (MML cap. 6), observatory (MML cap. 5) |

Além dos checks, a biblioteca é onde o Bronze de `linear-algebra` normalmente é registrado. Isso destrava um terço do gate de `machine-learning`.

**Na jornada inteira (41 lugares):** o padrão é o mesmo, sem motor genérico.

- Cada nó pode declarar checks (opcional).
- Cada lugar com kit pode declarar unidades com `needs` apontando para checks ou skills anteriores.
- Uma única função pura lê a tabela do §4.
- A validação (Zod) recusa um `needs` que aponte para um check ou skill inexistente.
- Lugares sem checks ou unidades funcionam como hoje, então dá para adotar o padrão um lugar de cada vez.

## 8. Ajustes de arquitetura necessários

| # | Onde | Mudança | Tamanho |
| --- | --- | --- | --- |
| 1 | `content/schema.ts`, `journey.ts` | `checks` opcional no nó: `{ id, activity, label, meets, strong }[]` | Pequeno |
| 2 | `domain/journal.ts` | Evento `check`. O fold guarda `records[node].checks[id] = { level, at }`. Validação: nó e check existem, a atividade tem evidência. Sem XP | Pequeno |
| 3 | `domain/readiness.ts` (novo, pequeno) | `signal(ledger, ref)` e `route(units, ledger)`, que implementam só a tabela do §4 | Pequeno |
| 4 | `content/studyKits.ts` | `units` no kit (id, title, text, `needs`, `reinforce?`, `stretch?`, `intro?`) e o kit de `w1-library` | Médio (conteúdo) |
| 5 | `domain/prompts.ts` | `lessonPrompt(..., context?)` com o bloco do §5.3. Sem contexto, o texto é idêntico ao atual | Pequeno |
| 6 | `app/interior/panels.tsx` | Mentor: rota de unidades. Practice: linhas *Reinforce* / *Go further* e marcação de checks após a evidência. Archive: checks marcados | Médio |
| 7 | Cenários demo | Checks nos cenários `fresh` / `midJourney` para testar sem tocar no progresso real | Pequeno |
| 8 | Docs | ADR 0016 (checks e adaptação), README, esta proposta | Pequeno |

**Não muda:**

- layout e arte da biblioteca;
- `requires`, `nodeState`, XP, níveis;
- regras de skill e `skillGate`;
- rubrica do boss;
- `persist.ts` (o journal já é o que se salva);
- o estado de visita, que continua efêmero.

**Fora do escopo** (possíveis evoluções):

- um widget explorável *Transformation Grid* na biblioteca. Exigiria um novo ponto, e o brief pede para não mexer no interior sem necessidade;
- o professor de IA ler as evidências em texto.

## 9. Critérios de aceite e testes

### Critérios de aceite

1. Um check só pode ser registrado para uma atividade com evidência. Sem evidência, a recusa explica o motivo.
2. Checks não alteram XP, nível, `nodeState`, `requires`, skills ou bosses (mesmo journal com e sem checks → mesmos valores).
3. O último check registrado é o que vale. Reavaliar não apaga o histórico.
4. Sem nenhum sinal, a rota da biblioteca é toda `standard` e `lessonPrompt` é idêntico, byte a byte, ao atual.
5. A tabela do §4 é seguida exatamente: `notYet → reinforce`; `meets` ou nenhum sinal → `standard`; `strong` ou skill no nível → `stretch` / *skim*.
6. A prioridade dos sinais é respeitada: skill > check > evidência > nada.
7. Os perfis A–H do §6 produzem as rotas descritas (um teste por perfil).
8. Todo `needs` de unidade aponta para um check ou skill que existe (Zod).
9. Nenhuma unidade, passo ou ponto fica bloqueado por sinal ruim. *Done when* e conclusão continuam iguais.
10. O interior da biblioteca mantém pontos, layout e arte (o teste de interiores existente continua verde).
11. O prompt com contexto é determinístico (mesmo journal → mesmo texto).
12. No navegador, com os demos `fresh` e `midJourney` (com checks), o Scholar mostra a rota adaptada, a Practice mostra *Reinforce* / *Go further* e a marcação de checks, e o Archive mostra os checks. O progresso real não é tocado: tudo é restaurado com `loadDemo('real')`.

### Testes

- `journal.test.ts`: aceita e recusa o evento `check`; o fold guarda o último; flag demo; XP inalterado.
- `readiness.test.ts`: a tabela do §4 inteira, a ordem de prioridade, os perfis A–H.
- `studyKits.test.ts`: `units` da biblioteca válidas; `needs` existentes; U1–U7 em ordem.
- `prompts.test.ts`: sem contexto, igual ao atual (snapshot); com contexto, as seções aparecem e são estáveis.
- `progress.test.ts`: `nodeState` e `summarize` iguais com e sem checks.
- Verificação manual no navegador (desktop e mobile), como nas etapas do camp.

## 10. Etapas sugeridas (depois da aprovação)

1. **Checks** ✅: schema, evento, fold, marcação na Practice (e no passo de inglês), Archive, checks do camp **e da biblioteca**, cenário demo, save formato 4, testes.
2. **Unidades e rota** ✅: `prerequisites` e `units` no kit da biblioteca, `domain/readiness.ts`, rota no Scholar (*What earlier places tell me* e *Your route through this place*), ajustes do nó (§5.2).
   Regra de combinação por unidade, decidida na implementação:
   - qualquer necessidade fraca → *reinforce*;
   - senão, `skimWith` (a skill registrada) → *skim*;
   - senão, todas as necessidades fortes → *go further* (ou *skim*, se a unidade for introdutória);
   - senão → *core*.
   No perfil D, isso também leva U3 a *go further*. O pré-requisito `english` já mostra o seu sinal no Scholar; quem o usa é a Etapa 3 (passo de inglês).
3. **Prompt e Practice** ✅:
   - **Bloco de contexto em `lessonPrompt`** (`lessonContext`). Só inclui o que vale para o passo escolhido: bases fortes e fracas das unidades desse passo, e as unidades para reforçar, passar rápido ou aprofundar. Sem sinais, o prompt é idêntico ao anterior.
   - **Linhas *Reinforce* / *Go further*** na Practice e no passo de inglês. O reforço de Python reusa o `setupHelpPrompt` do camp (`setupHelp: 'w1-camp'`), para um setup que já existe, com escolha do sistema e do assistente.
   - **Aquecimento de cinco perguntas no Scholar.** Com 5/5, as unidades com `skimWith` ficam como *skim* só nesta visita, e o prompt também passa a dizer isso. Nunca é salvo.
   - **Decisão:** os perfis F e G viraram uma **oitava unidade**, *Reading the maths in English* (passo de inglês, base `english`). O passo de inglês é tratado como os outros, sem caso especial.
4. **Fechamento** ✅: revisão das Etapas 1–3, verificação geral (desktop e celular) e documentação final.
   - **Correção:** chaves de lista que podiam se repetir.
   - **Demo Mid-journey ajustado:** o camp agora tem também os passos de mastery e as marcas `loop: notYet` e `glossary: strong`. Assim a biblioteca mostra os três tipos de sugestão: *skim* (U1, U2), *reinforce* (U3, U7) e *go further* (U8). Há teste para isso.
   - **Limitações conhecidas:**
     - o prompt de conversação em inglês (*Speaking practice*) não recebe contexto;
     - só o camp e a biblioteca têm checks e unidades.
     Os outros lugares podem adotar o padrão um de cada vez.

### Decisões em aberto

- Os checks são **autoavaliação** com descritores concretos, como a rubrica do boss. A alternativa (o jogo julgar a evidência) contraria o ADR 0004 e exigiria interpretar texto.
- O aquecimento na sala é opcional e não salvo. Se você preferir que ele vire sinal durável, ele precisaria de evidência e de um check, como o resto.
