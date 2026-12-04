# Proposta — The Standing Stones: `w1-stones` · Clusters in the Stones

Status: **aprovada** (local opcional; Sorting Ring e Lens Stone com dados pré-calculados; sem mudar XP nem Guardian) · ✅ implementada: Etapas 1–4 · prévias: [sala](w1-stones-art.png), [Stone Reader](w1-stones-reader.png), [blockout](w1-stones-blockout.png) · 2026-12-04 · [ADR 0021](../adr/0021-stones-interior.md)
Referências: ADR 0004 (journal, XP e bosses), ADR 0007 (skills e mastery), ADR 0013 (conteúdo real), ADR 0014 (interiores), ADR 0016 (checks e adaptação), ADR 0017 (observatório), ADR 0018 (cottage), ADR 0019 (HUD dos interiores), ADR 0020 (yard), [proposta do yard](w1-yard-adaptive.md).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

O local é um aprofundamento opcional e continua assim. Tudo cabe nos mecanismos existentes: XP, atividades, skills, pré-requisitos, Guardian e save não mudam.

## 1. Diagnóstico

- **Nó** (`journey.ts`): `discovery`, 0,5 semana. Requer `w1-library` (o primeiro main) e o **Vector Lens** (`items.ts`), que vem com `linear-algebra` Silver. No mapa, o rótulo é *The Standing Stones* (`W.stoneCircle`).
- **Regra do mundo** (`journey.ts`): o lugar que um equipamento abre guarda um aprofundamento opcional, nunca conteúdo essencial. O Guardian exige os dois mains e o yard, não as pedras.
- **Ordem real de visita:** as pedras podem ser visitadas logo depois da Library, antes do Observatory, do Cottage e do Yard. Nada pode depender do yard, e o cottage pode não ter sido feito.
- **Atividades** (fixas por tipo, para todos os `discovery`): `activeReview` obrigatória (10 XP); `explainWithoutNotes` (20) e `englishPractice` (20) de mastery. Total: 50 XP.
- **O passo obrigatório** pede hoje um trabalho grande (k-means em NumPy, 2D e real, cotovelo e silhouette, um caso de falha), com o rótulo de atividade "Active review".
- **Sem** checks, kit, interior e widgets. O único recurso é `R.cs229`, sem tipo nem nota (a entrada global que o Guardian também usa).
- **Skills:** `linear-algebra`, `machine-learning` (o Silver diz "regression, classification **and clustering** models from scratch") e `technical-writing` citam as pedras.
- **O que já foi ensinado:** o Camp ensina *supervised vs. unsupervised* (o Label Sorter tem dois cartões de clustering; o glossário tem "clustering" e "unsupervised learning"). A Library tem o check `similarity` (produto escalar e distância como norma). As pedras partem daí e não repetem.

## 2. Objetivos e escopo

**Dentro:** clustering como uma **hipótese sobre os dados**, não uma resposta; distância e escala das features; k-means passo a passo (inicialização, atribuição, atualização, inertia, convergência, mínimos locais, outliers); a escolha de K (cotovelo, silhouette e o limite das métricas internas); ler os grupos sem inventar significado.

**DBSCAN e clustering hierárquico:** só como nomes. Um painel do widget mostra quando o k-means falha (anéis), com a frase "density-based methods exist for this". Implementá-los dobraria o escopo de 0,5 semana sem ganho proporcional. Alternativa: DBSCAN como `stretch` do projeto.

**Fora:** GMM/EM, PCA, deep clustering, teoria de convergência formal.

## 3. Unidades

Sete unidades, dentro dos passos existentes.

| # | Unidade | Passo | `needs` | Adaptação |
| --- | --- | --- | --- | --- |
| 1 | No answers to learn from (intro: clustering como hipótese, a partir dos cartões do Camp) | activeReview | framing | `skimWith` `machine-learning` Bronze |
| 2 | Pebbles as vectors (features e distância euclidiana) | activeReview | vectors | `skimWith` `linear-algebra` **Gold** (todos entram com Silver) |
| 3 | Scale decides the distance (padronizar; com as estatísticas de quem) | activeReview | describe | reforço: z-score de 4 valores à mão |
| 4 | Assign, then move (Lloyd à mão em 6 pontos) | activeReview | vectors | |
| 5 | Inertia and restarts (a inertia nunca sobe; mínimos locais; k-means++ como nome) | activeReview | vectors | `stretch`: k-means como descida coordenada, se `descent` forte |
| 6 | Choosing K (cotovelo, silhouette, por que nenhum decide sozinho) | activeReview | describe | |
| 7 | Reading the groups (médias por grupo, falhas, clusters ≠ categorias) | explainWithoutNotes | framing | `stretch`: DBSCAN num caso |

