# Sky Haven — Dynamic Management Dashboard Builder

**Implementation plan for coding agents** · Proposed functionality · English  
[User plan](DASHBOARD_USER_PLAN.md) · [Existing architecture diagram](management-dashboard.mmd)

## 1. Assignment protocol

Work on **one task ID per assignment**, starting with **P0-01**. Follow the numbered rows in order. Each row depends on the preceding accepted row. A phase gate must pass before the next phase starts. A reviewer may assign an independent row explicitly if its prerequisites are already present.

This document covers the whole product. The current task determines what you may change. Later sections describe interfaces to preserve, not additional work for the current assignment.

### Copy this prompt into each new coding session

```text
You are working in Sky Haven Admin.
Read docs/DASHBOARD_AGENT_PLAN.md sections 1–4, then your assigned row,
the relevant contract sections, phase gate and tests in sections 9–10.

TASK ID = <one ID, e.g. P0-01>
PREVIOUS ACCEPTED TASK = <ID or none>
ALLOWED FILES = <explicit paths or the assigned subsystem and focused tests>
BASELINE = <existing failures and last handoff>

Execute the assigned task only. If the ID is missing, report the next
eligible ID and do not edit. Check the repository and instructions first.
Identify existing code to reuse. State your intended files and acceptance test.
Keep the patch minimal. Make no unrelated edits, commits or deployments.
Test the actual result and inspect the diff. Never claim an unrun test passed.
If blocked, preserve existing work and report the exact blocker.
Return the handoff in section 1. Stop after the assigned task.
```

### Work procedure

1. Read applicable AGENTS.md instructions. Inspect `git status --short` and `git diff`. Preserve unrelated changes and untracked files.
2. Verify the prerequisite in code and tests. Read the current module, its callers, existing schema and corresponding tests. Never assume a proposed file or API exists.
3. Map the task to the ownership table in section 3. Write or identify one failing acceptance test before changing behavior. Documentation-only tasks require a factual comparison instead.
4. Implement the smallest change that satisfies the assigned row. Preserve public interfaces unless this row explicitly adds or changes them.
5. Run the focused test, relevant regression tests and type checks. Inspect changed and untracked files. Report the command, exit code and relevant assertions.
6. Return the handoff below. A reviewer records the result in the task tracker. Start a fresh assignment for the next row.

### Stop conditions

- Missing prerequisite, ambiguous business rule affecting financial totals, or a necessary change outside the assignment.
- Any proposed destructive migration, access expansion outside the approved matrix or use of a live database for integration tests.
- A new regression, a changed baseline failure, or repeated failure after two focused attempts to address the same issue. Record the smallest reproduction.
- A test or dependency unavailable in the environment. Complete independent checks and mark the missing proof as blocked.

Do not reset the database, run `prisma db push` against a deployment, edit old migrations, reseed real data, delete user files or discard unrelated work. Never disable authentication, weaken tests, suppress type failures, add production sample data, run arbitrary user SQL or evaluate user JavaScript. Do not upgrade unrelated packages or rewrite the existing Management Centre.

### Required handoff

```text
Task ID and title
Status = PASS | BLOCKED | FAILED
Prerequisites verified
Files created / changed
Database changes / dependency changes
Acceptance criterion and observed result
Commands, exit codes and counts
Existing behavior verified / baseline differences
Outstanding issue and smallest reproduction
Next eligible task (only after PASS)
```

A task is PASS only when the assigned behavior and evidence agree. Do not continue automatically.

## 2. Product and release boundaries

Build a no-code dashboard designer within Reports → Management Centre. Preserve Executive Overview, Financial Reports and Operational Reports. Use the existing business calculations, navigation, session model, English/Myanmar language preference and visual conventions.

| Milestone | Phases | Demonstrable result |
| --- | --- | --- |
| M1 | 0–4 | Private dashboards using real management reports, persistent layout and filters |
| M2 | 5–6 | Admin-mapped approved sources and reusable saved views |
| M3 | 7–8 | Calculated metrics, advanced widgets and interactive analysis |
| M4 | 9 | Independent Create, Publish and Share capabilities with submission and review |
| M5 | 10 | Templates, exports, targets and comparisons |
| M6 | 11 | Scheduled in-app notices and email links, threshold alerts |
| M7 | 12 | Production checks, pilot and controlled rollout |

**Decisions already made**

- Administrators assign Create, Share and Publish independently through Roles. A creator can submit to a different authorized publisher. An authorized publisher may also approve their own work.
- Administrators can define new sources by mapping approved database entities and relationships. Developers register additions to the approved catalog.
- Recipients are active internal users. Use in-app notices and authenticated email links. No attachments, public URLs or sensitive values in email.
- Keep the default dashboard scoped to the Dashboard Library. Do not change the main login landing page.
- The Mermaid diagram is a high-level reference. These contracts govern additions such as source mapping, reviews, formulas and scheduling.

## 3. Repository map and change boundaries

Verify these paths against the checkout before editing. Use Next.js App Router, React 18, TypeScript, Mantine 7, Recharts, Zustand, TanStack Query, Zod, NextAuth, Prisma 5 and PostgreSQL. Prefer installed packages. Only P3-01 introduces React Grid Layout. Pin a release verified with the installed React version and commit the lockfile with the dependency change when a commit is authorized.

