# Hikvision intercom integration: current status and proposed flow

This document is an integration plan, not a claim that video or calling works.
The existing Sky Haven admin and resident mobile video-call screens are placeholders.
The readiness endpoints below always report unavailable until a separately implemented,
authorized media and call service is installed and verified. No terminal is contacted.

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
  QR[DS-K1109DKFB-QR reader] -->|RS-485, compatibility to verify| T[DS-K1T673TDWX terminal]
  PALM[DS-KAB673-P palm module] -->|USB| T
  T -->|private LAN: device integration| H[HikCentral Professional / OpenAPI]
  T -->|private media network, verified stream| G[Media gateway]
  H -->|signed API events and resources| S[Sky Haven backend]
  S -->|authorized call state| A[Admin dashboard]
  S -->|resident bearer token; unit-scoped call| M[Resident mobile app]
  G -->|short-lived authorized WebRTC session| M
  M -.->|two-way audio only after compatibility verified| G
  G -.->|supported audio transport| T
  S -.->|optional, explicit purpose and consent| AI[OpenAI service]
```

The actual media path may use HikCentral rather than a direct device stream; confirm against
the installed OpenAPI version. A preview URL is not itself an interactive video call. For
two-way calls, verify terminal initiation/routing, supported talk protocol and codecs, signaling,
WebRTC gateway behavior, mobile push/answer/end, and whether the terminal can select a unit.
OpenAI is not needed to relay video; no footage or biometric data is sent to an AI service by
this implementation. Define a separate use case and authorization before any AI integration.

## Implemented readiness APIs

Both endpoints return `Cache-Control: no-store`. Their response is deliberately fixed:

```json
{"available":false,"liveVideo":false,"twoWayAudio":false,"reason":"Intercom service is not connected."}
```

* Admin: `GET /api/intercom/status` with an active NextAuth session and Super Admin,
  Admin, or Manager role.
* Mobile: `GET /api/mobile/intercom` with the existing resident bearer token; the
  resident must be active and linked to a unit.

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

These APIs do not call HikCentral, authenticate a terminal, issue playback URLs, start
calls, provide incoming notifications, or open doors. In particular, a `false` response
is not proof of the device's online/offline state.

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
