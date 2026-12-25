// Run on a test profile only. No account login, no production writes.
const { _electron } = require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const userData=fs.mkdtempSync(path.join(os.tmpdir(),'quaderno-installed-test-'));
let app;
async function start(){
  app=await _electron.launch({executablePath:path.join(process.env.ProgramFiles,'Quaderno','Quaderno.exe'),
    args:['--user-data-dir='+userData],timeout:18000});
  const p=await app.firstWindow();
  p.setDefaultTimeout(12000);
  assert.equal(await app.evaluate(({app})=>app.getVersion()),'1.2.5');
  assert.equal(await app.evaluate(({app})=>app.getPath('userData')),userData);
  await app.evaluate(({session,BrowserWindow})=>{
    BrowserWindow.getAllWindows()[0].hide();
    session.defaultSession.enableNetworkEmulation({offline:true});
  });
  await p.waitForLoadState();
  const url=new URL(p.url());
  await p.goto(url.origin+'/?mode=guest');
  await p.waitForSelector('#syncState');
  return p;
}
(async()=>{
  let p=await start();
  assert.equal(await p.evaluate(()=>!!window.quadernoDesktop),true);
  const height=await p.evaluate(()=>innerHeight);
  await p.mouse.move(300,height-20);
  await p.mouse.down();
  await p.mouse.move(300,height-140,{steps:6});
  await p.mouse.up();
  await p.click('.tab[data-page=grades]');
  await p.click('#gradeForm [data-mark="8"]');
  await p.click('#gradeSubmitButton');
  await p.waitForFunction(()=>!busySaving&&profile.state.data.grades.length===1);
  await p.click('[aria-controls=gradeHistory]');
  await p.waitForSelector('#gradeList .grade-item');
  assert.equal(await p.innerText('#registerMean'),await p.evaluate(()=>averageLabel(8)));
  await p.keyboard.press('Alt+ArrowUp');
  await p.click('.tab[data-page=simulator]');
  await p.fill('#simTarget','8.1');
  await p.locator('#simMarks input').first().press('Home');
  assert.equal(await p.inputValue('#simMarks select'),'1');
  assert.equal(await p.textContent('#simPredicted'),await p.evaluate(()=>averageLabel(4.5)));
  await p.click('[data-sim=use]');
  assert.equal(await p.inputValue('#simMarks select'),'8.25');
  await p.click('#simSave');
  await p.waitForFunction(()=>!busySaving&&profile.state.data.scenarios?.length===1);
  await p.click('#menuToggle');
  await p.click('.tab[data-page=tasks]');
  await p.fill('#taskForm [name=title]','Test offline');
  await p.click('[data-days="1"]');
  await p.click('#taskForm .primary-button');
  await p.click('#taskList [data-status]');
  await p.click('[aria-controls=completedTasks]');
  await p.click('#completedTasks [data-status]');
  await p.waitForFunction(()=>!busySaving&&profile.state.data.tasks[0].status==='Da fare');
  await app.close();
  p=await start();
  assert.equal(await p.evaluate(()=>data.tasks[0].title),"Test offline");
  assert.equal(await p.evaluate(()=>data.grades[0].value),8);
  assert.equal(await p.evaluate(()=>data.scenarios[0].values[0]),8.25);
  console.log('Installed Windows 1.2.5, isolated profile, offline reopen OK');
})().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{await app?.close()});
