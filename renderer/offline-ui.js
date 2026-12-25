// The same account lifecycle and storage model are used in both clients.
const L=(it,en)=>english?en:it;
const localChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('quaderno-local'):null;
let profile=null, displayBase=emptyData(), busySaving=0, failedSave=null;
let syncing=false, needsSync=false, syncTimer, failures=0, nextTry=0, limitedUntil=0;
let editTaskId=null, sessionReady=false, preparing=false, shellReady=!!window.quadernoDesktop;
let storageReady=false, persistent=false, idleSince=Date.now(), locked=false;
const syncButton=$('#offlineShortcut');

$('#authIntro').insertAdjacentHTML('afterend',`
  <form id="unlockForm" hidden>
    <label>${L('Copia su questo dispositivo','Copy on this device')}<select id="localProfile"></select></label>
    <label>${L('Frase di sblocco locale','Local passphrase')}<input id="unlockPhrase" type="password" maxlength="256" required autocomplete="off"></label>
    <button class="primary-button" type="submit">${L('Apri anche senza rete','Open even when offline')} →</button>
    <p class="hint">${L('La frase resta su questo dispositivo. Per recuperare i dati già sincronizzati puoi anche accedere online.','Your passphrase stays on this device. You can also sign in online to recover synced data.')}</p>
  </form>`);
$('#accountOnly .page-heading').insertAdjacentHTML('afterend',`
  <section class="form-card offline-panel" id="offlinePanel">
    <div class="offline-title"><h2>${L('Disponibilità offline','Offline access')}</h2><span id="localBadge"></span></div>
    <p id="offlineHint"></p>
    <div id="offlineStats" hidden></div>
    <form id="prepareForm" hidden>
      <p>${L('Solo su un dispositivo personale. Usa una frase diversa dalla password. Se la dimentichi o cancelli i dati dell’app, le modifiche non sincronizzate possono andare perse. Le revoche remote richiedono rete.','Only on a personal device. Use a separate passphrase. If you forget it or clear app data you may lose unsynced changes. Remote revocation requires a connection.')}</p>
      <label>${L('Frase locale · almeno 12 caratteri','Local passphrase · at least 12 characters')}<input type="password" id="localPhrase" autocomplete="new-password" minlength="12" maxlength="256" required></label>
      <label>${L('Ripeti la frase','Confirm passphrase')}<input type="password" id="localConfirm" autocomplete="new-password" minlength="12" maxlength="256" required></label>
      <button type="submit" class="primary-button">${L('Prepara questo dispositivo','Prepare this device')}</button>
      <button id="temporary" type="button" class="link-button">${L('Computer condiviso · solo online','Shared computer · online only')}</button>
    </form>
    <div class="offline-actions">
      <button id="startPrepare" type="button" class="secondary-button">${L('Attiva offline','Enable offline')}</button>
      <button id="syncNow" type="button" class="secondary-button">${L('Sincronizza ora','Sync now')}</button>
      <button id="localLock" type="button" class="secondary-button" hidden>${L('Blocca','Lock')}</button>
    </div>
    <label id="lockChoice" hidden>${L('Blocco dopo inattività','Lock after inactivity')}
      <select id="minutes"><option value="5">5 min</option><option value="15">15 min</option><option value="30">30 min</option><option value="60">60 min</option></select>
    </label>
    <form id="renew" hidden>
      <label>${L('Password dell’account per sincronizzare','Account password to resume sync')}<input type="password" required autocomplete="current-password"></label>
      <button class="primary-button">${L('Accedi di nuovo','Sign in again')}</button>
    </form>
    <div id="choices" hidden></div>
    <button type="button" class="link-button" id="recoverLocal" hidden>${L('Esporta copia precedente','Export previous copy')}</button>
    <button type="button" class="link-button" id="removeLocal" hidden>${L('Rimuovi copia locale','Remove local copy')}</button>
    <p id="localMessage" role="status"></p>
  </section>`);
