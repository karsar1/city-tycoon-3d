const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cityTycoonDesktop', {
  isDesktop: true,
  readKey: (key) => ipcRenderer.invoke('ct3d:readKey', key),
  writeKey: (key, value) => ipcRenderer.invoke('ct3d:writeKey', key, value),
  removeKey: (key) => ipcRenderer.invoke('ct3d:removeKey', key),
  toggleFullscreen: () => ipcRenderer.invoke('ct3d:toggleFullscreen'),
  isFullscreen: () => ipcRenderer.invoke('ct3d:isFullscreen'),
  quitApp: () => ipcRenderer.invoke('ct3d:quitApp'),
});
