# Mobile Visitor Invite API

Resident mobile app မှာ ဧည့်သည်ဖိတ်ရန်၊ အချက်အလက်ပြင်ရန်၊ gate QR ပြရန်နဲ့ ဖိတ်စာပယ်ဖျက်ရန် သုံးရမယ့် Sky Haven API များ။

## API list

Base URL ကို mobile app ရဲ့ **Sky Haven server URL** အတိုင်း သတ်မှတ်ပါ။ HikCentral Person နဲ့ QR ကို Sky Haven backend က စီမံပါတယ်။ Login ပြီးရင် invite request အားလုံးနဲ့ QR image request မှာ `Authorization: Bearer <token>` ထည့်ပါ။ JSON body ပို့ရင် `Content-Type: application/json` ထည့်ပါ။

| Method | Path | Success | အသုံးပြုပုံ |
| --- | --- | --- | --- |
| `POST` | `/api/mobile/login` | `200` | Resident login၊ response မှ `token` နဲ့ `resident` ယူရန် |
| `GET` | `/api/mobile/me` | `200` | လက်ရှိ resident နဲ့ unit ကို စစ်ရန် |
| `GET` | `/api/mobile/invites` | `200` | Resident ရဲ့ unit အတွက် invite list ရယူရန်။ စတင်ချိန်နောက်ဆုံးမှ စီပြီး အများဆုံး ၂၀၀ ခု ပြန်ပေးပါတယ်။ |
| `POST` | `/api/mobile/invites` | `201` | Visitor invite အသစ်ဖန်တီးရန် |
| `PATCH` | `/api/mobile/invites/{id}` | `200` | Resident ကိုယ်တိုင် ဖန်တီးထားတဲ့ active invite အချက်အလက် ပြင်ရန် |
| `GET` | `/api/mobile/invites/{id}/qr` | `200` | HikCentral gate QR ကို PNG သို့မဟုတ် JPEG image bytes အဖြစ် ရယူရန် |
| `DELETE` | `/api/mobile/invites/{id}` | `200` | လက်ရှိ unit အောက်က invite ကို Cancel လုပ်ရန်။ Response မှာ invite record ကို `Cancelled` အဖြစ် ပြန်ပေးပါတယ်။ |

`{id}` အတွက် invite response ထဲက `id` ကို သုံးပါ။ `code` က `VP-001` လို ပြပေးနိုင်တဲ့ pass နံပါတ်ပါ။ Invite တစ်ခုရဲ့ အချက်အလက်ကို ပြန်စစ်ဖို့ `GET /api/mobile/invites` response ထဲမှာ `id` နဲ့ ရှာပါ။

## Login

`POST /api/mobile/login` request body

```json
{
  "phone": "<resident-phone>",
  "password": "<resident-mobile-password>"
}
```

Response ထဲက `token` ကို resident session အတွက် သိမ်းပါ။ `resident.unit` က `null` ဖြစ်ရင် invite ဖန်တီးမည့် resident ကို unit နဲ့ အရင်ချိတ်ရန် လိုပါတယ်။

## Create invite

`POST /api/mobile/invites` request body

```json
{
  "visitType": "Guest",
  "name": "Test Visitor",
  "phone": "09123456789",
  "vehicleNo": "YGN-4A-2091",
  "notes": "Family visit",
  "validFrom": "2026-12-24T09:00:00+06:30",
  "validTo": "2026-12-24T17:00:00+06:30"
}
```

| Field | စည်းကမ်း |
| --- | --- |
| `visitType` | လိုအပ်ပါတယ်။ `Guest`, `Contractor`, `Delivery`, `Self Invite` ထဲက တစ်ခု သုံးပါ။ |
| `name` | လိုအပ်ပါတယ်။ စာလုံး ၁ မှ ၁၀၀ အထိ။ |
| `phone`, `vehicleNo` | Optional strings။ တစ်ခုစီ စာလုံး ၃၀ အထိ။ |
| `detail`, `notes` | Optional strings။ `detail` ၆၀၊ `notes` ၃၀၀ အထိ။ ဥပမာ `detail: "Electrical"` ကို `Contractor` နဲ့ သုံးနိုင်ပါတယ်။ |
| `validFrom` | စတင်ရက်နဲ့အချိန်။ အရင် mobile client တွေအတွက် Create မှာ `date` အဟောင်းကိုလည်း လက်ခံပါတယ်။ |
| `validTo` | ကုန်ဆုံးရက်နဲ့အချိန်။ Create မှာ မပေးရင် စတင်တဲ့နေ့ရဲ့ အဆုံးချိန်ကို သုံးပါတယ်။ |

