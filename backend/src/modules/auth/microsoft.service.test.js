const test = require('node:test');
const assert = require('node:assert/strict');
const { Issuer } = require('openid-client');
require('dotenv').config();

const { getAuthorizationUrl } = require('./microsoft.service');

// Regression coverage for a production incident: getClient()'s module-level
// `clientPromise` cache used to stay set even when OIDC discovery rejected,
// so a single transient network failure (a real risk on a serverless cold
// start) permanently broke Microsoft SSO for every request routed to that
// warm instance afterwards — only a redeploy/recycle could clear it. The fix
// clears the cache on failure so the very next attempt retries discovery
// instead of replaying the same stale rejection forever.
test('getClient() recovers after a transient discovery failure instead of caching the rejection forever', async () => {
  const realDiscover = Issuer.discover;
  let calls = 0;
  Issuer.discover = function patchedDiscover(...args) {
    calls += 1;
    if (calls === 1) {
      return Promise.reject(new Error('simulated transient network failure'));
    }
    return realDiscover.apply(this, args);
  };

  try {
    await assert.rejects(() => getAuthorizationUrl({}), /simulated transient network failure/);

    // If the cache were still poisoned, this would reject with the exact
    // same simulated error instead of actually retrying discovery.
    const { url } = await getAuthorizationUrl({});
    assert.ok(url.startsWith('https://login.microsoftonline.com/'), 'expected a real authorization URL on retry');
    assert.equal(calls, 2, 'expected discovery to be attempted again after the first failure');
  } finally {
    Issuer.discover = realDiscover;
  }
});
