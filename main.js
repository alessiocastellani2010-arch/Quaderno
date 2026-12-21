const {app, BrowserWindow, protocol, net} = require('electron');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const test = !app.isPackaged && process.env.QUADERNO_TEST === '1';
const origin = test ? 'http://127.0.0.1:18291' : 'https://si.castellanis.org';
app.setAppUserModelId('org.castellanis.quaderno');
app.whenReady().then(() => {
  const {session, ipcMain, Notification} = require('electron');
  session.defaultSession.webRequest.onBeforeSendHeaders({urls:[origin+'/api/*']}, (details, callback)=>{
    const headers = details.requestHeaders;
    if(details.method === 'POST') headers.Origin = origin;
    callback({requestHeaders:headers});
  });
  protocol.handle(test?'http':'https', async request => {
    const url = new URL(request.url);
    if (url.origin !== origin) return Response.error();
    if (url.pathname.startsWith('/api/')) {
      if(test && process.env.TEST_OFFLINE==='1') return Response.error();
      if(request.method==='POST' && request.headers.get('origin') && request.headers.get('origin')!==origin) return Response.error();
      const response=await net.fetch(request,{bypassCustomProtocolHandlers:true, credentials:request.credentials==='omit'?'omit':'include', redirect:'error'});
      if(!test && response.ok && ['/api/logout','/api/account/logout-all','/api/account/delete'].includes(url.pathname)){
        await require('./schedule')([],false).catch(e=>console.warn(e.message));
      }
      return response;
    }
    const asset = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!['/index.html','/app.js','/friends.js','/style.css','/friends.css','/icon.svg','/manifest.webmanifest'].includes(asset)) return Response.error();
    return net.fetch(pathToFileURL(path.join(__dirname,'renderer',asset)).href);
  });
  const win = new BrowserWindow({width:1180,height:820,autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,backgroundThrottling:false}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',(event,url)=>{
    if(new URL(url).origin!==origin || new URL(url).pathname!=='/') event.preventDefault();
  });
  win.webContents.on('did-finish-load',()=>win.webContents.executeJavaScript("window.dispatchEvent(new Event('quaderno-desktop-ready'))"));
  ipcMain.handle('schedule',async(event,rows,en)=>{
    if(test || event.senderFrame!==win.webContents.mainFrame)return false;
    await require('./schedule')(rows,en);
    return true;
  });
  ipcMain.on('due',(event,count,en)=>{
    if(event.senderFrame!==win.webContents.mainFrame || !Number.isSafeInteger(count) || count<1 || !Notification.isSupported()) return;
    const n=new Notification({title:'Quaderno',body:en?'Due today: '+count:'Impegni di oggi: '+count});
    n.on('show',()=>console.info('Reminder shown'));
    n.on('failed',(_,error)=>console.warn(error));
    n.on('click',()=>{win.show();win.focus()});
    n.show();
  });
  win.loadURL(origin);
  if(app.isPackaged){
    const {autoUpdater}=require('electron-updater');
    autoUpdater.on('error',e=>console.warn(e.message));
    const check=()=>autoUpdater.checkForUpdates().catch(e=>console.warn(e.message));
    check();
    setInterval(check,24*3600000);
  }
});
app.on('window-all-closed',()=>app.quit());
