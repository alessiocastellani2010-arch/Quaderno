const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const assets = require('./renderer-assets.cjs');
const source = path.resolve(__dirname,'..','unified');
const files = require('./package.json').build.files;
const html = fs.readFileSync(path.join(source,'index.html'),'utf8');
const worker = fs.readFileSync(path.join(source,'sw.js'),'utf8');
const backend = fs.readFileSync(path.join(source,'server.py'),'utf8').split('ALLOWED_FILES = ')[1].split('}')[0];
for(const match of html.matchAll(/(?:src|href)="([^"]+\.(?:css|js|webmanifest|svg)(?:\?[^"]*)?)"/g)){
  const ref = match[1];
  assert(assets.includes(ref.split('?')[0]),ref);
  assert(worker.includes("url('"+ref+"')"),ref);
}
for (const name of assets){
  assert(backend.includes('"'+name+'"'), name);
  assert(files.includes('renderer/'+name),name);
  const local=path.join(__dirname,'renderer',name);
  const web=fs.readFileSync(path.join(source,name));
  if(process.argv.includes('--check'))assert.deepEqual(fs.readFileSync(local),web,name);
  else fs.writeFileSync(local,web);
}
console.log('Web / Windows OK:',assets.length,'assets');
