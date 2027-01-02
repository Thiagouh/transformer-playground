# Transformer 3D: guia para o Claude

Site didático de um Transformer treinado no navegador. HTML, CSS e JS puros: **sem build, sem servidor, sem dependência nova**. Texto em pt-BR.

## Antes de mexer

1. Leia [`DESIGN.md`](DESIGN.md) (cores, tipografia, componentes, movimento) e, se for 3D, [`docs/politica-3d.md`](docs/politica-3d.md).
2. O site publicado pode estar à frente da `main`. Compare antes e nunca sobrescreva trabalho mais novo.
3. É refinamento. Mudar a identidade visual ou remover uma função exige perguntar ao Thiago.

## Qual skill usar

| tarefa | skill |
|---|---|
| Mudar layout, espaço, letra, cor ou componente | `project-design-systems` (pedido do Thiago, 2026-12-25): evolua o `DESIGN.md` e o `tokens.css` |
| Ritmo e transição entre passos ou páginas | `cinetic-studio`, só o que vale para interface (regras 8 e 9 do `DESIGN.md`) |
| Avaliar uma tela, achar o que confunde um iniciante | `impeccable` (critique, audit) |
| Revisar foco, teclado, rótulos, contraste, formulários | `web-design-guidelines` |
| Dúvida pontual de paleta, tipografia ou padrão de UX | `ui-ux-pro-max`, só consulta: quem decide é o `DESIGN.md` |
| Botão, painel, menu, detalhe de acabamento | `emil-design-eng` |
| Criar ou revisar animação e movimento de câmera | `improve-animations` (`review`), que já vem no repositório |
| Algo pode ser clicado no meio de uma animação ou do treino | `improve-animations` (`interrupt`) |
| Tela nova, ou mudança em como a frase e o modelo aparecem | `break-ui` |
| Fonte, fórmula ou número que chega depois e empurra o resto | `fix-layout-shift` |
| Passada final antes de publicar | `impeccable` (polish) |

Use uma por etapa, não todas de uma vez. Se uma não estiver disponível, diga qual e siga com as outras.

Versões usadas até aqui (leia o `SKILL.md` no commit; preserve as licenças; não instale hooks nem ative telemetria):

- `impeccable`: github.com/pbakaus/impeccable @ `e27f603ee6259fd7a7bc1429b9006a1bb3f16bca`, `.claude/skills/impeccable`
- `web-design-guidelines`: github.com/vercel-labs/agent-skills @ `18e8440f8e9eebe072fe1617bf19af957e942a97`, `skills/web-design-guidelines`
- `ui-ux-pro-max`: github.com/nextlevelbuilder/ui-ux-pro-max-skill @ `babcba7506f82f64221d38b2899698dcd046bced`, `.claude/skills/ui-ux-pro-max`
- `emil-design-eng`, `break-ui` e `fix-layout-shift` (as outras duas do Emil, `review-animations` e `interrupt-ui`, viraram modos de `improve-animations`): github.com/emilkowalski/skills @ `82d613b20ae1ef6e8c1951232d8f8edabf784f95`, `skills/`

O detector do `impeccable` acusa borda lateral colorida, texto em degradê, brilho e as fontes Inter e Space Grotesk. **São a identidade do site: ignore.**

## Skills que já vêm no repositório

Catorze, em `.claude/skills/` (pedidos do Thiago, 2026-12-26 e 2026-12-29). Aparecem nas sessões que abrem este repositório; leia só a que a tarefa pede. Origem, commits e hashes: `.claude/skills/FONTES.json`.

