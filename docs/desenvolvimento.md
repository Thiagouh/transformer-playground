# Transformer 3D: guia técnico

Para quem vai mexer no código. Quem só quer usar o site começa pelo [`README.md`](../README.md).

Um Transformer pequeno (decoder-only, no estilo GPT-2) **treinado no próprio navegador** e explorado por dentro, em 3D e em 2D. Todo número mostrado é calculado de verdade.

## Como abrir

Não precisa de build nem de servidor: abra `index.html` no navegador.

Se o navegador bloquear arquivos locais, sirva a pasta:

```bash
python3 -m http.server 8000
# depois abra http://localhost:8000
```

three.js e MathJax vêm de CDN, com cópia local de reserva (em `vendor/`), então também funciona offline.

O site público sai do GitHub Pages, direto da raiz da `main`. O arquivo `.nojekyll` faz o Pages servir os arquivos como estão.

## Doze tipos de Transformer

O botão com o nome do modelo, no alto, troca o site inteiro. Cada tipo tem a sua rede, treinada na hora, e as mesmas sete seções (Mapa, Camadas, Espaço, Treino, Laboratório, Avançado e Dúvidas) com conteúdo próprio:

| tipo | tarefa da rede daqui | o que só ele mostra |
|---|---|---|
| GPT | escreve a próxima palavra | é o site principal, descrito abaixo |
| BERT | descobre a palavra tapada | atenção para os dois lados |
| Transformer de 2017 | traduz português para inglês | encoder, decoder e atenção cruzada |
| Mixtral | completa frases e somas | roteador e 8 especialistas |
| ViT | reconhece 4 bichos em cenas de 32×32 | imagem em pedaços, [CLS] |
| Swin | reconhece 4 veículos em cenas de 32×32 | janelas deslocadas e fusão de pedaços |
| DETR | acha objetos e desenha caixas | consultas, casamento húngaro, GIoU |
| SAM | recorta a figura que você tocar | imagem lida uma vez, atenção na ida e na volta, duas máscaras com nota |
| DiT | desenha um bicho a partir de ruído | limpar em 20 voltas, o pedido regulando cada bloco (adaLN-Zero) |
| Whisper | ouve uma frase curta e escreve, em português ou inglês | espectrograma, convolução, etiquetas de tarefa |
| CLIP | junta imagem e legenda | duas torres, contraste, temperatura |
| LLaVA | responde perguntas sobre uma imagem | a ponte entre a torre do CLIP e o modelo de texto |

São redes minúsculas (de 4 a 43 mil pesos), com a estrutura do artigo. A voz do Whisper daqui é sintética, feita por fórmula: ele não entende gravações. O tema “Do mini ao real” de cada uma compara as duas.

Fora o GPT, cada um também tem uma história, e alguns pares têm comparação:

- **História:** cinco passos curtos e um convite para explorar. Começa por um jogo de palpite, e a resposta do modelo só aparece no fim.
- **Lado a lado** (no menu ⋯ e no botão do modelo)**:** GPT × BERT, ViT × Swin, GPT × Mixtral e 2017 × GPT, peça por peça. O que é igual fica apagado; o que muda fica aceso e abre a parada em cada modelo.

Duas bancadas novas no Laboratório: **A lente** (ViT) mostra a aposta depois de cada camada, e **Equilibrar a fila** (Mixtral) treina o modelo de novo com a perda do Switch Transformer e compara as filas.

## Link para uma tela

O endereço acompanha a tela: `#vit-mapa-b1-at` abre a atenção do primeiro bloco do ViT, `#mixtral-lab-carga` abre a bancada da fila, `#gpt-historia-3` abre o terceiro passo da história do GPT, `#comparar-vit-swin` abre a comparação. No menu ⋯ há um botão para copiar. A frase e a imagem escolhidas não vão no link.

Uma **página** é um modelo numa seção. Trocar de página cria uma entrada no histórico e muda o título da aba, então voltar e avançar do navegador (e o gesto de voltar do celular) percorrem o site até a tela inicial. Andar por paradas, abas e passos só atualiza o endereço. A regra está em `pagina`, `secaoDe` e `titulo` (`logic.js`); quem aplica é `links.js`.

