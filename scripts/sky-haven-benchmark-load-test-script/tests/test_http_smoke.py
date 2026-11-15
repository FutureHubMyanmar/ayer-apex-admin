"""Real k6 -> local HTTP -> Python runner -> Excel smoke test. Never targets AWS."""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import threading
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parents[1]


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    counts = {}
    lock = threading.Lock()

    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except ConnectionResetError:
            pass  # k6 closes persistent connections when a Windows run ends.

    def reply(self, data, status=200, cookie=None):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        if cookie:
            self.send_header('Set-Cookie', cookie)
        self.end_headers()
        self.wfile.write(body)
        with self.lock:
            self.counts[(self.command, self.path, status)] = self.counts.get((self.command, self.path, status), 0) + 1

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if self.path == '/api/auth/callback/credentials':
            fields = parse_qs(body.decode())
            assert fields.get('csrfToken') == ['csrf-local-test']
            assert fields.get('password') == ['test-only']
            self.reply({'url': '/'}, cookie='next-auth.session-token=admin-test; Path=/; HttpOnly')
        elif self.path == '/api/mobile/login':
            assert json.loads(body)['phone'] == '09900001'
            self.reply({'token': 'resident-test'})
        elif self.path == '/api/mobile/staff-login':
            assert json.loads(body)['code'] == 'STAFF-TEST'
            self.reply({'token': 'staff-test'})
        elif self.path == '/api/mobile/requests':
            if self.headers.get('Authorization') != 'Bearer resident-test':
                self.reply({'error': 'unauthorized'}, 401)
            else:
                assert 'BENCH' in json.loads(body)['description']
                self.reply({'id': 'created-request', 'code': 'REQ-TEST', 'status': 'Pending'}, 201)
        else:
            self.reply({'error': 'unknown route'}, 404)

    def do_GET(self):
        if self.path == '/api/auth/csrf':
            self.reply({'csrfToken': 'csrf-local-test'})
        elif self.path == '/api/auth/session':
            self.reply({'user': {'id': 'admin-test', 'active': True}} if 'next-auth.session-token=admin-test' in self.headers.get('Cookie', '') else {})
        elif self.path == '/api/dashboard':
            self.reply({'totalUnits': 10}, 200 if 'next-auth.session-token=admin-test' in self.headers.get('Cookie', '') else 401)
        elif self.path == '/api/mobile/bills':
            self.reply({'bills': [{'id': 'invoice-local', 'amount': 1000}]}, 200 if self.headers.get('Authorization') == 'Bearer resident-test' else 401)
        elif self.path == '/api/mobile/staff/requests':
            self.reply([{'id': 'task-local'}], 200 if self.headers.get('Authorization') == 'Bearer staff-test' else 401)
        else:
            self.reply({'error': 'unknown route'}, 404)


def run_smoke(k6):
    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    server.daemon_threads = True
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    before = set((HERE / 'results').glob('*'))
    try:
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            cfg = {'baseUrl': f'http://127.0.0.1:{server.server_port}', 'roleWeights': {'resident': 1, 'staff': 1, 'admin': 1},
                   'ramp': 1, 'hold': 8, 'drain': 1, 'thinkMin': .03, 'thinkMax': .05, 'timeout': 3,
                   'p95_ms': 1000, 'error_rate': .01, 'writes': True, 'journeys': {
                       'resident': [{'feature': 'Billing', 'weight': 1, 'steps': [{'path': '/api/mobile/bills', 'shape': 'object', 'required': ['bills']}]},
                                    {'feature': 'Service Request Submission', 'weight': 1, 'writes': True, 'steps': [{'method': 'POST', 'path': '/api/mobile/requests', 'expect': [201], 'body': {'description': 'BENCH {{unique}}'}, 'required': ['id'] }]}],
                       'staff': [{'feature': 'Staff Task List', 'weight': 1, 'steps': [{'path': '/api/mobile/staff/requests', 'shape': 'array'}]}],
                       'admin': [{'feature': 'Admin Dashboard', 'weight': 1, 'steps': [{'path': '/api/dashboard', 'required': ['totalUnits']}]}]}}
            accounts = [{'role': 'resident', 'phone': '09900001', 'password': 'test-only'},
                        {'role': 'staff', 'code': 'STAFF-TEST', 'password': 'test-only'},
                        {'role': 'admin', 'email': 'admin@example.invalid', 'password': 'test-only'}]
            (tmp / 'config.json').write_text(json.dumps(cfg))
            (tmp / 'accounts.json').write_text(json.dumps(accounts))
            env = {**os.environ, 'PATH': str(Path(k6).resolve().parent) + os.pathsep + os.environ.get('PATH', '')}
            result = subprocess.run([sys.executable, str(HERE / 'run.py'), '--config', str(tmp / 'config.json'),
                                     '--accounts', str(tmp / 'accounts.json'), '--users', '3'], env=env, capture_output=True, text=True, timeout=90)
            print(result.stdout[-3500:])
            if result.returncode:
                print(result.stderr[-3500:])
                raise AssertionError(f'Actual k6 smoke returned {result.returncode}')
        created = set((HERE / 'results').glob('*')) - before
        assert len(created) == 1
        folder = created.pop()
        assert not list(folder.glob('*.private.json'))
        assert (folder / 'benchmark.xlsx').is_file()
        with zipfile.ZipFile(folder / 'benchmark.xlsx') as report:
            for filename in report.namelist():
                ET.fromstring(report.read(filename))
        assert all(status in (200, 201) for _, _, status in Handler.counts)
        assert Handler.counts[('POST', '/api/mobile/login', 200)] == 1
        assert Handler.counts[('POST', '/api/mobile/staff-login', 200)] == 1
        assert Handler.counts[('POST', '/api/auth/callback/credentials', 200)] == 1
        print('PASS: actual k6 HTTP calls, role tokens, persistent admin cookies, write scenario and final Excel export.')
        print('Local mock test only; not an AWS performance result.')
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--k6', required=True)
    run_smoke(parser.parse_args().k6)
