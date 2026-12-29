'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  exportPDF: (name) => ipcRenderer.invoke('export-pdf', String(name)),
  setChrome: (mode) => ipcRenderer.send('chrome', ['dark', 'splash'].includes(mode) ? mode : 'light'),
});
