# Sky Haven Admin UI Implementation Rules

ဤစည်းမျဉ်းများသည် Admin Panel redesign အတွင်း ပြောင်းသည့် pages နှင့် shared components တွင် သက်ဆိုင်သည်။ Visual layout အတွက် [design.md](design.md)၊ rollout အတွက် [planning.md](planning.md) ကို သုံးပါ။ Module အသီးသီး၏ လက်ရှိ business rules နှင့် permissions ကို ဆက်လိုက်နာပါ။

## Pilot and rollout

1. Pilot ပြောင်းလဲမှုများကို Main Dashboard နှင့် Visitor Approvals list/detail နှင့် လက်ရှိ CRUD forms/actions အတွင်း ချိတ်ဆက်အသုံးပြုပါ။ Shared component နှင့် CSS ကို သက်ဆိုင်ရာ pilot pages တွင် ရွေးသုံးနိုင်သည့်ပုံစံဖြင့် ထည့်ပါ။
2. Pilot review တွင် Dashboard ကနေ pending record ဖွင့်ခြင်း၊ Create/Read/Update/Delete၊ validation၊ confirmation၊ action feedback နှင့် filter context ပြန်ရခြင်းကို အစအဆုံး စစ်ပါ။ Review တွင် တွေ့သည့် UI နှင့် workflow ပြင်ဆင်မှုများကို pilot အတွင်း စမ်းသပ်ပါ။
3. Project owner က Main Dashboard နှင့် Visitor Approvals CRUD flow နှစ်ခုလုံးကို အတည်ပြုပြီးမှ ကျန် pages တွင် ချိတ်ဆက်ပါ။ အတည်ပြုထားသော component၊ layout နှင့် interaction ရွေးချယ်မှုများကို `design.md` တွင် မှတ်ပါ။ Module တစ်ခုစီမှာ လက်ရှိ workflow နဲ့ permission အတိုင်း ကိုက်ညီသည့် page pattern ကို သုံးပါ။

## 1. Navigation နှင့် page hierarchy

1. Breadcrumb ကို global navbar အောက်ရှိ page content တွင် title အပေါ် ထားပါ။ Top navbar တွင် global controls များ ထားပါ။ Dashboard home တွင် page title ဖြင့် context ပြပါ။
2. Page တစ်ခုလျှင် main H1 တစ်ခု သုံးပါ။ Sidebar၊ breadcrumb နှင့် page title အတွက် တူညီသော module အမည် အသုံးပြုပါ။ Breadcrumb links တွင် သတ်မှတ်ထားသော route/parent mapping သုံးပါ။
3. Breadcrumb ကို labeled navigation အဖြစ် markup လုပ်ပြီး လက်ရှိ page ကို `aria-current="page"` သတ်မှတ်ပါ။ Record ၏ ခွင့်ပြုထားသော display name/code ကို သုံးပါ။ Access မရှိသော ancestor သို့မဟုတ် မရှိသော route အတွက် broken link မပေါ်စေရ။
4. Mobile တွင် full trail မဆံ့ပါက အနီးဆုံး parent သို့ ပြန်သွားနိုင်သော link ပြပါ။ Browser history အပြင် သိသာသော Back to list link ကို detail မှ သုံးနိုင်ရမည်။
5. Existing bookmarks၊ notification links၊ nested URLs နှင့် direct reload ဆက်အလုပ်လုပ်ရမည်။ Shared URL parameter ကို allowlisted values ဖြင့် ဖတ်ပြီး invalid values ကို page default သို့ ပြန်ပို့ပါ။

## 2. Titles၊ actions နှင့် permissions

1. Primary action သည် page title ၏ ညာဘက်၊ mobile တွင် title အောက်တွင် ရှိရမည်။ လက်ရှိ context တွင် အရေးကြီးဆုံး action ကို ရွေးပါ။ Action name တွင် လုပ်မည့်အရာ ထင်ရှားရမည်။
2. Create၊ approve၊ assign၊ export၊ edit၊ delete နှင့် admin settings ကို လက်ရှိ owner၊ record status၊ role နှင့် permission policy ဖြင့် စစ်ပါ။ UI visibility နှင့် API read/write checks တူရမည်။ Badge count၊ reports export နှင့် direct URL အတွက်လည်း တူညီသော scope သုံးပါ။
3. Maintenance workflow တွင် task list မှ detail ကို ဝင်နိုင်စေပါ။ Assign၊ start၊ complete၊ cancel နှင့် follow-up actions တို့သည် လက်ရှိ workflow သတ်မှတ်ထားသော detail flow အတွင်း ရှိရမည်။ [Current task rules](../service-task-workflow.md)
4. Restore၊ delete နှင့် business workflow က သတ်မှတ်ထားသော destructive actions များတွင် လက်ရှိ confirmation ကို ထိန်းပါ။ Confirmation text တွင် record နှင့် consequence ရှင်းရမည်။ In-flight action ကို repeated submission မှ ကာကွယ်ပါ။

