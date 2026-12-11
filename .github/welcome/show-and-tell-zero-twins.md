Past Forever runs loops that never end and gives you their answer anyway, exactly. Two of them:

```
x = 5                     y = 6
forever: x = x × x        forever: y = y ^ 5
show x                    show y
```

settle to `…918212890625` and `…081787109376`. Then `show x × y` prints `0`, and `show x + y` prints `1`.

You can check it by hand on the last 4 digits: `0625 × 9376 = 5860000` (four zeros) and `0625 + 9376 = 10001`. Take 8 digits and you get 8 zeros. These are the 10-adic numbers (Hensel, 1897), where digits run on forever to the left, and in them 0 has two non-zero factors.

**Rerun it yourself (Node 18+, no install):**

```
git clone https://github.com/connabyss/past-forever && cd past-forever
node cli.js examples/zero_twins.txt
```

Or check it with your own code: in Python, `pow(5, 2**40, 10**12)` and `pow(6, 5**40, 10**12)` give the last 12 digits.

The first open case, #37, is the list of record liars in `liars/records.txt`: loops of `x = x × x + c` that look settled for many digits and then go wild. The claim is that each c stays calm for exactly the number of digits listed. `python3 liars/check.py 40` checks the first 34 in seconds. A second person running it, or finding one that's wrong, is what the case needs. How cases work: [CASES.md](https://github.com/connabyss/past-forever/blob/main/CASES.md).

If you can find a loop where it says `proved` and is wrong, that goes in the corrections list in [HALL_OF_FAME.md](https://github.com/connabyss/past-forever/blob/main/HALL_OF_FAME.md#breakers). Questions about how it knows are welcome too: every rule is in [HOW_IT_KNOWS.md](https://github.com/connabyss/past-forever/blob/main/HOW_IT_KNOWS.md).

**Cases so far:** {{cases_tally}}
