// Read-only diagnostic: query a terminal, then display its live event stream.
const { spawn } = require('node:child_process');
require('@next/env').loadEnvConfig(process.cwd());

const host = process.env.HIKVISION_HOST;
const username = process.env.HIKVISION_USERNAME;
const password = process.env.HIKVISION_PASSWORD;
const protocol = process.env.HIKVISION_PROTOCOL || 'http';
const port = process.env.HIKVISION_PORT || (protocol === 'https' ? '443' : '80');

if (!host || !username || !password || !/^[a-zA-Z0-9.-]+$/.test(host) || !/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535 || !['http', 'https'].includes(protocol) || /[\r\n]/.test(username + password)) {
  console.error('Set HIKVISION_HOST, HIKVISION_USERNAME and HIKVISION_PASSWORD. Optional: HIKVISION_PROTOCOL=http|https, HIKVISION_PORT.');
  process.exit(1);
}

const quote = value => '"' + value.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
const base = `${protocol}://${host}:${port}`;

function request(path, stream = false) {
  return new Promise((resolve, reject) => {
    // Supplying credentials through stdin keeps them out of the process command line.
    const args = ['--config', '-', '--digest', '--silent', '--show-error', '--fail', '--no-buffer', '--connect-timeout', '10', '--max-time', stream ? '120' : '15', '--max-filesize', '1048576', base + path];
    const child = spawn('curl', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    child.stdin.end(`user = ${quote(username + ':' + password)}\n`);
    let stderr = '';
    let output = '';
    child.stdout.on('data', chunk => {
      if (stream) process.stdout.write(chunk);
      else output += chunk.toString();
    });
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    child.on('error', reject);
    child.on('close', code => {
      if (code === 0 || (stream && code === 28)) return resolve(output);
      reject(new Error(`ISAPI request failed (curl ${code}): ${stderr.trim()}`));
    });
  });
}

(async () => {
  console.log('Checking device information...');
  console.log(await request('/ISAPI/System/deviceInfo'));
  console.log('Checking access control capabilities...');
  try { console.log(await request('/ISAPI/AccessControl/capabilities')); }
  catch (error) { console.error(`Capabilities unavailable: ${error.message}`); }
  console.log('Listening for events for 120 seconds. Scan a QR code now (Ctrl+C to stop).');
  console.log('Device events may contain personal or credential data; do not share raw output publicly.');
  await request('/ISAPI/Event/notification/alertStream', true);
  console.log('\nEvent listening finished.');
})().catch(error => { console.error(error.message); process.exitCode = 1; });
