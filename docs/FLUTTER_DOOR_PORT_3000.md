# Flutter Mobile မှာ Door API ကို Port 3000 သို့ ပြောင်းရန်

Door Open / Close အတွက် Admin API ရဲ့ port **3000** ကိုပဲ သုံးပါ။ Intercom၊ SIP၊ WebSocket နဲ့ တခြား API တွေရဲ့ လက်ရှိ setting တွေကို ဆက်ထားပါ။

## ၁။ URL ပြောင်းရန်

| အသုံးပြုမှု | URL |
| --- | --- |
| Door URL အဟောင်း | `https://192.168.16.145:8443/api/mobile/access-control/door` |
| Door URL အသစ် | `http://192.168.16.145:3000/api/mobile/access-control/door` |
| Resident Login | `http://192.168.16.145:3000/api/mobile/login` |

Flutter project ထဲမှာ `access-control/door`၊ `8443` နဲ့ `GatePilot` ကိုရှာပါ။ Open / Close ခလုတ်ကနေ service နဲ့ Dio interceptor တွေကို ဖြတ်ပြီး နောက်ဆုံးပို့တဲ့ URL ကို စစ်ပါ။ Door က 3000 ကို ခေါ်ပြီးသားဆိုရင် URL ပြင်စရာမလိုပါ။

- Main API base URL က `http://192.168.16.145:3000/api/mobile` ဖြစ်ရင် `/access-control/door` ကိုပဲ ဆက်ပါ။ `/api/mobile` နှစ်ခါ မပါစေပါနဲ့။
- Door အတွက် 8443 ကို ပြန်ခေါ်တဲ့ fallback ရှိရင် ဖြုတ်ပါ။ Intercom အတွက် 8443 ကို ဆက်ထားပါ။
- HTTP မှာ token နဲ့ command ကို ကြားဖြတ်ဖတ်နိုင်လို့ ယုံကြည်ရတဲ့ သီးသန့် LAN မှာပဲ သုံးပါ။ Android က HTTP ကို ပိတ်ထားရင် စမ်းသပ် build မှာ ဒီ server အတွက်သာ ခွင့်ပြုပါ။ App တစ်ခုလုံးရဲ့ certificate စစ်ဆေးမှုကို မပိတ်ပါနဲ့။

## ၂။ Request ပို့ရန်

Resident login က ရတဲ့ လက်ရှိ token ကို သုံးပါ။ လက်ရှိ Active resident ရဲ့ unit ကို backend က စစ်ပါတယ်။ Door ID၊ unit ID၊ SIP ticket နဲ့ HikCentral credentials မပို့ပါနဲ့။

```http
POST /api/mobile/access-control/door HTTP/1.1
Host: 192.168.16.145:3000
Authorization: Bearer <resident-token>
Content-Type: application/json

{"action":"open"}
```

ပိတ်ရန် body ကို `{"action":"close"}` လို့ ပြောင်းပါ။

## ၃။ Flutter Dio နမူနာ

```dart
import 'package:dio/dio.dart';

Future<bool> sendDoorCommand(Dio dio, String token, String action) async {
  if (action != 'open' && action != 'close') {
    throw ArgumentError.value(action, 'action');
  }
  final uri = Uri.http('192.168.16.145:3000', '/api/mobile/access-control/door');
  final response = await dio.postUri<Map<String, dynamic>>(
    uri,
    data: {'action': action},
    options: Options(
      contentType: Headers.jsonContentType,
      followRedirects: false,
      headers: {'Authorization': 'Bearer $token'},
    ),
  );
  return response.statusCode == 200 &&
      response.data?['accepted'] == true &&
      response.data?['action'] == action;
}
```

- `token` မှာ `Bearer ` မပါသေးတဲ့ token ကို ထည့်ပါ။ Dio interceptor က Authorization ထပ်မထည့်စေပါနဲ့။
- User အတည်ပြုပြီးမှ တစ်ကြိမ်ပဲ ပို့ပါ။ Request ပို့နေချိန်နဲ့ ပြီးပြီးချင်း အနည်းဆုံး ၅ စက္ကန့်အတွင်း ခလုတ်နှစ်ခုလုံးကို ပိတ်ထားပါ။
- Automatic retry၊ token refresh ပြီး command ပြန်ပို့ခြင်းနဲ့ offline queue ကို ပိတ်ပါ။ Intercom Ready ဖြစ်ဖို့ မလိုပါ။
- အောင်မြင်ရင် “Command accepted” လို့ ပြပါ။ တံခါး အမှန်တကယ် ပွင့်ပိတ်သွားကြောင်း ဒီ response တစ်ခုတည်းနဲ့ မသိနိုင်ပါ။

## ၄။ တံခါးအစစ်ကို မလှုပ်ရှားစေဘဲ စမ်းရန်

1. Open / Close နှစ်မျိုးလုံးကို mock နဲ့ စမ်းပါ။ URL၊ header နဲ့ body မှန်ကြောင်း၊ နှစ်ခါနှိပ်လည်း request တစ်ကြိမ်ပဲ ထွက်ကြောင်း စစ်ပါ။
2. Admin server ကို 3000 မှာ ဖွင့်ထားပြီး ခွင့်ပြုထားတဲ့ resident token ရှိရင် အထက်ပါ POST လိပ်စာကို body **`{}`** နဲ့ တစ်ကြိမ်သာ စမ်းပါ။ ဒီစမ်းသပ်မှုအတွက် `sendDoorCommand` ကို မသုံးပါနဲ့။ အဲဒီ function က open / close ပဲ လက်ခံပါတယ်။
3. **400 – Expected open or close** ပြန်ရင် authentication၊ unit နဲ့ configuration စစ်ဆေးမှုတွေ ကျော်ပါတယ်။ HikCentral ဆီ command မပို့ရသေးပါ။ Dio မှာ ဒီ 400 ကို `DioException.response` ကနေ စစ်နိုင်ပါတယ်။

| Response | စစ်ရန် |
| --- | --- |
| 401 | Resident login ပြန်ဝင်ပါ။ အရင် command ကို အလိုအလျောက် ပြန်မပို့ပါနဲ့။ |
| 403 | Resident ရဲ့ လက်ရှိ unit နဲ့ ခွင့်ပြုထားတဲ့ unit ကို စစ်ပါ။ |
| 429 | အနည်းဆုံး ၅ စက္ကန့် စောင့်ပါ။ |
| 503 / DOOR_ORIGIN_REQUIRED | URL နဲ့ server port 3000 ကို စစ်ပါ။ လက်ရှိ HTTP pilot အတွက် backend မှာ `NEXTAUTH_URL=http://localhost:3000` ဖြစ်ရပါမယ်။ |
| 503 / Door control unavailable | Backend က door enable flag၊ unit ID နဲ့ door index code ကို စစ်ပါ။ |
| 502 သို့မဟုတ် timeout | ရလဒ် မသေချာလို့ တံခါးအခြေအနေကို အရင်စစ်ပါ။ အလိုအလျောက် ပြန်မပို့ပါနဲ့။ |

Debug log မှာ URL ရဲ့ origin၊ path၊ status နဲ့ error code ကိုသာ မှတ်ပါ။ Token နဲ့ password မထည့်ပါနဲ့။
