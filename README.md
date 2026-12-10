# VanBerto's — Missão Natal

> **Edição de Natal** (jogo à parte, não é um modo do jogo normal): os mesmos 20 níveis, quizzes e bosses, com visual natalício.
> - Gorro de Pai Natal no VanBerto's, nos vilões e nos 4 bosses; grinalda no portal; neve nas plataformas e nos canos.
> - Fundos, mapas e sala secreta com neve (as zonas verdes das ilustrações foram «nevadas» — ver os `.webp`).
> - Neve a cair e luzinhas (`natal.js` / `natal.css`; botão «❄️ Neve» no menu). Se o computador estiver lento, a neve
>   aligeira-se sozinha (menos flocos, luzes paradas) e, em último caso, desliga-se nessa sessão.
> - Guizos nos itens, «Jingle Bells» no fim de cada nível e «We Wish You a Merry Christmas» no final do jogo.
> - «🎄 Dica de Natal» no fim de cada um dos 20 cartões «Sabias que…?» (`data-quiz.js`, lista `NATAL_TIPS`) e 10 curiosidades
>   novas sobre burlas de Natal nas salas secretas (`fact:` em `data-levels.js`).
> - Ícones da aplicação (instalar no ecrã, separador do navegador) com gorro de Pai Natal.
> - Textos festivos: chegada a cada mundo, falas de entrada dos 4 bosses, «Boas Festas» no ecrã de vitória e no certificado.
> - **natal24 — o 🎁 atira sempre; o portal só abre depois de jogares** (`game/gifts.js`, `game/items.js`, `game/level.js`, `game/door.js`):
>   (1) **Atirar com o ↓ ainda premido:** quem apanhava o presente agachando-se e continuava com o dedo no ↓ carregava no 🎁/X e o jogo
>   *pousava* o presente em vez de o atirar («apanho e não consigo mandar»). Agora o 🎁/X **atira sempre**; só pousa se carregares no ↓
>   DE NOVO depois de apanhar (e o mantiveres). Teste com toque real no botão 🎁. (2) **Garantia «nível não se faz sem jogar»:** há um
>   relógio de jogo por nível (`playedMs()` em `items.js`, só conta quando o jogo está a correr — sem cartões, quiz, pausa ou transição)
>   e o portal só abre depois de `MIN_PLAY_MS` = 6 s (as 2 funções de overlap da porta, em `level.js` e `door.js`). Não consegui
>   reproduzir o «nível 2 apareceu como feito sem eu jogar» (fluxo completo com toques reais e toques duplos: a lista de níveis
>   concluídos ficou sempre certa), por isso isto é uma barreira de segurança, não a correção de uma causa encontrada. Teste novo:
>   «Portal: não abre antes de 6 s de jogo a correr no nível»; os testes que usam `teleport_to_door` esperam por esse relógio.
> - **natal23 — caixa do presente justa, chuto, brilho, vibração e «Saltar» nos cartões** (`game/gifts.js`, `cinematics.js`,
>   `dia-crianca.css`, `index.html`): (1) **Caixa de colisão do presente FIXA (42×46 px, encostada aos pés)**: o desenho estica/encolhe
>   ao andar (escalas absolutas em `level.js`) e a caixa do Arcade seguia essa escala — chegava a 65×51 px para um desenho de ~36 px
>   («bati sem lhe tocar»). Medido: largura 41,9–42,1 e altura 46,0–46,1 enquanto a escala varia 0,95–1,20. (2) **Chutar**: ir
>   contra um presente fechado, de lado e a andar (≥ 90 px/s), atira-o como a carapaça do Mário; não chuta se estiveres agachado
>   (queres apanhá-lo), se já levas um presente, a cada pisão (450 ms de carência) nem quando estás por cima. (3) **Brilho amarelo a
>   piscar** num presente fechado quando estás a < 96 px, e dica «⬇ Agacha-te» (3×); alcance de apanhar 64 → 70 px. (4) **Vibração**
>   curta (`navigator.vibrate`, Android/Chrome; o Safari do iPhone ignora; respeita «reduzir movimento») ao pisar (22 ms), apanhar
>   (14), atirar ([10,20,28]), chutar (30) e derrubar um mau (18). (5) **Cartão de título da região** (o que aparece ao tocar num nível
>   do mapa) ganhou um botão **«Saltar ⏭»** que o fecha de uma vez (antes: 2 toques ou ~5 s). Novos testes de fumo: «Presente-armadilha:
>   caixa fixa, pisão e chuto vibram…» e «Cartão de título: Saltar».
> - **natal22 — agachar perto do presente pisado apanha-o** (`game/gifts.js`, `dia-crianca.css`, `index.html`): no telemóvel o botão 🎁
>   passava despercebido. Agora basta **agachar (↓ / S / botão ↓) a menos de ~64 px de um presente fechado** para o apanhar; **X ou o
>   botão 🎁 atiram**, e ↓ + X (com ↓ premido há > 0,7 s) pousa-o. O botão 🎁 **pulsa enquanto levas o presente**. A dica depois de
>   pisar passou a «⬇ Agacha-te perto para apanhar». Novo teste de fumo: «Presente-armadilha: agachar perto apanha, X atira, ↓+X pousa».
> - **natal21 — já não se morre «sem controlo» ao mudar de nível** (`game/map.js`): ao tocar num nível no mapa, o jogo mostra o cartão
>   de título da região (~5 s) e a transição ANTES de carregar o nível novo. Como `startLevelFromMap()` desligava a pausa do mapa
>   e esses ecrãs não contam como «overlay» para o vigia do `update()`, a física era retomada e o nível ANTIGO corria por baixo
>   (VanBerto's invisível junto à porta, sem controlo, sem proteção) — e podia perder vidas antes de o nível novo começar. Agora
>   `startLevelFromMap()` põe `awaitingQuiz` a true e pausa a física; `loadLevel()` e o cartão «Sabias que…?» libertam-no como
>   antes. Medido: do clique até ao cartão o estado fica sempre congelado (física em pausa, vidas intactas).
> - **natal20 — pisar o presente funciona a sério; proteção ao arrancar o nível** (`game/gifts.js`, `game/items.js`, `game/level.js`,
>   `game/scene.js`): (1) o pisão só contava se o jogador já viesse a descer, mas o 1.º toque num salto dá-se muitas vezes ainda a
>   subir → quase nunca pisava e perdia-se uma vida. Agora conta quando os **pés estão na parte de cima** do presente (60 % superiores
>   da caixa, que encolhe/estica ao andar), mesmo a meio do salto; bater de lado no chão continua a ser dano. O pisão vem antes do
>   teste de invulnerabilidade, por isso funciona também durante a proteção. (2) **Proteção de arranque:** quando o nível começa
>   mesmo (cartão «Sabias que…?» fechado, física a andar) o VanBerto's fica **2,5 s a piscar e invulnerável**; (a proteção de 1,5 s «na
>   transição» que aqui constava estava no sítio errado e foi retirada em natal21). Antes, um mau podia tirar uma vida ao jogador
>   parado no ponto de partida em 1,7–3,7 s. Verificado nos 20 níveis em Fácil e em Difícil.
> - **natal19 — o presente pisado recolhe os pés** (`textures.js`, `game/gifts.js`): ao ser pisado, o Presente-armadilha faz um pequeno
>   «trás!» (encolhe e volta) e fica **fechado com os pés recolhidos** dentro da caixa. Nos últimos ~1,5 s antes de acordar, os pés
>   **espreitam por baixo e mexem** (imagem nova `vilao_bug_w`), como aviso. A mecânica de pisar/agarrar/atirar não mudou.
> - **natal18 — presente que se pisa, agarra e atira; pés que andam; sem rena** (`game/gifts.js`, novo): o **Presente-armadilha** pode ser
>   **pisado** (cai em cima dele → fecha a tampa e fica «tonto», sem fazer mal), **agarrado** (tecla **X** ou botão 🎁 no telemóvel) e
>   **atirado** (**X** outra vez; com ↓ pousa-o): voa, ressalta nas paredes e derruba os maus que apanhar (+50, +100, +150… em cadeia).
>   Acorda ao fim de ~7 s (pisca no fim). Não se aplica aos bosses. Os maus passam a ter **pés que andam** (2 imagens alternadas:
>   carvão, quebra-nozes, presente, duende e pinha; o presente encolhe os pés quando salta). **A rena voadora saiu** (código, imagem e
>   ficheiro `rena-voadora.png`); no seu lugar entram mais morcegos/fantasmas de gelo.
> - **natal17 — jogo todo sem rato** (`game/keyboard.js`, novo): **Esc** fecha o ecrã aberto (Opções, Estatísticas, Álbum, Conquistas,
>   Como jogar, Mapa, Certificado, Rever erros) e, durante o jogo, abre o menu ☰ (**M** também); nunca fecha o quiz. No menu ☰ o foco vai
>   para o 1.º botão e **↑ ↓ / Home / End** percorrem-no; ao fechar, as setas voltam a mover o VanBerto's. **Espaço** ativa o botão focado
>   (o Phaser capturava o Espaço e os botões ficavam mudos). **Tab** fica preso dentro do ecrã/menu aberto. Cada ecrã recebe o foco ao
>   abrir e devolve-o ao botão que o abriu ao fechar. **Anel de foco dourado** em todos os botões/campos (`:focus-visible`, só com teclado).
>   Ajuda («Como jogar» e «Opções») atualizada com as teclas.
> - **natal16 — drone de entregas de Natal:** o «drone hostil» (Difícil/Extremo e reforços do boss no Extremo) passa a ter gorro de Pai Natal,
>   olhos zangados, hélices animadas e uma **prenda pendurada**. Quando passas por baixo avisa com «!» e larga uma prenda-bomba que explode
>   em confetti ao tocar no chão (lógica em `game/hazards.js`; só nos níveis normais). Fica sem prenda ~2 s e volta a ter. Ensina que
>   não se aceitam prendas de desconhecidos.
> - **natal15 — vilões de Natal:** os 3 vilões de chão deixam de ser as «bolas» azul/vermelha/verde e passam a ser o **Carvão zangado**
>   (`vilao_round`, mini), o **Quebra-nozes soldado** (`vilao_spike`, patrulha) e o **Presente-armadilha** com dentes (`vilao_bug`, salta);
>   balançam em vez de rodar (`game/scene.js`). >   **duende** (avisa com «!» e investe), **pinha-ouriço** (anda e rola), **morcego de gelo** (mergulha na tua direção) e **fantasma de gelo**
>   (persegue devagar e pára a piscar). Se o duende/pinha não couber numa plataforma pequena, entra um morcego/fantasma no lugar.
> - **natal14 — obstáculos e inimigos mais variados** (`game/hazards.js`, novo): pingentes de gelo que caem (aviso: tremem e aparece uma
>   sombra no chão), bolas de neve a rolar, lagos gelados onde se escorrega, tapetes rolantes (esteira do correio / das compras), chaminés
>   que levantam o jogador (com flocos por cima), zonas de baixa gravidade (Natal no Espaço), **renas voadoras** (ondas altas ou
>   mergulhos até ao chão) e **bonecos de neve atiradores** (bolas de neve em arco; ficam parados). Cada nível tem a sua combinação
>   (tabela `PLAN` em `hazards.js`: um obstáculo novo por nível, ligado ao tema, que depois se combina com os anteriores; Difícil/Extremo
>   ganham +1 pingente/bola/boneco). As fileiras de blocos «?» passam a ter 3 alturas. O nível 2 ganha um fio de luzinhas.
> - **natal13 — estética e obstáculos da «Missão Internet Segura»:** visual claro (fundo creme com pontinhos de Natal,
>   cartões brancos com contorno marinho e sombra dura, botões e HUD no mesmo estilo; neve com contorno azul-gelo para se ver
>   sobre o fundo claro). Obstáculos novos em `game/blocks.js`: gelo fino que cai, fio de luzinhas intermitente, vento gelado,
>   presentes «?» e blocos de gelo (cabeçadas; o 🛡️ escudo parte o gelo) e flocos ❄️ (100 = +1 vida). **Bosses novos**
>   (`game/boss-art.js` + `boss-*.png`): Pai Natal Malvado, Duende Trapaceiro, Homem de Gengibre Gigante e Boneco de Neve Furioso.
> - O progresso e a cache offline têm nomes próprios (`vanbertos_ciberseguranca_natal_save_v1`, `natal-vanbertos-…`),
>   por isso nunca se misturam com os do jogo normal.


