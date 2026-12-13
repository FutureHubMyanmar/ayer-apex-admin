# Hikvision ISAPI QR scan diagnostic

This read-only diagnostic connects directly to the networked access-control terminal (not the HikCentral/OpenAPI server). It reads device information and capabilities, then displays the live ISAPI alert stream for two minutes. It does not open doors, enroll QR codes, validate access, or save events. Device and firmware determine whether QR scans appear and what they contain; an RS-485 reader normally reports through its controller. A scan event alone does not prove access was granted.

To try the flow without hardware, run `npm.cmd run hik:simulate`. This starts a temporary localhost mock and prints a fabricated `SIMULATED-QR-123` event. The mock does not test authentication, hardware, real device compatibility, QR scanning, or access decisions.

Set the terminal's actual address and credentials in `.env` (or `.env.local`), then run `npm.cmd run hik:test`. Shell environment variables take precedence over values in those files. Alternatively, set them for the current PowerShell session:

```powershell
$env:HIKVISION_HOST = '192.168.1.201' # replace with terminal IP
$env:HIKVISION_USERNAME = 'admin'
$env:HIKVISION_PASSWORD = Read-Host 'Device password' -MaskInput
# Optional: $env:HIKVISION_PROTOCOL = 'https'
# Optional: $env:HIKVISION_PORT = '443'
npm.cmd run hik:test
Remove-Item Env:HIKVISION_PASSWORD
```

The program needs `curl` on PATH. HTTPS requires a certificate trusted by this computer; it does not disable certificate verification. Use a suitable device account with permission to read device information and events. The printed device events can contain sensitive information. Do not commit credentials, raw QR values, or event logs. For a QR to present, the existing visitor registration page can display a QR code, but that QR is not necessarily valid for the terminal and should not be used as an access credential without a verified device-supported enrollment and validation design.

If device information fails, verify the terminal IP, network, port, ISAPI settings, credentials and certificate. If no scan event appears, check reader wiring, terminal settings, access-event support and the device firmware documentation; an open alert stream alone does not establish QR integration.

## Experimental device-generated QR

After confirming the terminal's QR capability and the device-specific request schema, and setting up an authorized test person and QR configuration on the device, run `npm.cmd run hik:qr -- <employeeNo> <valid> <times>`. For example, `npm.cmd run hik:qr -- 123 60 1` uses sample values, not a promise that `valid` is measured in minutes or that use limits are enforced. Consult the model's documentation. The command posts `QRCodeInfoCond` and writes the device's returned `QRCodeString` as `.local/hik-test-qr.svg`. It does not establish person existence, door permissions, expiry, revocation, or reader compatibility; do not deploy it as an authorization workflow. The QR is a credential: protect and delete the test file when finished. The script does not configure or change device encryption keys. Some firmware may require security and IV parameters this experimental client does not implement.
