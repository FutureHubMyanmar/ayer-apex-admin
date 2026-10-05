"use client";

import { SettingsForm } from "@/components/settings/settings-form";

export default function CondoInfoPage() {
  return (
    <SettingsForm
      settingKey="condo-info"
      title={{ en: "Condo Info", mm: "ကွန်ဒိုအချက်အလက်" }}
      subtitle={{ en: "Manage general information about the condominium property.", mm: "ကွန်ဒိုအိမ်ခြံမြေဆိုင်ရာ အထွေထွေအချက်အလက်များကို စီမံခန့်ခွဲပါ။" }}
      fields={[
        { name: "condoName", label: "Condominium Name", type: "text", default: "Sky Heaven" },
        { name: "developer", label: "Developer", type: "text" },
        { name: "yearBuilt", label: "Year Built", type: "number" },
        { name: "totalArea", label: "Total Land Area (sqft)", type: "number" },
        { name: "managementOffice", label: "Management Office Phone", type: "text" },
        { name: "emergencyContact", label: "Emergency Contact", type: "text" },
        { name: "officeHours", label: "Office Hours", type: "text", default: "09:00 - 17:00" },
        { name: "address", label: "Address", type: "textarea" },
        { name: "rules", label: "House Rules", type: "textarea" },
      ]}
    />
  );
}
