# Mobile • Aqara control groups

Mobile app တွင် Hub တစ်ခုချင်းစီအောက်၌ Admin သတ်မှတ်ထားသော group အမည်ကို ခေါင်းစဉ်အဖြစ်ပြပြီး သက်ဆိုင်ရာ controls များကို အောက်တွင် စုပြပါ။ Group ခေါင်းစဉ်ကို နှိပ်၍ command မပို့ပါနှင့်။

## နမူနာမျက်နှာပြင်

```text
A-1001 hub

TV
[ Menu  ]  [ volup ]  [ voldown ]
[ power ]  [ Z1pr  ]

Other controls
[ Lamp                 On / Off ]
```

အထက်ပါ TV နှင့် button ၅ ခုသည် နမူနာဖြစ်သည်။ App ထဲတွင် အမည်များ၊ အရေအတွက်၊ device ID သို့မဟုတ် Scene အမျိုးအစားကို ပုံသေ မထည့်ပါနှင့်။ Admin မှ group သတ်မှတ်ခြင်းသည် device အမျိုးအစားကို မပြောင်းပါ။

## API

လက်ရှိ resident token ကို request အားလုံးတွင် သုံးပါ။

```http
GET /api/mobile/controls
Authorization: Bearer <resident-token>
```

| Request | Hub စာရင်းဖတ်ရန် |
| --- | --- |
| `GET /api/mobile/controls` | `controllers[]` |
| `GET /api/mobile/controls?hubId=hub_1` | `controllers[]` မှ သတ်မှတ်ထားသော Hub |
| `GET /api/mobile/controls?limit=10` | `items[]`၊ `nextCursor`၊ `totalCount` |

စာမျက်နှာခွဲဖတ်လျှင် `limit` ကို 1 မှ 10 အထိ သုံးနိုင်သည်။ `nextCursor` ရှိသရွေ့ နောက်စာမျက်နှာကို `?limit=10&after=<encoded-nextCursor>` ဖြင့် ယူပါ။ Cursor ပြောင်းသွား၍ HTTP 409 ရပါက ပထမစာမျက်နှာမှ ပြန်ယူပါ။

### Response နမူနာ

အောက်ပါ JSON တွင် grouping အတွက် လိုအပ်သော fields ကိုသာ ဖော်ပြထားသည်။ ID များသည် နမူနာများဖြစ်သည်။

```json
{
  "controllers": [
    {
      "id": "hub_1",
      "name": "A-1001 hub",
      "groups": [
        {
          "name": "TV",
          "buttons": [
            { "deviceId": "d1", "name": "Menu", "controlType": "scene" },
            { "deviceId": "d2", "name": "volup", "controlType": "scene" },
            { "deviceId": "d3", "name": "voldown", "controlType": "scene" },
            { "deviceId": "d4", "name": "power", "controlType": "scene" },
            { "deviceId": "d5", "name": "Z1pr", "controlType": "scene" }
          ]
        }
      ],
      "devices": [
        { "id": "d1", "name": "Menu", "mobileGroup": "TV", "controlType": "scene" },
        { "id": "d2", "name": "volup", "mobileGroup": "TV", "controlType": "scene" },
        { "id": "d3", "name": "voldown", "mobileGroup": "TV", "controlType": "scene" },
        { "id": "d4", "name": "power", "mobileGroup": "TV", "controlType": "scene" },
        { "id": "d5", "name": "Z1pr", "mobileGroup": "TV", "controlType": "scene" },
        { "id": "d6", "name": "Lamp", "mobileGroup": null, "controlType": "on-off", "stateKnown": true, "state": false }
      ]
    }
  ]
}
```

## Mobile UI ချိတ်ဆက်ပုံ

