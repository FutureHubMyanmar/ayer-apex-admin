# Sky Haven Mobile · Resident QR

Flutter developer အတွက် လမ်းညွှန် · 17 Dec 2026

Resident ကို Admin က register လုပ်ပြီးနောက် **My QR** မှာ ကိုယ်ပိုင် Door QR ကို ပြပါ။ Backend က HikCentral Person API နဲ့ QR ထုတ်ပေးပါတယ်။ Flutter ဘက်က ပုံကို တိုက်ရိုက်ပြရုံပါ။ ဖုန်းကနေ Person ဖန်တီးတာ၊ Visitor Invite တင်တာ၊ QR ကို ကိုယ်တိုင် encode လုပ်တာတွေ မလိုပါ။

## 1. App flow

1. လက်ရှိ Sky Haven Mobile API ရဲ့ trusted HTTPS base URL နဲ့ resident account ကို သုံးပါ။ HCP server ကို တိုက်ရိုက် မခေါ်ပါနဲ့။
2. Login ပြီးသားဆိုရင် `GET /api/mobile/me` ကို Bearer token နဲ့ ခေါ်ပါ။
3. `qrUrl` ပါရင် **My QR** ခလုတ်ပြပါ။ တန်ဖိုးက `null` သို့မဟုတ် field မပါရင် ခလုတ်ဖျောက်ပါ။ Profile ပြန်ယူတဲ့အခါ ပြန်စစ်ပါ။
4. ခလုတ်နှိပ်မှ QR ပုံကို GET လုပ်ပါ။ `qrUrl` ရတာက QR အဆင်သင့်ဖြစ်ပြီလို့ မဆိုလိုပါ။
5. QR screen ပိတ်ရင် request နဲ့ retry timer ကို ရပ်ပါ။ Logout၊ account ပြောင်းချိန်နဲ့ app background ဝင်ချိန်မှာ ပုံကို ရှင်းပါ။ ပြန်ဖွင့်တဲ့အခါ အသစ်ယူပါ။

## 2. Profile နဲ့ token

| Request | QR လမ်းကြောင်းကို ဖတ်ရန် | Authentication |
| --- | --- | --- |
| `POST /api/mobile/login` | `resident.qrUrl` | JSON body မှာ `phone`, `password` |
| `GET /api/mobile/home` | `resident.qrUrl` | Resident Bearer token |
| `GET /api/mobile/me` | `qrUrl` | Resident Bearer token |

Login request နမူနာ

```http
POST /api/mobile/login HTTP/1.1
Content-Type: application/json

{"phone":"<resident-phone>","password":"<app-password>"}
```

Login response ထဲက သက်ဆိုင်ရာ fields

```json
{
  "token": "<resident-token>",
  "resident": {
    "id": "example-id",
    "code": "RES-001",
    "qrUrl": "/api/mobile/me/qr"
  }
}
```

`GET /api/mobile/me` ရဲ့ response မှာ `resident` wrapper မပါပါ။

```json
{
  "id": "example-id",
  "code": "RES-001",
  "qrUrl": "/api/mobile/me/qr"
}
```

## 3. QR image API

```http
GET /api/mobile/me/qr HTTP/1.1
Authorization: Bearer <resident-token>
Accept: image/png, image/jpeg, application/json
```

Body၊ Resident ID၊ Unit ID နဲ့ Person ID ပို့ဖို့ မလိုပါ။ Backend က token ပိုင်ရှင်ရဲ့ QR ကိုပဲ ပြန်ပေးပါတယ်။

| HTTP | အဓိပ္ပာယ် | App က လုပ်ဆောင်ရန် |
| --- | --- | --- |
| 200 | PNG သို့မဟုတ် JPEG ပုံရပါပြီ | Binary bytes ကို `Image.memory` နဲ့ပြပါ။ JSON သို့မဟုတ် Base64 အဖြစ် မဖတ်ပါနဲ့။ |
| 401 | Session သက်တမ်းကုန်၊ token မှား သို့မဟုတ် account ပိတ်ထား | ပုံဖျက်ပြီး login ပြန်ဝင်ခိုင်းပါ။ |
| 403 | Move-in မရောက်သေး သို့မဟုတ် access ကန့်သတ်ထား | ပြန်မခေါ်ဘဲ ခွင့်ပြုချက် စစ်ခိုင်းပါ။ |
| 404 | Active QR မရှိ၊ သက်တမ်းကုန် သို့မဟုတ် feature ပိတ်ထား | “QR မရရှိသေးပါ။ Management ကို ဆက်သွယ်ပါ။” |
| 409 | QR ပြင်ဆင်နေဆဲ | ၅ စက္ကန့်ခြား ၆ ကြိမ်အထိ ပြန်စမ်းပြီး Refresh ခလုတ်ပြပါ။ |
| 429 / 5xx / offline | ယာယီမရနိုင် | ပုံအဟောင်း မပြဘဲ နောက်မှ ပြန်စမ်းခိုင်းပါ။ |

