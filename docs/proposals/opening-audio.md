# Proposta — Música e narração no título e no prólogo

Status: **aprovada** · 2026-12-07 · com as recomendações do §8 (música gerada, som ligado após o primeiro gesto, pergunta do nome narrada, tom de ouvido, PR separado) · implementada (etapas 1–3, ADR 0031) · **a narração foi retirada em 2026-12-17** por decisão do usuário: a abertura fica só com música e efeitos (ADR 0032)
Referências: ADR 0030 (abertura), ADR 0012 (preferências fora do save), ADR 0026 (Pages e PWA), ADR 0023 (smoke tests).

Os textos que aparecem no jogo estão em inglês, como a interface. O resto está em português.

## 1. Diagnóstico

O jogo hoje não tem nenhum som: não há `AudioContext`, nem arquivo de áudio, nem preferência de volume. A abertura (ADR 0030) foi pensada para ser assistida: o título fica sobre uma vista animada e o prólogo conta a história em seis cenas, com o texto digitado letra a letra. Sem som, o prólogo é lido e não assistido, e o título parece uma tela parada esperando um clique.

## 2. Objetivos e princípios

- **Clima, não ruído.** Uma música calma no título e outra no prólogo, mais a voz de um narrador (o Chronicler) nas seis falas do prólogo.
- **Som é opcional e nunca obrigatório.** Tudo o que o som diz já está na tela: o texto do prólogo continua digitado e lido por leitores de tela. Sem som, a abertura fica exatamente como está hoje.
- **Começa só depois de um gesto.** Os navegadores só tocam som depois de um clique ou de uma tecla. O jogo não tenta contornar isso.
- **Leve e offline.** A música é gerada pelo próprio jogo, sem arquivo. A narração soma por volta de 0,5–1 MB e fica disponível offline depois da primeira visita.
- **Fora do mapa por enquanto.** Esta proposta cobre só a abertura. Música no mapa e efeitos sonoros nos lugares ficam para depois (§9).

## 3. Proposta

### 3.1 Música gerada pelo jogo

Dois temas curtos em loop, compostos em código e tocados pelo Web Audio (`src/audio/`), no estilo chiptune, que combina com a pixel art:

- **Title — "Six worlds at dusk":** lento (cerca de 72 bpm), em tom menor com uma subida no fim da frase. Instrumentos:
  - um pad suave (duas ondas triangulares levemente desafinadas);
  - um arpejo de onda quadrada filtrada;
  - um baixo de onda senoidal.

  Loop de cerca de 32 s.
- **Prologue — "The journal":** mais contido, para não competir com a voz:
  - pad e um sino (seno com envelope curto) a cada compasso;
  - sem bateria.

  Ao trocar de cena, a música não reinicia; ela só baixa (*ducking*) enquanto o narrador fala.

A partitura é um dado (`src/audio/score.ts`: notas, durações e instrumentos), separada do sintetizador (`src/audio/synth.ts`). Isso permite testar a partitura sem tocar som e ajustá-la depois sem mexer no motor.

Por que gerar em vez de usar um arquivo:

- não há licença de terceiros para verificar;
- não pesa no download nem no cache offline;
- o volume e o *ducking* ficam sob controle fino.

A alternativa, uma faixa gravada (feita por você ou com licença livre), está em §8.

### 3.2 Narração do prólogo

O Chronicler narra as seis falas do prólogo (`PROLOGUE` em `src/content/opening.ts`) e a pergunta do nome (*How shall the journal call you?*):

- **Arquivos:** um por fala, em `public/audio/narration/`, de `prologue-1.opus` a `prologue-6.opus`, mais `name-question.opus`.
- **Sincronia com o texto:** a digitação passa a durar o mesmo tempo da fala. A duração do arquivo vem de um manifesto gerado no build (`narration.json`). Sem áudio, a digitação mantém os 28 ms por letra de hoje.
- **Avançar:** *Next* durante a fala completa o texto e corta a voz com um fade de 150 ms. *Skip* para tudo. Não há avanço automático: o jogador sempre clica para seguir.
- **A linha com o nome** (*Then it is written: …*) não é narrada, porque o nome varia. O Chronicler fala só as partes fixas; essa linha toca apenas o sino da música.

### 3.3 Tratamento da voz

Você grava; eu trato com `ffmpeg` num script versionado (`scripts/narration.ts`), para que qualquer regravação passe pelo mesmo caminho:

1. corte do silêncio no início e no fim (`silenceremove`);
2. redução de ruído de fundo (`afftdn`);
3. equalização de narrador: corte abaixo de 80 Hz, mais corpo em 120–200 Hz e menos aspereza em 3–5 kHz;
4. compressão leve e normalização para −16 LUFS (`loudnorm`), para que as falas tenham o mesmo volume;
5. opcional: um reverb curto de sala (`aecho`), para soar como uma biblioteca e não como um quarto;
6. exportação em Opus mono a 48 kbps (cerca de 6 KB por segundo), além do manifesto com a duração de cada fala.

A voz continua sendo a sua. Se quiser algo mais "narrador", dá para descer um pouco o tom (`asetrate` + `atempo`, cerca de −1 a −2 semitons) e testar de ouvido com você.

### 3.4 Controles de som

- **Botão de som** no rodapé do título e no canto do prólogo, com três estados: *Sound on* (música e voz), *Voice only* e *Muted*. O estado aparece com um ícone 16×16 e um rótulo para leitores de tela.
- **Preferência** `sound: 'on' | 'voice' | 'off'` nas prefs (`knowledge-odyssey:prefs`), fora do save, como `mapOnly`. Padrão: `'on'`. O som só começa depois do primeiro gesto do jogador; até lá o botão mostra *Sound on*, sem tocar nada.
- **Volume:** a música fica bem mais baixa que a voz, com um mixer fixo (música a −18 dB e −28 dB durante a fala; voz a 0 dB). Não há slider nesta etapa.
- **Ao entrar no mapa** (*Begin the journey* ou *Continue*), a música some num fade de 1,5 s.
- **Aba escondida:** quando o jogador troca de aba, o áudio pausa e volta ao retornar.

