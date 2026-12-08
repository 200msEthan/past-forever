# Past Forever conformance programs

Each program below comes with exactly what it must print. Any engine that calls itself Past Forever must print the
same. The reference engine ([forever.js](forever.js), run through [cli.js](cli.js)) runs every one of them on every
build, in [tests/conformance.js](tests/conformance.js). The rules they pin are in [SPEC.md](SPEC.md), and the
grammar is in [grammar.ebnf](grammar.ebnf).

How a case is checked:

- The `pf` block is fed to `node cli.js -` on standard input, with the words in the `args` block after it, if
  there is one. Only `--why`, `--json` and `--set` may go there, so a case can't write files.
- What it prints on standard output must match the `output` block exactly (no `output` block means it prints
  nothing).
- A case with an `error` block must exit with code 1 and print exactly that line on standard error. One without
  must exit with code 0 and print nothing there.
- The `why` lines are part of the language too: they say which rule an answer came from, so they are pinned word
  for word.

## P01. Arithmetic and its order

Spec: §3. `×` before `+`; `^` reads right to left and binds tighter than a leading minus.

```pf
show 2 + 3 × 4
show (2 + 3) × 4
show 2 ^ 3 ^ 2
show -2 ^ 2
show (-2) ^ 2
```

```output
14
20
512
…999999999996  (this is -4)
4
```

## P02. Plain-keyboard spellings

Spec: §1. `*` is `×`, `-` is `−`, `<=` is `≤`, `>=` is `≥`, `!=` is `≠`, and `==` is `=`.

```pf
show 2 * 3 - 1
show 3 <= 3
show 3 == 3
show 1 != 2
show 3 ≥ 4
show 2 ≠ 2
```

```output
5
yes
yes
yes
no
no
```

## P03. Minus numbers run off to the left

Spec: §2, §6. A minus whole number is shown by its last 12 digits and named.

```pf
show 7 − 10
show 0 − 1 + 1
```

```output
…999999999997  (this is -3)
0
```

## P04. Fractions with no 2 or 5 underneath

Spec: §2, §3.

```pf
show 1 / 3
show 21 / 7
show 10 / 5
show 3 ^ -2
```

```output
…666666666667  (this is 1/3)
3
2
…888888888889  (this is 1/9)
```

## P05. mod

Spec: §3. The remainder is never minus.

```pf
show 17 mod 5
show -17 mod 5
```

```output
2
3
```

## P06. Several statements on one line

Spec: §1. A statement ends where the next one can start; `;` is a blank.

```pf
x = 1 y = 2 ; z = x + y
show z
```

```output
3
```

## P07. Comments

Spec: §1. `#` and `--` both start a comment, so `5 --3` is just 5.

```pf
# a whole-line comment
show 5   # a comment after a statement
show 5 --3
show 5 - -3
```

```output
5
5
8
```

## P08. Tests give yes or no

Spec: §4. `ends in` reads the digits as written, so `ends in 02` checks two digits.

```pf
show yes and no
show yes or no
show not yes
show 12 ends in 2
show 12 ends in 02
show 12 is even
show 121 is a palindrome
show 2 > 3
```

```output
no
yes
no
yes
no
yes
yes
no
```

## P09. Built-in functions

Spec: §3.

```pf
show backwards(1230)
show digitsum(999)
show length(12345)
show palindrome(1221)
```

```output
321
27
5
yes
```

## P10. Asking for more digits

Spec: §6. An ordinary whole number is always shown in full.

```pf
show 4 digits of 1 / 7
show 3 digits of 12345
```

```output
…7143  (this is 1/7)
12345
```

## P11. A whole number too big to write out

Spec: §3, §6.

```pf
show 2 ^ 10000
```

```output
…792596709376  (the end of a whole number with about 3,011 digits)
```

## P12. A number that is its own square

Spec: §5.

```pf
x = 5
forever: x = x × x
show x
show x × x = x
why x
```

