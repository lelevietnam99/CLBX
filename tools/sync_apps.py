"""Google Apps Script sync for GitHub Actions. Python standard library only."""
import base64
import json
import os
import re
import sys
import time
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

PROJECTS = {
    'TONGHOPX': ('TONGHOPX', 'apps-script/Code.gs', 'AKfycbwT0DfC3hZPnuuadyHNQQ1OUyiJYtldh2uUOAG-lnwHAm6BinyCgksoXtBDngMsZOrzMA'),
    'CLBX': ('Mã', 'apps-script/clb-api/Code.gs', 'AKfycbwEvQOyxUT1h1O4LcYwvwvSPJyipXVuSqB9RVAjScSz3iu6hiQLRHacfy0GJ7v2fYE90A')
}


class Stop(Exception):
    pass


def require(ok, message):
    if not ok:
        raise Stop(message)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def request(url, method='GET', data=None, token=None, raw=False):
    headers = {'Content-Type': 'application/json'}
    if isinstance(data, bytes):
        headers['Content-Type'] = 'application/x-www-form-urlencoded'
    elif data is not None:
        data = json.dumps(data).encode()
    if token:
        headers['Authorization'] = 'Bearer ' + token
    try:
        with build_opener(NoRedirect).open(Request(url, data, headers, method=method), timeout=45) as r:
            return r.read().decode() if raw else json.load(r)
    except HTTPError as e:
        # Only report fixed categories. Google errors may include private source or IDs.
        detail = e.read(16384).lower()
        category = next((msg for key, msg in (
            (b'invalid_grant', 'Cần xác thực lại OAuth'),
            (b'permission', 'Kiểm tra quyền'),
            (b'syntax', 'Lỗi cú pháp'),
            (b'version limit', 'Giới hạn phiên bản'),
            (b'manifest', 'Lỗi manifest'),
            (b'quota', 'Hạn mức'),
            (b'rate limit', 'Giới hạn tần suất'),
            (b'invalid argument', 'Tham số không hợp lệ'),
        ) if key in detail), 'Kiểm tra cấu hình')
        raise Stop(f'{urlsplit(url).hostname} HTTP {e.code}. {category}.') from None


def sources(repo, path):
    url = f'https://api.github.com/repos/lelevietnam99/{repo}/commits?sha=main&path={path}&per_page=2'
    commits = request(url)
    require(len(commits) == 2, 'Thiếu phiên bản để so sánh.')
    return [request(f'https://raw.githubusercontent.com/lelevietnam99/{repo}/{c["sha"]}/{path}', raw=True)
            for c in commits]


def clean(files):
    return [dict(name=f['name'], type=f['type'], source=f.get('source', '')) for f in files]


def normalize(s):
    return s.replace('\r\n', '\n').rstrip('\n')


def signature(files):
    return sorted((f['name'], f['type'], normalize(f['source'])) for f in clean(files))


def merge(files, name, new, old):
    result = clean(files)
    target = [f for f in result if f['name'] == name and f['type'] == 'SERVER_JS']
    require(len(target) == 1 and any(f['type'] == 'JSON' and f['name'] == 'appsscript' for f in result),
            'Không tìm thấy tệp hoặc manifest tương ứng.')
    require(normalize(target[0]['source']) in (normalize(new), normalize(old)),
            'Mã Google khác hai phiên bản gần nhất trên GitHub. Cần đối chiếu thủ công.')
    require(new.strip() and 'function doGet(' in new, 'Mã nguồn không hợp lệ.')
    target[0]['source'] = new
    return result


def plan(repo, script_id, token):
    name, path, deploy_id = PROJECTS[repo]
    require(re.fullmatch(r'[\w-]{30,150}', script_id), 'Sai ID dự án.')
    root = 'https://script.googleapis.com/v1/projects/' + script_id
    route = '/deployments/' + deploy_id

    def api(endpoint, method='GET', body=None):
        try:
            return request(root + endpoint, method, body, token)
        except Stop as e:
            raise Stop(f"{repo} {method} {endpoint.split('/')[1].split('?')[0]} — {e}") from None

    def config():
        return api(route)['deploymentConfig']

    def version_files(number):
        return api('/content?versionNumber=' + str(number))['files']

    new, old = sources(repo, path)
    cfg = config()
    require(cfg['scriptId'] == script_id and cfg.get('versionNumber'), 'Sai bản triển khai.')
    number = cfg['versionNumber']
    files = api('/content')['files']
    live = version_files(number)
    # A versioned deployment is the immutable backup. Never discard unrelated drafts.
    desired = merge(files, name, new, old)
    expected = signature(desired)
    require(signature(merge(live, name, new, old)) == expected, 'Có tệp khác chưa triển khai.')
    require(signature(files) in (signature(live), expected), 'Có bản nháp chưa triển khai.')
    if signature(live) == expected:
        print('::notice::', repo, 'đã đồng bộ, phiên bản', number)
        return None
    print('::notice::', repo, 'đã lưu bản nháp' if signature(files) == expected else 'cần cập nhật', name + '.gs', '— phiên bản để khôi phục:', number)

    def deploy():
        require(config() == cfg and signature(api('/content')['files']) == signature(files),
                'Google vừa thay đổi. Dừng đồng bộ.')
        if signature(files) != expected:
            api('/content', 'PUT', {'files': desired})
        require(signature(api('/content')['files']) == expected, 'Mã sau khi ghi không khớp.')
        version = api('/versions', 'POST', {'description': 'GitHub ' + repo})['versionNumber']
        require(signature(version_files(version)) == expected and config() == cfg,
                'Phiên bản hoặc cấu hình đã thay đổi.')
        api(route, 'PUT', {'deploymentConfig': dict(cfg, versionNumber=version)})
        # Google đôi khi trả phiên bản cũ ngay sau PUT. Chỉ đọc lại, không tạo thêm phiên bản.
        for delay in (0, 2, 4, 8, 16):
            if delay:
                time.sleep(delay)
            current = config()['versionNumber']
            if current == version:
                break
            require(current == number, 'Bản triển khai vừa thay đổi ngoài quy trình.')
        else:
            raise Stop(repo + ' chưa xác nhận được triển khai.')
        print('::notice::', repo, 'đã triển khai phiên bản', version)

    return deploy


def main():
    require(os.getenv('PQQ_GOOGLE'), 'Chưa lưu secret PQQ_GOOGLE.')
    settings = json.loads(base64.b64decode(os.environ['PQQ_GOOGLE'].strip(), validate=True))
    values = {k: settings[k] for k in ('client_id', 'client_secret', 'refresh_token')}
    body = urlencode(dict(values, grant_type='refresh_token')).encode()
    token = request('https://oauth2.googleapis.com/token', 'POST', body)['access_token']
    jobs = []
    for repo in PROJECTS:
        print('Kiểm tra', repo)
        jobs.append(plan(repo, settings[repo], token))
    if os.getenv('MODE') == 'deploy':
        for job in jobs:
            if job:
                job()
    else:
        print('Chỉ kiểm tra, không ghi lên Google.')


if __name__ == '__main__':
    try:
        main()
    except Stop as e:
        print('::error::' + str(e))
        sys.exit(1)
    except Exception as e:
        print('::error::Đã dừng. Lỗi ' + type(e).__name__)
        sys.exit(1)