| Ownership | Existing references and intended locations |
| --- | --- |
| Reporting | `src/lib/server/management-report.ts`, `management-finance.ts`, `management-aging.ts`, `billing-ledger.ts` in that server directory |
| Existing UI | `src/app/(dashboard)/dashboard/reports/management-centre/` including `report-ui.tsx`, financial and operational pages |
| Navigation | `src/lib/menu-dashboards.ts`, `src/lib/sidebar-active.ts`, report links, submenu icons and breadcrumbs |
| Identity | `src/lib/auth.ts`, `src/lib/server/session.ts`, `src/lib/service-permissions.ts` |
| Roles and row scope | `src/lib/client/fields/admin.ts`, `src/lib/server/resources/staff.ts`, `src/lib/server/crud.ts`, `src/lib/server/dashboard-summary.ts` |
| Time and money | `src/lib/date-time.ts`, existing currency settings, ledger and report formatters |
| Persistence | `prisma/schema.prisma` and new additive migrations under `prisma/migrations/` |
| New UI routes | Under the existing Management Centre directory, add `dashboards/`, `dashboards/new/`, `dashboards/[id]/`, `dashboards/[id]/edit/`, `dashboards/[id]/history/`, `views/`, `data-sources/`, `approvals/` and `schedules/` as assigned |
| New UI components | `src/components/dashboard-builder/` with designer, widgets, properties, filters, formulas, renderer and sharing modules |
| Shared contracts | `src/lib/dashboard-builder/` for types, schemas, store, constants and defaults |
| New server logic | `src/lib/server/dashboard-builder/` for permissions, repository, registry, query engine, source adapters, formulas, publication and scheduler |
| New HTTP routes | `src/app/api/management-dashboards/` using existing route handling conventions |
| Tests | `scripts/test-dashboard-builder-*.ts` using Node test and tsx. Keep database integration tests separate from pure tests. |

**Allowed scope per task** — Edit the named subsystem and its focused tests. Change an existing integration point only when the task explicitly requires it. A migration task includes its schema and migration. A UI-only task cannot change database logic. A server-only task cannot redesign a page.

## 4. Business and authorization invariants

### Financial and operational definitions

| Metric | Required source or rule |
| --- | --- |
| Period billed | Latest selected row of `monthly.billed`. Eligible bills issued in the period. |
| Collected on those bills | `monthly.collected`. Amount applied to that billing cohort at the cutoff. |
| Cash received | `monthly.cash`. Completed receipts by payment date, including earlier bills. |
| Outstanding | Top-level `outstanding` including eligible older balances. Never sum just the six chart months. |
| Overdue | Top-level `overdue` using the existing due-date rules. |
| Aging | Use the existing bands and aging detail service, including undated bills. |
| Occupancy | Sum occupied units divided by total units. Label as current even for past report months. |
| Maintenance | Preserve existing category exclusions, status rules, approval state and manager checks. A restricted null result is not zero. |
| Net cash movement | Completed payments less non-cancelled expenses and completed refunds for the same eligible period, consistent with the existing financial report. |
| Dates | Use `appDayjs` and Asia/Yangon. Reject future report months. Use inclusive start and exclusive end boundaries. |

Do not recalculate financial totals in a React component. Preserve precision through the existing money conventions. Payments can reference invoices, utility bills or maintenance fees. Reuse the billing ledger to avoid losing standalone charges or counting consolidated charges twice. Expense has no direct tower relation. Mark unsupported filters explicitly. Do not manufacture tower allocations or historical occupancy.

### Role matrix

Use the current Role permissions array. Preserve unrelated permissions. Require an active user, active role and `reports` for all new endpoints. Resolve the current role ID server-side for role shares. Use current session information on every request.

| Permission | Independent capability |
| --- | --- |
| `dashboard.create` | Create, duplicate, edit owned drafts, preview and submit |
| `dashboard.editAny` | Edit, preview and submit another owner's draft |
| `dashboard.publish` | Review submitted versions, approve or reject |
| `dashboard.share` | Manage audiences for published dashboards through a metadata-only distribution list |
| `dashboard.archive` | Archive or restore an owned dashboard, or another dashboard with editAny |
| `dashboard.export` | Export permitted results |
| `dashboard.sources` | Manage approved mappings and preview permitted source records |
| `dashboard.schedule` | Configure scheduled reports for eligible published dashboards |
| `dashboard.alerts` | Configure thresholds on eligible published dashboards |
| `dashboard.templates` | Manage organization templates |
| `dashboard.audit` | Inspect dashboard audit records |

Editing roles remains subject to existing administrative role and user-management checks. Bootstrap the new capabilities only for existing active Super Admin and Admin roles with Reports using an idempotent additive migration. Preserve existing roles, users and grants. Other roles receive no new capabilities until configured.

**Object access** — Private drafts are limited to authorized editors. Owners retain personal read access with Reports. Reviewers see the submitted snapshot. Sharing staff can select an eligible publication without reading its business data. Published reads require ownership or an active matching user, role or organization grant. Revoke, archive and account deactivation take effect on the next authorized request. Duplicates are private and copy no grants, schedules, review records or history.

**Source access** — Require Billing for financial sources, Property for property, Residents for resident records, Visitors for visitor traffic, and existing `canManageServices` for management maintenance summaries. Preserve resource-specific read checks, fixed filters and `whereForSession` scopes for record queries. Every joined source must pass. Apply authorization before aggregation, formulas, previews, drill-down, exports and jobs. Server-approved built-in summaries have their registered module policy. Do not expose the entire management report payload to a widget client.

**Restricted data** — Return only a restricted status and safe placeholder for an inaccessible widget. Do not include values, counts, raw rows, private labels, hidden series, formula operands or cached results. An inaccessible formula dependency restricts the entire formula. A dashboard grant never changes a business permission.

## 5. Persistence and lifecycle contracts