const panel=$('#offlinePanel');
const offlineGroup=foldSettings(panel);
const label=(selector,value)=>{$(selector).textContent=value};
const message=value=>label('#localMessage',value);
function status(value,attention=false){
  syncLabel(value);
  $('.sync-strip').classList.toggle('attention',attention);
}
function details(){
  if(!profile)return;
  const s=profile.state, local=!!profile.slot;
  if(guest){
    syncButton.textContent=L('Risolvi','Resolve');
    syncButton.hidden=!s.conflicts.length;
    offlineGroup.hidden=!s.conflicts.length;
    if(!s.conflicts.length)return;
  }
  if(!guest){
  const available=local&&shellReady;
  syncButton.hidden=false;
  syncButton.textContent=s.conflicts.length?L('Risolvi','Resolve'):local?L('Dettagli','Details'):L('Attiva offline','Enable offline');
  label('#localBadge',available?L('Pronto','Ready'):local?L('In preparazione','Preparing'):L('Solo online','Online only'));
  label('#offlineHint',local?
    (available?L('Copia cifrata. Riapri con la frase locale.','Encrypted copy. Reopen with your local passphrase.'):
    L('Copia salvata. Riapri online per completare l’installazione dell’app.','Copy saved. Reopen online to finish installing the app.'))+
    (!persistent&&!window.quadernoDesktop?L(' Il browser potrebbe liberare spazio. Esporta un backup.',' Browser storage may be reclaimed. Export a backup.'):''):
    L('Attiva la copia cifrata per lavorare anche quando il server è spento. Su un computer condiviso resta online.','Enable an encrypted copy to work during outages. Stay online on shared computers.'));
  $('#startPrepare').hidden=local||!$('#prepareForm').hidden;
  for(const key of ['localLock','removeLocal'])$('#'+key).hidden=!local;
  $('#lockChoice').hidden=!local;
  $('#minutes').value=s.lockMinutes||30;
  $('#recoverLocal').hidden=!s.recovery;
  $('#offlineStats').hidden=false;
  label('#offlineStats',L('Ultima sincronizzazione','Last sync')+' · '+new Date(s.last).toLocaleString(locale)+
    '  /  '+L('In attesa','Pending')+' · '+(Planner.pending(s)?Math.max(1,s.seq-s.ack):0));
  }
  const box=$('#choices');
  box.hidden=!s.conflicts.length;
  if(!s.conflicts.length){box.replaceChildren();return}
  const c=s.conflicts[0], row=s.data[c.group]?.find?.(r=>r.id===c.key)||s.base[c.group]?.find?.(r=>r.id===c.key);
  const fields={name:L('Scenario','Scenario'),target:L('Obiettivo','Goal'),values:L('Ipotesi','Hypotheses'),
    from:L('Dal','From'),to:L('Al','To'),threshold:L('Sufficienza','Pass mark'),link:L('Prova','Exam'),value:L('Voto','Grade'),title:L('Titolo','Title'),due:L('Scadenza','Due'),subject:L('Materia','Subject'),
    date:L('Data','Date'),status:L('Stato','Status'),kind:L('Tipo','Type'),note:L('Nota','Note'),difficulty:L('Difficoltà','Difficulty'),
    countsTowardAverage:L('Fa media','Counted'),dark:L('Tema scuro','Dark mode')};
  function show(v){
    if(Array.isArray(v))return v.map(n=>n==null?'—':averageLabel(n)).join(' · ');
    if(v==null)return L('Assente o eliminato','Absent or deleted');
    if(typeof v==='object')return Object.entries(v).filter(([k])=>k!=='id').map(([k,val])=>(fields[k]||k)+' · '+show(val)).join(' / ');
    if(typeof v==='boolean')return v?L('Sì','Yes'):L('No','No');
    return String(v)||'—';
  }
  box.replaceChildren();
  const line=(tag,t)=>{const el=document.createElement(tag);el.textContent=t;box.append(el);return el};
  line('h3',(s.restored?L('Server ripristinato','Server restored'):L('Scegli una versione','Choose a version'))+' · '+s.conflicts.length);
  line('p',[row?.subject,row?.date||row?.due,fields[c.field]].filter(Boolean).join(' · '));
  line('p',L('Prima','Before')+' · '+show(c.base));
  for(const remote of [false,true]){
    const choice=line('button',(remote?L('Server','Server'):L('Questo dispositivo','This device'))+' · '+show(remote?c.remote:c.local));
    choice.type='button';
    choice.className='secondary-button';
    choice.onclick=async()=>{
      if(!await canLeave())return;
      try{
        await profile.update(state=>Planner.resolve(state,c,remote));
        adopt();
        if(!profile.state.conflicts.length)refreshPlanner(true);
      }catch{message(L('La versione è cambiata. Ricontrolla le differenze.','Version changed. Review the differences.'));adopt()}
    };
  }
}
function adopt(notify=false){
  if(!profile||locked)return;
  const s=profile.state;
  if(!busySaving&&!failedSave&&!inlineEdit&&editingGradeId===null&&!editTaskId){
    if(notify&&window.quadernoDesktop){
      const ids=new Set(displayBase.tasks.map(t=>t.id));
      const added=s.data.tasks.filter(t=>!ids.has(t.id)&&t.status!=='Fatto'&&t.due!==localDate());
      if(added.length)window.quadernoDesktop.added(added.length,english);
    }
    revision=s.revision;
    if(!Planner.equal(data,s.data)||!Planner.equal(displayBase,s.data)){
      data=Planner.copy(s.data);
      displayBase=Planner.copy(data);
      render();
      updateMigrationNotice();
    }
  }
  if(guest){guestData=Planner.copy(s.data);if(!s.conflicts.length)status('Ospite')}
  if(s.conflicts.length)status(L('Modifiche da confrontare','Changes to review'),true);
  details();
}
function showPanel(){
  showPage('settings');
  offlineGroup.open=true;
  if(!guest&&!profile.slot && !profile.state.conflicts.length)$('#startPrepare').click();
  requestAnimationFrame(()=>offlineGroup.scrollIntoView({block:'start'}));
}
syncButton.onclick=showPanel;
$('#startPrepare').onclick=()=>{
  $('#prepareForm').hidden=false;
  $('#startPrepare').hidden=true;
  $('#localPhrase').focus({preventScroll:true});
};
$('#temporary').onclick=()=>{$('#prepareForm').reset();$('#prepareForm').hidden=true;details()};
$('#prepareForm').onsubmit=async e=>{
  e.preventDefault();
  if(preparing||profile.slot||!await canLeave())return;
  const f=$('#prepareForm'),phrase=$('#localPhrase').value;
  if(phrase!==$('#localConfirm').value || phrase.trim().length<12){
    message(L('Controlla la frase e la conferma.','Check the passphrase and confirmation.'));return;
  }
  if(!storageReady||!crypto.subtle){message(L('Serve un browser con spazio locale e HTTPS.','Local storage and HTTPS are required.'));return}
  if(syncing)await currentRun;
  if(Planner.pending(profile.state)||locked){message(L('Completa prima la sincronizzazione.','Finish syncing first.'));return}
  preparing=true;
  $('.app-shell').inert=true;
  f.querySelector('[type=submit]').disabled=true;
  message(L('Preparazione in corso…','Preparing…'));
  try{
    persistent=await navigator.storage?.persist?.().catch(()=>false);
    const opened=await Planner.Profile.prepare(profile.state,phrase);
    if(locked)return;
    attach(opened);
    f.reset();
    f.hidden=true;
    message(L('Copia verificata. Per riaprirla usa la frase locale.','Copy verified. Use the local passphrase to reopen it.'));
    details();
    refreshPlanner(true);
  }catch(err){
    message(err.message==='EXISTS'?L('Questa copia esiste già. Riapri e sbloccala.','Copy already exists. Reopen and unlock it.'):
      L('Copia non preparata. Controlla lo spazio disponibile.','Could not prepare the copy. Check available storage.'));
  }finally{preparing=false;$('.app-shell').inert=false;f.querySelector('[type=submit]').disabled=false}
};

