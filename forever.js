// Past forever: a language where a loop can run forever and the program carries on afterward.
// One file, no dependencies. Works in node and in a browser.
'use strict';
(function (root) {

// ───────────────────────── exact fractions ─────────────────────────
const abs = (a) => (a < 0n ? -a : a);
function gcd(a, b) { a = abs(a); b = abs(b); while (b) { [a, b] = [b, a % b]; } return a; }
function Q(n, d = 1n) {
  if (d === 0n) throw new LangError('dividing by zero');
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}
const Q0 = Q(0n), Q1 = Q(1n);
const qadd = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const qsub = (a, b) => Q(a.n * b.d - b.n * a.d, a.d * b.d);
const qmul = (a, b) => Q(a.n * b.n, a.d * b.d);
const qdiv = (a, b) => Q(a.n * b.d, a.d * b.n);
const qneg = (a) => Q(-a.n, a.d);
const qeq = (a, b) => a.n === b.n && a.d === b.d;
const qzero = (a) => a.n === 0n;
const qint = (a) => a.d === 1n;
const tenIntegral = (a) => a.d % 2n !== 0n && a.d % 5n !== 0n;   // no 2 or 5 underneath
function mod(a, m) { const r = a % m; return r < 0n ? r + m : r; }
function modInv(a, m) {
  let [r0, r1] = [mod(a, m), m], [s0, s1] = [1n, 0n];
  while (r1) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; }
  if (r0 !== 1n) return null;
  return mod(s0, m);
}
function qmod(a, m) {                  // a fraction as a remainder, or null if it has none
  if (a.d === 1n) return mod(a.n, m);
  const inv = modInv(a.d, m); if (inv === null) return null;
  return mod(a.n * inv, m);
}
const pow10cache = new Map();
function pow10(k) { let v = pow10cache.get(k); if (v === undefined) { v = 10n ** BigInt(k); pow10cache.set(k, v); } return v; }
function tens(a) {                     // how many 10s divide a (a is a BigInt, not 0)
  let k = 0; while (a % 10n === 0n) { a /= 10n; k++; } return k;
}

class LangError extends Error {}
class CountTooBig extends LangError { constructor() { super('a count past forever got a power of forever too big to write down exactly'); } }

// ───────────────────────── counts past forever (ordinals below w^w) ─────────────────────────
// a count is a list of [power, times] pairs, biggest power first.  [[1,2n],[0,3n]] = forever × 2 + 3
const O = {
  zero: [],
  fin: (n) => (n === 0n ? [] : [[0, n]]),
  omega: [[1, 1n]],
  isFin: (a) => a.length === 0 || a[0][0] === 0,
  finVal: (a) => (a.length ? a[0][1] : 0n),
  add(a, b) {
    if (!b.length) return a;
    const e = b[0][0], out = [];
    for (const t of a) { if (t[0] > e) out.push(t); else if (t[0] === e) { out.push([e, t[1] + b[0][1]]); return out.concat(b.slice(1)); } else break; }
    return out.concat(b);
  },
  mulTerm(a, e, c) {                   // a × (forever^e × c)
    if (!a.length || c === 0n) return [];
    if (e === 0) return [[a[0][0], a[0][1] * c]].concat(a.slice(1));
    const top = a[0][0] + e;
    // a power of forever too big to hold exactly (a = a × a doubles it every step): say so, never round it
    // (a breaker agent, 2026-11-19: forever^1024 squared became forever^Infinity, which looked like a loop at rest)
    if (!Number.isSafeInteger(top) || top > 1e9) throw new CountTooBig();
    return [[top, c]];
  },
  mul(a, b) { let out = []; for (const [e, c] of b) out = O.add(out, O.mulTerm(a, e, c)); return out; },
  cmp(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (i >= a.length) return -1; if (i >= b.length) return 1;
      if (a[i][0] !== b[i][0]) return a[i][0] < b[i][0] ? -1 : 1;
      if (a[i][1] !== b[i][1]) return a[i][1] < b[i][1] ? -1 : 1;
    }
    return 0;
  },
  lsub(big, small) {                   // the d with small + d = big (needs big >= small)
    let i = 0;
    while (i < small.length && i < big.length && small[i][0] === big[i][0] && small[i][1] === big[i][1]) i++;
    if (i >= small.length) return big.slice(i);
    if (i < big.length && big[i][0] === small[i][0]) return [[big[i][0], big[i][1] - small[i][1]]].concat(big.slice(i + 1));
    return big.slice(i);
  },
  show(a) {
    if (!a.length) return '0';
    return a.map(([e, c]) => {
      if (e === 0) return String(c);
      const base = e === 1 ? 'forever' : e === 2 ? 'forever × forever' : 'forever^' + e;
      return c === 1n ? base : base + ' × ' + c;
    }).join(' + ');
  },
};

// ───────────────────────── polynomials in several names, fraction coefficients ─────────────────────────
class Poly {
  constructor(terms) { this.t = terms || new Map(); }   // key "a^2*b" -> {c: fraction, e: {a:2,b:1}}
  static key(e) { return Object.keys(e).sort().map((k) => k + '^' + e[k]).join('*'); }
  static num(q) { const p = new Poly(); if (!qzero(q)) p.t.set('', { c: q, e: {} }); return p; }
  static name(v) { const p = new Poly(); p.t.set(v + '^1', { c: Q1, e: { [v]: 1 } }); return p; }
  put(e, c) {
    const k = Poly.key(e), old = this.t.get(k);
    const nc = old ? qadd(old.c, c) : c;
    if (qzero(nc)) this.t.delete(k); else this.t.set(k, { c: nc, e });
  }
  add(o) { const r = new Poly(new Map(this.t)); for (const { c, e } of o.t.values()) r.put(e, c); return r; }
  scale(q) { const r = new Poly(); for (const { c, e } of this.t.values()) r.put(e, qmul(c, q)); return r; }
  sub(o) { return this.add(o.scale(Q(-1n))); }
  mul(o) {
    const r = new Poly();
    if (this.t.size * o.t.size > 4000) throw new TooBig();
    for (const a of this.t.values()) for (const b of o.t.values()) {
      const e = { ...a.e }; for (const k in b.e) e[k] = (e[k] || 0) + b.e[k];
      r.put(e, qmul(a.c, b.c));
    }
    return r;
  }
  pow(n) { let r = Poly.num(Q1); for (let i = 0; i < n; i++) r = r.mul(this); return r; }
  names() { const s = new Set(); for (const { e } of this.t.values()) for (const k in e) s.add(k); return s; }
  isZero() { return this.t.size === 0; }
  constant() { if (this.t.size === 0) return Q0; if (this.t.size === 1 && this.t.has('')) return this.t.get('').c; return null; }
  subst(map) {                         // replace names by polynomials
    let r = new Poly();
    for (const { c, e } of this.t.values()) {
      let m = Poly.num(c);
      for (const k in e) { const rep = map.get(k) || Poly.name(k); m = m.mul(e[k] === 1 ? rep : rep.pow(e[k])); }
      r = r.add(m);
    }
    return r;
  }
  deriv(v) {
    const r = new Poly();
    for (const { c, e } of this.t.values()) {
      if (!e[v]) continue;
      const ne = { ...e }; const k = ne[v]; if (k === 1) delete ne[v]; else ne[v] = k - 1;
      r.put(ne, qmul(c, Q(BigInt(k))));
    }
    return r;
  }
  evalMod(vals, m) {                   // vals: name -> BigInt remainder.  null if a coefficient has no remainder
    let s = 0n;
    for (const { c, e } of this.t.values()) {
      let x = qmod(c, m); if (x === null) return null;
      for (const k in e) { const b = vals.get(k); for (let i = 0; i < e[k]; i++) x = (x * b) % m; }
      s = (s + x) % m;
    }
    return s;
  }
  evalQ(vals) {
    let s = Q0;
    for (const { c, e } of this.t.values()) {
      let x = c;
      for (const k in e) { const b = vals.get(k); for (let i = 0; i < e[k]; i++) x = qmul(x, b); }
      s = qadd(s, x);
    }
    return s;
  }
  uni(v) {                             // coefficients low to high if this only uses the name v, else null
    const out = [];
    for (const { c, e } of this.t.values()) {
      const ks = Object.keys(e); if (ks.length > 1 || (ks.length === 1 && ks[0] !== v)) return null;
      const d = e[v] || 0; while (out.length <= d) out.push(Q0); out[d] = c;
    }
    return out;
  }
  text(times = ' × ') {
    if (!this.t.size) return '0';
    const parts = [];
    const ts = [...this.t.values()].sort((a, b) => Poly.key(b.e).length - Poly.key(a.e).length);
    for (const { c, e } of ts) {
      const vars = Object.keys(e).sort().map((k) => Array(e[k]).fill(k).join(times)).join(times);
      const neg = c.n < 0n, a = neg ? qneg(c) : c;
      const cs = a.d === 1n ? String(a.n) : a.n + '/' + a.d;
      let body = vars ? (qeq(a, Q1) ? vars : cs + times + vars) : cs;
      parts.push((neg ? '− ' : parts.length ? '+ ' : '') + body);
    }
    return parts.join(' ');
  }
}
class TooBig extends Error {}

// one-name polynomials as plain lists (low to high), used for "x obeys this rule" algebra
const U = {
  trim(a) { a = a.slice(); while (a.length && qzero(a[a.length - 1])) a.pop(); return a; },
  add(a, b) { const r = []; for (let i = 0; i < Math.max(a.length, b.length); i++) r.push(qadd(a[i] || Q0, b[i] || Q0)); return U.trim(r); },
  scale(a, q) { return U.trim(a.map((c) => qmul(c, q))); },
  mul(a, b) {
    if (!a.length || !b.length) return [];
    const r = Array(a.length + b.length - 1).fill(Q0);
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) r[i + j] = qadd(r[i + j], qmul(a[i], b[j]));
    return U.trim(r);
  },
  rem(a, p) {                          // remainder of a after dividing by p
    a = U.trim(a); const dp = p.length - 1, lead = p[dp];
    while (a.length - 1 >= dp && a.length) {
      const f = qdiv(a[a.length - 1], lead), sh = a.length - 1 - dp;
      for (let i = 0; i <= dp; i++) a[i + sh] = qsub(a[i + sh], qmul(f, p[i]));
      a = U.trim(a);
    }
    return a;
  },
  div(a, p) {                          // [quotient, remainder]
    a = U.trim(a); const dp = p.length - 1, lead = p[dp]; const q = [];
    while (a.length - 1 >= dp && a.length) {
      const f = qdiv(a[a.length - 1], lead), sh = a.length - 1 - dp;
      while (q.length <= sh) q.push(Q0); q[sh] = f;
      for (let i = 0; i <= dp; i++) a[i + sh] = qsub(a[i + sh], qmul(f, p[i]));
      a = U.trim(a);
    }
    return [U.trim(q), a];
  },
  evalMod(a, x, m) { let s = 0n; for (let i = a.length - 1; i >= 0; i--) { const c = qmod(a[i], m); if (c === null) return null; s = mod(s * x + c, m); } return s; },
};

// ───────────────────────── values ─────────────────────────
// num      {k:'num', q}                     an exact number (whole, or a fraction with no 2 or 5 underneath)
// end      {k:'end', mod(k), atom?, poly?}  an endless number: digits on demand, maybe a rule it obeys
// count    {k:'count', o}                   a count, possibly past forever
// bool     {k:'bool', v}
// restless {k:'restless', desc}             proved to never settle
// unknown  {k:'unknown', desc}              can't see the end
const num = (q, why) => ({ k: 'num', q, why });
const int = (n) => num(Q(BigInt(n)));
const bool = (v, why, tag) => ({ k: 'bool', v, why, tag });
const count = (o, why) => ({ k: 'count', o, why });
const unknown = (desc) => ({ k: 'unknown', desc });
const restless = (desc) => ({ k: 'restless', desc });
let atomSeq = 0;
let ATOMS = [];                        // the endless numbers met so far in this run
function endGeneric(modfn, why) { const memo = new Map(); return { k: 'end', mod: (k) => { let v = memo.get(k); if (v === undefined) { v = modfn(k); memo.set(k, v); } return v; }, why }; }
function endAtom(atom, poly, why) {
  poly = U.rem(poly, atom.P);
  if (poly.length <= 1) return num(poly[0] || Q0, why);
  // a polynomial in the atom can have 2s or 5s underneath and still be a 10-adic whole number, like 4 + 51 × y / 5
  // with y = …5 (the checker's two-name sweep, 2026-11-19, crashed here). Then multiply through by the 2s and 5s
  // underneath, work e digits deeper, and divide them back out exactly.
  if (!poly.every(tenIntegral)) {
    const D = poly.reduce((acc, c) => { let t = 1n, d = c.d; while (d % 2n === 0n) { d /= 2n; t *= 2n; } while (d % 5n === 0n) { d /= 5n; t *= 5n; } return acc * t / gcd(acc, t); }, 1n);
    let e = 0; while (pow10(e) % D !== 0n) e++;
    const scaled = poly.map((c) => qmul(c, Q(D)));
    return endGeneric((k) => {
      const M = pow10(k + e), r = U.evalMod(scaled, atom.mod(k + e), M);
      if (r === null || r % D !== 0n) throw new LangError('an endless number here has no last digits (it has a 2 or 5 underneath)');
      return (r / D) % pow10(k);
    }, why);
  }
  const v = endGeneric((k) => U.evalMod(poly, atom.mod(k), pow10(k)), why);
  v.atom = atom; v.poly = poly; return v;
}
function valMod(v, k) {                // last k digits as a BigInt
  if (v.k === 'num') return qmod(v.q, pow10(k));
  if (v.k === 'end') return v.mod(k);
  return null;
}
const isBad = (v) => v.k === 'restless' || v.k === 'unknown';
function poison(...vs) { for (const v of vs) if (v.k === 'unknown') return v; for (const v of vs) if (v.k === 'restless') return v; return null; }

// powers with anything on top.  For a bottom number with no 2 or 5 in it, the last k digits of b ^ t only
// depend on the last k digits of t (for k ≥ 2; the last digit needs the last 2), because b comes back to 1 after a
// number of steps that divides 10^k.  So b ^ (an endless number) makes sense, digit by digit.
function powmod(b, e, m) { let r = 1n % m; b = mod(b, m); while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; }
const TOWER_BOTTOM = 'a power with an endless number or a huge number on top needs an ordinary whole number at the bottom with no 2 or 5 in it, like 3, 7 or 11';
function lg(n) { const t = String(abs(n)), h = Math.min(t.length, 15); return t.length - h + Math.log10(Number(t.slice(0, h)) || 1); }   // about log10 of n
function unitBase(a) { return a.k === 'num' && qint(a.q) && a.q.n !== 0n && a.q.n % 2n !== 0n && a.q.n % 5n !== 0n; }
function powArith(a, b) {
  if (b.k === 'count') throw new LangError('a power cannot have a count on top');
  if (a.k === 'count') throw new LangError('a count cannot be raised to a power');
  if (b.k === 'num') {
    if (!qint(b.q) && !unitBase(a)) throw new LangError('a power with a fraction on top needs ' + TOWER_BOTTOM.slice(TOWER_BOTTOM.indexOf('an ordinary')));
    const t = b.q.n;
    if (!qint(b.q)) { /* a fraction on top, like 1/7: an endless number, see below */ }
    else if (t < 0n) {
      if (a.k !== 'num' || !qint(a.q) || a.q.n === 0n) throw new LangError('a power with a minus number on top needs an ordinary whole number at the bottom, not 0');
      if (!unitBase(a)) throw new LangError(showPlain(a) + ' ^ ' + t + ' would be 1 ÷ ' + showPlain(a) + ' ^ ' + (-t) + ', and nothing here can be divided by a number with a 2 or a 5 in it');
      if (-t > 4000n) return endGeneric((k) => powmod(modInv(a.q.n, pow10(k)), -t, pow10(k)), 'a power worked out from its last digits');
      return num(Q(1n, a.q.n ** -t));
    }
    else if (a.k === 'num') {
      if (t === 0n) return num(Q1);
      if (qint(a.q) && abs(a.q.n) <= 1n) return num(Q(a.q.n === -1n && t % 2n === 0n ? 1n : a.q.n));
      if (lg(a.q.n) * Number(t) <= 2500 && lg(a.q.d) * Number(t) <= 2500) return num(Q(a.q.n ** t, a.q.d ** t));
      if (!qint(a.q)) throw new LangError('that power is too big to work out');
      const r = endGeneric((k) => powmod(a.q.n, t, pow10(k)), 'a whole number far too big to write out, so only its last digits are worked out');
      r.huge = lg(a.q.n) * Number(t);    // about how many digits it has
      r.hugeMinus = a.q.n < 0n && t % 2n === 1n;
      return r;
    }
    else {
      if (t > 100000n) throw new LangError('a power of an endless number can be 100000 at most');
      let r = num(Q1), x = a, e = t;
      while (e > 0n) { if (e & 1n) r = arith('*', r, x); e >>= 1n; if (e) x = arith('*', x, x); }
      return r;
    }
  }
  if (!unitBase(a)) {
    // a bottom with a 2 or 5 in it works only on top of a number known to be bigger than any count of digits
    if (!(b.hugeTop && a.k === 'num' && qint(a.q) && a.q.n >= 2n)) throw new LangError(TOWER_BOTTOM);
    const r = endGeneric((k) => { const K = Math.max(k, 2); return powmod(a.q.n, valMod(b, K) + pow10(K), pow10(k)); });
    r.powOf = { base: a.q.n, top: b }; r.hugeTop = true;
    return r;
  }
  const r = endGeneric((k) => powmod(a.q.n, valMod(b, Math.max(k, 2)), pow10(k)));
  r.powOf = { base: a.q.n, top: b }; if (b.maxDigits) r.maxDigits = b.maxDigits;
  return r;
}

