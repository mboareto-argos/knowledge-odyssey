# Proposta — HUD dos locais: o modo *Room only*

Status: **revisão 1** · ✅ implementada: aprovada com Q1–Q5 como recomendado · 2026-12-04 · [ADR 0019](../adr/0019-interior-hud.md)
Referências: ADR 0006 (layouts de celular em pé e deitado), ADR 0012 (Map only e HUD do mapa), ADR 0014 (interiores), ADRs 0015–0018 (camp, biblioteca, observatório, cottage).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

## 1. Diagnóstico

### 1.1 O que acontece hoje

Os números foram medidos no navegador, no *Cartographer's Cottage* (320 × 208 px), com o demo *Mid-journey*, numa tela de celular deitado de 812 × 375:

| Situação | Cabeçalho | Barra de pontos | Área da sala | Quanto da altura da sala aparece |
| --- | --- | --- | --- | --- |
| Sem painel | 84 px | 127 px | 812 × 164 px | 82 de 208 px (39%) |
| Com o Tally Board aberto | 84 px | 127 px, na coluna da esquerda | 471 × 118 px | 59 de 208 px (28%) |

Mal se vê a sala e por onde o explorer anda. Em pé (375 × 812) e no desktop a sala aparece bem, porque sobra altura.

### 1.2 Por quê

- **O interior é uma grade fixa de três faixas:** cabeçalho, sala e barra de pontos (`.interior` em `app.css`). As faixas de cima e de baixo têm altura de conteúdo e a sala fica com o resto.
- **No celular deitado nada se compacta.** O mapa já tem uma regra para telas baixas na horizontal (`max-height: 520px` e `orientation: landscape`, ADR 0006), mas o interior não tem. O título quebra em duas linhas e os 8 pontos aparecem com legenda, em duas ou três linhas.
- **A sala nunca é desenhada abaixo de 2×** (`interiorView.ts`, para o pixel art ficar nítido). Quando ela não cabe, a câmera segue o explorer e mostra só uma faixa em volta dele.
- **Com um painel aberto, a grade ganha uma coluna à direita**, de `min(420px, 42vw)`. Nessa coluna ficam o cabeçalho e o painel, e a barra de pontos desce para baixo da sala, na coluna da esquerda.

### 1.3 O que já existe e serve de modelo

O mapa tem o modo **Map only** (ADR 0012): o botão do olho ou a tecla H escondem a barra de cima e mostram um HUD flutuante. Esse HUD tem uma placa com nome, nível e XP, os botões do canto (Menu e o olho) e uma hotbar de itens embaixo, com casas de 44 px. A preferência é guardada fora do save (`prefs`, em `persist.ts`), inclusive durante o demo.

Dentro de um interior, as teclas do mapa ficam desligadas (`busy()` em `MapHud.tsx`), e a tecla H não faz nada.

## 2. Objetivo e princípios

- **A sala usa a tela inteira** quando falta altura, com um HUD por cima, no espírito do Map only.
- **Os quatro locais ganham o modo de uma vez** (biblioteca, camp, observatório e cottage), porque o layout é comum a todos.
- **Nada muda em conteúdo, arte, progresso ou save** (formato 4). A preferência continua em `prefs`, como já é hoje.
- **O desktop e o celular em pé continuam iguais** enquanto o modo estiver desligado.

## 3. Proposta

### 3.1 Quando o modo liga (Q1)

```
roomOnly = telaBaixaDeitada || mapOnly
telaBaixaDeitada = matchMedia('(max-height: 520px) and (orientation: landscape)')
```

- **No celular deitado o modo liga sozinho**, pela mesma regra de tela que o mapa já usa. Lá é o único layout em que a sala aparece, então o botão do olho não aparece no interior (Q4).
- **Nas outras telas, o modo segue a preferência do Map only.** A tecla H e o botão do olho passam a funcionar também dentro dos locais, com uma chave só para o mapa e os locais. Quem prefere o mapa sem barra provavelmente quer a sala sem barra também.
- **A regra é uma função pura** (`roomOnly(mapOnly, shortLandscape)`) e tem teste. Girar o celular troca o layout na hora, porque o `matchMedia` é observado.

