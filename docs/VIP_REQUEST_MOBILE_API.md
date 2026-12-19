# VIP Request List — staff mobile API

## Maintenance Requests နှင့် VIP Requests

| အဆင့် | Maintenance Requests | VIP Requests (ပုံမှ import လုပ်သော request) |
| --- | --- | --- |
| ဖန်တီးခြင်း | Resident သို့မဟုတ် office က ပြုပြင်ရန် request တင်သည်။ | Windows watcher က သတ်မှတ်ထားသော VIP ပုံအသစ်ကို တွေ့လျှင် request ဖန်တီးသည်။ |
| Approval | တာဝန်ရှိသူက approve လုပ်သောအခါ ရွေးထားသော service type တစ်ခုစီအတွက် task ဖန်တီးသည်။ | Import လုပ်ချိန်မှာ approve လုပ်ပြီးသား request နှင့် shared task တစ်ခု ဖန်တီးသည်။ |
| Assignment | တာဝန်ရှိသူက task အလိုက် သက်ဆိုင်ရာ staff သို့မဟုတ် technician ကို ရွေးပေးသည်။ | Active Security, Security Guard နှင့် Manager staff အားလုံးကို တူညီသော task သို့ auto assign လုပ်သည်။ ကိုက်ညီသူ မရှိလျှင် Unassigned ဖြစ်သည်။ |
| Completion | လုပ်ဆောင်ရမည့် task အားလုံး ပြီးလျှင် request ပြီးသည်။ | Shared task ကို တစ်ယောက်က Done နှိပ်ရုံဖြင့် ထို task ပြီးသည်။ အခြားလုပ်ဆောင်ဆဲ task ရှိသေးလျှင် request က In Progress ဖြစ်နေမည်။ |

## VIP mobile assignment workflow

### VIP Visitor

The Host field in the detail view identifies the camera source (Face or LPR). Manual and legacy events with no known source show a dash. The vip_visitor table keeps one row per request. Date uses capturedAt from the JSON event (ISO 8601), the Z-Tech CH channel filename timestamp in Myanmar time, or the image modification time. Prior imports retain their recorded date. Mobile assignment alerts include host and capturedAt.

For a plate-prefixed VIP image folder, set VIP_LPR_FOLDER to the final directory and VIP_LPR_SINCE to the activation time in ISO 8601. Files use PLATE_event.jpg or PLATE_event.png. Only active ALPR identities match. Use a separate directory for the VIP_ALPR_FOLDER JSON adapter. EV billing is independent.

### Project-local image folders

Set VIP_FACE_IMAGE_FOLDER=ftp/VIP and VIP_LPR_IMAGE_FOLDER=ftp/LPR/temporary in .env and restart the server. Either setting selects image-only mode instead of the identity-matching adapters below. Every direct JPEG or PNG in these folders is treated as a VIP event, even without a matching identity or JSON. Only put intended VIP captures here. Use a unique filename per event. Scans run every two seconds and skip previously imported paths. Renaming a file creates a new event. Keep originals for authenticated image downloads.

### Configure the Windows FTP watcher

**Z-Tech Face Save v9:** Set `ZTECH_VIP_FOLDER` to the final VIP folder, for example `//192.168.16.150/ftp/FACIAL/VIP`, accessible to the Windows account running Sky Haven. JPEG files such as `Example_image.jpg` are accepted. The text before the first underscore must match exactly one active VIP identity's display name, ignoring letter case and surrounding whitespace. The request links to that identity. Images with no match or multiple active matches are reconsidered on later scans. Each distinct final path feeds the existing request, task assignment, image and notification flow once. Pending, Guest and Strangers folders are outside this watch.

To skip old captures, set `ZTECH_VIP_SINCE` to the UTC activation time in ISO format. Without a cutoff all matching JPGs are eligible. Keep the JPGs on the share for image viewing. Restart Sky Haven after changing watcher settings. With Z-Tech enabled, the legacy filename-only input is disabled; independently configured FACE/ALPR metadata inputs remain available.

Set the FTP destination folders in the server's `.env` and restart after changing a folder. VIP matching uses active records in the VIP identity database table. Copy any previously configured `VIP_FACE_IDS` and `VIP_ALPR_PLATES` into this table when upgrading. Changes to the database list take effect on the next scan.

```dotenv
VIP_FACE_FOLDER="C:/CondoRequest/incoming/face"
VIP_ALPR_FOLDER="C:/CondoRequest/incoming/alpr"
```

Use one unique filename stem per device event (for example, camera ID plus event ID). Upload the image first, then publish the matching UTF-8 JSON file last by renaming a temporary file after transfer completes. Example pairs:

