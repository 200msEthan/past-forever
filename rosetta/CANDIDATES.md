# Rosetta Code candidates

Pulled 2026-12-09: 1,792 tasks (1,363 tasks + 429 drafts). Ranked by `score.py` with `keywords.json`, then each top
task read by a person. **Verified** means the solution is in `solutions/` (Past Forever) or
[trawl/rosetta/solutions](https://github.com/connabyss/trawl/tree/main/rosetta/solutions) (Trawl), and its output
matches an independent plain-Python answer exactly. A star marks a draft task; – means outside the top 60, found by reading titles.

## Past Forever

Already on the wiki: Steady squares* (41).

| task | score | verdict |
|---|---|---|
| Modular exponentiation | 26 | **verified**: "mod 10^40" is just the last 40 digits, with a 70-digit power on top |
| Show the (decimal) value of a number of 1s appended with a 3, then squared* | – | **verified**, plus 1s added forever: exactly 17/9, square 289/81 |
| Exponentiation order | – | **verified** (`^` reads right to left; the last lines show which reading) |
| Zero to the zero power | – | **verified** |
| P-Adic square roots, P-Adic numbers, basic | 22, 17 | skip: need a prime base, Past Forever is base 10 |
| Prime conspiracy, Repunit primes, Circular primes, Palindromic gapful numbers | 20, 19, 16, 18 | skip: need primes or lists, which Past Forever doesn't have |
| Iterated digits squaring | 14 | skip: 100 million numbers, too slow for `repeat`, and not about digits on the right |
| Integer overflow | 7 | maybe: Past Forever never overflows, and a minus number shows as its 10-adic digits (…997852516352 is -2147483648). The task is written for fixed-size integers |
| Infinity | – | skip: the task asks for floating-point infinity; `forever` is an ordinal, not a float |
| Arbitrary-precision integers (included) | 6 | skip: needs the first 20 digits too, and Past Forever only knows digits on the right |
| Loops/Infinite | 7 | skip: needs text output ("SPAM") |

Past Forever is narrow on purpose (no strings, lists or primes), so most of the ranked list is noise for it. The
four above are the ones where it says something no other entry on the page says.

## Trawl

| task | score | verdict |
|---|---|---|
| Aliquot sequence classifications | 89 | **verified**: `echo` finds each loop's length, so no list of terms |
| Abundant, deficient and perfect number classifications | 85 | **verified** (`sweep` counts each class) |
| Juggler sequence | 76 | **verified**, 20-39 plus 113, 173, 193, 2183, 11229 |
| Harshad or Niven series | 72 | **verified** |
| Totient function | 66 | **verified** |
| Narcissistic decimal number | 62 | **verified** (`trawl fast`) |
| Möbius function | 59 | **verified** |
| Hailstone sequence | 58 | **verified** (`trawl fast` for the 100,000 search) |
| Emirp primes | 56 | **verified**, all three parts |
| Amicable pairs | 54 | **verified** |
| Recaman's sequence | 53 | **verified**, with the optional 0..1000 part |
| Happy numbers | 49 | **verified** |
| Twin primes | 49 | **verified**, up to 10 million |
| Pernicious numbers | 48 | **verified** (`2 digsum` is the bit count) |
| Van Eck sequence | 48 | **verified** |
| Kaprekar numbers | | **verified**, with the count below 1,000,000 |
| N-queens problem | | **verified**: `wave` / `want` backtracking, built in |
| Perfect numbers | | **verified** |
| Sum digits of an integer | | **verified** (`digsum` is built in, any base) |
| Digital root | | **verified** |
| Achilles numbers | 95 | next: needs the powerful-number test and totient; good fit |
| Zumkeller numbers | 81 | next: a partition search, a good job for `wave` |
| Brazilian numbers | 68 | next |
| Erdős–Woods numbers | 68 | maybe: heavy search |
| Happy primes* | 66 | next |
| Abundant odd numbers | 64 | next |
| Chowla numbers | 64 | next |
| Factors of an integer, Proper divisors | 62, 55 | next |
| Smith numbers | 60 | next |
| Pell numbers, Fibonacci sequence, Fibonacci n-step number sequences | 58, 53, 61 | next |
| Factorial primes, Sequence of primorial primes | 56, 56 | next |
| Sieve of Eratosthenes | 56 | next: the seabed is the sieve |
| Untouchable numbers, Home primes, Lucky and even lucky numbers | 54 | later |
| Perfect totient numbers, Giuga numbers, Weird numbers | 52, 50, 51 | later |
| Mertens function | 50 | next (`mobius` is in the library) |
| Self-describing numbers, Look-and-say sequence | | later: digit work Trawl does well |
| Partition an integer x into n primes | 62 | later: `wave` search |
