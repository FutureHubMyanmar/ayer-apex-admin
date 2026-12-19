# Flutter Mobile • Door Control 503 စစ်ဆေးပြီး ပြင်ရန်

ဒီဖိုင်ကို လက်ရှိ Open / Close ခလုတ်တွေပါတဲ့ Flutter project ဖွင့်ထားသော စက်မှာ Codex ကိုပေးပါ။

> Flutter project ထဲမှာ Door Control ခလုတ်ကနေ HTTP request ပို့တဲ့အထိ လိုက်စစ်ပါ။ အောက်က API contract နဲ့ မကိုက်တဲ့အပိုင်းကို ပြင်ပါ။ 503 ရတဲ့အကြောင်းရင်း ခွဲနိုင်ဖို့ debug logging နဲ့ mock tests ထည့်ပါ။ Intercom, notification နဲ့ တခြား API တွေကို မပြောင်းပါနဲ့။ တံခါးအစစ်ကို command မပို့ပါနဲ့။ Server restart မလုပ်ပါနဲ့။ ပြင်ထားတဲ့ဖိုင်၊ စမ်းသပ်ချက်နဲ့ server ဘက်မှာ ကျန်တဲ့အချက်တွေကို ပြန်ပြပါ။

## ၁။ လက်ရှိသိထားသမျှ

- Android မှာ Open / Close နှိပ်ချိန် HTTP 503 ပြတယ်လို့ အသုံးပြုသူက ပြောထားပါတယ်။ ပေးထားတဲ့ log မှာ `GatePilot GET HTTP 200`, `GatePilot POST HTTP 200`, `Intercom status: Ready` တွေပဲ အတည်ပြုနိုင်ပါတယ်။ Door URL နဲ့ 503 response body မပါသေးပါ။ Intercom အောင်မြင်တာနဲ့ Door Control အောင်မြင်ကြောင်း မဆုံးဖြတ်ပါနဲ့။
- 2026-12-19 စစ်ဆေးချိန်မှာ port 8443 process က 15:45 မှာ စတင်ခဲ့ပြီး backend unit permission ပြင်ချိန် 16:09၊ admin build ပြီးချိန် 16:16 ဖြစ်ပါတယ်။ 8443 မှာ code အဟောင်း run နေနိုင်ပါတယ်။ ဒါကို 503 ရဲ့ အကြောင်းရင်းအတိအကျလို့ မယူဆပါနဲ့။
- လက်ရှိ project မှာ `GatePilot`, `access-control/door`, `8443`, `doorControl`, `DioException` နဲ့ UI ခလုတ်စာသားကို ရှာပါ။ Tap handler → service → interceptor → final URI အထိ စစ်ပါ။ Door feature မပါတဲ့ checkout ဖြစ်ရင် မှန်တဲ့ branch ကို အရင်ရှာပါ။

## ၂။ Mobile request

| အချက် | သတ်မှတ်ချက် |
| --- | --- |
| Method / URL | `POST https://192.168.16.145:8443/api/mobile/access-control/door` |
| Authorization | `Bearer <resident-token>` ကို header မှာ တစ်ကြိမ်ပဲ ထည့်ပါ။ |
| Content-Type | `application/json` |
| Open body | `{"action":"open"}` |
| Close body | `{"action":"close"}` |
| အောင်မြင်မှု | HTTP 200၊ `accepted == true` နဲ့ ပြန်လာတဲ့ `action` က ပို့ထားတာနဲ့ တူရပါမယ်။ |

