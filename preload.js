const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('quadernoDesktop', {
  due:(count,en)=>ipcRenderer.send('due',count,en),
  schedule:(rows,en)=>ipcRenderer.invoke('schedule',rows,en)
});
