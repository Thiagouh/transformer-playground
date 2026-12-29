# Revisão de UI/UX · dezembro de 2026

Refinamento sobre a versão publicada (branch `melhorias-visualizador`, `52d4b26`). Cada skill foi usada na sua etapa, no commit listado em `CLAUDE.md`, sem hooks nem telemetria.

## O que cada skill achou e o que foi feito

### impeccable (critique e audit)

A skill pede duas avaliações independentes, feitas por subagentes. Aqui foram feitas em sequência, por um só revisor, o que ela classifica como modo reduzido.

| impacto | achado | correção |
|---|---|---|
| alto | No tablet, a frase cobria o botão Mapa; a pílula de dúvida cobria “bloco 2” | A barra divide o espaço; a pílula desce sozinha |
| alto | No celular, os passos da história ficavam minúsculos e cortados | Leiaute em pé: as peças se empilham |
| alto | Trocar o modelo travava a tela, sem saída | Botão “Cancelar e manter o modelo atual” |
| médio | Visão geral do mapa minúscula no celular | Cada bloco vira duas fileiras (desde 24/12, fila em curva, como dominó) |
| médio | Rótulos do mapa atravessados pelos cubos | O rótulo fica acima do cubo que aparece mais alto |
| médio | Nas cenas, o título sumia em telas de até 1100 px | Título no quadro de texto |
| médio | “Entrar nesta etapa” sumia quando o cartão rolava | Botão sempre visível no cartão |
| identidade | Borda lateral colorida, degradê no título, brilho, fontes | Mantidos de propósito |

### web-design-guidelines

Linhas do código **antes** da revisão.

| onde | achado | correção |
|---|---|---|
| `lv.js:482`, `dives.js:60` | Frase vazia deixava o modelo sem dados e as cenas quebravam | `TPL.sentence` mantém a anterior e avisa |
| `world.css` (`#sent`, `#wsent`, `.sfix`, `.wadd`) | `outline: none` sem substituto claro | Anel ciano em tudo que recebe foco |
| `index.html` (`#prev`, `#play`, `#next`, `#info`, `#bmore`…) | Botões só com símbolo, sem nome | `aria-label` e `aria-pressed` |
| `index.html` (`#wsent`, `#sent`) | Campos sem rótulo | `aria-label`, `name`, `autocomplete` |
| `lv.js`, `lab.js`, `story.js` | Peças de SVG só respondiam ao mouse | `W.press`: Tab, Enter e Espaço |
| `core.js` (teclado) | Espaço em “próxima” também tocava o mapa; Enter em “anterior” entrava na etapa | A tecla é do botão focado |
| `world.css`, textos dos desenhos | `#5A6488` (3,4:1) e `#6B7699` (4,1:1) em texto | `#7D88AF` |
| todo o site | `prefers-reduced-motion` ignorado | Câmera corta direto, nada pulsa |

### ui-ux-pro-max

Só duas consultas, em dúvidas concretas: alvo mínimo de clique na web (24 px, WCAG 2.2) e contraste de texto apagado (4,5:1). Não mudou paleta nem fontes.

### emil-design-eng e review-animations

| antes | depois | por quê |
|---|---|---|
| `transition: .2s` em tudo | propriedades nomeadas | não anima o que não deve |
| menu e ficha surgiam secos | saem do botão, 200 ms, `--ease-out` | mostra de onde vieram |
| botões sem resposta | afundam 3% | confirma o clique |
| `width` nas barras de treino | `transform: scaleX` | não recalcula a página |
| cartão com `@keyframes` | transição com `@starting-style` | pode ser interrompido |
| hover que move, no toque | só com mouse | não fica preso no celular |

### interrupt-ui

| onde | interrompido por | o que acontecia | agora |
|---|---|---|---|
| Troca de modelo | pedir outro tamanho | dizia “mini” e usava o médio | vale o último pedido |
| Mapa tocando | clicar numa bolinha | continuava andando | pausa |
| Cena tocando | avançar na mão | continuava andando | pausa |
| Página de camada | trocar de camada | a animação da anterior seguia na nova | é cancelada |
| Palavra acrescentada | sair do mapa | o mapa tocava escondido | nada toca |
| Voo da câmera | outro clique | recomeçava devagar | parte de onde está |

### break-ui

Frases testadas: vazia, só espaços, uma palavra, ponto, fora do vocabulário, 15 palavras, palavras enormes, emoji e HTML. Além da frase vazia, o modelo grande com 8 palavras mostrou: etapas por cima dos números na história, legendas cortadas e fileiras do mapa se atravessando. Corrigidos.

### fix-layout-shift

