import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import JSZip from 'jszip';
import { SchoolRecord } from './types.ts';
import { getPublicKeyPem } from './licensing.ts';
import { WRITABLE_DATA_DIR } from './paths.ts';
import { ensureSchoolActivationCode, loadSchools, saveSchools } from './store.ts';

export const OFFLINE_APP_WIN_DIR = 'E:\\Techno School\\Offline-app';

export function isLocalExeBuilderAvailable(): boolean {
  return (
    process.platform === 'win32' &&
    fs.existsSync(path.join(OFFLINE_APP_WIN_DIR, 'package.json'))
  );
}

function sanitizeName(raw: string, fallback: string): string {
  const cleaned = (raw || '')
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  return cleaned || fallback;
}

function buildSchoolKeyJson(sch: SchoolRecord, jobId: string) {
  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const offlineUser = sch.offlineUsername || 'school';
  const offlinePass = sch.offlinePassword || '1234';
  const passwordHash = crypto.createHash('sha256').update(offlinePass).digest('hex');
  const maxSystems = Math.max(1, Number(sch.maxSystems) || 30);
  const licenseExpiry = sch.licenseExpiry || defaultExpiry;
  const activationCode = ensureSchoolActivationCode(sch);

  return {
    offlineUser,
    offlinePass,
    activationCode,
    maxSystems,
    licenseExpiry,
    payload: {
      schoolId: sch.id,
      schoolName: sch.schoolName,
      city: sch.city || '',
      executiveName: sch.executiveName || '',
      orderId: jobId,
      orderedSeriesSummary: sch.orderedSummary,
      generatedAt: new Date().toISOString(),
      activationServerUrl: 'https://product.technoschool.in',
      auth: {
        username: offlineUser,
        passwordHash,
      },
      license: {
        required: true,
        schoolId: sch.id,
        activationCode,
        maxSystems,
        expiresAt: licenseExpiry,
        publicKeyPem: getPublicKeyPem(),
      },
    },
  };
}

