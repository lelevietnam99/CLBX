/* Phần dùng chung cho clb.html, clb-admin.html, quantri-tong.html */
(function () {
    'use strict';
    const CLB = (window.CLB = {});

    // ---------- Tiện ích văn bản ----------
    CLB.esc = function (value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    };
    CLB.norm = s => String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
    CLB.isHttp = s => /^https?:\/\/[^\s]+$/i.test(String(s || ''));
    CLB.clubId = function () {
        const v = new URLSearchParams(location.search).get('id');
        return /^\d+$/.test(v || '') ? Number(v) : null;
    };
    CLB.pageUrl = (file, id) => new URL(file + (id != null ? '?id=' + id : ''), location.href).href;

    // Giữ toàn bộ kết quả để lọc, chỉ tạo thêm hàng khi cuộn gần cuối bảng.
    CLB.renderList = function (list, total, rowHtml, emptyHtml, hint = '', previousCount = 0) {
        const body = document.getElementById('rows'), count = document.getElementById('count');
        const more = document.getElementById('moreRows');
        const batch = 25;
        const initial = Math.max(batch, previousCount);
        if (more.observer) { more.observer.disconnect(); more.observer = null; }
        body.innerHTML = list.length ? '' : emptyHtml;
        let shown = 0;
        function append(size) {
            const end = Math.min(shown + size, list.length);
            let html = '';
            for (; shown < end; shown++) html += rowHtml(list[shown], shown);
            if (html) body.insertAdjacentHTML('beforeend', html);
            count.textContent = `Hiển thị ${shown} / ${total} võ sinh.` + hint;
            more.hidden = shown >= list.length;
            if (more.hidden && more.observer) more.observer.disconnect();
        }
        append(initial);
        more.onclick = () => append(batch);
        if (!more.hidden && window.IntersectionObserver) {
            more.observer = new IntersectionObserver(([entry], observer) => {
                if (entry.isIntersecting && more.isConnected && more.observer === observer) append(batch);
            }, { rootMargin: '500px' });
            more.observer.observe(more);
        }
    };

    // ---------- Gọi API (Google Apps Script) ----------
    CLB.apiConfigured = () => /^https:\/\/script\.google\.com\/.+\/exec/.test((window.CLB_API_URL || '').trim());

    async function request(url, options) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 90000);
        let res, text;
        try {
            res = await fetch(url, Object.assign({ signal: ctrl.signal }, options));
            text = await res.text();
        } catch (e) {
            throw Object.assign(new Error(e.name === 'AbortError' ? 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.' : 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.'), { code: 'NETWORK' });
        } finally { clearTimeout(timer); }
        let data;
        try { data = JSON.parse(text); } catch (e) {
            throw Object.assign(new Error('Máy chủ trả về dữ liệu không đọc được. Kiểm tra link API trong clb-config.js và quyền truy cập "Bất kỳ ai" của bản triển khai.'), { code: 'BADRESPONSE' });
        }
        if (!data.ok) throw Object.assign(new Error(data.error || 'Có lỗi xảy ra.'), { code: data.code || 'ERROR' });
        return data;
    }
    CLB.get = function (params) {
        if (!CLB.apiConfigured()) return Promise.reject(Object.assign(new Error('Chưa cấu hình link API. Hãy dán link /exec vào file clb-config.js.'), { code: 'CONFIG' }));
        return request(window.CLB_API_URL.trim() + '?' + new URLSearchParams(params).toString());
    };
    CLB.post = function (body) {
        if (!CLB.apiConfigured()) return Promise.reject(Object.assign(new Error('Chưa cấu hình link API. Hãy dán link /exec vào file clb-config.js.'), { code: 'CONFIG' }));
        // Không đặt Content-Type để trình duyệt gửi dạng text/plain (tránh bước kiểm tra CORS của Apps Script)
        return request(window.CLB_API_URL.trim(), { method: 'POST', body: JSON.stringify(body) });
    };

    // ---------- Hiện nhanh: bản lưu trên máy + data.json dựng sẵn ----------
    // Bản lưu của trang xem công khai (chỉ chứa dữ liệu đã công khai) để lần sau mở là có ngay.
    CLB.cache = {
        key: id => 'clb_view_v1_' + id,
        read(id) {
            try { const c = JSON.parse(localStorage.getItem(this.key(id))); return c && c.payload && Array.isArray(c.payload.rows) ? c : null; } catch (e) { return null; }
        },
        write(id, payload) { try { localStorage.setItem(this.key(id), JSON.stringify({ savedAt: Date.now(), payload })); } catch (e) {} }
    };

    // Tải data.json (không bao giờ ném lỗi; lỗi thì trả null). Dùng chung một lượt tải cho cả trang.
    let staticPromise = null;
    CLB.loadStatic = function () {
        const url = (window.CLB_DATA_URL || '').trim();
        if (!url) return Promise.resolve(null);
        if (!staticPromise) {
            staticPromise = fetch(url).then(r => (r.ok ? r.json() : null))
                .then(j => (j && Array.isArray(j.data) ? j : null)).catch(() => null);
        }
        return staticPromise;
    };

    // Các cột mà data.json có, đặt theo đúng "vai trò" như dữ liệu từ API để dùng chung giao diện.
    const STATIC_FIELDS = [
        { key: 'Họ và tên', role: 'name', type: 'text' }, { key: 'Pháp Danh', role: 'dharma', type: 'text' }, { key: 'Năm sinh', role: 'birth', type: 'date' },
        { key: 'Cấp đai hiện tại', role: 'belt', type: 'belt' }, { key: 'Tỷ lệ hoàn thành (%)', role: 'pct', type: 'progress' }, { key: 'Ngày cập nhật', role: 'updated', type: 'progress' },
        { key: 'Giới tính', role: 'gender', type: 'select' }, { key: 'Đăng ký thi thăng đai', role: 'register', type: 'checkbox' },
        { key: 'LINK ẢNH LIÊN ĐOÀN', role: 'federationPhoto', type: 'url' },
        { key: 'LINK ẢNH ĐẠI DIỆN', role: 'photo', type: 'url' }, { key: 'Link profile', role: 'link', type: 'url' }
    ];
    // Thông tin CLB (tên, khu vực) theo STT từ data.json; null nếu file chưa có trường clubId (bản cũ) hoặc CLB chưa có võ sinh.
    CLB.staticClub = function (json, id) {
        const s = json && json.data.find(x => x.clubId === id);
        return s ? { id, name: s.club, region: s.region } : null;
    };
    // Dựng dữ liệu "trang xem" từ data.json. partial = true vì chưa có danh sách bài đã/chưa hoàn thành.
    CLB.staticView = function (json, id) {
        const club = CLB.staticClub(json, id);
        if (!club) return null;
        const clean = (v, empty) => (v === empty ? '' : v);
        const rows = json.data.filter(x => x.clubId === id).map(x => ({
            profileKey: x.profileKey || '',
            pct: Number(x.pct) || 0,
            values: {
                'Họ và tên': x.name, 'Pháp Danh': x.dharma || '', 'Năm sinh': clean(x.birthYear, 'Trống'), 'Cấp đai hiện tại': clean(x.belt, 'Chưa cập nhật'),
                'Tỷ lệ hoàn thành (%)': Number(x.pct) || 0, 'Ngày cập nhật': x.updated || '', 'Giới tính': clean(x.gender, 'Chưa rõ'),
                'Đăng ký thi thăng đai': x.register === true, 'LINK ẢNH LIÊN ĐOÀN': x.federationPhoto || '', 'LINK ẢNH ĐẠI DIỆN': x.photo || '', 'Link profile': x.profile || ''
            }
        }));
        return { ok: true, club, fields: STATIC_FIELDS, rows, generatedAt: json.updatedAt, source: 'static', partial: true };
    };

    // ---------- Phiên đăng nhập (chỉ lưu trong tab trình duyệt) ----------
    CLB.session = {
        get(id) { try { const s = JSON.parse(sessionStorage.getItem('clb_token_' + id)); return s && s.exp > Date.now() ? s.token : null; } catch (e) { return null; } },
        set(id, token, exp) { try { sessionStorage.setItem('clb_token_' + id, JSON.stringify({ token, exp })); } catch (e) {} },
        clear(id) { try { sessionStorage.removeItem('clb_token_' + id); } catch (e) {} }
    };

    // ---------- Ảnh đại diện (khung chữ nhật dọc, hiển thị trọn ảnh) ----------
    // Chấp nhận link Drive (file/d/ID, open?id=, uc?id=, thumbnail?id=), chỉ ID, hoặc link ảnh https khác.
    CLB.photoSrc = function (value, width) {
        const t = String(value == null ? '' : value).trim();
        if (!t) return '';
        const m = t.match(/\/d\/([-\w]{20,})/) || t.match(/[?&]id=([-\w]{20,})/);
        if (m) return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(m[1]) + '&sz=w' + width;
        if (/^[-\w]{20,}$/.test(t)) return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(t) + '&sz=w' + width;
        if (/^https?:\/\/(?!drive\.google\.com\/drive\/)/i.test(t)) return t;
        return '';
    };
    CLB.initial = function (name) { const last = String(name || '?').trim().split(/\s+/).pop(); return (last.charAt(0) || '?').toUpperCase(); };
    CLB.avatar = function (name, link, width, extraClass) {
        const src = CLB.photoSrc(link, width), initial = CLB.esc(CLB.initial(name)), cls = 'avatar' + (extraClass ? ' ' + extraClass : '');
        if (!src) return `<span class="${cls} avatar-empty">${initial}</span>`;
        return `<img class="${cls}" src="${CLB.esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-initial="${initial}">`;
    };
    CLB.federationPhotoSrc = function (value, width) {
      var s = String(value || "").trim();
      var match = s.match(/^https:\/\/drive\.google\.com\/file\/(?:u\/\d+\/)?d\/([-\w]{20,})(?:\/(?:view|preview|edit)?)?(?:[?#][^\s]*)?$/i);
      if (!match && /^https:\/\/drive\.google\.com\/(?:open|uc|thumbnail)\?\S+$/i.test(s)) {
        match = s.match(/[?&]id=([-\w]{20,})(?:[&#]|$)/);
      }
      if (!match) return "";
      var key = s.match(/[?&]resourcekey=([-\w]+)(?:[&#]|$)/i);
      return "https://drive.google.com/thumbnail?id=" + match[1] + "&sz=w" + width + (key ? "&resourcekey=" + key[1] : "");
    };
    CLB.federationAvatar = function (link, width) {
        const src = CLB.federationPhotoSrc(link, width);
        if (!src) return '<span class="avatar photo-warning">Link không hợp lệ</span>';
        return `<img class="avatar federation" src="${CLB.esc(src)}" alt="Ảnh liên đoàn" referrerpolicy="no-referrer" loading="lazy">`;
    };
    CLB.portraits = function (name, link, federation, width) {
        const avatar = CLB.avatar(name, link, width);
        if (!federation) return avatar;
        return `<div class="photo-pair"><figure>${avatar}<figcaption>Đại diện</figcaption></figure>
            <figure>${CLB.federationAvatar(federation, width)}<figcaption>Liên đoàn</figcaption></figure></div>`;
    };
    // Ảnh lỗi (link sai, chưa chia sẻ công khai...) -> thay bằng chữ cái đầu của tên
    document.addEventListener('error', function (e) {
        const img = e.target;
        if (img && img.tagName === 'IMG' && img.classList.contains('avatar')) {
            const span = document.createElement('span');
            if (img.classList.contains('federation')) {
                span.className = 'avatar photo-warning';
                span.textContent = img.closest('#formFields') ? 'Không tải được ảnh. Kiểm tra link và quyền xem.' : 'Lỗi ảnh';
                img.replaceWith(span);
                return;
            }
            span.className = img.className + ' avatar-empty';
            span.textContent = img.dataset.initial || '?';
            img.replaceWith(span);
        }
    }, true);

    // ---------- Chương trình học + tiến độ ----------
    CLB.levels = () => Object.keys(window.CHUNG_TRINH_HOC || {});
    CLB.lessons = level => (window.CHUNG_TRINH_HOC || {})[level] || null;

    /**
     * Tách chuỗi "bài A, bài B, ..." thành danh sách. Một số tên bài có chứa dấu phẩy
     * (ví dụ "Ôn tập: Các bài quyền môn phái, Liên đoàn đã học") nên phải đối chiếu với chương trình học
     * thay vì tách mù quáng theo dấu phẩy. Trả về { known: [bài theo thứ tự chương trình], extra: [mục lạ] }.
     */
    CLB.splitLessons = function (text, lessons) {
        let rest = ', ' + String(text || '').trim() + ', ';
        const found = new Set();
        (lessons || []).slice().sort((a, b) => b.length - a.length).forEach(lesson => {
            const token = ', ' + lesson + ', ';
            while (rest.includes(token)) { rest = rest.replace(token, ', '); found.add(lesson); }
        });
        const extra = rest.split(', ').map(s => s.trim()).filter(Boolean);
        return { known: (lessons || []).filter(l => found.has(l)), extra };
    };

    CLB.pctClass = p => (p >= 100 ? 'pct-full' : p > 0 ? 'pct-mid' : 'pct-zero');
    CLB.progressBar = p => `<div class="progress ${CLB.pctClass(p)}" title="${p}%"><div class="progress-fill" style="width:${Math.max(0, Math.min(100, p))}%"></div><span class="progress-text">${p}%</span></div>`;

    // ---------- Truy xuất giá trị theo vai trò cột ----------
    CLB.fieldMap = function (fields) {
        const byRole = {}, byKey = {};
        fields.forEach(f => { byKey[f.key] = f; if (f.role && !byRole[f.role]) byRole[f.role] = f; });
        return { byRole, byKey, fields };
    };
    CLB.val = (map, row, role) => (map.byRole[role] ? row.values[map.byRole[role].key] : '');

    // ---------- Giao diện nhỏ ----------
    CLB.toast = function (message, type) {
        let box = document.getElementById('toastBox');
        if (!box) { box = document.createElement('div'); box.id = 'toastBox'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
        const el = document.createElement('div');
        el.className = 'toast ' + (type || 'info');
        el.textContent = message;
        box.appendChild(el);
        setTimeout(() => { el.classList.add('hide'); setTimeout(() => el.remove(), 300); }, type === 'error' ? 6000 : 3200);
    };

    const openModals = [];
    CLB.openModal = function (id) {
        const el = document.getElementById(id);
        el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
        openModals.push(id);
        const focusable = el.querySelector('[data-autofocus]');
        if (focusable) setTimeout(() => focusable.focus(), 30);
    };
    CLB.closeModal = function (id) {
        const el = document.getElementById(id);
        el.classList.remove('open'); el.setAttribute('aria-hidden', 'true');
        const i = openModals.lastIndexOf(id); if (i >= 0) openModals.splice(i, 1);
    };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && openModals.length) CLB.closeModal(openModals[openModals.length - 1]); });
    document.addEventListener('click', e => {
        if (e.target.classList && e.target.classList.contains('modal-overlay')) CLB.closeModal(e.target.id);
        const closer = e.target.closest && e.target.closest('[data-close]');
        if (closer) CLB.closeModal(closer.dataset.close);
    });

    // Chế độ nhúng (?embed=1): trang được Dashboard hiện trong khung bên phải thanh CLB.
    // Ẩn thanh trên cùng (Dashboard đã có) và báo cho Dashboard biết trang đã sẵn sàng.
    CLB.embedded = new URLSearchParams(location.search).get('embed') === '1';
    if (CLB.embedded) {
        document.documentElement.classList.add('embed');
        document.addEventListener('DOMContentLoaded', () => { try { parent.postMessage({ type: 'clb-ready', id: CLB.clubId() }, '*'); } catch (e) {} });
    }

    // Link "về Dashboard": trang Dashboard nằm ở repo khác nên dùng địa chỉ trong clb-config.js
    function fixDashboardLinks() {
        const u = (window.CLB_DASHBOARD_URL || '').trim();
        document.querySelectorAll('a[href="index.html"]').forEach(a => { if (u) a.href = u; else a.removeAttribute('href'); });
    }
    document.addEventListener('DOMContentLoaded', fixDashboardLinks);
    document.addEventListener('click', e => {         // các nút tạo sau khi trang tải xong (thông báo lỗi...)
        const a = e.target.closest && e.target.closest('a[href="index.html"]');
        if (!a || CLB.embedded) return;
        e.preventDefault();
        const u = (window.CLB_DASHBOARD_URL || '').trim();
        if (u) location.href = u;
    });

    CLB.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
    CLB.copy = async function (text) {
        try { await navigator.clipboard.writeText(text); return true; } catch (e) {
            const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
            let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} ta.remove(); return ok;
        }
    };
})();
