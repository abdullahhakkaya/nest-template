import { Response } from 'express';

const REFRESH_COOKIE_NAME = '__Host-rt';

export function setRefreshCookie(
  res: Response,
  token: string,
  ttlDays: number,
): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: ttlDays * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
  });
}

export function readRefreshCookie(rawCookieHeader?: string): string | null {
  if (!rawCookieHeader) {
    return null;
  }

  const parts = rawCookieHeader.split(';').map((part) => part.trim());
  for (const part of parts) {
    const [name, ...valueParts] = part.split('=');
    if (name === REFRESH_COOKIE_NAME) {
      return decodeURIComponent(valueParts.join('='));
    }
  }

  return null;
}