O post em inglês (`englishPractice`) usa o painel de inglês, como nas outras salas.

**Aquecimento:** 4 perguntas (distância entre dois pontos, um z-score, qual feature domina uma distância, uma média). Todas certas contam como `probability` Bronze só na visita, para pular a unidade 3.

## 4. Desafio e entregáveis

O passo `activeReview` vira **"Survey the stones"**, gravado em **4 partes** com o mecanismo do yard (evidência em partes, regra em `check()`; sem mudar schema nem save).

| Parte | Entregável |
| --- | --- |
| **Part 1 — K-means from scratch** | Atribuição e atualização vetorizadas em NumPy, a inertia por iteração caindo, várias inicializações com a melhor escolhida; num 2D gerado, comparado ao `sklearn.cluster.KMeans` **só como conferência** |
| **Part 2 — Features and scale** | Features escolhidas num dataset real e justificadas, colunas descartadas e por quê, padronização (e log, se houver assimetria), e o efeito de não padronizar |
| **Part 3 — Choosing K** | Inertia e silhouette médio por K; o K escolhido com argumento, e o que as métricas não dizem |
| **Part 4 — Reading the groups** | Médias das features por grupo, um nome provisório para cada grupo marcado como hipótese, um caso de falha (anéis ou luas em 2D) e a comparação com um rótulo escondido, mostrando que grupo ≠ categoria |

**Datasets** (checklist e DOIs conferidos na etapa 2, como os do yard): padrão *Wholesale customers* (UCI, 440 × 6 gastos, CC BY 4.0; Channel e Region escondidos e usados como rótulo na Part 4); alternativas *Seeds* (210 × 7; as 3 variedades escondidas) e *Wine* (178 × 13).

**Conclusão:** as quatro partes gravadas. Nada é concedido por abrir painel ou marcar check.

## 5. Conceito visual e narrativa

**The Standing Stones ao entardecer.** A primeira sala cujas paredes são as próprias pedras: o círculo de menires fecha o espaço, como o `stoneCircle` do mapa. Hora azul, céu violeta indo para um laranja baixo, a lua nascendo, névoa rasteira, urze e turfa, líquen, runas entalhadas que brilham em verde-água fraco quando lidas pelo Vector Lens. No chão, pedrinhas em **aglomerados naturais**: a metáfora está no próprio chão.

**Paleta:** `stone` (cinza-violeta), `violet` (céu), `leaf`/`pine` (líquen, urze), `lagoon` (o brilho das runas; nenhuma sala usa), `molten` baixo (a lanterna) e `water` claro (o luar). Sem `neon`, para não repetir o observatório.

**Luz:** luar frio de cima à direita, o brilho das runas na pedra grande ao norte, a lanterna quente da Lantern Stone, com cintilação.

**Frase-tema:** *"The stones fall into groups. The names are ours — and we may be wrong."*

## 6. Layout, dimensões e pontos

**336 × 208.** A 812 × 375 no modo só-sala cabe a largura toda a 2×; a câmera segue na vertical, como no yard. O círculo fica centrado, com a abertura ao sul.

```
        ▲ Lens Stone (trilithon, runas)       Lantern Stone ◆
   Cairn of        (Stone Reader)
   Tablets ◆                                    Memory Cairn ◆
            ◯   ◯  [Sorting Ring]  ◯   ◯
   Survey Slab ◆                              Message Stone ◆
                    ── abertura sul (saída) ──
```

| id | kind | Rótulo | widget |
| --- | --- | --- | --- |
| `stone-reader` | mentor | The Stone Reader | |
| `sorting-ring` | explorable | The Sorting Ring | `sortingRing` |
| `lens-stone` | explorable | The Lens Stone | `lensStone` |
| `cairn` | resources | Cairn of Tablets | |
| `lantern-stone` | lesson | Lantern Stone | |
| `survey-slab` | practice | Survey Slab | |
| `message-stone` | english | Message Stone | |
| `memory-cairn` | archive | Memory Cairn | |

**Rota sugerida:** Sorting Ring → Lens Stone → Cairn → Lantern Stone → Survey Slab → Message Stone → Memory Cairn: explorar, estudar, gravar.

As coordenadas finais estão em `interiors.ts` (ADR 0021).

## 7. NPC: The Stone Reader

Intérprete cético: não ensina fórmulas, cobra cautela. Painel padrão de mentor (passos, rota adaptada, aquecimento, estado de cada parte). Falas: *"A group is a hypothesis."*, *"Before you name a group, read its means."*, *"Scale first. Otherwise the loudest feature decides."* 18 × 28, capa de lã, lanterna, carvão para decalques, o Vector Lens pendurado no pescoço. Quatro poses na arte final: de pé, respirando, piscando e **ajoelhado decalcando uma runa**.