Use the project's Prisma ID and timestamp conventions. Add models only in the assigned phase. Keep JSON definitions versioned and validate them on reads and writes. Store business results separately from configuration. Use indexes for owner, dashboard, audience, review state and due jobs.

| Model | Minimum fields and integrity rules |
| --- | --- |
| Dashboard | Owner, name, description, settings JSON, draft revision, nullable published version pointer, archivedAt |
| DashboardWidget | Stable widget ID, dashboard ID, type, title, source key, optional view ID, data configuration, layout, appearance |
| DashboardPreference | Unique user ID, nullable default dashboard ID. Clear invalid defaults. |
| DashboardVersion | Dashboard ID, unique per-dashboard version number, immutable resolved JSON snapshot, creator and time |
| DashboardReview | Snapshot ID, submitter, reviewer, decision, comments and decision time. One open submission per dashboard. |
| DashboardShare | Dashboard ID, audience kind, user ID or role ID when appropriate, grantor. Unique matching audience. |
| DashboardAuditLog | Dashboard, actor, action, version, safe change metadata and timestamp |
| DashboardDataSource | Unique source key, label, approved mapping, field capabilities, enabled flag and revision |
| DashboardView | Owner, source, selected fields, filter tree, grouping, aggregation, sort and revision |
| DashboardFormula | Dashboard ID, stable metric key, expression tree, output type and format |
| DashboardSchedule | Dashboard, creator, recipients, recurrence, period rule, filters, enabled flag and next run |
| DashboardAlert | Dashboard, widget, metric, operator, threshold, recipients, condition state and next evaluation |
| DashboardDelivery | Exactly one schedule or alert reference, recipient, occurrence, channel, status, attempts, lease and next retry |

**Draft save** — Validate the complete draft, compare expected revision, write widgets and increment the revision in a single transaction. Return 409 on a stale save. Stop autosave and retain local changes until the editor resolves the conflict.

**Publication** — Freeze the latest validated draft, layout, formulas and resolved view definitions on submission. Record source keys and revisions. Review the frozen version. Approval in one transaction records the decision and changes the published pointer only if the review is pending. Reject with a required comment. Allow only one pending submission. An existing release remains visible during edits. Prevent an outdated review from replacing a newer release. Restoring history creates a new draft. Keep grants attached to the dashboard. The first release has no audience until explicitly shared.

**Source changes** — Use current access policies even for old versions. Disable a source immediately. Revalidate a changed mapping and fail closed on incompatible changes until reviewed and republished. Saved view changes affect drafts. Never mutate a published snapshot.

**Archive** — Remove from normal lists, clear defaults and suspend jobs. Restore to a private draft without automatically restarting schedules or old audience grants. Preserve audit history.

## 6. Shared configuration and HTTP contracts

### Initial example

```json
{
  "schemaVersion": 1,
  "name": "Executive Dashboard",
  "description": "Monthly management overview",
  "settings": {
    "columns": 12,
    "refreshSeconds": 0,
    "defaultPeriod": "current-month",
    "defaultTowerId": null,
    "showFilters": true
  },
  "widgets": [
    {
      "id": "monthly-cash",
      "type": "bar",
      "title": "Monthly cash receipts",
      "sourceKey": "management.monthly",
      "viewId": null,
      "dimension": "month",
      "measures": ["cash"],
      "useGlobalFilters": true,
      "appearance": {
        "color": "#148777",
        "showLegend": true,
        "showDataLabels": true,
        "format": "currency"
      },
      "layout": { "x": 0, "y": 0, "w": 6, "h": 4 }
    }
  ],
  "formulas": []
}
```

Use discriminated Zod schemas per widget type. Validate stable IDs, layout bounds, unique references, supported fields, sensible limits and the schema version. Reject unknown operations and unsupported versions with a visible configuration error. Do not silently drop widgets.

### Example saved view

```json
{
  "name": "Completed payments",
  "sourceKey": "payments",
  "fields": ["date", "amount", "status"],
  "filters": {
    "logic": "AND",
    "conditions": [{ "field": "status", "operator": "eq", "value": "Completed" }]
  },
  "groupBy": [{ "field": "date", "interval": "month" }],
  "measures": [{ "field": "amount", "operation": "sum", "alias": "totalPaid" }],
  "sort": [{ "field": "date", "direction": "asc" }]
}
```

### Example formula

```json
{
  "name": "Collection rate",
  "format": "percentage",
  "expression": {
    "operator": "multiply",
    "left": {
      "operator": "divide",
      "left": { "metric": "monthly.collected" },
      "right": { "metric": "monthly.billed" }
    },
    "right": { "constant": 100 }
  }
}
```

### Route inventory

Base path `/api/management-dashboards`. Add routes only with their assigned functionality. Use existing `handle`, `requireSession`, validated input and consistent error responses.