function attach(next){
  profile=next;
  next.onwrite=()=>localChannel?.postMessage({type:'refresh',slot:next.slot});
}
function paused(){
  sessionReady=false;
  csrfToken='';
  window.quadernoFriends.pause();
  $('#privateStats').hidden=true;
  $('#renew').hidden=false;
  status(L('Accedi di nuovo per sincronizzare','Sign in again to sync'),true);
}
function connect(meta){
  csrfToken=meta.csrf;
  $('#renew').hidden=true;
  if(!sessionReady){
    sessionReady=true;
    window.quadernoFriends.accountReady();
    reportPresence();
  }
}
function planRetry(delay){
  clearTimeout(syncTimer);
  nextTry=Date.now()+delay;
  syncTimer=setTimeout(()=>refreshPlanner(),delay+25);
}
let currentRun;
function refreshPlanner(force=false){
  if(guest||!profile||locked||preparing)return;
  if(syncing){needsSync=true;return currentRun}
  if(Date.now()<limitedUntil || (force!==true && Date.now()<nextTry))return;
  clearTimeout(syncTimer);
  syncing=true;
  const owner=profile;
  currentRun=(async()=>{
    try{
      const result=await Planner.synchronize(owner,SUBJECTS,connect);
      if(owner!==profile||locked)return;
      failures=nextTry=0;
      adopt(true);
      if(result==='busy'||result==='again'){planRetry(1000);return}
      if(result==='conflict'||owner.state.conflicts.length)return;
      if(!Planner.pending(owner.state)&&failedSave?.online&&!busySaving){
        failedSave=null;
        $('#saveBanner').hidden=true;
        pendingSaveSuccess.splice(0).forEach(action=>action());
        adopt();
      }
      if(!Planner.pending(owner.state)&&!failedSave&&!busySaving){
        message('');
        status('Sincronizzato');
      }
    }catch(error){
      if(owner!==profile||locked)return;
      if(error.message==='ACCOUNT'||error.message==='REMOVED'){
        void signOut(false,false);
        return;
      }
      if(error.status===401||error.status===403){paused();return}
      if(error.status===429)limitedUntil=Date.now()+(error.delay||60000);
      if(['INVALID_DATA','ID_REUSED','BAD_RESPONSE','UPGRADE','DATA_UNAVAILABLE'].includes(error.message)||
         [400,413,422].includes(error.status)){
        status(L('Sincronizzazione sospesa','Sync paused'),true);
        message(error.detail||L('Verifica dati, dimensione e versione. Puoi esportare una copia.','Check data, size and version. You can export a copy.'));
        nextTry=Date.now()+60000;
        return;
      }
      const dirty=Planner.pending(owner.state);
      status(dirty?(owner.slot?L('Salvato qui · in attesa di rete','Saved here · waiting for connection'):L('Non salvato · server assente','Unsaved · server offline')):
        L('Connessione assente','No connection'),!owner.slot&&dirty);
      if(!dirty&&!owner.slot)message(L('Attiva una copia su questo dispositivo prima di uscire.','Prepare a local copy before leaving.'));
      const seconds=[2,5,15,30,60,120,300][Math.min(6,failures++)];
      planRetry(Math.max(limitedUntil-Date.now(),Math.round(seconds*1000*(1+Math.random()*.15))));
    }finally{
      syncing=false;
      if(needsSync&&!locked){needsSync=false;setTimeout(()=>refreshPlanner(),25)}
    }
  })();
  return currentRun;
}
$('#syncNow').onclick=()=>refreshPlanner(true);
window.addEventListener('quaderno-expired',paused);
window.addEventListener('online',()=>refreshPlanner(true));
window.addEventListener('focus',()=>refreshPlanner());
document.addEventListener('visibilitychange',()=>{if(!document.hidden){adopt();refreshPlanner(true)}});
let background=false;
window.quadernoDesktop?.onBackground(hidden=>{background=hidden;if(!hidden)refreshPlanner(true)});
function poll(){
  const desktop=!!window.quadernoDesktop;
  if(desktop||!document.hidden)refreshPlanner();
  setTimeout(poll,desktop?(background||document.hidden?30000:5000):20000);
}
setTimeout(poll,window.quadernoDesktop?5000:20000);

