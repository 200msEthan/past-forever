// Offline check for bench/speed.js (the speed keeper's alarm). The timing itself runs in .github/workflows/speed.yml.
'use strict';
const assert = require('assert');
const { compare, median } = require('../bench/speed.js');
assert.deepStrictEqual(compare(1.10, 1.0), [true, 1.1]);
assert.deepStrictEqual(compare(1.11, 1.0), [false, 1.11]);
assert.strictEqual(compare(0.5, 1.0)[0], true);
assert.strictEqual(median([3, 1, 2]), 2);
console.log('ok: speed keeper alarm');
