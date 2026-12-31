# Mobile • Aqara rooms and groups

**Hub → Room → Controls** နဲ့ **Hub → Room → Group → Controls** နှစ်မျိုးလုံးကို အခန်းတစ်ခုထဲမှာ တွဲပြနိုင်ပါတယ်။ `condoUnitId` က A-1001 လို နေထိုင်ခွင့်ရှိတဲ့ unit ကို သတ်မှတ်ပါတယ်။ `mobileRoom` က အဲဒီ unit အတွင်းမှာ ပြမယ့် အခန်းအမည်ဖြစ်ပြီး access permission ကို မပြောင်းပါဘူး။

```text
A-1001 hub
  Meeting Room
    Lamp     [On / Off]
    TV       [Menu] [volup]
    Aircon   [Meeting Room AC]
  Living Room
    TV       [Menu]
  Bedroom
    Fan      [On / Off]
  Other controls
    Doorbell [Run]
```

အမည်နဲ့ button အရေအတွက်ကို API မှယူပါ။ အခန်း၊ group ခေါင်းစဉ်ကိုနှိပ်ရင် စာရင်းဖွင့်ပိတ်ရန်သာ အသုံးပြုပါ။ Command တစ်ခုစီကို သက်ဆိုင်ရာ control မှသာ ပို့ပါ။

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

အောက်မှာ layout အတွက် အဓိက fields ကိုသာ ပြထားပါတယ်။ `controllers[]` နဲ့ paginated `items[]` နှစ်မျိုးလုံးမှာ Hub တစ်ခုစီရဲ့ ပုံစံတူပါတယ်။

```json
{
  "controllers": [{
    "id": "hub_1",
    "name": "A-1001 hub",
    "rooms": [
      {
        "name": "Meeting Room",
        "buttons": [
          {"deviceId": "d6", "name": "Lamp", "controlType": "on-off"}
        ],
        "groups": [
          {"name": "TV", "buttons": [
            {"deviceId": "d1", "name": "Menu", "controlType": "scene"},
            {"deviceId": "d2", "name": "volup", "controlType": "scene"}
          ]},
          {"name": "Aircon", "buttons": [
            {"deviceId": "ac1", "name": "Meeting Room AC", "controlType": "cooling"}
          ]}
        ]
      },
      {"name": "Living Room", "buttons": [], "groups": [
        {"name": "TV", "buttons": [
          {"deviceId": "d3", "name": "Menu", "controlType": "scene"}
        ]}
      ]},
      {"name": "Bedroom", "buttons": [
        {"deviceId": "d7", "name": "Fan", "controlType": "on-off"}
      ], "groups": []}
    ],
    "devices": [
      {"id": "d1", "name": "Menu", "mobileRoom": "Meeting Room", "mobileGroup": "TV", "controlType": "scene"},
      {"id": "d2", "name": "volup", "mobileRoom": "Meeting Room", "mobileGroup": "TV", "controlType": "scene"},
      {"id": "ac1", "name": "Meeting Room AC", "mobileRoom": "Meeting Room", "mobileGroup": "Aircon", "controlType": "cooling"},
      {"id": "d3", "name": "Menu", "mobileRoom": "Living Room", "mobileGroup": "TV", "controlType": "scene"},
      {"id": "d6", "name": "Lamp", "mobileRoom": "Meeting Room", "mobileGroup": null, "controlType": "on-off", "stateKnown": true, "state": false},
      {"id": "d7", "name": "Fan", "mobileRoom": "Bedroom", "mobileGroup": null, "controlType": "on-off", "stateKnown": true, "state": true},
      {"id": "d8", "name": "Doorbell", "mobileRoom": null, "mobileGroup": null, "controlType": "scene"}
    ]
  }]
}
```

### Mobile UI ချိတ်ဆက်ပုံ

1. Hub တစ်ခုချင်းစီအတွက် `devices[]` ကို `id` နဲ့ ရှာနိုင်အောင် map တည်ဆောက်ပါ။ Room တစ်ခုစီမှာ `room.buttons ?? []` ကို အရင်ပြပြီး `room.groups[].buttons[]` ကို group ခေါင်းစဉ်နဲ့ ဆက်ပြပါ။ API အဟောင်းမှာ `room.buttons` မပါရင် အလွတ်စာရင်းအဖြစ် ယူပါ။
2. **`groups: []` ဖြစ်နေလည်း `buttons` ရှိရင် Room ကို ပြပါ။** ဥပမာ Bedroom မှာ Fan တစ်ခုပဲရှိပါတယ်။ `room.name` က `null` ဖြစ်ရင် အခန်းခေါင်းစဉ်မပါဘဲ group တွေကို ပြပါ။
3. Button စာသားကို `button.name` မှယူပါ။ `button.deviceId` နဲ့ အဲဒီ Hub ရဲ့ device ကိုတွဲပြီး state၊ cooling၊ command ကို device အပြည့်အစုံမှယူပါ။ `Meeting Room / TV / Menu` နဲ့ `Living Room / TV / Menu` တို့ကို ID နဲ့ ခွဲပါ။ ID မတွေ့တဲ့ button၊ အလွတ်ဖြစ်နေတဲ့ group နဲ့ room ကို ဖျောက်ပါ။
4. အဟောင်းတွေအတွက် Hub အောက်မှာ `groups[]` ကိုလည်း ပို့ပါတယ်။ ဥပမာ `Meeting Room / TV` ဆိုတဲ့ group name နဲ့ အလားတူ `buttons[]` ပါပါတယ်။ **`rooms` ရှိရင် `groups` ကို ထပ်မပြပါနဲ့။** Server အဟောင်းမှာ `rooms` မပါရင်သာ `groups` ကိုသုံးပါ။
5. ပြပြီးသား ID တွေကို မှတ်ပြီး ကျန်တဲ့ devices ကို **Other controls** အောက်မှာ တစ်ကြိမ်စီ ပြပါ။ Layout နှစ်မျိုးလုံး မပါရင် မူလ device စာရင်းကို ပြပါ။
6. Controls မျက်နှာပြင်ဖွင့်ထားချိန်မှာ API ကို အချိန်ခြားပြီး ပြန်ဖတ်ပါ။ `available: false` ဖြစ်နေရင် ခလုတ်ကို offline လို့ပြပြီး နှိပ်လို့မရအောင်ထားပါ။ Resident၊ unit သို့မဟုတ် Hub ပြောင်းရင် အဟောင်းကို ရှင်းပါ။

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

