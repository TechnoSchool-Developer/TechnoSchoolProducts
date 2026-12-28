import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SOURCE_ROOT = path.join(ROOT, 'Regular Revised', 'Regular Revised');
const TEMPLATES_ROOT = path.join(ROOT, 'Regular Revised', 'Practical Templates');
const CONTENT_ROOT = path.join(ROOT, 'content');

const CLASS_META = {
  1: { levelLabel: 'Primary', focusArea: 'Computer Parts, Keyboard, Mouse, Paint & WordPad' },
  2: { levelLabel: 'Primary', focusArea: 'Keyboarding, Mouse Skills, Colors & WordPad' },
  3: { levelLabel: 'Primary', focusArea: 'Input/Output Devices, Paint Tools & Stick Animation' },
  4: { levelLabel: 'Primary', focusArea: 'Desktop Customization, Editing, Formatting & Collages' },
  5: { levelLabel: 'Middle', focusArea: 'Networks, Robotics, ROBO Programming & Presentations' },
  6: { levelLabel: 'Middle', focusArea: 'Memory, Internet, Word Processing & Programming Logic' },
  7: { levelLabel: 'Middle', focusArea: 'Spreadsheets, Formulas, Charts, HTML5 & CSS' },
  8: { levelLabel: 'Middle', focusArea: 'MS Access Databases, Web Forms & C++ OOP' },
  9: { levelLabel: 'Senior', focusArea: 'PHP Programming, Cyber Security & OpenOffice Suite' },
};

function extractRunFiles(vbPath) {
  if (!fs.existsSync(vbPath)) return [];
  const content = fs.readFileSync(vbPath, 'utf-8');
  const results = [];
  const regex = /Private Sub\s+(\w+)_Click[\s\S]*?RunFile\("([^"]+)"\)/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    results.push({ handler: match[1], fileName: match[2] });
  }
  return results;
}

function parseChapterNumber(text) {
  const m = /Chapter[_\s]*(\d+)/i.exec(text);
  return m ? parseInt(m[1], 10) : null;
}

function cleanTitle(fileName) {
  return fileName
    .replace(/\.(ppsx|exe)$/i, '')
    .replace(/^Chapter[_\s]*\d+\s*[-–_]+\s*/i, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function copyIfExists(src, dest) {
  if (fs.existsSync(src)) {
    ensureDir(path.dirname(dest));
    if (fs.existsSync(dest)) {
      try {
        if (fs.statSync(src).size === fs.statSync(dest).size) {
          return true;
        }
      } catch {
        // fall through to copy
      }
    }
    try {
      fs.copyFileSync(src, dest);
    } catch (err) {
      if (err && err.code === 'EBUSY' && fs.existsSync(dest)) {
        console.warn(`Skipping locked file (already exists): ${dest}`);
        return true;
      }
      throw err;
    }
    return true;
  }
  return false;
}

function collectFilesRecursive(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full, baseDir));
    } else if (!entry.name.startsWith('~$') && entry.name.toLowerCase() !== 'thumbs.db') {
      results.push({
        fullPath: full,
        relPath: path.relative(baseDir, full).replace(/\\/g, '/'),
        fileName: entry.name,
        ext: path.extname(entry.name).replace('.', '').toUpperCase() || 'FILE',
      });
    }
  }
  return results;
}

