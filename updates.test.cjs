const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const setup=require('./updates');
function fixture(choices){
  const state={downloads:0,installs:0,saved:true,messages:[],available:true};
  const updater=Object.assign(new EventEmitter(),{
    checkForUpdates:async()=>({isUpdateAvailable:state.available,updateInfo:{version:'2.0.0'}}),
    downloadUpdate:async()=>state.downloads++
  });
  const win=Object.assign(new EventEmitter(),{
    isDestroyed:()=>false,isVisible:()=>true,setProgressBar(){},
    webContents:{executeJavaScript:async code=>code==='canLeave()'?state.saved:false}
  });
  const dialog={showMessageBox:async(_,options)=>{
    state.messages.push(options.message);
    return {response:choices.shift()};
  }};
  state.check=setup(updater,win,dialog,()=>state.installs++);
  assert.equal(updater.autoInstallOnAppQuit,false);
  assert.equal(updater.autoDownload,false);
  return state;
}
test('Rinvio prima e dopo il download, poi riavvio',async()=>{
  const s=fixture([1,0,1,0]);
  await s.check(false);
  assert.equal(s.downloads,0);
  await s.check(true);
  assert.equal(s.installs,0);
  await s.check(true);
  assert.equal(s.downloads,1);
  assert.equal(s.installs,1);
});
test('Salvataggio incompleto blocca il riavvio',async()=>{
  const s=fixture([0,0,0]);
  s.saved=false;
  await s.check(false);
  assert.equal(s.installs,0);
  assert.match(s.messages.at(-1),/Salva/);
});
test('Nessuna versione nuova, messaggio solo su richiesta',async()=>{
  const s=fixture([0]);
  s.available=false;
  await s.check(false);
  assert.equal(s.messages.length,0);
  await s.check(true);
  assert.match(s.messages[0],/Nessun/);
});