```output
…918212890625
yes  (proved)
x: from step 0 on its last digit stays 5, and from there every step locks at least one more digit for good (near a number ending in 5, the rule x = x × x shrinks any difference by a factor of ten). It is not a fraction. It is the one endless number ending in 5 that the rule leaves alone
```

## P13. Never settles, with proof

Spec: §5.

```pf
x = 6
forever: x = x × x
show x
why x
```

```output
never settles
x: the last 2 digits of x go round 36, 96, 16, 56 every 4 steps and never stop. Looking deeper, the last 1, 2, 3… digits take 1, 4, 20, 100, 500, 2500, 12500 steps to come round
```

## P14. A ring of last digits

Spec: §5.

```pf
x = 0
forever: x = 2 × x + 1
show x
```

```output
never settles
```

## P15. Can't see the end

Spec: §5. 196, reversed and added forever: nobody knows.

```pf
x = 196
forever: x = x + backwards(x)
show x
```

```output
can't see the end
```

## P16. An endless sum

Spec: §5. 1 + 10 + 100 + … settles on −1/9.

```pf
s = 0  p = 1
forever: s = s + p   p = p × 10
show s
```

```output
…111111111111  (this is -1/9)
```

## P17. Newton's loop for 1/3

Spec: §5.

```pf
x = 7
forever: x = x × (2 − 3 × x)
show x
show x × 3
```

```output
…666666666667  (this is 1/3)
1
```

## P18. 9 + 90 + 900 + … is −1

Spec: §5.

```pf
x = 0   step = 9
forever: x = x + step   step = step × 10
show x
show x + 1
```

```output
…999999999999  (this is -1)
0
```

## P19. A tower of 3s

Spec: §3, §5. The last digits of Graham's number.

```pf
x = 3
forever: x = 3 ^ x
show 20 digits of x
show 3 ^ x = x
```

```output
…04575627262464195387
yes  (proved)
```

## P20. Two endless numbers that add to 1 and multiply to 0

Spec: §2, §5.

```pf
x = 5
forever: x = x × x
y = 6
forever: y = y ^ 5
show x + y
show x × y
```

```output
1
0
```

## P21. A proved ring

Spec: §5.

```pf
x = 0
forever: x = x × x + 1
show x
why x
```

```output
never settles
x: the last digit of x goes round 0, 1, 2, 5, 6, 7 every 6 steps and never stops. Looking deeper, the last 1 to 40 digits all come round every 6 steps too. And that is proved: the slopes of the step at 0, 1, 2, 5, 6, 7 multiply to a number ending in 0, so every 6 steps pin at least one more digit for good, and x is going round a ring of 6 endless numbers forever
```

## P22. Equality of endless numbers

Spec: §4. Different at some digit: `no (proved)`.

```pf
x = 5
forever: x = x × x
show 1 / 3 = x
show x = x
```

```output
no  (proved)
yes  (proved)
```

## P23. Counting past forever

Spec: §2, §5. Counts follow the rules of Cantor's ordinals: `2 × forever` is `forever`.

```pf
count n = 0
forever: n = n + 1
show n
show n + 1
show n + n
show n × 2
show 2 × n
show n × n
```

```output
forever
forever + 1
forever × 2
forever × 2
forever
forever × forever
```

## P24. repeat

Spec: §5.

```pf
n = 0
repeat 10: n = n + 3
show n
```

```output
30
```

## P25. if and else, on one line or pushed in

Spec: §1, §5.

```pf
x = 7
if x > 5: show 1
else: show 2
if x is even:
    show 3
else:
    show 4
```

```output
1
4
```

## P26. A flag that only turns one way

Spec: §5.

```pf
lamp = no  n = 0
forever: n = n + 1   if n = 30: lamp = yes
show lamp
```

```output
yes  (found at step 30)
```

## P27. show inside a forever loop

Spec: §5. It prints the first steps only.

