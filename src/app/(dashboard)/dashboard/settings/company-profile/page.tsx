"use client";

import { SettingsForm } from "@/components/settings/settings-form";

export default function CompanyProfilePage() {
  return (
    <SettingsForm
      settingKey="company-profile"
      title={{ en: "Company Profile", mm: "ကုမ္ပဏီအချက်အလက်" }}
      subtitle={{ en: "Manage company information and branding.", mm: "ကုမ္ပဏီအချက်အလက်နှင့် အမှတ်တံဆိပ်များကို စီမံခန့်ခွဲပါ။" }}
      fields={[
        { name: "companyName", label: "Company Name", type: "text" },
        { name: "registrationNo", label: "Registration No.", type: "text" },
        { name: "email", label: "Email", type: "text" },
        { name: "phone", label: "Phone", type: "text" },
        { name: "website", label: "Website", type: "text" },
        { name: "logoUrl", label: "Logo URL", type: "text" },
        { name: "address", label: "Address", type: "textarea" },
      ]}
    />
  );
}
