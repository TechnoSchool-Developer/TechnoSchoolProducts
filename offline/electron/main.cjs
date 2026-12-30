const { app, BrowserWindow, ipcMain, protocol, shell } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { getLicenseStatus, activateLicenseKey, activateWithCode } = require('./license.cjs');

const isDev = !app.isPackaged;
let activeChildProcess = null;

function getContentRoot() {
  if (isDev) {
    return path.join(__dirname, '..', 'content');
  }
  return path.join(process.resourcesPath, 'content');
}

function getDownloadedContentRoot() {
  return path.join(app.getPath('userData'), 'content');
}

function resolveContentFile(relPath) {
  const downloadedRoot = path.resolve(getDownloadedContentRoot());
  const downloadedCandidate = path.resolve(downloadedRoot, relPath);
  if (downloadedCandidate.startsWith(downloadedRoot) && fs.existsSync(downloadedCandidate)) {
    return downloadedCandidate;
  }
  const bundledRoot = path.resolve(getContentRoot());
  const bundledCandidate = path.resolve(bundledRoot, relPath);
  if (bundledCandidate.startsWith(bundledRoot) && fs.existsSync(bundledCandidate)) {
    return bundledCandidate;
  }
  return null;
}

function stopActiveChild() {
  if (activeChildProcess && !activeChildProcess.killed) {
    try {
      activeChildProcess.kill();
    } catch {
      // ignore if already exited
    }
    activeChildProcess = null;
  }
}

