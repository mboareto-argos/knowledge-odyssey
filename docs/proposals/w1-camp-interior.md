# Proposta — Interior de `w1-camp` · The Learning Problem

Status: **implementada** (Etapas 1–4) · 2026-12-03 · decisões registradas no [ADR 0015](../adr/0015-camp-interior.md)
Referências: interior da biblioteca (`w1-library`), ADR 0013 e ADR 0014.
Blockout: [w1-camp-blockout.png](w1-camp-blockout.png). Arte definitiva: [w1-camp-art.png](w1-camp-art.png).

O blockout desta proposta foi gerado por um script descartável que usa o
código real de navegação (`src/engine/interiorNav.ts`). As Etapas 1 e 2 estão
no jogo (branch `feat/camp-interior`).

Os textos que aparecem no jogo (diálogo, rótulos, cartões, prompts) estão em
inglês, como a interface. O resto está em português.

---

## 1. O que mudou em relação à proposta original

| Tema | Proposta original | Revisão 2 |
| --- | --- | --- |
| NPCs | Trail Guide e Quartermaster (opcional) | **Só o Trail Guide.** A Outfitter's Table é um ponto independente, sem NPC. O Quartermaster fica para uma evolução futura |
| Composição | Esquema ASCII | **Blockout validado** com a navegação real: os 9 pontos alcançáveis, sem bolsões fechados, cada posição seleciona o ponto certo, e o enquadramento no celular foi simulado (§2) |
| Sorting Crates | 10 cenários. Anomaly detection classificado sempre como unsupervised | **10 cenários reescritos.** Cada um diz explicitamente se há labels. Anomaly detection aparece **nos dois lados** (fraude rotulada = supervised; logins sem rótulo = unsupervised). Saíram exemplos ambíguos (agrupar logs em templates; roteamento parecido com outro cartão) (§4.2) |
| Recursos | 4 no nó, incluindo o Glossary | **3 no nó** (limite do ADR 0013): Google Intro to ML, D2L Introduction, PDSH. O **Glossary** vira referência contextual da Vocabulary Line (§5) |
| Kit de ambiente | Um caminho só. Windows sem distinguir shells. `pip install` | **Dois caminhos:** "New setup" e "I already have Python". Windows com **PowerShell e CMD** separados. Instalação sempre com **`python -m pip`**. Célula de validação que mostra o interpretador. **Nunca bloqueia** os outros pontos (§3.2, §4.4) |
| Estado formativo | Descartado a cada troca de painel (implícito) | **Mantido durante toda a visita:** cartões classificados, checklist, `w` e histórico do Loop, definições dos Word Cards e rota. Descartado ao sair. Sem save e sem journal (§6.3) |
| Learning Loop | Descrição geral | Mostra dados, previsões, resíduos, **MSE**, **`w`** e o **log de tentativas**. Optimizer por **tentativa e comparação**, com dados e resultado verificados. Texto explícito de que é uma versão simplificada que prepara o Gradient Descent (§4.3) |
| Arquitetura | `kit` e `explorable` com `widget`, mais um registro genérico implícito | **Contratos mínimos.** `explorable.widget` aceita só os dois widgets que existem. Nenhum registro ou framework de widgets. Extrair de `Interior.tsx` só o necessário (§6) |
| Rota sugerida no Mentor | Sim | Mantida, só na sessão |
| Prompts novos | 3 (sorter, setup, vocabulary) | Mantidos, com o prompt de setup cobrindo os dois caminhos |

---

## 2. Layout atualizado (blockout validado)

![Blockout de w1-camp](w1-camp-blockout.png)

**Legenda:**
- **Cores de fundo:**
  - verde-escuro: sólido (copas, linhas de árvores, arbustos);
  - verde: chão;
  - pontos claros: células caminháveis alcançadas a partir da entrada;
  - marrom: a trilha, com a saída em amarelo embaixo.
- **Móveis:** o retângulo marrom claro com contorno bege é o sprite; a faixa
  escura é a base sólida, que define a profundidade.
- **Pontos e o explorador:**
  - cada cor é um ponto: a caixa do objeto, o quadrado onde o explorador
    para, o círculo de alcance (14 px) e a rota pontilhada desde a entrada;
  - o quadrado branco é o explorador na entrada.
- **As 3 faixas brancas verticais** são a janela visível no celular
  (375 px a 2× = 187 px de arte): na entrada, à esquerda e à direita. A câmera
  segue o explorador.

**Sala:** 384 × 224 px de arte. A trilha de terra entra pelo centro de baixo.

| # | Ponto (cor) | Objeto | Caixa | Onde parar | Rota desde a porta |
| --- | --- | --- | --- | --- | --- |
| 1 | The Trail Guide (amarelo) | Guia num tronco, atrás da fogueira | 182,78 · 20×28 | 192,150 (diante da fogueira) | 54 px |
| 2 | Outfitter's Table (azul) | Mesa de caixotes: caderno, lanterna, mochila | 28,96 · 60×32 | 58,140 | 148 px |
| 3 | Journey Map (rosa) | Cavalete com o ciclo | 128,36 · 40×48 | 148,96 | 117 px |
| 4 | Sorting Crates (verde) | Dois caixotes e uma pilha de pergaminhos | 36,154 · 60×32 | 66,200 | 126 px |
| 5 | Study Tent (lilás) | Barraca aberta com livros | 264,32 · 80×58 | 304,102 | 151 px |
| 6 | Study Bench (laranja) | Banco com lousinha de campo | 300,118 · 44×22 | 322,152 | 140 px |
| 7 | Field Journal (ciano) | Toco com o diário aberto | 292,166 · 28×22 | 306,200 | 114 px |
| 8 | Vocabulary Line (amarelo claro) | Varal entre dois postes, com cartões | 22,36 · 90×30 | 66,80 | 177 px |
| 9 | Trail Signpost (vermelho) | Placa junto à trilha, setas para a Biblioteca | 222,160 · 26×40 | 222,206 | 30 px |