Jogo de plataformas educativo sobre o Natal (história, tradições, ciência e tecnologia), feito com Phaser 3 e módulos ES nativos.
Sem *build step*: os ficheiros publicam-se tal como estão (GitHub Pages).

## O jogo

- **natal12:** o número da versão já não aparece no ecrã inicial (a etiqueta `#versionTag` continua no HTML, escondida, porque os testes em `_dev/` leem-na); o Mapa ganhou «🏠 Menu principal» (sempre disponível, mesmo antes do 1.º nível; pede confirmação se houver um nível em curso) e «🚪 Sair do jogo»; «Fechar» só fecha o mapa — e, se o mapa abriu logo depois de «Nova Aventura», volta ao menu principal em vez de deixar o ecrã escuro; o Mapa ficou mais compacto em janelas entre 521 e 820 px de altura (`natal.css`).
- **20 níveis em 4 mundos**, cada um terminado por um boss temático:

  | Mundo | Níveis | Boss |
  | --- | --- | --- |
  | Reino das Tradições | 1–5 | Pai Natal Malvado |
  | Vale das Prendas e da Música | 6–9 | Duende Trapaceiro |
  | Fortaleza da Família | 10–15 | Homem de Gengibre Gigante |
  | Cidade da Magia | 16–20 | Boneco de Neve Furioso |

