# Sky Haven Admin UI Design

ဤ design ကို Main Dashboard တစ်ခုနှင့် Visitor Approvals feature တစ်ခုတွင် အရင်စမ်းပြီး project owner အတည်ပြုထားသည့် ပုံစံကို ကျန် Admin Panel pages များတွင် အသုံးပြုမည်။ လုပ်ဆောင်မည့်အစဉ်ကို [planning.md](planning.md) တွင် ဖော်ပြထားသည်။

## Pilot scope

Pilot review မှာ **Main Dashboard → Pending list → Request detail → Approve → Pending list ပြန်ရောက်ခြင်း** ကို တစ်ဆက်တည်း ပြနိုင်ရမည်။ Create၊ Edit နှင့် Delete အတွက် Visitor Approvals ၏ လက်ရှိ forms နှင့် confirmations ကိုပါ review ထဲ ထည့်ပါ။

| Screen | Pilot တွင် ဆုံးဖြတ်ရမည့်အချက် |
| --- | --- |
| Main Dashboard | Top section အစဉ်၊ Visitor approvals card နေရာ၊ KPI density၊ quick action visibility နှင့် mobile reading order |
| Approvals list | Breadcrumb၊ title/action alignment၊ tabs/filters အကျယ်၊ table columns/row spacing နှင့် pagination |
| Approval detail | Request identity/status၊ host/gate/requested time၊ Approve/Reject priority နှင့် list သို့ ပြန်လာရာလမ်းကြောင်း |
| Create/Edit/Delete | Form labels၊ Save/Cancel၊ validation၊ delete confirmation၊ success/error feedback နှင့် list status refresh |

Dashboard၊ list၊ detail နှင့် forms ကို desktop/mobile နှစ်မျိုးလုံးတွင် အတူ review လုပ်ပါ။ Owner ပြင်ချင်သော UI နှင့် interaction အချက်များကို pilot အတွင်း ပြန်ညှိပြီး အတည်ပြုသော ပုံစံကို release rules နှင့် တွဲမှတ်ပါ။

## App shell နှင့် page header

| အပိုင်း | Desktop | Mobile |
| --- | --- | --- |
| Global top navbar | Sky Haven brand၊ sidebar toggle၊ language၊ notifications နှင့် account | Brand နှင့် sidebar toggle ကို အလွယ်တကူနှိပ်နိုင်သည့်နေရာတွင် ထားပြီး account actions ကို menu ကနေ ဖွင့်နိုင်စေပါ |
| Sidebar | လက်ရှိ module နှင့် active leaf ကို ထင်ရှားစေပြီး parent group ကို ဖွင့်ထားပါ | Drawer အဖြစ် ဖွင့်ပါ။ Link ရွေးလျှင် ပိတ်ပြီး Escape နှင့် close button ရှိရမည် |
| Breadcrumb | Content area အပေါ်ဆုံး၊ global navbar အောက်၊ page title အပေါ်။ Ancestors ကို နှိပ်နိုင်ပြီး လက်ရှိ page ကို စာသားအဖြစ် ပြပါ | စာကြောင်းမဆံ့ပါက `‹ Approvals` လို အနီးဆုံး parent link ကို ပြပါ။ အောက်က title မှာ လက်ရှိ page အမည် ဆက်ပြပါ |
| Page heading | ဘယ်ဘက်တွင် H1 တစ်ခု၊ ညာဘက်တွင် အဓိက action တစ်ခု။ နေရာကျဉ်းလျှင် အောက်တစ်ကြောင်း ခွဲပါ | Title အရင်၊ အဓိက action နောက်။ Long Burmese labels နှင့် buttons လိုအပ်သလို wrap လုပ်နိုင်ရမည် |
| Page body | Header၊ filters၊ table သို့မဟုတ် form တို့ရဲ့ ဘယ်ဘက်အစွန်း တူပါစေ | Body ကို screen width ထဲ ထိန်းထားပြီး table လို wide content ကို သက်ဆိုင်ရာ card အတွင်း scroll လုပ်ပါ |

Breadcrumb တွင် route hierarchy ကို ပြပါ။ ဥပမာ `Dashboard › Visitors › Approvals › SA-0142`။ Module အမည်သည် access ရှိသော overview သို့မဟုတ် module home ကို ညွှန်ရမည်။ Detail အတွက် UI တွင် မြင်ဖူးသော record code/name ကို သုံးပါ။ Record loading သို့မဟုတ် unavailable ဖြစ်လျှင် generic `Request details` လို label သုံးပါ။ Home တွင် H1 ဖြင့် page ကို သိနိုင်သည်။

