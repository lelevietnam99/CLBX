const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const rows = { innerHTML: '', insertAdjacentHTML(_, html) { this.innerHTML += html; } };
const moreRows = { isConnected: true };
const elements = { rows, moreRows, count: {} };
class Observer {
    constructor(cb) { this.show = () => cb([{ isIntersecting: true }], this); }
    observe() {}
    disconnect() { this.stopped = true; }
}
const context = {
    window: { IntersectionObserver: Observer }, IntersectionObserver: Observer,
    document: { getElementById: id => elements[id], addEventListener() {} },
    location: { search: '' }, URLSearchParams
};
vm.runInNewContext(fs.readFileSync(__dirname + '/../clb-common.js', 'utf8'), context);
const list = Array.from({ length: 81 }, (_, i) => i + 1);
const draw = (items, previous) => context.window.CLB.renderList(items, list.length,
    (value, index) => index + '=' + value + ';', 'empty', '', previous);
draw(list);
assert.match(rows.innerHTML, /24=25;$/);
const observer = moreRows.observer;
observer.show();
assert.match(rows.innerHTML, /49=50;$/);
draw(list, 50);
assert.match(rows.innerHTML, /49=50;$/);
assert.ok(observer.stopped);
draw([81]);
observer.show();
assert.equal(rows.innerHTML, '0=81;');
assert.ok(moreRows.hidden);
draw([]);
assert.equal(rows.innerHTML, 'empty');
context.window.IntersectionObserver = undefined;
draw(list);
while (!moreRows.hidden) moreRows.onclick();
assert.equal(rows.innerHTML, list.map((n,i) => i + '=' + n + ';').join(''));
console.log('Danh sách CLB: OK');
