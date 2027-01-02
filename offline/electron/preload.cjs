const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('technoAPI', {
  getCurriculum: () => ipcRenderer.invoke('get-curriculum'),
  getSchoolConfig: () => ipcRenderer.invoke('get-school-config'),
  getLicenseStatus: () => ipcRenderer.invoke('get-license-status'),
  activateLicenseKey: (key) => ipcRenderer.invoke('activate-license-key', key),
  activateWithCode: (code) => ipcRenderer.invoke('activate-with-code', code),
  launchAsset: (relativePath) => ipcRenderer.invoke('launch-asset', relativePath),
  stopActiveAsset: () => ipcRenderer.invoke('stop-active-asset'),
  unlockDirectLaunch: (key) => ipcRenderer.invoke('unlock-direct-launch', key),
});