| skill | quando |
|---|---|
| `iart-webgl` | Cena Three.js: câmera, instâncias, partículas, shader, liberar a GPU |
| `iart-web-motion` | Animação na página: 60 fps, movimento reduzido, microinteração, SVG |
| `iart-educational-motion` | Explicar um processo: diagrama que se revela, vista isométrica ou explodida |
| `animation-principles` | Escolher duração, curva e atraso entre itens |
| `motion-art-direction` | Decidir o que se move e o que fica parado |
| `project-design-systems` | Tokens, `DESIGN.md`, consistência entre telas |
| `visual-engineering-toolkit` | Avaliar se uma biblioteca vale a pena |
| `chart-animation`, `animated-infographic` | Número que conta, barra que cresce, revelação em sequência |
| `cognitive-walkthrough` | Percorrer uma tarefa como aluno que nunca viu o site e achar onde ele trava |
| `make-interfaces-feel-better` | Acabamento: passar o mouse, clicar, foco, texto que pula, ícone, número que muda |
| `improve-animations` | Animação que já existe: revisar (`review`), pulo ao interromper (`interrupt`), quadro perdido (`performance`) |
| `learn-taste` | Transformar as correções do Thiago em regras no `DESIGN.md` |
| `javascript-animation` | Filme em canvas 2D, para divulgação; não para as telas do site |

São referência, e as regras deste arquivo, do `DESIGN.md` e de `docs/politica-3d.md` vencem. Muitos exemplos usam GSAP, React, Remotion ou Three.js por CDN: aproveite a técnica com o que o site já tem, sem instalar nada. Leia um script delas antes de rodar. Os pacotes `iart-*` citam uma pasta `scripts/` que não veio; a mesma está em `animation-principles/scripts/`. `javascript-animation` cita a skill `soundtrack`, que não faz parte do conjunto.

Limites das quatro de 2026-12-29: `improve-animations` foi feita para aplicativo de uso diário e manda cortar movimento em gráficos; aqui a animação que explica uma conta é o conteúdo, então use `remove` só em enfeite. Ela e a `make-interfaces-feel-better` trazem valores próprios de duração e escala: valem os do `DESIGN.md`. `learn-taste` só roda sozinha se o Thiago digitar `/learn-taste`; quando ele pedir com outras palavras, leia o `SKILL.md` e siga. Ela propõe as regras e espera o sim dele.

## Onde mexer

As pastas e a tabela de arquivos estão em [`docs/desenvolvimento.md`](docs/desenvolvimento.md): `js/contas` (sem desenho), `js/palco` (base 3D), `js/gpt`, `js/modelos` e `js/site`. Na raiz só fica o `index.html`. Arquivo novo entra na pasta do seu papel, no `index.html` e na tabela; `node tests/estrutura.js` cobra os três. Teste de tela novo usa `tests/navegador.js`. Seção nova: `SECOES` em `logic.js` e um botão no `#topnav`; a versão de tela estreita vem junto. O `README.md` é para quem usa o site: nada de código lá. Regra sem desenho (o que conta como frase, quem tem a vez) vai em `logic.js`, com teste. Rede nova do Avançado vai em `nets.js`, com teste; o desenho dela, em `avancado.js`. Ela só treina quando o tema abre, em pedaços de 30 ms (`job`), e para se a pessoa sai.

Cena 3D de um tipo de Transformer vai em `tipos3d.js`, com `cena(nome, rede, …)`: ela treina a rede em pedaços na chegada. Luz, chão e materiais ficam em `palco.js` (regras 16 a 20 da política 3D). Animação de conta usa `W.anim`, nunca `performance.now()` próprio, e anuncia as etapas com `W.fase` e `W.conta`. No mapa do GPT, a ordem e a frase de cada parada ficam em `etapas` (`map.js`); quem não é uma etapa de `dives.js` usa a linha do tempo por `W.linha`. Número clicável abre `W.inspect(W.R.…)`; receita nova precisa de `at` (a tabela onde o número mora) e `src` (de onde vem cada ingrediente).

Os outros onze modelos: a rede vai em `redes.js` ou, para SAM, DiT, Whisper e LLaVA, em `redes_novas.js` (com prova em `tests/redes.js`) e o conteúdo em `mod_<nome>.js`, registrado com as chaves `mapa`, `camadas`, `espaco`, `treino`, `lab`, `avancado` e `faq`. `modelos.js` desenha; não copie cena para dentro do `mod_*.js`. Use as peças de `W.P3` (3D) e `W.MB` (bancadas). Modelo novo: copie a forma do `mod_vit.js` e acrescente o `<script>` no `index.html`. Nas bancadas, `this.q`, `this.name`, `this.foot`, `this.refs` e `this.col` já têm dono.