### 3.2 O HUD

```
┌──────────────────────────────────────────────────────────────┐
│ ┌──────────────────────────┐                    [↩] [👁]     │
│ │ The Cartographer's Cottage│                                 │
│ │ COMPLETED ▓▓▓▓░░░ 20/50 XP│                                 │
│ └──────────────────────────┘                                  │
│                        (a sala inteira)                       │
│                                                               │
│            [✦][🧭][🧭][📚][✎][▦][💬][🗄]                       │
└──────────────────────────────────────────────────────────────┘
```

- **Placa, em cima à esquerda:**
  - o nome do local, numa linha, com reticências se não couber;
  - o estado (*Completed*, *In progress*…) e a barra de XP com `20/50 XP`.
  - Ela usa as mesmas classes da placa do mapa (`.hud-plate`). A linha com o mundo e o tema sai da placa; ela continua no painel do lugar, no mapa.
- **Canto, em cima à direita:**
  - **↩**: volta ao mapa, com o rótulo acessível *Back to the map*;
  - **o olho**: *Show bar* e *Hide the bar, room only (H)*, só fora do celular deitado.
- **Barra de pontos, embaixo:**
  - uma fileira de casas de 44 × 44 px, só com o ícone, como a hotbar do mapa (`.hotbar` e `.hot-slot`). Os 8 pontos ocupam 8 × 44 px mais os espaços, cerca de 390 px, e cabem em 667 px;
  - o ponto ao alcance ganha a borda dourada e o ponto aberto fica preenchido, como hoje;
  - a legenda vira `title` e `aria-label`, e a etiqueta que a sala já desenha sobre o ponto próximo continua;
  - a linha de ajuda (*WASD or arrows…*) some nesse modo.
- **Teclado, toque e clique:** WASD, setas, E, Esc e o toque no chão continuam iguais. Só a tecla H é nova dentro dos locais.

### 3.3 Painéis no modo Room only (Q3)

- **Com a tela deitada, o painel abre como uma folha sobre o lado direito**, com largura `min(420px, 46vw)` e altura total. Ele não abre mais uma coluna na grade, então a sala continua do mesmo tamanho atrás dele.
- **A barra de pontos se centraliza na parte visível**, à esquerda da folha, como a hotbar do mapa já faz com os painéis (`.app:has(.panel.side-right) .hotbar`).
- **Com a tela em pé** (o modo ligado pela preferência num celular em pé), o painel abre como hoje, uma folha de baixo com `52dvh`, mas por cima da sala.
- **O resultado em 812 × 375:** com o painel aberto, a parte visível da sala tem cerca de 440 × 375 px, ou 220 × 187 px de sala. Hoje são 236 × 59.

### 3.4 Câmera e escala

- **Escala:** continua sendo a maior escala inteira que mostra a sala, nunca abaixo de 2×. Ela passa a ser calculada sobre a **área livre**, que é a tela menos a placa e a barra de pontos. O painel fica de fora dessa conta, para que abrir e fechar painéis não mude o zoom.
- **Câmera:** fica numa função pura nova, `cameraFor(sala, tela, folgas, explorer)`, com testes. As `folgas` são o espaço coberto pelo HUD em cada lado (em cima a placa, embaixo a barra, à direita o painel).
  - Se a sala cabe na área livre, ela fica centralizada nessa área.
  - Se não cabe, a câmera centraliza o explorer na área livre. Ela pode passar da borda da sala até o tamanho da folga, para que nenhum canto fique preso embaixo do HUD. Por exemplo, a porta continua visível acima da barra de pontos.
- **Como as folgas chegam à câmera:** a vista ganha `setInsets({top, right, bottom, left})`. O React mede a placa, a barra e o painel com um `ResizeObserver` e repassa os valores.
- Com o modo desligado as folgas são zero, e a câmera e a escala dão exatamente o que dão hoje. Um teste confere isso.