function arith(op, a, b) {
  const bad = poison(a, b); if (bad) return bad;
  if (a.k === 'bool' || b.k === 'bool') throw new LangError('yes and no are not numbers');
  if (op === '^') return powArith(a, b);
  if (a.k === 'count' || b.k === 'count') return countArith(op, a, b);
  if (a.k === 'num' && b.k === 'num') {
    if (op === '+') return num(qadd(a.q, b.q));
    if (op === '-') return num(qsub(a.q, b.q));
    if (op === '*') return num(qmul(a.q, b.q));
    if (op === '/') {
      if (qzero(b.q)) throw new LangError('dividing by zero');
      const r = qdiv(a.q, b.q);
      if (!tenIntegral(r)) throw new LangError(showPlain(b) + ' does not go into ' + showPlain(a) + '. Here you can divide by anything except what has a 2 or a 5 left over underneath');
      return num(r);
    }
    if (op === 'mod') {
      if (!qint(a.q) || !qint(b.q) || b.q.n <= 0n) throw new LangError('mod needs whole numbers');
      return num(Q(mod(a.q.n, b.q.n)));
    }
  }
  // at least one endless number
  if (op === 'mod') throw new LangError('mod needs whole numbers, not endless ones');
  if (op === '/') {
    if (b.k !== 'num') throw new LangError('dividing by an endless number is not built yet');
    if (qzero(b.q)) throw new LangError('dividing by zero');
    if (!tenIntegral(qdiv(Q1, b.q))) throw new LangError('an endless number can be divided by anything except what has a 2 or a 5 in it');
    return arith('*', a, num(qdiv(Q1, b.q)));
  }
  const pa = a.k === 'num' ? [a.q] : a.poly, pb = b.k === 'num' ? [b.q] : b.poly;
  const atom = a.atom || b.atom;
  if (pa && pb && atom && (!a.atom || !b.atom || a.atom === b.atom)) {
    const p = op === '+' ? U.add(pa, pb) : op === '-' ? U.add(pa, U.scale(pb, Q(-1n))) : U.mul(pa, pb);
    return endAtom(atom, p);
  }
  const r = endGeneric((k) => {
    const m = pow10(k), x = valMod(a, k), y = valMod(b, k);
    return op === '+' ? mod(x + y, m) : op === '-' ? mod(x - y, m) : mod(x * y, m);
  });
  const lim = Math.min(a.maxDigits || Infinity, b.maxDigits || Infinity); if (lim < Infinity) r.maxDigits = lim;
  return r;
}
function toCount(v) {
  if (v.k === 'count') return v.o;
  if (v.k === 'num' && qint(v.q) && v.q.n >= 0n) return O.fin(v.q.n);
  throw new LangError('a count can only be mixed with whole numbers from 0 up');
}
function countArith(op, a, b) {
  const x = toCount(a), y = toCount(b);
  if (op === '+') return count(O.add(x, y));
  if (op === '*') return count(O.mul(x, y));
  if (op === '-') {
    // n + forever is forever for every whole number n, so "forever − forever" has no one answer: say that, not the
    // "no step just before forever" line, which is about taking a whole number off forever
    if (!O.isFin(y)) throw new LangError('a count past forever cannot be taken away: any whole number plus ' + O.show(y) + ' is ' + O.show(y) + ', so there is no one answer');
    if (O.cmp(x, y) < 0) throw new LangError('a count cannot go below 0: ' + O.show(x) + ' − ' + O.show(y));
    if (O.isFin(x) && O.isFin(y)) return count(O.fin(O.finVal(x) - O.finVal(y)));
    if (O.cmp(x, y) >= 0 && O.isFin(y)) {
      const last = x[x.length - 1];
      if (last[0] === 0 && last[1] >= O.finVal(y)) return count(O.add(x.slice(0, -1), O.fin(last[1] - O.finVal(y))));
    }
    throw new LangError('there is no step just before forever, so that cannot be taken away');
  }
  throw new LangError('counts can be added and multiplied, not divided');
}
const EQ_DIGITS = 1000;
function equal(a, b) {                 // -> bool value or unknown
  const bad = poison(a, b); if (bad) return unknown(bad.desc);
  if (a === b && a.k === 'end') return bool(true, 'it is the very same number', 'proved');
  if (a.k === 'bool' && b.k === 'bool') return bool(a.v === b.v);
  if (a.k === 'bool' || b.k === 'bool') return bool(false);
  if (a.k === 'count' || b.k === 'count') {
    if ((a.k !== 'count' && !(a.k === 'num' && qint(a.q) && a.q.n >= 0n)) || (b.k !== 'count' && !(b.k === 'num' && qint(b.q) && b.q.n >= 0n))) return bool(false);
    return bool(O.cmp(toCount(a), toCount(b)) === 0);
  }
  if (a.k === 'num' && b.k === 'num') return bool(qeq(a.q, b.q));
  for (const [x, y] of [[a, b], [b, a]]) if (x.selfPow && y.powOf && y.powOf.top === x && y.powOf.base === x.selfPow) return bool(true, 'the loop settled on a number that stays the same after one more step, so it is ' + x.selfPow + ' ^ itself', 'proved');
  const d = arith('-', a, b);
  if (d.k === 'num') return bool(qzero(d.q), qzero(d.q) ? 'this follows from the rule the number obeys once its loop has run forever' : undefined, qzero(d.q) ? 'proved' : undefined);
  const n = Math.min(EQ_DIGITS, d.maxDigits || Infinity);
  // look a few digits deep first: most different numbers differ early, and the deep look can be slow (#52: a tower
  // like x = 5 ^ x took 43 s to give its last 1000 digits). Any digit that differs is a real difference.
  let r = 0n;
  for (const t of [16, 128, n]) { if (t > n) continue; r = d.mod(t); if (r !== 0n) break; }
  if (r !== 0n) {
    let j = 1; while (r % pow10(j) === 0n) j++;
    return bool(false, 'they differ at digit ' + j + ' from the right', 'proved');
  }
  return unknown('the two agree on their last ' + n + ' digits, but I have no proof they are the same');
}
function compare(op, a, b) {
  const bad = poison(a, b); if (bad) return unknown(bad.desc);
  if (a.k === 'count' || b.k === 'count') { const c = O.cmp(toCount(a), toCount(b)); return bool(op === '<' ? c < 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c >= 0); }
  if (a.k !== 'num' || b.k !== 'num' || !qint(a.q) || !qint(b.q)) throw new LangError('endless numbers have no bigger or smaller, only the same or different');
  const x = a.q.n, y = b.q.n;
  return bool(op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y);
}

// ───────────────────────── showing values ─────────────────────────
const SHOW_DIGITS = 12, MAX_SHOW = 2000;
// ── sing: one note per digit, right to left (the order the digits settle in). The recipe is the one an explorer
// agent in a GitHub Codespace used for Graham's number in November 2026: A minor pentatonic over two octaves, so no
// order of digits can clash. A pluck for every digit, a bass note every 4th digit, a bell every 10th.
const SING_DIGITS = 60, NOTE_SEC = 0.16, SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const SING_WHY = 'one note per digit, right to left: the order the digits settle in. 0 is the lowest note and 9 the highest, on a five-note scale, so it never clashes. A bass note every 4th digit, a bell every 10th.';
const VOICES = {                              // how each kind of note sounds: overtone, its loudness, fade, length, volume
  pluck: { h: 2, ha: 0.3, fade: 3, len: 3 * NOTE_SEC, amp: 0.28 },
  bass: { h: 2, ha: 0.3, fade: 3, len: 4 * NOTE_SEC, amp: 0.22 },
  bell: { h: 2.01, ha: 0.5, fade: 1.2, len: 1.5, amp: 0.08 },
};
function song(digits) {                       // -> [{ t: start in seconds, f: Hz, v: voice name }]
  const seq = [...digits].reverse().map(Number), out = [];
  const hz = (base, d) => base * Math.pow(2, SCALE[d] / 12);
  seq.forEach((d, i) => {
    const t = i * NOTE_SEC;
    out.push({ t, f: hz(220, d), v: 'pluck' });
    if (i % 4 === 0) out.push({ t, f: hz(110, (i + 1 < seq.length ? seq[i + 1] : d) % 5), v: 'bass' });
    if (i % 10 === 0) out.push({ t, f: hz(880, d), v: 'bell' });
  });
  return out;
}
function notes(digits) { return song(digits).filter((e) => e.v === 'pluck').map((e) => e.f); }
function wav(digits, rate = 22050) {          // a mono 16-bit WAV file, as bytes
  const ev = song(digits), end = ev.reduce((x, e) => Math.max(x, e.t + VOICES[e.v].len), 0), n = Math.ceil(end * rate) + 1;
  const mix = new Float32Array(n);
  for (const e of ev) {
    const V = VOICES[e.v], start = Math.round(e.t * rate), len = Math.min(n - start, Math.round(V.len * rate));
    for (let j = 0; j < len; j++) {
      const t = j / rate, env = Math.min(1, t / 0.005) * Math.exp(-V.fade * t);
      mix[start + j] += V.amp * env * (Math.sin(2 * Math.PI * e.f * t) + V.ha * Math.sin(2 * Math.PI * V.h * e.f * t));
    }
  }
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(mix[i]));
  const g = peak > 0 ? 0.89 / peak : 0;
  const buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
  const str = (o, t) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.round(mix[i] * g * 32767), true);
  return new Uint8Array(buf);
}
function digitsText(r, k) { return '…' + String(r).padStart(k, '0'); }
function showPlain(v) { return v.q.d === 1n ? String(v.q.n) : v.q.n + '/' + v.q.d; }
function show(v, k = SHOW_DIGITS) {
  switch (v.k) {
    case 'num':
      if (qint(v.q) && v.q.n >= 0n) return String(v.q.n);
      return digitsText(qmod(v.q, pow10(k)), k) + '  (this is ' + showPlain(v) + ')';
    case 'end': return digitsText(v.mod(k), k) + (v.huge ? (v.hugeMinus ? '  (this is minus a whole number ' : '  (the end of a whole number ') + hugeSize(v.huge) + ')' : '');
    case 'count': return O.show(v.o);
    case 'bool': return (v.v ? 'yes' : 'no') + (v.tag ? '  (' + v.tag + ')' : '');
    case 'restless': return 'never settles';
    case 'unknown': return "can't see the end";
  }
}
function hugeSize(d) {                // d is about log10 of the number
  if (d < 1e15) return 'with about ' + Math.floor(d + 1).toLocaleString('en-US') + ' digits';
  return 'with more than 10^' + Math.floor(Math.log10(d)) + ' digits';
}
// the why of a test on plain numbers: the names, their values, and the result, like  idle (3) > 2  or  moved (4) is not 0
const PLAIN_MAX = 10n ** 40n;      // a test on a number past this many digits names it instead of writing it out, so  if x > 5  stays fast when x is huge
const plainSmall = (q) => q.n < PLAIN_MAX && q.n > -PLAIN_MAX && q.d < PLAIN_MAX;
function sideText(e, v) {
  const name = e.t === 'var' ? e.name : 'it';
  if (v.k === 'num' && !plainSmall(v.q)) return name + ' (a big number)';
  const plain = v.k === 'num' ? showPlain(v) : v.k === 'bool' ? (v.v ? 'yes' : 'no') : null;
  if (e.t === 'num' || e.t === 'bool' || plain === null) return plain ?? (e.t === 'var' ? e.name : 'it');
  return name + ' (' + plain + ')';
}
const OPS = { '<': '<', '>': '>', '<=': '≤', '>=': '≥', '=': '=', '!=': '≠' };
const NEG = { '<': '>=', '>': '<=', '<=': '>', '>=': '<', '=': '!=', '!=': '=' };
const WHY_MAX = 400;               // a why built from many tests stops growing here, so loops can't blow it up
const capWhy = (w) => (w && w.length > WHY_MAX ? w.slice(0, WHY_MAX) + '…' : w);
function testWhy(r, e, a, b, op) {
  if (r.k !== 'bool' || r.why || (a.k !== 'num' && a.k !== 'bool') || (b.k !== 'num' && b.k !== 'bool')) return r;
  const l = sideText(e.a, a), rt = sideText(e.b, b);
  return { ...r, why: capWhy(r.v ? l + ' ' + OPS[op] + ' ' + rt : op === '=' ? l + ' is not ' + rt : l + ' is not ' + OPS[op] + ' ' + rt), test: { l, r: rt, op } };
}
function inputValue(name, raw) {
  const t = String(raw).trim();
  const why = 'given from outside: ' + name + ' = ' + t;
  if (/^-?[0-9]+$/.test(t)) return num(Q(BigInt(t)), why);
  if (t === 'yes' || t === 'no') return bool(t === 'yes', why);
  throw new LangError(name + '=' + t + ': an input must be a whole number, yes or no');
}
function whyText(v) {
  if (v.k === 'restless') return v.desc;
  if (v.k === 'unknown') return v.desc;
  return v.why || 'worked out directly, no forever involved';
}

// ───────────────────────── reading the program ─────────────────────────
const KEYWORDS = new Set(['forever', 'repeat', 'if', 'else', 'show', 'why', 'count', 'yes', 'no', 'and', 'or', 'not', 'mod', 'ends', 'in', 'is', 'palindrome', 'even', 'odd', 'digits', 'of', 'hunt', 'from', 'to', 'sing']);
function lexLine(text, lineNo) {
  const toks = []; let i = 0;
  const push = (t, v) => toks.push({ t, v, line: lineNo });
  while (i < text.length) {
    const c = text[i];
    if (c === ' ' || c === '\t' || c === ';') { i++; continue; }
    if (c === '#' || (c === '-' && text[i + 1] === '-')) break;
    if (/[0-9]/.test(c)) { let j = i; while (j < text.length && /[0-9_]/.test(text[j])) j++; push('num', text.slice(i, j).replace(/_/g, '')); i = j; continue; }
    if (/[A-Za-z_]/.test(c)) { let j = i; while (j < text.length && /[A-Za-z_0-9]/.test(text[j])) j++; const w = text.slice(i, j); push(KEYWORDS.has(w) ? w : 'name', w); i = j; continue; }
    const two = text.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '!=' || two === '==') { push(two === '==' ? '=' : two, two); i += 2; continue; }
    if (c === '×' || c === '*') { push('*', c); i++; continue; }
    if (c === '−' || c === '-') { push('-', c); i++; continue; }
    if (c === '≤') { push('<=', c); i++; continue; }
    if (c === '≥') { push('>=', c); i++; continue; }
    if (c === '≠') { push('!=', c); i++; continue; }
    if ('+/=<>():,^'.includes(c)) { push(c, c); i++; continue; }
    if (c === '.' && /[0-9]/.test(text[i + 1] || '')) throw new LangError('line ' + lineNo + ': there are no decimal points here. Numbers grow to the left, not the right, so 0.1 would be 1 ÷ 10, and nothing here can be divided by 10 (it has a 2 and a 5 in it). Try 1 / 3 or 1 / 7 instead');
    if (c === '%') throw new LangError('line ' + lineNo + ": % isn't a mark here. Write  3 mod 2");
    throw new LangError('line ' + lineNo + ": I don't know the mark " + c);
  }
  return toks;
}
function parse(src) {
  const lines = [];
  src.split(/\r?\n/).forEach((raw, idx) => {
    const text = raw.replace(/\t/g, '    ');
    const toks = lexLine(text, idx + 1);
    if (toks.length) lines.push({ indent: text.length - text.trimStart().length, toks, line: idx + 1 });
  });
  let li = 0;
  function block(indent) {
    const out = [];
    while (li < lines.length && lines[li].indent >= indent) {
      if (lines[li].indent > indent) throw new LangError('line ' + lines[li].line + ': this line is pushed in too far');
      const L = lines[li++];
      const st = lineStatements(L);
      for (const s of st) {
        if (s.t === 'else') {
          const prev = out[out.length - 1];
          if (!prev || prev.t !== 'if' || prev.else) throw new LangError('line ' + L.line + ': else needs an if just before it');
          prev.else = s.body;
        } else out.push(s);
      }
    }
    return out;
  }
  function lineStatements(L) {
    const toks = L.toks; let p = 0;
    const peek = () => toks[p], at = (t) => toks[p] && toks[p].t === t;
    const eat = (t) => { if (!at(t)) throw new LangError('line ' + L.line + ': expected ' + t + (toks[p] ? ' but found ' + toks[p].v : ' at the end')); return toks[p++]; };
    const out = [];
    function body() {                  // after a ':' : the rest of the line, or the pushed-in lines below
      if (p < toks.length) { const b = []; while (p < toks.length && !at('else')) b.push(statement()); return b; }
      if (li < lines.length && lines[li].indent > L.indent) return block(lines[li].indent);
      throw new LangError('line ' + L.line + ': nothing after the colon');
    }
    function statement() {
      const line = L.line;
      if (at('forever') && toks[p + 1] && toks[p + 1].t === ':') { p += 2; return { t: 'forever', body: body(), line }; }
      if (at('hunt')) {
        p++; const name = eat('name').v; eat('from'); const lo = addE(); eat('to'); const hi = addE();
        let end = null; if (at('ends') && toks[p + 1] && toks[p + 1].t === 'in') { p += 2; end = eat('num').v; }
        eat(':');
        return { t: 'hunt', name, lo, hi, end, body: body(), line };
      }
      if (at('repeat')) { p++; const n = expr(); eat(':'); return { t: 'repeat', n, body: body(), line }; }
      if (at('if')) {
        p++; const c = expr(); eat(':'); const s = { t: 'if', c, body: body(), line };
        if (at('else')) { p++; eat(':'); s.else = body(); }
        return s;
      }
      if (at('else')) { p++; eat(':'); return { t: 'else', body: body(), line }; }
      if (at('show')) {
        p++;
        if (at('num') && toks[p + 1] && toks[p + 1].t === 'digits') {
          const k = Number(toks[p].v); p += 2;
          if (k < 1) throw new LangError('line ' + line + ': ask for at least 1 digit');
          if (k > MAX_SHOW) throw new LangError('line ' + line + ': I show at most ' + MAX_SHOW + ' digits at a time'); eat('of'); return { t: 'show', e: expr(), k, line }; }
        return { t: 'show', e: expr(), line };
      }
      if (at('why')) { p++; return { t: 'why', name: eat('name').v, line }; }
      if (at('sing')) {
        p++;
        if (at('num') && toks[p + 1] && toks[p + 1].t === 'digits') {
          const k = Number(toks[p].v); p += 2;
          if (k < 1) throw new LangError('line ' + line + ': ask for at least 1 digit');
          if (k > MAX_SHOW) throw new LangError('line ' + line + ': I sing at most ' + MAX_SHOW + ' digits at a time'); eat('of'); return { t: 'sing', e: expr(), k, line }; }
        return { t: 'sing', e: expr(), line };
      }
      if (at('count')) { p++; const name = eat('name').v; eat('='); return { t: 'set', name, e: expr(), decl: 'count', line }; }
      // input fans = 7 : a number that comes from outside the program (--set fans=41); 7 stands in when nothing is given
      if (at('name') && toks[p].v === 'input' && toks[p + 1] && toks[p + 1].t === 'name') {
        p++; const name = eat('name').v; let e = null;
        if (at('=')) { p++; e = expr(); }
        return { t: 'input', name, e, line };
      }
      if (at('name') && toks[p + 1] && toks[p + 1].t === '=') { const name = toks[p].v; p += 2; return { t: 'set', name, e: expr(), line }; }
      if (at('name') && toks[p].v === 'print') throw new LangError('line ' + line + ": I don't know print. To see a value, write  show x");
      if (at('name') && toks[p].v === 'while') throw new LangError('line ' + line + ": there's no while here. For a loop that runs past forever, write  forever: x = x × 2");
      if (at('name') && toks[p + 1] && toks[p + 1].t === ':' && toks[p + 2] && toks[p + 2].t === '=') throw new LangError('line ' + line + ': use = to set a value, not :=');
      throw new LangError('line ' + line + ": I can't read this" + (toks[p] ? ' (at ' + toks[p].v + ')' : ''));
    }
    function expr() { return orE(); }
    function orE() { let a = andE(); while (at('or')) { p++; a = { t: 'or', a, b: andE() }; } return a; }
    function andE() { let a = notE(); while (at('and')) { p++; a = { t: 'and', a, b: notE() }; } return a; }
    function notE() { if (at('not')) { p++; return { t: 'not', a: notE() }; } return cmpE(); }
    function cmpE() {
      let a = addE();
      for (;;) {
        if (at('=')) { p++; a = { t: 'eq', a, b: addE() }; }
        else if (at('!=')) { p++; a = { t: 'not', a: { t: 'eq', a, b: addE() } }; }
        else if (at('<') || at('>') || at('<=') || at('>=')) { const op = toks[p++].t; a = { t: 'cmp', op, a, b: addE() }; }
        else if (at('ends')) { p++; eat('in'); const d = eat('num').v; a = { t: 'endsin', a, d }; }
        else if (at('is')) {
          p++; if (at('name') && toks[p].v === 'a') p++;
          if (at('palindrome')) { p++; a = { t: 'fn', f: 'palindrome', a }; }
          else if (at('even')) { p++; a = { t: 'endsmod', a, m: 2n, r: 0n }; }
          else if (at('odd')) { p++; a = { t: 'endsmod', a, m: 2n, r: 1n }; }
          else throw new LangError('line ' + L.line + ': after "is" I know: a palindrome, even, odd');
        } else return a;
      }
    }
    function addE() { let a = mulE(); while (at('+') || at('-')) { const op = toks[p++].t; a = { t: 'bin', op, a, b: mulE() }; } return a; }
    function mulE() { let a = unE(); while (at('*') || at('/') || at('mod')) { const op = toks[p++].t; a = { t: 'bin', op, a, b: unE() }; } return a; }
    function unE() { if (at('-')) { p++; return { t: 'bin', op: '-', a: { t: 'num', v: 0n }, b: unE() }; } return powE(); }
    function powE() {                  // x ^ 5 : a small whole-number power, written out as multiplying
      let a = prim();                  // 3 ^ x : a power with anything on top (towers read right to left)
      if (at('^')) {
        p++;
        const top = at('-') ? (p++, { t: 'bin', op: '-', a: { t: 'num', v: 0n }, b: powE() }) : powE();
        if (top.t === 'num' && (top.v <= 64n || readsIn(a, new Set()).size)) {
          const k = Number(top.v);
          if (top.v > 64n) throw new LangError('line ' + L.line + ': a power of a name can be 64 at most');
          if (k === 0) return { t: 'num', v: 1n };
          let r = a; for (let i = 1; i < k; i++) r = { t: 'bin', op: '*', a: r, b: a };
          return r;
        }
        return { t: 'bin', op: '^', a, b: top, line: L.line };
      }
      return a;
    }
    function prim() {
      const tk = peek(); if (!tk) throw new LangError('line ' + L.line + ': the line stops too soon');
      if (tk.t === 'num') { p++; return { t: 'num', v: BigInt(tk.v) }; }
      if (tk.t === 'yes' || tk.t === 'no') { p++; return { t: 'bool', v: tk.t === 'yes' }; }
      if (tk.t === 'forever') { p++; return { t: 'omega' }; }
      // palindrome(n) as a function, like backwards(n): the word is also a keyword (x is a palindrome), so it is read here
      if (tk.t === 'palindrome' && toks[p + 1] && toks[p + 1].t === '(') { p += 2; const a = expr(); eat(')'); return { t: 'fn', f: 'palindrome', a }; }
      if (tk.t === '(') { p++; const e = expr(); eat(')'); return e; }
      if (tk.t === 'name') {
        p++;
        if (at('(')) { p++; const a = expr(); eat(')'); if (!FUNCS[tk.v]) throw new LangError('line ' + L.line + ": I don't know " + tk.v + '( )'); return { t: 'fn', f: tk.v, a }; }
        return { t: 'var', name: tk.v, line: L.line };
      }
      if (tk.t === '*') throw new LangError('line ' + L.line + ': write powers with ^, like 3 ^ 2');
      throw new LangError('line ' + L.line + ": I can't read " + tk.v + ' here');
    }
    while (p < toks.length) out.push(statement());
    return out;
  }
  const prog = block(lines.length ? lines[0].indent : 0);
  if (li < lines.length) throw new LangError('line ' + lines[li].line + ': this line is pushed in less than the first line');
  return prog;
}

