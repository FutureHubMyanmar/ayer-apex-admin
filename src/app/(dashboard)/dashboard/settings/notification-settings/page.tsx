"use client";

import { SettingsForm } from "@/components/settings/settings-form";

export default function NotificationSettingsPage() {
  return (
    <SettingsForm
      settingKey="notification-settings"
      title={{ en: "Notification Settings", mm: "အကြောင်းကြားချက်ဆက်တင်များ" }}
      subtitle={{ en: "Configure notification preferences for various events.", mm: "အဖြစ်အပျက်အမျိုးမျိုးအတွက် အကြောင်းကြားချက်များကို ပြင်ဆင်သတ်မှတ်ပါ။" }}
      fields={[
        { name: "invoiceIssued", label: "Notify residents when an invoice is issued", type: "switch", default: true },
        { name: "paymentReceived", label: "Send a receipt when a payment is received", type: "switch", default: true },
        { name: "paymentReminder", label: "Send payment reminders before the due date", type: "switch", default: true },
        { name: "reminderDays", label: "Reminder days before due date", type: "number", default: 3 },
        { name: "maintenanceUpdates", label: "Notify residents about maintenance status changes", type: "switch", default: true },
        { name: "visitorArrival", label: "Notify hosts when a visitor checks in", type: "switch", default: true },
        { name: "deliveryArrival", label: "Notify residents when a delivery arrives", type: "switch", default: true },
        { name: "defaultChannel", label: "Default Channel", type: "select", options: ["SMS", "Email", "Push", "Viber"], default: "SMS" },
      ]}
    />
  );
}