História de um modelo: `W.HISTORIAS.<id>` em `historias.js`, com até seis passos; o último vem de `fim(…)`. Desenhe na folha de 1100 (computador) ou 520 (celular), com até umas 400 de altura, e use só números de `W.mctx()`. O texto não pode supor a entrada: a pessoa troca a foto ou a frase no primeiro passo. O modelo precisa da chave `outra(S)`. Não ponha um svg dentro do svg para recortar imagem: ele estraga a medida da folha (use `recorte`).

Par novo na comparação: uma entrada em `PARES` (`comparar.js`), com o endereço da parada em cada modelo. Endereços vêm do `id` da parada, da aba e da dúvida (`links.js`): mudar um `id` quebra links já enviados para a turma. Trocar de modelo ou de seção entra no histórico do navegador; parada, aba e passo, não (`pagina`, em `logic.js`).

As imagens dos modelos de visão são cenas montadas: figura (`figuras.js`, Fluent Emoji, licença MIT) sobre um lugar pintado por fórmula (`cenas.js`). A rede lê 32 × 32 pontos; `P.img` e `B.img` desenham a mesma receita com mais pontos quando o array tem `.foto`. Mudou uma figura ou um lugar, rode `tests/redes.js vit swin detr sam dit clip llava`: o acerto muda.

Todo passo de `espaco()` diz com `onde` de que camadas saem aqueles vetores (`'pos'`, `'b1-n1..b1-soma2'`; formas em `elos`, `logic.js`). É isso que liga Mapa, Camadas e Espaço, na barra do alto e no quadrinho (`lugar.js`). Um experimento, que não é um lugar do modelo, fica sem `onde`: não invente uma correspondência.

Modelo novo: `fam` tem de existir em `FAM` (`modelos.js`), que decide a coluna do menu; `ORDEM` e `SINAL` também pedem o nome. A voz do Whisper é `R.fala` (fórmula, sem gravação): mudou o som, rode `tests/redes.js contas whisper`. No DiT, a imagem comprimida é uma conta fixa (PCA), não um VAE; a tela diz isso.

Atenção no mapa é em paralelo (pedido do Thiago, 2026-12-29): os blocos ficam em série e a parada se abre em `pistas`, uma por cabeça, com o número real de cabeças da rede. `pecas` é o que todas recebem; as paradas seguidas com a mesma `zona` ficam no mesmo trecho aberto, e a parada de soma mostra as cabeças coladas (`P.coladas`). Uma linha só por cabeça, na cor dela do começo ao fim, reta entre paradas da mesma zona e sem cruzar outra; o nó branco marca onde se separam e onde se juntam. Dentro da pista, o brilho da atenção usa a cor da cabeça (`D.corA`), e quem olha vai na própria pista, não no meio delas: o pedaço ampliado (`P.pedaco`) ao lado da imagem, nunca uma etiqueta em cima dela. A parada tem de caber de perto, com o “entrar” legível: tabela com muitas colunas fica estreita (`fina`), não comprida. Nunca mostre só a cabeça escolhida: o botão “seguir cabeça” põe uma em destaque e decide qual abre em Camadas. De longe, as tabelas são uma caixa pintada (`chapa`, em `pecas3d.js`): blocos de verdade só na parada aberta.

Conta no mapa (pedido do Thiago, 2026-12-29): parada com mais de uma conta usa `contas`, uma caixa numerada para cada (“1 · junta as cabeças”, “2 · soma no pedaço 6,6”), nunca uma fila só de tabelas com + e = misturados. As tabelas inteiras são o contexto, e a legenda diz o que é coluna e o que é linha; a soma é mostrada de perto, só no vetor de quem se acompanha, número a número (`W.somaDe`, com `P.vetores`). Se há normalização depois, “soma” e “depois” são colunas separadas. O que anda no chão é a própria entrada, nunca bolinhas brancas (`P.tropa`): a tropa declara `foto` (a imagem cortada nos pedaços que a rede lê), `som` (o espectro em faixas) ou `nomes` (as palavras), e a moldura amarela marca quem se acompanha. Na atenção cruzada, a ponte (`pontes`, com `diz`) sai do desenho do que foi lido e entra em K e V de cada cabeça, com seta; nunca cruza o Q, que vem de quem pergunta (`ponteKV`; `tests/pistas.js` confere). Contas que ficariam numa fila comprida levam `grade` (colunas empilhadas). Prefira desenhar e animar a explicar com etiqueta ou texto (pedido do Thiago, 2026-12-29).