### 3.5 Acessibilidade e movimento reduzido

- O texto do prólogo continua na tela e na região `aria-live`, com ou sem voz.
- Com movimento reduzido, o texto aparece inteiro de uma vez; a voz, se estiver ligada, toca normalmente.
- O botão de som é um `button` com `aria-pressed`, alcançável pelo teclado. A tecla **M** alterna entre os estados no título e no prólogo.

### 3.6 Offline e PWA

- Os `.opus` entram no precache do service worker (`globPatterns` passa a incluir `opus`). São cerca de 0,5–1 MB a mais na primeira visita.
- Se um arquivo de voz falhar ao carregar, aquela fala segue só com texto, sem erro na tela.

## 4. Roteiro de gravação

**Como gravar:**

- Num cômodo pequeno e com tecidos (um closet é ótimo), com o celular ou um microfone a cerca de 20 cm da boca, levemente de lado.
- Arquivo WAV ou M4A, um por fala, com cerca de 1 s de silêncio antes e depois. Nomes: `prologue-1` a `prologue-6` e `name-question`.
- Tom calmo, de quem conta uma história antiga ao pé do fogo; mais devagar do que parece natural; pausas nas vírgulas e nos travessões. Duas ou três tomadas de cada fala ajudam a escolher.
- Coloque os arquivos brutos em `assets/narration/raw/`, que fica fora do repositório, e eu rodo o tratamento.

**As falas** (as mesmas da tela; se quiser mudar uma palavra para soar melhor falada, mudamos o texto também):

1. *Beyond the gate lie six worlds, each one built on the last.*
2. *Fields where numbers hold the ground together. A forest that learns. A city of scribes, islands of agents, an empire of machines — and, at the edge, what no one knows yet.*
3. *Each world ends at a guardian. None of them can be talked past. They yield only to what you can show.*
4. *You are an engineer. You have built systems that never sleep. Now you set out to understand the minds you will build next.*
5. *I keep the journal of the Odyssey. I write down only what you prove — a notebook, a result, an explanation in your own words. No shortcut ever reaches these pages.*
6. *A year, a little every day. The first camp is lit. Your Odyssey begins.*
7. (name) *How shall the journal call you?*

## 5. O que não muda

- O save e o `SAVE_VERSION`.
- O fluxo da abertura (ADR 0030): passos, *Skip*, Esc e o tour.
- O mapa e os lugares continuam sem som.

## 6. Testes e verificação

- **Unidade:**
  - a partitura: duração do loop, notas dentro da escala, nenhum instrumento acima do volume do mixer;
  - o manifesto de narração: uma entrada por fala, duração positiva;
  - a preferência `sound` lida e gravada;
  - a duração da digitação ajustada à fala.
- **Smoke tests:** rodam com som desligado por padrão (as prefs de teste já usam esse mecanismo). Um teste liga o som e confere que nada quebra sem um `AudioContext` real, com um stub, e que o botão alterna os três estados.
- **No browser:** ouvir o título e o prólogo com você, nos 4 tamanhos, com a aba escondida e voltando, e com movimento reduzido.

## 7. Plano em etapas

1. **Motor e música:** o sintetizador, os dois temas, o botão de som, a preferência e o fade ao entrar no mapa. Primeiro gero uma prévia em WAV dos dois temas para você aprovar, como fizemos com o PNG da arte.
2. **Narração:** o script do `ffmpeg`, o manifesto, a voz sincronizada com a digitação e o *ducking*. Começo com uma voz provisória de teste e troco pelas suas gravações quando chegarem; você aprova o tratamento de ouvido.
3. **Fechamento:** ADR 0031, README e testes; a sua aprovação.

Cada etapa é aprovada antes da seguinte, e o merge vem no fim, num PR próprio, depois do PR da abertura.

## 8. Decisões para revisar

1. **Música gerada ou gravada?** A recomendação é gerar (§3.1). A alternativa é uma faixa gravada por você ou com licença livre (CC0), em arquivo Opus de cerca de 1–2 MB.
2. **Padrão do som:** ligado após o primeiro gesto (recomendado) ou desligado até o jogador ligar?
3. **Narrar a pergunta do nome?** A recomendação é sim, por ser a única fala do Chronicler que pede uma resposta.
4. **Tom da voz:** a sua voz natural tratada, ou com o tom levemente mais grave (§3.3)? Decidimos de ouvido na etapa 2.
5. **Este trabalho entra no PR da abertura ou num PR separado depois?** A recomendação é separado, para a abertura não esperar as gravações.

## 9. Fora do escopo, para depois

- Música por mundo no mapa, com transição ao trocar de mundo.
- Efeitos sonoros: passos, abrir um lugar, registrar uma evidência, subir de nível, vencer um boss.
- Mentores com voz.
- Slider de volume nas configurações.

## 10. Riscos e limitações

- **Autoplay:** o primeiro som só acontece depois de um gesto. Quem abre o jogo e só espera não ouve nada até clicar.
- **iOS Safari** pausa o `AudioContext` em segundo plano e às vezes exige um novo gesto para retomar. O botão de som serve como esse gesto.
- **Qualidade da gravação caseira:** o tratamento resolve ruído leve e volume, mas não eco forte nem barulho alto; daí a dica do closet.
- **Gosto musical é subjetivo:** a prévia em WAV antes de integrar é o que reduz esse risco.
