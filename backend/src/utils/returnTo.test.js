const test = require('node:test');
const assert = require('node:assert/strict');
const { isSafeReturnTo } = require('./returnTo');

// This is the open-redirect guard for the whole share-link login/SSO flow —
// a false "safe" here would let an attacker craft a link that signs a user
// in and then bounces them to an external site. Tested exhaustively on
// purpose, not just the happy path.

test('accepts a well-formed document link path', () => {
  assert.equal(isSafeReturnTo('/documents/507f1f77bcf86cd799439011'), true);
});

test('rejects non-document paths', () => {
  assert.equal(isSafeReturnTo('/ms-publishing'), false);
  assert.equal(isSafeReturnTo('/'), false);
  assert.equal(isSafeReturnTo('/drawing-register'), false);
});

test('rejects absolute external URLs', () => {
  assert.equal(isSafeReturnTo('https://evil.com/documents/507f1f77bcf86cd799439011'), false);
  assert.equal(isSafeReturnTo('http://evil.com'), false);
});

test('rejects protocol-relative URLs', () => {
  assert.equal(isSafeReturnTo('//evil.com/documents/507f1f77bcf86cd799439011'), false);
});

test('rejects a malformed or wrong-length id', () => {
  assert.equal(isSafeReturnTo('/documents/not-a-valid-id'), false);
  assert.equal(isSafeReturnTo('/documents/'), false);
  assert.equal(isSafeReturnTo('/documents/507f1f77bcf86cd79943901'), false); // 23 chars
  assert.equal(isSafeReturnTo('/documents/507f1f77bcf86cd7994390111'), false); // 25 chars
});

test('rejects trailing junk, query strings, and path traversal', () => {
  assert.equal(isSafeReturnTo('/documents/507f1f77bcf86cd799439011/../../etc/passwd'), false);
  assert.equal(isSafeReturnTo('/documents/507f1f77bcf86cd799439011?x=1'), false);
  assert.equal(isSafeReturnTo('/documents/507f1f77bcf86cd799439011#frag'), false);
  assert.equal(isSafeReturnTo('/documents/507f1f77bcf86cd799439011/extra'), false);
});

test('rejects non-string input', () => {
  assert.equal(isSafeReturnTo(null), false);
  assert.equal(isSafeReturnTo(undefined), false);
});
