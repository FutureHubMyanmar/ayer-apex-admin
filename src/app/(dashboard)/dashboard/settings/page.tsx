"use client";

import {
  Stack,
  Text,
  Group,
  Box,
  useMantineColorScheme,
  Switch,
} from "@mantine/core";
import { useTranslation } from "@/hooks/useTranslation";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { SectionCard } from "@/components/ui/section-card";
import { BrandName } from "@/components/branding";
import { StatusColorsSettings } from "@/components/three/status-colors-settings";

export default function SettingsPage() {
  const mm = useTranslation().lang === "mm";
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();

  return (
    <SettingsDetail title={mm ? "အသွင်အပြင်" : "Appearance"} subtitle={mm ? "မျက်နှာပြင်ပုံစံနှင့် အခြေအနေပြအရောင်များကို ပြင်ဆင်ပါ။" : "Choose your display mode and unit status colors."}>
      <SectionCard title={mm ? "မျက်နှာပြင်ပုံစံ" : "Display mode"} variant="detail">
        <Stack gap="lg">
          <div>
            <Text size="sm" c="dimmed">Customize how the dashboard looks on your device.</Text>
          </div>
          <Group justify="space-between">
            <Box>
              <Text fw={500}>Dark Mode</Text>
              <Text size="xs" c="dimmed">
                Switch between light and dark color schemes
              </Text>
            </Box>
            <Switch
              size="lg"
              onLabel="Dark"
              offLabel="Light"
              checked={colorScheme === "dark"}
              onChange={() => toggleColorScheme()}
            />
          </Group>
        </Stack>
      </SectionCard>
      <StatusColorsSettings />

      <SectionCard title="About" variant="detail">
          <Text size="sm">
            <Text component="span" c="apex" fw={700}><BrandName /> CMS</Text> v0.1.0
          </Text>
      </SectionCard>
    </SettingsDetail>
  );
}
