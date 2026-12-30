# Sky Haven — Dashboard Builder UI Design Review

**Scope** — UI design of the Dynamic Management Dashboard Builder: the plan in
[DASHBOARD_AGENT_PLAN.md](DASHBOARD_AGENT_PLAN.md) and the implemented designer surface.
**Method** — Static code review of the repository at commit `7b56df7`. No browser verification was performed
(dev server not running), so layout, spacing and responsive claims are read from source, not observed.
**Related** — [User plan](DASHBOARD_USER_PLAN.md) · [System diagram](management-dashboard.mmd)

## Implemented surface reviewed

| Area | Files |
| --- | --- |
| Library + designer | `src/app/(dashboard)/dashboard/reports/management-centre/dashboards/` — `page.tsx`, `[id]/page.tsx`, `workspace.tsx` (468 lines), `workspace.module.css` |
| Entry point | `src/app/(dashboard)/dashboard/reports/management-centre/page.tsx` |
| Existing conventions | `report-ui.tsx`, `management.module.css`, `financial/aging-report.tsx` |
| Shared contracts | `src/lib/dashboard-builder/` — `schemas.ts`, `catalog.ts`, `display.ts`, `filters.ts`, `layout.ts`, `history.ts` |

Existing visual conventions to preserve, per plan section 2 and 3: `ReportFrame` page shell with
`VisitorBreadcrumb`, `OverviewCards` metric cards, the shared `Chart` component, Mantine 7 primitives,
`MonthPickerInput` filters carried in URL query params, and `[en, mm]` tuple labels through `useTranslation`.

## Severity legend

- **S1 — Blocks release**: violates a stated product invariant or a phase gate the code already claims.
- **S2 — Design defect**: coherent feature, wrong or incomplete interaction/visual model.
- **S3 — Refinement**: polish, affordance or clarity.

---

## A. Design system conventions not followed

### A1 (S1) The entire builder is English-only

The app localises through `[en, mm]` label tuples (`src/lib/menu-dashboards.ts:33-34`) and the
`useTranslation` hook. Neither appears anywhere in the dashboard UI. Every string in `workspace.tsx` is
hardcoded: `My dashboards`, `New dashboard name`, `Add widget`, `Data source`, `Calculation`,
`Drag to reorder`, `Latest row uses the last row in this data source...`, `Restricted`,
`Save to load data.`, plus all field labels in `src/lib/dashboard-builder/display.ts:1-9`.

Conflicts with plan section 2 ("Preserve ... English/Myanmar language preference"), P2-08, P12-06 and
milestone M7. This is the most expensive finding to defer: roughly 60 strings across the designer, plus
server-side error text, get reworked twice if it is not extracted now.

### A2 (S1) No navigation registration, no breadcrumb, no active state

Plan P2-02 requires the Dashboards entry "including icons, active state and breadcrumbs". Present state: a
bare unstyled `Link` rendered inside the Executive Overview body
(`management-centre/page.tsx:53`), and no `management-centre/dashboards` reference anywhere in `src/lib/`.
Consequences: the entry is absent from the sidebar and breadcrumbs, `sidebar-active.ts` cannot highlight it,
and the new pages render `<Stack p="md">` with no `VisitorBreadcrumb`, unlike every sibling report page
(`report-ui.tsx:50`). The link is also styled differently from the adjacent `s.jump` links.

### A3 (S2) Month filter diverges from the established control

Existing reports use `MonthPickerInput` with an icon, `aria-label`, `valueFormat="MMM YYYY"` and enforced
`minDate`/`maxDate` (`report-ui.tsx:54-57`). The builder uses a native
`TextInput type="month"` (`workspace.tsx:249`): browser-drawn, unlocalisable, no icon, no `MMM YYYY`
display, and the future-month rejection rule from plan section 4 exists only as a `max` attribute.

### A4 (S2) KPI widget does not reuse the metric card system

`Metrics` wraps `OverviewCards` with per-label icons and rotating icon colours (`report-ui.tsx:78-93`).
Builder KPIs render a bare `<Text fw={600} size="xl">` (`workspace.tsx:421-423`). A dashboard sitting
next to the Management Centre it draws its numbers from will show two different card designs for the same
figure — the plan's core acceptance test is comparing the two side by side (P4-02, M1 gate).

### A5 (S2) Charts drop the shared chart conventions

