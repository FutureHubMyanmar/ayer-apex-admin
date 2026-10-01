"use client";

import { SettingsForm } from "@/components/settings/settings-form";

export default function CurrencyTaxPage() {
  return (
    <SettingsForm
      settingKey="currency-tax"
      title={{ en: "Currency / Tax", mm: "ငွေကြေးနှင့် အခွန်" }}
      subtitle={{ en: "Configure currency settings and tax rates.", mm: "ငွေကြေးဆက်တင်များနှင့် အခွန်နှုန်းထားများကို ပြင်ဆင်သတ်မှတ်ပါ။" }}
      fields={[
        { name: "currencyCode", label: "Currency", type: "select", options: ["MMK", "USD", "THB", "SGD", "EUR"], default: "USD" },
        { name: "currencySymbol", label: "Currency Symbol", type: "text", default: "$", description: "Shown on every amount, e.g. $ or Ks" },
        { name: "symbolPosition", label: "Symbol Position", type: "select", options: ["before", "after"], default: "before", description: "before: $150.00 · after: 150.00 MMK" },
        { name: "taxName", label: "Tax Name", type: "text", default: "Commercial Tax" },
        { name: "taxRate", label: "Tax Rate (%)", type: "number", default: 0 },
        { name: "lateFeeRate", label: "Late Fee Rate (% per month)", type: "number", default: 0 },
        { name: "gracePeriodDays", label: "Grace Period (days)", type: "number", default: 0 },
      ]}
    />
  );
}
