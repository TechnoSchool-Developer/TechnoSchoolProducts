import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { CatalogData, SchoolExamAttachment, SchoolOrderRequest, SchoolRecord } from './types.ts';
import { getPublicKeyPem } from './licensing.ts';

const OFFLINE_APP_DIR = 'E:\\Techno School\\Offline-app';
const BUILDS_ROOT = 'D:\\TechnoSchool-Builds';

interface OfflineChapter {
  id: string;
  number: number;
  title: string;
  subject: string;
  description: string;
  ppt: {
    available: boolean;
    pdfUrl?: string;
    pptPath?: string;
    slideCount: number;
    demoSlides?: Array<{
      id: string;
      title: string;
      subtitle?: string;
      bulletPoints: string[];
      highlightNote?: string;
    }>;
  };
  video: {
    available: boolean;
    videoUrl?: string;
    exePath?: string;
    durationLabel: string;
  };
  exam: {
    available: boolean;
    examUrl?: string;
    richExam?: unknown;
    ptExePath?: string;
    durationMinutes: number;
    questionCount: number;
    demoExam?: {
      title: string;
      durationMinutes: number;
      passingPercentage: number;
      questions: Array<{
        id: string;
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    };
    cbtExes?: Array<{ title: string; exePath: string }>;
  };
}

interface OfflineClassItem {
  id: string;
  number: number;
  name: string;
  seriesId?: string;
  seriesName?: string;
  levelLabel: string;
  focusArea: string;
  chapters: OfflineChapter[];
}

function buildFallbackChapters(
  seriesName: string,
  gradeLabel: string,
  titles: string[],
  deliverables: Set<string>
): OfflineChapter[] {
  const allowPpt = deliverables.has('ppt') || deliverables.has('courseware');
  const allowVideo = deliverables.has('video');
  const allowExam = deliverables.has('exam') || deliverables.has('cbt');

  return titles.map((title, idx) => {
    const chNum = idx + 1;
    return {
      id: `ch-${String(chNum).padStart(2, '0')}`,
      number: chNum,
      title,
      subject: seriesName,
      description: `${seriesName} — ${gradeLabel}: ${title}`,
      ppt: {
        available: allowPpt,
        slideCount: 4,
        demoSlides: [
          {
            id: `s-${chNum}-1`,
            title,
            subtitle: `${seriesName} • ${gradeLabel} • Chapter ${chNum}`,
            bulletPoints: [
              `Introduction & key concepts of ${title}`,
              'Classroom guided demonstration and visual examples',
              'Hands-on practical activity & review',
            ],
            highlightNote: 'NEP 2020 & NCF 2023 Aligned Curriculum',
          },
        ],
      },
      video: {
        available: allowVideo,
        durationLabel: '10 mins',
      },
      exam: {
        available: allowExam,
        durationMinutes: 10,
        questionCount: 2,
        demoExam: {
          title: `${title} — Practice Assessment`,
          durationMinutes: 10,
          passingPercentage: 40,
          questions: [
            {
              id: `q-${chNum}-1`,
              question: `Which topic is covered in ${gradeLabel} Chapter ${chNum}?`,
              options: [title, 'Unrelated Topic A', 'Unrelated Topic B', 'None of the above'],
              correctIndex: 0,
              explanation: `Chapter ${chNum} focuses on "${title}".`,
            },
            {
              id: `q-${chNum}-2`,
              question: `Which TechnoSchool series includes "${title}" in ${gradeLabel}?`,
              options: ['Other Series', seriesName, 'Archive Only', 'None'],
              correctIndex: 1,
              explanation: `This module belongs to the ${seriesName} series.`,
            },
          ],
        },
      },
    };
  });
}

function copyDirFiltered(srcDir: string, destDir: string, deliverables: Set<string>) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });

  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      const folderLower = entry.name.toLowerCase();
      if (folderLower === 'ppt' && !deliverables.has('ppt') && !deliverables.has('courseware')) {
        continue;
      }
      if (folderLower === 'video' && !deliverables.has('video')) {
        continue;
      }
      if (folderLower === 'cbt' && !deliverables.has('video') && !deliverables.has('cbt')) {
        continue;
      }
      if (folderLower === 'pt' && !deliverables.has('exam')) {
        continue;
      }
      if (folderLower === 'templates' && !deliverables.has('template') && !deliverables.has('ppt')) {
        continue;
      }
      copyDirFiltered(srcPath, destPath, deliverables);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export function buildFilteredManifest(
  order: SchoolOrderRequest & { examAttachments?: SchoolExamAttachment[] },
  catalog: CatalogData,
  stagingContentDir?: string
): { manifest: OfflineClassItem[]; orderedSummary: string; totalChapters: number } {
  const deliverables = new Set(order.deliverables);
  const regularManifestPath = path.join(
    OFFLINE_APP_DIR,
    'src',
    'data',
    'regularRevisedManifest.json'
  );
  const regularClasses: OfflineClassItem[] = fs.existsSync(regularManifestPath)
    ? JSON.parse(fs.readFileSync(regularManifestPath, 'utf-8'))
    : [];

  const pearlManifestPath = path.join(OFFLINE_APP_DIR, 'content', 'pearl-manifest.json');
  const pearlClasses: OfflineClassItem[] = fs.existsSync(pearlManifestPath)
    ? JSON.parse(fs.readFileSync(pearlManifestPath, 'utf-8'))
    : [];

  const manifest: OfflineClassItem[] = [];
  const summaryParts: string[] = [];

  for (const sel of order.selections) {
    const seriesDef = catalog.series.find((s) => s.id === sel.seriesId);
    if (!seriesDef || sel.grades.length === 0) continue;

    const sortedGrades = [...sel.grades].sort((a, b) => a - b);
    summaryParts.push(`${seriesDef.name} (${sortedGrades.map((g) => `C${g}`).join(', ')})`);

    for (const gradeNum of sortedGrades) {
      const gradeDef = seriesDef.grades.find((g) => g.grade === gradeNum);
      if (!gradeDef) continue;

      if (sel.seriesId === 'pearl') {
        const pClass = pearlClasses.find((c) => c.number === gradeNum);
        if (pClass) {
          const cloned: OfflineClassItem = JSON.parse(JSON.stringify(pClass));
          cloned.seriesId = 'pearl';
          cloned.seriesName = seriesDef.name;
          manifest.push(cloned);

          if (stagingContentDir) {
            const srcClassDir = path.join(
              OFFLINE_APP_DIR,
              'content',
              'pearl',
              `class-${String(gradeNum).padStart(2, '0')}`
            );
            const destClassDir = path.join(
              stagingContentDir,
              'pearl',
              `class-${String(gradeNum).padStart(2, '0')}`
            );
            copyDirFiltered(srcClassDir, destClassDir, deliverables);

            const imgSrc = path.join(OFFLINE_APP_DIR, 'content', 'exam-images');
            if (fs.existsSync(imgSrc)) {
              fs.cpSync(imgSrc, path.join(stagingContentDir, 'exam-images'), { recursive: true });
            }
          }
          continue;
        }
      }

      if (sel.seriesId === 'regular') {
        const regClass = regularClasses.find((c) => c.number === gradeNum);
        if (regClass) {
          const cloned: OfflineClassItem = JSON.parse(JSON.stringify(regClass));
          cloned.id = `${sel.seriesId}-${regClass.id}`;
          cloned.seriesId = sel.seriesId;
          cloned.seriesName = seriesDef.name;

          // Filter deliverables per chapter
          cloned.chapters = cloned.chapters.map((ch) => ({
            ...ch,
            ppt: {
              ...ch.ppt,
              available:
                ch.ppt.available && (deliverables.has('ppt') || deliverables.has('courseware')),
            },
            video: {
              ...ch.video,
              available: ch.video.available && deliverables.has('video'),
            },
            exam: {
              ...ch.exam,
              available: ch.exam.available && (deliverables.has('exam') || deliverables.has('cbt')),
              cbtExes:
                deliverables.has('cbt') || deliverables.has('exam') ? ch.exam.cbtExes : [],
            },
          }));

          manifest.push(cloned);

          if (stagingContentDir) {
            const srcClassDir = path.join(
              OFFLINE_APP_DIR,
              'content',
              `class-${String(gradeNum).padStart(2, '0')}`
            );
            const destClassDir = path.join(
              stagingContentDir,
              `class-${String(gradeNum).padStart(2, '0')}`
            );
            copyDirFiltered(srcClassDir, destClassDir, deliverables);
          }
          continue;
        }
      }

      // Generic series from catalog.json
      const richExamPath = path.join(OFFLINE_APP_DIR, 'content', 'exams', 'new-regular-c1-ch3.json');
      const hasNewRegExam =
        sel.seriesId === 'new-regular' && gradeNum === 1 && fs.existsSync(richExamPath);
      const loadedRichExam = hasNewRegExam
        ? JSON.parse(fs.readFileSync(richExamPath, 'utf-8'))
        : null;

      if (stagingContentDir && hasNewRegExam) {
        const imgSrc = path.join(OFFLINE_APP_DIR, 'content', 'exam-images');
        if (fs.existsSync(imgSrc)) {
          fs.cpSync(imgSrc, path.join(stagingContentDir, 'exam-images'), { recursive: true });
        }
        const ptSrc = path.join(
          OFFLINE_APP_DIR,
          'content',
          'class-01',
          'pt',
          'Chapter_3_-_Know_Your_Mouse.exe'
        );
        if (fs.existsSync(ptSrc)) {
          const ptDestDir = path.join(stagingContentDir, 'class-01', 'pt');
          fs.mkdirSync(ptDestDir, { recursive: true });
          fs.copyFileSync(ptSrc, path.join(ptDestDir, 'Chapter_3_-_Know_Your_Mouse.exe'));
        }
      }

      const chapters = buildFallbackChapters(
        seriesDef.name,
        gradeDef.label,
        gradeDef.chapters,
        deliverables
      );

      if (loadedRichExam && chapters[2]) {
        chapters[2].exam = {
          ...chapters[2].exam,
          available: deliverables.has('exam'),
          durationMinutes: Number(loadedRichExam.DURATION) || 45,
          questionCount: 23,
          richExam: loadedRichExam,
          ptExePath: 'class-01/pt/Chapter_3_-_Know_Your_Mouse.exe',
        };
      }

      manifest.push({
        id: `${sel.seriesId}-grade-${gradeNum}`,
        number: gradeNum,
        name: gradeDef.label,
        seriesId: sel.seriesId,
        seriesName: seriesDef.name,
        levelLabel: gradeDef.levelLabel,
        focusArea: gradeDef.focusArea,
        chapters,
      });
    }
  }

  // Elite Single-Content Modules
  if (order.eliteModuleIds.length > 0) {
    const eliteNames: string[] = [];
    order.eliteModuleIds.forEach((modId, idx) => {
      const mod = catalog.eliteModules.find((m) => m.id === modId);
      if (!mod) return;
      eliteNames.push(mod.name);
      manifest.push({
        id: mod.id,
        number: idx + 1,
        name: mod.name,
        seriesId: 'elite',
        seriesName: 'ELITE',
        levelLabel: mod.levelLabel,
        focusArea: mod.focusArea,
        chapters: buildFallbackChapters('ELITE', mod.name, mod.chapters, deliverables),
      });
    });
    if (eliteNames.length > 0) {
      summaryParts.push(`ELITE (${eliteNames.join(', ')})`);
    }
  }

  const totalChapters = manifest.reduce((sum, c) => sum + c.chapters.length, 0);

  // Apply custom per-school attached Exam JSONs
  if (order.examAttachments && order.examAttachments.length > 0) {
    if (stagingContentDir) {
      const imgSrc = path.join(OFFLINE_APP_DIR, 'content', 'exam-images');
      if (fs.existsSync(imgSrc)) {
        fs.cpSync(imgSrc, path.join(stagingContentDir, 'exam-images'), { recursive: true });
      }
    }
    for (const att of order.examAttachments) {
      const targetClass = manifest.find(
        (c) => (c.seriesId === att.seriesId || (!c.seriesId && att.seriesId === 'regular')) && c.number === att.grade
      );
      if (!targetClass || !fs.existsSync(att.filePath)) continue;
      const chList =
        att.chapterNumbers && att.chapterNumbers.length > 0
          ? att.chapterNumbers
          : att.chapterNumber
          ? [att.chapterNumber]
          : [];
      try {
        const richExam = JSON.parse(fs.readFileSync(att.filePath, 'utf-8'));
        for (const chNum of chList) {
          const targetChapter = targetClass.chapters.find((ch) => ch.number === chNum);
          if (!targetChapter) continue;
          targetChapter.exam = {
            ...targetChapter.exam,
            available: true,
            durationMinutes: att.durationMinutes || targetChapter.exam.durationMinutes,
            questionCount: att.questionCount || targetChapter.exam.questionCount,
            richExam,
          };
        }
      } catch {
        // ignore invalid exam JSON
      }
    }
  }

  return {
    manifest,
    orderedSummary: summaryParts.join(' • ') || 'Custom Selection',
    totalChapters,
  };
}