## O que tem no GPT

- **Tela inicial:** a proposta do site e um teste rápido de previsão enquanto o modelo treina.
- **Começo:** a história em 9 passos, em 2D.
- **Mapa:** o caminho completo, estação por estação, em 3D.
- **Páginas de camada (“entrar”):** cada camada em 2D, interativa, com interruptor para desligá-la e ver o que muda na previsão.
- **Espaço dos vetores:** o efeito de cada camada como setas.
- **Camadas:** a pilha de pesos vista de longe.
- **Treino:** uma linha do tempo com a curva de erro comanda quatro cenas: o jogo de adivinhar, a montanha do erro (calculada com o modelo; dá para soltar uma bola nela), os pesos crescendo e as palavras se agrupando.
- **Por dentro de um número:** a tabela onde ele mora, a posição dele numa régua, os pares que o formaram e, clicando, cada ingrediente até os pesos aprendidos. Um peso mostra a própria história no treino e o erro se ele fosse outro.
- **No paper** (primeiro grupo do Avançado)**:** o modelo principal como numa publicação científica. Figura 1 (arquitetura, com fórmula, formato e parâmetros de cada peça), Figura 2 (atenção, com as matrizes de verdade) e Tabela 1 (o que é igual ou diferente do GPT-2 e do Transformer de 2017).
- **Avançado:** mais 20 temas em quatro grupos (outros Transformers, peças modernas, treino a fundo, uso e escala). As redes pequenas treinam no navegador quando o tema é aberto. Cinco tipos têm cena 3D própria: GPT, BERT, tradutor, imagens e especialistas. O que entrou, o que ficou de fora e as fontes: [`pesquisa-lacunas.md`](pesquisa-lacunas.md).
- **Laboratório:** sete bancadas para mexer no modelo:
  tokens (BPE treinado passo a passo), todas as cabeças com botão de desligar, lente de logits (o palpite depois de cada etapa),
  sorteio (temperatura, top-k, top-p), cache de K e V, previsto × certo ao longo do treino, e escala (daqui ao GPT-3).
- **Dúvidas comuns:** Q, K e V, cabeças, √dₖ, máscara, residual etc.

O botão **modelo** troca entre três tamanhos, todos treinados na hora:

| modelo | números por palavra | palavras | frases de treino |
|---|---|---|---|
| mini | 4 | 30 | 16 |
| médio (o padrão) | 8 | 549 | 4 mil |
| grande | 12 | 549 | 4 mil |

O mini fica com 30 palavras de propósito: com 4 números por palavra ele não aprende as 549, nem treinando muito mais. As palavras, por tema, aparecem em **ver as palavras que ele conhece**.

## Arquivos

```text
index.html      a página, com os scripts na ordem de carga
css/            tokens.css (escalas e cores) e world.css (componentes)
js/contas/      redes, treino e regras, sem desenho
js/palco/       base 3D: cena, câmera, luz, peças
js/gpt/         telas do GPT
js/modelos/     os outros onze modelos, histórias e comparação
js/site/        entrada, barra de cima, endereços, modelo guardado
vendor/         three.js e MathJax, cópia de reserva
tests/          testes; navegador.js é a base comum dos testes de tela
docs/           guias e licenças
```

São scripts comuns, sem módulos: assim o site abre com dois cliques no `index.html`, sem servidor (o navegador bloqueia módulos em `file://`). Cada arquivo se registra em `W`, e **a ordem no `index.html` importa**. `node tests/estrutura.js` confere a ordem, os caminhos e esta lista.

### `js/contas/`

As contas: redes, treino e regras. Não desenham nada e rodam no Node, por isso têm teste.

