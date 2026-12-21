const {_electron,chromium}=require('playwright-core');
const fs=require('fs'),path=require('path'),assert=require('assert');
const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'planner-'));
const origin='http://127.0.0.1:18291';
let app,p,b;
async function start(offline=true){
 process.env.TEST_OFFLINE=offline?'1':'0';
 app=await _electron.launch({args:['--user-data-dir='+dir,'.'],env:{...process.env,QUADERNO_TEST:'1'}});
 app.process().stdout.on('data',d=>console.log(String(d)));
 p=await app.firstWindow();
 p.setDefaultTimeout(5000);
 p.on('response',r=>console.log(r.status(),r.url()));
 await p.waitForLoadState();
}
(async()=>{
 await start();
 await p.context().setOffline(true);
 await p.goto(origin+'/?mode=guest');
 await p.evaluate(()=>{for(const kind of ['Compito','Verifica']){
 const f=document.querySelector('#taskForm');
 f.elements.title.value='Test';f.elements.kind.value=kind;f.elements.due.value=localDate();f.requestSubmit()}});
 await p.waitForTimeout(1200);
 await app.close();
 await start();
 await p.context().setOffline(true);
 await p.goto(origin+'/?mode=guest');
 assert.equal(await p.evaluate(()=>data.tasks.length),2);
 console.log('Offline OK');
 await app.close();
 await start(false);
 await p.context().setOffline(false);
 await p.goto(origin);
 const credentials={username:'test'+Date.now(),password:require('crypto').randomUUID()};
 await p.evaluate(c=>{const f=document.querySelector('#registerForm');for(const k in c)f.elements[k].value=c[k];f.requestSubmit()},credentials);
 await p.waitForTimeout(900);
 console.log(await p.locator('#authStatus').textContent());
 assert(await p.evaluate(()=>!!accountUsername));
 assert(await p.evaluate(()=>{data.tasks=readGuest().tasks;data.settings.dark=true;return save()}));
 b=await chromium.launch({channel:'msedge'});
 const web=await b.newPage();
 await web.goto(origin);
 const result=await web.evaluate(async c=>{
 const send=async(url,obj,csrf)=>fetch('/api/'+url,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf||''},body:JSON.stringify(obj)}).then(r=>r.json());
 const s=await send('login',c);
 if(!s.data.settings.dark||s.data.tasks.length!==2)return false;
 s.data.tasks[0].title='Edge test';
 s.data.settings.dark=false;
 return !!(await send('data',{data:s.data,revision:s.revision},s.csrf)).revision;
 },credentials);
 assert(result);
 await p.reload();
 await p.waitForFunction(()=>accountUsername && !data.settings.dark && data.tasks[0].title==='Edge test');
 console.log('Sync OK');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await b?.close();await app?.close()});
