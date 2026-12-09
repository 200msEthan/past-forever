"""The Siege's second opinion: runs a one-number Past Forever loop again, in plain Python, without the engine.

Usage: python3 siege/check.py program.txt   ->  prints one JSON object

It shares no code with forever.js. It reads a small part of the language, enough for most dares:

    x = 7                        (a start: whole numbers, fractions, + − × / ^ and brackets)
    forever: x = 7 ^ x + 1       (one rule for the same one name)
    show x                       (or: show 30 digits of x)

Anything else (two names, if, hunt, input...) gets "unsupported": the engine's answer then stands unchecked.

How it checks: it runs the rule on the last K digits only (K = the digits shown + 30), for 2000 steps.

- NEVER SETTLES is a proof. Once the steps are "pure" (see below), the last k digits of the next value depend only on
  the last k digits of this one. So the moment the last k digits come back to a value they had before, they go round
  that same ring forever. If the ring holds two different values, the loop never settles (the ring lemma, the same
  textbook fact tests/certify.py uses).
- SETTLES is only a check, not a proof: the shown digits didn't move for the last half of the run. Two exceptions
  are proofs: a tower x = a ^ x + c (whole a >= 2, c >= 0, whole start), by Carmichael's lambda (see tower_proof), and
  x = c / x + d when 10 divides c and d and the start have no 2 or 5 in them: each step fixes one more digit
  (see flip_proof).

Pure steps: + − × are fine on the last digits alone. So is / by a number with no 2 or 5 in it. a ^ b is too, once b is
at least K (or a has no 2 or 5 in it): then a ^ b's last K digits only depend on b's last K digits, because
lambda(10^K) divides 10^K. A step that takes a ^ b with a small b and an a that shares a 2 or 5 with 10 is done exactly,
and it isn't used for a proof.
"""
import json
import os
import re
import sys
import time
from fractions import Fraction

STEPS = 2000
SMALL = 10 ** 400  # values bigger than this stop being kept exactly
TIME_LIMIT = float(os.environ.get("SIEGE_TIME_LIMIT", "20"))  # seconds; the tests shrink it


class Unsupported(Exception):
    pass


class V:
    """A value: its exact size while it stays small (a Fraction), and always its last K digits (an int mod M).
    big: once exact is gone, whether we still know it is a whole number bigger than SMALL (so far bigger than K).
    Only big values may be used as a power's top without their exact size."""

    __slots__ = ("exact", "res", "big")

    def __init__(self, exact, res, big=False):
        self.exact = exact
        self.res = res
        self.big = big


def whole_at_least(v, n):
    """True when v is known to be a whole number >= n (big counts, since big means bigger than SMALL)."""
    return v.big or (v.exact is not None and v.exact.denominator == 1 and v.exact >= n)


def kept(ex):
    """An exact result: (exact, big). Too big to keep: drop it, and remember if it was a whole number above SMALL."""
    if abs(ex.numerator) > SMALL or ex.denominator > SMALL:
        return None, ex.denominator == 1 and ex > SMALL
    return ex, False


def tokens(s):
    s = s.replace("×", "*").replace("−", "-").replace("÷", "/")
    out = []
    i = 0
    while i < len(s):
        c = s[i]
        if c.isspace():
            i += 1
        elif c.isdigit():
            j = i
            while j < len(s) and s[j].isdigit():
                j += 1
            out.append(("num", int(s[i:j])))
            i = j
        elif c.isalpha() or c == "_":
            j = i
            while j < len(s) and (s[j].isalnum() or s[j] == "_"):
                j += 1
            out.append(("name", s[i:j]))
            i = j
        elif c in "+-*/^()":
            out.append(("op", c))
            i += 1
        else:
            raise Unsupported("the checker doesn't read %r" % c)
    return out


def parse(s, var):
    """Expression -> tree of tuples. ^ binds tightest (right to left), then unary minus, then × /, then + −."""
    toks = tokens(s)
    pos = [0]

    def peek():
        return toks[pos[0]] if pos[0] < len(toks) else (None, None)

    def take():
        t = peek()
        pos[0] += 1
        return t

    def atom():
        kind, val = take()
        if kind == "num":
            return ("num", val)
        if kind == "name":
            if val != var:
                raise Unsupported("the checker only reads loops with one name (%s), not %s" % (var, val))
            return ("var",)
        if (kind, val) == ("op", "("):
            e = expr()
            if take() != ("op", ")"):
                raise Unsupported("a bracket isn't closed")
            return e
        raise Unsupported("the checker can't read this expression")

    def power():
        base = atom()
        if peek() == ("op", "^"):
            take()
            return ("^", base, unary())
        return base

    def unary():
        if peek() == ("op", "-"):
            take()
            return ("neg", unary())
        return power()

    def term():
        e = unary()
        while peek() in (("op", "*"), ("op", "/")):
            op = take()[1]
            e = (op, e, unary())
        return e

    def expr():
        e = term()
        while peek() in (("op", "+"), ("op", "-")):
            op = take()[1]
            e = (op, e, term())
        return e

    tree = expr()
    if pos[0] != len(toks):
        raise Unsupported("the checker can't read the end of %r" % s)
    return tree


