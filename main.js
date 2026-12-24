const {app, BrowserWindow, protocol, net} = require('electron');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const test = !app.isPackaged && process.env.QUADERNO_TEST === '1';
const origin = test ? 'http://127.0.0.1:18291' : 'https://si.castellanis.org';
app.setAppUserModelId('org.castellanis.quaderno');
let tray,quitting=false;
app.on('before-quit',()=>{quitting=true});
if(!app.requestSingleInstanceLock())app.quit();
else app.whenReady().then(() => {
  const {session, ipcMain, Notification} = require('electron');
  session.defaultSession.webRequest.onBeforeSendHeaders({urls:[origin+'/api/*']}, (details, callback)=>{
    const headers = details.requestHeaders;
    if(['POST','PUT','PATCH'].includes(details.method)) headers.Origin = origin;
    callback({requestHeaders:headers});
  });
  protocol.handle(test?'http':'https', async request => {
    const url = new URL(request.url);
    if (url.origin !== origin) return Response.error();
    if (url.pathname.startsWith('/api/')) {
      if(test && process.env.TEST_OFFLINE==='1') return Response.error();
      if(['POST','PUT','PATCH'].includes(request.method) && request.headers.get('origin') && request.headers.get('origin')!==origin) return Response.error();
      const response=await net.fetch(request,{bypassCustomProtocolHandlers:true, credentials:request.credentials==='omit'?'omit':'include', redirect:'error'});
      if(!test && response.ok && ['/api/logout','/api/account/logout-all','/api/account/delete'].includes(url.pathname)){
        await require('./schedule')([],false).catch(e=>console.warn(e.message));
      }
      return response;
    }
    const asset = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!require('./renderer-assets.cjs').includes(asset.slice(1))) return Response.error();
    return net.fetch(pathToFileURL(path.join(__dirname,'renderer',asset)).href);
  });
  const win = new BrowserWindow({show:!test,width:1180,height:820,autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,backgroundThrottling:false}});
  const {Tray,Menu,nativeImage}=require('electron');
  function show(){
    if(win.isMinimized())win.restore();
    win.show();
    win.focus();
  }
  app.on('second-instance',show);
  function visibility(){
    win.webContents.send('background',!win.isVisible()||win.isMinimized());
  }
  for(const name of ['hide','show','minimize','restore'])win.on(name,visibility);
  win.webContents.on('did-finish-load',visibility);
  ipcMain.on('account-ready',(event,en)=>{
    if(event.senderFrame!==win.webContents.mainFrame)return;
    if(!tray){
      tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'icon.png')).resize({width:32,height:32}));
      tray.on('click',show);
    }
    tray.setToolTip(en?'Quaderno · Background sync':'Quaderno · Sincronizzazione in background');
    tray.setContextMenu(Menu.buildFromTemplate([
      {label:en?'Open Quaderno':'Apri Quaderno',click:show},
      {label:en?'Quit completely':'Esci completamente',click:()=>app.quit()}
    ]));
  });
  win.webContents.on('did-start-navigation',(_,url,inPlace,mainFrame)=>{
    if(mainFrame&&!inPlace&&tray){
      tray.destroy();
      tray=null;
      if(!win.isVisible()&&!quitting)show();
    }
  });
  win.on('close',event=>{
    if(tray&&!quitting){event.preventDefault();win.hide()}
  });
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
  ipcMain.on('due',(event,count,en,added)=>{
    if(test || event.senderFrame!==win.webContents.mainFrame || !Number.isSafeInteger(count) || count<1 || !Notification.isSupported()) return;
    const label=added?(en?'New tasks synced: ':'Nuovi impegni sincronizzati: '):(en?'Due today: ':'Impegni di oggi: ');
    const n=new Notification({title:'Quaderno',body:label+count});
    n.on('show',()=>console.info('Reminder shown'));
    n.on('failed',(_,error)=>console.warn(error));
    n.on('click',show);
    n.show();
  });
  if(app.isPackaged){
    const {autoUpdater}=require('electron-updater');
    const check=require('./updates')(autoUpdater,win,require('electron').dialog,async installer=>{
      const {isMachineInstall,startMachineUpdate}=require('./machine-update');
      if(isMachineInstall(process.execPath)){
        await startMachineUpdate(installer,app.getPath('downloads'));
        quitting=true;
        app.quit();
        return;
      }
      quitting=true;
      autoUpdater.quitAndInstall(true,true);
    });
    ipcMain.handle('check-update',event=>{
      if(event.senderFrame===win.webContents.mainFrame)return check(true);
    });
    win.webContents.once('did-finish-load',()=>check(false));
    setInterval(()=>check(false),24*3600000);
  }
  win.loadURL(origin);
});
app.on('window-all-closed',()=>app.quit());
