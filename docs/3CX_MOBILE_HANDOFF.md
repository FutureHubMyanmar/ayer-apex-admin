# Sky Haven Mobile · Gate 620 → Extension 640

The Admin receiver is retired. The backend supplies routing settings for one pilot resident. The Flutter team still needs to integrate a native SIP client, register 640 and handle the call. The first test covers the foreground only. Live video and two-way audio remain unverified.

## 1. Prepare the test phone

- Ask the PBX administrator to confirm the gate button on **620** dials **640**. Extensions **610**, **101** and **115** are additional test callers. Verify the 3CX routing and caller restrictions separately.
- Stop any previous receiver for 640. Restart the updated Admin server to release the previous Web registration. Confirm 640 is available on the PBX.
- Use the returned `sip.authId` and `sip.password` in memory. Disable HTTP body and SIP logging. Clear the credentials on logout or account change. Rotate the PBX password when reassigning the receiver.
- Use a native SIP stack supporting UDP, incoming INVITE and re-INVITE, G.711 audio and H.264 receive. The existing 6400 WebSocket client requires a separate adapter. The pilot uses unencrypted SIP and RTP. Use a controlled test network and test data.

## 2. Fetch the mobile configuration

Use `https://192.168.16.145:3001` for both login and configuration on the pilot LAN. Trust only the public `sky-haven-lan-ca.pem` for this pilot connection and keep hostname checks enabled. Sign in with the assigned active resident via `POST /api/mobile/login` using the existing phone and password flow. Use the returned resident token for this request.

```http
GET /api/mobile/intercom/3cx HTTP/1.1
Authorization: Bearer <resident-token>
Accept: application/json
```

Expected HTTP 200 with the current pilot settings

```json
{
  "mode": "foreground",
  "gateNumber": "620",
  "allowedCallers": ["620", "610", "101", "115"],
  "sip": {
    "extension": "640",
    "authId": "<SIP Authentication ID>",
    "password": "<SIP Password>",
    "uri": "sip:640@sm-myanmar.3cx.asia",
    "host": "42.156.32.8",
    "port": 5060,
    "transport": "udp"
  },
  "media": {
    "audio": "sendrecv",
    "video": "recvonly",
    "videoCodec": "H264"
  }
}
```

Read the response at runtime. The resident token authenticates the HTTPS request only. Register with the returned SIP credentials. The authentication ID may differ from the extension. The existing GET and POST at `/api/mobile/intercom` serve the legacy pilot. Do not use their 6400 credentials or WSS ticket with this flow.

| HTTP result | Action |
|---|---|
| 400 | Check the resident's assigned unit. |
| 401 | Renew the resident login. Staff tokens are unsupported. |
| 403 | Check the HTTPS listener, designated resident and unit. |
| 503 | Check server settings and confirm exactly one active resident with a phone and app password in the pilot unit. |

## 3. Implement foreground calls

1. Fetch configuration on login or foreground entry. Stop the previous registration on logout, account change or loss of eligibility. Use the SIP URI as the account identity and the returned host, port and transport as the PBX destination. Show Ready after successful registration.
2. For an incoming PBX call, check the caller against `allowedCallers` and verify the destination is 640. Display Gate for 620 and the actual number for other test calls. Decline unexpected callers. Bind Answer, Decline and Hang Up to the current SIP dialog.
3. On Answer, request microphone access. Enable two-way audio and a receive-only video renderer. Keep audio running if video is absent. Handle a later H.264 offer on the same dialog. Show video after the first decoded frame.
4. Clear ringing on caller cancellation. On hang-up from either end, stop media, release audio focus and return to Ready. Background push and lock-screen answering are separate work.

## 4. Server settings

The server reads these values from the private root .env file. Use the database unit ID for the pilot. The mobile configuration route works independently of the retired browser switches.

```dotenv
INTERCOM_PILOT_UNIT_ID=<assigned-unit-id>
INTERCOM_3CX_GATE_EXTENSION=620
INTERCOM_3CX_ADDITIONAL_GATE_EXTENSIONS=610,101,115
INTERCOM_3CX_RECEIVER_EXTENSION=640
INTERCOM_3CX_SIP_AUTH_ID=<receiver-auth-id>
INTERCOM_3CX_SIP_PASSWORD=<receiver-password>
INTERCOM_3CX_SIP_DOMAIN=sm-myanmar.3cx.asia
INTERCOM_3CX_SIP_IP=42.156.32.8
INTERCOM_3CX_SIP_PORT=5060
INTERCOM_3CX_BROWSER_EXTENSION=
INTERCOM_3CX_BROWSER_ENABLED=0
INTERCOM_3CX_SIP_ENABLED=0
```

Run `npm run dev:3cx` with `INTERCOM_LAN_IP` and `INTERCOM_TLS_DIR` set in the private .env. The directory must contain server.pem, server.key and sky-haven-lan-ca.pem. Share only the public CA with the phone. The launcher enables credential delivery on its TLS listener only. Keep INTERCOM_3CX_TLS_LISTENER out of shared environment files. The separate port 3000 server can stay up.

For a separate HTTPS instance, run `npm run dev:3cx -- 3002` and set the mobile base URL to `https://192.168.16.145:3002` for both requests. The LAN certificate covers the same IP on either port.

## 5. Device acceptance

- [ ] Confirm an eligible resident gets the expected configuration. Confirm another account cannot retrieve it.
- [ ] Register 640 on the phone. Check the PBX registration and call 640 from 101, 610 and 115.
- [ ] Press the physical 620 bell. Answer and confirm speech in both directions, then check for a live moving picture.
- [ ] Check decline, cancellation, hang-up from either side and a second call. Confirm an unlisted extension cannot ring the app.
- [ ] Record the test time, network, SIP status, offered codecs and inbound/outbound packet counts without secrets. Compare the phone and PBX logs. A missing video offer, zero inbound RTP and received RTP with zero decoded frames are different failures. The last Web test had a video offer and zero inbound video UDP. Recheck this on the phone using the ports negotiated for that call.