Soma dos saltos no carregamento, com rede lenta (Slow 4G simulado) e sem cache:

| tela | antes | depois |
|---|---|---|
| 390×844 | 0,173 | 0,034 |
| 1440×900 | 0,018 | 0,002 |

Fontes de reserva com as mesmas medidas, espaço guardado para previsão, treino e fórmulas, e números de largura fixa. A skill pede vídeos antes e depois; aqui só houve medição.

### impeccable (polish)

Focou no que sobrou: rótulos de 9,5 a 10,5 px subiram para 11 px, fórmulas saíram da ordem do Tab, a frase longa parou de invadir os modos no computador, e o celular deitado ganhou espaço.

## Conferência

- `node tests/run.js`: 53 de 53 (6 novos, sobre a lógica corrigida).
- `node tests/visual.js`, 168 telas por tamanho. Telas com problema: 1440×900, de 1 para 0; 768×1024, de 71 para 7 (só rótulos de 9 px); 390×844, de 7 para 0. O teste novo também procura sobreposição dentro da barra de cima.
- Sem erros no console nas telas percorridas.

## Pendente ou não testado

- Celular e tablet de verdade, Safari e Firefox: tudo foi conferido no Chromium, com tela e toque simulados.
- Leitor de tela: nomes e papéis conferidos no código, não com um leitor.
- Fluidez (quadros por segundo) numa placa de vídeo real.
- No modelo grande, a “MLP: abre” (48 neurônios) ainda encosta na fileira de cima na visão geral.
- Resolvido em 25/12: no celular, os desenhos 2D das camadas cabem na largura, sem rolagem lateral.

## Celular (2026-12-25)

| o que | antes | depois |
|---|---|---|
| Botões de cima, 390 px | 3 a 6 fileiras | 1 fileira que desliza |
| Números das Camadas | 2 a 6 px | perto de 10 px em pé; tabela inteira num toque |
| Desenhos 2D do GPT | todos com rolagem lateral | nenhum com rolagem |
| Segunda visita | treinava de novo | abre o modelo guardado em menos de 1 s |
| Um passo do treino do DETR | 12,5 ms | 9 ms, com os mesmos pesos até a última casa |

Tamanhos escolhidos de propósito: botões de 36 px de altura, texto do quadro 13,5 px, tabela inteira com 13 px, quadro com até 32% da altura em pé. Menos passos no DETR (800 a 1200) foi testado e descartado: numa das sementes a cobertura caiu de 90% para 42%.

Conferido no Chromium com tela e toque simulados: 390×664, 360×640, 390×844, 844×390, 768×1024 e 1440×900. Falta um aparelho de verdade, em especial Safari no iPhone.

## Tokens, hierarquia e ritmo (2026-12-25)

Skills lidas: `project-design-systems` (escolher um sistema, um só arquivo de tokens, conferir na tela) e `cinetic-studio` (só ritmo: um lugar para ler, texto legível no primeiro quadro, um movimento principal).

| o que | antes | depois |
|---|---|---|
| Tamanhos de letra no `world.css` | 20 | 6, mais o da capa |
| Formas de raio | 17 | 5 |
| Valores de espaço entre itens | 17 | 12, da escala do Fluent 2 |
| Cores sólidas soltas | cerca de 60 | tokens por papel em `tokens.css` |
| Título da etapa | na barra, longe do texto | no quadro, junto da explicação |
| Treino do Transformer de 2017 | rótulo cortado à direita, 4ª frase atrás do quadro | tudo à vista: a câmera reabre quando o conteúdo cresce |
| Troca de passo | o texto trocava seco | cada parte chega legível, 6 px, em até 0,4 s |

`tests/design.js` acusa valor solto e contraste baixo; `tests/ritmo.js` confere o movimento. Capturas dos oito modelos em 1440×900 e 390×664, no Chromium com toque e placa de vídeo simulados. Sobram dois toques de borda de poucos pixels, sem texto coberto: barra de baixo com o rodapé (Swin, Camadas) e a fileira de botões com a barra de cima (GPT, Espaço, celular).

## Evolução do palco e das contas (2026-12-25)

Skills: `project-design-systems` (tokens, componente novo e estados no `DESIGN.md`), `cinetic-studio` (luz, câmera, ritmo, objeto levado de um estado ao outro) e `cinetic-remotion-guide`, só consulta: a edição da nuvem não traz o kit, e nada de Remotion entrou no site. Nenhuma dependência nova.