function save(replace=false){
  if(!profile||preparing||locked)return Promise.resolve(false);
  const before=displayBase, after=Planner.copy(data), owner=profile;
  displayBase=after;
  busySaving++;
  status('Salvataggio…');
  const job=async()=>{
    let localSaved=false;
    try{
      const doc=Planner.normalize(after,SUBJECTS);
      await owner.save(before,doc,replace);
      localSaved=true;
      if(owner!==profile||locked)return false;
      if(!owner.slot){
        // A shared computer has no persistent copy. Wait for the actual server commit.
        await refreshPlanner(true);
        if(Planner.pending(owner.state)&&!owner.state.conflicts.length)await refreshPlanner(true);
        if(Planner.pending(owner.state)&&!owner.state.conflicts.length)throw new Error('ONLINE');
      }
      failedSave=null;
      $('#saveBanner').hidden=true;
      if(guest)status('Ospite');
      else if(owner.slot)status(L('Salvato qui · in attesa','Saved here · pending'));
      else status('Sincronizzato');
      pendingSaveSuccess.splice(0).forEach(action=>action());
      return true;
    }catch(err){
      if(!localSaved)displayBase=before;
      failedSave={before,replace:replace&&!localSaved,online:localSaved&&!owner.slot};
      $('#saveBanner').hidden=false;
      status(L('Modifica non salvata','Unsaved change'),true);
      toast(err.message==='INVALID_DATA'?L('Controlla date, valori e dimensioni.','Check dates, values and size.'):
        L('Salvataggio fallito. Riprova o esporta un JSON.','Save failed. Retry or export JSON.'),'error');
      return false;
    }finally{
      busySaving--;
      if(!busySaving&&!failedSave&&!locked){
        if(!editTaskId&&editingGradeId===null&&!inlineEdit)render();
        updateMigrationNotice();
        adopt();
        if(!guest&&profile.slot&&!profile.state.conflicts.length)refreshPlanner(true);
      }
    }
  };
  saveQueue=saveQueue.then(job,job);
  return saveQueue;
}
function retryLocal(){return save(failedSave?.replace||false)}
window.addEventListener('beforeunload',event=>{
  if(!locked&&(busySaving||failedSave||(!guest&&profile&&!profile.slot&&Planner.pending(profile.state)))){
    event.preventDefault();event.returnValue=true;
  }
});
function enter(next,remote){
  if(profile||locked)return;
  attach(next);
  const s=next.state;
  data=Planner.copy(s.data);
  displayBase=Planner.copy(data);
  revision=s.revision;
  accountUsername=s.username||'';
  idleSince=Date.now();
  $('#loginForm').reset();
  $('#registerForm').reset();
  $('#unlockForm').reset();
  $('#sessionLoading').hidden=true;
  if(guest){
    $('#accountOnly').hidden=true;
    $('#migrationNotice').hidden=true;
    $('#guestFriends').hidden=$('#guestSettings').hidden=false;
    $$('.signIn').forEach(b=>b.hidden=false);
    $('#guestSettings').after(offlineGroup);
    offlineGroup.querySelector('summary').textContent=L('Modifiche da confrontare','Changes to review');
    [...panel.children].forEach(child=>{if(child.id!=='choices')child.hidden=true});
    offlineGroup.hidden=!s.conflicts.length;
    status('Ospite');
  }else{
    label('#accountName',accountUsername);
    status(remote?'Sincronizzato':L('Copia locale · in verifica','Local copy · checking'));
  }
  document.body.classList.remove('account-auth');
  if(guest)reportPresence();
  render();
  updateMigrationNotice();
  restorePage();
  const subject=data.grades.at(-1)?.subject;
  if(subject)$('#gradeForm').elements.subject.value=subject;
  if(remote)connect(remote);
  adopt();
  if(!remote&&!guest)refreshPlanner(true);
}

