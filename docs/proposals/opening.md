# Proposta — A abertura: tela de título, prólogo, o explorer, o tour e o guia

Status: **aprovada** · 2026-12-07 · ✅ Implementada, etapas 1–4 (ADR 0030)
Referências: ADR 0005 (save), ADR 0006 (celular em pé e deitado), ADR 0011 (andar livre e foco nos lugares), ADR 0012 (Map only e preferências fora do save), ADR 0013 (conteúdo real), ADR 0015 (Trailhead Camp), ADR 0023 (smoke tests), ADR 0026 (Pages e PWA).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português. Os textos do jogo aqui são rascunhos: a etapa 2 os fecha.

## 1. Diagnóstico

### 1.1 O que acontece hoje

Na primeira visita, o jogo abre direto no mapa da Overworld, com o explorer na primeira camp:

- **Sem tela de título.** Não há um momento de entrada no jogo: a primeira coisa é o mapa inteiro, com o HUD.
- **Sem nome.** O explorer se chama *Explorer* (`PLAYER_DEFAULTS`). Só dá para mudar clicando no nome do HUD, e nada diz que dá.
- **Sem história.** A ambientação existe, mas espalhada: o `theme` de cada mundo, o `summary` de cada lugar, os seis bosses e as falas dos mentores. Ninguém conta quem é o explorer, o que são os seis mundos e por que há um boss no fim de cada um.
- **Sem explicação de como se joga.** O ciclo da jornada aparece só dentro de cada lugar:
  - passos;
  - evidências, que são o que se registra;
  - partes;
  - checks;
  - XP;
  - maestria;
  - bosses;
  - o ponto de kit;
  - o tutor de IA;
  - a trilha de inglês.

  Nada diz que o XP vem só do que se registra, nem que o save fica neste aparelho e precisa de backup.

### 1.2 Por que importa agora

A jornada já é usável: o World 01 inteiro e o grove, o shrine e a árvore do World 02. Isso cobre meses de estudo, e o usuário quer começar agora, enquanto o resto é construído.

Duas coisas pesam no primeiro dia:

1. **Contexto e imersão.** Uma entrada, uma história curta e um nome fazem a jornada de 12 meses parecer uma jornada, e não um painel.
2. **Saber usar.** O save fica no navegador (ADR 0005). Quem estuda de verdade precisa saber exportar um backup antes de ter semanas de evidências guardadas ali.

### 1.3 O que já existe e serve de base

- **O nome:** `rename` no store; ele é salvo no save e entra no export.
- **Preferências fora do save:** `prefs`, em `persist.ts` (ADR 0012). Um "já vi o prólogo" é preferência de visualização, não progresso.
- **Save:** `Import`, `Export` e `Reset` no SaveMenu.
- **Mentores com falas e painel:** o Trail Guide da Trailhead Camp (`w1-camp`) é o primeiro.
- **Pixel art:** os pintores de `src/art/v2` (céus, florestas, prédios, personagens 18 × 28) e o script de prévia em PNG.
- **Movimento reduzido:** `prefers-reduced-motion` já é respeitado em todo o jogo.

## 2. Objetivos e princípios

1. **Imersão em cerca de 2 minutos** na primeira vez: título, prólogo, nome, e o explorer chega à primeira camp.
2. **Nunca atrapalhar quem volta.** Quem já tem progresso passa do título com **Enter** ou um toque em *Continue*.
3. **Pular sempre:** o prólogo e o tour têm *Skip*, e é possível revê-los depois.
4. **Honestidade:** a abertura não registra nada no journal, não dá XP e não inventa progresso.
5. **História original**, curta e amarrada ao que o jogo já tem: os seis mundos, os seis bosses e os mentores.
6. **Funciona no celular**, em pé e deitado (375 × 812, 812 × 375, 667 × 375), com teclado e com movimento reduzido.

## 3. Proposta

### 3.1 A tela de título

Uma cena em pixel art, 320 × 180, ampliada em escala inteira: os seis mundos no horizonte, ao entardecer, cada um com o seu marco. Da esquerda para a direita:

