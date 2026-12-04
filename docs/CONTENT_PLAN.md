# Proposta de conteúdo real — distribuição dos 42 lugares

Status: **aprovada e implementada** em 2026-12-03 — ver `docs/adr/0013-real-learning-content.md`.

Os títulos dos lugares estão em inglês porque esse é o idioma da interface. As explicações estão em português.

## 1. O que existe hoje

| Peça | Como funciona hoje | Restrição para a proposta |
|---|---|---|
| Lugares | 6 mundos × 7 lugares. Cada lugar é um prédio fixo do mapa (`place`) e tem um tipo: checkpoint, 2 main, side, discovery, challenge e boss. | Os 42 IDs, posições e caminhos **ficam iguais**. Mudar a quantidade exigiria arte nova em cada região. |
| Pré-requisitos | São gerados por uma regra única: checkpoint → main 1 → main 2. Side e discovery abrem após o main 1, e o challenge após o main 2. O boss pede main 1, main 2 e challenge. | A regra está em `journey.ts`, não no mapa, então pode virar dado por mundo (ver seção 4). |
| Atividades | Cada tipo de lugar tem atividades fixas: as obrigatórias concluem o lugar e as de domínio o dominam. O XP de cada atividade está em `balance.ts`. | Hoje o texto de cada atividade é genérico. Falta dizer **o que fazer** em cada lugar. |
| Skills | 22 skills em 4 grupos. Bronze, Silver e Gold têm critérios genéricos (explicar / resolver + implementar / ensinar + comparar + defender). A avaliação é independente da conclusão dos lugares. | Faltam critérios específicos por skill. |
| Itens | 6 relíquias, uma por boss, que abrem o mundo seguinte. 6 equipamentos, ganhos com skill em Silver, que abrem **só** lugares opcionais (side ou discovery). | Um lugar bloqueado por item nunca pode ser pré-requisito, então **não pode guardar conteúdo essencial**. |
| Bosses | Rubrica de 4 critérios (explain, solve, implement, justify). Cada critério recebe Not yet, Meets ou Strong. A vitória exige todos em Meets e o domínio exige todos em Strong. XP não derrota boss. | Proposta: acrescentar o 5º critério, análise crítica. |
| Saves | O journal guarda eventos por ID de lugar, atividade e skill. Eventos inválidos são ignorados, não quebram o save. Há um sistema de migrações versionado. | Manter os IDs dos lugares e dos itens. Mudar IDs de skills ou critérios exige migração. |

## 2. Princípios da distribuição

- Os 89 tópicos do plano entram em **6 lugares de ensino por mundo**, cerca de 2 a 3 tópicos por lugar. Cada lugar reúne um assunto coeso: “álgebra linear” agrupa vetores, matrizes e operações, em vez de criar três lugares rasos.
- O **checkpoint deixa de ser só revisão**. Ele vira a porta de entrada do mundo: faz a revisão espaçada do mundo anterior e ensina o tópico-ponte para o novo.
- **Projetos integradores** ficam no **challenge** de cada mundo, com complexidade crescente:
  1. ML do zero;
  2. Transformer didático;
  3. Enterprise RAG;
  4. Sistema multiagente;
  5. Framework de avaliação;
  6. Infraestrutura local e pesquisa aplicada.

  O boss pede uma entrega maior, que junta o mundo inteiro.
- **Conteúdo essencial nunca fica atrás de item.** Em cada mundo, o único lugar bloqueado por equipamento guarda um aprofundamento coerente com a skill que o abre. Exemplo: a Vector Lens (Linear Algebra Silver) abre Clustering, que é geometria de distâncias.
- **Inglês é transversal.** Cada lugar tem uma tarefa de inglês ligada ao tópico. As tarefas vão crescendo de vocabulário e leitura para explicação espontânea, depois discussão de arquitetura e, por fim, apresentação. Ver a seção 6.
- **Sem exercícios triviais de programação.** Você já é sênior. Os exercícios práticos focam a matemática, os mecanismos dos modelos e decisões de arquitetura de IA. A experiência em .NET, PostgreSQL, Redis e Azure entra quando ajuda (pgvector, cache, observabilidade, deploy).
- **Ritmo.** Com 1h30–2h por dia, são cerca de 10–14 h por semana e 8–9 semanas por mundo, ou seja, mais ou menos 1 lugar a cada 1–1,5 semana. Descanso não é penalizado e não existem streaks.

