# Regras para as cenas 3D

Uma cena só entra no site se cumprir estas regras. `frame.js` cuida da maior parte; `tests/visual.js` confere o resultado.

## Antes de desenhar

1. **O 3D precisa ensinar algo que o 2D não ensina** (espaço de vetores, fluxo, volume). Se não, a tela é 2D.
2. **Todo número desenhado vem do modelo.** Escala e ordem são as mesmas em todos os passos da cena.

## Enquadrar

3. **Nenhuma câmera com distância escrita à mão.** Use `W.fitView(objetos, th, ph)`: ele mede o que foi desenhado e procura a menor distância em que tudo cabe na área livre, isto é, sem os painéis.
4. **Meça a cena pronta, não a animada.** No começo da animação as setas ainda têm tamanho zero. O passo é desenhado parado, medido e só então animado.
5. **O que é cenário não entra na medida.** Eixos, grades e trilhos levam `userData.nofit = true`.
6. **Se a pessoa mexeu na câmera, não tire o controle dela.** O botão ⌖ enquadra de novo.
7. **Confira nos três tamanhos de modelo e com 1 e 8 palavras.** Quase todo erro de enquadramento aparece no modelo grande.

## Rótulos

8. **Texto essencial nunca fica sob outro texto nem sob um painel.** O desvio é automático; `userData.pri` diz quem cede (maior = mais importante). Toda placa leva `userData.text`.
9. **Matriz grande demais para ler é cortada com aviso** (“12 das 30 palavras”, “16 de 48 neurônios”), não encolhida.
10. **Explicação longa vai para o rodapé** (`W.note`), não para dentro da cena.

## Animar

11. **Animação interrompida termina no lugar certo.** Quem move um objeto define também `done`, que o põe no destino.
12. **Reconstruiu a cena? Reaplique o estado dela** (fila dobrada, visibilidade, passo atual).

## Palco (`palco.js`)

16. **A luz mostra a forma, nunca muda a cor.** A cor do bloco é o dado: sem mapeamento de tons, sem filtro de tela. A quina (`W.chanfro`) clareia só a borda e some quando teria menos de um ponto na tela.
17. **O fundo é barato.** Céu e chão calculam a cor nos vértices. Conta por ponto da tela em tela cheia custou mais que todos os cubos juntos (medido).
18. **Peça em foco fica sobre uma plataforma** (`W.placa`: borda acesa e sombra de contato). Vizinhas ficam mais escuras (`luz`), sem sumir.
19. **Brilho que anda aponta o sentido dos números** (`W.corrente`, `W.halo`, faíscas). Usa `W.UT.t`, que para na pausa e no movimento reduzido.
20. **Aparelho lento perde só o ambiente.** Média acima de 30 ms por quadro tira céu, contorno e parte dos pontos (`W.palcoLeve`). Números, cores e passos não mudam. Quem treina uma rede marca `W.treinou`, para o treino não parecer lentidão.

## Memória e falhas

13. **Trocar de cena libera a GPU:** sempre `W.clear(grupo)`, que descarta geometrias, materiais e texturas.
14. **Página 2D aberta = 3D parado.** Não se desenha o que ninguém vê.
15. **Sem WebGL, ou com o contexto perdido, o site avisa e continua útil.** As páginas 2D não dependem dele.

## Conferir

```bash
node tests/visual.js --so <cena>                              # computador
node tests/visual.js --so <cena> --tamanho grande
node tests/visual.js --so <cena> --tela 390x844 --celular
```

O teste acusa sobreposição, corte, rótulo fora da tela, coordenada inválida e fórmula com erro. **Olhe também as imagens:** ele não sabe se a cena está vazia, torta ou pequena demais.

## De onde vieram

Regras 13 a 15 seguem as boas práticas de [three-best-practices](https://github.com/emalorenzo/three-agent-skills) e [threejs-skills](https://github.com/cloudai-x/threejs-skills). As de enquadramento, rótulos e conferência nasceram dos erros encontrados neste site.
