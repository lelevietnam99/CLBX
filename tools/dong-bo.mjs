// Node.js 22+. Chạy trên máy cá nhân. Không gửi thông tin đăng nhập đến GitHub.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';

export const projects = [
  { repo: 'TONGHOPX', title: 'DỰ ÁN X', name: 'TONGHOPX', file: 'apps-script/Code.gs',
    deployment: 'AKfycbwT0DfC3hZPnuuadyHNQQ1OUyiJYtldh2uUOAG-lnwHAm6BinyCgksoXtBDngMsZOrzMA',
    base: '42298ae92fd4a329ab3c6500b6eb394f6ab4b56e8a43f1ddd53aa5c1648fa660' },
  { repo: 'CLBX', title: 'API CLB', name: 'Mã', file: 'apps-script/clb-api/Code.gs',
    deployment: 'AKfycbwEvQOyxUT1h1O4LcYwvwvSPJyipXVuSqB9RVAjScSz3iu6hiQLRHacfy0GJ7v2fYE90A',
    base: 'd0e54cdac1fb74412a35da0a89452ea943e3e0c9e4cd3af879b6f17e90e68b74' }
];
const dir = join(homedir(), '.pqq-dong-bo');
const auth = join(dir, '.clasprc.json');
const save = (path, data, flag = 'w') => writeFileSync(path, JSON.stringify(data), {mode: 0o600, flag});
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const hash = text => createHash('sha256').update(text.replace(/\r\n/g, '\n').trim()).digest('hex');
const check = (ok, message) => { if (!ok) throw new Error(message); };

async function request(url, options = {}) {
  const r = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(60000) });
  check(r.ok, new URL(url).hostname + ' HTTP ' + r.status + ' — kiểm tra quyền và ID dự án.');
  return r;
}

async function login() {
  if (!existsSync(auth) || process.argv.includes('--login')) {
    const scopes = ['script.projects','script.deployments','script.webapp.deploy','userinfo.email','userinfo.profile'];
    save(join(dir, 'appsscript.json'), {timeZone:'Asia/Ho_Chi_Minh', oauthScopes:scopes.map(s=>'https://www.googleapis.com/auth/'+s)});
    save(join(dir, '.clasp.json'), {scriptId:projects[0].id, rootDir:'.'});
    const cmd = 'npx --yes @google/clasp@3.4.1 --auth .clasprc.json login --use-project-scopes';
    const result = spawnSync(cmd, {cwd:dir, shell:true, stdio:'inherit'});
    check(result.status === 0, 'Không hoàn tất đăng nhập clasp.');
  }
  const {client_id, client_secret, refresh_token} = read(auth).tokens.default;
  check(client_id && client_secret && refresh_token, 'Chạy lại với --login để cấp quyền.');
  const body = new URLSearchParams({client_id, client_secret, refresh_token, grant_type:'refresh_token'});
  const response = await request('https://oauth2.googleapis.com/token', {method:'POST', body});
  const {access_token} = await response.json();
  check(access_token, 'Google chưa cấp quyền.');
  return access_token;
}

const clean = files => files.map(({name,type,source}) => ({name,type,source:source ?? ''}));
const fingerprint = files => JSON.stringify(clean(files).map(f => [f.name,f.type,hash(f.source)]).sort());
export function merge(files, p, source, expected) {
  const result = clean(files);
  const targets = result.filter(f=>f.name.normalize() === p.name && f.type === 'SERVER_JS');
  check(targets.length === 1 && result.some(f=>f.name==='appsscript' && f.type==='JSON'), 'Không đúng cấu trúc dự án ' + p.repo);
  const target = targets[0];
  check(hash(target.source) === expected || hash(target.source) === hash(source),
    p.repo + ' có mã riêng trên Google. Dừng để đối chiếu, không ghi đè.');
  target.source = source;
  return result;
}