| Method | Relative route | Behavior |
| --- | --- | --- |
| GET, POST | `/` | List authorized metadata or create a private draft |
| GET | `/{id}` | Load safe published definition |
| GET, PUT | `/{id}/draft` | Read or save an authorized draft with expected revision |
| POST | `/{id}/duplicate`, `/{id}/archive`, `/{id}/restore` | Perform the named lifecycle operation |
| PUT, DELETE | `/preferences/default` | Set or clear the current user's default |
| GET | `/catalog` | Permitted source metadata only |
| GET, POST | `/sources`, `/views` | List or create mappings and views |
| GET, PUT | `/sources/{sourceId}` | Inspect or change a mapping, including enabled status |
| GET, PUT, DELETE | `/views/{viewId}` | Manage a saved view and protect references |
| POST | `/views/preview`, `/formulas/validate` | Validate an editor's proposed configuration |
| POST | `/{id}/data`, `/{id}/preview` | Resolve published results or preview an authorized draft |
| POST | `/{id}/drilldown`, `/{id}/export` | Retrieve scoped details or authorized export |
| POST | `/{id}/submit` | Freeze and submit the expected revision |
| GET | `/reviews`, `/reviews/{reviewId}` | Pending review list and exact snapshot preview |
| POST | `/reviews/{reviewId}/approve`, `/reviews/{reviewId}/reject` | Decide a pending review once |
| GET, PUT | `/{id}/shares` | Read or atomically replace audience grants |
| GET | `/{id}/versions`, `/{id}/audit` | Authorized history |
| POST | `/{id}/versions/{versionId}/restore` | Copy a version into a fresh draft |
| GET, POST | `/templates` | List available templates or register an authorized organization template |
| GET, POST | `/{id}/schedules`, `/{id}/alerts` | List or create jobs |
| PUT, DELETE | `/{id}/schedules/{scheduleId}`, `/{id}/alerts/{alertId}` | Change or remove a job after checking its dashboard |

### Viewer request and response

```json
{
  "version": 3,
  "widgetIds": ["monthly-cash", "occupancy"],
  "filters": { "month": "2026-12", "towerId": null }
}
```

```json
{
  "version": 3,
  "generatedAt": "2026-12-24T08:30:00Z",
  "widgets": {
    "monthly-cash": {
      "status": "success",
      "rows": [{ "month": "2026-12", "cash": 12500000 }]
    },
    "occupancy": { "status": "restricted" }
  }
}
```

Viewer requests identify widgets and allowed filters only. Resolve actual queries from the current publication. Use the draft preview endpoint for editors. Map nullable tower ID to the existing empty-string all-towers convention. Support success, empty, restricted, configuration_error and error per widget. Invalid input returns 400, missing login 401, denied access 403, absent objects 404 and stale revisions 409. Return no stack traces or query internals.

## 7. Task register — personal dashboards and custom views

Execute one row per assignment. Every row includes a focused test or observable check. The last row of a phase also verifies its gate. Keep incomplete functionality behind the feature flag.

### Phase 0 — Preparation

| ID | Assignment | Proof required |
| --- | --- | --- |
| P0-01 | Read the existing diagram, reports, schema, routes and session logic. Run the baseline in section 9. No application edits. | Record branch, dirty files, commands, failures and environment blockers. |
| P0-02 | Map the initial metrics to their existing fields and permission rules. | Compare the map with section 4. Report conflicts before implementing. |
| P0-03 | Define shared configuration types, widget variants, result statuses and revision types. | Types compile. A chart requires valid dimension and measure fields. |
| P0-04 | Add Zod schemas and the pure test command `test:dashboard-builder`. | Round-trip the sample, reject negative sizes, duplicate IDs, invalid fields and unknown versions. |
| P0-05 | Add server flag `MANAGEMENT_DASHBOARDS_ENABLED`, default off. Pass the effective flag to the UI. | Disabled APIs return 404. Existing report routes and navigation remain unchanged. |
| P0-06 | Add deterministic test fixtures for roles, two towers, bills, cash, units and requests. Isolate database integration tests. | Fixtures exercise section 9 without live data. |

**Gate** — Shared contracts compile. Existing reports operate with the flag off. No database change yet.

### Phase 1 — Storage and independent permissions

| ID | Assignment | Proof required |
| --- | --- | --- |
| P1-01 | Add Dashboard and DashboardWidget with a new migration. | Apply to a disposable database, persist and reload one draft and two widgets. |
| P1-02 | Add DashboardPreference and DashboardAuditLog. | One current default per user, independent audit rows. |
| P1-03 | Add DashboardVersion, DashboardReview and DashboardShare. | Duplicate versions and invalid audience combinations fail. |
| P1-04 | Add section 4 permission keys to Roles and apply the idempotent admin grant. | Create, Share and Publish toggle independently. Existing grants survive a save and repeated setup. |
| P1-05 | Centralize action, object and source authorization in server helpers. | Role matrix tests include inactive users and restricted joined sources. |
| P1-06 | Implement transactional create, read, update, archive and restore operations. | A failed widget write leaves the preceding draft intact. |
| P1-07 | Enforce conditional updates by draft revision. | Two writers on one revision produce one successful save and one conflict. |
| P1-08 | Record dashboard changes and dashboard permission changes in the appropriate audit trail. | Actor, target and action are traceable without business data or secrets. |

**Gate** — Pass positive and negative permission tests. Validate and rehearse migrations on a disposable database.

### Phase 2 — Library

| ID | Assignment | Proof required |
| --- | --- | --- |
| P2-01 | Add library list, create and object read routes. | Other users' private dashboard metadata never appears. |
| P2-02 | Add Dashboards under Management Centre, including icons, active state and breadcrumbs. | Every menu link has a page. The three existing reports still open. |
| P2-03 | Build search and tabs for My Dashboards, Shared With Me, Organization and Archived. | Search results remain scoped to the selected accessible list. |
| P2-04 | Build New Dashboard with name, description and blank option. | Creates a private empty draft owned by the session user. |
| P2-05 | Add rename and duplicate actions. | A duplicate has fresh IDs, correct internal references and no inherited sharing. |
| P2-06 | Add archive and restore confirmation flows. | Archived items disappear. Restore creates a private draft. |
| P2-07 | Add set and clear default. | Library opens the valid personal default, falls back to the list on access loss and still allows users to browse. |
| P2-08 | Add loading, empty, denied and error states in English and Myanmar. | No blank page or unauthorized action is shown. |

