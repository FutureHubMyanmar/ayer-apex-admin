# Sky Haven Admin နှင့် ဂိတ် Video Call တပ်ဆင်နည်း

**Windows • Local Wi-Fi • Hikvision • Asterisk • Chrome • Flutter**  
၂၀၂၆ ဒီဇင်ဘာ ၁၅ ရက်တွင် စစ်ထားသော `sky-haven-admin` စမ်းသပ်စနစ်အတွက် ဖြစ်ပါတယ်။

**ဘယ်ကစမလဲ**

- **လက်ရှိ PC မှာ ဖုန်းပဲချိတ်ချင်ရင်** အပိုင်း ၁ ကို စစ်ပြီး အပိုင်း ၁၁ နဲ့ ၁၂ ကို ဆက်လုပ်ပါ။ Bell၊ Monitor နဲ့ password တွေ ထပ်ပြင်ဖို့ မလိုပါ။
- **စက်အသစ်မှာ အစကနေတပ်ရင်** အပိုင်း ၂ မှ ၇ ပြီးရင် အပိုင်း ၁၅ မှာ HikCentral နဲ့ devices ထည့်ပါ။ ၈ မှ ၁၂ ကို ဆက်လုပ်ပြီး Visitor QR အတွက် ၁၆ မှ ၁၉ ကို ဆက်လုပ်ပါ။
- **PC restart လုပ်ပြီးရင်** အပိုင်း ၁၃ ကို သုံးပါ။ ပြဿနာရှိရင် အပိုင်း ၁၄ ကို ကြည့်ပါ။
- **Flutter developer ကို ပေးရင်** အပိုင်း ၁၁ မှာ ဖော်ပြထားတဲ့ ZIP ကိုပဲ ပေးပါ။ ဒီလမ်းညွှန်မှာ operator အတွက် အတွင်းသုံး network နဲ့ database ID တွေ ပါပါတယ်။

**အရေးကြီး • Visitor QR** — ၂၀၂၆ ဒီဇင်ဘာ ၁၅ ရက် စစ်ချိန်မှာ HikCentral `192.168.16.150` က `127.0.0.1` အတွက် self-signed certificate ပေးနေလို့ OpenAPI စစ်ချက် မအောင်ပါ။ အပိုင်း ၁၆ ကို အရင်ပြင်ပြီး ၁၇ မှာ အောင်မြင်မှ QR အသစ်စမ်းပါ။ Bell call အတွက် Asterisk က သီးခြားအလုပ်လုပ်နိုင်တယ်။

## ၁။ လက်ရှိစက်ကို အရင်စစ်ခြင်း

```text
Hikvision Gate 6100  →  Button 01  →  Room 1  →  SIP 6200
                                                    │
                                          Asterisk (30 s)
                                   ┌────────────────┼────────────────┐
                              Monitor 6200      Chrome 6300      Flutter 6400
```

Bell နှိပ်လိုက်ရင် Asterisk က ချိတ်ထားတဲ့ receiver တွေကို စက္ကန့် ၃၀ အထိ တစ်ပြိုင်တည်း ခေါ်ပါတယ်။ အရင်ဆုံးကိုင်တဲ့ တစ်ဖက်က ဧည့်သည်နဲ့ ပြောပြီး ကျန်ဘက်တွေ ရပ်သွားမယ်။ ဖုန်းက ဂိတ်ဗီဒီယိုကို လက်ခံကြည့်ပြီး အသံကို နှစ်ဖက်ပို့လက်ခံမယ်။ App ဖွင့်ထားချိန်၊ ခွင့်ပြုထားတဲ့ resident တစ်ဦးနဲ့ ဖုန်းတစ်လုံးအတွက် စမ်းထားတဲ့ပုံစံပါ။

**Windows PowerShell 7** ကိုဖွင့်ပါ။ ဒီလမ်းညွှန်ထဲက command တွေကို terminal အသစ်ဖွင့်တိုင်း အောက်က folder မှာ စလုပ်ပါ။ Code block ထဲက command တစ်ခု error တက်ရင် အဲဒီအဆင့်ကို အရင်ရှင်းပါ။

```powershell
Set-Location 'D:\FutureHub\sky-haven-admin'
docker compose version
docker ps --format "table {{.Names}}\t{{.Status}}"
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 3000,5432,55432,8088,8090,8443 } | Format-Table LocalAddress,LocalPort,OwningProcess
$pbx = 'sky-haven-asterisk-pilot-pbx-1'
docker exec $pbx asterisk -C /run/asterisk/asterisk.conf -rx 'dialplan show gate-to-receiver'
docker exec $pbx asterisk -C /run/asterisk/asterisk.conf -rx 'pjsip show contacts'
node -e "require('https').get('https://192.168.16.137:8443/health',{ca:require('fs').readFileSync('.local/mobile-lan-tls/sky-haven-lan-ca.pem')},r=>r.pipe(process.stdout))"
```

| စစ်ရမယ့်အရာ | မှန်ရင် တွေ့ရမယ့်ရလဒ် |
|---|---|
| PBX container | `sky-haven-asterisk-pilot-pbx-1` က `healthy` ဖြစ်ရမယ် |
| Dialplan | `Dial(PJSIP/6200&PJSIP/6300&PJSIP/6400,30)` |
| Contacts | Bell 6100၊ Monitor 6200၊ Chrome ချိတ်ထားရင် 6300၊ ဖုန်းချိတ်ပြီးမှ 6400 |
| HTTPS | `{"status":"ok"}` ပြန်ရမယ်။ ဒါက web server တက်ကြောင်းပဲ ပြပါတယ်။ |
| ဖုန်းစမ်းသပ်မှု | WSS ကနေ test client ဖြင့် 6400 register လုပ်ရာမှာ `200 OK` ရပြီး ပြန်ဖြုတ်ထားပါတယ်။ ဖုန်းအစစ်နဲ့ ဗီဒီယို၊ အသံ စစ်ဖို့ ကျန်ပါတယ်။ |

`pjsip show endpoints` မှာ နံပါတ်ရှိတာက account ဖန်တီးပြီးသားလို့ ဆိုလိုပါတယ်။ `pjsip show contacts` မှာပါ မြင်မှ စက်က register လုပ်ထားတာပါ။ `NonQual` တစ်ခုတည်းကြောင့် password ပြန်မပြင်ပါနဲ့။

## ၂။ လိုအပ်တဲ့ပစ္စည်းနဲ့ network

| ပစ္စည်း | လက်ရှိလိပ်စာ | အသုံးပြုပုံ |
|---|---|---|
| Windows PC / Ethernet | `192.168.16.137/24` | Asterisk၊ admin၊ phone API |
| Hikvision DS-KV6113-WPE1(C) | `192.168.16.53` | ဂိတ် Bell / SIP 6100 |
| Hikvision DS-KH6320-WTE1 | `192.168.16.54` | Indoor Monitor / SIP 6200 |
| HikCentral Web Client | `https://192.168.16.150/` | ရှိပြီးသား device ရဲ့ Remote Configuration |
| Chrome | `http://127.0.0.1:8090/` | PC ပေါ်က စမ်းသပ် receiver 6300 |
| ဖုန်း | `192.168.16.x` | တူညီတဲ့ LAN ကနေ SIP 6400 ချိတ်မယ် |

1. Bell နဲ့ Monitor ကို လျှပ်စစ်ပေးပြီး လက်ရှိ switch/router ဆီ ချိတ်ပါ။ PC ကို Ethernet၊ ဖုန်းကို အဲဒီ LAN သို့ ရောက်နိုင်တဲ့ Wi-Fi နဲ့ ချိတ်ပါ။ Guest Wi-Fi က စက်အချင်းချင်း မမြင်နိုင်ရင် ပုံမှန်အတွင်းသုံး Wi-Fi ကို ရွေးပါ။
2. Router မှာ PC၊ Bell၊ Monitor အတွက် လက်ရှိ IP တွေ မပြောင်းအောင် DHCP reservation သတ်မှတ်ထားနိုင်ပါတယ်။ လက်ရှိသုံးနေတဲ့ IP ကို စက်အသစ်ပေါ် ထပ်မပေးပါနဲ့။
3. PowerShell မှာ `Get-NetIPAddress -AddressFamily IPv4` နဲ့ Ethernet IP ကို စစ်ပါ။ ဖုန်း Wi-Fi details မှာ IP ကို ကြည့်ပါ။ ဥပမာ `192.168.100.x` ရရင် ယခု local server ရဲ့ ခွင့်ပြုစာရင်းထဲ မပါပါ။
4. PC IP ပြောင်းရင် `deploy/asterisk-pilot/.env` ရဲ့ `SIP_LAN_IP`၊ `scripts/intercom-lan.ts` ရဲ့ `host` နဲ့ subnet စစ်ချက်၊ Bell/Monitor server၊ certificate SAN နဲ့ Flutter URL အားလုံး တစ်ပြိုင်တည်း ပြန်ကိုက်ရမယ်။ ဒီလမ်းညွှန်က လက်ရှိ IP ကို သုံးထားပါတယ်။

| Protocol / Port | ဘယ်ကနေ ဘယ်ကို | မှတ်ချက် |
|---|---|---|
| UDP 5062 | Bell၊ Monitor → PC | SIP registration နဲ့ ခေါ်ဆိုမှု |
| UDP 16000–16031 | PBX ↔ Bell၊ Monitor၊ WebRTC စက် | အသံနဲ့ဗီဒီယို။ Firewall စစ်တဲ့အခါ ဒီ range ပါစစ်ပါ။ |
| TCP 8443 | ဖုန်း → PC | HTTPS နဲ့ secure WebSocket နှစ်မျိုးလုံး |
| TCP 8088 / 8090 | PC အတွင်း `127.0.0.1` | Asterisk WS / Chrome စမ်းသပ်စာမျက်နှာ |
| TCP 55432 | PC အတွင်း `127.0.0.1` | Local pilot PostgreSQL 18 |
| TCP 3000 | Admin web | သီးခြား process ဖြစ်တယ်။ ဖုန်းရဲ့ pilot URL က 8443 ဖြစ်တယ်။ |

Windows Firewall စစ်ရင် သက်ဆိုင်တဲ့ app၊ port နဲ့ local subnet ကိုပဲ စစ်ပါ။ Router မှာ port forwarding မလုပ်ပါနဲ့။ Firewall တစ်ခုလုံး မပိတ်ပါနဲ့။ ဒီ setup အတွက် 3CX၊ EC2 သို့မဟုတ် SIP cloud account မလိုပါ။

## ၃။ Windows နဲ့ project ပြင်ဆင်ခြင်း

လိုအပ်တဲ့ software တွေက Git for Windows (OpenSSL ပါဝင်တဲ့ build)၊ PowerShell 7၊ Node.js 24 LTS နဲ့ npm၊ PostgreSQL 18၊ Docker Desktop (Linux containers) နဲ့ Chrome ဖြစ်တယ်။ Windows မှာ Docker Desktop ဖွင့်ပြီး Engine အလုပ်လုပ်သည်အထိ စောင့်ပါ။ Backend PC မှာ Flutter SDK မလိုပါ။

```powershell
Set-Location 'D:\FutureHub\sky-haven-admin'
node --version
npm --version
git --version
docker version
docker compose version
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' --version
& 'C:\Program Files\Git\usr\bin\openssl.exe' version
```

### ၃.၁ Windows မှာ Docker နဲ့ Asterisk တင်ရန်

