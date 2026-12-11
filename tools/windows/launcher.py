from functools import partial
from http.client import HTTPConnection
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from shutil import copyfileobj
import sys
from threading import Thread
import tkinter as tk
from tkinter import messagebox, ttk
from urllib.parse import urlsplit
import webbrowser


WEB_ROOT = Path(__file__).resolve().parent / 'web'
ENTRY = '/HTML/index.html'
APP_ROUTES = {
    '/', '/challenge', '/challenge/records', '/food-finder', '/menu-translation',
    '/encyclopedia', '/food-encyclopedia', '/profile', '/profile/edit',
    '/store-combos', '/map', '/reviews',
}
UPSTREAM = ('127.0.0.1', 8000)
REQUEST_HEADERS = ('Accept', 'Accept-Language', 'Authorization', 'Content-Type', 'Range')
RESPONSE_HEADERS = {
    'accept-ranges', 'cache-control', 'content-encoding', 'content-length',
    'content-range', 'content-type', 'location', 'retry-after', 'www-authenticate',
    'x-content-type-options', 'referrer-policy',
}
UPLOAD_LIMIT = 32 * 1024 * 1024


def backend_ready():
    """이미 켜져 있는 로컬 Dishcovery API를 확인합니다."""
    conn = HTTPConnection(*UPSTREAM, timeout=1)
    try:
        conn.request('GET', '/openapi.json')
        reply = conn.getresponse()
        if reply.status != 200:
            return False
        document = json.loads(reply.read(1_000_000))
        return {'/api/foods', '/api/regions', '/api/auth/google/start'} <= document.get('paths', {}).keys()
    except (OSError, ValueError):
        return False
    finally:
        conn.close()


class AppServer(ThreadingHTTPServer):
    daemon_threads = True


class AppHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def reply_json(self, status, code, message):
        payload = json.dumps({'error_code': code, 'message': message}, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(payload)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(payload)

    def dispatch(self):
        # 루프백 주소의 앱 탭에서 들어오는 요청만 받습니다.
        authority = '127.0.0.1:' + str(self.server.server_port)
        origin = self.headers.get('Origin')
        if (self.headers.get('Host') != authority or origin not in (None, 'http://' + authority)
                or self.headers.get('Sec-Fetch-Site') == 'cross-site'):
            self.send_error(403)
            return

        location = urlsplit(self.path)
        path = location.path
        if location.netloc or not path.startswith('/'):
            self.send_error(400)
            return
        if path.startswith(('/api/', '/media/')):
            self.forward()
            return

        if self.command not in ('HEAD', 'GET'):
            self.send_error(405)
            return
        if path.rstrip('/') in APP_ROUTES or path == '/' or (
            path.startswith('/encyclopedia/') and path.count('/') <= 3
        ):
            self.path = ENTRY
        if self.command == 'HEAD':
            super().do_HEAD()
        else:
            super().do_GET()

    do_GET = do_HEAD = do_POST = do_PATCH = do_PUT = do_DELETE = dispatch

    def forward(self):
        if not self.server.online:
            self.reply_json(503, 'OFFLINE_DEMO', '시연 모드입니다. 이 기능은 Dishcovery 백엔드 연결이 필요합니다.')
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            self.send_error(400)
            return
        if length < 0 or length > UPLOAD_LIMIT or self.headers.get('Transfer-Encoding'):
            self.send_error(413)
            return

        conn = HTTPConnection(*UPSTREAM, timeout=215)
        try:
            headers = {key: self.headers[key] for key in REQUEST_HEADERS if self.headers.get(key)}
            body = self.rfile.read(length) if length else None
            conn.request(self.command, self.path, body=body, headers=headers)
            reply = conn.getresponse()
        except (OSError, ValueError):
            conn.close()
            self.reply_json(503, 'BACKEND_UNAVAILABLE', 'Dishcovery 서버에 연결하지 못했습니다.')
            return
        try:
            self.send_response(reply.status)
            for key, value in reply.getheaders():
                if key.lower() in RESPONSE_HEADERS:
                    self.send_header(key, value)
            self.end_headers()
            if self.command != 'HEAD':
                copyfileobj(reply, self.wfile, 64 * 1024)
        except OSError:
            # 브라우저가 화면을 닫아 요청이 취소된 경우 전송을 끝냅니다.
            pass
        finally:
            conn.close()


def main():
    if not (WEB_ROOT / ENTRY.lstrip('/')).is_file():
        raise RuntimeError('실행 파일에서 Dishcovery 화면을 읽지 못했습니다.')
    handler = partial(AppHandler, directory=str(WEB_ROOT))
    with AppServer(('127.0.0.1', 0), handler) as server:
        server.online = os.environ.get('DISHCOVERY_OFFLINE') != '1' and backend_ready()
        url = f'http://127.0.0.1:{server.server_port}/?screen=login'
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            panel = tk.Tk()
            panel.title('Dishcovery')
            panel.resizable(False, False)
            content = ttk.Frame(panel, padding=18)
            content.pack(fill='both', expand=True)
            status = ('로컬 백엔드에 연결했습니다.' if server.online
                      else '시연 모드입니다. 시작 화면과 가이드를 열 수 있습니다.')
            ttk.Label(content, text=status, wraplength=300).pack(anchor='w', pady=(0, 12))
            ttk.Label(content, text=url, wraplength=300).pack(anchor='w', pady=(0, 12))
            ttk.Button(content, text='브라우저에서 열기', command=lambda: webbrowser.open(url)).pack(side='left')
            ttk.Button(content, text='종료', command=panel.destroy).pack(side='right', padx=(10, 0))
            panel.after(100, lambda: webbrowser.open(url))
            panel.mainloop()
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        messagebox.showerror('Dishcovery', f'앱을 시작하지 못했습니다.\n{exc}')
