# Proposta — The Moonwell: `w2-well` · The Deep Well (pré-treino e fine-tuning)

Status: **aprovada** (2026-12-22) · implementada (etapas 1–4, ADR 0035)
Referências: ADR 0008 (itens e equipamento), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0016 (checks e adaptação), ADR 0021 (as pedras: o outro `discovery`), ADR 0024 (salas sob demanda), ADR 0033–0034 (hut e trial), [proposta das pedras](w1-stones-adaptive.md), [proposta do trial](w2-trial-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

É a descoberta opcional do World 02 e a terceira das quatro salas que faltam para fechar o mundo (hut ✅, trial ✅, well, hydra). O trial treina um modelo do zero. O poço faz a pergunta seguinte: **o que acontece quando um modelo já treinado bebe de outro texto?** Tudo cabe nos mecanismos existentes; XP, atividades, skills, pré-requisitos, itens e save não mudam.

## 1. Diagnóstico

- **Nó** (`journey.ts`, W2 `discovery`): **0,5 semana**, título *The Deep Well*. Requer `w2-shrine` (o primeiro `main`) e as **Gradient Gauntlets**, que vêm com `backpropagation` Silver. No mapa, o rótulo é *The Moonwell*.
- **É opcional.** O Titan não o requer. Nada essencial pode morar só aqui.
- **Ordem real de visita:** a skill `backpropagation` é da árvore, então quem chega tem o PyTorch e o loop de treino. **O trial pode não ter sido feito**, e o passo de hoje supõe que sim (*"Take your mini-GPT"*). A sala precisa de um caminho para quem ainda não tem o seu (§4).
- **Atividades** (fixas por tipo): `activeReview` obrigatória (10 XP), `explainWithoutNotes` (20) e `englishPractice` (20) de mastery. Total **50 XP**.
- **O passo obrigatório** junta pré-treino, fine-tuning e comparação, e sugere *"your own notes"* como domínio. Sem um texto padrão nem uma comparação com o treino do zero, "a loss caiu" não prova que o pré-treino ajudou.
- **Sem** checks, kit, interior e widgets. Recursos: `R.gpt2` e `R.hfLlm` (a página inicial do curso), sem nota.
- **Skills:** `transformers` (*"…the transformer block, pretraining"*), `fine-tuning` e `technical-reading` citam o poço. O Bronze de `fine-tuning` inclui LoRA, que é do `w3-archive`: o poço dá só a primeira metade.
- **Fronteira com o World 03:** `w3-archive` (*When to Fine-Tune*) faz LoRA num modelo aberto e decide entre prompt, RAG e fine-tuning. O poço fica no fenômeno, com um modelo que o jogador pode treinar inteiro.

## 2. Objetivos e escopo

**Dentro:**
- **Pré-treino:** prever o próximo token em muito texto. O texto traz as próprias respostas; ninguém rotula nada.
- **Fine-tuning:** continuar o treino a partir dos pesos prontos, com outro texto, menos passos e em geral uma taxa menor.
- **Medir direito:** a mesma validação para as duas rotas, e o treino **do zero** no texto pequeno como comparação.
- **Esquecimento catastrófico:** medir também a validação do texto antigo. Ela piora enquanto a nova melhora.
- **Pouco texto, muitos passos:** overfitting, e por que parar cedo.
- **O vocabulário vem junto:** um caractere que a base nunca viu não tem linha na tabela.

**Só como nomes:** LoRA, instruction tuning, RLHF, leis de escala, *domain-adaptive pretraining*. Entram numa frase ou num `stretch`.

**Fora:** baixar modelos prontos, a biblioteca Transformers, LoRA na prática e a decisão entre prompt, RAG e fine-tuning (`w3-archive`). O jogo **não treina** nada.

## 3. Unidades

| # | Unidade | Passo | `needs` | Adaptação |
| --- | --- | --- | --- | --- |
| 1 | The text is its own teacher (o próximo token como rótulo) | activeReview · Part 1 | loss | intro; reforço: a entropia cruzada à mão da árvore |
| 2 | A base worth keeping (treinar, validar, **salvar os pesos**) | activeReview · Part 1 | loop, gpt | sem o check `mini-gpt`: a rota pelo `gpt.py`; com ele em Strong: `skimWith` |
| 3 | Same weights, new water (continuar o treino; taxa menor; o vocabulário) | activeReview · Part 2 | optimisers | reforço: os otimizadores da árvore |
| 4 | Against a fresh start (a comparação justa) | activeReview · Part 2 | — | `stretch`: repetir com 5.000 caracteres do domínio |
| 5 | What the well forgets (esquecimento; misturar texto antigo) | activeReview · Part 3 | — | `stretch`: misturar os dois textos e medir de novo |
| 6 | Tell it without notes | explainWithoutNotes | — | — |
| 7 | Read a paper's opening | englishPractice | english | reforço: o glossário do shrine |

**Aquecimento:** 5 perguntas, nível **Silver** de `transformers`, válido só na visita (quem entra já tem `backpropagation` Silver).
1. A loss de um modelo que chuta igual entre 65 caracteres? (`ln 65 ≈ 4,17`.)
2. Loss de treino cai e a de validação sobe: que nome tem? (Overfitting.)
3. Numa frase cortada em caracteres, qual é o rótulo de cada posição? (O caractere seguinte.)
4. O que acontece com os pesos se `lr = 0`? (Nada.)
5. Uma loss de validação de `1,57`: que perplexidade? (`e^1,57 ≈ 4,8`.)

## 4. Desafio e entregáveis

O passo obrigatório vira **três partes**, com o mecanismo das pedras e do yard.

| Parte | Entregável |
| --- | --- |
| **Part 1 — The base** | Um modelo de caracteres pré-treinado no *tiny Shakespeare*, com os pesos salvos: o mini-GPT do trial, ou o `gpt.py` da aula reduzido (C = 128, 4 cabeças, 4 camadas, contexto 128). A loss de validação **nos dois textos** antes de qualquer ajuste. |
| **Part 2 — The second water** | Fine-tuning num texto pequeno (*Alice's Adventures in Wonderland*, ou um texto próprio com a fonte), dividido 90/10. A mesma arquitetura treinada **do zero** no mesmo texto, com os mesmos passos. As duas curvas de validação num gráfico. |
| **Part 3 — What was kept, what was lost** | A validação do Shakespeare depois do fine-tuning, comparada com a da Part 1. Amostras com os mesmos prompts e a mesma semente, antes e depois. Um parágrafo sobre o que mudou. |

**Conclusão** (`completion` atualizado): as três partes gravadas.

**Quem não fez o trial** usa o `gpt.py` como código dado: a entrega aqui é a comparação, não o bloco. O check diz qual rota foi usada, e isso não conta como evidência do trial.

**A experiência foi rodada de verdade** em 2026-12-22, com a configuração acima (824.897 parâmetros), lote 32, GPU de um Apple M5 (MPS):

- **Pré-treino:** 5.000 passos em 82 s. Validação no Shakespeare **1,569**; em *Alice*, sem ajuste, **1,982**.
- **Texto do domínio:** o eBook 11 do Project Gutenberg, sem cabeçalho e rodapé. Aspas, travessões e parênteses foram trocados por sinais que a base conhece, e 65 caracteres sem equivalente saíram. Ficam 143.777, sendo 129.399 de treino.

| Passos | Fine-tuning, `lr` 3e-4: *Alice* / Shakespeare | Do zero, `lr` 1e-3: *Alice* |
| --- | --- | --- |
| 0 | 1,982 / 1,569 | — |
| 50 | 1,485 / 1,775 | 2,556 |
| 100 | 1,408 / 1,809 | 2,460 |
| 250 | 1,350 / 1,894 | 2,250 |
| 500 | **1,345** / 2,030 | 1,770 |
| 1.000 | 1,415 / 2,264 | **1,537** |

Três leituras: 50 passos de fine-tuning já batem 1.000 do zero; o Shakespeare piora a cada passo; e depois de 500 passos o fine-tuning começa a decorar *Alice*. Com só 5.000 caracteres de domínio, nenhuma das duas rotas presta: com `lr` 1e-3, o fine-tuning já está em 2,511 após 50 passos, **pior que a base sem ajuste**.

**Misturar resolve quase tudo.** Com um lote de Shakespeare a cada dois, e os mesmos 1.000 passos, *Alice* chega a **1,345** e o Shakespeare fica em **1,591** (era 1,569). O melhor valor em *Alice* é o mesmo, e a base quase não esquece; o preço é o dobro de passos e ter o texto antigo à mão. É o Strong da Part 3.

**Ajustar só a última camada** (o layer norm final e a saída) para em 1,581 após 1.000 passos: melhor que nada, pior que ajustar tudo. Entra como `stretch` da unidade 3 e prepara a pergunta do `w3-archive`, quantos números é preciso mudar.

É uma semente só, numa máquina só. A etapa 2 repete com três sementes antes de o texto do jogo citar qualquer número, e mede o tempo em CPU.

## 5. Conceito visual e narrativa

**Um poço raso visto de cima, fundo demais por dentro.** Uma clareira pequena, fechada por pinheiros, com a bacia de pedra do mapa no centro, cheia de luz, sob o arco com a lua crescente. A água é texto: letras claras sobem devagar do fundo. É o **oceano** do pré-treino. Ao lado, uma **taça de prata** recebe água de outra fonte, âmbar: o domínio estreito. Quando a taça é vertida, o âmbar tinge a superfície e parte das letras antigas se apaga.

**Para não repetir** a clareira noturna do trial: aqui não há estrado nem totens. A luz vem **de baixo**, da água, e o chão é de lajes molhadas e musgo com reflexos.

**Paleta:** a pedra e o `neon` do poço no mapa, o `plaster` da lua, o âmbar `gold` da taça e o verde-escuro dos pinheiros.

**Frase-tema:** *"The deep water taught it to speak. The cup teaches it an accent."*

## 6. Layout, dimensões e pontos

**320 × 208**. Entrada ao sul. A bacia ocupa o centro e é colisão.

```
   Tide Shelf ◆         ☾ arco da lua ☾        Drift Bottles ◆
   Bucket Winch ◆      ( THE MOON POOL ◇ )      Echo Stone ◆
                       (The Well Keeper)
   Rope Desk ◆          ◇ The Silver Cup        Mooring Slab ◆
                      ── trilha sul (saída) ──
```

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `well-keeper` | mentor | The Well Keeper | |
| `moon-pool` | explorable | The Moon Pool | `moonPool` |
| `silver-cup` | explorable | The Silver Cup | `silverCup` |
| `tide-shelf` | resources | Tide Shelf | |
| `rope-desk` | lesson | Rope Desk | |
| `mooring-slab` | practice | Mooring Slab | |
| `echo-stone` | english | Echo Stone | |
| `drift-bottles` | archive | Drift Bottles | |
| `bucket-winch` | **kit** | Bucket Winch | |

**Rota sugerida:** Well Keeper → Moon Pool → Silver Cup → Bucket Winch → Tide Shelf → Rope Desk → Mooring Slab → Echo Stone → Drift Bottles.

**Ponto `kit`:** nada a instalar. A célula mostra versões e dispositivo, baixa os dois textos uma vez para `data/`, faz a troca de caracteres e imprime os tamanhos e o que foi descartado. O caminho *fresh* manda ao Potting Bench da árvore.

## 7. NPC: The Well Keeper

Quem cuida da corda e do balde: fala pouco e mede tudo duas vezes, uma em cada água. Painel padrão de mentor (passos, rota adaptada, aquecimento, estado de cada parte).

Falas:
- *"Everyone looks at the new water. I also measure the old."*
- *"Nobody labelled the ocean. The next word was always there."*
- *"Pour slowly. A small cup can still drown a good memory."*
- *"Better than what? Start one from nothing, then tell me."*

18 × 28, quatro poses na arte final: de pé, respirando, piscando e **puxando a corda**, quando a água da bacia ondula.

## 8. Widgets

**Dados:** um modelo menor que o do jogador, de propósito: uma **tabela de bigramas** de 27 × 27 (espaço e a–z), treinada por descida de gradiente sobre as contagens dos mesmos dois textos. Ela mostra todos os fenômenos da §4, é determinística e recalcula em menos de um segundo. A tela diz: *"A toy that sees one letter back. Yours sees 128."*

O repositório guarda só as **contagens** (tabelas de inteiros), não os textos. O gerador `scripts/well-data.ts` (com `--check`) treina a partir delas. As contagens saem de um script à parte, que baixa os textos e confere o hash; ele não roda no CI. Funções puras em `domain/bigram.ts`.

Protótipo em Python, lote completo, taxa 50. Perdas sempre em validação; os números finais saem do gerador.

### 8.1 `moonPool` — The Moon Pool

- **Next letter:** o texto como professor. Uma previsão antes de revelar: depois de `q`, a base dá **0,973** a `u`; depois de `t`, 0,355 a `h` e 0,303 ao espaço.
- **Depth:** quanto texto a base bebeu, sempre com 300 passos. O chute uniforme é `ln 27 = 3,296`.

  | Caracteres de treino | Loss de treino | Validação | Perplexidade |
  | --- | --- | --- | --- |
  | 100 | 1,199 | 5,322 | 204,9 |
  | 1.000 | 2,089 | 2,694 | 14,8 |
  | 10.000 | 2,216 | 2,390 | 10,9 |
  | 100.000 | 2,270 | 2,347 | 10,5 |
  | 953.622 | 2,308 | 2,321 | 10,2 |

  A linha: *"A shallow well remembers. A deep one learns."* Com 100 letras, a loss de treino é a menor da tabela e a de validação é pior que o chute.

### 8.2 `silverCup` — The Silver Cup

A base (1.000 passos no Shakespeare) começa em 2,317 no Shakespeare e 2,291 em *Alice*.
- **Pour:** 5.000 letras de *Alice*, passo a passo, a partir da base e do zero. Após 3 passos: **2,274** contra 2,649. Após 300: 2,298 contra 2,308. A vantagem é grande no começo e quase some.
- **Cup size:** o melhor ponto da validação para taças de 200, 1.000, 5.000 e 120.919 letras. Com 200, a base ajustada piora em todos os pontos medidos (2,365 já no terceiro passo).
- **Forget:** as duas águas medidas juntas. Com 5.000 letras e 30 passos, *Alice* vai a 2,280 e o Shakespeare sobe de 2,317 a **2,388**. Misturando metade de texto antigo: 2,267 e 2,333. O widget pede a previsão antes: "which line will rise?".

Os dois terminam com uma referência e um prompt para o tutor, e não gravam nada.

## 9. Checks, evidências e mastery

| id | Atividade · parte | Meets | Strong |
| --- | --- | --- | --- |
| `base` | activeReview · Part 1 | Base treinada e salva; a rota usada (mini-GPT próprio ou `gpt.py`); validação nos dois textos | Também explica por que a loss no texto novo começa maior, e o que fez com os caracteres fora do vocabulário |
| `adapt` | activeReview · Part 2 | Fine-tuning e treino do zero no mesmo texto, com a mesma validação e os mesmos passos; as duas curvas | Também marca onde cada curva começa a subir e diz em que passo pararia, e por quê |
| `kept-lost` | activeReview · Part 3 | A validação do texto antigo antes e depois; amostras com o mesmo prompt e semente | Também reduz a perda (menos passos, taxa menor ou texto misturado) e mostra o preço |
| `two-phases` | explainWithoutNotes | O que se aprende no pré-treino, o que o fine-tuning muda, e o que é o esquecimento catastrófico | Também diz quando treinar do zero seria melhor, com um exemplo |
| `paper` | englishPractice | 150 palavras em inglês com a tese principal do GPT-2, nas próprias palavras | Também separa o que o artigo afirma do que ele mostra, e cita um limite |

Meets e strong continuam autoavaliados. O texto `mastery` não muda.

## 10. Skills e progressão

**Sem mudanças** em XP, atividades, skills, itens, pré-requisitos ou save. O lugar dá evidência para `transformers` (a parte de pré-treino), a primeira metade do Bronze de `fine-tuning` e `technical-reading`.

## 11. Readiness e adaptação

| Pré-requisito | Fontes |
| --- | --- |
| `loss` | w2-tree/by-hand → `backpropagation` |
| `loop` | w2-tree/training-loop → `neural-networks` |
| `optimisers` | w2-tree/optimisers → `backpropagation` |
| `gpt` | w2-trial/mini-gpt → `transformers` |
| `english` | w2-shrine/glossary → w2-hut/summary → w1-library/math-reading |

`gpt` é o único que pode faltar com frequência. Ele não bloqueia: troca a rota da unidade 2.

## 12. Recursos e prompts

**Quatro recursos**, conferidos em 2026-12-22 (HTTP 200; títulos lidos nas páginas, exceto o do PDF):
- **GPT-2** (`R.gpt2`, existente, com nota nova): o resumo e a introdução, para a prática de inglês.
- **Hugging Face LLM Course — How do Transformers work?** (`/learn/llm-course/chapter1/4`; nova `hfTransfer`): a seção *Transfer Learning*, e *Architectures vs. checkpoints*.
- **Dive into Deep Learning — Fine-Tuning** (`chapter_computer-vision/fine-tuning.html`; nova `d2lFineTuning`): a seção *Steps*. O exemplo é de imagens; a nota avisa que a ideia é a mesma.
- **karpathy/ng-video-lecture** (`R.ngLecture`, existente): a base de quem não fez o trial.

`R.hfLlm` sai desta lista: é a página inicial do curso, e a nova entrada aponta a página certa.

Referências contextuais: *Alice* no Project Gutenberg (eBook 11, domínio público nos EUA), *Don't Stop Pretraining* (arXiv 2004.10964) no `stretch` da unidade 5, e o capítulo *Scaling Laws* do D2L no da unidade 4.

**Regras do tutor:** não aceitar "a loss caiu" sem a comparação com o treino do zero; pedir sempre as duas validações; pedir a previsão antes da curva; não entregar código pronto.

**Prompts novos:** `moonPoolPrompt` (por que mais texto sobe a loss de treino e baixa a de validação) e `silverCupPrompt` (prever as duas losses num caso novo). `partReviewPrompt` e a ajuda do kit são reaproveitados.

## 13. Integração com o Titan e o World 03

- **A lista "Ready for the Titan?" não muda.** O poço é opcional; incluí-lo mostraria uma lacuna a quem fez tudo o que o Titan pede.
- O fecho do Silver Cup aponta para o `w3-archive`: *"Later, in the archive, you will change far fewer numbers and ask whether you should."*

## 14. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | texto dos passos (três partes, comparação, rota alternativa), 5 checks, recursos, `completion` |
| `content/kits/w2-well.ts` (novo), `schema.ts`, `studyKits.ts`, `shared.ts` | kit WELL, schemas `Pool` e `Cup`, `trialCheck` |
| `interiors.ts` | sala WELL; `WIDGETS` ganha `moonPool` e `silverCup` |
| `domain/bigram.ts`, `scripts/well-data.ts`, `content/wellData.data.ts` (novos) | funções, contagens e gerador em `check:data` |
| `app/interior/` | `MoonPool.tsx`, `SilverCup.tsx`, fatias da visita |
| `domain/prompts.ts` | 2 prompts |
| `art/v2/interiors/well.ts` (novo) | sala, Well Keeper e água animada |
| Docs | ADR 0035, README, esta proposta |

## 15. Plano em etapas

Cada etapa: testes, `tsc -b`, `vite build`, `check:data`, smoke tests, navegador nos quatro tamanhos e **aprovação**. Um PR só, no fim.

1. **Palco e blockout:** os 9 pontos, a bacia como colisão, a Keeper provisória. Prévia `w2-well-blockout.png`.
2. **Conteúdo e kit:** passos, checks, recursos, a célula rodada de verdade, a experiência com três sementes e o tempo em CPU.
3. **Gerador e widgets**, com testes de propriedade:
   - toda linha da tabela soma 1; pesos zerados dão exatamente `ln 27`;
   - o gradiente bate com diferenças finitas; com taxa 0 nada muda;
   - mais texto de treino baixa a validação na tabela *Depth*;
   - no terceiro passo, a base vence o começo do zero em toda taça;
   - no *Forget*, misturar texto antigo reduz a perda no Shakespeare.
4. **Arte final:** prévia aprovada antes de integrar; letras subindo, água ondulando, o âmbar da taça.

## 16. Decisões para revisar

1. **Dois widgets**, um por fase. Alternativa: só o Silver Cup, já que é meia semana.
2. **O treino do zero como comparação obrigatória.** É mais uma rodada curta, e é ela que prova a transferência. Alternativa: deixar no Strong.
3. **Rota para quem não fez o trial**, com o `gpt.py` como código dado. Alternativa: exigir o trial, o que mudaria os pré-requisitos do mapa.
4. ***Alice* como domínio padrão**, com texto próprio permitido. Quem usar notas próprias não deve colar nada confidencial no tutor; o texto do passo avisa.
5. **Widgets com bigramas**, e não com curvas gravadas do mini-GPT: o `--check` consegue recalculá-los em qualquer máquina.
6. **Fora da lista do Titan**, por ser opcional.
7. **Música:** o tema do mapa por enquanto; as variações das quatro salas saem juntas no fim do mundo.

## 17. Riscos e limitações

1. **Os números da §4 vêm de uma semente.** A etapa 2 os repete antes de irem para o jogo. **Repetido na etapa 2** (ADR 0035) com três sementes: as leituras se mantêm, com variação de até 0,03 no fine-tuning.
2. **As duas rotas da tabela usam taxas diferentes** (3e-4 e 1e-3), cada uma razoável para o seu caso. Com 1e-3 nas duas, o fine-tuning ainda vence: 1,369 no melhor ponto medido, contra 1,537.
3. **O melhor ponto é escolhido na própria validação**, então é um pouco otimista. O texto da unidade 4 diz isso.
4. **O bigrama esquece pouco**, porque quase não tem capacidade. O efeito é real, mas menor que no mini-GPT; a tela diz isso.
5. **Tempo em CPU não medido** aqui. **Medido na etapa 2:** 40,5 ms por passo, cerca de 3,5 minutos para a base. O trial mediu 45 ms por passo, o que dá cerca de 4 minutos para a base e 1,5 para as duas rodadas curtas.
6. **O Gutenberg pode mudar o arquivo**, e alguns Pythons não reconhecem o certificado dele; a célula explica como salvar o texto pelo navegador. A célula do kit confere o tamanho e avisa, sem parar.

> **Nota da etapa 3 (2026-12-22).** Os números finais dos widgets estão no ADR 0035. O gerador
> tira os apóstrofos dos dois textos (o protótipo tirava só os de *Alice*), então a base lê 949.422
> letras e algumas perdas mudaram em até 0,014. A estação *Forget* usa a xícara maior, não a de 5.000 letras.
