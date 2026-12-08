import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';

const COOKIE_NAME = 'primer_session';
const secret = process.env.SESSION_SECRET || (process.env.NODE_ENV === 'production' ? '' : '');
if (process.env.NODE_ENV === 'production' && secret.length < 32) {
  throw new Error('SESSION_SECRET must be set to at least 32 characters in production.');
}
const signingSecret = secret || (process.env.SESSION_SECRET = randomUUID() + randomUUID());

export function createSession(userId: string) {
  return jwt.sign({ sub: userId }, signingSecret, { expiresIn: '7d' });
}

export function setSessionCookie(res: Response, token: string) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
    path: '/'
  });
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME] as string | undefined;
  if (!token) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  try {
    const claims = jwt.verify(token, signingSecret);
    if (!claims || typeof claims === 'string' || typeof claims.sub !== 'string') {
      clearSessionCookie(res);
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }
    req.userId = claims.sub;
    next();
  } catch {
    clearSessionCookie(res);
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}