async function listProfiles(){
  const select=$('#localProfile');
  const keys=await Planner.slots();
  select.replaceChildren(...keys.map(k=>new Option('Quaderno · '+k.slice(-6),k)));
  $('#unlockForm').hidden=!keys.length;
  return keys;
}
async function acceptLogin(payload,explicit=false){
  if(profile||guest||locked)return;
  if(!payload.accountRef||!payload.epoch||payload.schemaVersion!==1){
    setAuthMessage(L('Il server richiede l’aggiornamento offline.','The server needs the offline update.'));
    return;
  }
  const slots=storageReady?await listProfiles():[];
  if(slots.includes(payload.accountRef)&&!explicit){
    $('#localProfile').value=payload.accountRef;
    $('#unlockPhrase').focus({preventScroll:true});
    return;
  }
  if(explicit&&slots.includes(payload.accountRef)){
    $('#localProfile').value=payload.accountRef;
    if(!confirm(L('Hai una copia locale. Premi Annulla per sbloccarla e sincronizzare. OK apre solo la versione online senza cancellare la copia.','Local copy found. Cancel to unlock and sync it. OK opens only the online version and keeps the local copy.')))return;
  }
  payload.data=Planner.normalize(payload.data,SUBJECTS);
  enter(new Planner.Profile(Planner.fromServer(payload)),payload);
}
$('#unlockForm').onsubmit=async event=>{
  event.preventDefault();
  const pass=$('#unlockPhrase').value;
  $('#unlockPhrase').value='';
  try{
    const opened=await Planner.Profile.open($('#localProfile').value,pass);
    Planner.normalize(opened.state.data,SUBJECTS);
    enter(opened);
  }catch{setAuthMessage(L('Frase errata o copia non leggibile. Nessun dato modificato.','Wrong passphrase or unreadable copy. No changes were made.'))}
};
$('#renew').onsubmit=async event=>{
  event.preventDefault();
  const input=$('#renew input'),password=input.value;
  input.value='';
  try{
    const res=await fetch('./api/login',{method:'POST',headers:{'X-Quaderno-Scenarios':'1','Content-Type':'application/json'},
      body:JSON.stringify({username:accountUsername,password}),signal:AbortSignal.timeout(10000)});
    const result=await res.json();
    if(!res.ok)throw new Error();
    if(result.accountRef!==profile.state.ref){await signOut(false,false);return}
    connect(result);
    refreshPlanner(true);
  }catch{message(L('Accesso non riuscito. Controlla rete e password.','Check your connection and password.'))}
};