export async function inspect(p, token) {
  const api = async (path, method='GET', data) => {
    const r = await request('https://script.googleapis.com/v1/projects/'+p.id+path, {
      method, headers:{Authorization:'Bearer '+token, 'Content-Type':'application/json'}, body:JSON.stringify(data)
    });
    return r.json();
  };
  const route = '/deployments/'+p.deployment;
  const config = (await api(route)).deploymentConfig;
  check(config?.versionNumber && config.scriptId === p.id, 'Sai bản triển khai ' + p.repo);
  const files = (await api('/content')).files;
  const live = (await api('/content?versionNumber='+config.versionNumber)).files;
  const state = join(dir,p.repo+'-'+p.id+'.json');
  const expected = existsSync(state) ? read(state).hash : p.base;
  const source = await (await request('https://raw.githubusercontent.com/lelevietnam99/'+p.repo+'/main/'+p.file)).text();
  check(source.includes(p.repo==='CLBX' ? 'function certificates_(' : 'function collectDashboard_('), 'Sai mã nguồn '+p.repo);
  const next = merge(files,p,source,expected);
  const change = fingerprint(files)!==fingerprint(next);
  const publish = fingerprint(live)!==fingerprint(next);
  check(fingerprint(files)===fingerprint(live) || !change, 'Có bản nháp trên Google ở '+p.repo);
  check(fingerprint(merge(live,p,source,expected))===fingerprint(next), 'Có thay đổi chưa triển khai ở tệp khác.');
  console.log(p.title, p.name+'.gs', 'v'+config.versionNumber, publish ? '→ cập nhật' : 'đã đồng bộ');
  return async () => {
    if (publish) {
      check(fingerprint((await api('/content')).files)===fingerprint(files) &&
        (await api(route)).deploymentConfig.versionNumber===config.versionNumber, 'Dự án vừa thay đổi. Hãy chạy lại.');
      save(join(dir,p.repo+'-'+Date.now()+'.backup.json'),{config,files},'wx');
      if (change) await api('/content','PUT',{files:next});
      check(fingerprint((await api('/content')).files)===fingerprint(next), 'Kiểm tra sau khi lưu không khớp.');
      const {versionNumber} = await api('/versions','POST',{description:'GitHub '+p.repo+' '+hash(source).slice(0,12)});
      check(versionNumber && fingerprint((await api('/content?versionNumber='+versionNumber)).files)===fingerprint(next), 'Sai nội dung phiên bản mới.');
      check((await api(route)).deploymentConfig.versionNumber===config.versionNumber, 'Bản triển khai vừa thay đổi.');
      await api(route,'PUT',{deploymentConfig:{...config,versionNumber}});
      check((await api(route)).deploymentConfig.versionNumber===versionNumber,'Chưa xác nhận được triển khai.');
      console.log(p.title, 'đã triển khai v'+versionNumber);
    }
    save(state,{hash:hash(source)});
  };
}

async function main() {
  mkdirSync(dir,{recursive:true,mode:0o700});
  const input = createInterface({input:process.stdin, output:process.stdout});
  try {
    const ids = join(dir,'projects.json');
    const stored = existsSync(ids) ? read(ids) : {};
    for (const p of projects) {
      const value = stored[p.repo] || (await input.question('Dán link '+p.title+' rồi nhấn Enter: ')).trim();
      p.id = value.match(/\/projects\/([\w-]+)\/edit/)?.[1] || value;
      check(/^[\w-]{30,150}$/.test(p.id), 'Sai liên kết dự án.');
    }
    const token = await login();
    const jobs = [];
    for (const p of projects) jobs.push(await inspect(p,token));
    save(ids,Object.fromEntries(projects.map(p=>[p.repo,p.id])));
    if (process.argv.includes('--check')) return;
    if ((await input.question('Đồng bộ và triển khai mã từ main? Gõ CAP NHAT để xác nhận: ')).trim() !== 'CAP NHAT') return;
    for (const job of jobs) await job();
  } finally { input.close(); }
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  main().catch(e=>{console.error('Đã dừng.',e.message);process.exitCode=1;});
}