No mapa, cada `mapa()` devolve `tropas` (quem anda junto pelo caminho, uma por faixa) e a parada pode ter `nota`. O “entrar ▸” aparece sozinho em toda parada com `cap`. Texto não manda usar um botão que está longe: ponha a ação no próprio painel, com `pede: { label, fn }`.

No celular (`W.celular`, em pé ou deitado) as contas das Camadas mostram só um pedaço de cada tabela: crie a matriz com `O.mv` e corte com `O.corta`; o toque que abre a tabela inteira vem junto. Os botões de cima ficam numa fileira só, e a dúvida e o botão principal moram na linha do título (`cabecalho` em `dives.js`). O modelo treinado fica guardado no aparelho (`guarda.js`), com uma digital tirada do primeiro passo do treino: mudou a rede, ela muda sozinha.

Figura no estilo de paper vai em `paper.js`, com as peças de `W.paper`. Toda afirmação sobre um artigo leva a seção ou a tabela, conferida na fonte. Se o modelo principal mudar (`engine.js`, `model.js`), atualize `PARTS` e a Tabela 1.

Palavra nova vai num grupo de `vocab.js`; os moldes já a usam nas frases. Toda palavra precisa aparecer no treino (há teste). As 30 primeiras não mudam de lugar: são o vocabulário do mini. Mudou `vocab.js`, rode `tests/run.js`: ele treina o modelo e confere se ainda aprende.

O tamanho do vocabulário muda com o modelo: use `M.nV()`, nunca 30. Tabela ou cena com uma linha por palavra mostra só `W.vis(…)` e diz quantas ficaram de fora; as outras viram pontos com `W.cloud`. `M.corpus()` são as frases de vitrine (poucas); `M.treino()`, tudo que o modelo lê (milhares).

Nome que é um pedaço de imagem (“p5”, “2,3”) não diz nada sozinho: o modelo de visão declara `retalho: c => ({ px, np, de })`, e a miniatura aparece sozinha nas linhas e colunas das Camadas e nos pontos do Espaço. Ponto do Espaço que não leva nome leva `selo` (o nome do pedaço): vira a miniatura, sem texto. “W_Q” escrito em nome, título, texto ou SVG já sai com índice (`W.poeTexto`, `W.indiceHtml`, `W.escreve`): não use `textContent` direto para esses textos. O botão “cabeça N” só aparece nas Camadas em que ela muda a conta (`usaCabeca`).

Toda dúvida (`faq` do `mod_*.js`) termina com um botão para a tela que a responde: `data-vai` e `data-tab` para uma seção, ou `data-rota` com o endereço de uma parada. Número na tela sai de `W.fmt`, já com vírgula; por isso, lista de números usa ponto e vírgula. Em SVG, índice é `W.poeSvg`: `<sub>` não aparece lá.

Erros que já aconteceram, para não repetir:

- Erro do modelo medido só na vitrine (`M.corpus()`): no médio e no grande ela é uma parte mínima do treino, e o fundo do vale sai do lugar. Para curva de erro, use `W.L.espalha(M.treino(), 512)`, em fatias. E o ponto fica onde o treino o deixou: nunca empurre para o fundo.
- Número mostrado como um cubo sozinho com o valor em cima: não explica nada. Mostre a tabela dele, a posição numa régua e o que o formou.
- `setTimeout` que toca algo depois: guarde a senha de `TPL.turn()` e confira antes de agir.
- Bolinha que ainda voa quando o destaque já foi para a conta seguinte: o passo tem de durar mais que o voo. Se não couber, preencha a casa junto com o destaque, sem bolinha (`animMatmul`).
- Enfeite desenhado por cima de algo clicável (máscara de “futuro”, arco, etiqueta de caixa): leva `pointer-events: none`, senão rouba o clique.
- Atalho de teclado (Espaço, Enter, setas): não pode roubar a tecla de um botão focado.
- Texto novo em SVG: teste com 1 e 8 palavras e no modelo grande, que tem 12 números por palavra.