async function signOut(deleted=false,broadcast=true){
  if(locked)return;
  locked=true;
  document.body.classList.add('account-auth');
  $('#sessionLoading').hidden=false;
  window.quadernoFriends.pause();
  const key=profile?.state.ref;
  if(broadcast)localChannel?.postMessage({type:'lock',slot:key});
  await saveQueue.catch(()=>{});
  if(profile)profile.closed=true;
  csrfToken='';accountUsername='';data=emptyData();displayBase=emptyData();
  profile=null;
  $('.app-shell').replaceChildren();
  if(deleted&&key){
    try{
      const row=await Planner.read(key);
      if(row)await Planner.erase(key,row.version);
    }catch{alert(L('Account eliminato. Verifica e rimuovi i dati del sito su questo dispositivo.','Account deleted. Check and clear site storage on this device.'))}
  }
  if(window.quadernoDesktop)await Promise.race([window.quadernoDesktop.schedule([],english).catch(()=>{}),new Promise(ok=>setTimeout(ok,2000))]);
  sessionStorage.setItem('planner-locked','1');
  window.location.replace('./');
}
$('#minutes').onchange=async e=>{
  const value=Number(e.target.value);
  try{await profile.update(state=>{state.lockMinutes=value})}
  catch{message(L('Impossibile salvare la preferenza.','Could not save your preference.'));details()}
};
$('#localLock').onclick=async()=>{if(await canLeave())await signOut()};
$('#removeLocal').onclick=async()=>{
  if(!await canLeave())return;
  if(!confirm(L('Rimuovere la copia su questo dispositivo? Il quaderno sul server rimane.','Remove the copy on this device? Your online planner will remain.')))return;
  try{await profile.remove();await signOut()}catch{message(L('Sincronizza le modifiche prima di rimuovere la copia.','Sync pending changes before removal.'))}
};
localChannel?.addEventListener('message',async event=>{
  const msg=event.data;
  if(!profile||locked)return;
  if(msg.type==='lock' && profile.state.ref===msg.slot){await signOut(false,false);return}
  if(msg.type==='refresh'&&msg.slot===profile.slot){
    try{await profile.update();adopt(true)}catch{await signOut(false,false)}
  }
});
for(const event of ['pointerdown','keydown','input'])document.addEventListener(event,()=>idleSince=Date.now(),{passive:true});
setInterval(()=>{
  if(!guest&&profile?.slot&&!locked&&Date.now()-idleSince>(profile.state.lockMinutes||30)*60*1000&&!busySaving&&!failedSave)signOut();
},30000);
window.addEventListener('pagehide',e=>{if(e.persisted)document.body.classList.add('account-auth')});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});

