const http = require('node:http');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hik-qr-'));
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', data => body += data);
  req.on('end', () => {
    if (!req.headers.authorization) { res.writeHead(401, { 'www-authenticate': 'Digest realm="testrealm@host.com", qop="auth", nonce="dcd98b7102dd2f0e8b11d0f600bfb0c093", opaque="5ccc069c403ebaf9f0171e9517f40e41", algorithm=MD5' }); return res.end(); }
    const parts = Object.fromEntries([...req.headers.authorization.matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]+))/g)].map(m => [m[1], m[2] ?? m[3]]));
    const hash = value => crypto.createHash('md5').update(value).digest('hex');
    const expected = hash(`${hash('test:testrealm@host.com:test')}:dcd98b7102dd2f0e8b11d0f600bfb0c093:${parts.nc}:${parts.cnonce}:auth:${hash('POST:' + req.url)}`);
    if (parts.response !== expected || req.method !== 'POST' || req.url !== '/ISAPI/AccessControl/QRCodeInfo?format=json' || JSON.parse(body).QRCodeInfoCond.employeeNo !== '123') { res.writeHead(400).end(); return; }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ QRCodeInfo: { QRCodeString: 'SIMULATED-QR' } }));
  });
});
server.listen(0, '127.0.0.1', () => {
  const child = spawn(process.execPath, [path.resolve('scripts/hik-qr-generate.cjs'), '123', '60', '1'], { cwd: temp, env: { ...process.env, HIKVISION_HOST: '127.0.0.1', HIKVISION_PORT: String(server.address().port), HIKVISION_PROTOCOL: 'http', HIKVISION_USERNAME: 'test', HIKVISION_PASSWORD: 'test' }, stdio: 'inherit' });
  child.on('exit', code => { server.close(); const file = path.join(temp, '.local', 'hik-test-qr.svg'); if (code !== 0 || !fs.existsSync(file) || !fs.readFileSync(file, 'utf8').startsWith('<svg')) { console.error('Mock QR generation failed'); process.exitCode = 1; } else console.log('Digest authentication, request and simulated QR generation passed.'); });
});
