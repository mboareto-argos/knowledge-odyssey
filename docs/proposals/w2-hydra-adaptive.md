# Proposta — The Hollow of Many Layers: `w2-hydra` · The Transformer Titan

Status: **aprovada** (D1–D6 como propostas) · todas as etapas prontas: [blockout](w2-hydra-blockout.png), [arte final](w2-hydra-art.png), [depois da vitória](w2-hydra-victory.png), [o Titan](w2-hydra-titan.png), [músicas](game-audio-world2-rooms.m4a) · 2026-12-23 · [ADR 0036](../adr/0036-titan-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0016 (checks e adaptação), ADR 0022 (sala do Guardian, o padrão de sala de boss), ADR 0032 (música), ADR 0034 (trial e "Ready for the Titan?"), ADR 0035 (Moonwell), [proposta do Guardian](w1-guardian-adaptive.md), [proposta do trial](w2-trial-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

É a última sala do World 02 e a segunda sala de boss. Vale a regra do Guardian: aqui **não se aprende nada novo**. A sala prepara os cinco critérios da rubrica, um por ponto, e é dela que se enfrenta o Titan. Rubrica, barra de vida, XP, journal e save **não mudam**.

## 1. Diagnóstico

- **Nó** (`journey.ts`): tipo `boss`, 1 semana, só a atividade `bossPassed`. Como o trial exige a árvore e a cabana, as cinco salas obrigatórias (camp, shrine, tree, hut, trial) já estão concluídas quando o Titan abre. Só o Moonwell, opcional, pode faltar.
- **Prova atual:** explicação oral em inglês; gradientes à mão; um bloco Transformer de memória, testado; a crítica de duas variantes de arquitetura. O passo não diz onde preparar cada parte, contra o que testar o bloco, nem com que orçamento comparar.
- **Recursos:** `R.attention` (sem tipo nem nota) e `R.d2l` (a entrada global do livro inteiro).
- **"Ready for the Titan?"** já existe no painel da Owl Arbiter (`W2_TITAN`, no kit do trial), sem os pontos que preparam cada critério.
- **No mapa:** um monte de raízes e pedra com três pescoços de serpente, a boca da caverna com presas e olhos que acendem. Rótulo: *Lair of the Many-Layered Hydra*. Ativar abre a luta direto, porque o nó não tem sala.
- **Relíquia:** *Attention Core* (`items.ts`).
- **O que o Guardian deixou preso ao World 01:** os tipos de problema das Reckoning Tablets (`PROBLEM_KINDS`) e as falhas do Flawed Ledger são listas fixas, e o título das Tablets está escrito no componente. A sala dele é a única cuja arte muda com a vitória.
- **Música:** cabana, trial, poço e Titan tocam o tema do mapa. O Titan só tem o tema da luta (`hydra2`). As quatro salas também usam o som de passos padrão, de pedra.

## 2. Objetivos e escopo

**Dentro:**
- a sala, com um ponto por critério, e o Titan como mentor;
- dois widgets de ensaio, *solve* e *analyse*, que não gravam nada;
- os testes que o bloco escrito de memória precisa passar;
- a luta aberta de dentro da sala;
- as variações de música e os passos das quatro salas novas do World 02.

**Fora:** mudar rubrica, vida, XP, evidência ou save; corrigir a prova automaticamente; conteúdo novo; os bosses dos Worlds 3 a 6.

## 3. Unidades

Seis unidades, todas no passo `bossPassed`. As cinco últimas são uma revisão dirigida, uma por critério.

| # | Unidade | Critério | Quando um check está *Not yet* |
| --- | --- | --- | --- |
| 1 | How the Titan judges | — | (introdução) |
| 2 | Say it without notes | explain | Volta às Roots of Blame (árvore) para o backprop, às Four Flames (santuário) para as ativações, e ao Gazing Circle (trial) para Q, K e V |
| 3 | Pass the blame by hand | solve | Volta às Roots of Blame para os gradientes, e aos Four Totems para as formas |
| 4 | Grow a block from memory | implement | Volta à parte do projeto do trial que falta (Parts 1 a 3) |
| 5 | Judge two variants | analyse | Volta aos Three Winds (árvore) e à ablação da Part 5 do trial |
| 6 | Defend the budget | justify | Volta à Part 4 do trial: configuração, tempo e curvas |

**Stretch:** derivar o gradiente da atenção em relação aos scores (2); escrever o bloco em 45 minutos (4); repetir um duelo com três sementes próprias (5); defender a escolha que você não fez (6).

**Aquecimento:** cinco perguntas, uma por critério.

## 4. A prova e as evidências

O passo continua um só, e o formulário da luta não muda. O texto da tarefa passa a nomear o ponto de cada parte.

| Critério | Ponto | O que levar como evidência |
| --- | --- | --- |
| **explain** | Whispering Hollow | roteiro e gravação dos 20 minutos em inglês, sem notas |
| **solve** | Shed Scales | a lista cronometrada: acertos, tempo e os erros refeitos |
| **implement** | Regrowth Bed | o bloco escrito sem consulta, os quatro testes passando e um treino curto com a loss inicial e a final |
| **analyse** | Duelling Heads | duas variantes comparadas com o mesmo orçamento: o que mudou, quanto, e o que o resultado não prova |
| **justify** | Questioning Stump | a defesa de profundidade, largura, otimizador e learning rate para um orçamento dado |

**Os quatro testes do bloco** (Regrowth Bed). A referência é `nn.TransformerEncoderLayer(norm_first=True, dropout=0)`, com máscara causal e **os mesmos pesos** copiados para o seu bloco. Rodei os testes do kit (etapa 2) com PyTorch 2.16.0, em float32 na CPU, com um bloco certo e seis defeitos plantados:

| Bloco | Maior diferença contra a referência | Vaza o futuro? | Loss após 300 passos |
| --- | --- | --- | --- |
| certo | 2,4e-07 | não | 2,44 |
| sem máscara | 0,73 | **sim** | **0,55** |
| softmax no eixo errado | 0,96 | **sim** | 2,22 |
| `reshape` sem `transpose` nas cabeças | 1,00 | **sim** | 2,23 |
| escala por `√C` em vez de `√d` | 0,09 | não | 2,45 |
| sem o segundo resíduo | 2,80 | não | 2,39 |
| post-LN no lugar de pre-LN | 0,84 | não | 2,43 |

Daí os testes: (1) a forma da saída; (2) trocar o último token não muda as saídas anteriores; (3) diferença abaixo de 1e-5 contra a referência; (4) a loss cai num treino curto. A tabela mostra por que o teste 2 não basta: **três dos seis defeitos passam por ele**. O teste 4 não reprova nenhum: todos treinam, e o bloco sem máscara termina com a menor loss, porque lê a resposta.

## 5. Conceito visual e narrativa

**Dentro do monte de raízes.** As outras salas do World 02 são clareiras e abrigos **na** floresta. Esta fica **embaixo dela**: uma caverna funda, onde as raízes de todas as árvores se encontram.
- **Ao norte, o Titan:** três pescoços de raiz viva saem da parede de terra. São os do mapa, vistos de perto, com a crista de folhas, a barriga de escamas claras e os olhos dourados.
- **No chão, cinco anéis concêntricos** de raiz, como os de um tronco cortado: as *muitas camadas*. Cada anel é um critério e acende conforme a última luta.
- **Nas paredes, estratos de terra** em faixas de cor, com pedras rúnicas, fungos e raízes finas pendendo do teto.
- **Ao sul, a boca da caverna** com as presas de pedra, por onde entra a luz fria da noite.

**Paleta:** `wood` escuro e terra, `pine` no musgo, `gold` nos olhos, `neon` só nas runas e nos anéis, e `crimson` baixo no fundo da caverna. Contra o tribunal de pedra do Guardian, simétrico e seco, esta é orgânica, úmida e torta.

**Frase-tema:** *"Cut one head and I will ask you to grow it back."*

**Depois da vitória:** as três cabeças pousam no chão, de olhos abertos e calmos; uma fenda se abre no teto e entra a primeira luz do dia do World 02; o *Attention Core* brilha no centro dos anéis.

## 6. Layout, dimensões e pontos

**352 × 224**, com a entrada ao sul. O meio fica livre, para os anéis aparecerem.

```
   Root Archive ◆     ╭ três cabeças ╮      Strata Shelf ◆
                      (  THE TITAN   )
   ◇ Shed Scales      ( ( ( anéis ) ) )     Duelling Heads ◇
     solve            ( ( ( ( ) ) ) )              analyse
   Questioning Stump ◆                      Whispering Hollow ◆
     justify            Regrowth Bed ◆             explain
                          implement
                   ▼▼ boca da caverna (saída) ▼▼
```

| id | kind | Rótulo | widget | Critério |
| --- | --- | --- | --- | --- |
| `titan` | mentor | The Transformer Titan | | todos, e a luta |
| `shed-scales` | explorable | Shed Scales | `reckoningTablets` | solve |
| `duelling-heads` | explorable | Duelling Heads | `duellingHeads` | analyse |
| `strata-shelf` | resources | Strata Shelf | | |
| `questioning-stump` | lesson | Questioning Stump | | justify |
| `regrowth-bed` | practice | Regrowth Bed | | implement |
| `whispering-hollow` | english | Whispering Hollow | | explain |
| `root-archive` | archive | Root Archive | | |

**Rota sugerida:** a ordem da tabela, depois do Titan. O painel do Titan destaca o critério mais fraco. As coordenadas saem na etapa 1.

## 7. O mentor: The Transformer Titan

O próprio boss, como no Guardian. As três cabeças falam como uma só, em turnos:
- *"One head asks. One head answers. One head remembers what was said."*
- *"You have built me once, with the lesson open. Close it, and build me again."*
- *"Fall, and you may return. What is cut here grows back."*

O painel tem a lista "Ready for the Titan?" ligada aos pontos, a rota de revisão, o aquecimento e **"Face the Titan"**.

**Sprite:** cerca de 112 × 80, maior que o Guardian (56 × 72). O motor desenha pessoas de qualquer tamanho. Quatro quadros: dormindo, desperto, falando e pousado depois da vitória.

## 8. Widgets

Nada é treinado nem sorteado no navegador. O gerador `scripts/titan-data.ts` (com `--check`) grava as listas. Os números dos duelos vêm de um treino offline em PyTorch, registrado em `scripts/data/`: o `--check` confere a cópia, mas não refaz o treino.

### 8.1 Shed Scales (solve)

As **Reckoning Tablets**, com outro conteúdo: três listas de 10 problemas e uma difícil, relógio de 25 minutos que não bloqueia nada, respostas com tolerância e a linha de evidência para copiar. Um problema de cada tipo por lista:

| Tipo | Exemplo conferido | Resposta | Ensinado em |
| --- | --- | --- | --- |
| forward com ReLU | x = (1, 2), W₁ = [[1, −1], [2, 1]], b₁ = (0, −1): qual é h₂? | 3 | shrine |
| cross-entropy do softmax | logits (0, 3), classe certa 1ª: qual é a loss? | 3,049 | tree |
| gradiente no logit | a mesma rede: ∂L/∂o₂ = p₂ | 0,953 | tree |
| gradiente num peso da saída | a mesma rede: ∂L/∂W₂[2,2] = p₂·h₂ | 2,858 | tree |
| gradiente num peso escondido | a mesma rede, W₂ = I: ∂L/∂W₁[2,2] = p₂·x₂ | 1,905 | tree |
| ReLU desligada | a mesma rede: ∂L/∂W₁[1,1] | 0 | shrine |
| peso de atenção | scores (2, 0, 4), d = 4: o 3º peso | 0,665 | trial |
| peso com máscara | os mesmos, sem ver o 3º: o 1º peso | 0,731 | trial |
| forma na multi-head | B = 4, T = 128, C = 128, h = 4: quantos números há nos scores? | 262.144 | trial |
| contagem de parâmetros | MLP de 4× com viés, C = 128 | 131.712 | trial |

Cada erro nomeia a sala e o widget onde aquilo foi ensinado. O gerador confere os gradientes por diferença central.

### 8.2 `duellingHeads` — Duelling Heads (analyse)

Cada **duelo** põe duas variantes frente a frente com o mesmo corpus, a mesma divisão e as mesmas sementes. O aluno:
1. **prevê** qual termina com a menor loss de validação, ou se dá empate;
2. **revela** as curvas e a tabela, com a média e a faixa das três sementes;
3. **julga três frases** sobre o resultado: *supported*, *not supported* ou *contradicted*.

O passo 3 é o centro do widget. Ele treina o que a rubrica pede e o que mais se erra: concluir demais de um experimento pequeno.

**Cinco duelos.** A base é a configuração pequena do trial: C = 128, 4 cabeças, 4 camadas, contexto 128, posições aprendidas, pre-LN, AdamW a 1e-3. O corpus é o *tiny Shakespeare*. Medi num protótipo com 1.000 passos e as sementes 1, 2 e 3; cada número é a loss de validação média, com a faixa entre parênteses:

| Duelo | A | B | O que se pode dizer |
| --- | --- | --- | --- |
| **Residuals** — com e sem resíduos | com: **1,733** (1,720–1,741) | sem: 3,361 (3,360–3,362) | Com 4 camadas, sem resíduos o modelo não aprende |
| **Positions** — aprendidas e senoidais | aprendidas: **1,733** | senoidais somadas sem ajuste: 1,891 (1,842–1,921) | A comparação é injusta: ver abaixo |
| **Norm** — pre-LN e post-LN | a 1e-3: **pre 1,733**, post 1,779 | a 3e-3: pre 1,795, **post 1,717** | O vencedor muda com o learning rate |
| **Heads** — 1 e 4 cabeças | 1: 1,719 (1,711–1,726) | 4: 1,733 (1,720–1,741) | As faixas se cruzam: empate aqui |
| **Depth** — larga e funda, com cerca de 830 mil parâmetros | 2 camadas de 180: **1,686** (1,676–1,696), 14 s | 8 camadas de 92: 1,743 (1,741–1,746), 24 s | Neste orçamento curto, a larga ganha e treina mais rápido |

**Resultado final (etapa 3).** Refiz o treino com o script do repositório e a projeção de saída com viés, como no trial. Quatro duelos mantiveram o padrão. Dois mudaram de forma:
- **Heads:** as faixas deixaram de se cruzar. Uma cabeça termina abaixo nas três sementes (1,724 contra 1,741), por uma diferença pequena, e as frases dizem isso.
- **Positions:** o duelo passou a comparar as senoidais com **não ter posição**. Sem o ajuste, empatam (1,883 e 1,877); com `√C`, as senoidais ganham (1,734); contra as aprendidas (1,741), empatam. Assim o empate também é a resposta certa de um duelo.

Os números abaixo e os da tabela são os do protótipo; os do jogo estão no ADR 0036.

Dois duelos contrariam a resposta decorada, e por isso valem a visita:
- **Positions:** as senoidais empatam com **não ter posição nenhuma** (1,886). A causa é a escala: os embeddings começam com desvio 0,02, e a senoide, com amplitude 1, os encobre. Multiplicando os embeddings por √C, como faz o artigo original, elas chegam a **1,755** (1,750–1,759), perto das aprendidas. O widget tem um botão para essa correção.
- **Norm:** o artigo de Xiong et al. mostra que o pre-LN dispensa o warm-up. Num modelo de 4 camadas, sem warm-up, o post-LN treina bem e ganha a 3e-3 nas três sementes. O resultado **não refuta** o artigo, que trata de modelos maiores; ele mostra que "pre-LN é melhor" não vale em qualquer condição.

O duelo **Depth** serve também ao critério *justify*. Os números finais saem do experimento da etapa 3, com o mesmo bloco do trial, e as frases só são escritas depois dele.

## 9. Pontos sem widget

- **Regrowth Bed** (`practice`): a tarefa, os quatro testes e a tabela dos defeitos (§4). O código da conferência copia os pesos para a referência; **o bloco em si não aparece**, só o contrato (entradas, saídas e nomes das camadas).
- **Whispering Hollow** (`english`): os 20 minutos em quatro blocos, com uma frase para cada e o mock oral que já existe: *Blame flows backwards* (backprop), *The bend* (ativações), *Ask, answer, carry* (Q, K e V), *The whole block* (resíduos, normalização, MLP e posições).
- **Questioning Stump** (`lesson`): o examinador cético, com um orçamento sorteado pelo tutor (parâmetros, tempo e hardware) para o aluno defender uma configuração.
- **Strata Shelf** e **Root Archive:** os padrões. O arquivo mostra as tentativas e, após a vitória, o *Attention Core*.

## 10. Prontidão e adaptação

`W2_TITAN` muda para o kit do Titan e ganha os pontos; o trial passa a ler o mesmo mapa, como o yard faz com o do Guardian. Os checks de cada critério **não mudam** (tabela da §13 da proposta do trial), e são eles os pré-requisitos do kit.

O nó não ganha `checks`: a rubrica já faz esse papel. O Moonwell, opcional, só aparece como reforço de *justify*, sem estado.

## 11. Recursos e prompts

**Recursos (4)**, com os links conferidos em 2026-12-23 (HTTP 200):
- **Attention Is All You Need** (`1706.03762`), que já está no nó, agora com tipo e nota: ler a Seção 3 e a tabela de variações do modelo;
- **On Layer Normalization in the Transformer Architecture** (Xiong et al., `2002.04745`): post- contra pre-LN e o papel do warm-up;
- **Dive into Deep Learning — The Transformer Block**, no lugar do livro inteiro;
- **The Annotated Transformer** (Harvard NLP), para conferir **depois** de escrever o bloco.

Referências contextuais, no duelo que cada uma ilumina: *Are Sixteen Heads Really Better than One?* (`1905.10650`) e *The Impact of Positional Encoding on Length Generalization in Transformers* (`2305.19466`).

**Prompts:** `mockOralPrompt` e `examinerPrompt` são reaproveitados. `tabletsPrompt` passa a receber o tema da lista. Novo: `duelPrompt`, em que o aluno desenha uma comparação justa e o tutor procura o que ela não controla.

## 12. Integração com o boss fight

Igual ao Guardian, sem código novo na luta: "Face the Titan" abre o `BossFight` por cima da sala, e ativar o Titan no mapa passa a selecionar o nó, com "Face the Titan" e "Enter The Hollow of Many Layers". A sala abre junto com o Titan.

## 13. Música e passos

Quatro variações do motivo do World 02, em mi dórico, compostas no projeto como as outras:

| Sala | Ideia | Passos |
| --- | --- | --- |
| cabana | íntima: a corda dedilhada e uma caixinha de música | terra |
| trial | cerimonial: tambor grave lento e o motivo em pergunta e resposta | pedra |
| poço | quase parada: sinos com eco longo e o motivo em metade da velocidade | terra |
| Titan | o tema da luta sem a percussão, grave e lento | terra |

Assim a luta do Titan soa como a sala que acordou, como já é com o Guardian. A prévia sai em áudio e só entra depois de aprovada **de ouvido**.

## 14. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | texto do passo e recursos |
| `kits/w2-hydra.ts` (novo), `kits/w2-trial.ts` | o kit e o mapa `W2_TITAN`, que muda de arquivo |
| `domain/reckoning.ts`, `ReckoningTablets.tsx`, `kits/schema.ts` | tipos de problema, título e minutos passam a vir do kit; as listas do Guardian ficam **idênticas**, garantidas pelo `--check` |
| `domain/titan.ts`, `scripts/titan-data.ts`, `titanData.data.ts` | os dez geradores de problema e os números dos duelos |
| `DuellingHeads.tsx`, `visit.ts`, `Interior.tsx`, `prompts.ts` | o widget novo e um prompt |
| `interiors.ts`, `art/v2/interiors/titan.ts` | a sala e a arte, com o estado depois da vitória |
| `score.ts`, `gameSound.ts` | quatro temas e quatro pisos |
| Testes e docs | propriedades, kit, arte; `trial.test.ts` muda onde exige o mapa sem pontos; ADR 0036, README |

## 15. Plano em etapas

Cada etapa passa por testes, `tsc -b`, build, `check:data`, smoke tests e browser em quatro tamanhos (1280 × 900, 375 × 812, 812 × 375 e 667 × 375), e espera **aprovação**. Um PR só, no fim.

1. **Palco e blockout:** sala, oito pontos, Titan provisório, a luta aberta de dentro e o clique no mapa.
2. **Conteúdo e kit:** passo, recursos, unidades, aquecimento, os quatro testes do bloco rodados de verdade, prompts e o mapa do Titan.
3. **Gerador e widgets:** as Tablets por mundo, os dez problemas e os duelos, com testes de propriedade.
4. **Arte e música:** prévias em PNG, antes e depois da vitória, e em áudio, aprovadas antes de integrar.

## 16. Decisões para revisar

| # | Decisão | Proposta | Alternativa |
| --- | --- | --- | --- |
| D1 | O widget de *solve* | Reaproveitar as Reckoning Tablets, com o conteúdo do World 02 | Um widget novo, com mais variedade e mais código |
| D2 | O widget de *analyse* | Um novo, com duelos medidos e frases para julgar | Reaproveitar o Flawed Ledger com relatórios de arquitetura |
| D3 | Nome | A sala é *The Hollow of Many Layers*; o rótulo do mapa e o nome do boss ficam | Dar à sala o rótulo do mapa |
| D4 | O Titan | Três cabeças num sprite só, sendo o mentor | Uma cabeça só fala, e as outras são cenário |
| D5 | A referência do bloco | `nn.TransformerEncoderLayer` com os mesmos pesos | Comparar só com o próprio bloco do trial |
| D6 | A música das quatro salas | Entra no PR do Titan | Um PR separado |

## 17. Riscos e limitações

1. **A prova continua autoavaliada** (ADR 0004). As Tablets conferem o número, não o raciocínio.
2. **Os duelos são pequenos:** um modelo de uns 800 mil parâmetros, 1.000 passos e três sementes. Eles mostram o que aconteceu aqui, não uma lei, e a tela diz isso. As frases a julgar são sobre essa diferença.
3. **Mexer nas Reckoning Tablets toca a sala do Guardian**, já pronta. O `--check` e os testes dela têm de passar sem mudança nos dados.
4. **A conferência contra o PyTorch** depende da versão. A tolerância é de 1e-5 em float32 na CPU, e a versão usada fica registrada.