- **Quiz** no fim de cada nível (e outro depois de vencer cada boss). Estrelas por nível (até 3),
  artefactos, conquistas, mapa da aventura e certificado.
- **Sem perguntas repetidas** numa aventura: os 20 níveis usam 20 temas distintos (um por nível), e dentro de cada
  tema uma pergunta só volta a sair depois de todas as outras do banco terem saído (`pickQuizForLevel`,
  `game/quiz.js`). O quiz de cada boss usa o mesmo tema do último nível desse mundo e também passa por esta
  proteção, para nunca repetir a pergunta que o aluno acabou de ver à porta desse nível.
- **Certificado**, a qualquer momento (☰ Menu → 🏅 Certificado, mesmo a meio de um nível) — não só ao terminar os 20
  níveis. Antes de terminar mostra "Certificado de Progresso" (níveis feitos, pontos, estrelas, e a percentagem de
  acertos calculada só sobre os níveis já jogados — não penaliza o que ainda falta) e esconde "🔄 Jogar de novo"
  (reinicia TUDO — só faz sentido depois de terminar). Ao terminar os 20 níveis passa a "Certificado Oficial", igual
  a antes. Pode imprimir-se em qualquer dos dois casos (🖨️ Imprimir).
- **Dificuldade** (escolhida em "Nova Aventura", alterável em Opções): 😊 Fácil (3 vidas),
  🎓 Difícil (2 vidas) e 🔥 Extremo (1 vida). O Difícil e o Extremo usam o quiz mais técnico, com 4 opções de resposta. Há ainda o *Modo Exploração*
  (sem vilões, sem perder vidas).
