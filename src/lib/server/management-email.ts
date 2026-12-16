import { emailLogo } from "./email-logo";

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function managementEmail({ title, code, item, intro, fields, url }: {
  title: string;
  code: string;
  item: "booking" | "request" | "invoice";
  intro: string;
  fields: [string, string][];
  url: URL;
}) {
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("Invalid dashboard URL");
  const subject = "[Ayer Apex] " + title + " – " + code;
  const rows = fields.map(([label, value], index) => {
    const border = "border-top:1px solid " + (index ? "#ede5e8" : "#dbcdd3") + ";" +
      (index === fields.length - 1 ? "border-bottom:1px solid #dbcdd3;" : "");
    const emphasis = label === "Status" ? "font-weight:bold;color:#a1173d;" : index ? "" : "font-weight:bold;";
    return `<tr>
      <th scope="row" width="30%" align="left" valign="top" style="width:30%;text-align:left;padding:11px 12px 11px 0;${border}color:#695661;font-size:15px;line-height:22px;font-weight:normal;">${escape(label)}</th>
      <td align="left" valign="top" style="padding:11px 0;${border}font-size:15px;line-height:22px;overflow-wrap:anywhere;word-wrap:break-word;${emphasis}">${escape(value).replace(/\r?\n/g, "<br>")}</td>
    </tr>`;
  }).join("");
  return {
    subject,
    text: [title, "", "Dear Management Team,", intro, "", ...fields.map(([k, v]) => k + ": " + v),
      "", "Review " + item + ": " + url.href, "", "Best regards,", "Ayer Apex Management Team",
      "", "This is an automated email. Please do not reply."].join("\n"),
    html: `<!doctype html>
<html lang="en" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>${escape(subject)}</title>
  <!--[if mso]>
  <xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml>
  <![endif]-->
  <style>
    body,table,td,th,p,h1 { margin:0; padding:0; }
    table { border-spacing:0; border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }
    @media only screen and (max-width:540px) {
      .brand-cell, .title-cell { display:block !important; width:100% !important; text-align:center !important; border:0 !important; padding:0 !important; }
      .brand-cell img { margin:0 auto !important; width:126px !important; height:70px !important; }
      .title-cell { padding-top:15px !important; }
      .brand-header { padding-top:19px !important; padding-bottom:21px !important; }
      .outside { padding:12px 8px !important; }
      .inset { padding-left:20px !important; padding-right:20px !important; }
      .details th { width:36% !important; padding-right:8px !important; }
      .details th, .details td { font-size:14px !important; line-height:21px !important; }
      h1 { font-size:25px !important; line-height:32px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;width:100%;background-color:#f5f3f4;color:#332730;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#f5f3f4;mso-hide:all;">${escape(intro)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f3f4" style="width:100%;background-color:#f5f3f4;">
    <tr>
      <td class="outside" align="center" valign="top" style="padding:32px 16px;">
        <!--[if mso]><table role="presentation" width="620" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
        <table role="presentation" width="100%" align="center" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:620px;background-color:#ffffff;">
          <tr>
            <td class="inset brand-header" align="left" bgcolor="#471a2c" style="padding:25px 36px;background-color:#471a2c;border-top:4px solid #af163e;font-family:Arial,Helvetica,sans-serif;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;width:100%;">
                <tr>
                  <td class="brand-cell" align="left" valign="middle" width="144" style="width:144px;padding:0 24px 0 0;vertical-align:middle;">
                    <img src="${emailLogo}" width="144" height="80" alt="Ayer Apex" style="display:block;width:144px;height:80px;border:0;outline:none;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-weight:bold;font-size:19px;line-height:25px;">
                  </td>
                  <td class="title-cell" align="left" valign="middle" style="vertical-align:middle;padding:0 0 0 27px;border-left:1px solid #926277;color:#ffffff;font-family:Arial,Helvetica,sans-serif;">
                    <h1 style="margin:0;color:#ffffff;font-size:30px;font-weight:bold;line-height:37px;">${escape(title)}</h1>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="inset" align="left" style="padding:27px 36px 26px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:25px;color:#332730;">
              <p style="margin:0 0 12px;">Dear Management Team,</p>
              <p style="margin:0;">${escape(intro)}</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="17" style="font-size:1px;line-height:17px;height:17px;">&nbsp;</td></tr></table>
              <table class="details" aria-label="${escape(title)} details" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;color:#332730;">
                ${rows}
              </table>
              <p style="margin:21px 0 20px;">Please review the ${escape(item)} in the <a href="${escape(url.href)}" style="font-weight:bold;color:#a1173d;">web portal</a>.${item === "request" ? " If you approve it, assign a technician." : ""}</p>
              <p style="margin:0;">Best regards,<br><strong style="color:#471a2c;">Ayer Apex</strong><br><span style="font-size:14px;line-height:20px;color:#695661;">Management Team</span></p>
            </td>
          </tr>
          <tr>
            <td class="inset" align="left" bgcolor="#faf7f8" style="padding:16px 36px;border-top:1px solid #ede5e8;background-color:#faf7f8;font-family:Arial,Helvetica,sans-serif;color:#705e67;font-size:13px;line-height:20px;">This is an automated email. Please do not reply.</td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`,
  };
}
