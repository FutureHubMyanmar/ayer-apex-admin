# Mobile • Aqara rooms and groups

**Hub → Room → Group → Controls** အစဉ်အတိုင်း ပြပါ။ `condoUnitId` က A-1001 လို နေထိုင်ခွင့်ရှိတဲ့ unit ကို သတ်မှတ်ပါတယ်။ `mobileRoom` က အဲဒီ unit အတွင်းမှာ ပြမယ့် အခန်းအမည်ဖြစ်ပြီး access permission ကို မပြောင်းပါဘူး။

```text
A-1001 hub
  Meeting Room
    TV       [Menu] [volup] [voldown] [power]
    Aircon   [Meeting Room AC]
  Living Room
    TV       [Menu]
  Other controls
    Lamp     [On / Off]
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
      {"name": "Living Room", "groups": [
        {"name": "TV", "buttons": [
          {"deviceId": "d3", "name": "Menu", "controlType": "scene"}
        ]}
      ]}
    ],
    "devices": [
      {"id": "d1", "name": "Menu", "mobileRoom": "Meeting Room", "mobileGroup": "TV", "controlType": "scene"},
      {"id": "d2", "name": "volup", "mobileRoom": "Meeting Room", "mobileGroup": "TV", "controlType": "scene"},
      {"id": "ac1", "name": "Meeting Room AC", "mobileRoom": "Meeting Room", "mobileGroup": "Aircon", "controlType": "cooling"},
      {"id": "d3", "name": "Menu", "mobileRoom": "Living Room", "mobileGroup": "TV", "controlType": "scene"},
      {"id": "d6", "name": "Lamp", "mobileRoom": null, "mobileGroup": null, "controlType": "on-off", "stateKnown": true, "state": false}
    ]
  }]
}
```

### Mobile UI ချိတ်ဆက်ပုံ

1. Hub တစ်ခုချင်းစီအတွက် `devices[]` ကို `id` နဲ့ ရှာနိုင်အောင် map တည်ဆောက်ပါ။ `rooms[].groups[].buttons[]` ကို API အစဉ်အတိုင်း ပြပါ။ Room နဲ့ group အမည်တွေက စာလုံးအကြီးအသေး ကွဲရင် သီးခြားဖြစ်ပါတယ်။
2. `room.name` က `null` ဖြစ်ရင် အခန်းမသတ်မှတ်ထားတဲ့ group တွေပါ။ အခန်းခေါင်းစဉ်မပါဘဲ group တွေကို ဆက်ပြပါ။ `mobileGroup` မရှိတဲ့ device တွေက `rooms[]` ထဲ မပါပါဘူး။
3. Button စာသားကို `button.name` မှယူပါ။ `button.deviceId` နဲ့ အဲဒီ Hub ရဲ့ device ကိုတွဲပြီး state၊ cooling၊ command ကို device အပြည့်အစုံမှယူပါ။ `Meeting Room / TV / Menu` နဲ့ `Living Room / TV / Menu` တို့ကို ID နဲ့ ခွဲပါ။ ID မတွေ့တဲ့ button၊ အလွတ်ဖြစ်နေတဲ့ group နဲ့ room ကို ဖျောက်ပါ။
4. အဟောင်းတွေအတွက် Hub အောက်မှာ `groups[]` ကိုလည်း ပို့ပါတယ်။ ဥပမာ `Meeting Room / TV` ဆိုတဲ့ group name နဲ့ အလားတူ `buttons[]` ပါပါတယ်။ **`rooms` ရှိရင် `groups` ကို ထပ်မပြပါနဲ့။** Server အဟောင်းမှာ `rooms` မပါရင်သာ `groups` ကိုသုံးပါ။
5. ပြပြီးသား ID တွေကို မှတ်ပြီး ကျန်တဲ့ devices ကို **Other controls** အောက်မှာ တစ်ကြိမ်စီ ပြပါ။ Layout နှစ်မျိုးလုံး မပါရင် မူလ device စာရင်းကို ပြပါ။
6. Refresh လုပ်ရင် စာရင်းအဟောင်းကို အစားထိုးပါ။ Resident၊ unit သို့မဟုတ် Hub ပြောင်းရင် အဟောင်းကို ရှင်းပါ။ Server က resident အတွက် ဖွင့်ထားပြီး အသုံးပြုနိုင်တဲ့ controls တွေကိုပဲ ပို့ပါတယ်။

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
3. ရှိပြီးသား group ကို အခန်းပြောင်းဖို့ **Select group** နှိပ်ပြီး Room name ပြင်ကာ **Assign group** နှိပ်ပါ။ ရွေးထားတဲ့ controls တွေကိုသာ ပြောင်းပေးပါတယ်။ **Ungroup** က ရွေးထားတဲ့ controls ရဲ့ `mobileRoom` နဲ့ `mobileGroup` နှစ်ခုလုံး ရှင်းပေးပါတယ်။

## စမ်းသပ်ရန်

- Backend မှာ `20261218010000_aquara_mobile_group` နဲ့ `20261218120000_aquara_mobile_room` migration နှစ်ခုလုံး ရှိရပါမယ်။
- Meeting Room မှာ TV နဲ့ Aircon သီးခြားပေါ်ပြီး Living Room ရဲ့ TV နဲ့ မရောကြောင်း စစ်ပါ။ Menu နှိပ်ရင် နမူနာအရ သက်ဆိုင်ရာ `d1` သို့မဟုတ် `d3` ကိုသာ ပို့ရပါမယ်။
- အခန်းမသတ်မှတ်ထားတဲ့ group၊ group မရှိတဲ့ device၊ အဟောင်း API နဲ့ pagination တို့မှာ control မပျောက်၊ မထပ်ကြောင်း စစ်ပါ။
- Assign၊ Ungroup၊ Rename ပြီး refresh လုပ်ပါ။ တခြား unit ရဲ့ controls၊ offline နဲ့ disabled controls တွေ မပေါ်ရပါ။