function wholeArg(v, what) {
  if (v.k !== 'num' || !qint(v.q) || v.q.n < 0n) throw new LangError(what + ' needs an ordinary whole number, 0 or more');
  return v.q.n;
}
const FUNCS = {
  backwards: (v) => int(BigInt(String(wholeArg(v, 'backwards')).split('').reverse().join(''))),
  digitsum: (v) => int(String(wholeArg(v, 'digitsum')).split('').reduce((s, c) => s + Number(c), 0)),
  length: (v) => int(String(wholeArg(v, 'length')).length),
  palindrome: (v) => { const s = String(wholeArg(v, 'palindrome')); return bool(s === s.split('').reverse().join('')); },
};

// ───────────────────────── running ─────────────────────────
const LIMITS = { steps: 4000, size: 10n ** 2500n, ms: 1500, orbit: 200000, huntMs: 15000, repeatMs: 15000 };

class Machine {
  constructor(opts = {}) {
    const { inputs, ...limits } = opts;
    this.env = new Map(); this.counts = new Set(); this.out = []; this.quiet = 0; this.limits = { ...LIMITS, ...limits };
    this.inputs = Object.assign(Object.create(null), inputs); this.inputsRead = new Set(); this.because = [];
  }
  emit(text, why) { if (!this.quiet) this.out.push({ text, why }); }
  get(name, line) { const v = this.env.get(name); if (!v) throw new LangError('line ' + line + ': ' + name + ' has no value yet'); return v; }
  truth(v, line) {
    if (v.k === 'bool') return v.v;
    if (isBad(v)) throw new Unseen(v);
    throw new LangError('line ' + line + ': if needs a yes or a no');
  }
  ev(e) {
    switch (e.t) {
      case 'num': return num(Q(e.v));
      case 'bool': return bool(e.v);
      case 'omega': return count(O.omega);
      case 'var': return this.get(e.name, e.line);
      case 'bin': return arith(e.op, this.ev(e.a), this.ev(e.b));
      case 'eq': { const a = this.ev(e.a), b = this.ev(e.b); return testWhy(equal(a, b), e, a, b, '='); }
      case 'cmp': { const a = this.ev(e.a), b = this.ev(e.b); return testWhy(compare(e.op, a, b), e, a, b, e.op); }
      case 'not': {
        const v = this.ev(e.a); if (isBad(v)) return v; if (v.k !== 'bool') throw new LangError('not needs a yes or a no');
        // a negated test on plain numbers explains the negated test (a ≠ 3), not the one inside it
        if (v.test) { const { l, r, op } = v.test, nop = NEG[op], sym = l + ' ' + OPS[nop] + ' ' + r; return { ...bool(!v.v, capWhy(!v.v ? sym : sym + ' is no')), test: { l, r, op: nop } }; }
        // not of a not gives the original reason back; the value remembers it came from a not, so a combined why that
        // merely starts with "the opposite of" is never mistaken for one
        if (v.negOf !== undefined) return bool(!v.v, v.negOf, v.tag);
        if (!v.why || v.tag) return bool(!v.v, v.why, v.tag);
        return { ...bool(!v.v, capWhy('the opposite of: ' + v.why)), negOf: v.why };
      }
      case 'and': case 'or': {
        const a = this.ev(e.a), b = this.ev(e.b);
        const known = (v) => v.k === 'bool';
        if (!known(a) && !isBad(a) || !known(b) && !isBad(b)) throw new LangError('and / or need a yes or a no on both sides');
        // the why of an and / or names the tests that decided it: for "no" from an and, the side that failed
        const both = (x, y) => (x.why && y.why ? (x.why.length + y.why.length > WHY_MAX ? (x.why.length > WHY_MAX ? capWhy(x.why) : x.why + ', and more tests') : x.why + ', and ' + y.why) : undefined);
        if (e.t === 'and') { if (known(a) && !a.v) return bool(false, a.why); if (known(b) && !b.v) return bool(false, b.why); if (known(a) && known(b)) return bool(true, both(a, b)); }
        else { if (known(a) && a.v) return bool(true, a.why); if (known(b) && b.v) return bool(true, b.why); if (known(a) && known(b)) return bool(false, both(a, b)); }
        return poison(a, b);
      }
      case 'endsin': {
        const v = this.ev(e.a); if (isBad(v)) return v;
        if (v.k !== 'num' && v.k !== 'end') throw new LangError('"ends in" needs a number');
        return bool(valMod(v, e.d.length) === BigInt(e.d));
      }
      case 'endsmod': {
        const v = this.ev(e.a); if (isBad(v)) return v;
        if (v.k !== 'num' && v.k !== 'end') throw new LangError('even and odd need a number');
        return bool(valMod(v, 1) % e.m === e.r);
      }
      case 'fn': { const v = this.ev(e.a); if (isBad(v)) return v; return FUNCS[e.f](v); }
    }
    throw new LangError('internal: unknown expression ' + e.t);
  }
  run(stmts) { for (const s of stmts) this.exec(s); }
  exec(s) {
    switch (s.t) {
      case 'input': {
        let v;
        if (Object.prototype.hasOwnProperty.call(this.inputs, s.name)) { v = inputValue(s.name, this.inputs[s.name]); this.inputsRead.add(s.name); }
        else if (s.e) { v = this.ev(s.e); if (!isBad(v)) v = { ...v, why: 'nothing came in for ' + s.name + ', so it used the stand-in written in the program' }; }
        else throw new LangError('line ' + s.line + ': input ' + s.name + ' needs a value from outside, like  --set ' + s.name + '=7, or a stand-in, like  input ' + s.name + ' = 7');
        if (this.counts.has(s.name) && !isBad(v)) v = count(toCount(v), v.why);
        this.env.set(s.name, v); return;
      }
      case 'set': {
        let v = this.ev(s.e);
        // a plain value set inside an if keeps the reason the if went that way, so  why x  can say it
        if (this.because.length && (s.e.t === 'num' || s.e.t === 'bool') && !v.why) v = { ...v, why: capWhy('set because ' + this.because[this.because.length - 1].replace(/^(set because )+/, '')) };
        if (s.decl === 'count') this.counts.add(s.name);
        if (this.counts.has(s.name) && !isBad(v)) v = count(toCount(v), v.why);
        this.env.set(s.name, v); return;
      }
      case 'show': { const v = this.ev(s.e); this.lastShown = v; this.emit(show(v, s.k ?? SHOW_DIGITS), whyText(v)); return; }
      case 'why': { const v = this.get(s.name, s.line); this.emit(s.name + ': ' + whyText(v)); return; }
      case 'sing': {
        const v = this.ev(s.e);
        if (v.k === 'restless' || v.k === 'unknown') { this.emit('♪ nothing to sing: ' + show(v), whyText(v)); return; }
        if (v.k !== 'num' && v.k !== 'end') throw new LangError('line ' + s.line + ': sing needs a number');
        const k = s.k ?? SING_DIGITS;
        const digits = v.k === 'num' && qint(v.q) && v.q.n >= 0n && !s.k ? String(v.q.n) : String(valMod(v, k)).padStart(k, '0');
        if (!this.quiet) this.out.push({ text: '♪ ' + (digits.length < k || (v.k === 'num' && qint(v.q) && v.q.n >= 0n && !s.k) ? digits : '…' + digits), why: SING_WHY + ' ' + plural(digits.length, 'note') + ', ' + (digits.length * NOTE_SEC).toFixed(1) + ' seconds.', sing: { digits } });
        return;
      }
      case 'if': {
        const c = this.ev(s.c), yes = this.truth(c, s.line), branch = yes ? s.body : s.else;
        if (!branch) return;
        this.because.push(c.why || (yes ? 'the test was yes' : 'the test was no'));
        try { this.run(branch); } finally { this.because.pop(); }
        return;
      }
      case 'repeat': {
        const n = this.ev(s.n);
        if (n.k === 'count' && !O.isFin(n.o)) throw new LangError('line ' + s.line + ': to repeat forever, write forever:');
        const k = wholeArg(n.k === 'count' ? num(Q(O.finVal(n.o))) : n, 'repeat');
        const t0 = Date.now();
        for (let i = 0n; i < k; i++) {
          if (Date.now() - t0 > this.limits.repeatMs) throw new LangError('line ' + s.line + ': repeat ran out of time after ' + i + ' rounds. To loop forever, write forever:');
          this.run(s.body);
        }
        return;
      }
      case 'forever': return runForever(this, s);
      case 'hunt': return runHunt(this, s);
    }
  }
}
// ───────────────────────── hunt: try a whole range, sort the answers ─────────────────────────
const HUNT_MAX = 2000;
const DEEP = 40;                       // how many digits deep "looking deeper" goes
function verdictOf(v) {               // a short label for what a shown value did
  switch (v.k) {
    case 'num': case 'end': case 'count': return 'settles';
    case 'bool': return v.v ? 'yes' : 'no';
    case 'restless': return v.ring ? 'ring of ' + v.ring : v.wild ? 'goes wild' : 'never settles';
    case 'unknown': return "can't see the end";
  }
  return '?';
}
function runHunt(m, s) {
  const lo = wholeArg(m.ev(s.lo), 'hunt from'), hi = wholeArg(m.ev(s.hi), 'hunt to');
  if (hi < lo) throw new LangError('line ' + s.line + ': a hunt needs "to" at least as big as "from"');
  if (hi - lo + 1n > BigInt(HUNT_MAX)) throw new LangError('line ' + s.line + ': a hunt can try at most ' + HUNT_MAX + ' numbers at once');
  const keepEnv = m.env, keepCounts = m.counts, keepOut = m.out, keepAtoms = ATOMS, keepShown = m.lastShown;
  const groups = new Map(), items = [], t0 = Date.now(); let outOfTime = false;
  try {
    const tail = s.end === null ? null : BigInt(s.end), shift = s.end === null ? 1n : pow10(s.end.length);
    for (let n = lo; n <= hi; n++) {
      const c = tail === null ? n : n * shift + tail;
      if (items.length && Date.now() - t0 > m.limits.huntMs) { outOfTime = true; break; }
      m.env = new Map(keepEnv); m.env.set(s.name, int(c)); m.counts = new Set(keepCounts); m.out = []; ATOMS = [];
      let label, last = null;
      m.lastShown = null;                  // only a show inside the hunt counts, not one before it
      try {
        m.run(s.body);
        last = m.lastShown;
        label = last ? verdictOf(last) : null;
      } catch (e) {
        if (e instanceof Unseen) label = "can't see the end";
        else if (e instanceof LangError && !/^line \d+: (I |expected|this line|nothing after|else needs)/.test(e.message)) label = 'stops with an error';
        else throw e;
      }
      m.lastShown = null;
      if (label === null) throw new LangError('line ' + s.line + ': a hunt needs a show line inside it, so it knows what to sort by');
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(c);
      const item = { c: String(c), group: label };
      if (last && last.k !== 'restless' && last.k !== 'unknown') item.value = show(last);
      if (last && last.wild) item.wild = last.wild;
      items.push(item);
    }
  } finally { m.env = keepEnv; m.counts = keepCounts; m.out = keepOut; ATOMS = keepAtoms; m.lastShown = keepShown; }
  const order = [...groups.keys()];
  const width = Math.max(...order.map((g) => g.length));
  const lines = order.map((g) => {
    const cs = groups.get(g);
    return '  ' + g.padEnd(width) + '  ' + String(cs.length).padStart(String(items.length).length) + '   ' + cs.slice(0, 8).join(', ') + (cs.length > 8 ? ', …' : '');
  });
  const head = 'hunt ' + s.name + ' from ' + lo + ' to ' + hi + (s.end !== null ? ' ends in ' + s.end : '') + ': tried ' + plural(items.length, 'number') + ', ' + plural(order.length, 'kind') + ' of answer' + (outOfTime ? '\n  (ran out of time after ' + s.name + ' = ' + items[items.length - 1].c + '; try a smaller range)' : '');
  if (!m.quiet) m.out.push({ text: head + '\n' + lines.join('\n'), why: 'each number was run on its own, from a fresh start. Every answer is the same kind of answer show gives, with the same proofs, except ring of N: that means every digit I looked at, ' + DEEP + ' deep, came round every N steps, which is what I saw, not a proof', hunt: { name: s.name, lo: String(lo), hi: String(hi), end: s.end, outOfTime, groups: order.map((g) => ({ label: g, count: groups.get(g).length })), items } });
}
class Unseen extends Error { constructor(v) { super('unseen'); this.v = v; } }

// ───────────────────────── the forever loop ─────────────────────────
function assignedIn(stmts, set = new Set()) {
  for (const s of stmts) {
    if (s.t === 'set') set.add(s.name);
    if (s.body) assignedIn(s.body, set);
    if (s.else) assignedIn(s.else, set);
  }
  return set;
}
function readsIn(e, set) {
  if (!e || typeof e !== 'object') return set;
  if (e.t === 'var') set.add(e.name);
  for (const k of ['a', 'b', 'c', 'e', 'n']) if (e[k] && typeof e[k] === 'object') readsIn(e[k], set);
  return set;
}
function allReads(stmts, set = new Set()) {
  for (const s of stmts) {
    if (s.e) readsIn(s.e, set); if (s.c) readsIn(s.c, set); if (s.n) readsIn(s.n, set);
    if (s.t === 'why') set.add(s.name);
    if (s.body) allReads(s.body, set); if (s.else) allReads(s.else, set);
  }
  return set;
}
// a count is "pure" in this loop if the only place it appears is n = n + (something without names)
function pureCounts(m, stmts, assigned) {
  const pure = new Set([...assigned].filter((v) => m.counts.has(v)));
  // what gets added may use counts the loop never changes: they are fixed numbers while it runs
  const noNames = (e) => [...readsIn(e, new Set())].every((v) => !assigned.has(v) && m.counts.has(v) && m.env.has(v) && m.env.get(v).k === 'count');
  (function walk(list) {
    for (const s of list) {
      const isStep = s.t === 'set' && pure.has(s.name) && s.e.t === 'bin' && s.e.op === '+' && s.e.a.t === 'var' && s.e.a.name === s.name && noNames(s.e.b);
      if (!isStep) {
        const r = new Set(); if (s.e) readsIn(s.e, r); if (s.c) readsIn(s.c, r); if (s.n) readsIn(s.n, r);
        if (s.t === 'why') r.add(s.name);
        for (const v of r) pure.delete(v);
        if (s.t === 'set') pure.delete(s.name);
      }
      if (s.body) walk(s.body); if (s.else) walk(s.else);
    }
  })(stmts);
  return pure;
}
function keyOf(v) {
  if (v.k === 'num') return 'n' + v.q.n + '/' + v.q.d;
  if (v.k === 'bool') return v.v ? 'y' : 'f';
  if (v.k === 'count') return 'c' + JSON.stringify(v.o.map(([e, c]) => [e, String(c)]));
  return null;
}
function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

function runForever(m, loop) {
  const body = loop.body;
  const assigned = assignedIn(body);
  const reads = allReads(body);
  for (const v of reads) if (!m.env.has(v) && !assigned.has(v)) throw new LangError('line ' + loop.line + ': ' + v + ' has no value yet');
  for (const v of assigned) if (!m.env.has(v)) {
    // a name first made inside the loop: fine, but it has no start value to reason from
  }
  // anything already unseen that the loop leans on poisons what the loop makes
  for (const v of reads) {
    const cur = m.env.get(v);
    if (cur && isBad(cur)) { for (const a of assigned) m.env.set(a, unknown('this loop leans on ' + v + ', and ' + v + ' ' + (cur.k === 'restless' ? 'never settles' : "is something I can't see the end of"))); return; }
  }
  const pure = pureCounts(m, body, assigned);
  const stateNames = [...assigned].filter((v) => !pure.has(v)).sort();
  const start = new Map(m.env);

  // ── B5 first: a count that only climbs ends at the top of its climb (checked before running, because running
  // f = f × f for real makes numbers too big to watch)
  if (countLoop(m, body, pure, start)) return;
  // ── A. just run it and watch for the whole state coming round again
  const A = watch(m, body, stateNames, pure, start);
  if (A.done) return;
  // ── A2. already at rest: one step leaves every value provably the same (an endless start that is its own answer)
  if (A.skipped && pure.size === 0 && alreadyStill(m, body, stateNames, start)) return;
  // ── B. reason about it as arithmetic
  let B = null;
  try { B = reason(m, body, assigned, pure, start, A); } catch (e) { if (!(e instanceof TooBig) && !(e instanceof NotPoly)) throw e; }
  if (B) return;
  // ── B2. towers: x = 3 ^ x and other loops with the loop's own number on top of a power
  if (towerLoop(m, body, pure, start)) return;
  // ── B3. towers on 2, 5, 10 …: x = 2 ^ x from an ordinary whole number
  if (bigTowerLoop(m, body, pure, start)) return;
  // ── B3b. x = x ^ x from a whole number of 2 or more
  if (selfPowerLoop(m, body, pure, start)) return;
  // ── B3c. x = 1 / (x + 2), x = 10 / x + 1 and other fractions of the loop's own number
  if (fractionLoop(m, body, pure, start)) return;
  // ── B3d. x = 2 ^ x + x, x = (x + 1) ^ x and other growing loops with the loop's own number in a power's top
  if (growingPowerLoop(m, body, pure, start)) return;
  // ── B4. loops that branch on their own last digits (if … is even / ends in …, else …)
  if (branchLoop(m, loop, pure, start)) return;
  // ── C. give up honestly
  m.env = new Map(start);
  const note = A.countTooBig
    ? 'after ' + plural(A.steps, 'step') + ' a count\'s power of forever had grown past what I can write down exactly, and it was still growing. If it keeps growing, the top of that climb is forever ^ forever, a number this language can\'t write yet'
    : 'I watched ' + plural(A.steps, 'step') + ' and the loop never came back to a state it had been in, and none of the rules I can prove things with fit this loop';
  for (const v of assigned) {
    if (pure.has(v)) continue;
    // the flag ends on the one value the loop can give it, yes or no (the LMArena agent, 2026-11-20: a lamp turned off
    // at step 3000 came out as yes, because this line always said yes)
    if (A.flagsYes.has(v)) { const to = oneWayFlags(body).get(v) === 'y'; m.env.set(v, bool(to, 'it became ' + (to ? 'yes' : 'no') + ' at step ' + A.flagsYes.get(v) + ' and nothing in the loop can turn it back', 'found at step ' + A.flagsYes.get(v))); }
    else m.env.set(v, unknown(note));
  }
  settlePureCounts(m, body, pure, start);
}

