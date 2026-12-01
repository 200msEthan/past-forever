# Past Forever (Português do Brasil)

[English](../../README.md) · [Tiếng Việt](README.vi.md) · [Español](README.es.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português (Brasil)** · [한국어](README.ko.md)

> Esta tradução curta foi feita com ajuda de IA. Se algo soar estranho, abra uma issue ou um pull request. A versão em inglês é a completa e a mais recente.

**Escreva um laço que nunca termina. Receba a resposta dele mesmo assim, exata.** Este laço nunca para, e o programa continua depois dele:

```
x = 5
forever: x = x × x
show x
```

```
…918212890625
```

5, 25, 625, 390625… elevando ao quadrado para sempre, e os dígitos da direita congelam. **Confira em qualquer calculadora:**
`90625 × 90625 = 8212890625`, que termina em `90625` de novo. Acontece o mesmo com cada dígito que você guardar: é o seu próprio quadrado.
Números cujos dígitos seguem para sempre à esquerda são matemática antiga, os números 10-ádicos (Hensel, 1897).
O Past Forever deixa você escrever laços com eles.

## Experimente em 10 segundos

Node 18 ou mais novo, sem dependências:

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node cli.js examples/graham.txt     # …262464195387, the end of Graham's number
```

Ou abra o [playground](https://connabyss.github.io/past-forever/) no navegador.

## Três respostas honestas

Todo valor que sai de um laço infinito é uma de três coisas: **um número, com prova**; **`never settles` (nunca se
estabiliza), com prova**; ou **`can't see the end` (não dá para ver o fim)**. Ele não resolve qualquer programa infinito que
você escrever, e avisa quando não consegue.

`proved` quer dizer provado pelas regras escritas à mão do próprio motor, listadas em
[HOW_IT_KNOWS.md](../../HOW_IT_KNOWS.md). Nenhum matemático as revisou e nenhum assistente de provas as conferiu.

## De onde veio

connabyss pediu ao Claude (uma IA) uma linguagem nova e estranha que nascesse de brincar com números. Uma ideia dessa
brincadeira foi um laço que termina depois do para sempre, e connabyss a escolheu. A linguagem foi feita em um dia com o Claude Code.

## Saiba mais

Um [tour pela linguagem](../../GUIDE.md), os [laços mentirosos](../../liars/README.md) e todo o resto no
[README em inglês](../../README.md).