def unit(n):
    return n % 2 != 0 and n % 5 != 0


class Machine:
    def __init__(self, K):
        self.K = K
        self.M = 10 ** K
        self.pure = True  # every ^ in this step was safe to do on the last K digits alone

    def frac(self, f):
        if not unit(f.denominator):
            raise Unsupported("a fraction with 2 or 5 underneath isn't an endless whole number")
        return f.numerator * pow(f.denominator, -1, self.M) % self.M

    def ev(self, t, x):
        M = self.M
        k = t[0]
        if k == "num":
            return V(Fraction(t[1]), t[1] % M)
        if k == "var":
            return x
        if k == "neg":
            a = self.ev(t[1], x)
            return V(-a.exact if a.exact is not None else None, -a.res % M)
        a = self.ev(t[1], x)
        b = self.ev(t[2], x)
        both = a.exact is not None and b.exact is not None
        if k in "+-*":
            res = (a.res + b.res if k == "+" else a.res - b.res if k == "-" else a.res * b.res) % M
            if both:
                ex, big = kept(a.exact + b.exact if k == "+" else a.exact - b.exact if k == "-" else a.exact * b.exact)
                return V(ex, res, big)
            # sizes are gone: only a sum or product of big and non-negative (or >= 1) whole numbers stays known big
            low = 0 if k == "+" else 1
            big = k != "-" and (a.big or b.big) and whole_at_least(a, low) and whole_at_least(b, low)
            return V(None, res, big)
        if k == "/":
            if not unit(b.res):
                if both and b.exact != 0:
                    # exact, but dividing by 2 or 5 means the last digits alone don't decide the next value
                    self.pure = False
                    ex = a.exact / b.exact
                    return V(ex, self.frac(ex))
                raise Unsupported("dividing by a number with a 2 or 5 in it")
            ex = big = None
            if both:
                ex, big = kept(a.exact / b.exact)
            return V(ex, a.res * pow(b.res, -1, M) % M, bool(big))
        if k == "^":
            if b.exact is not None:
                if b.exact.denominator != 1 or b.exact < 0:
                    raise Unsupported("the checker only takes whole, non-negative powers")
                e = b.exact.numerator
                if e < self.K and not unit(a.res) and has_name(t[2]):
                    self.pure = False  # a power that moves with the name, still small: not a function of the last digits
                if a.exact is not None and e <= 4000:
                    size = max(abs(a.exact.numerator), a.exact.denominator, 2).bit_length() * e
                    if size < SMALL.bit_length():
                        return V(a.exact ** e, pow(a.res, e, M))
                # too big to keep: still known big when a whole number >= 2 goes up to a power >= 1
                return V(None, pow(a.res, e, M), e >= 1 and whole_at_least(a, 2))
            if not b.big:
                raise Unsupported("a power whose top the checker can't size")
            # b is a whole number bigger than SMALL, far bigger than K: only its last K digits matter, because
            # lambda(10^K) divides 10^K (and a 2 or 5 in a is used up K times over)
            return V(None, pow(a.res, b.res + M, M), whole_at_least(a, 2))
        raise Unsupported("unknown step")


def read_program(src):
    var = start = rule = None
    digits = 12
    shown = False
    for raw in src.splitlines():
        line = raw.strip()
        if not line:
            continue
        m = re.fullmatch(r"forever:\s*([A-Za-z_]\w*)\s*=\s*(.+)", line)
        if m:
            if rule is not None or m.group(1) != var:
                raise Unsupported("the checker reads one start and one forever rule for the same name")
            if shown:
                raise Unsupported("the checker only reads a show that comes after the forever rule")
            rule = m.group(2)
            continue
        m = re.fullmatch(r"show\s+(?:(\d+)\s+digits\s+of\s+)?([A-Za-z_]\w*)", line)
        if m:
            if m.group(2) != var:
                raise Unsupported("the checker only checks the loop's own name")
            if not shown:
                digits = int(m.group(1)) if m.group(1) else 12
                shown = True
            continue
        if re.fullmatch(r"why\s+[A-Za-z_]\w*", line):
            continue
        m = re.fullmatch(r"([A-Za-z_]\w*)\s*=\s*(.+)", line)
        if m and var is None:
            var, start = m.group(1), m.group(2)
            continue
        raise Unsupported("the checker doesn't read the line %r" % line[:60])
    if var is None or not shown:
        raise Unsupported("the checker needs a start like x = 5 and a show x")
    if not 1 <= digits <= 2000:
        raise Unsupported("the checker shows 1 to 2000 digits")
    return var, start, rule, digits


