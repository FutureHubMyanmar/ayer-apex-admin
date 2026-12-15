# VIP Request List — staff mobile API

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