### Lógica da composição
- **Centro:** a fogueira e o Guia ficam em frente a quem entra.
- **Esquerda, preparar e praticar:** varal, mesa e caixotes.
- **Direita, estudar e registrar:** barraca, banco e diário.
- **Saída:** a placa fica ao lado da trilha e responde "para onde agora".

### Validação feita (script com `canStand`, `route` e `pointInReach` reais)
- ✅ Todos os 9 pontos têm uma posição livre e uma rota a partir da entrada.
- ✅ Em cada posição, o ponto ao alcance é o próprio ponto. Nenhum ponto
  rouba o alcance de outro.
- ✅ Na entrada, nenhum ponto está ao alcance. O explorador não abre nada sem
  querer.
- ✅ As 3.234 células caminháveis estão todas conectadas, sem bolsões
  fechados.
- ✅ Todos os sprites ficam dentro da sala.
- ✅ Celular: cada coluna (esquerda, centro, direita) cabe inteira numa janela
  de 187 px. O dock com 9 botões fica só com ícones abaixo de ~480 px, como
  hoje.

### Ajustes feitos na Etapa 1 (validação dentro do jogo)
- **Passagens ao lado da fogueira:** tinham 12 px para pés de 8 px e eram
  difíceis de atravessar pelo teclado. Os troncos foram afastados (x 136 e
  224) e as passagens passaram para 20 px.
- **Placa:** subiu 6 px (caixa em y 160 e posição de uso em 222,206), porque
  a passagem entre ela e os arbustos tinha só 6 px.
- **Varal de vocabulário:** agora é sólido entre os dois postes, para o
  explorador não atravessar os cartões.
- **Teste novo:** toda rota a partir da entrada deixa pelo menos 3 px de folga
  em volta dos pés.

### Achado de escala (desktop)
- A regra atual de `interiorView` é "a maior escala inteira; pelo menos 2×
  abaixo de 640×360". Com 384 px de largura, em telas entre **640 e 767 px**
  a sala cairia para **1×**.
- **Proposta:** escala mínima de **2× sempre**. Quando a sala não cabe
  inteira, a câmera segue o explorador, como já acontece no celular.
- **Efeito na biblioteca:** nenhum em telas de 640×400 ou mais. Em telas
  baixas (altura entre 360 e 399 px) ela passa de 1× para 2×, com a câmera
  seguindo. Decisão **Q3**.

### Próxima validação de composição (antes da arte definitiva)
- Integrar **a sala em blockout dentro do jogo**: retângulos planos, sem arte
  final.
- Testar no navegador (desktop e 375×812) andando com o teclado e com
  toque/clique.
- Só então produzir a arte.

---

## 3. Interações e responsabilidades de cada ponto

| # | Ponto | Tipo | Responsabilidade | Reuso |
| --- | --- | --- | --- | --- |
| 1 | The Trail Guide | `mentor` (NPC) | Boas-vindas à jornada e ao funcionamento dos interiores; objetivo, passos, critérios; **rota sugerida** | Painel `Mentor` atual mais a seção "Suggested route" |
| 2 | Outfitter's Table | `kit` (novo) | Preparar ou validar o ambiente; produzir a saída da célula de validação para a evidência | Novo painel `Kit`; PromptBox atual |
| 3 | Journey Map | `explorable`: `learningLoop` | Ver o ciclo e fazer o papel do optimizer | Novo painel |
| 4 | Sorting Crates | `explorable`: `labelSorter` | Distinguir supervised e unsupervised pela presença de labels | Novo painel; PromptBox atual |
| 5 | Study Tent | `resources` | Os 3 recursos principais | Painel `Resources` atual |
| 6 | Study Bench | `lesson` | Aula com tutor de IA sobre o passo atual | Painel `Lesson` atual |
| 7 | Field Journal | `practice` | Registrar `activeReview` e `explainWithoutNotes` | Painel `Practice` atual (linha `Activity`) |
| 8 | Vocabulary Line | `english` | Registrar `englishPractice`; Word Cards; Glossary como referência; quiz | Painel `English` atual mais Word Cards |
| 9 | Trail Signpost | `archive` | Evidências, habilidades e **"Where the trail leads"** (próximos lugares, do grafo de `requires`) | Painel `Archive` atual mais uma seção |

### 3.1 The Trail Guide
- **Falas** (diálogo em `interiors.ts`):
  1. "Welcome to the trailhead, explorer. Every journey into Machine Learning starts with one question: what does it mean for a machine to learn?"
  2. "A model is never handed the rules. It is shown data, makes a guess, measures how wrong it was, and adjusts. That loop is the whole trail, in small."
  3. "Here you will check your kit, try the loop yourself, and learn to tell problems that come with answers from problems that do not."
  4. "Nothing you open here earns experience. Only the evidence you write in the Field Journal does — that is how you will know you really learned it."
- **Depois das falas:** o objetivo, os 3 passos com progresso, os critérios de
  conclusão e mastery, e o botão **Start mission**. Tudo isso já existe.
- **"Suggested route"**, na ordem pedagógica:
  1. Outfitter's Table
  2. Journey Map
  3. Sorting Crates
  4. Study Tent
  5. Study Bench
  6. Field Journal
  7. Vocabulary Line
  8. Trail Signpost
- **Itens da rota:** clicar num item leva o explorador até o ponto. Os pontos
  já abertos nesta visita aparecem marcados.
- **O "!":** depois da saudação, passa ao próximo ponto sugerido ainda não
  aberto. É só orientação e nada é bloqueado (decisão Q5).

### 3.2 Outfitter's Table (sem NPC)
- **Abertura do painel:**
  - um parágrafo curto: *"Every expedition starts with a working kit. If you
    already have one, just check it."*
  - **duas abas:** **New setup** e **I already have Python**.
- **Seletor de sistema:** **macOS / Linux · Windows (PowerShell) · Windows
  (CMD)**.
- **Cada passo** tem uma caixa de marcação (dura a visita), os comandos
  copiáveis e o link oficial, quando houver.
