module.exports=function updates(updater,win,dialog,install){
  updater.autoDownload=false;
  updater.autoInstallOnAppQuit=false;
  let busy=false,ready='',pending=false,installer;
  updater.on('error',error=>console.warn(error.message));
  updater.on('download-progress',info=>win.setProgressBar(info.percent/100));
  win.on('show',()=>{if(pending)check(false)});
  async function check(manual){
    if(busy||win.isDestroyed())return;
    busy=true;
    let en=false,interactive=manual;
    const t=(it,eng)=>en?eng:it;
    async function prompt(message,action,detail=''){
      const buttons=action?[action,t('Più tardi','Later')]:['OK'];
      const result=await dialog.showMessageBox(win,{title:'Quaderno',type:'info',message,detail,buttons,cancelId:buttons.length-1});
      return result.response===0;
    }
    try{
      en=await win.webContents.executeJavaScript('typeof english==="boolean" && english');
      pending=false;
      if(!ready){
        const result=await updater.checkForUpdates();
        if(!result?.isUpdateAvailable){
          if(manual)await prompt(t('Nessun aggiornamento disponibile.','No updates available.'));
          return;
        }
        if(!win.isVisible()){pending=true;return}
        const version=result.updateInfo.version;
        if(!await prompt(t('È disponibile Quaderno ','Quaderno update available: ')+version,
          t('Scarica aggiornamento','Download update'),
          t('Potrai scegliere quando riavviare.','You can choose when to restart.')))return;
        interactive=true;
        try{
          const files=await updater.downloadUpdate();
          installer={source:files?.[0],sha512:result.updateInfo.files?.find(f=>/\.exe$/i.test(f.url))?.sha512};
        }finally{win.setProgressBar(-1)}
        ready=version;
      }
      if(!win.isVisible()){pending=true;return}
      interactive=true;
      if(!await prompt('Quaderno '+ready+t(' è pronto.',' is ready.'),t('Aggiorna e riavvia','Update and restart'),
        t('Completa prima le modifiche nei moduli aperti.','Finish any open forms first.')))return;
      if(await win.webContents.executeJavaScript('canLeave()'))await install(installer);
      else await prompt(t('Salva le modifiche prima di aggiornare.','Save your changes before updating.'));
    }catch(error){
      console.warn(error.message);
      if(interactive&&!win.isDestroyed())await prompt(t('Aggiornamento non riuscito. Riprova più tardi.','Update failed. Try again later.'));
    }finally{busy=false}
  }
  return check;
}
