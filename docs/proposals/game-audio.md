# Proposta — Efeitos sonoros e música no jogo

Status: **aprovada** · 2026-12-07 · com as recomendações do §7 (efeitos gerados, chaves e volume no menu com mudo e M no jogo todo, passos, um PR por etapa) e o Mundo 1 em duas aprovações (mapa e acampamento; depois as outras salas) · **todas as etapas (1 a 5) implementadas** (efeitos, mistura e controles; música do mapa aberto; tema do Mundo 1, as 7 salas e o combate do guardião; tema do Mundo 2, as 3 salas e o combate da hidra; tema do Mundo 3 e o combate do Devorador; tema do Mundo 4 e o combate do Senhor Autônomo; tema do Mundo 5 e o combate do Colosso; tema do Mundo 6 e o combate da Inteligência Final; ADR 0032)
Referências: ADR 0031 (áudio da abertura), ADR 0012 (preferências fora do save), ADR 0016 (checks sem XP), ADR 0023 (smoke tests), ADR 0026 (Pages e PWA).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

## 1. Diagnóstico

Depois da abertura (ADR 0031), o jogo volta a ficar mudo assim que o mapa aparece. O motor já existe em `src/audio/`:

- um sintetizador que transforma uma partitura em loop sem emenda;
- o `MusicPlayer`, com crossfade, pausa quando a aba some e o desbloqueio no primeiro gesto;
- o narrador;
- a preferência `sound`.

Falta usar esse motor no resto do jogo: o retorno de cada ação (XP, nível, conclusão, desbloqueio, item, chefe), o caminhar no mapa, a entrada nos lugares e uma música para cada mapa e cada sala.

O que o jogo tem hoje, e que define o tamanho do trabalho:

- **6 mundos e 42 lugares**, 7 por mundo: acampamento, dois principais, um lateral, uma descoberta, um desafio e o chefe.
- **10 interiores construídos:** os 7 do Mundo 1 e, no Mundo 2, o acampamento, o santuário e a árvore. Os demais lugares têm só o painel.
- **Um único ponto de retorno de progresso:** `Outcome`, com `xp`, `levelUp`, `completed`, `mastered`, `unlocked`, `worldsOpened`, `boss`, `skill` e `items`. Cada efeito de progresso sai dele, sem espalhar som pelo código.

## 2. Objetivos e princípios

- **Som que confirma, não que distrai.** Os efeitos são curtos, suaves e combinam com a pixel art. Um efeito nunca é a única forma de saber o que aconteceu: tudo continua na tela.
- **Gerado pelo jogo, como a música da abertura.** Não há arquivos para baixar nem licença para conferir, o PWA não cresce e o volume fica sob controle.
- **Uma identidade por mundo.** Cada mundo tem a sua escala, o seu timbre principal e um motivo curto. O mapa aberto costura os seis motivos, e as salas de um mundo variam o tema do mundo.
- **Por etapas, ouvindo antes de integrar.** Cada etapa começa com uma prévia de áudio para você aprovar, como fizemos com os temas da abertura.

## 3. Proposta

### 3.1 O motor, ampliado

O sintetizador atual tem quatro vozes (pad, arpejo, baixo e sino). Para os efeitos e para seis mundos com timbres próprios, ele ganha:

- **Ruído** (branco e filtrado), para passos, portas, papel, vento e percussão.
- **Envelopes de altura** (glissandos e varreduras), para efeitos como "subir", "abrir" e "cair".
- **Percussão:** bumbo, caixa, chimbal e tambor grave, para a música do mapa e do chefe.
- **Novas vozes melódicas:**
  - corda dedilhada (Karplus–Strong), para o acampamento e as harpas;
  - flauta (seno com sopro);
  - cravo, para a biblioteca;
  - órgão;
  - cordas (dente de serra filtrado);
  - coro (pad com formantes).

Como hoje, tudo é puro e determinístico: a mesma partitura gera a mesma amostra no Node, para as prévias e os testes, e no navegador.

**Barramentos de mistura:**

| Barramento | Nível | Observação |
| --- | --- | --- |
| Música | −18 dB | Como na abertura. Baixa uns 6 dB durante as fanfarras (subir de nível, chefe vencido). |
| Efeitos | −12 dB | Um limitador evita estouro quando vários tocam juntos. |
| Voz | 0 dB | Só a abertura, por enquanto. |

### 3.2 Efeitos sonoros (etapa 1)

Cada efeito é uma pequena partitura com menos de 1,5 s, renderizada uma vez quando é usada pela primeira vez e guardada. A lista inicial tem 22 efeitos em quatro grupos:

