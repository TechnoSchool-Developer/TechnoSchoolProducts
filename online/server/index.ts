import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import {
  BuildJob,
  CatalogData,
  SchoolExamAttachment,
  SchoolOrderRequest,
} from './types.ts';
import {
  generateOrderTemplateBuffer,
  parseBulkSchoolsExcelBuffer,
  parseOrderExcelBuffer,
} from './excel.ts';
import {
  buildFilteredManifest,
  packageAndroidBundle,
  packageExecutiveBulkZip,
  packageSchoolExe,
  packageSharedBundle,
} from './packager.ts';
import {
  getPublicKeyPem,
  issueLicenseKey,
  normalizeMachineId,
  writeLicenseKeyPairLocal,
} from './licensing.ts';
import { hydrateFromSupabase, isSupabaseEnabled } from './db.ts';
import {
  getSession,
  handleLogin,
  handleLogout,
  handleMe,
  requireAuth,
  requireSuperAdmin,
} from './auth.ts';
import {
  attachExamToSchool,
  createSchoolRecord,
  ensureSchoolActivationCode,
  loadSchools,
  removeExamFromSchool,
  saveSchools,
} from './store.ts';
import { createUserAccount, loadUsers, saveUsers, toPublicUser } from './users.ts';
import {
  buildSchoolKeysZip,
  isLocalExeBuilderAvailable,
} from './key-bundle.ts';
import {
  handleMicrosoftAuthStart,
  handleMicrosoftCallback,
  isMicrosoftConfigured,
} from './microsoft.ts';
import { CATALOG_PATH, DIST_DIR, EXAMS_STORE_DIR, IS_VERCEL } from './paths.ts';

const PORT = Number(process.env.PORT) || 4100;
const OFFLINE_EXAM_IMAGES_DIR = 'E:\\Techno School\\Offline-app\\content\\exam-images';

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

// Hydrate local cache from Supabase once on startup (when SUPABASE_URL is configured)
let dbReadyPromise: Promise<boolean> | null = null;
app.use(async (_req, _res, next) => {
  if (isSupabaseEnabled()) {
    if (!dbReadyPromise) {
      dbReadyPromise = hydrateFromSupabase({
        onUsers: (users) => saveUsers(users, true),
        onSchools: (schools) => saveSchools(schools, true),
        onLicenseKeys: (pair) => writeLicenseKeyPairLocal(pair),
      });
    }
    try {
      await dbReadyPromise;
    } catch {
      // continue with local fallback if transient error
    }
  }
  next();
});

const upload = multer({ storage: multer.memoryStorage() });
const jobs = new Map<string, BuildJob>();

function loadCatalog(): CatalogData {
  return JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8'));
}

// Auth routes
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'technoschool-online-api',
    database: isSupabaseEnabled() ? 'supabase' : 'local-json',
    timestamp: new Date().toISOString(),
  });
});
app.post('/api/auth/login', handleLogin);
app.post('/api/auth/logout', handleLogout);
app.get('/api/auth/me', handleMe);
app.get('/api/auth/providers', (_req, res) => {
  res.json({ microsoft: isMicrosoftConfigured() });
});
app.get('/api/auth/microsoft', handleMicrosoftAuthStart);
app.get('/api/auth/microsoft/callback', handleMicrosoftCallback);

// Public read-only endpoint: lookup a school's ordered classes by Activation Code (does NOT consume a PC seat)
app.get('/api/license/order-info', (req, res) => {
  const code = String(req.query.code || '').trim().toUpperCase();
  if (!code) {
    res.status(400).json({ ok: false, error: 'Activation Code is required.' });
    return;
  }
  const schools = loadSchools();
  const sch = schools.find((s) => ensureSchoolActivationCode(s).toUpperCase() === code);
  if (!sch) {
    res.status(404).json({ ok: false, error: 'Invalid Activation Code. School not found.' });
    return;
  }
  res.json({
    ok: true,
    schoolName: sch.schoolName,
    city: sch.city || '',
    orderedSeriesSummary: sch.orderedSummary || '',
    selections: sch.selections || [],
  });
});

