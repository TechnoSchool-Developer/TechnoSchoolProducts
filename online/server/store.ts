import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  SchoolExamAttachment,
  SchoolOrderRequest,
  SchoolRecord,
  SeriesSelection,
} from './types.ts';
import { SCHOOLS_FILE } from './paths.ts';
import { isSupabaseEnabled, syncSchoolsToDb } from './db.ts';

export function computeOrderSignature(
  selections: SeriesSelection[],
  eliteModuleIds: string[],
  deliverables: string[]
): string {
  const normSel = selections
    .filter((s) => s.grades.length > 0)
    .map((s) => ({
      seriesId: s.seriesId,
      grades: [...s.grades].sort((a, b) => a - b),
    }))
    .sort((a, b) => a.seriesId.localeCompare(b.seriesId));

  const normElite = [...eliteModuleIds].sort();
  const normDeliv = [...deliverables].sort();

  const raw = JSON.stringify({ normSel, normElite, normDeliv });
  return crypto.createHash('sha1').update(raw).digest('hex').slice(0, 10).toUpperCase();
}

export function loadSchools(): SchoolRecord[] {
  if (!fs.existsSync(SCHOOLS_FILE)) {
    const seed: SchoolRecord[] = [
      {
        id: 'SCH-001',
        schoolName: 'St. Xavier Public School',
        city: 'Chennai',
        platform: 'win7',
        installerType: 'portable',
        deliverables: ['ppt', 'video', 'exam', 'cbt'],
        selections: [{ seriesId: 'regular', grades: [1, 2, 3, 4, 5] }],
        eliteModuleIds: [],
        orderSignature: computeOrderSignature(
          [{ seriesId: 'regular', grades: [1, 2, 3, 4, 5] }],
          [],
          ['ppt', 'video', 'exam', 'cbt']
        ),
        orderedSummary: 'REGULAR (C1, C2, C3, C4, C5)',
        totalClasses: 5,
        totalChapters: 42,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'SCH-002',
        schoolName: 'National Model High School',
        city: 'Madurai',
        platform: 'win7',
        installerType: 'portable',
        deliverables: ['ppt', 'video', 'exam', 'cbt'],
        selections: [{ seriesId: 'regular', grades: [1, 2, 3, 4, 5] }],
        eliteModuleIds: [],
        orderSignature: computeOrderSignature(
          [{ seriesId: 'regular', grades: [1, 2, 3, 4, 5] }],
          [],
          ['ppt', 'video', 'exam', 'cbt']
        ),
        orderedSummary: 'REGULAR (C1, C2, C3, C4, C5)',
        totalClasses: 5,
        totalChapters: 42,
        createdAt: new Date().toISOString(),
      },
    ];
    saveSchools(seed);
    return seed;
  }
  return JSON.parse(fs.readFileSync(SCHOOLS_FILE, 'utf-8'));
}

export function saveSchools(schools: SchoolRecord[], skipRemote = false): void {
  fs.mkdirSync(path.dirname(SCHOOLS_FILE), { recursive: true });
  fs.writeFileSync(SCHOOLS_FILE, JSON.stringify(schools, null, 2), 'utf-8');
  if (!skipRemote && isSupabaseEnabled()) {
    syncSchoolsToDb(schools).catch(() => {});
  }
}

export function generateActivationCode(schoolName: string): string {
  const slug = (schoolName || 'SCH')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'X');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `TS-${slug}-${rand}`;
}

export function ensureSchoolActivationCode(sch: SchoolRecord): string {
  if (sch.activationCode && sch.activationCode.trim()) return sch.activationCode;
  sch.activationCode = generateActivationCode(sch.schoolName);
  return sch.activationCode;
}

export function createSchoolRecord(
  order: SchoolOrderRequest,
  orderedSummary: string,
  totalClasses: number,
  totalChapters: number
): SchoolRecord {
  const schools = loadSchools();
  const slug =
    order.schoolName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 10) || 'school';
  const record: SchoolRecord = {
    id: `SCH-${String(schools.length + 1).padStart(3, '0')}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`,
    schoolName: order.schoolName.trim(),
    city: (order.city || '').trim(),
    executiveName: (order.executiveName || '').trim() || undefined,
    contact: (order.contact || '').trim() || undefined,
    offlineUsername: (order.offlineUsername || slug).trim(),
    offlinePassword: (order.offlinePassword || '1234').trim(),
    activationCode: generateActivationCode(order.schoolName),
    maxSystems: Math.max(1, Number(order.maxSystems) || 30),
    licenseExpiry: order.licenseExpiry || undefined,
    activatedDevices: [],
    platform: order.platform || 'win7',
    installerType: order.installerType || 'portable',
    deliverables: order.deliverables,
    selections: order.selections,
    eliteModuleIds: order.eliteModuleIds,
    orderSignature: computeOrderSignature(
      order.selections,
      order.eliteModuleIds,
      order.deliverables
    ),
    orderedSummary,
    totalClasses,
    totalChapters,
    createdAt: new Date().toISOString(),
  };
  schools.unshift(record);
  saveSchools(schools);
  return record;
}

export function attachExamToSchool(
  schoolId: string,
  attachment: SchoolExamAttachment
): SchoolRecord | null {
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === schoolId);
  if (idx === -1) return null;

  const existing = schools[idx].examAttachments || [];
  const newChSet = new Set(
    attachment.chapterNumbers && attachment.chapterNumbers.length > 0
      ? attachment.chapterNumbers
      : attachment.chapterNumber
      ? [attachment.chapterNumber]
      : []
  );

  // Remove exact same (seriesId, grade, same chapters) or strip overlapping chapters from older attachments
  const updatedExisting: SchoolExamAttachment[] = [];
  for (const a of existing) {
    if (a.seriesId === attachment.seriesId && a.grade === attachment.grade) {
      const aChs = (
        a.chapterNumbers && a.chapterNumbers.length > 0
          ? a.chapterNumbers
          : a.chapterNumber
          ? [a.chapterNumber]
          : []
      ).filter((ch) => !newChSet.has(ch));
      if (aChs.length > 0) {
        updatedExisting.push({ ...a, chapterNumbers: aChs });
      }
    } else {
      updatedExisting.push(a);
    }
  }

  schools[idx].examAttachments = [attachment, ...updatedExisting];
  saveSchools(schools);
  return schools[idx];
}

export function removeExamFromSchool(
  schoolId: string,
  attachmentId: string
): SchoolRecord | null {
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === schoolId);
  if (idx === -1) return null;
  schools[idx].examAttachments = (schools[idx].examAttachments || []).filter(
    (a) => a.id !== attachmentId
  );
  saveSchools(schools);
  return schools[idx];
}