// ── B5. a count that only climbs ──
// One count n, remade each step from itself, numbers and counts the loop never changes. After forever a count is the
// top of its climb (the same rule that makes n = n + 1 end at forever). (Found by an explorer agent in a GitHub
// Codespace, November 2026.)
//  - n = a sum of products of n and ordinary whole numbers, like n × n or 3 × n + 1: if one step makes n bigger and
//    one more at the start makes the step at least 1 bigger, every later step is bigger too (all the parts only grow),
//    so n climbs past every ordinary number: forever.
//  - n = n × E with E an ordinary whole number of 2 or more, from a count past forever: each step multiplies the
//    front part (forever^a × c becomes forever^a × c × E) and leaves the rest, so the top is forever^(a + 1).
//  - n = n × E with E past forever: forever^a, forever^(a+1), … the top is forever ^ forever, which this
//    language can't write yet, so it says so.
function countLoop(m, body, pure, start) {
  const sets = body.filter((st) => st.t === 'set');
  if (sets.length !== 1 || body.length !== 1) return false;
  const st = sets[0], n = st.name;
  if (pure.has(n) || !m.counts.has(n) || !start.has(n) || start.get(n).k !== 'count') return false;
  const n0 = start.get(n).o, fixed = (v) => v !== n && m.counts.has(v) && start.has(v) && start.get(v).k === 'count';
  // finite climb: a polynomial in n with whole-number parts
  const fin = (e, x) => {
    if (e.t === 'num') { const q = Q(e.v); if (!qint(q) || q.n < 0n) return null; return q.n; }
    if (e.t === 'var') { if (e.name === n) return x; if (fixed(e.name) && O.isFin(start.get(e.name).o)) return O.finVal(start.get(e.name).o); return null; }
    if (e.t === 'bin' && (e.op === '+' || e.op === '*')) { const a = fin(e.a, x), b = fin(e.b, x); if (a === null || b === null) return null; return e.op === '+' ? a + b : a * b; }
    return null;
  };
  const uses = readsIn(st.e, new Set());
  if (O.isFin(n0) && uses.has(n)) {
    const x0 = O.finVal(n0), p0 = fin(st.e, x0), p1 = fin(st.e, x0 + 1n);
    if (p0 !== null && p1 !== null && p0 > x0 && p1 - p0 >= 1n) {
      m.env.set(n, count(O.omega, n + ' goes ' + x0 + ', ' + p0 + ', … and every step makes it bigger (one step from ' + x0 + ' adds ' + (p0 - x0) + ', and each step after adds at least that much), so it climbs past every ordinary number: after forever it is forever'));
      return true;
    }
  }
  // n = n × E, E fixed
  if (st.e.t === 'bin' && st.e.op === '*' && st.e.a.t === 'var' && st.e.a.name === n && n0.length) {
    let E; try { const r = readsIn(st.e.b, new Set()); if ([...r].some((v) => !fixed(v))) return false; E = toCount(evFixed(m, start, st.e.b)); } catch (e) { if (e instanceof LangError) return false; throw e; }
    if (O.isFin(E) && O.finVal(E) >= 2n && !O.isFin(n0)) {
      const top = [[n0[0][0] + 1, 1n]];
      m.env.set(n, count(top, 'each step multiplies the front part of ' + n + ' (' + O.show([n0[0]]) + ') by ' + O.finVal(E) + ' and leaves the rest alone, so it climbs ' + O.show(n0) + ', ' + O.show(O.mul(n0, E)) + ', … past every one of those: after forever it is ' + O.show(top)));
      return true;
    }
    if (!O.isFin(E)) {
      m.env.set(n, unknown(n + ' climbs ' + O.show(n0) + ', ' + O.show(O.mul(n0, E)) + ', ' + O.show(O.mul(O.mul(n0, E), E)) + ', … one more forever on top each step. The top of that climb is forever ^ forever, a number this language can\'t write yet'));
      return true;
    }
  }
  return false;
}

// ── B4. loops that branch on their own last digits ──
// The body is plain steps (x = sums and products of names and numbers) and if/else on "is even", "is odd" or
// "ends in …". A test only reads a few last digits, and the last k digits of a sum or product only need the last k
// digits of what goes in. So the last k digits of every name after one step depend only on their last k digits
// now: a machine with finitely many states, which must come round.
//  - If some name's last digits go round more than one value, that name never settles.
//  - If from step N on the digits the tests read never change, every test gives the same answer forever, so from
//    step N on the loop is the plain loop with those branches picked. Run N steps for real, then reason about that.
// (Found by an explorer agent in a GitHub Codespace, November 2026.)
function prefixWhy(v, pre) { return v.k === 'restless' || v.k === 'unknown' ? { ...v, desc: pre + v.desc } : { ...v, why: pre + (v.why || '') }; }
function branchLoop(m, loop, pure, start) {
  const body = loop.body;
  if (pure.size) return false;
  const assigned = assignedIn(body), names = [...new Set([...assigned, ...allReads(body)])].sort();
  const kinds = new Map();
  for (const v of names) {
    const cur = start.get(v);
    if (!cur || m.counts.has(v) || !(cur.k === 'end' || (cur.k === 'num' && tenIntegral(cur.q)))) return false;
    kinds.set(v, 'plain');
  }
  let hasIf = false, need = 1;
  // a test that reads only last digits: ends in …, is even / odd, and any mix of them with and, or, not.
  // d is how many last digits it reads; ev(st, M) answers it from the remainders mod M (M = 10^k, k >= d).
  const testOf = (c) => {
    const val = (p, st, M) => { const r = p.evalMod(st, M); if (r === null) throw new NotPoly(); return r; };
    if (c.t === 'endsin') { const Md = pow10(c.d.length), r = BigInt(c.d), p = toPoly(m, c.a, kinds); return { d: c.d.length, ev: (st, M) => val(p, st, M) % Md === r }; }
    if (c.t === 'endsmod') { const p = toPoly(m, c.a, kinds); return { d: 1, ev: (st, M) => val(p, st, M) % c.m === c.r }; }
    if (c.t === 'not') { const a = testOf(c.a); return { d: a.d, ev: (st, M) => !a.ev(st, M) }; }
    if (c.t === 'and' || c.t === 'or') {
      const a = testOf(c.a), b = testOf(c.b);
      return { d: Math.max(a.d, b.d), ev: c.t === 'and' ? (st, M) => { const x = a.ev(st, M), y = b.ev(st, M); return x && y; } : (st, M) => { const x = a.ev(st, M), y = b.ev(st, M); return x || y; } };
    }
    throw new NotPoly();
  };
  const comp = (list) => list.map((st) => {
    if (st.t === 'set') return { t: 'set', name: st.name, p: toPoly(m, st.e, kinds) };
    if (st.t === 'if') {
      const test = testOf(st.c);
      hasIf = true; need = Math.max(need, test.d);
      return { t: 'if', test, body: comp(st.body), else: st.else ? comp(st.else) : [] };
    }
    throw new NotPoly();
  });
  let prog;
  try { prog = comp(body); } catch (e) { if (e instanceof NotPoly) return false; throw e; }
  if (!hasIf) return false;
  // one step on remainders; picks collects the plain steps taken, in order
  const stepMod = (st, M, list, picks) => {
    for (const x of list) {
      if (x.t === 'set') { const r = x.p.evalMod(st, M); if (r === null) throw new NotPoly(); st.set(x.name, r); if (picks) picks.push(x); }
      else stepMod(st, M, x.test.ev(st, M) ? x.body : x.else, picks);
    }
  };
  const orbitAt = (k) => {
    const M = pow10(k); let st = new Map(names.map((v) => [v, valMod(start.get(v), k)]));
    const seen = new Map(), hist = [];
    for (let step = 0; ; step++) {
      const key = names.map((v) => st.get(v)).join(',');
      if (seen.has(key)) return { first: seen.get(key), period: step - seen.get(key), hist };
      if (step > LIMITS.orbit) return null;
      seen.set(key, step); hist.push(st);
      const nx = new Map(st); stepMod(nx, M, prog); st = nx;
    }
  };
  let o;
  try { o = orbitAt(need); } catch (e) { if (e instanceof NotPoly) return false; throw e; }
  if (!o) return false;
  const digitsWord = (k) => (k === 1 ? 'last digit' : 'last ' + k + ' digits');
  if (o.period === 1) {
    // from step N the digits the tests read are frozen, so the same branches are taken forever
    const N = o.first;
    if (N > 200) return false;
    const picks = []; stepMod(new Map(o.hist[N]), pow10(need), prog, picks);
    // run the first N steps for real
    m.quiet++;
    try { for (let i = 0; i < N; i++) m.run(body); } finally { m.quiet--; }
    for (const v of assigned) { const cur = m.env.get(v); if (cur.k === 'num' && (abs(cur.q.n) > m.limits.size || cur.q.d > m.limits.size)) { m.env = new Map(start); return false; } }
    const plain = picks.map((x) => x.name + ' = ' + x.p.text()).join(', then ');
    // rebuild real statements for the picked steps (same objects the parser made)
    const src = [];
    (function walk(list, cl) { list.forEach((y, i) => { const c = cl[i]; if (y.t === 'set') src.push([c, y]); else { walk(y.body, c.body); if (y.else) walk(y.else, c.else); } }); })(body, prog);
    const loopBody = picks.map((x) => src.find(([c]) => c === x)[1]);
    runForever(m, { body: loopBody, line: loop.line });
    const pre = 'every test in the loop reads only the ' + digitsWord(need) + ', and from step ' + N + ' on ' + (need === 1 ? 'it stays' : 'they stay') + ' the same, so every test gives the same answer forever and the loop only does ' + plain + '. Counting from step ' + N + ': ';
    for (const v of assigned) { const val = m.env.get(v); m.env.set(v, val ? prefixWhy(val, pre) : unknown(pre + 'no value')); }
    return true;
  }
  // the tests' digits keep changing: whatever goes round in its last digits never settles
  m.env = new Map(start);
  for (const v of assigned) {
    let found = null, looked = need;
    for (let k = need; k <= need + 8 && !found; k++) {
      let ok;
      try { ok = k === need ? o : orbitAt(k); } catch (e) { if (e instanceof NotPoly) break; throw e; }
      if (!ok) break;
      looked = k;
      const cyc = ok.hist.slice(ok.first).map((st) => st.get(v));
      if (cyc.some((x) => x !== cyc[0])) {
        const list = cyc.slice(0, 10).map((x) => String(x).padStart(k, '0')).join(', ') + (cyc.length > 10 ? ', …' : '');
        found = restless('every test in the loop reads only the last digits, so the ' + digitsWord(k) + ' of every name after a step ' + (k === 1 ? 'depends only on its last digit' : 'depend only on their last ' + k + ' digits') + ' before it. From step ' + ok.first + ' the ' + digitsWord(k) + ' of ' + v + (k === 1 ? ' goes' : ' go') + ' round ' + list + ' every ' + plural(ok.period, 'step') + ' and never ' + (k === 1 ? 'stops' : 'stop'));
      }
    }
    m.env.set(v, found || unknown('the ' + digitsWord(looked) + ' of ' + v + ' do stop changing, but I have no proof that the rest do'));
  }
  return true;
}

// a sum with one power in it and fixed numbers around it, in any order or bracketing (2 ^ x + 1 + 2, 3 + 2 ^ x):
// the power and the whole number C ≥ 0 the rest adds up to, or null
function towerAddend(e) {
  const terms = [], walk = (y) => { if (y.t === 'bin' && y.op === '+' && readsIn(y, new Set()).size) { walk(y.a); walk(y.b); } else terms.push(y); };
  walk(e);
  const pows = terms.filter((y) => y.t === 'bin' && y.op === '^' && readsIn(y, new Set()).size);
  if (pows.length !== 1) return null;
  let C = 0n;
  for (const y of terms) {
    if (y === pows[0]) continue;
    if (readsIn(y, new Set()).size) return null;
    let c; try { c = new Machine().ev(y); } catch (err) { return null; }
    if (c.k !== 'num' || !qint(c.q)) return null;
    C += c.q.n;
  }
  return C < 0n ? null : { pw: pows[0], C };
}

// ── B3. towers whose bottom has a 2 or 5 in it ──
// x = B ^ x with B an ordinary whole number of 2 or more (2, 5, 6, 10 …), from an ordinary whole number of 0 or more.
// Then every step is an ordinary whole number, and the numbers grow: B ^ x is bigger than x.  Once x is bigger than
// k, the last k digits of B ^ x only depend on the last k digits of x (k ≥ 2): on the 2-and-5 side B ^ x is a
// multiple of 2^k or 5^k (or B comes back to 1 after a number of steps that divides 2^k or 4 × 5^(k−1)), and on the
// other side B comes back to 1 after a number of steps that divides 10^k.  When two tops are bigger than k + 1 and
// share their last k digits, the powers share k + 1.  So once the last 2 digits stop changing, it settles.
// (Found by a fresh Claude Opus agent, x = 2 ^ x, and GitHub Copilot, x = 10 ^ x, in November 2026.)
function bigTowerLoop(m, body, pure, start) {
  const sets = body.filter((s) => s.t === 'set' && !pure.has(s.name));
  if (sets.length !== 1 || body.some((s) => s.t !== 'set')) return false;
  const v = sets[0].name;
  let e = sets[0].e;
  if (body.some((s) => s.t === 'set' && s.name !== v && !pure.has(s.name))) return false;
  // x = B ^ x, or with a fixed whole number C ≥ 0 added: x = B ^ x + C (the census, 12-09: x = 2 ^ x + 3 from 0)
  let C = 0n;
  if (e.t === 'bin' && e.op === '+') {
    const pc = towerAddend(e);
    if (!pc) return false;
    e = pc.pw; C = pc.C;
  }
  if (!(e.t === 'bin' && e.op === '^' && e.b.t === 'var' && e.b.name === v)) return false;
  if (readsIn(e.a, new Set()).size) return false;
  let b; try { b = new Machine().ev(e.a); } catch (err) { return false; }
  if (b.k !== 'num' || !qint(b.q) || b.q.n < 2n || unitBase(b)) return false;
  const B = b.q.n, x0v = start.get(v);
  if (x0v && !(x0v.k === 'num' && qint(x0v.q) && x0v.q.n >= 0n)) return false;
  // run the real numbers while they are small, until the next one, B ^ x, is at least 10^5; every later one is far bigger
  let x = x0v ? x0v.q.n : 0n, n = 0;
  while (lg(B) * Number(x) < 5) { x = B ** x + C; n++; if (n > 50) return false; }
  // from step n + 1 on every top is at least 10^5, more than any number of digits asked for
  const first = n + 1, M2 = 100n;
  const f = (r, K) => { const M = pow10(K); return mod(powmod(B, r + M, M) + C, M); };   // valid while the true top is ≥ K
  let r2 = mod(powmod(B, x, M2) + C, M2), s2 = first;
  const seen = new Map();
  while (!seen.has(r2)) { seen.set(r2, s2); r2 = f(r2, 2); s2++; }
  const period = s2 - seen.get(r2);
  m.env = new Map(start);
  const finish = (val) => { m.env.set(v, val); settlePureCounts(m, body, pure, start); return true; };
  if (period > 1) return finish(restless('the last 2 digits of ' + v + ' go round every ' + period + ' steps and never stop'));
  const settledAt = seen.get(r2);
  const digits = (N) => {
    if (N > 50000) throw new LangError('I can only work out the last 50000 digits of ' + v);
    const K = Math.max(N, 2), M = pow10(K);
    let r = mod(powmod(B, x, M) + C, M);
    for (let i = 0; i < K + 5 + (settledAt - first); i++) r = f(r, K);
    if (f(r, K) !== r) throw new LangError('internal: tower did not settle');
    return mod(r, pow10(N));
  };
  const plus = C ? ' + ' + C : '';
  const why = 'every step is a whole number, and they grow (' + B + ' ^ x' + plus + ' is bigger than x). The last 2 digits of ' + v + ' stop changing after step ' + settledAt + '. After that, every step locks in one more digit for good: when two tops are bigger than k + 1 and share their last k digits, ' + B + ' ^ those tops share k + 1' + (C ? ' (adding ' + C + ' to both keeps that)' : '') + '. So ' + v + ' settles, and after forever ' + v + ' = ' + B + ' ^ ' + v + plus;
  const val = endGeneric(digits, why); if (!C) val.selfPow = B; val.hugeTop = true;
  return finish(val);
}