## Admin မှ ပြင်ဆင်နည်း

1. **Settings → Aqara hubs → Mobile group** မှာ Room name ကို `Meeting Room`၊ Group name ကို `TV` ထည့်ပြီး TV buttons တွေရွေးကာ **Assign group** နှိပ်ပါ။
2. အဲဒီ Room name အောက်မှာ Group name ကို `Aircon` လို့ထည့်ပြီး AC ကို ရွေးကာ ထပ်သိမ်းပါ။ Group နာမည်ပေးရုံနဲ့ Scene၊ On/Off၊ Cooling အမျိုးအစား မပြောင်းပါဘူး။
3. Lamp ကို Meeting Room ထဲ တိုက်ရိုက်ထည့်ဖို့ **Group name** ကို အလွတ်ထားပြီး Lamp ရွေးကာ **Assign to room** နှိပ်ပါ။
4. ရှိပြီးသား group ကို အခန်းပြောင်းဖို့ **Select group** နှိပ်ပြီး Room name ပြင်ကာ **Assign group** နှိပ်ပါ။ ရွေးထားတဲ့ controls တွေကိုသာ ပြောင်းပေးပါတယ်။

### Admin မှာ ပြင်ပြီးနောက် Mobile ကို refresh လုပ်တဲ့အခါ

| Admin action | Mobile မှာ ပြရမည့်ရလဒ် |
| --- | --- |
| Edit room / Edit group | အမည်အသစ်ကို ပြပါ။ Device ID တွေ မပြောင်းပါ။ |
| Ungroup | ရွေးထားတဲ့ controls တွေဟာ မူလအခန်းရဲ့ `buttons[]` ထဲ ရောက်ပါမယ်။ |
| Delete group | အဲဒီ group ရဲ့ controls အားလုံး မူလအခန်းထဲမှာ ဆက်ရှိပါမယ်။ အခန်းမရှိရင် Other controls ထဲ ပြပါ။ |
| Clear room & group | ရွေးထားတဲ့ controls တွေကို Other controls ထဲ ပြပါ။ |
| Delete room | အဲဒီအခန်းနဲ့ အောက်က group တွေ ပျောက်ပြီး controls တွေကို Other controls ထဲ ပြပါ။ |

ဒီလုပ်ဆောင်ချက်တွေက Hub ပေါ်ရှိ device နဲ့ scene တွေကို မဖျက်ပါဘူး။ Mobile app က GET response အသစ်ကို ပြန်ဖတ်ပြီး layout အဟောင်းကို အစားထိုးပါ။ Room နဲ့ group နှစ်မျိုးလုံးအောက်က ID တွေကို မှတ်ထားပြီး Other controls ထဲမှာ ထပ်မပြပါနဲ့။

## စမ်းသပ်ရန်

- Meeting Room မှာ Lamp ကို TV၊ Aircon နဲ့အတူ တစ်ကြိမ်သာ ပြပါ။ Bedroom မှာ group မရှိလည်း Fan ပေါ်ရပါမယ်။ Other controls မှာ Doorbell တစ်ခုသာ ပေါ်ရပါမယ်။

- Backend မှာ `20261218010000_aquara_mobile_group` နဲ့ `20261218120000_aquara_mobile_room` migration နှစ်ခုလုံး ရှိရပါမယ်။
- Meeting Room မှာ TV နဲ့ Aircon သီးခြားပေါ်ပြီး Living Room ရဲ့ TV နဲ့ မရောကြောင်း စစ်ပါ။ Menu နှိပ်ရင် နမူနာအရ သက်ဆိုင်ရာ `d1` သို့မဟုတ် `d3` ကိုသာ ပို့ရပါမယ်။
- အခန်းမသတ်မှတ်ထားတဲ့ group၊ group မရှိတဲ့ device၊ အဟောင်း API နဲ့ pagination တို့မှာ control မပျောက်၊ မထပ်ကြောင်း စစ်ပါ။
- Assign၊ Ungroup၊ Rename ပြီး refresh လုပ်ပါ။ တခြား unit ရဲ့ controls နဲ့ disabled controls တွေ မပေါ်ရပါ။ Offline controls တွေကို မူလအခန်းမှာ ဆက်ပြပြီး `available: false` ဖြစ်နေချိန် ခလုတ်ပိတ်ထားပါ။