- **Controlos**: setas para andar e saltar (ou Espaço), `↓`/`S` para agachar, `P` pausa,
  `F` ecrã inteiro, `H` alto contraste. Em telemóvel há botões táteis. O quiz e os menus
  também se usam só com o teclado.

## Ficheiros

| Ficheiro | Para que serve |
| --- | --- |
| `index.html` | Estrutura, overlays e carregamento (`phaser.min.js` + `dia-crianca.js` como módulo) |
| `dia-crianca.js` | Só arranca o jogo (importa e chama o `game/`, ver «Estrutura do código» abaixo) |
| `dia-crianca.css` | Estilos e declaração (`@font-face`) dos tipos de letra |
| `fonts/` | Baloo 2 (400, 600, 700, 800) e Nunito (400, 600, 700 e 400 itálico), `woff2` latino, com as licenças OFL |
| `phaser.min.js` | Phaser **3.90.0** minificado, servido localmente (sem CDN) |
| `sw.js` | Service worker: modo offline (guarda o jogo na 1.ª visita; uma cache por versão) |
| `game/` | Motor do jogo, dividido em 29 módulos (física, níveis, bosses, quiz, UI, guardar/continuar — ver «Estrutura do código») |
| `LICENSE-Phaser.txt` | Licença MIT do Phaser (obrigatória ao distribuir o `phaser.min.js`) |
| `_dev/` | Ferramentas de desenvolvimento (verificações, teste no Chromium, script de lançamento, conversor de fundos) e os JPG originais dos fundos (`_dev/originais/`). Não são necessárias no site publicado |
| `data-quiz.js` | Perguntas — `QUIZ_BY_THEME` (Fácil, 185 perguntas, 3 opções) e `QUIZ_BY_THEME_AVANCADO` (Difícil e Extremo, 166 perguntas, 4 opções) —, curiosidades e artigos |
| `data-levels.js` | `THEMES` e `LEVELS` (definição dos 20 níveis) |
| `data-bosses.js` | Definição dos bosses e das suas arenas |
| `data-story.js` | Narrativa: introduções de região, falas dos bosses, letreiros |
| `data-progression.js` | Mapa, artefactos, conjuntos e conquistas |
| `data-flavor.js` | Frases de elogio, dicas e mensagens dinâmicas |
| `textures.js` | Gera as texturas (personagem, vilões, bosses, plataformas) em canvas |
| `background.js` | Fundos, parallax e decorações |
| `cinematics.js` | Cartões de título e diálogos de cinemática |
| `stars.js` | Estrelas por nível |
| `achievements.js` | Conquistas |
| `audio.js` | Som por síntese WebAudio (sem ficheiros de áudio) |
| `storage.js` | Progresso guardado numa única chave de `localStorage` (`vanbertos_ciberseguranca_natal_save_v1` nesta edição) |
| `vanberto_real.png` | Mascote usado fora do jogo — gerado a partir do desenho de `textures.js` |
| `mundo*.webp`, `map-mundo*.webp`, `sala_secreta.webp` | Fundos dos níveis e mapas dos mundos |
| `manifest.json`, `icon-*.png`, `favicon*`, `apple-touch-icon.png` | Ícones e manifesto da app |