| Folder | Image | Matching file | JSON contents |
| --- | --- | --- | --- |
| face | `gate1-1042.jpg` | `gate1-1042.json` | `{"personId":"P-0017"}` |
| alpr | `gate2-781.png` | `gate2-781.json` | `{"plateNumber":"YGN/1A-2345"}` |

Either recognition folder enables identity matching and disables the legacy filename-only import. Each folder uses its own list and JSON field. Facial IDs are case-sensitive. Plates ignore letter case and surrounding whitespace; keep internal punctuation and region consistent. The scheduler checks every two seconds. A missing identity, missing metadata or empty list produces no request. Keep only pending events in the incoming folders when changing the lists: unmatched files are reconsidered on later scans. Keep imported images available for the dashboard and mobile image endpoint.

One matching image path creates one request. If both cameras report the same arrival, they create separate events. Devices that export only images need their recognition system or FTP adapter to supply the JSON identity.

```mermaid
flowchart TD
    F["Face / ALPR FTP folder + JSON"] --> M{"Recognized identity in its VIP list?"}
    M -->|Yes| V{"Image ready and header valid?"}
    M -->|No| Skip
    L["Legacy folder only: VIP + 16 digits + .png"] --> V
    V -->|No| Skip["Skip this scan"]
    V -->|Yes| I{"Path already imported?"}
    I -->|Yes| End["Skip duplicate"]
    I -->|No| R["Create VIP request and one shared task: Pending, High, Condo"]
    R --> List["Admin VIP Requests list"]
    R --> S{"Active Security, Security Guard or Manager staff?"}
    S -->|None| U["Task remains unassigned"]
    S -->|A, B and C| Assign["Assign the same task to A, B and C"]
    Assign --> Notice["Create inbox entry and queue VIP_REQUEST_ASSIGNED for each"]
    Assign --> Mobile["Signed-in staff open their assigned VIP list"]
    Mobile --> Done["A taps Done and sends PATCH with task ID and Completed"]
    Done --> Saved["Server commits shared task status and notifications"]
    Saved --> A["A receives success response"]
    Saved --> Peers["B and C each get an inbox entry and a queued VIP_TASK_COMPLETED push"]
    Peers --> Refresh["Mobile refreshes the VIP list and displays Completed"]
    Saved --> Bell["Admin bell records which staff member completed the task"]
    Bell --> Alert["Open dashboard shows a green popup on the next notification poll"]
    Saved --> All{"All non-cancelled tasks completed?"}
    All -->|Yes| Completed["Admin list shows request Completed"]
    All -->|No| Progress["Admin list shows request In Progress"]
```

Assignment အတွက် mobile login မလိုပါ။ ဖုန်းပေါ်တွင် push ရောက်ဖို့ device token မှတ်ပုံတင်ထားရမည်။ A ကို completion push ပြန်မပို့ပါ။ Dashboard ကို ဖွင့်ထားစဉ် notification အသစ်တွေ့လျှင် popup ကို ၅ စက္ကန့်ပြသည်။ နောက်မှ dashboard ဖွင့်လျှင် unread notification ကို bell ထဲတွင် ကြည့်နိုင်သည်။

## Sign in

Use the Sky Haven server origin reachable from the device for all paths below. Send JSON bodies with `Content-Type: application/json`.

`POST /api/mobile/staff-login`

```json
{"code":"<staff code, email or phone>","password":"<mobile password>"}
```

Read `token` from the successful response (`{ "token": "...", "staff": {...} }`). Send `Authorization: Bearer <token>` on every subsequent request, including image downloads.

## Load the list

`GET /api/mobile/staff/vip-requests` returns a JSON array containing up to 100 tasks. Parking staff receive their assigned tasks. Managers and Security staff can see the broader VIP list. The server sorts by request date, then task creation date, both newest first. Keep the response order when rendering. An empty array means there are no matching assignments. Search and pagination controls operate on the returned array.

Example response showing the fields needed for the list:

```json
[
  {
    "id": "task_47",
    "code": "WO-031",
    "requestId": "request_47",
    "requestCode": "VIP-047",
    "visitorName": "May Aye",
    "host": "Face",
    "location": "Condo",
    "capturedAt": "2026-12-15T04:38:00.000Z",
    "unit": "Condo",
    "description": "vip visitor",
    "assignedStaff": "Aye, Min",
    "priority": "High",
    "status": "Pending",
    "date": "2026-12-15",
    "createdAt": "2026-12-15 11:08 AM",
    "imageUrl": "/api/vip-requests/request_47/image"
  }
]
```

