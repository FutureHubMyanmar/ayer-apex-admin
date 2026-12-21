# Sky Haven gate calls for Flutter

For Gate 620 → Mobile 640, use the [3CX mobile handoff](3CX_MOBILE_HANDOFF.md). The instructions below cover the separate Asterisk 6400 pilot.

## Local Wi-Fi test on the pilot PC

- Use Wi-Fi on 192.168.16.0/24 or a routed phone explicitly allowed by INTERCOM_EXTRA_CLIENTS. Use `https://192.168.16.137:8443` as the base URL. The pilot serves health, mobile login, me, home, intercom and the SIP socket only.
- Get the **public** `sky-haven-lan-ca.pem` from the operator. File SHA-256 is `197DF64E4AABD7C2C89C0A8CC1BC7282ED28FED468C0A9D24D2A578D611BF79C`. Trust it in the pilot build only for both the HTTPS client and SIP WebSocket client. The server certificate expires 2027-06-12 UTC. Never use a global accept-all callback or ship this test trust configuration in production.
- On native Flutter, load the PEM asset bytes into a dedicated dart:io SecurityContext with setTrustedCertificatesBytes. Use the context for the HTTP client. If the SIP package uses WebSocket.connect with its own HttpClient, supply a scoped HttpOverrides for that socket or inject a client with the same trust context. Keep hostname verification enabled. A browser without this CA may show a certificate warning.
- Verify `GET /health` returns HTTP 200 before logging in with the assigned A-1001 resident. Use `POST /api/mobile/login` with JSON fields `phone` and `password` and take `token` from its response. Use the existing resident credentials. The local server returns 403 for other residents on protected routes.

**Backend** `sky-haven-admin` · **Pilot** One approved resident, one unit, one phone, app in foreground.

The door station registers as 6100 and calls 6200. Asterisk rings indoor monitor 6200, browser 6300 and Flutter 6400 together for up to 30 seconds. The first answer wins. The phone shows gate video and exchanges audio with the visitor. The phone camera stays off.

Use a phone on the gate LAN or a VPN with routing to the PBX media address. Obtain the HTTPS base URL and a pilot resident login from the backend operator. The operator must enable the mobile overlay before this test. The browser demo at 127.0.0.1:8090 runs on the operator's PC. Never point the phone at that address or reuse 6300.

## 1. Obtain the receiver configuration

### Fixing GET 401 in the mobile pilot

Use the resident session automatically. Opening the URL in a browser address bar omits the Authorization header. For a manual test field that adds Bearer itself, paste only the raw token. Never log credentials, Authorization headers, tokens or SIP responses.

Example using Dio with the pilot CA already configured, no logging interceptors and the base URL above. Run login on sign-in only. Reuse the session for subsequent calls.

```dart
Future<Map<String, dynamic>?> signInAndPrepare(
  Dio dio, String phone, String password,
) async {
  final login = await dio.post<Map<String, dynamic>>(
    '/api/mobile/login',
    data: {'phone': phone, 'password': password},
    options: Options(followRedirects: false),
  );
  final token = (login.data?['token'] as String?)?.trim();
  if (token == null || token.isEmpty) throw StateError('Missing resident token');
  Options auth() => Options(
    followRedirects: false,
    headers: {'Authorization': 'Bearer $token'},
  );
  const path = '/api/mobile/intercom';
  final status = await dio.get<Map<String, dynamic>>(path, options: auth());
  if (status.data?['available'] != true) return null;
  final config = await dio.post<Map<String, dynamic>>(path, options: auth());
  return config.data;
}
```

If Dio throws, inspect only the request path, HTTP status and whether the header was present. Login 401 means check the assigned resident phone and app password. Intercom 401 means clear the stale session, sign in again and verify no interceptor replaces the header with an old token or adds Bearer twice. Stop after one retry. Use the returned sip.ticket for WSS only.

Use the existing authenticated Sky Haven HTTP client. Require a trusted HTTPS origin and disable redirects and body logging on the credential request. Both requests use the resident login token.

```http
GET /api/mobile/intercom HTTP/1.1
Authorization: Bearer <resident-token>
```

```json
{"available":true,"liveVideo":true,"twoWayAudio":true,"mode":"foreground"}
```

Show the Video Call entry when available. These flags describe configured capabilities. Show **Ready** only after SIP registration succeeds. A legacy response may include `stationStatus`. Never display an incoming call based on that field.

```http
POST /api/mobile/intercom HTTP/1.1
Authorization: Bearer <resident-token>
Content-Length: 0
```

No request body, unit ID or extension is needed. Example 200 response with placeholders

```json
{
  "mode": "foreground",
  "gateNumber": "6100",
  "ringSeconds": 30,
  "sip": {
    "uri": "sip:6400@condo.example",
    "authorizationUser": "6400",
    "password": "<mobile-only SIP password>",
    "webSocketUrl": "wss://condo.example/intercom/ws",
    "ticket": "<short-lived ticket>",
    "ticketExpiresAt": "2027-01-01T00:01:00.000Z"
  },
  "media": {"audio":"sendrecv","video":"recvonly","videoCodec":"H264","iceServers":[]}
}
```