## 3. List၊ filters နှင့် pagination

1. List အစဉ်သည် optional status tabs၊ search/filters၊ table၊ result count နှင့် pagination ဖြစ်သည်။ ပထမဆုံးအလုပ်အတွက် အရေးကြီးသော filter များကို အပေါ်တွင် ပြပါ။
2. Client-filtered lists တွင် filtered rows ကို sort လုပ်ပြီးမှ paginate လုပ်ပါ။ Footer total ကို filtered count မှ ယူပါ။ Server-paginated lists တွင် row query နှင့် total query က အတူတူသော filters နှင့် access scope ကို အသုံးပြုရမည်။
3. Search/filter ပြောင်းလျှင် page ကို 1 သို့ ပြန်ထားပါ။ Record update/delete ပြီးနောက် current page မရှိတော့လျှင် နောက်ဆုံး valid page ကို ပြပါ။ Filter clear လုပ်လျှင် page defaults ပြန်ရပါမည်။
4. Deep link အတွက် `status` နှင့် လိုအပ်သည့် non-sensitive filter values၊ allowlisted sort key/direction နှင့် positive page number ကို သုံးပါ။ Visitor name၊ phone number၊ free-text search သို့မဟုတ် credentials ကို URL တွင် ထည့်ခြင်းမှ ရှောင်ပါ။ Normal list-detail navigation တွင် private search context ကို session ထဲက navigation state ဖြင့် ထိန်းနိုင်သည်။
5. Breadcrumb/Back to list အတွက် canonical parent route နှင့် valid filters ကို အသုံးပြုပါ။ Return URL parameter လိုအပ်ပါက allowed parent pathname ကိုသာ လက်ခံပါ။ Direct detail URL တွင် parent list ၏ default view သို့ ပြန်သွားနိုင်ရမည်။
6. Loading၊ no records၊ no matching results၊ permission denied နှင့် query error တို့အတွက် သက်ဆိုင်ရာ state သုံးပါ။ Network/API error တွင် count unavailable state ကို ပြပါ။ Result footer နှင့် export label က scope ကို ရှင်းစေရမည်။ Export ကို လက်ရှိ filters အတိုင်း လုပ်ပြီး row selection feature ရှိပါက ရွေးထားသော records scope ကို ဖော်ပြပါ။

## 4. Forms၊ detail နှင့် data consistency

1. Detail header တွင် record name/code၊ current status နှင့် main action ကို ဖော်ပြပါ။ Shared detail/form component ရှိပါက ထို component မှတစ်ဆင့် UI ပြောင်းပါ။
2. Input များတွင် visible label သုံးပါ။ Required၊ validation နှင့် server errors ကို actionable text ဖြင့် ပြပါ။ Error ပြီးနောက် form input ဆက်ရှိရမည်။ Save အောင်မြင်မှုကို အသံဖတ်စက်ဖြင့် သိနိုင်ပြီး UI status နှင့် match ဖြစ်ရမည်။
3. Mutation အောင်မြင်ပြီးနောက် သက်ဆိုင်ရာ list၊ record detail၊ Dashboard aggregates နှင့် notification queues ကို update/refetch လုပ်ပါ။ Record status၊ count နှင့် next action တို့ တစ်ချိန်တည်း ကိုက်ညီရမည်။
4. Money/date/time ကို လက်ရှိ app formatters ဖြင့် ပြပါ။ Today၊ monthly KPI နှင့် date filter boundaries အတွက် `Asia/Yangon` သုံးပါ။ [Timezone rules](../timezone.md)

## 5. Dashboard widgets