// Public endpoint: 1-Time Seat-Count Activation Code (no manual Machine ID copy-paste!)
app.post('/api/license/activate', (req, res) => {
  const { schoolId, activationCode, machineId, label } = req.body as {
    schoolId?: string;
    activationCode?: string;
    machineId?: string;
    label?: string;
  };
  const code = (activationCode || '').trim().toUpperCase();
  const normId = normalizeMachineId(machineId || '');
  if (!code || !normId) {
    res.status(400).json({ error: 'Activation Code and PC Machine ID are required.' });
    return;
  }

  const schools = loadSchools();
  let idx = -1;
  if (schoolId) {
    idx = schools.findIndex((s) => s.id === schoolId);
  } else {
    idx = schools.findIndex((s) => ensureSchoolActivationCode(s).toUpperCase() === code);
  }
  if (idx === -1) {
    res.status(404).json({ error: schoolId ? 'School not found.' : 'Invalid Activation Code. Please check the code and try again.' });
    return;
  }
  const sch = schools[idx];
  const expectedCode = ensureSchoolActivationCode(sch).toUpperCase();
  if (code !== expectedCode) {
    res.status(403).json({ error: 'Invalid Activation Code for this school.' });
    return;
  }

  const maxSystems = Math.max(1, Number(sch.maxSystems) || 30);
  const devices = sch.activatedDevices || [];
  const activeDevices = devices.filter((d) => !d.revoked);
  const schoolMeta = {
    schoolId: sch.id,
    schoolName: sch.schoolName,
    city: sch.city || '',
    orderedSeriesSummary: sch.orderedSummary || '',
    allowedSelections: sch.selections || [],
    publicKeyPem: getPublicKeyPem(),
  };

  // If this PC was already activated, re-issue its token WITHOUT consuming another seat
  const existing = activeDevices.find((d) => normalizeMachineId(d.machineId) === normId);
  if (existing) {
    res.json({
      ok: true,
      reused: true,
      key: existing.key,
      used: activeDevices.length,
      maxSystems,
      remaining: Math.max(0, maxSystems - activeDevices.length),
      expiresAt: sch.licenseExpiry || null,
      ...schoolMeta,
    });
    return;
  }

  if (activeDevices.length >= maxSystems) {
    res.status(403).json({
      error: `All ${maxSystems} system licenses are already used. Contact TechnoSchool to upgrade.`,
      used: activeDevices.length,
      maxSystems,
      remaining: 0,
    });
    return;
  }

  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const expiresAt = sch.licenseExpiry || defaultExpiry;
  const key = issueLicenseKey({
    schoolId: sch.id,
    schoolName: sch.schoolName,
    machineId: normId,
    maxSystems,
    issuedAt: new Date().toISOString(),
    expiresAt,
  });

  const device = {
    id: `DEV-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    machineId: normId,
    label: (label || `Lab PC ${activeDevices.length + 1}`).trim(),
    key,
    issuedBy: 'activation-code',
    activatedAt: new Date().toISOString(),
    revoked: false,
  };

  sch.activatedDevices = [device, ...devices];
  saveSchools(schools);

  const used = activeDevices.length + 1;
  res.json({
    ok: true,
    reused: false,
    key,
    used,
    maxSystems,
    remaining: Math.max(0, maxSystems - used),
    expiresAt,
    ...schoolMeta,
  });
});

// Super Admin: Manage Admins & Users
app.get('/api/users', requireSuperAdmin, (_req, res) => {
  res.json(loadUsers().map(toPublicUser));
});

app.post('/api/users', requireSuperAdmin, (req, res) => {
  try {
    const { username, email, fullName, password, role } = req.body as {
      username: string;
      email?: string;
      fullName: string;
      password?: string;
      role?: 'super_admin' | 'admin';
    };
    const created = createUserAccount({
      username,
      email,
      fullName,
      password,
      role: role || 'admin',
    });
    res.status(201).json(toPublicUser(created));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.patch('/api/users/:id', requireSuperAdmin, (req, res) => {
  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const { active } = req.body as { active?: boolean };
  if (typeof active === 'boolean') {
    users[idx].active = active;
  }
  saveUsers(users);
  res.json(toPublicUser(users[idx]));
});

app.delete('/api/users/:id', requireSuperAdmin, (req, res) => {
  const session = getSession(req);
  if (session?.userId === req.params.id) {
    res.status(400).json({ error: 'You cannot delete your own active account.' });
    return;
  }
  const users = loadUsers().filter((u) => u.id !== req.params.id);
  saveUsers(users);
  res.json({ ok: true });
});

// Catalog (Admin & Super Admin)
app.get('/api/catalog', requireAuth, (_req, res) => {
  res.json(loadCatalog());
});

// Schools List (Admin & Super Admin)
app.get('/api/schools', requireAuth, (_req, res) => {
  const schools = loadSchools();
  const groupMap = new Map<string, typeof schools>();
  for (const s of schools) {
    const arr = groupMap.get(s.orderSignature) || [];
    arr.push(s);
    groupMap.set(s.orderSignature, arr);
  }
  const sharedGroups = Array.from(groupMap.entries())
    .filter(([, list]) => list.length > 1)
    .map(([signature, list]) => ({
      signature,
      orderedSummary: list[0].orderedSummary,
      totalClasses: list[0].totalClasses,
      totalChapters: list[0].totalChapters,
      schools: list.map((x) => ({ id: x.id, schoolName: x.schoolName, city: x.city })),
    }));

  res.json({ schools, sharedGroups });
});

// Create / Delete School (Super Admin only)
app.post('/api/schools', requireSuperAdmin, (req, res) => {
  const order = req.body as SchoolOrderRequest;
  if (!order.schoolName || !order.schoolName.trim()) {
    res.status(400).json({ error: 'School name is required.' });
    return;
  }
  if (
    (!order.selections || order.selections.length === 0) &&
    (!order.eliteModuleIds || order.eliteModuleIds.length === 0)
  ) {
    res.status(400).json({ error: 'Select at least one series/class or Elite module.' });
    return;
  }

  const catalog = loadCatalog();
  const { manifest, orderedSummary, totalChapters } = buildFilteredManifest(order, catalog);
  const record = createSchoolRecord(order, orderedSummary, manifest.length, totalChapters);
  res.status(201).json(record);
});

app.delete('/api/schools/:id', requireSuperAdmin, (req, res) => {
  const schools = loadSchools();
  const next = schools.filter((s) => s.id !== req.params.id);
  saveSchools(next);
  res.json({ ok: true });
});

// ===== Hardware-ID Seat Licensing (Strict 30-System Limit, 100% Offline Verification) =====
app.get('/api/schools/:id/licenses', requireAuth, (req, res) => {
  const schools = loadSchools();
  const sch = schools.find((s) => s.id === req.params.id);
  if (!sch) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const devices = sch.activatedDevices || [];
  const activeCount = devices.filter((d) => !d.revoked).length;
  res.json({
    schoolId: sch.id,
    maxSystems: sch.maxSystems || 30,
    licenseExpiry: sch.licenseExpiry || null,
    activeCount,
    remainingCount: Math.max(0, (sch.maxSystems || 30) - activeCount),
    devices,
  });
});

app.patch('/api/schools/:id/license-limit', requireSuperAdmin, (req, res) => {
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const { maxSystems, licenseExpiry } = req.body as { maxSystems?: number; licenseExpiry?: string };
  if (typeof maxSystems === 'number' && Number.isFinite(maxSystems) && maxSystems >= 1) {
    schools[idx].maxSystems = Math.floor(maxSystems);
  }
  if (licenseExpiry !== undefined) {
    schools[idx].licenseExpiry = licenseExpiry ? String(licenseExpiry).trim() : undefined;
  }
  saveSchools(schools);
  res.json(schools[idx]);
});

app.post('/api/schools/:id/licenses/issue', requireAuth, (req, res) => {
  const session = getSession(req);
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const sch = schools[idx];
  const maxSystems = sch.maxSystems || 30;
  const devices = sch.activatedDevices || [];
  const { machineId, label } = req.body as { machineId?: string; label?: string };
  const normId = normalizeMachineId(machineId || '');

  if (!normId || normId.length < 6) {
    res.status(400).json({ error: 'Enter a valid Machine ID (e.g., TS-9F4A-2C81-77B0).' });
    return;
  }

  // If this exact Machine ID is already active, return its existing key cleanly
  const existing = devices.find((d) => !d.revoked && normalizeMachineId(d.machineId) === normId);
  if (existing) {
    res.json({ device: existing, school: sch, reused: true });
    return;
  }

  const activeCount = devices.filter((d) => !d.revoked).length;
  if (activeCount >= maxSystems) {
    res.status(403).json({
      error: `Seat limit reached (${activeCount} / ${maxSystems}). Cannot activate another PC unless a seat is revoked or limit is increased.`,
    });
    return;
  }

  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const key = issueLicenseKey({
    schoolId: sch.id,
    schoolName: sch.schoolName,
    machineId: normId,
    maxSystems,
    issuedAt: new Date().toISOString(),
    expiresAt: sch.licenseExpiry || defaultExpiry,
  });

  const device = {
    id: `DEV-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    machineId: normId,
    label: (label || `Lab PC ${activeCount + 1}`).trim(),
    key,
    issuedBy: session?.username || 'admin',
    activatedAt: new Date().toISOString(),
    revoked: false,
  };

  sch.activatedDevices = [device, ...devices];
  saveSchools(schools);
  res.status(201).json({ device, school: sch, reused: false });
});

