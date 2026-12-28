import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PEARL_ROOT = 'D:\\Testing-Json\\Pearl';
const TEMPLATES_ROOT = 'D:\\Testing-Json\\Practical Templates';
const EXAMS_ROOT = 'D:\\Testing-Json';
const CONTENT_ROOT = path.join(ROOT, 'content');
const PEARL_CONTENT_ROOT = path.join(CONTENT_ROOT, 'pearl');
const EXAM_IMAGES_DIR = path.join(CONTENT_ROOT, 'exam-images');
const CATALOG_PATH = 'E:\\Techno School\\Online-app\\data\\catalog.json';

const CLASS_META = {
  1: { levelLabel: 'Primary', focusArea: 'Computer Parts, Keyboard, Mouse & KidPix' },
  2: { levelLabel: 'Primary', focusArea: 'MS Word, Windows & Stick Animation' },
  3: { levelLabel: 'Primary', focusArea: 'Kodu, Graphics & Presentation Skills' },
  4: { levelLabel: 'Primary', focusArea: 'Scratch, Documents & Multimedia' },
  5: { levelLabel: 'Middle', focusArea: 'RoboMind, Spreadsheets & Coding' },
  6: { levelLabel: 'Middle', focusArea: 'Alice, HTML & Database Basics' },
  7: { levelLabel: 'Middle', focusArea: 'Web Design, Python & Data Tools' },
  8: { levelLabel: 'Middle', focusArea: 'Advanced Programming, SQL & AI' },
};

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function copyIfExists(src, dest) {
  if (fs.existsSync(src)) {
    ensureDir(path.dirname(dest));
    fs.copyFileSync(src, dest);
    return true;
  }
  return false;
}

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

