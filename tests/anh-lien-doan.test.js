// node tests/anh-lien-doan.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const api = {};
vm.runInNewContext(fs.readFileSync(__dirname + '/../apps-script/clb-api/Code.gs','utf8'), api);
const headers = ['STT', 'Họ và tên', 'Cấp đai liên đoàn', 'LINK ẢNH ĐẠI DIỆN', ''];
let max = headers.length;
const sheet = {
    getLastColumn: () => headers.length, getLastRow: () => 1, getMaxColumns: () => max,
    insertColumnsAfter: (at, count) => {assert.equal(at,max); max += count;},
    getRange: (row,col,n,w) => ({
        getValues: () => [headers.slice(col-1,col-1+w)],
        setValues: ([values]) => {assert.equal(col,headers.length+1); headers.push(...values);}
    })
};
let meta = api.ensureAdminColumns_(sheet,api.readMeta_(sheet));
assert.equal(meta.byRole.belt_ld.type,'select');
assert.equal(meta.byRole.photo.col,4);
assert.equal(meta.idField.col,6);
const field = meta.byRole.federationPhoto;
assert.equal(field.col,7);
assert.equal(field.type,'url');
api.ensureAdminColumns_(sheet,meta);
assert.equal(headers.length,7);
const id='abcde1234567890_abcde';
const link='https://drive.google.com/file/d/'+id+'/view?usp=sharing&resourcekey=x-y';
assert.equal(api.coerce_(field,link),link);
assert.equal(api.coerce_(field,''),'');
assert.equal(api.federationPhotoSrc_(link,160),'https://drive.google.com/thumbnail?id='+id+'&sz=w160&resourcekey=x-y');
for (const bad of ['https://drive.google.com/drive/folders/'+id, 'https://example.org/file/d/'+id, '=IMPORTDATA("x")']) {
    assert.throws(()=>api.coerce_(field,bad), {code:'INVALID'});
}
