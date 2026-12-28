import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const CONTENT_ROOT = path.resolve(process.cwd(), 'content');

function hasCommand(cmd) {
  try {
    execSync(`where ${cmd}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function main() {
  const ffmpegAvailable = hasCommand('ffmpeg');
  console.log(`FFmpeg available: ${ffmpegAvailable ? 'YES' : 'NO (install via: winget install Gyan.FFmpeg)'}`);

  if (!fs.existsSync(CONTENT_ROOT)) {
    console.error('content/ directory not found:', CONTENT_ROOT);
    process.exit(1);
  }

  const dirs = fs.readdirSync(CONTENT_ROOT, { withFileTypes: true }).filter((d) => d.isDirectory());
  let totalExe = 0;
  let alreadyMp4 = 0;
  let needsConversion = [];

  for (const d of dirs) {
    const cbtDir = path.join(CONTENT_ROOT, d.name, 'cbt');
    if (!fs.existsSync(cbtDir)) continue;
    const files = fs.readdirSync(cbtDir);
    for (const f of files) {
      if (!f.toLowerCase().endsWith('.exe')) continue;
      totalExe++;
      const mp4Name = f.replace(/\.exe$/i, '.mp4');
      const mp4Path = path.join(cbtDir, mp4Name);
      if (fs.existsSync(mp4Path)) {
        alreadyMp4++;
      } else {
        needsConversion.push(path.join(d.name, 'cbt', f));
      }
    }
  }

  console.log(`\nCBT Video Audit:`);
  console.log(`  Total legacy .exe videos : ${totalExe}`);
  console.log(`  Converted .mp4 ready     : ${alreadyMp4}`);
  console.log(`  Needs .mp4 conversion    : ${needsConversion.length}`);

  if (needsConversion.length > 0) {
    console.log(`\nNote: These CBT .exe files are BB FlashBack self-playing bundles.`);
    console.log(`Once you drop converted .mp4 files with the same base name into each cbt/ folder,`);
    console.log(`re-run import-pearl.mjs / import-regular-revised.mjs and the Offline App will`);
    console.log(`automatically play them INSIDE the built-in VideoPlayer.`);
  }
}

main();