**Gate** — Two accounts can manage their dashboards independently. Avoid exposing later-phase controls.

### Phase 3 — Designer

Desktop uses 12 columns, tablet 6, mobile one ordered column. Default gap 16 px, row height 40 px, no overlap. Persist desktop positions. Derive narrower layouts deterministically without overwriting desktop positions. Maximum 30 widgets. Keep 50 undo operations. Autosave valid edits after five seconds of inactivity. Default refresh is manual.

| ID | Assignment | Proof required |
| --- | --- | --- |
| P3-01 | Add the React 18-compatible grid dependency behind a client component. | Lockfile contains only intended changes. No server-render or hydration failure. |
| P3-02 | Implement Zustand state for draft, selection, dirty state, revision and history. | Switching dashboards clears history and user-specific state. |
| P3-03 | Add toolbar, component list, canvas and properties panel. | Controls fit desktop and narrow screens. |
| P3-04 | Insert widgets at the next free location. | Stable generated ID, no overlap, limit enforced. |
| P3-05 | Add drag movement and persist layout through the draft endpoint. | Reopening preserves positions. |
| P3-06 | Add resize constraints per widget kind. | Out-of-bounds positions and invalid sizes are rejected. |
| P3-07 | Bind title, color, display format and source properties to selection. | Editing one widget cannot change another. |
| P3-08 | Add duplicate and remove actions. | IDs stay unique. Prevent deleting a referenced dependency silently. |
| P3-09 | Add undo and redo for insertion, edits, movement, resizing and deletion. | One drag creates one undo entry. Editing after undo discards redo. |
| P3-10 | Add manual save, debounced autosave and conflict handling. | No overlapping writes. Failed saves retain changes. A 409 stops retries. |
| P3-11 | Add draft preview with editor controls hidden. | Unsaved layout previews without publication or audience changes. |
| P3-12 | Provide keyboard move/resize controls and responsive ordering. | Desktop positions survive a mobile preview and reopen. |

**Gate** — Create a layout, save, reload, edit and recover from a conflict. No business values are fabricated.

### Phase 4 — Existing report adapter and initial widgets

Register the initial keys below. For matching viewer, month and tower in one request, invoke the existing management report service once and project only authorized results. Keep the existing report API unchanged.

| Key | Data |
| --- | --- |
| `management.monthly` | Six months of billed, collected, outstanding and cash figures |
| `management.weekly` | Billing weeks within the selected period |
| `management.aging` | Aging bands and eligible balances |
| `management.byType` | Billing categories |
| `management.towers` | Financial totals by tower |
| `management.occupancy` | Current occupied, available and other units |
| `management.maintenance` | Authorized service categories and request status counts |
| `management.visitors` | Daily check-ins, check-outs, passes and deliveries |

| ID | Assignment | Proof required |
| --- | --- | --- |
| P4-01 | Define registry fields, types, allowable operations, permissions and filter capabilities. | Metadata excludes inaccessible fields and sources. |
| P4-02 | Adapt managementReport and its existing top-level totals. | Compare identical month and tower with the current report and section 9 fixtures. |
| P4-03 | Add batched preview and viewer data endpoints. | Compatible widgets share computations. One error does not expose or remove another result. |
| P4-04 | Build renderer and widget shell for all result statuses. | Empty, unavailable, restricted and zero have distinct displays. |
| P4-05 | Add KPI cards with currency, count and percentage formats. | Zero and null display correctly. |
| P4-06 | Add bar charts with comparison series. | Labels, legend and totals agree with table values. |
| P4-07 | Add line charts. | Six months appear in chronological order, including a year boundary. |
| P4-08 | Add pie and donut charts. | Empty and zero-total data never produces invalid percentages. |
| P4-09 | Add sortable, paginated tables. | Default 10 rows. Sorting works across the complete eligible set. |
| P4-10 | Add plain text and heading widgets. | User text is escaped. No executable markup. |
| P4-11 | Connect global reporting month and tower to compatible sources. | Filters apply together. Current occupancy remains explicitly dated. |
| P4-12 | Add manual refresh and updated time. | Show Myanmar time and discard late stale responses. |

**M1 gate** — Build a private dashboard with four KPIs, a cash line chart, occupancy donut and table. Change filters, save, reopen and compare against the existing reports as authorized and restricted accounts.

### Phase 5 — Administrator Data Source Manager

The server maintains an explicit catalog. Start with approved reporting fields on Building, Floor, Unit, Resident, Invoice, InvoiceItem, Payment, Expense, Refund, MaintenanceRequest, WorkOrder, PreventiveTask, Visitor, VisitorPass, Delivery, bookings and EV charging bills. Confirm actual Prisma names and foreign keys first. Catalog keys are stable business identifiers. Exclude login data, tokens, identity documents, private attachments, device credentials and unrestricted personal fields.

Administrators select a base entity, approved relationships, aliases, fields, aggregation choices, date and filter dimensions. The server maps keys to known access rules and parameterized queries. Allow at most three relationship hops. Reject recursive and unsupported paths. A child collection must be aggregated at its own grain before joining. Avoid multiplying parent amounts or counting one invoice for each item.

