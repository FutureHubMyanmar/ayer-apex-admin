# Sky Haven admin · mobile pilot setup

## Resident selection

Set INTERCOM_PILOT_UNIT_ID to the unit's database ID. The single SIP receiver follows the only active resident with a phone and app password in that unit. No eligible resident or multiple eligible residents disables new registrations. The LAN proxy checks connected clients every three seconds and disconnects stale receivers. The replacement resident signs in and opens Intercom. Door access requires its own explicit assignment.

## Local Windows Wi-Fi setup

The local pilot runs independently of the EC2 instructions below. The server is bound to Ethernet 192.168.16.137 on TCP 8443 and accepts only the 192.168.16.0/24 subnet. Give the Flutter developer only `.local/mobile-lan-tls/sky-haven-lan-ca.pem` and the handoff. Keep server.key, .env and SIP secrets private. The HTTPS process overrides NEXTAUTH_URL and the local PostgreSQL port for its own process only.

After restarting the PC, verify the PostgreSQL 18 cluster is stopped before starting it manually on 55432. If it has started as a service on another port, resolve that first. Do not start a second instance against the same data. Start Docker Desktop and run the following from the admin repo. Updating the PBX can interrupt calls. Run the compose step during idle time after restart to persist the mobile overlay. The initial hot reload lives in the container's temporary storage.

```powershell
& 'C:/Program Files/PostgreSQL/18/bin/pg_ctl.exe' -D 'C:/Program Files/PostgreSQL/18/data' -o '-p 55432 -h 127.0.0.1' -l "$PWD/.local/intercom-pg18-check.log" -w start
docker compose -f deploy/asterisk-pilot/compose.yaml -f deploy/asterisk-pilot/compose.webrtc.yaml -f deploy/asterisk-pilot/compose.mobile.yaml up -d --build --wait pbx
node --env-file=.env --import tsx scripts/intercom-lan.ts
```

Keep the Node process running. In a second terminal, verify the trusted health endpoint with the command below. If the desktop receiver is also required, run `node deploy/asterisk-pilot/web/serve.mjs` when 8090 is idle and reconnect extension 6300.

```powershell
node -e "require('https').get('https://192.168.16.137:8443/health',{ca:require('fs').readFileSync('.local/mobile-lan-tls/sky-haven-lan-ca.pem')},r=>r.pipe(process.stdout))"
```

To stop a foreground pilot, use Ctrl+C. Stop the manually started PostgreSQL instance only after confirming it still owns 55432 and all clients have disconnected, using `pg_ctl -D 'C:/Program Files/PostgreSQL/18/data' -m smart -w stop`.

Give the Flutter developer [the client handoff](FLUTTER_INTERCOM_HANDOFF.md). Keep backend secrets with the operator. All paths here start at `sky-haven-admin`.

## Deployment boundary

This opt-in setup serves a single resident at a single gate. The admin app, Caddy and Asterisk must run on the same Docker host for the supplied overlay. The phone must trust the site's HTTPS certificate and reach the PBX LAN media address over UDP 16000–16031. The phone can use the building Wi-Fi or a routed VPN. An EC2 web server alone cannot reach a Windows Docker network at the gate. A remote deployment needs a private connection to the PBX and a separate media networking plan. Keep port 8088 on loopback.

## Configure before enabling

1. Identify the authorized **resident record ID** and **unit record ID** in the admin database. A room label such as 201 is not a database ID. The resident must be active, linked to that unit and have an app login. Do not assign another apartment to this shared gate pilot.
2. Generate a unique 48-character random hex secret in the PBX directory. The following command fails if the file already exists and prints no secret.

   ```powershell
   node -e "require('node:fs').writeFileSync('deploy/asterisk-pilot/.env.mobile-password',require('node:crypto').randomBytes(24).toString('hex'),{flag:'wx',mode:0o600})"
   ```

3. In the admin runtime secret store set `INTERCOM_PILOT_UNIT_ID`, and `INTERCOM_MOBILE_PASSWORD` (the exact file contents). Use a trusted HTTPS origin for `SITE_ADDRESS` in Compose or `NEXTAUTH_URL` in native Next.js. Preserve the existing strong `NEXTAUTH_SECRET`. Never commit real secrets or send them with the handoff.
4. Confirm no call is active before updating the PBX. Recreating the container interrupts registration. Save the previous deployment settings and schedule a test window. From the project root, on the configured same-host stack, run

   ```powershell
   docker compose -f deploy/asterisk-pilot/compose.yaml -f deploy/asterisk-pilot/compose.webrtc.yaml -f deploy/asterisk-pilot/compose.mobile.yaml up -d --build --wait pbx
   docker compose --env-file .env.ec2 -f compose.ec2.yml -f compose.intercom.yml up -d --build --wait app proxy
   docker exec sky-haven-asterisk-pilot-pbx-1 asterisk -C /run/asterisk/asterisk.conf -rx "dialplan show gate-to-receiver"
   docker exec sky-haven-asterisk-pilot-pbx-1 asterisk -C /run/asterisk/asterisk.conf -rx "pjsip show contacts"
   ```

5. Verify the dial string includes 6200, 6300 and 6400. After device registration, verify four contacts including gate 6100. The resident API advertises configuration, not live PBX health. Follow the real-device acceptance checklist in the handoff.

## Operations

Caddy asks `GET /api/mobile/intercom/authorize` to validate an expiring WSS ticket before proxying to Asterisk. The ticket is reusable within its 60-second window. An open connection is capped at one hour. The SIP digest password is static for this pilot. Removing access in the app alone cannot revoke an existing SIP session. For reassignment or a lost phone, disable provisioning, terminate the old connection, remove the old registration and rotate the mobile secret on both services before enabling a new resident. Restrict SIP on the LAN to trusted devices. Do not expose SIP directly to the internet.

To roll back, clear the mobile password and pilot unit ID, redeploy app and proxy without `compose.intercom.yml`, then redeploy the PBX without `compose.mobile.yaml` while retaining the WebRTC overlay. Check the original three registrations. Leave the gate's room mapping and button schedule unchanged.

## Local verification

```powershell
node --import tsx --test scripts/test-mobile-intercom.ts scripts/test-intercom-station.ts
docker run --rm --network none --entrypoint python3 -v "${PWD}/deploy/asterisk-pilot/start-pilot.py:/test/start-pilot.py:ro" -v "${PWD}/deploy/asterisk-pilot/test-mobile.py:/test/test-mobile.py:ro" sky-haven-asterisk-pilot-pbx /test/test-mobile.py
```
