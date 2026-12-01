# Past Forever（简体中文）

[English](../../README.md) · [Tiếng Việt](README.vi.md) · [Español](README.es.md) · **简体中文** · [日本語](README.ja.md) · [Português (Brasil)](README.pt-BR.md) · [한국어](README.ko.md)

> 这份简短的翻译借助 AI 完成。如果有不准确的地方，欢迎提 issue 或 pull request。英文版是最完整、最新的版本。

**写一个永远不会结束的循环，照样精确地得到它的答案。** 下面这个循环永不停止，而程序会越过它继续运行：

```
x = 5
forever: x = x × x
show x
```

```
…918212890625
```

5、25、625、390625……一直平方下去，右边的数字就冻结了。**用任何计算器检查：**
`90625 × 90625 = 8212890625`，结尾又是 `90625`。多保留几位也一样：它就是自己的平方。
向左无限延伸的数是古老的数学，10-adic 数（Hensel，1897）。Past Forever 让你用它们写循环。

## 10 秒试试

需要 Node 18 或更高版本，没有任何依赖：

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node cli.js examples/graham.txt     # …262464195387, the end of Graham's number
```

或者直接在浏览器里打开 [playground](https://connabyss.github.io/past-forever/)。

## 三种诚实的回答

每个从无限循环里出来的值只会是三种之一：**一个有证明的数**、**有证明的 `never settles`（永不稳定）**，
或者 **`can't see the end`（看不到尽头）**。它解决不了你能写出的所有无限程序，做不到时它会直接告诉你。

`proved` 指的是由引擎自己手写的规则证明，规则都列在 [HOW_IT_KNOWS.md](../../HOW_IT_KNOWS.md)。
还没有数学家审查过这些规则，也没有证明助手检查过。

## 它从哪里来

connabyss 请 Claude（一个 AI）做一门从玩数字中长出来的奇怪新语言。其中一个点子是"一个在永远之后才结束的循环"，
connabyss 选了它。这门语言用 Claude Code 在一天内做成。

## 了解更多

[语言导览](../../GUIDE.md)、[会说谎的循环](../../liars/README.md)，以及 [英文 README](../../README.md) 里的其余内容。
