'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mindhaven', {
  isDesktop: true,
  db: {
    load: () => ipcRenderer.invoke('db:load'),
    save: (bytes) => ipcRenderer.invoke('db:save', bytes),
    saveSync: (bytes) => ipcRenderer.sendSync('db:save-sync', bytes),
  },
  app: {
    info: () => ipcRenderer.invoke('app:info'),
    openDataDir: () => ipcRenderer.invoke('app:openDataDir'),
    setTitlebar: (opts) => ipcRenderer.invoke('theme:titlebar', opts),
  },
  files: {
    saveImage: (dataUrl, defaultName) => ipcRenderer.invoke('file:saveImage', { dataUrl, defaultName }),
    saveText: (text, defaultName) => ipcRenderer.invoke('file:saveText', { text, defaultName }),
  },
  audio: {
    pickFolder: () => ipcRenderer.invoke('audio:pickFolder'),
    listFolder: (folder) => ipcRenderer.invoke('audio:listFolder', folder),
    read: (file) => ipcRenderer.invoke('audio:read', file),
  },
});