| ID | Assignment | Proof required |
| --- | --- | --- |
| P5-01 | Build the explicit entity and field catalog. | A sensitive or unlisted field is unavailable by UI and direct request. |
| P5-02 | Define approved relationship paths and cardinality. | Verify unit-to-building and linked-payment paths. Reject arbitrary joins. |
| P5-03 | Add DashboardDataSource and mapping revision. | A source survives reload and rejects stale updates. |
| P5-04 | Add protected catalog and mapping routes. | Source edits require the source capability. Current business permissions still limit preview. |
| P5-05 | Build mapping UI, labels, field and operation selectors. | An administrator creates Payments by Tower with dropdowns. |
| P5-06 | Compile validated keys into bounded Prisma operations and fixed server-side adapters. | Reject unexpected keys, unknown operators and raw query text. |
| P5-07 | Implement relationship-aware aggregates. | A split bill, multiple payments and standalone charges reconcile without duplication. |
| P5-08 | Add a preview capped at 50 rows. | Mandatory access filters apply before preview. No unauthorized details appear. |
| P5-09 | Add dependency impact list, enable and disable actions. | A disabled source cannot be queried through a cached view, export or formula. |

**Gate** — Create Payments by Tower entirely through the UI and compare one tower plus all towers with trusted records.

### Phase 6 — Saved views

Apply fixed resource restrictions AND current user scope AND saved conditions AND compatible global/widget filters AND cross-filter selections. Nested OR belongs only inside the user condition group. An optional filter can never override mandatory scope. Bound groups to three levels and 25 total conditions. Tables default to 10 rows, maximum 100 per page. Charts support at most 100 categories. Require grouping or an explicit Top N before exceeding that limit.

| ID | Assignment | Proof required |
| --- | --- | --- |
| P6-01 | Add DashboardView with ownership, revision and source reference. | Another creator cannot overwrite a private view. |
| P6-02 | Add field and display-column selection. | Only permitted columns appear in the preview and response. |
| P6-03 | Implement typed comparisons, ranges, text matching, selection, empty checks, relative dates and AND/OR groups. | Nested OR does not bypass permissions. Invalid types fail clearly. |
| P6-04 | Add grouping by category, day, week, month, quarter and year. | Calendar boundaries use Myanmar time. |
| P6-05 | Implement sum, count, distinct count, average, minimum and maximum. | Reject invalid operations such as summing a name. |
| P6-06 | Add ascending/descending sorting and Top/Bottom N with stable tie-breaking. | Pagination does not change full-result totals. |
| P6-07 | Implement preview using the same compiler as the saved query. | The preview matches saved results for identical scope. |
| P6-08 | Add Saved Views list, create, edit and duplicate. | One view can supply several draft widgets. |
| P6-09 | Integrate view selection with compatible widget properties. | Draft updates resolve changed definitions. Published snapshots stay fixed. |
| P6-10 | Block deletion of referenced views until draft references are replaced or removed. | Impact list is accurate and published snapshots remain intact. |

**M2 gate** — Build High Value Overdue Bills with due date before cutoff and remaining balance above 100,000 MMK. Display one total card and one sorted table from the same view.

## 8. Task register — analytics, publication and rollout

### Phase 7 — Formula Builder

Allow numeric constants, approved metric references, addition, subtraction, multiplication, division, parentheses, comparisons, SUM, COUNT, AVG, MIN, MAX, ROUND, ABS, IF and COALESCE. Aggregate functions operate on allowed fields at a declared grain. Arithmetic combines compatible results. Cap expressions at 100 nodes and ten reference levels. Never pass input to eval, Function, SQL or a script engine.

| ID | Assignment | Proof required |
| --- | --- | --- |
| P7-01 | Add DashboardFormula storage, typed expression tree and allowed operator schema. | Round-trip the section 6 example. Reject unknown nodes and excessive depth. |
| P7-02 | Parse selectable tokens and typed expressions into the same tree. | Parentheses and precedence work. Invalid tokens produce a location and useful error. |
| P7-03 | Evaluate approved arithmetic and conditions on the server. | Division by zero returns unavailable. Percentages are formatted once. |
| P7-04 | Resolve metric dependencies in order. | Reject missing metrics, direct cycles and indirect cycles. |
| P7-05 | Check source permissions, units, currency, time period and grouping compatibility. | A restricted operand cannot leak through IF or COALESCE. |
| P7-06 | Build visual formula editor and operator picker. | A creator can build Collection Rate without typing code. |
| P7-07 | Add validated live preview. | Cancel stale requests and explain incompatible fields. |
| P7-08 | Integrate saved metrics into KPI and compatible chart widgets. | Calculations survive save and reopen and match the report. |

**Gate** — Verify collection, occupancy, maintenance completion, net cash movement and prior-period growth with section 9 fixtures.

### Phase 8 — Advanced widgets and interactions

| ID | Assignment | Proof required |
| --- | --- | --- |
| P8-01 | Add area and stacked bar charts. | Category and series totals reconcile. |
| P8-02 | Add comparison cards. | Prior period and change are labeled. Missing or zero baselines are handled. |
| P8-03 | Add gauge and progress widgets. | Target and actual values remain readable even above target. |
| P8-04 | Add conditional formatting. | Test rule boundaries with labels as well as color. |
| P8-05 | Add pivot tables with approved row and column dimensions. | Grand totals match the equivalent grouped query. |
| P8-06 | Add a heatmap. | Counts align with Myanmar day and hour buckets. |
| P8-07 | Add calendar widgets. | Only authorized date-based records appear. |
| P8-08 | Add image and logo widgets using approved stored PNG, JPEG and WebP files. | Invalid formats, inaccessible files and arbitrary external URLs are rejected. |
| P8-09 | Add quick actions from registered internal routes. | Actions enforce the target page's permission. |
| P8-10 | Implement drill-down and paginated record retrieval. | Selected context and row restrictions survive navigation. |
| P8-11 | Implement cross-filter selection and clear. | Compatible widgets change, selection stays visible and clearing restores the prior scope. |
| P8-12 | Add floor, date range and supported registered dimensions. | Unsupported scopes are labeled. No false tower breakdown for expenses. |
| P8-13 | Add manual, 30-second, 1-, 5- and 15-minute refresh. | Pause when hidden or editing. No overlapping requests. |
| P8-14 | Add fullscreen meeting display and exit control. | No edit tools in fullscreen. Existing access and refresh rules apply. |

