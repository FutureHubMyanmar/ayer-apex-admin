# VIP Visitor | Notification and detail for Manager and Security

**Mobile requirement · View only**

Manager နဲ့ Security ဝန်ထမ်းတွေက VIP Visitor အသစ်ဝင်လာတဲ့အခါ ဖုန်းမှာ notification ရပါမယ်။ Notification သို့မဟုတ် inbox ထဲက စာကို နှိပ်ရင် သက်ဆိုင်ရာ ဧည့်သည်ရဲ့ပုံနဲ့ အချက်အလက်တွေကို ဖွင့်ပြပါ။ ကြည့်ပြီးရင် Back နဲ့ ပြန်ထွက်နိုင်ပါတယ်။ လုပ်ငန်းအဆင့်ပြောင်းဖို့ ခလုတ် မလိုပါဘူး။

**Staff login → Register device → Receive VIP alert → Tap → View visitor detail**

The mobile screen is read-only. Show one arrival alert per visitor event. Ignore workflow fields in the server response. Opening or closing the detail screen must leave the visitor record unchanged.

## 1. API list

Use the backend origin as the base URL. The temporary Wi-Fi test URL is `http://192.168.0.143:8787` while the local gateway is running. Use test accounts on trusted Wi-Fi and HTTPS for deployment. The existing Flutter helper `_uri()` already adds `/api/mobile`.

| Method | Path from server origin | Purpose |
| --- | --- | --- |
| POST | `/api/mobile/staff-login` | Sign in and save the staff session token. |
| POST | `/api/mobile/staff/fcm-token` | Register this phone after login and whenever its FCM token changes. |
| GET | `/api/mobile/staff/notifications` | Load the inbox on sign-in, resume or push receipt. |
| GET | `/api/mobile/staff/vip-requests` | Fetch the signed-in staff member’s VIP records and find the selected visitor. |
| GET | `/api/vip-requests/{requestId}/image` | Download the visitor image from the same server. |
| POST | `/api/mobile/staff-logout` | End the staff session and clear local visitor data. |

Use `Content-Type: application/json` for JSON bodies. After login, send `Authorization: Bearer <staff_token>` on every request, including image downloads. The server identifies the staff member from this token.

## 2. Sign in and register the device

**POST /api/mobile/staff-login** accepts a staff code, email or phone number.

```json
{"code":"<staff code, email or phone>","password":"<mobile password>"}
```

Save the returned `token` and `staff`. Read `staff.staffType` for the staff type name (for example, `"Manager"`, `"Security"` or `"Security Guard"`). It is `null` if no type is linked. The server determines VIP access.

Request notification permission and obtain the device token from Firebase project `sky-heven-service`. Keep Firebase Admin credentials on the backend.

**POST /api/mobile/staff/fcm-token**

```json
{"fcmToken":"<device FCM token>","platform":"android"}
```

Use `ios` for iPhone. Expect `{"ok":true,"message":"FCM token registered"}`. Android uses channel `service_tasks_v2`. The latest registration replaces the previous token for that staff account. Logout currently leaves the FCM registration in backend storage. Use separate test phones for separate accounts.

## 3. Receive and open a VIP arrival

The Face and LPR importer sends an arrival notification to active staff whose active staff type is `Manager`, `Security` or `Security Guard`. A manually created Admin record alone does not trigger this broadcast in the current backend.

The example shows the fields needed for navigation. The server may include additional fields. Treat the incoming event type as routing metadata and keep it off the screen.

```json
{
  "notification": {
    "title": "New VIP Visitor",
    "body": "VIP-076: ZNK · Face · Condo · 2026-12-15 18:09:47 MMT"
  },
  "data": {
    "deliveryId": "delivery_76",
    "requestId": "request_76",
    "requestCode": "VIP-076",
    "visitorName": "ZNK",
    "host": "Face",
    "location": "Condo",
    "capturedAt": "2026-12-15T11:39:47.000Z"
  }
}
```

1. Handle foreground arrivals, background taps, cold starts and local notification taps. Avoid a duplicate alert when the OS has already displayed it. Use `deliveryId` to deduplicate retries when present.
2. On a VIP arrival tap, retain `data.requestId`. For an inbox tap, use the entry’s `requestId`. The inbox entry’s own `id` identifies the notification.
3. Require staff sign-in. Fetch `GET /api/mobile/staff/vip-requests` and match the row by `requestId`. Display only the current account’s returned data.
4. If the record is missing, show “Visitor details unavailable” and offer Refresh. The API returns the latest 100 accessible records, newest capture first. There is no separate mobile detail endpoint.

## 4. Visitor detail

Example of the relevant fields from the VIP list response

```json
[
  {
    "requestId":"request_76",
    "requestCode":"VIP-076",
    "visitorName":"ZNK",
    "location":"Condo",
    "host":"Face",
    "description":"vip visitor",
    "capturedAt":"2026-12-15T11:39:47.000Z",
    "imageUrl":"/api/vip-requests/request_76/image"
  }
]
```

| Detail field | Display |
| --- | --- |
| Image | Resolve `imageUrl` against the trusted backend origin. Use the staff bearer header. Show a placeholder on 404. |
| Visitor ID | `requestCode`, for example `VIP-076` |
| Name | `visitorName`, or a dash when missing |
| Location | `location` |
| Host | `host`, either Face or LPR |
| Description | `description` |
| Date | Convert `capturedAt` to Myanmar time. The example is `2026-12-15 18:09:47 MMT`. |

The image URL starts with `/api/vip-requests/`. Do not add the mobile prefix. If the session expires, ask the user to sign in again before loading visitor information.

## 5. Inbox and testing

`GET /api/mobile/staff/notifications` returns `notifications`, `latest` and `unreadCount` for the latest 50 entries. The inbox provides a way to reopen visitor details even if the phone missed the push.

- [ ] Sign in on separate Manager and Security phones. Confirm FCM registration on each.
- [ ] In a test environment, add one uniquely named JPEG to `ftp/VIP` and another to `ftp/LPR/temporary`. Each image can alert every eligible staff member.
- [ ] Verify one arrival alert per image on each phone. Test foreground, background and cold-start taps.
- [ ] Verify that push and inbox taps open the same visitor, with the correct photo, name and Myanmar time.
- [ ] Check that the screen shows visitor information and Back navigation only. Confirm that viewing a visitor sends no update to the VIP record.
- [ ] Confirm an account without access cannot view the visitor or download the image.