## 8. Widgets

**Dados:** como no yard, nada é treinado no jogo. Um gerador offline (`scripts/stones-data.ts`, com `--check`) grava as trajetórias dos centroides de cada combinação; o jogo só **avalia** (atribui cada ponto ao marcador mais próximo e calcula a inertia — o equivalente a `predict`).

Alternativas: **(B)** rodar Lloyd no navegador (~20 linhas; permitiria arrastar os marcadores), que quebra a regra da ADR 0020 e duplica o algoritmo que o aluno deve escrever; **(C)** só imagens estáticas, que perdem o passo a passo. Escolhida: **A**.

### 8.1 `sortingRing` — The Sorting Ring

Cerca de 60 pedrinhas em 2D, três grupos com espalhamentos diferentes.
- **Step:** K = 3; *Assign* e *Move the markers* alternados. Antes de cada atribuição, "which pebbles will change colour?". A inertia a cada meio passo; "nothing moved: converged".
- **Starts:** quatro inicializações fixas; uma cai num mínimo local (dois marcadores num mesmo grupo). Uma tabela compara a inertia final; por que se reinicia; k-means++ só como nome.
- **Outlier:** uma pedra distante liga e desliga; o marcador puxado ou um grupo de um só.

### 8.2 `lensStone` — The Lens Stone

- **Scale:** pedras medidas em *height (cm)* e *weathering (0–1)*. Em escala bruta a altura decide tudo; padronizadas, aparecem outros grupos. "Whose mean and spread?"
- **Choose K:** inertia e silhouette de K = 1 a 8 sobre o mesmo gráfico de pontos. O cotovelo é ambíguo de propósito; as métricas internas não sabem o que os grupos significam.
- **Shapes and names:** dois anéis; K = 2 os corta ao meio. *Reveal the hidden labels* mostra os anéis verdadeiros, com uma linha sobre métodos baseados em densidade.

Os dois terminam com uma referência e um prompt para o tutor, e não gravam nada.

## 9. Checks, evidências e mastery

| id | Atividade · parte | Meets | Strong |
| --- | --- | --- | --- |
| `lloyd` | activeReview · Part 1 | Atribuição e atualização vetorizadas; inertia não crescente; melhor de várias inicializações | Igual ao sklearn no 2D; explica por que a inertia nunca sobe |
| `scale` | activeReview · Part 2 | Features justificadas; padronizadas; efeito mostrado sem padronizar | Trata a assimetria (log) e diz qual feature dominaria e por quê |
| `choose-k` | activeReview · Part 3 | Curva de inertia e silhouette; K escolhido com argumento | Silhouette em NumPy batendo com o sklearn; a instabilidade de K entre seeds |
| `reading` | activeReview · Part 4 | Médias por grupo; nomes como hipótese; um caso de falha | Compara com o rótulo escondido e explica a diferença sem forçar correspondência |
| `geometry` | explainWithoutNotes | Por que o k-means é distância entre vetores e por que precisa de K | Liga a uma descida que alterna os dois passos e aos mínimos locais |
| `post` | englishPractice | Post de 300 palavras, supervised vs. unsupervised, um exemplo de cada | Claro e preciso, com uma limitação dos clusters dita com cuidado |

A mastery do lugar continua "explicar sem notas + post".

## 10. Skills e progressão

**Sem mudanças** em XP (50), atividades, skills, pré-requisitos ou save. O lugar dá evidência a `machine-learning` Silver (clustering from scratch), `linear-algebra` Gold (comparar formulações: laços × distâncias vetorizadas) e `technical-writing` Bronze (o post).

Decisões sobre sistemas compartilhados:
- **O passo pesado é um `activeReview` de 10 XP.** As atividades são fixas por tipo para manter os saves válidos; mudar `discovery` mexeria nos 6 lugares desse tipo e nos 470 XP por mundo. Mantido; só o título do passo muda ("Survey the stones"). Alternativa (não recomendada): atividades por lugar, com migração de save.
- **Clustering no Silver de ML, num lugar opcional.** A ADR registra que ele também pode ser comprovado pelos critérios gerais de mastery. Alternativa (não recomendada): tornar as pedras obrigatórias via `extra`, mudando os requisitos do mundo e o papel do Vector Lens.
- **0,5 semana** mantida, com o projeto enxuto. Alternativa: 1 semana, só texto.

## 11. Readiness e adaptação

Mecanismos da ADR 0016: fontes em ordem (check → skill → evidência), `needs`, reforço, `stretch`, `skimWith` e aquecimento.