## 3. Distribuição proposta

Legenda: **[req]** = exigido antes do boss · **[opc]** = opcional · **[item]** = aberto por equipamento.

### World 01 — The Foundations (~8 semanas)
Boss: **The Mathematical Guardian**

| # | Lugar (prédio) | Tipo | Título proposto | Tópicos do plano | Projeto / entrega principal | Inglês |
|---|---|---|---|---|---|---|
| 1 | `w1-camp` (acampamento) | checkpoint [req] | **The Learning Problem** | Machine Learning Fundamentals, Supervised Learning, Unsupervised Learning, The Learning Loop, Python, NumPy and Jupyter | O ciclo dados → modelo → loss → otimizador; montar ou validar o ambiente NumPy/Jupyter | Começar o glossário técnico pessoal (vocabulário de ML) |
| 2 | `w1-library` (biblioteca) | main [req] | **Vectors and Matrices** | Linear Algebra, Vectors and Matrices, Matrix Operations | Produto escalar, multiplicação e transposição à mão e em NumPy; matriz como transformação (3Blue1Brown) | Ler um capítulo de *Mathematics for ML* e resumir em inglês |
| 3 | `w1-observatory` (observatório) | main [req] | **Gradients and Descent** | Derivatives and Gradients, Loss Functions, Gradient Descent | Derivar MSE e cross-entropy; implementar gradient descent e comparar learning rates | Explicar gradient descent em voz alta por 2 minutos, sem roteiro |
| 4 | `w1-cottage` (chalé) | side [req] | **Probability and Statistics** | Probability, Statistics | Distribuições, esperança, variância, Bayes; MLE como origem da loss | Ouvir uma aula do CS229 e anotar os termos novos |
| 5 | `w1-yard` (pátio) | challenge [req] | **Models from Scratch** | Regression, Classification, Overfitting and Underfitting, Generalization, Model Evaluation | **Projeto 1:** regressão linear e logística com seu próprio GD; split treino/val/teste, métricas e curva de overfitting por grau polinomial | Apresentação de 5 min em inglês sobre o projeto |
| 6 | `w1-stones` (pedras) | discovery [opc][item: Vector Lens] | **Clusters in the Stones** | Unsupervised Learning, Clustering | k-means do zero, escolha de k e limites do método | Escrever um post curto em inglês comparando supervisionado e não supervisionado |
| 7 | `w1-guardian` | boss | **The Mathematical Guardian** | o mundo todo | Explicar como um modelo aprende, resolver exercícios de matemática sem consulta, implementar e avaliar a generalização | Defesa oral em inglês |

Lugares com interior jogável: `w1-camp` (Trailhead Camp: kit de ambiente, Learning Loop, Sorting Crates e word cards; ADR 0015) e `w1-library` (The Great Library; ADR 0014). O que se faz dentro deles dura só a visita; XP e conclusão continuam vindo só das evidências.

### World 02 — The Neural Universe (~9 semanas)
Boss: **The Transformer Titan**

