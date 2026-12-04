import crypto from 'node:crypto';

export interface StoredOwnerCredential {
  salt: string;
  hash: string;
}

export function hashPasscode(
  passcode: string,
  salt: string = crypto.randomBytes(16).toString('hex'),
): StoredOwnerCredential {
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyStoredPasscode(
  passcode: string,
  stored: StoredOwnerCredential,
): boolean {
  if (!passcode || !stored.salt || !stored.hash) return false;
  try {
    const derived = crypto.scryptSync(passcode, stored.salt, 64);
    const expected = Buffer.from(stored.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyEnvPasscode(candidate: string, configured: string): boolean {
  if (!candidate || !configured) return false;
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

export function issueSessionToken(
  secret: Buffer,
  ttlMs: number = 1000 * 60 * 60 * 12,
): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: 'owner', exp: Date.now() + ttlMs }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string, secret: Buffer): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as { sub?: string; exp?: number };
    return (
      decoded.sub === 'owner' &&
      typeof decoded.exp === 'number' &&
      decoded.exp > Date.now()
    );
  } catch {
    return false;
  }
}
