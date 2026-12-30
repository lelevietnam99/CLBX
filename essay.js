/* Liên kết công khai dùng chung cho hồ sơ CLB và bảng tổng. */
(() => {
    const field = 'Link bài Tiểu luận';
    function link(values, className = 'link-pill') {
        const raw = String(values?.[field] || '').trim();
        if (!raw) return null;
        let url;
        try { url = new URL(raw); } catch { return null; }
        if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
        const drive = url.hostname === 'drive.google.com' && (
            /^\/file\/(?:u\/\d+\/)?d\/[\w-]+(?:\/|$)/.test(url.pathname) ||
            (/^\/(open|uc)$/.test(url.pathname) && /^[\w-]+$/.test(url.searchParams.get('id') || ''))
        );
        const docs = url.hostname === 'docs.google.com' &&
            /^\/(document|presentation|spreadsheets|drawings)\/(?:u\/\d+\/)?d\/[\w-]+(?:\/|$)/.test(url.pathname);
        if (!drive && !docs) return null;
        const title = String(values['Tên bài Tiểu luận'] || '').trim();
        const a = document.createElement('a');
        a.className = className;
        a.href = url.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = 'Xem tiểu luận' + (title ? ' · ' + title : '') + ' ↗';
        a.style.cssText = 'display:inline-block;max-width:100%;white-space:normal;overflow-wrap:anywhere;background:#126253;color:white;padding:8px 12px;margin:6px 0;border-radius:8px;text-decoration:none;font-weight:600';
        return a;
    }
    window.PQQEssay = { field, link };
})();
