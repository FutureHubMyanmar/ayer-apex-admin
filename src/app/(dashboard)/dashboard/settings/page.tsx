"use client";

import {
  Paper,
  Stack,
  Text,
  Group,
  ColorSwatch,
  useMantineTheme,
  Box,
  SimpleGrid,
  useMantineColorScheme,
  Switch,
} from "@mantine/core";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { SectionCard } from "@/components/ui/section-card";
import { useThemeStore } from "@/lib/theme-store";
import { StatusColorsSettings } from "@/components/three/status-colors-settings";

const SWATCH_COLORS = [
  "blue",
  "cyan",
  "grape",
  "green",
  "indigo",
  "lime",
  "orange",
  "pink",
  "red",
  "teal",
  "violet",
  "yellow",
];

export default function SettingsPage() {
  const theme = useMantineTheme();
  const { primaryColor, setPrimaryColor } = useThemeStore();
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();

  return (
    <SettingsDetail title="Settings" subtitle="Manage your application preferences and appearance.">
      <SectionCard title="Appearance" variant="detail">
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
      <SectionCard title="Theme Color" variant="detail">
        <Stack gap="lg">
          <Box>
            <Text size="sm" c="dimmed">
              Select the primary accent color for the application interface.
            </Text>
          </Box>

          <SimpleGrid cols={{ base: 3, xs: 4, sm: 6 }} spacing="xs">
            {SWATCH_COLORS.map((color) => (
              <Paper
                key={color}
                p="xs"
                withBorder
                style={{
                  cursor: "pointer",
                  backgroundColor:
                    primaryColor === color
                      ? theme.colors[color][colorScheme === "dark" ? 9 : 0]
                      : "transparent",
                  borderColor: primaryColor === color ? theme.colors[color][6] : undefined,
                }}
                onClick={() => setPrimaryColor(color)}
              >
                <Stack align="center" gap={4}>
                  <ColorSwatch color={theme.colors[color][6]} size={20} />
                  <Text size="xs" tt="capitalize" fw={primaryColor === color ? 700 : 400}>
                    {color}
                  </Text>
                </Stack>
              </Paper>
            ))}
          </SimpleGrid>
        </Stack>
      </SectionCard>

      <StatusColorsSettings />

      <SectionCard title="About" variant="detail">
          <Text size="sm">
            <Text component="span" c="#b0163f" fw={700}>Ayer Apex CMS</Text> v0.1.0
          </Text>
      </SectionCard>
    </SettingsDetail>
  );
}
