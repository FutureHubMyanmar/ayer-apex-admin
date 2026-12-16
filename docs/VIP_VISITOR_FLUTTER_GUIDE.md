# VIP Visitor | Flutter integration guide

**အဓိက ပြင်ဆင်ရမယ့်အချက်** — Flutter app ရဲ့ ပုံမှန် Service Requests ကို ဆက်ထားပြီး VIP Visitor စာရင်းနဲ့ status ပြောင်းဖို့ `/api/mobile/staff/vip-requests` ကို သီးသန့်ချိတ်ပါ။ ပုံဖတ်တာ၊ request ဖန်တီးတာနဲ့ ဝန်ထမ်းတာဝန်ခွဲတာကို server က လုပ်ပေးပါတယ်။

## 1. What to change in Flutter

The checked Flutter project is `C:\sky-haven-mobile`. The dashboard calls this feature **Visitor → VIP Visitor**. The API still uses **vip-requests**.

| File under `lib/role/service/service/` | Current behavior | Work for VIP Visitor |
| --- | --- | --- |
| `api.dart` | Reads and updates general tasks using `/staff/requests`. Already supports staff login, FCM registration and inbox calls. | Add separate VIP list and update methods. Use `_uri('/staff/vip-requests')` for both. |
| `notification_service.dart` | Recognizes `VIP_REQUEST_ASSIGNED` for notification presentation. | Refresh the VIP list for both VIP event types. When tapped, open the matching task. |
| VIP Visitor screen | Dedicated endpoint integration is pending. | Show the image, Visitor ID, Name, Location, description, capture time and status. Show Host (Face or LPR) and assigned staff only in the detail view. |

**Keep these IDs separate.**

| Field | Use |
| --- | --- |
| `id` on a VIP list row | Work order ID. Send this in a status PATCH. Equals push `data.taskId`. |
| `requestId` | Parent request ID. Match inbox entries and load the visitor image. |
| `requestCode` | Human-readable Visitor ID, for example `VIP-076`. |
| `id` on an inbox entry | Notification ID. Use only for marking that entry read. |

## 2. Connection and sign-in

All paths below start at the server origin. The Flutter helper `_uri()` already prefixes `/api/mobile`. Pass only the part after that prefix.

For a physical phone, use a reachable backend address. A development server bound to `127.0.0.1` is accessible only on the host computer. On a trusted development LAN, the project provides `npm run dev:host`. Configure the phone with the computer's LAN address and port 3000. Use HTTPS for deployed environments.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/mobile/staff-login` | Obtain the staff bearer token |
| GET | `/api/mobile/staff/vip-requests` | List the signed-in staff member's VIP tasks |
| PATCH | `/api/mobile/staff/vip-requests` | Change a shared task's status |
| GET | `/api/vip-requests/{requestId}/image` | Fetch JPEG or PNG bytes |
| POST | `/api/mobile/staff/fcm-token` | Register the device for push |
| GET | `/api/mobile/staff/notifications` | Read the staff inbox |
| PATCH | `/api/mobile/staff/notifications` | Mark an inbox item read |

Send this JSON to the login endpoint. The code field accepts a staff code, email or phone number. The staff profile must be active and have a mobile password.

```json
{"code":"<staff code>","password":"<mobile password>"}
```

Read `token` from the login response. Include `Authorization: Bearer <token>` on all subsequent requests, including image downloads. Set `Content-Type: application/json` for JSON bodies. The FCM device token is separate from the staff login token.

## 3. List and display VIP visitors

**GET** `/api/mobile/staff/vip-requests`

Returns a JSON array of up to 100 assigned tasks, newest capture first. Keep the server order. An empty array means there are no matching assignments. Filter locally within those results. The following example shows selected fields with illustrative IDs.

```json
[
  {
    "id": "task_76",
    "code": "WO-081",
    "requestId": "request_76",
    "requestCode": "VIP-076",
    "visitorName": "May Aye",
    "host": "Face",
    "location": "Condo",
    "capturedAt": "2026-12-15T11:39:47.000Z",
    "imageUrl": "/api/vip-requests/request_76/image",
    "description": "vip visitor",
    "assignedStaff": "Staff A, Staff B",
    "priority": "High",
    "status": "Pending"
  }
]
```

| Screen column | Display rule |
| --- | --- |
| No. | Row position starting at 1 |
| Image | Authenticated image from `imageUrl`. Show a placeholder when missing. |
| Visitor ID | `requestCode` |
| Name | Display `visitorName`. The server uses the text before the first underscore in the original image filename (e.g. `May Aye_CH1_photo.jpg` → `May Aye`). If the prefix is missing, it falls back to the linked VIP identity. Show a dash when null. |
| Location | Display the current task’s `location`, for example `Condo`. Show a dash if empty. |
| Description | `description` |
| Date ↓ | Parse `capturedAt` as ISO UTC. Display in Asia/Yangon. The sample becomes `2026-12-15 18:09:47` MMT. |

The image path starts with `/api/vip-requests/`, outside the mobile API prefix. Resolve it against the same trusted server origin. Send the token only to that origin.