`Chart` (`report-ui.tsx:109-132`) sets `accessibilityLayer`, `CartesianGrid vertical={false}`, bar
`radius={[4,4,0,0]}`, `maxBarSize`, `isAnimationActive={false}`, tick font sizes, Y-axis compact-number
formatting, long-label truncation, a `note` explanation, and an explicit "No activity for this selection"
state. The builder's bar, line and donut renderers (`workspace.tsx:427-442`) have none of these.

Specific defects: no `accessibilityLayer` (keyboard/screen-reader chart access, against plan P3-12 and
P12-05 intent); animation left enabled, so every 30-second auto-refresh re-animates; raw numeric axis ticks
instead of compact ones, so `12500000` overflows the 55px gutter used by existing charts; untruncated
category labels. The donut legend renders raw keys — `awaitingApproval`, `checkIns` — because `Legend`
there has no `formatter={fieldLabel}`, unlike the bar and line renderers.

### A6 (S1) `window.confirm` is unlocalisable and off-system

Archive confirmation (`workspace.tsx:94`) and the unsaved-exit guard (`workspace.tsx:232`) use native
dialogs, which also fire on `beforeunload` (`workspace.tsx:111-116`). Native dialogs cannot be translated,
cannot follow the Myanmar font/theme, and cannot carry the plan's required detail (which dashboard, what is
lost, whether jobs are suspended — section 5 "Archive").

### A7 (S3) Colour picker is a native input

`TextInput type="color"` (`workspace.tsx:335`) gives an OS swatch with no hex entry and no palette of the
four established series colours already defined in `report-ui.tsx:107`.

---

## B. Divergence between the plan and the implemented UI

### B1 (S2) The grid is one-dimensional; `layout` persists unused coordinates

`schemas.ts:17-23` validates a full 2D model — `x` (0-11), `y` (0-1000), `w` (1-12), `h` (1-30) — including
the `x + w <= 12` bound. The designer writes those values on every insert (`workspace.tsx:199`) and on
duplicate. Rendering reads **only** `w`, mapped to two bucketed spans (`workspace.tsx:277`:
`w > 6 ? 12 : 6`), and the grid flows in DOM order.

So the plan's P3-05 ("drag movement and persist layout", "reopening preserves positions"), P3-06 ("resize
constraints per widget kind", out-of-bounds rejection) and the section 3 "Desktop uses 12 columns ... row
height 40 px ... no overlap ... persist desktop positions" contract are not implemented — the surface is a
reorderable list with half/full width. The `y`/`h` values, and `x` beyond a constant `0`, are dead data.
React Grid Layout is not a dependency, so P3-01 has not started.

The design risk is the schema, not the missing feature: v1 configs will carry `y` and `h` numbers that were
never honoured. Decide explicitly before P9-01 freezes published snapshots — either build the 2D canvas, or
shrink the stored model to an order plus a width class while `schemaVersion` is still 1.

### B2 (S2) No tablet layout

Plan section 3 specifies "Desktop uses 12 columns, tablet 6, mobile one ordered column". The stylesheet has
a single breakpoint, `@media (max-width: 767px)` (`workspace.module.css:39-42`). Between 768 and roughly
1024 px a span-6 widget is half of a 12-column track on a narrow screen. P12-05 ("test 1440, 768 and 375 px")
will surface this.

### B3 (S2) Five configured fields have no control and no effect

`add()` writes `appearance.showDataLabels` (`workspace.tsx:198`) and `create` writes
`settings.defaultPeriod`, `defaultTowerId`, `showFilters` (`workspace.tsx:49-52`). The renderer reads none of
them. `appearance.format` (`schemas.ts:41-46`, the `number | currency | percentage` enum) has **zero**
references outside the schema — `formatDashboardValue` infers currency from the measure name via a hardcoded
`moneyFields` set (`display.ts:11`).

Net effect: plan P4-05 ("KPI cards with currency, count and percentage formats") is not user-configurable,
`showFilters` cannot hide filters, and the dashboard cannot open on anything except the current month.
Validated-but-inert fields invite creators to set expectations the app will not honour.

### B4 (S2) Widget result states collapse into a generic failure

`Widget` (`workspace.tsx:414-417`) handles `success`, `restricted` and `empty`, then folds both
`configuration_error` and `error` into one "Unable to display widget" line. `schemas.ts:105` declares all
five statuses. Against P4-04 ("Empty, unavailable, restricted and zero have distinct displays") and P12-04.

