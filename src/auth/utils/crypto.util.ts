import { createHash, randomBytes } from 'node:crypto';

export function sha256Buffer(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

export function randomToken(size = 48): string {
  return randomBytes(size).toString('base64url');
}

export function randomCode(size = 16): string {
  return randomBytes(size).toString('hex');
}