```dart
// Inside api.dart, using the existing _uri helper.
final listUri = _uri('/staff/vip-requests');
final imageUri = listUri.resolve(row['imageUrl'] as String);
if (imageUri.origin != listUri.origin) {
  throw StateError('Unexpected VIP image origin');
}
final image = await http.get(imageUri, headers: {
  'Authorization': 'Bearer $token',
});
// For HTTP 200, render image.bodyBytes with Image.memory.
```

## 4. Update a shared task

**PATCH** `/api/mobile/staff/vip-requests`

```json
{"id":"task_76","status":"In Progress"}
```

The successful response contains the same task ID and saved status. Accepted inputs are `Pending`, `In Progress` and `Completed`. Disable repeat submissions while saving and refresh the list afterwards. All assignees share one task. If one person completes it, the other assignees receive a completion event. Do not offer updates on a closed task.

## 5. Notifications and navigation

1. After staff login, register the device with **POST** `/api/mobile/staff/fcm-token`. Repeat when the token changes.

   ```json
   {"fcmToken":"<device FCM token>","platform":"android"}
   ```

2. On either event below, refresh the list. Use `data.taskId` to find the row by `id` when opening the notification. If the task is outside the latest 100 results or inaccessible, show the refreshed list with a short message.

| Push `data.type` | Recipient | Action |
| --- | --- | --- |
| `VIP_REQUEST_ASSIGNED` | Assigned staff | Open the incoming VIP task. Assignment data includes `requestCode`, `visitorName`, `location`, `host` and `capturedAt`. An unknown name is an empty string in FCM data. |
| `VIP_TASK_COMPLETED` | Other assignees | Refresh and show the completed status. Read the source and time from the list. |

Example assignment push data

```json
{
  "type": "VIP_REQUEST_ASSIGNED",
  "taskId": "task_76",
  "taskCode": "WO-081",
  "requestId": "request_76",
  "requestCode": "VIP-076",
  "visitorName": "May Aye",
  "location": "Condo",
  "host": "Face",
  "capturedAt": "2026-12-15T11:39:47.000Z",
  "status": "Pending"
}
```

3. Fetch **GET** `/api/mobile/staff/notifications`. Read the `notifications` array, match VIP entries by `type` and `requestId`, and use `readAt` to identify unread entries. The response also includes `latest` and `unreadCount` for the returned inbox window.
4. Send **PATCH** `/api/mobile/staff/notifications` with the notification ID.

   ```json
   {"id":"notification_92"}
   ```

   **Always include a nonempty ID for a single item.** An omitted or empty ID marks all unread notifications for that staff member as read.

The inbox and task list work independently of push delivery. Firebase Admin credentials belong on the backend only. The mobile build needs its Firebase client configuration for the same project. Configure the server with `FIREBASE_SERVICE_ACCOUNT` or a private `serviceAccountKey.json` in the backend project root. Restart after a configuration change. For Android the channel is `service_tasks_v2`. Test with a new image after registering the device.

## 6. Backend image import

The current Windows project uses these settings in `.env`. Restart the server after changing paths.

```dotenv
VIP_FACE_IMAGE_FOLDER="ftp/VIP"
VIP_LPR_IMAGE_FOLDER="ftp/LPR/temporary"
```

- These folders are treated as preselected VIP inputs. Every eligible JPEG or PNG directly inside either folder can create a VIP request without JSON or a registered identity. Keep unrelated captures outside both folders.
- The watcher polls every two seconds. Use a unique final path for each event. Repeated scans skip already imported paths. Renaming or moving a file can create another request. Keep imported files available for image downloads.
- The filename timestamp is interpreted in Myanmar time when recognized. The fallback is the file modification time.
- The server creates a request, a linked `vip_visitor` row, and one shared work order. Active staff whose active type is Manager, Security or Security Guard receive assignments and inbox entries. Earlier imports are not reassigned automatically.
- The phone does not upload camera images or create requests. The list shows only tasks assigned to the signed-in staff member.

## 7. Error handling and acceptance checks

| Result | Mobile behavior |
| --- | --- |
| 400 | Show the server's `error` message and refresh if another assignee closed the task. |
| 401 | Ask the staff member to sign in again. |
| 404 on image | Show a placeholder. |
| 404 on task update | Refresh the list. The task may no longer be assigned to this user. |
| Network or server error | Preserve the last list, show retry and refresh before repeating a status change. |

Use a test environment and test staff for these checks. Each fresh image can notify all eligible staff.

- [ ] Import one Face capture and one LPR capture. Confirm Location, Myanmar time and image in the list. Check Host in the detail view on both phones.
- [ ] Check that another scan creates no duplicates and an unassigned staff member cannot fetch the image.
- [ ] Change the status on one phone and refresh the other. Confirm both display the same task status.
- [ ] Complete the task and verify the other assignee's inbox. Mark one entry read without clearing other unread entries.
- [ ] With Firebase configured, verify foreground, background and notification-tap behavior on a registered device.