| # | Lugar | Tipo | Título | Tópicos | Projeto / entrega | Inglês |
|---|---|---|---|---|---|---|
| 1 | `w2-camp` (bosque das lanternas) | checkpoint [req] | **From Lines to Neurons** | Perceptrons (+ revisão do World 1) | Perceptron como regressão logística com degrau; o problema do XOR | Revisão do World 1 explicada em inglês sem notas |
| 2 | `w2-shrine` (santuário) | main [req] | **Layers and Activations** | Neural Networks, Activation Functions, Forward Propagation | Forward pass de um MLP em NumPy; comparar ReLU, sigmoid e tanh | Vocabulário: ler o capítulo de MLP do *Dive into Deep Learning* |
| 3 | `w2-tree` (árvore) | main [req] | **Backpropagation** | Backpropagation, Optimization Algorithms, Deep Learning | Autograd mínimo (estilo micrograd); SGD, Momentum e Adam; treinar uma rede em PyTorch | Explicar a regra da cadeia numa rede de 2 camadas, gravado |
| 4 | `w2-hut` (cabana) | side [req] | **Tokens and Embeddings** | Tokenization, Embeddings | Tokenizer BPE simples; explorar similaridade num espaço de embeddings | Ouvir uma palestra sobre tokenização e resumir |
| 5 | `w2-trial` (arena) | challenge [req] | **Attention, Built by Hand** | Attention Mechanism, Query/Key/Value, Self-Attention, Transformer Architecture | **Projeto 2:** Transformer didático (mini-GPT de caracteres) com self-attention implementada por você, guiado por *The Illustrated Transformer* | Apresentação de 5 min: “How a transformer block works” |
| 6 | `w2-well` (poço) | discovery [opc][item: Gradient Gauntlets] | **The Deep Well** | Pretraining, Fine-Tuning (fundamentos) | Treinar um LM minúsculo e depois fazer fine-tuning num domínio; comparar | Ler o resumo e a introdução de um paper (GPT-2 ou BERT) e explicar |
| 7 | `w2-hydra` | boss | **The Transformer Titan** | o mundo todo | Explicar backprop e attention, derivar gradientes, implementar um bloco Transformer e criticar escolhas de arquitetura | Defesa oral em inglês |

### World 03 — The LLM Frontier (~9 semanas)
Boss: **The Knowledge Devourer**

| # | Lugar | Tipo | Título | Tópicos | Projeto / entrega | Inglês |
|---|---|---|---|---|---|---|
| 1 | `w3-camp` (caravana) | checkpoint [req] | **Talking to Models** | LLM APIs, Context Windows (+ revisão do World 2) | Tokens, custo, temperatura e top-p; limites de contexto medidos na prática | Revisão do Transformer em inglês sem notas |
| 2 | `w3-scriptorium` (scriptorium) | main [req] | **Prompts, Schemas and Tools** | Prompt Engineering, Structured Outputs, Function Calling, Tool Calling | Saída JSON validada com schema; uma função chamada pelo modelo com tratamento de erro | Escrever um prompt de sistema em inglês e defendê-lo |
| 3 | `w3-mill` (moinho) | main [req] | **The Retrieval Mill** | RAG Architecture, Embeddings in Practice, Vector Databases, Document Chunking | Pipeline RAG sobre seus documentos com pgvector; comparar estratégias de chunking | Explicar RAG para um colega não técnico (gravado) |
| 4 | `w3-stall` (barraca) | side [opc] | **Models at Home** | Local Models | Rodar um modelo aberto local (Ollama/llama.cpp) e comparar qualidade, latência e custo com um hospedado | Ler e resumir a documentação de um runtime local |
| 5 | `w3-sphinx` (esfinge) | challenge [req] | **The Sphinx’s Questions** | Retrieval Strategies, Reranking, Hybrid Search, LLM Application Architecture | **Projeto 3:** Enterprise RAG com busca híbrida, reranking, citações e avaliação de recuperação (recall@k, fidelidade) | Apresentação de arquitetura em inglês (10 min) |
| 6 | `w3-archive` (arquivo) | discovery [opc][item: Prompt Climbers] | **When to Fine-Tune** | Fine-Tuning (prático) | LoRA num modelo pequeno; nota de decisão: prompt vs RAG vs fine-tuning | Escrever a nota de decisão em inglês |
| 7 | `w3-spire` | boss | **The Knowledge Devourer** | o mundo todo | Aplicação de LLM completa: recuperação, ferramentas e avaliação | Defesa oral em inglês |