| antes | depois |
|---|---|
| a conta passava uma vez; perdeu, repetia inteira | linha do tempo: pausa, volta, adianta, com etapa e soma escritas |
| as peças de uma parada apareciam juntas | surgem na ordem da conta; faíscas ligam coluna a coluna; a atenção recolhe com brilho igual ao peso |
| clique ou ponto levava a uma parada já pronta | toda chegada para a frente mostra a conta |
| grade em listras no horizonte, blocos chapados | céu, chão que some com a distância, quina nos blocos, plataformas com sombra |
| no celular, peças empilhadas e pequenas | a arrumação que deixa as peças maiores no palco |
| “entrar” podia perder o clique para uma caixa invisível | o botão desenhado por cima recebe o clique |

Quadros por segundo, antes → depois, em 1280 × 720, **sem placa de vídeo** (SwiftShader). Nesse ambiente o depois entra sozinho no modo leve:

| modelo | mapa geral | parada | Camadas | Espaço |
|---|---|---|---|---|
| GPT | 27 → 29 | 20 → 20 | 60 → 60 | 60 → 60 |
| BERT | 32 → 34 | 42 → 56 | 56 → 54 | 60 → 60 |
| 2017 | 27 → 33 | 36 → 44 | 60 → 58 | 60 → 60 |
| Mixtral | 39 → 38 | 36 → 40 | 60 → 60 | 60 → 60 |
| ViT | 22 → 23 | 27 → 31 | 53 → 57 | 51 → 57 |
| Swin | 15 → 17 | 25 → 29 | 56 → 51 | 46 → 53 |
| DETR | 23 → 24 | 35 → 35 | 29 → 25 | 60 → 60 |
| CLIP | 26 → 28 | 38 → 40 | 29 → 25 | 60 → 60 |

No mapa do GPT, as chamadas de desenho caíram de 1.681 para 329 e o tempo de JavaScript por quadro, de 10,6 para 4,3 ms. O tempo até o modelo ficar pronto não mudou (média de três medidas: 4,2 s antes, 4,3 s depois). Com o visual completo forçado, sem placa de vídeo, o Espaço cai de 60 para cerca de 30 quadros: por isso existe o modo leve.

Não testado: placa de vídeo de verdade, celular físico, Safari e Firefox.

## Mapa guiado e fundo mais leve (2026-12-26)

Feito com as skills do repositório. Nenhuma biblioteca nova e nenhum script delas foi executado.

| skill | o que saiu dela |
|---|---|
| `iart-webgl` | pontos de luz do mapa do GPT numa malha só (`InstancedMesh`), no lugar de até 600 objetos; teste de memória abrindo e fechando cenas |
| `iart-educational-motion` | revelação em etapas: as peças pousam bloco por bloco e a parte ativa se anuncia |
| `chart-animation` | pilares, notas e chances crescem da base; o rótulo da resposta espera a conta |
| `motion-art-direction`, `animation-principles` | um protagonista por vez, a mesma desaceleração em tudo, duração total limitada |
| `iart-web-motion` | com movimento reduzido, a conta chega pronta e a barra continua funcionando |
| `project-design-systems` | regras 13 a 15 do `DESIGN.md`; o componente da linha do tempo é o mesmo nos dois lugares |
| `visual-engineering-toolkit` | consultada para decidir não acrescentar biblioteca |

Lidas em parte ou só pelo resumo e não aplicadas: `animated-infographic` e `javascript-animation` (feitas para vídeo).

| antes | depois |
|---|---|
| no mapa do GPT, uma chuva de pontos ao acaso e tudo pronto em 2 s, sem pausa | palavra por palavra (ou Q, K e V; ou antes e depois da GELU), com frase, conta e linha do tempo |
| a visão geral dos outros sete aparecia inteira de uma vez | os blocos se montam na ordem do cálculo, só na primeira visita |
| aparelho sem placa de vídeo: visual completo a 37 quadros no Espaço, ou o modo leve inteiro | sai só o degradê do céu, e o Espaço vai a 60 (BERT e ViT, 1280 × 720, SwiftShader) |

Memória da placa de vídeo depois de abrir e fechar cenas várias vezes: estável no GPT e no BERT. Conferência curta, a pedido do Thiago: `run`, `design`, `ritmo`, `tempo` (GPT, BERT, CLIP), `mapa` e poucas telas. Não testado: placa de vídeo de verdade, celular físico, Safari e Firefox.

## Arquitetura e navegação (2026-12-29)

Skills: `tech-debt` (ordem do que arrumar no código), `design-critique` (telas no computador e no celular) e `project-design-systems` (regras novas no `DESIGN.md`).