There is also no design for the most consequential state in this product. Plan section 4 requires a
restricted widget to show a safe placeholder, and section 6 requires per-widget statuses — but the UI gives
the viewer no reason, no affected-field hint, and no route to an administrator. A creator who adds
`management.maintenance` without the maintenance permission sees three words.

### B5 (S2) Library lacks the planned sections

P2-03 requires tabs for My Dashboards, Shared With Me, Organization and Archived. Implemented: an
active/archived toggle (`workspace.tsx:78-79`). The page title is hardcoded "My dashboards", which also
mislabels the container once the other sections exist.

### B6 (S2) Global filters are local component state, not URL state

Existing report pages keep `month` and `tower` in the URL and thread the query string across the three
report pages (`report-ui.tsx:34-40`), so a filter selection survives navigation and the URL is shareable.
The builder keeps them in `useState` (`workspace.tsx:106-107`). Selecting Tower A in Management Centre, then
opening a dashboard, silently resets to All towers. It also means a published dashboard cannot be deep-linked
to a period — relevant to P8-10 drill-down and P11-08 authenticated email links.

### B7 (S3) "Preview" doubles as the read-only mode

The same toggle produces the editor-hidden preview (`workspace.tsx:235`, labelled "Back to editor"). Plan
P3-11 (draft preview) and P8-14 (fullscreen meeting display) are different experiences: one is an editor
checking work, the other is a shared screen with no edit affordances at all.

---

## C. Interaction defects

### C1 (S2) Any unsaved edit blanks every widget's data

`enabled: !!loaded.data && !draft` (`workspace.tsx:143`) makes the data query inactive the moment anything is
dirty, so each card falls back to "Save to load data." (`workspace.tsx:416`). Renaming a widget, undoing, or
changing a colour — all reverted by autosave within five seconds — temporarily destroys the dashboard. The
`Refresh` button is disabled while dirty (`workspace.tsx:260`) and both export buttons are as well
(`workspace.tsx:262-263`), with no explanation for why.

This is the highest-friction issue in the current surface. Recommended direction: keep rendering the last
saved snapshot during editing, mark it clearly as stale or pre-save, and reserve the disabled-refresh
pattern for genuinely unsafe cases.

### C2 (S2) Every widget's property panel is always expanded

Inside each card: title input, up to five source/measure/dimension/calculation selects, a filter editor with
its own add/remove rows, a colour input, a legend switch, and six action buttons
(`workspace.tsx:281-355`). Plan P3-03 describes four regions — toolbar, component list, canvas, properties
panel — implying a selection-driven side panel. At the 30-widget limit a creator sees forms, not a dashboard,
and the canvas cannot be read while it is being built.

### C3 (S3) Library list blanks during every refetch

`filtered` is `undefined` while `list.isFetching` (`workspace.tsx:72`) — which includes background refetches —
but the loading message is gated on `list.isLoading` (`workspace.tsx:84`), which is first-load only. After
archive, restore, duplicate or set-default the rows vanish with no spinner.

### C4 (S3) Limits and blocked actions are silent

The 30-widget ceiling disables Add (`workspace.tsx:247-248`) and the 8-filter ceiling disables Add filter
(`workspace.tsx:409`) with no reason given; `add()`/`addText()` return early without feedback
(`workspace.tsx:193, 209`). Conflicts with P2-08's requirement that no state be unexplained.

### C5 (S3) Drag has no drop target

`draggable` sits on the "Drag to reorder" button (`workspace.tsx:341-343`) and drop is accepted on the card.
There is no drop indicator, placeholder, ghost or lift state, so a reorder is committed blind. Keyboard
alternative (Move up/down, `workspace.tsx:344-345`) exists and is good.

### C6 (S3) Denied and failed loads are indistinguishable

`loaded.error` renders one red `Alert` with the raw message (`workspace.tsx:229`). P2-08 requires distinct
loading, empty, denied and error states; section 6 defines 401/403/404/409 semantics that the UI collapses.

### C7 (S3) Builder entry flickers on a client-side query

`page.tsx:47-53` fetches `/api/management-dashboards/status` to decide whether to render the link, while the
route itself is gated server-side on `MANAGEMENT_DASHBOARDS_ENABLED`. The link appears after mount, shifting
the layout for users with the flag on.

---

## D. What is working well

- **Honest filter semantics.** "Filter summary rows" plus the explicit note that these apply after month and
  tower and do not filter individual bills (`workspace.tsx:380-382`) matches plan P8-12's prohibition on
  false scopes. Rare and worth preserving.