const taskForm=$('#taskForm');
taskForm.insertAdjacentHTML('beforeend',`<button id="cancelTask" hidden type="button" class="link-button">${tr('Annulla')}</button>`);
function quickDate(days){
  const date=new Date();
  date.setDate(date.getDate()+days);
  return localDate(date);
}
function syncTaskDates(){
  taskForm.querySelectorAll('[data-days]').forEach(button=>{
    button.setAttribute('aria-pressed',String(taskForm.elements.due.value===quickDate(Number(button.dataset.days))));
  });
}
function displayTaskForm(open){
  taskForm.hidden=!open && !wideRegister.matches;
  $('#toggleTaskForm').setAttribute('aria-expanded',String(!taskForm.hidden));
  label('#toggleTaskForm span:last-child',taskForm.hidden?(editTaskId?L('Modifica','Edit'):L('Nuovo','New')):L('Chiudi','Close'));
}
function prepareAgenda(){
  displayTaskForm(!data.tasks.length || !!editTaskId || !!taskForm.elements.title.value);
  syncTaskDates();
  renderAgenda(data.tasks.filter(t=>t.status!=='Fatto'));
}
wideRegister.addEventListener('change',prepareAgenda);
$('#toggleTaskForm').onclick=()=>{
  const opening=taskForm.hidden;
  displayTaskForm(opening);
  if(opening){
    syncTaskDates();
    taskForm.elements.title.focus({preventScroll:true});
    taskForm.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
};
taskForm.elements.due.addEventListener('input',syncTaskDates);
taskForm.querySelectorAll('[data-days]').forEach(button=>{
  button.onclick=()=>{
    taskForm.elements.due.value=quickDate(Number(button.dataset.days));
    syncTaskDates();
  };
});
function finishTask(){
  editTaskId=null;
  taskForm.reset();
  taskForm.elements.due.value=localDate();
  syncTaskDates();
  displayTaskForm(!data.tasks.length);
  $('#cancelTask').hidden=true;
  label('#taskForm h2',tr('Nuovo impegno'));
  label('#taskForm .primary-button',tr('Aggiungi impegno')+' ＋');
  adopt();
}
$('#cancelTask').onclick=finishTask;
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-edit-task]');
  if(!button)return;
  const task=data.tasks.find(t=>t.id===button.dataset.editTask);
  if(!task)return;
  editTaskId=task.id;
  for(const name of ['title','due','kind','difficulty','subject']){
    const field=taskForm.elements[name];
    if(name==='kind'&&![...field.options].some(o=>o.value===task.kind))field.add(new Option(task.kind,task.kind));
    field.value=task[name];
  }
  displayTaskForm(true);
  syncTaskDates();
  $('#cancelTask').hidden=false;
  label('#taskForm h2',L('Modifica impegno','Edit task'));
  label('#taskForm .primary-button',tr('Salva modifiche'));
  taskForm.scrollIntoView({block:'start'});
  taskForm.elements.title.focus({preventScroll:true});
});
taskForm.onsubmit=event=>{
  event.preventDefault();
  if(failedSave||preparing)return;
  const f=taskForm.elements, editing=editTaskId!==null;
  const task=editing?data.tasks.find(t=>t.id===editTaskId):{id:uid(),status:'Da fare'};
  if(!task||!f.title.value.trim())return;
  Object.assign(task,{title:f.title.value.trim(),due:f.due.value,subject:f.subject.value,kind:f.kind.value,difficulty:Number(f.difficulty.value)});
  if(!editing)data.tasks.push(task);
  saveGradeChange(()=>{
    if(!editing)$('#agendaSwitch button').click();
    finishTask();render();
    toast(editing?L('Impegno aggiornato','Task updated'):tr('Impegno aggiunto'));
  });
};
$('#importFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file||!await canLeave())return;
  try{
    if(file.size>8000000)throw new Error();
    const doc=Planner.normalize(JSON.parse(await file.text()),SUBJECTS,true);
    if(!guest&&Planner.pending(profile.state)){message(L('Sincronizza prima di sostituire il quaderno.','Sync before replacing your planner.'));showPanel();return}
    const counts=d=>d.grades.length+' '+L('voti','grades')+', '+d.tasks.length+' '+L('impegni','tasks')+', '+(d.scenarios?.length||0)+' '+L('scenari','scenarios');
    if(!confirm(L('Sostituire il quaderno?','Replace your planner?')+'\n'+counts(data)+' → '+counts(doc)))return;
    data=doc;
    if(await save(true))toast(tr('Backup importato'));
  }catch{toast(tr('File non valido: scegli un backup Quaderno JSON.'),'error')}
};
$('#recoverLocal').onclick=()=>{
  const backup=profile.state.recovery;
  if(backup)downloadFile(JSON.stringify({version:1,...backup}),'quaderno-recupero-'+localDate()+'.json','application/json');
};