Error response နမူနာ

```json
{"error":"Preparing resident QR"}
```

## 4. Flutter + Dio 5

လက်ရှိ app ရဲ့ HTTPS origin သတ်မှတ်ထားတဲ့ Dio instance ကို သုံးပါ။ Base URL မှာ `/api` ထပ်မပါစေပါနဲ့။ Auth interceptor က Bearer ထည့်ပေးပြီးသားဆိုရင် တစ်နေရာတည်းမှာပဲ ထည့်ပါ။

```dart
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';

class ResidentQrError implements Exception {
  const ResidentQrError(this.status);
  final int status;
}

Future<Uint8List> loadResidentQr({
  required Dio dio,
  required String token,
  required String? qrUrl,
  required CancelToken cancel,
}) async {
  if (qrUrl != '/api/mobile/me/qr') throw const ResidentQrError(404);
  for (var attempt = 0; ; attempt++) {
    final response = await dio.get<List<int>>(
      '/api/mobile/me/qr',
      cancelToken: cancel,
      options: Options(
        headers: {
          'Authorization': 'Bearer $token',
          'Accept': 'image/png, image/jpeg, application/json',
        },
        followRedirects: false,
        responseType: ResponseType.bytes,
        validateStatus: (_) => true,
      ),
    );
    final status = response.statusCode ?? 0;
    if (status == 409 && attempt < 6) {
      await Future.any<void>([
        Future<void>.delayed(const Duration(seconds: 5)),
        cancel.whenCancel.then<void>((e) => throw e),
      ]);
      continue;
    }
    if (status != 200) throw ResidentQrError(status);
    final type = response.headers.value('content-type')
        ?.split(';').first.trim().toLowerCase();
    final bytes = response.data;
    if ((type != 'image/png' && type != 'image/jpeg') ||
        bytes == null || bytes.isEmpty) {
      throw const ResidentQrError(502);
    }
    return Uint8List.fromList(bytes);
  }
}

Widget residentQrImage(Uint8List bytes) => ColoredBox(
  color: Colors.white,
  child: Padding(
    padding: const EdgeInsets.all(20),
    child: Image.memory(
      bytes,
      width: 280,
      height: 280,
      fit: BoxFit.contain,
      filterQuality: FilterQuality.none,
      semanticLabel: 'Resident access QR',
    ),
  ),
);
```

Screen မှာ request တစ်ခုစီအတွက် `CancelToken()` အသစ်သုံးပါ။ Screen ပိတ်ချိန် `cancel.cancel()` ခေါ်ပါ။ `DioException` မှာ `CancelToken.isCancel(e)` ဖြစ်ရင် error မပြပါနဲ့။ အခြား network error တွေအတွက် Refresh ပြပါ။ `ResidentQrError.status` ကို အပေါ်ကဇယားနဲ့ ကိုက်ညီအောင် ပြပါ။

QR ကို အဖြူရောင်နောက်ခံနဲ့ အပြည့်ပြပါ။ ပုံပေါ် logo မတင်ပါနဲ့။ `Cache-Control: private, no-store` ကို လိုက်နာပြီး gallery၊ disk cache နဲ့ logs ထဲ QR သို့မဟုတ် token မသိမ်းပါနဲ့။ ပုံရှင်းချိန်မှာ `await MemoryImage(bytes).evict()` လုပ်ပြီး widget state ထဲက bytes ကိုလည်း ဖယ်ပါ။

## 5. လက်တွေ့စမ်းသပ်ရန်

- Backend မှာ **Sky Haven Residents (3)** ကို ချိတ်ထားပါတယ်။ Department ID ကို app က ပို့စရာမလိုပါ။
- Admin က Unit ချိတ်ထားတဲ့ Active Resident အသစ်ကို App Password နဲ့ register လုပ်ပါ။ အရင်ကတည်းက ရှိတဲ့ resident တွေအတွက် QR အလိုအလျောက် ပြန်မထုတ်ပါ။
- Admin ရဲ့ **Resident Detail → Resident QR** နဲ့ ဖုန်းက **My QR** မှာ ပုံရရှိမှု စစ်ပါ။ အမှန်တကယ် တံခါးဖွင့်နိုင်မှုကို ခွင့်ပြုထားတဲ့ reader မှာ စမ်းပါ။
- Account ပြောင်းရင် ယခင်သူရဲ့ QR မကျန်ရပါ။ Move Out သို့မဟုတ် သက်တမ်းကုန်ပြီးတဲ့အခါ ပုံပြန်မရတော့တာ စစ်ပါ။ Move Out Date မသတ်မှတ်ရင် နောက်ကျတဲ့ရက်ဖြစ်တဲ့ QR အတွက် စာရင်းသွင်းရက် သို့မဟုတ် Move In ရက်ကစပြီး ၃၆၅ ရက် သတ်မှတ်ထားပါတယ်။
- Backend setup နဲ့ worker အကြောင်းကို [Resident QR](RESIDENT_QR.md) မှာ ကြည့်ပါ။