1. o domo do observatório;
2. as árvores de sinapse;
3. a torre de mastros;
4. o portal em anel;
5. as chaminés da fundição;
6. os fragmentos flutuantes.

Nuvens passam devagar e o farol da primeira camp pisca.

- **Logotipo:** *The Knowledge Odyssey*, na fonte de título do jogo. Embaixo, a frase: *"A year-long journey from engineer to AI engineer."*
- **Menu**, por teclado e toque:
  - **Continue:** só aparece quando há progresso. Mostra o nome, o nível, o lugar atual e "Saved on this device · 2 hours ago". É o foco inicial, então Enter já continua.
  - **New journey:** começa a abertura completa. Se já houver progresso, pede confirmação, sugere exportar antes e só então zera, como o *Reset* de hoje.
  - **Import a save:** abre o import do SaveMenu.
  - **How the journey works:** abre o guia (§3.5).
  - **Replay the prologue:** revê o prólogo sem mexer em nada.
- **Rodapé:** versão do app e "Your progress is saved on this device".
- **Quando aparece:** em toda abertura do app (decisão D1). Não aparece ao voltar de um lugar ou de um menu.
- **Demo** (só em desenvolvimento): a barra de demo continua funcionando; trocar de cenário pula o título.

### 3.2 O prólogo

Seis quadros ilustrados, 320 × 180. O texto aparece letra a letra; um toque ou Enter completa o texto e o seguinte avança. Há *Skip* sempre visível. Dura cerca de um minuto. Com movimento reduzido, o texto aparece inteiro e as cenas ficam paradas.

Um narrador novo amarra a história ao jogo: **The Chronicler**, que guarda o journal da Odisseia (decisão D2). O personagem explica por que o jogo só conta o que se registra.

| # | Cena | Texto (rascunho) |
| --- | --- | --- |
| 1 | Um portão de pedra no fim de uma estrada; além dele, névoa e seis silhuetas no horizonte. | *"Beyond the gate lie six worlds, each one built on the last."* |
| 2 | Uma panorâmica pelos seis mundos, com os marcos da tela de título de perto. | *"Fields where numbers hold the ground together. A forest that learns. A city of scribes, islands of agents, an empire of machines — and, at the edge, what no one knows yet."* |
| 3 | Seis silhuetas de bosses, uma em cada mundo, da esquerda para a direita, do Guardian à Final Intelligence. | *"Each world ends at a guardian. None of them can be talked past. They yield only to what you can show."* |
| 4 | O explorer, à noite, diante de telas com logs e serviços no ar; depois ele se levanta, pega o chapéu e uma lanterna. | *"You are an engineer. You have built systems that never sleep. Now you set out to understand the minds you will build next."* |
| 5 | O Chronicler, com um livro grande aberto que se escreve sozinho. | *"I keep the journal of the Odyssey. I write down only what you prove — a notebook, a result, an explanation in your own words. No shortcut ever reaches these pages."* |
| 6 | O explorer na estrada; ao fundo, a fogueira da Trailhead Camp acesa. A câmera abre e vira o mapa do jogo. | *"A year, a little every day. The first camp is lit. Your Odyssey begins."* |

### 3.3 O explorer

Logo depois do quadro 5, o Chronicler pergunta o nome. Assim o nome entra na história, e não num formulário solto.

- *"How shall the journal call you?"*, com um campo de até 20 caracteres (`maxNameLength`) e o explorer em pé ao lado, piscando.
- O nome é o mesmo do HUD e do save (`rename`). Vazio vira *Explorer*, como hoje.
- A confirmação, com o nome: *"Then it is written: {name}, Curious Mind, level 1."* O título vem do nível, *Curious Mind*.
- **Aparência:** não entra agora (decisão D3). O visual do explorer já muda com o equipamento (`gear.ts`), e escolher cor de casaco pediria uma versão nova do save.

### 3.4 Os primeiros passos: o tour

Ao fim do prólogo, o explorer está no mapa, na Trailhead Camp. O Chronicler faz um tour curto sobre o HUD de verdade: um balão aponta cada elemento, com *Next* e *Skip*.

**No mapa** (6 passos):