**M3 gate** — Apply a target to a calculated metric. Select a tower, drill into eligible records, clear the selection and verify original totals return.

### Phase 9 — Publication and sharing

| ID | Assignment | Proof required |
| --- | --- | --- |
| P9-01 | Submit a validated version using the expected revision. | The review snapshot cannot change after submission. |
| P9-02 | Add an Approval Queue with pending reviews. | Only current publishers can open the queue. |
| P9-03 | Render the precise review snapshot with reviewer permissions. | Creator edits cannot alter the reviewed copy. |
| P9-04 | Reject with a required comment and expose the feedback to the creator. | The previous publication remains active. |
| P9-05 | Approve and publish atomically. | Two concurrent decisions yield one success. First approval alone grants no audience. |
| P9-06 | Manage specific users, roles and organization audiences separately. | A distributor can share without publishing or editing. |
| P9-07 | Revoke grants and clear stale results. | Access via a removed grant stops. A remaining valid grant still works. |
| P9-08 | List historical versions and review decisions. | Authorized users see versions in order without reading unauthorized results. |
| P9-09 | Restore a prior version into a fresh draft. | Current publication stays active until another approval. |
| P9-10 | Complete audit history for submission, decision, distribution, revocation and restore. | Every action identifies actor, time, outcome and version. |

**M4 gate** — Use four separate accounts. Creator submits, reviewer returns comments, creator resubmits, publisher approves, distributor grants access, viewer opens and distributor revokes. Confirm a direct data request is denied after the last grant is removed.

### Phase 10 — Templates, exports and business reporting

| ID | Assignment | Proof required |
| --- | --- | --- |
| P10-01 | Add Executive, Financial, Property, Maintenance, Security and Blank templates from the user plan. | Each template references registered sources and supported widgets. |
| P10-02 | Clone templates into private drafts. | IDs and references are remapped. Template changes cannot alter existing copies. |
| P10-03 | Add authorized organization template administration. | Templates store configuration only, without results, recipients or grants. |
| P10-04 | Add CSV and Excel through the existing export infrastructure. | Reauthorize the full filtered result. Prevent spreadsheet formula injection in text cells. |
| P10-05 | Add PDF through a tested print rendering path that supports Myanmar text shaping. | Charts, labels, reporting scope and Myanmar text are legible. |
| P10-06 | Add printable layouts and page breaks. | Wide tables, long reports and charts are not clipped. |
| P10-07 | Add configurable metric targets. | Actual versus target uses compatible units and filters. |
| P10-08 | Extend comparisons to equivalent prior periods. | Current partial months display the equivalent cutoff where available. |

**M5 gate** — Clone a template, change the copy, export each format with restricted and authorized accounts, and compare visible figures with the original query. Exclude restricted widgets from every file.

### Phase 11 — Scheduled reports and alerts

Use a separately invoked worker every minute, with database-backed leases. Run threshold evaluations every five minutes. Interpret schedules in Asia/Yangon. Support daily, weekly and monthly delivery and relative periods such as previous month. Skip absent calendar dates. Restrict jobs to published dashboards and eligible internal recipients. Check creator scheduling authority, current publication, audience and recipient access again before dispatch.

| ID | Assignment | Proof required |
| --- | --- | --- |
| P11-01 | Add schedule, alert and delivery models. | Unique delivery per job, occurrence, channel and recipient. |
| P11-02 | Build schedule editor with recurrence, local time, period, audience and enable switch. | Verify next run across December and January. |
| P11-03 | Build threshold editor for compatible numeric metrics. | Reject missing widgets, mismatched units and unauthorized recipients. |
| P11-04 | Add worker command and a no-send dry run. | Due jobs resolve without an open browser. Dry run sends nothing. |
| P11-05 | Claim jobs atomically and recover expired leases. | Two workers cannot process the same live claim. |
| P11-06 | Resolve active users and current role recipients, deduplicate and recheck access per user. | Disabled, revoked and ineligible recipients are skipped. |
| P11-07 | Add a dedicated dashboard notification scope and inbox integration. | Reports-only users receive their own notices. Existing service and visitor scopes are unchanged. |
| P11-08 | Use the existing mail infrastructure for authenticated internal links. | Mock transport proves no attachments, private values, public tokens or arbitrary addresses. |
| P11-09 | Add delivery history and bounded retries. | Retry transient failures after 1, 5 and 15 minutes. Terminal failures are visible. Completed deliveries are not resent. |
| P11-10 | Persist threshold transition state per recipient and scoped metric. | Trigger once on entry, rearm after recovery. Missing or restricted readings never trigger or rearm. |

**M6 gate** — With a fake clock and test transport, deliver one notice per channel per eligible recipient. Confirm no repeated alert for a continuous violation. Check access again when opening the email link.

### Phase 12 — Verification and rollout