| Screen field | Value |
| --- | --- |
| No. | Position in the filtered list, starting at 1 |
| Image | Fetch `imageUrl` from the server origin with the staff bearer header. Render the JPEG or PNG bytes, or show a placeholder for a missing image (404). |
| Visitor ID | Display `requestCode`. Use `requestId` to match an incoming notification. |
| Name | Display `visitorName`. The server uses the text before the first underscore in the original image filename (e.g. `May Aye_CH1_photo.jpg` → `May Aye`). If the prefix is missing, it falls back to the linked VIP identity. Show a dash when null. |
| Location | Display the current task’s `location`, for example `Condo`. Show a dash if empty. |
| Description, priority, status | `description`, `priority`, `status` |

Show `host` and `assignedStaff` only in the detail view.
| Date | Convert `capturedAt` from ISO UTC to Asia/Yangon. |

## Update status

`PATCH /api/mobile/staff/vip-requests` accepts the task ID from the list row's `id` field.

```json
{"id":"task_47","status":"In Progress"}
```

A successful response contains `{"id":"task_47","status":"In Progress"}`. Refresh the list after saving. The endpoint accepts `Pending`, `In Progress`, `Completed`, and `Done`. The server normalizes `Done` to `Completed`. All assignees share the same task status. Closed tasks generally reject further updates. Parking completion retries return the existing bill.

## Complete a Parking task

Use the existing `GET /api/mobile/staff/vip-requests` and `PATCH /api/mobile/staff/vip-requests` endpoints.

1. Sign in with a staff account whose active Staff Type is `Parking`.
2. Load the list and find an assigned row with `location: "Parking"`. Parking rows also include `plateNumber`, `parkingStatus`, `parkingBillId`, and `parkingAmount`. Before billing, the latter two fields are `null`.
3. When the user taps **Complete Parking**, send the list row's work-order `id` and `status: "Done"`. Parking tasks do not use `In Progress`. The request body needs only these two fields. The server sets the amount.

```http
PATCH /api/mobile/staff/vip-requests
Authorization: Bearer <staff token>
Content-Type: application/json

{"id":"task_47","status":"Done"}
```

Example successful response for a vehicle from `LPR\VIP`.

```json
{
  "id": "task_47",
  "status": "Completed",
  "parkingBillId": "bill_47",
  "parkingAmount": 0,
  "parkingStatus": "Done"
}
```

| LPR source | Server-assigned parking amount |
| --- | ---: |
| `LPR\VIP` or the configured VIP folder | 0 Ks |
| `LPR\Allowlist` | 2,000 Ks |

Use `parkingStatus` for the Parking UI. Treat `parkingAmount: 0` as a valid saved amount. Refresh the list after success to display the persisted bill ID and amount. Staff can retry the same completion request after a timeout. The server returns the existing bill for that task, including its original amount.

**Billing & Finance > Parking Bills** displays the saved record. `status: "Completed"` refers to the work order. Completing a parking task creates its bill as `Paid`. Retrying completion returns the existing bill and preserves its saved payment status.

## Receive assignments

When an assignee marks a VIP task completed, the other assignees receive a `VIP_TASK_COMPLETED` inbox entry and push (device registration required for delivery). The completing staff member receives the PATCH response. On this push, refresh the list and match `data.taskId` to the row ID. The payload also includes `requestId`, `taskCode` and `status: "Completed"`.

A new VIP image import creates a shared task. Parking imports assign it to active staff with the active Parking staff type. Other imports assign it to active staff with the active Security, Security Guard, or Manager staff type. Requests without an assigned task can appear on the dashboard while the staff mobile list is empty. Earlier imports are not automatically reassigned.

1. Register the device after staff sign-in using `POST /api/mobile/staff/fcm-token` with `{"fcmToken":"<device token>","platform":"android"}`. Register again when the device token changes.
2. On a push with `data.type` equal to `VIP_REQUEST_ASSIGNED`, refresh the VIP list. Use `data.taskId` to select the row by `id` when the user opens the notification. The push also includes `requestId`, `taskCode` and `status`. Delivery requires configured Firebase credentials and a running push worker.
3. To load the inbox, call `GET /api/mobile/staff/notifications`. Read the `notifications` array and match VIP entries by `type` and `requestId`. Mark one notification as read with `PATCH /api/mobile/staff/notifications` and `{"id":"<notification id>"}`.

## Handle errors

| HTTP status | Mobile action |
| --- | --- |
| 400 | Show the API's `error` message. Check the submitted fields or refresh a task that has already closed. |
| 401 | Prompt the staff member to sign in again. |
| 404 on status update | Refresh the list. The VIP task could not be found in this staff member's assignments. |
| 404 on image download | Show a placeholder. The image may be unavailable or the request inaccessible. |