export async function packageSchoolExe(
  jobId: string,
  order: SchoolOrderRequest & { dirOnly?: boolean },
  catalog: CatalogData,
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
  const jobDir = path.join(BUILDS_ROOT, jobId);
  const stagingContentDir = path.join(jobDir, 'content');
  const outputDir = path.join(jobDir, 'release');

  fs.mkdirSync(stagingContentDir, { recursive: true });
  fs.mkdirSync(outputDir, { recursive: true });

  onUpdate({
    status: 'staging',
    progress: 20,
    message: 'Filtering ordered series & copying offline assets...',
  });

  const { manifest, orderedSummary } = buildFilteredManifest(
    order,
    catalog,
    stagingContentDir
  );

  fs.writeFileSync(
    path.join(stagingContentDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf-8'
  );

  const offlineUser = order.offlineUsername || 'school';
  const offlinePass = order.offlinePassword || '1234';
  const passwordHash = crypto.createHash('sha256').update(offlinePass).digest('hex');

  fs.writeFileSync(
    path.join(stagingContentDir, 'school-config.json'),
    JSON.stringify(
      {
        schoolId: (order as { id?: string }).id || jobId,
        schoolName: order.schoolName,
        orderId: jobId,
        orderedSeriesSummary: orderedSummary,
        generatedAt: new Date().toISOString(),
        auth: {
          username: offlineUser,
          passwordHash,
        },
        license: {
          required: true,
          schoolId: (order as { id?: string }).id || jobId,
          maxSystems: Math.max(1, Number(order.maxSystems) || 30),
          expiresAt: order.licenseExpiry || null,
          publicKeyPem: getPublicKeyPem(),
        },
      },
      null,
      2
    ),
    'utf-8'
  );

  onUpdate({
    status: 'packaging',
    progress: 50,
    message: `Packaging Windows .exe (${order.installerType.toUpperCase()}) with electron-builder...`,
  });

  const safeSlug = order.schoolName
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'School';

  const productName = `TechnoSchool-${safeSlug}`;
  const target = order.dirOnly ? 'dir' : order.installerType === 'nsis' ? 'nsis' : 'portable';

  const offlinePkg = JSON.parse(
    fs.readFileSync(path.join(OFFLINE_APP_DIR, 'package.json'), 'utf-8')
  );
  const builderConfig = {
    ...(offlinePkg.build || {}),
    productName,
    compression: 'store',
    directories: {
      ...(offlinePkg.build?.directories || {}),
      output: outputDir,
    },
    extraResources: [
      {
        from: stagingContentDir,
        to: 'content',
        filter: ['**/*'],
      },
    ],
    win: {
      ...(offlinePkg.build?.win || {}),
      target: [target],
    },
  };
  const builderConfigPath = path.join(jobDir, 'electron-builder.json');
  fs.writeFileSync(builderConfigPath, JSON.stringify(builderConfig, null, 2), 'utf-8');

  const safeTempDir = 'D:\\temp';
  fs.mkdirSync(safeTempDir, { recursive: true });

  await new Promise<void>((resolve, reject) => {
    const cmd = `npx.cmd electron-builder --win ${target} --config "${builderConfigPath}"`;
    const child = spawn(cmd, [], {
      cwd: OFFLINE_APP_DIR,
      shell: true,
      env: {
        ...process.env,
        TEMP: safeTempDir,
        TMP: safeTempDir,
        ELECTRON_BUILDER_CACHE: path.join(safeTempDir, 'eb-cache'),
      },
    });

    let stderrTail = '';
    child.stdout?.on('data', (chunk) => {
      const text = chunk.toString();
      if (text.includes('building')) {
        onUpdate({ progress: 75, message: 'Compiling Windows executable...' });
      }
    });
    child.stderr?.on('data', (chunk) => {
      stderrTail = (stderrTail + chunk.toString()).slice(-1500);
    });

    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`electron-builder exited with code ${code}: ${stderrTail}`));
      }
    });
    child.on('error', (err) => reject(err));
  });

  if (order.dirOnly) {
    const unpackedDir = path.join(outputDir, 'win-unpacked');
    if (!fs.existsSync(unpackedDir)) {
      throw new Error('Build succeeded but win-unpacked folder was not found.');
    }
    onUpdate({
      status: 'ready',
      progress: 100,
      message: 'Windows app folder (win-unpacked) ready!',
      exePath: unpackedDir,
      exeFileName: 'win-unpacked',
    });
    return;
  }

  const exeFiles = fs
    .readdirSync(outputDir)
    .filter((f) => f.toLowerCase().endsWith('.exe'))
    .map((f) => path.join(outputDir, f));

  if (exeFiles.length === 0) {
    throw new Error('Build succeeded but no .exe file was found in output directory.');
  }

  const finalExe = exeFiles[0];
  const stat = fs.statSync(finalExe);

  onUpdate({
    status: 'ready',
    progress: 100,
    message: 'Custom Offline .exe is ready for download!',
    exePath: finalExe,
    exeFileName: path.basename(finalExe),
    exeSizeBytes: stat.size,
  });
}