- **Ao final, nas duas abas, a célula de validação:** Copy, a saída esperada
  e o botão **"Go to the Field Journal"** (anda até o ponto 7).
- **"Stuck? Ask a tutor":** prompt de diagnóstico (§7.4) com o sistema
  escolhido.
- **Nada aqui bloqueia** os outros pontos, e a mesa nunca exige recriar um
  ambiente que já funciona.

### 3.3 Journey Map
Detalhado em §4.3.

### 3.4 Sorting Crates
- **Um cartão por vez.** Os botões são **"Labelled → Supervised"** e
  **"No labels → Unsupervised"**. Também funcionam as setas ←/→ e Enter.
  Arrastar é opcional.
- **Depois de cada resposta:**
  - acertou ou errou;
  - **inputs**;
  - **labels** (quais são, ou "none");
  - **task type**;
  - o **porquê**, em uma ou duas frases.
- **No fim:**
  - o placar;
  - a nota sobre anomaly detection (§4.2);
  - o convite: *"Now frame five problems from your own work — that is your
    Field Journal task"*;
  - o botão de prompt **"More scenarios"** (§7.3).
- **"Start over"** limpa só este painel.

### 3.5 Study Tent
- Os 3 recursos de §5.1, com tipo, nota e link em nova aba. É o painel atual,
  sem mudança.

### 3.6 Study Bench
- É o painel `Lesson` atual. A sugestão de passo segue `currentStep`:
  - "Frame the problems";
  - depois, "Explain the loop".

### 3.7 Field Journal
- Mostra os passos "Frame the problems" (obrigatório) e "Explain the loop"
  (mastery), com o formulário de evidência atual.
- Acima do `activeReview` aparece uma linha **lembrando** o que a tarefa já
  pede: os cinco problemas e a validação do ambiente. É só texto, vem da
  própria tarefa, sem regra nova (§8).

### 3.8 Vocabulary Line
- **O que já existe:** o passo "Start your glossary" (`englishPractice`), que
  pode ser registrado, e o prompt de fala.
- **Novo, os Word Cards:** são 20 cartões. Em cada um o estudante:
  - vê o termo e uma frase de exemplo;
  - escreve **a própria definição** primeiro;
  - aperta **Reveal** para ver a definição de referência.
- **"Copy glossary template":** copia uma tabela em markdown com as colunas
  Term, My definition e Example sentence.
- **Referência contextual:** o link do **Google ML Glossary** (fora dos 3
  recursos principais).
- **"Quiz me on these terms":** prompt (§7.5).

### 3.9 Trail Signpost
- **O que já existe:** o painel `Archive` (evidências, histórico, habilidades
  Machine Learning e Technical Reading com o nível e o que falta).
- **Novo:** a seção **"Where the trail leads"**. Lista os lugares cujo
  `requires` inclui `w1-camp` (aqui, **The Great Library**), com o estado de
  cada um e, se bloqueado, o que falta. Os dados vêm do grafo existente.

---

## 4. Conteúdo pedagógico revisado

A sequência mantida, com cada etapa e o ponto onde ela acontece:
1. **Introdução ao ML:** Guia e Study Tent.
2. **Supervised e Unsupervised:** Sorting Crates.
3. **Learning Loop:** Journey Map.
4. **Ambiente:** Outfitter's Table.
5. **Recursos e tutoria com IA:** Study Tent e Study Bench.
6. **Evidências:** Field Journal e Vocabulary Line.

A rota física sugerida põe o kit primeiro, porque o diário pede a saída da
célula de validação. As explicações não dependem dessa ordem.

### 4.1 Ajustes de texto no nó `w1-camp` (`journey.ts`)
- **`topics`** (só texto, fora do save):
  - Machine Learning Fundamentals
  - Supervised Learning
  - Unsupervised Learning
  - The Learning Loop
  - Python, NumPy and Jupyter

  Isso corrige o prompt da Study Bench, que hoje diria "professor of
  *Supervised Learning*" (Q1).
- **`resources`:** os 3 de §5.1.
- **Passo `activeReview`:** os **mesmos requisitos**: o ambiente funcionando
  e os cinco problemas próprios. Proposta de troca mínima de palavras, para o
  caminho de quem já tem o ambiente (Q2):
  - de "**Set up** the notebook environment."
  - para "**Set up or validate** your notebook environment (run the
    validation cell and keep its output)."

  O restante da tarefa fica idêntico. Os critérios `completion` e `mastery`
  do nó não mudam.

### 4.2 Sorting Crates: 10 cenários revisados

**Regra de decisão ensinada:** *"Look at the data you would train on. If every
example comes with the answer you want to predict (a label), it is supervised.
If there is no answer to learn from and you are looking for structure, it is
unsupervised."*

Os cenários são 5 supervised e 5 unsupervised. Todos dizem explicitamente se
há labels.