Mobile form မှာ start date/time နဲ့ end date/time နှစ်ခုလုံး ရွေးခိုင်းပြီး `validFrom` နဲ့ `validTo` နှစ်ခုလုံး ပို့ပါ။ ISO 8601 offset ကို `+06:30` ထည့်နိုင်ပါတယ်။ Offset မပါရင် API က မြန်မာစံတော်ချိန်အဖြစ် ဖတ်ပါတယ်။ `YYYY-MM-DD` သက်သက်ပို့ရင် start ကို `00:00`၊ end ကို `23:59:59.999` သတ်မှတ်ပါတယ်။ End က start ထက် နောက်ကျဖို့ လိုပါတယ်။ Host unit နဲ့ ဖိတ်သူ resident ကို backend က login session မှ ယူပါတယ်။

`201` response နမူနာ

```json
{
  "id": "sample-invite-id",
  "code": "VP-001",
  "name": "Test Visitor",
  "phone": "09123456789",
  "vehicleNo": "YGN-4A-2091",
  "visitType": "Guest",
  "detail": null,
  "notes": "Family visit",
  "date": "2026-12-24",
  "validFrom": "2026-12-24",
  "validTo": "2026-12-24",
  "validFromAt": "2026-12-24T09:00:00.000+06:30",
  "validToAt": "2026-12-24T17:00:00.000+06:30",
  "status": "Upcoming",
  "createdAt": "2026-12-14T10:00:00.000+06:30",
  "doorQr": { "status": "pending" }
}
```

List နဲ့ edit form မှာ `validFromAt`၊ `validToAt` ကို သုံးပြီး ရက်နဲ့အချိန်ကို ပြပါ။ `date`၊ `validFrom`၊ `validTo` response fields တွေက ရက်သက်သက်ပါ။

## Edit invite

`PATCH /api/mobile/invites/{id}` မှာ ပြောင်းမယ့် fields တွေပဲ ပို့ပါ။ ပြင်လို့ရတဲ့ fields က `visitType`, `detail`, `name`, `phone`, `vehicleNo`, `notes`, `validFrom`, `validTo` ပါ။ `phone` သို့မဟုတ် `vehicleNo` ရှင်းချင်ရင် `""` ပို့ပါ။

```json
{
  "phone": "09987654321",
  "vehicleNo": "YGN-5B-2468",
  "validTo": "2026-12-24T18:30:00+06:30"
}
```

`200` response က Create နဲ့ field ပုံစံတူပါတယ်။ Returned record နဲ့ mobile list item ကို အစားထိုးပါ။ အမည်၊ ဖုန်း၊ ဝင်ခွင့်အချိန် ပြောင်းရင် backend worker က ဖန်တီးပြီးသား HikCentral Person ကို update လုပ်ပါတယ်။ ယာဉ်နံပါတ်နဲ့ ယာဉ် validity ကို သတ်မှတ်ထားတဲ့ vehicle integration က sync လုပ်ပါတယ်။ Person update စောင့်နေချိန် `doorQr.status` က `pending` ပြန်ဖြစ်နိုင်ပါတယ်။

Backend က ဖိတ်စာပိုင်ရှင်နဲ့ လက်ရှိ unit ကို စစ်ပါတယ်။ List response မှာ `canEdit` field မပါသေးပါ။ Create က ပြန်ပေးတဲ့ `id` ကို app က သိမ်းထားနိုင်ပြီး၊ အခြား record များအတွက် Edit request ကို server က အတည်ပြုပါတယ်။ စတင်ရက် ရောက်မလာသေးလို့ `Upcoming` ပြနေတဲ့ ကိုယ်ပိုင် invite ကိုလည်း သက်တမ်းရှိနေသရွေ့ ပြင်နိုင်ပါတယ်။

## Show gate QR

| `doorQr` | Mobile UI လုပ်ဆောင်ချက် |
| --- | --- |
| `{ "status": "pending" }` | QR ပြင်ဆင်နေကြောင်း ပြပါ။ QR screen ဖွင့်ထားချိန် `GET /api/mobile/invites` ကို ဥပမာ ၅ စက္ကန့်ခြား refresh လုပ်ပြီး အဲဒီ `id` ကို ပြန်စစ်ပါ။ |
| `{ "status": "ready", "path": "/api/mobile/invites/sample-invite-id/qr" }` | `path` ကို Sky Haven base URL နဲ့ ဆက်ပြီး bearer token ပါတဲ့ GET ဖြင့် image bytes ယူပြပါ။ |
| `{ "status": "unavailable" }` | Gate QR မရနိုင်ကြောင်း ပြပါ။ Pass status နဲ့ သက်တမ်းကို ပြန်ပြပါ။ |
| `doorQr` field မပါ | ဒီ invite မှာ HikCentral QR မချိတ်ထားပါ။ Staff lookup အတွက် pass `code` ကို ပြနိုင်ပါတယ်။ |

