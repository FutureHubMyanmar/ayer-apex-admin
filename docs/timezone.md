# Myanmar time

The application timezone is `Asia/Yangon` (MMT, +06:30), defined in `src/lib/date-time.ts`.

- Date/time displays, access logs, login history, controller logs and task timelines use Myanmar time.
- Dashboard/report periods, today's task filters, booking input, visitor-pass expiry and billing boundaries use Myanmar calendar days and months.
- Date/time pickers represent Myanmar wall time even when a browser runs in another timezone.
- Explicit timestamp payloads use ISO 8601 with `+06:30`. Date-only form fields send `YYYY-MM-DD`.
- Next.js, Docker and Electron processes default to Myanmar time. Existing database instants are preserved; no database-wide timestamp shift or timezone migration is needed.

Run `npm run test:date-time` to check midnight rollover, booking inputs, calendar boundaries, picker round trips and access-log serialization. The checks should also pass with the process timezone set to UTC or America/New_York.
