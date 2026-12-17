# Resident door QR

Resident registration uses HikCentral Person static QR. The Visitor API flag is independent. Resident QR is off until a department is selected.

## Enable

Apply the Prisma migration and regenerate the client before starting Next.js. Set `INTEGRATION_HIKCENTRAL_PERSON_ENABLED=true` and `INTEGRATION_HIKCENTRAL_RESIDENT_ORG_ID` to the approved department's index code. Check the department's reader permissions before issuing cards. The worker uses the existing HikCentral OpenAPI credentials, trusted CA and 64-character hex `INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY`. Keep the key stable. Restart Next.js after changing environment variables. The worker runs in the Next.js server.

Register an active resident with a unit or complete a move-in. The worker runs every five seconds and retries failed requests after 90 seconds. It creates an SHR-prefixed Person with a card, then stores an encrypted static QR. Records registered before activation are not automatically enrolled. The move-out timestamp is the end of validity. When omitted, validity is 365 days from issuance or future move-in, with no automatic renewal.

Admins can view **Resident QR** in **Residents → Directory → Resident Detail**. Verify the first authorized registration in HikCentral Person and test with the intended reader. Editing validity replaces the credential. Inactivation, removal of the unit, move-out and deletion stop local QR delivery. The worker removes the matching managed Person asynchronously. If HikCentral is unreachable, check the remote card before relying on revocation. Keep the worker running until revocations finish.

## Mobile

Login, home and profile responses expose `qrUrl` on the resident profile when enabled for a linked unit. Fetch `GET /api/mobile/me/qr` using the resident Bearer token. The API resolves ownership from the session. Display the returned PNG or JPEG directly without persistent caching. A 409 means processing is underway. Retry after five seconds. A 404 means no active credential is available. A 403 can indicate a future move-in.

## Test

Run `node --env-file=.env --import tsx --test scripts/test-resident-qr.ts` against a migrated local database containing a unit. The transaction rolls back and uses a simulated HikCentral client.
