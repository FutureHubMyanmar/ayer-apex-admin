# Docker ဖြင့် Next.js Project ကို Windows တွင် Host လုပ်ခြင်း — Install Guide

ဒီ guide က `sky-heaven-admin` (Next.js + Prisma) project ကို **Windows** ကွန်ပျူတာပေါ်တွင် Docker ဖြင့် host လုပ်နည်းကို အဆင့်ဆင့် ရှင်းပြထားပါသည်။ Project ရဲ့ `docker-compose.yml` နှင့် `Dockerfile` အပေါ် အခြေခံ၍ ရေးထားပါသည်။

---

## အဆင့် ၁ — Docker Desktop for Windows Install

1. https://www.docker.com/products/docker-desktop/ မှ **Docker Desktop for Windows** ကို download လုပ်ပါ။
2. Installer ကို run ပြီး **"Use WSL 2 instead of Hyper-V"** ကို ✅ ရွေးပါ (recommended)။
3. Install ပြီးရင် ကွန်ပျူတာ restart လုပ်ပါ။
4. Docker Desktop ကို ဖွင့်ပြီး အောက်ဘယ်ထောင့်ရှိ 🐳 icon အစိမ်းရောင် (Running) ဖြစ်နေတာ စစ်ပါ။
5. PowerShell ဖွင့်ပြီး version စစ်ဆေးပါ —

   ```powershell
   docker --version
   docker compose version
   ```

> WSL 2 မရှိသေးရင် PowerShell (Administrator) တွင် `wsl --install` ရိုက်ပြီး restart လုပ်ပါ။

---

## အဆင့် ၂ — `.env` File ပြင်ဆင်ခြင်း (မဖြစ်မနေ လိုအပ်)

`docker-compose.yml` နှင့် `Dockerfile` နှစ်ခုစလုံးက `.env` file ကို သုံးသည်။ မရှိရင် build/run မအောင်မြင်ပါ။

Project root (`c:\OpenSourceProjects\sky-heaven-admin`) တွင် `.env` ရှိမရှိ စစ်ပါ —

```powershell
Test-Path .env
```

`False` ဆိုရင် `.env` file ဆောက်ပြီး လိုအပ်သော တန်ဖိုးများ (ဥပမာ) ဖြည့်ပါ —

```env
DATABASE_URL=postgresql://user:password@fh_db_host:5432/dbname
NEXTAUTH_SECRET=your-secret-here
NEXTAUTH_URL=http://localhost:3001
```

> ⚠️ ဒီ project က **PostgreSQL** သုံးထားသည် (`prisma/schema.prisma` တွင် `provider = "postgresql"`)။ MySQL မဟုတ်ပါ။ Default port သည် **5432** ဖြစ်သည်။
>
> Prisma သုံးထားသဖြင့် `DATABASE_URL` သည် database container ၏ **network host name** ကို ညွှန်ရမည် (`localhost` မဟုတ်ပါ — အဆင့် ၃ ကို ကြည့်ပါ)။

---

## အဆင့် ၃ — Shared Network ဆောက်ခြင်း (အရေးကြီးဆုံး)

`docker-compose.yml` တွင် external network ကို ချိတ်ထားသည် —

```yaml
networks:
  shared_net:
    name: fh_sh_shared_network
    external: true
```

`external: true` ဆိုသည်မှာ ဤ network ကို **ကြိုတင်ဆောက်ထားရမည်** ဟု အဓိပ္ပာယ်ရသည်။ မဆောက်ထားရင် error တက်ပါမည်။

Network ရှိမရှိ စစ်ပါ —

```powershell
docker network ls | Select-String fh_sh_shared_network
```

မရှိရင် ဆောက်ပါ —

```powershell
docker network create fh_sh_shared_network
```

> Database ကို သီးခြား container ဖြင့် run ထားရင် အဲ့ database container ကိုပါ `fh_sh_shared_network` ထဲသို့ ချိတ်ထားရမည်။ ဒါမှ Next.js app က database ကို ချိတ်နိုင်မည်။

---

## အဆင့် ၄ — Production အတွက် `docker-compose.yml` ကို ပြင်ခြင်း (အကြံပြုချက်)

Production အတွက် အောက်ပါ volume ၃ ကြောင်းကို **ဖျက်သင့်**သည်။ မဖျက်ရင် local code က container ထဲ overwrite ဖြစ်ပြီး production build ကို ဖုံးသွားနိုင်သည် —

```yaml
    volumes:
      - ./public:/app/public:z
      # ↓ Production တွင် ဒီ ၃ ကြောင်းကို ဖျက်ပါ (development အတွက်သာ)
      - .:/app:z
      - /app/.next
      - /app/node_modules
```

> `:z` flag သည် Linux/CentOS SELinux အတွက်ဖြစ်ပြီး Windows Docker Desktop တွင် ပြဿနာမတက်ပါ — ဒီအတိုင်း ထားနိုင်သည်။

---

## အဆင့် ၅ — Build လုပ်ပြီး Run ခြင်း

Project folder ထဲမှ PowerShell တွင် —

```powershell
# image ကို build (ပထမအကြိမ် ~၅–၁၀ မိနစ်ကြာနိုင်)
docker compose build

# container ကို background တွင် run
docker compose up -d
```

Container run နေမနေ စစ်ပါ —

```powershell
docker compose ps
```

Startup log (Prisma migrate + Next.js start) ကြည့်ပါ —

```powershell
docker compose logs -f nextjs-app
```

`started server on ... :3000` မြင်ရရင် အောင်မြင်ပါပြီ။

---

## အဆင့် ၆ — Browser ဖြင့် ဖွင့်ကြည့်ခြင်း

`docker-compose.yml` တွင် `"3001:3000"` ဟု map ထားသဖြင့် browser တွင် —

```
http://localhost:3001
```

ကို ဖွင့်ကြည့်ပါ။

---

## အသုံးဝင်သော Command များ

```powershell
docker compose stop            # ရပ်ရန်
docker compose start           # ပြန်စတင်ရန်
docker compose down            # container ဖျက်ရန် (network external မို့ မဖျက်ပါ)
docker compose up -d --build   # code ပြင်ပြီးရင် ပြန် build + run
docker compose logs -f nextjs-app   # log ကြည့်ရန်
```

---

## အကျဉ်းချုပ် Checklist

| အဆင့် | လုပ်ဆောင်ရန် |
|------|-------------|
| ☐ ၁ | Docker Desktop + WSL 2 install |
| ☐ ၂ | `.env` file ရှိစေရန် (`DATABASE_URL` စသည်) |
| ☐ ၃ | `docker network create fh_sh_shared_network` |
| ☐ ၄ | Production ဆို volume ၃ ကြောင်း ဖျက် |
| ☐ ၅ | `docker compose build` → `docker compose up -d` |
| ☐ ၆ | `http://localhost:3001` ဖွင့် |

---

## အများဆုံး တွေ့ရသော Error များ

| Error | ဖြေရှင်းနည်း |
|-------|-------------|
| `network fh_sh_shared_network not found` | အဆင့် ၃ — network ကို ဆောက်ပါ |
| `.env: no such file` / env variable missing | အဆင့် ၂ — `.env` file ဆောက်ပါ |
| Database connection refused | `DATABASE_URL` host မှားနေ / db container ကို shared network မချိတ်ရသေး |
| Port 3001 already in use | တခြား app က port သုံးနေ — compose file တွင် port ပြောင်းပါ |

---

*ဤ guide ကို `sky-heaven-admin` project ၏ Docker config အပေါ် အခြေခံ၍ ရေးသားထားပါသည်။*