| antes | depois |
|---|---|
| voltar do navegador saía do site, em qualquer tela | percorre as páginas visitadas até a tela inicial |
| toda aba e todo favorito se chamavam “Transformer 3D” | “Mapa · ViT · Transformer 3D” |
| no celular, 5 das 7 seções ficavam no `⋯`, e a barra não dizia em qual a pessoa estava | um botão com o nome da seção abre as sete |
| “História deste modelo” sumia do menu até 1200 px, por uma regra antiga | aparece em todas as telas |
| na tela inicial, os 12 modelos vinham depois das 7 seções do GPT | os modelos primeiro, as seções do GPT depois, com título |
| 48 arquivos de código na raiz | pastas por papel, com um teste que confere ordem, caminhos e guia |
| a preparação do navegador copiada em 7 testes | `tests/navegador.js` |

Não testado: celular físico, Safari e Firefox.

## Revisão com todas as skills: GPT e ViT (2026-12-29)

Skills: `impeccable` (critique, polish), `web-design-guidelines`, `break-ui`, `cognitive-walkthrough`, `make-interfaces-feel-better` e `improve-animations`, tela por tela.

| antes | depois |
|---|---|
| “p2, p5, p11…” nas contas e no Espaço do ViT, sem dizer que pedaço era | a miniatura do pedaço ao lado do nome, na linha, na coluna e no ponto |
| `W_Q`, `W_O`, `b_O` escritos com sublinhado | índice de verdade, no 3D, no SVG e na página |
| “cabeça 1 / cabeça 2” em toda etapa das Camadas | só nas etapas em que a cabeça muda a conta |
| nome da palavra em cima da ponta da seta, no Espaço | o nome sai para o lado de onde a seta não chega |
| próxima palavra: 30 barras, quase todas sem altura, e a segunda escondida | as 12 mais prováveis, mais largas, com nome legível |
| Laboratório do ViT, “Embaralhar”: abria com as duas imagens iguais | abre já embaralhado |
| crédito do treino por cima dos atalhos em tela larga | um acima do outro |

## Revisão com todas as skills: Swin, DETR, SAM, DiT, CLIP e LLaVA (2026-12-29)

Mesmo método, nos seis outros modelos de visão.

| antes | depois |
|---|---|
| “5,4” e “pedaço 6” sem dizer que pedaço era | miniatura do pedaço nas contas e no Espaço, como no ViT |
| Espaço do Swin, do SAM e do LLaVA: dezenas de bolinhas sem nome | os pedaços da figura aparecem como miniaturas (`selo`) |
| nome escondido atrás de uma bolinha | o nome fica na frente |
| nome empurrado para fora da tela no celular, ao desviar de outro | o desvio respeita a borda |
| DiT, “Rede densa”: 128 linhas empurravam a câmera e o “entrar” ficava minúsculo | tabela de mais de 64 linhas tem altura limitada |
| “cada pedaço é tratada sozinha” | concordância segue o nome da peça |
| LLaVA: “cabeça 2” caía para outra linha com espaço sobrando | os botões usam a largura da tela |
| DETR: dica de atalhos por baixo da barra comprida | a dica some quando a barra é longa |

## Revisão com todas as skills: BERT, Transformer de 2017, Mixtral e Whisper (2026-12-29)

| antes | depois |
|---|---|
| Transformer de 2017, “Sem posição”: abria na ordem certa, sem nada para ver | abre com duas palavras trocadas |
| Treino do Whisper, “A luz aprende a andar”: faixa fina, quase ilegível no celular | linhas altas, com a palavra legível (`alto`, em `P.att`) |

As outras telas destes quatro foram olhadas e ficaram como estavam. Não testado: celular físico, Safari e Firefox.

## Revisão com todas as skills: Avançado, Dúvidas e histórias (2026-12-29)

Os doze modelos, no computador e no celular.

| antes | depois |
|---|---|
| 23 dúvidas só com texto, sem levar a lugar nenhum | toda dúvida dos onze modelos tem um botão para a tela que a responde, e “voltar” traz à mesma dúvida |
| GPT: números com ponto (0.12) numa tela e vírgula em outra | vírgula em todas; listas separadas por ponto e vírgula |
| “W_O” cru nas analogias e nas figuras do GPT | índice de verdade, também em SVG (`W.poeSvg`) |
| 2017, “As ondas da posição”: o texto dizia “em cima” e “embaixo”, e as figuras ficam lado a lado | o texto diz “na tabela” e “as barras” |
| ViT, “O preço do pedaço”: um rosto genérico | a foto que a pessoa escolheu |
| botões do alto em duas ou três fileiras, com espaço sobrando dos lados | usam a largura da tela |
| link do artigo do Whisper cortado no celular | quebra a linha |

As histórias foram olhadas passo a passo; mudaram só os números e as analogias. Não testado: celular físico, Safari e Firefox.
