import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { UserRole } from './types.ts';
import { hashPassword, loadUsers } from './users.ts';

export interface SessionInfo {
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  createdAt: number;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET || 'technoschool-enterprise-portal-hmac-secret-2026';

export function signSession(session: SessionInfo): string {
  const payload = Buffer.from(JSON.stringify(session), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): SessionInfo | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as SessionInfo;
  } catch {
    return null;
  }
}

export function extractToken(req: Request): string | null {
  const header = req.headers['x-admin-token'];
  if (typeof header === 'string' && header.trim()) return header.trim();
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.trim()) return queryToken.trim();
  return null;
}

export function getSession(req: Request): SessionInfo | null {
  const token = extractToken(req);
  if (!token) return null;
  return verifyToken(token);
}

export function handleLogin(req: Request, res: Response) {
  const { username, password } = req.body as { username?: string; password?: string };
  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  const users = loadUsers();
  const user = users.find(
    (u) => u.username.toLowerCase() === username.trim().toLowerCase()
  );

  if (!user || user.passwordHash !== hashPassword(password)) {
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  if (!user.active) {
    res.status(403).json({ error: 'This account is disabled. Contact Super Admin.' });
    return;
  }

  const session: SessionInfo = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    createdAt: Date.now(),
  };
  const token = signSession(session);

  res.json({
    ok: true,
    token,
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
  });
}

export function handleLogout(_req: Request, res: Response) {
  res.json({ ok: true });
}

export function handleMe(req: Request, res: Response) {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  res.json({ ok: true, ...session });
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ error: 'Login required.' });
    return;
  }
  next();
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ error: 'Login required.' });
    return;
  }
  if (session.role !== 'super_admin') {
    res.status(403).json({ error: 'Super Admin access required.' });
    return;
  }
  next();
}