| ID | Assignment | Proof required |
| --- | --- | --- |
| P12-01 | Review route authorization and object ownership. | Test direct requests as inactive, unauthorized, revoked and permitted users. |
| P12-02 | Measure database query counts and latency for 1, 12 and 30 widgets. | Compatible widgets share queries and all reads remain bounded. |
| P12-03 | Isolate cached results by user, access scope, version and normalized filters. | A second session never sees the first user's results. Clear on logout and denial. |
| P12-04 | Test partial errors and retries. | One failing widget leaves other results usable. |
| P12-05 | Verify desktop, tablet and mobile layouts. | Test 1440, 768 and 375 px, including keyboard interaction. |
| P12-06 | Verify English and Myanmar labels, dates, money and exports. | No clipping, missing glyphs or ambiguous reporting periods. |
| P12-07 | Run web and Electron build checks in an isolated environment. | Existing application routes and desktop distribution work. |
| P12-08 | Rehearse all migrations on a disposable copy with synthetic data. | Compare row counts, grants and representative reports before and after. |
| P12-09 | Instrument query duration, widget failures, review conflicts, retries and failed deliveries. | Logs exclude user data, sensitive values and raw queries. |
| P12-10 | Update the diagram and both guides to match verified behavior. | All documented routes, features and tasks are accurate. |
| P12-11 | Prepare a pilot for nominated roles with rollback steps. | Collect signed-off results for the user acceptance checklist. |
| P12-12 | Prepare the release checklist and deployment handoff. | Release owner approves rollout. No autonomous production deployment. |

**M7 gate** — Rehearse disabling the feature and stopping the worker while preserving all stored configurations. Confirm the three original Management Centre reports continue working. Enable generally only after pilot approval.

## 9. Test fixtures and regression checks

### Minimum deterministic scenarios

| Input or action | Expected result |
| --- | --- |
| Issue 100,000 this month, receive 80,000 on those bills and 10,000 on older bills this month | Billed 100,000, collected 80,000, cash 90,000, collection rate 80% |
| Same fixture with 15,000 still due from earlier bills | Total outstanding 35,000, including amounts older than the six-month chart |
| Billed zero or prior-period amount zero | Rate or growth unavailable, displayed as an em dash |
| Occupied 80 of 100 units | Current occupancy 80%, including when a previous month is selected |
| 15 completed of 20 eligible requests | Completion 75% |
| Previous 100,000 and current 120,000 | Growth 20% |
| Completed payments 100,000, non-cancelled expenses 25,000, completed refunds 5,000 | Net cash movement 70,000 |
| One invoice with several items and several payments | No multiplication of invoice amount. Split allocations reconcile to cents. |
| 17:29:59 UTC and 17:30:00 UTC on consecutive local-day boundary | Distinct Myanmar reporting dates |
| Inactive account or missing Reports | No dashboard access, including through a copied URL |
| Create only, Publish only and Share only | Each action succeeds only for the assigned capability and scope |
| Missing Billing, Visitors or Maintenance access | Affected data, formulas, drill-down, export and scheduled delivery are restricted |
| Concurrent edits or review decisions | No silent overwrite or double publication |
| Disabled mapping, missing field or archived dashboard | Safe unavailable state. No fallback unrestricted query. |
| 12 widgets with one adapter failing | Eleven successful results remain usable |
| Threshold 80%, readings 85, 78, 77, 82, 79 | Alerts at 78 and 79 only |
| Duplicate worker claim or recipient in two roles | One eligible delivery per channel and occurrence |

### Baseline from planning

Re-run on the implementation checkout. These are historical results, not a guarantee of the current branch.

| Existing suite | Observed |
| --- | --- |
| Management reports | 2 passed |
| Service permissions | 5 passed |
| Dashboard Excel export | 2 passed |
| Date and time | 7 passed |
| Menu dashboards | 11 passed, 2 failed |

The two existing menu failures concerned list pagination URL expectations and a 403 during the assigned-staff aggregate test. Compare the exact failures with the fresh baseline. Do not skip those tests, change assertions or relax authorization to make them pass. Record independent remediation separately. A changed failure is a regression until explained.

## 10. Verification commands and release checklist

Run from the repository root in PowerShell. Use installed local tools. Run only commands relevant to the assigned task. The full suite belongs at milestone gates. Never point integration tests, migration rehearsal or notification tests at a live database or mail service.

```powershell
git status --short
git diff --check
& .\node_modules\.bin\tsx.cmd --test scripts/test-management-reports.ts scripts/test-menu-dashboards.ts scripts/test-service-permissions.ts
& .\node_modules\.bin\tsx.cmd --test scripts/test-dashboard-export.ts scripts/test-date-time.ts
& .\node_modules\.bin\prisma.cmd validate
& .\node_modules\.bin\tsc.cmd --noEmit --incremental false
npm.cmd run lint
```

After P0-04 adds the builder test command, run it for every relevant task. From P1-01 onward, run integration checks against a disposable PostgreSQL database with an explicit test-only connection and refusal to run against the application database. The existing build regenerates Prisma Client. Run it only in the designated build environment.

```powershell
npm.cmd run test:dashboard-builder
npm.cmd run build
```

### Reviewer sign-off

- [ ] Current task ID and acceptance test match.
- [ ] Files and dependencies are confined to the assignment.
- [ ] No unrelated application changes or weakened permissions.
- [ ] Financial definitions and reporting scopes preserved.
- [ ] Relevant tests and build evidence recorded with any baseline differences.
- [ ] Negative cases, concurrent updates and access revocation covered where applicable.
- [ ] No real emails sent, production databases changed or deployments performed during tests.
- [ ] Phase gate passed or the exact blocker is documented.
- [ ] Handoff identifies the next eligible task.
