# Before and after photos for staff tasks

Use the staff bearer token from POST /api/mobile/staff-login. The dashboard email and password belong to a separate web session. Use HTTPS outside isolated local testing.

## Upload

Send PATCH or POST to /api/mobile/staff/requests. Use the work order id returned by GET /api/mobile/staff/requests?all=true, not the parent requestId.

1. When starting work, send status `In Progress` and `startPhoto`.
2. When finishing work, send status `Done` or `Completed` and `completionPhoto`. Send both images here if they were captured offline.

Example multipart requests using curl (let curl set the multipart boundary):

```sh
curl -X PATCH "$BASE/api/mobile/staff/requests" \
  -H "Authorization: Bearer $STAFF_TOKEN" \
  -F "id=$TASK_ID" -F "status=In Progress" -F "startPhoto=@before.jpg"

curl -X POST "$BASE/api/mobile/staff/requests" \
  -H "Authorization: Bearer $STAFF_TOKEN" \
  -F "id=$TASK_ID" -F "status=Done" -F "completionPhoto=@after.jpg" \
  -F "resolutionNote=Replaced leaking valve"
```

JSON clients can send each image as standard base64 or a data URL such as `data:image/jpeg;base64,...`. Do not send local file paths. For multipart, send materials as a JSON array string if needed.

Each stage accepts one JPEG, PNG or WebP up to 5 MiB and 25 megapixels. The server rotates and resizes photos to fit 2048 x 2048, then stores JPEG without source metadata. Omitted, null or empty string fields preserve prior photos. A replacement overwrites only that stage. Invalid uploads reject the update. Include the final photo with completion because closed tasks cannot be edited.

## Retrieve

The task list and status update response include both keys. Missing photos are null. Example response fields:

```json
{
  "id": "task123",
  "status": "Completed",
  "startPhoto": "/api/mobile/staff/requests/task123/photos/before_image",
  "completionPhoto": "/api/mobile/staff/requests/task123/photos/after_image"
}
```

Resolve each path against the same backend origin and send the staff Authorization header on the image GET. Only assigned staff or web users with read access to that work order can view it. Open the work order detail page in Maintenance to see the photos.

## Deployment and test

Apply migration `20261218110000_work_order_photo_columns` with Prisma migrate deploy and generate the Prisma client before building. Restart the application after generation. Run `npx tsx scripts/test-task-photos.ts` against a local test database and matching loopback server using DATABASE_URL and SERVICE_TEST_URL. The test creates and cleans up temporary staff, a work order and its photos.

## Assigned task table

Task Details shows Start Image and Completion Image. JSON and multipart uploads accept starImage, startImage, startPhoto or before_image for the first image and completionImage, completionPhoto or after_image for the last image. The first non-empty field in each list wins. Responses expose the same authenticated image URL under every alias for that stage.

No seeding is needed. WorkOrder.startPhoto and WorkOrder.completionPhoto are nullable JPEG byte columns. Existing tasks stay unchanged until a photo is uploaded.
