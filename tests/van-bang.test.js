// node tests/van-bang.test.js — Google Sheets giả, không cần quyền Google.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const rows = [];
let seq = 0;
const sheet = {
    getDataRange: () => ({getValues: () => rows.slice()}),
    appendRow: row => rows.push(row),
    deleteRow: index => rows.splice(index - 1, 1),
    hideSheet() {}
};
const ctx = {
    Utilities: {getUuid: () => String(++seq)},
    SpreadsheetApp: {flush() {}}
};
vm.runInNewContext(fs.readFileSync(__dirname + '/../apps-script/clb-api/Code.gs', 'utf8'), ctx);
ctx.open_ = () => ({getSheetByName: () => rows.length ? sheet : null, insertSheet: () => sheet});
ctx.withLock_ = fn => fn();
ctx.requireClub_ = token => {
    if (!token) throw new ctx.AppError('AUTH', 'AUTH');
    return {id: Number(token)};
};
const call = (token, action, fields) => ctx.certificates_({token, action, ...fields});
const entry = {date:'2026-05-01', exam:'Đợt 1', name:'=An', url:'https://drive.google.com/file/d/abc/view?usp=sharing'};
assert.throws(() => call('', 'certList'), {code:'AUTH'});
assert.equal(call('1', 'certList').items.length, 0);
for (const patch of [{date:'2026-02-30'}, {exam:' '}, {name:''}, {url:'javascript:void(0)'},
    {url:'https://drive.google.com.example.com/file/d/a'}, {url:'https://drive.google.com/drive/my-drive'}]) {
    assert.throws(() => call('1', 'certAdd', {...entry, ...patch}), {code:'INVALID'});
}
const linkId = call('1', 'certAdd', entry).item.id;
assert.throws(() => call('1', 'certAdd', entry), {code:'INVALID'});
const folder = {...entry, url:'https://drive.google.com/drive/u/0/folders/abc-xyz?usp=drive_link'};
call('1', 'certAdd', folder);
assert.equal(call('2', 'certList').items.length, 0);
call('2', 'certAdd', folder);
assert.throws(() => call('2', 'certRemove', {linkId, clubId:1}), {code:'MISSING'});
assert.equal(call('1', 'certList').items[0].url, entry.url);
assert.equal(call('1', 'certList').items[0].name, '=An');
call('1', 'certRemove', {linkId});
assert.equal(call('1', 'certList').items.length, 1);
assert.equal(call('2', 'certList').items.length, 1);
console.log('OK');
