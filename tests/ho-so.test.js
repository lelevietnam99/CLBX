const assert = require('node:assert/strict');
const {createHash, randomUUID} = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');
const records = [];
const sheet = {
    getLastRow: () => records.length,
    appendRow: row => records.push(row),
    deleteRow: n => records.splice(n - 1, 1),
    hideSheet() {},
    getRange(row, col, n, width) {
        return {
            getValues: () => records.slice(row-1,row-1+n).map(r => r.slice(col-1,col-1+width)),
            setValue: v => { records[row-1][col-1] = v; },
            createTextFinder: key => ({
                matchEntireCell: () => ({
                    findAll: () => records.flatMap((r,i) => r[0]===key ? [{getRow:()=>i+1}] : [])
                })
            })
        };
    }
};
const ctx = {
    Utilities: {getUuid: randomUUID, DigestAlgorithm:{}, Charset:{},
        computeDigest: (_,text)=>Array.from(new Int8Array(createHash('sha256').update(text).digest()))},
    SpreadsheetApp: {flush() {}}
};
vm.runInNewContext(fs.readFileSync(__dirname+'/../apps-script/clb-api/Code.gs','utf8'),ctx);
ctx.open_ = () => ({getSheetByName: () => records.length ? sheet : null, insertSheet: () => sheet});
ctx.withLock_ = fn=>fn();
ctx.requireClub_ = token=>{
    if (!token) throw new ctx.AppError('AUTH','AUTH');
    return {id:Number(token)};
};
const students = [{id:'r1',name:'An'},{id:'r2',name:'An'}];
ctx.loadAdmin_ = ()=>({rows:students});
ctx.viewClub_ = club=>({rows:students.map(s=>({profileKey:ctx.profileKey_(club,s.id)}))});
const call = (action,params={})=>ctx.adminProfile_({action,token:'1',rowId:'r1',...params});
const award = {kind:'award',title:'Giải A',date:'2026-05-10',event:'Quyền',medal:'Vàng',url:'https://youtu.be/abc',published:true};
const certificate = {kind:'certificate',title:'Chứng chỉ',url:'https://drive.google.com/drive/folders/abc'};
assert.throws(()=>call('profileList',{token:''}),{code:'AUTH'});
assert.throws(()=>call('profileList',{rowId:'missing'}),{code:'NOT_FOUND'});
for (const item of [{...award,date:'2025-02-29'},{...award,url:'javascript:void(0)'},{...award,medal:'abc'},{...certificate,url:'https://example.org/'}]) {
    assert.throws(()=>call('profileSave',{item}),{code:'INVALID'});
}
assert.equal(records.length,0);
const {profileKey,items:[first]}=call('profileSave',{item:award});
const second=call('profileSave',{item:certificate}).items[1];
assert.equal(call('profileList').items.length,2);
assert.equal(call('profileList',{rowId:'r2'}).items.length,0);
assert.equal(call('profileList',{token:'2'}).items.length,0);
const view=()=>ctx.publicProfile_(1,profileKey).items;
assert.equal(view().length,1);
assert.equal(view()[0].medal,'Vàng');
assert.equal(view()[0].version,undefined);
assert.throws(()=>ctx.publicProfile_(2,profileKey),{code:'NOT_FOUND'});
const edit={itemId:first.id,version:first.version,item:{...award,medal:'Bạc'}};
assert.throws(()=>call('profileRemove',{...edit,rowId:'r2'}),{code:'CONFLICT'});
assert.throws(()=>call('profileSave',{...edit,token:'2'}),{code:'CONFLICT'});
call('profileSave',edit);
assert.equal(view()[0].medal,'Bạc');
assert.throws(()=>call('profileRemove',edit),{code:'CONFLICT'});
const corrected={...certificate,title:'Chứng nhận đã sửa',url:'https://drive.google.com/drive/folders/xyz'};
const saved=call('profileSave',{itemId:second.id,version:second.version,item:corrected}).items;
assert.equal(saved.length,2);
const updated=saved.find(i=>i.id===second.id);
assert.equal(updated.title,corrected.title);
assert.equal(updated.url,corrected.url);
assert.equal(view().length,1);
call('profileRemove',{itemId:second.id,version:updated.version});
assert.equal(call('profileList').items.length,1);
students.shift();
assert.throws(view,{code:'NOT_FOUND'});
console.log('Hồ sơ: OK');
