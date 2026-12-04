import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  hashPasscode,
  issueSessionToken,
  verifyEnvPasscode,
  verifySessionToken,
  verifyStoredPasscode,
} from './authUtils';

test('hashPasscode and verifyStoredPasscode verify matching passcodes and reject mismatches', () => {
  const stored = hashPasscode('secret-pass-123');
  assert.equal(verifyStoredPasscode('secret-pass-123', stored), true);
  assert.equal(verifyStoredPasscode('wrong-pass', stored), false);
  assert.equal(verifyStoredPasscode('', stored), false);
});

test('verifyEnvPasscode uses constant-time digest comparison', () => {
  assert.equal(verifyEnvPasscode('my-owner-key', 'my-owner-key'), true);
  assert.equal(verifyEnvPasscode('my-owner-key', 'other'), false);
  assert.equal(verifyEnvPasscode('', 'my-owner-key'), false);
});

test('issueSessionToken and verifySessionToken validate signatures and expiration', () => {
  const secret = crypto.randomBytes(32);
  const validToken = issueSessionToken(secret, 60_000);
  assert.equal(verifySessionToken(validToken, secret), true);

  const wrongSecret = crypto.randomBytes(32);
  assert.equal(verifySessionToken(validToken, wrongSecret), false);

  const expiredToken = issueSessionToken(secret, -1000);
  assert.equal(verifySessionToken(expiredToken, secret), false);
  assert.equal(verifySessionToken('tampered.token', secret), false);
});
