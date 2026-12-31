# Proposta — The Scriptorium: `w3-scriptorium` · Prompts, Schemas and Tools

Status: **aprovada** (D1–D6 como propostas) · Quatro etapas prontas: [blockout](w3-scriptorium-blockout.png), [arte final](w3-scriptorium-art.png) · na etapa 2, quatro recursos em vez de cinco (o limite do jogo por lugar; o artigo sobre formatação foi para o Ink Cabinet) · 2026-12-30 · [ADR 0038](../adr/0038-scriptorium-interior.md)
Referências: ADR 0004 (journal e XP), ADR 0016 (checks e adaptação), ADR 0020 (dados pré-calculados e evidência em partes), ADR 0032 (música), ADR 0037 (Caravan Rest), [proposta do Caravan Rest](w3-camp-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

Segue o padrão das salas anteriores: proposta, quatro etapas e um PR no fim. XP, atividades, skills, pré-requisitos, save e as salas prontas não mudam.

## 1. Diagnóstico

- **Nó** (`journey.ts`): `main`, 1,5 semana, abre depois do Caravan Rest. No mapa é *The Scriptorium of Tokens*: um salão de arenito com cúpula de azulejos, arcada iluminada e rolos pendurados.
- **Papel:** da conversa solta ao componente de software. O aluno sai com um prompt medido, uma saída que o código consegue ler e um modelo que usa funções sem mandar nelas.
- **Sem** checks, kit, sala nem widgets.
- **O passo guiado ensina um erro.** Ele manda melhorar o prompt até ele ir bem num conjunto de 20 exemplos, e o mesmo conjunto vira a nota final. Isso escolhe o prompt mais sortudo (§7.1).
- **Também sugere dados do trabalho** (faturas, chamados), o que contradiz a regra do Caravan Rest de não mandar dado de cliente a um provedor.
- **O passo independente junta dois trabalhos:** saída com schema e ferramentas.
- **Segurança aparece só na explicação oral.** Faltam conteúdo não confiável, permissão mínima e aprovação humana.
- **Recurso atual:** só a entrada geral do curso da Hugging Face, que não trata do assunto.

## 2. Objetivos e escopo

**Dentro:**
- montar um conjunto de teste pequeno, com uma parte lacrada, e comparar prompts por ele;
- obter JSON que segue um schema e validar o que o schema não garante;
- escrever o ciclo de ferramentas à mão: o modelo propõe, o código valida, executa e devolve;
- tratar argumento inválido, falha, limite de tentativas e ação que não pode se repetir;
- reconhecer uma instrução escondida no resultado de uma ferramenta.

**Só como nomes:** MCP, chamadas paralelas, busca de ferramentas, juiz por LLM e otimizadores de prompt.

**Fora:** RAG (`w3-mill`), arquitetura de aplicações (`w3-sphinx`) e agentes autônomos (World 04). O ciclo daqui tem poucas voltas e um fim certo.

**Neutro quanto ao provedor,** em Python ou C#. O jogo não chama nenhuma API e nunca pede uma chave.

## 3. O desafio

| Passo · parte | Entregável |
| --- | --- |
| **Guiado · Part 1 — The test set** | 40 exemplos com a resposta certa: 20 de trabalho e 20 lacrados. Pelo menos 4 em cada metade sem um dos valores pedidos. A regra de acerto é escrita antes do primeiro prompt. |
| **Guiado · Part 2 — The prompt log** | Pelo menos cinco versões. Para cada uma: o que mudou, por quê, a nota, e quantos exemplos ela consertou e quebrou. No fim, abrir o lacre uma vez e relatar essa nota. |
| **Independente · Part 1 — The form** | A mesma tarefa em JSON por schema, validada no código. Um campo que pode faltar aceita `null`. Contar à parte: resposta fora do schema, valor errado e valor inventado. |
| **Independente · Part 2 — The errands** | Duas ferramentas, uma que lê e uma que calcula, com argumentos validados, erro devolvido ao modelo e limite de tentativas. Três registros: um que dá certo, um com a ferramenta falhando e um com uma instrução escondida no resultado. |

**Dados:** públicos, inventados ou do trabalho já sem nada que identifique alguém. A tarefa continua sendo uma que o aluno conhece.

**Custo:** seis versões em 20 exemplos mais o lacre são 140 chamadas. Com 1.500 tokens de entrada e 200 de saída em cada uma, dá 210 mil e 28 mil tokens: US$ 0,35 com preços de exemplo de US$ 1 e US$ 5 por milhão. O passo manda fazer essa conta antes, e aceita um modelo local.

## 4. Unidades

| # | Unidade | Passo | Adaptação |
| --- | --- | --- | --- |
| 1 | What counts as right (tarefa, regra de acerto e lacre) | guiado · 1 | reforço: avaliação honesta, no pátio do World 01 |
| 2 | An instruction and its reasons (instruções, contexto, exemplos, formato) | guiado · 2 | |
| 3 | Is it better, or lucky (consertos, quebras e o melhor de muitos) | guiado · 2 | reforço: *The proof*, na balança do Caravan Rest |
| 4 | The form (schema, máscara e campo que pode faltar) | independente · 1 | `stretch`: o formato atrapalha o raciocínio? Dois textos que discordam |
| 5 | The errand (proposta, validação, execução, resultado) | independente · 2 | |
| 6 | When the errand fails (erro que ensina, limite, repetição segura) | independente · 2 | |
| 7 | Whose words are these (instrução escondida, permissão mínima, aprovação) | independente · 2 | `stretch`: trocar as ferramentas para que o ataque não tenha o que fazer |
| 8 | It only asks | explainWithoutNotes | |

**Aquecimento (4 perguntas):** o que 17 de 20 permite concluir; o que acontece com as chances quando uma máscara proíbe quase todos os tokens; por que o conjunto de teste não serve para escolher; quem executa a função. Com as quatro certas, as unidades 1 e 3 podem ser folheadas.

## 5. Conceito visual

**Um salão de escribas no fim da tarde.** Dentro do prédio que o mapa mostra: arenito claro, arcos ogivais ao norte abertos para o céu dourado, e uma cúpula de azulejos `lagoon` que joga um círculo de luz no chão. Fileiras de escrivaninhas baixas, rolos pendurados, potes de tinta e um canal estreito de água azul cortando o piso.

É o oposto da Great Library, escura, de madeira e cheia de livros prontos. Aqui tudo está sendo escrito.

A metáfora: **o escriba nunca sai do salão.** Ele escreve o que pedem, na forma que pedem. Quando precisa de algo de fora, escreve um pedido e o passa pela janela. Quem decide se o mensageiro vai é você.

- **Paleta:** arenito claro, azul `lagoon`, dourado, tinta e papel, com carmim só nos lacres.
- **Movimento:** o círculo de luz com poeira, a água do canal, dois escribas ao fundo escrevendo, um rolo balançando e a prensa.
- **Frase-tema:** *"The scribe only writes. What leaves this hall is your decision."*

**O mentor: The Master Scribe.** Revisa tudo duas vezes e desconfia de texto bonito. Calmo, preciso, de humor seco. 18 × 28, quatro poses: de pé, respirando, piscando e carimbando um lacre.

- *"A perfect form can hold a perfect lie. Check the value, not only the box."*
- *"You improved it ten times? Then show me the page you never opened."*
- *"It did not call your function. It asked. You called it."*

## 6. Sala e pontos

**384 × 224**, porque são dez pontos.

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `master-scribe` | mentor | The Master Scribe | |
| `proof-desk` | explorable | The Proof Desk | `proofDesk` (novo) |
| `stencil-press` | explorable | The Stencil Press | `stencilPress` (novo) |
| `courier-window` | explorable | The Courier's Window | `courierWindow` (novo) |
| `ink-cabinet` | kit | Ink Cabinet | |
| `scroll-wall` | resources | Scroll Wall | |
| `lectern` | lesson | Lectern | |
| `copying-bench` | practice | Copying Bench | |
| `speaking-niche` | english | Speaking Niche | |
| `great-ledger` | archive | Great Ledger | |

**Rota:** Ink Cabinet → Scroll Wall → Lectern → Proof Desk → Stencil Press → Courier's Window → Copying Bench → Speaking Niche → Great Ledger.

**Ink Cabinet (kit):** o validador de schema (Pydantic ou `jsonschema`; em C#, `System.Text.Json` e um validador), uma pasta com `work.jsonl` e `sealed.jsonl`, e um registro de versões. A célula de teste valida um JSON certo e um errado, sem chamar modelo nem ler chave.

## 7. Widgets

O jogo calcula sobre dados fixos. Cada estação pede uma previsão antes de mostrar o resultado. Nada é gravado.

### 7.1 `proofDesk` — The Proof Desk

1. **Two versions.** A versão A acerta 14 de 20 e a B, 17. A B é melhor? O aluno responde e depois vê exemplo por exemplo: ela consertou 5 e quebrou 2. Se as duas fossem iguais, uma diferença assim apareceria em 45% das vezes.

| Consertou | Quebrou | Chance de ver isso com versões iguais |
| --- | --- | --- |
| 3 | 0 | 25% |
| 5 | 2 | 45% |
| 6 | 0 | 3,1% |
| 8 | 1 | 3,9% |

2. **The best of ten.** Dez prompts com a mesma taxa real, 70%. Qual nota terá o melhor?

| Exemplos | 1 versão | 5 versões | 10 versões | 20 versões |
| --- | --- | --- | --- | --- |
| 20 | 70% | 81,5% | 85,0% | 87,8% |
| 50 | 70% | 77,4% | 79,7% | 81,6% |
| 200 | 70% | 73,7% | 74,9% | 75,9% |

   Nenhum prompt melhorou, e o vencedor parece 15 pontos acima do que é. A tela avisa que a conta supõe versões independentes; as reais se parecem, e o efeito costuma ser menor.

3. **The seal.** Três relatos do mesmo trabalho. O aluno escolhe qual número pode ser publicado e o que invalida os outros dois.

### 7.2 `stencilPress` — The Stencil Press

Liga a sala ao Dice Rug: um schema é uma máscara sobre as mesmas chances. Os números são do GPT-2 pequeno, sobre os 50.257 tokens. O campo aceita Rome, Paris, London ou Athens.

1. **The mask.** O texto diz *"The letter came from Rome on Monday. City:"*. Sem máscara, "Rome" tem 1,0% e o modelo prefere abrir aspas. Com ela, 86,4%.
2. **The empty box.** O texto agora é *"The letter came on Monday. City:"*. As quatro opções somavam 0,03% das chances. A máscara obriga a escolher, e sai "London", com 34,8%. O formulário está perfeito, e o valor foi inventado.
3. **The way out.** Acrescentar "unknown" à lista. Neste modelo, ele só recebe 4,1%: a saída precisa existir, mas não basta. É por isso que o conjunto de teste tem casos sem o valor.
4. **What catches it.** Seis respostas para separar: JSON quebrado, fora do schema, dentro do schema com valor errado, inventado, cortado pelo limite de tokens e correto. O que pega cada uma: o parser, o validador, uma regra do código ou só o conjunto de teste.

### 7.3 `courierWindow` — The Courier's Window

1. **Eight errands.** Oito pedidos chegam à janela. Para cada um: executar, devolver um erro que ensine, pedir aprovação ou recusar. Os casos incluem data impossível, ferramenta que não existe, leitura simples, pagamento e uma nota de cliente que diz para mandar a lista de contatos a outro endereço.
2. **How many tries.** Uma ferramenta falha em 20% das vezes. Com 1, 2 e 3 tentativas, sobra 20%, 4% e 0,8% de falha, se as falhas forem independentes. A pergunta seguinte é a que importa: e se o que falhou foi a resposta, depois de o pagamento ter saído?
3. **The long errand.** Cada passo dá certo em 95% das vezes. Em 1, 5, 10 e 20 passos, a tarefa inteira dá certo em 95%, 77,4%, 59,9% e 35,8%.

## 8. Checks

| id | Atividade · parte | Meets | Strong |
| --- | --- | --- | --- |
| `test-set` | guidedExercise · 1 | 40 exemplos com resposta, metade lacrada, 4 ou mais por metade com valor ausente; regra de acerto escrita antes | Também tem um segundo leitor, ou uma segunda leitura sua dias depois, e as discordâncias resolvidas |
| `prompt-log` | guidedExercise · 2 | Cinco versões com motivo, nota, consertos e quebras; o lacre aberto uma vez e relatado com intervalo | Também explica a diferença entre a nota de trabalho e a lacrada |
| `form` | independentExercise · 1 | JSON por schema, validado no código; ausência como `null`; os três tipos de erro contados | Também compara com e sem schema, no mesmo prompt e nos mesmos exemplos |
| `errands` | independentExercise · 2 | Duas ferramentas com validação, erro devolvido e limite; os três registros completos | Também tem uma ação que muda algo, com aprovação e chave contra repetição |
| `it-only-asks` | explainWithoutNotes | Sem notas: quem propõe, quem executa, o que o schema garante e o que não garante, por que o resultado não é confiável | Também mostra um ataque ao próprio código e o que o detém |
| `defence` | englishPractice | O prompt final em inglês claro e dois minutos defendendo cada instrução; três hesitações anotadas | Também cita o exemplo do registro que motivou cada instrução |

## 9. Prontidão

| Pré-requisito | Fontes |
| --- | --- |
| `client` | w3-camp/client |
| `limits` | w3-camp/limits |
| `honest-test` | w1-yard/evaluation → `machine-learning` |
| `uncertainty` | w3-camp/haystack → w1-cottage/distributions → `probability` |
| `generation` | w3-camp/dice → w2-trial/mini-gpt → `transformers` |
| `speaking` | w3-camp/review-talk → w2-trial/presentation → `speaking` |

As salas, os checks e as skills citados já existem.

## 10. Recursos e tutor

Todos abriram em 2026-12-30:

- **Anthropic — Define success criteria and build evaluations** (`platform.claude.com/docs/en/test-and-evaluate/develop-tests`): critério mensurável e conjunto separado.
- **JSON Schema — Creating your first schema** (`json-schema.org/learn/getting-started-step-by-step`).
- **OWASP — LLM01: Prompt Injection** (`genai.owasp.org/llmrisk/llm01-prompt-injection`): a própria página diz que não está claro se existe prevenção à prova de falhas.
- **Simon Willison — The lethal trifecta** (`simonwillison.net/2025/Jun/16/the-lethal-trifecta`): dados privados, conteúdo não confiável e saída para fora.
- **Quantifying Language Models' Sensitivity to Spurious Features in Prompt Design** (arXiv 2310.11324): só o resumo; mudanças de formatação valeram até 76 pontos. Os modelos são de 2023.

**Para a unidade 4 (`stretch`):** *Let Me Speak Freely?* (arXiv 2408.02442), que mede perda de raciocínio com formato restrito, e *Say What You Mean*, da .txt, que aponta prompts diferentes entre os lados e obtém o contrário. A .txt vende geração estruturada, e a nota diz isso.

As páginas de saída estruturada e de ferramentas de Anthropic, OpenAI, Google e Ollama entram como referência no Ink Cabinet. Conferido nelas:

- cada provedor aceita só uma parte do JSON Schema. Na Anthropic, por exemplo, `minimum` e `maximum` dão erro 400, e `minLength` é aceito mas não garantido;
- a OpenAI e o Google avisam que a saída no formato certo ainda pode ter valores errados;
- uma recusa ou o limite de tokens pode interromper a resposta fora do schema;
- a Anthropic recomenda manter o campo obrigatório e aceitar `null`, para o modelo não inventar.

**Regras do tutor:** pedir a regra de acerto antes de comentar um prompt; não reescrever o prompt pelo aluno; perguntar quantos exemplos quebraram, não só a nota; nunca pedir chave nem dado real; mandar abrir a documentação para parâmetros e limites.

## 11. Música e passos

Uma variação do tema do World 03 em sol mixolídio: o cravo copiando em colcheias, como penas no papel, sobre cordas baixas, com o motivo passando de uma voz a outra como um cânone. Passos em pedra. Prévia aprovada de ouvido na etapa 4.

## 12. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | dois passos em partes, 6 checks, 5 recursos |
| `kits/w3-scriptorium.ts` | kit e fatias `drafts`, `stencil` e `courier` |
| `interiors.ts` | sala e três widgets |
| `domain/` | `prompting.ts` (teste de sinais, melhor de várias, tentativas e passos); a máscara usa `sampling.ts` |
| `scripts/` | as chances das cidades, gravadas offline, com resumo e `--check` em `check:data`. O código do GPT-2 sai de `dice-logits.ts` para um módulo comum, e o arquivo do Dice Rug tem de sair igual |
| `app/interior/` | três componentes |
| `audio/` | tema da sala |
| Testes e docs | propriedades, schema, arte, som; ADR 0038, README e esta proposta |

## 13. Etapas

Cada etapa passa pelos testes, pelo navegador nos quatro tamanhos e pela sua aprovação.

1. **Palco e blockout:** sala, dez pontos, mentor provisório.
2. **Conteúdo e kit:** passos, checks, recursos, unidades e prompts.
3. **Gerador e widgets.** Testes: o teste de sinais confere com a soma binomial; o melhor de várias cresce com as versões e cai com os exemplos; a máscara mantém a ordem e soma 1; cada pedido da janela tem uma só resposta defensável.
4. **Arte e música:** prévias aprovadas antes de integrar.

## 14. Decisões para revisar

| # | Decisão | Proposta | Alternativa |
| --- | --- | --- | --- |
| D1 | Conjunto de teste | 40 exemplos, 20 lacrados | Manter 20, mais rápido, sem uma nota final confiável |
| D2 | Quantos widgets | Três, um por tema do nó. É um a mais que nas salas recentes, e a etapa 3 fica maior | Dois: juntar schema e ferramentas num só |
| D3 | Números da prensa | GPT-2 pequeno, com os arquivos que já estão nesta máquina: **nenhum download novo** | Números inventados, com aviso na tela |
| D4 | Dados do exercício | Públicos, inventados ou sem identificação | Manter a sugestão de faturas e chamados reais |
| D5 | Instrução escondida | Um registro obrigatório, contra o próprio código do aluno | Deixar só como explicação |
| D6 | Tempo | Manter 1,5 semana | Subir para 2, o que muda o total do World 03 |

## 15. Riscos

1. **Vinte exemplos lacrados ainda são poucos.** 17 de 20 deixa a taxa real entre 62% e 97%. O passo pede o intervalo junto da nota.
2. **O GPT-2 não segue instruções.** Ele mostra o que a máscara faz, não a taxa de invenção de um modelo atual. A tela diz isso.
3. **As APIs mudam.** O jogo não cita modelos, preços nem limites; manda abrir a página do dia.
4. **Três widgets alongam a visita.** Cada estação cabe em poucos minutos, e a rota aceita parar entre elas.
5. **O exercício de ataque** só usa o código e os dados do próprio aluno, e o texto diz isso.