- **Occupancy is labelled as current** regardless of reporting month (`workspace.tsx:356`), per section 4.
- **Autosave conflict messaging** (`workspace.tsx:266-271`): paused autosave, retained changes, an explicit
  "Your changes are still available" — this implements section 5's 409 contract at the copy level.
- **Table interactions** are the strongest part of the surface: sortable headers with `aria-sort`, page reset
  on sort change, nulls sorted last with stable comparison (`display.ts:27-37`), 10-row default per section 6.
- **The donut's first series reuses the user's chosen colour and the rest draw from a fixed palette**
  (`workspace.tsx:368`), which keeps the visual link between configuration and result.
- **CSS uses Mantine tokens** (`--mantine-color-default-border`, `--mantine-font-size-sm`) rather than literals.
- **Schema discipline**: discriminated unions per widget type, `.strict()` throughout, unique-ID refinement,
  bounded IDs/titles/filters, and an enumerated source catalog that a browser cannot widen (`schemas.ts:5-13`).

---

## E. Recommended order

| Step | Work | Findings |
| --- | --- | --- |
| 1 | Extract every builder string into `[en, mm]` and adopt `useTranslation`; replace `window.confirm` with Mantine `Modal` | A1, A6 |
| 2 | Register Dashboards in `menu-dashboards.ts` with icon and href, wire `sidebar-active.ts`, add `VisitorBreadcrumb` to both pages, reuse `ReportFrame` page shell | A2 |
| 3 | Switch to `MonthPickerInput`, move `month`/`tower` into URL params, reuse the shared `Chart` or lift its conventions into a builder chart | A3, A5, B6 |
| 4 | Render builder KPIs through `OverviewCards` | A4 |
| 5 | Keep last-saved widget data visible while dirty; explain disabled Refresh/Export | C1 |
| 6 | Decide the layout model: build the 2D canvas (P3-01, React Grid Layout, tablet breakpoint, drop indicator) **or** reduce stored layout to order + width class while `schemaVersion` is 1 | B1, B2, C5 |
| 7 | Resolve inert fields: add controls for `appearance.format`, `showDataLabels`, `defaultTowerId`, `showFilters` or remove them from the schema | B3 |
| 8 | Design the distinct `configuration_error` / `error` / `restricted` treatments with a reason and an owner, plus per-widget retry | B4, C6 |
| 9 | Move properties into a selection-driven panel with a collapsed-by-default state | C2 |
| 10 | Library tabs, non-blanking refetch, visible limit messaging, split Preview from Fullscreen | B5, C3, C4, B7 |

Steps 1-5 restore the conventions the rest of Management Centre already follows and should precede any new
phase work: each later phase renders more UI through the same four patterns (strings, cards, charts, dialogs),
so deferring multiplies the surface that needs converting.

---

## F. Reproduce these findings

```powershell
git status --short
git log --oneline -1

# Convention adoption is absent in the builder path
Select-String -Path "src/app/(dashboard)/dashboard/reports/management-centre/dashboards/*.tsx" -Pattern "useTranslation|VisitorBreadcrumb|OverviewCards|MonthPickerInput"

# Dead fields: declared and written, never read by the renderer
Select-String -Path src/lib/dashboard-builder/*.ts,"src/app/(dashboard)/dashboard/reports/management-centre/dashboards/*.tsx" -Pattern "showDataLabels|defaultTowerId|defaultPeriod|showFilters|appearance.format|layout.x|layout.y|layout.h"

# Layout bucketing reads only w; single responsive breakpoint
Select-String -Path "src/app/(dashboard)/dashboard/reports/management-centre/dashboards/workspace.module.css" -Pattern "max-width|grid-column"

# Grid dependency absent, so P3-01 has not started
Select-String -Path package.json -Pattern "grid-layout|react-grid"

# Not visually verified: start the app with the feature flag
$env:MANAGEMENT_DASHBOARDS_ENABLED = "true"
npm.cmd run dev -- -p 3001
```

**Unverified by this review** — anything requiring a running page: actual spacing and clipping at 1440 /
768 / 375 px, Myanmar glyph coverage once strings are extracted, chart tooltip behaviour, drag feel, print
and export rendering, and the Electron build check from P12-07. A Windows note for whoever runs the app:
`npm install` fails with `EPERM` on `prisma generate` while `next dev` holds the Prisma query engine DLL;
stop the dev server first.