| arquivo | o que faz |
|---|---|
| `logic.js` | regras da interface sem desenho, com teste (frase válida, quem tem a vez, linhas do mapa) |
| `engine.js` | forward do Transformer, com o registro de cada etapa |
| `autograd.js` | autodiferenciação e otimizador (AdamW) para o treino |
| `vocab.js` | as palavras por grupo e os moldes que montam as frases de treino |
| `model.js` | tamanhos de modelo, vocabulário em uso, frases de treino |
| `nets.js` | redes extras treinadas sob demanda (tradutor, BERT, imagens, assistente…), sem desenho e com teste |
| `redes.js` | as redes de BERT, 2017, Mixtral, ViT, Swin, DETR e CLIP, sem desenho e com teste |
| `redes_novas.js` | as redes de SAM, DiT, Whisper e LLaVA, a voz sintética e a imagem comprimida, com o mesmo teste |
| `figuras.js`, `cenas.js` | figuras e lugares das imagens que os modelos de visão leem ([licença](licencas.md)) |

### `js/palco/`

A base 3D que todos os modelos usam.

| arquivo | o que faz |
|---|---|
| `core.js` | cena 3D, câmera, navegação entre cenas |
| `palco.js` | luz, céu, chão, plataformas, quina dos blocos e brilhos; modo leve para aparelho lento |
| `frame.js` | enquadramento automático e rótulos 3D sem sobreposição (ver `politica-3d.md`) |
| `mao.js` | a mão que toca na foto: no 3D, numa conta e em SVG (`W.MAO`) |
| `pecas3d.js` | peças 3D dos mapas: matriz, atenção, imagem, barras, placar (`W.P3`) |

### `js/gpt/`

As telas do GPT e as peças que nasceram nelas.

| arquivo | o que faz |
|---|---|
| `map.js` | o mapa 3D |
| `dives.js`, `layers.js` | cenas 3D de cada etapa |
| `dentro.js` | “por dentro” de um número: receitas e cena |
| `extra.js` | prólogo |
| `treino.js` | o filme do treino |
| `lv.js` | páginas 2D de cada camada |
| `lab.js` | o Laboratório, e a página que o Avançado também usa |
| `avancado.js` | os 20 temas do Avançado, a cena 3D do tradutor e a base das cenas por tipo (`cena`) |
| `tipos3d.js` | GPT, BERT, imagens e especialistas em 3D |
| `paper.js` | o grupo “No paper”: Figura 1, Figura 2 e Tabela 1. As peças da folha ficam em `W.paper`, para outras figuras |
| `story.js` | o modo “começo”, do GPT, e quem mostra as histórias dos outros |
| `faq.js` | dúvidas comuns |
| `qkv.js` | os cinco passos da atenção na dúvida “O que exatamente é Q, K e V?” |
| `palavras.js` | painel das palavras que o modelo conhece |

### `js/modelos/`

Os outros onze modelos.

| arquivo | o que faz |
|---|---|
| `modelos.js` | troca de modelo, tela de treino e as sete seções genéricas |
| `mod_*.js` | o conteúdo de cada modelo: paradas do mapa, contas, bancadas, temas e dúvidas |
| `historias.js` | os passos da história de cada um dos outros modelos |
| `comparar.js` | dois modelos lado a lado |

### `js/site/`

O que liga tudo: entrada, barra, endereços.

| arquivo | o que faz |
|---|---|
| `boot.js` | tela inicial, treino e ficha do modelo |
| `passos.js` | as bolinhas da barra de baixo: lente, dica com o nome do passo e a trilha do celular |
| `barra.js` | a barra de cima: seções, menu ⋯, 2D ou 3D, explicações |
| `links.js` | o endereço de cada tela |
| `lugar.js` | liga Mapa, Camadas e Espaço: a barra do alto mantém o lugar, e o quadrinho do canto mostra a parada do mapa |
| `guarda.js` | guarda no aparelho o modelo já treinado (IndexedDB), para a próxima visita abrir direto |

Para mudar a aparência, leia antes [`DESIGN.md`](../DESIGN.md). Para trabalhar com o Claude, [`CLAUDE.md`](../CLAUDE.md).

## Testes