app.post('/api/schools/:id/licenses/revoke', requireSuperAdmin, (req, res) => {
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  const { deviceId } = req.body as { deviceId?: string };
  const devices = schools[idx].activatedDevices || [];
  const dIdx = devices.findIndex((d) => d.id === deviceId);
  if (dIdx === -1) {
    res.status(404).json({ error: 'Device record not found.' });
    return;
  }
  devices[dIdx].revoked = true;
  devices[dIdx].revokedAt = new Date().toISOString();
  schools[idx].activatedDevices = devices;
  saveSchools(schools);
  res.json(schools[idx]);
});

// Attach Exam JSON to a School's Series/Class/Multiple Chapters (Admin & Super Admin)
app.post('/api/schools/:id/exam-json', requireAuth, async (req, res) => {
  const session = getSession(req);
  const { seriesId, grade, chapterNumber, chapterNumbers, examJson } = req.body as {
    seriesId: string;
    grade: number;
    chapterNumber?: number;
    chapterNumbers?: number[];
    examJson: Record<string, unknown>;
  };

  const chaptersList =
    Array.isArray(chapterNumbers) && chapterNumbers.length > 0
      ? [...new Set(chapterNumbers.map(Number).filter((n) => n > 0))].sort((a, b) => a - b)
      : chapterNumber
      ? [Number(chapterNumber)]
      : [];

  if (!seriesId || !grade || chaptersList.length === 0 || !examJson || !Array.isArray(examJson.QUESTION_DETAILS)) {
    res.status(400).json({
      error: 'Valid seriesId, grade, at least one chapter, and TechnoSchool Exam JSON (with QUESTION_DETAILS) are required.',
    });
    return;
  }

  let raw = JSON.stringify(examJson, null, 2);
  const urls = [...new Set(raw.match(/https:\/\/learntechnoschool\.in\/api\/ckeditor-upload-images\/[^"\\]+/g) || [])];
  if (urls.length > 0) {
    fs.mkdirSync(OFFLINE_EXAM_IMAGES_DIR, { recursive: true });
    for (const u of urls) {
      const name = path.basename(u);
      const dest = path.join(OFFLINE_EXAM_IMAGES_DIR, name);
      try {
        if (!fs.existsSync(dest)) {
          const resp = await fetch(u);
          if (resp.ok) {
            fs.writeFileSync(dest, Buffer.from(await resp.arrayBuffer()));
          }
        }
        if (fs.existsSync(dest)) {
          raw = raw.split(u).join(`techno://media/exam-images/${name}`);
        }
      } catch {
        // continue if offline
      }
    }
  }

  fs.mkdirSync(EXAMS_STORE_DIR, { recursive: true });
  const attId = `EXM-${Date.now().toString(36).toUpperCase()}`;
  const chTag = chaptersList.join('-');
  const filePath = path.join(EXAMS_STORE_DIR, `${req.params.id}-${seriesId}-c${grade}-ch${chTag}-${attId}.json`);
  fs.writeFileSync(filePath, raw, 'utf-8');

  const parts = examJson.QUESTION_DETAILS as Array<{ questions?: unknown[] }>;
  const questionCount = parts.reduce((sum, p) => sum + (p.questions?.length || 0), 0);

  const attachment: SchoolExamAttachment = {
    id: attId,
    seriesId,
    grade: Number(grade),
    chapterNumber: chaptersList[0],
    chapterNumbers: chaptersList,
    examTitle: String(examJson.EXAM_TITLE || examJson.EXAM_ID || `Chapters ${chaptersList.join(', ')} Exam`),
    questionCount,
    totalMarks: Number(examJson.TOTAL_MARKS) || questionCount,
    durationMinutes: Number(examJson.DURATION) || 45,
    filePath,
    uploadedBy: session?.username || 'admin',
    uploadedAt: new Date().toISOString(),
  };

  const updated = attachExamToSchool(req.params.id, attachment);
  if (!updated) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  res.json(updated);
});

app.delete('/api/schools/:id/exam-json/:attId', requireAuth, (req, res) => {
  const updated = removeExamFromSchool(req.params.id, req.params.attId);
  if (!updated) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }
  res.json(updated);
});

// Build & Download .exe (Admin & Super Admin)
app.post('/api/schools/:id/build', requireAuth, (req, res) => {
  const schools = loadSchools();
  const school = schools.find((s) => s.id === req.params.id);
  if (!school) {
    res.status(404).json({ error: 'School not found.' });
    return;
  }

  const body = (req.body || {}) as {
    platform?: 'win10' | 'win7' | 'android';
    installerType?: 'portable' | 'nsis';
  };
  const platform = body.platform || school.platform || 'win7';
  const installerType = body.installerType || school.installerType || 'portable';

  const catalog = loadCatalog();
  const jobId = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

  const job: BuildJob = {
    jobId,
    schoolId: school.id,
    schoolName: school.schoolName,
    orderedSummary: school.orderedSummary,
    platform,
    installerType,
    status: 'queued',
    progress: 5,
    message: `Queued ${platform.toUpperCase()} build for ${school.schoolName}...`,
    totalClasses: school.totalClasses,
    totalChapters: school.totalChapters,
    createdAt: new Date().toISOString(),
  };

  jobs.set(jobId, job);

  const orderReq: SchoolOrderRequest & { id?: string; examAttachments?: SchoolExamAttachment[] } = {
    id: school.id,
    schoolName: school.schoolName,
    city: school.city,
    executiveName: school.executiveName,
    contact: school.contact,
    offlineUsername: school.offlineUsername,
    offlinePassword: school.offlinePassword,
    maxSystems: school.maxSystems || 30,
    licenseExpiry: school.licenseExpiry,
    platform,
    installerType,
    deliverables: school.deliverables,
    selections: school.selections,
    eliteModuleIds: school.eliteModuleIds,
    examAttachments: school.examAttachments,
  };

  const onUpdate = (patch: Partial<BuildJob>) => {
    const current = jobs.get(jobId);
    if (current) jobs.set(jobId, { ...current, ...patch });
  };

  const runner =
    !isLocalExeBuilderAvailable()
      ? buildSchoolKeysZip(jobId, school.schoolName, [school], onUpdate)
      : platform === 'android'
      ? packageAndroidBundle(jobId, orderReq, catalog, onUpdate)
      : packageSchoolExe(jobId, orderReq, catalog, onUpdate);

  runner.catch((err) => {
    onUpdate({
      status: 'error',
      progress: 0,
      message: 'Packaging failed.',
      error: (err as Error).message,
    });
  });

  res.status(202).json(job);
});

app.post('/api/schools/shared-build', requireAuth, (req, res) => {
  const { signature } = req.body as { signature?: string };
  const schools = loadSchools().filter((s) => s.orderSignature === signature);
  if (schools.length < 2) {
    res.status(400).json({ error: 'Need at least 2 schools with the same order signature.' });
    return;
  }

  const rep = schools[0];
  const catalog = loadCatalog();
  const jobId = `SHR-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

  const job: BuildJob = {
    jobId,
    schoolName: `Shared (${schools.length} Schools)`,
    sharedSchoolNames: schools.map((s) => s.schoolName),
    orderedSummary: rep.orderedSummary,
    platform: 'win7',
    installerType: 'portable',
    status: 'queued',
    progress: 5,
    message: `Queued 1 shared .exe + ${schools.length} school shortcut folders...`,
    totalClasses: rep.totalClasses,
    totalChapters: rep.totalChapters,
    createdAt: new Date().toISOString(),
  };

  jobs.set(jobId, job);

  const repOrder: SchoolOrderRequest & { examAttachments?: SchoolExamAttachment[] } = {
    schoolName: rep.schoolName,
    city: rep.city,
    platform: 'win7',
    installerType: 'portable',
    deliverables: rep.deliverables,
    selections: rep.selections,
    eliteModuleIds: rep.eliteModuleIds,
    examAttachments: rep.examAttachments,
  };

  const sharedRunner = !isLocalExeBuilderAvailable()
    ? buildSchoolKeysZip(jobId, `Shared-${rep.orderSignature}`, schools, (patch) => {
        const current = jobs.get(jobId);
        if (current) jobs.set(jobId, { ...current, ...patch });
      })
    : packageSharedBundle(
        jobId,
        schools.map((s) => ({ schoolName: s.schoolName, city: s.city })),
        repOrder,
        catalog,
        rep.orderSignature,
        (patch) => {
          const current = jobs.get(jobId);
          if (current) jobs.set(jobId, { ...current, ...patch });
        }
      );

  sharedRunner.catch((err) => {
    const current = jobs.get(jobId);
    if (current) {
      jobs.set(jobId, {
        ...current,
        status: 'error',
        progress: 0,
        message: 'Shared packaging failed.',
        error: (err as Error).message,
      });
    }
  });

  res.status(202).json(job);
});

app.post('/api/executives/bulk-download', requireAuth, (req, res) => {
  const { executiveName, schoolIds } = req.body as {
    executiveName?: string;
    schoolIds?: string[];
  };
  const targetExec = (executiveName || '').trim();
  if (!targetExec) {
    res.status(400).json({ error: 'Executive name is required.' });
    return;
  }

  let schools = loadSchools().filter(
    (s) => (s.executiveName || '').trim().toLowerCase() === targetExec.toLowerCase()
  );
  if (Array.isArray(schoolIds) && schoolIds.length > 0) {
    const idSet = new Set(schoolIds);
    schools = schools.filter((s) => idSet.has(s.id));
  }
  if (schools.length === 0) {
    res.status(404).json({ error: `No matching schools found for executive "${targetExec}".` });
    return;
  }

  const safeSlug = targetExec
    .replace(/[^a-zA-Z0-9]+/g, '')
    .toUpperCase()
    .slice(0, 12) || 'EXEC';
  const catalog = loadCatalog();
  const jobId = `EXEC-${safeSlug}-${Date.now().toString(36).toUpperCase()}`;

  const job: BuildJob = {
    jobId,
    schoolName: `${targetExec} (${schools.length} Schools)`,
    sharedSchoolNames: schools.map((s) => s.schoolName),
    orderedSummary: `Executive Bulk Zip — ${schools.length} School EXE(s)`,
    platform: 'win7',
    installerType: 'portable',
    status: 'queued',
    progress: 5,
    message: `Queued bulk .zip build for ${targetExec} (${schools.length} schools)...`,
    totalClasses: schools.reduce((sum, s) => sum + (s.totalClasses || 0), 0),
    totalChapters: schools.reduce((sum, s) => sum + (s.totalChapters || 0), 0),
    createdAt: new Date().toISOString(),
  };

  jobs.set(jobId, job);

  const execRunner = !isLocalExeBuilderAvailable()
    ? buildSchoolKeysZip(jobId, targetExec, schools, (patch) => {
        const current = jobs.get(jobId);
        if (current) jobs.set(jobId, { ...current, ...patch });
      })
    : packageExecutiveBulkZip(jobId, targetExec, schools, catalog, (patch) => {
        const current = jobs.get(jobId);
        if (current) jobs.set(jobId, { ...current, ...patch });
      });

  execRunner.catch((err) => {
    const current = jobs.get(jobId);
    if (current) {
      jobs.set(jobId, {
        ...current,
        status: 'error',
        progress: 0,
        message: 'Executive bulk packaging failed.',
        error: (err as Error).message,
      });
    }
  });

  res.status(202).json(job);
});

app.get('/api/orders/template.xlsx', requireSuperAdmin, (_req, res) => {
  const catalog = loadCatalog();
  const buf = generateOrderTemplateBuffer(catalog);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="TechnoSchool_Order_Template.xlsx"');
  res.send(buf);
});

app.post('/api/orders/import-excel', requireSuperAdmin, upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No Excel file uploaded.' });
    return;
  }
  try {
    const catalog = loadCatalog();
    const bulkRows = parseBulkSchoolsExcelBuffer(req.file.buffer, catalog);
    if (bulkRows.length > 0) {
      const created = [];
      for (const r of bulkRows) {
        const orderReq: SchoolOrderRequest = {
          schoolName: r.schoolName,
          city: r.city,
          executiveName: r.executiveName,
          maxSystems: r.maxSystems || 30,
          platform: r.platform,
          installerType: 'portable',
          deliverables: r.deliverables,
          selections: r.selections,
          eliteModuleIds: r.eliteModuleIds,
        };
        const { manifest, orderedSummary, totalChapters } = buildFilteredManifest(orderReq, catalog);
        created.push(createSchoolRecord(orderReq, orderedSummary, manifest.length, totalChapters));
      }
      res.json({ mode: 'bulk', count: created.length, schools: created });
      return;
    }

    const parsed = parseOrderExcelBuffer(req.file.buffer, catalog);
    res.json({ mode: 'single', ...parsed });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Failed to parse Excel file.' });
  }
});

app.post('/api/schools/import-bulk-excel', requireSuperAdmin, upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No Excel file uploaded.' });
    return;
  }
  try {
    const catalog = loadCatalog();
    const rows = parseBulkSchoolsExcelBuffer(req.file.buffer, catalog);
    if (rows.length === 0) {
      res.status(400).json({ error: 'No valid school rows found in Excel.' });
      return;
    }

    const created = [];
    for (const r of rows) {
      const orderReq: SchoolOrderRequest = {
        schoolName: r.schoolName,
        city: r.city,
        executiveName: r.executiveName,
        maxSystems: r.maxSystems || 30,
        platform: r.platform,
        installerType: 'portable',
        deliverables: r.deliverables,
        selections: r.selections,
        eliteModuleIds: r.eliteModuleIds,
      };
      const { manifest, orderedSummary, totalChapters } = buildFilteredManifest(orderReq, catalog);
      const rec = createSchoolRecord(orderReq, orderedSummary, manifest.length, totalChapters);
      created.push(rec);
    }
    res.status(201).json({ count: created.length, schools: created });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Failed to import schools Excel.' });
  }
});

app.get('/api/builds', requireAuth, (_req, res) => {
  const list = Array.from(jobs.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  res.json(list);
});

app.get('/api/builds/:jobId/status', requireAuth, (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'Build job not found.' });
    return;
  }
  res.json(job);
});

app.get('/api/builds/:jobId/download', requireAuth, (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job || job.status !== 'ready' || !job.exePath || !fs.existsSync(job.exePath)) {
    res.status(404).json({ error: 'Executable not ready or missing.' });
    return;
  }
  res.download(job.exePath, job.exeFileName || 'TechnoSchool-Offline.exe');
});

app.post('/api/builds/:jobId/reveal', requireAuth, (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job || job.status !== 'ready' || !job.exePath || !fs.existsSync(job.exePath)) {
    res.status(404).json({ error: 'File not ready or missing on disk.' });
    return;
  }
  if (process.platform !== 'win32') {
    res.json({ ok: true, remote: true, fileName: job.exeFileName });
    return;
  }
  try {
    spawn('explorer.exe', [`/select,${job.exePath}`], { detached: true, stdio: 'ignore' }).unref();
    res.json({ ok: true, path: job.exePath });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Failed to open File Explorer.' });
  }
});

if (!IS_VERCEL && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
}

if (!IS_VERCEL) {
  app.listen(PORT, () => {
    console.log(`TechnoSchool Online-app server running on http://localhost:${PORT}`);
  });
}

export default app;