## Estrutura do código

O motor do jogo (antes um único `dia-crianca.js` com ~10 300 linhas) está dividido em 26 módulos ES em `game/`,
por assunto — a lista completa está no topo de `_dev/split_source.mjs`. Guia rápido:

| Módulo | Conteúdo |
| --- | --- |
| `game/state.js` | Estado partilhado (jogador, vidas, pontos, poderes…) e dificuldade — os outros módulos só o LEEM (`import`); para alterar usam-se as funções `set_<nome>()` que o próprio `state.js` exporta |
| `game/scene.js` | Configuração e ciclo do Phaser (`preload`, `create`, `update`) |
| `game/level.js`, `game/world.js`, `game/rooms.js`, `game/door.js` | Um nível: HUD, objetos do cenário, agachar/canos/salas secretas, porta e transição |
| `game/boss-core.js`, `game/boss-attacks.js`, `game/boss-combat.js`, `game/boss-end.js` | Os 4 combates de boss, por assunto (arranque/arena, ataques, dano/derrota, vitória) |
| `game/gifts.js` | Presente-armadilha: pisar, agarrar (X) e atirar como as carapaças do Mário |
| `game/keyboard.js` | Acesso por teclado: Esc, M, menu ☰ com setas, Espaço nos botões, Tab preso nos ecrãs, foco ao abrir/fechar |
| `game/hazards.js` | Obstáculos e inimigos novos (pingentes, bolas a rolar, gelo, tapetes, chaminés, baixa gravidade, duendes, pinhas, morcegos, fantasmas, bonecos atiradores) — ver a tabela `PLAN` |
| `game/blocks.js` | Obstáculos e surpresas de cada nível (gelo fino, luzes, vento, presentes «?», blocos de gelo, flocos ❄️), gerados no fim de `loadLevel()` |
| `game/boss-art.js` | Imagens dos 4 bosses (`boss-*.png`, recortadas) e os projéteis do Gengibre e do Boneco de Neve; se uma imagem faltar fica o desenho antigo |
| `game/quiz.js` | Quiz do fim de nível, revisão espaçada dos erros e «Sabias que…?» |
| `game/map.js`, `game/artefacts.js`, `game/screens.js` | Mapa da aventura, artefactos/Álbum/Galeria, e os ecrãs de Conquistas/Estatísticas/Opções/Certificado |
| `game/items.js`, `game/flow.js`, `game/overlays.js`, `game/ui.js` | Itens/poderes, avançar de nível e fim de jogo, gestão de ecrãs sobrepostos, botões e atalhos |
| `game/dom.js`, `game/dialogue.js`, `game/feedback.js`, `game/vanberto.js`, `game/input.js`, `game/stats.js` | Referências ao HTML, balões de fala, elogios/mensagens, animação do VanBerto's, controlos de toque, estatísticas globais |