| Grupo | Efeito | Quando toca |
| --- | --- | --- |
| **Interface** | `tick` | clique em botão, aba ou opção |
| | `open` / `close` | abrir ou fechar painel, menu ou diálogo (papel subindo ou descendo) |
| | `denied` | ação recusada (um lugar trancado, um formulário com erro) |
| | `toggle` | alternar vista (mapa só, sala só) |
| **Mapa** | `step` | passos do explorador (terra no mapa; madeira, pedra ou terra batida conforme a sala), com variação de altura e no máximo uns 4 por segundo |
| | `arrive` | o explorador chega a um lugar |
| | `travel` | entrar num mundo ou voltar ao mapa aberto |
| | `door` | entrar ou sair de uma sala |
| | `point` | abrir um ponto dentro da sala (mentor, lição, prática…) |
| **Progresso** | `evidence` | atividade registrada com evidência (o brilho do XP) |
| | `check` | check marcado (um carimbo) |
| | `complete` | missão concluída (fanfarra curta) |
| | `levelUp` | subir de nível (arpejo ascendente com fanfarra) |
| | `mastery` | nível de maestria de uma habilidade (acorde de sinos) |
| | `item` | item recebido (tilintar de tesouro) |
| | `unlock` | lugar desbloqueado (trinco e brilho) |
| | `worldOpen` | mundo aberto (acorde grande) |
| | `reveal` | o rastro de um item correndo até o que ele abre (brilho subindo) |
| **Chefe** | `bossEnter` | abrir o combate (tambor grave) |
| | `bossWin` | chefe vencido (fanfarra) |
| | `bossNotYet` | tentativa sem passar (frase descendente, gentil, sem "derrota") |
| | `save` | exportar ou importar um save |

**Regras:**

- Num `Outcome` com várias coisas, toca só o efeito mais importante, nesta ordem: chefe, mundo, nível, maestria, item, conclusão, desbloqueio, evidência. Não vira uma cascata de sons.
- Efeitos de interface nunca tocam em sequência rápida; teclado e mouse têm um limite por segundo.
- Com movimento reduzido, os efeitos continuam: som não é movimento.
- Na demo, os efeitos tocam normalmente.

**Para revisar a etapa 1:** uma prévia em M4A com os 22 efeitos em sequência, com a lista de tempos ao lado, e uma **mesa de som** nos controles de demo (só em desenvolvimento), com um botão por efeito, para ouvir no próprio jogo.

### 3.3 Música do mapa aberto (etapa 2)

- **"The six worlds":** um tema de cerca de 60 s em que cada frase passa pelo motivo de um mundo. Lembra o título (*Six worlds at dusk*) sem repeti-lo.
- **Troca com a abertura:** a música da abertura se transforma na do mapa com um crossfade, em vez de sumir como faz hoje.
- **Mundos trancados:** no mapa aberto, o motivo de um mundo trancado aparece mais apagado (filtrado). Abrir um mundo novo passa a tocar o motivo dele inteiro; é a recompensa sonora de abrir um mundo.

### 3.4 Música de cada mundo e de cada lugar (etapa 3 em diante)

Cada mundo tem um tema de mapa e, para cada lugar com interior, uma variação para a sala.

| Mundo | Tom e timbre principal | Clima |
| --- | --- | --- |
| 1 · The Foundations | Ré maior pentatônico; flauta, cravo e corda dedilhada | campos, manhã, estudo |
| 2 · The Neural Universe | Mi dórico; sinos, pad orgânico e pulso suave | floresta viva, vagalumes |
| 3 · The LLM Frontier | Sol mixolídio; cravo, cordas e coro | cidade de escribas, bibliotecas |
| 4 · Agentic Realms | Lá menor; flauta, órgão e percussão leve | arquipélago, mar, ruínas |
| 5 · The Production Empire | Dó menor; baixo pulsante, arpejo e percussão | metrópole industrial |
| 6 · Beyond Intelligence | Si lídio; coro, sinos e pad amplo | ilhas flutuantes, cosmos |

**As salas do Mundo 1** (etapa 3), cada uma variando o tema do mundo:

- **acampamento:** corda dedilhada junto ao fogo;
- **biblioteca:** cravo, contido;
- **observatório:** sinos e pad estrelado;
- **cabana:** cordas e lareira;
- **pedras:** misterioso, com intervalos abertos;
- **pátio:** ritmo de oficina;
- **guardião:** música de combate, que ganha percussão ao abrir o combate.

**Os mundos seguintes:**

- **Mundo 2:** o tema do mapa e as três salas que já existem (acampamento, santuário e árvore). Cada nova sala construída daqui para a frente traz a sua variação na própria etapa de arte.
- **Mundos 3 a 6:** o tema do mapa e a música do chefe, em etapas. As salas vêm quando forem construídas.

**Transições:**

- crossfade de 1,5 s entre mapa e sala, entre mundos e para o combate do chefe;
- a música da sala continua do ponto em que estava se você sai e volta logo;
- só os loops do mapa atual e da sala aberta ficam guardados, cerca de 5 MB cada a 22 kHz, e os outros são liberados.

