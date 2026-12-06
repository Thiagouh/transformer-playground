# Transformer 3D

Um Transformer pequeno (decoder-only, no estilo GPT-2) **treinado no próprio navegador** e explorado por dentro, em 3D e em 2D. Todo número mostrado é calculado de verdade.

Feito para o curso presencial **Machine Learning na Prática**.

## Como abrir

Não precisa de build nem de servidor: abra `index.html` no navegador.

Se o navegador bloquear arquivos locais, sirva a pasta:

```bash
python3 -m http.server 8000
# depois abra http://localhost:8000
```

three.js e MathJax vêm de CDN, com cópia local de reserva (`three.min.js`, `mathjax/`), então também funciona offline.

## O que tem

- **Tela inicial:** a proposta do site e um teste rápido de previsão enquanto o modelo treina.
- **Começo:** a história em 9 passos, em 2D.
- **Mapa:** o caminho completo, estação por estação, em 3D.
- **Páginas de camada (“entrar”):** cada camada em 2D, interativa, com interruptor para desligá-la e ver o que muda na previsão.
- **Espaço dos vetores:** o efeito de cada camada como setas.
- **Camadas:** a pilha de pesos vista de longe.
- **Como aprendeu:** a curva de treino.
- **Dúvidas comuns:** Q, K e V, cabeças, √dₖ, máscara, residual etc.

O botão **modelo** troca entre três tamanhos (mini, médio, grande), todos treinados na hora.

## Arquivos

| arquivo | o que faz |
|---|---|
| `engine.js` | forward do Transformer, com o registro de cada etapa |
| `autograd.js` | autodiferenciação e otimizador (AdamW) para o treino |
| `model.js` | vocabulário, corpus, tamanhos de modelo |
| `core.js` | cena 3D, câmera, navegação entre cenas |
| `map.js` | o mapa 3D |
| `dives.js`, `extra.js`, `layers.js` | cenas 3D de cada etapa |
| `lv.js` | páginas 2D de cada camada |
| `story.js` | o modo “começo” |
| `faq.js` | dúvidas comuns |
| `boot.js` | tela inicial e treino |

## Testes

```bash
node tests/run.js
```
