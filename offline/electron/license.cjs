const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execSync } = require('child_process');

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_LICENSE_DAYS = 365;

function normalizeMachineId(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
}

function readWindowsMachineGuid() {
  try {
    const out = execSync(
      'reg query "HKLM\\SOFTWARE\\Microsoft\\Cryptography" /v MachineGuid',
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    const m = /MachineGuid\s+REG_SZ\s+([a-fA-F0-9-]+)/i.exec(out);
    if (m) return m[1].trim();
  } catch {
    // fallback below
  }
  return '';
}

function readMacHardwareUuid() {
  try {
    const out = execSync(
      'ioreg -rd1 -c IOPlatformExpertDevice',
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
    const m = /"IOPlatformUUID"\s*=\s*"([^"]+)"/i.exec(out);
    if (m) return m[1].trim();
  } catch {
    // fallback below
  }
  return '';
}

function getHardwareIdRaw() {
  if (process.platform === 'win32') return readWindowsMachineGuid();
  if (process.platform === 'darwin') return readMacHardwareUuid();
  return '';
}

let cachedMachineId = null;

function getMachineId() {
  if (cachedMachineId) return cachedMachineId;
  const hwId = getHardwareIdRaw();
  const cpus = os.cpus();
  const cpuModel = cpus && cpus[0] ? cpus[0].model : '';
  const fingerprint = `${hwId}|${os.hostname()}|${os.platform()}|${os.arch()}|${cpuModel}`;
  const hash = crypto.createHash('sha256').update(fingerprint).digest('hex').toUpperCase();
  cachedMachineId = `TS-${hash.slice(0, 4)}-${hash.slice(4, 8)}-${hash.slice(8, 12)}`;
  return cachedMachineId;
}

function computeDaysRemaining(expiresAtMs, nowMs = Date.now()) {
  const diffMs = expiresAtMs - nowMs;
  if (diffMs <= 0) return 0;
  return Math.max(0, Math.ceil(diffMs / ONE_DAY_MS));
}

function verifyTokenOffline(token, publicKeyPem, expectedMachineId, expectedSchoolId, nowMs = Date.now()) {
  try {
    const parts = String(token || '').trim().split('.');
    if (parts.length !== 3 || parts[0] !== 'TS1') {
      return { valid: false, reason: 'Invalid activation key format.' };
    }
    const [, payloadB64, sigB64] = parts;
    const verified = crypto.verify(
      null,
      Buffer.from(payloadB64, 'utf-8'),
      publicKeyPem,
      Buffer.from(sigB64, 'base64url')
    );
    if (!verified) {
      return { valid: false, reason: 'Activation key signature is invalid or tampered.' };
    }
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    if (expectedSchoolId && payload.schoolId !== expectedSchoolId) {
      return { valid: false, reason: 'This key belongs to a different school.' };
    }
    if (
      expectedMachineId &&
      normalizeMachineId(payload.machineId) !== normalizeMachineId(expectedMachineId)
    ) {
      return { valid: false, reason: 'This key is locked to a different PC.' };
    }
    if (payload.expiresAt) {
      const expMs = new Date(payload.expiresAt).getTime();
      if (nowMs >= expMs) {
        return {
          valid: false,
          expired: true,
          daysRemaining: 0,
          expiresAt: payload.expiresAt,
          reason: 'Your license has expired. Please contact TechnoSchool to renew.',
        };
      }
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: 'Unable to verify activation key.' };
  }
}