export async function buildSchoolKeysZip(
  jobId: string,
  bundleTitle: string,
  schools: SchoolRecord[],
  onUpdate: (patch: {
    status?: 'queued' | 'staging' | 'packaging' | 'ready' | 'error';
    progress?: number;
    message?: string;
    exePath?: string;
    exeFileName?: string;
    exeSizeBytes?: number;
    error?: string;
  }) => void
): Promise<void> {
  const safeTitle = sanitizeName(bundleTitle, 'TechnoSchool');
  const outDir = path.join(WRITABLE_DATA_DIR, 'key-bundles');
  fs.mkdirSync(outDir, { recursive: true });

  const zip = new JSZip();
  const rootFolder = zip.folder(safeTitle)!;

  const summaryLines: string[] = [
    `TechnoSchool Offline Suite — School Key Package`,
    `Package:        ${bundleTitle}`,
    `Total Schools:  ${schools.length}`,
    `Generated:      ${new Date().toISOString()}`,
    `==========================================================`,
    ``,
    `HOW TO USE:`,
    `1. Extract this zip next to the shared _App\\ folder.`,
    `   Example:`,
    `     ${safeTitle}\\`,
    `       _App\\TechnoSchool.exe`,
    `       <School Name>\\school-key.json`,
    `       <School Name>\\Launch <School Name>.bat`,
    `2. Double-click "Launch <School Name>.bat" to open that school.`,
    `3. Activate each lab PC using its Machine ID in the online portal.`,
    ``,
    `SCHOOL LOGINS & LICENSE LIMITS:`,
    `----------------------------------------------------------`,
    ``,
  ];

  const usedNames = new Set<string>();
  const allSchools = loadSchools();
  let codesUpdated = false;
  schools.forEach((sch, idx) => {
    if (!sch.activationCode) {
      const code = ensureSchoolActivationCode(sch);
      const match = allSchools.find((x) => x.id === sch.id);
      if (match) {
        match.activationCode = code;
        codesUpdated = true;
      }
    }
    let folderName = sanitizeName(sch.schoolName, sch.id);
    let suffix = 2;
    while (usedNames.has(folderName.toLowerCase())) {
      folderName = `${sanitizeName(sch.schoolName, sch.id)} (${suffix++})`;
    }
    usedNames.add(folderName.toLowerCase());

    const keyInfo = buildSchoolKeyJson(sch, jobId);
    const schoolFolder = rootFolder.folder(folderName)!;
    const batName = `Launch ${folderName}.bat`;
    const batContent = `@echo off\r\nstart "" "%~dp0..\\_App\\TechnoSchool.exe" --school-config="%~dp0school-key.json"\r\n`;

    schoolFolder.file('school-key.json', JSON.stringify(keyInfo.payload, null, 2));
    schoolFolder.file(batName, batContent);
    const activeDevices = (sch.activatedDevices || []).filter((d) => !d.revoked);
    const keyLines =
      activeDevices.length > 0
        ? activeDevices.map(
            (d, i) =>
              `   [PC ${i + 1}] ${d.label || 'Lab PC'} (${d.machineId})\r\n   Activation Key: ${d.key}`
          )
        : [
            `   None issued yet. Open the app on the school PC, copy its Machine ID,`,
            `   then generate the key in https://product.technoschool.in -> Schools -> ${sch.schoolName}.`,
          ];

    schoolFolder.file(
      'README.txt',
      [
        `School:          ${sch.schoolName}`,
        `City:            ${sch.city || 'N/A'}`,
        `Order:           ${sch.orderedSummary}`,
        `Offline User:    ${keyInfo.offlineUser}`,
        `Offline Pass:    ${keyInfo.offlinePass}`,
        `Activation Code: ${keyInfo.activationCode}`,
        `Max Systems:     ${keyInfo.maxSystems} PCs (${Math.max(0, keyInfo.maxSystems - activeDevices.length)} remaining)`,
        `Valid Until:     ${keyInfo.licenseExpiry.slice(0, 10)} (365 Days)`,
        ``,
        `HOW TO ACTIVATE (No Machine ID needed!):`,
        `1. Open the app on the lab PC.`,
        `2. Enter Offline User, Offline Pass, and Activation Code above.`,
        `3. Remaining PC count decreases automatically (30 -> 29 -> ... -> 0).`,
        `4. After 1-time activation, the PC runs 100% offline for 365 days!`,
        ``,
        `ACTIVATED PC(S) (${activeDevices.length} / ${keyInfo.maxSystems}):`,
        ...keyLines,
        ``,
        `Place this folder next to the shared _App\\ folder and double-click:`,
        `  ${batName}`,
      ].join('\r\n')
    );

    summaryLines.push(
      `${idx + 1}. ${sch.schoolName} (${sch.city || 'N/A'})`,
      `   Folder:          ${folderName}\\`,
      `   Launcher:        ${batName}`,
      `   Key File:        school-key.json`,
      `   Order:           ${sch.orderedSummary}`,
      `   Offline User:    ${keyInfo.offlineUser}`,
      `   Offline Pass:    ${keyInfo.offlinePass}`,
      `   Activation Code: ${keyInfo.activationCode}`,
      `   Max Systems:     ${keyInfo.maxSystems} PCs (${Math.max(0, keyInfo.maxSystems - activeDevices.length)} remaining)`,
      `   Valid Until:     ${keyInfo.licenseExpiry.slice(0, 10)} (365 Days)`,
      `   Activated PCs (${activeDevices.length} / ${keyInfo.maxSystems}):`,
      ...keyLines,
      ``
    );
  });

  rootFolder.file(`${safeTitle}-Logins-And-Limits.txt`, summaryLines.join('\r\n'));

  if (codesUpdated) {
    saveSchools(allSchools);
  }

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const zipFileName = `${safeTitle}-School-Keys.zip`;
  const zipPath = path.join(outDir, `${jobId}-${zipFileName}`);
  fs.writeFileSync(zipPath, buffer);

  onUpdate({
    status: 'ready',
    progress: 100,
    message: `Instant School Key Package ready (${schools.length} school${schools.length === 1 ? '' : 's'})! Pair with shared _App\\ folder.`,
    exePath: zipPath,
    exeFileName: zipFileName,
    exeSizeBytes: buffer.length,
  });
}
