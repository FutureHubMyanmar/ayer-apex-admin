# Sky Haven mobile Access Control

### Flutter Dio pilot example

Use a resident token from the port 3000 backend. Disable URL rewriting, logging of credentials, redirects and automatic retries. Send once on explicit confirmation.

```dart
Future<bool> sendDoorCommand(Dio pilot, String token, String action) async {
  if (action != 'open' && action != 'close') throw ArgumentError('Invalid action');
  final uri = Uri.http('192.168.16.145:3000', '/api/mobile/access-control/door');
  final response = await pilot.postUri<Map<String, dynamic>>(
    uri,
    data: {'action': action},
    options: Options(
      followRedirects: false,
      headers: {'Authorization': 'Bearer $token'},
    ),
  );
  return response.data?['accepted'] == true;
}
```

For DioException inspect only `e.requestOptions.uri.origin`, `e.requestOptions.uri.path`, status and error code. HTTP 503 with `details.code == DOOR_ORIGIN_REQUIRED` means the request was blocked before dispatch. Fix the URL before any new tap. To check the authenticated path without actuating hardware, POST an empty JSON object `{}` to the port 3000 door URL. Expect 400 with “Expected open or close” after authentication and configuration checks.

The pilot uses `http://192.168.16.145:3000/api/mobile/access-control/door`. Match the host to the admin server LAN IP. HTTP requires an explicit HTTP NEXTAUTH_URL on port 3000 and exposes bearer tokens and commands to network observers. Use only on an isolated trusted network. Prefer HTTPS on port 3000 for deployment. Port 8443 no longer serves door commands.

Sign in via POST /api/mobile/login with phone and password on the same origin. Each command checks the current unit assignment of the signed-in resident independently of SIP and call state.

```http
POST /api/mobile/access-control/door HTTP/1.1
Authorization: Bearer <resident-token>
Content-Type: application/json

{"action":"open"}
```

Send `{"action":"close"}` for Close. Never send an access level, door ID, SIP ticket or HikCentral credentials. HTTP 200 with `{"action":"open","accepted":true}` means the controller acknowledged the command. Display “Command accepted”. Physical door position requires separate sensor feedback. Close may only re-lock the latch.

On 400 check the JSON, on 401 sign in again, on 403 check pilot assignment, on 429 wait at least five seconds. On 503 hide controls. On 502 or timeout the outcome is unknown. Check the actual door and never replay automatically.

### Operator setup in sky-haven-admin

1. Confirm the correct door under HikCentral Access Control and obtain its access point index code from the authorized OpenAPI door list. Do not assume it matches the visitor access level, device IP, room or SIP number.
2. Verify the installed OpenAPI version supports [door control](https://qhub.md/upload/iblock/ce0/4rz6pxxg6l5rx3aoejhzugdj49p08f9s/OpenAPI.pdf#page=331), type 2 open and type 1 close. Confirm safe latch behavior and emergency egress with the operator. Do not use this pilot for motorized gates.
3. Verify the configured INTEGRATION_HIKCENTRAL_* account has permission for the intended door only, the HTTPS certificate covers the origin and the server trusts its CA. Set HIKCENTRAL_PILOT_DOOR_UNIT_ID to the database ID of the authorized unit. All active residents assigned to it with mobile access can use this door. Keep the feature disabled until verified.
4. Set HIKCENTRAL_PILOT_DOOR_INDEX_CODE to the verified code and HIKCENTRAL_PILOT_DOOR_ENABLED=true in the admin environment. Run one admin instance on port 3000 (for local testing, `npm run dev:host -- -p 3000`). Cooldown is per process. Restart any older 8443 intercom process between calls to retire its old door route.
5. Test with someone at the door. Verify access logs and re-locking. To disable, set the flag false and restart the pilot.

