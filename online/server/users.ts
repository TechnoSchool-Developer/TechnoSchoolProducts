import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { PublicUser, UserRecord, UserRole } from './types.ts';

const USERS_FILE = 'E:\\Techno School\\Online-app\\data\\users.json';

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

export function toPublicUser(u: UserRecord): PublicUser {
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    role: u.role,
    active: u.active,
    createdAt: u.createdAt,
  };
}

export function loadUsers(): UserRecord[] {
  if (!fs.existsSync(USERS_FILE)) {
    const defaultUser = process.env.ADMIN_USER || 'admin';
    const defaultPass = process.env.ADMIN_PASS || 'techno@2026';
    const seed: UserRecord[] = [
      {
        id: 'USR-001',
        username: defaultUser,
        fullName: 'Super Administrator',
        passwordHash: hashPassword(defaultPass),
        role: 'super_admin',
        active: true,
        createdAt: new Date().toISOString(),
      },
    ];
    saveUsers(seed);
    return seed;
  }
  return JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
}

export function saveUsers(users: UserRecord[]): void {
  fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
}

export function createUserAccount(params: {
  username: string;
  fullName: string;
  password: string;
  role?: UserRole;
}): UserRecord {
  const users = loadUsers();
  const norm = params.username.trim().toLowerCase();
  if (!norm || !params.password) {
    throw new Error('Username and password are required.');
  }
  if (users.some((u) => u.username.toLowerCase() === norm)) {
    throw new Error(`Username "${params.username}" already exists.`);
  }
  const record: UserRecord = {
    id: `USR-${String(users.length + 1).padStart(3, '0')}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`,
    username: params.username.trim(),
    fullName: params.fullName.trim() || params.username.trim(),
    passwordHash: hashPassword(params.password),
    role: params.role || 'admin',
    active: true,
    createdAt: new Date().toISOString(),
  };
  users.push(record);
  saveUsers(users);
  return record;
}