`ready` ရရင် QR image ကို fetch ပြီး in-memory ပုံအဖြစ် ပြပါ။ Response header က `Content-Type: image/png` သို့မဟုတ် `image/jpeg` နဲ့ `Cache-Control: private, no-store` ဖြစ်ပါတယ်။ `code` ကို gate QR အဖြစ် generate လုပ်ခြင်းကို ရှောင်ပါ။ `Upcoming` pass မှာ QR ကြိုရနိုင်ပြီး ဝင်ခွင့်စတင်မည့်အချိန်ကို `validFromAt` နဲ့ ပြပါ။ `404` တက်ရင် list ကို ပြန်စစ်ပြီး လက်ရှိ `doorQr` အခြေအနေကို ပြပါ။ QR screen ပိတ်တာ၊ Cancel လုပ်တာ၊ သက်တမ်းကုန်တာတို့မှာ polling ရပ်ပြီး ပြထားတဲ့ QR ကို ရှင်းပါ။

## Cancel နဲ့ HikCentral cleanup

Mobile က `DELETE /api/mobile/invites/{id}` ခေါ်ရင် Sky Haven က pass ကို `Cancelled` အဖြစ် သိမ်းထားပြီး QR အသစ်ယူခြင်းကို ချက်ချင်း ပိတ်ပါတယ်။ Admin မှာ pass ကို Delete လုပ်တာလည်း အလားတူ HikCentral cleanup လုပ်စေပါတယ်။ Worker က Sky Haven က ဖန်တီးထားတဲ့ သက်ဆိုင်ရာ Person ကို HikCentral မှာ ဖယ်ရှားပါတယ်။ `200` က Sky Haven မှာ Cancel အောင်မြင်တာကို အတည်ပြုပေးပြီး HikCentral cleanup က worker မှတစ်ဆင့် ဆက်လုပ်ပါတယ်။

## Mobile screen flow

```mermaid
flowchart TD
    A[Resident login] --> B[Load invites]
    B --> C[Enter visitor, vehicle and start/end time]
    C --> D[POST invite and save returned id]
    D --> E{Check doorQr status}
    E -->|pending| F[Refresh invite list]
    F --> E
    E -->|ready| G[Fetch and show QR image]
    E -->|unavailable or absent| H[Show pass status and code]
    B --> I[PATCH changed invite fields]
    I --> E
    B --> J[DELETE to cancel invite]
    J --> K[Show Cancelled and clear the QR]
```

## Errors to handle

| HTTP | Mobile handling |
| --- | --- |
| `400` | Response ရဲ့ `error` နဲ့ `details.fieldErrors` ရှိရင် form မှာ ပြပါ။ Unit မချိတ်ရသေးတဲ့ resident အတွက် account message ပြပါ။ |
| `401` | Resident ကို ပြန် login လုပ်ခိုင်းပါ။ |
| `404` | Invite မတွေ့ခြင်း၊ Edit အတွက် ပိုင်ရှင်မဟုတ်ခြင်း၊ သို့မဟုတ် QR မရနိုင်ခြင်း။ List ကို refresh လုပ်ပါ။ |
| `409` | Invite သက်တမ်းကုန်တာ၊ Cancel လုပ်ပြီးဖြစ်တာ သို့မဟုတ် HikCentral QR ထုတ်နေတုန်းဖြစ်တာ စတဲ့အခြေအနေတွေမှာ server message ပြပါ။ QR ပြင်ဆင်နေဆဲဆိုရင် refresh လုပ်ပြီးမှ Edit ထပ်စမ်းပါ။ |
| `503` | Gate integration သို့မဟုတ် QR image ယာယီမရနိုင်ကြောင်း ပြပြီး refresh/retry ခွင့်ပေးပါ။ |

စမ်းသပ်ရန် [Postman collection](postman/hikcentral.postman_collection.json) ထဲက **Sky Haven Mobile Visitor** အပိုင်းကို သုံးပါ။ Server configuration အတွက် [HikCentral setup](hikcentral.md) ကို ကြည့်ပါ။