| Pré-requisito | Fontes |
| --- | --- |
| `framing` | w1-camp/framing → `machine-learning` → evidência do camp |
| `vectors` | w1-library/similarity → `linear-algebra` (sempre ≥ Silver aqui) |
| `describe` | w1-cottage/describe → `probability` → evidência do cottage; pode faltar, e então entra o reforço |
| `descent` | w1-observatory/descent → `calculus`; só para o `stretch` da unidade 5 |
| `english` | w1-library/math-reading → w1-camp/glossary |

Nenhuma unidade depende do yard.

## 12. Recursos e prompts

**Recursos (4):** `R.numpy` (já existe; broadcasting para as distâncias); `cs229Clustering` (entrada própria com as notas de k-means; o `cs229` global fica intocado); **Google MLCC — Clustering** (novo); **scikit-learn User Guide — Clustering** (novo; só para conferir, e pela figura que compara algoritmos). Alternativa: ISLR, capítulo 12. URLs conferidas na etapa 2.

**Regras do tutor (`tutor`):** conduzir sem entregar código pronto; pedir uma previsão antes de cada execução ("which points move?"); sklearn só para conferir; toda escolha de feature ou de K precisa de um argumento; nunca nomear um grupo antes de ver as médias; pedir uma limitação em toda conclusão.

**Prompts novos:** `sortingRingPrompt` (dois passos de Lloyd à mão, prever a convergência), `lensStonePrompt` (escala e escolha de K), `readingPrompt` (um cético contesta a interpretação). `partReviewPrompt` é reaproveitado.

## 13. Integração com The Mathematical Guardian

As pedras **não entram** no "Ready for the Guardian?" do yard: um lugar opcional com "No evidence yet" pareceria requisito. A contribuição é indireta — *explain* (geometria da distância), *critique* (métricas internas, grupos ≠ categorias) e *defend* (features e K) — e o Stone Reader a diz numa linha, sem lista. Alternativa (não recomendada): linhas opcionais na lista do yard.

## 14. Impacto técnico

| Área | Mudança |
| --- | --- |
| `journey.ts` | passos (task em 4 partes), 6 checks, recursos, conclusão; sem mudar tipo nem XP |
| `studyKits.ts` | kit STONES (pré-requisitos, unidades, aquecimento, datasets, tutor) + fatias `ring` e `lens` |
| `interiors.ts` | sala STONES; `WIDGETS` ganha `sortingRing` e `lensStone` |
| `domain/clusters.ts` (novo) | funções puras: atribuição, inertia, silhouette, padronização, Lloyd (só gerador e testes usam o Lloyd) |
| `scripts/stones-data.ts` + `content/stonesData.data.ts` | gerador com `--check` |
| `app/interior/` | `SortingRing.tsx`, `LensStone.tsx`, fatias da visita, ligação em `Interior.tsx` |
| `domain/prompts.ts` | 3 prompts |
| `art/v2/interiors/stones.ts` | sala e Stone Reader |
| Testes | propriedades do gerador; schema; checks e partes; kit; prompts; arte |
| Docs | ADR 0021, adendo à ADR 0016, README, esta proposta |

Não mudam: o schema das partes, `check()`, readiness, save, skills, itens, Guardian e as outras salas. A demo `midJourney` já conclui as pedras sem partes; elas caem no comportamento antigo (marcadas como um todo).

## 15. Plano em etapas

Cada etapa: tarefa na Central; testes, `tsc -b`, `vite build`; browser em desktop, 375 × 812, 812 × 375 e 667 × 375 com `midJourney`, restaurando `real`; ADR e README; **aprovação**.

1. **Palco e blockout** — esta proposta, 8 pontos, colisões e alcance, Stone Reader provisório, os dois nomes em `WIDGETS` (painel "Nothing is laid out here yet." até a etapa 3).
2. **Conteúdo e kit** — passos em 4 partes, checks, recursos conferidos, kit (pré-requisitos, unidades, aquecimento, datasets com DOIs conferidos, tutor), prompts.
3. **Gerador e widgets** — `clusters.ts`, gerador, `sortingRing`, `lensStone`; testes de propriedade (a inertia nunca sobe; uma inicialização fica num mínimo pior; em escala bruta uma feature domina; o silhouette favorece o K esperado nos três grupos; os anéis são cortados ao meio).
4. **Arte final** — prévia em PNG (`interior-preview.ts`) aprovada antes de integrar; 4 poses; 2 props animados (runas pulsando, névoa ou vaga-lumes) e a lanterna cintilando.

## 16. Riscos e limitações

1. O passo principal vale 10 XP, pouco para o trabalho; é o desenho do tipo `discovery` e fica registrado.
2. Clustering aparece no Silver de ML, mas o lugar é opcional; a skill pode ser comprovada por outra evidência.
3. Interpretar grupos é subjetivo; os checks garantem a presença das partes, não a qualidade, como no yard.
4. Os DOIs e licenças dos datasets precisam ser conferidos na etapa 2.