## Layout နှင့် visual tokens

- လက်ရှိ Mantine theme၊ theme preference၊ Tabler icons နှင့် Sky Haven branding ကို အခြေခံပါ။ Sample ၏ primary light-theme reference က `#014F86` ဖြစ်သည်။ Shared components တွင် theme token သုံးပြီး light/dark preference ကို လိုက်ပါ။
- Pilot spacing ကို ပုံမှန်အားဖြင့် mobile page padding 16 px၊ desktop page padding 24 px၊ page sections ကြား 24 px၊ toolbar controls ကြား 8–12 px ဖြင့် စတင်ပါ။ Long title၊ small viewport နှင့် form width ကို စမ်းပြီး common values ကို ညှိပါ။
- Page heading 28–32 px၊ section heading 18–20 px၊ default body/table text 14–16 px ကို pilot reference အဖြစ် သုံးပါ။ Table row အမြင့်ကို ပုံမှန်အားဖြင့် 48 px ဝန်းကျင် ထားပြီး စာသား wrap လုပ်လျှင် တိုးနိုင်ရမည်။
- Surface၊ border၊ primary text၊ muted text၊ action နှင့် focus တို့ကို semantic theme values ဖြင့် ထိန်းပါ။ Pending ကို amber၊ approved/completed ကို green၊ rejected/error ကို red၊ inactive/neutral ကို gray တို့ဖြင့် စတင်စမ်းပြီး လက်ရှိ status meaning နှင့် preference ကို စစ်ပါ။ Badge တွင် status စာသား အပြည့်အစုံ ပါရမည်။

## Page templates

Pilot တွင် Dashboard home၊ Resource list၊ Record detail နှင့် Create/edit form ကို လက်တွေ့စမ်းမည်။ Module overview၊ Report၊ Read-only list နှင့် Settings/tool အတွက် ပုံစံများကို rollout တွင် သက်ဆိုင်ရာ page အလိုက် သုံးမည်။

| Page type | အပေါ်မှ အောက်သို့ စီမည့်အစဉ် | Primary action ဥပမာ |
| --- | --- | --- |
| Dashboard home | Title/quick actions → Needs attention → Today → KPIs/trends | `Register Visitor` |
| Module overview | Breadcrumb → Title → Module status/queue → Detail links or calendar | `View requests`၊ task နဲ့ကိုက်မှ ပြပါ |
| Resource list | Breadcrumb → Title/action → Status tabs → Search/filters → Table → Result count/pagination | `New request`၊ `Create invoice` |
| Record detail | Breadcrumb → Record title/status/action → Summary → Main details → History/related records | `Approve Request`၊ `Edit`၊ `Complete task` |
| Create/edit form | Breadcrumb သို့မဟုတ် dialog title → Fields grouped by purpose → Save/cancel → Result | `Create request`၊ `Save changes` |
| Report | Breadcrumb → Title/export → Date/other filters → Results → Result count/pagination | `Export CSV` |
| Read-only list | Breadcrumb → Title → Filters → Results → Result count/pagination | Access Logs ကဲ့သို့ page တွင် action slot အလွတ်ထားနိုင်သည် |
| Settings/tool | Breadcrumb → Title → Settings groups သို့မဟုတ် focused workspace → Controls | `Save changes`၊ function နှင့် ကိုက်ညီသော control |

အဓိက action တစ်ခုကို filled button သုံးပါ။ Secondary action ကို outline သို့မဟုတ် menu ထဲတွင် ထားပါ။ `Create invoice` ကဲ့သို့ လုပ်ဆောင်မည့် record အမျိုးအစားကို ဖော်ပြပါ။ Read-only၊ empty overview နှင့် ineligible record တွင် action ပါဝင်မှုကို page type၊ status နှင့် permissions ဖြင့် ဆုံးဖြတ်ပါ။

## List၊ filters နှင့် table