async function runPowerShell(script: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], {
      shell: false,
    });
    let stderr = '';
    child.stderr?.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`PowerShell failed (${code}): ${stderr}`));
    });
    child.on('error', reject);
  });
}

export async function packageAndroidBundle(
  jobId: string,
  order: SchoolOrderRequest,
  catalog: CatalogData,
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
  const jobDir = path.join(BUILDS_ROOT, jobId);
  const androidRoot = path.join(jobDir, 'android-bundle');
  const stagingContentDir = path.join(androidRoot, 'www', 'content');
  const outputDir = path.join(jobDir, 'release');

  fs.mkdirSync(stagingContentDir, { recursive: true });
  fs.mkdirSync(outputDir, { recursive: true });

  onUpdate({
    status: 'staging',
    progress: 25,
    message: 'Staging filtered content & Offline-app web bundle for Android...',
  });

  const { manifest, orderedSummary } = buildFilteredManifest(order, catalog, stagingContentDir);
  fs.writeFileSync(path.join(stagingContentDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');
  const offlineUser = order.offlineUsername || 'school';
  const offlinePass = order.offlinePassword || '1234';
  const passwordHash = crypto.createHash('sha256').update(offlinePass).digest('hex');

  fs.writeFileSync(
    path.join(stagingContentDir, 'school-config.json'),
    JSON.stringify(
      {
        schoolId: (order as { id?: string }).id || jobId,
        schoolName: order.schoolName,
        orderId: jobId,
        orderedSeriesSummary: orderedSummary,
        generatedAt: new Date().toISOString(),
        auth: {
          username: offlineUser,
          passwordHash,
        },
        license: {
          required: true,
          schoolId: (order as { id?: string }).id || jobId,
          maxSystems: Math.max(1, Number(order.maxSystems) || 30),
          expiresAt: order.licenseExpiry || null,
          publicKeyPem: getPublicKeyPem(),
        },
      },
      null,
      2
    ),
    'utf-8'
  );

  // Copy built Offline-app dist/ into android-bundle/www/
  const offlineDist = path.join(OFFLINE_APP_DIR, 'dist');
  if (fs.existsSync(offlineDist)) {
    fs.cpSync(offlineDist, path.join(androidRoot, 'www'), { recursive: true });
  }

  const safeSlug =
    order.schoolName
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'School';

  fs.writeFileSync(
    path.join(androidRoot, 'capacitor.config.json'),
    JSON.stringify(
      {
        appId: `in.technoschool.offline.${safeSlug.toLowerCase().replace(/[^a-z0-9]/g, '') || 'app'}`,
        appName: `TechnoSchool - ${order.schoolName}`,
        webDir: 'www',
        bundledWebRuntime: false,
      },
      null,
      2
    ),
    'utf-8'
  );

  onUpdate({
    status: 'packaging',
    progress: 70,
    message: 'Compressing Android Offline Bundle (.zip)...',
  });

  const zipName = `TechnoSchool-${safeSlug}-Android-Offline.zip`;
  const zipPath = path.join(outputDir, zipName);
  await runPowerShell(
    `Compress-Archive -Path "${androidRoot}\\*" -DestinationPath "${zipPath}" -Force`
  );

  const stat = fs.statSync(zipPath);
  onUpdate({
    status: 'ready',
    progress: 100,
    message: 'Android Offline Bundle (.zip) is ready!',
    exePath: zipPath,
    exeFileName: zipName,
    exeSizeBytes: stat.size,
  });
}

export async function packageSharedBundle(
  jobId: string,
  schools: Array<{ schoolName: string; city?: string }>,
  representativeOrder: SchoolOrderRequest,
  catalog: CatalogData,
  signature: string,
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
  const jobDir = path.join(BUILDS_ROOT, jobId);
  const bundleDir = path.join(jobDir, 'shared-bundle');
  const outputDir = path.join(jobDir, 'release');
  fs.mkdirSync(bundleDir, { recursive: true });
  fs.mkdirSync(outputDir, { recursive: true });

  // 1. Build ONE shared unpacked app (instant launch, zero %TEMP% extraction delay)
  await packageSchoolExe(
    `${jobId}-engine`,
    {
      ...representativeOrder,
      schoolName: 'TechnoSchool-Shared',
      installerType: 'portable',
      dirOnly: true,
    },
    catalog,
    (patch) => {
      if (patch.status !== 'ready') {
        onUpdate({
          status: patch.status,
          progress: Math.min(75, patch.progress || 30),
          message: patch.message,
        });
      }
    }
  );

  onUpdate({
    status: 'packaging',
    progress: 82,
    message: `Copying instant-launch app & creating ${schools.length} school shortcut folders...`,
  });

  const unpackedSrc = path.join(BUILDS_ROOT, `${jobId}-engine`, 'release', 'win-unpacked');
  const sharedAppDir = path.join(bundleDir, 'SharedApp');
  if (!fs.existsSync(unpackedSrc)) {
    throw new Error('Shared unpacked app folder was not produced.');
  }
  fs.cpSync(unpackedSrc, sharedAppDir, { recursive: true });

  const unpackedExe = fs
    .readdirSync(sharedAppDir)
    .find((f) => f.toLowerCase().endsWith('.exe'));
  if (!unpackedExe) {
    throw new Error('Shared .exe executable was not found in SharedApp.');
  }
  const sharedExeName = 'TechnoSchool-Shared.exe';
  if (unpackedExe !== sharedExeName) {
    fs.renameSync(path.join(sharedAppDir, unpackedExe), path.join(sharedAppDir, sharedExeName));
  }

  // 2. Create per-school folder with Windows .lnk shortcut & .bat launcher
  for (const s of schools) {
    const safeFolder =
      s.schoolName.replace(/[<>:"/\\|?*]+/g, '').trim() || 'School';
    const schoolFolder = path.join(bundleDir, safeFolder);
    fs.mkdirSync(schoolFolder, { recursive: true });

    const batContent = `@echo off\r\nstart "" "%~dp0..\\SharedApp\\${sharedExeName}" --school="${s.schoolName}"\r\n`;
    fs.writeFileSync(path.join(schoolFolder, `Launch ${safeFolder}.bat`), batContent, 'utf-8');
    fs.writeFileSync(
      path.join(schoolFolder, 'school-info.txt'),
      `School: ${s.schoolName}\r\nCity: ${s.city || '-'}\r\nShared Order Signature: ${signature}\r\n`,
      'utf-8'
    );

    const lnkPath = path.join(schoolFolder, `Launch ${safeFolder}.lnk`);
    const targetExe = path.join(sharedAppDir, sharedExeName);
    const psScript = `$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut('${lnkPath.replace(/'/g, "''")}'); $sc.TargetPath = '${targetExe.replace(/'/g, "''")}'; $sc.Arguments = '--school="${s.schoolName.replace(/"/g, '')}"'; $sc.WorkingDirectory = '${sharedAppDir.replace(/'/g, "''")}'; $sc.Save()`;
    await runPowerShell(psScript);
  }

  onUpdate({
    status: 'packaging',
    progress: 92,
    message: 'Zipping shared .exe + per-school shortcut folders...',
  });

  const zipName = `TechnoSchool-Shared-${signature}.zip`;
  const zipPath = path.join(outputDir, zipName);
  await runPowerShell(
    `Compress-Archive -Path "${bundleDir}\\*" -DestinationPath "${zipPath}" -Force`
  );

  const stat = fs.statSync(zipPath);
  onUpdate({
    status: 'ready',
    progress: 100,
    message: `Shared bundle ready (${schools.length} school folders + 1 shared .exe)!`,
    exePath: zipPath,
    exeFileName: zipName,
    exeSizeBytes: stat.size,
  });
}

function sanitizeWinName(raw: string, fallback: string): string {
  const cleaned = (raw || '')
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  return cleaned || fallback;
}

async function zipDirectory(sourceDir: string, zipPath: string): Promise<void> {
  const sevenZip = 'C:\\Program Files\\7-Zip\\7z.exe';
  if (fs.existsSync(sevenZip)) {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(sevenZip, ['a', '-tzip', '-mx=1', zipPath, sourceDir], {
        windowsHide: true,
        env: { ...process.env, TEMP: 'D:\\temp', TMP: 'D:\\temp' },
      });
      let stderr = '';
      child.stderr.on('data', (d) => (stderr += d.toString()));
      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`7-Zip failed (exit ${code}): ${stderr.slice(0, 300)}`));
      });
    });
    return;
  }

  await runPowerShell(
    `Compress-Archive -Path "${sourceDir}" -DestinationPath "${zipPath}" -Force`
  );
}

