# Sky Haven Management Centre — User plan

**Audience** — Managers, dashboard creators, administrators and reviewers  
**Status** — Proposed feature. The steps below describe the planned experience.  
**Related documents** — [Implementation plan](DASHBOARD_AGENT_PLAN.md) · [System diagram](management-dashboard.mmd)

## What you will be able to do

Build a dashboard from the information you already use in Sky Haven. Start with a chart or a single number, arrange the page, and save it for your next meeting. Once a publisher approves the dashboard, someone with sharing permission can choose its audience.

Dashboard design, approval and sharing are separate responsibilities. An administrator can assign any combination of these permissions to a role. Every viewer keeps their own data access.

## 1. Find your dashboards

Open **Reports → Management Centre → Dashboards**. The Executive Overview, Financial Reports and Operational Reports will remain available.

| Section | What you can do |
| --- | --- |
| My Dashboards | Open your work, continue a draft, duplicate a dashboard or set a personal default. |
| Shared With Me | Open dashboards shared with your account or role. |
| Organization | Find published dashboards available to all eligible Reports users. |
| Archived | Restore an archived dashboard if your role allows it. |
| Saved Views | Keep frequently used fields, filters and calculations together. |
| Data Sources | Configure business datasets if you have source administration rights. |
| Approval Queue | Review submitted dashboard versions and leave feedback. |
| Scheduled Reports and Alerts | Manage reminders and threshold notifications. |

Only available actions appear. Your personal default opens when you enter the dashboard library. If you lose access, the library opens instead.

## 2. Build a monthly management dashboard

This example uses illustrative amounts. Your dashboard will use authorized Sky Haven records.

1. Select **New Dashboard → Blank**. Enter **Monthly CEO Dashboard** and select **Create**.
2. Select **Add Widget → KPI Card**. Choose **Financial → Billed this period**. Set the display format to currency.
3. Add cards for **Collected on these bills**, **Outstanding** and **Occupancy today**.
4. Add a **Line Chart**. Choose **Monthly financial summary**, use **Month** along the bottom and **Cash received** as the value. Show the six months ending in the selected month.
5. Add a **Donut Chart** for current unit status. Include occupied, available and other units.
6. Add a **Table** of outstanding bills. Sort the remaining balance from highest to lowest and show the first ten.
7. Drag the cards into the top row. Place the charts side by side and stretch the table across the bottom. Use the move and resize controls if you prefer the keyboard.
8. Select a month and tower. Preview the dashboard on desktop and mobile. Check the reporting date on each widget.
9. Select **Save** and wait for **Saved**. Reopen the dashboard to check that its layout and filters were retained.
10. Choose **Set as my default** for personal use, or **Submit for review** to start publication.

### Example layout

```text
Monthly CEO Dashboard                    [Preview] [Save] [Submit]
[Reporting month]       [Tower]          [Clear filters] [Refresh]

+----------------+----------------+----------------+--------------+
| Billed         | Collected      | Outstanding    | Occupancy    |
| 100,000 MMK    | 80,000 MMK     | 35,000 MMK     | 80% today    |
+----------------+----------------+----------------+--------------+
| Cash received by month          | Current unit status           |
| Six-month line chart            | Occupied / Available / Other  |
+---------------------------------+-------------------------------+
| Ten largest unpaid balances                                     |
| Bill number     Unit     Due date     Age     Remaining balance |
+-----------------------------------------------------------------+
```

In this example, 20,000 MMK remains on bills issued this month. Another 15,000 MMK remains from earlier months, bringing the total outstanding to 35,000 MMK.

### How to read the numbers

| Label | Meaning |
| --- | --- |
| Billed | Value of eligible bills issued during the selected period. |
| Collected on these bills | Amount collected against that group of bills by the reporting cutoff. |
| Cash received | Completed receipts during the selected period, including receipts against earlier bills. |
| Outstanding | All eligible unpaid balances at the cutoff, including older bills. |
| Overdue | Unpaid amounts whose due dates have passed. |
| Occupancy today | Current occupied units divided by current total units. Selecting a previous month does not reconstruct past occupancy. |