| # | Cenário (texto do jogo) | Caixote | Inputs · Labels · Tarefa | Por quê (texto do jogo) |
| --- | --- | --- | --- | --- |
| 1 | "Users have marked 50,000 past emails as *spam* or *not spam*. Flag spam in new emails." | **Supervised** | Email text, sender · **spam / not spam** · Classification | "Every training email carries the answer — the user's mark. The model learns to reproduce that answer for emails nobody has marked yet." |
| 2 | "Your CI logs every past build with its changed files and **the duration it actually took**. Estimate how long a new build will take." | **Supervised** | Changed files, size of the change · **duration in minutes** · Regression | "The duration of each past build is a known, recorded answer. Predicting a number learned from labelled examples is regression." |
| 3 | "Each past month of your cloud account is recorded with its usage **and the amount actually billed**. Predict the bill from next month's planned usage." | **Supervised** | Planned usage (instances, storage, traffic) · **amount billed** · Regression | "Past months pair inputs with the bill that was really charged. That known amount is the label." |
| 4 | "Every past pull request is recorded as **reverted or not reverted**. Estimate the risk that a new pull request will be reverted." | **Supervised** | Size, files touched, tests changed · **reverted yes/no** · Classification | "The outcome of each past pull request is known and recorded, so the model learns from answered examples." |
| 5 | "Card transactions are **later confirmed by the bank as fraud or legitimate**. Flag fraud in new transactions." | **Supervised** | Amount, merchant, time, location · **fraud / legitimate** · Classification (anomaly detection *with* labels) | "Fraud is rare and unusual, but here each past case has a confirmed answer. With labels, finding anomalies becomes a classification problem." |
| 6 | "Thousands of support tickets, **with no category assigned** and no categories defined yet. Discover the main themes customers write about." | **Unsupervised** | Ticket text · **no labels** · Clustering | "No ticket says which theme it belongs to, and the themes do not exist yet. The model can only group tickets that look alike." |
| 7 | "Product usage data for every customer, **with no segments defined**. Group customers with similar behaviour to design new plans." | **Unsupervised** | Features used, frequency, spend · **no labels** · Clustering | "There is no 'right segment' recorded for any customer. Segments are discovered from similarity, not learned from answers." |
| 8 | "Login records from your system, where **no login was ever labelled as an attack**. Flag logins that look unlike normal behaviour." | **Unsupervised** | Time, location, device, failed attempts · **no labels** · Anomaly detection | "Nothing tells the model which logins were attacks. It learns what normal looks like and flags what is far from it — anomaly detection *without* labels." |
| 9 | "Each machine sends 300 sensor readings per minute, **with no labels**. Compress them into a few signals that keep most of the variation, to plot and explore." | **Unsupervised** | 300 readings · **no labels** · Dimensionality reduction | "There is no target to predict. The goal is a simpler description of the data itself, found from the data alone." |
| 10 | "Shop receipts list the items bought together, **with no labels**. Find products that are often bought together." | **Unsupervised** | Items per receipt · **no labels** · Association rules | "No receipt is marked with a 'right answer'. The patterns are found in how items co-occur." |

- **Nota final do jogo:** *"Anomaly detection appeared in both crates (cards 5
  and 8). The goal does not decide the category — the data does. With
  confirmed labels it is supervised; without them it is unsupervised."*
- **Revisão técnica dos cenários:**
  - Nenhum cenário depende de uma escolha de modelagem discutível. As
    previsões numéricas (2 e 3) usam um valor registrado para cada exemplo,
    e não a mesma série como alvo de si mesma, o que evita o debate sobre
    previsão de séries temporais.
  - **Saíram** dois cartões:
    - "agrupar logs em templates": costuma ser resolvido por parsers de
      regras, e não por aprendizado;
    - "rotear tickets": quase igual ao cartão 4.
  - Semi-supervised e self-supervised **ficam fora** de propósito, porque não
    fazem parte desta introdução.

### 4.3 Journey Map: Learning Loop
- **As cinco estações** (cada uma com uma frase ao clicar):
  - **Data:** "Examples of the world: here, payload sizes and the response times we measured."
  - **Model:** "A rule with a knob: time = w × size + 20 ms. Training means finding a good w."
  - **Prediction:** "What the model says for each example, with the current w."
  - **Loss:** "One number for how wrong the predictions are. We use the mean squared error (MSE)."
  - **Optimizer:** "The procedure that changes w to make the loss smaller."
- **Dados:** *payload size (KB) → API response time (ms)*:

  | size (KB) | 10 | 20 | 30 | 40 | 50 | 60 |
  | --- | --- | --- | --- | --- | --- | --- |
  | time (ms) | 36 | 49 | 66 | 79 | 96 | 109 |

  São gerados por time ≈ 1,5 × size + 20, com ±1 ms de ruído.
- **Modelo:** `time = w · size + b`, com **b = 20 fixo**, para ter um único
  botão giratório.
- **O que se vê:**
  - os pontos observados;
  - a reta do modelo;
  - as **previsões** (marcas sobre a reta);
  - os **erros** (linhas verticais entre o observado e o previsto);
  - **`w`** com duas casas;
  - **MSE** em número e numa barra.
- **Modo manual:** um *slider* de `w` de 0,00 a 3,00, em passos de 0,01.
- **"Let the optimizer try":**
  1. Começa no `w` atual.
  2. Testa `w + passo` e `w − passo` e **compara** as losses.
  3. Fica com o melhor, se ele diminuir a loss.
  4. Se nenhum diminuir, **reduz o passo pela metade**.
  5. Para quando o passo fica abaixo de 0,005 ou depois de 60 tentativas.

  Cada tentativa aparece animada num log, por exemplo "try w = 0.90 → MSE 541.0 ✓ kept".
- **Parâmetros fixos** (usados nas funções e nos testes):
  - dados `x = [10, 20, 30, 40, 50, 60]` (KB) e
    `y = [36, 49, 66, 79, 96, 109]` (ms);
  - `b = 20` (ms), fixo;
  - `w` inicial `= 0.5`;
  - passo inicial do optimizer `= 0.4`, com parada quando o passo `< 0.005`
    ou após 60 tentativas;
  - `MSE(w, b) = (1/6) · Σ (w·xᵢ + b − yᵢ)²`, em ms².
- **Valores esperados**, sempre com `w` e `b` nomeados (nunca a notação
  `MSE(1,0)`, que pode ser lida como w = 1, b = 0):
  - `MSE(w=1.0, b=20) ≈ 375.17`;
  - `MSE(w=0.5, b=20) ≈ 1507.67`;
  - ótimo analítico `w* = Σ xᵢ(yᵢ − b) / Σ xᵢ² = 13620 / 9100 ≈ 1.4967`;
  - `MSE(w=w*, b=20) ≈ 0.9835`.
- **Verificado:** saindo de `w = 0.5`, o procedimento chega a **w ≈ 1.4937**
  em 11 tentativas, com **`MSE(w=1.4937, b=20) ≈ 0.997`**. Só aceita uma
  tentativa que **diminui** a loss. Se nenhuma diminui, reduz o passo à
  metade. A loss nunca aumenta.
