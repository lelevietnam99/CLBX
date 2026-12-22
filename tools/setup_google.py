"""One-time setup on the owner's private Google Cloud Shell, never on Actions."""
import base64
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
from urllib.parse import parse_qs, quote, urlencode, urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError

SCOPES = ('script.projects', 'script.deployments', 'script.webapp.deploy')


def project(title):
    url = input('Dán liên kết chỉnh sửa ' + title + ' rồi nhấn Enter: ').strip()
    match = re.fullmatch(r'https://script\.google\.com/(?:u/\d+/)?home/projects/([\w-]{30,150})/edit(?:[?#].*)?', url)
    if not match:
        sys.exit('Đường dẫn Apps Script không hợp lệ.')
    return match[1]


def parse_response(url, redirect, state):
    parsed = urlsplit(url)
    params = parse_qs(parsed.query)
    if url.split('?')[0] != redirect or params.get('state') != [state] or len(params.get('code', [])) != 1:
        sys.exit('Địa chỉ trả về không khớp. Hãy đăng nhập lại.')
    return params['code'][0]


def authorization_url(client_id, redirect, state, challenge):
    query = urlencode(dict(client_id=client_id, redirect_uri=redirect, response_type='code',
                           scope=' '.join('https://www.googleapis.com/auth/'+s for s in SCOPES),
                           access_type='offline', prompt='consent', state=state,
                           code_challenge=challenge, code_challenge_method='S256'), quote_via=quote)
    return 'https://accounts.google.com/o/oauth2/v2/auth?' + query


def main():
    if os.getenv('CI') or not sys.stdin.isatty():
        sys.exit('Chạy trực tiếp trong Cloud Shell cá nhân.')
    path = Path('credentials.json')
    if not path.is_file():
        sys.exit('Hãy tải credentials.json lên thư mục hiện tại trong Cloud Shell.')
    path.chmod(0o600)
    client = json.loads(path.read_text())['installed']
    settings = {k:client[k] for k in ('client_id', 'client_secret')}
    settings['TONGHOPX'] = project('DỰ ÁN X')
    settings['CLBX'] = project('API CLB')
    if settings['CLBX'] == settings['TONGHOPX']:
        sys.exit('Hai dự án phải khác nhau.')
    state = secrets.token_urlsafe(32)
    verifier = secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
    redirect = 'http://127.0.0.1:' + str(49152 + secrets.randbelow(16384)) + '/'
    link = authorization_url(client['client_id'], redirect, state, challenge)
    link_file = Path('PQQ-LOGIN-' + secrets.token_hex(4) + '.txt')
    os.umask(0o077)
    with link_file.open('x', encoding='ascii') as f:
        f.write(link)
    print('Tệp đăng nhập:', link_file.name)
    print('Mở tệp bằng Notepad, nhấn Ctrl+A, Ctrl+C rồi dán vào thanh địa chỉ tab mới.')
    if subprocess.run(['cloudshell', 'download', str(link_file)], check=False).returncode:
        print('Tải tệp từ menu Download của Cloud Shell.')
    print('Sau khi đồng ý, trang 127.0.0.1 có thể báo không kết nối được. Sao chép toàn bộ địa chỉ từ thanh địa chỉ.')
    url = getpass.getpass('Dán địa chỉ vào đây rồi nhấn Enter (nội dung được ẩn): ').strip()
    code = parse_response(url, redirect, state)
    link_file.unlink(missing_ok=True)
    data = urlencode(dict(client_id=client['client_id'], client_secret=client['client_secret'],
                          code=code, code_verifier=verifier, grant_type='authorization_code',
                          redirect_uri=redirect)).encode()
    with urlopen(Request('https://oauth2.googleapis.com/token', data=data), timeout=45) as r:
        response = json.load(r)
    if not all('https://www.googleapis.com/auth/'+s in response.get('scope','').split() for s in SCOPES):
        sys.exit('Thiếu quyền dự án hoặc triển khai. Chưa tạo tệp.')
    settings['refresh_token'] = response['refresh_token']
    output = Path('PQQ_GOOGLE-' + secrets.token_hex(4) + '.txt')
    os.umask(0o077)
    with output.open('xb') as f:
        f.write(base64.b64encode(json.dumps(settings).encode()))
    print('Tệp bí mật:', output.name, '— chỉ dùng cho secret PQQ_GOOGLE trong CLBX.')
    print('Không gửi nội dung qua chat. Xóa bản tạm sau khi lưu vào GitHub Secrets.')
    if subprocess.run(['cloudshell','download',str(output)], check=False).returncode:
        print('Tải tệp từ menu Download của Cloud Shell.')


if __name__ == '__main__':
    try:
        main()
    except HTTPError as e:
        sys.exit(f'Google HTTP {e.code}. Hãy kiểm tra OAuth rồi chạy lại.')
    except (KeyError, ValueError):
        sys.exit('Kiểm tra tệp JSON của Desktop application và quyền Google.')