- ဒီလိပ်စာက A-1001 pilot အတွက်ပါ။ Trusted HTTPS pilot client နဲ့ သတ်မှတ်ထားတဲ့ CA ကိုသုံးပါ။ Certificate validation မပိတ်ပါနဲ့။ HTTP 3000 ကို fallback မလုပ်ပါနဲ့။ Main API base URL ကို မပြောင်းပါနဲ့။ `/api/mobile` နှစ်ခါမပါစေပါနဲ့။
- အဲဒီ HTTPS origin ရဲ့ `POST /api/mobile/login` မှ ရတဲ့ လက်ရှိ resident token ကို သုံးပါ။ SIP ticket၊ admin token၊ resident ID၊ unit ID၊ door code နဲ့ HikCentral credentials မပို့ပါနဲ့။
- Backend အသစ်က request တိုင်းမှာ လက်ရှိ Active resident ရဲ့ unit ကို စစ်ပါတယ်။ A-1001 မှာ Active mobile account နှစ်ယောက်ရှိရင် နှစ်ယောက်လုံး ကိုယ့် token နဲ့ သုံးနိုင်ရပါမယ်။ Intercom receiver က သီးခြားဖြစ်လို့ `Ready`၊ SIP registration သို့မဟုတ် call state နဲ့ Door ခလုတ်ကို မကန့်သတ်ပါနဲ့။
- User အတည်ပြုပြီးမှ တစ်ကြိမ်ပဲပို့ပါ။ Open / Close နှစ်ခုလုံးအတွက် shared in-flight guard သုံးပါ။ Redirect၊ automatic retry၊ refresh-token replay၊ offline queue နဲ့ double tap ကို တားပါ။ Command ပြီးရင် အနည်းဆုံး ၅ စက္ကန့် စောင့်ပါ။ UI မှာ “Command accepted” လို့သာ ပြပါ။ တံခါးရဲ့ ရုပ်ပိုင်းအခြေအနေကို API က မအတည်ပြုပါ။

## ၃။ 503 အကြောင်းရင်း ခွဲရန်

Dio သုံးထားရင် non-2xx မှာ `DioException.response` ကိုပါ ဖတ်ပါ။ `validateStatus` က 503 ကို လက်ခံထားရင် ပုံမှန် response လမ်းကြောင်းမှာလည်း အတူတူစစ်ပါ။ အောက်က helper ကို debug build မှာသာ သုံးနိုင်ပါတယ်။

```dart
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

void logDoorResult(RequestOptions request, Response<dynamic>? response) {
  if (!kDebugMode) return;
  final data = response?.data;
  final details = data is Map ? data['details'] : null;
  final code = details is Map ? details['code'] : null;
  final error = data is Map ? data['error'] : null;
  final reason = code == 'DOOR_HTTPS_REQUIRED'
      ? 'https_required'
      : error == 'Door control unavailable'
          ? 'door_unavailable'
          : error == 'Pilot unavailable'
              ? 'pilot_unavailable'
              : error == 'Expected open or close'
                  ? 'invalid_action'
                  : 'other';
  final uri = request.uri;
  debugPrint('[DoorControl] ${request.method} ${uri.origin}${uri.path} '
      'status=${response?.statusCode} reason=$reason');
}
```

Response ရရင် `logDoorResult(response.requestOptions, response)` ခေါ်ပါ။ `on DioException catch (e)` ထဲမှာ `logDoorResult(e.requestOptions, e.response)` ခေါ်ပြီး error ကို UI မှာ ကိုင်တွယ်ပါ။ Response မရှိရင် transport/TLS error အဖြစ် သီးခြားခွဲပါ။ Token၊ headers၊ query၊ raw body၊ exception အပြည့်အစုံ၊ notification စာသား၊ resident အချက်အလက် မထုတ်ပါနဲ့။

