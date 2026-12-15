# Hikvision intercom integration in sky-haven-admin

This document is an integration plan, not a claim that video or calling works.
The existing Sky Haven admin and resident mobile video-call screens are placeholders.
The readiness endpoints below always report unavailable until a separately implemented,
authorized media and call service is installed and verified. No terminal is contacted.

The door station in the current HikCentral pilot is `DS-KV6113-WPE1(C)` at `192.168.16.53`.
The Control Client rang, answered, and ended a test call. For the pilot results, the project
server relay, and the proposed resident mobile call API, see the [HikCentral mobile intercom
handoff](HIKCENTRAL_MOBILE_INTERCOM.md). For the official app test, use the
[HikCentral Mobile guide in Burmese](HIKCENTRAL_MOBILE_CALL_TEST_MY.md).

## Equipment and boundaries

- DS-K1T673TDWX: Hikvision lists live view, two-way audio, RTSP, SIP and ISAPI. The exact
  functions available through an installed firmware and HikCentral deployment must be verified.
- DS-K1109DKFB-QR: a card/QR reader; its QR function is listed for RS-485 connection. Do not
  assume it has an independent network video endpoint or that every terminal/reader combination
  supports the same QR integration.
- DS-KAB673-P: USB palm print/vein peripheral, not the resident-facing intercom camera.

