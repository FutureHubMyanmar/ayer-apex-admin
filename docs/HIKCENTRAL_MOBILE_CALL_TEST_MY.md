# HikCentral Mobile မှာ ဂိတ် call လက်ခံစမ်းသပ်နည်း

PC ရဲ့ HikCentral Control Client မှာ ring ဝင်ပြီး ဖြေလို့ရနေတဲ့ `DS-KV6113-WPE1(C)` ဂိတ်စက်ကို ဖုန်းက **HikCentral Mobile** app မှာ စမ်းပါ။ လက်ရှိ **All-Day Call Schedule Template for Call Center** ကို သုံးပါ။ ဒီစမ်းသပ်မှုအတွက် Hik-Connect Team account မလိုပါ။

ရုံး Wi-Fi ကို သုံးတာက HikCentral Mobile app ကို လက်ရှိ HikCentral server နဲ့ စမ်းချိတ်ဖို့ပါ။ ရုံးပြင်ပကနေ အဲဒီ app သုံးမယ်ဆိုရင် ဖုန်းက HikCentral server ကို VPN သို့မဟုတ် HikCentral အတွက် ပြင်ဆင်ထားတဲ့ WAN လိပ်စာကနေ ရောက်နိုင်ရပါမယ်။ **Sky Haven app** ရဲ့ project-server ချိတ်ဆက်ပုံကို [Sky Haven server မှတစ်ဆင့် ချိတ်ဆက်ပုံ](HIKCENTRAL_MOBILE_INTERCOM.md#sky-haven-server-relay) မှာ ကြည့်ပါ။ [HikCentral WAN လမ်းညွှန်](https://enpinfo.hikvision.com/hkwsen/unzip/20230830144955_12918_doc/GUID-E3A713A8-BC04-4E31-A287-C6E990E2F070.html)

## ၁။ ဖုန်းမှာ HikCentral Mobile ထည့်ပါ

1. PC မှာ HikCentral Professional Web Client ရဲ့ **login page** ကိုဖွင့်ပြီး **Mobile Client download QR** ကို ဖုန်းနဲ့ scan လုပ်ပါ။ [HikCentral Mobile ရယူနည်း](https://enpinfo.hikvision.com/hkwsen/unzip/20250423135944_00464_doc/HikCentral%20Professional%20V3.0.0%20Web%20Client_User%20Manual_V3.0.0_20250328.pdf#page=33)
2. ဖုန်းကို HikCentral server သို့ ချိတ်နိုင်တဲ့ ရုံး Wi-Fi နဲ့ ချိတ်ပါ။ ဖုန်း browser မှာ PC သုံးနေတဲ့ HikCentral Web Client လိပ်စာကို ဖွင့်ပြီး login စာမျက်နှာပေါ်လား စစ်ပါ။
3. App ထဲမှာ PC Control Client သုံးတဲ့ **HikCentral server address** နဲ့ **HikCentral user account** ထည့်ပြီး login ဝင်ပါ။ စနစ်မှတ်တမ်းမှာ server လိပ်စာက `https://192.168.16.150` ပါ။ PC မှာ သုံးနေတဲ့လိပ်စာနဲ့ port ကို အရင်တိုက်စစ်ပါ။
4. ဖုန်းက permission တောင်းရင် **Notifications** နဲ့ **Microphone** ကို Allow လုပ်ပါ။

## ၂။ HikCentral Web Client မှာ call လက်ခံသူ စစ်ပါ

1. **System Configuration → Calling Settings → Call Recipient** ကိုဖွင့်ပါ။ တချို့ version တွေမှာ **Video Intercom → Basic Configuration → Call Recipient** အောက်မှာ တွေ့နိုင်ပါတယ်။
2. ဖုန်းထဲ login ဝင်ထားတဲ့ user ကို ရွေးပါ။ လက်ခံမယ့် စက်အဖြစ် `DS-KV6113-WPE1(C)` (`192.168.16.53`) ပါလား၊ **Receiving Schedule** က စမ်းမယ့်အချိန်ကို လွှမ်းခြုံလား စစ်ပါ။ လိုရင် **Add** နဲ့ test user ကို ထည့်ပါ။
3. **Call Parameters** မှာ **Receive Calls** ဖွင့်ထားလား စစ်ပါ။ [Call recipient လမ်းညွှန်](https://enpinfo.hikvision.com/hkwsen/unzip/20230830144955_12918_doc/GUID-22CF9CC8-C3C7-43AF-A925-E684F1B8820B.html) · [HikCentral V3.0.1 Web Client လမ်းညွှန်](https://enpinfo.hikvision.com/hkwsen/unzip/20260306103729_84706_doc/index.html)

## ၃။ Bell နှိပ်ပြီး ဖုန်းမှာ ဖြေပါ

1. ပထမဆုံးစမ်းချိန်မှာ **HikCentral Mobile** app ကို ဖွင့်ထားပါ။ ဂိတ်က bell ကို တစ်ချက်နှိပ်ပြီး ဖုန်းဘက်ကပဲ **Answer** နှိပ်ပါ။
2. ဖုန်းမှာ ဂိတ်ဗီဒီယို မြင်ရလား၊ ဂိတ်ဘက်ကအသံကို ဖုန်းမှာ ကြားရလား၊ ဖုန်းကပြောတာကို ဂိတ် speaker မှာ ကြားရလား တစ်ချက်စီ စစ်ပါ။ ပြီးရင် **End Call** နှိပ်ပါ။
3. App ဖွင့်ထားချိန် ရပြီဆိုရင် screen lock ချပြီး bell တစ်ခေါက် ထပ်နှိပ်ပါ။ Ring သို့မဟုတ် call notification ပေါ်လား မှတ်ပါ။ [HikCentral Mobile intercom features](https://www.hikvision.com/content/dam/hikvision/pt-br/data-sheets/HikCentral-Professional-Mobile-Client-_Feature_20200720.PDF#page=13)

| တွေ့ရတဲ့အခြေအနေ | အရင်စစ်ရမယ့်အချက် |
| --- | --- |
| ဖုန်းမှာ login မဝင်နိုင် | ဖုန်း browser က HikCentral login page ကို ဖွင့်လို့ရလား၊ server address နဲ့ port မှန်လား စစ်ပါ။ |
| PC မှာ ring ဝင်ပြီး ဖုန်းမှာ တိတ်နေ | ဖုန်းထဲက login user၊ **Call Recipient** စာရင်း၊ ဂိတ်စက်နဲ့ receiving schedule ကို တိုက်စစ်ပါ။ App ကို ဖွင့်ထားပြီး တစ်ခေါက်စမ်းပါ။ |
| App ဖွင့်ထားချိန်ဝင်ပြီး lock ချထားချိန် တိတ်နေ | ဖုန်း **Settings → Notifications → HikCentral Mobile** မှာ notification ခွင့်ပြုထားလား စစ်ပါ။ |
| ဗီဒီယိုမပေါ်၊ အသံတစ်ဖက်ပဲရ | App မှာ အဲဒီဂိတ်ရဲ့ **Live View** ဖွင့်လို့ရလား စမ်းပါ။ ဖုန်း microphone permission နဲ့ call ထဲက mute ကို စစ်ပါ။ |

စမ်းပြီးရင် **Ring / Answer / Video / ဂိတ် → ဖုန်း အသံ / ဖုန်း → ဂိတ် အသံ / End Call / Screen lock မှာ ring** ကို အမှတ်ခြစ်မှတ်ပါ။ ဒီရလဒ်က HikCentral Mobile app ရဲ့ အလုပ်လုပ်ပုံကို အတည်ပြုပေးပါမယ်။
