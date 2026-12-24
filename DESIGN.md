# Design do Transformer 3D

Leia antes de mexer em qualquer tela. O que está aqui já foi decidido: refine, não redesenhe.

**Público:** quem está começando, no curso Machine Learning na Prática. **Centro da experiência:** o mundo 3D navegável. As páginas 2D explicam uma conta; não viram páginas densas de texto e botões.

## Princípios

1. Mais desenho, menos texto. A interação acontece no próprio desenho.
2. Todo número é calculado de verdade, no navegador. Nada de número de enfeite.
3. Texto nunca fica escondido, cortado ou em cima de outro.
4. Uma cor sempre quer dizer a mesma coisa.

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

## Tipografia

- **Space Grotesk** 700: títulos. **Inter** 400 a 700: texto e botões. **JetBrains Mono**: números, tokens e frases.
- Texto corrido de 13,5 a 16,5 px. Rótulo pequeno: 11 px no mínimo. Dentro de um desenho: 9 px **na tela**, depois da escala.
- Números que mudam usam `tabular-nums`.
- Toda família tem uma reserva com as mesmas medidas (`Inter reserva`, `Space Grotesk reserva`), para o texto não pular quando a fonte chega.
- Texto em português, frase curta, segunda pessoa. Fórmula sempre em LaTeX, por `W.tex`.

## Componentes

| componente | regra |
|---|---|
| Barra de cima | marca, frase, modos, `i` e `⋯`. A frase ocupa o que sobra; nunca passa por cima dos modos |
| Barra de baixo | voltar, tocar, avançar, bolinhas, `⌖` (enquadrar), velocidade. Igual no mapa e nas cenas |
| Cartão da estação (`#card`) | título, texto, analogia, fórmula e “Entrar nesta etapa”, que fica sempre visível |
| Quadro de texto (`#narr`) | o passo atual de uma cena |
| Botão principal | um por tela. Os outros têm borda fina |
| Botão só com ícone | precisa de `aria-label`. Se liga e desliga, também `aria-pressed` |
| Peça clicável em SVG | `W.press(peça, nome, ação)`: funciona com mouse, toque, Enter e Espaço |
| Aviso | diz o que houve e oferece o conserto. Frase vazia mantém a anterior |
| Espera | mostra o progresso e tem “Cancelar” |

Alvo de clique: 24 px no mínimo; 36 px ou mais no celular. O foco do teclado é o anel ciano de 2 px, em tudo.

## Movimento

1. Movimento existe para **explicar** (de onde vem o número) ou para **responder** (o botão afunda). Só por beleza, não entra.
2. Interface: até 200 ms, `--ease-out`. Conta animada pode demorar, porque é a aula.
3. Anime só `transform` e `opacity`. Nunca `transition: all`, nunca a partir de `scale(0)`.
4. Painel e menu usam transição com `@starting-style`, saindo do botão que os abre. `@keyframes` só para entrada única ou repetição.
5. **Tudo pode ser interrompido.** Clique novo parte de onde a imagem está. Avançar na mão pausa a reprodução.
6. Timer, treino ou reprodução guarda uma senha (`TPL.turn()`) e só age se ainda for a vez dele.
7. `prefers-reduced-motion`: a câmera corta direto e nada pulsa. Cor e opacidade continuam. No código: `W.calm()`.

## Cenas 3D

As regras completas estão em [`docs/politica-3d.md`](docs/politica-3d.md). As que mais pegam:

- Enquadre com `W.fitView`. Nenhuma distância de câmera escrita à mão.
- Rótulo de visão geral fica acima do cubo que **aparece** mais alto na tela, não do que tem o maior `y`.
- Rótulo de seta que disputa a ponta com outro usa `lmid`: fica ao lado do meio da seta.
- Na visão geral do mapa, as estações formam uma fila só, que dobra como dominó: a fileira de baixo começa onde a de cima parou, com uma estação na curva. Nunca volte ao começo da linha. O número de fileiras sai do formato da tela (`dominoFit`, em `logic.js`), a distância entre elas cresce com a altura das pilhas, e a cor do fio diz o bloco.

## Telas

| largura | o que muda |
|---|---|
| até 640 px | mapa com mais curvas, desenhos 2D recortados e com rolagem lateral, cartão embaixo |
| 641 a 900 px | sem o trilho lateral, título da cena dentro do quadro |
| 901 a 1200 px | a frase encolhe para caber entre a marca e os modos |
| acima de 1200 px | a caixa da frase acompanha o texto |

Confira sempre em 1440×900, 768×1024 e 390×844, nos três tamanhos de modelo e com 1 e 8 palavras.