def check(src):
    t0 = time.time()
    var, start, rule, D = read_program(src)
    K = D + 30
    mach = Machine(K)
    x = mach.ev(parse(start, var), None) if var not in tokens_names(start) else None
    if x is None:
        raise Unsupported("the start can't use the name itself")
    if rule is None:  # no loop: just a number
        return {"says": "settles", "digits": str(x.res % 10 ** D).zfill(D), "exact": exact_text(x),
                "proof": True, "detail": "no loop: the number itself"}
    f = parse(rule, var)
    seq, pure = [x.res], [True]
    tower = tower_form(f, x, mach)  # x = a ^ x + c: settling can be proved, see tower_proof
    flip = flip_form(f)  # x = c / x + d: settling can be proved, see flip_proof
    start_res = x.res
    past = [whole_at_least(x, D)]  # x is a whole number of at least D, at each step
    # a tower's proof needs about D steps past the point where x is big, so deep requests get the steps they need
    steps = max(STEPS, carmichael_chain(D) + 50) if tower else STEPS
    for _ in range(steps):
        mach.pure = True
        x = mach.ev(f, x)
        seq.append(x.res)
        pure.append(mach.pure)
        past.append(whole_at_least(x, D))
        if time.time() - t0 > TIME_LIMIT:
            break
    n = len(seq)
    # NEVER: a ring in the last k digits, from the first run of pure steps on
    first = next((i for i in range(n) if all(pure[i:])), n)
    # a ^ with the name in its power: the last digit of a ^ x needs x's remainder by 4, which one digit can't give
    # (lambda(10) = 4 doesn't divide 10), so the ring lemma only starts at 2 digits (lambda(10^k) divides 10^k from k = 2)
    for k in range(2 if power_of_name(f) else 1, D + 1):
        mk = 10 ** k
        seen = {}
        ring = None
        for i in range(first, n):
            r = seq[i] % mk
            if r in seen:
                j = seen[r]
                if any(seq[t] % mk != r for t in range(j, i)):
                    ring = (j, i - j)
                break
            seen[r] = i
        if ring:
            p = minimal_period([seq[t] % mk for t in range(ring[0], ring[0] + ring[1])])
            return {"says": "never", "proof": True,
                    "detail": ("the last digit goes" if k == 1 else "the last %d digits go" % k) + " round every %d steps, forever" % p}
    if tower:
        proof = tower_proof(seq, past, D)
        if proof:
            return proof
    if flip:
        proof = flip_proof(seq, pure, D, start_res, *flip)
        if proof:
            return proof
    # SETTLES: the shown digits stood still for the last half of the run
    mD = 10 ** D
    last = seq[-1] % mD
    still = 0
    for r in reversed(seq):
        if r % mD != last:
            break
        still += 1
    if still >= STEPS // 2:  # a full half of the 2000 steps, even when the time limit cut the run short
        return {"says": "settles", "digits": str(last).zfill(D), "exact": exact_text(x), "proof": False,
                "detail": "the last %d digits stood still for the last %d of %d steps" % (D, still, n - 1)}
    return {"says": "unknown", "proof": False, "detail": "no ring found and the digits didn't stand still"}


def tower_form(f, x, mach):
    """True for x = a ^ x + c (or a ^ x, or c + a ^ x) with whole a >= 2 and c >= 0, from a whole start >= 0.
    c may be written as any sum without the name in it, like 1 + 2. Then every step is bigger than the one before
    (a ^ x >= x + 1), so x grows past any size."""
    if x.exact is None or x.exact.denominator != 1 or x.exact < 0:
        return False
    c = 0
    if f[0] == "+":
        terms = []

        def walk(t):  # a name-free group like (1 / 3 + 2 / 3) stays whole, so it adds up before the whole-number check
            if t[0] == "+" and has_name(t):
                walk(t[1])
                walk(t[2])
            else:
                terms.append(t)
        walk(f)
        tops = [t for t in terms if has_name(t)]
        if len(tops) != 1:
            return False
        for t in terms:
            if t is not tops[0]:
                v = mach.ev(t, None)
                if v.exact is None or v.exact.denominator != 1:
                    return False
                c += v.exact
        f = tops[0]
    return f[0] == "^" and f[1][0] == "num" and f[1][1] >= 2 and f[2] == ("var",) and c >= 0


