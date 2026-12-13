// Local protocol simulation, not a Hikvision device or an authentication test.
const http = require('node:http');
const { spawn } = require('node:child_process');

const server = http.createServer((req, res) => {
  if (req.url === '/ISAPI/System/deviceInfo') {
    res.writeHead(200, { 'Content-Type': 'application/xml' });
    return res.end('<DeviceInfo><deviceName>SIMULATED TERMINAL</deviceName><model>SIMULATOR</model></DeviceInfo>');
  }
  if (req.url === '/ISAPI/AccessControl/capabilities') {
    res.writeHead(200, { 'Content-Type': 'application/xml' });
    return res.end('<AccessControlCap><note>Simulated response; not device capability evidence</note></AccessControlCap>');
  }
  if (req.url === '/ISAPI/Event/notification/alertStream') {
    res.writeHead(200, { 'Content-Type': 'multipart/mixed; boundary=simulated-event' });
    return res.end('--simulated-event\r\nContent-Type: application/json\r\n\r\n' + JSON.stringify({ eventType: 'QRCodeEvent', QRCodeEvent: { QRCodeInfo: 'SIMULATED-QR-123' }, simulated: true }) + '\r\n--simulated-event--\r\n');
  }
  res.writeHead(404).end();
});
server.listen(0, '127.0.0.1', () => {
  const child = spawn(process.execPath, [require.resolve('./hik-isapi-test.cjs')], {
    stdio: 'inherit',
    env: { ...process.env, HIKVISION_HOST: '127.0.0.1', HIKVISION_PORT: String(server.address().port), HIKVISION_PROTOCOL: 'http', HIKVISION_USERNAME: 'simulation', HIKVISION_PASSWORD: 'simulation' },
  });
  child.on('error', error => { console.error(error.message); server.close(); process.exitCode = 1; });
  child.on('exit', code => { server.close(); process.exitCode = code ?? 1; });
});
