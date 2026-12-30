import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const OUT_DIR = 'D:\\TechnoSchool-Builds\\CONTENT-PACKS';
const SEVEN_ZIP = 'C:\\Program Files\\7-Zip\\7z.exe';

fs.mkdirSync(OUT_DIR, { recursive: true });

function packFolder(sourceDir, outZipPath) {
  if (!fs.existsSync(sourceDir)) return false;
  if (fs.existsSync(outZipPath)) fs.unlinkSync(outZipPath);
  if (fs.existsSync(SEVEN_ZIP)) {
    const res = spawnSync(SEVEN_ZIP, ['a', '-tzip', '-mx=5', outZipPath, sourceDir], {
      stdio: 'ignore',
    });
    return res.status === 0;
  }
  const ps = `Compress-Archive -Path "${sourceDir}" -DestinationPath "${outZipPath}" -Force`;
  const res = spawnSync('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'ignore' });
  return res.status === 0;
}

const targets = [];

// REGULAR classes 1..9
for (let c = 1; c <= 9; c++) {
  const id = `class-${String(c).padStart(2, '0')}`;
  targets.push({
    packId: `regular-${id}`,
    src: path.join(CONTENT_DIR, id),
    out: path.join(OUT_DIR, `regular-${id}.zip`),
  });
}

// PEARL classes 1..8
for (let c = 1; c <= 8; c++) {
  const id = `class-${String(c).padStart(2, '0')}`;
  targets.push({
    packId: `pearl-${id}`,
    src: path.join(CONTENT_DIR, 'pearl', id),
    out: path.join(OUT_DIR, `pearl-${id}.zip`),
  });
}

const manifest = [];
for (const t of targets) {
  if (!fs.existsSync(t.src)) continue;
  process.stdout.write(`Packing ${t.packId}... `);
  const ok = packFolder(t.src, t.out);
  if (ok && fs.existsSync(t.out)) {
    const mb = (fs.statSync(t.out).size / (1024 * 1024)).toFixed(1);
    console.log(`${mb} MB`);
    manifest.push({ packId: t.packId, fileName: path.basename(t.out), sizeMB: Number(mb) });
  } else {
    console.log('FAILED');
  }
}

fs.writeFileSync(path.join(OUT_DIR, 'packs-index.json'), JSON.stringify(manifest, null, 2), 'utf-8');
console.log(`\nDone! ${manifest.length} class packs saved to ${OUT_DIR}`);
