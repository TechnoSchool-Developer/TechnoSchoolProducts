const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('technoAPI', {
  getCurriculum: () => ipcRenderer.invoke('get-curriculum'),
  getSchoolConfig: () => ipcRenderer.invoke('get-school-config'),
  getLicenseStatus: () => ipcRenderer.invoke('get-license-status'),
  activateLicenseKey: (key) => ipcRenderer.invoke('activate-license-key', key),
  launchAsset: (relativePath) => ipcRenderer.invoke('launch-asset', relativePath),
  stopActiveAsset: () => ipcRenderer.invoke('stop-active-asset'),
});