function main() {
  if (!fs.existsSync(SOURCE_ROOT)) {
    console.error('Source folder not found:', SOURCE_ROOT);
    process.exit(1);
  }

  ensureDir(CONTENT_ROOT);
  const classes = [];

  for (let classNum = 1; classNum <= 9; classNum++) {
    const classFolder = path.join(SOURCE_ROOT, `LWC Regular Series - Class ${classNum}`, 'LWC Regular Series');
    const resourcesDir = path.join(classFolder, 'Resources');
    if (!fs.existsSync(resourcesDir)) continue;

    const classId = `class-${String(classNum).padStart(2, '0')}`;
    const taFiles = extractRunFiles(path.join(classFolder, `FrmClass${classNum}TA.vb`));
    const ptFiles = extractRunFiles(path.join(classFolder, `FrmClass${classNum}PT.vb`));
    const cbtFiles = extractRunFiles(path.join(classFolder, `FrmClass${classNum}CBT.vb`));

    // Map chapters by chapter number
    const chapterMap = new Map();

    // 1. Add TA (.ppsx) files
    for (const item of taFiles) {
      const chNum = parseChapterNumber(item.fileName) ?? parseChapterNumber(item.handler) ?? (chapterMap.size + 1);
      const key = item.fileName.toLowerCase().includes('session')
        ? `${chNum}-${item.fileName}`
        : String(chNum);

      const relPptPath = `${classId}/ppt/${item.fileName}`;
      const copied = copyIfExists(
        path.join(resourcesDir, item.fileName),
        path.join(CONTENT_ROOT, relPptPath)
      );

      chapterMap.set(key, {
        id: `c${classNum}-ch${key}`,
        number: chNum,
        title: cleanTitle(item.fileName) || `Chapter ${chNum}`,
        subject: CLASS_META[classNum].focusArea.split(',')[0].trim(),
        description: `Class ${classNum} — ${cleanTitle(item.fileName)} (PPT Presentation, Video Tutorial & CBT Practice).`,
        ppt: {
          available: copied,
          pptPath: copied ? relPptPath : undefined,
          slideCount: 12,
        },
        video: {
          available: false,
          durationLabel: 'Interactive',
        },
        exam: {
          available: true,
          durationMinutes: 10,
          questionCount: 5,
          cbtExes: [],
        },
      });
    }

    // 2. Match PT (Practice Test .exe) files to chapters -> goes ONLY into exam.ptExePath
    for (const item of ptFiles) {
      const chNum = parseChapterNumber(item.fileName) ?? parseChapterNumber(item.handler);
      const relPtPath = `${classId}/pt/${item.fileName}`;
      const copied = copyIfExists(
        path.join(resourcesDir, item.fileName),
        path.join(CONTENT_ROOT, relPtPath)
      );
      if (!copied) continue;

      let target = chNum !== null ? chapterMap.get(String(chNum)) : null;
      if (!target && chNum !== null) {
        for (const [, v] of chapterMap.entries()) {
          if (v.number === chNum) {
            target = v;
            break;
          }
        }
      }

      if (!target) {
        const num = chNum ?? chapterMap.size + 1;
        target = {
          id: `c${classNum}-ch${num}`,
          number: num,
          title: cleanTitle(item.fileName),
          subject: CLASS_META[classNum].focusArea.split(',')[0].trim(),
          description: `Class ${classNum} — ${cleanTitle(item.fileName)}.`,
          ppt: { available: false, slideCount: 0 },
          video: { available: false, durationLabel: 'Video / CBT' },
          exam: { available: true, durationMinutes: 10, questionCount: 5, cbtExes: [] },
        };
        chapterMap.set(String(num), target);
      }

      target.exam.available = true;
      target.exam.ptExePath = relPtPath;
    }

    // 3. Match CBT (Video Tutorial .exe) files -> goes ONLY into video (exePath & videoItems)
    const classVideoList = [];
    for (const item of cbtFiles) {
      const relVideoPath = `${classId}/cbt/${item.fileName}`;
      const copied = copyIfExists(
        path.join(resourcesDir, item.fileName),
        path.join(CONTENT_ROOT, relVideoPath)
      );
      if (!copied) continue;

      const videoEntry = {
        title: item.fileName.replace(/\.exe$/i, '').replace(/_/g, ' ').trim(),
        exePath: relVideoPath,
        handler: item.handler.toLowerCase(),
      };
      classVideoList.push(videoEntry);
    }

    // 4. Import Practical Templates for this class
    const classTemplatesDir = path.join(TEMPLATES_ROOT, `Class ${classNum}`);
    const rawTemplates = collectFilesRecursive(classTemplatesDir);
    const copiedTemplates = [];
    for (const tpl of rawTemplates) {
      const relTplPath = `${classId}/templates/${tpl.relPath}`;
      const copied = copyIfExists(tpl.fullPath, path.join(CONTENT_ROOT, relTplPath));
      if (!copied) continue;
      const folderGroup = path.dirname(tpl.relPath).replace(/\//g, ' › ');
      copiedTemplates.push({
        id: `tpl-${classNum}-${copiedTemplates.length + 1}`,
        title: `${folderGroup && folderGroup !== '.' ? `${folderGroup} — ` : ''}${tpl.fileName}`,
        format: tpl.ext,
        description: `Practical template file (${tpl.relPath}) from Regular Revised Practical Templates.`,
        filePath: relTplPath,
      });
    }

    // 3b. Scan standalone .mp4 files already placed in content/<classId>/cbt/
    const cbtOutDir = path.join(CONTENT_ROOT, classId, 'cbt');
    const standaloneMp4Videos = [];
    if (fs.existsSync(cbtOutDir)) {
      for (const f of fs.readdirSync(cbtOutDir)) {
        if (!f.toLowerCase().endsWith('.mp4')) continue;
        const baseTitle = f.replace(/\.mp4$/i, '').trim();
        const relMp4 = `${classId}/cbt/${f}`;
        standaloneMp4Videos.push({
          title: baseTitle,
          videoUrl: `techno://media/${encodeURI(relMp4)}`,
          exePath: undefined,
        });
      }
    }

    // 3c. Attach any *.json question paper inside resourcesDir
    const jsonFiles = fs.existsSync(resourcesDir)
      ? fs.readdirSync(resourcesDir).filter((f) => f.toLowerCase().endsWith('.json'))
      : [];
    let attachedRichExam = null;
    let attachedQCount = 0;
    if (jsonFiles.length > 0) {
      try {
        const parsed = JSON.parse(fs.readFileSync(path.join(resourcesDir, jsonFiles[0]), 'utf-8'));
        if (parsed && Array.isArray(parsed.QUESTION_DETAILS)) {
          attachedRichExam = parsed;
          attachedQCount = parsed.QUESTION_DETAILS.reduce(
            (sum, p) => sum + ((p.questions && p.questions.length) || 0),
            0
          );
        }
      } catch {
        // ignore invalid json
      }
    }

    const chapters = Array.from(chapterMap.values()).sort((a, b) => a.number - b.number);
    for (const ch of chapters) {
      ch.exam.cbtExes = [];

      // Attach class-level rich JSON exam when present (default to Chapter 1 & Chapter 3)
      if (attachedRichExam && (ch.number === 1 || ch.number === 3)) {
        ch.exam.available = true;
        ch.exam.durationMinutes = Number(attachedRichExam.DURATION) || 45;
        ch.exam.questionCount = attachedQCount;
        ch.exam.richExam = attachedRichExam;
      }

      // Match CBT video files to this chapter by chapter number or title keywords
      const titleWords = ch.title
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4 && !['with', 'your', 'about', 'from', 'into', 'this'].includes(w));

      const matchedVideos = classVideoList.filter((v) => {
        const vCh = parseChapterNumber(v.title);
        if (vCh !== null && vCh === ch.number) return true;
        const vLower = `${v.title} ${v.handler}`.toLowerCase();
        return titleWords.some((w) => vLower.includes(w));
      });

      const finalExeVideos = (matchedVideos.length > 0 ? matchedVideos : classVideoList).map(
        ({ title, exePath }) => {
          const mp4Rel = exePath.replace(/\.exe$/i, '.mp4');
          const hasMp4 = fs.existsSync(path.join(CONTENT_ROOT, mp4Rel));
          return hasMp4
            ? { title, exePath, videoUrl: `techno://media/${encodeURI(mp4Rel)}` }
            : { title, exePath };
        }
      );

      // Merge standalone MP4 videos (avoiding duplicates with exe-matched MP4s)
      const seenMp4Urls = new Set(finalExeVideos.map((v) => v.videoUrl).filter(Boolean));
      const matchedStandaloneMp4s = standaloneMp4Videos.filter((v) => {
        if (seenMp4Urls.has(v.videoUrl)) return false;
        const lower = v.title.toLowerCase();
        if (titleWords.some((w) => lower.includes(w))) return true;
        // Include Tux Paint playlist on Class 4 Getting Started / Working with Tools
        if (classNum === 4 && (ch.number === 1 || ch.number === 2) && lower.includes('tux paint')) return true;
        return classNum === 4 && ch.number === 1;
      });

      const finalVideos = [...matchedStandaloneMp4s, ...finalExeVideos];

      if (finalVideos.length > 0) {
        ch.video = {
          available: true,
          videoUrl: finalVideos.find((v) => v.videoUrl)?.videoUrl,
          exePath: finalVideos.find((v) => v.exePath)?.exePath,
          videoItems: finalVideos,
          durationLabel: `${finalVideos.length} Video${finalVideos.length > 1 ? 's' : ''}`,
        };
      }

      if (copiedTemplates.length > 0) {
        const matchedTpls = copiedTemplates.filter((t) => {
          const fileBase = path.basename(t.filePath || t.title);
          const chMatch =
            fileBase.match(/(?:chap(?:ter)?[\s_-]*0*)(\d+)/i) ||
            fileBase.match(/\bch[\s_-]*0*(\d+)\b/i) ||
            t.title.match(/(?:chap(?:ter)?[\s_-]*0*)(\d+)/i) ||
            t.title.match(/\bch[\s_-]*0*(\d+)\b/i);
          if (chMatch) {
            return Number(chMatch[1]) === ch.number;
          }
          const tLower = t.title.toLowerCase();
          return titleWords.some((w) => tLower.includes(w));
        });
        ch.template = {
          available: matchedTpls.length > 0,
          items: matchedTpls,
        };
      } else {
        ch.template = { available: false, items: [] };
      }
    }

    classes.push({
      id: classId,
      number: classNum,
      name: `Class ${classNum}`,
      seriesId: 'regular',
      seriesName: 'REGULAR',
      levelLabel: CLASS_META[classNum].levelLabel,
      focusArea: CLASS_META[classNum].focusArea,
      chapters,
    });
  }

  const manifestPath = path.join(CONTENT_ROOT, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(classes, null, 2), 'utf-8');

  // Also write a copy into src/data/regularRevisedManifest.json so browser dev preview sees it immediately
  const srcManifestPath = path.join(ROOT, 'src', 'data', 'regularRevisedManifest.json');
  fs.writeFileSync(srcManifestPath, JSON.stringify(classes, null, 2), 'utf-8');

  const totalChapters = classes.reduce((s, c) => s + c.chapters.length, 0);
  console.log(`Imported ${classes.length} classes and ${totalChapters} chapters into content/manifest.json`);
}

main();
