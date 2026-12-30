"use client";

import { CustomColumnPicker } from "@/components/settings/custom-column-picker";

import { NumberInput, SimpleGrid, Stack, Text } from "@mantine/core";
import { SettingsForm } from "@/components/settings/settings-form";
import { defaultMeterSettings } from "@/lib/electricity-meter";

export default function ElectricityMeterPage() {
  return <SettingsForm
    settingKey="electricity-meter"
    title={{ en: "Electricity meter", mm: "လျှပ်စစ်မီတာ" }}
    subtitle={{
      en: "Estimate live usage for all Aqara Z1 Pro channels. Saved bills stay unchanged.",
      mm: "Aqara Z1 Pro ခလုတ်အားလုံး၏ လက်ရှိသုံးစွဲမှုကို ခန့်မှန်းတွက်ချက်ပါမည်။ သိမ်းထားသော ဘေလ်များ မပြောင်းလဲပါ။",
    }}
    fields={[
      { name: "wattsPerSwitch", type: "number", label: "Watts per switch", default: defaultMeterSettings.wattsPerSwitch },
      { name: "pricePerWatt", type: "number", label: "Price per watt", default: defaultMeterSettings.pricePerWatt },
    ]}
    renderFields={(form, lang) => <Stack>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <NumberInput required min={0.01} max={100000} decimalScale={2} label={lang === "mm" ? "ခလုတ်တစ်ခုလျှင် သုံးအား (W)" : "Power per active switch (W)"} {...form.getInputProps("wattsPerSwitch")} />
        <NumberInput required min={0} max={1000000} decimalScale={5} label={lang === "mm" ? "1 W အတွက် ဈေးနှုန်း (ကျပ်)" : "Price per watt (Kyat)"} {...form.getInputProps("pricePerWatt")} />
      </SimpleGrid>
      <CustomColumnPicker value={form.values.customFields ?? []} onChange={value => form.setFieldValue("customFields", value)} />
      <Text size="sm" c="dimmed">{lang === "mm" ? "ခလုတ်တစ်ခု ဖွင့်လျှင်" : "One active switch"} · {(form.values.wattsPerSwitch * form.values.pricePerWatt).toLocaleString("en-US", { maximumFractionDigits: 7 })} {lang === "mm" ? "ကျပ်" : "Kyat"}</Text>
    </Stack>}
  />;
}