- Status tabs နှင့် filters ကို table card အပေါ်တွင် ထားပါ။ Search label၊ status၊ scope filter နှင့် `Clear filters` ကို လိုအပ်သလောက် ပြပါ။ Status tab တစ်ခုရွေးမှ status filter ထပ်လိုသည့်အခြေအနေ ရှိမရှိ pilot တွင် စမ်းပါ။
- Table တွင် record name/code ကို ဘယ်ဘက်၊ workflow fields နှင့် status ကို အလယ်၊ row action ကို ညာဘက်ထားပါ။ Money နဲ့ quantities columns ကို ညာညှိပါ။ Sort control ပါသည့် column တွင် active direction မြင်နိုင်ရမည်။ Detail ဝင်ရန် record link သို့မဟုတ် `Review` လို ရှင်းသော action ကို သုံးနိုင်သည်။
- Footer တွင် result range/count ကို ဘယ်ဘက်၊ pagination ကို ညာဘက် ထားပါ။ Filter ပြောင်းလျှင် ပထမ page သို့ ရောက်ရမည်။ ရလဒ် ၀ ခုအတွက် `0 results` ကို ပြပြီး မရနိုင်သည့် page controls ကို ပိတ်ပါ။
- Share လုပ်လို့ရသော filter values ကို URL တွင် ထားပါ။ Detail မှ list သို့ ပြန်လာလျှင် status၊ filters၊ sort နှင့် page တို့ ပြန်ပေါ်ပါစေ။ Mutation ကြောင့် page အလွတ်ဖြစ်သွားလျှင် valid page သို့ ရွှေ့ပါ။
- Mobile တွင် toolbar ကို wrap လုပ်ပြီး အဓိက action ကို scroll စရာမလိုဘဲ ရှာနိုင်ပါစေ။ Wide table အတွက် scroll container သုံးပြီး text၊ sorting controls နှင့် record actions တို့ကို keyboard နှင့် touch နှစ်မျိုးလုံးဖြင့် သုံးနိုင်ရမည်။

## Data states နှင့် feedback

| State | UI response |
| --- | --- |
| Loading | Title/filters ကို ထိန်းထားပြီး content အပိုင်းတွင် skeleton သို့မဟုတ် loading message ပြပါ |
| Empty resource | `No requests yet` ကဲ့သို့ အကြောင်းအရာနှင့် ဖန်တီးခွင့်ရှိလျှင် သက်ဆိုင်ရာ action ပြပါ |
| No filter results | `No requests match these filters` နှင့် `Clear filters` ပြပါ |
| Read error | Inline error နှင့် Retry ပြပါ။ Detail ပျောက်ဆုံးမှု၊ permission မရှိမှုနှင့် network error တို့ကို API state အလိုက် ကိုင်တွယ်ပါ |
| Saving or acting | လုပ်နေသော action တွင် busy state ပြပါ။ Form values ကို ထိန်းထားပြီး duplicate submission မဖြစ်စေရ |
| Saved or action completed | Localized success feedback၊ ပြောင်းသွားသော status နှင့် လိုအပ်သော counts ကို update လုပ်ပါ |
| Mutation failed | Field-specific error သို့မဟုတ် page/action inline error ပြပြီး လက်ရှိ record state နဲ့ user input ကို ထိန်းထားပါ |

## Visitor Approvals

Desktop အတွက် အတည်ပြုမည့် pilot hierarchy

```text
Sky Haven                 Language   Notifications   Account
Visitors sidebar  │ Dashboard › Visitors › Approvals
                  │ Visitor Approvals                   + New request
                  │ All requests    Pending    Approved    Rejected
                  │ Search visitors    All host units   Clear filters
                  │ Visitor │ Host unit │ Gate │ Requested at │ Status │ Action
                  │ Result range and total                     Pagination
```