// ── B3b. x = x ^ x ──
// From a whole number of 2 or more the numbers grow (x ^ x is bigger than x), so soon every x is at least k. Then the
// last k digits of x ^ x depend only on the last k digits of x (k ≥ 2): on the 2s side an even x ≥ k gives a multiple
// of 2^k, and an odd one only needs its exponent up to a number of steps that divides 2^k; on the 5s side the same with
// 5^k and 4 × 5^(k−1), which divides 10^k. So r → r ^ (r + 10^k), on the last k digits, is exact, and if those digits go
// round a ring of more than one value, x never settles. (Found by an explorer agent in a GitHub Codespace, Nov 2026.)
function selfPowerLoop(m, body, pure, start) {
  const sets = body.filter((st) => st.t === 'set' && !pure.has(st.name));
  if (sets.length !== 1 || body.some((st) => st.t !== 'set')) return false;
  const v = sets[0].name;
  let e = sets[0].e;
  // x = x ^ x, or with a fixed whole number C ≥ 0 added (the census, 12-09: x = x ^ x + 13 from 2)
  let C = 0n;
  if (e.t === 'bin' && e.op === '+') {
    const pc = towerAddend(e);
    if (!pc) return false;
    e = pc.pw; C = pc.C;
  }
  if (!(e.t === 'bin' && e.op === '^' && e.a.t === 'var' && e.a.name === v && e.b.t === 'var' && e.b.name === v)) return false;
  const x0v = start.get(v);
  // from 2 or more it grows; from 1 it grows only if something is added (1 ^ 1 + C = 1 + C)
  if (!x0v || !(x0v.k === 'num' && qint(x0v.q) && (x0v.q.n >= 2n || (x0v.q.n === 1n && C >= 1n)))) return false;
  if (x0v.q.n % 10n === 0n && C === 0n) {
    // x ends in 0, so x ^ x ends in at least x zeros, and x only grows: the last k digits are all 0 once x ≥ k
    m.env = new Map(start);
    m.env.set(v, num(Q0, v + ' ends in 0, so ' + v + ' ^ ' + v + ' ends in at least ' + v + ' zeros, and ' + v + ' grows every step. So every digit turns to 0 and stays 0: after forever ' + v + ' = 0 exactly'));
    settlePureCounts(m, body, pure, start);
    return true;
  }
  // run the real numbers until x is at least 100 (bigger than any digit count looked at below)
  let x = x0v.q.n, n = 0;
  while (x < 100n) { x = x ** x + C; n++; }
  const deep = 14, pers = [];
  let found = null;
  for (let k = 2; k <= deep; k++) {
    const M = pow10(k), seen = new Map(), vals = [];
    let r = mod(x, M), step = n;
    let cut = false;
    while (!seen.has(r)) { seen.set(r, step); vals.push(r); r = mod(powmod(r, r + M, M) + C, M); step++; if (step - n > 20000) { cut = true; break; } }
    if (cut) break;
    const first = seen.get(r), period = step - first;
    pers.push(period);
    if (period > 1 && !found) {
      const cyc = vals.slice(first - n).map((y) => String(y).padStart(k, '0'));
      found = { k, first, period, list: cyc.slice(0, 6).join(', ') + (cyc.length > 6 ? ', …' : '') };
    }
  }
  if (!found) return false;
  m.env = new Map(start);
  const deeper = ' Looking deeper, the last 2, 3, 4… digits take ' + pers.join(', ') + ' steps to come round';
  m.env.set(v, restless('every step is a whole number and they grow, so from step ' + n + ' on x is bigger than any digit count I look at, and then the last k digits of x ^ x' + (C ? ' + ' + C : '') + ' depend only on the last k digits of x. From step ' + found.first + ' the last ' + found.k + ' digits of ' + v + ' go round ' + found.list + ' every ' + plural(found.period, 'step') + ' and never stop.' + deeper));
  settlePureCounts(m, body, pure, start);
  return true;
}

// ── B3c. fractions of the loop's own number ──
// One name v, remade by + − × and / of v and fixed numbers (the census, 12-09: x = 1 / (x + 2), x = 10 / x + 1).
// While every number it divides by has no 2 or 5 in it, the last k digits of v after a step depend only on its last k
// digits before it: a fraction's last digits come from the last digits of its top and bottom. And whether a bottom has
// a 2 or 5 in it only depends on its last digit. So the loop runs on remainders, and
//  - a ring of more than one value in the last k digits means it never settles (the ring lemma), and
//  - if two numbers that share their last k digits always come out sharing k + g, for some g ≥ 1 (c / x with c ending
//    in g zeros, ten times x …), every step locks in one more digit for good, so it settles.
function fractionLoop(m, body, pure, start) {
  const sets = body.filter((st) => st.t === 'set' && !pure.has(st.name));
  if (sets.length !== 1 || body.length !== 1) return false;
  const v = sets[0].name, e = sets[0].e;
  const reads = (x) => readsIn(x, new Set()).has(v);
  let divides = false, ok = true;
  const fixed = new Map();                // fixed parts: their exact value
  (function walk(x) {
    if (!ok) return;
    if (!reads(x)) {
      if (readsIn(x, new Set()).size) { ok = false; return; }
      let c; try { c = new Machine().ev(x); } catch (err) { ok = false; return; }
      if (c.k !== 'num' || qmod(c.q, 10n) === null) { ok = false; return; }
      fixed.set(x, c.q); return;
    }
    if (x.t === 'var') return;
    if (x.t !== 'bin' || !['+', '-', '*', '/'].includes(x.op)) { ok = false; return; }
    if (x.op === '/' && reads(x.b)) divides = true;
    walk(x.a); walk(x.b);
  })(e);
  if (!ok || !divides) return false;
  const x0v = start.get(v);
  if (!x0v || x0v.k !== 'num' || qmod(x0v.q, 10n) === null) return false;
  // the rule on the last K digits; null when it would divide by something with a 2 or 5 in it
  const evm = (x, xr, M) => {
    if (fixed.has(x)) return qmod(fixed.get(x), M);
    if (x.t === 'var') return xr;
    const a = evm(x.a, xr, M); if (a === null) return null;
    const b = evm(x.b, xr, M); if (b === null) return null;
    if (x.op === '+') return mod(a + b, M);
    if (x.op === '-') return mod(a - b, M);
    if (x.op === '*') return mod(a * b, M);
    const inv = modInv(b, M); return inv === null ? null : mod(a * inv, M);
  };
  const t0 = Date.now();
  const orbit = (K) => {
    const M = pow10(K), seen = new Map(), list = []; let x = qmod(x0v.q, M);
    for (let step = 0; step <= LIMITS.orbit; step++) {
      if (x === null || (step % 256 === 255 && Date.now() - t0 > m.limits.ms)) return null;
      if (seen.has(x)) return { first: seen.get(x), period: step - seen.get(x), list };
      seen.set(x, step); list.push(x); x = evm(e, x, M);
    }
    return null;
  };
  // how many more digits two values that share their last k digits share after the step (see above)
  const INF = 1e9;
  const tensOf = (q) => (qzero(q) ? INF : tens(q.n));
  const gain = (x) => {
    if (!reads(x)) return INF;
    if (x.t === 'var') return 0;
    if (x.op === '+' || x.op === '-') return Math.min(gain(x.a), gain(x.b));
    if (x.op === '*') {
      if (fixed.has(x.a)) return Math.min(INF, gain(x.b) + tensOf(fixed.get(x.a)));
      if (fixed.has(x.b)) return Math.min(INF, gain(x.a) + tensOf(fixed.get(x.b)));
      return Math.min(gain(x.a), gain(x.b));
    }
    // a / b - a' / b' = (a (b' - b) + b (a - a')) / (b b'), and b, b' have no 2 or 5 in them
    if (!reads(x.b)) return gain(x.a);
    const top = fixed.has(x.a) ? tensOf(fixed.get(x.a)) : 0;
    return Math.min(gain(x.a), Math.min(INF, top + gain(x.b)));
  };
  m.env = new Map(start);
  const finish = (val) => { m.env.set(v, val); settlePureCounts(m, body, pure, start); return true; };
  const ring = (o, K) => o.list.slice(o.first, o.first + Math.min(o.period, 6)).map((r) => String(r).padStart(K, '0')).join(', ') + (o.period > 6 ? ', …' : '');
  const g = gain(e);
  if (g >= 1) {
    // step n and step n + 1 share at least n × g last digits, so step N already has the last N digits for good
    const digits = (N) => {
      if (N > 50000) throw new LangError('I can only work out the last 50000 digits of ' + v);
      const M = pow10(N); let x = qmod(x0v.q, M);
      for (let i = 0; i < N; i++) { x = evm(e, x, M); if (x === null) throw new LangError('internal: a fraction loop divided by a 2 or 5'); }
      return x;
    };
    if (orbit(1) === null) return false;      // it would divide by something with a 2 or 5 in it
    const why = 'every number ' + v + ' is divided by has no 2 or 5 in it, and when two values of ' + v + ' share their last k digits, one step makes them share at least ' + (g === 1 ? 'one more' : g + ' more') + '. So step n and step n + 1 share their last n digits, every step locks in one more digit for good, and ' + v + ' settles';
    return finish(endGeneric(digits, why));
  }
  for (let K = 1; K <= DEEP; K++) {
    const o = orbit(K);
    if (!o) return false;
    if (o.period > 1) return finish(restless((K === 1 ? 'the last digit' : 'the last ' + K + ' digits') + ' of ' + v + ' go' + (K === 1 ? 'es' : '') + ' round ' + ring(o, K) + ' every ' + o.period + ' steps and never stop (' + v + ' is only ever divided by numbers with no 2 or 5 in them, so after a step its last ' + (K === 1 ? 'digit only depends' : K + ' digits only depend') + ' on the last ' + (K === 1 ? 'digit' : K + ' digits') + ' before it)'));
  }
  return false;
}

// ── B3d. growing loops with the loop's own number in a power's top ──
// One name v, remade by + × ^ of v and whole numbers (no minus, no division), with v in the top of some power, like
// x = 2 ^ x + x, x = x ^ (x + 1) or x = (x + 1) ^ x + 9 (the census, 12-09). Such a rule only grows when its input
// grows (as long as no power has 0 at the bottom), so once one step goes up, every later one does too. Once every
// power's top is at least k, the last k digits of b ^ t only depend on the last k digits of b and of t (k ≥ 2: the
// powers of any number repeat after a number of steps that divides 10^k, and a 2 or 5 at the bottom is used up k
// times over). So the loop runs on remainders, and a ring of more than one value means it never settles.
function growingPowerLoop(m, body, pure, start) {
  const sets = body.filter((st) => st.t === 'set' && !pure.has(st.name));
  if (sets.length !== 1 || body.length !== 1) return false;
  const v = sets[0].name, e = sets[0].e;
  const reads = (x) => readsIn(x, new Set()).has(v);
  let ok = true, topHasV = false;
  const tops = [], bases = [];
  (function walk(x) {
    if (!ok) return;
    if (x.t === 'num') return;
    if (x.t === 'var') { if (x.name !== v) ok = false; return; }
    if (x.t !== 'bin' || !['+', '*', '^'].includes(x.op)) { ok = false; return; }
    if (x.op === '^') { tops.push(x.b); bases.push(x.a); if (reads(x.b)) topHasV = true; }
    walk(x.a); walk(x.b);
  })(e);
  if (!ok || !topHasV) return false;
  const x0v = start.get(v);
  if (!x0v || x0v.k !== 'num' || !qint(x0v.q) || x0v.q.n < 0n) return false;
  // each value as { lb, r }: lb is the exact value, or CAP when it is bigger (a lower bound, enough to check growth),
  // and r is its exact last DEEP digits. A power's last digits come from the exact top while the top is small, and
  // from the top's last digits once it is past CAP (far more than DEEP)
  const CAP = 10n ** 6n, MM = pow10(DEEP);
  const cap = (y) => (y < CAP ? y : CAP);
  const ev = (y, xv) => {
    if (y.t === 'num') return { lb: cap(y.v), r: mod(y.v, MM) };
    if (y.t === 'var') return xv;
    const a = ev(y.a, xv), b = ev(y.b, xv);
    if (y.op === '+') return { lb: cap(a.lb + b.lb), r: mod(a.r + b.r, MM) };
    if (y.op === '*') return { lb: cap(a.lb * b.lb), r: mod(a.r * b.r, MM) };
    const r = b.lb < CAP ? powmod(a.r, b.lb, MM) : powmod(a.r, b.r + MM, MM);
    let lb;
    if (a.lb <= 1n || b.lb === 0n) lb = a.lb === 0n ? (b.lb === 0n ? 1n : 0n) : 1n;
    else lb = b.lb >= 64n ? CAP : cap(a.lb ** b.lb);
    return { lb, r };
  };
  // the rule never gets smaller when its input grows, as long as no power has 0 at the bottom. So once one step goes
  // up from an exactly known value with every bottom at least 1, every later step goes up too
  let x = { lb: cap(x0v.q.n), r: mod(x0v.q.n, MM) }, n = 0, growing = false;
  const bottoms = (xv) => bases.every((y) => ev(y, xv).lb >= 1n);
  const topsBig = (xv) => tops.every((y) => ev(y, xv).lb >= 100n);
  while (!(growing && topsBig(x))) {
    const next = ev(e, x);
    if (!growing && x.lb < CAP && next.lb >= x.lb && bottoms(x)) growing = true;   // a capped next.lb is still a lower bound
    if (!growing && x.lb >= CAP) return false;
    x = next; n++;
    if (n > 40) return false;
  }
  x = x.r;
  const evm = (y, r, M) => {
    if (y.t === 'num') return mod(y.v, M);
    if (y.t === 'var') return r;
    const a = evm(y.a, r, M), b = evm(y.b, r, M);
    if (y.op === '+') return mod(a + b, M);
    if (y.op === '*') return mod(a * b, M);
    return powmod(a, b + M, M);          // valid because the true top is at least the number of digits
  };
  const t0 = Date.now(), pers = [];
  let found = null;
  for (let K = 2; K <= DEEP && !found; K++) {
    const M = pow10(K), seen = new Map(), vals = [];
    let r = mod(x, M), step = n;
    while (!seen.has(r)) {
      if (step - n > LIMITS.orbit || (step % 256 === 255 && Date.now() - t0 > m.limits.ms)) return false;
      seen.set(r, step); vals.push(r); r = evm(e, r, M); step++;
    }
    const first = seen.get(r), period = step - first;
    pers.push(period);
    if (period > 1) {
      const cyc = vals.slice(first - n).map((y) => String(y).padStart(K, '0'));
      found = { K, first, period, list: cyc.slice(0, 6).join(', ') + (cyc.length > 6 ? ', …' : '') };
    }
  }
  if (!found) return false;               // every depth stood still: no rule here proves the rest
  m.env = new Map(start);
  m.env.set(v, restless('every step is a whole number and, from step ' + n + ' on, never smaller than the one before, with every power\'s top past 100. Then the last k digits of each step only depend on the last k digits of the step before. From step ' + found.first + ' the last ' + found.K + ' digits of ' + v + ' go round ' + found.list + ' every ' + plural(found.period, 'step') + ' and never stop'));
  settlePureCounts(m, body, pure, start);
  return true;
}

// ── B2. towers ──
// One name v, remade each step by a rule that uses + − × and powers b ^ (…) where b has no 2 or 5 in it.
// Then the last k digits of v after a step depend only on its last k digits before it (k ≥ 2), so the loop can be
// run on remainders.  In the plain tower v = b ^ v there is more: when two tops share their last k digits, the
// powers share k + 1 (b comes back to 1 after a number of steps that divides 10^k).  So once the last 2 digits stop
// changing, every step locks in one more digit for good, and the loop settles.
const TOWER_DIGITS = 300;
function towerLoop(m, body, pure, start) {
  const sets = body.filter((s) => s.t === 'set' && !pure.has(s.name));
  if (sets.length !== 1 || body.some((s) => s.t !== 'set')) return false;
  const v = sets[0].name, e = sets[0].e;
  if (body.some((s) => s.t === 'set' && s.name !== v && !pure.has(s.name))) return false;
  let hasTower = false, ok = true;
  const reads = (x) => readsIn(x, new Set()).has(v);
  const evStart = (x) => { const mm = new Machine(); mm.env = new Map(start); return mm.ev(x); };
  const bases = new Map();
  (function walk(x) {
    if (!ok || !x || typeof x !== 'object') return;
    if (x.t === 'var' && x.name !== v) { const c = start.get(x.name); if (!c || (c.k !== 'num' && c.k !== 'end')) ok = false; return; }
    if (x.t === 'bin') {
      if (x.op === 'mod') { ok = false; return; }
      if (x.op === '/' && (reads(x.b) || readsIn(x.b, new Set()).size)) { ok = false; return; }
      if (x.op === '^') {
        if (reads(x.a) || !reads(x.b)) { if (reads(x.a)) ok = false; else { walk(x.a); walk(x.b); } }
        else {
          let b; try { b = evStart(x.a); } catch (err) { ok = false; return; }
          if (!unitBase(b)) { ok = false; return; }
          bases.set(x, b.q.n); hasTower = true;
        }
      }
      walk(x.a); walk(x.b); return;
    }
    if (x.t !== 'num' && x.t !== 'var') ok = false;
  })(e);
  if (!ok || !hasTower) return false;
  // the rule on remainders: x is v's last K digits
  const evm = (x, xr, K) => {
    const M = pow10(K);
    switch (x.t) {
      case 'num': return mod(x.v, M);
      case 'var': return x.name === v ? xr : valMod(start.get(x.name), K);
      case 'bin': {
        if (x.op === '^' && bases.has(x)) { const t = evm(x.b, xr, K); return t === null ? null : powmod(bases.get(x), t, M); }
        if (x.op === '/') { const c = evStart(x.b); if (c.k !== 'num' || qzero(c.q)) return null; const inv = qmod(qdiv(Q1, c.q), M); const a = evm(x.a, xr, K); return inv === null || a === null ? null : mod(a * inv, M); }
        const a = evm(x.a, xr, K), b = evm(x.b, xr, K); if (a === null || b === null) return null;
        if (x.op === '^') return valMod(evStart(x), K);   // a power with no v in it: a fixed number
        return x.op === '+' ? mod(a + b, M) : x.op === '-' ? mod(a - b, M) : mod(a * b, M);
      }
    }
    return null;
  };
  const x0v = start.get(v);
  if (x0v && x0v.k !== 'num' && x0v.k !== 'end') return false;
  const init = (K) => (x0v ? valMod(x0v, K) : 0n);
  const t0 = Date.now();
  const orbit = (K) => {
    const seen = new Map(), list = []; let x = init(K);
    for (let step = 0; step <= LIMITS.orbit; step++) {
      if (x === null || (step % 256 === 255 && Date.now() - t0 > m.limits.ms)) return null;
      if (seen.has(x)) return { first: seen.get(x), period: step - seen.get(x), list };
      seen.set(x, step); list.push(x); x = evm(e, x, K);
    }
    return null;
  };
  m.env = new Map(start);
  const o2 = orbit(2);
  if (!o2) return false;
  const ring = (o, K) => o.list.slice(o.first, o.first + Math.min(o.period, 6)).map((r) => String(r).padStart(K, '0')).join(', ') + (o.period > 6 ? ', …' : '');
  const finish = (val) => { m.env.set(v, val); settlePureCounts(m, body, pure, start); return true; };
  if (o2.period > 1) return finish(restless('the last 2 digits of ' + v + ' go round ' + ring(o2, 2) + ' every ' + o2.period + ' steps and never stop (after a step, the last 2 digits only depend on the last 2 digits before it)'));
  // the plain tower v = b ^ v: settles, digits by the lock-one-more rule
  if (e.t === 'bin' && e.op === '^' && bases.has(e) && e.b.t === 'var' && e.b.name === v) {
    const B = bases.get(e), r = o2.list[o2.first];
    const digits = (N) => {               // the fixed point's last N digits, one digit per step
      const M = pow10(Math.max(N, 2));
      let P = r, Y = powmod(B, r, M), T = powmod(B, 100n, M);
      for (let j = 2; j < N; j++) {
        const d = (Y / pow10(j)) % 10n;
        if (d) { let Td = 1n; for (let i = 0n; i < d; i++) Td = Td * T % M; Y = Y * Td % M; P += d * pow10(j); }
        let T10 = T; for (let i = 0; i < 9; i++) T10 = T10 * T % M; T = T10;
      }
      return mod(P, pow10(N));
    };
    const why = 'the last 2 digits of ' + v + ' stop changing ' + (o2.first === 0 ? 'right away' : 'after step ' + o2.first) + '. After that, every step locks in one more digit for good: when two tops share their last k digits, ' + B + ' ^ those tops share k + 1. So ' + v + ' settles, and after forever ' + v + ' = ' + B + ' ^ ' + v;
    const val = endGeneric(digits, why); val.selfPow = B;
    return finish(val);
  }
  // v only ever sits on top of such powers (x = 3 ^ x + 1, x = 3 ^ (x + 1), x = 7 × 3 ^ x …): the same lock-one-more
  // rule holds, so it settles.  Its digits come one at a time by putting the last j digits in, which is slower,
  // so it shows at most TOWER_DIGITS of them
  const outside = (x, top) => !x || typeof x !== 'object' ? false : x.t === 'var' ? x.name === v && !top
    : x.t === 'bin' ? (bases.has(x) ? outside(x.a, top) || outside(x.b, true) : outside(x.a, top) || outside(x.b, top)) : false;
  // more generally (found by an explorer agent, Nov 2026, with x = 3 ^ x − 10 × x): count how many digits each part
  // gains when two values of v share their last k digits (k ≥ 2). v gains 0; a fixed number gains as many as you like;
  // b ^ (top) gains one more than its top; a sum the least of its parts; a part times a fixed number with t zeros on
  // the end gains t more. If the whole rule gains at least 1, every step locks in one more digit, so it settles.
  const INF = 1e9;
  const gain = (x) => {
    if (!reads(x)) return INF;
    if (x.t === 'var') return 0;
    if (x.t === 'bin') {
      if (bases.has(x)) return Math.min(INF, gain(x.b) + 1);
      if (x.op === '+' || x.op === '-') return Math.min(gain(x.a), gain(x.b));
      if (x.op === '/') return gain(x.a);
      if (x.op === '*') {
        const fixedTens = (y) => { let c; try { c = evStart(y); } catch (err) { return 0; } if (c.k !== 'num' || qzero(c.q)) return c.k === 'num' ? INF : 0; return tens(c.q.n); };
        if (!reads(x.a)) return Math.min(INF, gain(x.b) + fixedTens(x.a));
        if (!reads(x.b)) return Math.min(INF, gain(x.a) + fixedTens(x.b));
        return Math.min(gain(x.a), gain(x.b));
      }
    }
    return 0;
  };
  if (!outside(e, false) || gain(e) >= 1) {
    const r = o2.list[o2.first];
    let known = r, have = 2;                // the fixed point's last `have` digits
    const digits = (N) => {
      if (N > TOWER_DIGITS) throw new LangError('I can only work out the last ' + TOWER_DIGITS + ' digits of ' + v);
      while (have < N) { known = evm(e, known, have + 1); have++; }
      return mod(known, pow10(N));
    };
    const why = 'the last 2 digits of ' + v + ' stop changing ' + (o2.first === 0 ? 'right away' : 'after step ' + o2.first) + '. After that, every step locks in one more digit for good: ' + v + ' only sits on top of powers of numbers with no 2 or 5 in them' + (outside(e, false) ? ' or is multiplied by a number ending in 0' : '') + ', and when two tops share their last k digits, the powers share k + 1' + (outside(e, false) ? ' (and ten times two numbers that share k digits share k + 1)' : '') + '. So ' + v + ' settles';
    const val = endGeneric(digits, why); val.maxDigits = TOWER_DIGITS;
    return finish(val);
  }
  // other rules: look deeper for a ring that never stops; if every depth settles, say so honestly
  const settled = [2];
  for (let K = 3; K <= DEEP; K++) {
    const o = orbit(K);
    if (!o) break;
    if (o.period > 1) return finish(restless('the last ' + K + ' digits of ' + v + ' go round ' + ring(o, K) + ' every ' + o.period + ' steps and never stop'));
    settled.push(K);
  }
  return finish(unknown('the last ' + (settled.length > 1 ? '2 to ' + settled[settled.length - 1] : '2') + ' digits of ' + v + ' each stop changing, but I have no rule that proves every digit after them does too'));
}