function getLicenseFilePath(app, schoolId) {
  const safeId = String(schoolId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(app.getPath('userData'), `license-${safeId}.lic`);
}

function getLicenseStatePath(app, schoolId) {
  const safeId = String(schoolId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(app.getPath('userData'), `license-state-${safeId}.json`);
}

function readState(statePath) {
  try {
    if (fs.existsSync(statePath)) {
      return JSON.parse(fs.readFileSync(statePath, 'utf-8'));
    }
  } catch {
    // ignore
  }
  return null;
}

function writeState(statePath, data) {
  try {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // ignore
  }
}

function getActiveSchoolConfigPath(app) {
  return path.join(app.getPath('userData'), 'active-school-config.json');
}

function getLicenseStatus(app, schoolConfig, nowMs = Date.now()) {
  const machineId = getMachineId();
  const licCfg = schoolConfig && schoolConfig.license;
  if (!licCfg || !licCfg.required || !licCfg.publicKeyPem) {
    return {
      required: true,
      activated: false,
      expired: false,
      machineId,
      maxSystems: null,
      daysRemaining: null,
      reason: 'Enter your School Activation Code to unlock this PC.',
    };
  }

  const licPath = getLicenseFilePath(app, licCfg.schoolId);
  const statePath = getLicenseStatePath(app, licCfg.schoolId);

  if (!fs.existsSync(licPath)) {
    return {
      required: true,
      activated: false,
      expired: false,
      machineId,
      maxSystems: licCfg.maxSystems || 30,
      schoolId: licCfg.schoolId,
      daysRemaining: null,
      reason: 'PC not activated yet.',
    };
  }

  const savedToken = fs.readFileSync(licPath, 'utf-8').trim();
  const state = readState(statePath) || {};

  // Basic clock rollback detection (if clock moved back more than 1 day)
  if (state.lastSeenAt && nowMs < state.lastSeenAt - ONE_DAY_MS) {
    return {
      required: true,
      activated: false,
      expired: false,
      clockTampered: true,
      machineId,
      maxSystems: licCfg.maxSystems || 30,
      schoolId: licCfg.schoolId,
      daysRemaining: 0,
      reason: 'System date change detected. Please restore the correct date to continue.',
    };
  }

  const check = verifyTokenOffline(
    savedToken,
    licCfg.publicKeyPem,
    machineId,
    licCfg.schoolId,
    nowMs
  );

  if (!check.valid) {
    if (check.expired) {
      writeState(statePath, {
        ...state,
        lastSeenAt: Math.max(state.lastSeenAt || 0, nowMs),
      });
    }
    return {
      required: true,
      activated: false,
      expired: Boolean(check.expired),
      machineId,
      maxSystems: licCfg.maxSystems || 30,
      schoolId: licCfg.schoolId,
      daysRemaining: check.expired ? 0 : null,
      expiresAt: check.expiresAt || null,
      reason: check.reason,
    };
  }

  // Determine effective expiry (key's expiresAt, or activatedAt + 365 days)
  const activatedAtMs = state.activatedAt
    ? new Date(state.activatedAt).getTime()
    : check.payload.issuedAt
    ? new Date(check.payload.issuedAt).getTime()
    : nowMs;

  const expiresAtMs = check.payload.expiresAt
    ? new Date(check.payload.expiresAt).getTime()
    : activatedAtMs + DEFAULT_LICENSE_DAYS * ONE_DAY_MS;

  const daysRemaining = computeDaysRemaining(expiresAtMs, nowMs);

  // Save updated lastSeenAt so clock rollback is caught next launch
  writeState(statePath, {
    activatedAt: new Date(activatedAtMs).toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString(),
    lastSeenAt: Math.max(state.lastSeenAt || 0, nowMs),
  });

  if (daysRemaining <= 0) {
    return {
      required: true,
      activated: false,
      expired: true,
      machineId,
      schoolId: licCfg.schoolId,
      maxSystems: check.payload.maxSystems || licCfg.maxSystems || 30,
      daysRemaining: 0,
      expiresAt: new Date(expiresAtMs).toISOString(),
      reason: 'Your license has expired. Please contact TechnoSchool to renew.',
    };
  }

  return {
    required: true,
    activated: true,
    expired: false,
    machineId,
    schoolId: licCfg.schoolId,
    maxSystems: check.payload.maxSystems || licCfg.maxSystems || 30,
    daysRemaining,
    totalDays: DEFAULT_LICENSE_DAYS,
    expiresAt: new Date(expiresAtMs).toISOString(),
    issuedAt: check.payload.issuedAt || null,
  };
}

function activateLicenseKey(app, schoolConfig, token, nowMs = Date.now()) {
  const machineId = getMachineId();
  const licCfg = schoolConfig && schoolConfig.license;
  if (!licCfg || !licCfg.required || !licCfg.publicKeyPem) {
    return { ok: true, activated: true, expired: false, machineId, daysRemaining: DEFAULT_LICENSE_DAYS };
  }

  const check = verifyTokenOffline(
    token,
    licCfg.publicKeyPem,
    machineId,
    licCfg.schoolId,
    nowMs
  );
  if (!check.valid) {
    return {
      ok: false,
      expired: Boolean(check.expired),
      error: check.reason,
      machineId,
      daysRemaining: check.expired ? 0 : null,
    };
  }

  const licPath = getLicenseFilePath(app, licCfg.schoolId);
  const statePath = getLicenseStatePath(app, licCfg.schoolId);

  const expiresAtMs = check.payload.expiresAt
    ? new Date(check.payload.expiresAt).getTime()
    : nowMs + DEFAULT_LICENSE_DAYS * ONE_DAY_MS;
  const daysRemaining = computeDaysRemaining(expiresAtMs, nowMs);

  fs.mkdirSync(path.dirname(licPath), { recursive: true });
  fs.writeFileSync(licPath, String(token).trim(), 'utf-8');
  writeState(statePath, {
    activatedAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(expiresAtMs).toISOString(),
    lastSeenAt: nowMs,
  });

  return {
    ok: true,
    activated: true,
    expired: false,
    machineId,
    maxSystems: check.payload.maxSystems,
    daysRemaining,
    totalDays: DEFAULT_LICENSE_DAYS,
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

async function activateWithCode(app, schoolConfig, activationCode) {
  const licCfg = schoolConfig?.license;
  const machineId = getMachineId();
  const code = String(activationCode || '').trim().toUpperCase();
  if (!code) {
    return { ok: false, error: 'Please enter the Activation Code.', machineId };
  }

  const primaryBase = (
    schoolConfig?.activationServerUrl ||
    'https://product.technoschool.in'
  ).replace(/\/+$/, '');
  const fallbackBase = 'https://technoschool-api.onrender.com';
  const endpoints = primaryBase === fallbackBase ? [primaryBase] : [primaryBase, fallbackBase];

  // Prefer Electron net.fetch (uses Windows OS DNS/proxy/TLS stack just like Chrome)
  let fetchFn = globalThis.fetch;
  try {
    const electronMod = require('electron');
    if (electronMod && electronMod.net && typeof electronMod.net.fetch === 'function') {
      fetchFn = electronMod.net.fetch.bind(electronMod.net);
    }
  } catch {
    // fallback to global fetch
  }

  let lastErr = '';
  let data = null;
  let usedBase = primaryBase;

  for (const base of endpoints) {
    try {
      const resp = await fetchFn(`${base}/api/license/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolId: licCfg?.schoolId || undefined,
          activationCode: code,
          machineId,
          label: os.hostname(),
        }),
      });
      const text = await resp.text();
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        lastErr = `HTTP ${resp.status} (non-JSON response from ${base})`;
        continue;
      }
      if (!resp.ok || !parsed.ok || !parsed.key) {
        return {
          ok: false,
          error: parsed.error || `Activation failed (HTTP ${resp.status}).`,
          machineId,
        };
      }
      data = parsed;
      usedBase = base;
      break;
    } catch (err) {
      lastErr = (err && (err.message || String(err))) || 'Network error';
    }
  }

  if (!data) {
    return {
      ok: false,
      error: `Could not reach activation server (${lastErr}). Check internet or use "Offline Machine ID Key".`,
      machineId,
    };
  }

  try {
    const effectivePublicKey = licCfg?.publicKeyPem || data.publicKeyPem;
    const effectiveSchoolId = licCfg?.schoolId || data.schoolId;
    if (!effectivePublicKey || !effectiveSchoolId) {
      return {
        ok: false,
        error: 'Server did not return license configuration. Please contact TechnoSchool.',
        machineId,
      };
    }

    const effectiveConfig = {
      ...(schoolConfig || {}),
      schoolId: effectiveSchoolId,
      schoolName: schoolConfig?.schoolName || data.schoolName || 'TechnoSchool',
      city: schoolConfig?.city || data.city || '',
      orderedSeriesSummary:
        schoolConfig?.orderedSeriesSummary || data.orderedSeriesSummary || '',
      allowedSelections:
        (Array.isArray(schoolConfig?.allowedSelections) && schoolConfig.allowedSelections.length > 0
          ? schoolConfig.allowedSelections
          : data.allowedSelections) || [],
      activationServerUrl: usedBase,
      license: {
        required: true,
        schoolId: effectiveSchoolId,
        maxSystems: data.maxSystems || licCfg?.maxSystems || 30,
        expiresAt: data.expiresAt || licCfg?.expiresAt || null,
        publicKeyPem: effectivePublicKey,
      },
    };

    const verified = activateLicenseKey(app, effectiveConfig, data.key);
    if (!verified.ok) {
      return verified;
    }

    // Persist active school profile so future offline launches need zero external files
    try {
      const cfgPath = getActiveSchoolConfigPath(app);
      fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
      fs.writeFileSync(cfgPath, JSON.stringify(effectiveConfig, null, 2), 'utf-8');
    } catch {
      // non-fatal
    }

    return {
      ...verified,
      schoolConfig: effectiveConfig,
      used: data.used,
      remaining: data.remaining,
      maxSystems: data.maxSystems || verified.maxSystems,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Activation save error: ${(err && err.message) || 'Unknown error'}`,
      machineId,
    };
  }
}

module.exports = {
  getMachineId,
  getLicenseStatus,
  activateLicenseKey,
  activateWithCode,
  verifyTokenOffline,
  computeDaysRemaining,
  getActiveSchoolConfigPath,
  DEFAULT_LICENSE_DAYS,
};
