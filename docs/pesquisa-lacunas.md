# O que faltava para explicar um Transformer por completo

Pesquisa de 2026-12-22. O site explicava bem **um** Transformer: só com decoder, estilo GPT-2, já treinado. Faltava o resto da família, as peças que mudaram desde 2017, o treino por dentro e o uso em escala. Cada item abaixo virou um tema do modo **Avançado**.

## O que entrou

| tema | o que faltava | fonte |
|---|---|---|
| Os três tipos | encoder, decoder e os dois juntos | [Transformer, 2017](https://arxiv.org/abs/1706.03762) |
| Tradutor (e cena 3D) | encoder, atenção cruzada, geração | idem |
| BERT | palavra escondida, leitura nos dois sentidos | [BERT](https://arxiv.org/abs/1810.04805) |
| Imagens | Transformer fora do texto | [ViT](https://arxiv.org/abs/2010.11929) |
| Ondas | posição sem parâmetros | Transformer, seção 3.5 |
| RoPE | posição por rotação | [RoPE](https://arxiv.org/abs/2104.09864) |
| Normalização | antes ou depois, RMSNorm | [Pre-LN](https://arxiv.org/abs/2002.04745), [RMSNorm](https://arxiv.org/abs/1910.07467) |
| SwiGLU | MLP com portão | [GLU](https://arxiv.org/abs/2002.05202) |
| Especialistas | MoE e roteador | [Mixtral](https://arxiv.org/abs/2401.04088) |
| Economia | GQA, janela, memória do cache | [GQA](https://arxiv.org/abs/2305.13245), [Llama 3, tabela 3](https://arxiv.org/abs/2407.21783) |
| Backpropagation | como o gradiente volta e o que ele prevê | conferido por diferença finita em `tests/run.js` |
| Otimizador | SGD, momentum, AdamW, aquecimento | [Adam](https://arxiv.org/abs/1412.6980), [AdamW](https://arxiv.org/abs/1711.05101) |
| Decorar × aprender | validação, overfitting, dropout, perplexidade | Transformer, seção 5.4 |
| Virar assistente | SFT, DPO, recompensa verificável | [InstructGPT](https://arxiv.org/abs/2203.02155), [DPO](https://arxiv.org/abs/2305.18290), [DeepSeek-R1](https://arxiv.org/abs/2501.12948) |
| LoRA | ajuste fino barato | [LoRA](https://arxiv.org/abs/2106.09685) |
| Busca em feixe | vários caminhos ao gerar | Transformer, seção 6.1 |
| Rascunho | decodificação especulativa | [Leviathan et al.](https://arxiv.org/abs/2211.17192) |
| Quantização | menos bits por peso | [GPTQ](https://arxiv.org/abs/2210.17323) |
| Leis de escala | tamanho × dados | [Chinchilla](https://arxiv.org/abs/2203.15556) |
| Aprender no contexto | cabeças de indução | [Olsson et al.](https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html) |

Também foram consultados o Transformer Explainer (o artigo lista como lacunas outras modalidades e aprendizado no contexto), a comparação de arquiteturas de Sebastian Raschka e o programa do CS336 de Stanford.

## O que é medido aqui e o que é citado

- **Medido no navegador:** todas as redes pequenas (tradutor, BERT, imagens, assistente, indução e as corridas de treino), os gradientes, a quantização, o feixe e o rascunho. São de brinquedo: servem para mostrar o mecanismo, não para concluir sobre modelos grandes.
- **Citado de artigo:** números do Mixtral, GPT-3, Gopher, Chinchilla e Llama 3, a economia do LoRA e o ganho de tempo do rascunho.
- **Conta nossa:** memória do cache (medidas da tabela 3 do Llama 3, contexto de 8.192 e 2 bytes por número) e tokens por parâmetro.

## Resultados que podem surpreender

- O dropout não ajudou com 6 frases de treino. O texto diz isso em vez de prometer o que não aconteceu.
- Na normalização, com passo pequeno as quatro redes empatam. A diferença só aparece com passo grande.
- Na última etapa do assistente ele acerta mais, mas costuma perder a gentileza: só foi premiado por acertar.

## O que ficou de fora, de propósito

- Atenção latente (MLA), atenção linear e modelos de espaço de estados (Mamba): são variações ou alternativas, não o Transformer.
- Superposição e autoencoders esparsos: pesquisa de interpretabilidade, exigiria um modelo maior.
- Busca de documentos (RAG), ferramentas e agentes: ficam em volta do modelo.
- Paralelismo entre placas e kernels: engenharia, sem efeito nas contas.

## A representação no estilo do paper (2026-12-24)

O modelo principal é da família do GPT-2, e o artigo do GPT-2 só descreve a arquitetura em texto. Por isso a Figura 1 é nossa, no estilo da Figura 1 do Transformer de 2017. Conferido em:

- [GPT-2](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf), seção 2.3 (Pre-LN, normalização final, escala 1/√N, vocabulário, contexto) e tabela 2.
- [Código do GPT-2](https://github.com/openai/gpt-2/blob/master/src/model.py): GELU, viés em Q, K e V, saída sem viés, tabela de palavras reaproveitada. A soma dos pesos dá 124.439.808 (há teste).
- [GPT-1](https://cdn.openai.com/research-covers/language-unsupervised/language_understanding_paper.pdf), equação 2 e seção 4.1 (posição aprendida, GELU).
- [Transformer, 2017](https://arxiv.org/abs/1706.03762), Figuras 1 e 2, seção 3 e tabela 3.
