'use strict';

const assert = require('assert');
const {
    nameHash,
    coatOf,
    normalizeCoat,
    defaultCoatFromKey,
    COAT_COUNT
} = require('./public/sheep-coat');

assert.strictEqual(COAT_COUNT, 3);
assert.strictEqual(normalizeCoat(2), 2);
assert.strictEqual(normalizeCoat('3'), 3);
assert.strictEqual(normalizeCoat(0), null);
assert.strictEqual(normalizeCoat(4), null);

assert.strictEqual(coatOf('Nibble'), defaultCoatFromKey('Nibble'));
assert.strictEqual(coatOf({ name: 'Nibble' }), coatOf('Nibble'));
assert.strictEqual(coatOf({ name: 'Nibble', coat: 3 }), 3);
assert.strictEqual(coatOf({ stableId: 'p_x', coat: 2 }), 2);

['Nibble', 'Jay', 'orange', 'A', 'Bandit', 'MEGASheep'].forEach((name) => {
    const coat = coatOf(name);
    assert.ok(coat >= 1 && coat <= 3, `${name} coat ${coat}`);
    assert.strictEqual(coatOf(name), coatOf(name));
});

console.log('sheep-coat tests passed');