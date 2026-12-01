# Past Forever (Español)

[English](../../README.md) · [Tiếng Việt](README.vi.md) · **Español** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português (Brasil)](README.pt-BR.md) · [한국어](README.ko.md)

> Esta traducción corta se hizo con ayuda de IA. Si algo no suena bien, abre un issue o un pull request. La versión en inglés es la completa y la más reciente.

**Escribe un bucle que nunca termina. Obtén su respuesta de todos modos, exacta.** Este bucle no para nunca, y el programa sigue después de él:

```
x = 5
forever: x = x × x
show x
```

```
…918212890625
```

5, 25, 625, 390625… al cuadrado para siempre, y los dígitos de la derecha se congelan. **Compruébalo en cualquier calculadora:**
`90625 × 90625 = 8212890625`, que vuelve a terminar en `90625`. Pasa lo mismo con cada dígito que guardes: es su propio cuadrado.
Los números cuyos dígitos siguen para siempre hacia la izquierda son matemática antigua, los números 10-ádicos (Hensel, 1897).
Past Forever te deja escribir bucles con ellos.

## Pruébalo en 10 segundos

Node 18 o más nuevo, sin dependencias:

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node cli.js examples/graham.txt     # …262464195387, the end of Graham's number
```

O abre el [playground](https://connabyss.github.io/past-forever/) en el navegador.

## Tres respuestas honestas

Cada valor que sale de un bucle infinito es una de tres cosas: **un número, con prueba**; **`never settles` (nunca se
estabiliza), con prueba**; o **`can't see the end` (no ve el final)**. No resuelve cualquier programa infinito que puedas
escribir, y te avisa cuando no puede.

`proved` quiere decir probado por las reglas escritas a mano del propio motor, listadas en
[HOW_IT_KNOWS.md](../../HOW_IT_KNOWS.md). Ningún matemático las ha revisado y ningún asistente de pruebas las ha comprobado.

## De dónde salió

connabyss le pidió a Claude (una IA) un lenguaje nuevo y raro que naciera de jugar con números. Una idea de ese juego fue
un bucle que termina después de para siempre, y connabyss la eligió. El lenguaje se hizo en un día con Claude Code.

## Más información

Un [recorrido por el lenguaje](../../GUIDE.md), los [bucles mentirosos](../../liars/README.md) y todo lo demás en el
[README en inglés](../../README.md).