def flip_form(f):
    """(c, d) for x = c / x + d (or d + c / x) with whole c and d, else None."""
    if f[0] != "+":
        return None
    a, b = f[1], f[2]
    if a[0] == "num":
        a, b = b, a
    if b[0] == "num" and a[0] == "/" and a[1][0] == "num" and a[2] == ("var",):
        return a[1][1], b[1]
    return None


def flip_proof(seq, pure, D, start, c, d):
    """SETTLES as a proof, for x = c / x + d when 10 divides c, d has no 2 or 5 in it, and the start has none either.
    Then c / x is a multiple of 10, so every step ends in d's last digit and has no 2 or 5 in it, and two steps in a row
    differ by (c / x) - (c / y) = c (y - x) / (x y): c's factor of 10 is gained again each step. So step n and step n+1
    agree on at least their last n digits, and from step D on the last D digits never change."""
    if c % 10 or not unit(d) or not unit(start) or not all(pure):
        return None
    mD = 10 ** D
    if D >= len(seq) or any(seq[t] % mD != seq[D] % mD for t in range(D, len(seq))):
        return None
    return {"says": "settles", "digits": str(seq[D] % mD).zfill(D), "exact": None, "proof": True,
            "detail": "%d / x shrinks the gap between two steps tenfold each time (10 divides %d, and no step has a 2 or 5 in it), "
                      "so from step %d on the last %d digits never change" % (c, c, D, D)}


def carmichael_chain(D):
    """How many times lambda (Carmichael's function) takes 10^D down to 1. Every number on the way is 2^i 5^j:
    lambda(2^i) = 2^(i-2) from i = 3 (1 for i = 1, 2 for i = 2), lambda(5^j) = 4 * 5^(j-1), lambda of a product = the lcm."""
    i, j, n = D, D, 0
    while i or j:
        two = 0 if i <= 1 else 1 if i == 2 else i - 2
        i, j, n = max(two, 2 if j else 0), max(j - 1, 0), n + 1
    return n


def tower_proof(seq, past, D):
    """SETTLES as a proof, for x = a ^ x + c. Once the power's top x is at least D (bigger than any 2 or 5 count in
    m = 10^D or the numbers below), a ^ x's remainder by m only depends on x's remainder by lambda(m). So the last D
    digits of step n+1 depend on x's remainder by lambda(10^D) at step n, that on the remainder by lambda(lambda(10^D))
    at step n-1, and so on down to lambda(...) = 1, which every step shares. After that many steps the last D digits
    can't change again. The digits we computed are exact (only the last digits are used, and that is enough for ^ once
    the top is big), so we read the settled digits straight off."""
    s0 = next((i for i, p in enumerate(past) if p), None)
    if s0 is None:
        return None
    L = carmichael_chain(D)
    settle = s0 + L + 1
    mD = 10 ** D
    if settle >= len(seq) or any(seq[t] % mD != seq[settle] % mD for t in range(settle, len(seq))):
        return None
    return {"says": "settles", "digits": str(seq[settle] % mD).zfill(D), "exact": None, "proof": True,
            "detail": "a tower: x grows forever, and once it is past %d, the last %d digits are fixed after %d more steps "
                      "(Carmichael's lambda takes 10^%d down to 1 in %d steps), so from step %d on they never change"
                      % (D, D, L + 1, D, L, settle)}


def power_of_name(t):
    if t[0] == "^" and has_name(t[2]):
        return True
    return any(power_of_name(c) for c in t[1:] if isinstance(c, tuple))


def has_name(t):
    return t[0] == "var" or any(has_name(c) for c in t[1:] if isinstance(c, tuple))


def tokens_names(s):
    try:
        return {v for k, v in tokens(s) if k == "name"}
    except Unsupported:
        return set()


def exact_text(x):
    if x.exact is None:
        return None
    return str(x.exact.numerator) if x.exact.denominator == 1 else "%d/%d" % (x.exact.numerator, x.exact.denominator)


def minimal_period(vals):
    n = len(vals)
    for p in range(1, n + 1):
        if n % p == 0 and all(vals[i] == vals[i % p] for i in range(n)):
            return p
    return n


def main():
    src = open(sys.argv[1], encoding="utf-8").read()
    try:
        out = check(src)
    except Unsupported as e:
        out = {"says": "unsupported", "proof": False, "detail": str(e)}
    except (RecursionError, ValueError, ZeroDivisionError, OverflowError, MemoryError) as e:
        out = {"says": "unsupported", "proof": False, "detail": "the checker gave up: %s" % type(e).__name__}
    print(json.dumps(out))


if __name__ == "__main__":
    main()
