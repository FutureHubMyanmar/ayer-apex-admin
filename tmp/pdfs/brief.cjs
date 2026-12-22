const {chromium}=require(process.argv[2])
const table=(data)=>'<table>'+data.split('\n').map(row=>'<tr>'+row.split('|').map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table>'
const page=(n,tag,title,body)=>`<section><header>SKY HAVEN &nbsp; / &nbsp; PROPERTY MANAGEMENT <span>${tag}</span></header><h1>${title}</h1>${body}<footer>BUSINESS REPORTS &nbsp; / &nbsp; PROPOSAL <span>0${n} &nbsp; / &nbsp; 03</span></footer></section>`
let html=`<!doctype html><meta charset=utf-8><title>Sky Haven | Business Reports</title><style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;color:#183448;font:15px/1.85 Arial,"Myanmar Text";-webkit-print-color-adjust:exact}section{position:relative;height:296.9mm;padding:46px 55px;break-after:page;border-top:9px solid #14796f}section:last-child{break-after:auto}header,footer{font:bold 12px Arial;letter-spacing:1.4px;color:#16766c}span{float:right}footer{position:absolute;bottom:36px;left:55px;right:55px;border-top:1px solid #bccdcf;padding-top:15px;color:#546d79}h1{font-size:29px;margin:30px 0 10px}h2{font:bold 19px Arial;color:#11756c;margin:26px 0 10px}table{width:100%;border-collapse:collapse;font-size:14px}td{border-bottom:1px solid #d4e1e2;padding:10px 9px}td:first-child{width:34%;font-weight:bold}aside{background:#eaf5f2;padding:17px 21px;border-left:4px solid #14796f;margin:20px 0}p{margin:10px 0}.k td{text-align:right;font-size:16px;padding:11px}.k td:first-child{text-align:left;width:40%}.k tr:first-child{background:#183448;color:white}.k tr:last-child td:last-child{color:#ae442f}b{color:#10675f}section:nth-of-type(2) td{padding:5px 8px}section:nth-of-type(3) td{padding:7px 9px}section:not(:first-of-type) h2{margin-top:17px}section:not(:first-of-type) aside{margin:14px 0;padding:12px 17px}</style>`
html+=page(1,'MANAGEMENT','လုပ်ငန်းအစီရင်ခံစာ အဆိုပြုချက်',`
<p>လက်ရှိ Reports မီနူးတွင် ငွေလက်ခံမှု၊ အခန်းနေထိုင်မှု၊ ပြုပြင်ထိန်းသိမ်းမှုနှင့် ဧည့်သည်မှတ်တမ်းတို့ကို ကြည့်နိုင်ပါသည်။ စီမံခန့်ခွဲရေးအဖွဲ့အတွက် အောက်ပါ အစီရင်ခံစာ ၅ မျိုးကို ဦးစားပေး အကြံပြုထားပါသည်။</p>
<h2>01 &nbsp; Priority reports</h2>
${table(`01 &nbsp; Executive Summary|လစဉ် ကောက်ခံရငွေ၊ အသုံးစရိတ်၊ လူနေအခန်းနှုန်းနှင့် ပြုပြင်မှုရလဒ်ကို ယခင်လနှင့် နှိုင်းယှဉ်ပြီး အရေးကြီးဆုံးကိစ္စကို ရွေးနိုင်မည်။
02 &nbsp; Income & Expenses|ဝန်ဆောင်မှုအလိုက် ရငွေနှင့် အမျိုးအစားအလိုက် အသုံးစရိတ်ကိုကြည့်ပြီး မည်သည့်စရိတ်ကို ပြန်စစ်ရမည်ဟု ဆုံးဖြတ်နိုင်မည်။
03 &nbsp; Receivables Aging|အခန်းအလိုက် ပေးရန်ကျန်ငွေကို ရက်မစေ့သေး၊ ရက်ကျော် ၁–၃၀၊ ၃၁–၆၀၊ ၆၁–၉၀ နှင့် ရက် ၉၀ ကျော်ဟု ခွဲပြီး ဦးစားပေးဆက်သွယ်နိုင်မည်။
04 &nbsp; Collection Rate|တစ်လတည်းထုတ်သော ဘေလ်များအတွက် လကုန်အထိ ကောက်ခံရရှိသည့် ရာခိုင်နှုန်းကိုကြည့်ပြီး ငွေကောက်ခံမှု တိုးတက်လာသလား သိနိုင်မည်။
05 &nbsp; Tower Comparison|တာဝါအလိုက် လူနေအခန်းနှုန်း၊ ကောက်ခံရရှိနှုန်းနှင့် အခန်း ၁၀၀ လျှင် ပြုပြင်ရန် တောင်းဆိုမှုအရေအတွက်ကို နှိုင်းယှဉ်နိုင်မည်။`)}
<h2>02 &nbsp; Reporting schedule</h2>
<p><b>နေ့စဉ်</b> &nbsp; လက်ခံရငွေ၊ သတ်မှတ်ရက်ကျော်သည့်အလုပ်နှင့် ထွက်ချိန်မမှတ်ရသေးသော ဧည့်သည်များကို စစ်ဆေးရန်။</p>
<p><b>အပတ်စဉ်</b> &nbsp; ကြွေးကျန်ကြာမြင့်သော အခန်းများနှင့် ထပ်တလဲလဲဖြစ်သော ပြဿနာများကို တာဝန်ခွဲပေးရန်။</p>
<p><b>လစဉ်နှင့် သုံးလတစ်ကြိမ်</b> &nbsp; တာဝါအလိုက် ရလဒ်ကို သုံးသပ်ပြီး လာမည့်ကာလအတွက် အသုံးစရိတ်နှင့် ဝန်ထမ်းအင်အားကို စီစဉ်ရန်။</p>
<aside>နှစ်ချုပ်တွင် လအလိုက် အပြောင်းအလဲကို ဖော်ပြပြီး ယခင်နှစ်၏ အလားတူကာလနှင့် နှိုင်းယှဉ်ပါ။</aside>`)
html+=page(2,'REPORT CATALOGUE','ဌာနအလိုက် အသုံးပြုနိုင်မည့် အစီရင်ခံစာများ',`
<h2>Finance & Accounting</h2>
${table(`Revenue & Payments|ထိန်းသိမ်းခ၊ ရေ၊ မီး၊ ကားပါကင်၊ EV နှင့် ကြိုတင်စာရင်းသွင်းခတို့ကို ခွဲပြရန်။ ငွေသား၊ ဘဏ်နှင့် မိုဘိုင်းမှ လက်ခံရငွေကို စာရင်းတိုက်ရန်။
Balances & Adjustments|အခန်းအလိုက် တောင်းခံငွေ၊ ပေးပြီးငွေ၊ ကျန်ငွေ၊ နောက်ကျကြေးနှင့် ပြန်အမ်းငွေကို သီးခြားဖော်ပြရန်။
Expenses & Cash Flow|ကုန်ကျစရိတ်ကို အမျိုးအစားနှင့် ပစ္စည်းပေးသွင်းသူအလိုက် စစ်ရန်။ ကာလအတွင်း အမှန်တကယ် ငွေဝင်ငွေထွက်ကို တွက်ရန်။`)}
<h2>Property & Operations</h2>
${table(`Residents & Units|တာဝါနှင့် အထပ်အလိုက် လူနေခန်း၊ အခန်းလွတ်၊ အိမ်ရှင်နှင့် အိမ်ငှားအချိုး၊ မိသားစုဝင်ဦးရေနှင့် ပြောင်းဝင်ပြောင်းထွက်မှုကို ဖော်ပြရန်။
Maintenance|ပြုပြင်စရိတ်၊ နည်းပညာဝန်ထမ်းအလိုက် ပြီးစီးမှု၊ ကြန့်ကြာမှုနှင့် ကြိုတင်ထိန်းသိမ်းရမည့် အလုပ်များကို စစ်ရန်။
Complaints|တိုင်ကြားမှုများကို အကြောင်းအရာနှင့် ဖြေရှင်းပြီးစီးမှုအလိုက် ခွဲပြီး ထပ်မံဖြစ်ပွားသော ပြဿနာများကို ဖော်ထုတ်ရန်။
Utilities & Services|ရေ၊ မီး၊ အင်တာနက်နှင့် ဖျော်ဖြေရေး ဘေလ်များကို လအလိုက်ကြည့်ရန်။ ကားပါကင်၊ EV နှင့် အများသုံးနေရာများ၏ အသုံးပြုမှုနှင့် ရငွေကို နှိုင်းယှဉ်ရန်။`)}
<h2>Security & Staffing</h2>
${table(`Visitors & Access|ဧည့်သည်အဝင်အထွက်၊ အများဆုံးလာချိန်၊ ထွက်ချိန်မှတ်တမ်းကျန်သူ၊ ဧည့်ကား၊ ပစ္စည်းပို့ဆောင်မှုနှင့် ဝင်ခွင့်မှတ်တမ်းများကို ပြန်စစ်ရန်။
Attendance & Workload|အလုပ်ချိန်ဇယားနှင့် တက်ရောက်ချိန်ကို တိုက်စစ်ပြီး နောက်ကျမှု၊ ပျက်ကွက်မှု၊ တာဝန်ပမာဏနှင့် ပြီးစီးမှုကို သုံးသပ်ရန်။`)}
<aside><b>အဆိုပြုထားသော ထုတ်ယူပုံ</b> &nbsp; ရက်အပိုင်းအခြား၊ တာဝါ၊ အထပ်၊ အခန်းအလိုက် စစ်ထုတ်နိုင်ရန်။ မြန်မာ၊ အင်္ဂလိပ် နှစ်ဘာသာဖြင့် PDF နှင့် Excel ထုတ်ရန်။ ပုံနှိပ်မူတွင် ကုမ္ပဏီအမှတ်တံဆိပ်၊ ပြုစုသူ၊ စစ်ဆေးသူနှင့် အတည်ပြုသူ ထည့်ရန်။ သတ်မှတ်ချိန်အလိုက် အလိုအလျောက် ထုတ်ယူနိုင်ရန်။</aside>`)
html+=page(3,'MAX RESIDENCE   /   DEC 2026','လစဉ်လုပ်ငန်းရလဒ် အနှစ်ချုပ်',`
<aside><b>နမူနာစာရင်း</b> &nbsp; ကိန်းဂဏန်းအားလုံးကို ရှင်းလင်းပြသရန် ဖန်တီးထားပါသည်။ ငွေပမာဏကို ကျပ်သန်းဖြင့် ဖော်ပြထားပါသည်။</aside>
<div class=k>${table(`ညွှန်းကိန်း|ဒီဇင်ဘာ|နိုဝင်ဘာ|အပြောင်းအလဲ
လအတွင်း တောင်းခံငွေ|150|140|+7.1%
ယင်းဘေလ်များမှ ရငွေ|138|125|+10.4%
ပေးချေပြီး အသုံးစရိတ်|45|48|−6.3%
အသားတင် ငွေပိုလျှံမှု|93|77|+20.8%
ယင်းဘေလ်များမှ ကျန်ငွေ|12|15|−20.0%
ကောက်ခံရရှိနှုန်း|92%|89.3%|+2.7 pp
လူနေအခန်းနှုန်း|87%|84%|+3 pp
ပြုပြင်မှု ပြီးစီးနှုန်း|94%|96%|−2 pp`)}</div>
<p style="font-size:13px">pp သည် ရာခိုင်နှုန်းနှစ်ခု၏ ခြားနားချက်ဖြစ်သည်။ ဤနမူနာတွင် ယခင်လကြွေးဆပ်ငွေ၊ ပြန်အမ်းငွေနှင့် အခြားငွေအဝင်အထွက်များ မရှိဟု ယူဆထားသည်။</p>
<h2>Management review</h2>
<p><b>ငွေကောက်ခံရေး</b> &nbsp; ဒီဇင်ဘာဘေလ်များမှ ကျပ် ၁၂ သန်း ကျန်ရှိသည်။ ငွေစာရင်းဌာနက ပေးချေရမည့်ရက်ကို စစ်ပြီး ရက်ကျော်သည့်အခန်းများကို ဦးစားပေး ဆက်သွယ်သင့်သည်။</p>
<p><b>ပြုပြင်ထိန်းသိမ်းရေး</b> &nbsp; ပြီးစီးနှုန်း ၉၆% မှ ၉၄% သို့ ကျဆင်းသည်။ တာဝန်ခံက မပြီးသေးသည့်အလုပ်များကို အရေးပေါ်အဆင့်နှင့် စောင့်ဆိုင်းချိန်အလိုက် ခွဲပြီး လာမည့်အစည်းအဝေးတွင် တင်ပြသင့်သည်။</p>
<h2>Data requirements</h2>
<p>လစဉ် လူနေအခန်းနှုန်းကို နှိုင်းယှဉ်ရန် လကုန်အခြေအနေမှတ်တမ်း လိုသည်။ ဘတ်ဂျက်နှင့် လက်တွေ့ရလဒ်ကို တိုင်းရန် အတည်ပြုဘတ်ဂျက်နှင့် ရည်မှန်းချက်များ လိုသည်။ စာရင်းကိုင်အမြတ်အရှုံးတွက်ရန် သက်ဆိုင်ရာကာလ၏ ဝင်ငွေနှင့် စရိတ်စာရင်းများကို ထပ်မံစစ်ဆေးရန် လိုသည်။</p>`)
;(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{const p=await b.newPage();await p.setContent(html);console.log(await p.evaluate(()=>Array.from(document.querySelectorAll('footer'),f=>f.getBoundingClientRect().top-f.previousElementSibling.getBoundingClientRect().bottom)));await p.pdf({path:'output/pdf/Sky-Haven-Business-Reports-MM.pdf',preferCSSPageSize:true,printBackground:true})}finally{await b.close()}})()