// a straight-line rule v = sum(a_vw × w) + c_v: its fixed point, as exact fractions, when there is exactly one
// (1 − A has a determinant with no 2 or 5 in it, so no other endless numbers are left alone either)
function affineFixed(group, G) {
  const n = group.length, M = [];
  for (const v of group) {
    const row = group.map(() => Q0); let c = Q0;
    for (const { c: k, e } of G.get(v).t.values()) {
      const names = Object.keys(e);
      if (names.length === 0) c = qadd(c, k);
      else if (names.length === 1 && e[names[0]] === 1 && group.includes(names[0])) { const j = group.indexOf(names[0]); row[j] = qadd(row[j], k); }
      else return null;
    }
    M.push([...row.map((x, j) => qsub(group.indexOf(v) === j ? Q1 : Q0, x)), c]);
  }
  let det = Q1;
  for (let col = 0; col < n; col++) {
    let piv = -1; for (let r = col; r < n; r++) if (!qzero(M[r][col])) { piv = r; break; }
    if (piv < 0) return null;
    if (piv !== col) { [M[piv], M[col]] = [M[col], M[piv]]; det = qneg(det); }
    det = qmul(det, M[col][col]);
    const inv = qdiv(Q1, M[col][col]); M[col] = M[col].map((x) => qmul(x, inv));
    for (let r = 0; r < n; r++) if (r !== col && !qzero(M[r][col])) { const f = M[r][col]; M[r] = M[r].map((x, j) => qsub(x, qmul(f, M[col][j]))); }
  }
  const unit = (q) => tenIntegral(q) && q.n % 2n !== 0n && q.n % 5n !== 0n;
  if (!unit(det)) return null;
  const sol = new Map(group.map((v, i) => [v, M[i][n]]));
  for (const q of sol.values()) if (!tenIntegral(q)) return null;
  return sol;
}

// a few steps by hand, comparing whole states by proof instead of by digits (for starts that are endless numbers)
function alreadyStill(m, body, stateNames, start) {
  const before = m.out.length;
  const undo = () => { m.env = new Map(start); m.out.length = before; return false; };
  const sameState = (x, y) => stateNames.every((v) => {
    const a = x.get(v), b = y.get(v); if (!a || !b) return false;
    const q = equal(a, b); return q.k === 'bool' && q.v && (q.tag === 'proved' || (a.k !== 'end' && b.k !== 'end'));
  });
  const hist = [new Map(start)];
  let hit = null;
  for (let step = 1; step <= 4 && !hit; step++) {
    try { m.run(body); } catch (e) { if (e instanceof LangError || e instanceof Unseen || e instanceof TooBig || e instanceof NotPoly) return undo(); throw e; }
    const now = new Map(m.env);
    for (let j = 0; j < hist.length; j++) if (sameState(hist[j], now)) { hit = { first: j, period: step - j }; break; }
    hist.push(now);
  }
  if (!hit) return undo();
  const { first, period } = hit;
  const how = ' (worked out from the rule each number obeys, not from digits)';
  const whyLoop = period === 1
    ? (first === 0 ? 'one step of the loop gives back exactly what it started with' : 'after step ' + first + ' the loop changes nothing any more') + how + ', so nothing changes forever'
    : 'from step ' + first + ' the loop comes back to the same state every ' + period + ' steps' + how + ', forever';
  const final = new Map(start);
  for (const v of stateNames) {
    const vals = hist.slice(first, first + period).map((h) => h.get(v));
    const same = period === 1 || vals.every((x) => { const q = equal(x, vals[0]); return q.k === 'bool' && q.v; });
    if (same) { const x = { ...vals[0] }; x.why = whyLoop; if (x.k === 'bool') x.tag = 'proved'; final.set(v, x); }
    else final.set(v, restless(whyLoop + ', and ' + v + ' goes round ' + vals.map((x) => show(x)).join(', ') + ' without end'));
  }
  if (m.out.length > before) m.out.push({ text: '… and so on, forever', why: 'a show inside a forever loop prints its first few steps only' });
  m.env = final; return true;
}

// flags that the loop can only ever set to one fixed yes/no
function oneWayFlags(body) {
  const seen = new Map();
  (function walk(list) {
    for (const s of list) {
      if (s.t === 'set') { const k = s.e.t === 'bool' ? (s.e.v ? 'y' : 'n') : 'x'; seen.set(s.name, seen.has(s.name) && seen.get(s.name) !== k ? 'x' : k); }
      if (s.body) walk(s.body); if (s.else) walk(s.else);
    }
  })(body);
  return seen;
}

// How many different states can the loop be in? When every name the loop changes is only ever set to
// (something) mod N, with N a plain number, or to yes / no, each name can hold at most N + 1 values (its start, then
// 0 … N − 1), so the whole state must come back within the product of those counts, plus one step. Then watching
// that long is enough to see it come round. (The LMArena agent, 2026-11-20: x = (x + 1) mod 10007 said "can't see
// the end" because the watch stopped at 4000 steps.) Returns that count, or 0 when some name isn't held in like this.
const BOOLISH = new Set(['bool', 'not', 'and', 'or', 'eq', 'cmp', 'endsin', 'endsmod']);
function stateCount(body, stateNames) {
  const room = new Map();
  let ok = true;
  (function walk(list) {
    for (const s of list) {
      if (s.t === 'set') {
        const e = s.e;
        let n = 0n;
        if (e && e.t === 'bin' && e.op === 'mod' && e.b.t === 'num' && e.b.v > 0n) n = e.b.v + 1n;
        else if (e && (BOOLISH.has(e.t) || (e.t === 'fn' && e.f === 'palindrome'))) n = 3n;
        if (!n) ok = false;
        else room.set(s.name, room.has(s.name) ? (room.get(s.name) > n ? room.get(s.name) : n) : n);
      } else if (s.t !== 'if') ok = false;     // only plain sets and ifs: no inner loops, no shows
      if (s.body) walk(s.body); if (s.else) walk(s.else);
    }
  })(body);
  if (!ok) return 0;
  let total = 1n;
  for (const v of stateNames) { if (!room.has(v)) return 0; total *= room.get(v); if (total > 10n ** 9n) return 0; }
  return Number(total) + 1;
}

function watch(m, body, stateNames, pure, start) {
  const res = { done: false, steps: 0, flagsYes: new Map() };
  const held = stateCount(body, stateNames);
  const maxSteps = held > m.limits.steps ? Math.min(held, m.limits.orbit) : m.limits.steps;
  const oneWay = oneWayFlags(body);
  for (const v of stateNames) { const cur = m.env.get(v); if (cur && keyOf(cur) === null) { res.skipped = true; return res; } }
  const seen = new Map(), hist = [];
  const t0 = Date.now();
  const snap = () => { const ks = stateNames.map((v) => (m.env.has(v) ? keyOf(m.env.get(v)) : '?')); return ks.includes(null) ? null : ks.join('|'); };
  const pureNow = () => { const o = new Map(); for (const v of pure) o.set(v, m.env.get(v)); return o; };
  let hit = null;
  m.quiet++;
  const shown = [];
  try {
    for (let step = 0; step <= maxSteps; step++) {
      const key = snap();
      if (key === null) break;
      if (seen.has(key)) { hit = { first: seen.get(key), again: step }; break; }
      seen.set(key, step); hist.push({ env: new Map(m.env), pure: pureNow() });
      if (step === maxSteps || Date.now() - t0 > m.limits.ms) break;
      let tooBig = false;
      if (step < 4) { m.quiet--; const before = m.out.length; try { m.run(body); } finally { m.quiet++; } shown.push(...m.out.splice(before)); }
      else m.run(body);
      res.steps = step + 1;
      for (const v of stateNames) {
        const cur = m.env.get(v);
        if (!cur) continue;               // a name the loop hasn't given a value yet (a breaker agent, 2026-11-19: this crashed)
        if (cur.k === 'num' && (abs(cur.q.n) > m.limits.size || cur.q.d > m.limits.size)) tooBig = true;
        if (cur.k === 'bool' && oneWay.get(v) === (cur.v ? 'y' : 'n') && !res.flagsYes.has(v)) {
          const was = start.get(v); if (!was || was.k !== 'bool' || was.v !== cur.v) res.flagsYes.set(v, step + 1);
        }
      }
      if (tooBig) break;
    }
  } catch (e) {
    m.quiet--;
    if (e instanceof Unseen) { m.env = new Map(start); res.unseen = e.v; return res; }
    if (e instanceof CountTooBig) { m.env = new Map(start); res.countTooBig = true; return res; }
    throw e;
  }
  m.quiet--;
  if (shown.length) { for (const s of shown) m.out.push(s); m.out.push({ text: '… and so on, forever', why: 'a show inside a forever loop prints its first few steps only' }); }
  if (!hit) { m.env = new Map(start); return res; }
  // the whole state came back: from here the loop repeats itself exactly, forever
  const { first, again } = hit, period = again - first;
  const cyc = hist.slice(first, again);
  const final = new Map(hist[first].env);
  const whyLoop = period === 1
    ? 'after step ' + first + ' the loop changes nothing any more, so nothing changes forever'
    : 'from step ' + first + ' the loop comes back to the same state every ' + period + ' steps, forever';
  for (const v of stateNames) {
    const vals = cyc.map((h) => h.env.get(v));
    const same = vals.every((x) => keyOf(x) === keyOf(vals[0]));
    if (same) { const x = { ...vals[0] }; x.why = whyLoop; if (x.k === 'bool') x.tag = 'proved'; final.set(v, x); }
    else {
      const list = vals.slice(0, 6).map((x) => show(x)).join(', ') + (vals.length > 6 ? ', …' : '');
      final.set(v, restless(whyLoop + ', and ' + v + ' goes round ' + list + ' without end'));
    }
  }
  for (const v of pure) {
    const a = hist[first].pure.get(v).o, b = m.env.get(v).o;
    if (O.cmp(a, b) === 0) final.set(v, count(a, whyLoop));
    else final.set(v, count(O.add(a, O.mul(O.lsub(b, a), O.omega)), 'it goes up by ' + O.show(O.lsub(b, a)) + (period === 1 ? ' every step' : ' every ' + period + ' steps') + ' and never stops, so after forever it has passed every ordinary number'));
  }
  m.env = final; res.done = true; return res;
}

// work out an expression from the values before the loop (used for counts the loop never changes)
function evFixed(m, start, e) { const k = new Machine(); k.env = new Map(start); k.counts = new Set(m.counts); return k.ev(e); }
// counts that only ever do n = n + c at the top of the loop body
function settlePureCounts(m, body, pure, start) {
  for (const v of pure) {
    let per = O.zero, ok = true;
    for (const s of body) {
      if (s.t === 'set' && s.name === v) per = O.add(per, toCount(evFixed(m, start, s.e.b)));
      else if (assignedIn([s]).has(v)) ok = false;
    }
    const from = start.get(v).o;
    if (!ok) m.env.set(v, unknown('this count only goes up some of the time, and I could not work out how often'));
    else if (!per.length) m.env.set(v, start.get(v));
    else m.env.set(v, count(O.add(from, O.mul(per, O.omega)), 'it goes up by ' + O.show(per) + ' every step and never stops, so after forever it has passed every ordinary number'));
  }
}

// ── B. arithmetic reasoning ──
class NotPoly extends Error {}
function toPoly(m, e, kinds) {
  switch (e.t) {
    case 'num': return Poly.num(Q(e.v));
    case 'var': if (kinds.get(e.name) !== 'plain' && kinds.get(e.name) !== 'newplain') throw new NotPoly(); return Poly.name(e.name);
    case 'bin': {
      if (e.op === 'mod' || e.op === '^') throw new NotPoly();
      const a = toPoly(m, e.a, kinds), b = toPoly(m, e.b, kinds);
      if (e.op === '+') return a.add(b);
      if (e.op === '-') return a.sub(b);
      if (e.op === '*') return a.mul(b);
      const c = b.constant(); if (!c || qzero(c)) throw new NotPoly();
      const inv = qdiv(Q1, c); if (!tenIntegral(inv)) throw new NotPoly();
      return a.scale(inv);
    }
  }
  throw new NotPoly();
}

function reason(m, body, assigned, pure, start, A) {
  // kinds of the names the loop touches
  const kinds = new Map();
  const reads = allReads(body);
  for (const v of new Set([...assigned, ...reads])) {
    const cur = start.get(v);
    if (pure.has(v)) kinds.set(v, 'purecount');
    else if (!cur) kinds.set(v, 'new');
    else if (cur.k === 'num' || cur.k === 'end') kinds.set(v, m.counts.has(v) ? 'count' : 'plain');
    else if (cur.k === 'bool') kinds.set(v, 'flag');
    else kinds.set(v, 'other');
  }
  // walk the body: build "what one step does" as polynomials, and collect the watchers
  const cur = new Map();               // name -> Poly in terms of the values at the start of the step
  const F = (v) => cur.get(v) || Poly.name(v);
  const watchers = [];                 // {cond, flag, to} or {cond, count, by}
  const oneWay = oneWayFlags(body);
  const condOf = (c) => {
    const sub = (e) => toPoly(m, e, kinds).subst(cur);
    if (c.t === 'endsin') return { kind: 'ends', p: sub(c.a), m: pow10(c.d.length), r: BigInt(c.d), text: 'ends in ' + c.d };
    if (c.t === 'endsmod') return { kind: 'ends', p: sub(c.a), m: 10n, rs: [0n, 2n, 4n, 6n, 8n].map((x) => x + c.r), text: c.r ? 'is odd' : 'is even' };
    if (c.t === 'eq') return { kind: 'eq', p: sub(c.a).sub(sub(c.b)) };
    throw new NotPoly();
  };
  for (const s of body) {
    if (s.t === 'set') {
      const k = kinds.get(s.name);
      if (k === 'purecount') continue;
      if (k === 'new') kinds.set(s.name, 'newplain');
      else if (k !== 'plain' && k !== 'newplain') throw new NotPoly();
      cur.set(s.name, toPoly(m, s.e, kinds).subst(cur));
    } else if (s.t === 'if' && !s.else && s.body.length === 1 && s.body[0].t === 'set') {
      const t = s.body[0], k = kinds.get(t.name);
      if ((k === 'flag' || k === 'new') && t.e.t === 'bool' && oneWay.get(t.name) !== 'x' && !reads.has(t.name)) watchers.push({ cond: condOf(s.c), flag: t.name, to: t.e.v });
      else if (k === 'purecount') watchers.push({ cond: condOf(s.c), count: t.name, by: toCount(evFixed(m, start, t.e.b)) });
      else throw new NotPoly();
    } else throw new NotPoly();
  }
  // one watcher per name: two ifs that both change the same count or flag can't be read one at a time (the LMArena
  // agent, 2026-11-20: with two ifs on n, the last one won and n = forever came out as exactly 0)
  // Several ifs may set the same flag to the same value: they are read together below.
  const counted = watchers.filter((w) => w.count).map((w) => w.count);
  if (new Set(counted).size !== counted.length) throw new NotPoly();
  for (const w of watchers) if (w.flag && watchers.some((o) => o.flag === w.flag && o.to !== w.to)) throw new NotPoly();
  const names = [...new Set([...cur.keys()].flatMap((v) => [v, ...cur.get(v).names()]))];
  for (const w of watchers) for (const v of w.cond.p.names()) if (!names.includes(v)) names.push(v);
  for (const v of names) if (kinds.get(v) !== 'plain' && kinds.get(v) !== 'newplain') throw new NotPoly();
  const sysStart = new Map(start);
  for (const v of names) if (kinds.get(v) === 'newplain') sysStart.set(v, num(Q0));
  const sys = new System(names, F, sysStart);
  const info = sys.classifyAll();

  // write the results back
  m.env = new Map(start);
  for (const v of cur.keys()) m.env.set(v, info.get(v).value);
  const flagDone = new Set();
  for (const w of watchers) {
    if (w.flag) {
      // all the ifs that set this flag (one value): yes if any test ever holds, unchanged if none ever does
      if (flagDone.has(w.flag)) continue; flagDone.add(w.flag);
      const rs = watchers.filter((o) => o.flag === w.flag).map((o) => sys.everTrue(o.cond));
      const hit = rs.find((x) => x.ever === true);
      const r = hit || (rs.every((x) => x.ever === false) ? { ever: false, why: rs.map((x) => x.why).join('; and ') } : rs.find((x) => x.ever === undefined));
      const was = start.get(w.flag);
      if (A.flagsYes.has(w.flag)) m.env.set(w.flag, bool(w.to, 'it happened at step ' + A.flagsYes.get(w.flag) + ', and nothing in the loop can turn it back', 'found at step ' + A.flagsYes.get(w.flag)));
      else if (r.ever === true) m.env.set(w.flag, bool(w.to, r.why, 'proved'));
      else if (r.ever === false) { if (was) m.env.set(w.flag, bool(was.v, r.why, 'proved')); else m.env.set(w.flag, unknown('this name is never given a value: ' + r.why)); }
      else m.env.set(w.flag, unknown(r.why));
    } else {
      const r = sys.everTrue(w.cond);
      // a count that goes up only when the test holds
      const from = start.get(w.count).o;
      if (r.ever === undefined) m.env.set(w.count, unknown(r.why));
      else if (r.inCycle > 0) m.env.set(w.count, count(O.add(O.add(from, O.mul(w.by, O.fin(BigInt(r.before)))), O.mul(w.by, O.omega)), r.why + ', so it goes up without end'));
      else m.env.set(w.count, count(O.add(from, O.mul(w.by, O.fin(BigInt(r.before)))), r.why + ', so it goes up exactly ' + plural(r.before, 'time')));
    }
  }
  const watched = new Set(watchers.filter((w) => w.count).map((w) => w.count));
  for (const s of body) if (s.t === 'set' && watched.has(s.name)) { m.env = new Map(start); throw new NotPoly(); }
  settlePureCounts(m, body.filter((s) => s.t === 'set'), new Set([...pure].filter((v) => !watched.has(v))), start);
  return true;
}