### World 04 — Agentic Realms (~8 semanas)
Boss: **The Autonomous Overlord**

| # | Lugar | Tipo | Título | Tópicos | Projeto / entrega | Inglês |
|---|---|---|---|---|---|---|
| 1 | `w4-camp` (porto) | checkpoint [req] | **Workflows before Agents** | Agentic Workflows (+ revisão do World 3) | Padrões de workflow (chaining, routing, parallelization, evaluator-optimizer); quando *não* usar agente | Revisão de RAG em inglês sem notas |
| 2 | `w4-forge` (forja) | main [req] | **The Tool Forge** | Agent Architecture, Tools and Actions, MCP | Loop de agente do zero, sem framework; expor uma ferramenta própria via servidor MCP | Ler a especificação do MCP e explicar o protocolo |
| 3 | `w4-lighthouse` (farol) | main [req] | **The Long Watch** | Planning and Execution, Agent Memory, Context Management, State Management | Agente que planeja, executa e verifica uma tarefa longa, com memória e estado persistidos | Discussão de arquitetura: estado do agente vs estado do sistema |
| 4 | `w4-roost` (ninho no penhasco) | side [req] | **Watchers on the Cliff** | Human-in-the-loop, Reliability and Guardrails | Aprovações humanas, permissões por ferramenta, limites de orçamento e validação de saídas | Explicar em inglês os limites de autonomia que você escolheu |
| 5 | `w4-relay` (estação de revezamento) | challenge [req] | **The Relay of Agents** | Multi-Agent Systems, Agent Orchestration | **Projeto 4:** sistema multiagente (orquestrador + especialistas) com handoffs e rastreio | Apresentação de 10 min sobre a arquitetura multiagente |
| 6 | `w4-shrine` (santuário submerso) | discovery [opc][item: Tide Suit] | **The Sunken Autonomy** | Autonomous Workflows | Agente em segundo plano com agendamento, retomada e autocorreção | Post em inglês: riscos e benefícios da autonomia |
| 7 | `w4-kraken` | boss | **The Autonomous Overlord** | o mundo todo | **Autonomous Agent** com ferramentas, permissões, contexto, tarefas em várias etapas e limites de autonomia | Defesa oral em inglês |

### World 05 — The Production Empire (~9 semanas)
Boss: **The Production Colossus**

| # | Lugar | Tipo | Título | Tópicos | Projeto / entrega | Inglês |
|---|---|---|---|---|---|---|
| 1 | `w5-post` (posto) | checkpoint [req] | **Blueprints of an AI System** | AI System Architecture (+ revisão do World 4) | Arquitetura de referência: gateway, orquestração, recuperação, avaliação e telemetria, ligando com microsserviços | Revisão de agentes em inglês sem notas |
| 2 | `w5-foundry` (fundição) | main [req] | **The Evaluation Foundry** | LLM Evaluation, Evaluation Datasets | **Projeto 5:** framework de avaliação de LLM (golden set, LLM-as-judge calibrado, testes de regressão no CI) | Ler um paper de avaliação e explicar a metodologia |
| 3 | `w5-hall` (salão de controle) | main [req] | **The Watch Hall** | Observability, Tracing, Monitoring | Tracing com OpenTelemetry nas chamadas de LLM e ferramentas; painel de qualidade, custo e latência | Conduzir um post-mortem simulado em inglês |
| 4 | `w5-scrap` (ferro-velho) | discovery [req] | **The Scrapyard Breach** | Prompt Injection, AI Security, Data Privacy | Reproduzir injeção direta e indireta; mitigar; tratar dados pessoais (PII) | Escrever o relatório de segurança em inglês |
| 5 | `w5-line` (linha de produção) | challenge [req] | **The Production Line** | Deployment, Scalability, Resilience, Latency Optimization, Cost Optimization, Production Readiness | Deploy (Azure) com retries, fallbacks, limites, orçamento de custo e latência e um checklist de prontidão | Apresentação do runbook em inglês |
| 6 | `w5-booth` (cabine) | side [opc][item: Thermal Coat] | **Routing and Caching** | Caching, Model Routing | Cache semântico (Redis) e roteamento entre modelos validado pela suíte de avaliação | Discussão de trade-offs custo vs qualidade em inglês |
| 7 | `w5-colossus` | boss | **The Production Colossus** | o mundo todo | Projetar, implementar, avaliar e operar uma aplicação considerando confiabilidade, segurança, custo, desempenho e manutenção | Defesa oral em inglês |

