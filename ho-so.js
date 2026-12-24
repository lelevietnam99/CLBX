// Bảng thành tích và chứng nhận, dùng chung cho quản lý và người xem.
(function () {
    'use strict';
    const esc = CLB.esc;
    const medals = { 'Vàng': '🥇', 'Bạc': '🥈', 'Đồng': '🥉', 'Khác': '🏅' };
    const kinds = { award: 'Thành tích', certificate: 'Chứng nhận' };
    const dateText = date => date ? date.split('-').reverse().join('/') : '';
    const profileUrl = (clubId, key) => new URL('clb.html?id=' + clubId + '&profile=' + key, location.href).href;

    // Mỗi lần mở là một phiên riêng để phản hồi chậm không điền nhầm hồ sơ.
    CLB.profile = function (root, clubId, row, api) {
        const admin = Boolean(api);
        let items = [], key = row.profileKey, kind = 'award', pending = false;
        const panel = document.createElement('section');
        panel.className = 'student-profile';
        root.replaceChildren(panel);

        function render() {
            const list = items.filter(i => i.kind === kind);
            const award = kind === 'award';
            const count = k => items.filter(i => i.kind === k).length;
            const tabs = Object.keys(kinds).map(k => `<button type="button" data-kind="${k}" aria-pressed="${k === kind}">${kinds[k]} · ${count(k)}</button>`).join('');
            const totals = Object.keys(medals).filter(m => list.some(i => i.medal === m))
                .map(m => `<span>${medals[m]} ${list.filter(i => i.medal === m).length} ${m}</span>`).join('');
            panel.innerHTML = `<div class="profile-tabs">${tabs}</div>
                <div class="profile-tools">
                    <div class="medal-totals">${award ? totals : ''}</div>
                    ${admin ? `<button class="btn btn-primary btn-sm" data-add>+ Thêm ${kinds[kind].toLowerCase()}</button>` : ''}
                </div>
                <div class="profile-editor"></div>
                <div role="status" class="profile-status"></div>
                <div class="profile-list">${list.length ? (award ? awardTable(list) : list.map(certificateCard).join('')) : `<p class="profile-empty">Chưa có ${kinds[kind].toLowerCase()}${admin ? '' : ' công khai'}.</p>`}</div>
                <div class="profile-actions">
                    <button class="btn btn-sm" type="button" data-copy>Sao chép link hồ sơ</button>
                    ${admin ? `<a class="profile-share" href="${esc(profileUrl(clubId,key))}" target="_blank" rel="noopener">Mở hồ sơ công khai ↗</a>` : ''}
                </div>`;
        }

        function controls(item) {
            return admin ? `<div class="profile-controls">
                <span>${item.published ? 'Công khai' : 'Chỉ quản lý'}</span>
                <button type="button" class="btn btn-sm profile-edit" data-edit="${esc(item.id)}" aria-label="Chỉnh sửa – ${esc(item.title)}">Chỉnh sửa</button>
                <button type="button" class="btn btn-sm" data-remove="${esc(item.id)}">Gỡ</button></div>` : '';
        }

        function awardTable(list) {
            const rows = list.map(item => {
                const date = dateText(item.date);
                const link = CLB.isHttp(item.url)
                    ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="Xem bài thi – ${esc(item.title)}">Xem</a>` : '—';
                return `<tr>
                    <td class="award-date">${esc(date) || '—'}</td>
                    <th scope="row">${esc(item.title)}
                        <div class="award-meta">${[date, item.event].filter(Boolean).map(esc).join(' · ')}</div>
                        ${controls(item)}</th>
                    <td class="award-event">${esc(item.event) || '—'}</td>
                    <td><span class="award-medal" data-medal="${esc(item.medal)}"><span aria-hidden="true">${medals[item.medal]}</span> ${esc(item.medal)}</span></td>
                    <td>${link}</td></tr>`;
            }).join('');
            return `<table class="award-table" aria-label="Bảng thành tích">
                <thead><tr><th scope="col" class="award-date">Ngày thi</th>
                    <th scope="col">Kỳ thi / Giải đấu</th>
                    <th scope="col" class="award-event">Nội dung</th>
                    <th scope="col" class="award-result">Huy chương</th>
                    <th scope="col" class="award-link">Bài thi</th></tr></thead>
                <tbody>${rows}</tbody></table>`;
        }

        function certificateCard(item) {
            const link = CLB.isHttp(item.url) ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Mở Drive ↗</a>` : '';
            return `<article class="profile-item">
                <div class="profile-icon">📜</div>
                <div class="profile-text"><strong>${esc(item.title)}</strong>
                    ${item.date ? `<div class="sub">${esc(dateText(item.date))}</div>` : ''}${link}
                    ${controls(item)}
                </div></article>`;
        }

        function editor(item = {}) {
            const award = kind === 'award';
            const box = panel.querySelector('.profile-editor');
            box.innerHTML = `<form class="form-grid">
                ${item.id ? `<h4 class="full">Chỉnh sửa ${kinds[kind].toLowerCase()}</h4>` : ''}
                <label class="full">${award ? 'Tên kỳ thi / giải đấu' : 'Tên chứng nhận hoặc thư mục'} *
                    <input class="input" name="title" required maxlength="180" value="${esc(item.title)}"></label>
                ${award ? `<label>Huy chương *
                    <select class="input" name="medal" required><option value="">Chọn huy chương</option>
                    ${Object.keys(medals).map(m => `<option value="${m}" ${m === item.medal ? 'selected' : ''}>${medals[m]} ${m}</option>`).join('')}</select></label>` : ''}
                <label>${award ? 'Ngày thi' : 'Ngày cấp'}<input class="input" type="date" name="date" value="${esc(item.date)}"></label>
                ${award ? `<label class="full">Nội dung thi / hạng cân<input class="input" name="event" maxlength="150" value="${esc(item.event)}" placeholder="Ví dụ: Đối kháng 55 kg"></label>` : ''}
                <label class="full">${award ? 'Link bài thi' : 'Link tệp hoặc thư mục Google Drive *'}
                    <input class="input" type="url" name="url" maxlength="2048" placeholder="https://…" value="${esc(item.url)}" ${award ? '' : 'required'}></label>
                <div class="full"><label class="check-line"><input type="checkbox" name="published" ${item.published ? 'checked' : ''}> Hiện mục này trên hồ sơ công khai</label>
                <p class="hint">Khi bật, mọi người có thể thấy cả liên kết. Chỉ công bố khi có sự đồng ý. Quyền xem tệp vẫn do chủ Drive quản lý.</p></div>
                <div class="full profile-actions"><button type="submit" class="btn btn-primary">${item.id ? 'Lưu thay đổi' : 'Lưu ' + kinds[kind].toLowerCase()}</button>
                    <button type="button" data-cancel class="btn">Hủy</button></div>
            </form>`;
            const form = box.querySelector('form');
            form.elements.title.focus();
            panel.querySelector('.profile-status').textContent = '';
            panel.querySelector('.profile-list').hidden = true;
            panel.querySelector('.profile-tools').hidden = true;
            panel.querySelector('.profile-tabs').inert = true;
            form.onsubmit = e => {
                e.preventDefault();
                const values = Object.fromEntries(new FormData(form));
                values.published = form.elements.published.checked;
                values.kind = kind;
                request({ action: 'profileSave', itemId: item.id, version: item.version, item: values });
            };
        }

        async function request(body) {
            if (pending) return;
            pending = panel.inert = true;
            const loading = !body;
            if (loading) panel.innerHTML = '<div class="skeleton"></div><div class="profile-status" role="status"></div>';
            const status = panel.querySelector('.profile-status');
            status.textContent = loading ? 'Đang tải hồ sơ…' : 'Đang lưu…';
            try {
                const result = admin ? await api({ rowId: row.id, action: 'profileList', ...body })
                    : await CLB.get({ action: 'profile', id: clubId, key });
                if (!panel.isConnected) return;
                key = result.profileKey || key;
                items = result.items.slice().reverse().sort((a,b) => b.date.localeCompare(a.date));
                if (loading && !items.some(i => i.kind === 'award') && items.length) kind = 'certificate';
                render();
                if (!loading) CLB.toast(body.action === 'profileRemove' ? 'Đã gỡ khỏi hồ sơ.' : 'Đã lưu hồ sơ.', 'ok');
            } catch (error) {
                if (!panel.isConnected) return;
                if (loading) panel.querySelector('.skeleton').remove();
                status.textContent = error.message;
                if (loading || error.code === 'CONFLICT') status.insertAdjacentHTML('beforeend', ' <button class="btn btn-sm" data-retry>Tải lại</button>');
            } finally {
                pending = panel.inert = false;
            }
        }

        panel.onclick = e => {
            const button = e.target.closest('button');
            if (!button || pending) return;
            const d = button.dataset;
            if ('copy' in d) {
                const link = profileUrl(clubId, key);
                const manual = () => window.prompt('Sao chép liên kết hồ sơ công khai', link);
                if (!navigator.clipboard) return manual();
                return navigator.clipboard.writeText(link).then(() => CLB.toast('Đã sao chép link hồ sơ công khai.', 'ok'), manual);
            }
            if ('retry' in d) return request();
            if (d.kind) { kind = d.kind; return render(); }
            if (!admin) return;
            if ('cancel' in d) return render();
            if ('add' in d) return editor();
            const item = items.find(i => i.id === (d.edit || d.remove));
            if (!item) return;
            if (d.edit) return editor(item);
            if (d.remove && confirm('Gỡ “' + item.title + '” khỏi hồ sơ? Tệp gốc vẫn được giữ nguyên.'))
                request({ action: 'profileRemove', itemId: item.id, version: item.version });
        };
        request();
    };
})();