// Register custom techno:// protocol for offline media streaming (supports range requests)
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'techno',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
    },
  },
]);

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.webm') return 'video/webm';
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.json') return 'application/json';
  if (ext === '.bmp') return 'image/bmp';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.gif') return 'image/gif';
  return 'application/octet-stream';
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    title: 'TechnoSchool — Offline Learning Suite',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    autoHideMenuBar: true,
    backgroundColor: '#f4f7f9',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  // Handle techno://media/<relative-path-inside-content>
  protocol.handle('techno', async (request) => {
    try {
      const url = new URL(request.url);
      const relPath = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      const fullPath = resolveContentFile(relPath);

      if (!fullPath) {
        return new Response('Not Found', { status: 404 });
      }

      const stat = fs.statSync(fullPath);
      const total = stat.size;
      const mime = getMimeType(fullPath);
      const rangeHeader = request.headers.get('range');

      if (rangeHeader) {
        const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
        const start = match ? parseInt(match[1], 10) : 0;
        const end = match && match[2] ? parseInt(match[2], 10) : total - 1;
        const chunkSize = end - start + 1;
        const stream = fs.createReadStream(fullPath, { start, end });

        return new Response(stream, {
          status: 206,
          headers: {
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(chunkSize),
            'Content-Type': mime,
          },
        });
      }

      const stream = fs.createReadStream(fullPath);
      return new Response(stream, {
        status: 200,
        headers: {
          'Content-Length': String(total),
          'Content-Type': mime,
        },
      });
    } catch {
      return new Response('Internal Error', { status: 500 });
    }
  });

  ipcMain.handle('get-curriculum', () => {
    const contentRoot = getContentRoot();
    const manifestPath = path.join(contentRoot, 'manifest.json');
    const pearlManifestPath = path.join(contentRoot, 'pearl-manifest.json');
    try {
      const seenIds = new Set();
      const combined = [];

      if (fs.existsSync(manifestPath)) {
        const regList = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
        if (Array.isArray(regList)) {
          for (const cls of regList) {
            if (cls && cls.id && !seenIds.has(cls.id)) {
              seenIds.add(cls.id);
              combined.push({ ...cls, seriesId: cls.seriesId || 'regular', seriesName: cls.seriesName || 'REGULAR' });
            }
          }
        }
      }

      if (fs.existsSync(pearlManifestPath)) {
        const pearlList = JSON.parse(fs.readFileSync(pearlManifestPath, 'utf-8'));
        if (Array.isArray(pearlList)) {
          for (const cls of pearlList) {
            if (cls && cls.id && !seenIds.has(cls.id)) {
              seenIds.add(cls.id);
              combined.push({ ...cls, seriesId: cls.seriesId || 'pearl', seriesName: cls.seriesName || 'PEARL' });
            }
          }
        }
      }

      if (combined.length === 0) return null;

      const cfg = readSchoolConfig();
      const allowed = cfg && Array.isArray(cfg.allowedSelections) ? cfg.allowedSelections : null;
      if (allowed && allowed.length > 0) {
        const allowedMap = new Map();
        for (const sel of allowed) {
          if (!sel || !sel.seriesId || !Array.isArray(sel.grades)) continue;
          allowedMap.set(
            String(sel.seriesId).toLowerCase(),
            new Set(sel.grades.map((g) => Number(g)))
          );
        }
        const filtered = combined.filter((cls) => {
          const serId = String(cls.seriesId || 'regular').toLowerCase();
          const gradeSet = allowedMap.get(serId);
          if (!gradeSet) return false;
          return gradeSet.has(Number(cls.number));
        });
        if (filtered.length > 0) return filtered;
      }
      return combined;
    } catch {
      return null;
    }
  });

  function getCliArg(prefix) {
    const found = process.argv.find((a) => a.startsWith(prefix));
    return found ? found.slice(prefix.length).replace(/^"|"$/g, '') : null;
  }

  function readSchoolConfig() {
    const cliConfig = getCliArg('--school-config=');
    const cliSchool = getCliArg('--school=');
    const cfgPath =
      cliConfig && fs.existsSync(cliConfig)
        ? cliConfig
        : path.join(getContentRoot(), 'school-config.json');
    let baseCfg = null;
    if (fs.existsSync(cfgPath)) {
      try {
        baseCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
      } catch {
        baseCfg = null;
      }
    }
    if (cliSchool) {
      return {
        ...(baseCfg || {}),
        schoolName: cliSchool,
      };
    }
    return baseCfg;
  }

  ipcMain.handle('get-school-config', () => {
    return readSchoolConfig();
  });

  ipcMain.handle('get-license-status', () => {
    return getLicenseStatus(app, readSchoolConfig());
  });

  ipcMain.handle('activate-license-key', (_event, key) => {
    return activateLicenseKey(app, readSchoolConfig(), key);
  });

  ipcMain.handle('activate-with-code', (_event, code) => {
    return activateWithCode(app, readSchoolConfig(), code);
  });

  ipcMain.handle('launch-asset', async (_event, relativePath) => {
    try {
      const fullPath = resolveContentFile(relativePath);

      if (!fullPath) {
        return { ok: false, error: 'Asset file not found on disk. Download this class pack first.' };
      }

      const ext = path.extname(fullPath).toLowerCase();
      stopActiveChild();

      if (ext === '.exe') {
        if (process.platform !== 'win32') {
          return {
            ok: false,
            error: 'Legacy .exe tutorials require Windows. Please use the in-app MP4 video.',
          };
        }
        activeChildProcess = spawn(fullPath, [], {
          cwd: path.dirname(fullPath),
          windowsHide: false,
        });
        activeChildProcess.on('exit', () => {
          activeChildProcess = null;
        });
        return { ok: true, mode: 'exe', path: fullPath };
      }

      const errMsg = await shell.openPath(fullPath);
      if (errMsg) {
        return { ok: false, error: errMsg };
      }
      return { ok: true, mode: 'shell', path: fullPath };
    } catch (err) {
      return { ok: false, error: err?.message || 'Failed to launch asset.' };
    }
  });

  ipcMain.handle('stop-active-asset', () => {
    stopActiveChild();
    return { ok: true };
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  stopActiveChild();
});

app.on('window-all-closed', () => {
  stopActiveChild();
  if (process.platform !== 'darwin') app.quit();
});