1. Hub တစ်ခုစီအတွက် `devices[]` ကို `id` ဖြင့် lookup လုပ်နိုင်အောင် map တည်ဆောက်ပါ။ Hub မတူလျှင် group အမည်တူသော်လည်း သီးခြားပြပါ။
2. `groups[]` အစဉ်အတိုင်း `group.name` ကို ခေါင်းစဉ်ထားပြီး `buttons[]` ကို API ပေးသောအစဉ်အတိုင်း ပြပါ။ Button စာသားအတွက် `button.name` ကိုသုံးပါ။ Admin ၏ Rename (Mobile) ပါဝင်ပြီးသားဖြစ်သည်။
3. `button.deviceId` ကို ထို Hub ၏ `devices[].id` နှင့်တွဲပြီး state၊ cooling နှင့် command အတွက် device အပြည့်အစုံကို သုံးပါ။ ID မတွေ့လျှင် ထို button ကိုကျော်ပါ။ Button မရှိသော group ကို ဖျောက်ပါ။
4. ပြပြီးသော ID များကို မှတ်ထားပြီး ကျန် controls ကို **Other controls** အောက်တွင် တစ်ကြိမ်စီသာပြပါ။ Group မရှိလျှင် မူလစာရင်းအတိုင်း ပြပါ။ Server အဟောင်းတွင် `groups` နှင့် `mobileGroup` မပါလည်း အလုပ်လုပ်ရပါမည်။
5. Refresh လုပ်တိုင်း group စာရင်းကို အသစ်ဖြင့် အစားထိုးပါ။ Room သို့မဟုတ် resident ပြောင်းလျှင် အဟောင်းကို ရှင်းပါ။ Server က resident အခန်းနှင့် သက်ဆိုင်သော enabled၊ available ဖြစ်ပြီး ထိန်းချုပ်နိုင်သည့် controls ကိုသာ ပို့ပါသည်။

## Button နှိပ်သောအခါ

Device အမည်အစား `controlType` ဖြင့် UI နှင့် command ကိုရွေးပါ။ `power` ဟု အမည်ပေးထားသော Scene သည်လည်း တစ်ချက်နှိပ်၍ run ရသော button ဖြစ်သည်။

| controlType | UI | POST body နမူနာ |
| --- | --- | --- |
| `scene` | Run button၊ ON/OFF state မပြပါ | `{"deviceId":"d1","on":true,"requestId":"tap-001"}` |
| `on-off` | On / Off၊ `stateKnown` false ဖြစ်လျှင် Unknown ပြပါ | `{"deviceId":"d6","on":false,"requestId":"tap-002"}` |
| `cooling` | မူလ AC controls ကို ဆက်သုံးပါ | `{"deviceId":"ac1","cooling":{"mode":"cool"},"requestId":"tap-003"}` |

```http
POST /api/mobile/controls
Authorization: Bearer <resident-token>
Content-Type: application/json

{"deviceId":"d2","on":true,"requestId":"tap-004"}
```

နှိပ်ချက်အသစ်တိုင်းအတွက် unique `requestId` အသစ်ထုတ်ပါ။ ဥပမာ `volup` နှစ်ချက်နှိပ်လျှင် ID နှစ်ခုသုံးပါ။ တူညီသည့် request ကို network retry လုပ်မှသာ မူလ ID ကို ပြန်သုံးပါ။ Group name နှင့် button name ကို command body ထဲ မထည့်ပါနှင့်။ Scene အတွက် အလိုအလျောက် OFF ထပ်မပို့ပါနှင့်။

## လက်ခံစစ်ဆေးရန်

- TV အောက်တွင် ရွေးထားသော button ၅ ခုပေါ်ပြီး Other controls တွင် ထပ်မပေါ်ရပါ။
- Menu နှင့် volup ကို နှိပ်စမ်းလျှင် သက်ဆိုင်ရာ device ID တစ်ခုစီကိုသာ ပို့ရပါမည်။
- Admin မှ Rename၊ group ပြောင်းခြင်း သို့မဟုတ် Ungroup လုပ်ပြီး Refresh လုပ်လျှင် အသစ်အတိုင်း ပြရပါမည်။
- Group တူသော်လည်း အခြားအခန်း၏ controls၊ offline နှင့် disabled controls မပေါ်ရပါ။
- API အဟောင်းနှင့် pagination နှစ်မျိုးလုံးတွင် မူလ device စာရင်း မပျောက်ရပါ။

## ချိတ်ဆက်မစမ်းမီ

Backend တွင် `20261218010000_aquara_mobile_group` migration နှင့် API update အသုံးပြုထားရန် လိုသည်။ Aqara Home မှ Scene များကို Matter သို့ share လုပ်ပြီး Admin တွင် **Refresh Devices** လုပ်ပါ။ **Mobile group** တွင် `TV` ဟုရေးပြီး **Devices & scenes** မှ controls ရွေး၍ **Assign group** နှိပ်ပါ။ တစ်ချက်နှိပ်၍ run ရမည့် Scene များအတွက် Admin မှ `Type = Scene` ဟု သတ်မှတ်ထားကြောင်း စစ်ပါ။