## 3. Choose a starting point

| Template | Useful for | Included information |
| --- | --- | --- |
| Executive | General management | Billing, collections, outstanding balances, occupancy and maintenance |
| Financial | Finance teams | Receipts, aging, bill categories, expenses and tower comparisons |
| Property | Property managers | Unit status, availability and occupancy by tower |
| Maintenance | Service managers | Request status, category, completion, cost and preventive work |
| Security | Security teams | Check-ins, check-outs, visitor passes and deliveries |
| Blank | A new business question | An empty layout |

Creating a dashboard from a template makes a private copy. Future template updates leave that copy unchanged.

## 4. Customize the page

A **widget** is one item on the dashboard. Select any widget to edit its title, color, number format, data, filters, size and behavior. You can duplicate it, remove it, undo a change or redo it.

| What you want to see | Suggested widget |
| --- | --- |
| One important number or change since last month | KPI card or comparison card |
| Differences between buildings or categories | Bar chart or stacked bar chart |
| Change over time | Line chart or area chart |
| How a total is divided | Pie chart or donut chart |
| Progress toward a target | Gauge or progress bar |
| Individual records | Data table |
| Tower totals by month | Pivot table |
| Busy days and hours | Heatmap |
| Planned activities | Calendar |
| Guidance or company branding | Text, heading, logo or image |
| A shortcut to a permitted Sky Haven page | Quick action |

The planned limit is 30 widgets per dashboard. On a phone, widgets appear in a single column. A smaller dashboard is often easier to use during a meeting.

## 5. Save a view for repeated use

A **saved view** remembers which information to select and how to organize it. It can supply several widgets.

### Example — High Value Overdue Bills

| Setting | Selection |
| --- | --- |
| Source | Outstanding bills |
| Conditions | Due date before the reporting cutoff **and** remaining balance greater than 100,000 MMK |
| Tower | Tower A, or leave it open for the dashboard tower filter |
| Columns | Bill number, unit, due date, original amount and remaining balance |
| Sort | Largest remaining balance first |

Select **Preview** and check several records. Then select **Save View**. Use the same view in a table and in a card showing the sum of all matching balances. Limiting the table to ten rows does not limit the card to ten bills unless you explicitly choose that calculation.

Changes to a saved view affect drafts that use it. A published dashboard keeps its approved definition until a revised version is published. The underlying figures continue to refresh.

## 6. Calculate a business measure

Open **Add Widget → Calculated metric**. Insert the fields and operators from the formula editor, choose a format and preview the answer.

| Measure | Calculation | Example result |
| --- | --- | --- |
| Collection rate | Collected on these bills ÷ billed × 100 | 80,000 ÷ 100,000 gives 80% |
| Occupancy rate | Occupied units ÷ total units × 100 | 450 of 500 gives 90% |
| Maintenance completion | Completed requests ÷ total eligible requests × 100 | 85 of 100 gives 85% |
| Growth | (Current value − previous value) ÷ previous value × 100 | 120,000 after 100,000 gives 20% |

A dash (—) means a calculation is unavailable, for example when the denominator is zero. A restricted result means your access does not cover all required inputs.

For a collection target, you could choose green at 90% or higher, amber from 75% to below 90%, and red below 75%. Each range also gets a text label. These are example targets you can change.

## 7. Explore and export

- **Global filters** change the month, tower, floor or date range for compatible widgets. Each widget shows its actual scope. Expenses without a tower assignment remain clearly labeled as covering all towers.
- **Cross-filtering** lets you select a tower on a chart and see matching rows in another widget. Choose **Clear filters** to remove the selection.
- **Drill-down** opens the records behind a result. For an outstanding balance, follow the bill list to an authorized bill and its payment details.
- **Refresh** can run manually or every 30 seconds, 1 minute, 5 minutes or 15 minutes. Automatic refresh pauses during editing and while the tab is hidden.
- **Fullscreen** displays the dashboard for meetings. Check who can see the screen before displaying private information.
- **Export** creates an Excel workbook, CSV or PDF if your role permits it. Check the active filters and reporting date first. Restricted data is excluded.