| Result | Flutter action |
| --- | --- |
| GET 200 with available false | Hide or disable gate calling. Avoid polling. |
| HTTP 400 | Resident needs a linked unit. |
| HTTP 401 on REST | Restore the resident session or sign in again. |
| HTTP 403 | Account or unit is outside the pilot. Stop retries. |
| HTTP 503 | Operator must finish configuration. |
| WSS handshake 401 | Request a fresh ticket via POST and recreate the socket. |
| WSS 502 or 503 | Check proxy and PBX connectivity with the operator. |
| SIP 401 challenge | Let the library perform digest authentication. Persistent rejection requires operator review. |

## 2. Connect from Android or iOS

Use a single app-scoped SIP client. Suggested libraries are [sip_ua](https://pub.dev/packages/sip_ua) and [flutter_webrtc](https://pub.dev/packages/flutter_webrtc). Confirm compatibility with the app's Flutter SDK. In the current app the Video Call route in `lib/provider/router.dart` is commented out. Restore `/intercom`, add Video Call to the Home categories, and replace the placeholder in `lib/screen/videocall/index.dart`.

1. Start the receiver after authenticated Home loads. Keep it alive when navigating between foreground screens. Start with a fresh POST on each new connection.
2. Require the returned WSS host and port to match the trusted HTTPS API origin. Keep certificate validation enabled. Use WebSocket subprotocol `sip` and path `/intercom/ws`.
3. Pass `Authorization: Bearer <sip.ticket>` in the **HTTP WebSocket upgrade headers**. For sip_ua set `UaSettings.webSocketSettings.extraHeaders`. SIP message headers are a separate layer. Keep tokens out of URLs. The ticket lasts 60 seconds for establishing a socket. An established socket can continue beyond that time. The proxy caps streams at one hour.
4. Set WebSocket transport, `webSocketUrl`, `uri`, `authorizationUser`, `password`, `register = true` and the supplied ICE servers. Register with SIP digest. Keep this separate from the resident login and the WSS ticket.
5. Keep credentials in memory only. Disable SIP debug/info logging before creating the client, including WebSocket headers and SDP. Redact REST bodies, crash reports and analytics. The SIP password remains valid until the operator rotates it.
6. On disconnect use a fresh POST, bounded exponential backoff with jitter and a single active reconnect attempt. Avoid library retries with a stale ticket. On logout or account change unregister, stop the client, cancel retries, dispose media and clear all credentials. A second phone using 6400 will displace the first one.

## 3. Receive and answer

| Event | UI and signaling |
| --- | --- |
| Incoming SIP INVITE from the configured gate | Present one incoming screen with Answer and Decline. Deduplicate by SIP call ID. Start the ringtone. |
| Answer | Stop ringing, request microphone permission and recheck that the same call is still pending. Answer that SIP call with microphone audio and receive-only video. |
| Permission denied | Decline the phone leg and explain how to enable the microphone. Never transmit audio before Answer. |
| Remote media | Bind the remote video track to an initialized RTCVideoRenderer and route remote audio to the speaker or selected headset. Show audio-only status if video is missing. |
| Decline | Reject only this leg with SIP 486. Avoid global 603, which can cancel the other receivers. |
| Another receiver answered, CANCEL, failure or timeout | Stop ringing immediately, dismiss the incoming screen, clear the call ID and release tracks. Keep the registration. |
| Hang Up or remote BYE | End the active call, stop mic capture, detach media, return to Ready. |

For the answer, acquire a microphone-only stream and pass it into the SIP answer options. Preserve the offered video media section and negotiate `recvonly` for H.264. Avoid camera capture and voice-only presets that reject the video section. Verify WebRTC ICE, DTLS-SRTP, G.711 PCMU/PCMA audio and a decoded video frame on device. Asterisk passes H.264 through. The black preview before Answer is expected.

Android needs INTERNET, RECORD_AUDIO and MODIFY_AUDIO_SETTINGS with runtime microphone consent. On iOS add NSMicrophoneUsageDescription and NSLocalNetworkUsageDescription for LAN access. Handle interruptions and audio focus. A foreground SIP session alone cannot reliably wake a suspended or terminated app. Push delivery, native incoming-call integration and off-site TURN service are outside this pilot.

## 4. Acceptance checklist

- [ ] Signed-out, staff and unrelated resident accounts cannot provision a phone.
- [ ] Asterisk shows 6100, 6200, 6300 and 6400 together. No SIP secret appears in logs.
- [ ] Press the real bell once. All three receivers ring. Answer on Flutter and check that the other two stop.
- [ ] Verify moving gate video, visitor-to-phone sound and phone-to-visitor sound independently. Confirm no local camera capture.
- [ ] Repeat with the monitor answering first and then the browser answering first. Flutter dismisses both calls.
- [ ] Check phone decline, timeout, mic denial, network loss, reconnect and logout. Confirm a second call works.

Report the Myanmar local test time, platform, app version, SIP result code and which receiver rang. Do not send passwords, bearer headers, tickets or raw SDP. This pilot uses SIP for call events and controls. The proposed REST call-control and push APIs in older design documents are outside this contract.