**Porquê módulos e não classes/objetos:** o código todo continua a correr dentro do MESMO fecho de arranque de
antes (agora repartido por `init_<módulo>_<n>()`, chamadas por `dia-crianca.js` pela ordem exata em que o código
corria no ficheiro único) — só a ORGANIZAÇÃO em ficheiros mudou, não a arquitetura. Isto foi deliberado: dividir
em serviços/classes teria sido uma reescrita, com muito mais risco de mudar comportamento por engano; dividir por
ficheiro, mantendo tudo o resto igual, é uma mudança mecânica e verificável.

**Para alterar o código do jogo:** encontra o módulo certo em `game/` (a tabela acima, ou o comentário no início
de cada ficheiro) e edita-o diretamente, como qualquer outro ficheiro — este é agora o código-fonte; não há um
ficheiro único escondido algures a partir do qual `game/` seja regerado.

**Como a divisão foi feita e confirmada** (uma única vez, ao passar de `dia-crianca.js` para `game/`) fica
registado em `_dev/divisao-em-modulos/`, para consulta ou para o caso de vir a ser precisa uma divisão semelhante
no futuro (ex.: partir um módulo grande outra vez):
- `dia-crianca.antes-da-divisao.js` — o ficheiro único original, guardado tal como estava.
- `split_source.mjs` — o script que gerou `game/` e o `dia-crianca.js` atual a partir dele.
- `verify_split.mjs` — a auditoria que confirmou, função a função e efeito de arranque a efeito de arranque (por
  AST, ignorando comentários/formatação), que o resultado tem exatamente o mesmo comportamento do original.

Nenhum dos dois scripts corre automaticamente, nem faz parte do jogo publicado, e precisam de pacotes extra só
deles (`npm i acorn acorn-walk eslint-scope`) — ver o comentário no topo de cada um.

## Correr localmente

Os módulos ES não funcionam abrindo o `index.html` diretamente (`file://`). Na pasta do jogo:

```
python3 -m http.server 8000
```

e abrir <http://localhost:8000>.

## Versões e cache

Todos os ficheiros carregados pelo `index.html` e todos os `import` internos levam **a mesma**
string `?v=…` (atualmente `20261209natal24`). Tem de ser sempre igual em todo o lado: o mesmo módulo
importado com strings diferentes é carregado duas vezes, como duas instâncias separadas, e os
browsers que já têm o jogo podem ficar com uma mistura de ficheiros velhos e novos.

Não se troca à mão: `python3 _dev/release.py v80 descricao_curta` carimba a nova string em todo o
lado, corre as verificações e o teste no Chromium e gera o zip.

## Desenvolvimento (`_dev/`)

- `node _dev/check.mjs` — verificações estáticas: uma só string `?v=`, ficheiros referenciados,
  ausência de pedidos externos, banco de perguntas (nº de opções, uma certa por pergunta, tamanhos),
  português europeu (palavras a evitar e grafia) e sintaxe de todos os módulos.
