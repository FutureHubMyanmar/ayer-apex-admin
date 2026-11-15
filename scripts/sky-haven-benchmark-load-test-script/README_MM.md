# Sky Haven concurrent user benchmark

Run လိုက်လျှင် concurrent user count တောင်းပြီး၊ role အလိုက် user journey များကို run ကာ Excel report အလိုအလျောက်ထုတ်ပေးသည်။ Python 3.10+ နှင့် Grafana k6 လိုအပ်သည်။ Python အတွက် pip dependency မလိုပါ။ Database fixture seed အတွက်သာ project ၏ Node.js၊ tsx နှင့် Prisma ကို အသုံးပြုသည်။

**500 users** ဆိုသည်မှာ account မတူသော virtual users 500 နှင့် session 500 ဖြစ်သည်။ User တစ်ယောက်စီက request ပို့၊ think time စောင့်၊ နောက် request ပို့သည့် HTTP API workload ဖြစ်သည်။ Browser rendering၊ UI clicks၊ human users သို့မဟုတ် တစ်ချိန်တည်း outstanding HTTP requests 500 ကို မဆိုလိုပါ။ အမှန်တကယ်ရရှိသော RPS ကို report တွင် တိုင်းတာသည်။

## 1 AWS topology

```text
Load-generator EC2 (Python + k6)
    -> HTTPS -> Caddy / ALB -> application EC2 -> PostgreSQL
Application EC2: monitor.py -> CPU/RAM CSV
Benchmark: role sessions + journeys -> raw measurements -> benchmark.xlsx
```

Generator ကို application EC2 နှင့် သီးခြားထားပါ။ App နှင့် PostgreSQL သည် compose.ec2.yml အတိုင်း EC2 တစ်လုံးတည်းတွင်ရှိပါက capacity သည် app+DB စုပေါင်း capacity ဖြစ်သည်။ Same AWS Region တွင် generator ထား၍ server capacity ကို အရင်စမ်းပါ။ Myanmar internet latency ကို location test အဖြစ် သီးခြားစမ်းနိုင်သည်။

Production build သုံးပါ။ Test DB snapshot၊ app version၊ EC2 type၊ vCPU/RAM၊ EBS နှင့် DB specs တို့ကို run record နှင့်တွဲသိမ်းပါ။ Fixture seed ကို load test မစမီ ပြီးအောင်လုပ်ပါ။ Test run တစ်ခုစီအကြား DB snapshot restore ဖြင့် data volume တူအောင် ထိန်းနိုင်သည်။

## 2 Install and generate configuration

Generator တွင် app source repo မရှိလျှင် ZIP ထဲက scripts/benchmark folder နှင့် bundled api-inventory.json ကို အတူထားပါ။ Cached inventory ကိုသုံးနိုင်သည်။ API source ပြောင်းထားပါက app repo တွင် --init ပြန်လုပ်ပြီး updated inventory/config ကို generator သို့ကူးပါ။ DB seed ကို app repository/tools container မှ လုပ်ရမည်။

Windows PowerShell:

```powershell
winget install k6 --source winget
k6 version
python --version
cd C:\sky-haven-admin-amo
python scripts/benchmark/run.py --init
Copy-Item scripts/benchmark/config.example.json scripts/benchmark/config.local.json
```