async function cacheExamImages(rawJsonStr) {
  const urls = [...new Set(rawJsonStr.match(/https:\/\/learntechnoschool\.in\/api\/ckeditor-upload-images\/[^"\\]+/g) || [])];
  let updated = rawJsonStr;
  if (urls.length > 0) {
    ensureDir(EXAM_IMAGES_DIR);
    for (const u of urls) {
      const name = path.basename(u);
      const dest = path.join(EXAM_IMAGES_DIR, name);
      if (!fs.existsSync(dest)) {
        try {
          const resp = await fetch(u);
          if (resp.ok) {
            fs.writeFileSync(dest, Buffer.from(await resp.arrayBuffer()));
          }
        } catch {
          // continue offline
        }
      }
      if (fs.existsSync(dest)) {
        updated = updated.split(u).join(`techno://media/exam-images/${name}`);
      }
    }
  }
  return updated;
}

function findInnerProjectDir(classDir) {
  const entries = fs.readdirSync(classDir, { withFileTypes: true });
  for (const e of entries) {
    if (e.isDirectory()) {
      const candidate = path.join(classDir, e.name);
      if (fs.existsSync(path.join(candidate, 'Resources'))) return candidate;
    }
  }
  if (fs.existsSync(path.join(classDir, 'Resources'))) return classDir;
  return null;
}

async function main() {
  ensureDir(PEARL_CONTENT_ROOT);
  const classes = [];
  const catalogGrades = [];
  let cachedExamCount = 0;

  for (let classNum = 1; classNum <= 8; classNum++) {
    const classDir = path.join(PEARL_ROOT, `LWC Pearl Series - Class ${classNum}`);
    if (!fs.existsSync(classDir)) {
      console.log(`Skipping missing: ${classDir}`);
      continue;
    }
    const projectDir = findInnerProjectDir(classDir);
    if (!projectDir) {
      console.log(`No Resources folder in: ${classDir}`);
      continue;
    }
    const resourcesDir = path.join(projectDir, 'Resources');
    const classId = `pearl/class-${String(classNum).padStart(2, '0')}`;

    const vbFiles = fs.readdirSync(projectDir).filter((f) => f.endsWith('.vb'));
    const taVb = vbFiles.find((f) => /TA\.vb$/i.test(f));
    const ptVb = vbFiles.find((f) => /PT\.vb$/i.test(f));
    const cbtVb = vbFiles.find((f) => /CBT\.vb$/i.test(f));

    const taFiles = taVb ? extractRunFiles(path.join(projectDir, taVb)) : [];
    const ptFiles = ptVb ? extractRunFiles(path.join(projectDir, ptVb)) : [];
    const cbtFiles = cbtVb ? extractRunFiles(path.join(projectDir, cbtVb)) : [];

    // Fallback: if TA VB had no RunFile matches, grab all .ppsx in Resources
    const ppsxEntries =
      taFiles.length > 0
        ? taFiles
        : fs
            .readdirSync(resourcesDir)
            .filter((f) => f.toLowerCase().endsWith('.ppsx'))
            .sort()
            .map((f, i) => ({ handler: `Ch${i + 1}`, fileName: f }));

    const chapterMap = new Map();

    // 1. Teaching Aid (.ppsx)
    for (const item of ppsxEntries) {
      const chNum = parseChapterNumber(item.fileName) ?? parseChapterNumber(item.handler) ?? chapterMap.size + 1;
      const relPptPath = `${classId}/ppt/${item.fileName}`;
      const copied = copyIfExists(path.join(resourcesDir, item.fileName), path.join(CONTENT_ROOT, relPptPath));
      if (!copied) continue;

      const title = cleanTitle(item.fileName) || `Chapter ${chNum}`;
      chapterMap.set(String(chNum), {
        id: `pearl-c${classNum}-ch${chNum}`,
        number: chNum,
        title,
        subject: 'PEARL',
        description: title,
        ppt: {
          available: true,
          pptPath: relPptPath,
          slideCount: 12,
        },
        video: {
          available: false,
          durationLabel: 'CBT',
        },
        exam: {
          available: true,
          durationMinutes: 10,
          questionCount: 5,
          cbtExes: [],
        },
      });
    }

    // 2. Practice Test (.exe)
    for (const item of ptFiles) {
      const chNum = parseChapterNumber(item.fileName) ?? parseChapterNumber(item.handler);
      const relPtPath = `${classId}/pt/${item.fileName}`;
      const copied = copyIfExists(path.join(resourcesDir, item.fileName), path.join(CONTENT_ROOT, relPtPath));
      if (!copied) continue;
      let target = chNum !== null ? chapterMap.get(String(chNum)) : null;
      if (target) {
        target.exam.available = true;
        target.exam.ptExePath = relPtPath;
      }
    }

    // 3. CBT Video Tutorials (.exe)
    const classVideoList = [];
    for (const item of cbtFiles) {
      const relVideoPath = `${classId}/cbt/${item.fileName}`;
      const copied = copyIfExists(path.join(resourcesDir, item.fileName), path.join(CONTENT_ROOT, relVideoPath));
      if (!copied) continue;
      classVideoList.push({
        title: item.fileName.replace(/\.exe$/i, '').replace(/_/g, ' ').trim(),
        exePath: relVideoPath,
        handler: item.handler.toLowerCase(),
      });
    }

    // 4. Practical Templates
    const tplDir = path.join(TEMPLATES_ROOT, `Class ${classNum}`);
    const rawTemplates = collectFilesRecursive(tplDir);
    const copiedTemplates = [];
    for (const tpl of rawTemplates) {
      const relTplPath = `${classId}/templates/${tpl.relPath}`;
      if (!copyIfExists(tpl.fullPath, path.join(CONTENT_ROOT, relTplPath))) continue;
      const folderGroup = path.dirname(tpl.relPath).replace(/\//g, ' › ');
      copiedTemplates.push({
        id: `ptpl-${classNum}-${copiedTemplates.length + 1}`,
        title: `${folderGroup && folderGroup !== '.' ? `${folderGroup} — ` : ''}${tpl.fileName}`,
        format: tpl.ext,
        description: '',
        filePath: relTplPath,
      });
    }

    // 5. Load PT-1, PT-2, PT-3 JSONs for this class -> attach to Ch 1, Ch 2, Ch 3
    const chapters = Array.from(chapterMap.values()).sort((a, b) => a.number - b.number);
    for (let ptNum = 1; ptNum <= 3; ptNum++) {
      const jsonFile = path.join(
        EXAMS_ROOT,
        `PERIODICAL_TEST_-_${ptNum}_CLASS_${classNum}_COMPUTER_SCIENCE_QUESTIONPAPER.JSON`
      );
      if (!fs.existsSync(jsonFile)) continue;

      const rawOriginal = fs.readFileSync(jsonFile, 'utf-8');
      const rawCached = await cacheExamImages(rawOriginal);
      const parsedExam = JSON.parse(rawCached);

      const destJson = path.join(CONTENT_ROOT, classId, 'exams', `pt-${ptNum}.json`);
      ensureDir(path.dirname(destJson));
      fs.writeFileSync(destJson, rawCached, 'utf-8');
      cachedExamCount++;

      const parts = parsedExam.QUESTION_DETAILS || [];
      const qCount = parts.reduce((sum, p) => sum + (p.questions?.length || 0), 0);
      const targetCh = chapters.find((c) => c.number === ptNum) || chapters[ptNum - 1];
      if (targetCh) {
        targetCh.exam.available = true;
        targetCh.exam.durationMinutes = Number(parsedExam.DURATION) || 45;
        targetCh.exam.questionCount = qCount;
        targetCh.exam.richExam = parsedExam;
      }
    }

    // Match videos & templates per chapter
    for (const ch of chapters) {
      const titleWords = ch.title
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4 && !['with', 'your', 'about', 'from', 'into', 'this', 'more'].includes(w));

      const matchedVideos = classVideoList.filter((v) => {
        const vCh = parseChapterNumber(v.title);
        if (vCh !== null && vCh === ch.number) return true;
        const vLower = `${v.title} ${v.handler}`.toLowerCase();
        return titleWords.some((w) => vLower.includes(w));
      });
      const finalVideos = (matchedVideos.length > 0 ? matchedVideos : classVideoList).map(
        ({ title, exePath }) => {
          const mp4Rel = exePath.replace(/\.exe$/i, '.mp4');
          const hasMp4 = fs.existsSync(path.join(CONTENT_ROOT, mp4Rel));
          return hasMp4
            ? { title, exePath, videoUrl: `techno://media/${encodeURI(mp4Rel)}` }
            : { title, exePath };
        }
      );
      if (finalVideos.length > 0) {
        ch.video = {
          available: true,
          videoUrl: finalVideos.find((v) => v.videoUrl)?.videoUrl,
          exePath: finalVideos[0].exePath,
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
      id: `pearl-class-${String(classNum).padStart(2, '0')}`,
      number: classNum,
      name: `Class ${classNum}`,
      seriesId: 'pearl',
      seriesName: 'PEARL',
      levelLabel: CLASS_META[classNum].levelLabel,
      focusArea: CLASS_META[classNum].focusArea,
      chapters,
    });

    catalogGrades.push({
      grade: classNum,
      label: `Class ${classNum}`,
      levelLabel: CLASS_META[classNum].levelLabel,
      focusArea: CLASS_META[classNum].focusArea,
      contentDir: classId,
      chapters: chapters.map((c) => c.title),
    });

    console.log(
      `Class ${classNum}: ${chapters.length} chapters, ${classVideoList.length} videos, ${copiedTemplates.length} templates`
    );
  }

  const outManifest = path.join(CONTENT_ROOT, 'pearl-manifest.json');
  fs.writeFileSync(outManifest, JSON.stringify(classes, null, 2), 'utf-8');

  // Register PEARL in Online-app/data/catalog.json
  if (fs.existsSync(CATALOG_PATH)) {
    const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8'));
    const existingIdx = catalog.series.findIndex((s) => s.id === 'pearl');
    const pearlSeries = {
      id: 'pearl',
      name: 'PEARL',
      description: 'Complete PEARL ICT Series with Practical Templates & Periodical Test JSONs (Class 1 to 8)',
      gradeType: 'class',
      grades: catalogGrades,
    };
    if (existingIdx >= 0) {
      catalog.series[existingIdx] = pearlSeries;
    } else {
      catalog.series.unshift(pearlSeries);
    }
    fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2), 'utf-8');
  }

  console.log(`Done! Imported ${classes.length} PEARL classes & ${cachedExamCount} Periodical Test JSONs.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