- `node _dev/unit.mjs` — testes unitários rápidos (segundos, sem browser): gravação e migração do save (incl. dois separadores abertos, JSON corrompido, armazenamento cheio), estrelas (uma repetição nunca baixa), **alcançabilidade dos 20 níveis** (porta e plataformas, com a física real do jogo — se mudares a gravidade, o salto ou a velocidade, o teste avisa para atualizar as constantes) e coerência das perguntas do quiz (1 certa, sem opções repetidas, com explicação).
- `python3 _dev/smoke.py` — teste de fumo (cada teste tem tempo limite de 420 s, `SMOKE_TEST_LIMIT` muda isso; os ganchos `window.__vb_test` & co. só existem sob automação) em Chromium sem interface (precisa do Playwright): arranque,
  carregamento dos fundos, quiz Fácil e Difícil, revisão espaçada dos erros, os 4 combates de boss, movimento reduzido, HUD, botões e títulos sempre à vista nos ecrãs do menu, o cartão «Sabias que…?» a ficar por baixo desses ecrãs, coerência entre a Vitória e o Certificado, o Certificado de Progresso a meio da aventura, modo offline (automático e «Guardar tudo»), atualização do service worker, menu inicial sem scroll, sem botões soltos na grelha em telemóvel, etiqueta de versão e o ecrã de erro inesperado.
- `python3 _dev/release.py --check-only` — corre tudo isto sem mudar nada. O `release.py` corre sempre o `unit.mjs`, mesmo com `--no-smoke`.

O teste completo demora cerca de 5 minutos. Se o ambiente limitar o tempo por comando, corre-se por
partes, por exemplo `python3 _dev/smoke.py --only="Quiz Fácil|Quiz Difícil"`, e depois
`python3 _dev/release.py v82 descricao --no-smoke`.

A pasta `_dev/` não é necessária no site (o GitHub Pages, com Jekyll, ignora pastas que começam por `_`).

## Etiqueta de versão

No fim do menu inicial, em letra pequena e discreta, aparece "Versão <string>" — a mesma do `?v=`.
Serve para, ao receber um print de um problema, saber logo se é a versão mais recente ou uma mais
antiga ainda por atualizar no sítio onde está publicado. `_dev/release.py` já a atualiza sozinho,
como o resto do `?v=`; `_dev/check.mjs` recusa a versão se a etiqueta ficar desatualizada.

## Toque no telemóvel (touch-action)

Qualquer cartão clicável dentro de uma lista que desliza (`.map-region` no Mapa, `.album-card` no Álbum) tem
`touch-action: none`, e todos os botões (`.btn`, incluindo cada "Fechar") têm `touch-action: manipulation`. Sem
isto, um toque com um pequeno tremor pode ser lido pelo telemóvel como o início de um gesto de deslizar
(`touchcancel` em vez de `touchend`) — o toque nunca chega ao `onclick`, o cartão "não reage" e pode parecer que o
jogo ficou preso, sem fazer nada aos toques seguintes. Ao mexer em CSS de um cartão ou botão clicável dentro de
uma lista com `overflow-y: auto`, mantém (ou acrescenta) o `touch-action` adequado.

## Erro inesperado

Um pequeno script logo no `<body>`, antes de qualquer outro (Phaser incluído), apanha qualquer erro
não tratado (`window.onerror` e `unhandledrejection`) e mostra um ecrã simples — "Ups, algo correu
mal!" — com um botão para recarregar. O progresso já estava guardado (o jogo grava a cada ação, não
só no fim), por isso recarregar não perde nada. Fica sempre visível uma linha pequena com a mensagem
técnica do erro, para conseguires perceber o que aconteceu sem abrir as ferramentas de programador.
Só aparece uma vez por sessão, mesmo que hajam vários erros seguidos.

Para testar: abrir a consola do browser e escrever `window.__vb_triggerFatalError()`.

## Modo offline

### Guardar tudo (botão em Opções)

Em Opções, com o service worker ativo, aparece "📶 Jogar sem rede" → "⬇️ Guardar tudo": descarrega
os 18 fundos de uma vez (channel `sw.js` → `CACHE_ALL` / `CACHE_ALL_PROGRESS` / `CACHE_ALL_DONE`), com
uma barra de progresso em texto. Serve para preparar tablets numa escola, com Wi-Fi, antes de uma aula
sem rede. Sem isto, só ficam em cache os níveis por onde se passou (ver "Carregamento dos fundos").