- **Texto obrigatório na tela:** *"This is a simplified optimiser: it tries
  small changes and keeps the one that lowers the loss. Real training uses the
  slope of the loss to know which way to go — that is Gradient Descent, which
  you will study at the Observatory."*
- **Fecho:** "Explain this loop in your own words at the Field Journal."

### 4.4 Outfitter's Table: kit revisado

**Aba "New setup"**

| # | Passo | macOS / Linux | Windows (PowerShell) | Windows (CMD) |
| --- | --- | --- | --- | --- |
| 1 | Check Python 3.11+ | `python3 --version` | `py --version` | `py --version` |
| 2 | Create the project's virtual environment | `python3 -m venv .venv` | `py -m venv .venv` | `py -m venv .venv` |
| 3 | Activate it | `source .venv/bin/activate` | `.venv\Scripts\Activate.ps1` | `.venv\Scripts\activate.bat` |
| 4 | Install the tools *into this environment* | `python -m pip install numpy jupyterlab matplotlib` | idem | idem |
| 5 | Start JupyterLab | `python -m jupyter lab` | idem | idem |
| 6 | Run the validation cell in a new notebook (`00-trailhead.ipynb`) | — | — | — |

- **Passos 4 e 5:** depois de ativar o ambiente, `python` é o interpretador
  dele. `python -m pip` e `python -m jupyter` garantem que pacotes e Jupyter
  usem esse interpretador.
- **Nota no PowerShell:** *"If activation is blocked by the execution policy,
  run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` — it only
  affects this terminal window — or use CMD."* Proponho o escopo `Process`
  porque ele não muda a configuração da máquina.

**Aba "I already have Python"**

| # | Passo | Comando (todos os sistemas, com o ambiente ativado) |
| --- | --- | --- |
| 1 | Activate the environment you already use | Comando da aba anterior, conforme o sistema |
| 2 | See what is installed in it | `python -m pip show numpy jupyterlab matplotlib` |
| 3 | Install only what is missing | `python -m pip install <missing packages>` |
| 4 | Run the validation cell in your notebook | — |

- **Sem recriar nada:** se a célula passa, o kit está pronto.

**Célula de validação (as duas abas):**
```python
import sys
import numpy as np
import matplotlib

print("Python     ", sys.version.split()[0])
print("Interpreter", sys.executable)
print("NumPy      ", np.__version__)
print("Matplotlib ", matplotlib.__version__)

