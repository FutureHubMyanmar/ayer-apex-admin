# Sky Haven Admin Panel UI/UX Redesign Plan

**ပထမ Pilot မှာ Main Dashboard တစ်ခုနဲ့ Visitor Approvals feature တစ်ခုပဲ အစအဆုံး ပြင်ပြီး စမ်းသုံးမယ်။** Dashboard layout နဲ့ List → Detail → Create/Edit/Delete → List ပြန်ရောက်တဲ့ flow ကို project owner စိတ်တိုင်းကျတဲ့အထိ pilot ပေါ်မှာ ပြန်ညှိမယ်။ Owner က pilot ကို အတည်ပြုပြီးမှ ကျန် pages တွေမှာ အဲဒီပုံစံကို ဆက်သုံးမယ်။

Pilot UI ကို [design.md](design.md#pilot-scope) တွင် ကြည့်ပါ။ Scope နှင့် review စည်းမျဉ်းများကို [rules.md](rules.md#pilot-and-rollout) တွင် ကြည့်ပါ။

## Pilot scope

| လုပ်မည့်အပိုင်း | လက်ရှိ route | Pilot ရလဒ် |
| --- | --- | --- |
| Main Dashboard | `/dashboard` | Page layout၊ role အလိုက် ဖြစ်သင့်တဲ့ KPI/quick actions နှင့် Visitor approvals queue |
| Visitor Approvals List | `/dashboard/visitors/approval` | Breadcrumb၊ title/action၊ tabs၊ filters၊ table၊ count နှင့် pagination |
| Visitor Approval Detail | `/dashboard/visitors/approval/[id]` | Record context၊ status၊ သက်ဆိုင်ရာ actions နှင့် မူလ list context ဆီ ပြန်သွားနိုင်မှု |
| Visitor Approval Create/Edit/Delete | Approval List နှင့် Detail ရှိ လက်ရှိ modals/actions | Complete CRUD၊ validation၊ confirmation နှင့် success/error feedback |

Pilot တွင် route page files **၃ ခု** ရှိသည်။ Create/Edit/Delete အတွက် approval feature ၏ လက်ရှိ modal နှင့် action ကို သုံးသည်။ လက်ရှိ admin page files ၁၀၉ ခုအနက် ကျန် **၁၀၆ ခု** ကို အတည်ပြုပြီးမှ rollout အဖြစ် ကိုင်တွယ်မည်။ `/dashboard/overview/visitors` အပါအဝင် module overviews၊ Visitor Registration၊ History နှင့် Delivery တို့ကို rollout စာရင်းထဲတွင် ထားသည်။

## Phase 0 — Pilot task နှင့် baseline သတ်မှတ်ခြင်း

1. လက်ရှိ Dashboard၊ Approvals list/detail နှင့် create/edit/delete dialog ကို desktop/mobile တွင် ကြည့်ပြီး Front Desk ဝန်ထမ်းက ဘယ်နေရာမှာ ဘာလုပ်ရမလဲ ရှာရခက်သည်ကို မှတ်ပါ။
2. စမ်းသပ်ရန် Pending၊ Approved နှင့် Rejected demo records၊ filter မကိုက်သည့် case၊ records မရှိသည့် case နှင့် pagination အတွက် records တစ်မျက်နှာစာထက်များသော case ပြင်ဆင်ပါ။ လုပ်ပိုင်ခွင့်အလိုက် permitted account နှင့် restricted account သုံးပါ။
3. Baseline flow သတ်မှတ်ပါ။ Main Dashboard မှ pending visitor တစ်ယောက်ရှာ၊ detail မှ approve လုပ်၊ Pending list သို့ ပြန်သွားပြီး count ကို စစ်ပါ။ Create/Edit/Delete ကို demo record ဖြင့် သီးသန့် စမ်းပါ။ ကြာချိန်၊ မှားဝင်သည့် page၊ filter ပြန်ရွေးရသည့်အကြိမ်နှင့် အလုပ်ပြီးကြောင်း ဘယ်လိုသိလဲ မှတ်ပါ။
4. Pilot တွင် အသုံးပြုမည့် page spacing၊ breadcrumb hierarchy၊ action placement နှင့် dashboard row order တို့ကို list နှင့် detail နမူနာတွင် သတ်မှတ်ပါ။ Phase 1 အတွက် layout နှင့် data states ကို [design.md](design.md) မှ reference ယူပါ။

**ပြီးစီးမှု** — Pilot scope၊ စမ်းမည့် tasks၊ accounts၊ representative records နှင့် လက်ရှိ UI မှ friction points ကို တစ်စုတည်း ရရှိထားရမည်။

## Phase 1 — Dashboard နှင့် Approval CRUD ကို တစ်ဆက်တည်း တည်ဆောက်ခြင်း

### 1A — Pilot page layout

- `DashboardAppShell`၊ Mantine၊ theme နှင့် ဘာသာစကားရွေးချယ်မှုကို ပြန်သုံးပါ။ Breadcrumb ကို page content တွင် title အပေါ် ထားပါ။ Dashboard Home တွင် title ဖြင့် context ပြပါ။
- Shared header၊ filter panel နှင့် table layout ကို pilot pages တွင် ခေါ်သုံးပါ။ Pilot-specific visual changes ကို သက်ဆိုင်ရာ page/component scope တွင် ထားပြီး ရှိပြီးသား component defaults ကြောင့် rollout pages layout ပြောင်းမသွားကြောင်း စစ်ပါ။

### 1B — Main Dashboard

- ရှိပြီးသား KPI/overview data ကို သက်ဆိုင်ရာ role နှင့် source scope အလိုက် စီပါ။ အပေါ်ဆုံးမှာ **Needs attention** နှင့် လုပ်ပိုင်ခွင့်ရှိသည့် Quick action တို့ကို မြင်ရပါစေ။ **Today** တွင် အတည်ပြုနိုင်သော source မှ items ကိုသာ ပြပါ။ KPI၊ charts နှင့် detail links တို့ကို အောက်ပိုင်းတွင် ထားပါ။
- **Visitor approvals** card က Pending count ကို ပြပြီး `/dashboard/visitors/approval?status=Pending` ကို ဖွင့်ပါ။ Count၊ badge/tab နှင့် destination list ကို တူညီသော session scope နှင့် status filter ဖြင့် တွက်ပါ။ လိုအပ်လျှင် လက်ရှိ resource summary scope ကို ပြန်သုံးပါ။
- Count data အတွက် loading၊ zero၊ error နှင့် source timestamp ကို ပြပါ။ Other KPI cards ကို လက်ရှိ source နဲ့ စစ်နိုင်သည့်အတိုင်း စီပြီး finance၊ maintenance နှင့် အခြား modules ၏ pages များကို Phase 3 scope အဖြစ် ထားပါ။

### 1C — Visitor Approval CRUD

| အလုပ် | လုပ်ဆောင်ချက် | စစ်ရမည့် ရလဒ် |
| --- | --- | --- |
| **List** | URL မှ `status=Pending` ဖတ်ပြီး filter၊ sort နှင့် pagination ကို ချိတ်ပါ | Dashboard link ဖြင့် ဝင်သည့် Pending total က Dashboard count နှင့် တူသည်။ ထပ်ထည့်သော filters ရှိလျှင် table/footer/pagination က filtered results နှင့် တူသည် |
| **Read** | `Review` ဖြင့် Detail သို့သွားပြီး record၊ status၊ host unit နှင့် သက်ဆိုင်ရာ action ကို ရှင်းပြပါ | Breadcrumb နှင့် Back to Approvals က ယခင် status/sort/page ကို ပြန်ဖွင့်ပေးသည် |
| **Create** | `New request` မှ လက်ရှိ Create modal ကို ဖွင့်ပါ | Missing field error မြင်ရသည်။ Save ပြီးလျှင် record နှင့် သက်ဆိုင်ရာ count ပြောင်းသည် |
| **Update** | Edit modal သို့မဟုတ် Detail ရှိ Approve/Reject action ကို လက်ရှိ rules အတိုင်း သုံးပါ | Approval ပြီးပါက record က Pending queue မှ ထွက်ပြီး Approved list တွင် တွေ့ရသည်။ Failed save ဖြစ်ပါက input ကို ပြန်ပြင်နိုင်သည် |
| **Delete** | လုပ်ပိုင်ခွင့်ရှိသော account ဖြင့် demo record တစ်ခုကို confirmation မှတစ်ဆင့် ဖျက်ပါ | Cancel နှင့် Confirm နှစ်မျိုးလုံး အလုပ်လုပ်သည်။ Confirm ပြီးမှ list နှင့် count ပြောင်းသည် |
| **Return** | Modal ပိတ်ခြင်း သို့မဟုတ် detail မှ ပြန်လာခြင်း | Filter၊ sort နှင့် page ပြန်ရသည်။ Mutation ကြောင့် page အလွတ်ဖြစ်သွားပါက နောက်ဆုံး valid page ကို ပြသည် |

**ပြီးစီးမှု** — `Dashboard → Pending Approvals → Detail → Approve → Pending list` ကို အစအဆုံး သွားနိုင်ပြီး Create/Edit/Delete သီးသန့်စမ်းသပ်မှုလည်း အောင်ရမည်။ Desktop/mobile၊ EN/MM၊ loading၊ zero results၊ errors နှင့် restricted actions ကို pilot routes ၃ ခုတွင် စစ်ပြီး Phase 2 review သို့ ယူလာမည်။

## Phase 2 — စမ်းသုံး၊ ပြန်ညှိ၊ အတည်ပြု

1. Owner ကို desktop နှင့် mobile တို့တွင် Dashboard၊ List၊ Detail၊ form modal နှင့် feedback ကို တစ်ဆက်တည်း ပြပါ။ Header နှင့် primary action ကို ရှာရလွယ်သလား၊ table ဖတ်ရလွယ်သလား၊ စာရင်းပြန်ရောက်သည့်အခါ context သိသာသလားဆိုတာ စမ်းပါ။
2. Front Desk ဝန်ထမ်းကို Phase 0 baseline task ကို အလားတူ demo data ဖြင့် လမ်းညွှန်မှုမပါဘဲ လုပ်ခိုင်းပါ။ Task ပြီးမြောက်မှု၊ ကြာချိန်၊ မှားသွားတဲ့ page၊ filter ပြန်ရွေးရမှုနှင့် status ပြောင်းတာ သတိထားမိမှုကို မှတ်ပါ။ Authorized account ဖြင့် CRUD actions နှင့် restricted account ဖြင့် visibility/API scope ကို စစ်ပါ။
3. Review feedback ကို pilot scope အတွင်း ပြင်ပြီး ပြောင်းထားသည့် flow ကို ထပ်စမ်းပါ။ Owner ရွေးချယ်ထားသော layout၊ component အသုံးပြုပုံ၊ label၊ states နှင့် route/filter contract ကို [design.md](design.md) နှင့် [rules.md](rules.md) တွင် အတည်ပြုထားသော ပုံစံအဖြစ် မှတ်ပါ။
4. **Rollout စတင်မည့်အခြေအနေ** — Owner က Dashboard နှင့် feature CRUD flow နှစ်ခုလုံးကို စိတ်တိုင်းကျပြီဟု အတည်ပြုပြီးမှ Phase 3 စပါ။ Pilot review ပြင်စရာကျန်လျှင် Phase 1–2 အတွင်း ပြန်ညှိပါ။

## Phase 3 — အတည်ပြုထားတဲ့ ပုံစံကို ကျန် pages များတွင် သုံးခြင်း

Rollout တွင် pilot မှ အတည်ပြုထားသော patterns ကို page type နဲ့ လက်ရှိ workflow အလိုက် သုံးပါ။ Batch တစ်ခုစီတွင် route၊ permission၊ states နှင့် pilot မှ ယူသုံးသည့် pattern ကို မှတ်ပါ။

| Batch | Scope | Page files | စစ်မည့်လုပ်ငန်း |
| --- | --- | ---: | --- |
| 3A | ကျန် Visitors pages နှင့် module overview route | 8 | Registration၊ History၊ Delivery နှင့် overview variants။ Amenities calendar ကိုပါ overview layout နဲ့ စစ်ပါ |
| 3B | Maintenance၊ Billing၊ Standalone Payments၊ Reports | 36 | Assigned tasks၊ payment confirmation၊ overdue invoices၊ report filters နှင့် export |
| 3C | Property၊ Residents၊ Amenities၊ Parking၊ Staff၊ Communication၊ Announcements၊ Documents | 38 | Relation filters၊ booking/shift calendars၊ registration၊ upload နှင့် read-only pages |
| 3D | Master Setting၊ Settings၊ User Management၊ Controllers၊ 3D View/Editor/Tours၊ Video Call | 24 | Settings save၊ access logs၊ role management၊ restricted tools နှင့် focused workspace |
| | **Rollout စုစုပေါင်း** | **106** | |

- `/dashboard/overview/[menu]` route file အတွက် `property`, `residents`, `billing`, `maintenance`, `visitors`, `amenities`, `communication`, `staff`, `documents`, `reports`, `master-setting`, `settings`, `user-management` variants ၁၃ ခု စစ်ပါ။ [Menu configuration](../../src/lib/menu-dashboards.ts)
- 3B တွင် Maintenance task actions ကို လက်ရှိ detail-only flow အတိုင်း စစ်ပါ။ Manager နှင့် assigned Staff အတွက် scope သီးခြားစစ်ပါ။ Billing တွင် payment confirmation နှင့် overdue invoice ကို သီးခြား queues အဖြစ် သတ်မှတ်ပါ။ Report export တွင် filtered သို့မဟုတ် selected scope ကို ရှင်းပါ။ ထို feature lists အဆင်သင့်မှ Dashboard တွင် သူတို့၏ queue links ထည့်ပါ။ [Service task workflow](../service-task-workflow.md)
- Table pattern ကို list/report တွင် သုံးပါ။ Settings၊ calendars နှင့် specialized workspace များတွင် breadcrumb၊ heading၊ action priority နှင့် feedback အပိုင်းများကို သက်ဆိုင်သလို သုံးပါ။

**ပြီးစီးမှု** — ကျန် route files ၁၀၆ ခုနှင့် သက်ဆိုင်ရာ dynamic variants တွင် သုံးထားသော pattern နှင့် verification မှတ်တမ်း ရှိရမည်။

## Phase 4 — Regression နှင့် release

- Pilot flow ကို module migrations ပြီးတိုင်း ပြန်စမ်းပါ။ Existing bookmarks၊ deep links၊ return context၊ permissions၊ date boundaries နှင့် desktop/mobile behavior ကို [Page review checklist](rules.md#page-review-checklist) ဖြင့် စစ်ပါ။
- Staging တွင် demo records ဖြင့် review လုပ်ပါ။ Feature batches ကို သီးခြား PR/commit များအဖြစ် စီပြီး shared dependencies ကို release အစဉ်အတိုင်း ထိန်းပါ။
- Project root မှ `npm run lint`၊ `npx tsc --noEmit` နှင့် build environment တွင် `npm run build` စစ်ပါ။ ပြောင်းထားသည့် scope အလိုက် `npm run test:menu-dashboards`၊ `npm run test:service-workflow`၊ `npm run test:date-time` နှင့် သက်ဆိုင်ရာ billing tests ကို သုံးပါ။
- Route inventory တွင် pilot ၃ ခုနှင့် rollout ၁၀၆ ခုအတွက် pattern၊ phase နှင့် verification မှတ်တမ်း ပြည့်စုံရမည်။ Main task ကို ပိတ်ဆို့သည့် UX issues၊ permission scope mismatch နှင့် count/list mismatch ကို release မတိုင်မီ ဖြေရှင်းပါ။
