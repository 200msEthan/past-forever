# Past Forever (한국어)

[English](../../README.md) · [Tiếng Việt](README.vi.md) · [Español](README.es.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português (Brasil)](README.pt-BR.md) · **한국어**

> 이 짧은 번역은 AI의 도움을 받아 만들었습니다. 어색한 부분이 있으면 issue나 pull request를 열어 주세요. 가장 자세하고 최신인 것은 영어판입니다.

**끝나지 않는 반복문을 쓰고, 그래도 그 답을 정확하게 얻으세요.** 이 반복문은 절대 멈추지 않지만, 프로그램은 그 너머로 계속 실행됩니다.

```
x = 5
forever: x = x × x
show x
```

```
…918212890625
```

5, 25, 625, 390625… 영원히 제곱하면 오른쪽 자릿수들이 굳어 갑니다. **아무 계산기로나 확인해 보세요:**
`90625 × 90625 = 8212890625`, 다시 `90625`로 끝납니다. 몇 자리를 남겨도 마찬가지입니다. 이 수는 자기 자신의 제곱입니다.
자릿수가 왼쪽으로 영원히 이어지는 수는 오래된 수학으로, 10-adic 수(Hensel, 1897)라고 부릅니다. Past Forever로 그 수로 반복문을 쓸 수 있습니다.

## 10초 만에 해 보기

Node 18 이상, 의존성 없음:

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node cli.js examples/graham.txt     # …262464195387, the end of Graham's number
```

또는 브라우저에서 [playground](https://connabyss.github.io/past-forever/)를 여세요.

## 정직한 세 가지 답

무한 반복문에서 나오는 값은 셋 중 하나입니다: **증명이 있는 수**, **증명이 있는 `never settles`(절대 안정되지 않음)**,
또는 **`can't see the end`(끝이 보이지 않음)**. 쓸 수 있는 모든 무한 프로그램을 푸는 것은 아니며, 못 풀 때는 그렇다고 말합니다.

`proved`는 엔진 자신의 손으로 쓴 규칙으로 증명했다는 뜻이고, 그 규칙은 [HOW_IT_KNOWS.md](../../HOW_IT_KNOWS.md)에 있습니다.
아직 수학자가 검토하거나 증명 보조기가 확인한 적은 없습니다.

## 어디서 왔나

connabyss가 Claude(AI)에게 숫자를 가지고 놀다가 자라난 이상한 새 언어를 부탁했습니다. 그 놀이에서 나온 아이디어 중 하나가
"영원 너머에서 끝나는 반복문"이었고, connabyss가 그것을 골랐습니다. 언어는 Claude Code로 하루 만에 만들어졌습니다.

## 더 알아보기

[언어 둘러보기](../../GUIDE.md), [거짓말하는 반복문](../../liars/README.md), 나머지는 [영어 README](../../README.md)에 있습니다.
