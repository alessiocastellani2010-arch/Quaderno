const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('quadernoDesktop', {
  checkUpdate:()=>ipcRenderer.invoke('check-update'),
  accountReady:en=>ipcRenderer.send('account-ready',en),
  onBackground:callback=>ipcRenderer.on('background',(_,hidden)=>callback(hidden)),
  added:(count,en)=>ipcRenderer.send('due',count,en,true),
  due:(count,en)=>ipcRenderer.send('due',count,en),
  schedule:(rows,en)=>ipcRenderer.invoke('schedule',rows,en)
});