Vendor references: [terminal datasheet](https://assets.hikvision.com/prd/normal/all/doc/m000049934/DS-K1T673TDWX_Datasheet_20260506.pdf),
[QR reader datasheet](https://assets.hikvision.com/prd/normal/all/doc/m000063423/DS-K1109DKFB-QR_Datasheet_20251223.pdf),
[palm module](https://securitylab.hikvision.com/uk/products/Access-Control-Products/accessories/Modules/ds-kab673-p/),
[HikCentral integration](https://tpp.hikvision.com/HCPIntegration),
and [OpenAPI 3.1.1 reference](https://enpinfo.hikvision.com/hkwsen/unzip/20260723200832_95640_doc/index.html).
Use the guide matching the installed version. Its video API includes preview and talk URL
operations; endpoint presence does not establish that this model, channel, license, or firmware
supports the desired use.

## Proposed flow

```mermaid
flowchart LR
  T[DS-KV6113-WPE1 C pilot door station]
  T -->|private LAN: device integration| H[HikCentral Professional / OpenAPI]
  T -->|private media network, verified stream| G[Media gateway]
  H -->|signed API events and resources| S[Sky Haven backend]
  S -->|authorized call state| A[Admin dashboard]
  S -->|resident bearer token; unit-scoped call| M[Resident mobile app]
  G -->|short-lived authorized WebRTC session| M
  M -.->|two-way audio only after compatibility verified| G
  G -.->|supported audio transport| T
```

The actual media path may use HikCentral rather than a direct device stream; confirm against
the installed OpenAPI version. A preview URL is not itself an interactive video call. For
two-way calls, verify terminal initiation/routing, supported talk protocol and codecs, signaling,
WebRTC gateway behavior, mobile push/answer/end, and whether the terminal can select a unit.
OpenAI is not needed to relay video; no footage or biometric data is sent to an AI service by
this implementation. Define a separate use case and authorization before any AI integration.

## Implemented readiness APIs

Both endpoints return `Cache-Control: no-store`. Their call and media readiness fields stay unavailable until the call service is connected:

```json
{"available":false,"liveVideo":false,"twoWayAudio":false,"reason":"Intercom service is not connected."}
```

* Admin: `GET /api/intercom/status` with an active NextAuth session and Super Admin,
  Admin, or Manager role.
* Mobile: `GET /api/mobile/intercom` with the existing resident bearer token; the
  resident must be active and linked to a unit. When the gate status pilot is configured,
  only a resident of the configured unit gets `stationStatus`. Use this field to show the
  bell test independently of call and media readiness.

Admin browser code (same-origin session):

```ts
const response = await fetch('/api/intercom/status', { cache: 'no-store' });
if (!response.ok) throw new Error('Intercom status unavailable');
const status = await response.json();
```

Flutter uses the existing authenticated `Api` service; this snippet is not yet wired
into the mobile screen:

```dart
final status = await Api.get('/intercom') as Map<String, dynamic>;
final available = status['available'] == true;
```

Import `docs/Sky-Haven-Intercom.postman_collection.json` into Postman. Set `baseUrl`
to the Sky Haven server and `residentToken` as a local, secret Postman environment
variable. The collection contains only endpoints implemented here; it does not contain
device credentials, a live stream request, or a call API.

The pilot mobile route reads the configured door station's call status on the private network.
The call and media readiness flags indicate whether Sky Haven can handle a call. Station
reachability is reported through `stationStatus`.

## Mobile gate bell pilot

The pilot confirmed that `GET /api/mobile/intercom` read `idle` before the bell press and
`ring` while the HikCentral Call Center was ringing. Sky Haven reads the door station's
status while the Call Center handles the call. The next check is to display this state in
the Flutter app. From the server running `sky-haven-admin`, verify the private route to the station.
Set these in the server's `.env` for local development or `.env.ec2` for Compose:

| Variable | Value |
| --- | --- |
| `INTERCOM_PILOT_UNIT_ID` | `unit.id` from `GET /api/mobile/me` with the test resident's bearer token. |
| `INTERCOM_STATION_ORIGIN` | Station origin, for example `http://192.168.16.53`. Use HTTPS if configured with a trusted certificate. |
| `INTERCOM_STATION_USERNAME` | Door station account permitted to read call status. |
| `INTERCOM_STATION_PASSWORD` | Door station account password stored on the server. |

In the [Postman collection](Sky-Haven-Intercom.postman_collection.json), select a local
environment and set `baseUrl`, `residentPhone`, and `residentPassword` for an active test
resident. Run **Resident login** (`POST /api/mobile/login`) first. It saves `residentToken`
and `residentUnitId` in the active environment. Set `INTERCOM_PILOT_UNIT_ID` to that unit ID,
then run **Resident intercom readiness** on the same backend. For a local test, start it
with `npm run dev` and use `http://localhost:3000` as `baseUrl`. A fresh login restores the
bearer token after a `401 Please sign in again` response. [Postman local environment variables](https://learning.postman.com/docs/use/send-requests/variables/environment-variables/)

```dotenv
INTERCOM_PILOT_UNIT_ID=REPLACE_WITH_RESIDENT_UNIT_ID
INTERCOM_STATION_ORIGIN=http://192.168.16.53
INTERCOM_STATION_USERNAME=admin
INTERCOM_STATION_PASSWORD=REPLACE_WITH_STATION_PASSWORD
```

Restart the local backend or recreate the EC2 `app` container with the updated settings.
Call `GET /api/mobile/intercom` with
the test resident bearer token. Press the gate bell while the HikCentral client is ringing.
The result should change from `stationStatus: "idle"` to `"ring"`. `"onCall"` means the
station is already in a call. `"unreachable"` means the backend could not read a valid state.

### Flutter foreground test

Use the same Sky Haven base URL and test resident as Postman. In the existing Flutter API
client, `Api.get('/intercom')` requests `GET /api/mobile/intercom` with the resident bearer
token. Poll about every two seconds while the resident's test screen is visible. Wait for
each request to finish before starting the next and stop polling when the screen closes.

```dart
final status = await Api.get('/intercom') as Map<String, dynamic>;
final gateRinging = status['stationStatus'] == 'ring';
```

Render **Gate bell ringing** while `gateRinging` is true and clear the indicator when the
state leaves `ring`. Use the `available` flag for call controls. In this pilot, the API can
return `available: false` and `stationStatus: "ring"` together. Other units and deployments
without pilot settings receive no `stationStatus` field. In the app, press the bell once,
verify the ring indicator appears, then let the call end and verify it clears. Background
rings, Answer, Hang Up, live video and two-way audio require the call integration described
in the [mobile handoff](HIKCENTRAL_MOBILE_INTERCOM.md).

## PC-only test

1. Sign in to `sky-haven-admin` as Super Admin, Admin, or Manager. Open `/api/intercom/status` on the same origin. Check for HTTP 200 and the unavailable JSON shown above. This confirms the project server's current authenticated readiness route.
2. Open `/dashboard/video-call` on the same origin. Use the camera button and grant browser permissions to test the PC's camera and microphone access.
3. To test the actual gate media on PC, keep the signed-in HikCentral Control Client open, press the `DS-KV6113-WPE1(C)` bell, and click **Answer** in the Control Client. Check that the gate video displays and that each side can hear the other. End the call there. The pilot already confirmed the station's `ring → onCall → idle` transitions in the Control Client.

## Addresses and configuration to obtain

1. Mobile app server address: `https://<sky-haven-host>` for an internet-accessible,
   TLS-enabled deployment, or `http://<admin-PC-LAN-IP>:3000` for a temporary local LAN
   test. The phone's `localhost` refers to the phone itself. Android emulator `10.0.2.2`
   reaches the host machine's loopback; it is not a physical phone address.
2. Private terminal address and HTTPS/RTSP ports; HikCentral host, OpenAPI version,
   gateway port, and terminal/camera resource identifier; media gateway host and codecs.
   Do not guess the RTSP channel or publish credentials in URLs, documentation, or logs.
3. Resident-to-unit and door/camera assignment, who may see the shared entrance, event
   routing, push infrastructure, expected LAN/internet use, and desired call behavior.
4. Store the OpenAPI key/secret and terminal credentials only in server-side secret
   configuration. Do not put them in the Flutter binary, source control, or responses.
   Do not expose a terminal's management, RTSP, or HikCentral API port directly to the
   internet. TLS, per-call authorization, short expiry, audit, and stream termination
   need to be implemented for actual media delivery.

## Remaining implementation

Obtain the vendor's installed-version integration guide and confirm call/stream capabilities.
Implement server-side OpenAPI signing and resource mapping, unit/call authorization, a media
gateway and mobile playback, then incoming call notifications and verified two-way audio if
required. Test first against a simulated gateway and isolated test data; hardware tests must
be explicitly targeted and should not unlock doors. Keep all video and AI processing disabled
until the authorization and media flows have been verified end to end.
