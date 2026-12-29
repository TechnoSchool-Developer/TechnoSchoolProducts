import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { KEYS_FILE } from './paths.ts';
import { isSupabaseEnabled, saveSettingToDb } from './db.ts';

interface LicenseKeyPair {
  publicKeyPem: string;
  privateKeyPem: string;
  createdAt: string;
}

export interface LicensePayload {
  schoolId: string;
  schoolName: string;
  machineId: string;
  maxSystems: number;
  issuedAt: string;
  expiresAt?: string;
}

export function normalizeMachineId(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

function loadOrCreateKeyPair(): LicenseKeyPair {
  if (fs.existsSync(KEYS_FILE)) {
    return JSON.parse(fs.readFileSync(KEYS_FILE, 'utf-8')) as LicenseKeyPair;
  }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const pair: LicenseKeyPair = {
    publicKeyPem: publicKey,
    privateKeyPem: privateKey,
    createdAt: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(KEYS_FILE), { recursive: true });
  fs.writeFileSync(KEYS_FILE, JSON.stringify(pair, null, 2), 'utf-8');
  if (isSupabaseEnabled()) {
    saveSettingToDb('license_keypair', pair).catch(() => {});
  }
  return pair;
}

export function writeLicenseKeyPairLocal(pair: unknown): void {
  fs.mkdirSync(path.dirname(KEYS_FILE), { recursive: true });
  fs.writeFileSync(KEYS_FILE, JSON.stringify(pair, null, 2), 'utf-8');
}

export function getPublicKeyPem(): string {
  return loadOrCreateKeyPair().publicKeyPem;
}

export function issueLicenseKey(payload: LicensePayload): string {
  const { privateKeyPem } = loadOrCreateKeyPair();
  const normalized: LicensePayload = {
    ...payload,
    machineId: normalizeMachineId(payload.machineId),
  };
  const payloadB64 = Buffer.from(JSON.stringify(normalized), 'utf-8').toString('base64url');
  const signature = crypto
    .sign(null, Buffer.from(payloadB64, 'utf-8'), privateKeyPem)
    .toString('base64url');
  return `TS1.${payloadB64}.${signature}`;
}

export function verifyLicenseKey(
  token: string,
  expectedMachineId?: string,
  expectedSchoolId?: string
): { valid: boolean; reason?: string; payload?: LicensePayload } {
  try {
    const parts = token.trim().split('.');
    if (parts.length !== 3 || parts[0] !== 'TS1') {
      return { valid: false, reason: 'Invalid license key format.' };
    }
    const [, payloadB64, sigB64] = parts;
    const { publicKeyPem } = loadOrCreateKeyPair();
    const ok = crypto.verify(
      null,
      Buffer.from(payloadB64, 'utf-8'),
      publicKeyPem,
      Buffer.from(sigB64, 'base64url')
    );
    if (!ok) {
      return { valid: false, reason: 'License key signature is invalid or tampered.' };
    }
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as LicensePayload;
    if (expectedSchoolId && payload.schoolId !== expectedSchoolId) {
      return { valid: false, reason: 'License key belongs to a different school.' };
    }
    if (
      expectedMachineId &&
      normalizeMachineId(payload.machineId) !== normalizeMachineId(expectedMachineId)
    ) {
      return { valid: false, reason: 'License key is locked to a different PC.' };
    }
    if (payload.expiresAt && Date.now() > new Date(payload.expiresAt).getTime()) {
      return { valid: false, reason: 'License key has expired.' };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: 'Unable to parse license key.' };
  }
}
