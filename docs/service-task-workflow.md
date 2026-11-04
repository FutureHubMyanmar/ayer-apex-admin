# Service requests and task assignments

Residents submit one request containing one or more service categories. Approval records `approvedAt`, keeps the request `Pending`, and creates a pending `WorkOrder` for each category. Repeated or concurrent approvals do not duplicate tasks. The admin menu **Maintenance → Assign Tasks** lists these tasks; the request detail page shows its assignment history.

Select a task number to open its detail view. Assign, start, complete, cancel, add-task, and complaint/reassignment controls appear only in that view, according to the current user's permissions and task status. The table displays task information and navigation without task action buttons.

Each task has independent assignments for one active Staff profile (employee or manager) and one available technician. Either or both may be selected; a department can also be assigned. A Staff profile's position describes its job; its linked web user's Role controls administrative access. Assigning someone a task never grants them management permission.

Task lifecycle: `Pending → In Progress → Completed`, with `Cancelled` for abandoned or superseded work. The request becomes `Completed` only when every non-cancelled task is completed and at least one such task exists. A partially completed request is `In Progress`; all-cancelled work leaves it `Pending` for review.

Use **Complaint / Reassign** to add a task referencing `followUpOfId` with a required `complaintReason`. A completed original stays completed. An unfinished original is cancelled and superseded. The new task starts pending; a completed parent request reopens. Existing assignments and closed tasks cannot be overwritten or deleted. An empty Staff or Technician assignment may be filled on an open task without changing its other assignee.

## Access rules

Every web service API requires an active User, an active Role, and the Role's existing `maintenance` permission. The current database role and permissions are resolved on each session read; JWT role claims do not determine authorization.

| Actor | Read | Mutate |
| --- | --- | --- |
| Super Admin / Admin / Manager with `maintenance` | All service requests and tasks | Create requests, approve, assign, follow up, and update tasks |
| Staff or custom role with `maintenance` | Requests and tasks assigned to their own active, linked Staff profile | Update only their own task status through `/api/staff/requests` |
| Role without `maintenance`, disabled user, disabled role | No service access | None |
| Resident mobile bearer token | Requests in the resident's linked unit | Submit requests; cannot approve or access admin APIs |
| Staff mobile bearer token | Own assigned tasks | Own task status only; linked web account must retain active service access |

Technician, preventive-maintenance, and complaint administration require a permitted management role. Service reports additionally require `reports`. Dashboard statistics and building-scene service data follow the same request visibility scope. Task assignment options expose only names, positions, departments, and specialties to permitted managers. Credential hashes are excluded from nested assignment and resident data. Editing Staff credentials requires an Admin role with `staff` permission, preventing staff from taking over other employees' task access.

These changes enforce the service feature's permissions; unrelated application modules retain their existing access policies.

## API contract

- `POST /api/mobile/requests`: existing `{group, type, description, preferredTime?}` remains valid. Optional `categories` adds Laundry, Cleaning, Electrical, Plumbing, HVAC, Appliance, Structural, Pest Control, or Other. Primary category is always included; duplicates are removed. Mixed requests appear in each applicable mobile service group.
- `PATCH /api/resources/maintenance-requests/:id` with `{ "approve": true }`: permitted managers only; creates pending tasks atomically. Direct request status changes cannot bypass task completion. Rejecting an unapproved request uses `{ "status": "Cancelled" }`.
- `GET /api/resources/work-orders?requestId=...&status=Pending`: managers see all matching tasks; other permitted web roles see only their own assignments. Detail reads and relation-option reads use the same rules.
- `PATCH /api/resources/work-orders/:id` with `{ "staffId": "...", "technicianId": "...", "department": "Engineering" }`: assign staff and technician independently, together or in separate updates to empty assignment fields on an open task. Replacing or removing an existing assignee requires a follow-up task. Task status updates use the same endpoint for managers. Task reads return both IDs, `assignedStaff` and `technician` names, and an `assignedTo` summary containing both names when both are assigned.
- `POST /api/resources/work-orders`: `{requestId, task, location, category, staffId?, technicianId?, department?, priority?, followUpOfId?, complaintReason?}`. New tasks start `Pending`. A completed request requires a follow-up reference to reopen it. Assignment notifications identify the individual task.
- `GET /api/service-tasks/options`: limited assignee choices; management permission required.
- `GET /api/staff/requests` and `GET /api/mobile/staff/requests`: now return **tasks**, whose `id` and `code` identify a work order. Mobile response retains `unit`, `category`, `description`, `priority`, `status`, `technician`, `requestedAt`, and `updatedAt`, with parent request references added. Clients must refresh previously cached request IDs.
- `PATCH /api/staff/requests` or `PATCH`/`POST /api/mobile/staff/requests`: `{id: taskId, status: "In Progress" | "Completed"}`. Ownership is checked on the server; a sibling task cannot be updated through its parent request.
- Request/task deletion is forbidden to preserve history. `401` means missing/disabled authentication; `403` means insufficient role/permission; `404` hides another staff member's task; `400` indicates an invalid workflow transition or assignment.

## Migration and verification

Run `npm run db:migrate` and `npx prisma generate` before starting the updated server. Migration `20261104000000_service_task_assignments` preserves existing requests and turns previous approvals/assignments into linked `LEGACY-WO-...` tasks. Existing `Open` requests become approved `Pending` requests. Existing standalone work orders remain available. Backup restore orders follow-up tasks after their source tasks.

`npm run test:service-workflow` runs the domain and permission regression tests. `npm run test:service-api` runs against a local server at `http://localhost:3114` (override `SERVICE_TEST_URL`). It requires a local PostgreSQL database with the migrations and seeded Manager/Staff roles, creates disposable fixtures, verifies real HTTP access and lifecycle behavior, and removes its fixtures afterwards. It never changes an existing user's role or credentials.