1. Windows 11 PC ရဲ့ Task Manager → Performance → CPU မှာ Virtualization enabled ဖြစ်ကြောင်းစစ်ပါ။ ပိတ်နေပါက PC ရဲ့သက်ဆိုင်ရာစနစ်စီမံသူနဲ့ virtualization ဖွင့်ပါ။
2. PowerShell ကို Administrator နဲ့ ဖွင့်ပြီး `wsl --status` နဲ့ `wsl --version` စစ်ပါ။ မတင်ရသေးရင် `wsl --install` run ပြီး Windows က restart တောင်းရင် restart လုပ်ပါ။ ရှိပြီးသားဆို `wsl --update` နဲ့ စစ်ပါ။ `wsl --list --verbose` မှာ လိုအပ်တဲ့ distro က version 2 ဖြစ်ကြောင်း စစ်ပါ။
3. [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/) ကို ယူပြီး CPU architecture ကိုက်တဲ့ installer တင်ပါ။ WSL 2 backend ကိုရွေးပါ။ Docker Desktop ဖွင့်ပြီး Settings → General မှာ WSL 2 engine သုံးထားကြောင်း စစ်ပါ။ Linux containers mode သုံးပါ။
4. PowerShell မှာ `docker info --format '{{.OSType}}'` က `linux` ပြန်ရမယ်။ `docker version` မှာ Client နဲ့ Server နှစ်ခုစလုံး ရှိရမယ်။ Desktop ဖွင့်ရုံနဲ့ Asterisk မတက်သေးပါ။
5. [Node.js](https://nodejs.org/en/download)၊ [Git for Windows](https://git-scm.com/download/win)၊ [PostgreSQL Windows](https://www.postgresql.org/download/windows/) တို့ကို install လုပ်ပါ။ PostgreSQL မှာ Server၊ Command Line Tools နဲ့ pgAdmin ရွေးပါ။ စက်အသစ်မှာ database port `55432` ရွေးထားရင် အပိုင်း ၄ ရဲ့ local URL နဲ့ တန်းကိုက်မယ်။
6. `deploy/asterisk-pilot/Dockerfile` က Ubuntu 24.04 image ထဲမှာ `asterisk` နဲ့ `python3` ကို apt နဲ့တင်ပေးတယ်။ အပိုင်း ၇ ရဲ့ `docker compose ... up -d --build --wait pbx` လုပ်တဲ့အချိန် တကယ် install လုပ်တာပါ။ Windows မှာ သီးသန့် PBX installer၊ FreePBX သို့မဟုတ် Docker Images ထဲက Run ခလုတ်ကို သုံးဖို့ မလိုပါ။
7. Image တက်ပြီးရင် `docker exec sky-haven-asterisk-pilot-pbx-1 asterisk -V` နဲ့ version စစ်နိုင်တယ်။ `start-pilot.py` က `pjsip.conf`၊ `extensions.conf`၊ `rtp.conf`၊ `http.conf` ကို container ရဲ့ `/run/asterisk` မှာ ပြန်ဆောက်တယ်။ ရေရှည်ထားရမယ့်ပြင်ဆင်ချက်ကို source နဲ့ compose မှာသာ ထားပါ။

### ၃.၂ Source နဲ့ env ဖိုင်များ

**စက်အသစ်အတွက်** လက်ရှိ project ရဲ့ source ကို ခွင့်ပြုထားတဲ့ repo သို့မဟုတ် backup ကနေ ယူပါ။ Local မှာသာရှိပြီး Git ထဲ မတင်ရသေးတဲ့ intercom ဖိုင်တွေ ရှိနိုင်ပါတယ်။ Clone တစ်ခုတည်းနဲ့ ဖိုင်ပြည့်စုံကြောင်း မယူဆပါနဲ့။ အောက်ကစစ်ချက်မှာ `Missing` မပေါ်ရပါ။

```powershell
$files = @(
 'package.json','package-lock.json','prisma/schema.prisma','prisma/migrations',
 'deploy/asterisk-pilot/compose.yaml','deploy/asterisk-pilot/compose.webrtc.yaml',
 'deploy/asterisk-pilot/compose.mobile.yaml','deploy/asterisk-pilot/Dockerfile',
 'deploy/asterisk-pilot/start-pilot.py','deploy/asterisk-pilot/web/package-lock.json',
 'deploy/asterisk-pilot/web/serve.mjs','deploy/asterisk-pilot/web/pilot.js',
 'scripts/intercom-lan.ts','src/lib/server/mobile-intercom.ts','src/lib/server/intercom-station.ts',
 'src/app/api/mobile/intercom/route.ts','src/app/api/mobile/intercom/authorize/route.ts'
)
$files | Where-Object { -not (Test-Path -LiteralPath $_) } | ForEach-Object { "Missing $_" }
```

ရှိပြီးသား DB ပြောင်းရွှေ့ရင် database backup ကို သီးသန့်ယူပြီး restore စမ်းပါ။ `.env`၊ SIP password ဖိုင်များနဲ့ private key တို့ကို source ZIP နဲ့ ရောမပို့ပါနဲ့။ စက်အသစ်မှာ လိုအပ်တဲ့ secret များကို လုံခြုံတဲ့နည်းနဲ့ သီးခြားထားပါ။ အောက်ပါ command က ရှိပြီးသား env ဖိုင်တွေကို မရေးထပ်ပါ။

```powershell
New-Item -ItemType Directory -Force -Path .local | Out-Null
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path deploy/asterisk-pilot/.env)) {
  Copy-Item deploy/asterisk-pilot/.env.example deploy/asterisk-pilot/.env
}
```

## ၄။ PostgreSQL နဲ့ Admin Web

**လက်ရှိစက်မှာ** `5432` ကို အခြား PostgreSQL process သုံးနေတာကြောင့် Sky Haven ရဲ့ PostgreSQL 18 data directory ကို `127.0.0.1:55432` နဲ့ ဖွင့်ထားတယ်။ `scripts/intercom-lan.ts` က ကိုယ့် process အတွက်ပဲ DB port ကို 55432 ပြောင်းပါတယ်။ Admin web နဲ့ Prisma CLI က သူတို့ရဲ့ `DATABASE_URL` ကို သုံးတာကြောင့် target ကို စစ်ပါ။

### ၄.၁ ရှိပြီးသား database ဖွင့်ရန်

```powershell
$pg = 'C:\Program Files\PostgreSQL\18'
Get-Service postgresql-x64-18
& "$pg\bin\pg_ctl.exe" -D "$pg\data" status
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 5432,55432 }
```

- `pg_ctl status` မှာ server running ဖြစ်ပြီး `55432` နဲ့ ကိုက်ရင် ထပ်မဖွင့်ပါနဲ့။
- ဒီ cluster က `5432` နဲ့တက်နေပြီးသားဆိုရင် ဒုတိယ instance မဖွင့်ပါနဲ့။ စက်အသစ်မှာ PostgreSQL service အတွက် port ကို 55432 သတ်မှတ်ပြီး ပြန်စတင်နိုင်ပါတယ်။ ရှိပြီးသား အခြားစနစ်တစ်ခုနဲ့ တွဲသုံးနေတဲ့ cluster ကို မရပ်ခင် သက်ဆိုင်ရာ operator နဲ့ ညှိပါ။
- ဒီ cluster ရပ်နေပြီး `55432` လည်း လွတ်မှ အောက်ပါ command သုံးပါ။ `server started` ပေါ်ရမယ်။

```powershell
& "$pg\bin\pg_ctl.exe" -D "$pg\data" -o "-p 55432 -h 127.0.0.1" -l "$PWD\.local\intercom-pg18-check.log" -w start
```

### ၄.၂ စက်အသစ်မှာ database ဆောက်ရန်

PostgreSQL install လုပ်စဉ် local port 55432 သတ်မှတ်နိုင်တယ်။ pgAdmin မှာ အဲဒီ port နဲ့ ချိတ်ပါ။ `skyhaven` database ရှိပြီးသားဆိုရင် create / seed ကို ကျော်ပါ။ အသစ်ဆိုရင် သတ်မှတ်ထားတဲ့ DB owner နဲ့ ဆောက်ပါ။

```powershell
& "$pg\bin\createdb.exe" -h 127.0.0.1 -p 55432 -U postgres -W skyhaven
& "$pg\bin\psql.exe" -h 127.0.0.1 -p 55432 -U postgres -W -d skyhaven -c 'SELECT current_database(), inet_server_port();'
```

`skyhaven` နဲ့ `55432` ပြရမယ်။ `-W` မေးတဲ့ password ဟာ PostgreSQL account အတွက် ဖြစ်ပါတယ်။

### ၄.၃ Project .env နဲ့ dependencies

Root `.env` ဖွင့်ပါ။ `.env.example` ထဲမှာ အချို့လိုင်းတွေက `#` နဲ့ စထားတာကြောင့် အသုံးပြုမယ့်လိုင်းရဲ့ ရှေ့က `#` ဖယ်ပါ။ Key တစ်ခုစီ တစ်ကြောင်းသာထားပါ။ အောက်က placeholder တွေကို မိမိတန်ဖိုးနဲ့ အစားထိုးပါ။ DB password မှာ URL အထူးအက္ခရာပါရင် percent-encode လုပ်ပါ။

```dotenv
DATABASE_URL="postgresql://postgres:<encoded-db-password>@127.0.0.1:55432/skyhaven?schema=public"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="<unique-random-secret>"
SEED_ADMIN_EMAIL="<admin-email>"
SEED_ADMIN_PASSWORD="<new-strong-password>"
```

စက်အသစ်အတွက် `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` နဲ့ secret ထုတ်နိုင်ပါတယ်။ ရှိပြီးသား `NEXTAUTH_SECRET` ကို မပြောင်းပါနဲ့။ ပြောင်းရင် ရှိပြီးသား session တွေ ပျက်နိုင်တယ်။ လက်ရှိ PC မှာ root `.env` ကို မပြင်ဘဲ admin command အတွက်သာ port ပြောင်းချင်ရင် အောက်က block ကို သက်ဆိုင်ရာ PowerShell window မှာ သုံးပါ။

```powershell
$env:DATABASE_URL = node --env-file=.env -e "const u=new URL(process.env.DATABASE_URL); if(!['localhost','127.0.0.1'].includes(u.hostname)||u.pathname!='/skyhaven')throw Error('Check database target');u.hostname='127.0.0.1';u.port='55432';process.stdout.write(u.href)"
node -e "const u=new URL(process.env.DATABASE_URL); console.log(u.host,u.pathname)"
```

စက်အသစ် သို့မဟုတ် source dependency ပြောင်းချိန်မှာ dev server မဖွင့်သေးခင် install လုပ်ပါ။ `npm ci` က dependency folder ကို ပြန်တည်ဆောက်ပါတယ်။ နေ့တိုင်းပြန် run စရာ မလိုပါ။

```powershell
npm ci
npm --prefix deploy/asterisk-pilot/web ci
npx prisma generate
npx prisma migrate status
```

**အလွတ် database အသစ်အတွက်သာ** အောက်က command တွေက tables၊ reference data နဲ့ admin account ဆောက်ပေးမယ်။ `SEED_REFERENCE_ONLY` ထည့်ထားလို့ demo bills မထည့်ပါ။ ရှိပြီးသား database မှာ schema update လိုမှ backup နဲ့ pending migrations စစ်ပြီး `npm run db:migrate` သုံးပါ။ `SEED_FORCE=1`၊ `prisma migrate reset` မသုံးပါနဲ့။

```powershell
$env:SEED_REFERENCE_ONLY = '1'
npm run db:setup
Remove-Item Env:SEED_REFERENCE_ONLY
```

Admin ဖွင့်ဖို့ port 3000 လွတ်ရင် `npm run dev -- -H 127.0.0.1` ကို terminal တစ်ခုမှာ run ထားပါ။ `http://localhost:3000` ဝင်ပြီး admin account နဲ့ login လုပ်ပါ။ ဖုန်းအတွက် သီးခြား 8443 server က Admin UI မဖွင့်ထားလည်း DB ရှိရင် အလုပ်လုပ်ပါတယ်။

## ၅။ အခန်းနဲ့ resident သတ်မှတ်ခြင်း

1. Admin မှာ Building၊ Floor၊ Unit ကို အစဉ်လိုက် ဆောက်ပါ။ ရှိပြီးသားဆိုရင် အဲဒီ Unit ကို ရွေးပါ။
2. Residents မှာ စမ်းမယ့် account ကိုဖွင့်ပါ။ Unit ချိတ်ထားရမယ်။ Status `Active`၊ ဖုန်းနံပါတ်အမှန်၊ App Password သတ်မှတ်ထားပြီး App Access `Enabled` ဖြစ်ရမယ်။ ဖုန်းနံပါတ် ထပ်တူရှိတဲ့ account မသုံးပါနဲ့။
3. pgAdmin မှာ မှန်ကန်တဲ့ `skyhaven` DB ရဲ့ Query Tool ဖွင့်ပြီး အောက်က read-only SQL ကို run ပါ။ တခြားအခန်းအတွက် `A-1001` ကိုသာ အစားထိုးပါ။

```sql
SELECT u."unitNumber", u.id AS unit_id, r.code AS resident_code,
       r.id AS resident_id, r.status,
       (COALESCE(r."appPassword", '') <> '') AS has_app_login
FROM public."Unit" u
JOIN public."Resident" r ON r."unitId" = u.id
WHERE u."unitNumber" = 'A-1001' AND r.status = 'Active'
ORDER BY r.code;
```

လက်ရှိ PC မှာ စစ်ထားတဲ့အခန်းက `A-1001`၊ resident code က `RES-001` ဖြစ်တယ်။ ဒီ database အတွက် root `.env` မှာ အောက်ပါ mapping ထည့်ပြီးသားပါ။ Database အသစ်မှာ SQL ကပေးတဲ့ ID ကိုပဲ သုံးပါ။ လူတစ်ဦးထက်ပိုရင် ဂိတ် call လက်ခံခွင့်ရှိသူကို သေချာရွေးပါ။

```dotenv
INTERCOM_PILOT_UNIT_ID=cmx2rmyea005wvqjkc6igdbkt
INTERCOM_PILOT_RESIDENT_ID=cmxmt0w2u000499n9gx4t7k8m
INTERCOM_MOBILE_PASSWORD=<same-value-as-.env.mobile-password>
```

**နံပါတ်တွေ မရောပါနဲ့။** `A-1001` က Sky Haven unit label၊ `201` က မူလ Hikvision Monitor room၊ `1` က Bell button မှာသုံးတဲ့ mapping၊ `6200` က Asterisk ဆီ dial လုပ်မယ့် number ပါ။ ဒီ trial က gate တစ်လုံးကို resident တစ်ဦးထံ သတ်မှတ်ချိတ်ထားတာဖြစ်ပြီး visitor က အခန်းရွေးခေါ်တဲ့ စနစ် မပါသေးပါ။

## ၆။ SIP account နဲ့ password ပြင်ဆင်ခြင်း

`deploy/asterisk-pilot/.env` မှာ `SIP_LAN_IP=192.168.16.137` ထားပါ။ Project root `.env` နဲ့ သီးခြားဖိုင်ပါ။

| Account | အသုံးပြုသည့်နေရာ | `deploy/asterisk-pilot/` အောက်ရှိဖိုင် | စာလုံးရေ |
|---|---|---|---|
| 6100 | Bell | `.env.gate-password` | 16 |
| 6200 | Indoor Monitor | `.env.receiver-password` | 16 |
| 6300 | Chrome | `.env.browser-password` | 48 |
| 6400 | Flutter | `.env.mobile-password` | 48 |

**လက်ရှိ PC မှာ ရှိပြီးသားဖိုင်တွေကို ဆက်သုံးပါ။** စက်အသစ်မှာ အောက်ပါ command က မရှိသေးတဲ့ဖိုင်ကိုသာ random hex နဲ့ ဆောက်ပေးတယ်။ ဖိုင်တစ်ခုစီမှာ password တန်ဖိုးသက်သက်ပဲ ထားရမယ်။ `PASSWORD=`၊ quote၊ space မပါပါစေနဲ့။

```powershell
node -e "const fs=require('node:fs'),crypto=require('node:crypto');for(const [k,n] of Object.entries({gate:8,receiver:8,browser:24,mobile:24})){const p='deploy/asterisk-pilot/.env.'+k+'-password';if(!fs.existsSync(p))fs.writeFileSync(p,crypto.randomBytes(n).toString('hex'),{flag:'wx',mode:0o600})}"
```

`.env.mobile-password` ထဲက တန်ဖိုးကို root `.env` ရဲ့ `INTERCOM_MOBILE_PASSWORD` နေရာမှာ ထည့်ပါ။ လက်ရှိ PC မှာ ထည့်ပြီးသားပါ။ Password မဖော်ဘဲ ပြန်စစ်ဖို့ အောက်က command သုံးပါ။

```powershell
node --env-file=.env -e "const fs=require('node:fs'),p=['gate','receiver','browser','mobile'].map(k=>fs.readFileSync('deploy/asterisk-pilot/.env.'+k+'-password','utf8').trim());console.log('Lengths',p.map(v=>v.length),'Unique',new Set(p).size===4,'Mobile matches',p[3]===process.env.INTERCOM_MOBILE_PASSWORD)"
```

မျှော်လင့်ရမယ့်ရလဒ်က `[16,16,48,48]`၊ `Unique true`၊ `Mobile matches true` ပါ။ အရင် Monitor မှာ ၃၆ လုံးထည့်တုန်းက ၁၆ လုံးအထိပဲ လက်ခံလို့ authentication ပျက်ခဲ့တယ်။ ဖိုင်တန်ဖိုးကို တစ်ဖက်တည်း ဖြတ်မထည့်ပါနဲ့။ SIP secret နဲ့ resident app login password သီးခြားဖြစ်တယ်။

## ၇။ Asterisk စတင်ခြင်း

Docker Desktop ဖွင့်ပါ။ Root folder ထဲကနေ အောက်ပါ command ကို run ပါ။ Compose ဖိုင်သုံးခုလုံးနဲ့ ပထမဆုံး image build လုပ်ရင် အင်တာနက်လိုတယ်။ `compose.3cx.yaml` မထည့်ပါနဲ့။

```powershell
$pbx = 'sky-haven-asterisk-pilot-pbx-1'
$compose = @('-f','deploy/asterisk-pilot/compose.yaml','-f','deploy/asterisk-pilot/compose.webrtc.yaml','-f','deploy/asterisk-pilot/compose.mobile.yaml')
docker compose @compose config --quiet
docker ps --format "table {{.Names}}\t{{.Status}}"
```

လည်နေပြီးသားဆိုရင် `docker exec $pbx asterisk -C /run/asterisk/asterisk.conf -rx 'core show channels count'` အရင်စစ်ပါ။ ပြန် build/recreate လုပ်ရင် လက်ရှိ call နဲ့ registration တွေ ပြတ်နိုင်တယ်။ သုံးနေချိန် မလုပ်ပါနဲ့။ အပိုင်း ၁ မှာ 6400 ပါပြီး အလုပ်လုပ်နေပြီဆိုရင် ချက်ချင်း rebuild မလိုပါ။

```powershell
docker compose @compose up -d --build --wait pbx
docker compose @compose ps
docker exec $pbx asterisk -C /run/asterisk/asterisk.conf -rx 'pjsip show endpoints'
docker exec $pbx asterisk -C /run/asterisk/asterisk.conf -rx 'dialplan show gate-to-receiver'
```

`healthy` ဖြစ်ပြီး 6100၊ 6200၊ 6300၊ 6400 လေးခုရမယ်။ စက်တွေ account မချိတ်သေးရင် `Unavailable` လို့ပြတာ ပုံမှန်ပါ။ `6200` ကို ခေါ်ရင် 6200၊ 6300၊ 6400 ဆီ တစ်ပြိုင်တည်း ပို့ရမယ်။ Docker network `172.30.231.0/28` နဲ့ လက်ရှိ VPN network တူနေမနေ စစ်ပါ။ Device မှာ Docker IP `172.30.231.2` မဖြည့်ပါနဲ့။

## ၈။ Hikvision Monitor နဲ့ Bell ချိတ်ခြင်း

**လက်ရှိစက်မှာ ခေါ်လို့ရပြီးသားဆိုရင် အပိုင်း ၉ ကိုသွားပါ။** စက်အသစ်မှာ configuration မပြောင်းခင် လက်ရှိ SIP၊ call schedule၊ button နဲ့ room mapping ကို လုံခြုံစွာ မှတ်ထားပါ။ အရင် HikCentral Call Center ဆီ ခေါ်နေတဲ့လမ်းကြောင်း ပြောင်းသွားနိုင်လို့ တာဝန်ရှိသူနဲ့ စမ်းချိန်ညှိပါ။

### ၈.၁ Monitor 6200

HikCentral Web Client မှာ `Device` ကနေ `Monitor / 192.168.16.54` ကိုရှာပါ။ `Remote Configuration → Network → SIP Server Configuration` ဖွင့်ပါ။ စက်နဲ့ firmware ကို Device Information မှာ ပြန်စစ်ပါ။

| Field | ဖြည့်ရန် |
|---|---|
| Enable | အမှန်ခြစ် |
| Server | ဒီ firmware မှာ `Domain Name` တစ်ခုပဲရှိလို့ အဲဒီအတိုင်းထားပါ |
| Server Domain Name | `192.168.16.137` |
| Server Port | `5062` |
| Register User Name | `6200` |
| Registration Password | `.env.receiver-password` ထဲက ၁၆ လုံး |
| Number / Display User Name | နှစ်ခုလုံး `6200` |
| Registration Period | `60` minutes |

**Save** နှိပ်ပြီး page ကို ပြန်ဖွင့်ပါ။ `pjsip show contacts` မှာ `6200/sip:6200@...` ကို တွေ့ရမယ်။ UI ပေါ်မှာ တခဏ Unregistered လို့ကျန်နေရင် server မှာ အရင်စစ်ပါ။

### ၈.၂ Gate Bell 6100

`http://192.168.16.53` ကို ယုံကြည်ရတဲ့အတွင်းသုံး LAN ကနေ ဝင်ပါ။ Device admin နဲ့ login လုပ်ပြီး `Configuration` ထဲက `SIP Settings / VoIP Gateway` ကိုဖွင့်ပါ။ Firmware အလိုက် menu နေရာ ကွာနိုင်တယ်။ `Enable VOIP Gateway` ပါတဲ့ စာမျက်နှာကို ရွေးပါ။

| Field | ဖြည့်ရန် |
|---|---|
| Enable VOIP Gateway | အမှန်ခြစ် |
| Register User Name | `6100` |
| Registration Password | `.env.gate-password` ထဲက ၁၆ လုံး |
| Server Address / Server Port | `192.168.16.137` / `5062` |
| Expiry Time | `30` minutes |
| Number / Display User Name | နှစ်ခုလုံး `6100` |

**Save** နှိပ်ပါ။ `Number` မှာ အဟောင်း `107` ကျန်ခဲ့ရင် Asterisk က `No matching endpoint found` လို့ ပြတတ်ပါတယ်။ `6100`၊ `6200` နှစ်ခုလုံး contacts ထဲမှာ တွေ့ပြီးမှ Button ကို ဆက်ပြင်ပါ။

### ၈.၃ Bell ခလုတ်က Asterisk ကို ခေါ်စေခြင်း

1. `Configuration → Intercom → Number Settings` ကို ဝင်ပါ။ `Room No. 1` ရှိပြီးသားဆိုရင် အရင်တန်ဖိုးကို မှတ်ပြီး Edit လုပ်ပါ။ မရှိရင် **+ Add** နှိပ်ပါ။
2. `Room No. = 1`၊ `SIP Number = 6200` ထည့်ပြီး **OK / Save** နှိပ်ပါ။ ပြန်ဝင်ပြီး row သိမ်းထားမထားစစ်ပါ။
3. `Intercom → Press Button to Call` မှာ `No. 01` ရဲ့ `Button Settings = 1` ထားပါ။
4. **Link Time Schedule → Enable Indoor Station All Day by Default** ရွေးပြီး **Save** နှိပ်ပါ။ မူလ HikCentral schedule ID ကို ပြန်သုံးဖို့ မှတ်ထားပါ။
5. Bell တစ်ချက်နှိပ်ပါ။ Monitor မှာ call ဝင်ရမယ်။ အပိုင်း ၁ က dialplan နဲ့ အပိုင်း ၁၂ က call count ကို စစ်ပါ။ HikCentral ကနေ Monitor ကို ဖုန်းအိုင်ကွန်နှိပ်ခေါ်တာဟာ ဒီ Bell test နဲ့ ကွဲပါတယ်။

**မှတ်ရန်** Bell က `6100` နဲ့ register လုပ်ပြီး `6200` ကိုခေါ်တယ်။ `6300` နဲ့ `6400` ကို Asterisk က ဆက်ခေါ်ပေးလို့ Bell ရဲ့ Number Settings ထဲ မထည့်ပါနဲ့။ HikCentral မှာ မူလ Call Center schedule ကို ပြန် apply လုပ်မိရင် အပေါ်က schedule ကို ပြန်စစ်ပါ။

## ၉။ Sky Haven Browser 6300

1. PowerShell အသစ်မှာ project root ကိုဝင်ပါ။ `8090` မှာရှိပြီးသား server တက်နေရင် အသစ်မဖွင့်ပါနဲ့။
2. မတက်သေးရင် `node deploy/asterisk-pilot/web/serve.mjs` run ပြီး window ကို ဖွင့်ထားပါ။
3. ဒီ PC ရဲ့ Chrome မှာ `http://127.0.0.1:8090/` ဖွင့်ပါ။ `Pilot password` မှာ `.env.browser-password` ထဲက ၄၈ လုံး ထည့်ပြီး **Connect** နှိပ်ပါ။
4. `Extension 6300 registered. Waiting for a gate call.` ပြရမယ်။ Asterisk contacts မှာ 6300 ရှိမရှိပါ ပြန်စစ်ပါ။
5. Bell နှိပ်ပြီး Monitor ကို မကိုင်သေးဘဲ Chrome မှာ **Answer** နှိပ်ပါ။ Mic permission တောင်းရင် ယခုစာမျက်နှာအတွက် ခွင့်ပြုပါ။ Gate video လှုပ်ရှားပုံနဲ့ အသံနှစ်ဖက်ကို စစ်ပါ။ ပြီးရင် **Hang Up** နှိပ်ပါ။

`6300` အတွက် တစ်ချိန်မှာ registration တစ်ခုပဲ ထားပါတယ်။ Chrome နဲ့ ChatGPT browser နှစ်ခုလုံး register လုပ်မိရင် နောက်ဆုံး register လုပ်တဲ့ဘက်ဆီ ရောက်နိုင်တယ်။ မသုံးတဲ့ tab ကိုပိတ်ပြီး Chrome ကို Refresh လုပ်ကာ ပြန် Connect ပါ။ ဖုန်းမှာ `127.0.0.1` သုံးရင် ဖုန်းကိုယ်တိုင်ကိုပဲ ညွှန်းပါတယ်။

## ၁၀။ ဖုန်းသုံး HTTPS / WSS certificate

**လက်ရှိ PC မှာ** `.local/mobile-lan-tls` ထဲက certificate တွေ သုံးလို့ရပါတယ်။ လက်ရှိဖိုင်စစ်ဖို့ ၁၀.၁ ကို လုပ်ပါ။ `OK` ရရင် ၁၀.၂ ကိုကျော်ပါ။ ဒီ certificate က `192.168.16.137:8443` အတွက်ပါ။ HikCentral `192.168.16.150:443` အတွက် အပိုင်း ၁၆ ကို သီးခြားလုပ်ပါ။

### ၁၀.၁ လက်ရှိဖိုင်စစ်ခြင်း

```powershell
$ssl = 'C:\Program Files\Git\usr\bin\openssl.exe'
$dir = '.local/mobile-lan-tls'
& $ssl x509 -in "$dir/server.pem" -noout -dates -ext subjectAltName
& $ssl verify -CAfile "$dir/sky-haven-lan-ca.pem" -verify_ip 192.168.16.137 "$dir/server.pem"
Get-FileHash "$dir/sky-haven-lan-ca.pem" -Algorithm SHA256
```

လက်ရှိ server certificate က `2027-06-12 04:57:43 UTC` အထိ။ Public CA **ဖိုင်** SHA-256 က `197DF64E4AABD7C2C89C0A8CC1BC7282ED28FED468C0A9D24D2A578D611BF79C` ဖြစ်တယ်။ `server.key` က private ဖြစ်ပြီး PC မှာပဲထားပါ။

### ၁၀.၂ အသစ်ထုတ်ရန် သို့မဟုတ် သက်တမ်းတိုးရန်

**စက်အသစ် သို့မဟုတ် စီစဉ်ပြီးသား renewal အတွက်သာ** လုပ်ပါ။ အောက်ကနည်းက CA အသစ်ထုတ်တာကြောင့် Flutter စမ်းသပ် build ကိုပါ CA အသစ်နဲ့ ပြန်ပြင်ရမယ်။ လက်ရှိ folder ကို ရေးမထပ်ဘဲ အလုပ်လုပ်နေတဲ့ဖိုင်တွေကို လုံခြုံစွာ အရင်သိမ်းပါ။ အောက်က block က folder အသစ်မှာပဲ အလုပ်လုပ်ပါတယ်။

```powershell
$ssl = 'C:\Program Files\Git\usr\bin\openssl.exe'
$dir = '.local/mobile-lan-tls'
if (Test-Path $dir) { throw 'TLS folder already exists. Verify the existing certificate first.' }
New-Item -ItemType Directory -Path $dir | Out-Null
Push-Location $dir
try {
@'
basicConstraints=critical,CA:FALSE
subjectAltName=IP:192.168.16.137
extendedKeyUsage=serverAuth
keyUsage=critical,digitalSignature,keyEncipherment
'@ | Set-Content server.ext -Encoding ascii
  & $ssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout issuer.key -out sky-haven-lan-ca.pem -subj '/CN=Sky Haven Local Intercom Pilot' -days 180 -addext 'basicConstraints=critical,CA:TRUE,pathlen:0' -addext 'keyUsage=critical,keyCertSign,cRLSign' -addext 'nameConstraints=critical,permitted;IP:192.168.16.137/255.255.255.255'
  if ($LASTEXITCODE) { throw 'CA generation failed' }
  & $ssl req -new -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout server.key -out server.csr -subj '/CN=192.168.16.137'
  if ($LASTEXITCODE) { throw 'CSR failed' }
  & $ssl x509 -req -in server.csr -CA sky-haven-lan-ca.pem -CAkey issuer.key -out server.pem -days 179 -extfile server.ext
  if ($LASTEXITCODE) { throw 'Signing failed' }
  & $ssl verify -CAfile sky-haven-lan-ca.pem -verify_ip 192.168.16.137 server.pem
  if ($LASTEXITCODE) { throw 'Certificate check failed' }
  Remove-Item -LiteralPath .\issuer.key
} finally { Pop-Location }
```

ဒီ pilot မှာ certificate လက်မှတ်ထိုးပြီး အောင်မြင်ရင် ယာယီ `issuer.key` ကို ဖယ်ပါတယ်။ အလယ်မှာ fail ရင် အသစ်ဆောက်ထားတဲ့ folder ကို private အဖြစ် ထိန်းထားပါ။ `server.key` ကို မဖျက်ပါနဲ့။ အသစ်ထုတ်တိုင်း ၁၀.၁ ပြန်စစ်ပြီး ဖုန်းအတွက် CA hash နဲ့ သက်တမ်းအသစ်ကို handoff ထဲ ပြင်ပါ။ နောက်မှ ဖုန်းက certificate လက်မခံရင် trust စနစ်ကို ပိတ်ပြီး မစမ်းပါနဲ့။

### ၁၀.၃ Local API နဲ့ WSS ဖွင့်ခြင်း

`8443` တက်နေပြီးသားဆိုရင် process ထပ်မစပါနဲ့။ အသစ်ဖွင့်ဖို့ terminal အသစ်မှာ အောက်က command run ထားပါ။

```powershell
Set-Location 'D:\FutureHub\sky-haven-admin'
node --env-file=.env --import tsx scripts/intercom-lan.ts
```

`Sky Haven mobile pilot listening on https://192.168.16.137:8443` ပေါ်ရမယ်။ အပိုင်း ၁ ရဲ့ health command ကို အခြား window မှာစစ်ပါ။ ဒီ script က DB URL ကို 55432၊ NEXTAUTH_URL ကို HTTPS 8443 အဖြစ် ဒီ process ထဲမှာသာ ပြောင်းသုံးတယ်။ သီးခြား Caddy/EC2 build မလိုပါ။ Local proxy က ticket စစ်ပြီး `127.0.0.1:8088/ws` ကို ပို့တယ်။

## ၁၁။ Flutter developer နဲ့ ဖုန်းချိတ်ခြင်း

**ပေးရန်** `.local/Sky-Haven-Flutter-WiFi.zip` ထဲမှာ `FLUTTER_INTERCOM_HANDOFF.md` နဲ့ public `sky-haven-lan-ca.pem` နှစ်ဖိုင်သာ ပါရမယ်။ ပေးမယ့် CA ဟာ အပိုင်း ၁၀.၁ ရဲ့ hash နဲ့ ကိုက်ရမယ်။ သက်တမ်းပြောင်းရင် handoff ကို ပြင်ပြီး ZIP အသစ် ဆောက်ပါ။

```powershell
$zip = ".local/Sky-Haven-Flutter-WiFi-$(Get-Date -Format yyyyMMdd-HHmmss).zip"
Compress-Archive -LiteralPath docs/FLUTTER_INTERCOM_HANDOFF.md,.local/mobile-lan-tls/sky-haven-lan-ca.pem -DestinationPath $zip
```

1. ဖုန်း Wi-Fi ကို အပိုင်း ၂ အတိုင်းစစ်ပါ။ Flutter စမ်းသပ် build မှာ CA ကို app အတွင်း HTTPS client နဲ့ SIP WebSocket client နှစ်ခုစလုံးအတွက် ထည့်ပါ။ ဖုန်းတစ်လုံးလုံး certificate validation ပိတ်တာ၊ `allowBadCertificate=true` ထားတာ မလုပ်ပါနဲ့။
2. Base URL `https://192.168.16.137:8443` သုံးပြီး `GET /health` စစ်ပါ။ ဖုန်းကနေ အောင်မှ login ဆက်လုပ်ပါ။ CA မထည့်ထားတဲ့ သာမန်ဖုန်း browser မှာ warning ပေါ်နိုင်တယ်။
3. `POST /api/mobile/login` ကို JSON `{"phone":"<resident-phone>","password":"<resident-app-password>"}` ပို့ပါ။ Response ထဲက `token` ကို memory ထဲ လုံခြုံစွာ သိမ်းပါ။
4. `Authorization: Bearer <resident-token>` header နဲ့ `GET /api/mobile/intercom` ခေါ်ပါ။ `available: true`၊ `mode: foreground` ကို စစ်ပါ။ အဲဒါက service သုံးခွင့်ရတာပါ။ SIP register ထပ်လုပ်ရမယ်။
5. Header အတူတူနဲ့ `POST /api/mobile/intercom` ကို body မပါဘဲ ပို့ပါ။ `sip.uri`၊ `authorizationUser`၊ `password`၊ `webSocketUrl`၊ `ticket` နဲ့ `ticketExpiresAt` ရမယ်။ App ထဲ password hardcode မလုပ်ပါနဲ့။
6. `wss://192.168.16.137:8443/intercom/ws` မှာ WebSocket subprotocol `sip`၊ **HTTP Upgrade** header `Authorization: Bearer <sip.ticket>` သုံးပါ။ Ticket က ၆၀ စက္ကန့်သာ။ Reconnect တိုင်း အဆင့် ၅ ပြန်ခေါ်ပါ။ ဒီ server က socket သက်တမ်း တစ်နာရီအထိ ထားတယ်။
7. SIP REGISTER ကို API ပေးတဲ့ `6400` account နဲ့ password သုံးပါ။ ပထမ SIP `401` challenge ပြီးနောက် `200 OK` ရရင် အောင်တယ်။ `pjsip show contacts` မှာ 6400 ရှိရမယ်။
8. Incoming INVITE ဝင်ရင် Answer / Decline ပြပါ။ Answer နှိပ်မှ mic permission တောင်းပါ။ H.264 video `recvonly`၊ PCMU/PCMA audio `sendrecv`၊ WebRTC ICE + DTLS-SRTP ကို သုံးပါ။ ဖုန်း camera မဖွင့်ပါနဲ့။ CANCEL၊ BYE၊ timeout ရရင် screen နဲ့ media ပိတ်ပါ။ Logout လုပ်ရင် unregister လုပ်ပါ။
9. Flutter implementation၊ microphone permission နဲ့ ဖုန်းအစစ်စမ်းသပ်မှုကို developer က ဆက်လုပ်ရမယ်။ App ပိတ်ထားချိန် notification၊ CallKit၊ Android incoming-call integration နဲ့ Mobile Data ကနေ အပြင်က ခေါ်တာတွေ ဒီစမ်းသပ်မှုထဲ မပါသေးပါ။

**8443 က ခွင့်ပြုထားတဲ့ routes** — health၊ mobile login၊ me၊ home၊ intercom နဲ့ WSS ပဲ ပါပါတယ်။ `/api/mobile/invites` နဲ့ Visitor QR တွေကို အပိုင်း ၁၈ ရဲ့ full admin backend ကနေ ခေါ်ရမယ်။

## ၁၂။ ဖုန်းခေါ်မှု လက်တွေ့စမ်းရန်

အောက်ပါ စစ်ချက်ကို Bell မနှိပ်ခင်၊ မြည်နေရင်း၊ ပြီးသွားချိန် သုံးကြိမ် run ပြီး process count နှိုင်းပါ။ ပထမစမ်းချိန် Monitor ကို ချက်ချင်းမကိုင်ပါနဲ့။

```powershell
$pbx='sky-haven-asterisk-pilot-pbx-1'
docker exec $pbx asterisk -C /run/asterisk/asterisk.conf -rx 'core show channels'
docker exec $pbx asterisk -C /run/asterisk/asterisk.conf -rx 'pjsip show contacts'
docker logs --since 3m --tail 80 $pbx
```

| အစမ်း | လုပ်ရမယ့်အရာ | အောင်မြင်မှု |
|---|---|---|
| ၁ | Bell တစ်ချက်နှိပ်၊ receiver တွေကို ကြည့် | ချိတ်ထားတဲ့နေရာအားလုံး မြည်၊ Asterisk call count တိုး |
| ၂ | Monitor က အရင်ကိုင် | Chrome နဲ့ ဖုန်းရပ်၊ Monitor မှာ ဂိတ်မြင်ပြီး နှစ်ဖက်ပြောနိုင် |
| ၃ | ထပ်နှိပ်ပြီး Chrome က ကိုင် | Monitor နဲ့ ဖုန်းရပ်၊ Chrome မှာ ပုံနဲ့ အသံရ |
| ၄ | ထပ်နှိပ်ပြီး ဖုန်းက ကိုင် | တခြားနှစ်ဖက်ရပ်၊ ဂိတ်လှုပ်ရှားပုံ၊ ဧည့်သည်အသံ၊ ဖုန်းအသံ သီးခြားစစ် |
| ၅ | ဘယ်သူမှမကိုင်၊ ပြီးရင် နောက်တစ်ကြိမ် ခေါ် | စက္ကန့် ၃၀ အတွင်း ရပ်ပြီး နောက်တစ်ကြိမ် ပြန်ခေါ်နိုင် |
| ၆ | ဖုန်း logout၊ Wi-Fi ပြတ်ပြီး ပြန်ချိတ် | 6400 ပြန် register နိုင်၊ Monitor နဲ့ browser မထိခိုက် |

မှတ်တမ်းတင်ရင် မြန်မာအချိန်၊ ခေါ်တဲ့အကြိမ်၊ ဘယ်ဖက်မြည်၊ ဘယ်သူကိုင်၊ video / အသံတစ်ဖက်စီ ရမရကို ရေးပါ။ SIP header၊ QR image၊ token နဲ့ password ပါတဲ့ raw log ကို အများဆီ မပို့ပါနဲ့။

## ၁၃။ PC ပြန်ဖွင့်ပြီးတိုင်း သုံးရန်

1. Ethernet IP `192.168.16.137` ရှိမရှိ စစ်ပါ။ Docker Desktop ကို Start လုပ်ပါ။
2. အပိုင်း ၄.၁ နဲ့ PostgreSQL 18 ကို စစ်ပါ။ `55432` မတက်ဘဲ cluster ရပ်နေရင်သာ စတင်ပါ။
3. အပိုင်း ၁ စစ်ပါ။ **ပထမအကြိမ် 6400 ကို running container ထဲမှာ hot reload နဲ့ ထည့်ခဲ့တာပါ။** Restart ပြီး ပျောက်နိုင်တယ်။ အပိုင်း ၇ ရဲ့ compose ဖိုင်သုံးခုနဲ့ `up -d --build --wait pbx` ကို call လွတ်ချိန် တစ်ခါ run ပြီး 6400 ပါမပါ ပြန်စစ်ပါ။ နောက်ပိုင်း image မပြောင်းရင် `docker compose @compose up -d --wait pbx` သုံးနိုင်တယ်။ `$compose` ကို အပိုင်း ၇ ကနေ တူညီတဲ့ window မှာ အရင်သတ်မှတ်ပါ။
4. Terminal A မှာ `node deploy/asterisk-pilot/web/serve.mjs`၊ terminal B မှာ `node --env-file=.env --import tsx scripts/intercom-lan.ts` ဖွင့်ပါ။ Port သုံးနေပြီဆိုရင် ထပ်မဖွင့်ဘဲ health စစ်ပါ။
5. Chrome မှာ 6300 ပြန် Connect ပါ။ ဖုန်းမှာ pilot app ဖွင့်ပါ။ Bell နဲ့ Monitor ပြန် register လုပ်ချိန်ပေးပါ။ Contacts လေးခုစစ်ပါ။
6. Visitor QR လည်းသုံးမယ်ဆိုရင် အပိုင်း ၁၆ နဲ့ ၁၇ ကို အရင်စစ်ပြီး full admin app/worker ကို terminal C မှာ ဖွင့်ပါ။ `8443` တစ်ခုတည်းနဲ့ worker မလည်ပါ။
7. Bell တစ်ချက်စမ်းပြီး Visitor QR ကို သီးခြား စမ်းပါ။ လက်ရှိ database မှာ `db:setup` နဲ့ စက်အသစ် password ဖန်တီးမှုတွေ မလုပ်ရပါ။

**ရပ်လိုလျှင်** call ရှိမရှိ စစ်ပြီး ကိုယ်တိုင်ဖွင့်ထားတဲ့ Node terminal မှာ Ctrl+C သုံးပါ။ ယာယီ PG 18 ကို ရပ်မယ်ဆိုရင် `pg_ctl status` နဲ့ 55432 ပိုင်ရှင် အတည်ပြုပြီး client တွေ အကုန်ထွက်မှ `& "$pg\bin\pg_ctl.exe" -D "$pg\data" -m smart -w stop` သုံးပါ။ PBX ရပ်ရင် Bell ခေါ်လို့ မရတော့ပါ။ အရေးပေါ်ပြန်လှည့်ဖို့ အပိုင်း ၁၉ ကိုကြည့်ပါ။

## ၁၄။ Intercom ပြဿနာရှာရန်

| တွေ့ရတာ | အရင်စစ်ရန် |
|---|---|
| Database password error / login 503 | `5432` ဟာ တခြား instance ဖြစ်နိုင်တယ်။ `55432`၊ `skyhaven`၊ resident ID နဲ့ phone ရှိမရှိ အရင်စစ်ပါ။ Password reset အလျင်မလုပ်ပါနဲ့။ |
| `EADDRINUSE` / `EADDRNOTAVAIL` | Port ပိုင်တဲ့ process ကို အပိုင်း ၁ နဲ့ ကြည့်ပါ။ PC Ethernet မှာ `.137` ရှိမရှိ စစ်ပါ။ |
| `Failed to authenticate` ထပ်ခါထပ်ခါ ဖြစ် | Number၊ auth user နဲ့ ဖိုင်သုံးခုကို ပြန်တိုက်ပါ။ 6100 / 6200 က ၁၆ လုံးစီ၊ Chrome နဲ့ ဖုန်းက password သီးခြားပါ။ |
| HikCentral ပဲမြည်ပြီး call count မတိုး | Bell ရဲ့ Number Settings၊ Button 1 နဲ့ Link Time Schedule ကို ၈.၃ အတိုင်းစစ်ပါ။ |
| Monitor ရပေမဲ့ Chrome မရ | 6300 ကို တခြား browser က register လုပ်ထားမထား စစ်ပါ။ အပိုင်း ၉ အတိုင်း တစ်ခုသာထားပါ။ |
| 6400 မပါ | Endpoints ထဲမပါရင် mobile overlay၊ contacts ထဲမပါရင် ဖုန်း registration ကို စစ်ပါ။ |
| PC health ရ၊ ဖုန်းမရ | ဖုန်း IP၊ guest isolation၊ VPN၊ Windows Firewall TCP 8443၊ public CA နဲ့ server IP SAN ကို စစ်ပါ။ |
| HTTP 401 / WSS 401 | REST က resident token၊ WSS က POST အသစ်ပေးတဲ့ ticket ဖြစ်ရမယ်။ PC / ဖုန်းအချိန် ကိုက်ရမယ်။ |
| HTTP 403 / 503 | Unit နဲ့ resident mapping၊ app status၊ secret တူမတူနဲ့ DB ကို စစ်ပါ။ |
| Answer မနှိပ်မီ video မမြင် | ဒီ pilot က ကိုင်ပြီးမှ media ပြပါတယ်။ ကိုင်ပြီး မမြင်ရင် H.264 negotiation နဲ့ received frames ကို စစ်ပါ။ |
| အသံတစ်ဖက်သာ၊ picture မလာ | Mic permission၊ mute၊ speaker၊ UDP 16000–16031၊ LAN IP၊ ICE နဲ့ codec ကို စစ်ပါ။ SIP registration အောင်ရုံနဲ့ media ရကြောင်း မသိနိုင်ပါ။ |

## ၁၅။ HikCentral Professional နဲ့ HIK စက်များ တပ်ဆင်ခြင်း

**လမ်းကြောင်းနှစ်ခု သီးခြားရှိတယ်။** ဂိတ်ခေါ်ဆိုမှုက Bell → Asterisk → Monitor / Chrome / Flutter ဖြစ်တယ်။ Visitor QR က Sky Haven → HikCentral OpenAPI → ယာယီ Person + Card → Access Level → QR reader ဖြစ်တယ်။ တစ်ခုအောင်ပြီးရင် နောက်တစ်ခုပါ အောင်တယ်လို့ မယူဆပါနဲ့။

### ၁၅.၁ Central server တင်ရန်

1. ရှိပြီးသား `192.168.16.150` မှာ HikCentral Professional တက်နေရင် installer မပြန်တင်ပါနဲ့။ မူလ server version ကို **About** မှာ စစ်ပါ။ ဒီ project မှာ စမ်းခဲ့တဲ့ version က `V3.0.1.0` ဖြစ်တယ်။ Hardware firmware နဲ့ HikCentral version အလိုက် menu အမည် အနည်းငယ် ကွာနိုင်တယ်။
2. Server အသစ်အတွက် [HikCentral Professional 3.0.1 download](https://pro-av.hikvision.com/en/support/download/software/hikcentral-professional-v3-0-1/) မှာ server installer၊ client နဲ့ system requirements ကို စစ်ပါ။ တပ်ဆင်မယ့် Windows server၊ storage၊ license နဲ့ OpenAPI compatibility ကို ထုတ်ကုန် version နဲ့ တိုက်ပါ။ Existing Central ရှိပြီးသား network မှာ IP ထပ်မသုံးပါနဲ့။
3. Installer မှာ SYS ပါတဲ့ server installation ကို ရွေးပါ။ သတ်မှတ်ထားတဲ့ service account၊ data path နဲ့ ports ကို မှတ်ပါ။ Setup ပြီးတဲ့အခါ Service Manager မှာ SYS နဲ့ သုံးမယ့် services running ဖြစ်မဖြစ် စစ်ပါ။ Web Client ကို စဖွင့်ပြီး admin activation၊ license activation နဲ့ Access Control / Video Intercom / OpenAPI လုပ်ဆောင်ခွင့်တွေကို စစ်ပါ။
4. ယုံကြည်ရတဲ့ server console မှာ admin login လုပ်ပြီး timezone၊ NTP နဲ့ အချိန်ကို PC၊ door terminal၊ monitor တို့နဲ့ တူအောင်ထားပါ။ မြန်မာအချိန် UTC+06:30 သုံးပါတယ်။ Server certificate ပြင်ဖို့ အပိုင်း ၁၆ ကြည့်ပါ။
5. စမ်းသပ်အတွက် Control Client သုံးမယ်ဆိုရင် ကိုက်ညီတဲ့ client ကို operator PC မှာတင်ပြီး Central server လိပ်စာနဲ့ login လုပ်ပါ။ Central ယခင် call path စမ်းဖို့ အသုံးဝင်တယ်။ Asterisk သုံးနေစဉ် Bell ကို Call Center schedule ပြန်မသတ်မှတ်ပါနဲ့။

### ၁၅.၂ Device activate / add / verify

1. Authorized installer က စက်အသစ်ကို အတွင်းသုံး LAN မှာ ချိတ်ပြီး Hikvision ရဲ့ device setup UI သို့မဟုတ် SADP မှာ serial/model တိုက်ပါ။ Inactive စက်ကိုသာ activate လုပ်ပြီး unique admin password သတ်မှတ်ပါ။ အလုပ်လုပ်နေတဲ့စက်ကို reset မလုပ်ပါနဲ့။
2. IP၊ subnet mask၊ gateway၊ DNS၊ date/time ကို site plan နဲ့ ဖြည့်ပါ။ ဒီ site ရဲ့ စက်သုံးခုကို အောက်ပါအတိုင်း မှတ်ထားပါတယ်။

| Device | Model | IP | စစ်ရမယ့်နေရာ |
|---|---|---|---|
| Video door station | DS-KV6113-WPE1(C) | `192.168.16.53` | Gate camera၊ mic၊ speaker၊ Button 01 |
| Indoor station | DS-KH6320-WTE1 | `192.168.16.54` | Monitor၊ မူလ room 201 |
| Access terminal | DS-K1T673TDWX | `192.168.16.52` | Access Control device နဲ့ သက်ဆိုင်ရာ door/reader။ QR hardware / firmware support ကို reader မှာ တိုက်စစ်ပါ။ |

3. HikCentral Web Client → Device မှာ Video Intercom device category ကိုဖွင့်ပါ။ Add by IP/Domain နဲ့ Door Station ကို အရင်ထည့်ပါ။ Device IP၊ device မှာ သတ်မှတ်ထားတဲ့ management port၊ device administrator နဲ့ password ဖြည့်ပြီး မှန်ကန်တဲ့ Area ကိုရွေးပါ။ SIP 5062 ကို ဒီ management port နေရာ မထည့်ပါနဲ့။ Device Online၊ Live View ရမရ စစ်ပါ။
4. Indoor Station ကိုလည်း Add လုပ်ပါ။ လက်ရှိ location က `Community 1 → Building 1 → Unit 1`၊ floor `1`၊ room `201`၊ device index `0` ပါ။ Location ပြပုံ `1#1#1#1#201` ဖြစ်ပါတယ်။ အသစ်တပ်ရင် မိမိ building plan အတိုင်းသုံးပါ။ Already added ဆိုရင် duplicate ထပ်မဖန်တီးပါနဲ့။
5. Central → Call & Talk → Indoor Station → Monitor မှာ phone icon နဲ့ စမ်းခေါ်နိုင်တယ်။ ဒါက Central ကနေ Monitor ကိုခေါ်တဲ့ စစ်ချက်ပါ။ Final Bell route ကို အပိုင်း ၈ မှာ သီးခြားပြင်ပါ။
6. Device → Access Control Device မှာ access terminal ကို ထည့်ပြီး သက်ဆိုင်ရာ door ကို Area ထဲ ထည့်ပါ။ Online status၊ door name၊ reader capability၊ QR/card authentication mode နဲ့ device time စစ်ပါ။ QR ဖတ်နိုင်ကြောင်း အတည်မပြုရသေးရင် သတ်မှတ်ထားတဲ့ compatible reader နဲ့ စမ်းပါ။ Door station `.53` နဲ့ terminal `.52` သီးခြားပါ။
7. Central က device settings sync / apply လုပ်ဖို့ ပြလာရင် ပြောင်းမယ့် device နဲ့ parameter တွေကို အရင်စစ်ပါ။ Access Level ပြင်ဖို့ Video Intercom call schedule အားလုံး ပြန် apply မလုပ်ပါနဲ့။ Bell က Central ဘက်ပြန်ဝင်ရင် အပိုင်း ၈.၃ ကို စစ်ပါ။

## ၁၆။ Certificate အမျိုးအစား၊ HikCentral TLS ပြုပြင်နည်း

| ချိတ်ဆက်မှု | Certificate / Key | ထားရမယ့်နေရာ |
|---|---|---|
| Sky Haven Node → HikCentral HTTPS 443 | `hikcentral-ca.pem` public CA | Backend PC မှာ `NODE_EXTRA_CA_CERTS` |
| HikCentral Web Client HTTPS | `hikcentral-server-bundle.pem` မှာ server certificate၊ private key နဲ့ chain ပါနိုင်တယ် | Central server admin ထိန်းထားမယ်။ ဖုန်းနဲ့ မမျှဝေရ။ |
| Flutter → PC HTTPS/WSS 8443 | `sky-haven-lan-ca.pem` public CA | ဖုန်း app စမ်းသပ် build ထဲ |
| Mobile local server | `server.pem` နဲ့ `server.key` | `sky-haven-admin/.local/mobile-lan-tls/` သီးသန့် |
| WebRTC media | `dtls_auto_generate_cert=yes` | Asterisk က ဖန်တီးပေးတယ်။ ဖုန်း CA နဲ့ သီးခြားပါ။ |
| OpenAPI authentication | Partner App Key / Secret | Backend `.env` မှာပဲထားပါ။ Certificate နေရာ အစားထိုးမသုံးနိုင်ပါ။ |
| Visitor QR သိမ်းဆည်းမှု | 64 hex QR storage key | DB ထဲက QR image ကို encrypt/decrypt လုပ်ဖို့။ CA သို့မဟုတ် SIP password မဟုတ်ပါ။ |

### ၁၆.၁ လက်ရှိအတည်ပြုထားတဲ့ပြဿနာ

၂၀၂၆ ဒီဇင်ဘာ ၁၅ မှာ `npm run hikcentral:check` က **certificate is not trusted** နဲ့ ရပ်တယ်။ `192.168.16.150:443` မှာ တကယ်တင်ထားတဲ့ cert က self-signed `CN=127.0.0.1` ဖြစ်ပြီး `192.168.16.150` SAN မပါပါ။ ဖိုင်ထဲရှိ bundle ကတော့ `IP Address:192.168.16.150` ပါပြီး သိမ်းထားတဲ့ CA နဲ့ offline verify အောင်တယ်။ ဒီနှစ်ခု ကွဲနေပါတယ်။

| စစ်ထားတဲ့ဖိုင် | SHA-256 certificate fingerprint / UTC သက်တမ်းကုန်ချိန် |
|---|---|
| Server က လက်ရှိပေးနေတဲ့ certificate | `27:98:0A:7A:A0:8E:86:41:00:0D:90:8B:5E:7C:F3:3A:DF:76:1B:F1:61:38:71:F7:AC:66:38:FB:16:86:3D:2C` |
| သိမ်းထားတဲ့ .150 server certificate | `C0:6A:93:EF:2C:0D:2D:A6:C6:AA:C4:8C:26:71:F6:BE:58:E6:91:23:EA:88:09:9C:C1:24:ED:18:36:9C:A2:18` • 2027-12-13 07:32 UTC |
| Sky Haven HikCentral Pilot CA | `21:BF:0F:02:63:CE:20:5D:59:45:A2:65:86:09:75:42:0C:C6:C7:76:0B:C8:BE:CB:92:EB:C1:68:45:38:0D:97` • 2028-01-17 07:32 UTC |

Admin ရဲ့ `.env` က `D:\FutureHub\sky-haven-admin\.local\hikcentral\hikcentral-ca.pem` ကို ညွှန်းပါတယ်။ Backend က ဒီ public CA ကိုသာ သုံးပါတယ်။ ဖိုင်တွဲတစ်ခုတည်းမှာရှိတဲ့ `hikcentral-server-bundle.pem` ကို HikCentral မှာ certificate တင်ဖို့သာ သုံးပါ။ Private key ပါတဲ့ bundle ကို Git၊ Docker image နဲ့ app package ထဲ မထည့်ပါနဲ့။

### ၁၆.၂ ရှိပြီးသား CA နဲ့ bundle ကို စစ်ပြီး Central မှာ အသုံးချခြင်း

```powershell
$ssl = 'C:\Program Files\Git\usr\bin\openssl.exe'
$ca = node --env-file=.env -p "process.env.NODE_EXTRA_CA_CERTS"
$bundle = Join-Path (Split-Path $ca) 'hikcentral-server-bundle.pem'
Test-Path $ca
Test-Path $bundle
& $ssl x509 -in $ca -noout -subject -issuer -dates -fingerprint -sha256
& $ssl x509 -in $bundle -noout -subject -issuer -dates -ext subjectAltName -fingerprint -sha256
& $ssl verify -CAfile $ca -verify_ip 192.168.16.150 $bundle
```

1. Last line မှာ `OK` ရမယ်။ CA file နဲ့ server bundle ကို တခြား folder မှာ ခွဲထားရင် `$bundle` ကို လုံခြုံတဲ့ path အမှန်ပေးပါ။ `OK` က local ဖိုင်အတွက်ပဲ ဖြစ်တယ်။ Central က ဘယ် cert ပေးနေလဲ ထပ်စစ်ရမယ်။
2. Central server မှာ HTTPS ကို ကိုင်ထားတဲ့ service သို့မဟုတ် reverse proxy မှန်မမှန် စစ်ပါ။ လက်ရှိ config ကို backup ယူပြီး console ကနေ ပြန်ဝင်နိုင်မယ့်နည်းလမ်း ရှိကြောင်း စစ်ပါ။ **Maintenance window အတွင်းသာ Apply လုပ်ပါ။ SYS restart ဖြစ်ပြီး လက်ရှိ operator session တွေ ထွက်သွားနိုင်ပါတယ်။**
3. Web Client → System → Security → Transport Protocol ကိုရှာပါ။ Version အလိုက် label ကွဲနိုင်ပါတယ်။ **Transfer Protocol Between Platform and Browser** ကို HTTPS၊ Certificate Security Level ကို High ရွေးပြီး Upload Certificate မှာ အတည်ပြုထားတဲ့ **server bundle** တင်ပါ။ Upper-Level Certificate သီးခြားလိုရင် ထုတ်ပေးတဲ့ CA chain ကို ရွေးပါ။ Device service-component certificate နေရာ မတင်ပါနဲ့။ [Hikvision certificate လမ်းညွှန်](https://enpinfo.hikvision.com/hkwsen/unzip/20260306104221_20348_doc/HikCentral%20Professional%20V3.1.0%20Web%20Client_User%20Manual_V3.1.0_20260306.pdf#page=195) က V3.1 UI ကို ရည်ညွှန်းပါတယ်။
4. Save / Apply ပြီး services ပြန်တက်ချိန် စောင့်ပါ။ Web Client မှာ certificate details ကြည့်ပြီး .150 SAN နဲ့ လက်ရှိတင်ထားတဲ့ bundle ရဲ့ fingerprint ကိုက်ရမယ်။ Client login မလုပ်မီ certificate ကို စစ်ပါ။
5. Backend PC ကနေ အောက်က trusted TLS test ကို run ပါ။ `trusted true` နဲ့ IP SAN မှန်ရမယ်။ `NODE_EXTRA_CA_CERTS` ကို Node process မစမီ သတ်မှတ်ပြီး full admin app ကို ပြန်ဖွင့်ရမယ်။

```powershell
$env:NODE_EXTRA_CA_CERTS = $ca
node -e "const s=require('node:tls').connect({host:'192.168.16.150',port:443,ca:require('node:fs').readFileSync(process.env.NODE_EXTRA_CA_CERTS)},()=>{const c=s.getPeerCertificate();console.log('trusted',s.authorized,c.subjectaltname,c.fingerprint256,c.valid_to);s.end()});s.setTimeout(6000,()=>s.destroy());s.on('error',e=>{console.error(e.code);process.exitCode=1})"
npm run hikcentral:check
```

`DEPTH_ZERO_SELF_SIGNED_CERT` ဆိုရင် server က မူလ self-signed cert ပေးနေသေးနိုင်တယ်။ `ERR_TLS_CERT_ALTNAME_INVALID` ဆိုရင် SAN နဲ့ URL မကိုက်ဘူး။ `CERT_HAS_EXPIRED` ဆိုရင် certificate အသစ်လိုတယ်။ `NODE_TLS_REJECT_UNAUTHORIZED=0` သုံးပြီး ကျော်မသွားပါနဲ့။

### ၁၆.၃ စက်အသစ်မှာ HikCentral bundle မရှိသေးရင်

1. Organization ရဲ့ CA administrator ထံက Server Authentication certificate ရယူပါ။ `192.168.16.150` နဲ့ပဲ ဝင်မယ်ဆို `subjectAltName = IP:192.168.16.150` လိုတယ်။ DNS နဲ့ဝင်မယ်ဆို သုံးမယ့် DNS name ပါ ထည့်တောင်းပါ။
2. အောက်က CSR command ကို သတ်မှတ်ခွင့်ရှိသူက လုံခြုံတဲ့ **ဖိုင်အလွတ် folder** ထဲမှာပဲ run ပါ။ အသစ်ထုတ်ထားတဲ့ `central.csr` ကိုပဲ CA ထံပေးပါ။ `central.key` ကို လုံခြုံတဲ့ server ဘက်မှာသိမ်းထားပါ။

```powershell
$ssl = 'C:\Program Files\Git\usr\bin\openssl.exe'
if ((Test-Path central.key) -or (Test-Path central.csr)) { throw 'Use an empty protected folder' }
& $ssl req -new -newkey rsa:3072 -nodes -keyout central.key -out central.csr -subj '/CN=192.168.16.150' -addext 'subjectAltName=IP:192.168.16.150'
& $ssl req -in central.csr -verify -noout
```

3. CA ထံမှ `central.crt.pem`၊ `chain.pem` နဲ့ public trust anchor `hikcentral-ca.pem` ပြန်ရယူပါ။ CSR မှာပါရုံနဲ့ မပြီးသေးပါ။ ထုတ်ပေးတဲ့ certificate ထဲ SAN ပါကြောင်း ထပ်စစ်ပါ။ အောက်က command မှာ server cert နဲ့ private key ကနေ ထုတ်ထားတဲ့ **public key** နှစ်ခု တူရမယ်။
4. Central version က combined PEM တောင်းရင် server certificate၊ matching private key၊ chain အစဉ်လိုက် ပေါင်းပါ။ ဖိုင်က private key ပါလို့ email/chat မပို့ပါနဲ့။ အောက်က code က public key ကိုက်ပြီး chain verification အောင်မှသာ ရေးပါတယ်။

```powershell
$certPub = & $ssl x509 -in central.crt.pem -pubkey -noout
$keyPub = & $ssl pkey -in central.key -pubout
if (!$certPub -or !$keyPub -or (($certPub -join '') -cne ($keyPub -join ''))) { throw 'Key mismatch' }
& $ssl verify -CAfile hikcentral-ca.pem -untrusted chain.pem -verify_ip 192.168.16.150 central.crt.pem
if ($LASTEXITCODE) { throw 'Certificate validation failed' }
if (Test-Path hikcentral-server-bundle.pem) { throw 'Bundle already exists' }
Get-Content central.crt.pem,central.key,chain.pem | Set-Content hikcentral-server-bundle.pem -Encoding ascii
```

ရလာတဲ့ဖိုင်ကို ၁၆.၂ အတိုင်း Central မှာတင်ပါ။ IAM / PKI policy အရ private key ကို export မလုပ်ရရင် အဖွဲ့အစည်းရဲ့ certificate service ကို သုံးပါ။ CA အစားထိုးပြောင်းရင် backend public CA path ကိုပါ ညှိပါ။ **QR storage key ကို certificate နဲ့အတူ မပြောင်းပါနဲ့။**

## ၁၇။ HikCentral OpenAPI၊ Person Department နဲ့ Access Level

### ၁၇.၁ Reader ခွင့်ပြုချက်

1. Central → Person မှာ root အောက်က သီးခြား department တစ်ခုကို စစ်ပါ။ အသစ်ဆို `Sky Haven Visitors` လို အမည်ပေးပါ။ ရှိပြီးသား pilot မှာ `orgIndexCode=2` သုံးထားတယ်။ အသစ်မှာ ရရှိတဲ့ index ကို သုံးပါ။ Root department မရွေးပါနဲ့။
2. Access Control → Access Level ထဲမှာ Visitor အတွက် သတ်မှတ်ထားတဲ့ စမ်းသပ်တံခါးနဲ့ ဝင်ခွင့်အချိန်ကိုသာ ရွေးပါ။ Door/reader ကို Area အမှန်နဲ့ ချိတ်ထားရမယ်။ တခြားအထပ်နဲ့ restricted door တွေ မပါစေပါနဲ့။
3. **Assign by Department** မှာ အဲဒီ visitor department ကိုရွေး၊ Assign Access Level နှိပ်၊ ရည်ရွယ်တဲ့ access level ရွေးပြီး Assign လုပ်ပါ။ Reader ဆီ apply/sync ပြီး အောင်မြင်ကြောင်း status စစ်ပါ။ [Hikvision department access လမ်းညွှန်](https://enpinfo.hikvision.com/hkwsen/unzip/20230830144955_12918_doc/GUID-57E9AADA-958D-4607-9151-B0C8866EED88.html)
4. Central ရဲ့ Person QR configuration မှာ **Static** ရွေးပါ။ Project က `person/qrcodeconfig/get` ရဲ့ `type=0` ကို စစ်ပါတယ်။ အခြားဌာနက Dynamic QR သုံးနေတယ်ဆိုရင် platform-wide setting ပြောင်းမီ သက်ရောက်မှုကို စစ်ပါ။
5. Vehicle plate တွေလည်းချိတ်ရင် သီးခြား vehicle group ထားပါ။ လက်ရှိ env မှာ `1` သုံးထားတယ်။ အခြား Person နဲ့ ချိတ်ပြီးသား plate ကို အလိုအလျောက် ပြန်မသတ်မှတ်ပါနဲ့။ Visitor QR စစမ်းချိန် vehicle field အလွတ်ထားပြီး နောက်မှ ခွဲစမ်းပါ။

### ၁၇.၂ OpenAPI Gateway နဲ့ partner

1. HikCentral ရဲ့ version နဲ့ကိုက်တဲ့ OpenAPI Gateway component တပ်ဆင်ပြီး running ဖြစ်မဖြစ် စစ်ပါ။ System → Third-Party Integration → Open API / OpenAPI Gateway မှာ လိုအပ်တဲ့ integration ကို enable လုပ်ပါ။ Installed build အလိုက် menu ကွာရင် [HikCentral V3.0.1 Web Client manual](https://enpinfo.hikvision.com/hkwsen/unzip/20260306103729_84706_doc/index.html) မှာ OpenAPI Gateway ကို ရှာပါ။
2. Gateway စီမံခန့်ခွဲမှုမှာ Partner ကိုဖွင့်ပြီး existing FutureHub partner ကို စစ်ပါ။ အသစ်ဖန်တီးရင် Sky Haven အတွက် သီးသန့် partner သုံးပါ။ ခွင့်ပြုတဲ့ source IP စာရင်းသုံးရင် Central က တကယ်မြင်တဲ့ backend address ကိုသာ ထည့်ပါ။ Partner App Key နဲ့ App Secret ကို လုံခြုံစွာသိမ်းပါ။ Existing secret ကို test အတွက် မဖြစ်မနေ regenerate လုပ်စရာမလိုပါ။
3. OpenAPI user ရဲ့ Person၊ department၊ door၊ vehicle scope နဲ့ Authorized APIs ခွင့် နှစ်မျိုးစလုံး စစ်ပါ။ လက်ရှိ config က `admin` user ID ဖြစ်တယ်။ စနစ်အသစ်မှာ လိုအပ်သလောက်သာ ခွင့်ပေးထားတဲ့ user ID ကို သုံးပါ။ [Hikvision Gateway / Partner ဥပမာ](https://www.hikvision.com/content/dam/hikvision/products/S000000001/S000001367/S000001370/S000001369/OFR002010/M000019527/FAQ/UD34956B_HikCentral-Professional_Frequently-Asked-Questions_V2.4.510_20230913.pdf#page=103)
4. အောက်က paths တွေကို Authorized APIs မှာ သက်ဆိုင်တဲ့ feature အလိုက် ခွင့်ပေးပါ။ Backend က POST requests ကို `/artemis` prefix နဲ့ HMAC-SHA256 signature လုပ်ပို့ပါတယ်။ `ORIGIN` မှာ API path အပြည့်မထည့်ပါနဲ့။ Flutter ထဲမှာ partner key မထည့်ပါနဲ့။

```text
# OpenAPI check + department
/api/common/v1/version
/api/resource/v1/org/rootOrg
/api/resource/v1/org/orgIndexCode/orgInfo

# Person + card QR + revoke
/api/resource/v1/person/single/add
/api/resource/v1/person/single/update
/api/resource/v1/person/single/delete
/api/resource/v1/person/personId/personInfo
/api/resource/v1/person/personCode/personInfo
/api/resource/v1/person/qrcodeconfig/get
/api/resource/v1/person/staticqrcode/get

# Vehicle (optional)
/api/resource/v1/vehicle/single/add
/api/resource/v1/vehicle/advance/vehicleList
/api/resource/v1/vehicle/indexCode/vehicleInfo
/api/resource/v1/vehicle/single/update
/api/resource/v1/vehicle/single/delete

# Manual face upload only
/api/resource/v1/person/face/update
```

### ၁၇.၃ Sky Haven .env နဲ့ worker

အောက်က block က **ဒီ site ရဲ့ ဖိုင်ထဲက non-secret settings** ကို နမူနာယူထားတယ်။ Key၊ secret နဲ့ encryption key ကို တကယ့်သိမ်းထားတဲ့ တန်ဖိုးနေရာမှာ placeholder နဲ့ အစားမထိုးပါနဲ့။ စက်အသစ်မှာ ပထမဆုံး စမ်းဖို့ `INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ENABLED=false` ထားပြီး OpenAPI check အောင်မှ true ပြောင်းပါ။

```dotenv
NODE_EXTRA_CA_CERTS="D:/FutureHub/sky-haven-admin/.local/hikcentral/hikcentral-ca.pem"
INTEGRATION_HIKCENTRAL_ORIGIN=https://192.168.16.150
INTEGRATION_HIKCENTRAL_APP_KEY=<partner-app-key>
INTEGRATION_HIKCENTRAL_APP_SECRET=<partner-app-secret>
INTEGRATION_HIKCENTRAL_USER_ID=admin
INTEGRATION_HIKCENTRAL_PERSON_ENABLED=true
INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ENABLED=true
INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ORG_ID=2
INTEGRATION_HIKCENTRAL_VISITOR_VEHICLE_GROUP_ID=1
INTEGRATION_HIKCENTRAL_VISITOR_ENABLED=false
INTEGRATION_HIKCENTRAL_ACCESS_LEVEL_ID=3
INTEGRATION_HIKCENTRAL_ACCESS_LEVEL_NAME=Visitor
INTEGRATION_HIKCENTRAL_VISITOR_GROUP=Visitors
INTEGRATION_HIKCENTRAL_QR_STORAGE_KEY=<keep-existing-64-hex-key>
INTEGRATION_HIKCENTRAL_PILOT_UNIT_ID=
```

| Setting | အဓိပ္ပာယ် |
|---|---|
| `PERSON_ENABLED` | Admin / Super Admin ရဲ့ HikCentral Persons စီမံစာမျက်နှာ |
| `VISITOR_PERSON_ENABLED` | Visitor အသစ်အတွက် ယာယီ Person၊ card နဲ့ Static QR ဆောက်တဲ့ worker |
| `VISITOR_PERSON_ORG_ID=2` | Temporary Person ထည့်မယ့် department ရဲ့ `orgIndexCode` |
| `VISITOR_VEHICLE_GROUP_ID=1` | Vehicle group index။ ကား sync မသုံးရင် အသစ်တပ်ချိန် အလွတ်ထားနိုင် |
| `VISITOR_ENABLED=false` | Legacy reservation worker ပိတ်ထားတယ်။ မူလ reservation cleanup ကျန်ရင် သက်ဆိုင်ရာ worker ဆက်လည်ဖို့ စီမံပါ။ |
| `ACCESS_LEVEL_ID=3` | Legacy Visitor module ရဲ့ ID။ Person department ID နေရာ မထည့်ပါနဲ့။ |
| `INTEGRATION_HIKCENTRAL_PILOT_UNIT_ID` | လက်ရှိ အလွတ်ဖြစ်လို့ အကျုံးဝင်တဲ့ unit အားလုံးအတွက် QR လုပ်နိုင်တယ်။ A-1001 အတွက်ပဲ စမ်းချင်ရင် `cmx2rmyea005wvqjkc6igdbkt` သတ်မှတ်ပြီး app ပြန်ဖွင့်ပါ။ |
| `INTERCOM_PILOT_UNIT_ID` / `INTERCOM_PILOT_RESIDENT_ID` | အပိုင်း ၅ မှာ သတ်မှတ်ထားတဲ့ ဖုန်း call ခွင့်။ Visitor QR scope ကို မကန့်သတ်ပေးပါ။ |

`INTERCOM_STATION_ORIGIN`၊ `INTERCOM_STATION_USERNAME`၊ `INTERCOM_STATION_PASSWORD` တွေက `.53` ရဲ့ မူလ station status စစ်ဖို့ optional ပါ။ Asterisk SIP password သို့မဟုတ် Central partner secret ကို အဲဒီမှာ မသုံးပါနဲ့။ `INTERCOM_3CX_*` တွေ မလိုပါ။

**QR storage key** ကို သီးသန့် backup ယူပါ။ အသစ်စက်နဲ့ အလွတ် DB တည်ဆောက်ချိန်မှသာ `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` နဲ့ ၆၄ လုံးထုတ်ပြီး သတ်မှတ်ပါ။ Database ဟောင်းကို restore လုပ်ရင် မူလ key မရှိဘဲ QR ပုံအဟောင်းတွေ ဖတ်လို့မရနိုင်ပါ။

### ၁၇.၄ OpenAPI စစ်ခြင်း၊ admin app တက်ခြင်း

```powershell
Set-Location 'D:\FutureHub\sky-haven-admin'
$env:NODE_EXTRA_CA_CERTS = node --env-file=.env -p "require('dotenv').parse(require('fs').readFileSync('.env')).NODE_EXTRA_CA_CERTS"
Test-Path -LiteralPath $env:NODE_EXTRA_CA_CERTS
npm run hikcentral:check
```

**အောင်မြင်ရင်** `HikCentral OpenAPI reachable`၊ `Person static QR mode confirmed.` နဲ့ `Configured Person department confirmed.` တို့ ပေါ်မယ်။ ဒီ command က Visitor တစ်ယောက်မှ အသစ်မထည့်ပါ။ Door assignment နဲ့ reader လက်တွေ့စမ်းဖို့ ကျန်သေးတယ်။ `--legacy-visitor` က reservation စနစ်ဟောင်း စစ်တဲ့အခါပဲ သုံးပါ။

1. အပိုင်း ၄ ရဲ့ project DB target ကို terminal တူတူမှာ စစ်ပြီး `npx prisma migrate status` run ပါ။ Visitor Person၊ Vehicle၊ Inviting Resident နဲ့ Queue UTC migrations မတင်ရသေးရင် database backup အရင်ယူပြီး `npm run db:migrate`၊ `npx prisma generate` လုပ်ပါ။
2. `NODE_EXTRA_CA_CERTS` ကို app မစခင် PowerShell environment မှာ သတ်မှတ်ပါ။ `INTEGRATION_HIKCENTRAL_VISITOR_PERSON_ENABLED=true` ထားပြီး Next.js server ကို တစ်ကြိမ်ပဲ ဖွင့်ပါ။ လည်နေပြီးသား instance ရဲ့ operator နဲ့ ညှိပြီး restart လုပ်ပါ။
3. `npm run dev -- -H 127.0.0.1` နဲ့ PC ပေါ်မှာ ဖွင့်ပါ။ `src/instrumentation.ts` က `startVisitorDoorWorker` ကို စတင်ပေးတယ်။ စဖွင့်ချိန် တစ်ခါနဲ့ နောက်ပိုင်း ၅ စက္ကန့်ခြား queue စစ်တယ်။ Backend နားထားရင် အသစ်ထုတ်ခြင်းနဲ့ revoke လုပ်ခြင်း နောက်ကျနိုင်တယ်။
4. `npm run test:hikcentral` က project ရဲ့ automated test ဖြစ်ပြီး Central လက်တွေ့ချိတ်မချိတ်အတွက် `npm run hikcentral:check` ကို သီးခြား run ရမယ်။

## ၁၈။ Visitor QR အသစ်ထုတ်ခြင်း၊ ဖုန်းနဲ့ reader စမ်းသပ်ခြင်း

### ၁၈.၁ Admin ကနေ စမ်းရန်

1. Central certificate နဲ့ OpenAPI စစ်ချက်အောင်ပြီးမှ အခွင့်ရှိတဲ့ test operator က `http://localhost:3000/dashboard/visitors/registration` ကို ဝင်ပါ။
2. **Create Visitor / ဧည့်သည်ထည့်ရန်** ကိုနှိပ်ပါ။ Test visitor အမည်၊ လက်ခံမယ့် host unit `A-1001`၊ visit type၊ ခွင့်ပြုထားတဲ့ အချိန်တိုကို ရွေးပါ။ ဥပမာ စမ်းမယ့်အချိန်ကနေ ၁၀ မိနစ်အထိ ထားပါ။ Pass `Active` ဖြစ်ပြီး `validTo > validFrom` ဖြစ်ရမယ်။ ဥပမာမှာ phone နဲ့ vehicle အလွတ်ထားနိုင်ပါတယ်။
3. Save ပြီး pass code နဲ့ time ကို မှတ်ပါ။ **View QR code / QR ကုဒ်ကြည့်ရန်** ကိုနှိပ်ပါ။ `pending` ကနေ `ready` ဖြစ်ဖို့ worker လည်ချိန် စောင့်ပြီး refresh လုပ်ပါ။ တစ်ခါမပေါ်တာနဲ့ pass ထပ်ထုတ်မထားပါနဲ့။
4. Central → Person → သတ်မှတ်ထားတဲ့ Visitors department ထဲမှာ `SHV…` person၊ card၊ valid time၊ access level မှန်မမှန် စစ်ပါ။ ဥပမာ `A-1001` ရဲ့ room ဂဏန်းက `1001` ဖြစ်ပြီး Floor ကို host unit မှာ ချိတ်ထားတဲ့ `floor.level` ကယူတယ်။ Floor 1–999၊ room 1–9999 အတွင်းဖြစ်ဖို့ စစ်ပါ။
5. Operator နဲ့အတူ ခွင့်ပြုထားတဲ့ reader မှာ အချိန်အတွင်း တစ်ကြိမ် scan ပါ။ လက်ခံတဲ့စက်၊ အချိန်၊ event result နဲ့ အမှန်တကယ် ဝင်ခွင့်ရမရ စစ်ပါ။ QR ပုံမြင်ရတာတစ်ခုတည်းနဲ့ reader ချိတ်ပြီးကြောင်း မသတ်မှတ်ပါနဲ့။
6. မတူတဲ့ test pass တစ်ခုနဲ့ Cancel လုပ်ခြင်း၊ နောက်တစ်ခုနဲ့ expiry ပြီးချိန် စစ်ပါ။ Reader ဆီ removal sync ရောက်မှ ထပ်စမ်းပြီး ခွင့်မရတော့ကြောင်း အတည်ပြုပါ။ ပြီးရင် test pass သတ်မှတ်ချက်တွေ ရှင်းလင်းပြီး ယာယီ Person မကျန်ကြောင်း စစ်ပါ။

**Single Entry သတိပြုရန်** Static QR က scan တစ်ခါနဲ့ အလိုအလျောက် ပျက်သွားမယ်လို့ မယူဆပါနဲ့။ Single Entry ကို staff check-in လုပ်တဲ့အခါ၊ checkout၊ cancel၊ delete နဲ့ expiry တို့မှာ revocation ကို queue ထည့်တယ်။ Reader မှာ ဖယ်ရှားမှုသက်ရောက်တဲ့အထိ ထပ်သုံးနိုင်ခြေရှိတယ်။ Central ဆက်သွယ်မှု ပျက်နေချိန် အရေးကြီးတဲ့ revoke ကို Central operator က တိုက်ရိုက်လုပ်ပြီး reader result အတည်ပြုပါ။

### ၁၈.၂ Mobile invite API

**ဒီ endpoint တွေဟာ full Sky Haven Admin API မှာ ရှိပါတယ်။** လက်ရှိ `:8443` ကို intercom အတွက်ပဲ သတ်မှတ်ထားလို့ `/api/mobile/invites` ခေါ်ရင် 404 ပြန်မယ်။ PC တစ်ခုတည်းမှာ full API ကို `http://127.0.0.1:3000` နဲ့ စမ်းနိုင်တယ်။ ဖုန်းအစစ်မှာ full admin API ကို ရောက်နိုင်တဲ့ trusted HTTPS base URL သီးခြားလိုတယ်။ Local intercom script မှာ invite routes မထည့်ထားသေးပါ။ Production login token ကို plaintext Wi-Fi မှ မပို့ပါနဲ့။

| Method | Path | လုပ်ဆောင်ချက် |
|---|---|---|
| POST | `/api/mobile/login` | Phone နဲ့ app password ပို့ပြီး resident token ယူ |
| GET | `/api/mobile/me` | Unit ချိတ်ထားကြောင်းစစ် |
| POST | `/api/mobile/invites` | Invite အသစ်၊ အောင်ရင် HTTP 201 |
| GET | `/api/mobile/invites` | Response list မှာ invite `id` နဲ့ပြန်ရှာ |
| GET | `/api/mobile/invites/{id}/qr` | Bearer token နဲ့ QR ပုံယူ |
| PATCH | `/api/mobile/invites/{id}` | ကိုယ်တိုင်ဖန်တီးထားတဲ့ active invite ပြင် |
| DELETE | `/api/mobile/invites/{id}` | Cancel လုပ်ပြီး revoke အခြေအနေစစ် |

Login ပြီး request တိုင်းမှာ `Authorization: Bearer <resident-token>` ထည့်ပါ။ JSON body ပို့ရင် `Content-Type: application/json` ထည့်ပါ။ အောက်က placeholder ကို လက်တွေ့စမ်းမယ့် ရက်စွဲအချိန်နဲ့ ပြောင်းပါ။ Myanmar offset `+06:30` သုံးပါ။

```json
{
  "visitType": "Guest",
  "name": "Pilot Visitor",
  "validFrom": "<YYYY-MM-DD>T<HH:MM>:00+06:30",
  "validTo": "<YYYY-MM-DD>T<HH:MM>:00+06:30"
}
```

- `doorQr.status = pending` ဆိုရင် QR screen ဖွင့်ထားစဉ် ၅ စက္ကန့်ခြား invite list ပြန်ကြည့်ပါ။
- `ready` ဆိုရင် `doorQr.path` နဲ့ ပေးတဲ့ relative path ကို full API origin မှာ ခေါ်ပါ။ Response PNG/JPEG bytes ကို memory ထဲကနေပြပါ။ Cancel၊ expiry၊ screen close တို့မှာ polling ရပ်၊ ပုံရှင်းပါ။
- `unavailable` သို့မဟုတ် field မပါရင် status နဲ့ staff lookup pass code ကိုပဲ ပြပါ။ `VP-...` နံပါတ်ကို ကိုယ့်ဘာသာ QR ပြန် encode လုပ်ပြီး door reader မှာ မသုံးပါနဲ့။
- `HikCentral Persons` button က manual person operation အတွက်ဖြစ်တယ်။ Visitor pass တိုင်းမှာ နောက်ထပ် person ကို လက်နဲ့ ထပ်ဆောက်စရာ မလိုပါ။ Face upload error 12 ကြုံရင် Central Web Client နဲ့ စစ်ပါ။ Static QR အောင်ဖို့ face upload လုပ်စရာ မလိုပါ။

### ၁၈.၃ Queue နဲ့ ပြဿနာစစ်ရန်

pgAdmin မှာ `skyhaven` database ကိုရွေးပြီး QR ပုံ၊ card number နဲ့ ကိုယ်ရေးအချက်အလက် မဖော်ပြတဲ့ count စစ်ချက်ကို သုံးပါ။

```sql
SELECT status, COUNT(*) AS total, MIN("nextAttemptAt") AS next_attempt
FROM public."VisitorDoorCredential"
GROUP BY status ORDER BY status;
```

| ပြဿနာ | ဆက်စစ်ရန် |
|---|---|
| `pending` ကြာ | Full admin process / worker၊ CA trust၊ OpenAPI check၊ next attempt နဲ့ Central online ဖြစ်မဖြစ် |
| `Review` / timeout | Auto-created person code ကို Central မှာ အရင်ရှာပြီး ကြားထဲမှာ create အောင်ပြီးသားလား စစ်ပါ။ Duplicate pass မထုတ်ပါနဲ့။ |
| `doorQr` မပါ | Host unit၊ Active status၊ visit time၊ QR pilot unit filter နဲ့ worker flag စစ်ပါ။ Integration မဖွင့်မီ pass ဟောင်းကိုသာ ကြည့်နေတာလား စစ်ပါ။ |
| QR ပေါ်ပေမဲ့ reader ငြင်း | Person department၊ assigned access level၊ door/time၊ reader sync၊ QR capability နဲ့ authentication mode စစ်ပါ။ |
| Person ရပြီး Vehicle မရ | Vehicle group index၊ plate ထပ်တူ၊ API ခွင့်နဲ့ validity ကို စစ်ပါ။ |
| OpenAPI rejected | Partner authorize စာရင်း၊ user scope၊ Key/Secret၊ PC/Central clock၊ `/artemis` path နဲ့ HTTP response code စစ်ပါ။ |
| `Gate QR setup is incomplete` | QR storage key ၆၄ hex၊ origin၊ org ID၊ worker flags၊ required env စစ်ပါ။ |
| Cancel ပြီး reader လက်ခံနေသေး | Person/vehicle revoke queue၊ Central record နဲ့ reader sync ကို အမြန်စစ်ပါ။ လိုရင် operator က ယာယီခွင့်ကို တိုက်ရိုက်ဖယ်ပါ။ |

## ၁၉။ Backup၊ ပြန်လှည့်နည်းနဲ့ ပေးပို့ရမယ့်ဖိုင်များ

**Backup** — PostgreSQL backup၊ QR storage key၊ admin env၊ PBX secret လေးဖိုင်၊ TLS ဖိုင်နဲ့ မူလ Hikvision settings ကို လုံခြုံတဲ့နေရာမှာ သီးခြားထိန်းပါ။ Sky Haven JSON backup တစ်ခုတည်းမှာ QR credential queue မပါပါ။ Backup restore ပြီးတိုင်း Central မှာ ကျန်ရှိတဲ့ Person/vehicle နဲ့ DB queue ကို တိုက်စစ်ပြီးမှ worker ပြန်ဖွင့်ပါ။

```powershell
$pg = 'C:\Program Files\PostgreSQL\18'
$backup = ".local/skyhaven-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
& "$pg\bin\pg_dump.exe" -h 127.0.0.1 -p 55432 -U postgres -W -F c -f $backup skyhaven
if ($LASTEXITCODE -eq 0) { & "$pg\bin\pg_restore.exe" -l $backup | Select-Object -First 12 }
```

Backup ထဲမှာ resident data ပါလို့ encrypted storage မှာထားပါ။ List ကြည့်လို့ရတာက restore စမ်းသပ်မှု မပြီးသေးပါ။ သီးခြား test database မှာ restore ပြန်စမ်းပါ။

**ပြန်လှည့်ရန်**

- Mobile ကိုသာ ဖြုတ်ချင်လျှင် 8443 pilot ကို ရပ်ပြီး active call လွတ်ချိန်မှာ အပိုင်း ၇ ရဲ့ Compose command မှ `-f deploy/asterisk-pilot/compose.mobile.yaml` ကိုသာ ဖြုတ်ပြီး run ပါ။ 6200 နဲ့ 6300 ပြန်မြည်မမြည် စစ်ပါ။ ဖုန်းပျောက်ခြင်း သို့မဟုတ် resident ပြောင်းခြင်းဖြစ်ရင် existing registration ကိုပိတ်ပြီး 6400 secret ကို နှစ်ဖက်လုံး rotate လုပ်ပါ။
- HikCentral ကို ပြန်ခေါ်စေချင်လျှင် ယခင်သိမ်းထားတဲ့ Room mapping၊ Button schedule နဲ့ Central Call Center assignment ကို ပြန်ထားပြီး Control Client လက်ခံမခံ အရင်စမ်းပါ။ အလုပ်လုပ်တဲ့ route ကို အတည်မပြုမီ PBX မပိတ်ပါနဲ့။
- Visitor QR ထုတ်တာ ရပ်မယ်ဆိုရင် active visitor credential တွေကို စာရင်းစစ်ပါ။ ထုတ်ပေးပြီးသား Person/vehicle ဖယ်ရှားမှု အပြီးသတ်မတိုင်မီ worker မပိတ်ပါနဲ့။
- Central certificate ပြောင်းပြီး ပြန်မဝင်နိုင်ရင် server console ကနေ ကြိုတင်သိမ်းထားတဲ့ အရင် protocol / certificate ကို ပြန်သုံးပြီး လက်ရှိချိတ်ဆက်မှု ပြန်စစ်ပါ။

**လက်ခံစစ်ဆေးစာရင်း**

- [ ] DB အမှန်၊ app login နဲ့ host unit မှန်တယ်။
- [ ] Bell၊ Monitor၊ browser၊ phone လေးခု contacts ထဲမှာ တစ်ပြိုင်တည်းရှိတယ်။
- [ ] သုံးဖက်လုံး အလှည့်ကျကိုင်ပြီး video နဲ့ အသံနှစ်ဖက် အတည်ပြုပြီးပြီ။
- [ ] Central .150 TLS trusted ဖြစ်ပြီး `npm run hikcentral:check` စစ်ချက် သုံးခုစလုံး အောင်တယ်။
- [ ] Visitor QR အသစ်၊ entry၊ expiry၊ cancel နဲ့ revoke ကို reader အစစ်မှာ စမ်းပြီးပြီ။
- [ ] Restart ပြီးနောက် အပေါ်က အဓိကစစ်ချက်တွေ ပြန်အောင်တယ်။
- [ ] Developer ကို public CA နဲ့ client handoff သာပို့ထားတယ်။ Private key၊ .env၊ DB backup နဲ့ QR image မပါပါ။

**ဆက်ဖတ်ရန်** — တပ်ဆင်သူအတွက် `docs/ASTERISK_MOBILE_SETUP.md` နဲ့ `docs/hikcentral.md`၊ Flutter developer အတွက် `docs/FLUTTER_INTERCOM_HANDOFF.md` နဲ့ `docs/mobile-visitor-api.md` တို့ကိုပါ တွဲဖတ်ပါ။ Source code မှာ PBX ကို `deploy/asterisk-pilot/start-pilot.py`၊ mobile gateway ကို `scripts/intercom-lan.ts`၊ QR worker ကို `src/lib/server/hikcentral/visitor-door.ts` နဲ့ OpenAPI ကို `src/lib/server/hikcentral/openapi.ts` မှာ ကြည့်နိုင်တယ်။