assert sys.version_info >= (3, 11), "Python 3.11 or newer is needed"
X = np.array([[1, 2], [3, 4]])
w = np.array([0.5, -1.0])
print(X @ w)  # expected: [-1.5 -2.5]
```

- **Saída esperada:** as versões, o caminho do interpretador e `[-1.5 -2.5]`.
- **Conta conferida:** 1·0,5 + 2·(−1) = −1,5 e 3·0,5 + 4·(−1) = −2,5.
- **`Interpreter`:** mostra **qual** Python o notebook usa. Esse é o erro mais
  comum ("instalei, mas o notebook não acha o NumPy").
- **Instrução final:** *"Copy the output into your Frame the problems
  evidence."*
- **Links do kit:** ficam separados dos recursos pedagógicos (§5.2).

### 4.5 Vocabulário (Word Cards, 20 termos)
machine learning · dataset · feature · label · model · parameter · prediction ·
inference · loss function · optimizer · training · training set · test set ·
supervised learning · unsupervised learning · classification · regression ·
clustering · overfitting · generalization.

- Cada termo tem uma definição de referência curta e uma frase de exemplo do
  dia a dia de engenharia, escritas para o jogo.
- *Optimizer* é definido sem falar em gradiente: "the procedure that adjusts
  a model's parameters to lower the loss".

### 4.6 Atividades e o que contam

| Atividade | Ponto | Persistência | XP |
| --- | --- | --- | --- |
| Kit e validação | Outfitter's Table | Só na visita | Não (a saída vai para a evidência) |
| Learning Loop | Journey Map | Só na visita | Não |
| Classificar 10 cenários | Sorting Crates | Só na visita | Não |
| Materiais e aula com IA | Study Tent, Study Bench | — | Não |
| Word Cards | Vocabulary Line | Só na visita | Não |
| **Frame the problems** (`activeReview`) | Field Journal | Journal (como hoje) | **10**, conclui o lugar |
| **Explain the loop** (`explainWithoutNotes`) | Field Journal | Journal | **20**, mastery |
| **Start your glossary** (`englishPractice`) | Vocabulary Line | Journal | **20**, mastery |

---

## 5. Recursos externos definitivos

Todos foram verificados em 2026-12-03, com HTTP 200 e o título da página
conferido.

### 5.1 Recursos principais do nó (Study Tent, 3 de no máximo 3)

| # | Recurso | Tipo | URL | Nota (texto do jogo) |
| --- | --- | --- | --- | --- |
| 1 | Google for Developers — Introduction to Machine Learning | course | https://developers.google.com/machine-learning/intro-to-ml | "A short official course: what ML is, and supervised, unsupervised, reinforcement and generative learning." |
| 2 | Dive into Deep Learning — Introduction | book | https://d2l.ai/chapter_introduction/index.html | "Read 'Key Components' (data, models, objective functions, optimisation) and 'Kinds of Machine Learning Problems'." |
| 3 | Python Data Science Handbook — What Is Machine Learning? | book | https://jakevdp.github.io/PythonDataScienceHandbook/05.01-what-is-machine-learning.html | "A free book chapter with clear supervised and unsupervised examples; its early chapters also cover Jupyter and NumPy." |

- **Saem do nó:** CS229 (`R.cs229`), que continua no `R` para os lugares que
  já o usam, e MML, que já está na biblioteca.
- **Observação:** o ADR 0014 subiu o limite do schema para 4, por causa da
  biblioteca. O acampamento respeita os 3 do ADR 0013 e o schema **não muda**.
  Ver Q6.

### 5.2 Referências contextuais (fora dos recursos principais, em `studyKits.ts`)

| Onde | Recurso | URL |
| --- | --- | --- |
| Vocabulary Line | Google — Machine Learning Glossary | https://developers.google.com/machine-learning/glossary |
| Outfitter's Table | Python — Virtual Environments and Packages | https://docs.python.org/3/tutorial/venv.html |
| Outfitter's Table | NumPy — Installing NumPy | https://numpy.org/install/ |
| Outfitter's Table | Project Jupyter — Installing Jupyter | https://jupyter.org/install |

- Os comandos de ativação do Windows (`Activate.ps1` e `activate.bat`) e a
  nota sobre a *execution policy* foram conferidos na documentação oficial do
  `venv` (https://docs.python.org/3/library/venv.html).

---

## 6. Arquitetura técnica ajustada

### 6.1 Contratos mínimos em `interiors.ts` (só o palco)

```ts
POINT_KINDS = ['mentor','resources','lesson','practice','archive','english','kit','explorable']
point.widget?: 'learningLoop' | 'labelSorter'   // obrigatório se, e só se, kind === 'explorable'
interior.route?: string[]                        // ids de pontos, para a rota sugerida
```

- **`kit`:** mostra o kit de preparação do lugar, que fica em
  `studyKits.ts`.
- **`explorable`:** mostra **um** dos widgets listados. O enum tem só os dois
  que existem. Um widget novo entra quando um lugar precisar dele.
- **Validação no schema:**
  - `widget` coerente com `kind`;
  - `route` só com ids de pontos existentes.

  Fica mantida a regra do ADR 0014: **nenhum texto pedagógico** em
  `interiors.ts`.

### 6.2 Dados pedagógicos em `src/content/studyKits.ts` (novo)

```ts
STUDY_KITS: Record<PlaceId, {
  setup?:  { fresh: SetupStep[]; existing: SetupStep[]; check: { code: string; expected: string }; links: Resource[] };
  sorter?: { rule: string; cards: { scenario; answer: 'supervised'|'unsupervised'; inputs; labels; task; why }[]; closing: string };
  loop?:   { x: number[]; y: number[]; b: number; wStart: number; wRange: [number, number]; units: {x; y}; stations: {...}[] };
  vocabulary?: { reference: Resource; terms: { term; definition; example }[] };
}>
SetupStep = { title; detail?; commands: { unix?: string; powershell?: string; cmd?: string; all?: string }; note?: string }
```

- Tudo validado com Zod.
- **Por enquanto só `w1-camp` tem entradas.** Não há registro de widgets nem
  plugins: o painel lê o campo de que precisa.
- **Testes de consistência dos dados:**
  - cada ponto `kit` ou `explorable` tem os dados do seu lugar;
  - há 10 cartões, com 5 de cada lado;
  - os 20 termos não se repetem;
  - todos os links são https.

### 6.3 Estado temporário da visita
- O estado vive em **`Room`**, que fica montado enquanto o interior está
  aberto: um `useReducer` com
  `{ route visited, kit: { tab, os, checked }, loop: { w, log }, sorter: { answers }, cards: { drafts, revealed } }`.
- Os painéis recebem a sua fatia. Assim, **trocar de painel não perde nada**.
- **Sair desmonta `Room`** e o estado é descartado. Carregar outra demo,
  importar ou resetar já fecha o interior, e com ele o estado.
- **Nada vai para a store persistida.** O `persist.ts` grava só `name`,
  `journal` e `equipped`. Não há evento novo no journal nem campo novo no save.

### 6.4 Domínio
- **`src/domain/learningLoop.ts`** (novo, puro):
  - `predict(w, b, x)`;
  - `mse(w, data)`;
  - `trialStep(state, data)`, que devolve a tentativa, a decisão e o novo
    passo;
  - `runOptimizer(data, wStart)`, a sequência completa para a animação.
- **`src/domain/prompts.ts`:**
  - entram `sorterPrompt`, `setupHelpPrompt(os, path)` e
    `vocabularyPrompt(terms)`;
  - o `lessonPrompt` deixa de dizer "for Machine Learning" quando o tópico já
    contém "Machine Learning" (Q1).

### 6.5 Interface: extração só do necessário
- `Interior.tsx` (459 linhas) vira a pasta `src/app/interior/`:
  - `Interior.tsx` (Room e estado da visita);
  - `panels.tsx` (os painéis atuais, sem mudança de comportamento);
  - `Kit.tsx`, `LearningLoop.tsx` e `LabelSorter.tsx` (novos);
  - os Word Cards ficam junto do painel `English`.
- **Nada além disso:** nenhuma camada nova.

### 6.6 Motor e arte
- **`interiorView.ts`:**
  - escala mínima de 2× (Q3);
  - *props* com quadros animados, para a fogueira (`frames` e `frameMs`
    opcionais em `InteriorProp`, iluminados uma vez por quadro e guardados);
  - brilho aditivo leve para o tremor da luz, sem re-iluminar a cena.
- **`art/v2/interiors/camp.ts`** (novo):
  - a clareira, o céu e as árvores;
  - os props;
  - o *grade* do crepúsculo;
  - o sprite do Trail Guide.
- **Blockout primeiro:** um pintor `campBlockout`, provisório e com cores
  planas, para validar a composição no jogo. Ele sai quando a arte final
  entra.

### 6.7 O que não muda
- Navegação mapa ↔ interior.
- `enterInterior` e `leaveInterior`.
- IDs e posições no mapa.
- Formato do save.
- Regras de XP, conclusão e mastery.
- `ACTIVITY_XP`, `balance.ts` e os critérios do nó.

---

## 7. Prompts copiáveis

Todos usam o PromptBox atual (Copy e Open) e o estilo de cada assistente.

### 7.1 Study Bench: `lessonPrompt` (existente)
- Com os `topics` novos, o prompt começa assim: "Act as a rigorous
  university-level professor of Machine Learning Fundamentals, and as an
  interactive tutor."
- O resto fica igual: objetivo, tarefa do passo e modo do passo.

### 7.2 Vocabulary Line: `englishPrompt` (existente)
- Sem mudança.

### 7.3 Sorting Crates: `sorterPrompt` (novo)
> You are my Machine Learning tutor. *(learner profile)* I am learning to tell supervised from unsupervised problems.
> Give me 10 short, realistic scenarios from software engineering and business, one at a time. Each scenario must say clearly whether the data comes with labels (the answer to predict) or not. After each one, wait for my answer: supervised or unsupervised, the inputs, the labels (if any) and the task type (regression, classification, clustering, anomaly detection, dimensionality reduction).
> Then correct me, explaining which part of the scenario decides it. Include at least one anomaly-detection case with labels and one without. Keep a score and, at the end, list the patterns I keep missing. Start with the first scenario.

### 7.4 Outfitter's Table: `setupHelpPrompt(os, path)` (novo)
> I am preparing a Python environment for Machine Learning study on **{macOS / Linux · Windows with PowerShell · Windows with CMD}**. **{I am setting it up from scratch · I already have Python and want to validate my existing setup without recreating it}**. The goal: Python 3.11+, a virtual environment, NumPy, JupyterLab and Matplotlib, installed with `python -m pip` into that environment.
> Help me diagnose step by step. Before suggesting anything, ask me for the exact command I ran and its full output. Prefer official tooling (venv, pip) and explain why each fix works. Done means this cell runs in JupyterLab: *(validation cell)*

### 7.5 Vocabulary Line: `vocabularyPrompt(terms)` (novo)
> *(ENGLISH_COACH existente)* Quiz me on these Machine Learning terms, in English: *(20 terms)*.
> For each, ask me to define it in my own words and use it in a sentence about my work. Correct the definition and my grammar, give pronunciation tips for a Brazilian Portuguese speaker when useful, then give a crisper version. Mix the order and come back to the ones I miss.

---

## 8. XP, evidências e mastery (preservados integralmente)

| Passo | XP | Papel | Mudança |
| --- | --- | --- | --- |
| `activeReview` "Frame the problems" | 10 | **Obrigatório**: conclui o lugar e abre a Biblioteca | Nenhuma no XP nem nos critérios. Wording "Set up **or validate**" (Q2) |
| `explainWithoutNotes` "Explain the loop" | 20 | Mastery | Nenhuma |
| `englishPractice` "Start your glossary" | 20 | Mastery | Nenhuma |

- **Evidência do `activeReview`:**
  - continua pedindo **os cinco problemas próprios** (supervised ou
    unsupervised, inputs, target e medida de sucesso) e **o ambiente
    validado**;
  - o Field Journal mostra a tarefa completa acima do formulário, como hoje;
  - o kit lembra de colar a saída da célula.
- **O que não muda:**
  - o único controle automático continua sendo o mínimo de caracteres
    (`EVIDENCE_MIN_CHARS`), como em todo o jogo;
  - sem critério novo e sem XP novo;
  - as habilidades continuam derivadas das evidências.

---

## 9. Escopo de implementação atualizado

Cada etapa termina com testes e verificação no navegador antes da seguinte.

| Etapa | Conteúdo | Validação |
| --- | --- | --- |
| **1. Composição no jogo** | `CAMP` em `interiors.ts` (sólidos, pontos, rota, falas); escala mínima 2×; pintor `campBlockout` de cores planas; os 6 painéis atuais já funcionando; `kit` e `explorable` com painéis "em breve" | Andar nos 9 pontos (teclado, clique e toque) no desktop e em 375×812. **Pausa para você aprovar a composição** |
| **2. Conteúdo e painéis** | `studyKits.ts`; `learningLoop.ts`; painéis Kit, LearningLoop, LabelSorter e Word Cards; "Suggested route"; "Where the trail leads"; estado da visita; prompts novos; ajustes do nó (`topics`, `resources`, wording) | Testes; fluxo completo no navegador; estado mantido entre painéis e descartado ao sair; XP só pelo Field Journal e Vocabulary Line |
| **3. Arte definitiva** | `camp.ts` (clareira, props, crepúsculo, fogueira animada, Trail Guide); prévia em PNG antes de integrar | Prévia aprovada; profundidade (passar atrás da barraca e do cavalete); desempenho no celular |
| **4. Fechamento** | ADR 0015, README, `CONTENT_PLAN.md`, Central | Suíte completa, build, verificação final desktop e mobile |

**Arquivos previstos:**
- **Alterados:**
  - `src/content/interiors.ts`, `journey.ts` e `interiors.test.ts`;
  - `src/domain/prompts.ts` e seus testes;
  - `src/engine/interiorView.ts`;
  - `src/art/v2/interiors/index.ts`;
  - `src/app/Interior.tsx`, que vira a pasta `src/app/interior/`;
  - `src/app/app.css`;
  - `README.md` e `docs/CONTENT_PLAN.md`.
- **Novos:**
  - `src/content/studyKits.ts` e os testes dele;
  - `src/domain/learningLoop.ts` e os testes dele;
  - `src/art/v2/interiors/camp.ts`;
  - `docs/adr/0015-camp-interior.md`.

---

## 10. Testes e critérios de validação

### Automatizados
- **Interiores (generalizado para todos):**
  - schema válido;
  - todos os pontos com posição livre e rota a partir da entrada;
  - o ponto ao alcance em cada posição é o próprio ponto;
  - nenhum ponto ao alcance na entrada;
  - props dentro da sala e sobre área não caminhável;
  - `route` só com pontos existentes;
  - `widget` coerente com `kind`;
  - nenhum texto pedagógico ou link em `interiors.ts`.
- **`studyKits`:**
  - cada ponto `kit` ou `explorable` tem dados;
  - 10 cartões, 5 supervised e 5 unsupervised, todos com `labels`, `task` e
    `why`;
  - existe pelo menos um cartão de anomaly detection em cada caixote;
  - 20 termos únicos;
  - os comandos do kit cobrem unix, PowerShell e CMD, e todo `pip` é
    `python -m pip`;
  - links https.
- **`learningLoop`:**
  - `mse` confere com valores calculados à mão, com `b = 20`:
    `MSE(w=1.0, b=20) ≈ 375.17`, `MSE(w=0.5, b=20) ≈ 1507.67` e
    `MSE(w=1.4967, b=20) ≈ 0.9835`;
  - `predict` é linear;
  - cada tentativa aceita **reduz** a loss, e a loss nunca aumenta;
  - a partir de `wStart`, o final fica a menos de 0,01 do ótimo analítico
    (w* ≈ 1.4967), com `MSE(w, b=20)` abaixo de 1.1;
  - o procedimento termina em no máximo 60 tentativas.
- **Prompts:**
  - os três novos contêm as partes exigidas (labels explícitos, ambos os
    casos de anomaly, o sistema e o caminho escolhidos, os 20 termos);
  - o `lessonPrompt` do acampamento não repete "for Machine Learning".
- **Conteúdo do nó:**
  - 3 recursos;
  - passos, XP e critérios inalterados (teste de regressão contra os valores
    atuais);
  - o total de XP do World 01 continua 470.
- **Save:**
  - o formato e as chaves não mudam;
  - um save anterior carrega igual.

### No navegador (desktop e 375×812)
- **Entrada e saída:**
  - entrar pelo mapa e sair pela trilha, por "Back to the map" e por Esc;
  - o mapa volta igual.
- **Os nove pontos:** alcançáveis com teclado, clique e toque.
- **Estado da visita:** classificar 3 cartões, marcar o kit, mover `w` e
  escrever 2 definições; trocar de painel e voltar, e tudo continua lá; sair e
  entrar, e tudo começa limpo.
- **Learning Loop:** o automático mostra as tentativas e a loss caindo.
- **Evidências:**
  - registrar `activeReview` dá +10 XP, conclui o lugar e abre a Biblioteca
    no mapa;
  - os outros dois passos dão a mastery;
  - recarregar a página mantém o progresso.
- **Prompts:** Copy funciona nos três novos.
- **Celular:** painéis e dock sem estouro.

---

## 11. Decisões que ainda precisam de aprovação

| # | Decisão | Recomendação |
| --- | --- | --- |
| **Q1** | Trocar os `topics` do nó (só texto) e tirar o "for Machine Learning" redundante do `lessonPrompt` | Sim. Corrige o prompt da Study Bench |
| **Q2** | Mudar o texto do `activeReview` de "Set up" para "Set up or validate … (run the validation cell and keep its output)". Os requisitos ficam os mesmos | Sim. Atende quem já tem ambiente sem afrouxar a evidência |
| **Q3** | Escala mínima de 2× em todos os interiores (a câmera segue quando a sala não cabe) | Sim. Sem isso, a sala de 384 px cai para 1× entre 640 e 767 px |
| **Q4** | Dados do Learning Loop: *payload size → response time*, com b = 20 fixo e `w` inicial 0,5 | Sim. Fica no mundo do estudante e já foi verificado |
| **Q5** | O "!" indica o próximo ponto da rota sugerida, só durante a sessão e sem bloquear nada | Sim. Orienta o primeiro lugar do jogo |
| **Q6** | A biblioteca tem 4 recursos (permitido pelo ADR 0014). Voltar para 3, como no ADR 0013? | Fora do escopo do acampamento. Sugiro decidir em separado; o schema não muda agora |
| **Q7** | Etapa 1 com pausa: você aprova a composição no jogo (blockout jogável) antes da arte | Sim, como você pediu |

---

## 12. A jornada do estudante, da entrada à conclusão

1. **Chegada.** No mapa, seleciona *The Learning Problem* e clica em **Enter
   Trailhead Camp**. Abre na trilha, ao entardecer: a fogueira no centro e um
   "!" sobre o Trail Guide.
2. **Orientação.** O Guia apresenta a jornada e a regra de ouro: só a
   evidência dá XP. O painel mostra o objetivo, os 3 passos e a rota
   sugerida. O "!" passa à Outfitter's Table.
3. **Kit.** O estudante escolhe "New setup" ou "I already have Python" e o
   seu sistema (macOS/Linux, PowerShell ou CMD). Segue os passos, roda a
   célula de validação e guarda a saída. Se travar, copia "Stuck? Ask a
   tutor". Se quiser explorar antes, nada o impede.
4. **Learning Loop.** No Journey Map, clica nas estações, gira `w` vendo os
   erros encolherem e a MSE cair, e depois vê o optimizer tentar e comparar
   até chegar perto de w ≈ 1,5. Lê que isso é uma versão simplificada e que o
   Gradient Descent o espera no Observatório.
5. **Sorting Crates.** Classifica 10 cenários pela presença de labels e
   descobre que anomaly detection pode estar nos dois caixotes. Sai com o
   desafio de enquadrar os **seus** cinco problemas.
6. **Estudo.** Na Study Tent, abre o curso do Google, a introdução do D2L e o
   PDSH. Na Study Bench, faz uma aula de revisão ativa com a IA que preferir.
7. **Registro.** No Field Journal, registra "Frame the problems" com os 5
   problemas e a saída da célula. Ganha **+10 XP**, o acampamento fica
   **concluído** e a Biblioteca abre. Depois registra "Explain the loop"
   (**+20 XP**).
8. **Inglês.** Na Vocabulary Line, escreve as próprias definições nos Word
   Cards antes de revelar as de referência, consulta o Google Glossary e faz o
   quiz com a IA. Registra o glossário (**+20 XP**) e alcança a **mastery**.
9. **Partida.** No Trail Signpost, vê as evidências, os níveis de Machine
   Learning e Technical Reading e a seta *"The Great Library — open"*. Sai
   pela trilha e volta ao mapa, com a Biblioteca destravada.

Tudo o que o estudante classificou, marcou ou escreveu nos painéis formativos
continua lá enquanto ele circula pelo acampamento, e é descartado ao sair.