| ရလဒ် | စစ်ရမယ့်အချက် |
| --- | --- |
| 503 / https_required | Final URI မှာ HTTPS နဲ့ 8443 ဖြစ်ကြောင်းစစ်ပါ။ မှန်ပြီးသားဆိုရင် backend ရဲ့ NEXTAUTH_URL ကို server တာဝန်ရှိသူ စစ်ပါ။ |
| 503 / door_unavailable | Backend မှာ door enable flag၊ unit mapping၊ door index code နဲ့ လက်ရှိ 8443 version ကို စစ်ပါ။ Code အဟောင်းမှာ resident ID မကိုက်ရင်လည်း ဒီစာပြနိုင်ပါတယ်။ |
| 503 / pilot_unavailable | LAN gateway log နဲ့ database ချိတ်ဆက်မှုကို အချိန်တိုက်စစ်ပါ။ |
| 503 / other | Response ကို အတည်မပြုနိုင်သေးပါ။ အချိန်၊ final origin/path၊ status ကို server log နဲ့ တိုက်စစ်ပါ။ |
| 401 / 403 | 401 မှာ ပြန်ဝင်ပါ။ 403 မှာ network နဲ့ လက်ရှိ unit assignment စစ်ပါ။ အရင် command ကို ပြန်မပို့ပါနဲ့။ |
| 429 / 502 / timeout | 429 မှာ cooldown ပြပါ။ 502 သို့မဟုတ် timeout မှာ ရလဒ်မသေချာလို့ တံခါးအခြေအနေ စစ်ဖို့ ပြပါ။ |

503 မှာ ခလုတ်နှစ်ခုလုံးကို ယာယီပိတ်ပြီး “တံခါးထိန်းချုပ်မှု လောလောဆယ် မရနိုင်ပါ” လို့ပြပါ။ ပြန်ချိတ်မိတဲ့အခါ command အဟောင်းကို အလိုအလျောက် ပြန်မပို့ပါနဲ့။

## ၄။ တံခါးမလှုပ်ရှားဘဲ စစ်ရန်

1. Mock transport နဲ့ Open / Close တစ်ခုစီရဲ့ URL, header, JSON, accepted response ကို စစ်ပါ။ Double tap, 401, 403, 429, 502, 503 သုံးမျိုး၊ timeout နဲ့ redirect မှာ ဒုတိယ request မထွက်ကြောင်း စစ်ပါ။ Intercom မရချိန်မှာလည်း authorized resident က Door UI သုံးနိုင်ရပါမယ်။
2. လိုအပ်ရင် ခွင့်ပြုထားတဲ့ test session ဖြင့် အထက်ပါ endpoint ကို debug စမ်းသပ်မှုတစ်ကြိမ်အတွက် JSON **`{}`** သာ ပို့ပါ။ App ထဲမှာ အမြဲ run မယ့် probe မထည့်ပါနဲ့။ လက်ရှိ backend က auth နဲ့ config စစ်ပြီးမှ body စစ်တာကြောင့် **400 / Expected open or close** ရရင် အဲဒီစစ်ဆေးချက်တွေ ကျော်ပါတယ်။ HikCentral သို့ command ပို့နိုင်မှုကိုတော့ ဒီစမ်းသပ်ချက်က မပြောနိုင်ပါ။ 503 ရရင် အပေါ်ကဇယားနဲ့ ခွဲပါ။
3. Flutter project root မှာ `flutter analyze` နဲ့ သက်ဆိုင်ရာ `flutter test` စစ်ပါ။ ထွက်လာတဲ့ test result နဲ့ ကိုယ်ရေးအချက်အလက်မပါတဲ့ DoorControl log တစ်ကြောင်းကို ပြန်ပေးပါ။

## ၅။ Backend တာဝန်ရှိသူအတွက်

Admin build နဲ့ 8443 LAN service ဟာ သီးခြားဖြစ်ပါတယ်။ လက်ရှိ process မှာ ပြင်ထားတဲ့ `scripts/intercom-lan.ts` နဲ့ `src/app/api/mobile/access-control/door/route.ts` ကို အသုံးပြုထားကြောင်း စစ်ပါ။ Unit-based version မှာ `HIKCENTRAL_PILOT_DOOR_UNIT_ID` ကို သုံးပါတယ်။ Resident ID အဟောင်း ပြန်မထည့်ပါနဲ့။ Code အဟောင်းဖြစ်ရင် server တာဝန်ရှိသူက call မရှိချိန်မှာ 8443 service ကို သီးခြား restart လုပ်ပြီး ပြန်စစ်ပါ။ Mobile app မှာ server permission စစ်ဆေးချက်ကို ကျော်ဖို့ မကြိုးစားပါနဲ့။
