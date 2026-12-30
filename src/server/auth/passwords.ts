import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { promisify } from 'node:util';

export const MIN_PASSWORD_LENGTH = 10;

const deriveKey = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);
const KEY_LENGTH = 32;
const MAX_MEMORY = 64 * 1024 * 1024;
/** Deliberately slow, so guessing passwords from a stolen database is expensive. */
const COST = { N: 2 ** 15, r: 8, p: 3 };

/** The cost settings are stored with the hash, so they can be raised later. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password.normalize('NFC'), salt, KEY_LENGTH, {
    ...COST,
    maxmem: MAX_MEMORY,
  });
  return [COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join('$');
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [N, r, p, salt, key] = storedHash.split('$');
  if (!salt || !key) return false;

  const expectedKey = Buffer.from(key, 'base64');
  const actualKey = await deriveKey(
    password.normalize('NFC'),
    Buffer.from(salt, 'base64'),
    expectedKey.length,
    { N: Number(N), r: Number(r), p: Number(p), maxmem: MAX_MEMORY },
  );
  return timingSafeEqual(actualKey, expectedKey);
}