1. **O seu nome, nível e XP:** *"XP comes only from what you record. Levels bring titles, not shortcuts."*
2. **Journey e Next boss:** *"Forty-two places in six worlds. Each world ends at a boss; this one needs three places first."*
3. **O mapa:** *"Lit places are open. Locked ones open as you finish what comes before. Your first stop is the Trailhead Camp."* O balão aponta a camp.
4. **Menu:** *"Your character, items and skills. Mastery is proven, never bought."*
5. **Save:** *"Your journal lives on this device. Export a copy every week — Save, then Export."*
6. **Fim:** *"Walk to the camp and step inside. The Trail Guide will show you the rest."*

**Na primeira sala** (3 passos), só na primeira vez que se entra num lugar:

1. **O mentor:** *"Every place has a mentor: the steps, a suggested route and a warm-up."*
2. **Os pontos:**
   - *"Read and watch at the archive, learn with an AI tutor at the desk, record your evidence at the practice point."*
   - *"Some places set up your tools first."*
   - Os pontos citados piscam na barra.
3. **O ciclo:** *"Record each step with evidence. Prove the checks. Explain it without notes, and in English. Then move on."*

O tour não registra nada e pode ser revisto pelo guia. Se a sala muda de tamanho ou o HUD esconde um elemento (*Room only*, *Map only*), o balão aparece centralizado, sem seta.

### 3.5 O guia: *How the journey works*

Um lugar para reler tudo, aberto pelo título e por uma aba **Guide** no menu do jogador (decisão D6). São páginas curtas, cada uma com um ícone em pixel art:

1. **The journey:**
   - seis mundos e sete lugares cada;
   - os tipos de lugar (checkpoint, main, side, discovery, challenge, boss) e a ordem em que abrem;
   - cerca de 12 meses, a 1h30–2h por dia.
2. **A place:**
   - passos obrigatórios e de maestria;
   - partes;
   - evidência é o que se entrega;
   - checks, com níveis de rubrica;
   - XP por atividade.
3. **Skills and mastery:** a árvore de skills, os níveis de maestria e por que se prova.
4. **Bosses:** o que um boss pede, a rubrica, e que dá para tentar de novo.
5. **Items and gear:** itens que se ganham nos lugares; o equipamento muda o visual e abre um lugar opcional por mundo.
6. **Your AI tutor:** os prompts prontos, que se copia e cola no assistente. Nada é enviado daqui.
7. **English:** a trilha de inglês em todo lugar, escrita e fala.
8. **Your save:**
   - fica neste aparelho e neste navegador;
   - Export e Import;
   - duas abas abertas não perdem eventos;
   - instalar como app (PWA).
9. **A study day:** uma rotina sugerida para 1h30–2h:
   - aquecimento;
   - leitura;
   - aula com o tutor;
   - exercício;
   - registrar a evidência;
   - 5 minutos de inglês.

Os textos leem os números do conteúdo (`balance.ts`, `journey.ts`), para não ficarem desatualizados.

## 4. O que não muda

- O journal, o XP, os checks, a maestria, os bosses e o formato do save. **A versão do save continua 4.**
- O mapa, as salas, os widgets e o conteúdo dos lugares.
- O demo: continua fora do save, e a abertura não roda dentro dele.
- Quem já tem progresso não vê prólogo nem tour sozinho; só o título, com *Continue* em foco.

## 5. Onde o estado da abertura fica

Ficam em `prefs`, fora do save, como o *Map only*:

- `prologueSeen`;
- `tourMap`, o tour do mapa concluído ou pulado;
- `tourRoom`, o tour da primeira sala concluído ou pulado.

São preferências de visualização deste aparelho, não progresso.

- **Quem importa um save num aparelho novo** vê o título com *Continue*, não o prólogo. A regra: há progresso quando o journal tem eventos ou o nome não é o padrão.
- **New journey com progresso** passa pelo *Reset* existente, com confirmação, e limpa essas três preferências.
- **Se o navegador bloqueia o armazenamento,** o título mostra o aviso que já existe ("will not be saved") e a abertura funciona do mesmo jeito.

## 6. Arte

- **Título:**
  - a vista dos seis mundos, 320 × 180, com 3 animações: nuvens, farol e um brilho por mundo;
  - o logotipo é texto na fonte de título, com sombra em pixel.