async function boot(){
  render();
  if(!window.quadernoDesktop&&'serviceWorker'in navigator){
    const ready=async()=>{
      try{
        const reg=await navigator.serviceWorker.register('./sw.js');
        if(reg.waiting)message(L('Aggiornamento disponibile. Chiudi tutte le schede e riapri.','Update ready. Close all tabs and reopen.'));
      }catch{/* An installed worker remains available during an outage. */}
    };
    ready();
    navigator.serviceWorker.ready.then(async()=>{
      const assets=[...document.querySelectorAll('script[src],link[rel="stylesheet"],link[rel="manifest"],link[rel="icon"]')].map(n=>n.src||n.href);
      const cacheNames=(await caches.keys()).filter(k=>k.startsWith('quaderno-web-shell-'));
      for(const name of cacheNames){
        const cache=await caches.open(name);
        if((await Promise.all([new URL('./',location.href).href,...assets].map(u=>cache.match(u)))).every(Boolean)){
          shellReady=true;details();break;
        }
      }
    }).catch(()=>{});
  }
  navigator.storage?.persisted?.().then(v=>{persistent=v;details()}).catch(()=>{});
  let slots=[];
  try{
    slots=await listProfiles();
    storageReady=true;
  }catch{/* Online-only access is still possible. */}
  try{
    const local=await Planner.Profile.guest(()=>{
      const legacy=localStorage.getItem(guestKey);
      if(!legacy)return emptyData();
      const migrated=Planner.normalize(JSON.parse(legacy),SUBJECTS,true);
      const theme=localStorage.getItem('quaderno-theme');
      if(theme)migrated.settings.dark=theme==='dark';
      return migrated;
    });
    guestData=local.state.data;
    if(guest){enter(local);return}
  }catch{
    if(guest){
      $('#sessionLoading').hidden=true;
      setAuthMessage(L('Impossibile aprire i dati ospite. Controlla lo spazio e i permessi del browser.','Guest data unavailable. Check your browser storage permissions.'));
      return;
    }
  }
  if(slots.length||sessionStorage.getItem('planner-locked')){
    $('#sessionLoading').hidden=true;
    sessionStorage.removeItem('planner-locked');
    setAuthMode(false);
    if(slots.length){
      label('#authTitle',L('Apri Quaderno','Open Quaderno'));
      label('#authIntro',L('Sblocca una copia locale oppure accedi online.','Unlock a local copy or sign in online.'));
    }
    return;
  }
  try{
    const res=await fetch('./api/session',{headers:{'X-Quaderno-Scenarios':'1'},signal:AbortSignal.timeout(6000),cache:'no-store'});
    const result=await res.json();
    if(!res.ok||!result.api)throw new Error();
    if(result.authenticated)await acceptLogin(result);
    else setAuthMode(false);
  }catch{
    setAuthMessage(L('Server non raggiungibile. Qui non è ancora pronta una copia offline. Puoi usare l’ospite.','Server unavailable. There is no offline copy here yet. You can use guest mode.'));
  }finally{$('#sessionLoading').hidden=true}
}
document.addEventListener('click',event=>{
  if(!failedSave)return;
  if(event.target.closest('[data-delete-grade],[data-delete-task],#themeButton,#copyGuest')){
    event.preventDefault();event.stopImmediatePropagation();
    toast(L('Riprova il salvataggio prima di altre modifiche.','Retry saving before editing more items.'),'error');
  }
},true);
boot();
