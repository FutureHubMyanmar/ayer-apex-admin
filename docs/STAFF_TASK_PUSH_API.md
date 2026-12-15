# Staff task push API

The staff mobile client registers its device token with `POST /api/mobile/staff/fcm-token` using its staff Bearer token and JSON `{ "fcmToken": "...", "platform": "android" }`. Each staff member has one active token; a new registration replaces the previous token. The server mirrors the token in the existing `Setting` key for compatibility with older deployments.

When a task is created or updated with assigned staff, the task, inbox notification, and `PushDelivery` job are written in one database transaction. While the Node.js Next server is running, the worker started by instrumentation polls committed jobs every two seconds, retries failures up to five attempts, and sets the job to `SENT` or `FAILED`. Multiple workers claim jobs using database locks; `deliveryId` allows the mobile client to deduplicate retries. Delivery is at least once, not guaranteed, and `SENT` means FCM accepted the request, not that the phone displayed it. `PUSH_WORKER_ENABLED=false` disables the worker. Android notification channel: `service_tasks_v2`.

Configure Firebase Admin credentials on the server, and implement FCM permission, registration, token refresh, and notification handling in the mobile app. The existing authenticated `POST /api/mobile/staff/test-push` sends an actual test message. Do not share staff login tokens, FCM tokens, or Firebase credentials.

Apply migration `20261214050000_staff_push_outbox` before running updated code, following the project's ordered migration process; it copies existing staff tokens and keeps the settings intact. The worker requires a continuously running Node server and is not a reliable background worker on serverless infrastructure. No live FCM delivery is exercised by the automated tests.