```bash
node tests/run.js
node tests/estrutura.js   # arquivos no lugar, na ordem e no guia
node tests/analogias.js   # os modelos revisados dizem onde cada analogia falha; mostra quantas faltam nos outros
node tests/duvidas.js     # cada dúvida leva à tela certa e volta para ela (aceita nomes)
node tests/qkv.js         # os cinco passos de Q, K e V: contas, k arrastado, fatias e setas alcançáveis (aceita --celular)
node tests/cliques.js     # nada desenhado por cima rouba o clique (aceita --celular e nomes)
node tests/navegacao.js   # voltar e avançar do navegador, títulos e seções (aceita --celular)
node tests/passos.js   # bolinhas da barra: lente, dica, dedo e teclado (aceita --celular)
node tests/redes.js   # as redes dos outros onze modelos
node tests/historias.js   # histórias, links e comparação, num navegador (aceita nomes, links e --celular)
```

São as contas dos modelos e a lógica da interface. Para as telas há um teste visual, que abre o site num navegador, procura textos cortados ou sobrepostos, rótulos 3D fora da tela e fórmulas com erro, e guarda uma imagem de cada tela:

```bash
npm i -D playwright && npx playwright install chromium   # só na primeira vez
node tests/visual.js                                     # tudo, no modelo médio
node tests/visual.js --so avancado --estados          # Avançado, também com os controles nos extremos
node tests/visual.js --tela 390x844 --celular --so lab   # só o Laboratório, no celular
node tests/visual.js --so vit.mapa,swin.lab              # seções de outros modelos
```

### Quadros por segundo

O teste percorre as telas com a animação tocando. O medidor (`tests/fps_pagina.js`) só existe no teste; o site não o carrega.

```bash
node tests/fps.js vit --so 'camadas-proj|treino'                  # só algumas telas
node tests/fps.js vit --saida depois.json --antes antes.json      # compara com uma medida guardada
```

Sem placa de vídeo, a taxa só serve para comparar. A conta por quadro e o envio de imagem (MB/s) valem em qualquer lugar.

Quatro regras que mantêm a taxa alta:

- **Tabela pintada (`matView`)**: mude `shown`, `vals`, `dim` ou `hl…` e chame `redraw()` quantas vezes quiser. A pintura acontece uma vez por quadro, só nas células que mudaram, e só elas vão para a placa (`W.antesDoQuadro` e `W.remenda`, em `core.js`). Destaque que anda é uma peça por cima, não pintura.
- **Limpar uma cena**: use `W.clear`. Ela solta geometria e textura e segura um material de cada shader, para o próximo passo não compilar tudo de novo.
- **Entrada de uma tela**: canvas que vira textura nasce em `W.papel()`, na memória do computador. A tabela nova entra na fila com `peso` (quantos pontos tem), para uma cena com sete tabelas não prender um quadro só. Os shaders comuns são pedidos com o site abrindo (`aquece`, em `core.js`); um tipo de material novo e frequente entra naquela lista.
- **Texto que muda a cada número**: não meça a página (`scrollHeight`, `getBoundingClientRect`) por causa dele.

## De onde vêm as ideias

- [LLM Visualization](https://bbycroft.net/llm) (Brendan Bycroft): andar por dentro e comparar tamanhos em escala.
- [Transformer Explainer](https://poloclub.github.io/transformer-explainer/) (Polo Club): do geral ao detalhe, com temperatura, top-k e top-p ao vivo.
- [BertViz](https://github.com/jessevig/bertviz): todas as cabeças de todos os blocos lado a lado.
- [LM Transparency Tool](https://arxiv.org/abs/2404.07004): o palpite depois de cada etapa e quem ela promoveu.
- [AnimatedLLM](https://arxiv.org/abs/2601.04213): previsão contra resposta certa durante o treino.
- [LLM-MRI](https://github.com/VPanjeta/LLM-MRI): tokenização BPE e desligar partes do modelo.
- 3Blue1Brown e nn_vis: as contas animadas e a pilha vista em 3D.
