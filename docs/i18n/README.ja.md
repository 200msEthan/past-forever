# Past Forever（日本語）

[English](../../README.md) · [Tiếng Việt](README.vi.md) · [Español](README.es.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português (Brasil)](README.pt-BR.md) · [한국어](README.ko.md)

> この短い翻訳は AI の助けを借りて作りました。おかしなところがあれば、issue か pull request で教えてください。いちばん詳しく新しいのは英語版です。

**終わらないループを書いて、それでも答えを正確に手に入れる。** このループは決して止まりませんが、プログラムはその先へ進みます。

```
x = 5
forever: x = x × x
show x
```

```
…918212890625
```

5、25、625、390625……と永遠に 2 乗すると、右側の桁が固まっていきます。**どの電卓でも確かめられます：**
`90625 × 90625 = 8212890625` は、また `90625` で終わります。何桁残しても同じで、これは自分自身の 2 乗です。
桁が左へ永遠に続く数は昔からある数学で、10-adic 数（Hensel、1897 年）と呼ばれます。Past Forever ではそれでループを書けます。

## 10 秒で試す

Node 18 以上、依存なし：

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node cli.js examples/graham.txt     # …262464195387, the end of Graham's number
```

または、ブラウザーで [playground](https://connabyss.github.io/past-forever/) を開いてください。

## 正直な 3 つの答え

無限ループから出てくる値は、次の 3 つのどれかです：**証明つきの数**、**証明つきの `never settles`（決して落ち着かない）**、
そして **`can't see the end`（終わりが見えない）**。書けるすべての無限プログラムを解けるわけではなく、解けないときはそう言います。

`proved` は、エンジン自身の手書きのルールによる証明という意味で、ルールは [HOW_IT_KNOWS.md](../../HOW_IT_KNOWS.md) にあります。
数学者のレビューも、証明支援系による検査もまだ受けていません。

## 生まれたきっかけ

connabyss は Claude（AI）に、数で遊ぶうちに育つ不思議な新しい言語を頼みました。その遊びから出たアイデアの一つが
「永遠の先で終わるループ」で、connabyss がそれを選びました。言語は Claude Code で 1 日で作られました。

## もっと知る

[言語ツアー](../../GUIDE.md)、[うそつきループ](../../liars/README.md)、そのほかは [英語の README](../../README.md) にあります。
