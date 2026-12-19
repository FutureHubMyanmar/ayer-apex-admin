import { formatAppTime } from "@/lib/date-time";
import { emailHeader, emailHeaderStyles } from "./email-header";

type MaintenanceRequest = {
  id: string; code: string; category: string; description: string; createdAt: Date; status: string;
  unit: { unitNumber: string } | null;
};

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function maintenanceMessage(request: MaintenanceRequest, base: string) {
  const url = new URL("/dashboard/maintenance/" + encodeURIComponent(request.id), base);
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("Invalid dashboard URL");
  const unit = request.unit?.unitNumber.replace(/\s+/g, " ").trim().replace(/^(?:unit\s*#\s*|unit\s+|#\s*)/i, "");
  const unitNumber = unit ? "#" + unit : "Common area";
  const location = unit ? "Unit " + unitNumber : "a common area";
  const subject = "New service request for " + location;
  const status = request.status === "Pending" ? "Pending Approval" : request.status;
  const submitted = formatAppTime(request.createdAt, "DD MMM YYYY, hh:mm A");
  const description = request.description.replace(/\nRequested by [^\n]+ via mobile app$/, "");
  const intro = unit ? "A resident of " + location + " has submitted a new service request."
    : "A resident has submitted a new service request for a common area.";
  const introHtml = unit ? "A resident of <strong>" + escape(location) + "</strong> has submitted a new service request." : intro;
  const text = [
    subject, "", "Dear Management Team,", intro, "", "Request ID: " + request.code, "Unit number: " + unitNumber,
    "Category: " + request.category, "Description: " + description, "Submitted: " + submitted, "Status: " + status,
    "", "Please review the request in the Ayer Apex web portal. If you approve it, assign a technician.",
    url.href, "", "Best regards,", "Ayer Apex", "Ayer Apex Management System", "", "This is an automated email. Please do not reply.",
  ].join("\n");
  const html = `<!doctype html>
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
    ${emailHeaderStyles}
    @media only screen and (max-width:540px) {
      .outside { padding:12px 8px !important; }
      .inset { padding-left:20px !important; padding-right:20px !important; }
      .details th { width:36% !important; padding-right:8px !important; }
      .details th, .details td { font-size:14px !important; line-height:21px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;width:100%;background-color:#f5f3f4;color:#332730;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#f5f3f4;mso-hide:all;">A ${escape(request.category.toLowerCase())} request for ${escape(location)} is ${escape(status.toLowerCase())} in the Ayer Apex management portal.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f3f4" style="width:100%;background-color:#f5f3f4;">
    <tr>
      <td class="outside" align="center" valign="top" style="padding:32px 16px;">
        <!--[if mso]><table role="presentation" width="640" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
        <table role="presentation" width="100%" align="center" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:640px;background-color:#ffffff;border-collapse:separate;border-radius:22px 22px 0 0;">
          ${emailHeader("New service request", request.code)}
          <tr>
            <td class="inset" align="left" style="padding:27px 36px 26px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:25px;color:#332730;">
              <p style="margin:0 0 12px;">Dear Management Team,</p>
              <p style="margin:0;">${introHtml}</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="17" style="font-size:1px;line-height:17px;height:17px;">&nbsp;</td></tr></table>
              <table class="details" aria-label="Service request details" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;color:#332730;">
                <tr>
                  <th scope="row" width="30%" align="left" valign="top" style="width:30%;text-align:left;padding:11px 12px 11px 0;border-top:1px solid #dbcdd3;color:#695661;font-size:15px;line-height:22px;font-weight:normal;">Request ID</th>
                  <td align="left" valign="top" style="padding:11px 0;border-top:1px solid #dbcdd3;font-size:15px;line-height:22px;font-weight:bold;overflow-wrap:anywhere;">${escape(request.code)}</td>
                </tr>
                <tr>
                  <th scope="row" align="left" valign="top" style="text-align:left;padding:11px 12px 11px 0;border-top:1px solid #ede5e8;color:#695661;font-size:15px;line-height:22px;font-weight:normal;">Unit number</th>
                  <td align="left" valign="top" style="padding:11px 0;border-top:1px solid #ede5e8;font-size:15px;line-height:22px;">${escape(unitNumber)}</td>
                </tr>
                <tr>
                  <th scope="row" align="left" valign="top" style="text-align:left;padding:11px 12px 11px 0;border-top:1px solid #ede5e8;color:#695661;font-size:15px;line-height:22px;font-weight:normal;">Category</th>
                  <td align="left" valign="top" style="padding:11px 0;border-top:1px solid #ede5e8;font-size:15px;line-height:22px;">${escape(request.category)}</td>
                </tr>
                <tr>
                  <th scope="row" align="left" valign="top" style="text-align:left;padding:11px 12px 11px 0;border-top:1px solid #ede5e8;color:#695661;font-size:15px;line-height:22px;font-weight:normal;">Description</th>
                  <td align="left" valign="top" style="padding:11px 0;border-top:1px solid #ede5e8;font-size:15px;line-height:22px;overflow-wrap:anywhere;word-wrap:break-word;">${escape(description).replace(/\r?\n/g, "<br>")}</td>
                </tr>
                <tr>
                  <th scope="row" align="left" valign="top" style="text-align:left;padding:11px 12px 11px 0;border-top:1px solid #ede5e8;color:#695661;font-size:15px;line-height:22px;font-weight:normal;">Submitted</th>
                  <td align="left" valign="top" style="padding:11px 0;border-top:1px solid #ede5e8;font-size:15px;line-height:22px;">${escape(submitted)}</td>
                </tr>
                <tr>
                  <th scope="row" align="left" valign="top" style="text-align:left;padding:11px 12px 11px 0;border-top:1px solid #ede5e8;border-bottom:1px solid #dbcdd3;color:#695661;font-size:15px;line-height:22px;font-weight:normal;">Status</th>
                  <td align="left" valign="top" style="padding:11px 0;border-top:1px solid #ede5e8;border-bottom:1px solid #dbcdd3;font-size:15px;line-height:22px;font-weight:bold;color:#a1173d;">${escape(status)}</td>
                </tr>
              </table>
              <p style="margin:21px 0 20px;">Please review the request in the <a href="${escape(url.href)}" style="font-weight:bold;color:#332730;">Ayer Apex web portal</a>. If you approve it, assign a technician.</p>
              <p style="margin:0;">Best regards,<br><strong style="color:#471a2c;">Ayer Apex</strong><br><span style="font-size:14px;line-height:20px;color:#695661;">Ayer Apex Management System</span></p>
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
</html>`;
  return { subject, text, html };
}
