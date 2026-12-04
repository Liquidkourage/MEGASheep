'use strict';

const assert = require('assert');
const lk = require('./lkAccounts');

const prev = { ...process.env };
process.env.LK_ACCOUNTS_URL = 'https://accounts.test';
process.env.LK_ACCOUNTS_SERVICE_KEY = 'svc';
process.env.LK_JWT_SECRET = 'jwt-test-secret-jwt-test-secret';

assert.equal(lk.isBridgeEnabled(), true);
assert.equal(lk.accountsUrl(), 'https://accounts.test');

const header = 'lk_player=abc.def.ghi; other=1';
const fakeReq = { headers: { cookie: header } };
assert.equal(lk.readLkCookie(fakeReq), 'abc.def.ghi');
assert.equal(lk.resolveAccountIdFromRequest(fakeReq), null);

delete process.env.LK_ACCOUNTS_SERVICE_KEY;
assert.equal(lk.isBridgeEnabled(), false);

Object.assign(process.env, prev);
console.log('lkAccounts tests passed');