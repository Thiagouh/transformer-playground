<div align="center">

# Transformer 3D

**Entre num Transformer e veja cada conta acontecer.**

[**▶ Abrir o site**](https://thiagouh.github.io/transformer-playground/)

[O que dá para fazer](#o-que-dá-para-fazer) • [Por onde começar](#por-onde-começar) • [Os 12 modelos](#os-12-modelos) • [Como navegar](#como-navegar) • [Perguntas rápidas](#perguntas-rápidas)

<a href="https://thiagouh.github.io/transformer-playground/"><img src="docs/imagens/inicio.jpg" alt="Tela inicial: o modelo completa a frase “o gato bebeu” com “leite”, ao lado do mapa 3D" width="820"></a>

</div>

ChatGPT, Claude e Gemini são Transformers. Este site deixa você andar por dentro de um, em 3D e em português: pequeno o bastante para caber na tela, real o bastante para ser **treinado na hora, no seu navegador**. Os números das contas saem do modelo que acabou de treinar.

É grátis, não pede cadastro e não precisa instalar nada. Foi feito para o curso presencial **Machine Learning na Prática** e serve para qualquer pessoa curiosa sobre como essas IAs funcionam.

## O que dá para fazer

- **Escrever uma frase** e ver o modelo escolher a próxima palavra, passo a passo.
- **Andar pelo mapa 3D** e entrar em cada etapa para ver a conta.
- **Clicar num número** e descobrir de onde ele veio.
- **Rever o treino** e ver o erro cair enquanto o modelo aprende.
- **Mexer no laboratório:** desligar partes, mudar a temperatura, sortear palavras.
- **Comparar dois modelos** lado a lado, só com o que muda aceso.

| | |
|---|---|
| ![Mapa 3D parado na atenção, com uma coluna para cada par de palavras](docs/imagens/mapa-atencao.jpg) | ![Laboratório com as chances de cada próxima palavra e os controles do sorteio](docs/imagens/laboratorio.jpg) |
| **Mapa:** quanto cada palavra olha para as outras | **Laboratório:** a roleta que escolhe a próxima palavra |
| ![História do SAM, com um elefante e um pato e a pergunta sobre o que será recortado](docs/imagens/historia-sam.jpg) | ![Mapa do ViT mostrando para quais pedaços da imagem o modelo olha](docs/imagens/mapa-vit.jpg) |
| **História:** você dá um palpite antes de ver a resposta | **Imagens:** para onde o modelo olha numa figura |

## Por onde começar

| Se você… | comece por |
|---|---|
| nunca viu o assunto | [a história do GPT](https://thiagouh.github.io/transformer-playground/#gpt-historia-1), em 9 passos e sem pré-requisito |
| quer ver o caminho completo | [o mapa 3D](https://thiagouh.github.io/transformer-playground/#gpt-mapa) |
| já estudou e quer as contas | [a atenção, camada por camada](https://thiagouh.github.io/transformer-playground/#gpt-camada-bloco-1-atencao) |
| travou em Q, K e V | [as dúvidas comuns](https://thiagouh.github.io/transformer-playground/#gpt-duvidas-qkv) |
| prefere aprender mexendo | [o laboratório](https://thiagouh.github.io/transformer-playground/#gpt-lab-sorteio) |

> [!TIP]
> Vai usar em aula? O endereço acompanha a tela. No menu **⋯**, use **Copiar o link desta tela** para a turma abrir o mesmo ponto.

## Os 12 modelos

O botão com o nome do modelo, no alto da tela, troca o site inteiro. Cada um tem o próprio mapa, história e laboratório.

| Trabalha com | Modelo | O que ele faz aqui |
|---|---|---|
| Texto | [GPT](https://thiagouh.github.io/transformer-playground/#gpt-mapa) | escreve a próxima palavra |
| | [BERT](https://thiagouh.github.io/transformer-playground/#bert-mapa) | descobre a palavra tapada |
| | [Transformer de 2017](https://thiagouh.github.io/transformer-playground/#original-mapa) | traduz português para inglês |
| | [Mixtral](https://thiagouh.github.io/transformer-playground/#mixtral-mapa) | divide o trabalho entre especialistas |
| Imagem | [ViT](https://thiagouh.github.io/transformer-playground/#vit-mapa) | reconhece bichos |
| | [Swin](https://thiagouh.github.io/transformer-playground/#swin-mapa) | reconhece veículos, olhando por janelas |
| | [DETR](https://thiagouh.github.io/transformer-playground/#detr-mapa) | acha objetos e desenha caixas |
| | [SAM](https://thiagouh.github.io/transformer-playground/#sam-mapa) | recorta a figura que você tocar |
| | [DiT](https://thiagouh.github.io/transformer-playground/#dit-mapa) | desenha um bicho a partir de ruído |
| Som | [Whisper](https://thiagouh.github.io/transformer-playground/#whisper-mapa) | ouve uma frase curta e escreve |
| Imagem e texto | [CLIP](https://thiagouh.github.io/transformer-playground/#clip-mapa) | junta imagem e legenda |
| | [LLaVA](https://thiagouh.github.io/transformer-playground/#llava-mapa) | responde perguntas sobre uma imagem |

> [!NOTE]
> São miniaturas com as mesmas ideias dos modelos famosos, não os modelos originais. Elas conhecem poucas palavras e imagens, e às vezes erram. O Whisper daqui só entende a voz sintética do próprio site.

## Como navegar

| | Girar ou olhar em volta | Andar | Aproximar |
|---|---|---|---|
| **Celular** | arraste um dedo | arraste dois dedos | pinça |
| **Mouse** | arraste | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> ou setas | roda |
| **Touchpad** | clique e arraste | deslize dois dedos | pinça |

Clique ou toque numa parada para abrir. A lista completa de atalhos está no menu **⋯**.

## Perguntas rápidas

**Quanto tempo leva para abrir?** Cada modelo treina na primeira visita: de alguns segundos a cerca de um minuto, conforme o aparelho. Depois ele fica guardado no navegador e abre bem mais rápido.

**O que eu escrevo vai para algum lugar?** Não. O modelo roda no seu aparelho, e as suas frases não saem dele.

**Funciona no celular?** Sim, mas a tela grande de um computador mostra melhor o 3D. O site foi testado no Chrome; se algo falhar em outro navegador, tente nele.

**Preciso saber programar ou matemática?** Não para a história e o mapa. As fórmulas aparecem ao lado, para quem quiser ir mais fundo.

**Achei um erro ou tenho uma ideia.** [Conte aqui](https://github.com/Thiagouh/transformer-playground/issues).

## Inspirações

[LLM Visualization](https://bbycroft.net/llm), [Transformer Explainer](https://poloclub.github.io/transformer-explainer/), [BertViz](https://github.com/jessevig/bertviz), [LM Transparency Tool](https://arxiv.org/abs/2404.07004), [AnimatedLLM](https://arxiv.org/abs/2601.04213), [LLM-MRI](https://github.com/VPanjeta/LLM-MRI), nn_vis e os vídeos do 3Blue1Brown.

<sub>Quer rodar no seu computador ou ver como o site é feito? Veja o [guia técnico](docs/desenvolvimento.md).</sub>
