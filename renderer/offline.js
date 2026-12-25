// Shared by the PWA and Electron. A profile is a single atomic IndexedDB record.
// The outbox is compacted to (base, working, sequence) plus one immutable in-flight request.
const Planner = (() => {
  'use strict';
  const copy = v => structuredClone(v);
  const id = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),
    b => b.toString(16).padStart(2,'0')).join('');
  const equal = (a,b) => a===b || (!!a && !!b && typeof a==='object' && typeof b==='object' &&
    Array.isArray(a)===Array.isArray(b) && Object.keys(a).length===Object.keys(b).length &&
    Object.keys(a).every(k=>Object.hasOwn(b,k) && equal(a[k],b[k])));
  const groups = ['grades','tasks'];
  function normalize(doc,subjects,fix=false) {
    const bad=()=>{throw new Error('INVALID_DATA')};
    const date=v=>typeof v==='string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v) && !v.startsWith('0000') &&
      Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
    if(!doc || !groups.every(k=>Array.isArray(doc[k]) && doc[k].length<=5000)) bad();
    if(Object.keys(doc).some(k=>!['grades','tasks','scenarios','settings','version','exportedAt'].includes(k)) ||
       (doc.version!==undefined && doc.version!==1) ||
       (doc.settings!==undefined && (!doc.settings || typeof doc.settings!=='object' || Array.isArray(doc.settings) ||
       Object.keys(doc.settings).some(k=>k!=='dark') || typeof (doc.settings.dark??false)!=='boolean'))) bad();
    const out={settings:{dark:doc.settings?.dark===true}};
    for(const group of groups){
      const ids=new Set();
      out[group]=doc[group].map(row=>{
        if(!row || !subjects.includes(row.subject))bad();
        let key=row.id;
        if(typeof key!=='string' || !/^[A-Za-z0-9_-]{1,80}$/.test(key) || ids.has(key)){
          if(!fix)bad();
          key=id();
        }
        ids.add(key);
        const grade=group==='grades', kind=row.kind??(grade?'Altro':'Compito');
        if(typeof kind!=='string'||!kind||[...kind].length>30)bad();
        const item={id:key,subject:row.subject,kind};
        if(grade){
          if(!date(row.date)||!Number.isFinite(row.value)||row.value<1||row.value>10||
             typeof (row.note??'')!=='string'||[...(row.note??'')].length>100||
             typeof (row.countsTowardAverage??true)!=='boolean')bad();
          Object.assign(item,{value:row.value,date:row.date,note:row.note??'',countsTowardAverage:row.countsTowardAverage!==false});
        }else{
          if(!date(row.due)||typeof row.title!=='string'||!row.title.trim()||[...row.title].length>90||
             ![1,2,3].includes(row.difficulty??2)||!['Fatto','Da fare'].includes(row.status??'Da fare'))bad();
          Object.assign(item,{due:row.due,title:row.title.trim(),difficulty:row.difficulty??2,status:row.status??'Da fare'});
        }
        if(Object.keys(row).some(k=>!Object.hasOwn(item,k)))bad();
        return item;
      });
    }
    if(Object.hasOwn(doc,'scenarios')){
      // Allow independent additions from disconnected devices to merge without truncation.
      if(!Array.isArray(doc.scenarios)||doc.scenarios.length>100)bad();
      const seen=new Set(), safe=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
      const short=(v,n)=>typeof v==='string'&&v.trim()&&[...v].length<=n;
      const shape=(obj,keys)=>obj&&Object.keys(obj).sort().join(' ')===keys;
      out.scenarios=doc.scenarios.map(s=>{
        if(!shape(s,'from id link name subject target threshold to values')||
           !safe(s.id)||seen.has(s.id)||!short(s.name,48)||!subjects.includes(s.subject)||
           ![s.target,s.threshold].every(v=>Number.isFinite(v)&&v>=1&&v<=10&&Math.abs(v*100-Math.round(v*100))<1e-8)||
           ![s.from,s.to].every(v=>v===''||date(v))||(s.from&&s.to&&s.from>s.to)||
           !Array.isArray(s.values)||s.values.length>10||
           s.values.some(v=>v!==null&&(!Number.isFinite(v)||v<1||v>10||!Number.isInteger(v*4))))bad();
        seen.add(s.id);
        const t=s.link;
        if(t!==null&&(!s.values.length||!shape(t,'due id kind title')||!safe(t.id)||!date(t.due)||
           !short(t.title,90)||!['Verifica','Interrogazione'].includes(t.kind)))bad();
        return copy(s);
      });
    }
    return out;
  }

  function merge(base,local,remote,review=false){
    const conflicts=[], data={settings:{}};
    function choose(group,key,field,b,l,r){
      if(equal(l,r))return l;
      if(!review && equal(l,b))return r;
      if(!review && equal(r,b))return l;
      conflicts.push({group,key,field,base:b,local:l,remote:r});
      return l;
    }
    const collections=[...groups];
    if([base,local,remote].some(doc=>doc.scenarios))collections.push('scenarios');
    for(const group of collections){
      const [B,L,R]=[base,local,remote].map(doc=>new Map((doc[group]||[]).map(row=>[row.id,row])));
      data[group]=[];
      for(const key of new Set([...R.keys(),...L.keys(),...B.keys()])){
        const b=B.get(key), l=L.get(key), r=R.get(key);
        let row;
        // Scenario fields are interdependent. Resolve the whole scenario together.
        if(b&&l&&r&&group!=='scenarios'){
          row={id:key};
          for(const field of Object.keys(b))if(field!=='id')
            row[field]=choose(group,key,field,b[field],l[field],r[field]);
        } else row=choose(group,key,null,b,l,r);
        if(row)data[group].push(row);
      }
    }
    data.settings.dark=choose('settings',null,'dark',base.settings.dark,local.settings.dark,remote.settings.dark);
    return {data,conflicts};
  }

  function resolve(state,conflict,remote){
    const i=state.conflicts.findIndex(c=>equal(c,conflict));
    if(i<0)throw new Error('STALE');
    const {group,key,field}=conflict;
    if(remote){
      const row=group==='settings'?state.data.settings:state.data[group].find(r=>r.id===key);
      if(!equal(field?row?.[field]:row,conflict.local))throw new Error('STALE');
      if(field)row[field]=conflict.remote;
      else{
        state.data[group]=state.data[group].filter(r=>r.id!==key);
        if(conflict.remote)state.data[group].push(conflict.remote);
      }
    }
    state.conflicts.splice(i,1);
    state.seq++;
  }

  const bytes=new TextEncoder(), text=new TextDecoder();
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  async function derive(pass,salt){
    const material=await crypto.subtle.importKey('raw',bytes.encode(pass),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,
      {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function seal(state,key,slot,salt){
    const iv=random(12);
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes.encode(slot)},
      key,bytes.encode(JSON.stringify(state)));
    return {iv,cipher,salt};
  }
  async function unseal(row,key,slot){
    if(!row)throw new Error('REMOVED');
    if(slot==='guest')return row.state;
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:row.iv,additionalData:bytes.encode(slot)},key,row.cipher);
    return JSON.parse(text.decode(raw));
  }

  let connection;
  function database(){
    if(!connection)connection=new Promise((ok,fail)=>{
      const req=indexedDB.open('quaderno-planner',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('profiles');
      req.onerror=()=>fail(req.error);
      req.onblocked=()=>fail(new Error('BLOCKED'));
      req.onsuccess=()=>{
        const db=req.result;
        db.onversionchange=()=>{db.close();connection=null};
        ok(db);
      };
    }).catch(error=>{connection=null;throw error});
    return connection;
  }
  async function read(slot){
    const db=await database();
    return new Promise((ok,fail)=>{
      const tx=db.transaction('profiles'), store=tx.objectStore('profiles');
      const req=slot?store.get(slot):store.getAllKeys();
      tx.oncomplete=()=>ok(req.result);
      tx.onabort=()=>fail(tx.error);
    });
  }
  async function commit(slot,version,row){
    const db=await database();
    return new Promise((ok,fail)=>{
      const tx=db.transaction('profiles','readwrite',{durability:'strict'});
      const store=tx.objectStore('profiles'), req=store.get(slot);
      let changed=false;
      req.onsuccess=()=>{
        if(req.result?.version!==version)return;
        if(row)store.put(row,slot);
        else store.delete(slot);
        changed=true;
      };
      tx.oncomplete=()=>ok(changed);
      tx.onabort=()=>fail(tx.error||new Error('LOCAL'));
    });
  }
  const slots=async()=>(await read()).filter(k=>k!=='guest');
  const pending=s=>!!(s.flight||s.conflicts.length||!equal(s.data,s.base));
  function fromServer(payload){
    return {username:payload.username,ref:payload.accountRef,epoch:payload.epoch,revision:payload.revision,
      base:copy(payload.data),data:copy(payload.data),seq:0,ack:0,flight:null,conflicts:[],last:Date.now()};
  }

  class Profile{
    constructor(state,slot=null,key=null,salt=null){
      this.state=state;
      this.slot=slot;
      this.key=key;
      this.salt=salt;
      this.chain=Promise.resolve();
    }
    static async prepare(state,pass){
      const salt=random(16), key=await derive(pass,salt);
      const slot=state.ref;
      const row=await seal(state,key,slot,salt);
      if(!await commit(slot,undefined,{...row,version:id()}))throw new Error('EXISTS');
      return Profile.open(slot,pass);
    }
    static async open(slot,pass){
      const row=await read(slot);
      if(!row)throw new Error('REMOVED');
      const key=slot==='guest'?null:await derive(pass,row.salt);
      const state=await unseal(row,key,slot);
      if(slot!=='guest' && state.ref!==slot)throw new Error('INVALID_DATA');
      return new Profile(state,slot,key,row.salt);
    }
    static async guest(legacy){
      if(!await read('guest')){
        const doc=legacy();
        await commit('guest',undefined,{state:fromServer({data:doc}),version:id()});
      }
      return Profile.open('guest');
    }
    async remove(force=false){
      await this.chain;
      const row=await read(this.slot);
      if(!row)return;
      if(!force && pending(await unseal(row,this.key,this.slot)))throw new Error('PENDING');
      if(!await commit(this.slot,row.version,null))throw new Error('STALE');
      this.closed=true;
    }
    // Encrypt outside the transaction, then compare and swap. No lost write across tabs.
    update(fn){
      const run=async()=>{
        for(let i=0;i<12;i++){
          if(this.closed)throw new Error('REMOVED');
          const row=this.slot?await read(this.slot):null;
          const state=this.slot?await unseal(row,this.key,this.slot):copy(this.state);
          if(fn && fn(state)!==false && this.slot){
            const value=this.key?await seal(state,this.key,this.slot,this.salt):{state};
            if(this.closed)throw new Error('REMOVED');
            if(!await commit(this.slot,row.version,{...value,version:id()}))continue;
            this.onwrite?.();
          }
          this.state=state;
          return state;
        }
        throw new Error('STALE');
      };
      const job=this.chain.then(run);
      this.chain=job.catch(()=>{});
      return job;
    }
    save(before,after,replace=false){
      return this.update(s=>{
        if(replace && (!equal(before,s.data)||s.conflicts.length||s.flight))throw new Error('STALE');
        const result=merge(before,after,s.data);
        if(replace){
          s.recovery=copy(s.data);
          s.replacing=true;
        }
        s.data=result.data;
        s.conflicts.push(...result.conflicts);
        for(const c of s.conflicts){
          const row=c.group==='settings'?s.data.settings:s.data[c.group].find(r=>r.id===c.key);
          if(c.field && !row)throw new Error('STALE');
          c.local=c.field?row[c.field]:row;
        }
        s.seq++;
        if(this.slot==='guest'){s.base=copy(s.data);s.ack=s.seq;s.replacing=false}
      });
    }
  }

  class SyncError extends Error {
    constructor(code,status=0,delay=0,detail=''){
      super(code);
      this.status=status;
      this.delay=delay;
      this.detail=detail;
    }
  }
  async function api(path='', options={}){
    const res=await fetch('./api/v2/planner'+path,{
      credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000),...options,
      headers:{...options.headers,'X-Quaderno-Scenarios':'1'}
    });
    const body=await res.json().catch(()=>({}));
    if(!res.ok){
      const retry=res.headers.get('Retry-After');
      const delay=retry && (Number(retry)*1000||Date.parse(retry)-Date.now());
      throw new SyncError(body.code||'HTTP',res.status,Math.max(0,delay||0),body.error);
    }
    return body;
  }
  function check(s,payload){
    if(!payload.accountRef || !payload.epoch || !Number.isSafeInteger(payload.revision) || payload.revision<1)
      throw new SyncError('BAD_RESPONSE');
    if(s.ref!==payload.accountRef)throw new SyncError('ACCOUNT');
    if(payload.schemaVersion!==1)throw new SyncError('UPGRADE');
  }
  function request(s){
    return {requestId:id(),accountRef:s.ref,epoch:s.epoch,baseRevision:s.revision,schemaVersion:1,data:copy(s.data)};
  }
  function rebase(s,remote){
    const restored=s.epoch!==remote.epoch || remote.revision<s.revision;
    const review=restored || s.replacing;
    if(review)s.recovery=copy(s.data);
    const result=merge(s.base,s.data,remote.data,review);
    s.data=result.data;
    s.base=remote.data;
    s.conflicts=result.conflicts;
    s.restored=restored;
    s.replacing=false;
    s.epoch=remote.epoch;
    s.revision=remote.revision;
    s.flight=null;
    s.last=Date.now();
    if(!pending(s))s.ack=s.seq;
  }

  async function synchronize(profile,subjects,onSession){
    async function run(){
      for(let attempt=0;attempt<6;attempt++){
        const s=await profile.update();
        if(s.conflicts.length)return 'conflict';
        const meta=await api('/meta');
        check(s,meta);
        if(!meta.csrf)throw new SyncError('BAD_RESPONSE');
        if(profile.closed)return 'closed';
        onSession(meta);
        const rewind=s.epoch!==meta.epoch||s.revision>meta.revision;
        if(!rewind && (s.flight || s.revision===meta.revision)){
          if(!pending(s))return 'synced';
          const captured=await profile.update(current=>{
            if(current.conflicts.length||current.flight||current.epoch!==meta.epoch||
               current.revision!==meta.revision||!pending(current))return false;
            const body=request(current);
            if(bytes.encode(JSON.stringify(body)).length>2000000)throw new SyncError('SIZE',413);
            current.flight={body,seq:current.seq};
          });
          const flight=captured.flight;
          if(!flight)continue;
          const body=flight.body;
          if(body.epoch!==meta.epoch||body.accountRef!==meta.accountRef)continue;
          let ack;
          try{
            // A retry is also a receipt lookup. The server checks receipts before revision.
            ack=await api('',{method:'PUT',headers:{'Content-Type':'application/json','X-CSRF-Token':meta.csrf},
              body:JSON.stringify(body)});
          }catch(error){
            if(error.message==='REVISION_CONFLICT'){
              await profile.update(current=>{
                if(current.flight?.body.requestId!==body.requestId)return false;
                current.flight=null;
              });
              continue;
            }
            if([400,413,422].includes(error.status))await profile.update(current=>{
              if(current.flight?.body.requestId!==body.requestId)return false;
              current.flight=null;
            });
            throw error;
          }
          if(!ack.saved || ack.requestId!==body.requestId || ack.revision!==body.baseRevision+1 ||
             ack.epoch!==body.epoch || ack.accountRef!==body.accountRef)throw new SyncError('BAD_RESPONSE');
          await profile.update(current=>{
            if(current.flight?.body.requestId!==body.requestId)return false;
            current.base=body.data;
            current.revision=ack.revision;
            current.ack=flight.seq;
            current.flight=null;
            current.replacing=false;
            current.last=Date.now();
            // The current working document already includes changes made while sending.
          });
        }else{
          const remote=await api();
          check(s,remote);
          remote.data=normalize(remote.data,subjects);
          await profile.update(current=>{
            if(current.conflicts.length||current.epoch!==s.epoch||current.revision!==s.revision||
               current.flight?.body.requestId!==s.flight?.body.requestId)return false;
            rebase(current,remote);
          });
        }
      }
      return 'again';
    }
    // CAS, immutable requests and server receipts also cover browsers without Web Locks.
    if(profile.slot && navigator.locks)
      return navigator.locks.request('quaderno-sync-'+profile.slot,{ifAvailable:true},lock=>lock?run():'busy');
    return run();
  }
  async function erase(slot,version){
    if(!await commit(slot,version,null))throw new Error('STALE');
  }
  return {id,equal,copy,normalize,merge,resolve,Profile,fromServer,pending,slots,read,erase,synchronize,check};
})();
if(typeof module!=='undefined')module.exports=Planner;