1. Widget တစ်ခုချင်းစီအတွက် label၊ metric definition၊ role/record scope၊ time range၊ source timestamp နှင့် destination list ကို သတ်မှတ်ပါ။ KPI တစ်ခုကို နှိပ်ပါက ပြထားသည့်အရေအတွက်ကို ဆုံးဖြတ်ခဲ့သည့် filter တိတိကျကျ ဖွင့်ရမည်။
2. `Payments to confirm` သည် confirmation workflow ကို ဆိုလိုသည်။ `Overdue invoices` သည် due date နှင့် invoice state ကို အခြေခံသော သီးခြား metric ဖြစ်သည်။ `My maintenance tasks` သည် လက်ရှိ Staff assignment scope ကို သုံးရမည်။
3. Summary count ကို server မှ လက်ရှိ session scope ဖြင့် ပြန်ပေးပါ။ Allowed building၊ date range နှင့် record filters ကို summary/list နှစ်ခုလုံးတွင် တူညီစွာ သုံးပါ။ Scope ရှိပြီး results မရှိပါက zero ပြနိုင်သည်။ Access မရှိသော widget ကို ဖယ်ပြီး data မရသော widget တွင် retry/error state ပြပါ။
4. Last updated တွင် successful payload ၏ timestamp ဖြင့် ဖော်ပြပါ။ Date filter သို့မဟုတ် building filter ကို widget source က support လုပ်သည့်အခါသာ UI တွင် ထည့်ပါ။

## 6. Accessibility၊ responsive နှင့် language

1. Tab key ဖြင့် sidebar၊ breadcrumb၊ action၊ filters၊ table controls နှင့် pagination သို့ အစဉ်လိုက် ဝင်နိုင်ရမည်။ Focus မြင်သာရမည်။ Modal/drawer ပိတ်ပြီးနောက် ပါဝင်ခဲ့သော trigger သို့ focus ပြန်ရမည်။
2. Icon-only action တစ်ခုစီတွင် localized accessible name ရှိရမည်။ Status badge တွင် စာသားပါရမည်။ Sortable header တွင် sort direction ကို assistive technology က သိနိုင်ရမည်။ Background refresh က focus မရွှေ့ရ။
3. Desktop နှင့် 360 px mobile width တွင် page-level horizontal overflow စစ်ပါ။ Wide tables အတွက် card အတွင်း scroll လုပ်နိုင်ရမည်။ Navigation နှင့် primary action ကို mobile touch ဖြင့် သုံးနိုင်ရမည်။
4. EN/MM နှစ်မျိုးလုံးတွင် labels၊ validation၊ empty/error messages နှင့် aria labels စစ်ပါ။ Stored status values နှင့် IDs ကို server contract အတိုင်း သုံးပြီး display label ကို ဘာသာပြန်ပါ။ Light နှင့် dark modes တွင် contrast နှင့် focus visibility စစ်ပါ။

## Page review checklist

- [ ] Route inventory ရှိ canonical path၊ parent path၊ page type၊ EN/MM title နှင့် action permission မှန်သည်။
- [ ] Breadcrumb မှန်ကန်သော parent ကို ညွှန်ပြီး desktop/mobile တွင် page heading နှင့် စီထားသည်။
- [ ] Primary action အမည်၊ position နှင့် role/status အလိုက် visibility မှန်သည်။
- [ ] List သို့မဟုတ် report ဖြစ်လျှင် filters၊ rows၊ count နှင့် pagination တူသည်။ Export action က filtered သို့မဟုတ် selected scope ကို အတိအကျ ဖော်ပြသည်။
- [ ] Detail ဖြစ်လျှင် record status၊ action results နှင့် return-to-list context မှန်သည်။
- [ ] Loading၊ empty၊ no match၊ unavailable နှင့် mutation error အခြေအနေများ သက်ဆိုင်သလို စစ်ပြီးဖြစ်သည်။
- [ ] EN/MM၊ light/dark၊ keyboard နှင့် mobile အနည်းဆုံး တစ်ကြိမ်စီ စစ်ပြီးဖြစ်သည်။
- [ ] Direct URL၊ reload နှင့် လက်ရှိ bookmark/notification link တို့ ဆက်အလုပ်လုပ်သည်။
- [ ] Dashboard/report widget ဖြစ်လျှင် count၊ source freshness၊ access scope နှင့် deep link ကို destination တွင် ပြန်စစ်ပြီးဖြစ်သည်။
- [ ] Feature-specific regression checks နှင့် သက်ဆိုင်ရာ UCD task ကို phase မှတ်တမ်းတွင် မှတ်ပြီးဖြစ်သည်။

သက်ဆိုင်ရာ page type တွင် မပါဝင်သည့် checklist row ကို `N/A` နှင့် အကြောင်းပြချက်တိုတို မှတ်ပါ။ ဥပမာ read-only Access Logs တွင် primary create action ကို `N/A` သတ်မှတ်နိုင်သည်။
