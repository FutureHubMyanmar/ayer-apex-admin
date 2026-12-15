# VIP requests for staff mobile

The Windows visitor-image watcher imports stable PNG files named `VIP` followed by 16 digits. New imports create a VIP request and one task assigned to every active staff member whose active staff type is Security or Manager (case-insensitive). With no matching staff, the task remains unassigned. The default location is Condo; it has no unit association until a unit is selected. Existing imported requests are not automatically reassigned.

Register the device using `POST /api/mobile/staff/fcm-token` with the staff bearer token and `{ "fcmToken": "...", "platform": "android" }`. Push messages have `data.type` equal to `VIP_REQUEST_ASSIGNED` and include `requestId`, `taskId`, `taskCode` and `status`. Firebase credentials, a registered device token and the push worker are required for delivery.

* `GET /api/mobile/staff/vip-requests` returns the authenticated staff member's assigned VIP tasks, including `requestId`, `requestCode`, `unit`, `status` and `imageUrl`.
* `PATCH /api/mobile/staff/vip-requests` accepts `{ "id": "<taskId>", "status": "In Progress" }`. Allowed statuses are `Pending`, `In Progress` and `Completed`.
* Fetch `imageUrl` using the same bearer token. Only staff assigned to the request can access the image. The image remains in the configured visitor image folder, so it must remain accessible to the server.
* `GET /api/mobile/staff/notifications` returns staff notifications, including `requestId` and the VIP notification type.

The mobile application must call these endpoints, render the image with its bearer token, and handle the VIP push type. The server does not update a separately deployed mobile application.