export async function packageExecutiveBulkZip(
  jobId: string,
  executiveName: string,
  schools: SchoolRecord[],
  catalog: CatalogData,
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
  if (schools.length === 0) {
    throw new Error(`No schools found for executive "${executiveName}".`);
  }

  const safeExecName = sanitizeWinName(executiveName, 'Executive');
  const jobDir = path.join(BUILDS_ROOT, jobId);
  const execFolder = path.join(jobDir, safeExecName);
  fs.mkdirSync(execFolder, { recursive: true });

  // Group schools by orderSignature so identical orders compile only ONCE
  const groups = new Map<string, SchoolRecord[]>();
  for (const s of schools) {
    const key = s.orderSignature || 'default';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(s);
  }

  const uniqueSignatures = Array.from(groups.keys());
  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const credentialsLines: string[] = [
    `TechnoSchool Offline Suite — Executive Bulk Package`,
    `Executive: ${executiveName}`,
    `Total Schools: ${schools.length}`,
    `Unique Builds Compiled: ${uniqueSignatures.length}`,
    `Generated: ${new Date().toISOString()}`,
    `==========================================================`,
    ``,
  ];

  const usedFolderNames = new Set<string>();
  let processedSchools = 0;

  for (let gIdx = 0; gIdx < uniqueSignatures.length; gIdx++) {
    const sig = uniqueSignatures[gIdx];
    const groupSchools = groups.get(sig)!;
    const rep = groupSchools[0];
    const engineJobId = `${jobId}-base-${sig.replace(/[^a-zA-Z0-9_-]/g, '')}`;

    onUpdate({
      status: 'staging',
      progress: Math.min(60, Math.round(10 + (gIdx / uniqueSignatures.length) * 45)),
      message: `Building shared engine ${gIdx + 1}/${uniqueSignatures.length} for ${groupSchools.length} school(s)...`,
    });

    await packageSchoolExe(
      engineJobId,
      {
        schoolName: 'TechnoSchool-App',
        city: rep.city,
        executiveName,
        platform: 'win7',
        installerType: 'portable',
        dirOnly: true,
        deliverables: rep.deliverables,
        selections: rep.selections,
        eliteModuleIds: rep.eliteModuleIds,
        examAttachments: rep.examAttachments,
      } as SchoolOrderRequest & { examAttachments?: SchoolExamAttachment[]; dirOnly?: boolean },
      catalog,
      (patch) => {
        if (patch.status !== 'ready') {
          const next: {
            status?: 'queued' | 'staging' | 'packaging' | 'ready' | 'error';
            progress?: number;
            message?: string;
          } = {
            message: `[Engine ${gIdx + 1}/${uniqueSignatures.length}] ${patch.message || 'Building...'}`,
          };
          if (patch.status) next.status = patch.status;
          if (typeof patch.progress === 'number') next.progress = Math.min(55, patch.progress);
          onUpdate(next);
        }
      }
    );

    const unpackedSrc = path.join(BUILDS_ROOT, engineJobId, 'release', 'win-unpacked');
    if (!fs.existsSync(unpackedSrc)) {
      throw new Error(`Compiled win-unpacked folder missing for signature ${sig}.`);
    }

    // Store shared Electron engine + curriculum content ONCE per unique order signature
    const appFolderName =
      uniqueSignatures.length === 1 ? '_App' : `_App-${sig.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const sharedAppDest = path.join(execFolder, appFolderName);
    if (!fs.existsSync(sharedAppDest)) {
      onUpdate({
        status: 'packaging',
        progress: Math.min(72, Math.round(52 + (gIdx / uniqueSignatures.length) * 18)),
        message: `Copying shared app engine (${appFolderName}) once for ${groupSchools.length} school(s)...`,
      });
      fs.cpSync(unpackedSrc, sharedAppDest, { recursive: true });
    }

    const exeInShared = fs
      .readdirSync(sharedAppDest)
      .find((f) => f.toLowerCase().endsWith('.exe') && !f.toLowerCase().includes('uninstall'));
    const sharedExeName = 'TechnoSchool.exe';
    if (exeInShared && exeInShared !== sharedExeName) {
      try {
        fs.renameSync(path.join(sharedAppDest, exeInShared), path.join(sharedAppDest, sharedExeName));
      } catch {
        // keep original exe name if rename fails
      }
    }
    const finalSharedExeName = fs.existsSync(path.join(sharedAppDest, sharedExeName))
      ? sharedExeName
      : exeInShared || sharedExeName;
    const sharedExePath = path.join(sharedAppDest, finalSharedExeName);

    // Create tiny per-school folders containing ONLY the school's launcher & school-key.json
    for (const sch of groupSchools) {
      let baseName = sanitizeWinName(sch.schoolName, sch.id);
      let folderName = baseName;
      let suffix = 2;
      while (usedFolderNames.has(folderName.toLowerCase())) {
        folderName = `${baseName} (${suffix++})`;
      }
      usedFolderNames.add(folderName.toLowerCase());

      const schoolDest = path.join(execFolder, folderName);
      fs.mkdirSync(schoolDest, { recursive: true });

      onUpdate({
        status: 'packaging',
        progress: Math.min(84, Math.round(72 + (processedSchools / schools.length) * 12)),
        message: `Creating school key & launcher for ${sch.schoolName} (${processedSchools + 1}/${schools.length})...`,
      });

      const offlineUser = sch.offlineUsername || 'school';
      const offlinePass = sch.offlinePassword || '1234';
      const passwordHash = crypto.createHash('sha256').update(offlinePass).digest('hex');
      const maxSystems = Math.max(1, Number(sch.maxSystems) || 30);
      const licenseExpiry = sch.licenseExpiry || defaultExpiry;

      const keyFilePath = path.join(schoolDest, 'school-key.json');
      fs.writeFileSync(
        keyFilePath,
        JSON.stringify(
          {
            schoolId: sch.id,
            schoolName: sch.schoolName,
            city: sch.city || '',
            executiveName: sch.executiveName || executiveName,
            orderId: jobId,
            orderedSeriesSummary: sch.orderedSummary,
            allowedSelections: sch.selections || [],
            generatedAt: new Date().toISOString(),
            auth: {
              username: offlineUser,
              passwordHash,
            },
            license: {
              required: true,
              schoolId: sch.id,
              maxSystems,
              expiresAt: licenseExpiry,
              publicKeyPem: getPublicKeyPem(),
            },
          },
          null,
          2
        ),
        'utf-8'
      );

      // Clean .bat launcher (works anywhere even if Doren\ folder is moved to another PC/USB)
      const batFileName = `Launch ${folderName}.bat`;
      const batContent = `@echo off\r\nstart "" "%~dp0..\\${appFolderName}\\${finalSharedExeName}" --school-config="%~dp0school-key.json"\r\n`;
      fs.writeFileSync(path.join(schoolDest, batFileName), batContent, 'utf-8');

      // Windows .lnk shortcut with TechnoSchool icon for clean 1-click launch on this PC
      try {
        const lnkPath = path.join(schoolDest, `${folderName}.lnk`);
        const args = `--school-config="${keyFilePath}"`;
        const psScript = `$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut('${lnkPath.replace(/'/g, "''")}'); $sc.TargetPath = '${sharedExePath.replace(/'/g, "''")}'; $sc.Arguments = '${args.replace(/'/g, "''")}'; $sc.WorkingDirectory = '${sharedAppDest.replace(/'/g, "''")}'; $sc.IconLocation = '${sharedExePath.replace(/'/g, "''")},0'; $sc.Save()`;
        await runPowerShell(psScript);
      } catch {
        // .bat launcher is always present as portable fallback
      }

      const activeDevices = (sch.activatedDevices || []).filter((d) => !d.revoked);
      const keyLines =
        activeDevices.length > 0
          ? activeDevices.map(
              (d, i) =>
                `   [PC ${i + 1}] ${d.label || 'Lab PC'} (${d.machineId})\r\n   Activation Key: ${d.key}`
            )
          : [
              `   None issued yet. Open the app on the school PC, copy its Machine ID,`,
              `   then generate the key in Online Portal -> Schools -> ${sch.schoolName}.`,
            ];

      credentialsLines.push(
        `${processedSchools + 1}. ${sch.schoolName} (${sch.city || 'N/A'})`,
        `   Folder:       ${folderName}\\`,
        `   Shared App:   ${appFolderName}\\${finalSharedExeName}`,
        `   Launcher:     ${folderName}.lnk  /  ${batFileName}`,
        `   Key File:     school-key.json`,
        `   Order:        ${sch.orderedSummary}`,
        `   Offline User: ${offlineUser}`,
        `   Offline Pass: ${offlinePass}`,
        `   Max Systems:  ${maxSystems} PCs`,
        `   Valid Until:  ${licenseExpiry.slice(0, 10)} (365 Days)`,
        `   Activation Keys (${activeDevices.length} / ${maxSystems}):`,
        ...keyLines,
        ``
      );

      processedSchools++;
    }
  }

  fs.writeFileSync(
    path.join(execFolder, `${safeExecName}-Logins-And-Limits.txt`),
    credentialsLines.join('\r\n'),
    'utf-8'
  );

  // Include folder locker & one-time school setup utilities next to _App
  const lockerSrcDir = path.join(OFFLINE_APP_DIR, 'scripts', 'locker');
  if (fs.existsSync(lockerSrcDir)) {
    for (const fileName of [
      'Setup-School-PC.bat',
      'Setup-School-PC.ps1',
      'Lock-App.bat',
      'Lock-App.ps1',
      'Unlock-App.bat',
      'Unlock-App.ps1',
      'EXECUTIVE-SETUP-GUIDE.txt',
    ]) {
      const src = path.join(lockerSrcDir, fileName);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(execFolder, fileName));
      }
    }
  }

  onUpdate({
    status: 'packaging',
    progress: 88,
    message: `Zipping ${safeExecName} (${schools.length} school .exe folders)...`,
  });

  const zipName = `${safeExecName}.zip`;
  const zipPath = path.join(jobDir, zipName);
  await zipDirectory(execFolder, zipPath);

  const stat = fs.statSync(zipPath);
  onUpdate({
    status: 'ready',
    progress: 100,
    message: `${safeExecName}.zip ready (${schools.length} schools)!`,
    exePath: zipPath,
    exeFileName: zipName,
    exeSizeBytes: stat.size,
  });
}