### 3.5 Acessibilidade e movimento

- A ordem de foco é: placa, ↩, olho, barra de pontos, painel.
- A placa tem `aria-label` com o estado e o XP, como a barra de hoje.
- Nenhuma animação nova. A folha usa a animação que o painel já tem, desligada com movimento reduzido.
- As casas de 44 px atendem o tamanho mínimo de toque.
- As áreas seguras (`env(safe-area-inset-*)`) valem nos quatro cantos, por causa do entalhe do celular deitado.

## 4. O que não muda

- O conteúdo, a arte, os pontos, as rotas, os checks, os widgets e o XP de todos os locais.
- O save (formato 4). A preferência `mapOnly` continua em `prefs` e não ganha campo novo.
- O layout com o modo desligado, no desktop e no celular em pé.
- O mapa e o seu Map only. A única mudança fora dos locais é que H e o olho passam a funcionar também dentro deles.

## 5. Testes e verificação

- **Automáticos:**
  - `roomOnly()`: as quatro combinações;
  - `cameraFor()`:
    - folgas zero dão a câmera de hoje;
    - a sala que cabe fica centralizada na área livre;
    - o explorer fica centralizado na área livre;
    - os quatro cantos da sala alcançam a área livre;
    - abrir o painel não muda a escala;
  - os testes de interiores continuam passando sem mudança.
- **No navegador**, com o demo *Mid-journey* e depois o progresso real restaurado:
  - **812 × 375 e 667 × 375, nos quatro locais:** andar com toque e teclado até os cantos e a porta, abrir e fechar painéis, girar para em pé e voltar;
  - **375 × 812:** igual a hoje com o modo desligado, e funcionando com o modo ligado pela preferência;
  - **desktop:** igual a hoje, e H liga e desliga o modo dentro de um local;
  - o console sem erros novos.
- **Medição de aceite em 812 × 375 no cottage:** sem painel aparecem pelo menos 180 dos 208 px de altura da sala; com painel, pelo menos 180 px de altura e 200 px de largura.

## 6. Plano

✅ Concluído em 2026-12-04 (ADR 0019). Na implementação, o tamanho das casas da barra passou a depender do número de pontos (o camp tem nove) e da largura livre, para caber em 667 × 375 com o painel aberto (casas de 38 px).

Uma etapa só, na branch `feat/interior-hud`, com o processo de sempre:
- tarefa na Central, com estes critérios de aceite;
- testes automatizados, `tsc -b` e `vite build`;
- verificação no navegador como no §5;
- ADR 0019 (HUD dos locais), uma nota no ADR 0012 sobre a chave compartilhada e o README;
- relatório e pausa para a sua aprovação.

Arquivos previstos:
- `src/app/interior/Interior.tsx` e um `InteriorHud.tsx` novo;
- `src/engine/interiorView.ts` (`setInsets`, escala pela área livre);
- `src/engine/interiorCamera.ts` (novo, com testes);
- `src/app/MapHud.tsx` (H e o olho dentro dos locais);
- `src/app/app.css`.

## 7. Decisões

| # | Decisão | Proposta |
| --- | --- | --- |
| Q1 | Quando o modo liga | Recomendo: sozinho no celular deitado, e pela preferência do Map only (H e o olho) nas outras telas, com uma chave só |
| Q2 | Onde fica a barra de pontos | Recomendo: uma fileira de ícones embaixo, como a hotbar. Uma coluna à esquerda não cabe: 8 casas de 44 px pedem mais de 375 px de altura |
| Q3 | Painel com a tela deitada | Recomendo: folha por cima, com a câmera ajustada pelas folgas. Manter a coluna lateral de hoje deixa só 118 px de altura de sala |
| Q4 | Dar para desligar o modo no celular deitado | Recomendo não. Desligado, a sala volta aos 39% de altura, e o botão só confundiria |
| Q5 | Teclas 1–8 para ir aos pontos, como a hotbar do mapa usa 1–9 para itens | Recomendo deixar para depois. Não é preciso para o problema, e os números podem ser úteis nos widgets |