### World 06 — Beyond Intelligence (~9 semanas)
Boss: **The Final Intelligence**

| # | Lugar | Tipo | Título | Tópicos | Projeto / entrega | Inglês |
|---|---|---|---|---|---|---|
| 1 | `w6-camp` (acampamento estelar) | checkpoint [req] | **How Research Works** | Scientific Research (+ revisão do World 5) | arXiv, conferências, reprodutibilidade; montar a rotina de leitura | Revisão de produção em inglês sem notas |
| 2 | `w6-lens` (lente) | main [req] | **Reading the Papers** | Reading AI Papers, Research Methodology | Leitura em 3 passadas; resumo crítico de 1 página; identificar baselines, ablações e ameaças à validade | Clube de leitura: apresentar um paper em 10 min |
| 3 | `w6-compass` (bússola) | main [req] | **Smaller, Faster, Local** | Inference Optimization, Quantization, Model Compression, Local AI Infrastructure | **Projeto 6a:** infraestrutura de IA local (servidor de inferência, quantização int8/int4, benchmark de qualidade vs velocidade) | Explicar quantização sem notas |
| 4 | `w6-tree` (árvore cósmica) | side [opc] | **Eyes and Words** | Multimodal AI, Vision-Language Models | Demo com um VLM (descrição, OCR, perguntas sobre imagens) e avaliação simples | Ouvir uma palestra sobre VLMs e resumir |
| 5 | `w6-stairs` (escadaria) | challenge [req] | **The Applied Research Ascent** | Applied Research | **Projeto 6b:** escolher uma pergunta, reproduzir um resultado publicado e estendê-lo; relatório no formato de paper | Apresentação de 15 min em inglês |
| 6 | `w6-monolith` (monólito) | discovery [opc][item: Star Visor] | **The Monolith’s Riddle** | Advanced Model Architectures, Emerging AI Techniques | MoE, SSMs (Mamba), modelos de raciocínio: comparar com o Transformer | Escrever um ensaio técnico curto em inglês |
| 7 | `w6-singularity` | boss | **The Final Intelligence** | o mundo todo | Investigar uma tecnologia emergente, entender a base científica, reproduzir experimentos e entregar uma contribuição própria | Defesa oral em inglês |

**Conferência:** os 89 tópicos do plano aparecem todos, cada um num lugar principal. Unsupervised Learning e Fine-Tuning aparecem duas vezes, de propósito: primeiro como visão geral e depois na prática.

## 4. Decisões que preciso que você valide