## 8. Submit, approve and share

| Person | What they do | Result |
| --- | --- | --- |
| Creator | Save a private dashboard and select **Submit for review**. | A fixed copy of that version goes to the reviewer. |
| Publisher | Open **Approval Queue**, preview the submitted version, then approve it or return it with comments. | Approval makes that version available for sharing. |
| Sharing administrator | Select **Share** and choose specific internal users, roles or the organization. | Eligible recipients can open the published version. |
| Viewer | Open the dashboard, explore permitted data and optionally make it the default. | The dashboard uses the viewer’s current access. |

A new publication without an audience stays private. Existing audiences see the last approved version while a creator makes changes. Restoring a previous version creates a new draft for review. Removing a share removes that route to access. A user may still have access through another role or organization grant.

A Finance dashboard shared with a visitor-services user does not grant Billing permission. Financial widgets stay restricted even if another widget uses them in a formula.

## 9. Administrator setup

### Assign responsibilities

Open **User Management → Roles**. Enable Reports and the required business permissions, then choose the dashboard actions for each role. The following is one possible arrangement.

| Example role | Create | Publish | Share |
| --- | --- | --- | --- |
| Report creator | Yes | No | No |
| Report reviewer | No | Yes | No |
| Distribution manager | No | No | Yes |
| General manager | Yes | Yes | Yes |
| Viewer | No | No | No |

Export, scheduling, alerts, dataset management and editing other users’ drafts are separately controlled.

### Create a dataset

1. Open **Data Sources → New Source** and enter **Payments by Tower**.
2. Select **Payments** and the approved relationship through the linked bill to the unit and building.
3. Allow payment date, amount, status and building name. Enable sum, count and average.
4. Preview a known month. Check invoice payments and standalone charges against the financial report.
5. Enable the source. Authorized creators can now use it in a saved view.

Administrators can combine approved tables and relationships through the interface. A developer must register any new relationship outside that catalog. Before disabling a source, review the list of affected dashboards.

## 10. Schedule reports and set alerts

**Monthly report example** — Select the Financial Dashboard, choose monthly delivery on day 1 at 9 AM Myanmar time, and select the previous month as the reporting period. Choose eligible internal users or roles.

**Threshold example** — Choose Collection Rate, select **Below 80%**, and choose recipients. A notification is sent when the rate crosses below 80%. It will not repeat while the rate stays below that threshold. It becomes ready to alert again after recovery.

Recipients receive an in-app notification and an email with a sign-in link. Emails contain no attachments or private metric values. Access is checked again when the dashboard opens.

## 11. What to do when something looks wrong

| What you see | What to check |
| --- | --- |
| No matching records | Clear optional filters and verify the selected dates. |
| Restricted | Ask the role administrator to check your dashboard and business-data permissions. |
| Configuration unavailable | Ask the creator to review the source mapping or formula and resubmit the dashboard. |
| Another version was saved | Keep your unsaved work, reload the newer draft and reapply the changes you want. |
| A single widget failed | Retry that widget and check its last update time. Other widgets can remain available. |
| Published changes are missing | Check whether the latest draft was submitted and approved. |

## 12. Release and acceptance checklist

| Milestone | What users should be able to demonstrate |
| --- | --- |
| M1 | Create a personal dashboard, rearrange it, save it and reopen it with real report figures. |
| M2 | Map a permitted source and build a reusable filtered view. |
| M3 | Calculate a percentage, set a target, filter a chart and inspect its records. |
| M4 | Submit, reject, revise, publish, share, revoke and restore a dashboard using separate roles. |
| M5 | Copy a template and export authorized results. |
| M6 | Receive a scheduled link and one alert per threshold crossing. |
| M7 | Complete the same core workflow in English and Myanmar on supported devices. |

Before rollout, ask a creator, reviewer, sharing administrator and viewer to complete the workflow with separate accounts. Compare the figures with the existing Management Centre for the same period and tower.
