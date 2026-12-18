import { emailLogo } from "./email-logo";
import { bottomWave, topWave, towers } from "./invoice-art";

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type InvoiceView = {
  demo: boolean;
  code: string;
  url: URL;
  unit: string;
  resident: string;
  issued: string;
  due: string;
  items: { name: string; reading?: string; quantity: number; price: string; amount: string }[];
  total: string;
  payment: [string, string][];
};

export function invoiceTemplate({ demo, code, url, unit, resident, issued, due, items, total, payment }: InvoiceView) {
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("Invalid dashboard URL");
  const status = demo ? "Paid (demo)" : "Paid";
  const notice = demo ? "This is a simulated payment. No money was transferred." : "";
  const subject = "[Ayer Apex] " + (demo ? "Demo invoice payment" : "Invoice paid") + " – " + code;
  const details = [["Resident", resident], ["Unit number", unit], ["Issue date", issued], ["Due date", due]];
  const table = 'width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-spacing:0;table-layout:fixed"';
  const muted = "color:#765e61;font-size:13px;font-weight:normal";
  const cell = "padding:13px 9px;border-bottom:1px solid #eedee0";
  const wave = (src: string) => `<img width="640" alt="" src="${src}" style="display:block;width:100%;height:auto;border:0">`;
  const rows = items.map(item => `<tr>
    <th align="left" scope="row" style="${cell}">${escape(item.name)}
      ${item.reading ? `<div style="${muted}">Meter reading · ${escape(item.reading)}</div>` : ""}
      <div class="compact" style="display:none;mso-hide:all;${muted}">${item.quantity} × ${escape(item.price)}</div>
    </th>
    <td class="wide" align="center" style="${cell}">${item.quantity}</td>
    <td class="wide" align="right" style="${cell}">${escape(item.price)}</td>
    <td align="right" style="${cell};font-weight:bold">${escape(item.amount)}</td>
  </tr>`).join("");
  return {
    subject,
    text: [subject, "Status: " + status, notice, ...details.map(([k,v]) => k + ": " + v), "",
      ...items.map(i => i.name + (i.reading ? " (Meter reading: " + i.reading + ")" : "") +
        " — " + i.quantity + " × " + i.price + " = " + i.amount),
      "Invoice total: " + total, "", ...payment.map(([k,v]) => k + ": " + v),
      "", "Review invoice: " + url.href, "Ayer Apex Management Team"].join("\n"),
    html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(subject)}</title>
<style>
@media only screen and (max-width:580px){
  .outside{padding:8px!important}.inside{padding:14px!important}
  .wide{display:none!important}.compact{display:block!important}
  .brand{width:26%!important}.scene{width:38%!important}
  h1{font-size:clamp(15px,4.9vw,24px)!important}.number{font-size:clamp(10px,3.2vw,14px)!important}
  .total{font-size:18px!important}.charges{font-size:13px!important}.amount{width:38%!important}
}
</style></head>
<body style="margin:0;background:#f6f3f3;font:14px/1.5 Arial,Helvetica,sans-serif;color:#301e22;overflow-wrap:anywhere">
<table role="presentation" ${table}><tr><td class="outside" align="center" style="padding:26px 12px">
<!--[if mso]><table role="presentation" width="640"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:640px;width:100%;table-layout:fixed;border:1px solid #efd1d4;border-radius:22px;overflow:hidden;box-shadow:0 8px 30px #52141b10">
<tr><td bgcolor="#ae000c" style="border-radius:21px 21px 0 0">
  <table role="presentation" ${table}><tr>
    <td class="brand" width="25%" align="center"><img alt="Ayer Apex" src="${emailLogo}" width="110" style="display:block;width:75%;max-width:110px;color:white"></td>
    <td align="left" style="padding:4px 0;color:white">
      <div style="border-left:1px solid #ff939b;padding-left:9%">
        <h1 style="font-size:29px;line-height:1.25;margin:0 0 4px">Bill Invoice</h1>
        <div class="number" style="font-size:16px">${escape(code)}</div>
      </div>
    </td>
    <td class="scene" width="40%" valign="bottom"><img width="256" alt="" src="${towers}" style="display:block;width:100%;border-radius:0 21px 0 0"></td>
  </tr></table>
</td></tr>
<tr><td>${wave(topWave)}</td></tr>
<tr><td class="inside" style="padding:10px 30px 0">
  <table role="presentation" ${table}><tr>
    <td style="font-size:18px;font-weight:bold">Invoice details</td>
    <td align="right" width="42%"><span style="display:inline-block;background:#ffebed;color:#ac0012;padding:4px 15px;border-radius:18px;font-weight:bold">✓ ${status}</span></td>
  </tr></table>
  ${notice ? `<p style="color:#ac0012;font-weight:bold">${notice}</p>` : ""}
  <table role="presentation" ${table}>
  ${details.map(([label,value],i) => `${i%2 ? "" : "<tr>"}<td valign="top" style="padding:13px 6px 0 0;font-size:16px;font-weight:bold">
    <div style="${muted}">${label}</div>${escape(value)}</td>${i%2 ? "</tr>" : ""}`).join("")}
  </table>
  <div style="height:22px"></div>
  ${items.length ? `<table class="charges" aria-label="Invoice charges" ${table}>
    <thead><tr bgcolor="#b80015" style="color:white;font-size:13px">
      <th align="left" style="padding:10px 9px;border-radius:9px 0 0 0">Particulars</th>
      <th class="wide" width="9%">Qty</th>
      <th class="wide" width="24%" align="right" style="padding-right:9px">Unit price</th>
      <th class="amount" width="26%" align="right" style="padding-right:9px;border-radius:0 9px 0 0">Amount</th>
    </tr></thead><tbody>${rows}</tbody></table>` : ""}
  <table role="presentation" ${table}><tr bgcolor="#ffe6e9" style="color:#9d0012;font-weight:bold">
    <td width="36%" style="padding:15px 10px;border-radius:0 0 0 10px">Invoice total</td>
    <td class="total" align="right" style="padding:15px 10px;font-size:23px;border-radius:0 0 10px 0">${escape(total)}</td>
  </tr></table>
  <h2 style="margin:23px 0 8px;font-size:18px">Payment details</h2>
  <table ${table}>${payment.map(([label,value]) => `<tr>
    <th align="left" width="42%" scope="row" style="padding:4px 0;${muted}">${label}</th>
    <td align="right" style="padding:4px 0;font-weight:bold">${escape(value)}</td>
  </tr>`).join("")}</table>
  <div align="center" style="padding:21px 0 12px"><a href="${escape(url.href)}" style="display:inline-block;background:#be0012;color:white;text-decoration:none;border:12px solid #be0012;border-width:12px 35px;border-radius:9px;font-weight:bold">Review invoice</a></div>
  <div align="center" style="${muted}">Ayer Apex Management Team</div>
</td></tr>
<tr><td>${wave(bottomWave)}</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`,
  };
}