AWS Linux တွင် Python 3.10+ နှင့် official k6 binary ကို PATH ထဲ install လုပ်ပါ။ Ubuntu တွင် Python မရှိသေးလျှင် `sudo apt-get update` နှင့် `sudo apt-get install -y python3` သုံးနိုင်သည်။ [k6 installation](https://grafana.com/docs/k6/latest/set-up/install-k6/) တွင် Linux repository/binary နှစ်မျိုးလုံး ပါသည်။ `k6 version` အလုပ်လုပ်မှ ဆက်လုပ်ပါ။

```bash
cd /path/to/sky-haven-admin-amo
python3 scripts/benchmark/run.py --init
cp scripts/benchmark/config.example.json scripts/benchmark/config.local.json
```

`config.local.json` တွင် `baseUrl` ကို AWS test site origin သို့ပြောင်းပါ။ နောက်တွင် `/api` မထည့်ပါနှင့်။ Default အဓိက settings:

```json
{
  "baseUrl": "https://YOUR-TEST-DOMAIN",
  "roleWeights": { "resident": 80, "staff": 16, "admin": 4 },
  "ramp": 60, "hold": 600, "drain": 30,
  "thinkMin": 2, "thinkMax": 5, "timeout": 15,
  "p95_ms": 1000, "error_rate": 0.01, "writes": true
}
```

ဤ snippet က အဓိက field များသာဖြစ်သည်။ Generated file ထဲက `journeys` ကို မဖျက်ပါနှင့်။ 500 users ရွေးပါက Resident 400၊ Staff 80၊ Admin 20 ဖြစ်သည်။ 60 seconds ramp up၊ target users ကို 600 seconds ထိန်း၊ 30 seconds ramp down လုပ်မည်။ Active user count တွင် think time စောင့်နေသူများ ပါဝင်သည်။

## 3 Prepare unique test accounts

Test database သို့ချိတ်ထားသော application repository မှ seed run ပါ။ Seed သည် ရှိပြီးသား user password များကို မပြောင်းပါ။ Benchmark building၊ units၊ invoices၊ maintenance requests၊ staff tasks နှင့် unique accounts ဖန်တီးသည်။ Random password ကို account file ထဲတွင်သာ သိမ်းသည်။

Node deployment with dependencies installed:

```bash
node node_modules/prisma/build/index.js generate
node node_modules/tsx/dist/cli.mjs scripts/benchmark/seed.ts --users 500 --test-database
```

Role weight ပြောင်းလိုလျှင် `--weights '{"resident":90,"staff":8,"admin":2}'` ထည့်ပြီး config ထဲတွင်လည်း တူညီအောင်ပြောင်းပါ။ Default bcrypt cost 10 ဖြစ်သည်။ Production နှင့်တူသော cost အတွက် `--bcrypt-rounds 12` ကဲ့သို့ သုံးနိုင်သည်။

Docker EC2 deployment တွင် repository root မှ:

```bash
docker compose --env-file .env.ec2 -f compose.ec2.yml \
  --profile ops run --rm \
  -v "$PWD/scripts/benchmark:/app/scripts/benchmark" \
  --entrypoint node seed \
  node_modules/tsx/dist/cli.mjs scripts/benchmark/seed.ts \
  --users 500 --test-database
```

Mounted folder ကို tools container ၏ node user က ရေးနိုင်ရမည်။ Compose ၏ PostgreSQL ကိုသုံးမည်ဖြစ်၍ `.env.ec2` က test DB ဟုတ်ကြောင်း အရင်စစ်ပါ။ Node deployment တွင် seed သည် Next.js env loading order အတိုင်း `.env*` ဖတ်သည်။

Generated `scripts/benchmark/accounts.local.json` ကို generator ၏ တူညီသော directory သို့ secure copy လုပ်ပါ။ `.env` / DB password ကို generator သို့ မပို့ပါနှင့်။ Account file နှင့် seed manifest ကို Git ignore ထည့်ထားသည်။

ရှိပြီးသား accounts သုံးလိုလျှင် JSON array အဖြစ် ရေးနိုင်သည်:

```json
[
  { "role":"resident", "phone":"TEST_PHONE", "password":"TEST_PASSWORD", "id":"RESIDENT_ID", "unitId":"UNIT_ID", "buildingId":"BUILDING_ID" },
  { "role":"staff", "code":"TEST_STAFF_CODE", "password":"TEST_PASSWORD", "id":"STAFF_ID", "buildingId":"BUILDING_ID" },
  { "role":"admin", "email":"test@example.invalid", "password":"TEST_PASSWORD", "id":"WEB_USER_ID", "buildingId":"BUILDING_ID" }
]
```

Resident must be Active, linked to a unit and have mobile password. Staff must have mobilePassword; linked web user ရှိပါက maintenance permission လိုသည်။ Admin needs active Admin/Super Admin role with maintenance, reports and staff permissions. Seed သည် existing Admin role ကို မပြောင်းပါ။ Permissions မလုံလောက်လျှင် error ပြမည်။

## 4 Validate and smoke test

```bash
python3 scripts/benchmark/run.py --users 500 --dry-run
python3 scripts/benchmark/run.py --users 5 --ramp 5 --hold 30
```

Windows တွင် `python3` အစား `python` သုံးပါ။ `--dry-run` က account count၊ duplicate login၊ fixture fields နှင့် config ကို စစ်သည်။ HTTP request မပို့ပါ။ Smoke က actual server သို့ traffic ပို့သည်။ 30 seconds smoke တွင် configured feature အားလုံး ရောက်မည်ဟု မယူဆပါနှင့်။

## 5 Run interactive benchmark

```bash
python3 scripts/benchmark/run.py
```

Prompt:

```text
Concurrent users (e.g. 500): 500
```

Role allocation၊ URL၊ duration နှင့် think time ကိုပြပြီး run မည်။ Account မလုံလောက်လျှင် traffic မပို့ဘဲရပ်မည်။ Resident/Staff က bearer token၊ Admin က NextAuth CSRF + credentials callback + cookie session သုံးသည်။ Each VU logs in once and retains its own session. Login failure ဖြစ်လျှင် abort လုပ်ပြီး incomplete report ထုတ်မည်။

Automation:

```bash
python3 scripts/benchmark/run.py --users 500 --ramp 120 --hold 900
```

Ctrl+C က load ကိုရပ်ပြီး partial data ဖြင့် Excel ထုတ်ပေးသည်။ Force-kill လုပ်ထားလျှင် report regeneration သုံးပါ။ Temporary credentials plan ကို run အဆုံးတွင် ဖျက်သည်။ Original account file မဖျက်ပါ။

## 6 Application EC2 CPU and memory

Application EC2 တွင် terminal သီးခြားဖွင့်ပြီး:

```bash
python3 scripts/benchmark/monitor.py --output server-metrics.csv
```

Load test ပြီးမှ Ctrl+C ဖြင့် monitor ရပ်ပြီး CSV ကို generator သို့ copy လုပ်ပါ။ Report ပြန်ထုတ်ရန်:

```bash
python3 scripts/benchmark/run.py --report scripts/benchmark/results/RUN_ID \
  --server-metrics /path/to/server-metrics.csv
```

App EC2 host CPU၊ RAM၊ load average နှင့် disk usage ပါမည်။ Container တစ်ခုချင်းစီအတွက် metrics မဟုတ်ပါ။ CSV မရှိလျှင် unavailable ဟု ပြမည်။ Generator CPU ကို server CPU အဖြစ် မပြပါ။ CPU credits၊ EBS IOPS၊ DB locks / slow queries ကို CloudWatch / DB monitoring ဖြင့် ထပ်တိုင်းပါ။

## 7 Excel result

```text
scripts/benchmark/results/<RUN_ID>/benchmark.xlsx
```

| Sheet | Result |
|---|---|
| Summary | Requested users၊ peak VUs၊ successful sessions၊ steady duration၊ p95/p99၊ RPS နှင့် configured-workload Pass/Fail |
| Features | Feature + role + phase အလိုက် requests၊ errors၊ RPS၊ mean၊ p50၊ p95၊ p99၊ max latency၊ SLO result |
| Endpoints | Method + endpoint + feature အလိုက် အသေးစိတ် |
| Journeys | Scenario duration နှင့် failures; think time ပါသည် |
| Timeline | 10-second request buckets; UTC timestamps |
| API Coverage | Method/route အားလုံး၊ executed / configured-not-reached / needs-fixture |
| Failures | HTTP status / transport or body failure / scenario script errors |
| Server Metrics | App EC2 CPU/RAM/load/disk; server CSV ရှိမှ ပါမည် |

Request latency တွင် think time မပါပါ။ Journey duration တွင် ပါသည်။ Percentiles သည် 1 ms histogram ceiling သုံး၍ quantization error <1 ms ဖြစ်သည်။ Error rate သည် fraction ဖြစ်ပြီး 0.01 = 1% ဖြစ်သည်။ Failed requests ကို latency မှ မဖယ်ထားပါ။

Steady complete run တွင် RPS denominator သည် hold seconds ဖြစ်သည်။ Partial Summary steady RPS ကို unavailable ပြသည်။ PASS အတွက် requested VUs ရောက်ခြင်း၊ unique sessions လုံလောက်ခြင်း၊ sampled steady window တွင် target ထိန်းနိုင်ခြင်း၊ window ပြီးဆုံးခြင်းနှင့် measured steady features များ p95/error limits ပြည့်မီခြင်း လိုအပ်သည်။ PASS တစ်ခုတည်းကို APIs အားလုံး test ပြီးကြောင်း မယူဆပါနှင့်။ မစမ်းရသေးသည့် features/routes ကို NOT EXERCISED နှင့် coverage rows တွင် ဖော်ပြသည်။

## 8 Scenarios and all API coverage

Default: resident home/profile၊ bills/payment methods၊ requests၊ controls list၊ amenities/bookings list၊ visitor invites၊ notifications၊ staff tasks/inventory/visitors၊ admin dashboard၊ every registered resource list/detail၊ reports/settings၊ building scene၊ request create၊ visitor create/cancel၊ lookup CRUD၊ task assignment/completion။ Seed-generated fixtures ရှိပါက booking create/cancel နှင့် test payment submission ပါသည်။ `writes=false` က write-marked journeys ဖယ်ပေးသည်။

`api-inventory.json` ကို actual source မှ ထုတ်သည်။ Dynamic resource/report/settings routes ကို expand လုပ်သည်။ `scenario-templates.json` တွင် method/route တစ်ခုချင်း template ပါသည်။ Template အားလုံးကို တိုက်ရိုက် run မလုပ်ပါ။ Valid payload၊ owned ID၊ state transition နှင့် assertions ဖြည့်ပြီး သက်ဆိုင်ရာ role journeys သို့ထည့်ရသည်။

Password changes၊ registration၊ binary file fixtures၊ payment confirmation၊ invoice generation၊ real controller commands နှင့် backup အတွက် dedicated fixture လိုသောကြောင့် default scenarios တွင် အားလုံး မပါသေးပါ။ **မစမ်းထားသော method ကို စမ်းပြီးဟု မရေတွက်ပါ။** All APIs benchmark လိုပါက API Coverage ၏ NEEDS SCENARIO / FIXTURE rows အားလုံးကို scenario/fixture ဖြည့်ပြီး ပြန်စမ်းပါ။ Negative/permission cases ကို successful user workload နှင့် သီးခြားစမ်းပါ။

`requiresFixture` ပါသော journey သည် selected role accounts အားလုံးတွင် ထို field ရှိမှ enabled ဖြစ်သည်။ Payment Submission သည် test invoice တစ်ခုကို pending အဖြစ်တင်ခြင်းသာဖြစ်ပြီး real bank transaction မပို့ပါ။ `once:true` ဖြစ်၍ user တစ်ဦးလျှင် တစ်ကြိမ်သာ ကြိုးစားသည်။ Next run အတွက် fresh fixtures သို့မဟုတ် test DB snapshot restore လိုသည်။ Booking အတွက် resident တစ်ဦးစီ၏ amenity ကို seed က သီးခြားဖန်တီးထားသည်။

Custom simulator control journey (resident account တွင် simulator-only deviceId လိုသည်):

```json
{
  "feature":"Control Command", "weight":1, "writes":true,
  "steps":[{
    "method":"POST", "path":"/api/mobile/controls", "expect":[200],
    "body":{"deviceId":"{{account.deviceId}}","on":true,"requestId":"{{unique}}"},
    "equals":{"status":"succeeded","reportedState":true}
  }]
}
```

Variables: `{{account.FIELD}}`, `{{vars.CAPTURED}}`, `{{runId}}`, `{{unique}}`, `{{today}}`, `{{tomorrow}}`, `{{staffId}}`။ `unique` = run + VU + journey cycle။ Step တစ်ခုချင်း unique field လိုပါက suffix ထပ်ထည့်ပါ။

`capture:{"billId":"bills.0.id"}` ဖြင့် ID ယူပြီး `{{vars.billId}}` သုံးနိုင်သည်။ `when:"vars.billId"` ဖြင့် empty list ဖြစ်ပါက dependent step skip လုပ်နိုင်သည်။ Skip count ကို coverage တွင်ပြသည်။ Body checks: `shape:"array"` / `"object"`၊ `required:["id"]`၊ `equals:{"status":"Pending"}`။ Expected HTTP: `expect:[201]`။

Form-urlencoded အတွက် `form:{...}`၊ text-only multipart အတွက် `multipart:{...}` ကို `body` အစားသုံးနိုင်သည်။ Binary file upload / special protocol သည် engine customization လိုသည်။

## 9 Verification

User တစ်ဦးစီက မိမိ role ၏ enabled journeys များကို အရင်လည်ပတ်ပြီးနောက် weight အလိုက် ဆက်လက်စမ်းသပ်သည်။ Duration တိုလွန်းပါက အားလုံးရောက်မည်ဟု မယူဆဘဲ API Coverage ကို စစ်ပါ။

```bash
python3 -m unittest discover -s scripts/benchmark/tests -v
node --experimental-vm-modules scripts/benchmark/tests/test_engine.cjs
node node_modules/typescript/bin/tsc --noEmit --target ES2022 --module CommonJS --esModuleInterop --skipLibCheck scripts/benchmark/seed.ts
```

Tests သည် allocation၊ distinct accounts၊ Excel XML/percentiles၊ partial/failure result နှင့် role sessions ကို စစ်သည်။ Official k6 2.4.0 ဖြင့် local HTTP server သို့ actual requests ပို့၍ Resident/Staff bearer tokens၊ persistent Admin cookie၊ service request POST နှင့် Excel export အထိ smoke test အောင်မြင်ထားသည်။ AWS load test သို့မဟုတ် application DB seed လုပ်ထားခြင်း မရှိပါ။

Local HTTP smoke test ကို ပြန် run လိုပါက:

```bash
python3 scripts/benchmark/tests/test_http_smoke.py --k6 /path/to/k6
```

၎င်းသည် localhost mock server ကိုသာ သုံးသည်။ Local smoke result ကို EC2 capacity result အဖြစ် မသုံးပါနှင့်။