- **Prólogo:** seis cenas de 320 × 180. Cada uma reaproveita pintores existentes (céus, florestas, prédios do mapa, o explorer e os bosses em silhueta) e tem uma animação pequena.
- **O Chronicler:** 18 × 28, com 4 poses:
  - de pé;
  - respirando;
  - piscando;
  - virando uma página do livro.

  Ele aparece no prólogo e nos balões do tour, como retrato.
- **Ícones do guia:** nove, de 16 × 16.
- Prévia em PNG aprovada antes de integrar, como nos lugares.

## 7. Testes e verificação

- **Unidade:**
  - a regra de "há progresso";
  - o título mostra *Continue* só com progresso;
  - New journey com progresso pede confirmação;
  - o prólogo e o tour não mudam o journal nem o XP;
  - as preferências são lidas e escritas fora do save;
  - os textos do guia leem os números do conteúdo.
- **Smoke (Playwright):**
  - primeira visita: título, depois *New journey*, prólogo pulado, nome e mapa com o nome no HUD;
  - visita com progresso: título, Enter e mapa.

  Os smoke tests atuais passam pelo título, com *Continue* ou o atalho de teclado.
- **Navegador:** desktop, 375 × 812, 812 × 375 e 667 × 375, com teclado e com movimento reduzido. No fim, restaurar o progresso real.

## 8. Plano em etapas

Cada etapa segue o mesmo ritual:

- tarefa na Central;
- testes, `tsc -b`, `vite build`, `check:data` e os smoke tests;
- navegador nos 4 tamanhos;
- ADR e README atualizados;
- **aprovação**.

1. **Título e fluxo** (arte provisória):
   - o título com Continue, New journey, Import e guia;
   - o passo do nome;
   - as preferências;
   - os smoke tests ajustados.

   Já deixa o jogo pronto para começar a estudar com nome e um backup explicado. O prólogo é um quadro de texto só, provisório.
2. **Prólogo e textos:** os seis quadros em blockout, o texto letra a letra, Skip, Replay e os textos finais do prólogo e do Chronicler.
3. **Tour e guia:** os 6 passos no mapa e os 3 na primeira sala, os balões sobre o HUD real, e as nove páginas do guia na aba do menu.
4. **Arte final:** a vista do título, as seis cenas, o Chronicler em 4 poses e os ícones, com prévia em PNG aprovada antes.

## 9. Decisões para revisar

| # | Decisão | Recomendação | Alternativa |
| --- | --- | --- | --- |
| D1 | Quando o título aparece | **Em toda abertura do app**, com Enter para continuar | Só na primeira visita |
| D2 | Narrador e guia do tour | **Um personagem novo, o Chronicler**, dono do journal | O Trail Guide da primeira camp |
| D3 | Aparência na criação | **Só o nome agora**; a aparência vem do equipamento | Escolher a cor do casaco (save v5) |
| D4 | Tamanho do prólogo | **Seis quadros, cerca de 1 minuto**, com Skip | Três quadros, só o essencial |
| D5 | Onde o tour acontece | **No mapa (6 passos) e na primeira sala (3)** | Só no mapa |
| D6 | Onde fica o guia | **Aba Guide no menu do jogador**, e pelo título | Um botão "?" no HUD |
| D7 | Ritmo de estudo na criação | **Não perguntar**; a rotina sugerida fica no guia (`LEARNER.session` já diz 1h30–2h) | Perguntar o tempo por dia e mostrar no HUD |

## 10. Riscos e limitações

1. **Mais um clique por dia** para quem volta. A tela de título mitiga com Enter e *Continue* em foco; se incomodar, D1 vira "só na primeira visita".
2. **O tour depende do HUD de hoje.** Se o HUD mudar, os passos precisam acompanhar. Os seletores ficam num lugar só, e um teste confere que cada alvo existe.
3. **História curta demais ou longa demais.** Seis quadros com Skip é um meio-termo; os textos são revisados na etapa 2.
4. **A arte das seis cenas é o maior trabalho** (etapa 4). As etapas 1–3 já entregam o fluxo inteiro, utilizável, com arte provisória.