const STATS = { orbitWalks: 0 };   // how many fresh digit walks were run (tests check that repeats are reused)
class System {
  constructor(names, F, start) {
    this.names = names; this.F = new Map(names.map((v) => [v, F(v)])); this.start = start;
    this.info = new Map();
  }
  init(v, k) { return valMod(this.start.get(v), k); }
  closure(vs) {
    const out = new Set(vs), todo = [...vs];
    while (todo.length) { const v = todo.pop(); for (const d of this.F.get(v).names()) if (!out.has(d)) { out.add(d); todo.push(d); } }
    return [...out].sort();
  }
  // run the closed set of names on remainders only, until the remainders come round again
  orbit(vs, M, k, visit) {
    const cl = this.closure(vs);
    // the last orbit walked is kept, so many tests on the same digits (80 ifs setting one flag, from the LMArena
    // agent, 2026-11-20) replay it instead of walking up to 200,000 states again for each test
    const ck = cl.join(',') + '|' + M + '|' + k, c = this.orbitCache;
    if (c && c.ck === ck) { if (visit && c.res) c.states.forEach((st, i) => visit(st, i)); return c.res; }
    STATS.orbitWalks++;
    let st = new Map(cl.map((v) => [v, mod(this.init(v, k), M)]));
    const seen = new Map(), states = []; let step = 0;
    for (;;) {
      const key = cl.map((v) => st.get(v)).join(',');
      if (seen.has(key)) { const res = { first: seen.get(key), period: step - seen.get(key), cl }; this.orbitCache = { ck, states, res }; return res; }
      if (step > LIMITS.orbit) { this.orbitCache = { ck, states: null, res: null }; return null; }
      seen.set(key, step); states.push(st);
      if (visit) visit(st, step);
      const nx = new Map();
      for (const v of cl) { const r = this.F.get(v).evalMod(st, M); if (r === null) { this.orbitCache = { ck, states: null, res: null }; return null; } nx.set(v, r); }
      st = nx; step++;
    }
  }
  // the first n remainders of one name
  digitsAfter(vs, k, steps) {
    const M = pow10(k), cl = this.closure(vs);
    let st = new Map(cl.map((v) => [v, this.init(v, k)]));
    for (let i = 0; i < steps; i++) { const nx = new Map(); for (const v of cl) nx.set(v, this.F.get(v).evalMod(st, M)); st = nx; }
    return st;
  }
  sccs() {
    const idx = new Map(), low = new Map(), on = new Set(), stack = [], out = []; let n = 0;
    const visit = (v) => {
      idx.set(v, n); low.set(v, n); n++; stack.push(v); on.add(v);
      for (const w of this.F.get(v).names()) {
        if (!idx.has(w)) { visit(w); low.set(v, Math.min(low.get(v), low.get(w))); }
        else if (on.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
      }
      if (low.get(v) === idx.get(v)) { const c = []; let w; do { w = stack.pop(); on.delete(w); c.push(w); } while (w !== v); out.push(c); }
    };
    for (const v of this.names) if (!idx.has(v)) visit(v);
    return out;                        // what a group leans on comes before it
  }
  classifyAll() {
    for (const group of this.sccs()) {
      let res;
      try { res = this.classify(group); } catch (e) { if (!(e instanceof TooBig)) throw e; res = null; }
      if (!res) res = this.byCycling(group);
      for (const v of group) this.info.set(v, res.get(v));
    }
    return this.info;
  }
  // facts about a name: {type, value, conv(n) = how many last digits are surely final after n steps}
  constInfo(v) { const x = this.start.get(v); return { type: 'const', value: x, conv: () => Infinity }; }
  classify(group) {
    const out = new Map();
    if (group.length === 1) {
      const v = group[0], f = this.F.get(v), deps = [...f.names()].filter((d) => d !== v);
      const self = f.names().has(v);
      if (self && deps.length === 0 && f.sub(Poly.name(v)).isZero()) { out.set(v, this.constInfo(v)); return out; }
      const depInfo = deps.map((d) => this.info.get(d));
      if (!self) {
        // v is remade from other names each step
        if (depInfo.some((i) => i.type !== 'const' && i.type !== 'settled')) return null;
        const value = this.evalAtLimits(f);
        const conv = (n) => (n < 1 ? 0 : Math.min(...depInfo.map((i) => i.conv(n - 1)), Infinity));
        out.set(v, { type: depInfo.every((i) => i.type === 'const') ? 'settled' : 'settled', value: withWhy(value, v + ' is remade each step from ' + deps.join(', ') + ', and ' + (deps.length === 1 ? 'that settles' : 'those settle') + ', so it settles too'), conv });
        if (!deps.length) out.get(v).conv = (n) => (n < 1 ? 0 : Infinity);
        return out;
      }
      // substitute names that never change
      let g = f;
      const sub = new Map();
      for (const d of deps) { const i = this.info.get(d); if (i.type === 'const' && i.value.k === 'num') sub.set(d, Poly.num(i.value.q)); }
      if (sub.size) g = f.subst(sub);
      const rest = [...g.names()].filter((d) => d !== v);
      if (rest.length === 0) { const r = this.selfMap(v, g); if (r) { out.set(v, r); return out; } return null; }
      // v = v + T(others)
      const T = g.sub(Poly.name(v));
      if (!T.names().has(v)) { const r = this.adder(v, T); if (r) { out.set(v, r); return out; } return null; }
      // v = v × G(others)
      const r = this.multiplier(v, g); if (r) { out.set(v, r); return out; }
      // v = v + (pieces that may use v, each carrying something that goes to 0)
      const r2 = this.adder(v, T, true); if (r2) { out.set(v, r2); return out; }
      // v = a × v + (others), a a multiple of 10
      const r3 = this.contract(v, g); if (r3) { out.set(v, r3); return out; }
      // a polynomial in v whose other parts are fixed endless numbers from earlier loops
      const r4 = this.fixedPartsMap(v, g); if (r4) { out.set(v, r4); return out; }
      return null;
    }
    return this.groupPull(group);
  }
  evalAtLimits(p) {                    // put the settled values into a polynomial
    let total = num(Q0);
    for (const { c, e } of p.t.values()) {
      let term = num(c);
      for (const k in e) { const val = this.info.get(k).value; for (let i = 0; i < e[k]; i++) term = arith('*', term, val); }
      total = arith('+', total, term);
    }
    return total;
  }
  // one name, one step rule that only uses itself
  selfMap(v, g) {
    const x0 = this.start.get(v);
    const u = g.uni(v);
    // a plain counter: x = x + d
    if (u.length === 2 && qeq(u[1], Q1) && !qzero(u[0])) {
      return { type: 'restless', value: restless(v + ' moves by ' + showPlain(num(u[0])) + ' every step, so its last digits never stop changing'), counter: { step: u[0] } };
    }
    const o = this.orbit([v], 10n, 1);
    if (!o) return null;
    if (o.period === 1) {
      const N = o.first, r = this.digitsAfter([v], 1, N).get(v);
      const slope = g.deriv(v).evalMod(new Map([[v, r]]), 10n);
      if (slope === 0n) {
        // each step from N on locks at least one more digit
        const conv = (n) => (n < N ? 0 : n - N + 1);
        const sys = this;
        const modfn = (k) => sys.digitsAfter([v], k, N + k).get(v);
        const P = U.trim(u.map((c, i) => (i === 1 ? qsub(c, Q1) : c)));      // g(L) − L
        const rule = v + ' = ' + g.text();
        const root = rationalRoots(P).find((q) => tenIntegral(q) && qmod(q, 10n) === r);
        const how = 'from step ' + N + ' on its last digit stays ' + r + ', and from there every step locks at least one more digit for good (near a number ending in ' + r + ', the rule ' + rule + ' shrinks any difference by a factor of ten)';
        if (root) {
          const res = { type: 'settled', value: num(root, how + '. The only number ending in ' + r + ' that the rule leaves alone is ' + showPlain(num(root))), conv };
          if (u.length === 2 && qzero(u[0]) && x0.k === 'num') res.geo = { ratio: u[1], first: x0.q };   // x = c × x
          return res;
        }
        if (P.length >= 2) {
          // the limit L has P(L) = 0.  A factor (q×L − p) whose last digit is 1, 3, 7 or 9 can be divided away
          let PP = P;
          for (const rho of rationalRoots(P)) {
            const last = mod(rho.d * r - rho.n, 10n);
            if (last % 2n === 0n || last === 5n) continue;
            for (;;) { const [q, rem] = U.div(PP, [Q(-rho.n), Q(rho.d)]); if (rem.length || q.length < 2) break; PP = q; }
          }
          const keep = PP.slice(); P.length = 0; P.push(...keep);
          // is it a number we already have, in disguise?  try small mixes of each known endless number,
          // and keep one only if the rule provably leaves it alone and it ends in the right digit
          for (const known of ATOMS) for (const c1 of [1n, -1n, 2n, -2n]) for (const c0 of [0n, 1n, -1n, 2n, -2n]) {
            const cand = [Q(c0), Q(c1)];
            if (U.evalMod(cand, known.mod(1), 10n) !== r) continue;
            let acc = [];
            for (let i = u.length - 1; i >= 0; i--) acc = U.rem(U.add(U.mul(acc, cand), [u[i]]), known.P);
            if (U.add(acc, U.scale(U.rem(cand, known.P), Q(-1n))).length) continue;
            const name = (c0 === 0n ? '' : c0 + (c1 > 0n ? ' + ' : ' − ')) + (c0 === 0n && c1 < 0n ? '−' : '') + (abs(c1) === 1n ? '' : abs(c1) + ' × ') + known.label;
            return { type: 'settled', value: endAtom(known, cand, how + '. It is exactly ' + name + ': that number ends in ' + r + ' and the rule leaves it alone, and only one number can do both'), conv };
          }
          const lead = P[P.length - 1];
          const atom = { id: ++atomSeq, P: U.scale(P, qdiv(Q1, lead)), mod: null, label: 'the number ' + v + ' settled to (…' + String(modfn(6)).padStart(6, '0') + ')' };
          const base = endGeneric(modfn); atom.mod = base.mod; ATOMS.push(atom);
          const val = endAtom(atom, [Q0, Q1], how + '. It is not a fraction. It is the one endless number ending in ' + r + ' that the rule leaves alone');
          return { type: 'settled', value: val, conv };
        }
        return { type: 'settled', value: endGeneric(modfn, how), conv };
      }
    }
    return null;
  }
  // v = a × v + T(others), with a a whole number that is a multiple of 10 and the others settled. Each step
  // multiplies the gap to the limit by a (so one more digit locks per step) and adds the gap T still has to its own
  // limit. Once T's last k digits are final, k more steps make v's last k digits final. The limit L has L = a × L + T*,
  // so L = T* ÷ (1 − a), and 1 − a ends in 1 or 9, so that division has an exact 10-adic answer.
  // (Found by an explorer agent in a GitHub Codespace, November 2026: y = 10 × y + x, with x an endless number.)
  contract(v, g) {
    let a = Q0; const T = new Poly();
    for (const { c, e } of g.t.values()) {
      if (e[v]) { if (e[v] !== 1 || Object.keys(e).length !== 1) return null; a = qadd(a, c); }
      else T.put(e, c);
    }
    if (a.d !== 1n || a.n === 0n || a.n % 10n !== 0n) return null;
    const deps = [...T.names()], di = deps.map((d) => this.info.get(d));
    if (!deps.length || !di.every((i) => i && (i.type === 'const' || i.type === 'settled'))) return null;
    const x0 = this.start.get(v);
    if (!x0 || !(x0.k === 'end' || (x0.k === 'num' && tenIntegral(x0.q)))) return null;
    const lim = this.evalAtLimits(T);
    if (!(lim.k === 'end' || (lim.k === 'num' && tenIntegral(lim.q)))) return null;
    for (const { c } of T.t.values()) if (!tenIntegral(c)) return null;
    const oneMinus = qsub(Q1, a);
    const value = arith('*', lim, num(qdiv(Q1, oneMinus)));
    if (value.k !== 'num' && value.k !== 'end') return null;
    const cT = (n) => Math.min(...di.map((i) => i.conv(n)));
    const conv = (n) => { const h = Math.floor(n / 2); return Math.min(n - h, cT(h)); };
    const why = v + ' = ' + g.text() + ': each step multiplies the gap to the answer by ' + showPlain(num(a)) + ', a multiple of 10, so once ' + deps.join(', ') + (deps.length === 1 ? ' settles' : ' settle') + ', one more digit locks for good every step. The only number the rule leaves alone is ' + (oneMinus.n < 0n ? '−' : '') + (T.t.size > 1 ? '(' + T.text() + ')' : T.text()) + ' ÷ ' + showPlain(num(Q(abs(oneMinus.n), oneMinus.d)));
    return { type: 'settled', value: withWhy(value, why), conv };
  }
  // v = a polynomial in v whose other names are fixed endless numbers (made by earlier loops). Work on the last k
  // digits: the fixed names are just their last k digits. If from step N the last digit stays r and the rule's slope at
  // r ends in 0, then near r the rule shrinks any difference by a factor of ten, so every step locks one more digit.
  // (Found by an explorer agent in a GitHub Codespace, Nov 2026: y = −7 + 70 × y − 8 × y × y − 3 × x, x endless.)
  fixedPartsMap(v, g) {
    const deps = [...g.names()].filter((d) => d !== v);
    if (!deps.length) return null;
    for (const d of deps) { const i = this.info.get(d); if (!i || i.type !== 'const' || !(i.value.k === 'end' || (i.value.k === 'num' && tenIntegral(i.value.q)))) return null; }
    for (const { c } of g.t.values()) if (!tenIntegral(c)) return null;
    const x0 = this.start.get(v);
    if (!x0 || !(x0.k === 'end' || (x0.k === 'num' && tenIntegral(x0.q)))) return null;
    const stAt = (k, r) => new Map([[v, r], ...deps.map((d) => [d, valMod(this.info.get(d).value, k)])]);
    let r = valMod(x0, 1); const seen = new Map(); let step = 0;
    while (!seen.has(r)) { seen.set(r, step); r = g.evalMod(stAt(1, r), 10n); if (r === null) return null; step++; }
    if (step - seen.get(r) !== 1) return null;
    const N = seen.get(r);
    if (g.deriv(v).evalMod(stAt(1, r), 10n) !== 0n) return null;
    const modfn = (k) => { const M = pow10(k); let x = valMod(x0, k); for (let i = 0; i < N + k; i++) x = g.evalMod(stAt(k, x), M); return x; };
    const conv = (n) => (n < N ? 0 : n - N + 1);
    const why = 'from step ' + N + ' on its last digit stays ' + r + ', and from there every step locks at least one more digit for good (' + deps.join(', ') + (deps.length === 1 ? ' is' : ' are') + ' fixed while this loop runs, and near a number ending in ' + r + ' the rule ' + v + ' = ' + g.text() + ' shrinks any difference by a factor of ten)';
    return { type: 'settled', value: endGeneric(modfn, why), conv };
  }
  // v = v + T, where T uses other names only
  adder(v, T, selfToo) {
    const deps = [...T.names()].filter((d) => d !== v), di = deps.map((d) => this.info.get(d));
    const isZero = (i) => (i.type === 'const' || i.type === 'settled') && i.value.k === 'num' && qzero(i.value.q);
    let conv;
    if (!selfToo && di.every((i) => i.type === 'const' || i.type === 'settled')) {
      const lim = this.evalAtLimits(T);
      if (lim.k === 'num' && !qzero(lim.q)) return { type: 'restless', value: restless('each step adds something that closes in on ' + showPlain(lim) + ', not on 0, so ' + v + ' never stops moving') };
      if (!(lim.k === 'num' && qzero(lim.q))) return null;
      conv = (n) => Math.min(...di.map((i) => i.conv(n)));
    } else {
      // some pieces never settle, but every piece is multiplied by something that goes to 0
      const per = [];
      for (const { e } of T.t.values()) {
        const z = Object.keys(e).filter((k) => k !== v).map((k) => this.info.get(k)).filter(isZero);
        if (!z.length) return null;
        per.push((n) => Math.max(...z.map((i) => i.conv(n))));
      }
      conv = (n) => Math.min(...per.map((f) => f(n)));
    }
    const sys = this;
    const stepsFor = (k) => { let n = 0; while (conv(n) < k) { n++; if (n > 5_000_000) throw new TooBig(); } return n; };
    const modfn = (k) => sys.digitsAfter([v], k, stepsFor(k)).get(v);
    const how = 'what gets added each step (' + T.text() + ') settles to 0, and here a sum settles as soon as its pieces do';
    // exact answer when every piece shrinks by a fixed factor each step
    let exact = !selfToo && this.start.get(v).k === 'num' ? this.start.get(v).q : null;
    const tele = selfToo ? null : this.telescope(v, T);
    if (tele) return { type: 'settled', value: num(tele.q, how + '. More than that: ' + tele.text + ' is the same after every step, so the total is exactly ' + showPlain(num(tele.q))), conv };
    if (exact) for (const { c, e } of T.t.values()) {
      if (!Object.keys(e).length) { exact = null; break; }
      let ratio = Q1, first = c;
      for (const k in e) {
        const i = this.info.get(k);
        if (!i.geo) { exact = null; break; }
        for (let j = 0; j < e[k]; j++) { ratio = qmul(ratio, i.geo.ratio); first = qmul(first, i.geo.first); }
      }
      if (!exact) break;
      exact = qadd(exact, qdiv(first, qsub(Q1, ratio)));
    }
    if (exact && tenIntegral(exact)) return { type: 'settled', value: num(exact, how + '. The pieces shrink by a fixed factor each step, so the total is exactly ' + showPlain(num(exact))), conv };
    return { type: 'settled', value: endGeneric(modfn, how), conv };
  }
  // v = v + f × t(n), with f = f × G(n) going to 0 and n a counter: look for A with  v + A(n) × f  never changing
  telescope(v, T) {
    let f = null; const tn = new Poly();
    for (const { c, e } of T.t.values()) {
      const zs = Object.keys(e).filter((k) => this.info.get(k).mult);
      if (zs.length !== 1 || e[zs[0]] !== 1 || (f && f !== zs[0])) return null;
      f = zs[0]; const ne = { ...e }; delete ne[f]; tn.put(ne, c);
    }
    if (!f) return null;
    const G = this.info.get(f).mult.G, ns = new Set([...tn.names(), ...G.names()]);
    if (ns.size !== 1) return null;
    const n = [...ns][0], ci = this.info.get(n);
    if (!ci.counter) return null;
    const s0 = this.start.get(v), f0 = this.start.get(f), n0 = this.start.get(n);
    if (s0.k !== 'num' || f0.k !== 'num' || n0.k !== 'num') return null;
    const t = tn.uni(n), g = G.uni(n), d = ci.counter.step;
    const D = t.length - g.length; if (D < 0 || D > 12) return null;
    // columns: (n+d)^j × G(n) − n^j ;  want  sum a_j col_j = −t
    const shift = [d, Q1]; const cols = []; let pw = [Q1];
    for (let j = 0; j <= D; j++) { const col = U.add(U.mul(pw, g), U.scale(Array(j).fill(Q0).concat([Q1]), Q(-1n))); cols.push(col); pw = U.mul(pw, shift); }
    const rows = Math.max(t.length, ...cols.map((c) => c.length));
    const M = []; for (let i = 0; i < rows; i++) M.push(cols.map((c) => c[i] || Q0).concat([qneg(t[i] || Q0)]));
    const piv = []; let r = 0;
    for (let c = 0; c <= D && r < rows; c++) {
      let p = r; while (p < rows && qzero(M[p][c])) p++;
      if (p === rows) continue;
      [M[r], M[p]] = [M[p], M[r]];
      const inv = qdiv(Q1, M[r][c]); M[r] = M[r].map((x) => qmul(x, inv));
      for (let i = 0; i < rows; i++) if (i !== r && !qzero(M[i][c])) { const k = M[i][c]; M[i] = M[i].map((x, jj) => qsub(x, qmul(k, M[r][jj]))); }
      piv.push(c); r++;
    }
    for (let i = r; i < rows; i++) if (!qzero(M[i][D + 1])) return null;
    const a = Array(D + 1).fill(Q0); piv.forEach((c, i) => { a[c] = M[i][D + 1]; });
    let An0 = Q0; for (let j = D; j >= 0; j--) An0 = qadd(qmul(An0, n0.q), a[j]);
    const total = qadd(s0.q, qmul(An0, f0.q));
    if (!tenIntegral(total)) return null;
    const A = new Poly(); a.forEach((c, j) => { if (!qzero(c)) A.put(j ? { [n]: j } : {}, c); });
    return { q: total, text: v + ' + (' + A.text() + ') × ' + f };
  }
  // v = v × G(others)
  multiplier(v, g) {
    const parts = [];
    for (const { c, e } of g.t.values()) { if (e[v] !== 1) return null; const ne = { ...e }; delete ne[v]; parts.push({ c, e: ne }); }
    const G = new Poly(); for (const { c, e } of parts) G.put(e, c);
    const deps = [...G.names()];
    const x0 = this.start.get(v);
    if (x0.k === 'num' && qzero(x0.q)) return this.constInfo(v);
    // how many tens does one round of the multipliers give?  (works when they are counters or fixed)
    if (!deps.every((d) => { const i = this.info.get(d); return i.counter || i.type === 'const'; })) return null;
    const o = this.orbit(deps.length ? deps : [v], 10n, 1);
    if (!o) return null;
    let twos = 0, fives = 0; const first = o.first, period = o.period;
    this.orbit(deps.length ? deps : [v], 10n, 1, (st, step) => {
      if (step < first) return;
      const val = G.evalMod(st, 10n);
      if (val % 2n === 0n) twos++; if (val % 5n === 0n) fives++;
    });
    const gain = Math.min(twos, fives);
    if (gain < 1) return null;
    const conv = (n) => Math.floor(Math.max(0, n - first) / period) * gain;
    return {
      type: 'settled', conv, mult: { G },
      value: num(Q0, 'every ' + plural(period, 'step') + ' it gets multiplied by at least ' + plural(gain, 'more ten') + ', so one digit after another turns to 0 and stays 0'),
    };
  }
  // several names feeding each other
  groupPull(group) {
    for (const v of group) for (const d of this.F.get(v).names()) if (!group.includes(d)) { const i = this.info.get(d); if (!(i.type === 'const' && i.value.k === 'num')) return null; }
    const sub = new Map();
    for (const v of group) for (const d of this.F.get(v).names()) if (!group.includes(d)) sub.set(d, Poly.num(this.info.get(d).value.q));
    const G = new Map(group.map((v) => [v, this.F.get(v).subst(sub)]));
    const o = this.orbit(group, 10n, 1);
    if (!o || o.period !== 1) return null;
    const N = o.first, r = this.digitsAfter(group, 1, N);
    const n = group.length;
    let J = group.map((v) => group.map((w) => G.get(v).deriv(w).evalMod(r, 10n)));
    let P = J;
    const mul = (A, B) => A.map((row, i) => B[0].map((_, j) => row.reduce((s, _, k) => (s + A[i][k] * B[k][j]) % 10n, 0n)));
    for (let i = 1; i < n; i++) P = mul(P, J);
    if (!P.every((row) => row.every((x) => x === 0n))) return null;
    const conv = (s) => (s < N ? 0 : Math.floor((s - N) / n) + 1);
    const out = new Map();
    const exact = affineFixed(group, G);
    for (const v of group) {
      if (exact) {
        out.set(v, { type: 'settled', conv, value: num(exact.get(v), 'from step ' + N + ' on the last digits of ' + group.join(', ') + ' stop changing, and from there every ' + plural(n, 'step') + ' locks at least one more digit of each for good. Each step is a straight-line rule, and it leaves exactly one set of numbers alone, so the limit is exactly that') });
        continue;
      }
      const modfn = (k) => this.digitsAfter(group, k, N + n * k).get(v);
      out.set(v, { type: 'settled', conv, value: endGeneric(modfn, 'from step ' + N + ' on the last digits of ' + group.join(', ') + ' stop changing, and from there every ' + plural(n, 'step') + ' locks at least one more digit of each for good') });
    }
    return out;
  }
  // digits in the biggest whole number the loop starts from or uses
  bigDigits() {
    let d = 0;
    const see = (q) => { if (q && q.n !== undefined) { const n = q.n < 0n ? -q.n : q.n; d = Math.max(d, String(n).length, String(q.d).length); } };
    for (const v of this.start.values()) if (v && v.k === 'num') see(v.q);
    for (const p of this.F.values()) if (p && p.t) for (const { c } of p.t.values()) see(c);
    return Math.min(d, 400);
  }
  // a ring that is proved to keep its length at every depth. v's step may use v, fixed numbers, and names that are
  // proved to settle (whole numbers, fractions or endless numbers); its last digit goes round a ring of n. Once the
  // other names' last k digits have frozen, v's last k digits follow one fixed rule, so either of these proves it:
  //  - slopes: the step's slopes at the n ring digits multiply to a number ending in 0. Then n steps done in a row
  //    map the numbers ending in the ring's first digit into themselves and pull any two of them at least one digit
  //    closer, so they leave exactly one number alone, its ring is n long at every depth, and v falls into it. (The
  //    contraction rule, run on n steps at once.)
  //  - exact return: doing the step n times gives back v itself, whatever the other names are (checked as algebra).
  //    Then the last k digits come back every n steps at every depth, and they can't come back sooner, because the
  //    last digit takes n steps.
  ringProof(v, n) {
    const f = this.F.get(v);
    for (const d of this.closure([v])) if (d !== v) { const i = this.info.get(d); if (!(i && (i.type === 'const' || i.type === 'settled') && (i.value.k === 'num' || i.value.k === 'end'))) return null; }
    const states = [];
    const o = this.orbit([v], 10n, 1, (st) => states.push(st));
    if (!o || o.period !== n) return null;
    const ring = states.slice(o.first), digits = ring.map((st) => st.get(v));
    // the other names must already be frozen on their last digit round the ring (settled names end up frozen)
    for (const d of o.cl) if (d !== v && !ring.every((st) => st.get(d) === ring[0].get(d))) return null;
    const slope = f.deriv(v);
    let prod = 1n;
    for (const st of ring) { const s = slope.evalMod(st, 10n); if (s === null) { prod = null; break; } prod = (prod * s) % 10n; }
    if (prod === 0n) return 'And that is proved: the slopes of the step at ' + digits.join(', ') + ' multiply to a number ending in 0, so every ' + plural(n, 'step') + ' pin at least one more digit for good, and ' + v + ' is going round a ring of ' + n + ' endless numbers forever';
    // exact return: only a step of degree 1 in v can come back to v itself
    try {
      if (n > 64 || [...f.t.values()].some(({ e }) => (e[v] || 0) > 1)) return null;
      let g = Poly.name(v);
      for (let i = 0; i < n; i++) g = f.subst(new Map([[v, g]]));
      if (!g.sub(Poly.name(v)).isZero()) return null;
    } catch (e) { if (e instanceof TooBig) return null; throw e; }
    return 'And that is proved: doing the step ' + plural(n, 'time') + ' in a row gives back exactly ' + v + ', whatever it was, and its last digit only comes back after all ' + n + ', so ' + v + ' is going round a ring of ' + n + ' endless numbers forever';
  }
  // no proof of settling: look for proof of NOT settling (last digits going round), else say so
  byCycling(group) {
    const out = new Map();
    for (const v of group) {
      let found = null, looked = 0;
      // a big number in the loop can hide what happens below its own digits, so look at least that deep
      const reach = Math.max(9, this.bigDigits() + 9);
      for (let k = 1; k <= reach && !found; k++) {
        const vals = []; const o = this.orbit([v], pow10(k), k, (st) => vals.push(st.get(v)));
        if (!o) break;
        looked = k;
        const cyc = vals.slice(o.first);
        if (!cyc.every((x) => x === cyc[0])) {
          const list = cyc.slice(0, 6).map((x) => String(x).padStart(k, '0')).join(', ') + (cyc.length > 6 ? ', …' : '');
          // look deeper: how long do the last 1, 2, 3… digits take to come round?  (a ring keeps one number; a liar grows late)
          const pers = []; for (let j = 1; j <= Math.max(DEEP, k + 9); j++) { const oj = j === k ? o : this.orbit([v], pow10(j), j, () => {}); if (!oj) break; pers.push(oj.period); if (oj.period > 3000) break; }
          const same = pers.every((x) => x === pers[0]);
          let run = 0; while (run < pers.length && pers[run] === pers[0]) run++;
          const deeper = pers.length < 3 ? '' : !same && run >= DEEP
            ? '. Looking deeper, the last 1 to ' + run + ' digits come round every ' + plural(pers[0], 'step') + ', and the next ones take ' + pers.slice(run).join(', ') + ' steps'
            : same
            ? '. Looking deeper, the last 1 to ' + pers.length + ' digits all come round every ' + plural(pers[0], 'step') + ' too. ' + (this.ringProof(v, pers[0]) || 'As far as I can see, ' + v + ' is going round a ring of ' + pers[0] + ' endless numbers')
            : '. Looking deeper, the last 1, 2, 3… digits take ' + pers.join(', ') + ' steps to come round';
          // when most of those digits never move, name the one that does
          const strs = cyc.map((x) => String(x).padStart(k, '0'));
          let t = 0; while (t < k - 1 && strs.every((x) => x[k - 1 - t] === strs[0][k - 1 - t])) t++;
          const lead = t >= 6
            ? 'the last ' + t + ' digits of ' + v + ' stay put, but the digit to their left goes round ' + strs.slice(0, 10).map((x) => x[k - 1 - t]).join(', ') + (strs.length > 10 ? ', …' : '') + ' every ' + plural(o.period, 'step') + ' and never stops'
            : null;
          if (lead) found = restless(lead + deeper);
          else found = restless((k === 1 ? 'the last digit of ' + v + ' goes round ' : 'the last ' + k + ' digits of ' + v + ' go round ') + list + ' every ' + plural(o.period, 'step') + (k === 1 ? ' and never stops' : ' and never stop') + deeper);
          if (pers.length >= 3) { if (same) found.ring = pers[0]; else found.wild = pers; }
        }
      }
      out.set(v, found ? { type: 'restless', value: found } : { type: 'unknown', value: unknown(looked ? 'the last ' + plural(looked, 'digit') + ' of ' + v + ' do stop changing, but I have no proof that the rest do' : 'I found no rule that fits ' + v) });
    }
    return out;
  }
  // does a test ever hold on some step?  -> {ever: true|false|undefined, why, before, inCycle}
  everTrue(cond) {
    const vs = [...cond.p.names()];
    const check = (M, k) => {
      let before = 0, inCycle = 0, firstHit = -1; const hits = [];
      const o = this.orbit(vs, M, k, (st, step) => { const r = cond.p.evalMod(st, M); hits.push(cond.kind === 'eq' ? r === 0n : cond.rs ? cond.rs.includes(r) : r === cond.r); });
      if (!o) return null;
      hits.forEach((h, i) => { if (h) { if (firstHit < 0) firstHit = i; if (i < o.first) before++; else inCycle++; } });
      return { o, before, inCycle, firstHit, total: hits.length };
    };
    if (cond.kind === 'ends') {
      const k = String(cond.m).length - 1, c = check(cond.m, k);
      if (!c) return { why: 'the last digits take too long to come round for me to check them all' };
      const cover = (k === 1 ? 'the last digit comes' : 'the last ' + k + ' digits come') + ' round again every ' + plural(c.o.period, 'step') + ', so ' + plural(c.total, 'case') + ' cover forever';
      if (c.firstHit < 0) return { ever: false, before: 0, inCycle: 0, why: cover + ', and none of them ' + cond.text };
      return { ever: true, before: c.before, inCycle: c.inCycle, why: cover + ', and it first ' + cond.text + ' at step ' + c.firstHit };
    }
    // two things being equal: if their last digits (or remainders) never match, they never match
    for (const [M, k, label] of [[10n, 1, 'last digit'], [100n, 2, 'last 2 digits'], [1000n, 3, 'last 3 digits'], [7n, 1, 'remainders on dividing by 7'], [9n, 1, 'remainders on dividing by 9'], [11n, 2, 'remainders on dividing by 11'], [13n, 2, 'remainders on dividing by 13'], [16n, 4, 'remainders on dividing by 16']]) {
      let c = null;
      try { c = M % 10n === 0n ? check(M, k) : this.checkOther(cond, vs, M); } catch (e) { c = null; }
      if (c && c.firstHit < 0) return { ever: false, before: 0, inCycle: 0, why: 'the ' + label + ' of the two sides come round again every ' + plural(c.o.period, 'step') + ', and in all ' + plural(c.total, 'case') + ' they differ, so the two sides are never the same' };
    }
    return { why: 'the two sides agree on every small test I tried, so I can neither find a match nor rule one out' };
  }
  checkOther(cond, vs, M) {            // same as check, for a remainder that is not a power of ten
    for (const v of this.closure(vs)) { const x = this.start.get(v); if (x.k !== 'num' || qmod(x.q, M) === null) return null; }
    const cl = this.closure(vs);
    let st = new Map(cl.map((v) => [v, qmod(this.start.get(v).q, M)]));
    const seen = new Map(); let step = 0, firstHit = -1;
    for (;;) {
      const key = cl.map((v) => st.get(v)).join(',');
      if (seen.has(key)) return { o: { first: seen.get(key), period: step - seen.get(key) }, firstHit, total: step };
      if (step > LIMITS.orbit) return null;
      seen.set(key, step);
      const r = cond.p.evalMod(st, M); if (r === null) return null;
      if (r === 0n && firstHit < 0) firstHit = step;
      const nx = new Map();
      for (const v of cl) { const y = this.F.get(v).evalMod(st, M); if (y === null) return null; nx.set(v, y); }
      st = nx; step++;
    }
  }
}
function withWhy(v, why) { const x = { ...v }; x.why = why; return x; }
function divisors(n) { n = abs(n); const out = []; for (let i = 1n; i * i <= n; i++) if (n % i === 0n) { out.push(i); if (i * i !== n) out.push(n / i); } return out; }
function rationalRoots(P) {            // fractions p/q with P(p/q) = 0
  P = U.trim(P); if (P.length < 2) return [];
  const out = [];
  let lo = 0; while (qzero(P[lo])) lo++;
  if (lo > 0) { out.push(Q0); P = P.slice(lo); if (P.length < 2) return out; }
  let den = 1n; for (const c of P) den = den * c.d / gcd(den, c.d);
  const ints = P.map((c) => c.n * (den / c.d));
  const a0 = ints[0], an = ints[ints.length - 1];
  if (abs(a0) > 10n ** 12n || abs(an) > 10n ** 12n) return out;
  for (const p of divisors(a0)) for (const q of divisors(an)) for (const s of [1n, -1n]) {
    const cand = Q(s * p, q);
    let v = Q0; for (let i = P.length - 1; i >= 0; i--) v = qadd(qmul(v, cand), P[i]);
    if (qzero(v) && !out.some((x) => qeq(x, cand))) out.push(cand);
  }
  return out;
}

// ───────────────────────── front door ─────────────────────────
function run(src, opts) {
  const m = new Machine(opts);
  ATOMS = [];
  let error = null;
  try {
    const prog = parse(src);
    const nested = (stmts) => { for (const st of stmts) for (const b of [st.body, st.else]) if (b) { const hit = b.find((x) => x.t === 'input') || nested(b); if (hit) return hit; } return null; };
    const deep = nested(prog);
    if (deep) throw new LangError('line ' + deep.line + ': input goes on a line of its own at the top, not inside forever, repeat, if or hunt');
    // check every given value before anything runs, so a bad --set never leaves a half-printed decision behind
    const declared = new Set(prog.filter((st) => st.t === 'input').map((st) => st.name));
    const extra = Object.keys(m.inputs).filter((k) => !declared.has(k));
    if (extra.length) throw new LangError('you gave ' + extra.join(', ') + ', but the program has no  input ' + extra[0]);
    for (const k of Object.keys(m.inputs)) inputValue(k, m.inputs[k]);
    const missing = prog.find((st) => st.t === 'input' && !st.e && !Object.prototype.hasOwnProperty.call(m.inputs, st.name));
    if (missing) throw new LangError('line ' + missing.line + ': input ' + missing.name + ' needs a value from outside, like  --set ' + missing.name + '=7, or a stand-in, like  input ' + missing.name + ' = 7');
    m.run(prog);
  }
  catch (e) {
    if (e instanceof LangError) error = e.message;
    else if (e instanceof Unseen) error = "an if needed a yes or a no, but got something I can't see the end of";
    else if (e instanceof RangeError && !(typeof process !== 'undefined' && process.env && process.env.PFDEBUG)) error = 'that number got too big for this machine';
    else throw e;
  }
  return { lines: m.out, error, env: m.env };
}
function text(src, opts = {}) {
  const r = run(src, opts);
  const out = r.lines.map((l) => l.text + (opts.why && l.why ? '\n    why: ' + l.why : ''));
  if (r.error) out.push('stopped: ' + r.error);
  return out.join('\n');
}

const api = { run, text, parse, O, Q, Poly, LangError, notes, song, wav, VOICES, NOTE_SEC, STATS, version: '0.2' };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Forever = api;
})(typeof window !== 'undefined' ? window : globalThis);
