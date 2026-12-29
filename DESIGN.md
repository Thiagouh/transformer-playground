# Design do Transformer 3D

Leia antes de mexer em qualquer tela. O que está aqui já foi decidido: refine, não redesenhe.

**Público:** quem está começando, no curso Machine Learning na Prática. **Centro da experiência:** o mundo 3D navegável. As páginas 2D explicam uma conta; não viram páginas densas de texto e botões.

## Princípios

1. Mais desenho, menos texto. A interação acontece no próprio desenho.
2. Todo número é calculado de verdade, no navegador. Nada de número de enfeite.
3. Texto nunca fica escondido, cortado ou em cima de outro.
4. Uma cor sempre quer dizer a mesma coisa.

## Sistema de referência

**Fluent 2**, da Microsoft ([layout](https://fluent2.microsoft.design/layout), [tipografia](https://fluent2.microsoft.design/typography), [movimento](https://fluent2.microsoft.design/motion)). Dele vêm as **escalas**; a cara do site continua a nossa: cores, fontes e cenas 3D não mudam.

Por que ele: o site é uma ferramenta de painéis densos por cima de um palco. A escala do Fluent tem base 4 e admite 2, 6 e 10 para o ajuste dentro de um controle, que já eram os espaços mais usados aqui; a quebra de 640 px é a mesma; e ele pede alvo de toque de 44 px na web. Material 3 foi pensado para telas de aplicativo com componentes maiores, que tirariam espaço da cena; Carbon e Ant são para tabelas e formulários.

Não copiamos do Fluent: a letra de 10 px (o nosso mínimo é 12), Segoe UI, os componentes e as cores.

## Tokens

**Ficam só em [`tokens.css`](css/tokens.css).** O `world.css` usa `var(--…)`; valor solto é reprovado por `node tests/design.js`. Precisa de um valor que não existe? Use o vizinho. Se nenhum servir, acrescente o token aqui e lá, com o motivo.

| grupo | tokens |
|---|---|
| Letra | `--t-legenda` 12 · `--t-ui` 14 · `--t-corpo` 16 · `--t-sub` 20 · `--t-titulo` 24 · `--t-pagina` 32 · `--t-capa` 32 a 56 |
| Entrelinha | `--l-titulo` 1,2 · `--l-ui` 1,35 · `--l-corpo` 1,5 |
| Espaço | `--e-2` `4` `6` `8` `10` `12` `16` `20` `24` `32` `40` `56` · `--margem` (16; 8 no celular) da borda da tela a qualquer painel |
| Canto | `--c-4` célula · `--c-8` campo e botão pequeno · `--c-12` botão e caixa interna · `--c-16` painel · `--c-pilula` |
| Superfície | `--fundo` · `--painel` · `--campo` · `--botao` · `--vidro` e `--vidro-campo` (sobre a cena 3D) · `--veu` |
| Borda | `--linha` (sobre vidro) · `--borda` · `--borda-2` (divisória) · `--eixo` (desenho, nunca texto) |
| Texto | `--titulo` · `--texto` · `--texto-2` · `--apoio` · `--legenda` · `--tinta` (sobre cor cheia) |
| Tempo | `--m-toque` 150 ms · `--m-painel` 200 ms · `--m-passo` 240 ms · `--m-pagina` 400 ms · `--ease-out` · `--ease-in-out` |

Exceções, de propósito: letra dentro de `<svg>` (é medida do desenho e muda com a escala), ícone feito de caractere (×, ⌖, ▶), contorno de número sobre cor e foco escuro na folha do paper.

## Cores e o que significam

| cor | significado |
|---|---|
| `#070B16` · `#0B1124` · `#0F1630` | fundo da página · painel · campo e botão |
| `#EAF0FF` · `#C9D3F5` · `#8A94B8` · `#7D88AF` | título · texto · apoio · legenda (o mais apagado permitido em texto, 4,5:1 ou mais) |
| `#5A6488` · `#3A4670` | só linhas e eixos, **nunca texto** |
| `#F97316` laranja · `#3B82F6` azul | número positivo · número negativo |
| `#22D3EE` ciano | ação principal, foco do teclado e **Query** |
| `#F59E0B` âmbar · `#34D399` verde | **Key** · **Value** |
| `#F472B6` rosa | atenção e previsão |
| `#A3E635` limão · `#FB923C` laranja-claro | MLP · conexão residual |
| `#A78BFA` · `#60A5FA` · `#FACC15` · `#C4B5FD` · `#E879F9` | parâmetro aprendido · ativação · posição · normalização · logits |
| `#FDE68A` | analogia e dúvida |
| `#F87171` | aviso, erro, palavra fora do vocabulário |

As cores das etapas moram em `W.COL` (`core.js`); as das palavras, em `W.tokColor`. Cor nunca é o único sinal: há também rótulo ou número.

### Folha do paper

Só no grupo “No paper” (`paper.js`): folha clara `#F4F6FB`, tinta `#1B1F2E`, letra com serifa, legenda “Figura N: …”. As caixas usam a cor da etapa clareada, para a mesma cor continuar querendo dizer a mesma coisa. Nomes das peças em inglês, como no artigo; a explicação ao lado, em português. Figura de outro modelo: use as peças de `W.paper`, `folha: true` na bancada, e diga na legenda ou no rodapé se é redesenho ou figura nossa.

## Tipografia e hierarquia

- **Space Grotesk** 700: títulos. **Inter** 400, 600 e 700: texto e botões. **JetBrains Mono** 400 e 700: números, tokens e frases. Só esses pesos são carregados.
- Um painel tem no máximo quatro níveis, sempre nesta ordem: rótulo em maiúsculas (12, `--rotulo`), título (24 no cartão, 20 no quadro de texto, 14 no celular em pé), corpo (16; 14 no celular), apoio (14 ou 12).
- **O nome da parada mora no painel de texto**, junto de “5 / 13”, nos doze modelos. A barra do alto só o mostra quando o painel está escondido.
- No celular em pé, a fórmula vem antes do texto comprido: quem rola é o texto.
- Dentro de um painel: 8 px entre partes da mesma ideia, 12 px entre ideias, 16 a 20 px de borda interna.
- Dentro de um desenho: 9 px **na tela**, no mínimo, depois da escala.
- Números que mudam usam `tabular-nums`. Toda família tem uma reserva com as mesmas medidas, para o texto não pular quando a fonte chega.
- Texto em português, frase curta, segunda pessoa. Fórmula sempre em LaTeX, por `W.tex`.

## Componentes

| componente | regra |
|---|---|
| Barra de cima | marca, frase, modos, `i` e `⋯`. A frase ocupa o que sobra; nunca passa por cima dos modos |
| Seções | lado a lado acima de 1100 px. Até aí, ou no celular deitado, um botão com o nome da seção atual (“Laboratório ▾”) abre a lista das sete, cada uma com uma linha do que tem lá. Nenhuma seção fica escondida no `⋯`. Lista e menu abertos têm fundo cheio (`--painel`): o que está atrás não aparece por baixo do texto |
| Título da aba | “Seção · Modelo · Transformer 3D”, para achar a aba, o favorito e a entrada do histórico |
| Voltar | à esquerda, abaixo da barra, com o destino escrito (“← voltar ao mapa”), no mesmo lugar em todas as telas. Nunca entre o modelo e o título da parada: lá a seta parecia parte do nome. No celular, só a seta, na barra |
| Barra de baixo | voltar, tocar, avançar, bolinhas, `⌖` (enquadrar), velocidade. Igual no mapa e nas cenas |
| Bolinhas dos passos | mouse perto: as vizinhas crescem e se afastam (lente), sem a barra mudar de largura, e a dica mostra parte do modelo, nome, uma frase e os dois vizinhos. No toque: encostar, deslizar e soltar; soltar longe desiste. No teclado: um Tab para a barra, ← → procuram, Enter vai. Onde não cabem, o botão “6 / 46” abre a trilha na largura da tela. Com movimento reduzido, só a cor e a dica |
| Cartão da estação (`#card`) | título, texto, analogia, fórmula e “Entrar nesta etapa”, que fica sempre visível |
| Quadro de texto (`#narr`) | o passo atual de uma cena |
| Quadrinho do lugar (`#lugar`) | em Camadas e Espaço: a parada do mapa vista de perto (imagem parada, desenhada uma vez) e o ponto equivalente na outra seção; os dois são botões. Canto de baixo à direita; abaixo de 1280 px, tira sob os botões do alto. Nunca cobre conta nem painel, e some quando não há correspondência |
| Botão principal | um por tela. Os outros têm borda fina |
| Botão só com ícone | precisa de `aria-label`. Se liga e desliga, também `aria-pressed` |
| Peça clicável em SVG | `W.press(peça, nome, ação)`: funciona com mouse, toque, Enter e Espaço |
| Aviso | diz o que houve e oferece o conserto. Frase vazia mantém a anterior |
| Espera | mostra o progresso e tem “Cancelar” |

Alvo de clique: 24 px no mínimo com mouse; no celular, 36 px ou mais (44 px é o recomendado pelo Fluent: use no botão principal e no que for novo). O foco do teclado é o anel ciano de 2 px, em tudo.

### Conta em passos (dúvida de Q, K e V)

Abas numeradas com um verbo cada (nascer, comparar, repartir, misturar, somar), uma caixa com até três frases, o desenho e, no pé, “próximo: …”. Q é ciano, K âmbar, V verde e o resultado rosa, também nos pedaços: pedaço de V continua verde e se distingue pelo rótulo. O resultado é uma faixa larga por baixo; os pedaços, finos por cima. O detalhe da seta aparece numa linha reservada sob o desenho, não numa caixa flutuante que cobre as outras. Rótulo desvia das setas.

### Histórias e comparação

História: um desenho por passo, no meio da folha, e uma caixa com título, até quatro frases, fórmula e analogia. Palpite em amarelo; certo em verde. Quem entra aos poucos usa a classe `sa`, só quando o passo muda. Comparação: a peça que muda leva a cor do modelo; a igual fica sem cor; a aberta, com borda amarela.

### Linha do tempo da conta (`#tempo`)

| estado | botão | legenda |
|---|---|---|
| andando | ❚❚ “Pausar a conta” | a etapa e a soma do momento |
| parada | ▶ “Continuar a conta” | fica no ponto escolhido |
| no fim | ↻ “Repetir a conta” | “Pronto. Arraste a barra para rever.” |

Aparece quando a conta dura 1,2 s ou mais. Botão e barra têm 36 px, traços marcam as etapas e o lugar da legenda fica reservado. Com a barra focada, ← → andam na conta; `,` e `.` pulam de etapa. No celular ela vem logo abaixo do título. Com movimento reduzido, a conta chega pronta e a barra continua valendo.

## Movimento

1. Movimento existe para **explicar** (de onde vem o número) ou para **responder** (o botão afunda). Só por beleza, não entra.
2. Interface: até 240 ms, `--ease-out`, com os tempos de `tokens.css`. Conta animada pode demorar, porque é a aula.
3. Anime só `transform` e `opacity`. Nunca `transition: all`, nunca a partir de `scale(0)`.
4. Painel e menu usam transição com `@starting-style`, saindo do botão que os abre. `@keyframes` só para entrada única ou repetição.
5. **Tudo pode ser interrompido.** Clique novo parte de onde a imagem está. Avançar na mão pausa a reprodução.
6. Timer, treino ou reprodução guarda uma senha (`TPL.turn()`) e só age se ainda for a vez dele.
7. `prefers-reduced-motion`: a câmera corta direto e nada pulsa. Cor e opacidade continuam. No código: `W.calm()`.

8. **Um lugar para ler.** Ao mudar de passo, a câmera faz a viagem longa e o texto quase não anda: `W.chega(…)` traz título, texto, fórmula e analogia nessa ordem, 40 ms entre um e outro, a 6 px do lugar e já legíveis no primeiro quadro. Trocar de palavra ou de cabeça não repete a entrada.
9. Página que cobre a cena (Laboratório, Dúvidas, camada) aparece em 200 ms; sair é imediato.

10. **Toda conta tem linha do tempo.** `W.anim` corre no relógio da cena (`W.tempo`): pausa, volta, adianta e muda de velocidade. Cada etapa se anuncia com `W.fase(ms, 'frase curta')` e, se houver, a soma com `W.conta('…')`. Voltar redesenha a cena e avança até o ponto: o mesmo instante dá sempre o mesmo quadro (`tests/tempo.js`).
11. **O que surge vem de algum lugar.** A peça nova aparece coluna por coluna, na ordem da conta, e a faísca sai da coluna que a formou.
12. **A câmera abre no meio da viagem longa e chega.** O alvo chega antes da distância; viagem curta vai direto. Ao soltar o arraste no meio do gesto, a cena desliza um pouco e para.
13. **O mapa se monta na ordem da conta.** Na primeira visita a um modelo, as peças de cada bloco pousam na plataforma, bloco por bloco, com o nome dele na linha do tempo. Depois o mapa já aparece pronto. No mapa do GPT, cada parada diz quem está sendo calculado e mostra uma conta de verdade daquela parte.
14. **Barra cresce do pé.** Pilar de atenção, nota e chance crescem a partir da base, porque a altura é o número. O rótulo com a resposta só aparece no fim.
15. **O sorteio se repete.** Animação que espalha pontos usa uma sorte fixa (`acaso` em `map.js`): voltar a barra dá o mesmo quadro.

As regras 8 a 12 adaptam a `cinetic-studio` (um lugar para ler, um movimento principal, ritmo interno, profundidade por luz e oclusão, o mesmo objeto levado de um estado ao outro). A `cinetic-remotion-guide` serviu só de consulta: ela é para vídeo em Remotion, que não foi instalado. Continua fora: título cinético, corte com efeito e movimento sem conta por trás.

## Cenas 3D

As regras completas estão em [`docs/politica-3d.md`](docs/politica-3d.md). As que mais pegam:

- Enquadre com `W.fitView`. Nenhuma distância de câmera escrita à mão.
- Rótulo de visão geral fica acima do cubo que **aparece** mais alto na tela, não do que tem o maior `y`.
- Rótulo de seta que disputa a ponta com outro usa `lmid`: fica ao lado do meio da seta.
- Na visão geral do mapa, as estações formam uma fila só, que dobra como dominó: a fileira de baixo começa onde a de cima parou, com uma estação na curva. Nunca volte ao começo da linha. O número de fileiras sai do formato da tela (`dominoFit`, em `logic.js`), a distância entre elas cresce com a altura das pilhas, e a cor do fio diz o bloco.

## Telas

| largura | o que muda |
|---|---|
| até 640 px em pé, ou até 500 px de altura deitado (`W.celular`) | mapa com mais curvas, desenhos 2D próprios que cabem sem rolagem, cartão embaixo |
| 641 a 900 px | sem o trilho lateral, título da cena dentro do quadro |
| 901 a 1200 px | a frase encolhe para caber entre a marca e os modos |
| acima de 1200 px | a caixa da frase acompanha o texto |

No celular, alguns tamanhos foram medidos e não devem encolher: botões de cima com 36 px numa fileira que desliza, quadro de texto com até 32% da altura e a fórmula logo abaixo do título, tabela inteira com letras de 13 px ou mais em células de 46 × 30, números das matrizes perto de 10 px na tela, desenhos do GPT com 400 unidades de largura.

Confira sempre em 1440×900, 768×1024, 390×844 e 390×664 (o celular com as barras do navegador), nos três tamanhos de modelo e com 1 e 8 palavras.

## Verificação

- `node tests/design.js`: valor solto, contraste dos textos (4,5:1) e cores iguais às de `W.COL`.
- `node tests/ritmo.js`: texto legível desde o primeiro quadro, deslocamento curto, duração dentro dos tokens e nada se movendo com movimento reduzido.
- `node tests/celular.js`: toques, tabela inteira e modelo guardado no celular simulado.
- `node tests/visual.js --so <modelo>.<seção>` nas telas acima, nos doze modelos, **olhando as imagens**.
- Tudo isso é navegador simulado. Celular, Safari e placa de vídeo reais continuam sem teste.