```pf
x = 1
forever:
    x = 3 × x
    show x
```

```output
3
9
27
81
… and so on, forever
```

## P28. No square ends in 7

Spec: §5. A search over every whole number, answered with proof.

```pf
found = no   n = 0
forever: n = n + 1   if n × n ends in 7: found = yes
show found
```

```output
no  (proved)
```

## P29. hunt

Spec: §5.

```pf
hunt c from 0 to 9:
    x = 0
    forever: x = x × x + c
    show x
```

```output
hunt c from 0 to 9: tried 10 numbers, 5 kinds of answer
  settles     1   0
  ring of 6   1   1
  goes wild   4   2, 3, 7, 8
  ring of 2   3   4, 5, 9
  ring of 3   1   6
```

## P30. input with a stand-in

Spec: §5.

```pf
input fans = 3
show fans × 2
why fans
```

```output
6
fans: nothing came in for fans, so it used the stand-in written in the program
```

## P31. input given from outside

Spec: §5. Run with `--set runs=12 --set moved=4 --set idle=0`.

```pf
input runs = 12
input moved = 0
input idle = 3
retire = runs > 0 and moved = 0 and idle > 2
show retire
why retire
```

```args
--set runs=12 --set moved=4 --set idle=0
```

```output
no
retire: moved (4) is not 0
```

## P32. sing

Spec: §5. One note per digit; an endless number gets its last 60.

```pf
sing 1234
sing 1 / 7
```

```output
♪ 1234
♪ …857142857142857142857142857142857142857142857142857142857143
```

## P33. Error: dividing by a number with a 2 in it

Spec: §3, §8. What was shown before the error stays shown.

```pf
show 1
show 1 / 2
```

```output
1
```

```error
stopped: 2 does not go into 1. Here you can divide by anything except what has a 2 or a 5 left over underneath
```

## P34. Error: a decimal point

Spec: §1, §8.

```pf
show 0.5
```

```error
stopped: line 1: there are no decimal points here. Numbers grow to the left, not the right, so 0.1 would be 1 ÷ 10, and nothing here can be divided by 10 (it has a 2 and a 5 in it). Try 1 / 3 or 1 / 7 instead
```

## P35. Error: a mark it doesn't know

Spec: §1, §8.

```pf
show 3 % 2
```

```error
stopped: line 1: % isn't a mark here. Write  3 mod 2
```

## P36. Error: a name with no value yet

Spec: §5, §8.

```pf
show y
```

```error
stopped: line 1: y has no value yet
```

## P37. Error: an if that can't see its answer

Spec: §5, §8.

```pf
x = 196
forever: x = x + backwards(x)
if x is even: show 1
```

```error
stopped: an if needed a yes or a no, but got something I can't see the end of
```

## P38. Error: endless numbers have no bigger or smaller

Spec: §4, §8.

```pf
x = 5
forever: x = x × x
show x < 3
```

```error
stopped: endless numbers have no bigger or smaller, only the same or different
```

## P39. Error: no step just before forever

Spec: §2, §8.

```pf
count n = 0
forever: n = n + 1
show n - 1
```

```error
stopped: there is no step just before forever, so that cannot be taken away
```

## P40. Error: yes and no are not numbers

Spec: §3, §8.

```pf
show yes + 1
```

```error
stopped: yes and no are not numbers
```

## P41. Error: a line pushed in too far

Spec: §1, §8.

```pf
x = 1
    show x
```

```error
stopped: line 2: this line is pushed in too far
```

## P42. Error: forever − forever has no one answer

Spec: §3, §8. Any whole number plus forever is forever.

```pf
count n = 0
forever: n = n + 1
show n − n
```

```error
stopped: a count past forever cannot be taken away: any whole number plus forever is forever, so there is no one answer
```

## P43. Error: a count can't go below 0

Spec: §3, §8.

```pf
count n = 3
show n − 5
```

```error
stopped: a count cannot go below 0: 3 − 5
```