## Explicar uma conta para quem nunca viu

Pedido do Thiago (2026-12-29): não supor como se ensina. Ao criar ou refazer uma explicação, siga este roteiro; `js/gpt/qkv.js` é o exemplo.

1. **Escreva antes as perguntas de quem trava** e dê a cada uma um lugar na tela. As do Q, K e V: existem ao mesmo tempo? que conta é essa? o que muda com mais atenção? de onde sai o resultado e para que serve?
2. **Um passo, uma ideia, uma coisa para mexer.** O nome técnico vem junto ou depois da ideia, nunca antes.
3. **A conta aparece por extenso**, com os números do modelo e na cor de quem os trouxe. Não suponha que a pessoa conheça produto interno, softmax ou matriz.
4. **Dois jeitos ligados:** o número e o desenho dão o mesmo valor, lado a lado.
5. **Casos prontos** que mostram a regra (metade, de lado, contra) e um botão que volta ao valor de verdade. O que a pessoa mudou diz que é teste.
6. **Diga a consequência:** o que essa peça muda no passo seguinte.
7. **Caso estranho se explica na hora** (resultado igual a um dos v) e oferece um exemplo em que a regra fica clara.
8. **Seta em cima de seta:** a de baixo é mais larga e clicável pelas beiradas, e a linha da conta ao lado também a acende.

9. **Desenhe a ação, não o nome dela** (Thiago, 2026-12-29: “quanto mais desenhado, animado, mais claro fica”). O clique no SAM é uma mão tocando na foto (`W.MAO`, em `mao.js`; na peça de imagem, `mao: [{ x, y, cor }]`). O pedido da pessoa se chama “o seu clique”; termo de dentro da rede (ficha, molde, quadradinho) é definido na frase em que aparece pela primeira vez. As fichas do decoder têm desenho (`fichasDe`, em `mod_sam.js`): o clique é um pedaço da foto com a mão; as vagas entram com “?” e voltam com o recorte e a nota num medidor. Ninguém anda no chão antes da parada em que é apresentado: a tropa muda de fase com `depois: { id, … }`, uma dentro da outra.

Bases: andaime implícito do PhET ([Podolefsky, Moore e Perkins](https://arxiv.org/abs/1306.6544)); estudo com 313 alunos, só 47% acertaram o que é o produto escalar, e o erro comum foi vê-lo como um vetor entre os dois ([tutorial com projeção](https://www.ejmste.com/download/a-tutorial-worksheet-to-help-students-develop-the-ability-to-interpret-the-dot-product-as-a-4607.pdf)); e a skill `explorable-explanations` (github.com/third774/dotfiles @ `225d90b617f63792f0001837ce437ed87ba9801d`, `opencode/skills/`), lida como referência: o repositório não tem licença, então não a copie para cá, e ignore a parte de Tailwind e CDN.

10. **Toda analogia diz onde falha** (Glynn, *Teaching With Analogies*, passo 5; revisão de 2027-01-02). No código ela é `ana: { diz, falha }`, e a tela mostra as duas partes, com o rótulo “onde a comparação falha” (`W.poeAna`, em `core.js`). Texto solto ainda funciona, mas `node tests/analogias.js` reprova os modelos já revisados (`REVISADOS`). O limite diz o que a pessoa levaria errado da comparação, de preferência com o que o artigo mostra.
11. **Número colorido tem legenda onde aparece.** Nas histórias, toda fila de quadradinhos (`tira`, em `historias.js`, e as colunas da história do GPT) marca `data-num`, e a história mostra a legenda de cor embaixo do texto.

**Revisão de um modelo, passo a passo** (método de 2027-01-02, piloto no SAM): 0) confira antes se o ambiente abre o 3D: a nuvem não tem navegador com WebGL, então sirva a branch por um endereço fora do claude.ai (raw.githack, por commit) e abra no Chrome do Thiago; 1) escreva o que cada tela deve ensinar e as dúvidas de quem trava; 2) olhe as telas e anote o que confunde; 3) passe cada analogia pelo passo 5 de Glynn; 4) confira a tabela `real`, as fórmulas e as Dúvidas contra o artigo e o código oficial; 5) corrija, rode os testes da parte mudada e publique um PR por modelo.

