"use client";

import { Divider, Group, NumberInput, Select, SimpleGrid, Stack, Text, TextInput, ThemeIcon } from "@mantine/core";
import { IconCalendarClock, IconCoins, IconReceiptTax } from "@tabler/icons-react";
import { SettingsForm, type SettingField } from "@/components/settings/settings-form";

const symbols: Record<string, string> = { MMK: "Ks", USD: "$", THB: "฿", SGD: "S$", EUR: "€" };
const fields: SettingField[] = [
  { name: "currencyCode", label: "Currency", type: "select", options: Object.keys(symbols), default: "USD" },
  { name: "currencySymbol", label: "Currency symbol", type: "text", default: "$" },
  { name: "symbolPosition", label: "Symbol position", type: "select", options: ["before", "after"], default: "before" },
  { name: "taxName", label: "Tax name", type: "text", default: "Commercial Tax" },
  { name: "taxRate", label: "Tax rate", type: "number", default: 0 },
  { name: "lateFeeRate", label: "Monthly late fee", type: "number", default: 0 },
  { name: "gracePeriodDays", label: "Grace period", type: "number", default: 0 },
];
const labels: Record<string, string> = {
  currencyCode: "ငွေကြေးအမျိုးအစား", currencySymbol: "ငွေကြေးသင်္ကေတ", symbolPosition: "သင်္ကေတထားမည့်နေရာ",
  taxName: "အခွန်အမည်", taxRate: "အခွန်နှုန်း", lateFeeRate: "လစဉ်နောက်ကျကြေးနှုန်း", gracePeriodDays: "ဆိုင်းငံ့ကာလ",
};

function SectionTitle({ icon: Icon, title }: { icon: typeof IconCoins; title: string }) {
  return <Group gap="xs" wrap="nowrap">
    <ThemeIcon size={30} radius="md" bg="#fff0f3" c="#b0163f"><Icon size={18} stroke={1.8} aria-hidden /></ThemeIcon>
    <Text component="h3" size="md" fw={600}>{title}</Text>
  </Group>;
}

export default function CurrencyTaxPage() {
  return <SettingsForm
    settingKey="currency-tax"
    title={{ en: "Currency / Tax", mm: "ငွေကြေးနှင့် အခွန်" }}
    subtitle={{ en: "Set the currency format, tax rate and late fees.", mm: "ငွေကြေးဖော်ပြပုံ၊ အခွန်နှုန်းနှင့် နောက်ကျကြေးကို သတ်မှတ်ပါ။" }}
    fields={fields}
    renderFields={(form, lang) => {
      const mm = lang === "mm";
      const symbol = form.values.currencySymbol || "$";
      const sample = form.values.symbolPosition === "after" ? "1,500.00 " + symbol : symbol + "1,500.00";
      const input = (field: SettingField) => {
        const props = { label: mm ? labels[field.name] : field.label, ...form.getInputProps(field.name) };
        if (field.name === "currencyCode") return <Select {...props} data={field.options} allowDeselect={false}
          onChange={code => {
            if (!code) return;
            const standard = form.values.currencySymbol === symbols[form.values.currencyCode];
            form.setValues({ currencyCode: code, ...(standard ? { currencySymbol: symbols[code] } : {}) });
          }} />;
        if (field.name === "symbolPosition") return <Select {...props} allowDeselect={false} data={[
          { value: "before", label: mm ? "ပမာဏရှေ့တွင်" : "Before amount" },
          { value: "after", label: mm ? "ပမာဏနောက်တွင်" : "After amount" },
        ]} />;
        if (field.type === "number") {
          const days = field.name === "gracePeriodDays";
          return <NumberInput {...props} min={0} allowDecimal={!days} hideControls rightSectionWidth={days ? 58 : 36}
            rightSection={<Text size="sm" c="dimmed">{days ? (mm ? "ရက်" : "days") : "%"}</Text>} rightSectionPointerEvents="none" />;
        }
        return <TextInput {...props} />;
      };
      const section = (start: number, count: number) => (
        <SimpleGrid type="container" cols={{ base: 1, "36em": count }} spacing="md" verticalSpacing="sm">
          {fields.slice(start, start + count).map(field => <div key={field.name}>{input(field)}</div>)}
        </SimpleGrid>
      );
      return <Stack gap="md">
        <Group justify="space-between" gap="xs">
          <SectionTitle icon={IconCoins} title={mm ? "ငွေကြေးဖော်ပြပုံ" : "Currency format"} />
          <Group gap="xs" aria-live="polite">
            <Text size="sm" c="dimmed">{mm ? "နမူနာ" : "Preview"}</Text>
            <Text size="md" fw={700} c="#b0163f" style={{ overflowWrap: "anywhere" }}>{sample}</Text>
          </Group>
        </Group>
        {section(0, 3)}
        <Divider />
        <SectionTitle icon={IconReceiptTax} title={mm ? "အခွန်" : "Tax"} />
        {section(3, 2)}
        <Divider />
        <SectionTitle icon={IconCalendarClock} title={mm ? "နောက်ကျကြေး" : "Late fees"} />
        {section(5, 2)}
      </Stack>;
    }}
  />;
}