### 3.5 Controles de som

Hoje existe um único botão de três estados na abertura: *Sound on*, *Voice only* e *Muted*. Com música, efeitos e voz no jogo inteiro, a proposta é:

- **No menu do jogador**, uma seção *Sound* com três chaves (*Music*, *Effects*, *Voice*) e um volume geral (deslizante, de 0 a 100%).
- **Um botão de mudo** ao lado dos controles do mapa e das salas, e a tecla **M** no jogo inteiro: liga e desliga tudo sem perder as chaves.
- **Na abertura**, o botão do canto vira esse mesmo botão de mudo, e as chaves ficam no menu.
- **Migração da preferência atual:** `on` → tudo ligado; `voice` → só a voz; `off` → mudo. A nova preferência fica nas prefs, fora do save, como hoje.

### 3.6 Acessibilidade

- Nenhuma informação depende só do som.
- O botão de mudo e as chaves funcionam pelo teclado e têm rótulos para leitores de tela.
- O volume geral e o *Effects* desligado atendem quem se incomoda com sons de interface.

## 4. O que não muda

- O save e o `SAVE_VERSION`. Só a preferência de som muda, e com migração.
- A abertura, que só troca o botão do canto pelo de mudo.
- A narração: ~~regravar as falas é uma tarefa à parte~~. Em 2026-12-17 o usuário decidiu retirar a narração: o jogo fica com música, efeitos e ambientação, e a chave *Voice* saiu do menu (ADR 0032).

## 5. Testes e verificação

- **Unidade:**
  - cada efeito e cada tema renderizam no tamanho certo, com pico abaixo de 0 dBFS, e os temas fecham o loop sem emenda;
  - as partituras ficam dentro da escala do mundo;
  - a escolha do efeito de um `Outcome` segue a ordem de prioridade;
  - o limite dos passos e dos cliques;
  - a migração da preferência;
  - os barramentos com um contexto falso.
- **Smoke tests:** continuam mudos por padrão. Com um `AudioContext` falso, um teste confere que as ações tocam os efeitos certos e que a música troca entre o mapa, a sala e o chefe.
- **No navegador:** ouvir com você em cada etapa, nos 4 tamanhos, com a aba escondida e voltando.

## 6. Plano em etapas

Cada etapa começa com uma prévia de áudio para aprovar, segue com a integração e termina com a sua aprovação:

1. **Motor e efeitos:**
   - as novas vozes, o ruído e a percussão;
   - os barramentos;
   - os 22 efeitos ligados aos eventos;
   - a mesa de som;
   - os novos controles (§3.5).
2. **Mapa aberto:** "The six worlds", a passagem da abertura para o mapa e os motivos dos mundos trancados.
3. **Mundo 1:** o tema do mapa e as 7 salas, incluindo o guardião e o combate. Se preferir, em duas aprovações: mapa e acampamento primeiro, depois as outras salas.
4. **Mundo 2:** o tema do mapa e as 3 salas existentes, e a música da hidra.
5. **Mundos 3 a 6:** o tema do mapa e o chefe de cada um, uma etapa por mundo.

## 7. Decisões para revisar

1. **Efeitos gerados ou gravados?** A recomendação é gerar (§2). A alternativa é usar pacotes CC0 em arquivos, com download e licença para acompanhar.
2. **Controles:** chaves de música, efeitos e voz mais volume geral no menu, com mudo e M no jogo inteiro (recomendado), ou manter só o botão de três estados?
3. **Passos:** com som de passos (recomendado, suave e limitado) ou sem?
4. **PRs:** um PR por etapa (recomendado, porque cada etapa já melhora o jogo sozinha e o merge sai mais cedo) ou um PR único no fim, como na abertura?
5. **Mundo 1:** uma aprovação para o mapa e as 7 salas, ou duas (mapa e acampamento, depois as outras)?

## 8. Fora do escopo, para depois

- Sons ambientes por sala (vento, lareira, água), além da música.
- Efeitos próprios dos widgets de cada sala (o balanço do perceptron, a descida no vale).
- Vozes para os mentores.
- Música adaptativa ligada ao progresso dentro da sala.

## 9. Riscos e limitações

- **Gosto é subjetivo.** É para isso que existem as prévias e a mesa de som, antes de qualquer integração.
- **Excesso de som cansa.** Os limites por segundo, a prioridade de um efeito por `Outcome` e o volume baixo dos efeitos existem por isso, e a chave *Effects* resolve para quem não quiser.
- **Memória:** loops longos a 22 kHz pesam cerca de 5 MB cada. Guardamos só os dois em uso.
- **Primeiro gesto:** continua valendo. Quem chega ao mapa por *Continue* já clicou, então o som está liberado.
