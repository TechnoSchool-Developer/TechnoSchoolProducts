import crypto from 'crypto';
import { Request, Response } from 'express';
import { signSession } from './auth.ts';
import { hashPassword, loadUsers, saveUsers } from './users.ts';
import { UserRecord } from './types.ts';

const STATE_SECRET =
  process.env.SESSION_SECRET || 'technoschool-enterprise-portal-hmac-secret-2026';

export function getMicrosoftConfig(req?: Request) {
  const clientId = (process.env.MICROSOFT_CLIENT_ID || '').trim();
  const clientSecret = (process.env.MICROSOFT_CLIENT_SECRET || '').trim();
  const tenantId = (process.env.MICROSOFT_TENANT_ID || 'common').trim();

  let redirectUri = (process.env.MICROSOFT_REDIRECT_URI || '').trim();
  if (!redirectUri && req) {
    const proto =
      (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() ||
      req.protocol ||
      'http';
    const host =
      (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() ||
      req.get('host') ||
      'localhost:5174';
    redirectUri = `${proto}://${host}/api/auth/microsoft/callback`;
  }

  const allowedDomains = (process.env.MICROSOFT_ALLOWED_DOMAINS || '')
    .split(',')
    .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);

  const superAdminEmails = new Set(
    ['isravel@technoschool.in', ...(process.env.MICROSOFT_SUPER_ADMINS || '').split(',')]
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );

  return { clientId, clientSecret, tenantId, redirectUri, allowedDomains, superAdminEmails };
}

export function isMicrosoftConfigured(): boolean {
  const { clientId, clientSecret } = getMicrosoftConfig();
  return Boolean(clientId && clientSecret);
}

function createStateToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ nonce: crypto.randomBytes(12).toString('hex'), ts: Date.now() }),
    'utf-8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', STATE_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyStateToken(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    const expected = crypto.createHmac('sha256', STATE_SECRET).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      ts: number;
    };
    return Date.now() - data.ts < 15 * 60 * 1000;
  } catch {
    return false;
  }
}

export function handleMicrosoftAuthStart(req: Request, res: Response) {
  const { clientId, clientSecret, tenantId, redirectUri } = getMicrosoftConfig(req);
  if (!clientId || !clientSecret) {
    res.redirect(
      `/?ms_error=${encodeURIComponent(
        'Microsoft Sign-In is not configured yet. Add MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET in environment variables.'
      )}`
    );
    return;
  }

  const state = createStateToken();
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    response_mode: 'query',
    scope: 'openid profile email User.Read',
    state,
    prompt: 'select_account',
  });

  const authUrl = `https://login.microsoftonline.com/${encodeURIComponent(
    tenantId
  )}/oauth2/v2.0/authorize?${params.toString()}`;
  res.redirect(authUrl);
}

export async function handleMicrosoftCallback(req: Request, res: Response) {
  const { error, error_description, code, state } = req.query as {
    error?: string;
    error_description?: string;
    code?: string;
    state?: string;
  };

  if (error) {
    res.redirect(
      `/?ms_error=${encodeURIComponent(error_description || error || 'Microsoft sign-in cancelled.')}`
    );
    return;
  }

  if (!code || !state || !verifyStateToken(state)) {
    res.redirect(
      `/?ms_error=${encodeURIComponent('Invalid or expired Microsoft login session. Please try again.')}`
    );
    return;
  }

  const { clientId, clientSecret, tenantId, redirectUri, allowedDomains, superAdminEmails } =
    getMicrosoftConfig(req);

  try {
    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          scope: 'openid profile email User.Read',
        }),
      }
    );

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      error_description?: string;
    };
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || 'Failed to exchange Microsoft token.');
    }

    const meRes = await fetch('https://graph.microsoft.com/v1.0/me', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = (await meRes.json()) as {
      displayName?: string;
      mail?: string;
      userPrincipalName?: string;
    };
    if (!meRes.ok) {
      throw new Error('Failed to fetch Microsoft user profile.');
    }

    const email = (profile.mail || profile.userPrincipalName || '').trim().toLowerCase();
    if (!email) {
      throw new Error('Microsoft account did not return an email address.');
    }

    const displayName = (profile.displayName || email.split('@')[0]).trim();
    const users = loadUsers();
    let user = users.find(
      (u) =>
        (u.email && u.email.toLowerCase() === email) ||
        u.username.toLowerCase() === email
    );

    const isDesignatedSuperAdmin = superAdminEmails.has(email);

    if (!user) {
      const domain = email.split('@')[1] || '';
      const domainAllowed =
        allowedDomains.length > 0 && allowedDomains.includes(domain.toLowerCase());

      if (!domainAllowed && !isDesignatedSuperAdmin) {
        res.redirect(
          `/?ms_error=${encodeURIComponent(
            `Microsoft account "${email}" is not authorized. Ask Super Admin to add your email in Manage Admins.`
          )}`
        );
        return;
      }

      const newUser: UserRecord = {
        id: `USR-MS-${Date.now().toString(36).toUpperCase()}`,
        username: email,
        email,
        fullName: displayName,
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        role: isDesignatedSuperAdmin ? 'super_admin' : 'admin',
        authProvider: 'microsoft',
        active: true,
        createdAt: new Date().toISOString(),
      };
      users.push(newUser);
      saveUsers(users);
      user = newUser;
    } else if (isDesignatedSuperAdmin && user.role !== 'super_admin') {
      user.role = 'super_admin';
      saveUsers(users);
    }

    if (!user.active) {
      res.redirect(
        `/?ms_error=${encodeURIComponent('This account is disabled. Contact Super Admin.')}`
      );
      return;
    }

    const sessionToken = signSession({
      userId: user.id,
      username: user.username,
      fullName: user.fullName || displayName,
      role: user.role,
      createdAt: Date.now(),
    });

    res.redirect(`/?ms_token=${encodeURIComponent(sessionToken)}`);
  } catch (err) {
    res.redirect(
      `/?ms_error=${encodeURIComponent((err as Error).message || 'Microsoft sign-in failed.')}`
    );
  }
}
