import { emailLogo } from "./email-logo";
import { topWave, towers } from "./invoice-art";

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export const emailHeaderStyles = `@media only screen and (max-width:580px){
  .brand{width:26%!important}.scene{width:38%!important}
  .mail-title{font-size:clamp(15px,4.9vw,24px)!important}.number{font-size:clamp(10px,3.2vw,14px)!important}
}`;

export function emailHeader(title: string, code: string) {
  const table = 'width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-spacing:0;table-layout:fixed"';
  return `<tr><td bgcolor="#ae000c" style="border-radius:21px 21px 0 0">
  <table role="presentation" ${table}><tr>
    <td class="brand" width="25%" align="center"><img alt="Ayer Apex" src="${emailLogo}" width="110" style="display:block;width:75%;max-width:110px;color:white"></td>
    <td align="left" style="padding:4px 0;color:white;line-height:1.5;overflow-wrap:anywhere">
      <div style="border-left:1px solid #ff939b;padding-left:9%">
        <h1 class="mail-title" style="font-size:29px;line-height:1.25;margin:0 0 4px">${escape(title)}</h1>
        <div class="number" style="font-size:16px">${escape(code)}</div>
      </div>
    </td>
    <td class="scene" width="40%" valign="bottom"><img width="256" alt="" src="${towers}" style="display:block;width:100%;border-radius:0 21px 0 0"></td>
  </tr></table>
</td></tr>
<tr><td><img width="640" alt="" src="${topWave}" style="display:block;width:100%;height:auto;border:0"></td></tr>`;
}
