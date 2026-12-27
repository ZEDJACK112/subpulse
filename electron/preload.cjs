const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('subpulseDesktop', {
  isElectron: true,
  readDataSync: () => ipcRenderer.sendSync('subpulse:read-data-sync'),
  writeDataSync: (payload) => ipcRenderer.sendSync('subpulse:write-data-sync', payload),
  getDataPathSync: () => ipcRenderer.sendSync('subpulse:get-data-path-sync'),
  openDataFolder: () => ipcRenderer.invoke('subpulse:open-data-folder'),
});
