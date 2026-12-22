// Kho văn bằng trong trang quản lý CLB.
function setupCertificates(api) {
    const el = id => document.getElementById(id);
    const form = el('certForm'), list = el('certList'), status = el('certStatus');
    const date = el('certDate'), exam = el('certExam'), label = el('certName'), url = el('certUrl'), search = el('certSearch');
    let items = [], pending = false, session = 0;
    const formatDate = value => value.split('-').reverse().join('/');

    function render() {
        const groups = new Map();
        const q = search.value.trim().toLowerCase();
        items.sort((a, b) => b.date.localeCompare(a.date) || a.exam.localeCompare(b.exam, 'vi') || a.name.localeCompare(b.name, 'vi'));
        items.forEach((item, index) => {
            const title = formatDate(item.date) + ' · ' + item.exam;
            if (!(title + ' ' + item.name).toLowerCase().includes(q)) return;
            if (!groups.has(title)) groups.set(title, []);
            groups.get(title).push(index);
        });
        list.innerHTML = Array.from(groups, ([title, indices], i) => `
            <details ${q || !i ? 'open' : ''}>
                <summary>${CLB.esc(title)} (${indices.length} liên kết)</summary>
                <div class="cert-row"><button class="btn btn-sm" data-add="${indices[0]}">+ Thêm vào đợt này</button></div>
                ${indices.map(n => `<div class="cert-row">
                    <span>${CLB.esc(items[n].name)}</span>
                    <a class="btn btn-sm" href="${CLB.esc(items[n].url)}" target="_blank" rel="noopener noreferrer">Mở Drive ↗</a>
                    <button class="btn btn-sm btn-danger" data-trash="${n}">Gỡ</button>
                </div>`).join('')}
            </details>`).join('') || (q ? 'Không tìm thấy văn bằng.' : 'Chưa có văn bằng. Hãy lưu tệp đầu tiên để tạo đợt thi.');
    }

    async function run(task) {
        if (pending) return;
        const current = session;
        pending = list.inert = el('certFields').disabled = true;
        const request = async body => {
            if (current !== session) throw new Error();
            const result = await api(body);
            if (current !== session) throw new Error();
            return result;
        };
        try { await task(request); }
        catch (e) {
            if (current === session) status.textContent = e.message;
        } finally {
            if (current === session) pending = list.inert = el('certFields').disabled = false;
        }
    }

    search.oninput = render;
    form.onsubmit = event => {
        event.preventDefault();
        if (!exam.value.trim() || !label.value.trim()) {
            status.textContent = 'Vui lòng nhập tên đợt thi và tên tài liệu.';
            return;
        }
        run(async request => {
            status.textContent = 'Đang lưu liên kết…';
            const result = await request({
                action: 'certAdd', date: date.value, exam: exam.value,
                name: label.value.trim(), url: url.value.trim()
            });
            items.push(result.item);
            label.value = url.value = search.value = '';
            render();
            status.textContent = 'Đã lưu liên kết. Bạn có thể thêm tài liệu khác vào cùng đợt.';
        });
    };

    list.onclick = event => {
        const button = event.target.closest('button');
        if (!button || pending) return;
        const { add, trash } = button.dataset;
        const item = items[add ?? trash];
        if (add !== undefined) {
            date.value = item.date;
            exam.value = item.exam;
            label.focus();
            return;
        }
        if (!confirm(`Gỡ liên kết “${item.name}” khỏi đợt ${item.exam} (${formatDate(item.date)})? Tài liệu gốc trên Drive vẫn được giữ nguyên.`)) return;
        run(async request => {
            status.textContent = 'Đang gỡ liên kết…';
            await request({ action: 'certRemove', linkId: item.id });
            items = items.filter(x => x !== item);
            render();
            status.textContent = 'Đã gỡ liên kết khỏi kho.';
        });
    };

    return {
        open() {
            CLB.openModal('certModal');
            if (pending) return;
            form.reset();
            search.value = list.innerHTML = '';
            items = [];
            status.textContent = 'Đang tải kho văn bằng…';
            run(async request => {
                items = (await request({ action: 'certList' })).items;
                status.textContent = '';
                render();
            });
        },
        clear() {
            session++;
            pending = list.inert = el('certFields').disabled = false;
            if (el('certModal').classList.contains('open')) CLB.closeModal('certModal');
            form.reset();
            items = [];
            status.textContent = search.value = list.innerHTML = '';
        }
    };
}
