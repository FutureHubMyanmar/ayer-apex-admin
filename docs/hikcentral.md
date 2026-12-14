# HikCentral in Sky Haven Admin

Admin registration and mobile invites store a Visitor in Sky Haven. The worker creates a HikCentral Person in the configured department with a generated card number and the visit's validity window. It fetches that card's static QR and encrypts the image on the corresponding Sky Haven Visitor. Cancellation, deletion, expiry and checkout queue removal of the temporary Person. A staff check-in also queues removal for a single-entry pass. The static QR can be scanned again until the reader applies the removal or the Person's validity period ends.

## Set up

1. In HikCentral, create a dedicated Person department such as **Sky Haven Visitors**. Use **Access Control → Access Level → Assign by Department** to link it to the intended test door and verify the settings reach the reader. Set Person QR mode to **Static**. [Hikvision department access setup](https://enpinfo.hikvision.com/hkwsen/unzip/20230830144955_12918_doc/GUID-57E9AADA-958D-4607-9151-B0C8866EED88.html)
2. For a private CA, set `NODE_EXTRA_CA_CERTS` to the public CA file before starting the Node process. In Docker, mount the certificate and use its container path. The API runs from the dashboard server, which needs network access to Central.
3. Copy the HikCentral block in `.env.example` into the private runtime environment. The current Central is `https://192.168.16.150`. Enter the FutureHub partner key and secret privately. Keep the existing `INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY`, or generate one on a fresh install with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Set `INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ORG_ID` to the department's `orgIndexCode`. The `Visitor` access level ID from the legacy Visitor module is a different identifier.
4. Run `npx prisma generate`, apply the migrations with `npm run db:migrate`, and run `npm run hikcentral:check` to verify the OpenAPI connection, Person QR mode and department. Set `INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ENABLED=true` and `INTEGRATION_HIKCENTRAL_VISITOR_ENABLED=false`, then restart the app. Set `INTEGRATION_HIKCENTRAL_PILOT_UNIT_ID` for a one-unit pilot or leave it blank to cover eligible units. Test entry, expiration and cancellation at the reader.

The partner needs these `POST` APIs in HikCentral Authorized APIs. The check also uses `/api/common/v1/version`, `/api/resource/v1/org/rootOrg` and `/api/resource/v1/org/orgIndexCode/orgInfo`.

- `/api/resource/v1/person/single/add`
- `/api/resource/v1/person/single/update`
- `/api/resource/v1/person/personId/personInfo`
- `/api/resource/v1/person/personCode/personInfo`
- `/api/resource/v1/person/qrcodeconfig/get`
- `/api/resource/v1/person/staticqrcode/get`
- `/api/resource/v1/person/single/delete`

Set `INTEGRATION_HIKCENTRAL_VISITOR_VEHICLE_GROUP_ID` to the dedicated HikCentral vehicle group's index code. Sky Haven attaches the Visitor plate to the linked Person in **Vehicle Information** using `/api/resource/v1/vehicle/single/add`. The partner also needs `/api/resource/v1/vehicle/advance/vehicleList`, `/api/resource/v1/vehicle/indexCode/vehicleInfo`, `/api/resource/v1/vehicle/single/update`, and `/api/resource/v1/vehicle/single/delete`. The vehicle uses the visit's validity window. A plate already linked to another Person must be resolved in HikCentral before it can be synced.

The Person's **Resident Information** receives **Floor** from the host unit's configured floor level and **Room No.** from its numeric room identifier. For example, `A-1003` on floor `10` is sent as floor `10`, room `1003`. The Person API accepts floor numbers from 1 to 999 and room numbers from 1 to 9999. Sky Haven keeps the inviting resident's identity on mobile invites. Indoor station links are configured separately in HikCentral.

**Private Information → Phone No.** receives the Visitor's saved phone number when provided.

## Use the Visitor QR

- Open the QR from Visitor Registration or the pass details. A managed pass shows preparation status until HikCentral returns the image. Existing passes continue using their pass code for staffed lookup.
- The mobile invite API adds an optional `doorQr` field. Poll on `pending`, display the image from `path` on `ready` and use the original staffed pass code when the gate QR is unavailable. Fetch the image with the resident bearer token. The separate mobile client needs to consume this field.
- Use **Visitor Registration → Edit** to change the name, phone, eligible host unit, plate or validity of an active pass with an issued Person QR. The worker updates the existing Person and keeps its card and QR. The QR shows a pending status during the Person update. A pass type change or a legacy HikCentral Visitor reservation change requires a new pass. If Person creation times out, the worker checks the generated code before it attempts any further provisioning.
- Residents can edit their own active invite with `PATCH /api/mobile/invites/{id}`. The request accepts the fields to change, including `validFrom` and `validTo`. Date-times without an offset use Myanmar time. `validFromAt` and `validToAt` show the stored timestamps in the response.
- Keep the worker enabled while it has live credentials to revoke. During an outage, revoke directly in HikCentral. The JSON application backup omits the QR credential queue. Use your database backup for that queue, and reconcile restored records with HikCentral before issuing again.

Existing HikCentral Visitor reservations use the legacy worker and keep their original reference. If a rollout has legacy reservations that still need cleanup, keep the legacy worker running until those appointments have been reconciled. `npm run hikcentral:check -- --legacy-visitor` checks that configuration separately.

## Manage HikCentral Persons

Set `INTEGRATION_HIKCENTRAL_PERSON_ENABLED=true` to show **HikCentral Persons** in Visitor Registration for Admin and Super Admin users. Grant root department lookup, Person creation, lookup by ID and code, face update, Person QR configuration and static Person QR lookup.

Create the Person in the root department or find an existing record by Person code. Assign doors or access levels in HikCentral. A static Person QR requires an assigned card, an active validity period and static Person QR mode.

The face upload sends JPEG or PNG Base64. The current HikCentral V3.0.1.0 server returned code `12` for the face endpoint during live diagnostics. If that recurs, the selected Person stays available for a retry. The same Person can receive its photo through the HikCentral Web Client while the server-side error is investigated.
