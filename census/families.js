// The census's loop families: every small loop of each shape, numbered so a loop's id never changes.
//
// A family is a shape with holes (the N's) and the ranges that fill them; note says them in words. Adding a family or widening a range only
// adds loops; never change an existing shape or range, or old ids would point at different loops.
"use strict";

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

const FAMILIES = [
  { id: "square", rule: "x = x × x + c", note: "start 0, c = 0 to 399", holes: { c: range(0, 399) },
    src: ({ c }) => `x = 0\nforever: x = x × x + ${c}\nshow x` },
  { id: "square-minus", rule: "x = x × x − c", note: "start 0, c = 1 to 99", holes: { c: range(1, 99) },
    src: ({ c }) => `x = 0\nforever: x = x × x - ${c}\nshow x` },
  { id: "cube", rule: "x = x × x × x + x + c", note: "start 0, c = 0 to 59", holes: { c: range(0, 59) },
    src: ({ c }) => `x = 0\nforever: x = x × x × x + x + ${c}\nshow x` },
  { id: "power", rule: "x = x ^ k + c", note: "start 0, k = 3, 4, 5 or 7, c = 0 to 99", holes: { k: [3, 4, 5, 7], c: range(0, 99) },
    src: ({ k, c }) => `x = 0\nforever: x = x ^ ${k} + ${c}\nshow x` },
  { id: "tower", rule: "x = a ^ x + c", note: "start 0, a = 2 to 15, c = 0 to 29", holes: { a: range(2, 15), c: range(0, 29) },
    src: ({ a, c }) => `x = 0\nforever: x = ${a} ^ x + ${c}\nshow x` },
  { id: "self-power", rule: "x = x ^ x + c", note: "start 1, 2 or 3, c = 0 to 59", holes: { s: [1, 2, 3], c: range(0, 59) },
    src: ({ s, c }) => `x = ${s}\nforever: x = x ^ x + ${c}\nshow x` },
  { id: "line", rule: "x = a × x + c", note: "start 0, a = 2 to 12, c = 1 to 20", holes: { a: range(2, 12), c: range(1, 20) },
    src: ({ a, c }) => `x = 0\nforever: x = ${a} × x + ${c}\nshow x` },
  { id: "thirds", rule: "x = (x × x + c) / 3", note: "start 1, c = 1 to 60", holes: { c: range(1, 60) },
    src: ({ c }) => `x = 1\nforever: x = (x × x + ${c}) / 3\nshow x` },
  { id: "flip", rule: "x = 1 / (x + c)", note: "start 1, c = 0 to 59", holes: { c: range(0, 59) },
    src: ({ c }) => `x = 1\nforever: x = 1 / (x + ${c})\nshow x` },
  { id: "flip-over", rule: "x = c / x + 1", note: "start 1, c = 1 to 60", holes: { c: range(1, 60) },
    src: ({ c }) => `x = 1\nforever: x = ${c} / x + 1\nshow x` },
  // stranger shapes, added 12-09: the loop's own number both in a power's top and outside it, and fractions
  { id: "tower-plus", rule: "x = a ^ x + x + c", note: "start 1, a = 2 to 9, c = 0 to 19", holes: { a: range(2, 9), c: range(0, 19) },
    src: ({ a, c }) => `x = 1\nforever: x = ${a} ^ x + x + ${c}\nshow x` },
  { id: "tower-times", rule: "x = a ^ x × x + c", note: "start 1, a = 2 to 9, c = 0 to 19", holes: { a: range(2, 9), c: range(0, 19) },
    src: ({ a, c }) => `x = 1\nforever: x = ${a} ^ x × x + ${c}\nshow x` },
  { id: "power-up", rule: "x = x ^ (x + 1) + c", note: "start 2, c = 0 to 39", holes: { c: range(0, 39) },
    src: ({ c }) => `x = 2\nforever: x = x ^ (x + 1) + ${c}\nshow x` },
  { id: "self-power-plus", rule: "x = x ^ x + x + c", note: "start 2, c = 0 to 39", holes: { c: range(0, 39) },
    src: ({ c }) => `x = 2\nforever: x = x ^ x + x + ${c}\nshow x` },
  { id: "fraction", rule: "x = c / x + a", note: "start 1, a = 1 to 9, c = 1 to 30", holes: { a: range(1, 9), c: range(1, 30) },
    src: ({ a, c }) => `x = 1\nforever: x = ${c} / x + ${a}\nshow x` },
];

for (const f of FAMILIES) f.title = `${f.rule} (${f.note})`;

// Every loop, in a fixed order. id = family + its hole values, like "tower/a=2,c=4".
function loops() {
  const out = [];
  for (const f of FAMILIES) {
    const names = Object.keys(f.holes);
    const fill = (i, vals) => {
      if (i === names.length) {
        out.push({ id: f.id + "/" + names.map((n) => `${n}=${vals[n]}`).join(","), fam: f.id, src: f.src(vals) });
        return;
      }
      for (const v of f.holes[names[i]]) fill(i + 1, { ...vals, [names[i]]: v });
    };
    fill(0, {});
  }
  return out;
}

module.exports = { FAMILIES, loops };
