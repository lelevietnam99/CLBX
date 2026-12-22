import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {mkdirSync, mkdtempSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

const home = mkdtempSync(join(tmpdir(),'pqq-test-'));
mkdirSync(join(home,".pqq-dong-bo"));
process.env.HOME = process.env.USERPROFILE = home;
const {inspect,projects} = await import('../tools/dong-bo.mjs');
for (const p of projects) {
  p.id = 'test';
  const cwd = '../'+p.repo;
  const ref = p.repo==='CLBX' ? '4063edf' : '5f41245';
  const old = execFileSync('git',['show',ref+':'+p.file],{cwd,encoding:'utf8'});
  const source = readFileSync(join(cwd,p.file),'utf8');
  const other = {name:'chamthi',type:'SERVER_JS',source:'// keep'};
  let files = [{name:p.name,type:'SERVER_JS',source:old},other,{name:'appsscript',type:'JSON',source:'{}'}];
  let versionNumber=1, live=structuredClone(files), writes=0;
  global.fetch = async (url,{method,body,headers})=>{
    if (url.includes('raw.githubusercontent.com')) {
      assert.equal(headers,undefined);
      return new Response(source);
    }
    const path = new URL(url).pathname.split('/test')[1];
    if(method!=='GET') writes++;
    if (path==='/content') {
      if(method==='PUT') files=JSON.parse(body).files;
      return Response.json({files:url.includes('?') ? live : files});
    }
    if(path==='/versions') {
      live=structuredClone(files);
      return Response.json({versionNumber:2});
    }
    assert.equal(path,'/deployments/'+p.deployment);
    if(method==='PUT') versionNumber=JSON.parse(body).deploymentConfig.versionNumber;
    return Response.json({deploymentConfig:{scriptId:p.id,versionNumber}});
  };
  const job = await inspect(p,'test');
  assert.equal(writes,0);
  files[0].source+='// private';
  await assert.rejects(job,/vừa thay đổi/);
  await assert.rejects(inspect(p,'test'),/mã riêng/);
  files[0].source=old;
  await (await inspect(p,'test'))();
  assert.equal(files[0].source,source);
  assert.deepEqual(files[1],other);
  assert.equal(versionNumber,2);
  await (await inspect(p,'test'))();
  assert.equal(writes,3);
  assert.ok(readdirSync(join(home,'.pqq-dong-bo')).some(n=>n.startsWith(p.repo)&&n.endsWith('.backup.json')));
}