### O resto (automático)

Na 1.ª visita o `sw.js` guarda o núcleo do jogo (páginas, scripts, estilos, Phaser, fontes e ícones,
cerca de 2 MB). As imagens dos fundos guardam-se à medida que o jogo as pede: sem rede, os níveis já
jogados têm fundo e os outros mostram o céu desenhado. Cada versão usa a sua própria cache
(`vanbertos-<versão>`), por isso nunca se misturam ficheiros de versões diferentes, e a cache antiga é
apagada quando a nova ativa. As páginas vão primeiro à rede (com limite de 4 s) e só usam a cache se
não houver rede. Só funciona em `https://` ou `localhost`.

- A `VERSION` do `sw.js` é carimbada pelo `release.py` junto com o `?v=`. O `check.mjs` recusa versões
  diferentes e também ficheiros do jogo que faltem na lista `CORE` do `sw.js` (quem acrescentar um
  ficheiro tem de o acrescentar lá).
- Para desligar o modo offline num dispositivo: abrir o jogo com `?nosw` no endereço (desregista o
  service worker e apaga as caches).

## Fundos em WebP

Os fundos e mapas (`mundo*.webp`, `map-mundo*.webp`, `sala_secreta.webp`) estão em WebP com qualidade 85
(3,35 MB no total, contra 4,82 MB em JPG, menos 31%). Os JPG originais ficam em `_dev/originais/`.
`python3 _dev/converter_fundos.py --quality 85` converte e atualiza as referências (`BG_FILES`,
`data-progression.js`, README); `--reverter` volta aos JPG. Um fundo novo deve acrescentar-se em JPG à
pasta e passar pelo conversor.

## Carregamento dos fundos

O Phaser só pede no arranque o fundo do nível em que o jogo começa e o da sala secreta (cerca de
0,5 MB). Sempre que um nível começa, pedem-se em segundo plano (2 pedidos em paralelo) os fundos
dos 2 níveis seguintes com fundo diferente; por isso quem joga só uns níveis não descarrega o resto.
Se um nível começar antes do seu fundo, mostra-se o céu desenhado e a ilustração entra assim que
chegar (`prefetchBackgrounds`, `setupBackgroundLoading` e `applyBackground` em `dia-crianca.js`).
Um novo fundo tem de ser acrescentado a `LEVEL_BG_OVERRIDE` **e** a `BG_FILES`. As `map-mundo*.webp`
só são usadas no ecrã do mapa.

Com "reduzir movimento" ativo no sistema, o CSS desliga as animações e o jogo não faz abanões nem
flashes de ecrã.

## Sem dependências externas

O Phaser e os tipos de letra vêm todos do próprio pacote: o jogo não faz pedidos a CDNs nem a
serviços de terceiros. O Baloo 2 só existe até ao peso 800, por isso os `font-weight: 900` do CSS
usam o 800.

## Licenças e dados pessoais

- **Phaser 3.90.0** — licença MIT (`LICENSE-Phaser.txt`).
- **Baloo 2** e **Nunito** — SIL Open Font License 1.1 (`fonts/Baloo2-OFL.txt`, `fonts/Nunito-OFL.txt`).
- **Dados pessoais**: o jogo não envia nada para servidores. O nome do jogador e o progresso ficam só
  no `localStorage` do navegador (chave `vanbertos_ciberseguranca_save_v1`), sem cookies nem estatísticas, e
  "Limpar tudo" apaga-os. O servidor que aloja os ficheiros (por exemplo, o GitHub Pages) pode
  registar os pedidos, como qualquer site.

## Língua

Todo o texto é em português europeu, com o tratamento por **tu** e a grafia do Acordo Ortográfico de
1990 tal como se aplica em Portugal: carateres, atual, ação, espetador, aspeto, facto, contacto.
Vocabulário: palavra-passe (não *password*), ecrã, telemóvel, utilizador, ficheiro, partilhar,
descarregar, Wi-Fi, iniciar sessão (não *fazer login*).