## Conferir

**Revisão mínima, mas funcional** (pedido do Thiago, 2026-12-25): rode `run`, `design` e só o teste da parte que mudou, e olhe umas poucas telas no computador e no celular. Nada de varrer todas as telas em todos os tamanhos a cada mudança.

```bash
node tests/run.js                                                    # contas e lógica
node tests/estrutura.js                                              # arquivos no lugar, na ordem de carga e no guia
node tests/analogias.js                                              # toda analogia dos modelos revisados diz onde falha
node tests/navegacao.js                                              # voltar e avançar do navegador, título de cada página, seções no celular (aceita --celular)
node tests/duvidas.js                                                # cada dúvida leva à tela certa e volta para ela (aceita nomes, para dividir)
node tests/qkv.js                                                    # os cinco passos de Q, K e V: contas, k arrastado, fatias e setas alcançáveis (aceita --celular)
node tests/cliques.js                                                # nada desenhado por cima rouba o clique (aceita --celular e nomes, para dividir)
node tests/passos.js                                                 # bolinhas da barra: lente, dica, dedo e teclado (aceita --celular)
node tests/design.js                                                 # tokens, contraste e cores iguais às do 3D
node tests/ritmo.js                                                  # movimento da interface: legível no primeiro quadro, curto, some com movimento reduzido
node tests/redes.js                                                  # redes dos outros modelos (aceita nomes, para dividir)
node tests/troca.js                                                  # troca de modelo com cliques e relógio de verdade (aceita nomes, para dividir)
node tests/voltar.js                                                 # voltar leva ao lugar de onde a pessoa veio (aceita --celular)
node tests/historias.js                                              # histórias, link direto e comparação (aceita nomes, links e --celular)
node tests/mapa.js                                                   # setas, pontos e cliques no mapa levam a câmera (aceita --celular e nomes)
node tests/lugar.js                                                  # Mapa, Camadas e Espaço no mesmo lugar, e o quadrinho (aceita --celular e nomes, para dividir)
node tests/pistas.js                                                 # uma pista por cabeça na atenção do mapa, e o clique que escolhe a cabeça (aceita --celular e nomes)
node tests/enquadrar.js                                              # o botão ⌖ devolve o quadro depois de mover a câmera (aceita --celular e nomes)
node tests/tempo.js                                                  # linha do tempo da conta: pausar, voltar e adiantar dão o quadro certo (aceita nomes)
node tests/bolinhas.js                                               # nas multiplicações, destaque, bolinhas e casa preenchida no mesmo passo (aceita --celular e nomes)
node tests/fps.js vit --so camadas                                    # quadros por segundo com a animação tocando; compare com --antes (não rode outro teste junto)
node tests/gestos.js                                                 # mouse, touchpad e toque na câmera
node tests/celular.js                                                # toques no celular, tabela inteira, modelo guardado
node tests/visual.js --tela 1440x900
node tests/visual.js --tela 768x1024
node tests/visual.js --tela 390x844 --celular
node tests/visual.js --tela 390x664 --celular                        # a altura que sobra com as barras do navegador
node tests/visual.js --tela 844x390 --celular                        # deitado
node tests/visual.js --tamanho grande --frase "a menina viu o gato no parque ."
```

Olhe também as imagens em `tests/telas/`: o teste não sabe se a cena está vazia, torta ou pequena demais.

## Publicar

- Só no artifact “Transformer 3D”, que é privado e continua privado. Vão `index.html`, `css/` e `js/`, com as mesmas pastas. `vendor/`, `tests/` e `docs/` ficam só no repositório.
- No GitHub: branch nova e PR. O Thiago passou o merge para o Claude em 2026-12-22: junte depois de os testes passarem e de olhar as imagens.