- List route သည် `/dashboard/visitors/approval` ဖြစ်သည်။ Initial tab ကို URL အတိုင်း ဖွင့်ပါ။ Status query မပါလျှင် All requests ပြပါ။ `?status=Pending` နှင့် ဝင်လျှင် Pending tab နှင့် သက်ဆိုင်ရာ results ကို တန်းပြပါ။
- Table တွင် visitor name နှင့် request code၊ host unit၊ gate၊ requested time နှင့် status ကို ပြပါ။ `Review` မှ `/dashboard/visitors/approval/[id]` သို့ ဝင်ပြီး record ကို စစ်ပါ။ Pending record detail တွင် လုပ်ပိုင်ခွင့်အလိုက် `Approve Request` နှင့် `Reject Request` ပြပါ။
- Visual sample တွင် `Expected arrival` နှင့် building filter ကို အသုံးပြုပြထားသည်။ Pilot တွင် လက်ရှိ `requestedAt` ကို `Requested at` ဟု ပြပြီး လက်ရှိ host-unit filter ကို သုံးမည်။ Arrival time နှင့် building filter ကို data source မှ အတည်ပြုပြီးမှ သီးခြား ထည့်နိုင်သည်။ [Visitor resource](../../src/lib/server/resources/visitors.ts)
- Approval ပြီးသွားသော record ကို Pending list မှ ဖယ်ရှားပါ။ `Back to Approvals` ဖြင့် ယခင် context ကို ပြန်ဖွင့်နိုင်ပြီး Approved tab တွင် record ကို ပြန်တွေ့နိုင်ရမည်။
- `New request` နှင့် `Edit` မှ လက်ရှိ dialog ကို ဖွင့်ပါ။ Visitor နှင့် host unit ကို ပထမဆုံး မြင်ရစေပြီး လက်ရှိ field များဖြစ်သော gate၊ purpose၊ notes၊ request time နှင့် status ကို အလုပ်အလိုက် စီပါ။ Dialog footer တွင် `Cancel` နှင့် သက်ဆိုင်ရာ `Create request` သို့မဟုတ် `Save changes` ကို ပြပါ။ Save ပြီးပါက result feedback ပြပြီး filter context ကို ထိန်းပါ။
- Delete ကို လုပ်ပိုင်ခွင့်ရှိသော user အတွက် row action အဖြစ် ထားပါ။ Confirmation တွင် request code သို့မဟုတ် name ပြပါ။ Cancel လုပ်လျှင် list state ဆက်ရှိရမည်။ Confirm အောင်မြင်လျှင် table/count ကို refresh လုပ်ပြီး focus ကို ဆက်သုံးနိုင်သည့် control ဆီ ပြန်ပေးပါ။

## Dashboard

Pilot dashboard သည် `/dashboard` ဖြစ်သည်။ ပထမ viewport တွင် title၊ အသုံးဝင်သော Quick action နှင့် Visitor approvals card မြင်ရစေပါ။ Screen ကျဉ်းလျှင် title → Quick action → Needs attention → Today → KPI အစဉ် စီပါ။

- **Needs attention** တွင် queue name၊ လက်ရှိ count နှင့် list link ကို ပြပါ။ ဥပမာ `Visitor approvals · 3` က `/dashboard/visitors/approval?status=Pending` သို့ သွားသည်။
- **Today** တွင် လက်ရှိ data source အတည်ပြုနိုင်သော visit၊ booking၊ move သို့မဟုတ် maintenance event ကို လုပ်ငန်းတာဝန်အလိုက် ပြပါ။ Myanmar calendar day ကို သုံးပါ။
- **KPIs and trends** တွင် unit နှင့် context ကို အမြဲဖော်ပြပါ။ ဥပမာ `Occupied units 85% · 85 of 100` သို့မဟုတ် `Overdue invoices · 12`။ Snapshot နှင့် time range ကို ထင်ရှားစေပြီး destination report link ထည့်ပါ။
- **Data freshness** ကို source တစ်ခုချင်းစီ၏ timestamp ဖြင့် ဖော်ပြပါ။ Successful refresh ရရှိချိန်နှင့် stale/error state ကို ခွဲ၍ ပြပါ။

Visitor approvals queue ကို pilot တွင် အစအဆုံး စမ်းပါ။ Maintenance နှင့် Payments queue links ကို သက်ဆိုင်ရာ feature rollout အဆင်သင့်သည့်အခါ လက်ရှိ permission နှင့် data scope အလိုက် ချိတ်ပါ။

| Queue | Count သတ်မှတ်ချက် | Link ဖွင့်လိုက်သည့်အခါ |
| --- | --- | --- |
| Visitor approvals | `Pending` approval requests အသုံးပြုသူမြင်နိုင်သည့်အရေအတွက် | `/dashboard/visitors/approval?status=Pending` |
| My maintenance tasks | မိမိကို assign ထားပြီး လုပ်ဆောင်နေဆဲ task အရေအတွက် | `/dashboard/maintenance/orders` တွင် count နှင့် တူညီသော assignee နှင့် open status scope ကို ဖွင့်ပါ |
| Payments to confirm | လက်ရှိ confirmation workflow အရ confirm စောင့်နေသည့် payment records | `/dashboard/billing/payments` တွင် confirmation queue ကို ဖွင့်ပါ |

Implementation review အတွက် [rules.md](rules.md) ကို သုံးပါ။
