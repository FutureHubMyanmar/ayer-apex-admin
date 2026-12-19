# Sky Haven mobile Access Control

### Flutter Dio pilot example

Keep the main app client for bills, controls, and requests. Use a dedicated Dio instance with the pilot CA for this function. Pass the raw resident token from the HTTPS login. Do not attach a base URL rewriting interceptor, a retry interceptor or a request logger. Call once on explicit confirmation only.

```dart
Future<bool> sendDoorCommand(Dio pilot, String token, String action) async {
  if (action != 'open' && action != 'close') throw ArgumentError('Invalid action');
  final uri = Uri.https('192.168.16.145:8443', '/api/mobile/access-control/door');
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

For DioException inspect only `e.requestOptions.uri.origin`, `e.requestOptions.uri.path`, status and error code. HTTP 503 with `details.code == DOOR_HTTPS_REQUIRED` means the request was blocked before dispatch. Fix the URL before any new tap. To check the authenticated path without actuating hardware, POST an empty JSON object `{}` to the HTTPS door URL. Expect 400 with “Expected open or close” after authentication and configuration checks.

For the A-1001 pilot send door commands to `https://192.168.16.145:8443/api/mobile/access-control/door`. Match the host to `INTERCOM_LAN_IP` in the root `.env` and the server certificate. The HTTP development server on port 3000 rejects door commands. Use the trusted pilot CA and resident login on 8443. Never retry an old command after changing origin.

Use POST /api/mobile/login with phone and password. Use the returned token on the same trusted HTTPS origin. This route works on the HTTPS admin backend independently of SIP. The shared 8443 test server still requires its existing intercom setup and accepts door logins from active residents in the configured unit when door control is enabled. Intercom access remains separately restricted. Require a deliberate tap and confirmation for each command. Disable automatic retries and duplicate taps. This endpoint is independent of call state. Each command checks the current unit assignment of the signed-in resident, including outside a call.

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
4. Set HIKCENTRAL_PILOT_DOOR_INDEX_CODE to the verified code and HIKCENTRAL_PILOT_DOOR_ENABLED=true in the pilot server environment. Restart the single 8443 pilot process between calls using `node --env-file=.env --import tsx scripts/intercom-lan.ts`. Leave other instances disabled. Cooldown is per process.
5. Test with someone at the door. Verify access logs and re-locking. To disable, set the flag false and restart the pilot.

