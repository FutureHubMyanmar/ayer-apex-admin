// Operator-invoked QR generation experiment. Not an access authorization service.
const http = require('node:http');
const https = require('node:https');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { QRCodeSVG } = require('qrcode.react');
require('@next/env').loadEnvConfig(process.cwd());

const { HIKVISION_HOST: host, HIKVISION_USERNAME: username, HIKVISION_PASSWORD: password } = process.env;
const protocol = process.env.HIKVISION_PROTOCOL || 'http';
const port = process.env.HIKVISION_PORT || (protocol === 'https' ? '443' : '80');
const [employeeNo, validText, timesText] = process.argv.slice(2);
if (!host || !username || !password || !/^[a-zA-Z0-9.-]+$/.test(host) || !/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535 || !['http', 'https'].includes(protocol) || /[\r\n]/.test(username + password) || !employeeNo || employeeNo.length > 32 || !/^\d+$/.test(validText || '') || !/^\d+$/.test(timesText || '') || Number(validText) < 1 || Number(validText) > 43200 || Number(timesText) < 1 || Number(timesText) > 1000) {
  console.error('Configure HIKVISION_* in .env; use: npm.cmd run hik:qr -- <employeeNo> <valid> <times>');
  process.exit(1);
}
const body = JSON.stringify({ QRCodeInfoCond: { employeeNo, valid: Number(validText), times: Number(timesText) } });
const uri = '/ISAPI/AccessControl/QRCodeInfo?format=json';
const request = authorization => new Promise((resolve, reject) => {
  const headers = { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) };
  if (authorization) headers.Authorization = authorization;
  const req = (protocol === 'https' ? https : http).request({ hostname: host, port: Number(port), method: 'POST', path: uri, headers, timeout: 20000 }, res => {
    let output = '';
    res.on('data', chunk => { output += chunk; if (output.length > 1048576) req.destroy(new Error('Response too large')); });
    res.on('end', () => resolve({ status: res.statusCode, challenge: res.headers['www-authenticate'], output }));
  });
  req.on('timeout', () => req.destroy(new Error('Device request timed out')));
  req.on('error', reject);
  req.end(body);
});
function digest(header) {
  if (!header || !/^Digest\s/i.test(header)) throw new Error('Device did not offer Digest authentication');
  const values = {};
  for (const m of header.slice(7).matchAll(/([\w-]+)\s*=\s*(?:"((?:\\.|[^"\\])*)"|([^,\s]+))/g)) values[m[1].toLowerCase()] = (m[2] ?? m[3]).replace(/\\(.)/g, '$1');
  const algorithm = (values.algorithm || 'MD5').toUpperCase();
  if (!values.realm || !values.nonce || !['MD5', 'SHA-256'].includes(algorithm) || (values.qop && !values.qop.split(',').map(x => x.trim()).includes('auth'))) throw new Error('Unsupported Digest challenge');
  const hash = x => crypto.createHash(algorithm === 'MD5' ? 'md5' : 'sha256').update(x).digest('hex');
  const nc = '00000001', cnonce = crypto.randomBytes(16).toString('hex');
  const ha1 = hash(`${username}:${values.realm}:${password}`), ha2 = hash(`POST:${uri}`);
  const response = values.qop ? hash(`${ha1}:${values.nonce}:${nc}:${cnonce}:auth:${ha2}`) : hash(`${ha1}:${values.nonce}:${ha2}`);
  const q = x => '"' + x.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  let out = `Digest username=${q(username)}, realm=${q(values.realm)}, nonce=${q(values.nonce)}, uri=${q(uri)}, response=${q(response)}, algorithm=${algorithm}`;
  if (values.qop) out += `, qop=auth, nc=${nc}, cnonce=${q(cnonce)}`;
  if (values.opaque) out += `, opaque=${q(values.opaque)}`;
  return out;
}
(async () => {
  const initial = await request();
  const result = initial.status === 401 ? await request(digest(initial.challenge)) : initial;
  if (result.status < 200 || result.status >= 300) throw new Error(`Device returned HTTP ${result.status}`);
  let response;
  try { response = JSON.parse(result.output); } catch { throw new Error('Device returned a non-JSON response'); }
  const qr = response?.QRCodeInfo?.QRCodeString;
  if (typeof qr !== 'string' || !qr || qr.length > 2048) throw new Error('No QRCodeString in device response. Check device support, permissions and configuration');
  const dir = path.join(process.cwd(), '.local');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'hik-test-qr.svg');
  fs.writeFileSync(file, renderToStaticMarkup(React.createElement(QRCodeSVG, { value: qr, size: 300, level: 'M', marginSize: 4 })), { mode: 0o600 });
  console.log(`QR saved to ${file}. Treat it as an access credential.`);
  console.log('Generation does not verify the person exists or has door permission; scan only with an authorized test account.');
})().catch(error => { console.error(error.message); process.exitCode = 1; });
