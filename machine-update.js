const fs=require('node:fs/promises');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {createReadStream}=require('node:fs');
const execFile=require('node:util').promisify(require('node:child_process').execFile);

function isMachineInstall(exe,env=process.env){
  return [env.ProgramFiles,env['ProgramFiles(x86)'],env.ProgramW6432].some(root=>
    root && exe.toLowerCase().startsWith(root.toLowerCase()+'\\'));
}

// Keep Quaderno open until Windows accepts the standard UAC prompt.
async function launch(file){
  const ps=path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe');
  await execFile(ps,['-NoProfile','-NonInteractive','-Command',
    "$ErrorActionPreference='Stop'; Start-Process -FilePath $env:QUADERNO_SETUP -WorkingDirectory (Split-Path -LiteralPath $env:QUADERNO_SETUP) -Verb RunAs -ArgumentList '--updated /S --force-run'"],
    {env:{...process.env,QUADERNO_SETUP:file},windowsHide:true});
}

async function startMachineUpdate({source,sha512},downloads,start=launch){
  if(!source||!sha512||path.extname(source).toLowerCase()!=='.exe')throw Error('Missing Windows update metadata');
  const dir=await fs.mkdtemp(path.join(downloads,'Quaderno-'));
  const file=path.join(dir,'Quaderno-Setup.exe');
  await fs.copyFile(source,file,fs.constants.COPYFILE_EXCL);
  const hash=createHash('sha512');
  for await(const chunk of createReadStream(file))hash.update(chunk);
  if(hash.digest('base64')!==sha512){
    await fs.unlink(file);
    throw Error('Windows update checksum mismatch');
  }
  await start(file);
}
module.exports={isMachineInstall,startMachineUpdate};
