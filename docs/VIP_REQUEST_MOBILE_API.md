# VIP Request List — staff mobile API

## Maintenance Requests နှင့် VIP Requests

| အဆင့် | Maintenance Requests | VIP Requests (ပုံမှ import လုပ်သော request) |
| --- | --- | --- |
| ဖန်တီးခြင်း | Resident သို့မဟုတ် office က ပြုပြင်ရန် request တင်သည်။ | Windows watcher က သတ်မှတ်ထားသော VIP ပုံအသစ်ကို တွေ့လျှင် request ဖန်တီးသည်။ |
| Approval | တာဝန်ရှိသူက approve လုပ်သောအခါ ရွေးထားသော service type တစ်ခုစီအတွက် task ဖန်တီးသည်။ | Import လုပ်ချိန်မှာ approve လုပ်ပြီးသား request နှင့် shared task တစ်ခု ဖန်တီးသည်။ |
| Assignment | တာဝန်ရှိသူက task အလိုက် သက်ဆိုင်ရာ staff သို့မဟုတ် technician ကို ရွေးပေးသည်။ | Active Security နှင့် Manager staff အားလုံးကို တူညီသော task သို့ auto assign လုပ်သည်။ ကိုက်ညီသူ မရှိလျှင် Unassigned ဖြစ်သည်။ |
| Completion | လုပ်ဆောင်ရမည့် task အားလုံး ပြီးလျှင် request ပြီးသည်။ | Shared task ကို တစ်ယောက်က Done နှိပ်ရုံဖြင့် ထို task ပြီးသည်။ အခြားလုပ်ဆောင်ဆဲ task ရှိသေးလျှင် request က In Progress ဖြစ်နေမည်။ |

## VIP mobile assignment workflow

```mermaid
flowchart TD
    F["VISITOR_IMAGE_FOLDER"] --> V{"VIP + 16 digits + .png, valid PNG header, and file ready?"}
    V -->|No| Skip["Skip this scan"]
    V -->|Yes| I{"Path already imported?"}
    I -->|Yes| End["Skip duplicate"]
    I -->|No| R["Create VIP request and one shared task: Pending, High, Condo"]
    R --> List["Admin VIP Requests list"]
    R --> S{"Active Security or Manager staff?"}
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

`GET /api/mobile/staff/vip-requests` returns a JSON array containing up to 100 tasks assigned to the signed-in staff member, newest **task creation time** first. Keep the response order when rendering. An empty array means there are no matching assignments. Search and pagination controls operate on the returned array.

Example response showing the fields needed for the list:

```json
[
  {
    "id": "task_47",
    "code": "WO-031",
    "requestId": "request_47",
    "requestCode": "REQ-047",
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
| Image | Fetch `imageUrl` from the server origin with the staff bearer header. Render the PNG bytes, or show a placeholder for a missing image (404). |
| Request ID | Display `requestCode`. Use `requestId` to match an incoming notification. |
| Unit | Display `unit`. The server returns `Condo` when no unit is linked. |
| Description, assigned staff, priority, status | `description`, `assignedStaff`, `priority`, `status` |
| Date | `date` is the task date. `createdAt` is the formatted task creation date and time. |

## Update status

`PATCH /api/mobile/staff/vip-requests` accepts the task ID from the list row's `id` field.

```json
{"id":"task_47","status":"In Progress"}
```

A successful response contains `{"id":"task_47","status":"In Progress"}`. Refresh the list after saving. Accepted status values are `Pending`, `In Progress` and `Completed`. All assignees share the same task status. A closed task rejects further updates.

## Receive assignments

When an assignee marks a VIP task completed, the other assignees receive a `VIP_TASK_COMPLETED` inbox entry and push (device registration required for delivery). The completing staff member receives the PATCH response. On this push, refresh the list and match `data.taskId` to the row ID. The payload also includes `requestId`, `taskCode` and `status: "Completed"`.

A new image import creates one shared VIP task for all active staff whose active staff type is Security or Manager. Requests without an assigned task can appear on the dashboard while the staff mobile list is empty. Earlier imports are not automatically reassigned.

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