1. **Pré-requisitos por mundo.** Hoje side e discovery são sempre opcionais. Proponho declarar os pré-requisitos por mundo, em dados, para que os lugares essenciais sejam exigidos antes do challenge ou do boss: `w1-cottage`, `w2-hut`, `w4-roost` e `w5-scrap`. Posições e caminhos do mapa não mudam, só a ordem de liberação.
2. **Mudar um item de mundo.** As Prompt Climbers (Prompting Silver) hoje abrem `w4-roost`. Proponho que passem a abrir `w3-archive` (fine-tuning): faz sentido esgotar o prompting antes de partir para fine-tuning. Assim o `w4-roost` (human-in-the-loop e guardrails, que são essenciais) fica livre, e cada mundo passa a ter exatamente 1 lugar opcional aberto por equipamento. A arte das botas continua a mesma.
3. **Inglês com XP próprio.** Proponho uma atividade nova, `englishPractice` (20 XP), como atividade de domínio nos lugares que não são challenge, cada uma com uma tarefa específica. Também um 5º grupo de skills, **Professional English**: Technical Reading & Vocabulary, Listening, Spontaneous Speaking, Technical Explanation, Architecture Discussion e Technical Presentations. O XP total sobe, e a curva de níveis seria reescalada para o último nível continuar perto do fim.
4. **Skills revisadas.** Ficariam em torno de 30 skills: as técnicas ajustadas aos novos lugares, mais as 6 de inglês. Cada uma ganha critérios específicos de Bronze, Silver e Gold, além dos critérios genéricos que já existem. Skills renomeadas recebem migração no save, para que avaliações antigas não se percam.
5. **Boss com 5 critérios.** Explain, Solve, Implement, **Analyse** (análise crítica) e Justify. Com migração: ataques antigos copiam a nota de Justify para Analyse, então quem já venceu continua vencedor.
6. **Campos novos por lugar, todos opcionais no schema.** `objective` (objetivo de aprendizagem), `tasks` (a missão específica de cada atividade, mostrada no painel no lugar do texto genérico), `mastery` (critério de domínio), `resources` (no máximo 3 por lugar) e `weeks` (duração estimada).
7. **Os IDs ficam iguais:** lugares, itens e relíquias. Só os nomes e textos mudam. Os nomes de equipamento podem acompanhar o conteúdo (por exemplo “Vector Lens” continua; “Tide Suit” poderia virar “Autonomy Diving Suit”), mas a arte é a mesma.

## 5. Itens propostos (relação skill → item → lugar aberto)

| Item | Ganho por | Abre | Por que faz sentido |
|---|---|---|---|
| Vector Lens (tool) | Linear Algebra **Silver** | `w1-stones` Clustering | Clustering é geometria de vetores e distâncias |
| Gradient Gauntlets (hands) | Backpropagation **Silver** | `w2-well` Pretraining | Pré-treinar é otimização em grande escala |
| Prompt Climbers (feet) | Prompting & Tool Calling **Silver** | `w3-archive` Fine-tuning | Só se justifica fazer fine-tuning depois de esgotar o prompting |
| Tide Suit (body) | Agent Architecture **Silver** | `w4-shrine` Autonomous Workflows | Autonomia só depois de dominar o loop do agente |
| Thermal Coat (body) | LLM Evaluation **Silver** | `w5-booth` Routing & Caching | Só dá para rotear entre modelos com segurança medindo a qualidade |
| Star Visor (head) | Reading Papers **Silver** | `w6-monolith` Emerging Architectures | Acompanhar a fronteira exige saber ler papers |
| 6 relíquias | Vencer cada boss | O mundo seguinte | Sem mudança |

## 6. Trilha de inglês (progressão)

Mundo a mundo, o foco do inglês cresce assim:

- **W1:** vocabulário e leitura técnica;
- **W2:** ouvir e resumir palestras, explicar mecanismos sem roteiro;
- **W3:** escrever prompts e notas de decisão, explicar para não técnicos;
- **W4:** discussões de arquitetura e trade-offs;
- **W5:** post-mortem, relatório de segurança e runbook;
- **W6:** clube de leitura, ensaio técnico e apresentação no formato de conferência.

Todo challenge tem apresentação em inglês, e todo boss tem defesa oral em inglês.

## 7. Saves e migração

- Os IDs de lugares e itens não mudam, então progresso e equipamentos atuais continuam valendo.
- O save sobe da versão 2 para a 3. A migração renomeia skills nas avaliações e copia Justify para Analyse nos ataques a bosses antigos.
- Atividades novas não invalidam eventos antigos. Uma atividade que deixar de existir num lugar é ignorada, sem quebrar o save. O teste de migração cobre isso.
